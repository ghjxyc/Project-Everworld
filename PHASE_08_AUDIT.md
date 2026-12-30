# Project Everworld — Phase 08 审计报告（PHASE_08_AUDIT）

- 审计时间：2026-12-30
- 审计基线：`main` @ `9074c8d`（Phase 07 v1.0.0 文档收尾，工作树干净）
- 目标版本：v1.1.0 候选
- 执行方式：本地 PowerShell 7.6.4 + Node 22.23.2 + Vite/TypeScript/Vitest + Playwright-core（Edge/Chromium）

## 1. 当前项目真实状态

| 项目 | 审计结果 |
| --- | --- |
| 分支 / 标签 | `main` 最新 `9074c8d`；`develop` `891c99b`；已有标签 `v0.9.0`、`v1.0.0`；历史 `phase/07-*` 分支保留 |
| 工作树 | 干净，无未提交改动 |
| 世界范围 | 星岚驿圆形可行走区（半径约 64，南侧湿地走廊与矩形）；`terrain.ts` 负责高度/颜色/碰撞/可行走投影；`world.ts` 生成单一地形网格、山环、天空/光照、建筑、植被 |
| 角色/生物 | 玩家旅者、岑岚、闻砚、湿地游荡者（含 elite/alpha 变体）均有原创 GLB 与程序化 fallback |
| 系统 | 星标/星门、湿地探索/战斗/宝箱/事件轮换、NPC 日程/对话/任务/赠礼、背包/制作/强化/装备、成长/熟练度、昼夜、存档 v6 |
| GLB 缓存 | `assetPipeline.ts` 单飞预取 + LRU（历史上限 16 项 / 24 MiB）+ `RiggedAsset` 句柄；当前正式 6 个 GLB 总计约 2.58 MB |
| 构建 | `npm run ci`（lint → typecheck → test → build）；Vite 8 生产构建，`dist/` 部署 GitHub Pages |
| 自动化 | `scripts/` 下 Phase 03–07 的浏览器 E2E、性能、内存、线上探针脚本；Phase 07-D 基线：ESLint 0 / tsc 0 / Vitest 30 文件 296 项 |

## 2. 存档版本与兼容策略

- `SAVE_VERSION = 6`（`src/game/save.ts`），`parseSaveGame` 按 v1→v6 逐级迁移；`sanitizeWetland`、`sanitizeArtisan` 等对缺失字段补默认值。
- v6 已含 `wetland`、`artisan` 增量字段；`player.x/z` 先夹到世界盒，再经 `clampToPlayableRegion` 投影回可行走区域。
- **Phase 08 策略**：保持 `SAVE_VERSION = 6`，以可选增量 `frostveil` 持久化（`visited/gateClue/basinClue/ridgeClue/observatoryLit/rewardClaimed`），旧存档缺失时由 `sanitizeFrostveil` 补默认；不删除旧存档、不破坏 v1–v6 迁移；设置类偏好（画质）独立 `localStorage` 键保存，不写入游戏进度。

## 3. 当前资源生命周期实现（Phase 08 前）

- 地形、山体、建筑、植被、角色/NPC/敌人、湿地事件/宝箱/灯柱在启动时一次性创建，长期驻留场景，**没有区域级释放**。
- 外部 GLB 通过 `loadRiggedGltf` 加载后由调用方 `attachSkin` / 共享几何引用；`RiggedAsset.dispose()` 显式释放 GLTF 解析产物；部分调用方克隆几何/材质后保留原句柄。
- `wetlandChests`、`wetlandEventMarker`、`wetlandLamp` 的 UI/特效资源为启动期创建。
- 敌人投射物使用共享几何/材质；命中后移除 `glow` 的 `SpriteMaterial`，共享光晕纹理仍被其他投射物引用。
- 当前架构没有引用计数/所有者登记/区域作用域，因此无法安全地对现有人口资源做“退出湿地即 dispose”。

## 4. Renderer 资源增长初步假设（KI-27）

Phase 07 300.99 s 长跑（无头 1280×720 + CDP）实测：Heap Snapshot 强制 GC 后 31.964 → 33.391 MB（+1.427 MB），节点 462,328 → 479,870（+17,542）；Detached DOM 16 → 16；监听 69 → 69；GLB 缓存 6 项 / 2,146,092 B 稳定；`renderer.info.memory` geometries 435 → 539、textures 73 → 194、programs 89 → 92。

