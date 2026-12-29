# Phase 05-B 阶段报告 — 原创 3D 美术资产与视觉升级（v0.8.0）

- 日期：2026-12-29（Asia/Shanghai）
- 分支：`phase/05-b-visual`（基于 `phase/05-a-quality` `b0285a7`；实现提交 `338579b`）
- 版本：`0.8.0`（在 05-C/D 统一升级；本阶段实现时依赖 05-A 提交中的快照字符串调整）
- 存档：`SAVE_VERSION = 6`，未修改 schema
- 结论：**完成原创 GLB 资产工作流与角色/环境三类真实资产接入**，全部进入实际游戏（非预览），具备自动回退与手动切换，视觉 E2E 31/31 通过；后续正式有头性能与线上发布见 `PHASE_05C_REPORT.md` / `PHASE_05_FINAL_REPORT.md`。

---

## 1. 完成内容

### B1. 正式美术技术规范与生成工具链

- 新增 `ART_PIPELINE.md`：GLB/glTF 2.0 规范、目录/命名、材质/纹理/顶点色规范、骨骼与动画状态机接入、LOD/碰撞规范、加载/缓存/释放、性能预算、版权授权规范、验收入库清单与 Phase 06 扩展建议。
- 新增零依赖 Node 资产生成器 `tools/assetgen/`：
  - `glb.mjs`：glTF 2.0 二进制写入器（bufferView/accessor/材质/蒙皮/动画/`KHR_materials_emissive_strength`）；修复关键 bug：`COLOR_0` 曾把 VEC3 颜色写入声明为 VEC4 accessor，导致 GLTFLoader 读色错位、芦苇黑紫、石灯发白失真 —— 新增 `_addColorAccessor` 将 RGB 扩为 RGBA(alpha=1)，重生成后颜色恢复。
  - `geometry.mjs`：原创几何/法线/顶点色/放样工具。
  - `build-traveler.mjs`：旅者骨骼（23 骨）+ 14 段动画 + 11 材质。
  - `build-assets.mjs`：生成 3 个 GLB + `public/assets/models/asset-manifest.generated.json`（bytes/tris/sha256/clips/授权统计）；命令 `npm run assets:build`。
- 新增 `public/assets/models/ASSET_SOURCES.md`：来源、生成命令、许可证（原创 author-owned）、允许修改与发布、sha256/统计。
- `src/game/assetPipeline.ts`：
  - `loadRiggedGltf` 改为 `fetch`（AbortController，15 s 超时，HTTP 错误显式抛出）+ `GLTFLoader.parseAsync`；移除 DRACO 分支（本阶段 GLB 未压缩）；统计 mesh/triangle；`SkinnedMesh.frustumCulled=false`、`castShadow`；`dispose()` 去重释放几何/材质/纹理/骨架/动画。
  - 修复 KI-15：`createRiggedCharacterSystem` 在同 key `once` 动作 progress 回退时 `reset().play()` 重播，并补 `gather/craft/rest` 动作。
  - `ASSET_MANIFEST` 增加 3 条 `gltf` 资产条目与原创授权说明。
- `vite.config.ts`：codeSplitting 拆出 `gltf-loader`（44.90 kB / gzip 13.16 kB）为独立懒加载 chunk，不进入首屏主包。

### B2. 玩家角色视觉升级（旅者）

- 资产：`public/assets/models/traveler-rigged.glb`（627,500 B；2,960 tris；11 primitives / 11 materials；23 骨骼；14 clip：`Idle/Walk/Run/Jump/Dodge/Attack1/Attack2/Attack3/Heavy/Hurt/Dead/Gather/Craft/Rest`；sha256 `0ad0cb29…`）。
- 接入方式（可回退、不改玩法）：
  - `character.ts` 新增 `CharacterSkin` 接口与 `attachSkin(skin | null)` / `getSkinMode()`；外部皮肤挂到 `character.group`，隐藏程序化 rig 子节点但保留 `lanternGroup` 的 PointLight（隐藏其非 light 子节点）；程序化角色仍为 fallback 并继续驱动灯笼光。未删除任何旧角色代码。
  - `travelerAsset.ts`：`TRAVELER_ASSET_URL = ${import.meta.env.BASE_URL}assets/models/traveler-rigged.glb`；GLB 原作者 +Z 朝向、游戏 forward 为 -Z，因此 skin root `rotation.y = Math.PI`（修正后与程序化角色同向）；映射 `idle/walk/run/jump/attack1-3(comboIndex%3)/heavy/dodge/hurt/dead/gather/craft/rest`；循环动画按速度调 `timeScale`（walk `speed/3.4`，run `speed/6.4`）；单次动作 `paused` + 手动同步 gameplay `progress` + 交叉淡入，progress 回跳自动重播；缺失 clip 记录 `missingClips` 不崩溃。
  - `app.ts`：首帧 `finalize()` 后 `setTimeout(startPhase05AssetLoad, 0)` 异步加载，不阻塞标题/首次可操作；失败 `console.warn` 并回退程序化；QA `getAssetState()`、`getCharacterAssetMode` 等（`setCharacterAssetMode('auto' | 'procedural')`）。
