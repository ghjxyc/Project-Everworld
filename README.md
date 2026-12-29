# Project Everworld

浏览器首发的原创 3D 开放世界游戏：**3D 开放世界动作 RPG + 生活模拟 + 沙盒冒险**。原创东西方融合幻想世界，第三人称越肩视角，TypeScript + Three.js + WebGL。

> **当前状态：Phase 04-B — 沉星渡湿地循环（v0.6.0，存档 v6）已完成并验证；在 04-A 湿地区域基础上新增湿地游荡者与守塔哨兵队长、营地清场与两只旧箱（营地旧箱 / 落星台灯匣）、每日战斗 XP 与每日沉星砂掉落、星岚工坊装备强化 0–3、唯一护符「渡灯坠」及生活 Lv.10 重制继承强化、9 条熟练度里程碑与奖励、存档 v6 增量 `equipmentUpgrades`（兼容 04-A v6 与 v1–v5 迁移，旧档星门完成状态不降级）。04-C（NPC 分支、日常委托、环境叙事交互）尚未开始，详见 `PHASE_04_OUTLINE.md`、`PHASE_04B_PLAN.md` 与 `PHASE_04B_REPORT.md`。**

- 公开仓库：<https://github.com/ghjxyc/Project-Everworld>
- 远程 CI：<https://github.com/ghjxyc/Project-Everworld/actions>
- 在线游玩（GitHub Pages）：<https://ghjxyc.github.io/Project-Everworld/>（Phase 04-0 已启用，随 `main` 更新自动部署；线上存档与本地存档互不影响）

> **Phase 04 进展**：方案 A「内容纵深」与五项修订已确认并写入 `PHASE_04_OUTLINE.md`（v0.7.0-r1）；04-0 在线试玩入口已上线；**04-A 完成**；**04-B 完成**（六模块 + 四项正式约束：每日战斗 XP、渡灯坠重制继承强化、性能预算、≥180 s Heap 长跑）；04-C 待阶段报告经用户确认后进入。

## 当前阶段

