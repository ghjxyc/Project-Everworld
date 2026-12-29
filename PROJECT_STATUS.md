# Project Status

- 更新时间：2026-12-29 16:06（Asia/Shanghai）
- 当前阶段：**Phase 03-C — NPC、任务、昼夜与世界模拟**
- 阶段状态：**VERIFIED（本地完整验证 + 已推送 GitHub、合并 develop/main，远程 CI 成功；待最终文档收尾提交按实际复核）**
- 当前版本：`0.5.0`
- 可玩状态：**是**。`npm run dev` / `npm run preview` 可在浏览器游玩星岚驿完整垂直切片：探索/信标/星门、第三人称战斗与营地、采集/背包/制作/使用/休息生活循环、世界时钟与昼夜环境、三位日程 NPC 与对话、三条委托链与任务札记、v4 存档（兼容 v1/v2/v3 迁移）。

## Phase 03-C 已完成并验证

| 项目 | 状态 | 证据 |
| --- | --- | --- |
| 世界时钟（C1）：`day/minuteOfDay/timeScale`、四时段、0.8 分/秒、起始第 1 日 17:30、暂停/overlay 冻结、HUD 时钟 | `VERIFIED` | `src/game/worldTime.ts`、`app.ts`；`tests/worldTime.test.ts` 10 项；浏览器 HUD/推进/冻结/休息推进 2 小时 |
| 昼夜环境（C2）：连续调色（17:30 精确保留旧配方）、太阳/天空/云/雾/水/星点/浮尘、夜间灯柱/石灯/亭灯、夜间环境音层 | `VERIFIED` | `timeOfDay.ts`、`sky.ts`、`structures.ts`、`audio.ts`、`app.ts`；`tests/timeOfDay.test.ts` 9 项；有头 `worldSimulation`/长跑跨夜→黎明→白昼截图与采样 |
| 统一 Overlay 栈（C3）：背包/工作台/对话/任务札记互斥、嵌套/LIFO、顶层 Esc、输入与时间冻结 | `VERIFIED` | `src/game/overlay.ts`；`tests/overlay.test.ts` 5 项；E2E 对话中不可开背包、札记暂停时钟、Esc 关闭恢复 |
| 三位日程 NPC（C3）：岑岚（守望者）/闻砚（匠人）/云朔（夜巡旅人），四时段确定性锚点/巡逻路径、程序化人形、共享 ECS、动态碰撞、夜间提灯 | `VERIFIED` | `npcData.ts`、`npcSystem.ts`；`tests/npcData.test.ts` 9 项；浏览器 3 NPC 存在、黄昏/夜晚日程位置/姿态确定且刷新恢复 |
| 对话系统（C3）：数据树 + 状态机、逐句推进（E/Space/Enter）、动态选项、接取/交付/锁定/完成分支、失败不显示虚假感谢节点 | `VERIFIED` | `dialogues.ts`、`app.ts`、`ui.ts`；`tests/dialogue.test.ts` 12 项；E2E 真实对话推进/选项/互斥/失败回滚 |
| 三条任务链（C4）：驿火重燃（采集→制作灯油→交付/扣 1 瓶→药×2）、高地驱扰（清营地→复命→灯油+药）、夜巡星岚（入夜点灯→三处巡查→复命→药+灯油），前置解锁、HUD 追踪、L 札记 | `VERIFIED` | `quests.ts`、`app.ts`、`dialogues.ts`；`tests/quests.test.ts` 20 项；E2E 完整三任务链 + 双击/满包交付防护 + 刷新恢复 |
| 存档 v4 + v1/v2/v3→v4 迁移 + 清洗回退：`worldTime`、`quests`、`npcs.talked` | `VERIFIED` | `save.ts`、`state.ts`；`tests/save.test.ts` 16 项；浏览器 v3 注入迁移、篡改 v4 清洗、损坏存档拒绝 |
| 共享 ECS 接入（3 敌 + 7 节点 + 2 站点 + 3 NPC = 15）与派生属性修复 | `VERIFIED` | `app.ts` 唯一 `gameEcs`；`npcSystem.ts`；`handlePlayerAttackHit` 改用 `getDerivedAttributes()`（关闭 KI-18） |
| 单元测试 | `VERIFIED` | **14 文件 / 142 项**通过（较 03-B +71：worldTime 10、timeOfDay 9、overlay 5、npcData 9、dialogue 12、quests 20、save +6） |
| 静态检查 / 类型 / 构建 | `VERIFIED` | ESLint 0 错误；`tsc --noEmit` 0；Vite 构建成功（JS 838.12 kB / gzip 230.36 kB；仅 >500 kB 提示） |
| Phase 03-C 专用 E2E（无头 Edge） | `VERIFIED` | `scripts/browser-phase03c-e2e.mjs` **73/73** 通过，控制台错误 0；`docs/evidence/phase03c-smoke.json`；18 张 `phase03c-*.png` |
| 历史回归（无头 Edge） | `VERIFIED` | `scripts/browser-phase03c-regression.mjs` **173/173** 通过（Phase 01/02/03-A/03-B 全量）；`docs/evidence/phase03c-regression.json`；43 张 `phase03c-reg-*.png`（含 20 张 `phase03c-reg-legacy-*.png`）；旧 `phase03b-*` 证据零修改 |
| 有头真实性能采样 | `VERIFIED` | `scripts/perf-phase03c.mjs` 可见 Edge 1920×1080 6 阶段（含 worldSimulation 与 30 s 跨时段 longRun）；`docs/evidence/phase03c-perf-headed.json`；6 张有头截图；GPU timer/显存 `null` 如实标注 |
| 远程 CI / 分支合并 | `VERIFIED` | feature 已推送；`develop` 合并 `74c9671` → Actions #15 success；`main` 合并 `d07a68e` → Actions #16（attempt 2）success；详见下方 |

