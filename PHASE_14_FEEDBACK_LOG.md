# Phase 14 真人试玩反馈台账（Feedback Log）

> 状态：**`WAITING_FOR_USER_PLAYTEST`**
> 当前真实反馈：**0 条**。2026-12-30 完成 14-A 时，用户尚未提供任何真人试玩记录、截图或评价；本台账不虚构玩家反馈。
> 自动化 E2E / 性能采样只作为“系统可运行证据”，不计入真人反馈条目。

## 1. 分类规则

| 分类 | 含义 | 示例 | 处置时限（Phase 15/补丁） |
| --- | --- | --- | --- |
| **A. 阻断/崩溃** | 无法继续主线、卡死、黑屏、存档丢失、报错中断 | 进湿地后主目标不推进；结局黑屏；刷新回档 | 最高优先级，下一补丁必修，必要时热修 v1.7.x |
| **B. 明显体验/平衡问题** | 卡关超过预期、Boss 不可读或数值失衡、引导错误、操作不适 | 不知去哪找盐碑；最终 Boss 二阶段几乎无法躲；小地图指错方向 | 高优先级，Phase 15 前收集齐后集中修 |
| **C. 轻微表现/文字问题** | 错别字、UI 遮挡、轻微穿模、音效过小、提示不自然 | 对话提示重复感；HUD 距离偶尔偏 1m；结局文案标点 | 中低优先级，随补丁或 Phase 15 打包 |
| **D. 真人体验待补（WAITING）** | 尚未有真人走完的环节或尚未回收的主观体验结论 | 完整通关时长、各 Boss 难度评分、结局情绪反馈 | **保持 WAITING，直到真人回传；不以自动化结论替代** |
| **E. 优化建议/新增想法** | 非问题，属增强建议 | 希望加“镜头灵敏度”滑条、增加收集图鉴 | 纳入 Phase 15 评估，不做无上限扩张 |

## 2. 反馈条目（真实玩家回传后按模板追加）

> 新条目模板：
> - **ID**：PF14-001
> - **日期 / 试玩者**：
> - **环境**：
> - **分类**：A / B / C / D / E
> - **关联任务/位置**：（如 main-08 boss-mire 二阶段）
> - **复现步骤**：
> - **预期 / 实际**：
> - **证据**：`docs/evidence/playtest14-xxx.png`
> - **严重度**：BLOCKER / 高 / 中 / 低
> - **状态**：OPEN / FIXED / WONTFIX / DEFERRED
> - **处置记录**：

### A 类（阻断/崩溃）

_暂无（WAITING_FOR_USER_PLAYTEST）_

### B 类（明显体验/平衡问题）

_暂无（WAITING_FOR_USER_PLAYTEST）_

### C 类（轻微表现/文字问题）

_暂无（WAITING_FOR_USER_PLAYTEST）_

### D 类（真人体验待补）

| 项目 | 当前状态 | 已知自动化证据（仅参考，不等于真人结论） |
| --- | --- | --- |
| 从标题页到结局完整真人通关 | `WAITING_FOR_USER_PLAYTEST` | `phase14-e2e.mjs` 26/26 PASS（headless Edge 自动化路径，含真实按键闪避/攻击/死亡重生/结局/刷新），`phase13-full-run` 61/61；均为脚本驱动 |
| 各 Boss 真人难度评分与公平性 | `WAITING_FOR_USER_PLAYTEST` | `tests/phase13d.test.ts` 零方差模型显示 TTK 4.5–40s、特攻命中≥8 次、药剂上限内可胜；`phase14-e2e` 验证闪避/二阶段/死亡重生 |
| 三幕节奏与引导主观感受 | `WAITING_FOR_USER_PLAYTEST` | 14-B 的 guidance/minimap/HUD/对话提示有单测与 E2E 覆盖，未有人类主观评价 |
| 结局演出情绪与含义理解 | `WAITING_FOR_USER_PLAYTEST` | `phase14-e2e` + `phase14-perf` 验证章节/v1.7.0/晨曦/Continue/防重；不证明玩家是否被打动或是否误读为“重逢/生还” |
| 首小时留存与继续游玩意愿 | `WAITING_FOR_USER_PLAYTEST` | `firstHour:phase12` 18/18 为脚本流程，不等于真人留存 |
| 移动端/触控实际手感 | `WAITING_FOR_USER_PLAYTEST` | 仅桌面 Edge/Chromium 自动化验证，无真机触控结论 |

### E 类（优化建议）

_暂无（WAITING_FOR_USER_PLAYTEST）_

## 3. 回传后闭环SOP

1. 收到用户反馈/截图 → 按模板录入并归类（A/B/C/D/E），A 类立即建单。
2. 复现：先在本地 `npm run build` + `npm run preview` 复现；能脚本化则写入 `scripts/phase14-regression-*.mjs` 或 `tests/`。
3. 修复：改代码 → `npm run ci` → 运行受影响的专项 E2E + 全量回归 → 记录提交哈希。
4. 回填：更新本台账状态、`KNOWN_ISSUES.md`、`CHANGELOG.md`；A/B 类需在 `PHASE_15_FINAL_REPORT.md` 逐条给出结论。
5. 关闭：用户复核确认关闭，或在报告中说明 DEFFERED 原因与替代方案。

## 4. 状态记录

- 2026-12-30：创建台账；状态 `WAITING_FOR_USER_PLAYTEST`；未收到真人反馈。
