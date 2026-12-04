# 唱片微缩世界 · Paper Vinyl

一个用纯 Three.js 制作旋转唱片微缩动画的 Agent Skill。唱针落入沟槽后，盘面上的地形、建筑和道具随第一圈转动依次展开。整机镜头记录唱片转过侧背时的遮挡、倒影和光影变化，重拍由撞岸、触水或机关接触来承接。

当前版本为 **4.2.0**。本版增加了水面制作与验收指南，覆盖浪脊抵达岸脚的时刻、飞沫脱离岩岸后的运动，以及唱片转动时的实体倒影与直接高光。[水景指南](skills/paper-vinyl/references/water-and-shore.md)

## 安装与调用

在目标项目执行下列命令，将技能安装到 Codex。

```sh
npx --yes skills add Rain-dust/paper-vinyl --skill paper-vinyl --agent codex --copy --yes
```

也可克隆仓库或下载主分支 ZIP，把完整的 `skills/paper-vinyl/` 复制到目标项目的 `.agents/skills/paper-vinyl/`。打开新会话后调用 `$paper-vinyl`。[主分支 ZIP](https://github.com/Rain-dust/paper-vinyl/archive/refs/heads/main.zip) · [技能入口](skills/paper-vinyl/SKILL.md)

> 用 `$paper-vinyl` 根据这段音乐做一支 Three.js 唱片微缩短片。让盘面从空盘落针后逐段展开，先给我看一张整机参考图。选一个看得清的实物接触承接重拍。

## 本地试跑

需要 Python 3.10+、支持 WebGL 2 的 Chromium，以及在 PATH 中可用的 FFmpeg 和 FFprobe。从仓库根目录用随包的原创六秒节拍练习生成工程。

```sh
python skills/paper-vinyl/scripts/new_project.py --demo --out ../paper-vinyl-study
cd ../paper-vinyl-study
python -m pip install -r requirements.txt
python serve.py
```

浏览器预览支持音频播放和跳播。另开终端，在生成的工程目录抽帧、锁定时刻比较盘角，或导出带声成片。示例的时间参数对应六秒练习。

```sh
python sample_frames.py --at 4.2 --yaw-deg -25 0 25 --out angles
python export_movie.py --width 1920 --fps 60 --out film.mp4
```

用自己的录音时，先确认选段，再通过工程生成器的 `--audio` 和 `--score` 传入录音与起音表。浏览器使用仓库附带的 Three.js 模块。[从录音到成片](skills/paper-vinyl/references/production.md) · [首轮试片与成片核验](skills/paper-vinyl/references/first-delivery.md)

## 制作参考

- [先听一段，再决定场所与动作](skills/paper-vinyl/references/music-led-worlds.md)
- [唱片转过侧面后的光影与动效](skills/paper-vinyl/references/turning-light-and-motion.md)
- [从实际起音排出预备、接触和余韵](skills/paper-vinyl/references/beat-rehearsal.md)
- [早期纸剧场版本与演示](https://github.com/Rain-dust/paper-vinyl/tree/a38330a662d8448e935efc8f61f64bd7e27fec90)

Paper Vinyl 采用 MIT 许可。随附的 Three.js 和 img2threejs 子集保留各自的来源和许可。[Paper Vinyl](LICENSE) · [Three.js](skills/paper-vinyl/assets/three-runtime/vendor/THREE-LICENSE.txt) · [img2threejs](skills/paper-vinyl/scripts/vendor/img2threejs/ORIGIN.txt)