## 关键实测数据

### 无头 Edge 1440×900（功能验证，不作实机性能结论）

- 渲染环境：ANGLE NVIDIA RTX 5060 Laptop GPU（D3D11），WebGL 2.0。
- 快照版本：`phase03c-world-simulation`；共享 ECS 实体 `15`（3 敌 + 7 节点 + 2 站点 + 3 NPC）；核心操作真实键鼠。
- Phase 03-C E2E 实测摘要（73/73）：
  - 初始 `第 1 日 · 17:30 · 黄昏`，HUD 时钟可见；三位 NPC 位于世界与 ECS；`keeper` 黄昏在驿火旁歇息、环境使用昼夜采样；探索时世界时钟推进，札记（L）冻结时钟、Esc 恢复。
  - 与岑岚真实 `E` 对话 → 接取 `ember` 恰好一次、`talked.keeper` +1 → 真实采集星辉草（连点 E 只成功一次、节点耗尽带重生时间戳）+ 沉霜木 → 工坊连点只制作 1 瓶灯油（扣料一次）→ 交付扣除 1 瓶灯油并只发一次奖励（药剂 ×2）→ 追踪推进至高地驱扰。
  - 接取 `highland` → 真实 `J` 连击清空星风营地 → 追踪转 `return` → 向岑岚复命，只发一次奖励（灯油 ×1 + 药剂 ×1）→ 云朔解锁夜巡。
  - 接取 `night`（prepare）→ 驿火休息恢复并推进 2 游戏小时至 `第 1 日 19:42 夜晚` 且自动存 v4 → 背包使用灯油点亮提灯，任务转 `patrol` → 巡查星道中段/东林口/镜池岔口三处（`patrolVisited=3`）→ 追踪转 `return`。
  - 满包防护：填满 12/12 后向云朔交付被拒（“行囊已满，请腾出至少一个空位再交付。”），任务仍 `return`、未扣材料、未发奖励，对话不显示虚假感谢而是停留当前起点；丢弃 1 件护符后交付成功且只发一次奖励；札记显示三件均已完成。
  - 持久化：保存前额外腾格并真实采集新鲜 `herb-1`；整页刷新 → 标题识别 v4 → 继续恢复三条任务、奖励标志、三处巡查、背包堆叠（药剂 4/沉霜木 1/灯油 1/星辉草 2/护符 8）、装备栏、世界时钟（第 1 日 19:46 夜晚）、`restCount/crafts/totalGathered`、未过期的 `herb-1` 耗尽时间戳、提灯激活与剩余时间、`npcs.talked`（keeper 4 / ranger 3）；已过期节点（wood-1）正常重生移除。
  - 兼容/清洗：注入 v3 存档迁移至 schema 4（时钟 17:30 黄昏、任务默认未接取、NPC talked 空、保留背包/装备/生活计数/战斗/信标/耗尽时间戳）；篡改 v4 时钟夹取/取模（第 3 日 10:46）、未知 NPC 计数过滤、损坏任务链修复（非法 step 重置、后续任务断链）；损坏存档被拒且 `hasCachedSave=false`、安全新开局；控制台 0 错误。
