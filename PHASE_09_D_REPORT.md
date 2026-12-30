# Phase 09-D Report — 三域整合、全量回归与 v1.2.0 候选验收

- 日期：2026-12-30（Asia/Shanghai）
- 版本：v1.2.0 候选 ｜ `SAVE_VERSION = 6`（未升版）｜ 快照版本 `phase08-visual`（历史回归脚本仍断言该值，未改）
- 证据等级：以下所有结论来自代码静态检查、Vitest 单元测试、无头/有头 Edge 自动化脚本与本地 Vite 构建；**不是真人试玩，不是真实低端硬件测试**。GitHub Actions 与线上 Pages 探针结果见 `PHASE_09_FINAL_REPORT.md`。

## 1. 三域整合检查

| 检查项 | 星岚驿 | 沉星渡湿地 | 霜垣盐原 | 结论 |
| --- | --- | --- | --- | --- |
| 视觉差异 | 暖色聚落、山体环抱 | 低洼水域、芦苇/莎草、冷绿雾 | 高反照盐镜、晶盐簇、听风脊高地、旧观星台 | 三域色调/地形/地标可区分（有头截图 `phase09a-headed-*`）；09-A 已修复旧观星台被山体内壁遮挡 |
| 地理连接 | 南侧起点 | 南向出城湿地路 | 星岚北门走廊 → 盐镜盆地 → 听风脊 → 旧观星台 | 连续可通行；`world.ts` 第一层山体 `northStretch 0.62→1.35` 让出观星台视野 |
| UI 一致性 | 区域标题、HUD、背包/制作/札记共用 | 09-A 修复湿地 HUD 区域名（原误显示星岚驿） | 霜垣 HUD 副标题加入天气与支线摘要 | 统一组件与交互键 E；区域标题按位置切换 |
| 交互一致性 | 最近目标 E、优先级桶 | 同左 | 15 个新交互点均走统一 E 系统与 `frostveil-<key>` id | 交互 4→15，底半径/提示一致（E2E 逐点验证） |
| 存档规则 | v6 单存档 | 同左 | `SaveFrostveil` additive 字段（`saltArchiveStage/windVowStage/mirrorA/B/C/mirrorSolved/mirrorRewardClaimed`） | 旧档补默认值，无 schema 升级 |
| 资源生命周期 | 常驻 | 常驻 | `ResourceScope('frostveil-region')` 卸载后 live=0，重入计数一致 | E2E 与 perf 往返均确认 |
| 任务/奖励反馈 | 既有主线/支线/委托 | 既有湿地事件/叙事 | 支线 A（4 步）、支线 B（3 步）、三镜谜题（线索→对齐→领奖）、原星晷闭环 | 奖励原子、幂等、背包满回滚；剧情奖励绑定事件 |
| 奖励体系 | 不冲突 | 不冲突 | 支线 A 给 frost-salt×3 + healing-potion×1；支线 B 给 lamp-oil×2 + frost-salt×2；三镜给 frost-salt×2 + frost-salt-tonic×1；星晷唯一 lens 不变 | 不替代唯一护符；`frost-salt-tonic` HP+14/体力+32，`frost-salt-charm` 防御+3/体力上限+12，弱于/不覆盖 `stargazer-lens` 定位 |
| 拼接感 | — | — | 支线线索分布在盐镜盆地/听风脊/旧观星台既有地标，三镜在旧观星台星图刻石旁，天气由区域内时间驱动 | 新内容复用现有地点与世界设定，未新增大地图/敌人/NPC 种类 |

- 内容规模：霜垣垂直切片交互点由 4 增至 15（3.75× 交互点，但场景资产/地形未扩建；任务对象 `questObjects` 合计 38，为原切片约 1.3–1.5 倍内容量，符合“不借机扩建大型地图”约束）。

## 2. 存档兼容（SAVE_VERSION = 6）

