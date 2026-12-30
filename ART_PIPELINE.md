# 原创 3D 美术资产技术规范（ART PIPELINE）— Phase 06 / v0.9.0

> 适用版本：v0.9.0（Phase 05-B 建立，05-C 整合验收；Phase 06 扩展 NPC/敌人骨骼蒙皮资产与预取缓存）
> 适用技术栈：TypeScript 6 + Three.js `0.188.0` + Vite 8（`base: './'`）+ 零依赖 Node 资产生成器
> 配套文档：`docs/GRAPHICS_PIPELINE_RESEARCH.md`（调研草案）、`public/assets/models/ASSET_SOURCES.md`（来源与授权清单）、`PHASE_05B_REPORT.md`、`PHASE_06_B_REPORT.md`（NPC 试点）、`PHASE_06_C_REPORT.md`（敌人试点）、`PHASE_06_FINAL_REPORT.md`

---

## 1. 目标与边界

1. 让 Project Everworld 从“全部程序化几何体”过渡到**可扩展的原创 GLB 资产体系**，同时**保留全部程序化资产作为 fallback**。
2. 资产只替换/增强**外观**，不得改变玩家物理、碰撞半径、战斗时序、数值、存档 schema（保持 `SAVE_VERSION = 6`）或区域布局。
3. 本阶段不引入 Blender / 外部 DCC 依赖；资产由仓库内 `tools/assetgen/` 用纯 Node 脚本生成，完全原创、可复现、可审计。
4. 禁止来源不明或侵权资产；任何外部资产必须先在 `ASSET_SOURCES.md` 登记许可证、作者、修改与再分发许可后才能入库。

---

## 2. 资产格式与目录规范

### 2.1 格式

- 首选 **glTF 2.0 二进制（`.glb`）**，单文件自包含（几何、材质、蒙皮、动画在同一 GLB）。
- 本阶段 GLB 为**未压缩**（不启用 Draco / Meshopt / KTX2），避免引入外部解码器 WASM 与额外网络请求；体积预算内优先简洁可靠。
- 不引入图片贴图：本阶段材质为 glTF PBR metallic-roughness（baseColor / metallic / roughness / emissive），芦苇使用 `COLOR_0` 顶点色 + `vertexColors`。后续若加入贴图，优先 KTX2/Basis 压缩并记录在资产生成器内。

### 2.2 目录与命名

```
tools/assetgen/
  glb.mjs             # 零依赖 glTF 2.0 二进制写入器（accessor/bufferView/material/skin/animation）
  geometry.mjs        # 原创几何构建器（放样、环、法线、顶点色等）
  build-traveler.mjs  # 旅者骨骼 + 14 段动画 + 11 材质
  build-assets.mjs    # 汇总生成 3 个 GLB + asset-manifest.generated.json
public/assets/models/
  traveler-rigged.glb
  wetland-stone-lantern.glb
  wetland-reed-cluster.glb
  asset-manifest.generated.json   # 统计/校验用（bytes/tris/sha256/clips/授权）
  ASSET_SOURCES.md                # 来源、生成命令、许可证、允许修改与发布
```

命名规则：

- 文件名：`<对象>-<描述>.glb`，全小写连字符（`traveler-rigged.glb`、`wetland-stone-lantern.glb`、`wetland-reed-cluster.glb`）。
- 资产清单 ID：`<slot>.<区域/对象>[.<变体>]`，如 `character.traveler.rigged`、`prop.wetland.stone-lantern`、`environment.wetland.reed-cluster`。
- 动画 clip 名：`Idle / Walk / Run / Jump / Dodge / Attack1 / Attack2 / Attack3 / Heavy / Hurt / Dead / Gather / Craft / Rest`（首字母大写；运行时统一转小写匹配）。
- 材质名：语义化英文（`Straw / Cloth / Skin / Leather / Wood / Glow ...`）。

---

## 3. 模型、材质与纹理规范

### 3.1 比例与坐标

