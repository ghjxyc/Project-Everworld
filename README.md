# Project Everworld

浏览器首发的原创 3D 开放世界游戏：**3D 开放世界动作 RPG + 生活模拟 + 沙盒冒险**。原创东西方融合幻想世界，第三人称越肩视角，TypeScript + Three.js + WebGL。

> **当前状态：Phase 04-A — 沉星渡湿地（v0.6.0，存档 v6）已完成并验证；在 03-D 完整玩法基础上新增第二小区域「沉星渡湿地」的地形/浅滩/水面、古渡口/沉星营地/落星台残塔/第四座独立信标、湿地芦苇与莎草、3 个采集节点与新材料「沉星砂」、扩展舆图与目标方向箭头、统一水深/联合可玩区域与存档 v6 基础切片（兼容 v1–v5 迁移并保留旧档星门完成状态）。04-B（敌人变体与确定性掉落、装备强化、熟练度里程碑）与 04-C（NPC 分支、日常委托、环境叙事交互）尚未开始，详见 `PHASE_04_OUTLINE.md` 与 `PHASE_04A_REPORT.md`。**

- 公开仓库：<https://github.com/ghjxyc/Project-Everworld>
- 远程 CI：<https://github.com/ghjxyc/Project-Everworld/actions>
- 在线游玩（GitHub Pages）：<https://ghjxyc.github.io/Project-Everworld/>（Phase 04-0 已启用，随 `main` 更新自动部署；线上存档与本地存档互不影响）

> **Phase 04 进展**：方案 A「内容纵深」与五项修订已确认并写入 `PHASE_04_OUTLINE.md`（v0.7.0-r1），GDD 版本适用说明已同步；04-0 在线试玩入口已上线；**04-A 完成**；04-B/04-C 待阶段报告与 04-B 方案经用户确认后进入。

## 当前阶段

- 阶段：**Phase 04-A — 沉星渡湿地**（本地 `VERIFIED`；已按 feature → develop → main 流程合并并核验 CI/Pages）
- 版本：`0.6.0` ｜ 存档：`SAVE_VERSION = 6` ｜ 快照版本：`phase04a-wetland`
- 核心内容：
  - **区域与地形（04-A）**：湿地 `WETLAND_BOUNDS`（x∈[-48,48]、z∈[64,120]）与入口走廊、旧区平滑衔接；统一 `waterDepthAt(x,z) = max(0, WATER_LEVEL - walkableHeightAt)` 为涉水（>0.06）、禁冲刺（≥0.35）、深水阻挡（>0.88）与舆图着色唯一来源；连续减速公式，甲板/栈桥水深恒为 0；可行走区域为旧圆 ∪ 走廊 ∪ 湿地矩形，越界按最近合法点投影。
  - **场景与植被（04-A）**：`createWetlandStructures` 静态合批 9 网格：入口石阶/矮墙/半塌牌坊、古渡口石铺/栈桥/搁浅沉船/石碑/旧灯柱/半截航簿、芦苇荡栈道、沉星营地棚屋/火塘/箱桶/晾架/残旗杆、落星台空心残塔（可进入，塔内铭牌与日志讲台，外部落石）、西侧苇塘木桩；`wetland-reeds` 680 簇与 `wetland-sedge` 3600 簇 InstancedMesh；`sunken-wetland-water` 独立水面复用着色的波光/共享 uniform。
  - **第四信标与星门隔离（04-A）**：`BEACONS` 4 座；`GATE_BEACON_IDS = ['grove','pool','ridge']`；`beacon:wetland` 独立激活（沿用既有探索 XP 事件 +50，不新增里程碑）且不改变星门 `0/3 → 回星门 → 星门已苏醒` 目标链与 HUD 进度。
  - **采集与物品（04-A）**：`herb-4` 芦苇星辉草（星辉草 ×1 / 16 s）、`ore-3` 浅滩沉星砂、`ore-4` 西塘沉星砂（沉星砂 ×1 / 24 s）；新增材料「沉星砂」`sunken-sand`（堆叠 20）；采集/重生/存档清洗复用既有系统；强化与配方留 04-B。
  - **舆图（04-A）**：世界中心 (0,26)、半径 122；新增古渡口/残塔/营地/入口石阶地标；水域着色复用同一 `waterDepthAt`/`MAX_WADE_DEPTH`；N 指北保持，外圈新增目标方向小箭头（只指向星门目标）。
  - **存档 v6（04-A）**：`SAVE_VERSION = 6`，新增 `wetland` 基础切片（04-A 运行时仅写 `visited`，其余为清洗好的后续脚手架）；`parseSaveGame` 接受 v1–v6；旧档 `gateCompleted` 保留不降级（v1–v5 保留，v6 当前档按三座星门信标校验）；玩家坐标范围扩为 x∈[-74,74]、z∈[-70,122] 后经统一区域投影清洗。
  - **保持（03-D 全部）**：三线熟练度 Lv.1–10 逐级加成未改动、双槽装备与确定性词缀、6 配方、三条任务链、3 位 NPC、昼夜、战斗与生活循环、v1–v6 单管线迁移。
  - **明确未做（04-B/04-C）**：敌人变体与确定性掉落、装备强化 0–3、渡灯坠唯一护符、熟练度里程碑奖励、NPC 分支与状态问候、2 条日常委托、5 处环境叙事阅读交互。