- 数据：`SaveFrostveil` 新字段均为数字/布尔，读档 sanitizer 对缺失/非法值回退默认（`0/false`）；未知旧字段保留、不删除旧存档。
- 自动化单元测试：`tests/save.test.ts` 覆盖 v1/v2/v3/v4/v5 → v6 迁移链、损坏切片（inventory/life/worldTime/proficiency）安全回退、非法版本拒绝；`tests/phase09.test.ts` 覆盖 v6 additive 字段清洗、支线状态机、奖励幂等、背包满原子拒绝、三镜可无限重试、配方原子制作/满包拒绝、天气确定性。
- 浏览器 E2E（`docs/evidence/phase09-e2e.json` 第 24 项）：完成支线 A/B、三镜、星晷后 `saveNow()` → `reload()` → 继续游戏，恢复全部状态且 `stargazer-lens` 仍为 1、frost-salt / frost-salt-tonic 数量不重复；跨区域恢复（霜垣状态 + 回到星岚）一致。
- 历史回归（`docs/evidence/phase09d-regression.log`，173/173 PASS）包含损坏存档被拒绝并走全新开局、v2→v6 浏览器迁移恢复进度/战斗/敌人。
- 结论：无需升级 schema，v1–v6 迁移链保留；旧存档/损坏存档/刷新/跨区/幂等均有自动化证据。

## 3. 最终测试矩阵（本地 2026-12-30）

| 检查 | 命令/脚本 | 结果 | 证据 |
| --- | --- | --- | --- |
| ESLint | `npm run lint` | PASS（0 error） | CI 输出 |
| TypeScript | `npx tsc --noEmit` | PASS（0 error） | CI 输出 |
| Vitest | `npx vitest run` | **32 文件 / 323 项全过** | CI 输出 |
| Vite Build | `npm run build` | 成功，v1.2.0；`main-BpdOcbnp.js` 438.26 kB（gzip 149.06）、three-vendor 632.92 kB（gzip 156.63）、gltf-loader 44.90 kB、CSS 36.68 kB | CI 输出 |
| Phase 09 专项 E2E（无头 1280×720） | `node scripts/browser-phase09-e2e.mjs` | **30/30 PASS**，console/page errors 0 | `docs/evidence/phase09-e2e.json`、`phase09c-*.png`、`phase09a-*.png` |
| 09-A 有头体验（Edge 1600×900） | `node scripts/experience-phase09a.mjs` | **6/6 PASS**，mouse/pointerLock/NPC 对话/三域截图/画质档 | `docs/evidence/phase09a-experience.json`、14 张 `phase09a-headed-*.png` |
| 历史基线回归（无头） | `node scripts/browser-phase06-regression.mjs` | **173/173 PASS**（更新工作台配方数 7→9 以纳入 2 个霜盐晶配方） | `docs/evidence/phase09d-regression.log` |
| Phase 07-D E2E | `node scripts/browser-phase07d-e2e.mjs` | **9/9 PASS** | `docs/evidence/phase07d-e2e.json`、`phase09d-legacy-phase07d.log` |
| Phase 08 E2E | `node scripts/browser-phase08-e2e.mjs` | **16/16 PASS** | `docs/evidence/phase08-e2e.json`、`phase09d-legacy-phase08.log` |
| GLB fallback | `node scripts/browser-phase08c-fallback.mjs` | `passed=true`（阻断 2 个霜垣 GLB 后走程序化 fallback，无 pageErrors） | `docs/evidence/phase08c-fallback.json`、`phase09d-legacy-fallback.log` |
| 线上部署探针 | `node scripts/pages-phase09-live-probe.mjs` | 见 `PHASE_09_FINAL_REPORT.md` §4（部署后执行，不预先宣称） | `docs/evidence/phase09-pages-live.*` |
| 浏览器兼容 | Edge 已测；Chrome/Firefox/Safari/移动端本机未安装/无设备 | **未验证**，不编造 | `PHASE_09_A_REPORT.md` |
| 真实低端设备 | 无真实低端设备；Low 档仅 RTX 5060 Laptop 软件限制档 | **未验证**，不把软件模拟称低端硬件 | `PHASE_09_A_REPORT.md` §5 |

