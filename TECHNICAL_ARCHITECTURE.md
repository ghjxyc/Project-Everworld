# Technical Architecture

- 状态：Phase 02 Baseline（`VERIFIED`）
- 更新时间：2026-12-29
- 产品约束：PC 浏览器优先、键鼠优先、TypeScript + Three.js + WebGL、单人优先预留联机扩展；静态托管优先兼容 GitHub Pages（`base: './'`）。

## 1. 技术选型（已验证）

| 领域 | 当前决策 | 状态 | 说明 |
| --- | --- | --- | --- |
| 语言 | TypeScript 6，`strict` | `VERIFIED` | `tsc --noEmit` 通过 |
| 构建 | Vite 8.4.6 | `VERIFIED` | 生产构建 342 ms；单 JS chunk 674.23 kB（gzip 176.15 kB），分包列入优化 |
| 3D 渲染 | Three.js 0.188.0 + WebGL2 | `VERIFIED` | 无头 Edge ANGLE D3D11 实测；`EffectComposer` + `RenderPass` + `UnrealBloomPass(0.34, 0.55, 0.68)` + `OutputPass`；ACES Filmic，曝光 1.06，sRGB 输出，`PCFShadowMap` 2048 阴影 |
| 物理 | 自写 2D 圆/AABB 碰撞 + 地形高度场 | `VERIFIED` | 圆形/箱形碰撞体共 127 个；2 次迭代推出与滑移；世界边界夹紧；台阶/涉水/深水阻挡内置在玩家控制器 |
| 状态 | `App` 内显式状态机 + 纯逻辑模块 | `VERIFIED` | `loading → title → intro → playing ↔ paused → complete → playing/title`；未引入外部状态库 |
| 存档 | IndexedDB（主）+ localStorage（回退） | `VERIFIED` | `everworld-save` / store `saves` / key `slot-1`；1.8 s 超时回退；`schemaVersion: 1`；`parseSaveGame` 校验与默认值修复 |
| 音频 | Web Audio API 程序化合成 | `VERIFIED` | 首次用户手势 `unlock()`；风声/树叶/和声/脚步/涉水/落地/信标琶音/星门和弦；AudioContext 实测 `running` |
| UI | 原生 DOM/CSS + Canvas2D 小地图 | `VERIFIED` | 无 React；`ui.ts` 通过 `UIHooks` 与 `app.ts` 解耦；标题/序章/HUD/暂停/完成 |
| 单元测试 | Vitest 5.1.2 | `VERIFIED` | 5 files / 20 tests |
| 浏览器端到端 | Playwright Core 1.66.1 + 本机 Edge | `VERIFIED` | 62 项断言；1440×900 无头；真实键盘/鼠标/IndexedDB/WebGL2 |
| 静态检查 | ESLint 10 + typescript-eslint | `VERIFIED` | 0 错误 0 警告 |
| 自动化 | GitHub Actions | `IMPLEMENTED` | `.github/workflows/ci.yml`：lint → typecheck → test → build；不依赖本机 Edge |
| 托管 | GitHub Pages | `PLANNED` | 静态路径已兼容；待部署与在线实测 |

## 2. Unreal Engine 边界

Unreal Engine 仅可作为未来能力研究，不作为当前浏览器首发实现。若未来确实需要改成 UE 原生 PC 游戏，必须先向用户说明必要性、迁移影响、重构范围、成本、硬件要求与发布方式，并取得明确同意。

## 3. 运行环境基线

### 已验证开发机

- CPU：Intel Core i9-13900HX（24 核 / 32 线程）
- 内存：15.7 GB
- 独立显卡：NVIDIA GeForce RTX 5060 Laptop GPU，8151 MiB 显存，驱动 621.24
- 系统：Windows，PowerShell 7.6.4
- 浏览器：Microsoft Edge 159.0.4402.78（无头 WebGL2 渲染器 `ANGLE ... Direct3D11 vs_5_0 ps_5_0`）

### 目标兼容策略（后续实测）

- 首发优先：当前代与上一代桌面 Chromium（Chrome / Edge），WebGL2 为硬门槛。
- 随后验证：Firefox、Safari。
- 移动端浏览器：在桌面核心稳定后单独立项，必须单独测触控、横竖屏与性能。
- 不满足 WebGL2 时给出明确提示页，不静默黑屏。

## 4. 目录与模块边界（当前实现）

