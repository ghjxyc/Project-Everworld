# Project Everworld

浏览器首发的原创 3D 开放世界游戏：**3D 开放世界动作 RPG + 生活模拟 + 沙盒冒险**。原创东西方融合幻想世界，第三人称越肩视角，TypeScript + Three.js + WebGL。

> **当前状态：Phase 03-B — 背包、采集、制作与生活模拟（v0.4.0）已完成并验证；可玩内容包含星岚驿探索闭环、三段轻击/重击/翻滚战斗与敌人营地、星辉草/星铁矿/沉霜木采集与重生、12 格背包/护符装备、星岚工坊三配方制作、药剂/灯油/护符实际效果、驿火休息恢复、v3 存档（含 v1/v2 迁移）、统一状态/共享 ECS/属性战斗/性能监控。**

- 公开仓库：<https://github.com/ghjxyc/Project-Everworld>
- 远程 CI：<https://github.com/ghjxyc/Project-Everworld/actions>
- 在线游玩（GitHub Pages）：尚未部署，属于 Phase 07 发布范围

## 当前阶段

- 阶段：**Phase 03-B — 背包、采集、制作与生活模拟**
- 版本：`0.4.0`
- 核心内容：
  - **物品与背包**：6 件物品（星辉草、星铁矿石、沉霜木、基础恢复药剂、灯油、基础护符）、3 张配方；12 格行囊 + 护符装备栏；`B` 开关、`Esc` 关闭；选中详情/使用/装备/卸下/丢弃；满包与非法数据清洗。
  - **采集**：星辉草 ×3、星铁矿 ×2、沉霜木 ×2，共 7 个世界节点；`E` 进入计时采集通道，有角色姿态、进度、完成浮字/音效/toast；耗尽/重生时间戳持久化，防连点/移动中断/刷新绕过/复制。
  - **制作**：星岚工坊（`(-5.2, 33.4)`）提供 基础恢复药剂（2 草 + 1 矿，0.52 s）、灯油（2 草 + 1 木，0.48 s）、基础护符（2 矿 + 2 木 + 1 灯油，0.70 s）；单例制作 + 原子扣料/产出，缺料/满包禁用。
  - **使用与战斗联动**：药剂 +45 生命（满血拒绝）；灯油 90 s 提灯强化（真实 `PointLight` 0.9/4.6→13.5/12.5 + HUD 倒计时）；护符防御 +3/生命上限 +10（派生属性 + `setMaxHp` + `mitigateDamage`，真实近战单次 9→8）。
  - **休息与存档**：驿火休憩处（`(6.8, 30.0)`）`E` 进入 1.25 s 休憩，回满生命/体力、`restCount+1`、反馈与自动存档；`life.restCount` 预留 03-C 世界时间接口；存档 v3 持久化背包/装备/耗尽节点/灯油/计数，支持 v1/v2→v3 迁移、清洗与损坏回退。
  - **架构**：统一 store；共享 `EcsWorld`（3 敌 + 7 节点 + 2 站点 = 12 实体）；物品定义与实例分离；事务式背包/制作；节点/站点 `bakeStaticGroup` 静态合批。
- 实测（本机真实执行，详见 `TEST_REPORT.md`）：
  - `npm run ci`：ESLint 0 错误、`tsc --noEmit` 0、Vitest **8 文件 / 71 测试**通过、Vite 生产构建成功（JS 789.23 kB / gzip 214.36 kB）
  - `npm run smoke`：无头 Edge 159、1440×900 **173/173** 通过，控制台错误 0；证据 `docs/evidence/phase03b-smoke.json` 与 `phase03b-*.png`（48 张，历史证据未覆盖）
  - `npm run perf`：有头 Edge 159、1920×1080、RTX 5060 Laptop（ANGLE D3D11）5 阶段（idle/exploration/combat/lifeSimulation/longRun 24 s）实测 217–240 fps，帧间隔 p95 4.3 ms，CPU JS p95 2.2–3.7 ms，draw calls 394–632，三角面 40.3–42.3 万，JS Heap 24 s 净变化 −11.5 MB；`sceneLoadMs=2645.7 ms`；GPU timer/显存不可得均标 `null`；详见 `docs/evidence/phase03b-perf-headed.json`
  - 重要声明：无头冒烟中的 `fps/perf` 只验证监控链路，**不作为实机性能结论**；实机性能以上述有头数据为准；低端硬件/其他浏览器尚未验证

## 快速开始