## 4. 最终性能（有头 Edge 1920×1080 DPR1，RTX 5060 Laptop / i9-13900HX）

- 证据：`docs/evidence/phase09d-perf.json`、`phase09d-perf.log`、`phase09d-perf-*.png`；`scripts/perf-phase09d.mjs`；共 12 个测量阶段（含首次湿地进入与预热后复测），console/page errors = 0/0。
- 环境边界：单台开发机有头 Edge 自动采样；**不是真人体验、不是低端硬件**；GPU 帧时间与显存 `null`（无扩展/无可靠查询）。

| 阶段 | 档位 | 帧数 | FPS | p50 ms | p95 ms | p99 ms | max ms | >16.67ms | Calls | Tris | Renderer geo/tex | Heap MB | 天气 |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- | ---: | --- |
| 星岚驿 high | high | 1395 | 232.0 | 4.2 | 4.6 | 7.1 | 58.5 | 1 | 183 | 283,638 | 358 / 70 | 36.66 | — |
| 湿地探索（首次进入）high | high | 779 | 129.7 | 8.3 | 12.6 | 16.7 | 75.0 | 13 | 715 | 725,208 | 414 / 73 | 50.11 | — |
| 湿地战斗 high | high | 965 | 137.8 | 8.2 | 12.5 | 12.6 | 425.0 | 2 | 579 | 704,626 | 429 / 74 | 61.18 | — |
| 湿地探索（资产预热后）high | high | 855 | 142.3 | 8.2 | 12.6 | 16.7 | 20.9 | 9 | 660 | 713,090 | 429 / 74 | 61.70 | — |
| 霜垣盆地 high | high | 1428 | 237.3 | 4.2 | 4.4 | 5.7 | 8.5 | 0 | 128 | 231,776 | 477 / 75 | 52.05 | cold-wind |
| 霜垣盆地 standard | standard | 1406 | 233.8 | 4.2 | 6.5 | 8.2 | 20.8 | 1 | 94 | 220,979 | 479 / 75 | 42.41 | cold-wind |
| 霜垣盆地 low（软件档） | low | 1435 | 238.9 | 4.2 | 4.3 | 6.0 | 8.4 | 0 | 43 | 152,334 | 479 / 64 | 64.58 | cold-wind |
| 听风脊 cold-wind high | high | 1416 | 235.8 | 4.2 | 4.3 | 5.7 | 45.8 | 1 | 103 | 231,492 | 479 / 75 | 59.06 | cold-wind |
| 盐镜盆地 salt-dust high | high | 1404 | 234.2 | 4.2 | 4.6 | 8.3 | 9.2 | 0 | 155 | 240,256 | 480 / 75 | 64.21 | salt-dust |
| 盐镜盆地 calm high | high | 1389 | 231.2 | 4.2 | 5.0 | 8.4 | 9.8 | 0 | 138 | 237,352 | 480 / 75 | 39.88 | calm |
| 旧观星台 high | high | 1429 | 238.0 | 4.2 | 6.4 | 7.8 | 8.4 | 0 | 110 | 228,902 | 480 / 75 | 56.11 | cold-wind |
| 盐封旧匣 high | high | 1193 | 238.2 | 4.2 | 5.1 | 6.9 | 8.3 | 0 | 140 | 232,856 | 481 / 75 | 59.78 | cold-wind |

