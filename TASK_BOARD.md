# Task Board

- 更新时间：2026-12-29 12:52（Asia/Shanghai）
- 当前阶段：Phase 02 — Core Vertical Slice（`VERIFIED`）→ 准备进入 Phase 03

## Phase 01

| ID | 任务 | 状态 | 证据 / 备注 |
| --- | --- | --- | --- |
| P01-01 | 环境审计（工具链、硬件、浏览器、目录） | `VERIFIED` | `docs/ENVIRONMENT_AUDIT.md` |
| P01-02 | 项目资产审计（本地、GitHub、历史记录） | `VERIFIED` | 初始化前目录为空；无既有 Everworld 仓库与文档 |
| P01-03 | 技术路线确认与最小工程骨架 | `VERIFIED` | Vite + TypeScript + Three.js；启动基线页已由 Phase 02 替换 |
| P01-04 | 建立基础文档体系 | `VERIFIED` | 本仓库全部基础文档 |
| P01-05 | 配置本地自动化质量门 | `VERIFIED` | `npm run verify` / `npm run ci` 退出码 0 |
| P01-06 | 本地 Git 初始化与基线提交 | `VERIFIED` | `e000684`（main）、`3130773`（develop 基线） |
| P01-07 | 创建 GitHub 公开仓库 `ghjxyc/Project-Everworld` | `VERIFIED` | Public；remote id `1516072932`；用户确认公开 |
| P01-08 | 推送远程并配置分支追踪 | `VERIFIED` | `main`/`develop` 均追踪 `origin/*`；Actions 运行已检查（见 TEST_REPORT §6） |
| P01-09 | Phase 01 阶段汇报 | `VERIFIED` | 已交付；后续阶段继续沿用自主开发原则 |
| P01-10 | GitHub Pages 部署 | `PLANNED` | 留至 Phase 07（或 Phase 03 末提前部署可玩预览） |

## Phase 02 — Core Vertical Slice

| ID | 任务 | 状态 | 证据 / 备注 |
| --- | --- | --- | --- |
| P02-01 | 确认五项正式设计并写入 GDD | `VERIFIED` | `GAME_DESIGN_DOCUMENT.md`：E/E/B/A/D 全文 + 项目定位 |
| P02-02 | 游戏循环、渲染器、后处理、输入、越肩相机、玩家控制器 | `VERIFIED` | `app.ts`、`input.ts`、`camera.ts`、`player.ts`、`character.ts`；62 项冒烟覆盖移动/疾行/跳跃/视角 |
| P02-03 | 星岚驿 3D 场景、地形、光照氛围、建筑、植被 | `VERIFIED` | `world.ts`、`sky.ts`、`nature.ts`、`structures.ts`、`textures.ts`；截图 `phase02-*.png` |
| P02-04 | 碰撞、涉水、三信标与星门完整目标链 | `VERIFIED` | `core/collision.ts`、`structures.ts`、`progression.ts`；实测基座阻挡、未集齐拒绝、完成与继续漫步 |
| P02-05 | UI（标题/序章/HUD/暂停/完成）、状态、IndexedDB 存档与恢复 | `VERIFIED` | `ui.ts`、`minimap.ts`、`storage.ts`、`save.ts`；实测刷新后恢复位置/镜头/进度/视觉 |
| P02-06 | 单元测试、真实浏览器端到端冒烟、截图证据 | `VERIFIED` | 20 单元测试通过；`scripts/browser-smoke.mjs` 62/62 通过；13 张截图 + `phase02-smoke.json` |
| P02-07 | 独立审查、视觉/过曝/性能修正、文档更新与阶段汇报 | `VERIFIED` | 修复 shader 保留字、阴影类型、Bloom 过曝、广场与远山质量；本文档与提交 `b8edf5a` 及收尾提交 |
| P02-08 | 合并 `feature/phase02-core-slice` → `develop` → `main` 并推送、核验 Actions | `IN_PROGRESS` | 收尾步骤；推送后记录分支头与 Actions 结论 |

## Phase 03 — Core Gameplay（`PLANNED`）

| ID | 任务 | 状态 | 依赖 / 备注 |
| --- | --- | --- | --- |
| P03-01 | 角色模型/动画提质与手感打磨 | `PLANNED` | 保持程序化，不引入外部模型 |
| P03-02 | 近战战斗、闪避/受击、2 类敌人 AI 与营地遭遇 | `PLANNED` | 复用玩家控制器与碰撞 |
| P03-03 | 采集/制作/背包/装备与休息生活循环 | `PLANNED` | 所有状态进入版本化存档 |
| P03-04 | 昼夜循环与夜间视觉/音景/资源变化 | `PLANNED` | 与存档时间同步 |
| P03-05 | NPC 对话与短任务链、状态持久化 | `PLANNED` | 星岚驿内闭合，不扩图 |
| P03-06 | 自动化测试扩展（≥40 单测）+ 浏览器端到端扩展 + 性能采样 | `PLANNED` | 性能预算 60 fps@1080p 目标 |
| P03-07 | Phase 03 文档、截图、提交、推送与阶段汇报 | `PLANNED` | 遵循每轮验证后自动推进原则 |

## 阻塞与待用户输入

- 无。五项设计已由用户确认，GitHub 仓库已指定为公开仓库 `Project-Everworld`；Phase 02 收尾与 Phase 03 均可按自主开发原则继续。
- 仅在涉及重大方向变更、不可逆操作、权限授权、重大成本或必须由用户选择时再发起确认（例如是否在 Phase 03 末提前部署 GitHub Pages 公开可玩预览）。