"""Serve a portable project on loopback and read integer WebGL frames to disk."""

import base64, contextlib, functools, http.server, json, os, shutil, subprocess, threading, time, urllib.request
from pathlib import Path
import websocket
from media_server import MediaHandler


class Quiet(MediaHandler):
    def log_message(self, *args):
        pass


def locate(override=None):
    choices = [
        override,
        r"C:/Program Files/Google/Chrome/Application/chrome.exe",
        os.environ.get("CHROME_BIN"),
        shutil.which("chromium"),
        shutil.which("google-chrome"),
        shutil.which("chrome"),
        str(Path(os.environ.get("PROGRAMFILES", "")) / "Google/Chrome/Application/chrome.exe"),
        str(
            Path(os.environ.get("PROGRAMFILES(X86)", ""))
            / "Microsoft/Edge/Application/msedge.exe"
        ),
    ]
    for p in choices:
        if p and Path(p).is_file():
            return str(Path(p).resolve())
    raise ValueError("Pass --chrome with a Chromium executable")


class Browser:
    def __init__(self, project, profile, exe):
        self.project = Path(project)
        self.profile = Path(profile)
        self.exe = exe
        self.seq = 0
        self.errors = []
        self.stack = contextlib.ExitStack()

    def __enter__(self):
        try:
            return self.start()
        except BaseException:
            self.stack.close()
            raise

    def start(self):
        self.profile.mkdir(parents=True, exist_ok=True)
        s = http.server.ThreadingHTTPServer(
            ("127.0.0.1", 0), functools.partial(Quiet, directory=str(self.project))
        )
        self.stack.callback(s.server_close)
        threading.Thread(target=s.serve_forever, daemon=True).start()
        self.stack.callback(s.shutdown)
        addr = self.profile / "DevToolsActivePort"
        addr.unlink(missing_ok=True)
        p = subprocess.Popen(
            [
                self.exe,
                "--headless=new",
                "--remote-debugging-address=127.0.0.1",
                "--remote-debugging-port=0",
                "--user-data-dir=" + str(self.profile.resolve()),
                "--no-first-run",
                "--disable-background-networking",
                "--enable-gpu",
                "--no-proxy-server",
                "--remote-allow-origins=http://127.0.0.1",
                "http://127.0.0.1:%d/index.html" % s.server_port,
            ],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )

        def stop():
            if p.poll() is None:
                p.terminate()
            try:
                p.wait(4)
            except subprocess.TimeoutExpired:
                p.kill()
                p.wait()

        self.stack.callback(stop)
        until = time.monotonic() + 35
        while time.monotonic() < until:
            try:
                port = addr.read_text().splitlines()[0]
                tabs = json.load(
                    urllib.request.urlopen("http://127.0.0.1:" + port + "/json/list", timeout=2)
                )
                tab = next(t for t in tabs if t.get("type") == "page")
                break
            except (OSError, ValueError, IndexError, StopIteration):
                time.sleep(0.10)
        else:
            raise RuntimeError("Chromium debugging page did not start")
        self.socket = websocket.create_connection(
            tab["webSocketDebuggerUrl"],
            origin="http://127.0.0.1",
            timeout=35,
            suppress_origin=True,
        )
        self.stack.callback(self.socket.close)
        for method in ("Runtime.enable", "Log.enable"):
            self.socket.send(json.dumps(dict(id=-1, method=method)))
        while time.monotonic() < until:
            if self.js("Boolean(window.ready)"):
                break
            time.sleep(0.075)
        else:
            raise RuntimeError(
                "WebGL scene failed to load: "
                + str(
                    (
                        self.js("document.documentElement.outerHTML.slice(0,1200)"),
                        self.errors[-8:],
                    )
                )
            )
        self.backend = self.js("window.backend")
        return self

    def js(self, expression, gesture=False):
        self.seq += 1
        self.socket.send(
            json.dumps(
                dict(
                    id=self.seq,
                    method="Runtime.evaluate",
                    params=dict(expression=expression, returnByValue=True, awaitPromise=True, userGesture=gesture),
                )
            )
        )
        while True:
            r = json.loads(self.socket.recv())
            if r.get("method") in (
                "Runtime.exceptionThrown",
                "Log.entryAdded",
                "Runtime.consoleAPICalled",
            ):
                self.errors.append(str(r.get("params"))[:1800])
            if r.get("id") == self.seq:
                break
        res = r["result"]
        if "exceptionDetails" in res:
            raise RuntimeError(str(res["exceptionDetails"]))
        return res["result"].get("value")

    def size(self, w, h):
        self.js("window.setSize(%d,%d)" % (w, h))

    def frame(self, f):
        return base64.b64decode(self.js("window.drawFrame(%.12g,true)" % f))

    def __exit__(self, *args):
        self.stack.close()
