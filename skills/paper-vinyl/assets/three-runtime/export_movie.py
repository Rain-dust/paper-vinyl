"""Render time-addressable Three.js frames and mux the matching audio excerpt."""
import argparse
import base64
import json
import math
from pathlib import Path
import subprocess
import tempfile
import time
from browser_render import Browser, locate

def encode_browser(b, dest, width, height, fps, count, start, bitrate):
    begin=f"(async()=>{{const m=await import('./encode.js');window.offline=await m.createEncoder({width},{height},{fps},{bitrate});return true}})()"
    b.js(begin)
    with dest.open("wb") as stream:
        for first in range(0,count,48):
            last=min(first+48,count)
            stream.write(base64.b64decode(b.js(f"window.offline.batch({first},{last},{start})")))
        b.js("window.offline.close()")

def encode_images(b,dest,fps,count,start):
    cmd=["ffmpeg","-v","error","-f","image2pipe","-c:v","png","-framerate",str(fps),"-i","pipe:0",
         "-an","-c:v","libx264","-preset","veryfast","-crf","17","-pix_fmt","yuv420p","-bf","0","-f","h264",str(dest)]
    with subprocess.Popen(cmd,stdin=subprocess.PIPE) as enc:
        try:
            for frame in range(count):
                enc.stdin.write(b.frame((start+frame/fps)*30))
        finally:
            enc.stdin.close()
        if enc.wait(): raise RuntimeError("FFmpeg image encoding failed")

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out",type=Path,required=True)
    parser.add_argument("--width",type=int,default=1920)
    parser.add_argument("--fps",type=int,default=60)
    parser.add_argument("--start",type=float,default=0)
    parser.add_argument("--length",type=float)
    parser.add_argument("--chrome")
    parser.add_argument("--encoder",choices=("auto","webcodecs","ffmpeg"),default="auto")
    a=parser.parse_args()
    project=Path(__file__).resolve().parent
    duration=float(json.loads((project/"score.json").read_text("utf-8-sig"))["duration"])
    if not 0<duration<=60 or not 0<=a.start<duration or a.fps<=0 or a.width<2 or a.width%2:
        parser.error("Check the audio duration, positive fps, even width and start inside the excerpt")
    available=duration-a.start
    if a.length is not None and (not math.isfinite(a.length) or not 0<a.length<=available+1e-7):
        parser.error("Length must be positive and fit inside the excerpt")
    length=available if a.length is None else min(a.length,available)
    n=math.ceil(length*a.fps-1e-7)
    if n<1 or n/a.fps>60: parser.error("Select a performance of at most 60 seconds")
    out=a.out.resolve()
    if out.exists():parser.error("Choose a new output file")
    w=a.width;h=max(2,round(w*9/16/2)*2)
    out.parent.mkdir(parents=True,exist_ok=True)
    start_wall=time.monotonic()
    with tempfile.TemporaryDirectory(dir=out.parent,ignore_cleanup_errors=True) as tmp:
        tmp=Path(tmp);stream=tmp/"video.h264";master=tmp/"result.mp4"
        with Browser(project,tmp/"profile",locate(a.chrome)) as b:
            b.socket.settimeout(120);b.size(w,h);method=a.encoder
            if method=="auto":
                supported=b.js(f"(async()=> typeof VideoEncoder!=='undefined' && (await VideoEncoder.isConfigSupported({{codec:'avc1.64002a',width:{w},height:{h},framerate:{a.fps},bitrate:24000000}})).supported)()")
                method="webcodecs" if supported else "ffmpeg"
            if method=="webcodecs":
                encode_browser(b,stream,w,h,a.fps,n,a.start,max(250000,round(24000000*(w/1920)**1.4)))
            else:
                encode_images(b,stream,a.fps,n,a.start)
            errors=[x for x in b.errors if "'level': 'error'" in x or "'type': 'error'" in x or "'exceptionDetails':" in x]
            if errors:raise RuntimeError(str(errors[-3:]))
        whole=a.start==0 and abs(length-duration)<1e-7
        audio=["-c:a","copy"] if whole else ["-af",f"atrim=start={a.start}:duration={length},asetpts=PTS-STARTPTS","-c:a","aac","-b:a","256k"]
        subprocess.run(["ffmpeg","-nostdin","-v","error","-r",str(a.fps),"-f","h264","-i",str(stream),
          "-i",str(project/"music.m4a"),"-map","0:v:0","-map","1:a:0","-c:v","copy",*audio,
          "-t",str(n/a.fps),"-video_track_timescale",str(a.fps*1000),"-movflags","+faststart",str(master)],check=True)
        # Link publishes only complete output and refuses to replace a concurrent writer.
        try:out.hardlink_to(master)
        except FileExistsError:raise
        except OSError:
            with out.open("xb") as f,master.open("rb") as src:
                import shutil
                try:shutil.copyfileobj(src,f)
                except BaseException:
                    f.close();out.unlink(missing_ok=True);raise
    print(json.dumps(dict(frames=n,fps=a.fps,duration=n/a.fps,seconds=round(time.monotonic()-start_wall,2),
                          resolution=[w,h],renderer=b.backend,encoder=method,fullAudioCopy=whole)))

if __name__=="__main__":main()
