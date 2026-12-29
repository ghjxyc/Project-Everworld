# Project Everworld

浏览器首发的原创 3D 开放世界游戏：**3D 开放世界动作 RPG + 生活模拟 + 沙盒冒险**。原创东西方融合幻想世界，第三人称越肩视角，TypeScript + Three.js + WebGL。

> **当前状态：Phase 03-D — 成长系统、装备扩展、存档整合与性能优化（v0.6.0）已完成并验证；在 03-C 全部玩法基础上新增三条熟练度成长线（探索/战斗/生活，Lv.1–10）、双槽装备（武器 + 护符，确定性词缀，6 件装备 + 6 张配方）、存档 v5（兼容 v1–v4 连续迁移与清洗），并完成真实有头采样的性能优化（默认视角 Draw Calls 1166→811、阴影投射体 339→204、JS 拆为 vendor + 应用两块、62 s 长跑无内存增长）。**

- 公开仓库：<https://github.com/ghjxyc/Project-Everworld>
- 远程 CI：<https://github.com/ghjxyc/Project-Everworld/actions>
- 在线游玩（GitHub Pages）：<https://ghjxyc.github.io/Project-Everworld/>（Phase 04-0 已启用，随 `main` 更新自动部署；线上存档与本地存档互不影响）

> **Phase 04 进展**：方案 A「内容纵深」已确认并启动——04-0 在线试玩入口已上线；04-A/B/C 待 `PHASE_04_OUTLINE.md`（沉星渡湿地、敌人掉落、强化、叙事分支与存档 v6 大纲）用户确认后开工。

## 当前阶段

- 阶段：**Phase 03-D — 成长系统、装备扩展、存档整合与性能优化**（已进入 D5 验收与发布）
- 版本：`0.6.0` ｜ 存档：`SAVE_VERSION = 5` ｜ 快照版本：`phase03d-growth-equipment`
- 核心内容：
  - **成长（D1）**：`proficiency` 数据切片——探索（信标 +50 / 地标 +25 / 星门 +100 / 夜巡 +70）、战斗（首次击败 +25 / 营地 +60 / 高地 +80 / 重复击杀 +8 每日至多 48）、生活（采集 +4 每日至多 60 / 制作 +12 / 驿火重燃 +50）；Lv.1–10 阈值 `[0,50,120,210,320,450,600,770,960,1170]`；探索每级 体力上限 +2、移速 +0.02；战斗每级 攻击 +1、生命上限 +2；生活每级 生命上限 +2、Lv.4/7/10 各 防御 +1，采集读条随生活等级缩短至 Lv.10 的 0.82×；HUD 左下三条熟练度进度条 + 升级 toast/音效；一次性事件记入 `claimedEvents` 幂等，重复事件受每日上限约束；全部加成进入 `getDerivedAttributes()` 统一派生，体力上限真实作用于玩家控制器（`PlayerController.maxStamina`）。
  - **装备（D2）**：`equipment = { weapon, charm }` 双槽；确定性词缀 5 种（锋锐 攻 +2、生息 生命 +6、守御 防御 +1、沉稳 体力 +6、轻灵 移速 +0.08）；新增逐风长剑（攻击 +7，锋锐+轻灵）、星辉短剑（攻击 +5，锋锐）、霜纹护符（防御 +3 / 生命 +14 / 体力 +6）及 3 张新配方；基础护符保持 防御 +3 / 生命 +10；装备详情显示属性、词缀、当前状态与替换对比；武器真实改变战斗伤害，护符真实改变防御/生命/体力上限。
  - **存档 v5（D3）**：持久化 `proficiency` 与双槽装备；v1/v2/v3/v4 → v5 走同一条 `parseCommon + sanitize*` 管线连续补齐；非法熟练度/超界等级/未知装备/非法词缀/重复事件/越界每日计数/损坏任务状态被清洗，结构损坏或非法 JSON 安全拒绝并回到新开局入口。
  - **性能（D4）**：`src/game/renderBatch.ts` 静态刚体合批（亭/桥/观星台塔身/石灯/信标底座/星门石构 + 敌人与 NPC 刚体部件 + 主角部件，动态/透明件排除）；`three-vendor` 与应用代码分块；有头 Edge 1080p 七阶段基准（含 62 s 长跑覆盖黄昏→夜晚→黎明→白昼与 UI 开关）：默认视角 Draw Calls 1166→811（−30.4%）、阴影投射体 339→204（−39.8%）、网格 551→387、几何体 543→379、默认视角可见三角面 339,506 不变；JS 产物 vendor 594.90 kB/144.84 kB gz + 应用 263.25 kB/90.51 kB gz；`sceneLoadMs` 3.7–4.1 s；62 s 长跑 Heap 锯齿无持续增长；GPU 帧时间/显存恒为 `null`（接口不可得）；fps 受本机 240 Hz vsync 量化与外负载影响波动大，不宣称提升。
  - **保持（03-C 全部）**：世界时钟与连续昼夜、3 位日程 NPC 与四段对话、三条委托链（驿火重燃 → 高地驱扰 → 夜巡星岚）与星岚札记、三连击/重击/翻滚战斗与星风营地、7 采集节点 / 12 格行囊 / 工坊制作、驿火休憩、Canvas 舆图、Web Audio 程序化音效（以上均经 173 项历史回归验证）。
