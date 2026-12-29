# Project Everworld · 图形与资产管线研究（Phase 03）

> 状态：Phase 03-A 写入的长期技术研究基线。当前切片仍以**程序化几何 + PBR 材质 + PMREM 环境光**为主，本文件定义向高品质浏览器资产过渡时的选型、接入点与性能预算。未落地的能力在文中明确标注「待接入」，不代表已完成。

## 1. 现状盘点（Phase 03-A 实测基线）

| 能力 | 现状 | 位置 |
| --- | --- | --- |
| 渲染器 | Three.js 0.188 / WebGL2 / ACESFilmic / PCFShadowMap / `info.autoReset=false` | `src/game/app.ts` |
| 后处理 | `RenderPass → UnrealBloomPass(0.34, 0.55, 0.68) → OutputPass` | `src/game/app.ts` |
| 环境光照 | 程序化暮色穹顶 + 暖主光 + 冷补光经 `PMREMGenerator.fromScene` 烘成 `scene.environment`（0.42 强度） | `src/game/environment.ts` |
| 角色 | 程序化骨架分组（躯干/四肢/斗笠/披风/佩剑），`MeshPhysicalMaterial` 金属与布料，逐步动画状态 | `src/game/character.ts` |
| 植被 | 程序化树冠/松树/岩石/草丛，逐株网格（未用 InstancedMesh） | `src/game/nature.ts` |
| 骨骼动画架构 | `RiggedCharacterSystem` 适配器（GLTFLoader / DRACOLoader 动态导入 + AnimationMixer）已通过类型检查，尚无实际 GLB 接入 | `src/game/assetPipeline.ts` |
| 性能监控 | 帧/CPU/渲染耗时窗口均值与 P95、draw calls、三角面、点、几何/纹理数、JS Heap 趋势、场景加载耗时；GPU timer 扩展缺失时为 `null`，显存恒为 `null` | `src/core/perf.ts` |

Phase 03-A 在本地 Edge 159 + RTX 5060 Laptop（ANGLE D3D11）1080p 有头窗口实测：draw calls 345–584，三角面 39.8 万–41.5 万，帧间隔 p95 4.3 ms（240 Hz 显示器，rAF 240 fps），CPU 帧内 JS 1.0–1.4 ms，`composer.render` 调用 0.9–1.3 ms，JS Heap 17–29 MB 锯齿波动、24 秒长时净变化 −1.76 MB。详见 `docs/evidence/phase03a-perf-headed.json`。

## 2. 推荐的资产与渲染管线

### 2.1 模型与骨骼动画

- **格式**：统一 glTF 2.0 二进制 `.glb`；静态景件可保留 Draco 或 Meshopt 压缩，蒙皮角色使用标准 `JOINTS_0 / WEIGHTS_0`，单角色骨骼数控制在 60 以内、单网格蒙皮权重 ≤ 4。
- **加载**：`GLTFLoader` 作为入口，配 `DRACOLoader`（几何压缩）与 `MeshoptDecoder`；贴图走 `KTX2Loader` + Basis Universal（见 2.2）。生产环境把 decoder 复制到 `public/decoders/`，避免依赖外网 CDN。
- **动画**：`THREE.AnimationMixer` + 命名 clip 约定（`idle` / `walk` / `run` / `jump` / `fall` / `attack_light_1..3` / `attack_heavy` / `dodge` / `hurt` / `dead`），由 `CharacterSystem` 适配器将现有 `CharacterActionState` 映射到 clip 交叉淡入淡出（0.12–0.18 s）。根运动（root motion）仅用于处决类动作，位移由 `player.ts` 物理驱动，避免双份位移。
- **接入约束**：`assetPipeline.ts` 中 `RiggedCharacterSystem.play()` 对同名 once 动作不会自动重播，接入真实 GLB 前必须补 `action.reset()` 或按动画实例 ID 触发；`loadRiggedGltf` 目前未在主循环预热。
- **降级策略**：GLB 加载失败或超时（建议 8 s）时回退到当前程序化 `createCharacter()` / 敌人程序化模型，保证可玩。

### 2.2 PBR 材质与纹理

- **材质**：统一 `MeshStandardMaterial`（大多数表面）/ `MeshPhysicalMaterial`（车漆级清漆、湿润石板、金属刃口、布料 sheen）；不使用 `MeshBasicMaterial` 作为主材质（仅用于发光精灵/天空）。
- **纹理通道**：glTF 标准 ORM 打包——R=环境光遮蔽、G=粗糙度、B=金属度；法线用 OpenGL 约定。贴图压缩为 KTX2/Basis：BC7/ASTC 4×4 给 PC 主表面，较小 UI/贴花用 ETC1S。
- **分辨率预算**：主角 2K × 4 张；主要建筑/地形 splat 2K；普通道具 512–1K；全部经 `renderer.initTexture` 预热，避免首帧卡顿。
- **颜色空间**：颜色贴图 `SRGBColorSpace`，数据贴图线性；输出保持 `ACESFilmicToneMapping` + `OutputPass`。

### 2.3 环境光照与天空

