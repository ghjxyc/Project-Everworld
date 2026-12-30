# Phase 10-A 报告 — 三域真人体验准备与兼容性验证

- 日期：2026-12-30（Asia/Shanghai）
- 版本基线：v1.2.0（`main` `3fd70fb`，tag `v1.2.0` → `feab6ec`）
- 分支：`phase/10-a-validation`
- 证据等级说明：本阶段所有"自动化体验"均为 **脚本驱动的有头 Edge 自动走查（headed-automated）**，**不是真人试玩**；截图来自 `vite preview` 实际运行画面并由脚本自动采集，AI 仅做快速图像检查，不等同完整视觉验收。

## 1. 审计结论（实测）

| 项目 | 审计结果 | 来源 |
| --- | --- | --- |
| 正式版本 / tag | v1.2.0，tag 指向 `feab6ec`；审计时 `main` 最新 `3fd70fb`（Phase 09 文档收尾） | git 本地核对 |
| 存档版本 | `SAVE_VERSION = 6`；v1–v6 迁移测试保留 | 代码/测试 |
| 原创 GLB | 8 个，资源目录/清单与 Phase 09 一致 | 源码与截图 |
| 工作区 | 干净（开发开始时） | git status |
| 构建 | v1.2.0 既有构建可被 preview 加载，无控制台错误/失败请求 | 本次自动走查 |

## 2. 三域完整体验路线（建立并自动执行）

脚本：`scripts/experience-phase10a.mjs`；证据：`docs/evidence/phase10a-experience.json`、`docs/evidence/phase10a-experience.log`、截图 24 张（见 `PHASE_10A_SCREENSHOT_INDEX.md`）。

覆盖节点：

1. **启动与设置**：标题页、三档画质选项、选择 high、开始游戏（首次进入序章并跳过）、等待初始 GLB 加载。
2. **星岚驿**：WASD 移动/平移、跳跃、疾行、翻滚、鼠标旋转相机、与岑岚（keeper）交互对话、任务札记（L）、背包（B）、采集 `herb-1`/`herb-2`/`wood-1`、工作台制作灯油、余烬休息点、对 `marauder-1` 轻/重击与翻滚、`grove` 信标交互、星门锚点传送与画面。
3. **沉星渡湿地**：经渡口 `lore-ferry-stone` 进入（`state.wetland.visited=true`）、HUD 区域名"沉星渡湿地"、行走/翻滚、`herb-4` 资源锚点、与 `marauder-1` 接战、塔台地标 `lore-tower-plate`、返回星岚再入湿地。
4. **霜垣盐原**：经北门/盆地/听风脊/旧观星台/星图刻石/盐封旧匣传送与截图、与旧匣交互（在按键时读到交互提示）、盐尘时段（第 3 日 600 分）、切 low 档并截图、`gate-return` 返回、`saveNow` → 页面 reload → `#btn-continue` 继续、恢复 v6 存档。
5. **稳定性**：控制台 error、pageerror、失败请求均为 0（脚本最后一项断言）。

### 2.1 自动走查结果：18/19 通过，1 项暴露真实体验问题

| 断言 | 结果 |
| --- | --- |
| WebGL2 与三档画质入口可用 | PASS |
| 环境/角色/岑岚/闻砚 GLB 加载（或显式 fallback） | PASS（env `glb`，reed `glb`，lantern `glb` 5 盏 / 3 个 InstancedMesh；traveler/keeper/artisan 均 `loaded`） |
| 星岚移动/跳跃/疾行/翻滚 | PASS |
| 相机拖拽旋转 | PASS |
| 岑岚对话 | PASS |
| 札记与背包覆盖层 | PASS |
| 采集与工作台制作灯油 | PASS（`totalGathered=4`、`crafts=1`、`lamp-oil>=1`） |
| **余烬休息点** | **FAIL（真实问题，见 §2.2）** |
| 星岚战斗 | PASS |
| 信标可达/可交互、星门锚点可达 | PASS（`grove` 信标交互，星门锚点可传送且无残留覆盖层） |
| 湿地进入并标记 `visited` | PASS |
| 湿地移动/翻滚 | PASS |
| 湿地资源锚点与战斗接战 | PASS |
| 湿地退出/重入 | PASS |
| 霜垣系统加载（GLB 或 fallback） | PASS |
| 霜垣地标与旧匣交互 | PASS |
| 霜垣天气时段与 low 档应用 | PASS |
| 返回、存档、刷新继续恢复 v6 | PASS |
| 无 console error / pageerror / failed request | PASS |

### 2.2 新发现体验问题（记录并在 10-B 处理）

- **KI-45（新增，交互竞争，中优先级）**：第 1 日 01:08（夜晚）在星岚驿余烬休息点，`teleportToStation('rest')` 后交互提示与被岑岚（keeper）占用，连续 4 次后退/重试均得到 `interaction.kind='npc', id='keeper'`；按 E 会打开对话而非开始休息，休息无法触发（`restCount` 保持 0）。这是夜间 NPC 日程站位与休息点交互半径重叠导致的真实可用性问题。10-A 仅记录，计划在 10-B 修正优先级/站位并回归。
- **观察（不阻断）**：`snapshot.state.wetland.visited` 为阅读湿地状态的正确路径（快照顶层无 `wetland`）；既有快照版本字段 `phase08-visual` 不变。

### 2.3 性能快照（仅作 10-A 同条件基线，不作结论推广）

有头 Edge 159（1600×900，DPR≈1，NVIDIA RTX 5060 Laptop，ANGLE D3D11），rAF 1.4–1.5 s 采样：

| 场景 | 帧数 | 平均 FPS | p50 ms | p95 ms | p99 ms | 最大 ms | >16.67ms |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 星岚驿 | 261 | 185.88 | 4.2 | 8.4 | 8.5 | 12.5 | 0 |
| 沉星渡湿地（渡口首入后） | 203 | 134.96 | 8.3 | 12.5 | 16.7 | 16.8 | 4 |
| 霜垣盐原（北门） | 295 | 210.08 | 4.2 | 8.4 | 12.5 | 12.6 | 0 |

GPU 帧时间/显存：不可得（`null`）。

## 3. 已自动完成 / 需要真人完成

- **已完成（自动化）**：完整路线脚本、状态断言、24 张实机截图、UI 覆盖层/交互提示/存档恢复/区域卸载与重入检查、控制台与网络失败检查、低档画质切换。
- **需要真人完成**：真实手感（镜头、移动、战斗打击感、镜头遮挡淡出/穿模观感）、三域连续步行而非传送的真实探索节奏、视觉观感（盐晶过曝、雾感、cold-wind 泛白、夜晚可读性）、任务文本理解与引导是否清楚。原因：脚本验证的是可达性与状态机，无法替代人的主观感受和实时操作判断。
- **低负担检查清单**：见 `PHASE_10A_PLAYTEST_CHECKLIST.md`（目标 15–25 分钟）。

## 4. 交付物与完成条件

- 已交付：`PHASE_10A_REPORT.md`、`PHASE_10A_PLAYTEST_CHECKLIST.md`、`PHASE_10A_SCREENSHOT_INDEX.md`、`PHASE_10A_COMPATIBILITY_REPORT.md`。
- 已更新：`KNOWN_ISSUES.md`（KI-42/43/44 保持开放，新增 KI-45）、`TEST_REPORT.md`（10-A 行）。
- 完成条件：路线建立并自动执行；截图完成；阻断问题记录（KI-45 为非全流程阻断但影响休息可用性，转 10-B）；兼容性结果如实记录；真人清单交付。KI-42/KI-43 不关闭。