- 单位：1 unit = 1 m；导出时应用所有变换（原点在脚底/物体底面中心）。
- 朝向：角色/物件Authoring 约定 **+Z 为正面**；游戏角色 `forward = -Z`，由适配层在皮肤 root 上 `rotation.y = Math.PI` 修正（见 `travelerAsset.ts`）。新资产若不采用 +Z 正面，必须在适配器中显式说明。
- 旅者高度约 1.85 m（含斗笠约 2.0 m），与程序化角色视觉同高；碰撞半径沿用 `player.ts` 既有值，不因换模改变。

### 3.2 材质 / 纹理规范

| 项目 | 规范 |
| --- | --- |
| PBR 管线 | glTF metallic-roughness；Three.js 侧 `MeshStandardMaterial` |
| 每模型材质数 | 角色 ≤ 12（旅者 11）；单物件环境资产 ≤ 4（石灯 3、芦苇 1） |
| 纹理分辨率 | 本阶段 0 贴图；后续：角色 1024²、近景道具 512²、远景/植被 ≤ 256²，优先图集与 KTX2 |
| 顶点色 | 允许（芦苇 `COLOR_0`）；**必须 RGBA 4 分量**（glTF 规范里 `COLOR_0` 为 VEC4；若只有 RGB 需由生成器 `_addColorAccessor` 扩为 RGBA，alpha=1） |
| 发光 | 使用 `emissiveFactor` + `KHR_materials_emissive_strength`；石灯核心 0.85（避免过曝白团） |
| 颜色空间 | 生成器 `srgbToLinear` 写入线性 baseColor；材质名/参数集中写在生成器而不是散落代码 |
| 阴影 | 角色/道具默认 `castShadow=true`；植被实例按距离与性能预算分级投射 |

### 3.3 骨架与动画规范（角色）

- 骨架：23 根骨骼（root / hips / spine / chest / neck / head / 双臂 / 双手 / 双腿 / 双脚 / 斗笠/披风/挂件），全部权重规范化，单顶点 ≤ 4 影响。
- 动画：`THREE.AnimationClip`，在本阶段为程序化关键帧（14 段，时长 0.5–3.2 s）；循环段 `Idle / Walk / Run / Rest`，单次段 `Jump / Dodge / Attack1–3 / Heavy / Hurt / Dead / Gather / Craft`。
- 蒙皮网格：`SkinnedMesh` 设 `frustumCulled = false`，避免包围盒未随骨骼更新导致角色消失。

### 3.4 动画状态机接入（`travelerAsset.ts` + `character.ts`）

- 统一接口：`CharacterSkin { root, mixer?, update(dt, view) }`，由 `character.attachSkin(skin | null)` 挂接；`CharacterSystem` 对外接口、玩家控制器、战斗时序完全不变。
- 状态映射：
  - 循环：`idle / walk / run / rest`；`walk` 与 `run` 的 `timeScale` 按实际移动速度归一（`speed / 3.4`、`speed / 6.4`）。
  - 单次：`jump / attack1..3`（按 `comboIndex % 3`）/ `heavy / dodge / hurt / dead / gather / craft`；单次动作以 **paused + 手动 progress 同步** gameplay 的 `action.progress`，并做交叉淡入；当 gameplay progress 回跳（重播）时自动 `reset().play()` 重播（修复 KI-15）。
  - 缺失 clip：加载时记录 `missingClips`，缺失项回落到程序化骨架状态，不崩溃。
- 回退：加载失败/超时（15 s）时 `app.ts` 保持程序化角色并 `console.warn`；QA `setCharacterAssetMode('auto' | 'procedural')` 可强制切换并验证双向恢复。程序化角色代码不删除。

### 3.5 环境资产接入

- 芦苇：`loadRiggedGltf(wetland-reed-cluster.glb)` → `nature.applyReedAsset(geometry, material)` 替换 `wetland-reeds` InstancedMesh（680 实例）的几何体/材质，**保留实例矩阵与阴影滞回**，dispose 旧程序化几何与材质；失败时保持程序化芦苇。
- 石灯：`environmentAssets.ts` 并行加载芦苇与石灯；石灯按 GLB 每个 primitive 建 1 个 `InstancedMesh`（共 3 个 InstancedMesh、5 个实例：渡口栈桥两端 2、芦苇栈道两端 2、残塔前地面 1），失败时在相同 5 个位置构建程序化石灯 fallback。新增石灯碰撞半径 0.28（仅塔前地面实例与栈道两端甲板边缘外挂实例按位置配置，不阻断既有栈道通行）。