- **IBL**：Phase 03-A 已用 PMREM 把程序化暮色场景烘成环境贴图。后续把天空升级为物理天空（Preetham / Hosek-Wilkie 近似或程序化 Rayleigh + Mie 着色器），每 2–4 秒或在昼夜时段切换时重烘一次 PMREM（分辨率 256，保持低成本），不逐帧重烘。
- **直接光**：保留暖色主平行光（投影）+ 冷色半球/补光。建筑与树影使用三级级联阴影（CSM）是下一阶段候选；在单切片规模下先保持 2048 阴影贴图 + 约 70 m 覆盖半径。
- **昼夜与天气**：世界时间系统（Phase 03-C）输出太阳高度角、色温、雾色与曝光目标，由环境模块插值；室内/遗迹用局部点光 + 体积雾近似。

### 2.4 植被与场景密度

- **InstancedMesh**：草丛、花、灌木、碎石改为按区块实例化（每区块 ≤ 1500 实例，按玩家位置 3×3 区块流式加载），目标是把当前逐株网格的 draw call 从数百降到 30 以内。
- **LOD**：树木 3 级 LOD（0–25 m 全模、25–60 m 简化冠层、60 m+ billboard/交叉面片），通过 `THREE.LOD` 或自写距离切换；风摆用顶点着色器在 `onBeforeCompile` 中按世界坐标相位偏移，避免每帧 CPU 更新实例矩阵。
- **草地**：近景 12–18 m 用实例化草叶 + 顶点风；中景用地面草色贴图混合。透明植被禁用阴影投射或使用 alpha test 低模。

### 2.5 后处理与抗锯齿

- 现有链：`RenderPass → UnrealBloomPass → OutputPass`；PC 端渲染分辨率按 `min(devicePixelRatio, 1.75)`，1080p 目标下实测余量充足。
- 候选增强（按性价比）：SMAA/FXAA（若像素比 1 时锯齿明显）→ GTAO/SSAO（需评估 GPU 帧时间，当前无 GPU timer 时以 CPU 与帧间隔回归为准）→ 轻量体积光/尘埃粒子 → 色调映射后色彩分级 LUT。
- 避免无节制堆叠 pass：每个新 pass 必须附带 A/B 实测帧时间与 draw call 变化，并保留低画质预设开关。

## 3. 资产管线落地步骤（Phase 03-B 之后）

1. **P0（架构就绪，已完成）**：`ASSET_MANIFEST`、`loadRiggedGltf`、`createRiggedCharacterSystem`、PMREM 环境光、性能监控与 QA 接口。
2. **P1（主角替换）**：制作/采购原创主角 GLB（含 12 个动画 clip）→ 放入 `public/assets/characters/` → 用 `loadRiggedGltf` 加载并用 `createRiggedCharacterSystem` 替换程序化角色 → 保留失败回退 → 截图与性能对比。
3. **P2（环境升级）**：InstancedMesh 植被 + 树木 LOD + splat 地形材质 + KTX2 贴图；记录 draw call / 三角面 / 显存（若仍不可得则标记 null）。
4. **P3（敌人与 NPC）**：同类 GLB 管线；敌人动画状态机复用 clip 映射；NPC 支持待机/行走/交谈头部追踪。
5. **P4（后处理精修）**：在 P1–P3 稳定后引入 GTAO/SMAA 与画质档位。

## 4. 性能预算与门禁（1080p / 60 FPS）

| 指标 | 切片目标 | 全量区域预警 | 说明 |
| --- | --- | --- | --- |
| 帧间隔 p95 | ≤ 16.7 ms | > 16.7 ms 连续 3 秒 | 有头 GUI 实测；无头数据仅作功能冒烟 |
| CPU 帧内 JS | ≤ 4 ms | > 6 ms | 含游戏逻辑 + composer 调用 |
| Draw calls | ≤ 550 | > 700 | 切片当前 345–584 |
| 三角面 | ≤ 60 万 | > 80 万 | 切片当前约 40 万 |
| JS Heap | 稳态 20–40 MB | 30 分钟净增长 > 20% | 长时采样，排除 GC 锯齿 |
| GPU 帧时间 | 记录值（可用时） | > 16.7 ms | `EXT_disjoint_timer_query_webgl2` 不可用时为 `null`，不估算 |
| GPU 显存 | 不可得 | — | WebGL 无可靠接口，恒为 `null` 并注明 |
| 场景加载 | ≤ 2.5 s（本地） | > 4 s | 首帧渲染完成前计时 |

**规范**：任何性能结论必须来自有头浏览器的真实采样（`npm run perf`）或真实设备；无头冒烟（`npm run smoke`）中的 `fps` 与 `perf` 字段只用于确认监控链路与渲染统计存在，禁止当成实机性能。

## 5. 参考

- Three.js 文档：`GLTFLoader`、`DRACOLoader`、`KTX2Loader`、`AnimationMixer`、`SkinnedMesh`、`PMREMGenerator`、`InstancedMesh`、`LOD`、`MeshPhysicalMaterial`、`EffectComposer`、`UnrealBloomPass`、`OutputPass`（https://threejs.org/docs/）
- glTF 2.0 规范：https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html
- Basis Universal / KTX2：https://github.com/KhronosGroup/KTX-Software
- Draco：https://github.com/google/draco
- WebGL 扩展 `EXT_disjoint_timer_query_webgl2`（GPU 计时可用性因浏览器/驱动而异）