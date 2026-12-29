# Project Everworld

浏览器首发的原创 3D 开放世界游戏：**3D 开放世界动作 RPG + 生活模拟 + 沙盒冒险**。原创东西方融合幻想世界，第三人称越肩视角，TypeScript + Three.js + WebGL。

> **当前状态：Phase 03-C — NPC、任务、昼夜与世界模拟（v0.5.0）已完成并验证；可玩内容包含星岚驿探索闭环、三连击/重击/翻滚战斗与营地、星辉草/星铁矿/沉霜木采集与重生、12 格背包/护符装备、星岚工坊三配方、药剂/灯油/护符效果、驿火休息、世界时钟与连续昼夜、3 位日程 NPC 与对话、三条委托链与星岚札记、v4 存档（兼容 v1/v2/v3 迁移）。**

- 公开仓库：<https://github.com/ghjxyc/Project-Everworld>
- 远程 CI：<https://github.com/ghjxyc/Project-Everworld/actions>
- 在线游玩（GitHub Pages）：尚未部署，属于 Phase 07 发布范围

## 当前阶段

- 阶段：**Phase 03-C — NPC、任务、昼夜与世界模拟**
- 版本：`0.5.0`
- 核心内容：
  - **世界时间与昼夜**：`worldTime{day, minuteOfDay, timeScale}` 唯一时间源，默认 0.8 游戏分/现实秒（1 游戏日=30 现实分），起始第 1 日 17:30 黄昏；四时段（黎明 05–07 / 白昼 07–17 / 黄昏 17–19:30 / 夜晚 19:30–05）；仅游玩中且无面板时推进；HUD 显示 `第 N 日 · HH:MM · 时段`；连续昼夜天空/太阳/雾/水/曝光/星点/浮尘，黄昏与夜晚自动点亮灯柱、石灯、亭灯并叠加夜间环境音层；17:30 精确保留旧暮色配方。
  - **NPC 与对话**：三位日程 NPC——岑岚（星岚守望者，驿火旁/广场）、闻砚（星岚工坊匠人）、云朔（夜巡旅人，白天亭畔补眠、夜晚提灯巡星道）；四时段确定性锚点/往返巡逻，共享 ECS 与动态碰撞；靠近 `E` 交谈，`E`/`Space`/`Enter` 逐句推进，最后一句鼠标点击选项；对话中冻结世界时间，不能叠开背包/工作台。
  - **任务链**：`L` 打开星岚札记，HUD 追踪当前委托。
    1. **驿火重燃**（岑岚）：采集 2 星辉草 + 1 沉霜木 → 工坊制作 1 瓶灯油 → 交付（扣 1 瓶灯油）→ 奖励基础恢复药剂 ×2。
    2. **高地驱扰**（岑岚，完成驿火重燃后）：肃清星风营地 → 向岑岚复命 → 奖励灯油 ×1 + 药剂 ×1。
    3. **夜巡星岚**（云朔，完成高地驱扰后）：入夜后使用灯油点亮提灯 → 巡查星道中段/东林口/镜池岔口 → 向云朔复命 → 奖励药剂 ×1 + 灯油 ×1。
    - 奖励只发一次（双击/重复交付防护）；满包交付整体拒绝、不扣材料不推进任务且不显示虚假感谢。
  - **统一 Overlay 栈**：背包/工作台/对话/任务札记互斥，`Esc` 只关最上层；所有面板打开时冻结时间/战斗输入。
  - **生活循环（03-B 保持）**：6 件物品（星辉草、星铁矿石、沉霜木、基础恢复药剂、灯油、基础护符）、3 张配方；12 格行囊 + 护符装备栏；7 个世界采集节点（星辉草 ×3、星铁矿 ×2、沉霜木 ×2）耗尽/重生；药剂 +45 生命、灯油 90 s 提灯强化、护符防御 +3/生命上限 +10；驿火休憩恢复生命/体力并推进 2 游戏小时（120 游戏分）+ 自动存档。
  - **战斗（03-A 保持）**：三段轻击、重击、翻滚无敌帧、软锁定、受击/死亡重生；星风营地 2 苔铠游荡者 + 1 星辉哨兵；`handlePlayerAttackHit` 已改用派生属性。
  - **存档 v4**：持久化 `worldTime`、`quests{ember,highland,night,flags,patrolSites}`、`npcs.talked`、背包/装备/生活/战斗/进度；支持 v1/v2/v3→v4 自动迁移与清洗（时间夹取/取模、未知 NPC 过滤、任务链修复），损坏存档安全回退新开局。
  - **架构**：统一 store；共享 `EcsWorld`（3 敌 + 7 节点 + 2 站点 + 3 NPC = 15 实体）；纯函数世界时钟/昼夜调色/日程/对话/任务状态机；统一 overlay 栈；事务式背包/制作/任务交付。