---

## 4. LOD、剔除与碰撞规范

- **LOD 纯函数**（`src/game/lod.ts`）：`nextHysteresisVisibility(showDistance, hideDistance)`、`nextLodTier(full/reduced/hidden + hysteresis)`、`createLodEnvelope()` 缩放淡入淡出。
- 当前分级（Phase 05-A）：
  - 敌人：显示 `show 48 / hide 58 m`；阴影 `full ≤ 36 / reduced ≤ 44 m`。
  - NPC：显示 `show 50 / hide 60 m`；阴影 `full ≤ 32 / reduced ≤ 46 m`。
  - 湿地芦苇：阴影 `< 26 m` 开、`> 34 m` 关（滞回）。
- 原则：
  - 逻辑/AI/交互照常模拟，仅视觉根节点/阴影分级；禁止用 LOD 改变碰撞与可交互范围。
  - 优先距离滞回 + 缩放过渡 + 阴影分级，避免透明淡出导致透明排序和 Draw Calls 增长；不对所有对象盲目加透明材质。
  - 新资产预算：湿地战斗场景 Draw Calls ≤ 933、Triangles ≤ 878,000（有头 1920×1080 基准）。
- 碰撞：玩家/敌人/NPC 碰撞半径固定由玩法层控制；环境 GLB 只添加明确的静态圆形碰撞（石灯 0.28），并在 `PHASE_05C_REPORT.md` 记录测试结果（移动、栈道通行、塔前交互不阻塞）。

---

## 5. 加载、缓存与释放

- URL 构造：`${import.meta.env.BASE_URL}assets/models/<name>.glb`（Vite `base: './'`，兼容 GitHub Pages 子路径）。
- 加载器：`assetPipeline.loadRiggedGltf()` 使用 `fetch(url, { signal })`（默认 15 s 超时）+ `GLTFLoader.parseAsync`；显式 HTTP 错误；GLTFLoader 通过动态 `import()` 拆为独立 chunk（`gltf-loader-*.js`，44.90 kB / gzip 13.16 kB）。
- 时机：首帧 `finalize()` 之后 `window.setTimeout(startPhase05AssetLoad, 0)` 异步加载 3 个 GLB，不阻塞标题与首次可操作；失败自动回退并记录到 `getAssetState()`。
- 缓存：浏览器 HTTP 缓存（默认 `cache: 'default'`）；每个 GLB 单次加载、场景内复用；芦苇通过 InstancedMesh 共享 1 份几何/材质；石灯按材质共享 3 份。
- 释放：`RiggedAsset.dispose()` 遍历释放 geometry/material/texture/skeleton（去重）；`nature.applyReedAsset` 释放被替换的旧几何/材质；热切换（procedural ↔ auto）不重复创建常驻 GLB（加载结果缓存于 `app.ts` 资产状态）。
- 首屏后资产加载实测（headless 05-B E2E）：`asset loadMs ≈ 256.7–309 ms`，3 个 GLB 请求各约 31–38 ms（本地 preview）。

---

## 6. 性能预算（v0.8.0 现行）

| 资产 | 三角面 | 材质/图元 | 实例/渲染方式 | 备注 |
| --- | ---: | ---: | --- | --- |
| `traveler-rigged.glb` | 2,960 | 11 材质 / 11 primitives | 1 个蒙皮角色（透明关闭） | 仅替换程序化旅者视觉 |
| `wetland-reed-cluster.glb` | 98 | 1 材质（vertexColors） | 1 InstancedMesh × 680 实例（66,640 tris 可见） | 替换原程序化芦苇几何 |
| `wetland-stone-lantern.glb` | 456 | 3 材质 / 3 primitives | 3 InstancedMesh × 5 实例（2,280 tris） | 阴影开启 |
| 场景门禁 | — | — | — | `idleOverview` / `wetlandTraversal` / `wetlandCombat` 均 ≤ 933 calls 且 ≤ 878,000 tris |