- 阶段：**Phase 04-B — 沉星渡湿地循环**（本地 `VERIFIED`；feature → develop → main 合并、CI/Pages 与线上探针核验结果见 `PHASE_04B_REPORT.md`）
- 版本：`0.6.0` ｜ 存档：`SAVE_VERSION = 6` ｜ 快照版本：`phase04a-wetland`（Phase 04 全部完成后统一升 `0.7.0`）
- 核心内容：
  - **湿地敌人与布点（04-B）**：新增 2 种变体（湿地游荡者 54 HP / 12 攻 / 5 防 / 近战；哨兵队长 150 HP / 15 攻 / 8 防 / 远程，120 s 独立重生）与 6 个布点：`mire-1` 塔前游荡、`mire-2/3 + sentinel-2` 沉星营地三敌组、`mire-4` 塔前游荡、`captain-1` 落星台队长；旧营地 3 敌不变；湿地营清场触发 `camp:wetland:cleared`（一次性 +60 战斗 XP）与营地旧箱，队长独立不随营地重置；>55 m 敌人视觉距离剔除（AI/ECS 照常模拟）。
  - **确定性掉落与两只旧箱（04-B）**：`chest:wetland-camp`（需清场：星铁矿石×2、沉霜木×2、沉星砂×1、基础恢复药剂×1）与 `chest:captain-cache`（需击败队长：渡灯坠×1（已持有则跳过）、沉星砂×2、灯油×1）；整包原子校验，满包不丢不重复；每日材料掉落（游荡者每日前 2 次各沉星砂×1、队长每日首胜沉星砂×1）按 `worldTime.day` 重置并记 `wetland.dailyDrops`。
  - **每日战斗 XP（04-B）**：首次击败一次性奖励不计每日 48 上限（湿地游荡者 +25、队长 +60；`beacon:wetland` 保留既有一次性 +50 探索 XP，不并入新里程碑事件表）；重复击杀共用每日 48 战斗 XP 上限（游荡者 8、队长 12、旧敌 8），按 `worldTime.day` 重置；同日重复、跨日、刷新与读档防重复领取。
  - **工坊强化 0–3（04-B）**：星岚工坊「制作 / 强化」双页签；对已拥有装备强化至 +3，+1/+2/+3 消耗 1/2/3 份星铁矿石+沉星砂（+3 另耗灯油×1），耗时 620/820/1100 ms；属性经 `getEquipmentModifiers(equipment, upgrades) → deriveAttributes()` 单一链路生效；强化账本 `equipmentUpgrades[typeId]` 使用稳定类型键 `type:<itemId>`。
  - **渡灯坠唯一制作/装备与重制（04-B）**：`ferry-charm`（未强化 防御+1 / 体力上限+14 / 移速+0.08；+3 后总计 防御+4 / 生命上限+4 / 体力上限+20 / 移速+0.08）；全局唯一，背包/装备槽/制作/灯匣/存档清洗五路径校验；丢失后生活 Lv.10 解锁配方 `recipe-ferry-charm`（沉星砂×3、灯油×1、星铁矿石×2，780 ms）重制 1 件，重制后继承 `type:ferry-charm` 原强化等级。
  - **熟练度里程碑与奖励（04-B）**：保留 `proficiency.ts` 全部既有逐级加成，叠加 9 条里程碑（探索 Lv4 体力+6、Lv7 涉水×0.90 并解锁岑岚话题「南边的旧渡」、Lv10 移速+0.10；战斗 Lv4 攻+1、Lv7 暴击+2%、Lv10 防+2；生活 Lv4 防+1、Lv7 生命+10 并解锁闻砚话题、Lv10 采集额外×0.94 即总 ×0.7708 并解锁渡灯坠配方）。
  - **存档 v6 增量与兼容（04-B）**：保持 `SAVE_VERSION = 6`；新增 `equipmentUpgrades`（04-A v6 无字段补 `{}`；未知键丢弃、等级夹取/清零）；启用 `wetland.campCleared/captainDefeated/openedChests/dailyDrops`；v1–v5 迁移链与已解锁星门旧档 `gateCompleted` 不降级，第四信标独立处理。
  - **保持（04-A / 03-D 全部）**：湿地地形/浅滩/水面/建筑/芦苇/古渡口/残塔/第四信标/3 采集节点/扩展舆图/统一水深与碰撞；三线熟练度逐级加成、双槽装备与确定性词缀、既有 6 配方与新增渡灯坠配方、三条任务链、3 位 NPC、昼夜、v1–v6 单管线迁移。
  - **明确未做（04-C）**：NPC 分支对话与状态问候、2 条日常委托、`lore:<id>` 与 5 处环境叙事阅读交互、`daily`/`npcChoices` 存档字段。
- 实测（本机真实执行，详见 `PHASE_04B_REPORT.md`、`TEST_REPORT.md`、`docs/PERFORMANCE.md`）：
  - `npm run ci`：ESLint 0 错误 0 警告、`tsc --noEmit` 0、Vitest **20 文件 / 224 测试**通过、Vite 生产构建成功
  - `npm run smoke`（Phase 04-B E2E，`scripts/browser-phase04b-e2e.mjs`）：无头 Edge 1600×900 **39/39** 通过，控制台错误 0；`docs/evidence/phase04b-e2e.json` 与 11 张 `phase04b-e2e-*.png`
  - `npm run regression`（`scripts/browser-phase04b-regression.mjs`）：无头 Edge 1440×900 **173/173** 通过（旧敌断言按 `old-camp` 组限定、工坊配方卡 6→7；旧 04-A 脚本不改）；`docs/evidence/phase04b-regression.json` + 43 张 `phase04b-reg-*.png`
  - `npm run perf`（有头 GUI Edge 1920×1080，10 阶段含 7 s 湿地战斗与 185 s 长跑）：默认视角 Draw Calls **836**（上限 933）、Triangles **673,486**（上限 878,000）；湿地战斗 **754 calls / 736,288 tris**；185 s Heap 90 个采样点前后半均值 41.29 → 40.19 MB，差 **−1.10 MB**（45 次相邻采样 ≥0.25 MB 的 GC 式回落，最大单次回落 22.98 MB，无单调增长）；`gpuFrameMs`/`gpuMemoryMb = null`；优化后真实数据见 `docs/evidence/phase04b-perf-after.json` 与 11 张 `phase04b-perf-after-*.png`
  - 重要声明：无头 E2E 只验证功能链路；性能只代表上述单台有头设备，**不外推到低端机/其他浏览器/移动端**；本阶段没有真人完整试玩记录（见 `KNOWN_ISSUES.md`）