- 保留：角色身份/斗笠披风剑提灯视觉方向、越肩视角辨识度、移动/跳跃/翻滚/战斗/受击/死亡逻辑、装备属性、控制方式、碰撞半径。

### B3. 环境资产视觉升级（沉星渡湿地）

- 芦苇：`wetland-reed-cluster.glb`（12,972 B；98 tris；1 材质 `vertexColors`；sha256 `91040660…`）。`nature.ts` 新增 `applyReedAsset(geometry, material)`：GLB 先后台加载，成功后替换 `wetland-reeds` 680 实例 InstancedMesh 的 geometry/material，保留实例矩阵与阴影滞回（<26 m 开 / >34 m 关），dispose 旧程序化几何与材质；失败保持程序化芦苇。QA debugState 增 `reedSource / reedTrianglesPerClump`。每簇三角面 44 → 98（总可见 29,920 → 66,640 tris），换取真实芦苇轮廓与穗/叶结构。
- 石灯：`wetland-stone-lantern.glb`（48,360 B；456 tris；3 材质；高 1.78 m；sha256 `1faf395f…`；核心 `emissiveStrength 0.85`、暖色 `#f2a44e`、青灰石材）。`environmentAssets.ts` 并行加载芦苇与石灯；石灯按 GLB primitive 各建 1 个 `InstancedMesh`（3 个 InstancedMesh × 5 实例 = 2,280 tris）：渡口栈桥两端 2、芦苇栈道两端 2（甲板边缘外挂、无碰撞）、残塔前地面 1（碰撞半径 0.28）；失败在相同位置构建程序化石灯 fallback。
- 保持：湿地地形/水面/建筑/碰撞/交互/区域布局未改；石灯不阻断栈道与既有通道。

### B4. 视觉风格规范

- 已在 `ART_PIPELINE.md` 固化：比例与朝向（1 unit=1 m，+Z 正面 → 适配层 180°）、材质/顶点色/发光规范、色彩与区域差异（星岚驿暖金/木土 vs 沉星渡青灰/橄榄/枯黄芦苇 + 暖白灯芯）、阴影分级与 LOD、后续扩展边界。未改变整体美术方向（东西方融合幻想、暖暮色/青灰湿地）。

### B5. 视觉资产实际验收（浏览器真实运行）

- 证据：`scripts/browser-phase05b-visual-e2e.mjs`（headless Edge 1600×900）→ **31 / 31 通过**，`docs/evidence/phase05b-e2e.json`、14 张截图 `phase05b-*.png`（另 fallback 2 张）、日志 `phase05b-e2e-run.log`。
- 校验摘要：
  - 首帧后加载：title 先于 GLB 完成（延迟加载），3 个 GLB HTTP 200。
  - 角色状态：`status=loaded / mode=external / clips=14 / missing=[] / triangles=2960 / meshes=11 / loadMs≈264 ms`；真实按键验证 Idle/Walk/Run/Jump/Attack/连击第二段/Heavy/Dodge/Hurt（真实敌人命中）/Dead/复活/Gather 全部切换对应 clip。
  - 环境状态：`status=glb / reedStatus=glb / reedSource=glb / reedTrianglesPerClump=98 / lanternStatus=glb / lanternCount=5 / lanternInstancedMeshes=3 / loadMs≈256.7 ms`。
  - 回退：独立 browser context 拦截 `**/*.glb`（abort）→ 角色 `fallback/procedural`、环境 `fallback/procedural reed/fallback lantern ×5`，游戏仍可移动与攻击；主流程 0 console error / 0 pageerror，fallback 仅 3 条预期资源 `ERR_FAILED`。
  - 新旧切换：`setCharacterAssetMode('procedural')` → 程序化角色截图与外部角色截图 MD5 不同；`setCharacterAssetMode('auto')` 恢复外部皮肤。
- 视觉截图（已人工逐张查看）：
  - 星岚驿白天 idle/run/attack/gather、黄昏 idle、死亡；角色比例、斗笠/围巾/披风/剑/提灯清晰，方向与程序化一致。
  - 湿地栈道白天：芦苇恢复橄榄/枯黄并形成连续苇丛，栈道两端石灯清晰可见，远处残塔前石灯可辨；渡口/残塔近景与黄昏渡口截图均可见石灯（塔前石灯近景核心略亮但已抑制为暖白，不再白团失真）。
  - 对比图：`phase05b-compare-external.png` / `phase05b-compare-procedural.png` / `phase05b-compare-external-restored.png`。