```text
src/
├─ core/
│  ├─ environment.ts     # 运行时能力检测（纯函数 + 浏览器入口）
│  ├─ math.ts            # clamp/lerp/smoothstep/damp/gaussian/shortestAngle/dampAngle/moveToward/createRng/hash2D/valueNoise2D/fbm2D
│  └─ collision.ts       # resolveCircleMovement：圆-AABB 碰撞滑移
├─ game/
│  ├─ config.ts          # 世界半径、水体、玩家参数、三信标/星门/桥/亭/观测站/路径配置
│  ├─ terrain.ts         # 确定性高度场、structureOffsetAt、walkableHeightAt、路径/水体判定（纯函数）
│  ├─ progression.ts     # 目标文案、激活去重、完成/拒绝条件（纯函数）
│  ├─ save.ts            # 存档模型、序列化、校验、pitch 夹取（纯函数）
│  ├─ textures.ts        # Canvas 程序化贴图：地形细节、光晕、接触阴影、符文、星盘广场
│  ├─ sky.ts             # 天空 shader、太阳/半球/轮廓光、阴影、水面 shader、漂浮光尘
│  ├─ nature.ts          # 树/草/花/石/芦苇 InstancedMesh 与风摆，返回 update(time)
│  ├─ structures.ts      # 广场/星门/三信标/亭/观测站/桥/灯柱/围栏；信标/星门的视觉状态机与调试状态
│  ├─ world.ts           # 组装 scene、地形 Mesh、三层山脊、sky、nature、structures、colliders
│  ├─ character.ts       # 程序化旅者与分层动画（待机/步行/疾行/跳跃/落地/披风）
│  ├─ input.ts           # 键盘、鼠标、滚轮、Pointer Lock + 拖拽回退、事件队列
│  ├─ camera.ts          # 第三人称越肩弹簧相机、障碍步进、地形最低高度
│  ├─ player.ts          # 控制器：移动/碰撞/重力/跳跃/台阶/涉水/体力
│  ├─ audio.ts           # Web Audio 程序化音景与事件反馈音
│  ├─ storage.ts         # IndexedDB + localStorage 回退
│  ├─ minimap.ts         # Canvas2D 舆图（烘焙底图 + 动态标记）
│  ├─ ui.ts              # DOM UI 状态与事件钩子（loading/title/intro/HUD/paused/complete）
│  └─ app.ts             # 应用状态机、主循环、相机/世界更新、存档编排、QA API
├─ main.ts               # 入口：引入样式并 startApp()
└─ style.css             # 全部游戏 UI 样式
```

规则：

- 纯逻辑（地形、进度、存档、碰撞、数学）不依赖 DOM 或 Three.js 渲染器，可直接被 Vitest 测试。
- `app.ts` 是唯一编排层；渲染/世界/玩家/相机/输入/UI/音频/存储各自保持单一职责。
- 平台 API（存储、音频、指针锁）在模块内部封装，未来联机/多端通过适配层接入，不污染核心逻辑。
- 所有随机性使用 `createRng` 或确定性哈希，保证地形与场景可复现。

## 5. 主循环与状态机

- `requestAnimationFrame` 驱动；按真实时间戳计算 `dt` 并夹取上限（避免切页后物理跳跃），`playTime` 在游玩状态下累计。
- 每帧顺序：输入消费 → 状态更新（玩家、交互、进度、结构、音频）→ 相机更新（越肩或标题/序章环绕）→ `renderer.info.reset()` → `composer.render()` → debug 快照更新（供 QA API 读取）。
- 状态：`loading`（创建场景）→ `title` → `intro`（5 段，自动/手动推进，可跳过）→ `playing` ↔ `paused`；`playing` → `complete` → `playing`（继续漫步）或 `title`。
- 指针锁丢失自动暂停；Esc 在暂停超过 220 ms 后可恢复，避免与浏览器退出指针锁事件冲突。
- 标题与序章使用围绕星门的电影化摆动镜头，进入 `playing` 后切换为越肩相机并 `snap`。

## 6. 渲染与场景架构

- **天空**：全屏 shader 渐变 + 太阳辉光 + 云层噪声；`SUN_DIRECTION=(-0.42, 0.24, -0.88).normalize()`。
- **地形**：184 段地形网格，`vertexColors` 按高度/坡度/路径/水体着色，叠加程序化细节贴图；`structureOffsetAt` 为广场、星门平台与台阶、亭子、信标台提供精确可行走高度与线性过渡。
- **远山**：三层程序化环形山脊（内半径 86/138/224，脊半径 106/174/262，外半径 128/228/310），顶点色随高度/距离渐变并与雾融合。
- **水体**：镜池水面平面 + 自定义 shader（波纹、深浅色、边缘泡沫），水深由 `terrain.ts` 纯函数计算，涉水/深水阻挡与视觉一致。
- **植被**：InstancedMesh 合批；草丛通过 `onBeforeCompile` 注入风摆；树/石带圆形碰撞（仅较大者）。
- **建筑**：全部由 Three.js 基础几何体 + 程序化 Canvas 贴图/材质组成；星门 portal 为自定义 shader（uniform：`time`、`gatePower`、`innerColor`、`outerColor`；注意 `active` 是 GLSL 保留字，禁止改回）；信标与星门均有 `level/target` 阻尼状态与调试输出。
- **后处理**：Bloom 参数经实测下调避免过曝；`renderer.info.autoReset=false` 以跨 pass 累加统计。
- **光照**：太阳平行光（2048 阴影）+ 半球环境光 + 轮廓光；信标/星门/提灯点光随状态变化；灯柱使用自发光 + 光晕 Sprite。

## 7. 玩家、相机与碰撞

