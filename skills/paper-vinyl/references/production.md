# 从录音到本地 Three.js 成片

下列命令中的技能目录指包含 `SKILL.md` 的目录。浏览器播放使用 Python 3.10+、Chromium 和 WebGL 2。导出还需 PATH 中的 FFmpeg、FFprobe，以及随工程列出的 Python 依赖。Three.js 模块与许可随包，预览和渲染不需联网。

## 创建工程

先用本地录音定选段，保存原曲入点与出点。已有认可的 AAC 片段直接交给创建器；要从长录音剪取一段时，先用 FFmpeg 精剪一次。示例中的起点和长度换成本曲的乐句。

```sh
ffmpeg -i song.wav -ss 00:01:12.250 -t 24 -map 0:a:0 -vn -c:a aac -b:a 256k music.m4a
python scripts/new_project.py --audio music.m4a --score score.json --out ./song-world
```

拍表以**片段第零秒**为原点，例为 `{"duration":24,"events":[{"t":0.64,"force":0.8},{"t":1.31,"force":1}]}`。可先省略 `--score`，创建器读出音频长度，留下空事件表供排练。可在拍表根级写入可选的正数 openingSeconds，单位为秒，表示从落针开始至首圈展开减速完成的预算；以这一首的首句来定。模板预留一圈和 1.26 弧度的展开行程，更长的机构可在 player.js 与 world.js 一起调。每行给出已复核的起音和 0–1 之间的力度，实际休止保留空隙。`pulse_score.py` 的候选需要听辨后从 `onset_seconds` 转入此表。不确定如何运行时，可在技能目录用 `python scripts/new_project.py --demo --out ./pulse-study` 跑通随包六秒原创节拍练习。默认的悬铃只用来检查机件与节奏，新歌重画场所和承拍主体。

## 编辑与预览

在生成的工程目录运行 `python serve.py`，或在 Windows 双击 `start.cmd`。底部原生音频条支持拖动定位。

| 文件或接口 | 修改位置 |
| --- | --- |
| `world.js` | `buildWorld({THREE,scene,camera,fixed,rotor,renderer,score,deckY,revealAt})` 可异步装载本地资源，返回 `(seconds,{angle,angleAt,rest})=>{}`。将盘上实体挂到 rotor，将底座、针轴、背板等挂到 fixed。盘顶是 Y=0.474，圆盘半径 2.58，初始机位朝向盘心。用 revealAt(x,z,seconds,弧度宽度,延后弧度=0) 获取该支点从首次过针起的展开进度。x、z 用盘面局部坐标，宽度取正值。从支点起动，基础展开后再启动附件。 |
| `player.js`、`pickup.js` | 机位、转速、落针、机壳、灯光。按最高状态调画幅。针尖为 `arm.userData.contact`，播放时比较其世界高度与盘面，检查唱头内缘在各高度的扫掠间隙。 |
| `score.json`、`music.m4a` | 片段秒数、起音和实际音频。修片时保留已确认版本。 |
| `window.drawFrame(t*30, png, rest)` | 播放根据音频时钟，导出根据帧号，二者调用同一个场景函数。30 是接口时基，60 fps 时相邻帧输入相差 0.5。风、火星、粒子和分区展开都应支持任意顺序跳时。 |
| `window.drawAngleStudy(t*30, yawDegrees, rest)` | 固定时间和展开进度，在实际盘角上增加指定角度。相机、世界光保持原位，盘上光源随盘，返回该角度的 PNG。恢复正常渲染只需再次调用 drawFrame。 |
| 辅助特效 | 需要水与火时可复制技能 `assets/effects/` 中对应模块及共享的 `optics.js`。[接线方式与镜像对照](three-short.md) |

## 排练与成片

在**生成的工程目录**运行。首轮先按整机机位排难句，用实际盘角核对哪个物件起作用，缩小画面还能看清。要对照同一事件，把该物件的动作按 `rest` 固定到休止姿态，保留盘转、相机与其余物件。

```sh
python -m pip install -r requirements.txt
python sample_frames.py --at 0 0.5 1.8 3.6 5.5 --out frames
python sample_frames.py --at 4.2 --yaw-deg -25 0 25 --out angles
python export_movie.py --start 1 --length 3 --width 960 --fps 60 --out phrase.mp4
python export_movie.py --width 1920 --fps 60 --out film.mp4
```

锁时改角的示例使用满景时刻，实际工程应改为本曲的满景秒数和最易露馅的两个方位。比对同一物体上的影边、高光与遮挡。[实帧观察方法](turning-light-and-motion.md)

默认先探测 WebCodecs 的 H.264 支持。浏览器编码器不可用时可显式选 `--encoder ffmpeg`，由相同 Three.js 场景逐帧输出 PNG，再交给 FFmpeg 编码。非标准 Chromium 路径可传 `--chrome`。复查改动时用新输出路径。打包工程时保留 index、JS、音频、拍表、纹理、vendor、服务与导出入口，导出影片和浏览器缓存可单独保存。

## 成片音轨对齐

用 `ffprobe -v error -show_streams -show_format -of json film.mp4` 核对音视频起止、时长、帧率与帧数；再用 `ffmpeg -v error -xerror -i film.mp4 -map 0:v -map 0:a -f null -` 整片解码。完整导出直接复用项目中对齐的 AAC。半拍漂移从素材入点、帧率和 AAC 起始编辑列表查起。若做过音频转换，可从技能目录运行：

```sh
python scripts/check_audio_sync.py --source song-world/music.m4a --film song-world/film.mp4 --anchors 1 3 5 --limit-ms 20
```

把锚点换成实际片长中的可辨事件。实际碰撞时刻另从导出像素找，局部倒影或余波可按设计延迟。换路径解压交付工程，用音频条跳时，再重渲一个相同时刻的实帧。[像素对照与首片登记](first-delivery.md)