- 实测（本机真实执行，详见 `TEST_REPORT.md` 与 `PHASE_03D_REPORT.md`）：
  - `npm run ci`：ESLint 0 错误、`tsc --noEmit` 0、Vitest **18 文件 / 186 测试**通过、Vite 生产构建成功（2 JS chunk：three-vendor 594.90 kB / gzip 144.84 kB + 应用 263.25 kB / gzip 90.51 kB，CSS 34.69 kB / gzip 8.31 kB）
  - `npm run smoke`（Phase 03-D E2E）：无头 Edge、1600×900 **88/88** 通过，控制台错误 0；`docs/evidence/phase03d-e2e.json` 与 12 张 `phase03d-e2e-*.png`
  - `npm run regression`（历史 02/03-A/B/C 全量回归适配版）：无头 Edge **173/173** 通过；`docs/evidence/phase03d-regression.json` 与 `phase03d-reg-*.png`；旧 `phase03b-*`、`phase03c-*` 证据未修改
  - `npm run perf`：有头 Edge 159.0.4402.78、1920×1080、RTX 5060 Laptop（ANGLE D3D11）三份证据 `phase03d-perf-baseline/after/after-run2.json` 均通过；GPU 帧时间/显存 `null`
  - 重要声明：无头 E2E 只验证功能链路；性能只代表上述单台有头设备，**不外推到低端机/其他浏览器/移动端**；本阶段没有真人完整试玩记录（见 `KNOWN_ISSUES.md`）

## 快速开始

```powershell
npm install
npm run dev         # 本地开发预览
npm run verify      # lint + typecheck + test + build + Phase 03-D 无头 E2E
npm run regression  # Phase 02/03-A/03-B/03-C 历史回归（173 项）
npm run perf        # 有头 GUI Edge 1080p 7 阶段性能采样（含 62 s 长跑，约 2 分钟，会弹出浏览器窗口）
```

单独使用：

```powershell
npm run lint
npm run typecheck
npm run test
npm run build
npm run preview
npm run smoke       # Phase 03-D E2E（88 项）
npm run regression  # 历史回归（173 项）
npm run perf        # 有头性能采样（label=after）
npm run perf:baseline   # 有头性能采样（label=baseline，旧构建基线对照用）
npm run perf:probe      # 快速 Draw Calls 探针（probe-phase03d.mjs）
```

## 玩法（当前 Phase 03-D）

- **移动**：WASD / 方向键；**Shift** 疾行；**Space** 跳跃；**鼠标** 转动越肩视角（点击画面锁定指针）；**滚轮** 缩放；**E** 交互/对话推进；**Esc / P** 暂停。
- **战斗**：**鼠标左键 / J** 轻击（横斩 → 回锋 → 星坠）；**鼠标右键 / K** 重击（断星重斩）；**F** 翻滚闪避（无敌帧，消耗体力）；**F3** 开关性能面板。
- **成长与熟练度**：HUD 左下显示探索 / 战斗 / 生活三条熟练度条与等级；发现地标与信标、完成营地和委托、采集与制作会获得对应熟练度经验；升级即时提升派生属性（如探索提升体力上限与移速、战斗提升攻击与生命上限）并弹出升级提示；首次完成的事件只奖励一次，重复采集/制作/击杀受每日上限约束。
- **装备与词缀**：背包 **B** 打开，物品详情会显示装备类型、基础属性、确定性词缀、当前是否已装备以及与当前装备的差异；武器栏/护符栏可点击卸下；武器影响攻击伤害，护符影响防御/生命上限/体力上限。
- **NPC 与对话**：靠近岑岚/闻砚/云朔出现“交谈”提示，按 **E** 打开对话；**E / Space / Enter** 推进下一句；最后一句用**鼠标点击**选项（接取/交付/继续/告别）；**Esc** 退出。对话中不能打开背包/工作台。
- **任务与札记**：HUD 右上显示当前任务/步骤；按 **L** 打开“星岚札记”查看三条委托的锁定/进行中/已完成状态与奖励；**L** 或 **Esc** 关闭。打开任何面板时世界时钟冻结。
- **世界时间**：HUD 左上显示 `第 N 日 · HH:MM · 时段`；时间只在自由游玩时流动；在驿火休息推进 2 游戏小时；夜晚（19:30–05:00）灯火点亮、夜巡委托需提灯。
- **背包与装备**：**B** 开关背包；点击物品选中后使用 / 装备 / 丢弃 1 件；点击武器栏/护符栏卸下；背包 12 格，满包时采集/制作/任务交付会明确拒绝，满包时卸下装备也会被拒绝（换装仍可进行）。
- **采集**：靠近星辉草/星铁矿/沉霜木节点出现“采集 · 节点名”，按 **E** 进入计时通道；完成后获得 2 个对应材料，节点耗尽并在 14–20 秒后重生；通道中移动/跳跃/攻击/闪避/受击会取消且不消耗节点；生活熟练度越高读条越短（Lv.10 为 0.82×）。
- **制作**：在星岚工坊（起始广场西北侧）按 **E** 打开工作台，点击配方按钮制作（6 张配方：灯油、药剂、基础护符 + 逐风长剑、星辉短剑、霜纹护符）；制作中不可重复启动、不可强行关闭，完成时才扣料并放入行囊；材料不足或行囊已满时按钮禁用并显示原因。
- **物品效果**：
  - 基础恢复药剂：恢复 45 点生命（满血时拒绝且不消耗）。
  - 灯油：90 秒提灯强化（真实 `PointLight` 0.9/4.6→13.5/12.5 + HUD 倒计时）；燃烧中拒绝重复使用；夜晚用于点亮夜巡。
  - 基础护符：防御 +3、生命上限 +10；霜纹护符：防御 +3 / 生命上限 +14 / 体力上限 +6。
  - 逐风长剑：攻击 +7、移动速度 +0.08；星辉短剑：攻击 +5。