性能实测数据与 04-C 对比见 `docs/PERFORMANCE.md` §0 与 `PHASE_05C_REPORT.md`。

---

## 7. 版权与授权规范

- 本阶段 3 个 GLB 均为**仓库内原创**：由 `tools/assetgen/` 生成，无第三方几何、贴图、音频、字体或动作数据；作者拥有版权，随项目发布；`asset-manifest.generated.json` 的 `license` 字段与 `ASSET_SOURCES.md` 同步记录。
- 新增外部资产必须：
  1. 在 `ASSET_SOURCES.md` 记录来源 URL、作者、许可证（CC0 / CC-BY / 商业授权等）、是否允许修改与再分发；
  2. 在 `ASSET_MANIFEST` 与 `asset-manifest.generated.json` 写入 `license`；
  3. 保留原始许可证文本（如需要署名则在 `README.md`/`CHANGELOG.md` 署名）；
  4. 禁止使用来源不明、仅限个人使用或禁止再分发的资产。
- 生成资产可重复构建：`npm run assets:build`（`node tools/assetgen/build-assets.mjs`），输出字节与 sha256 记录在 `asset-manifest.generated.json`。

---

## 8. 验收检查清单（新资产入库前）

- [ ] `npm run assets:build` 可复现生成，`asset-manifest.generated.json` 更新。
- [ ] `tests/phase05b.test.ts` 的 GLB 头、统计、clip 名称校验通过。
- [ ] `npm run ci` 通过（ESLint / tsc / Vitest / Vite build）。
- [ ] `node scripts/browser-phase05b-visual-e2e.mjs` 通过（资源 200、状态 loaded/external/glb、截图、procedural↔external 切换、GLB abort fallback）。
- [ ] `PHASE_05B_REPORT.md` / 本文件 / `ASSET_SOURCES.md` 同步更新。
- [ ] 有头性能基准未突破 933 / 878,000 预算（或已在 `docs/PERFORMANCE.md` 记录原因与优化）。

---

## 11. Phase 06-C：湿地游荡者（`mire-marauder`）GLB 规范

- 资产：`public/assets/models/mire-marauder.glb`（`tools/assetgen/build-mire-marauder.mjs` 生成，`npm run assets:build` 复现）。
- 设计：原创苔藓披风湿地劫掠者——驼背苔绿披风（`#36503f`/`#22362c`）、暗绿皮甲、铁灰绿护胸（`#56755c`）与暗色镶边、苍白骨面具与分叉鹿角、琥珀发光双眼（`#ffbd66`/`#ff9a3c`）、双肩芦苇穗（`#8a7a4a`）、破损后披风、右手锈蚀长砍刀（`#9aa1a0`，余烬微光）。朝向 `-Z` 与敌人系统 `atan2(-dx,-dz)` yaw 约定一致，与程序化游荡者轮廓、配色和动作语言一致。
- 技术：2,320 tris / 10 primitives / 10 材质 / 23 骨骼 / 8 clips / 448,080 B；零外部贴图与第三方资产。
- 动画：Idle 2.4s、Walk 1.0s、Chase 0.66s、Alert 0.42s、Attack 1.67s（0.72s 蓄力抬刀 + 0.95s 落刀/收势，与 `def.windupTime/recoverTime` 精确同进度）、Hit 0.35s、Stagger 0.7s、Death 1.0s。
- 接入：`src/game/enemyAsset.ts` 将同一解析模板用 SkeletonUtils 克隆出 4 个实例，每实例独立 AnimationMixer 与材质克隆（受击闪光/眼焰不串色），几何共享；`enemySystem` 通过 `attachMireMarauderSource` 挂载，AI 状态映射：Alert→Alert、Windup/Recover→Attack（同步进度，命中时刻=逻辑 `hitPlayer` 触发时刻）、Stagger 前 0.28s→Hit 后段→Stagger、Dead→Death、Chase 移动→Chase、Patrol/Return 移动→Walk、其余→Idle。距离 >22m 循环动画 1/2 频率、>36m 1/3 频率（同步姿态每帧求值）。战斗判定、属性、冷却、受击硬直、失衡、脱战、死亡/复活、掉落、营地清场与奖励全部保持原逻辑。
- 回退：GLB 缺失/请求失败/解析失败 → `status='fallback'`，4 个游荡者继续使用程序化模型；缺 clip 逐项回退到可用循环 clip；`setEnemyAssetMode('procedural'|'auto')` 切换。
- 验收证据：`tests/phase06c.test.ts`（4 项）、`scripts/browser-phase06c-e2e.mjs` 15/15、`docs/evidence/phase06c-e2e.json` 与 3 张截图。

