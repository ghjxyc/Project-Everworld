# Changelog

## [0.3.0-phase03a] — 2026-12-29

### Added

- **长期开发规范**（用户确认写入 `GAME_DESIGN_DOCUMENT.md` §6、`DEVELOPMENT_RULES.md` §5.1–5.2、README）：Phase 03 拆分为 03-A 角色/动画/战斗基础、03-B 背包/采集/制作与生活模拟、03-C NPC/任务/昼夜与世界模拟、03-D 系统整合/成长/存档与性能优化；统一状态/ECS/属性战斗/物品/任务/时间/版本存档架构；程序化到高品质资产过渡；持续真实性能监控（1080p 60 FPS 目标，禁止无头 rAF 估算冒充实机）。
- **核心架构模块**：`src/core/store.ts`（同步不可变 store）、`src/core/ecs.ts`（轻量 EcsWorld）、`src/core/combat.ts`（属性/修正/减伤/暴击/攻击弧纯函数与玩家招式表）、`src/core/perf.ts`（PerformanceMonitor：帧/CPU/render 均值与 P95、draw calls/三角面/点/几何/纹理、JS Heap 趋势、可选 GPU timer、GPU 显存显式 null、场景加载耗时、resetSamples 分阶段隔离）、`src/game/state.ts`（GameState 与 store 工厂）。
- **玩家战斗与动画**：`src/game/playerCombat.ts`（三连轻击 `light-1/2/3`、重击 `heavy`、翻滚无敌帧与位移、软锁定、受击硬直与保护、死亡/复活）；`src/game/character.ts` 重写为分段骨架 + PBR 材质 + 斗笠/肩甲/膝甲/围巾/灯笼/挎包/剑鞘/右手绘制剑/挥砍残影 `bladeTrail`，新增 attack0–2/heavy/dodge/hurt/dead 动作与披风风摆；`player.ts` 强制位移/速度覆盖/体力消耗。
- **敌人营地（星风营地）**：`src/game/enemySystem.ts` — ECS 驱动的 2 名苔铠游荡者（近战）+ 1 名星辉哨兵（远程蓄力投射物），AI 状态 idle/patrol/alert/chase/windup/recover/stagger/return/dead；弧形命中结算（轻击最多 2、重击最多 3 目标）；营地道具符文石/立石/破旗/篝火/木箱加入碰撞（碰撞体 127 → 136）；全灭触发营地肃清状态并写入 `world.flags.campCleared`。
- **战斗输入与反馈**：J/鼠标左键轻击、K/鼠标右键重击、F 翻滚、F3 性能面板；血条与低血警示、敌人血条/名称/状态、浮动伤害数字（普通/暴击/受击/闪避/击破）、体力不足节流提示、8 组新增 Web Audio 战斗音效。
- **存档 v2 与迁移**：`save.ts` 增加 `combat{playerHp,maxHp,defeatedEnemies,enemiesDefeated}`、`world{flags}`，`settings.soundEnabled`；新增 `migrateSaveGame(raw)` 支持 v1→v2 并清洗字段；`tests/save.test.ts` 扩展至 6 项。
- **环境与资产管线预备**：`src/game/environment.ts` 用 `PMREMGenerator` 烘焙程序化暮色环境贴图（`scene.environment`，强度 0.42）；`src/game/assetPipeline.ts`（`ASSET_MANIFEST`、`loadRiggedGltf`、`createRiggedCharacterSystem`、`validateAssetManifest`）；新增 `docs/GRAPHICS_PIPELINE_RESEARCH.md`（模型/骨骼动画/PBR/光照/植被/后处理与资产量化预算研究）。
- **真实性能采样**：`scripts/perf-sample.mjs`（`npm run perf`）以有头 Edge 1920×1080 分段采样 idleOverview/exploration/combat/longRun（24 s）并输出 `docs/evidence/phase03a-perf-headed.json` 与截图。
- **QA API 扩展**：`teleportToCamp`、`teleportNearEnemy`、`resetEnemies`、`setPlayerHp`、`damagePlayer`、`getPerf`、`resetPerf`；快照版本 `phase03a-character-combat`，新增 `combat/state/perf/save.schemaVersion`。
- **测试与证据**：新增 `tests/core.test.ts`（12）、`tests/playerCombat.test.ts`（7）；`scripts/browser-smoke.mjs` 扩展至 90 项（Phase 02 回归 62 + Phase 03-A 28），新增 14 张 `phase03a-*.png`、`phase03a-smoke.json`、`phase03a-perf-headed.json`。

### Verified

