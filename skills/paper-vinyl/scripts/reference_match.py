"""Compare corresponding material crops with the bundled img2threejs analyzer."""
import argparse
import json
import sys
import tempfile
from pathlib import Path
from PIL import Image, ImageOps

UPSTREAM = Path(__file__).resolve().parent/"vendor/img2threejs"
sys.path.insert(0, str(UPSTREAM/"forge/stage1_intake"))
from analyze_texture import analyze

def sample(image, box, tmp):
    if len(box)!=4 or not (0<=box[0]<box[2]<=1 and 0<=box[1]<box[3]<=1):
        raise ValueError(f"Expected a normalized left,top,right,bottom crop: {box}")
    bounds=tuple(round(v*image.size[i%2]) for i,v in enumerate(box))
    if bounds[0]>=bounds[2] or bounds[1]>=bounds[3]:
        raise ValueError("The crop is smaller than one pixel")
    image.crop(bounds).convert("RGB").save(tmp)
    return analyze(tmp)

def main():
    ap=argparse.ArgumentParser(description=__doc__)
    for name in ("reference","render","regions","out"):
        ap.add_argument("--"+name, type=Path, required=True)
    a=ap.parse_args()
    rows=json.loads(a.regions.read_text("utf-8-sig"))
    if not rows: ap.error("Provide at least one named region")
    result=[]
    with Image.open(a.reference) as left,Image.open(a.render) as right,tempfile.TemporaryDirectory() as tmp:
        ref,frame=ImageOps.exif_transpose(left),ImageOps.exif_transpose(right)
        for row in rows:
            original=sample(ref,row["reference"],Path(tmp)/"left.png")
            actual=sample(frame,row["render"],Path(tmp)/"right.png")
            delta={k:round(actual["stats"][k]-v,5) for k,v in original["stats"].items()}
            result.append({**row,"target":original,"actual":actual,"delta":delta})
    output={"upstream":"0c0c49bc168e648dbaf9c8c080474de0b3a941b6","regions":result}
    a.out.parent.mkdir(parents=True,exist_ok=True)
    with a.out.open("x",encoding="utf8") as f:json.dump(output,f,ensure_ascii=False,indent=2)

if __name__=="__main__": main()