```powershell
npm install
npm run dev       # 本地开发预览
npm run verify    # lint + typecheck + test + build + 无头 Edge 端到端冒烟
npm run perf      # 有头 GUI Edge 1080p 性能采样（约 65 秒，会弹出浏览器窗口）
```

单独使用：

```powershell
npm run lint
npm run typecheck
npm run test
npm run build
npm run preview
npm run smoke
npm run perf
```

## 玩法（当前 Phase 03-B）

- **移动**：WASD / 方向键；**Shift** 疾行；**Space** 跳跃；**鼠标** 转动越肩视角（点击画面锁定指针）；**滚轮** 缩放；**E** 交互；**Esc / P** 暂停。
- **战斗**：**鼠标左键 / J** 轻击（三段连招：横斩 → 回锋 → 星坠）；**鼠标右键 / K** 重击（断星重斩）；**F** 翻滚闪避（带无敌帧，消耗体力）；**F3** 开关性能面板。
- **背包与装备**：**B** 开关背包（攻击/倒地/采集中不可打开并提示）；点击物品选中后使用 / 装备 / 丢弃 1 件；点击护符栏卸下；`Esc` 关闭背包（不触发暂停）；背包 12 格，满包时采集/制作会明确拒绝。
- **采集**：靠近星辉草/星铁矿/沉霜木节点出现“采集 · 节点名”，按 **E** 进入计时通道；完成后获得 2 个对应材料，节点耗尽并在 14–20 秒后重生；通道中移动/跳跃/攻击/闪避/受击会取消且不消耗节点。
- **制作**：在星岚工坊（起始广场西北侧）按 **E** 打开工作台，点击配方按钮制作；制作中不可重复启动、不可强行关闭，完成时才扣料并放入行囊；材料不足或行囊已满时按钮禁用并显示原因。
- **物品效果**：
  - 基础恢复药剂：恢复 45 点生命（满血时拒绝且不消耗）。
  - 灯油：90 秒提灯强化，角色腰间提灯亮度/照明范围实际增强，HUD 右上显示剩余时间；燃烧中拒绝重复使用。
  - 基础护符：装备后防御 +3、生命上限 +10，实际减少敌人近战/投射物伤害；可在背包中卸下回包。
- **休息**：在驿火（起始广场东南侧）按 **E** 进入 1.25 秒休憩，完成后生命/体力回满、出现闪光/音效/toast 并自动存档。
- **目标与遭遇**：唤醒三座星辉信标（东林、镜池、高坡）后触碰北侧星门完成；西南高地营地有 2 名苔铠游荡者 + 1 名星辉哨兵，击败后触发“营地已肃清”。
- **存档**：自动存档（信标/星门/营地清场/采集/制作/使用/装备/休息/暂停/返回标题/每 20 秒等）+ 暂停面板手动存档；刷新页面后点击“继续旅程”恢复位置、镜头、信标/星门、战斗状态、背包、装备、采集耗尽/重生、灯油与计数（存档 v3，兼容迁移 v1/v2；损坏存档安全回退新开局）。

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
| 渲染 | Three.js r188 / WebGL2 + EffectComposer（ACES、Bloom、PCF 阴影）+ PMREM 暮色环境光 | 已实机验证（无头与有头 Edge，ANGLE D3D11，RTX 5060 Laptop GPU） |
| 状态 / ECS / 战斗 | Store 单一状态源 + 共享轻量 ECS + 纯逻辑属性/伤害公式 | 03-A 建立、03-B 扩展（3 敌 + 7 节点 + 2 站点），单测与浏览器覆盖 |
| 物品 / 生活 / 存档 | 物品定义与实例分离 + 事务式背包/制作 + 采集/休息 + 存档 v3 迁移 | 已验证；v1/v2→v3、清洗/损坏回退有单测与 E2E |
| 性能 | `core/perf.ts` + 有头 1080p 采样脚本 | 已实测 5 阶段；GPU 帧时间/显存不可得标 `null` |
| 测试 | Vitest（71）+ Playwright Core（无头 173 项 + 有头 perf） | 已验证 |
| CI | GitHub Actions（lint / typecheck / test / build） | 已配置并远程运行 |
| 托管 | GitHub Pages | `PLANNED`，尚未部署 |

## 目录结构