审计假设（按可检验性排序）：

1. **可见性上载饱和（主要假设）**：`renderer.info.memory` 只统计已上传到 WebGL 上下文的资源。长跑脚本反复传送至营地/NPC/敌人/湿地/星门，首次看到大量网格与材质才触发 GPU 上载；随覆盖区域增多而上升，最终应趋于平台而非无限增长。
2. **动态包装对象**：敌人 `SpriteMaterial`、事件 UI 纹理、动画混合器动作在切换时的临时对象若未解绑，可能造成小对象/监听器残留，但 Detached DOM 与监听数稳定，暂不支持主要泄漏源。
3. **区域流式资源缺失**：Phase 08 新增霜垣盐原若按区域动态构建，必须由明确作用域管理，否则重复进入会累积 Geometry/Material/Texture。

因此 08-A 不预设结论：新增 `ResourceScope`（共享租约/独占释放）与 `PinnedLruCache`（在用条目不可淘汰）作为基础；以 300 s 三轮完整穿越（含霜垣盐原进入→退出→再进入）采集强制 GC 快照、DOM、Renderer.info、缓存与作用域统计，验证“首次上载后趋稳”。无法完全归因项将列入报告与 KNOWN_ISSUES，不宣称零泄漏。

## 5. 相机架构（KI-40 现状）

- `src/game/camera.ts`：`createThirdPersonCamera` 越肩第三人称，肩位基准 0.56、最大约 0.90；distance 2.8–6.4；pivot 高 1.48；沿 pivot→desired 26 步做地形高度与圆形/矩形碰撞体检测，命中即缩短吊臂；相机位置 damping 22/s。
- `app.ts`：`updateCameraOcclusionFocus` 扫描前方 12 m 存活敌人 / 9 m NPC 走廊，动态拉宽肩位。
- 不足：布尔式射线步进而非带半径 swept-sphere；遮挡后回弹无迟滞；没有玩家局部透明化；没有实测相机穿墙/遮挡淡化证据。

## 6. 画质档实现现状（Phase 08 前，Phase 07-D）

- `qualityProfiles.ts`：high / standard / low 三档，仅应用 `pixelRatioScale/maxPixelRatio`、`cameraFar`、`shadows`（直接切 `renderer.shadowMap.enabled`）、`bloom`、`fogScale`。
- **`vegetationScale` 与 `lodBias` 仅存在于配置和快照，未接入植被/LOD**。
- 无开局前画质选择界面；无持久化；运行时切换 `low` 触发重编译停顿（Phase 07-D 记录 2 帧约 1000 ms）；`compileAsync` 预热曾被实测拖慢首帧，不盲目恢复。

## 7. 地图连接方式

- `config.ts` 定义 `PATHS`、`BEACONS`、`ASTRAL_GATE`、`WETLAND_BOUNDS`、`WETLAND_SPOTS` 等；`terrain.ts` 用高度函数合成地形、用 `isInPlayableRegion` 的圆 ∪ 走廊 ∪ 湿地矩形限制行走并用 `clampToPlayableRegion` 投影；`minimap.ts` 以 320×320 画布绘制地形/水域/路径/地标/已揭示区域。
- 既有北侧为环形山墙（`ridge` 仅南向有缺口），道路仅星岚内部与南向湿地。**新区域选定为星岚北侧连续扩展**：在环形山开北向缺口、`world.ts` 地形网格向北延至约 z=-196、新增 `FROSTVEIL_BOUNDS` 矩形 + z∈[-86,-56] 的北门走廊，山环北向外推以避让旧观星台；不改写星岚/湿地内部坐标。

## 8. 第三片区域的设计依据

- 用户 Phase 08 正式批准第三片区域名 **霜垣盐原 Frostveil Saltlands**，核心视觉：晶盐地貌、寒冷荒原、反光盐面、风蚀地形、山脊、古代观测遗迹；本阶段仅垂直切片，路线固定为 **星岚北门 → 盐镜盆地 → 听风脊 → 旧观星台**。
- GDD §20 / `PHASE_07_C_REGION_CONCEPT.md` 候选 A（当时称 Frostwall Salt Flats）已确认的设定：星岚北侧旧盐海床、盐镜盆地、风蚀拱群、听风脊高点、旧观星台基；与星岚绿意聚落、沉星渡湿地的暗青水泽形成视觉区分。
- 本阶段采用的新设定（与既有事实分开记录）：官方英文名 Frostveil Saltlands；旧观测队在盐碑/盐镜/听风石留下三处刻度，旧观星台星晷需三处线索校准后授予唯一物品“观星残镜”；本地可采集“霜垣盐晶”。未写死观星台所属势力、盐原历史年代或后续主线；列为候选待定（见 `FROSTVEIL_REGION_DESIGN.md`）。