---

## 10. Phase 06-B：岑岚（星岚守望者）NPC GLB 规范

- 资产：`public/assets/models/npc-keeper.glb`（`tools/assetgen/build-keeper.mjs` 生成，`npm run assets:build` 复现）。
- 设计说明：原创东方幻想守望者——宽檐斗笠、深青长袍（`#214247`）与暗青内襟、金边（`#d6b170`）、亚麻披肩、皮革腰包、发髻与额前金环、右手长杖（金箍 + 暖金星核）；`+Z` 朝前，23 骨骼（Root/Hips/Spine/Chest/Neck/Head/四肢/Cape 3 段），每个顶点按骨段距离反比双权重蒙皮；10 材质全部无贴图。面数 2,788 tris（预算 ≤4,000），高约 2.15 m（含帽），与旅者（2,960 tris）风格一致。
- 动画 Clip：`Idle`(2.8s) / `Walk`(1.15s) / `Talk`(2.0s，左手叙述手势+点头) / `Turn`(0.85s，原地重心转) / `Rest`(3.4s)。
- 运行时：`src/game/npcAsset.ts`（`createKeeperAssetSkin` / `loadKeeperAsset`）将 clip 映射到 NPC 实时状态：对话→Talk、移动→Walk（速度缩放 0.72–1.35）、休息→Rest、原地转身→Turn（按 turnTimer 同步进度）、默认 Idle；`Glow` 材质 emissive 夜间增强（0.72–1.67×）。`npcSystem.attachSkin/detachSkin` 只替换子模型，保留 LOD、阴影分级、碰撞、日程、对话、任务、存档逻辑。
- 回退：GLB 缺失/请求失败/解析失败 → 保留程序化 keeper，`getAssetState().npcs.keeper.status='fallback'`；动画 clip 缺失 → 逐项跳过并播放可用 clip；`setNpcAssetMode('procedural'|'auto')` 可切换，`dispose:false` 避免共享 handle 误释放。
- 验收证据：`tests/phase06b.test.ts`（3 项）、`scripts/browser-phase06b-e2e.mjs` 12/12、`docs/evidence/phase06b-e2e.json` 与 4 张截图。

---

## 9. 后续扩展建议（Phase 06 候选）

1. NPC（岑岚/闻砚/云朔）与敌人（marauder/sentinel）GLB 皮肤：复用 `CharacterSkin` 与动画 clip 命名规范，逐个替换并保留程序化 fallback。
2. 更多湿地/星岚驿道具（建筑构件、古渡口灯笼、信标底座）：保持单物件 ≤ 4 材质、按 InstancedMesh 布置，先在 `ASSET_MANIFEST` 登记。
3. 若资产量增长：引入纹理图集/KTX2、按区域分包（动态 import 资产清单）、在空闲时预取邻近区域 GLB。
4. 若需要 DCC 工作流：可将本生成器的 glTF 2.0 产物作为 Blender 导入/导出校验基线；外部资产必须走本规范 §7 授权登记。

---

## 11. Phase 07-A：闻砚（星岚工坊匠人）NPC GLB 规范

