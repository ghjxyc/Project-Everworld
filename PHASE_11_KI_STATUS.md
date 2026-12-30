# Phase 11 问题状态总表（v1.4.0，更新于 2026-12-30）

> 等级严格区分：A 报告声称 / B 代码文档审计 / C 自动化测试 / D 浏览器运行 / E 用户真人体验。本表状态以实际证据为准。

## 1. 遗留 KI 状态

| 编号 | 问题 | Phase 11 状态 | 证据与说明 |
| --- | --- | --- | --- |
| **KI-46** | 湿地首次进入间歇停顿（Phase 10 观察 216.8–424.6 ms；11-D 修复前 3 次 fresh context 最大 3641.5 / 158.3 / 166.6 ms，LongTask 2/1/1，programs +25~30） | **已定位根因并修复（D 级自动化确认）** | 根因：敌方 `PointLight` 挂在 LOD 隐藏的敌人根节点下，活动点光数 15↔16 变化触发 Three.js 全材质 shader 重编译。修复：点光解耦到常驻 `enemy-lights` 组（隐藏/死亡时强度 0，灯对象保持 active）+ 标题页空闲离屏预热。修复后 3 次 fresh context：max **137.3 / 20.8 / 16.8 ms**，LongTask **0/0/0**，programs **53→53**。残余：冷缓存 run1 单帧 137.3 ms（无 LongTask，+1 geo/+1 tex 首次上传）。非 E 级真人步行复核，保留观察注记。证据 `docs/evidence/phase11d-ki46-before.json`、`phase11d-ki46.json`、`PHASE_11D_PERFORMANCE_REPORT.md` §1。 |
| **KI-41** | 长期往返后 Renderer 资源一次性台阶（Phase 10 +16 geo/+2 tex） | **观察项，已归因为一次性预热平台期（未声称零泄漏）** | 300 s / 190 轮有头 1080p 长跑：Heap 30.37→31.99 MB（+1.62 MB，无单调增长）、Renderer geo 358→416 / tex 70→72 / programs 44→48（前两轮后平台期，range geo 414–416、tex 72）、场景 live 差集 0、霜垣 scope 每轮卸载后 live=0；最大帧 404.2 ms（2 帧 >100 ms，未进一步归因）。残余 58 geo/2 tex/4 programs 未逐一命名。证据 `docs/evidence/phase11d-soak.json`。 |
| **KI-44** | 首屏冷启动耗时 | **观察项，统一口径数据已建立（未宣称提速）** | `perf-phase11d` 有头 1080p 本地 preview：titleReady **1428 ms**、firstFrame **3382.6 ms**（首次着色器编译 1991.7 ms）、wallToPlaying 7375 ms；与 Phase 10 `boot-phase10d` 中位 1749.9/4246.2 ms 脚本/缓存口径不同，不可直接对比。未实施代码级首屏拆分。 |
| **KI-42** | 真人完整试玩与体验反馈 | **`WAITING_FOR_USER_PLAYTEST`（开放，必须用户本人）** | 已交付 `PHASE_11A_PLAYTEST_PLAN.md`（15–25 分钟三域路线）、`PHASE_11A_FEEDBACK_TEMPLATE.md`（30 秒/完整版）、`PHASE_11A_AUTOMATED_AUDIT.md` 与 `PHASE_11A_ISSUE_REGISTER.md`。所有自动化/有头走查/截图均不构成真人体验；未代填用户主观评价。 |
| **KI-43** | 跨浏览器与低端设备覆盖不足 | **开放但范围已明确（11-B 四份报告）** | Edge：**PASS（仅自动化、仅本机）**；Chrome / Firefox / Safari / 移动端浏览器 / 真实低端设备：**NOT_TESTED**（本机无安装/设备）；触屏控制：**NOT_VERIFIED**。设备画像/推荐画质/低画质策略已实现并经 Edge 自动化验证；low 档是软件画质限制，不是低端硬件实测。 |
| KI-45 | 夜间余烬休息点被岑岚交互抢占 | 已关闭（Phase 10-B），Phase 11 回归保持 | `phase10-e2e` 12/12、`phase06-regression` 173/173。 |

## 2. Phase 11 新发现 / 11-A 登记问题

| 编号 | 级别 | 状态 | 摘要 | 证据 / 处理 |
| --- | --- | --- | --- | --- |
| 11A-01 | P2 | 已修复（C/D 自动化确认） | 指针锁定下提示卡按钮鼠标不可点 | Enter/X 收起 + 暂停菜单总开关 + 底部说明；`phase11-e2e` 验证 |
| 11A-02 | P2 | 已修复（C/D 自动化确认） | 踏入霜原但未读石碑时区域见闻录/委托不推进 | 运行时 `frostveilArrived` 观察并持久化；`phase11.test.ts` / `phase11-e2e` |
| 11A-03 | P3 | 已修复（C 确认） | `state.ts` 克隆漏 `wetland.eventDay/eventClaims` | 补齐字段并测试 |
| 11A-04 | P3 | 已记录未改 | 霜原谜题说明偏“读石碑” | 等真人反馈，无证据不擅改谜题/文案 |
| 11A-05 | P2/P3 候选 | 已量化（11-D） | 进区域加载期间帧时间拉长 | 已由 KI-46 修复与 perf/soak 量化；真人感知仍待体验 |
| 11A-06 | P3 | 开放观察 | 未领过 `landmark:*` 的老存档不会凭空补录见闻录 | 设计如此；待真人用老档确认落差 |
| 11A-07 | P3 | 开放观察 | 跨区委托位于见闻录“驿使委托”页签 | 待真人确认是否容易找到 |
| 11A-08 | P3 | 已记录 | `phase10-e2e` 320 ms Toast 时序竞争偶发 | 最终代码重跑 12/12；不改断言 |
| 11D-01 | — | 已处理 | 整合测试旧断言 `visible ≤ 1` 因 Phase 11 合法新 Toast 失败 | 改为 `visible ≤ 3` 且旧测试 Toast 清零、队列 0，覆盖保留；见 `PHASE_11D_REGRESSION_REPORT.md` §4 |
| 11D-02 | P3 观察 | 新增观察 | 300 s 长跑 2 帧 >100 ms（最大 404.2 ms） | 191.8 FPS / p95 9.8 ms / 无错误；未进一步归因，保留观察 |

## 3. 统计
- 已解决（有 D/C 证据）：KI-46（根因修复，残余单帧观察）、11A-01、11A-02、11A-03、11D-01、KI-45（保持关闭）。
- 观察项：KI-41、KI-44、11A-05（量化后待真人）、11A-06、11A-07、11A-08、11D-02。
- 开放待用户/环境：KI-42（User E）、KI-43（多浏览器/低端/移动端）。
- GPU 帧时间/显存：全程 `null`；不将缺失描述为 GPU 性能优秀。