## 9. 当前性能预算

- 以仓库正式预算与 Phase 07-D 高画质实测为基线：1080p / 60 FPS（帧预算 16.67 ms）；drawCalls 预算 ≤ 933，三角面预算 ≤ 878,000（10% 余量目标 ≤ 790,200）。
- Phase 07-D 有头 1080p 实测：`idleHigh` 708 calls / 548,356 tris；`wetlandCombatHigh` 616 / 689,602；`wetlandCombatStandard` 652 / 696,692；`wetlandCombatLow` 545 / 635,049（有 2 帧约 1000 ms 停顿）；`npcGatheringHigh` 375 / 300,860；首屏 titleShown 1220.7 ms / firstFrame 2867.7 ms；GPU 帧时间/显存 `null`。
- 新区域必须在不明显劣化湿地战斗的前提下加入；优先控制地形网格增量、InstancedMesh 盐晶/风蚀岩、旧观星台少量 GLB draw calls。

## 10. 风险清单

| 风险 | 影响 | 对策 |
| --- | --- | --- |
| 地形网格扩容增加三角面 | 远景/阴影成本上升 | 控制段数（180×256≈92k tris），新区域资产全部实例化，旧观星台 2 draw calls |
| 北侧山环与旧观星台穿插 | 地标被山体遮埋 | 山环 `northStretch` 外推并在地形高度函数北向开缺口 |
| 区域资源重复进入累积 | KI-27 类增长 | `ResourceScope` 独占释放 + 共享租约 + 往返压测 |
| 运行时刻画质切换重编译 | 卡顿 | 保持 `shadowMap.enabled=true`，低档仅停更阴影贴图/强度归零 + 植被计数/LOD 调整，不切材质程序 |
| 相机吊臂穿模 | KI-40 未闭合 | swept-sphere 采样 + 内缩快/回弹慢迟滞 + 遮挡时玩家局部透明 |
| 存档兼容 | 旧档过滤/位置丢失 | `SAVE_VERSION=6` 增量字段、默认补全、盒/可走区域投影扩展到北侧 |
| 霜垣 GLB 加载失败 | 视觉缺失/报错 | 程序化盐晶与观星台 fallback，E2E 阻断请求验证 |
| 自动测试被误当真人试玩 | 交付失真 | 报告区分自动化有头/无头/线上/人工；人工项单列待检 |

## 11. 子阶段实施计划

| 子阶段 | 分支 | 核心交付 |
| --- | --- | --- |
| 08-A | `phase/08-a-resource-lifecycle` | `resourceLifecycle.ts`、Frostveil 区域作用域与按需流式、`memory-phase08a.mjs` 300 s 三轮快照/Renderer/缓存/共享资源证据、`PHASE_08_A_REPORT.md` |
| 08-B | `phase/08-b-camera-quality` | 三档真实植被/LOD/阴影成本、开局与暂停画质选择及独立持久化、无重编译切换、swept-sphere 相机碰撞/迟滞/玩家透明、`PHASE_08_B_REPORT.md` |
| 08-C | `phase/08-c-frostveil-slice` | 连续地形与北门区域、盐镜/听风脊/旧观星台、2 个原创 GLB（盐晶簇/观星台拱）与 fallback、探索闭环/新资源/2 新物品、存档增量、`FROSTVEIL_REGION_DESIGN.md`/`FROSTVEIL_ASSET_REPORT.md`/`PHASE_08_C_REPORT.md` |
| 08-D | `phase/08-d-integration` | 完整流程回归、三档性能与画质切换压测、多浏览器、存档兼容、Pages 线上探针、文档更新、v1.1.0 发布与 `PHASE_08_D_REPORT.md`/`PHASE_08_FINAL_REPORT.md` |

每阶段：代码/资产 → lint/typecheck/Vitest/build → 浏览器 E2E/性能证据 → 独立提交/CI/合 develop → 文档与报告 → 下一阶段开工条件检查。