- **休息**：在驿火（起始广场东南侧）按 **E** 进入 1.25 秒休憩，完成后生命/体力回满到**派生上限**、`restCount+1`、时间推进 2 游戏小时、反馈/自动存档。
- **目标与遭遇**：唤醒三座星辉信标（东林、镜池、高坡）后触碰北侧星门完成；西南高地营地有 2 名苔铠游荡者 + 1 名星辉哨兵，击败后触发“营地已肃清”（用于高地驱扰委托）。
- **存档**：自动存档（信标/星门/营地清场/采集/制作/使用/装备/休息/任务接取与交付/暂停/返回标题/每 20 秒等）+ 暂停面板手动存档；刷新页面后点击“继续旅程”恢复位置、镜头、信标/星门、战斗、背包、双槽装备、采集耗尽/重生、灯油、世界时钟、任务/巡查/奖励、NPC 对话计数、熟练度（三线 XP/等级/一次性事件/每日计数）；存档 v5，兼容迁移 v1/v2/v3/v4，损坏存档安全回退新开局。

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
| 成长 / 装备 | `proficiency.ts` 熟练度切片（三线 Lv.1–10、一次性事件幂等 + 每日上限、清洗）+ `items.ts` 确定性词缀与双槽装备 + `PlayerController.maxStamina` 动态体力上限 | 已验证；`proficiency/equipment/player/save` 单测与 03-D E2E |
| 物品 / 生活 / 存档 | 物品定义与实例分离 + 事务式背包/制作/交付 + 采集/休息 + 存档 v5 迁移（v1–v4 连续补齐 + 清洗） | 已验证；v1/v2/v3/v4→v5、清洗/损坏回退有单测与 E2E；详见 `docs/SAVE_SYSTEM.md` |
| 性能 | `core/perf.ts` + 静态刚体合批 `renderBatch.ts` + vendor/app 分包 + 有头 1080p 基准脚本（7 阶段 + 62 s 长跑） | 已实测；Draw Calls 1166→811；GPU 帧时间/显存 `null`；详见 `docs/PERFORMANCE.md` |
| 测试 | Vitest（186）+ Playwright Core（无头 88 专用 + 173 回归 + 有头 7 阶段 perf） | 已验证 |
| CI | GitHub Actions（lint / typecheck / test / build） | 已配置并远程运行 |
| 托管 | GitHub Pages | `PLANNED`，尚未部署（见 `PHASE_04_PLAN.md`） |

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
│  │  ├─ items.ts                 # 9 物品定义（含 3 新装备）+ 6 配方 + 确定性词缀 + 装备修正
│  │  ├─ inventory.ts             # 12 格背包、堆叠、双槽装备、原子制作、对比、清洗
│  │  ├─ lifeData.ts              # 7 资源节点、2 生活站点、重生/灯油常量
│  │  ├─ worldTime.ts             # 世界时钟纯函数、时段、推进/格式化/夹取
│  │  ├─ timeOfDay.ts             # 连续昼夜调色（17:30 精确保留旧暮色配方）
│  │  ├─ overlay.ts               # 统一 overlay 栈（互斥/嵌套/LIFO）
│  │  ├─ npcData.ts               # 3 NPC 日程锚点/巡逻路径与确定性插值
│  │  ├─ npcSystem.ts             # NPC 程序化人形（含静态刚体合批）、共享 ECS、动态碰撞、夜间提灯
│  │  ├─ dialogues.ts             # 数据驱动对话树/状态机/动态选项
│  │  ├─ quests.ts                # 3 条任务状态机、原子交付/奖励/清洗/追踪/札记
│  │  ├─ save.ts                  # 存档 v5 校验、v1–v4 连续迁移与清洗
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