## 快速开始

```powershell
npm install
npm run dev         # 本地开发预览
npm run verify      # lint + typecheck + test + build + Phase 04-B 无头 E2E
npm run regression  # Phase 02/03-A/B/C/D/04-A 全量回归（173 项，Phase 04-B 适配）
npm run perf        # 有头 GUI Edge 1080p 10 阶段性能采样（含湿地战斗 + 185 s 长跑，约 4.5 分钟，会弹出浏览器窗口）
```

单独使用：

```powershell
npm run lint
npm run typecheck
npm run test
npm run build
npm run preview
npm run smoke       # Phase 04-B E2E（39 项）
npm run regression  # 全量回归（173 项）
npm run perf        # 有头性能采样（label=after，10 阶段 + 185 s 长跑）
npm run smoke:phase04a    # 旧 Phase 04-A E2E（历史脚本，保留不删）
npm run regression:phase04a # 旧 Phase 04-A 回归（历史脚本，含 3 敌旧假设，不再作为门禁）
npm run perf:phase04a     # 旧 Phase 04-A 性能脚本
npm run smoke:phase03d    # 旧 Phase 03-D E2E（历史脚本，断言旧快照/存档 v5，保留不删）
npm run regression:phase03d # 旧 Phase 03-D 回归（历史脚本）
npm run perf:baseline   # 有头性能采样（label=baseline，旧构建基线对照用）
npm run perf:probe      # 快速 Draw Calls 探针（probe-phase03d.mjs）
```

## 玩法（当前 Phase 04-B）

- **移动**：WASD / 方向键；**Shift** 疾行；**Space** 跳跃；**鼠标** 转动越肩视角（点击画面锁定指针）；**滚轮** 缩放；**E** 交互/对话推进；**Esc / P** 暂停。
- **战斗**：**鼠标左键 / J** 轻击（横斩 → 回锋 → 星坠）；**鼠标右键 / K** 重击（断星重斩）；**F** 翻滚闪避（无敌帧，消耗体力）；**F3** 开关性能面板。
- **成长与熟练度**：HUD 左下显示探索 / 战斗 / 生活三条熟练度条与等级；发现地标与信标、完成营地和委托、采集与制作会获得对应熟练度经验；保留 03-D 逐级加成并叠加 04-B 九条里程碑（探索 Lv7 涉水 ×0.90、战斗 Lv7 暴击 +2%、生活 Lv10 采集总倍率 ×0.7708 并解锁渡灯坠配方等）；首次完成的事件只奖励一次；04-B 首次击败湿地游荡者 / 哨兵队长一次性 +25 / +60 战斗 XP 不计每日 48 上限，重复击杀共用每日 48 上限并按世界日重置；`beacon:wetland` 保持既有一次性 +50 探索 XP。
- **装备与词缀**：背包 **B** 打开，物品详情会显示装备类型、基础属性、确定性词缀、当前是否已装备以及与当前装备的差异；武器栏/护符栏可点击卸下；武器影响攻击伤害，护符影响防御/生命上限/体力上限。
- **NPC 与对话**：靠近岑岚/闻砚/云朔出现“交谈”提示，按 **E** 打开对话；**E / Space / Enter** 推进下一句；最后一句用**鼠标点击**选项（接取/交付/继续/告别）；**Esc** 退出。对话中不能打开背包/工作台。
- **任务与札记**：HUD 右上显示当前任务/步骤；按 **L** 打开“星岚札记”查看三条委托的锁定/进行中/已完成状态与奖励；**L** 或 **Esc** 关闭。打开任何面板时世界时钟冻结。
- **世界时间**：HUD 左上显示 `第 N 日 · HH:MM · 时段`；时间只在自由游玩时流动；在驿火休息推进 2 游戏小时；夜晚（19:30–05:00）灯火点亮、夜巡委托需提灯。
- **背包与装备**：**B** 开关背包；点击物品选中后使用 / 装备 / 丢弃 1 件；点击武器栏/护符栏卸下；背包 12 格，满包时采集/制作/任务交付会明确拒绝，满包时卸下装备也会被拒绝（换装仍可进行）。
- **采集**：靠近星辉草/星铁矿/沉霜木节点出现“采集 · 节点名”，按 **E** 进入计时通道；完成后获得 2 个对应材料，节点耗尽并在 14–20 秒后重生；通道中移动/跳跃/攻击/闪避/受击会取消且不消耗节点；生活熟练度越高读条越短（Lv.10 为 0.82×）。
- **制作与强化**：在星岚工坊（起始广场西北侧）按 **E** 打开工作台，切换「制作 / 强化」页签；制作共 7 张配方：灯油、药剂、基础护符、逐风长剑、星辉短剑、霜纹护符，以及生活 Lv.10 解锁的渡灯坠配方 `recipe-ferry-charm`；「强化」页签可将已拥有装备强化至 +3（+1/+2/+3 消耗 1/2/3 份星铁矿石+沉星砂，+3 另耗灯油×1，耗时 620/820/1100 ms）；制作/强化中不可重复启动、不可强行关闭，完成时才扣料并放入行囊；材料不足、满包或已达上限时按钮禁用并显示原因。
- **物品效果**：
  - 基础恢复药剂：恢复 45 点生命（满血时拒绝且不消耗）。
  - 灯油：90 秒提灯强化（真实 `PointLight` 0.9/4.6→13.5/12.5 + HUD 倒计时）；燃烧中拒绝重复使用；夜晚用于点亮夜巡。
  - 基础护符：防御 +3、生命上限 +10；霜纹护符：防御 +3 / 生命上限 +14 / 体力上限 +6。
  - 逐风长剑：攻击 +7、移动速度 +0.08；星辉短剑：攻击 +5。
  - 渡灯坠：唯一护符，未强化 防御 +1 / 体力上限 +14 / 移动速度 +0.08；强化 +3 后总计 防御 +4 / 生命上限 +4 / 体力上限 +20 / 移速 +0.08；丢失后可由生活 Lv.10 配方重制并继承原强化等级；背包、装备槽、制作、落星台灯匣与存档清洗均执行全局唯一校验。