- 预算沿用 Draw Calls ≤ 933、三角面 ≤ 878,000（10% 目标 ≤790,200）：全阶段通过；最高为湿地探索首次 715 calls / 725,208 tris，仍在预算内。
- 湿地高画质（p50 8.2–8.3 ms、~130–142 fps、660–715 calls、~71–73 万 tris）是当前三域中最重场景；相对 Phase 08 湿地战斗（594 calls / 704,686 tris，p95 12.5 ms）量级一致。首次进入湿地出现 75 ms 单帧卡顿（首次上传/编译），预热后 max 20.9 ms、p99 16.7 ms；列为体验观察项（见 §6）。
- 运行时画质切换（low→high→standard→high）：sync 3.5/3.2/7.0/3.1 ms；切换后 1.1 s 内 rAF 最大帧间隔 8.7/7.4/8.4/9.7 ms；>100 ms 帧 0。
- 区域加载：首次霜垣盆地（teleport→ready 且首帧）428.7 ms（`loadMs=42.1`）；卸载后重入 70.7 ms（`loadMs=27.0`）；第三轮 62.1 ms（`loadMs=8.1`）。两轮多区域往返（gate→wetland→basin→observatory→gate-return）wall 3743 ms / 2682 ms；卸载后 `scopeLive=0`、`frostveilActiveAfterUnload=false`；Renderer 431 geo / 74 tex 两轮持平，Scene 第二轮回到 601 geo / 15 tex（第一轮差 1 个在飞敌弹几何 + 1 贴图）。
- 资产缓存：`hits=10, misses=8, evictions=0, cachedBuffers=8, cachedBytes=2,296,572 B`，本次总命中率 `10/(10+8)=0.556`（含一次新进入 2 个霜垣 GLB 的必然 miss；预热后重入命中）。
- 首屏：`apiReadyMs=1602`、`titleReadyMs=1607`、`titleShownMs=1573.5`、`firstFrameMs=4088.4`（单次 perf 进程，受冷启动波动影响；KI-44 以 3 次冷启动中位 `title 1467.8 / firstFrame 3379.7 ms` 为准，见 `PHASE_09_B_REPORT.md`）。
- 自动采样限制：在 240 Hz 高刷开发机上大量阶段 p50 4.2 ms（rAF 下限）；这些绝对数值不代表 60 Hz 或低端设备表现；低端硬件未验证。

## 5. 三域整合后的体验观察（来自自动截图审阅，不是真人验收）

- 星岚驿：夜空/角色/对话/札记均正常渲染；背包（`phase09a-xinglan-inventory.png`）显示正确。
- 沉星渡湿地：HUD 区域名已由“星岚驿”改为「沉星渡湿地 / SINKFALL WETLAND」；渡口锚点贴近立柱（`phase09a-headed-wetland-explore.png`）。
- 霜垣盐原：旧观星台不再空白（`phase09a-headed-frostveil-observatory.png`、`phase09c-observatory-complete.png`），刻石不再遮挡半屏（`phase09a-headed-frostveil-puzzle-clue.png`）；保留观感观察项：cold-wind 局部偏亮/雾较浓、多条 toast 叠放、盐镜/盐晶过曝与 LOD 跳变仍缺真人眼睛确认。

## 6. 未解决项目与风险

1. KI-41：Renderer 一次 +14 geometry / +1 texture 台阶未能逐一命名，保留观察（见 `PHASE_09_B_REPORT.md` §2.5）。
2. KI-44：首帧 ~1.95 s 首次渲染成本未降，保留稳定基线（见 `PHASE_09_B_REPORT.md` §3.4）。
3. KI-42：真人完整步行穿越三域、相机避障/遮挡淡出/盐晶过曝/盐镜反光/LOD 跳变/新 HUD/探索体验仍未人工验收；AI 看图与自动截图不替代真人。
4. KI-43：Chrome、Firefox、Safari、移动端、真实低端设备未验证（本机未安装/无设备）。
5. 体验观察：湿地首次进入 75 ms 单帧卡顿（预热后 20.9 ms）；cold-wind 局部偏亮/雾感；toast 叠放；渡口锚点构图。
6. 发布：待 GitHub 提交/CI/Pages 部署与线上探针实测，见 `PHASE_09_FINAL_REPORT.md`。