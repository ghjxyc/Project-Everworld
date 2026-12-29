# Project Everworld

浏览器首发的原创 3D 开放世界游戏：**3D 开放世界动作 RPG + 生活模拟 + 沙盒冒险**。原创东西方融合幻想世界，第三人称越肩视角，TypeScript + Three.js + WebGL。

> **当前状态：Phase 03-A — 角色、动画与战斗基础（v0.3.0）已完成并验证；可玩内容包含星岚驿探索闭环、三段轻击/重击/翻滚的第三人称战斗、两类敌人与营地遭遇、v2 存档恢复、统一状态/ECS/属性战斗架构与性能监控。**

- 公开仓库：<https://github.com/ghjxyc/Project-Everworld>
- 远程 CI：<https://github.com/ghjxyc/Project-Everworld/actions>
- 在线游玩（GitHub Pages）：尚未部署，属于 Phase 07 发布范围

## 当前阶段

- 阶段：**Phase 03-A — 角色、动画与战斗基础**
- 版本：`0.3.0`
- 核心内容：在星岚驿切片上新增第三人称战斗（轻击连招、重击、翻滚无敌帧、软锁定、受击/死亡/复活）、敌人营地（苔铠游荡者 ×2、星辉哨兵 ×1，AI 状态机 + 投射物 + 清场状态）、血条/敌人条/伤害数字/性能面板（F3）、统一 `GameState` store、ECS 敌人系统、存档 v2（战斗生命/击败列表/世界标志 + v1 迁移）、PMREM 暮色环境光、GLB 骨骼动画接入适配器（仅架构就绪）、持续性能监控与有头 1080p 采样脚本
- 实测：
  - 41 项单元测试通过（7 个文件）
  - 无头 Edge 真实浏览器端到端 **90/90** 检查通过（含 Phase 02 全部 62 项回归 + Phase 03-A 战斗/敌人/闪避/伤害/存档/性能链路 28 项），控制台错误 0，证据 `docs/evidence/phase03a-smoke.json` 与 `phase03a-*.png`
  - 有头 Edge 159、1920×1080、RTX 5060 Laptop（ANGLE D3D11）实测：帧间隔均值 4.17–5.04 ms、p95 4.3 ms（240 Hz 窗口），CPU 帧内 JS 1.03–1.44 ms，`composer.render` 0.92–1.27 ms，draw calls 345–584，三角面 39.8 万–41.5 万，JS Heap 17–29 MB 且 24 秒长时净变化 −1.76 MB；GPU timer 扩展不可用 → `null`，GPU 显存恒为 `null`；详见 `docs/evidence/phase03a-perf-headed.json`
  - 重要声明：无头冒烟中的 `fps/perf` 只验证监控链路，**不作为实机性能结论**；实机性能以上述有头数据为准

## 快速开始