- 实测（本机真实执行，详见 `TEST_REPORT.md`）：
  - `npm run ci`：ESLint 0 错误、`tsc --noEmit` 0、Vitest **14 文件 / 142 测试**通过、Vite 生产构建成功（JS 838.12 kB / gzip 230.36 kB）
  - `npm run smoke`（Phase 03-C E2E）：无头 Edge 159、1440×900 **73/73** 通过，控制台错误 0；`docs/evidence/phase03c-smoke.json` 与 18 张 `phase03c-*.png`
  - `npm run regression`：无头 Edge **173/173** 通过，历史回归保持；`docs/evidence/phase03c-regression.json` 与 43 张 `phase03c-reg-*.png`；旧 `phase03b-*` 证据未修改
  - `npm run perf`：有头 Edge 159、1920×1080、RTX 5060 Laptop（ANGLE D3D11）6 阶段（idle/exploration/combat/lifeSimulation/worldSimulation/longRun 30 s 跨夜→黎明→白昼）实测 221–240 fps，帧间隔 p95 4.3 ms（idle 首测 8.3 ms），CPU JS 均值 1.44–3.74 ms，draw calls 400–657（idle 1180）、三角面 40.4–42.1 万（idle 763,140），JS Heap 30 s 锯齿 20.1–33.13 MB 无单调增长；`sceneLoadMs=2144.5 ms`；GPU timer/显存不可得均标 `null`；详见 `docs/evidence/phase03c-perf-headed.json`
  - 重要声明：无头冒烟中的 `fps/perf` 只验证监控链路，**不作为实机性能结论**；实机性能以上述有头数据为准；低端硬件/其他浏览器尚未验证

## 快速开始

```powershell
npm install
npm run dev         # 本地开发预览
npm run verify      # lint + typecheck + test + build + Phase 03-C 无头 E2E
npm run regression  # 历史 Phase 02/03-A/03-B 无头回归（173 项）
npm run perf        # 有头 GUI Edge 1080p 6 阶段性能采样（约 81 秒，会弹出浏览器窗口）
```

单独使用：

```powershell
npm run lint
npm run typecheck
npm run test
npm run build
npm run preview
npm run smoke       # 同 npm run verify 的浏览器段（Phase 03-C E2E）
npm run regression
npm run perf
```

## 玩法（当前 Phase 03-C）

- **移动**：WASD / 方向键；**Shift** 疾行；**Space** 跳跃；**鼠标** 转动越肩视角（点击画面锁定指针）；**滚轮** 缩放；**E** 交互/对话推进；**Esc / P** 暂停。
- **战斗**：**鼠标左键 / J** 轻击（横斩 → 回锋 → 星坠）；**鼠标右键 / K** 重击（断星重斩）；**F** 翻滚闪避（无敌帧，消耗体力）；**F3** 开关性能面板。
- **NPC 与对话**：靠近岑岚/闻砚/云朔出现“交谈”提示，按 **E** 打开对话；**E / Space / Enter** 推进下一句；最后一句用**鼠标点击**选项（接取/交付/继续/告别）；**Esc** 退出。对话中不能打开背包/工作台。
- **任务与札记**：HUD 右上显示当前任务/步骤；按 **L** 打开“星岚札记”查看三条委托的锁定/进行中/已完成状态与奖励；**L** 或 **Esc** 关闭。打开任何面板时世界时钟冻结。
- **世界时间**：HUD 左上显示 `第 N 日 · HH:MM · 时段`；时间只在自由游玩时流动；在驿火休息推进 2 游戏小时；夜晚（19:30–05:00）灯火点亮、夜巡委托需提灯。
- **背包与装备**：**B** 开关背包；点击物品选中后使用 / 装备 / 丢弃 1 件；点击护符栏卸下；背包 12 格，满包时采集/制作/任务交付会明确拒绝。
- **采集**：靠近星辉草/星铁矿/沉霜木节点出现“采集 · 节点名”，按 **E** 进入计时通道；完成后获得 2 个对应材料，节点耗尽并在 14–20 秒后重生；通道中移动/跳跃/攻击/闪避/受击会取消且不消耗节点。
- **制作**：在星岚工坊（起始广场西北侧）按 **E** 打开工作台，点击配方按钮制作；制作中不可重复启动、不可强行关闭，完成时才扣料并放入行囊；材料不足或行囊已满时按钮禁用并显示原因。
- **物品效果**：
  - 基础恢复药剂：恢复 45 点生命（满血时拒绝且不消耗）。
  - 灯油：90 秒提灯强化（真实 `PointLight` 0.9/4.6→13.5/12.5 + HUD 倒计时）；燃烧中拒绝重复使用；夜晚用于点亮夜巡。
  - 基础护符：装备后防御 +3、生命上限 +10，实际减少敌人近战/投射物伤害；可在背包中卸下回包。
