# Project Everworld

浏览器首发的原创 3D 开放世界游戏：**3D 开放世界动作 RPG + 生活模拟 + 沙盒冒险**。原创东西方融合幻想世界，第三人称越肩视角，TypeScript + Three.js + WebGL。

> **当前状态：Phase 02 — Core Vertical Slice（v0.2.0）已完成并本地验证通过；可玩的“星岚驿”核心闭环已上线到 `feature/phase02-core-slice` 并合并至 `develop`/`main`。**

- 公开仓库：<https://github.com/ghjxyc/Project-Everworld>
- 远程 CI：<https://github.com/ghjxyc/Project-Everworld/actions>
- 在线游玩（GitHub Pages）：尚未部署，属于 Phase 07 发布范围

## 当前阶段

- 阶段：Phase 02 — Core Vertical Slice
- 版本：`0.2.0`
- 核心内容：星岚驿区域、程序化第三人称旅者、越肩弹簧相机、地形/碰撞/涉水、三座信标与星门交互闭环、IndexedDB 存档与刷新恢复、Web Audio 程序化环境音、Canvas 舆图小地图、标题/序章/HUD/暂停/完成界面
- 实测：20 项单元测试通过；无头 Edge 真实浏览器 62 项端到端检查通过；控制台错误 0；证据见 `docs/evidence/phase02-*`

## 快速开始

```powershell
npm install
npm run dev       # 本地开发预览
npm run verify    # lint + typecheck + test + build + 无头 Edge 端到端冒烟
```

单独使用：

```powershell
npm run lint
npm run typecheck
npm run test
npm run build
npm run preview
npm run smoke
```

## 玩法（Phase 02）

- **移动**：WASD / 方向键；**Shift** 疾行；**Space** 跳跃；**鼠标** 转动越肩视角（点击画面锁定指针）；**滚轮** 缩放；**E** 交互；**Esc / P** 暂停。
- **目标**：在“星岚驿”唤醒三座星辉信标（东林、镜池、高坡），再回到北侧星门触碰完成；完成后可“继续漫步”自由探索。
- **存档**：自动存档 + 暂停面板手动存档；刷新页面后点击“继续旅程”恢复位置、镜头、进度与信标/星门视觉状态。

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
| 渲染 | Three.js r188 / WebGL2 + EffectComposer（ACES、Bloom、PCF 阴影） | 已实机验证（无头 Edge，ANGLE D3D11，RTX 5060 Laptop GPU） |
| 测试 | Vitest + Playwright Core + 本机 Edge | 已验证 |
| CI | GitHub Actions（lint / typecheck / test / build） | 已配置并远程运行 |
| 托管 | GitHub Pages | `PLANNED`，尚未部署 |

## 目录结构

```text
.
├─ .github/workflows/ci.yml       # 远程 CI 配置
├─ docs/                          # 环境审计、Phase 02 证据
├─ public/favicon.svg
├─ scripts/browser-smoke.mjs      # 真实浏览器端到端冒烟（62 项断言）
├─ src/
│  ├─ core/
│  │  ├─ collision.ts             # 圆-AABB 碰撞求解
│  │  ├─ environment.ts           # 运行时能力检测
│  │  └─ math.ts                  # 数学、噪声、阻尼工具
│  ├─ game/
│  │  ├─ config.ts                # 世界/信标/星门/桥/路径配置
│  │  ├─ terrain.ts               # 高度场、可行走高度、建筑平台偏移
│  │  ├─ progression.ts           # 目标进度纯逻辑
│  │  ├─ save.ts                  # 存档模型校验与迁移入口
│  │  ├─ textures.ts              # Canvas 程序化贴图
│  │  ├─ sky.ts                   # 天空、日光、水面、光尘
│  │  ├─ nature.ts                # 树、草、花、石、芦苇
│  │  ├─ structures.ts            # 广场、星门、三信标、亭、观测站、桥
│  │  ├─ world.ts                 # 场景组装（地形/远山/天空/建筑/植被）
│  │  ├─ character.ts             # 程序化旅者与骨骼式动画
│  │  ├─ input.ts                 # 键鼠输入与指针锁
│  │  ├─ camera.ts                # 第三人称越肩弹簧相机
│  │  ├─ player.ts                # 角色控制器、重力、涉水、体力
│  │  ├─ audio.ts                 # Web Audio 程序化环境音与反馈音
│  │  ├─ storage.ts               # IndexedDB + localStorage 回退
│  │  ├─ minimap.ts               # Canvas 舆图
│  │  ├─ ui.ts                    # 标题/序章/HUD/暂停/完成界面
│  │  └─ app.ts                   # 应用状态机、主循环、QA API
│  ├─ main.ts
│  └─ style.css
├─ tests/                         # 5 个测试文件、20 个测试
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