- 实测（本机真实执行，详见 `PHASE_04A_REPORT.md`、`TEST_REPORT.md`、`docs/PERFORMANCE.md`）：
  - `npm run ci`：ESLint 0 错误、`tsc --noEmit` 0、Vitest **19 文件 / 205 测试**通过、Vite 生产构建成功（three-vendor 594.90 kB + 应用 284.94 kB + CSS 34.69 kB）
  - `npm run smoke`（Phase 04-A E2E，`scripts/browser-phase04a-e2e.mjs`）：无头 Edge 1600×900 **26/26** 通过，控制台错误 0；`docs/evidence/phase04a-e2e.json` 与 13 张 `phase04a-e2e-*.png`
  - `npm run regression`（`scripts/browser-phase04a-regression.mjs`）：无头 Edge 1440×900 **173/173** 通过（唯一适配：资源节点数 7→10）；`docs/evidence/phase04a-regression.json` + `phase04a-reg-*.png`；旧 `phase03b/03c/03d-*` 脚本与证据未改动
  - `npm run perf`（有头 GUI Edge 1920×1080，8 阶段含 9 s 湿地阶段与 62 s 长跑）：默认视角 Draw Calls **833**（上限 933）、Triangles **870,598**（上限 878,000）；湿地阶段 216 calls / 338,266 tris；`gpuFrameMs`/`gpuMemoryMb = null`；62 s Heap 前后半均值差 +5.64 MB（锯齿、无单调增长但列为遗留观察项）
  - 重要声明：无头 E2E 只验证功能链路；性能只代表上述单台有头设备，**不外推到低端机/其他浏览器/移动端**；本阶段没有真人完整试玩记录（见 `KNOWN_ISSUES.md`）

## 快速开始

```powershell
npm install
npm run dev         # 本地开发预览
npm run verify      # lint + typecheck + test + build + Phase 04-A 无头 E2E
npm run regression  # Phase 02/03-A/B/C/D 全量回归（173 项）
npm run perf        # 有头 GUI Edge 1080p 8 阶段性能采样（含湿地 + 62 s 长跑，约 2 分钟，会弹出浏览器窗口）
```

单独使用：

```powershell
npm run lint
npm run typecheck
npm run test
npm run build
npm run preview
npm run smoke       # Phase 04-A E2E（26 项）
npm run regression  # 全量回归（173 项）
npm run perf        # 有头性能采样（label=after）
npm run smoke:phase03d    # 旧 Phase 03-D E2E（历史脚本，断言旧快照/存档 v5，保留不删）
npm run regression:phase03d # 旧 Phase 03-D 回归（历史脚本）
npm run perf:baseline   # 有头性能采样（label=baseline，旧构建基线对照用）
npm run perf:probe      # 快速 Draw Calls 探针（probe-phase03d.mjs）
```

## 玩法（当前 Phase 04-A）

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
- **沉星渡湿地（04-A）**：从旧区南坡入口石阶沿通道下行进入湿地；浅滩可涉水（移速随水深连续下降、0.35 m 以上禁冲刺），水深超过 0.88 m 的深水与地形自然阻挡；可走芦苇荡栈道与古渡口栈桥，探索古渡口、沉星营地、落星台空心残塔与第四座独立信标「落星台信标」；新增 3 个采集节点：芦苇星辉草（星辉草 ×1）与两处沉星砂矿点（新材料「沉星砂」）；舆图范围覆盖湿地并标出古渡口/残塔/营地/入口，外圈目标箭头只指向星门目标。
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