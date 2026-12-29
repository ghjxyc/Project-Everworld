# Changelog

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