- **休息**：在驿火（起始广场东南侧）按 **E** 进入 1.25 秒休憩，完成后生命/体力回满、`restCount+1`、时间推进 2 游戏小时、反馈/自动存档。
- **目标与遭遇**：唤醒三座星辉信标（东林、镜池、高坡）后触碰北侧星门完成；西南高地营地有 2 名苔铠游荡者 + 1 名星辉哨兵，击败后触发“营地已肃清”（用于高地驱扰委托）。
- **存档**：自动存档（信标/星门/营地清场/采集/制作/使用/装备/休息/任务接取与交付/暂停/返回标题/每 20 秒等）+ 暂停面板手动存档；刷新页面后点击“继续旅程”恢复位置、镜头、信标/星门、战斗、背包、装备、采集耗尽/重生、灯油、世界时钟、任务/巡查/奖励、NPC 对话计数与计数（存档 v4，兼容迁移 v1/v2/v3；损坏存档安全回退新开局）。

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
| 状态 / ECS / 战斗 | Store 单一状态源 + 共享轻量 ECS（15 实体）+ 纯逻辑属性/伤害公式 | 03-A 建立、03-B/03-C 扩展，单测与浏览器覆盖 |
| 世界时间 / NPC / 任务 | 纯时钟与昼夜调色 + 确定性日程 + 数据对话树 + 任务状态机 + 统一 overlay 栈 | 已验证；`worldTime/timeOfDay/npcData/dialogues/quests/overlay` 单测与 E2E |
| 物品 / 生活 / 存档 | 物品定义与实例分离 + 事务式背包/制作/交付 + 采集/休息 + 存档 v4 迁移 | 已验证；v1/v2/v3→v4、清洗/损坏回退有单测与 E2E |
| 性能 | `core/perf.ts` + 有头 1080p 采样脚本 | 已实测 6 阶段；GPU 帧时间/显存不可得标 `null` |
| 测试 | Vitest（142）+ Playwright Core（无头 73 专用 + 173 回归 + 有头 6 阶段 perf） | 已验证 |
| CI | GitHub Actions（lint / typecheck / test / build） | 已配置并远程运行 |
| 托管 | GitHub Pages | `PLANNED`，尚未部署 |

## 目录结构

