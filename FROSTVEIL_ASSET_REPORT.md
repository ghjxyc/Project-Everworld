# 霜垣盐原原创 3D 资产报告（FROSTVEIL_ASSET_REPORT）

- 阶段：Phase 08-C（v1.1.0 候选）
- 生成方式：仓库内零依赖程序化资产管线 `tools/assetgen/`（`glb.mjs` + `geometry.mjs` + 新增 `build-frostveil.mjs`），全部顶点/法线/顶点色由代码生成。
- 授权：全部为 Project Everworld 原创（author-owned），无任何第三方模型、贴图、字体或动作；随仓库与 GitHub Pages 发布。登记同步于 `public/assets/models/ASSET_SOURCES.md` 与 `asset-manifest.generated.json`。

## 1. GLB 资产清单（本阶段新增 2 个）

| 名称 | 文件路径 | 生成方式 | 面数 | 材质 | 文件大小 | 原创 | 许可 | 游戏内用途 / 实例数 | fallback |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 晶盐簇 `FrostSaltSpire` | `public/assets/models/frostveil-salt-spire.glb` | `node tools/assetgen/build-frostveil.mjs`；六棱分段主晶 + 4 根倾斜副晶，`latheY`/`rotatePoints`/`toSoup`，顶点色冷白—冰蓝渐变 | 128 tris（单簇） | 1 个 PBR 材质（vertexColors，roughness 0.36，metalness 0.06） | 16,576 B（sha256 `ac3e286ab81603fdf8d3ba9107bb13358015704c6c8d56429e61df3ab93e9193`） | 是 | Original work — Project Everworld (author-owned) | `InstancedMesh` 72 实例（共 9,216 tris，1 draw call），分布盐镜盆地外缘与听风脊坡地，避开主路径/观星台/盆地低洼 | 程序化六棱晶柱几何 + 顶点色 PBR 材质（同 72 实例） |
| 旧观星台星晷拱门 `FrostveilObservatoryArch` | `public/assets/models/frostveil-observatory-arch.glb` | 同上；阶梯基座/双残柱/横梁/破损侧板/星铜星环/中央星晷方尖，`latheY`/`boxSoup`/`torusY`/`rotatePoints`，顶点色 | 1,148 tris | 2 个 PBR 材质（`FrostWeatheredStone` roughness 0.9、`FrostStarBronze` roughness 0.48 / metalness 0.55，均 vertexColors） | 133,904 B（sha256 `9d2bfebf95a432173da17242ffb40b4f4470e90c6466b7455bf434803c6f0b7b`） | 是 | Original work — Project Everworld (author-owned) | 旧观星台 (-10,-174) 单实例，2 draw calls；双柱参与相机/步行碰撞；星晷交互点位于拱门南侧 (-10,-168.6) | 程序化石台/双柱/横梁/星环/方尖（5 个 Three.js 基础几何） |

- 两个 GLB 均无纹理贴图（仅 `POSITION` / `NORMAL` / `COLOR_0`），避免额外纹理上载与闪烁。
- 首次进入霜垣盐原时由 `loadRiggedGltf`（`assetPipeline.ts` 的 GLB 加载器）异步加载；区域退出时克隆的几何/材质由区域 `ResourceScope` 释放。
- 加载失败/被阻断时不抛到页面：盐晶与观星台各自独立 catch 并使用程序化 fallback；已由 `scripts/browser-phase08c-fallback.mjs` 通过 Playwright 阻断 2 个 GLB 请求实测（见 §4）。

## 2. 程序化场景资产（无外部模型/贴图）

| 资产 | 实现 | 面数/规模 | draw calls | 材质/说明 |
| --- | --- | --- | --- | --- |
| 霜垣盐原地形 | `terrain.ts` `frostveilHeightAt` + `world.ts` 地形网格（176×356 m，180×256 段） | 92,160 tris（整张地形，含星岚/湿地） | 1 | 顶点色盐壳/盐镜/风蚀岩/路径配色，与地形碰撞同源 |
| 盐镜反光面 | `frostveil.ts` `CircleGeometry(12.8, 40)` | 80 tris | 1（透明） | `MeshStandardMaterial` 冷青 opacity 0.3 / roughness 0.2 / metalness 0.35，`depthWrite=false`、polygonOffset 防 z-fighting，不投/收阴影 |
| 风蚀岩 | 46 个 `InstancedMesh` 变形二十面体 | 约 46×320 tris ≈ 14,720 tris（实例化） | 1 | 顶点色灰蓝 PBR（roughness 0.96），避让路径≥3.8 m、盐镜中心与观星台 |
| 北门门柱/路碑 | 圆柱×2 + 八面体帽×2 + 路碑盒 | 约 100 tris | 3（合组） | 暗石/星铜材质；门柱/路碑圆形碰撞 |
| 盐镜刻痕石环 | 十边基座 + 圆环 | 约 80 tris | 2 | 石+星铜，圆形碰撞半径 1.2 m |
| 听风石 | 六棱石柱 + 1.35π 圆弧风向仪 | 约 70 tris | 2 | 暗石+星铜，圆形碰撞半径 0.58 m |
| 星晷冷光 | `Sprite` + `createGlowTexture()` | 2 tris | 1（加法透明，仅校准时可见） | 纹理/材质由区域作用域持有，退出释放 |

- 所有新场景资源合计约 10–12 draw calls（含 GLB 2、盐晶 1、风蚀岩 1、盐镜 1、地标小型网格若干、星环 Sprite 1）；region 入口加载实测可在 20 s 超时内完成（E2E 实际等 `status==='ready'`，无错误）。

## 3. 运行时统计（E2E 实测）

- `scripts/browser-phase08-e2e.mjs`（本地无头 Edge 1280×720，功能 E2E，非真人试玩）：
  - 进入盐原后 `frostveil.system.status = 'ready'`，`saltSpireSource = 'glb'`，`observatorySource = 'glb'`，`saltSpires = 72`，`windRocks = 46`。
  - 场景截图证据：`docs/evidence/phase08c-frostveil-gate.png`、`phase08c-frostveil-basin.png`、`phase08c-frostveil-ridge.png`、`phase08c-frostveil-observatory.png`（均由自动打开真实页面后截图）。
- `scripts/browser-phase08c-fallback.mjs`：阻断 `**/assets/models/frostveil-*.glb` 后，`saltSpireSource='procedural'`、`observatorySource='procedural'`、`saltSpires=72`、`windRocks=46`，交互/加载不中断，`pageErrors=[]`；证据 `docs/evidence/phase08c-fallback.json` + `phase08c-frostveil-fallback.png`。
- 区域资源作用域：GLB 模式下活动资源约 30 项（18 geometry / ~10 material / 2 other / 1 texture 等，按实际 `scope.liveByKind`），退出后 `liveResources=0`；再进入项数与三角面一致（见 `PHASE_08_A_REPORT.md` / `PHASE_08_D_REPORT.md`）。

## 4. 回退与稳定性说明

- GLB 解析成功但盐晶网格缺失时抛错进入程序化分支，不会留下半初始化区域。
- 观星台 GLB 的几何/材质由区域作用域登记，退出时先移除场景根节点再释放；异步加载期间若玩家离开区域，`loadToken` 使晚到结果立即 `dispose()`，不会把资源挂回已卸载区域。
- 盐晶几何克隆与观星台所有权分离：盐晶 GLB 仅取首个网格几何克隆，原解析资源立刻释放；观星台保留场景对象并把其几何/材质登记到作用域。
- 未使用任何外部下载模型、图片贴图、第三方插件或付费资产。