- 资产：`public/assets/models/npc-artisan.glb`（`tools/assetgen/build-artisan.mjs` 生成，`npm run assets:build` 复现）；3,044 tris / 10 primitives / 10 材质 / 23 骨骼 / 6 clip / 529,204 B；零外部贴图与第三方资产。
- 设计：棕色皮甲与工匠围裙、发髻 + 铜护目镜、背部工具卷、腰带锤、青色 Glow；与岑岚的宽袍斗笠形成守望者/工匠轮廓差异。`+Z` 朝前，风格与旅者/岑岚同一低面数东方幻想语汇。
- Clip：`Idle`(2.8s) / `Walk`(1.15s) / `Talk`(2.0s) / `Turn`(0.85s) / `Rest`(3.4s) / `Work`(2.2s，炉前敲打/检验动作)；`Work` 为 `build-artisan` 中独立 clip。
- 接入：`npcAsset.ts` `loadArtisanAsset/createArtisanAssetSkin` 复用 Phase 06 管线；`npcSystem` 状态路由：白天 activity=work → Work，休息 → Rest，对话 → Talk，移动 → Walk，原地转身 → Turn，其余 Idle；夜间 Glow 增强。
- 回退：GLB 缺失/失败/缺 clip → `status='fallback'` 使用程序化闻砚，仍可对话/日程/任务；`setNpcAssetMode('procedural'|'auto')` 同时切换岑岚+闻砚。
- 验收证据：`tests/phase07a.test.ts`、`scripts/browser-phase07a-e2e.mjs` 21/21、`docs/evidence/phase07a-e2e.json` 与 3 张截图。

---

## 12. Phase 07-B：湿地队长/精英视觉变体说明

- mire-marauder 复用 Phase 06-C `mire-marauder.glb`（2,320 tris / 23 骨骼 / 8 clip），不新增/不重做 GLB；`createMireMarauderSkin(source, variant)` 仅变体缩放、护甲/刃/眼材质色与头部 3 根棘冠（`elite` 1.14× 板岩紫、`alpha` 1.24× 锈红）；地形碰撞、AI、攻击判定、数值、掉落完全共用。
- `enemySystem.mireVariantFor(id)`：mire-1 default、mire-2/3 elite、mire-4 alpha；captain 程序化几何追加三晶冠与双肩甲/肩灯轮廓强化（不动属性）。
- 回退：GLB 解析失败时全部回退程序化视觉（含变体身份仍由 id 决定，不影响 AI/数值）。

## 13. 后续扩展建议

1. 云朔与普通 marauder/sentinel 可继续按本规范 GLB 化，保持每 NPC ≤ 4,000 tris、单物件 ≤ 10 材质。
2. 第三片区域正式立项后，再按已批准的资产预算（见 `PHASE_07_C_REGION_CONCEPT.md` 推荐方案）分批制作；灰盒不产生正式资产。
3. 特效与动画精细度受限于程序化关键帧，后续可在不改碰撞/判定的前提下升级 clip。

---

## 14. Phase 07 资产与画质档位补充（v1.0.0）

- **新增原创 GLB（07-A）**：`public/assets/models/npc-artisan.glb`（闻砚），529,204 B，3,044 tris，10 primitives / 10 材质，23 骨骼，6 clip（Idle,Walk,Talk,Turn,Rest,Work），sha256 `e4d1b936c1c307faee14c76ea96e5fc37a5c5a32402f0f5d741ade2111ff81f0`；生成方式：`tools/assetgen/build-artisan.mjs`（零依赖程序化生成，`npm run assets:build` 输出），原创 author-owned，无第三方模型/贴图；接入沿用 Phase 05/06 的 `assetPipeline.ts`（预取 + 缓存 + GLTFLoader.parse）与 `npcAsset.ts` 皮肤路由；加载失败/缺 clip 回退程序化闻砚；QA `getAssetState().npcs.artisan`、`setNpcAssetMode('procedural')`。
- **敌人视觉变体（07-B）**：不新增 GLB；复用 `mire-marauder.glb`（2,320 tris / 23 骨骼 / 8 clip），在 `enemyAsset.ts createMireMarauderSkin(source, variant)` 中做材质/缩放/附着装饰：elite（1.14×、板岩蓝 `#2f3b4a` + 紫 emissive、紫刃、3 紫晶棘冠）、alpha（1.24×、锈红 `#4a2f36` + 橙 emissive、锈红刃、3 大棘冠）；队长程序化视觉追加 3 晶冠 + 双肩甲；不改骨架、动画 clip、AI、碰撞与属性。
- **灰盒资产（07-C，非正式发布）**：`src/graybox/` 基础几何体/低成本材质，180×150 m 地形 13,500 tris、260 盐苇 + 120 岩石（InstancedMesh）+ 27 拱构件（Box InstancedMesh）、1 Sprite + 1 Octahedron 风门；默认生产构建排除 `graybox.html`，不进入正式资产清单/存档。
- **完整原创资产登记（6 个正式 GLB）**：旅者 `traveler-rigged.glb` 2,960 tris / 23 骨骼 / 14 clip；湿地芦苇 `wetland-reed-cluster.glb` 98 tris；湿地石灯 `wetland-stone-lantern.glb` 456 tris；岑岚 `npc-keeper.glb` 2,788 tris / 23 骨骼 / 5 clip；闻砚 `npc-artisan.glb` 3,044 tris / 23 骨骼 / 6 clip；湿地游荡者 `mire-marauder.glb` 2,320 tris / 23 骨骼 / 8 clip。路径、面数、骨骼、动画、字节数、sha256、许可、fallback 以 `public/assets/models/ASSET_SOURCES.md` 与 `asset-manifest.generated.json` 为准。
- **画质档位（07-D，运行时）**：high 默认（dpr scale 1.0× / max 1.75，far 460，shadows+bloom，fog×1.0）；standard（0.85× / max 1.5，far 400，shadows+bloom，fog×1.05）；low（0.70× / max 1.0，far 320，shadows/bloom 关，fog×1.12）。`vegetationScale/lodBias` 字段已在 `qualityProfiles.ts` 定义但尚未接入植被实例/LOD 渲染管线，不是已完成视觉降级。