- 玩家胶囊以 2D 圆（半径 0.42）处理水平碰撞，高度由 `walkableHeightAt` 决定地面；上坡/台阶按 `STEP_HEIGHT=0.52` 平滑过渡，下坡按 `SNAP_DOWN=0.46` 吸附，超出则进入重力/跳跃。
- 移动方向由相机 yaw 旋转输入向量；碰撞解算 2 次迭代并夹紧世界半径；涉水按水深限速，超过 `MAX_WADE_DEPTH=0.88` 禁止继续深入。
- 体力：100 上限，疾行 17/s 消耗，停止后 12.5/s 恢复；耗尽进入 `exhausted`，需恢复阈值后解除。
- 相机：目标点在玩家 `+ (0, 1.48, 0) + right*0.56`，默认距离 4.35（2.8–6.4），pitch `[-0.2, 0.92]`（正值为相机升高俯视），yaw 右移减小；阻尼跟随；沿玩家→相机方向步进检测大型障碍并贴地抬高；`snap` 用于读档/传送后避免跨越。

## 8. 状态与存档

- `SaveGame`：`schemaVersion: 1`、`savedAt`、`player{x,z,yaw,stamina}`、`camera{yaw,pitch,distance}`、`progress{activatedBeacons,gateCompleted}`、`stats{playTime,distanceTraveled}`、`settings{audioEnabled}`。
- 写入：自动存档（新游戏进入、信标激活、星门完成、每 20 s、暂停、返回标题、开始旅程）+ 手动存档（暂停面板）。
- 读取：启动时从 IndexedDB 读取并缓存；校验失败或不支持版本时忽略并回退默认状态；继续旅程会恢复玩家位置/朝向、相机 yaw/pitch/distance、体力、进度、设置，并对三座信标与星门调用 `immediate` 级视觉恢复，HUD 与舆图同步。
- IndexedDB 不可用或超时（1.8 s）时回退 localStorage；标题“继续”按钮由缓存有效存档决定。

## 9. 输入、UI 与音频

- 输入模块把键盘/鼠标事件转为瞬态队列（跳跃、交互、暂停、视角增量、滚轮缩放），指针锁优先、拖拽回退；Esc 仅在 `enabled` 且游戏中入队暂停。
- UI 不直接访问游戏对象，只通过 `UIHooks` 回调（开始/继续/序章结束/恢复/存档/返回标题/静音/继续漫步）与 `app.ts` 通信；HUD 每帧只做必要的文本/样式更新。
- 音频全部由 Web Audio 振荡器/滤波噪声/延迟节点合成，无外部音频文件；首次点击开始时 `resume()`；静音通过总增益与状态控制，不中断节拍器。

## 10. 验证策略

| 层级 | 工具 | 当前状态 |
| --- | --- | --- |
| 静态检查 | ESLint | 已接入且通过 |
| 类型检查 | `tsc --noEmit` | 已接入且通过 |
| 单元测试 | Vitest | 20 个测试通过 |
| 生产构建 | Vite build | 通过 |
| 浏览器端到端 | Playwright Core + Edge | 62/62 通过；截图 + JSON 证据 |
| 远程 CI | GitHub Actions | 工作流已推送运行，结论见 `TEST_REPORT.md` §6 |
| 部署验证 | GitHub Pages + 在线打开 | 未开始 |

`npm run verify` / `npm run ci` 是本地质量门；`npm run smoke` 为真实浏览器门；任一失败不得声称 `VERIFIED`。

## 11. 技术风险与应对

| 风险 | 影响 | 应对 |
| --- | --- | --- |
| 内容与系统过度扩张 | 首发长期不可玩 | 以垂直切片为闸门；Phase 03 不扩图，先打通玩法闭环 |
| 程序化美术接近写实上限 | 不达质量目标 D | Phase 03 起提升角色细分/布料/动画与植被层次；必要时经用户确认引入合规外部资源并登记许可 |
| 单 chunk 674 kB、场景启动集中创建 | 首屏等待、内存 | Phase 03/06 做代码拆分、按需初始化与真实冷启动/内存采样 |
| Bloom/发光过曝影响可读性 | 高质量画面观感 | 已下调一轮；后续做动态曝光/交互镜头并纳入截图回归 |
| 浏览器性能/内存限制 | 掉帧、崩溃 | 设定 1080p 60 fps 预算，记录 draw calls/三角面/帧时间 P50/P95；实例化、分级降级 |
| 无头测试与真实体验差异 | 自动化全绿但手感不佳 | 自动化证明流程与状态；手感/美术/乐趣仍需用户实机反馈，Phase 03 建立真实 GPU 采样 |
| CI 环境无本机 Edge | 远程 CI 只能跑逻辑与构建 | CI 只跑 lint/typecheck/test/build；浏览器端到端保留本地 `npm run smoke` |
| 指针锁/Esc 浏览器差异 | 暂停/恢复体验不一致 | 已有拖拽回退与暂停防抖；Phase 06 做跨浏览器矩阵 |
| GitHub 不可用/权限不足 | 无法保存或发布 | 本地 Git 始终完整；远程失败明确报告不伪装成功 |