- **休息**：在驿火（起始广场东南侧）按 **E** 进入 1.25 秒休憩，完成后生命/体力回满到**派生上限**、`restCount+1`、时间推进 2 游戏小时、反馈/自动存档。
- **目标与遭遇**：唤醒三座星辉信标（东林、镜池、高坡）后触碰北侧星门完成；西南高地营地有 2 名苔铠游荡者 + 1 名星辉哨兵，击败后触发“营地已肃清”（用于高地驱扰委托）。
- **沉星渡湿地（04-A / 04-B）**：从旧区南坡入口石阶沿通道下行进入湿地；浅滩可涉水（移速随水深连续下降、0.35 m 以上禁冲刺），水深超过 0.88 m 的深水与地形自然阻挡；可走芦苇荡栈道与古渡口栈桥，探索古渡口、沉星营地、落星台空心残塔与第四座独立信标「落星台信标」；3 个采集节点（芦苇星辉草、两处沉星砂）；舆图范围覆盖湿地并标出古渡口/残塔/营地/入口，外圈目标箭头只指向星门目标。湿地新增 6 个敌人布点：沉星营地（2 游荡者 + 1 哨兵）清场后可开「沉星营地旧箱」（星铁矿石×2、沉霜木×2、沉星砂×1、基础恢复药剂×1）；落星台队长独立 120 s 重生，击败后可开「落星台灯匣」（渡灯坠×1（已持有则跳过）、沉星砂×2、灯油×1）；每日游荡者前 2 次与队长首胜各掉沉星砂×1（按世界日重置，满包不丢奖）。
- **存档**：自动存档（信标/星门/营地清场/采集/制作/使用/装备/休息/任务接取与交付/暂停/返回标题/每 20 秒等）+ 暂停面板手动存档；刷新页面后点击“继续旅程”恢复位置、镜头、信标/星门、战斗、背包、双槽装备、采集耗尽/重生、灯油、世界时钟、任务/巡查/奖励、NPC 对话计数、熟练度与湿地基础状态；存档 v6，兼容迁移 v1/v2/v3/v4/v5（旧档已完成星门状态保留），损坏存档安全回退新开局。

