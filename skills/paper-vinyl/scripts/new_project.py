"""Create a self-contained Three.js record-player project from an aligned music excerpt."""
import argparse
import json
import math
import shutil
import subprocess
import tempfile
from pathlib import Path

ASSETS = Path(__file__).resolve().parents[1] / "assets"

def probe(path):
    data = json.loads(subprocess.check_output([
        "ffprobe", "-v", "error", "-select_streams", "a:0", "-show_entries",
        "stream=codec_name,duration,start_time:format=duration", "-of", "json", str(path)]))
    if not data["streams"]:
        raise ValueError("The source has no audio stream")
    track = data["streams"][0]
    duration = float(track.get("duration") or data["format"]["duration"])
    if not math.isfinite(duration) or not 0 < duration <= 60:
        raise ValueError("Supply the selected audio excerpt (up to 60 seconds)")
    return track, duration

def main():
    ap = argparse.ArgumentParser(description=__doc__)
    source = ap.add_mutually_exclusive_group(required=True)
    source.add_argument("--audio", type=Path, help="Already aligned local audio excerpt")
    source.add_argument("--demo", action="store_true", help="Use the six-second original pulse study")
    ap.add_argument("--score", type=Path, help="Reviewed events in excerpt seconds")
    ap.add_argument("--out", required=True, type=Path, help="New project directory")
    args = ap.parse_args()
    audio = ASSETS/"phrase-study/original.wav" if args.demo else args.audio.resolve()
    score_path = args.score or (ASSETS/"phrase-study/score.json" if args.demo else None)
    out = args.out.resolve()
    if out.exists():
        ap.error("Choose a new project directory")
    track, duration = probe(audio)
    score = json.loads(score_path.read_text("utf-8-sig")) if score_path else {"events": []}
    measured = score.get("duration", duration)
    if not math.isfinite(measured) or not 0 < measured <= 60 or abs(measured-duration) > .025:
        ap.error("Score duration must match the selected excerpt")
    score["duration"] = measured
    prev = -1.
    for row in score["events"]:
        at, force = row["t"], row.get("force", 1.)
        if not (prev < at < measured and at >= 0 and 0 <= force <= 1):
            ap.error("Events must be ordered, distinct, in excerpt seconds and have force from zero to one")
        row["force"] = force
        prev = at
    out.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=out.parent) as tmp:
        project = Path(tmp)/"project"
        shutil.copytree(ASSETS/"three-runtime", project, ignore=shutil.ignore_patterns("__pycache__", "*.pyc"))
        dest = project/"music.m4a"
        if track["codec_name"] == "aac" and audio.suffix.lower() == ".m4a" and abs(float(track.get("start_time",0)))<.001:
            shutil.copyfile(audio, dest)
        else:
            subprocess.run(["ffmpeg", "-v", "error", "-nostdin", "-i", str(audio), "-map", "0:a:0",
                            "-vn","-af","asetpts=PTS-STARTPTS","-c:a","aac","-b:a","256k",
                            "-t",str(measured),"-movflags","+faststart",str(dest)],check=True)
        (project/"score.json").write_text(json.dumps(score, ensure_ascii=False, indent=2), "utf8")
        project.rename(out)
    print(out)

if __name__ == "__main__":
    main()
