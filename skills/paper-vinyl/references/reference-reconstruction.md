# 从单张参考图建立可转动的 Three.js 部件

先在图上标出物件身份、承托、前后遮挡、活动轴和显露后的侧面。把需重建的主体写成可编辑的 `THREE.Group` 工厂，使用局部原点和命名支点。树干接地、船壳围成腔体、唱头与针杆相接。把色彩和表面纹样交给材质，把轮廓、孔隙和投影交给网格。既有图像只覆盖能在该部件上定位的纹样。图里看不见的侧背面需要设计，记录依据；有多张同一物体参考时优先利用同名地标。这个工作法采用 img2threejs 的按部件重建与实帧复核思路。[上游项目与物件工作流](https://github.com/img2threejs/img2threejs/tree/0c0c49bc168e648dbaf9c8c080474de0b3a941b6)

## 机位

先做白模，确定世界单位、物体实际深度和上方向。能确定至少六组 3D–2D 对应时，可运行随包的上游拟合器。取跨越前后、左右与高低的点，另留一至两点复核。尽量避免所有点都在同一平面。图片坐标从左上数像素，初值的朝向角用度。在 `marks.json` 中写 `size: [宽,高]`、`initial: {"position":[0,3,10],"fov":26}` 和 `landmarks` 数组，每项形如 `{"name":"针尖","world":[2.31,0.474,1.11],"observed":[1002,504]}`。需要时用相同结构提供 `holdout`。数据应使用同一裁切、同一帧与同一唱盘角度；用户要求拉远时，先匹配参考机位再做最终取景。

```sh
python scripts/fit_view.py marks.json --out camera-fit.json
```

将结果中的 `camera.position`、`fov`、`aspect` 和弧度制 `rotationXYZ` 写入 `THREE.PerspectiveCamera`，旋转顺序 XYZ，然后调用 `updateProjectionMatrix()` 和 `updateMatrixWorld()`。检查各点残差和未参加拟合的点，优先修正错认的地标与有误的白模尺寸。单图无法唯一确定真实焦距和背面。只有盘缘等平面线索时，先按长短轴、构图留边和相对遮挡手调相机。[上游地标拟合实现](https://github.com/img2threejs/img2threejs/blob/0c0c49bc168e648dbaf9c8c080474de0b3a941b6/forge/stage1_intake/solve_camera_pose.py)

## 材质

从匹配机位的参考图与实际帧各取同一物件的可见区域，尽量避开文字、空隙和异物。两幅图中的矩形可各自标定。写 `regions.json`，例如 `[{"name":"黄铜轴座","reference":[0.82,0.52,0.85,0.55],"render":[0.77,0.55,0.80,0.58]}]`。矩形为归一化左、上、右、下。两条工具都在技能目录运行，使用新输出文件名。

```sh
python scripts/reference_match.py --reference target.png --render frame.png --regions regions.json --out materials.json
```

对照 `meanLum`、`mottle`、`specularFraction`，区分轮廓偏差、光带偏宽、粗糙度与曝光。上游返回的 finishClass 是候选，在水、火、花瓣等区域尤其应按实际物理材料判断。保留输入框和输出，先修最大的可见偏差，再看同一角度与侧面。两条工具已附上上游源文件与 Apache-2.0 许可，可离线运行。[上游材质分析实现](https://github.com/img2threejs/img2threejs/blob/0c0c49bc168e648dbaf9c8c080474de0b3a941b6/forge/stage1_intake/analyze_texture.py)

## 挂载上游生成的物件

需要重建有独立结构的主体时，可用完整 img2threejs 工作树先整理 ObjectSculptSpec，再运行其正式模型生成入口。用实际参考图填写部件树、尺寸比例、材质与铰轴，只构建当前已解锁的建模阶段。上游返回的缺项报告用于补全规格。来源是单张图时，被遮挡部件仍需作者设计。下例假定已准备与本包固定修订对应的上游目录 `img2threejs/`，并把该物件规格放入 `part-build/part.json`。模型函数名换成生成的 TS 文件实际导出的名字。

```sh
python img2threejs/forge/stage3_build/generate_threejs_factory.py part-build/part.json --out part-build/part.ts --blocked-report part-build/missing.json
npm install --prefix part-build esbuild@0.25.12 three@0.160.1
node scripts/bundle_factory.mjs part-build/part.ts createYourPartModel song-world/prop.js
```

最后一条只导出建模函数 `createProp`，核心 `three` 仍由工程自己的 import map 提供。在 `world.js` 导入 `createProp`，创建物件后取包围盒、核对尺度和底面。给整个工厂结果套定位组，保留工厂内部的局部支点与节点；盘上道具挂 rotor，静止轴座挂 fixed。切到侧向盘角检查把手、边厚、接触阴影。打包自己作品的规格、TS 源码、已编译 JS 及其实际依赖的本地纹理。编译工具只需在制作机上准备，观众打开离线工程可直接播放。[上游工厂生成器](https://github.com/img2threejs/img2threejs/blob/0c0c49bc168e648dbaf9c8c080474de0b3a941b6/forge/stage3_build/generate_threejs_factory.py)