```text
.
├─ .github/workflows/ci.yml       # 远程 CI 配置
├─ docs/                          # 环境审计、图形管线研究、各阶段证据
├─ public/favicon.svg
├─ scripts/browser-phase03c-e2e.mjs        # Phase 03-C 无头端到端（73 项）
├─ scripts/browser-phase03c-regression.mjs # 历史回归（173 项，输出 phase03c-reg-*）
├─ scripts/perf-phase03c.mjs               # 有头 GUI 1080p 6 阶段性能采样
├─ scripts/browser-smoke.mjs / perf-sample.mjs # 历史阶段脚本（保留）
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
│  │  ├─ progression.ts           # 目标进度纯逻辑
│  │  ├─ state.ts                 # GameState（含 inventory/life/worldTime/quests/npcs）
│  │  ├─ items.ts                 # 6 物品定义 + 3 配方 + 装备修正
│  │  ├─ inventory.ts             # 12 格背包、堆叠、装备、原子制作、清洗
│  │  ├─ lifeData.ts              # 7 资源节点、2 生活站点、重生/灯油常量
│  │  ├─ worldTime.ts             # 世界时钟纯函数、时段、推进/格式化/夹取
│  │  ├─ timeOfDay.ts             # 连续昼夜调色（17:30 精确保留旧暮色配方）
│  │  ├─ overlay.ts               # 统一 overlay 栈（互斥/嵌套/LIFO）
│  │  ├─ npcData.ts               # 3 NPC 日程锚点/巡逻路径与确定性插值
│  │  ├─ npcSystem.ts             # NPC 程序化人形、共享 ECS、动态碰撞、夜间提灯
│  │  ├─ dialogues.ts             # 数据驱动对话树/状态机/动态选项
│  │  ├─ quests.ts                # 3 条任务状态机、原子交付/奖励/清洗/追踪/札记
│  │  ├─ save.ts                  # 存档 v4 校验、v1/v2/v3→v4 迁移与清洗
│  │  ├─ resourceNodes.ts         # 资源节点程序化模型、合批、耗尽/重生、ECS
│  │  ├─ lifeStations.ts          # 星岚工坊 + 驿火休憩处、火光动画、ECS
│  │  ├─ textures.ts              # Canvas 程序化贴图
│  │  ├─ sky.ts                   # 动态天空、日光、水面、星点/浮尘
│  │  ├─ environment.ts           # PMREM 程序化暮色环境光
│  │  ├─ assetPipeline.ts         # GLB/DRACO/AnimationMixer 适配器（架构就绪）
│  │  ├─ nature.ts                # 树、草、花、石、芦苇
│  │  ├─ structures.ts            # 广场、星门、三信标、亭、观测站、桥、夜间灯柱/石灯
│  │  ├─ world.ts                 # 场景组装
│  │  ├─ character.ts             # 程序化旅者、战斗/采集/制作/休憩姿态、提灯点光
│  │  ├─ playerCombat.ts          # 战斗阶段机、连击、闪避、受击/死亡、setMaxHp
│  │  ├─ enemySystem.ts           # ECS 敌人营地、AI、投射物、清场查询
│  │  ├─ input.ts                 # 键鼠输入、指针锁、快捷键
│  │  ├─ camera.ts                # 第三人称越肩弹簧相机
│  │  ├─ player.ts                # 角色控制器、重力、涉水、体力、强制位移
│  │  ├─ audio.ts                 # Web Audio 程序化环境/战斗/生活/夜间反馈音
│  │  ├─ storage.ts               # IndexedDB + localStorage 回退
│  │  ├─ minimap.ts               # Canvas 舆图
│  │  ├─ ui.ts                    # 标题/序章/HUD/暂停/完成/背包/工作台/对话/札记/时钟/追踪
│  │  └─ app.ts                   # 状态机、系统编排、主循环、世界模拟整合、QA API
│  ├─ main.ts
│  └─ style.css
├─ tests/                         # 14 个测试文件、142 个测试
├─ docs/GRAPHICS_PIPELINE_RESEARCH.md # 浏览器高质量资产/渲染管线研究
├─ index.html
├─ package.json
├─ vite.config.ts
└─ 项目文档（见下）
```

## 项目文档

- [PROJECT_STATUS.md](./PROJECT_STATUS.md) — 当前真实进度、实测与 Git 状态
- [PROJECT_ROADMAP.md](./PROJECT_ROADMAP.md) — 分阶段路线图、Phase 03-C 交付与 Phase 03-D 建议计划
- [GAME_DESIGN_DOCUMENT.md](./GAME_DESIGN_DOCUMENT.md) — 正式设计约束与 Phase 02/03-A/03-B/03-C 内容
- [TECHNICAL_ARCHITECTURE.md](./TECHNICAL_ARCHITECTURE.md) — 技术路线、模块边界与世界模拟数据流
- [DEVELOPMENT_RULES.md](./DEVELOPMENT_RULES.md) — 开发、验证、Git 与证据规则
- [TASK_BOARD.md](./TASK_BOARD.md) — 任务清单与状态
- [CHANGELOG.md](./CHANGELOG.md) — 版本记录
- [TEST_REPORT.md](./TEST_REPORT.md) — 实测结果、性能数据与未验证项
- [KNOWN_ISSUES.md](./KNOWN_ISSUES.md) — 已知问题与技术债务
- [ASSET_MANIFEST.md](./ASSET_MANIFEST.md) — 代码依赖与资源许可
- [docs/ENVIRONMENT_AUDIT.md](./docs/ENVIRONMENT_AUDIT.md) — 环境审计
- [docs/GRAPHICS_PIPELINE_RESEARCH.md](./docs/GRAPHICS_PIPELINE_RESEARCH.md) — 图形与资产管线研究（Phase 03 起长期基线）