- `npm run ci`：ESLint 0 错误；`tsc --noEmit` 0；Vitest 7 文件 / 41 测试全部通过；Vite build 成功（JS 730.91 kB / gzip 195.44 kB，Vite >500 kB 提示仍在，非错误）。
- `npm run smoke`：无头 Edge 159、1440×900，90/90 通过，控制台错误 0。
- `npm run perf`：有头 Edge 159、1920×1080、dpr 1，约 50 s；场景加载 1825 ms；各阶段帧间隔 p95 4.3 ms、CPU JS p95 1.3–1.7 ms；长时 Heap 首 25.61 → 末 23.85 MB（Δ −1.76 MB，24 采样无单调增长）；GPU timer 不可用 `null`、显存 `null` 并注明原因。详见 `TEST_REPORT.md`。

### Fixed

- `enemySystem.resetAll()` 补齐 attackCooldown/attackTimer/staggerDuration/alertFired/hasFiredStrike/stride/moveBlend/waitTimer/patrolIndex 重置，修复重置后敌人 AI 时序漂移与冒烟不稳定。
- 性能面板文字在窄宽度下换行 → 宽度 308px + `white-space: pre`；`PerformanceMonitor.resetSamples()` 支持阶段隔离。
- 冒烟脚本因 hurt/无敌/近战残留状态造成 K/J 偶发被忽略 → 新增 `prepareFreshFight`/`approachAliveEnemy` 与真实状态等待。

### Not Included

- 物品/背包/装备、采集、制作、生活模拟（Phase 03-B）。
- NPC 对话与任务系统、昼夜循环与世界模拟（Phase 03-C）。
- 成长曲线、Phase 03 最终系统整合与性能优化（Phase 03-D）。
- 真实 GLB 高模/骨骼动画资产接入（仅架构与调研）；当前角色/敌人/植被仍为程序化样板。
- 大型城市、多生态区域、地下城、完整任务线（Phase 04）；联机、移动端、GitHub Pages 部署（后续）。

## [0.2.0-phase02] — 2026-12-29

### Added

- **正式设计基线**：用户确认五项设计（E/E/B/A/D）及项目定位写入 `GAME_DESIGN_DOCUMENT.md`，作为后续约束。
- **星岚驿 Xinglan Crossing** 3D 场景：184 段起伏地形（顶点色 + 细节贴图）、三层程序化环形山脊、暮色动态天空 shader、太阳/半球光/轮廓光/2048 PCF 阴影、镜池水面 shader、260 漂浮光尘。
- **程序化建筑与设施**：圆形星盘石板广场、北侧观星星门（外/内环、12 齿、符文盘、portal shader、3 节点晶体、拒绝/完成状态）、三座可唤醒信标（东林/镜池/高坡）、东亭、西境观测站、镜池木桥、灯柱、围栏、石阶；127 个碰撞体。
- **程序化自然**：银杏/松/花树（76 棵，带圆碰撞）、14,500 草丛（风摆 shader）、360 花、46 岩石、190 池边芦苇。
- **程序化旅者**：斗笠、披风动态网格、围巾、左肩铜甲、腰间提灯与光晕、挎包、长刀鞘；待机/步行/疾行/跳跃/落地/披风风动分层动画。
- **第三人称越肩弹簧相机**：肩部偏移、2.8–6.4 距离、pitch -0.2..0.92、Pointer Lock + 拖拽回退、障碍步进射线与地形最低高度约束。
- **角色控制**：相机相对移动、Shift 疾行与体力、Space 跳跃与落地、台阶/吸附、涉水减速与深水阻挡、圆-AABB 碰撞滑移与边界夹紧。
- **完整交互闭环**：标题 → 5 段电影化序章（可推进/跳过）→ 自由探索 → 唤醒三信标 → 未集齐星门拒绝（抖动/变红/提示）→ 集齐触碰星门 → 完成界面 → 继续漫步/返回标题；HUD、Toast、进度条、距离、体力、交互提示同步变化。
- **UI**：标题/加载/序章/HUD/暂停/完成界面；深墨绿—石青—旧金视觉；Canvas2D 舆图小地图（烘焙地形/水体/路径/桥/地标，动态玩家箭头、视角扇形、目标脉冲）。
- **存档**：IndexedDB（`everworld-save`/`saves`/`slot-1`）+ localStorage 回退；自动存档与手动存档；刷新后“继续旅程”恢复位置/朝向/镜头/进度/信标与星门视觉；损坏或旧版本数据经 `parseSaveGame` 校验。
- **程序化音频**（Web Audio）：风声、树叶、和声 drone、高频 shimmer、脚步/涉水/落地、星门拒绝、信标五声琶音、星门完成和弦与 feedback delay；暂停面板静音开关。
- **QA API**：`window.__EVERWORLD__`（`getSnapshot`、`teleport`、`teleportToBeacon`、`teleportToGate`、`skipIntro`、`saveNow`、`clearSave`）。
- **测试与证据**：5 个 Vitest 文件 20 个测试；重写 `scripts/browser-smoke.mjs` 为 62 项无头 Edge 端到端断言；新增 13 张 `docs/evidence/phase02-*.png` 与 `phase02-smoke.json`。

