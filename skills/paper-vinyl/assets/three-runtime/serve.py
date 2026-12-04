import functools,http.server,pathlib,threading,webbrowser
from media_server import MediaHandler
p=pathlib.Path(__file__).resolve().parent
with http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(MediaHandler,directory=str(p))) as server:
 url='http://127.0.0.1:%d/'%server.server_port
 print('Three.js preview:',url,flush=True)
 threading.Timer(.35,lambda:webbrowser.open(url)).start();server.serve_forever()