- 历史回归 173/173：Phase 02 主线（三信标/星门/暂停/刷新恢复）、Phase 03-A 战斗（F3/警觉/近战/重击/翻滚/清场/死亡重生/刷新）全部保持；Phase 03-B 生活循环在统一 overlay 栈下继续通过（背包/工作台/采集/制作/使用/装备/休息/满包、v2→v4 迁移等），存档版本断言已更新为 v4，旧证据未覆盖。

### 有头 Edge 159、1920×1080、dpr 1（`npm run perf`，Playwright 驱动真实可见窗口）

采样时间：2026-12-29 15:44:03–15:45:24（CST）；证据 `docs/evidence/phase03c-perf-headed.json`（`headless=false`、`passed=true`、`consoleErrors=[]`）。

| 阶段（时长） | 样本帧 | fps | 帧间隔 均值 / p95 | CPU JS 均值 / p95 | render 均值 / p95 | Draw calls | 三角面 | JS Heap 末值 |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: |
| idleOverview（5 s 广场默认黄昏） | 1133 | 226.6 | 4.54 / 8.3 ms | 3.74 / 6.3 ms | 3.49 / 5.9 ms | 1180 | 763,140 | 33.41 MB |
| exploration（6 s 疾行探索） | 1416 | 235.3 | 4.17 / 4.3 ms | 1.75 / 2.2 ms | 1.54 / 1.9 ms | 601 | 421,360 | 33.13 MB |
| combat（7 s 营地战斗） | 1547 | 220.9 | 5.06 / 4.3 ms | 1.64 / 2.1 ms | 1.43 / 1.8 ms | 540 | 413,818 | 24.73 MB |
| lifeSimulation（12 s 采集/制作/背包/休息） | 2694 | 224.3 | 4.17 / 4.3 ms | 2.09 / 2.5 ms | 1.88 / 2.3 ms | 657 | 421,148 | 22.55 MB |
| worldSimulation（11 s 夜间/对话/札记/巡查） | 2530 | 229.7 | 4.17 / 4.3 ms | 1.44 / 1.7 ms | 1.23 / 1.5 ms | 400 | 404,228 | 24.11 MB |
| longRun（30 s 混合，10× 时钟 04:30→~08:30） | 7202 | 240.0 | 4.17 / 4.3 ms | 2.12 / 2.5 ms | 1.89 / 2.2 ms | 611 | 417,330 | 22.44 MB |

- `sceneLoadMs = 2144.5 ms`（较 03-B 的 2645.7 ms 回落约 501 ms）；`wallTimeToPlayingMs = 4721 ms`（导航→标题→开始→跳过序章→playing，含页面加载与输入等待）。
- 长时 JS Heap（30 s longRun，14 个时间线采样点）：范围 20.1–33.13 MB，`heapTrendMb` 首 24.11 → 末 29.31 MB（Δ +5.20 MB，min 19.93 / max 31.35 MB），呈 GC 锯齿波动、无单调增长；世界在采样中实际跨越 `night → dawn → day`，NPC 活动人数随日程变化（0–3）。
- GPU 帧时间：`null`（`gpuTimerSupported=false`，Edge 159/驱动未暴露 `EXT_disjoint_timer_query_webgl2`，未估算）。
- GPU 显存：`null`（WebGL 无可靠查询接口，明确标记不可得）。
- 与 03-B 对比：帧率 03-B 217–240 fps → 03-C 221–240 fps（基本持平）；frame p95 除 `idleOverview` 首次 8.3 ms（仍远低于 16.7 ms 预算）外全程 4.3 ms；`idleOverview` calls 394 → 1180、triangles 402,614 → 763,140，来源是默认黄昏视角同时可见新增 NPC、夜间灯柱/石灯/亭灯及静态结构；该阶段仍 226.6 fps / 4.54 ms 均值，未造成明显帧率退化，但 Draw Calls 上升已记入技术债并列为 Phase 03-D 优化项。

## GitHub 状态