### Verified

- `npm run lint`：0 错误。
- `npm run typecheck`：0 错误。
- `npm run test`：5 files / 20 tests passed。
- `npm run build`：38 modules；`dist/index.html` 7.81 kB，CSS 17.72 kB（gzip 4.81 kB），JS 674.23 kB（gzip 176.15 kB）；仅 Vite >500 kB 分包提示（非错误）。
- `npm run smoke`：无头 Edge 159、1440×900、ANGLE D3D11（RTX 5060 Laptop GPU），62/62 检查通过，控制台错误 0；首帧 466 draw calls / 394,886 三角面 / 293 geometries / 22 textures。
- 截图人工复核：标题、实机探索、三座信标、星门拒绝、完成界面、星门唤醒、继续旅程恢复画面正常。

### Fixed

- 星门 portal shader uniform `active` 是 GLSL 保留字导致程序无效 → 重命名 `gatePower`。
- `THREE.PCFSoftShadowMap` 在 three r188 已移除 → 改为 `THREE.PCFShadowMap`；移除弃用的 `THREE.Clock`。
- `renderer.info.autoReset = false` + 每帧手动 `reset()`，修复 composer 多 pass 统计失真。
- 起始广场散落悬空石板、圆锥远山、平面法线树冠/岩石 → 圆形星盘贴图广场、三层山脊、平滑法线几何、加密草丛。
- 星门完成时 Bloom/点光/光晕过曝 → 下调 Bloom（0.34/0.55/0.68）及星门/信标发光与点光强度，符纹与角色轮廓恢复可读。
- `save.ts` camera.pitch 夹取范围与新相机方向相反 → 改为 `[-0.2, 0.92]` 并更新测试。

### Not Included

- 战斗、敌人、NPC、背包/装备、制作、任务系统、昼夜循环（Phase 03）。
- 大型城市、多生态区域、地下城、完整任务线（Phase 04）。
- 联机、移动端触控、手柄、GitHub Pages 部署（Phase 03+ / Phase 07）。
- 外部美术/音频/模型资源；当前全部为程序化生成，角色与植被仍属风格化样板。

## [0.1.0-phase01] — 2026-12-29

### Added

- Project Everworld 本地工程初始化（`E:\开放世界`）。
- Vite 8 + TypeScript 6（strict）+ Three.js r188 最小依赖基线。
- Phase 01 启动检查页：展示 WebGL2、WebGPU API 暴露、Three.js 版本与下一阶段状态；明确标记为占位页面。
- 运行时能力检测模块 `src/core/environment.ts` 与单元测试。
- 无头 Edge 浏览器冒烟脚本 `scripts/browser-smoke.mjs`，输出 `docs/evidence/phase01-smoke.json` 与 `docs/evidence/phase01-smoke.png`。
- `npm run verify` 质量门：ESLint、类型检查、Vitest、生产构建、浏览器冒烟。
- GitHub Actions CI 工作流 `.github/workflows/ci.yml`（尚未远程运行）。
- 项目文档体系：README、PROJECT_STATUS、PROJECT_ROADMAP、GDD、技术架构、开发规则、任务板、测试报告、已知问题、资源清单、环境审计。
- 自绘 SVG favicon，无外部图片/字体/音频/模型资源。

### Verified

- `npm run lint` 通过。
- `npm run typecheck` 通过。
- `npm run test`：1 个测试文件、3 个测试通过。
- `npm run build` 通过：`dist/index.html`、CSS 4.14 KB、JS 3.60 KB。
- 无头 Edge 159 加载构建产物成功：标题正确、`BOOT OK`、控制台错误 0、WebGL2 可用、截图已保存。

### Not Included

- 没有 3D 场景、角色、玩法、敌人、任务、NPC、音效、存档或任何可玩内容。
- 没有创建 GitHub 远程仓库、推送代码、运行远程 Actions 或部署 GitHub Pages。

### Fixed

- 首次浏览器冒烟出现 1 条 404 控制台错误；定位为缺少 favicon，补充 `public/favicon.svg` 并在 `index.html` 声明后复跑通过。
- 将 WebGPU 检测口径由“存在 API”修正为 `webgpuApi`，避免把 API 暴露误写成实际适配器/渲染支持。