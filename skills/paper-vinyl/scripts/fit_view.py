"""Fit an editable Three.js PerspectiveCamera from observed part landmarks."""
import argparse
import json
import math
import sys
from pathlib import Path
from types import SimpleNamespace

sys.path.insert(0,str(Path(__file__).resolve().parent/"vendor/img2threejs"))
from forge.stage1_intake.solve_camera_pose import fit_camera_to_correspondences
from forge.stage1_intake.camera_fitting_math import project_landmark
from forge.stage1_intake.camera_fitting_types import CameraParameters

def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument("marks", type=Path)
    ap.add_argument("--out", type=Path, required=True)
    a=ap.parse_args()
    data=json.loads(a.marks.read_text("utf-8-sig"))
    width,height=data["size"]
    start=data["initial"]
    fitpoints=[SimpleNamespace(**p) for p in data["landmarks"]]
    init=CameraParameters(width,height,start["fov"],start.get("yaw",0),start.get("pitch",0),start.get("roll",0),tuple(start["position"]))
    fit=fit_camera_to_correspondences(fitpoints,initial_camera=init)["fit"]
    c=fit["cameraParameters"]
    # Upstream's +depth convention becomes Three.js local -Z. Inverting
    # the view transform gives intrinsic XYZ(pitch, yaw, -roll).
    rot=[math.radians(v) for v in (c["pitchDegrees"],c["yawDegrees"],-c["rollDegrees"])]
    camera=CameraParameters(width,height,c["fovDegrees"],c["yawDegrees"],c["pitchDegrees"],c["rollDegrees"],tuple(c["position"]))
    holdout=[]
    for p in data.get("holdout",[]):
        xy=project_landmark(p["world"],camera)
        holdout.append({"name":p["name"],"errorPx":math.dist(xy,p["observed"]) if xy else None})
    result={"camera":{"position":c["position"],"fov":c["fovDegrees"],"aspect":width/height,"rotationXYZ":rot},
            "initialRmsPx":fit["initialReprojectionError"],"rmsPx":fit["finalReprojectionError"],
            "landmarks":fit["residuals"],"holdout":holdout,"convergence":fit["convergence"]}
    a.out.parent.mkdir(parents=True,exist_ok=True)
    with a.out.open("x",encoding="utf8") as f:json.dump(result,f,indent=2,ensure_ascii=False)
    print(f"Reprojection RMS {result['initialRmsPx']:.3f} -> {result['rmsPx']:.3f} px")

if __name__=="__main__": main()