- 账户：`ghjxyc`；仓库：`ghjxyc/Project-Everworld`（Public，repo id `1516072932`）
- 基线：Phase 03-B `develop d4d599a`、`main` 见 `git log`（v0.4.0 收尾提交）；历史合并 `develop 0f9d38c`（CI #11 success）、`main bc938be`（CI #12 success）
- Phase 03-C 分支：`feature/phase03c-world-simulation`（已推送，upstream 同步 `9f37901`）
- Phase 03-C 提交（2026-12-29）：
  - `82c6d5c` `feat(phase03c): C1 world time core and save v4 migration`
  - `296b6f7` `feat(phase03c): C2 day-night environment driven by world clock`
  - `d60376c` `feat(03c): unified overlay stack, scheduled NPCs and dialogue foundation`
  - `44cf512` `feat(phase03c): C4 quest chains, rewards, patrol tracking and HUD journal integration`
  - `9f37901` `feat(phase03c): C5 verification, headed perf, evidence and v0.5 docs`（90 files changed，含 67 张 `phase03c-*.png`、3 份 JSON、新脚本、版本 0.5.0、全套文档）
- 合并与远程核验（2026-12-29 15:56–16:06 CST）：
  - `feature/phase03c-world-simulation` → `develop`：合并提交 `74c9671`（`--no-ff`），推送 `origin/develop`；GitHub Actions **CI #15**（run `52477101787`，push，sha `74c9671`）**completed / success**。
  - `develop` → `main`：合并提交 `d07a68e`（`--no-ff`），推送 `origin/main`；GitHub Actions **CI #16**（run `52477133175`，push，sha `d07a68e`）**completed / success（run_attempt 2）**。说明：attempt 1 的 `Checkout` 步骤在 GitHub 托管 runner 上停滞约 8 分钟未推进，经 GitHub API 取消并重跑，attempt 2 完整通过（Setup job / Checkout / Setup Node / Install / Lint-typecheck-test-build 全 success，08:05:07–08:05:27 UTC）；并非代码失败。
  - 工作流触发范围为 `push: [main, develop]` 与 `pull_request: [main, develop]`，因此 feature 分支推送本身不产生 Actions run；合并后 develop/main 各触发一次并成功。
  - 本地分支状态：`main` 与 `origin/main`、`develop` 与 `origin/develop` 同步；旧证据 `phase03b-*` 等在合并中无修改/删除。
  - 收尾文档提交（本次）：更新上述远程核验记录，随后推送 `main` 并复核该纯文档提交触发的最终 CI run（结果见最终汇报；不改变代码/证据）。
- 敏感信息：新增代码/脚本/文档未包含 API Key、密码、令牌或个人凭证；提交前已执行 `git diff --cached --check` 与密钥模式扫描，未发现匹配；未提交 `.env`、令牌、密码或本机凭证。

## 已锁定的项目约束

- 五项正式设计：E/E/B/A/D（全面融合开场、全面融合核心、完整区域首发、键鼠优先 PC 浏览器、全面高品质）。
- Phase 03 长期规范：03-A/B/C/D 子阶段拆分，每子阶段独立可运行可验证；统一状态/ECS/属性战斗/物品/任务/时间/版本存档；程序化→高品质资产过渡；持续真实性能监控（无头不冒充实机）；长期自主开发。
- Phase 03-B 规则：物品定义与实例分离；生活状态进入统一 store 与版本存档；世界节点/站点接入共享 ECS；扣料/产出事务一致；装备/消耗效果走现有属性/战斗公式；历史证据只增不改；QA 辅助仅布景并披露。
- Phase 03-C 规则（`DEVELOPMENT_RULES.md` §5.4）：单一世界时间源（无旁路计时、仅 playing 且无 overlay 时推进）；所有模态面板走统一 overlay 栈；NPC 日程由世界分钟纯函数确定性推导；任务接取/交付/奖励原子且幂等、存档前同步投影；存档 v4 迁移与清洗；阶段独立证据前缀与真实键鼠/DOM 核心路径。
- 不提前扩图；不为赶进度牺牲画面品质和基础架构；计划中的能力不得写成已完成。

## Phase 03-C 期间发现并修复的问题