- Headless 性能采样（非正式基准，只作回归观察；正式 1920×1080 有头数据见 `PHASE_05C_REPORT.md`）：
  - `starPostDayIdle`：fps 240.7 / frame 4.17 ms / Draw Calls 379 / Tris 367,500。
  - `wetlandDayBoardwalk`：fps 240.7 / 4.17 ms / Draw Calls 248 / Tris 391,754（芦苇 680 实例 66,640 可见三角 + 阴影 1；石灯 2,280 tris）。
  - `wetlandCombat`：fps 240.5 / 4.17 ms / Draw Calls 612 / Tris 854,544（< 933 / 878,000 预算；较 04-C 基线 776 / 737,892 增加约 +116k tris，主要来自 GLB 芦苇 29,920→66,640 与石灯/角色 2,960 tris；详见 05-C 正式有头对比）。

---

## 2. 修改/新增文件

| 文件 | 说明 |
| --- | --- |
| `tools/assetgen/{glb,geometry,build-traveler,build-assets}.mjs`（新） | 零依赖 GLB 2.0 生成器与三资产构建 |
| `public/assets/models/{traveler-rigged,wetland-stone-lantern,wetland-reed-cluster}.glb` | 原创 GLB 资产 |
| `public/assets/models/asset-manifest.generated.json` | 资产统计/校验/授权 |
| `public/assets/models/ASSET_SOURCES.md`（新） | 来源与授权记录 |
| `ART_PIPELINE.md`（新） | 正式美术技术规范 |
| `src/game/assetPipeline.ts` | fetch+parseAsync、dispose、manifest 3 条 gltf、KI-15 once 重播修复 |
| `src/game/character.ts` | `CharacterSkin`、`attachSkin`、隐藏程序化 rig 子节点但保留灯笼光 |
| `src/game/travelerAsset.ts`（新） | GLB 皮肤适配、clip 映射、朝向修正、progress 同步 |
| `src/game/environmentAssets.ts`（新） | 芦苇/石灯异步加载、石灯 InstancedMesh 与 fallback |
| `src/game/nature.ts` | `applyReedAsset` 替换 InstancedMesh 几何/材质与状态暴露 |
| `src/game/app.ts` | 首帧后资产加载、`AssetStateView`、`getAssetState`、`setCharacterAssetMode`、失败回退 |
| `vite.config.ts` | `gltf-loader` 独立 chunk |
| `tests/phase05b.test.ts`（新） | 6 项：manifest/GLB 头与 clip/统计、skin 循环与单次重播、RiggedCharacterSystem KI-15 |
| `scripts/browser-phase05b-visual-e2e.mjs`（新） | 31 项视觉/动作/回退 E2E |
| `docs/evidence/phase05b-*` | E2E JSON + 16 张截图 + 运行日志 |

未改：`save.ts`/`state.ts`、任务/战斗/成长数值、区域碰撞与布局、历史脚本与历史证据。

---

## 3. 测试结果（本次实测）

| 项目 | 结果 | 口径 |
| --- | --- | --- |
| `node tools/assetgen/build-assets.mjs` | 生成 3 个 GLB + manifest（627,500 / 48,360 / 12,972 B；2960 / 456 / 98 tris） | 脚本实测（本次） |
| `tests/phase05b.test.ts` | 6 / 6 通过 | 自动化测试（本次） |
| `npm run ci` | ESLint 0 错 0 警；tsc 0；Vitest 23 文件 / 264 项；Vite build 成功（v0.8.0） | 自动化测试（本次） |
| `node scripts/browser-phase05b-visual-e2e.mjs` | **31 / 31 通过**；0 console error / 0 pageerror（主流程） | 浏览器实测（本次） |
| 回退测试（GLB abort） | 角色 fallback/procedural；环境 fallback/procedural/5；游戏可玩 | 浏览器实测（本次） |

---

## 4. 尚未解决 / 限制

1. 敌人与 NPC 仍为程序化几何（本阶段只做旅者角色试点 + 两类环境资产）；后续按 `ART_PIPELINE.md` §9 扩展。
2. 角色 GLB 为程序化关键帧动画（非手 K 动捕），动作幅度与打击感仍待真人试玩校准。
3. 湿地芦苇三角面由 29,920 → 66,640 可见 tris；在 933/878,000 预算内但接近上限，若后续增加环境资产需同步优化（降低外部视距实例密度/远景 LOD 或减少材质）。
4. 石灯近景发光核心在高曝光截图中仍偏亮，已从 1.55 降到 0.85；若需更柔和可在 Phase 06 搭配 Bloom 阈值微调。
5. headless 采样不作为正式性能结论；正式有头 1920×1080 与 04-C 对比见 05-C。

---

## 5. 下一步（05-C / 05-D）

- 05-C：新旧资产整合验收（光照/阴影/雾/LOD/回退/碰撞/存档/首屏/有头性能对比与长跑）；输出 `PHASE_05C_REPORT.md`。
- 05-D：正式测试收尾、文档与版本 `0.8.0`、GitHub 分支合并、CI、Pages 部署与线上探针、`PHASE_05_FINAL_REPORT.md`。
- 后续建议：扩展 NPC/敌人 GLB 皮肤，先做 1 个 NPC 试点；同时评估首屏舆图烘焙延后与湿地芦苇远景密度优化。