## 正式设计约束（已确认）

| 决策项 | 值 | 释义 |
| --- | --- | --- |
| 开场体验 | E | 全面融合（角色选择、电影化序章、神秘身世与自由探索） |
| 核心体验 | E | 全面融合（所有系统相互支撑，玩家可以选择自己的生活方式） |
| 首发规模 | B | 完整区域（大型城市、多个生态区域、遗迹、地下城、完整任务线） |
| 操作方式 | A | 键盘鼠标优先，适合 PC 浏览器 |
| 质量目标 | D | 全面高品质（画面、玩法、剧情、世界模拟、音乐、音效、交互均保持高标准） |

其他定位：3D 开放世界动作 RPG + 生活模拟 + 沙盒冒险；原创东西方融合幻想世界；第三人称越肩；浏览器优先 PC；TypeScript + Three.js + WebGL；单人优先，预留未来联机扩展。完整定义见 [GAME_DESIGN_DOCUMENT.md](./GAME_DESIGN_DOCUMENT.md)。

## 技术基线

| 层 | 当前选择 | 状态 |
| --- | --- | --- |
| 语言 | TypeScript 6（strict） | 已验证 |
| 构建 | Vite 8 | 已验证 |
| 渲染 | Three.js r188 / WebGL2 + EffectComposer（ACES、Bloom、PCF 阴影）+ PMREM 暮色环境光 + 连续昼夜调色 | 已实机验证（无头与有头 Edge，ANGLE D3D11，RTX 5060 Laptop GPU） |
| 状态 / ECS / 战斗 | Store 单一状态源 + 共享轻量 ECS（15 实体）+ 纯逻辑属性/伤害公式 + 统一派生 `deriveAttributes()`（基础 + 装备词缀 + 熟练度） | 03-A 建立，03-B/03-C/03-D 扩展，单测与浏览器覆盖 |
| 世界时间 / NPC / 任务 | 纯时钟与昼夜调色 + 确定性日程 + 数据对话树 + 任务状态机 + 统一 overlay 栈 | 已验证；`worldTime/timeOfDay/npcData/dialogues/quests/overlay` 单测与 E2E |
| 成长 / 装备 | `proficiency.ts` 三线 Lv.1–10（既有逐级加成 + 9 条 04-B 里程碑、首次/每日战斗 XP、清洗）+ `items.ts` 确定性词缀、双槽装备与强化 0–3（`equipmentUpgrades[typeId]`）+ 唯一护符渡灯坠重制继承 + `PlayerController.maxStamina` 动态体力上限 | 已验证；`proficiency/equipment/player/save/phase04b` 单测与 04-B E2E |
| 物品 / 生活 / 存档 | 物品定义与实例分离 + 事务式背包/制作/强化/交付 + 采集/休息 + 存档 v6 迁移（v1–v5 连续补齐 + 04-A v6 增量兼容 + 清洗） | 已验证；v1–v6、清洗/损坏回退有单测与 E2E；详见 `docs/SAVE_SYSTEM.md` |
| 性能 | `core/perf.ts` + 静态刚体合批 `renderBatch.ts` + 敌人/NPC 距离剔除 + 低面数植被 + vendor/app 分包 + 有头 1080p 基准脚本（10 阶段 + 185 s 长跑） | 已实测；idle 836 calls / 673,486 tris，湿地战斗 754 calls / 736,288 tris，185 s Heap 前后半 −1.10 MB；GPU 帧时间/显存 `null`；详见 `docs/PERFORMANCE.md` |
| 测试 | Vitest（20 文件 / 224 项）+ Playwright Core（无头 39 项 04-B E2E + 173 项回归 + 有头 10 阶段 perf） | 已验证 |
| CI | GitHub Actions（lint / typecheck / test / build） | 已配置并远程运行 |
| 托管 | GitHub Pages（`main` 推送自动构建部署） | 已上线：<https://ghjxyc.github.io/Project-Everworld/> |

## 目录结构