1. **完成夜巡后 `patrolSites` 被清洗回 false**：`sanitizeQuests` 对已完成 `night` 未强制三处巡查为 true，刷新存档后已完成任务丢失巡查记录 → 改为 completed 时三处 `patrolSites` 全 true，补单测与 E2E 断言。
2. **满包交付失败仍显示感谢节点**：`executeDialogueAction` 未返回成功状态，对话重新生成时总走成功分支 → 改为返回 boolean，失败时以新状态重建对话树回到 `start`，E2E 显式断言无虚假感谢文本、任务不变且奖励不发放。
3. **E2E 持久化前采集超时**：夜巡奖励后背包 12/12 满，脚本尝试再采 `herb-1` 被满包规则拒绝 → 脚本真实打开背包丢弃 1 个护符腾格后再采集；另外 `wood-1` 重生窗口在刷新期间自然到期，断言改为“新鲜 `herb-1` 时间戳精确恢复、其余耗尽项均为原存档子集、过期节点正常重生”，不掩盖规则。
4. **回归脚本截图覆盖旧证据风险**：`browser-phase03c-regression.mjs` 中 20 张生活模拟截图仍指向 `phase03b-*.png`，运行会改写旧证据 → 全部改为 `phase03c-reg-legacy-*.png` 并重跑；旧 `phase03b-*` 保持未改动（git 校验无差异）。
5. **C3 编译/测试收尾**：碰撞模块路径修正为 `../core/collision`、清理残留 `closeCurrentOverlay`/重复函数、修正对话测试最后一行选项；C4 全量测试/构建通过后进入 C5。
6. **夜间任务准备阶段判定**：夜巡需 `phase==='night' && lanternActive` 才进入 `patrol`，休息推进 2 小时（17:30→19:30 后实际到 19:42 夜晚）+ 背包使用灯油后真实触发；写进 E2E 与文档。

## 技术债务（当前真实状态）

- **Draw Calls 在默认视角上升**：`idleOverview` calls 1180 / triangles 763,140（03-B 394 / 402,614），来自新增 NPC、夜间灯柱/石灯/亭灯与相关结构；帧率仍 226.6 fps、均值 4.54 ms，未破预算，但列 Phase 03-D 用实例化/合批/可见性剔除压降并复测。
- **单 JS chunk 838.12 kB（gzip 230.36 kB）**：仍未代码拆分；Vite 仅 >500 kB 提示；列 03-D 做代码拆分/按需加载并复测冷启动。
- **`sceneLoadMs` 2144.5 ms**：较 03-B 2645.7 ms 回落，但仍高于 03-A 1825 ms；03-D 继续拆分/延迟场景构建与预构建资产。
- **GPU 帧时间/显存不可得**：`gpuFrameMs=null`、`gpuMemoryMb=null`（KI-11）；E2E 部分边界用 QA helper（KI-14）；仅 Edge/RTX 5060 单硬件（KI-05）。
- **世界模拟范围受控**：仅星岚驿 3 NPC、3 条短委托、基础昼夜；无天气/季节、关系/声望/经济、任务失败分支、更多日程事件；`refreshOpenDialogueAfterStateChange` 当前为空占位（不影响现有流程）。
- **程序化美术仍属样板**：NPC/夜间灯具为统一暮色风格程序化模型，未接真实 GLB/PBR 高模（KI-06）；`assetPipeline.ts` 仍为预备架构（KI-15）。
- **战斗/装备仍为基线**：单一护符栏、无词缀/成长，战斗手感与数值待用户体验校准（KI-12）；`handlePlayerAttackHit` 已改用派生属性（原 KI-18 关闭）。
- **UI 图标 SVG 固定渐变 ID**（KI-21）；**移动端/触控/手柄未适配**（KI-10）；**GitHub Pages 未部署**（计划后续）。

## 下一步（Phase 03-D 建议计划）

按用户长期自主规划要求，完成 03-C 后进入 **Phase 03-D — 系统整合、成长、存档与性能优化**：建议拆为 D1 成长/熟练度与系统联动数据契约 → D2 装备/物品扩展与战斗派生闭环 → D3 存档全量迁移（v1→v4→v5）与跨系统整合 → D4 真实采样驱动的性能优化（Draw Calls 实例化/合批、单 chunk 拆分、sceneLoad 冷启动、长时内存）→ D5 文档/Git/阶段汇报。具体依赖、风险与质控见 `PROJECT_ROADMAP.md` 与最终阶段汇报；不擅自改变已确认的核心游戏定位。