---

## 15. Phase 08 霜垣盐原资产与画质接入（v1.1.0 候选）

- **新增原创 GLB（08-C，共 8 个正式 GLB）**：
  - `public/assets/models/frostveil-salt-spire.glb`：128 tris / 1 材质（vertexColors PBR，roughness 0.34 / metallic 0.05）/ 16,576 B / sha256 `ac3e286ab81603fdf8d3ba9107bb13358015704c6c8d56429e61df3ab93e9193`；`InstancedMesh` 72 实例；生成器 `tools/assetgen/build-frostveil.mjs`；fallback 程序化六棱晶柱。
  - `public/assets/models/frostveil-observatory-arch.glb`：1,148 tris / 2 材质（FrostWeatheredStone、FrostStarBronze）/ 133,904 B / sha256 `9d2bfebf95a432173da17242ffb40b4f4470e90c6466b7455bf434803c6f0b7b`；旧观星台单实例；fallback 程序化石台/双柱/横梁/星环。
  - 两者均无贴图（仅 POSITION/NORMAL/COLOR_0），author-owned；`npm run assets:build` 先跑 `build-assets.mjs` 再跑 `build-frostveil.mjs` 合并 manifest（8 项）；也可 `npm run assets:frostveil` 单独重建。
- **程序化场景资产**：盐镜反光面（CircleGeometry 80 tris，opacity 0.3 / roughness 0.2 / metalness 0.35）、46 实例风蚀岩、北门门柱/盐碑、盐镜石环、听风石与星环 Sprite；全部登记在 `ResourceScope('frostveil-region')`，退出区域释放。详见 `FROSTVEIL_ASSET_REPORT.md`。
- **画质档位真实接入（08-B）**：high/standard/low 的 `vegetationScale` 1/0.85/0.65 实际缩减湿地芦苇（680/578/442）、莎草（3600/3060/2340）、草地（14500/12325/9425）实例数；`lodBias` 1/1.15/1.35 缩放芦苇阴影 LOD 显示距离（26/22.61/19.26 m）；`shadowExtent` 44/38/30、low 档 `shadowMap.autoUpdate=false` + `sun.shadow.intensity=0`（不切换 `shadowMap.enabled`，避免运行时 shader 重编译）；pixelRatio 1/0.85/0.7、far 460/400/320、bloom high/standard 开/low 关、fogDensity 0.0058/0.00609/0.006496。设置独立持久化于 `everworld.settings.quality.v1`。
- **相机**：swept-sphere 26 步探测（半径 0.28 m、0.2 m 边距）、快速收缩 24/s、缓慢恢复 4.5/s、玩家材质初始化时设 transparent、遮挡时 opacity 平滑到 0.62–0.38；不切 shader。