```powershell
npm install
npm run dev       # 本地开发预览
npm run verify    # lint + typecheck + test + build + 无头 Edge 端到端冒烟
npm run perf      # 有头 GUI Edge 1080p 性能采样（约 50 秒，会弹出浏览器窗口）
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

## 玩法（Phase 03-A）

- **移动**：WASD / 方向键；**Shift** 疾行；**Space** 跳跃；**鼠标** 转动越肩视角（点击画面锁定指针）；**滚轮** 缩放；**E** 交互；**Esc / P** 暂停。
- **战斗**：**鼠标左键 / J** 轻击（三段连招：横斩 → 回锋 → 星坠，可在收招时继续排队）；**鼠标右键 / K** 重击（断星重斩）；**F** 翻滚闪避（带无敌帧，消耗体力）；**F3** 开关性能面板。
- **目标与遭遇**：在“星岚驿”唤醒三座星辉信标（东林、镜池、高坡），回到北侧星门触碰完成；西南高地 `(-16, 15)` 有敌人营地，击败两名苔铠游荡者与一名星辉哨兵后触发“营地已肃清”。
- **生存与恢复**：生命 120，归零后 1.9 秒由星辉送回星岚驿广场并恢复 60% 生命；营地在重生后重置。
- **存档**：自动存档 + 暂停面板手动存档；刷新页面后点击“继续旅程”恢复位置、镜头、信标/星门、战斗生命、击败敌人列表与营地肃清标志（存档 schema v2，兼容迁移 v1）。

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
| 状态 / ECS / 战斗 | Store 单一状态源 + 轻量 ECS + 纯逻辑属性/伤害公式 | Phase 03-A 落地，单元测试 + 浏览器覆盖 |
| 性能 | `core/perf.ts` + 有头 1080p 采样脚本 | 已实测；GPU 帧时间/显存不可得时标 `null` |
| 测试 | Vitest（41）+ Playwright Core（无头 90 项） | 已验证 |
| CI | GitHub Actions（lint / typecheck / test / build） | 已配置并远程运行 |
| 托管 | GitHub Pages | `PLANNED`，尚未部署 |

## 目录结构

```text
.
├─ .github/workflows/ci.yml       # 远程 CI 配置
├─ docs/                          # 环境审计、图形管线研究、Phase 02/03-A 证据
├─ public/favicon.svg
├─ scripts/browser-smoke.mjs      # 真实浏览器无头端到端冒烟（90 项断言）
├─ scripts/perf-sample.mjs        # 有头 GUI 1080p 性能采样（npm run perf）
├─ src/
│  ├─ core/
│  │  ├─ collision.ts             # 圆-AABB 碰撞求解
│  │  ├─ environment.ts           # 运行时能力检测
│  │  ├─ store.ts                 # 同步不可变状态 store
│  │  ├─ ecs.ts                   # 轻量实体/组件/系统
│  │  ├─ combat.ts                # 属性派生、伤害/减伤、弧判定、招式表
│  │  ├─ perf.ts                  # 性能监控（帧/CPU/渲染/渲染统计/Heap/GPU 可选计时）
│  │  └─ math.ts                  # 数学、噪声、阻尼工具
│  ├─ game/
│  │  ├─ config.ts                # 世界/信标/星门/桥/路径配置
│  │  ├─ terrain.ts               # 高度场、可行走高度、建筑平台偏移
│  │  ├─ progression.ts           # 目标进度纯逻辑
│  │  ├─ state.ts                 # GameState / 存档快照组装
│  │  ├─ save.ts                  # 存档 v2 校验、v1→v2 迁移与清洗
│  │  ├─ textures.ts              # Canvas 程序化贴图
│  │  ├─ sky.ts                   # 天空、日光、水面、光尘
│  │  ├─ environment.ts           # PMREM 程序化暮色环境光
│  │  ├─ assetPipeline.ts         # GLB/DRACO/AnimationMixer 适配器（架构就绪，待接入资产）
│  │  ├─ nature.ts                # 树、草、花、石、芦苇
│  │  ├─ structures.ts            # 广场、星门、三信标、亭、观测站、桥
│  │  ├─ world.ts                 # 场景组装（地形/远山/天空/建筑/植被）
│  │  ├─ character.ts             # 程序化旅者、战斗动作与分层动画
│  │  ├─ playerCombat.ts          # 战斗阶段机、连击、闪避无敌帧、受击/死亡
│  │  ├─ enemySystem.ts           # ECS 敌人营地、AI、投射物与击败状态
│  │  ├─ input.ts                 # 键鼠输入、指针锁、攻击/闪避/性能快捷键
│  │  ├─ camera.ts                # 第三人称越肩弹簧相机
│  │  ├─ player.ts                # 角色控制器、重力、涉水、体力、强制位移
│  │  ├─ audio.ts                 # Web Audio 程序化环境音与战斗反馈音
│  │  ├─ storage.ts               # IndexedDB + localStorage 回退
│  │  ├─ minimap.ts               # Canvas 舆图
│  │  ├─ ui.ts                    # 标题/序章/HUD(血条/敌人条/伤害数字/性能面板)/暂停/完成
│  │  └─ app.ts                   # 应用状态机、系统编排、主循环、QA API
│  ├─ main.ts
│  └─ style.css
├─ tests/                         # 7 个测试文件、41 个测试
├─ docs/GRAPHICS_PIPELINE_RESEARCH.md # 浏览器高质量资产/渲染管线研究
├─ index.html
├─ package.json
├─ vite.config.ts
└─ 项目文档（见下）
```

## 项目文档

- [PROJECT_STATUS.md](./PROJECT_STATUS.md) — 当前真实进度、实测与 Git 状态
- [PROJECT_ROADMAP.md](./PROJECT_ROADMAP.md) — 分阶段路线图与 Phase 03 方案
- [GAME_DESIGN_DOCUMENT.md](./GAME_DESIGN_DOCUMENT.md) — 正式设计约束与 Phase 02 内容
- [TECHNICAL_ARCHITECTURE.md](./TECHNICAL_ARCHITECTURE.md) — 技术路线与模块边界
- [DEVELOPMENT_RULES.md](./DEVELOPMENT_RULES.md) — 开发、验证、Git 与真实性规则
- [TASK_BOARD.md](./TASK_BOARD.md) — 任务清单与状态
- [CHANGELOG.md](./CHANGELOG.md) — 版本记录
- [TEST_REPORT.md](./TEST_REPORT.md) — 实测结果与未验证项
- [KNOWN_ISSUES.md](./KNOWN_ISSUES.md) — 已知问题
- [ASSET_MANIFEST.md](./ASSET_MANIFEST.md) — 代码依赖与资源许可
- [docs/ENVIRONMENT_AUDIT.md](./docs/ENVIRONMENT_AUDIT.md) — 环境审计
- [docs/GRAPHICS_PIPELINE_RESEARCH.md](./docs/GRAPHICS_PIPELINE_RESEARCH.md) — 图形与资产管线研究（Phase 03 起长期基线）