```text
.
├─ .github/workflows/ci.yml       # 远程 CI 配置（npm run ci = lint + typecheck + test + build）
├─ docs/                          # 环境审计、图形管线研究、SAVE_SYSTEM.md、PERFORMANCE.md、各阶段证据
├─ docs/evidence/phase03d-*       # Phase 03-D 证据（e2e / regression / perf / probe）
├─ public/favicon.svg
├─ scripts/browser-phase03d-e2e.mjs        # Phase 03-D 无头端到端（88 项）
├─ scripts/browser-phase03d-regression.mjs # 历史回归适配版（173 项，输出 phase03d-reg-*）
├─ scripts/perf-phase03d.mjs               # 有头 GUI 1080p 7 阶段性能采样（含 62 s 长跑）
├─ scripts/probe-phase03d.mjs              # 有头快速 Draw Calls 探针
├─ scripts/browser-phase03c-*.mjs / perf-phase03c.mjs / browser-phase03b-*.mjs ... # 历史阶段脚本（保留）
├─ src/
│  ├─ core/
│  │  ├─ collision.ts             # 圆-AABB 碰撞求解
│  │  ├─ environment.ts           # 运行时能力检测
│  │  ├─ store.ts                 # 同步不可变状态 store
│  │  ├─ ecs.ts                   # 轻量实体/组件/系统
│  │  ├─ combat.ts                # 属性派生、伤害/减伤、弧判定、招式表
│  │  ├─ perf.ts                  # 性能监控（帧/CPU/渲染/统计/Heap/GPU 可选计时）
│  │  └─ math.ts                  # 数学、噪声、阻尼工具
│  ├─ game/
│  │  ├─ config.ts                # 世界/信标/星门/桥/路径配置
│  │  ├─ terrain.ts               # 高度场、可行走高度、建筑平台偏移
│  │  ├─ progression.ts           # 世界目标进度纯逻辑（信标/星门）
│  │  ├─ proficiency.ts           # 角色成长熟练度（三线、阈值、事件表、每日上限、清洗）
│  │  ├─ state.ts                 # GameState（含 inventory/life/worldTime/quests/npcs/proficiency）
│  │  ├─ items.ts                 # 11 物品（含沉星砂、渡灯坠）+ 7 配方 + 确定性词缀 + 强化规则 + 稳定装备类型键
│  │  ├─ inventory.ts             # 12 格背包、堆叠、双槽装备、唯一性、原子制作/强化、对比、清洗
│  │  ├─ lifeData.ts              # 7 资源节点、2 生活站点、重生/灯油常量
│  │  ├─ worldTime.ts             # 世界时钟纯函数、时段、推进/格式化/夹取
│  │  ├─ timeOfDay.ts             # 连续昼夜调色（17:30 精确保留旧暮色配方）
│  │  ├─ overlay.ts               # 统一 overlay 栈（互斥/嵌套/LIFO）
│  │  ├─ npcData.ts               # 3 NPC 日程锚点/巡逻路径与确定性插值
│  │  ├─ npcSystem.ts             # NPC 程序化人形（含静态刚体合批）、共享 ECS、动态碰撞、夜间提灯
│  │  ├─ dialogues.ts             # 数据驱动对话树/状态机/动态选项
│  │  ├─ quests.ts                # 3 条任务状态机、原子交付/奖励/清洗/追踪/札记
│  │  ├─ save.ts                  # 存档 v6 校验、v1–v5 连续迁移、04-A v6 增量兼容与清洗
│  │  ├─ wetlandDrops.ts          # 湿地两箱、每日掉落、原子开箱与领取记录
│  │  ├─ wetlandChests.ts         # 营地旧箱 / 落星台灯匣程序化低模与开合动画
│  │  ├─ renderBatch.ts           # 静态刚体合批工具 bakeStaticGroup
│  │  ├─ resourceNodes.ts         # 资源节点程序化模型、合批、耗尽/重生、ECS
│  │  ├─ lifeStations.ts          # 星岚工坊 + 驿火休憩处、火光动画、ECS
│  │  ├─ textures.ts              # Canvas 程序化贴图
│  │  ├─ sky.ts                   # 动态天空、日光、水面、星点/浮尘
│  │  ├─ environment.ts           # PMREM 程序化暮色环境光
│  │  ├─ assetPipeline.ts         # GLB/DRACO/AnimationMixer 适配器（架构就绪）
│  │  ├─ nature.ts                # 树、草、花、石、芦苇
│  │  ├─ structures.ts            # 广场、星门、三信标、亭、观测站、桥、夜间灯柱/石灯（接入合批）
│  │  ├─ world.ts                 # 场景组装
│  │  ├─ character.ts             # 程序化旅者（接入合批）、战斗/采集/制作/休憩姿态、提灯点光
│  │  ├─ playerCombat.ts          # 战斗阶段机、连击、闪避、受击/死亡、setMaxHp
│  │  ├─ enemySystem.ts           # ECS 敌人营地（接入合批）、AI、投射物、清场查询
│  │  ├─ input.ts                 # 键鼠输入、指针锁、快捷键
│  │  ├─ camera.ts                # 第三人称越肩弹簧相机
│  │  ├─ player.ts                # 角色控制器、重力、涉水、体力（动态 maxStamina）、强制位移
│  │  ├─ audio.ts                 # Web Audio 程序化环境/战斗/生活/升级反馈音
│  │  ├─ storage.ts               # IndexedDB + localStorage 回退
│  │  ├─ minimap.ts               # Canvas 舆图
│  │  ├─ ui.ts                    # 标题/序章/HUD/熟练度条/暂停/完成/背包/装备对比/工作台/对话/札记/时钟/追踪
│  │  └─ app.ts                   # 状态机、系统编排、主循环、成长/装备钩子、QA API
│  ├─ main.ts
│  └─ style.css
├─ tests/                         # 18 个测试文件、186 个测试
├─ docs/GRAPHICS_PIPELINE_RESEARCH.md # 浏览器高质量资产/渲染管线研究
├─ index.html
├─ package.json
├─ vite.config.ts                 # three-vendor + 应用代码分块（rolldown codeSplitting）
└─ 项目文档（见下）
```

