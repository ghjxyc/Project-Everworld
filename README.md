# Project Everworld

浏览器首发的原创 3D 开放世界游戏项目。东方与西方幻想元素融合，目标是建立具有统一世界观、稳定系统架构和长期扩展能力的完整游戏，而不是 3D 场景演示或小游戏集合。

> **当前状态：Phase 01 本地初始化基线已通过验证，尚未形成可玩游戏。**

> 当前页面只是工程启动检查页，用于验证构建链与浏览器加载，不代表游戏画面或最终美术。

## 当前阶段

- 阶段：Phase 01 — Environment Audit & Project Initialization
- 阶段状态：`IN_PROGRESS`（本地部分 `VERIFIED`；GitHub 远程仓库创建 `BLOCKED`，等待确认公开/私有）
- 版本：`0.1.0`
- 本地目录：`E:\开放世界`
- 已验证：ESLint、TypeScript、Vitest、Vite 生产构建、无头 Edge 真实加载

## 快速开始

```powershell
npm install
npm run dev       # 本地开发预览
npm run verify    # lint + typecheck + test + build + 无头 Edge 冒烟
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

## 技术基线

| 层 | 当前选择 | 状态 |
| --- | --- | --- |
| 语言 | TypeScript 6（strict） | 已验证 |
| 构建 | Vite 8 | 已验证 |
| 渲染 | Three.js r188 / WebGL2 | 依赖与浏览器 WebGL2 已验证；场景未实现 |
| 测试 | Vitest + Playwright Core + 本机 Edge | 已验证 |
| CI | GitHub Actions（lint / typecheck / test / build） | 工作流文件已写入；远程运行未验证 |
| 托管 | GitHub Pages | `PLANNED`，尚未部署 |

## 目录结构

```text
.
├─ .github/workflows/ci.yml       # 远程 CI 配置
├─ docs/                          # 环境审计与浏览器证据
├─ public/favicon.svg             # 自绘矢量占位图标
├─ scripts/browser-smoke.mjs      # 真实浏览器冒烟脚本
├─ src/
│  ├─ core/environment.ts         # 运行时能力检测
│  ├─ main.ts                     # Phase 01 启动基线页
│  └─ style.css                   # 基线页样式（占位视觉）
├─ tests/environment.test.ts      # 单元测试
├─ index.html
├─ package.json
├─ vite.config.ts
└─ 项目文档（见下）
```

## 项目文档

- [PROJECT_STATUS.md](./PROJECT_STATUS.md) — 当前真实进度与阻塞项
- [PROJECT_ROADMAP.md](./PROJECT_ROADMAP.md) — 分阶段路线图
- [GAME_DESIGN_DOCUMENT.md](./GAME_DESIGN_DOCUMENT.md) — 已确认愿景与待确认设计
- [TECHNICAL_ARCHITECTURE.md](./TECHNICAL_ARCHITECTURE.md) — 技术路线与模块边界
- [DEVELOPMENT_RULES.md](./DEVELOPMENT_RULES.md) — 开发、验证、Git 与真实性规则
- [TASK_BOARD.md](./TASK_BOARD.md) — 任务清单
- [CHANGELOG.md](./CHANGELOG.md) — 版本记录
- [TEST_REPORT.md](./TEST_REPORT.md) — 实测结果与未验证项
- [KNOWN_ISSUES.md](./KNOWN_ISSUES.md) — 已知问题
- [ASSET_MANIFEST.md](./ASSET_MANIFEST.md) — 代码依赖与资源许可
- [docs/ENVIRONMENT_AUDIT.md](./docs/ENVIRONMENT_AUDIT.md) — Phase 01 环境审计原始结论