```text
.
├─ .github/workflows/ci.yml       # 远程 CI 配置
├─ docs/                          # 环境审计、图形管线研究、Phase 01/02/03-A/03-B 证据
├─ public/favicon.svg
├─ scripts/browser-smoke.mjs      # 真实浏览器无头端到端冒烟（173 项断言）
├─ scripts/perf-sample.mjs        # 有头 GUI 1080p 性能采样（5 阶段）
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
│  │  ├─ state.ts                 # GameState（含 inventory/life）/ 存档快照组装
│  │  ├─ items.ts                 # 6 物品定义 + 3 配方 + 装备修正
│  │  ├─ inventory.ts             # 12 格背包、堆叠、装备、原子制作、清洗
│  │  ├─ lifeData.ts              # 7 资源节点、2 生活站点、重生/灯油常量
│  │  ├─ save.ts                  # 存档 v3 校验、v1/v2→v3 迁移与清洗
│  │  ├─ resourceNodes.ts         # 资源节点程序化模型、合批、耗尽/重生、ECS 实体
│  │  ├─ lifeStations.ts          # 星岚工坊 + 驿火休憩处程序化场景、火光动画、ECS
│  │  ├─ textures.ts              # Canvas 程序化贴图
│  │  ├─ sky.ts                   # 天空、日光、水面、光尘
│  │  ├─ environment.ts           # PMREM 程序化暮色环境光
│  │  ├─ assetPipeline.ts         # GLB/DRACO/AnimationMixer 适配器（架构就绪）
│  │  ├─ nature.ts                # 树、草、花、石、芦苇
│  │  ├─ structures.ts            # 广场、星门、三信标、亭、观测站、桥
│  │  ├─ world.ts                 # 场景组装
│  │  ├─ character.ts             # 程序化旅者、战斗/采集/制作/休憩姿态、提灯点光
│  │  ├─ playerCombat.ts          # 战斗阶段机、连击、闪避、受击/死亡、setMaxHp
│  │  ├─ enemySystem.ts           # ECS 敌人营地、AI、投射物（支持共享 ECS）
│  │  ├─ input.ts                 # 键鼠输入、指针锁、快捷键
│  │  ├─ camera.ts                # 第三人称越肩弹簧相机
│  │  ├─ player.ts                # 角色控制器、重力、涉水、体力、强制位移
│  │  ├─ audio.ts                 # Web Audio 程序化环境/战斗/生活反馈音
│  │  ├─ storage.ts               # IndexedDB + localStorage 回退
│  │  ├─ minimap.ts               # Canvas 舆图
│  │  ├─ ui.ts                    # 标题/序章/HUD/暂停/完成/背包/工作台/休憩反馈
│  │  └─ app.ts                   # 应用状态机、系统编排、主循环、生活循环、QA API
│  ├─ main.ts
│  └─ style.css
├─ tests/                         # 8 个测试文件、71 个测试
├─ docs/GRAPHICS_PIPELINE_RESEARCH.md # 浏览器高质量资产/渲染管线研究
├─ index.html
├─ package.json
├─ vite.config.ts
└─ 项目文档（见下）
```

## 项目文档

- [PROJECT_STATUS.md](./PROJECT_STATUS.md) — 当前真实进度、实测与 Git 状态
- [PROJECT_ROADMAP.md](./PROJECT_ROADMAP.md) — 分阶段路线图与 Phase 03-C 建议计划
- [GAME_DESIGN_DOCUMENT.md](./GAME_DESIGN_DOCUMENT.md) — 正式设计约束与 Phase 02/03-A/03-B 内容
- [TECHNICAL_ARCHITECTURE.md](./TECHNICAL_ARCHITECTURE.md) — 技术路线、模块边界与生活模拟数据流
- [DEVELOPMENT_RULES.md](./DEVELOPMENT_RULES.md) — 开发、验证、Git 与证据规则
- [TASK_BOARD.md](./TASK_BOARD.md) — 任务清单与状态
- [CHANGELOG.md](./CHANGELOG.md) — 版本记录
- [TEST_REPORT.md](./TEST_REPORT.md) — 实测结果、性能数据与未验证项
- [KNOWN_ISSUES.md](./KNOWN_ISSUES.md) — 已知问题与技术债务
- [ASSET_MANIFEST.md](./ASSET_MANIFEST.md) — 代码依赖与资源许可
- [docs/ENVIRONMENT_AUDIT.md](./docs/ENVIRONMENT_AUDIT.md) — 环境审计
- [docs/GRAPHICS_PIPELINE_RESEARCH.md](./docs/GRAPHICS_PIPELINE_RESEARCH.md) — 图形与资产管线研究（Phase 03 起长期基线）