## 项目文档

- [PROJECT_STATUS.md](./PROJECT_STATUS.md) — 当前真实进度、实测与 Git 状态
- [PHASE_03D_REPORT.md](./PHASE_03D_REPORT.md) — Phase 03-D 阶段报告（D1–D5）
- [PHASE_04_PLAN.md](./PHASE_04_PLAN.md) — Phase 04 方案（A/B/C 对比、推荐、阶段拆分与下一轮完整指令）
- [PROJECT_ROADMAP.md](./PROJECT_ROADMAP.md) — 分阶段路线图、Phase 03-D 交付与 Phase 04 规划
- [GAME_DESIGN_DOCUMENT.md](./GAME_DESIGN_DOCUMENT.md) — 正式设计约束与 Phase 02/03-A/03-B/03-C/03-D 内容
- [TECHNICAL_ARCHITECTURE.md](./TECHNICAL_ARCHITECTURE.md) — 技术路线、模块边界、派生属性与存档数据流
- [docs/SAVE_SYSTEM.md](./docs/SAVE_SYSTEM.md) — 存档 v5 结构、迁移链与清洗规则
- [docs/PERFORMANCE.md](./docs/PERFORMANCE.md) — 性能基准、优化项、前后对比与口径
- [DEVELOPMENT_RULES.md](./DEVELOPMENT_RULES.md) — 开发、验证、Git 与证据规则
- [TASK_BOARD.md](./TASK_BOARD.md) — 任务清单与状态
- [CHANGELOG.md](./CHANGELOG.md) — 版本记录
- [TEST_REPORT.md](./TEST_REPORT.md) — 实测结果、性能数据与未验证项
- [KNOWN_ISSUES.md](./KNOWN_ISSUES.md) — 已知问题与技术债务
- [ASSET_MANIFEST.md](./ASSET_MANIFEST.md) — 代码依赖与资源许可
- [docs/ENVIRONMENT_AUDIT.md](./docs/ENVIRONMENT_AUDIT.md) — 环境审计
- [docs/GRAPHICS_PIPELINE_RESEARCH.md](./docs/GRAPHICS_PIPELINE_RESEARCH.md) — 图形与资产管线研究（Phase 03 起长期基线）