# Project Status

- 更新时间：2026-12-29 12:50（Asia/Shanghai）
- 当前阶段：**Phase 02 — Core Vertical Slice**
- 阶段状态：**VERIFIED（本地完整验证通过；收尾合并与远程推送执行中）**
- 当前版本：`0.2.0`
- 可玩状态：**是**。`npm run dev` / `npm run preview` 可在浏览器游玩“星岚驿”完整核心闭环。

## 本阶段已完成并验证

| 项目 | 状态 | 证据 |
| --- | --- | --- |
| 五项正式设计写入 GDD | `VERIFIED` | `GAME_DESIGN_DOCUMENT.md`（用户确认 E/E/B/A/D 全文） |
| GitHub 公开仓库与分支 | `VERIFIED` | <https://github.com/ghjxyc/Project-Everworld>（Public）；`main`/`develop` 追踪 `origin/*` |
| 程序化 3D 场景“星岚驿” | `VERIFIED` | `src/game/world.ts`、`sky.ts`、`nature.ts`、`structures.ts`、`textures.ts`、`terrain.ts` |
| 第三人称越肩控制与相机 | `VERIFIED` | `player.ts`、`camera.ts`、`character.ts`；无头 Edge 实测 W 位移、Shift 体力、Space 跳跃、鼠标视角与地形避让 |
| 碰撞与可行走性 | `VERIFIED` | `core/collision.ts`、`player.ts`；实测信标基座圆形碰撞阻挡（dist 1.42）、127 个碰撞体、边界夹紧 |
| 交互与游戏状态变化 | `VERIFIED` | `structures.ts`、`app.ts`、`progression.ts`；三座信标唤醒、未集齐星门拒绝、集齐后星门完成与继续漫步 |
| UI / 序章 / HUD / 舆图 | `VERIFIED` | `ui.ts`、`minimap.ts`、`index.html`、`style.css`；无头 Edge 点击/跳过/暂停/手动存档/声音切换全部实测 |
| 声音与音乐氛围 | `VERIFIED`（程序化合成） | `audio.ts`；实测 AudioContext `running`、静音切换生效；无外部音频资源 |
| 存档与刷新恢复 | `VERIFIED` | `storage.ts`、`save.ts`；实测 IndexedDB 写入、刷新后继续旅程恢复位置/镜头/进度/信标与星门视觉 |
| 单元测试 | `VERIFIED` | 5 个文件、20 个测试通过（Vitest 5.1.2） |
| 静态检查 / 类型 / 构建 | `VERIFIED` | ESLint 0 错误；`tsc --noEmit` 0；Vite 构建通过（JS 674.23 kB / gzip 176.15 kB） |
| 真实浏览器端到端冒烟 | `VERIFIED` | `scripts/browser-smoke.mjs`；无头 Edge 1440×900，62/62 检查通过，控制台错误 0 |
| 远程 CI | `IMPLEMENTED` | `.github/workflows/ci.yml`；推送后核验运行结论（见 TEST_REPORT 与最终汇报） |

## 关键实测数据（2026-12-29 12:47 冒烟）

- 渲染环境：`ANGLE (NVIDIA GeForce RTX 5060 Laptop GPU, Direct3D11)`，WebGL 2.0。
- 进入游戏首帧：466 draw calls、394,886 三角面、293 geometries、22 textures、127 colliders。
- 帧率：无头环境显示约 120 fps，仅作运行时反馈参考，**不作为真实玩家性能结论**；真实性能与内存曲线待 Phase 06 专业采样。
- 玩家起点 `(0, 2.17, 35)`，相机 `(0.56, 4.684, 39.225)`，pitch 0.24。
- 冒烟覆盖：标题 → 序章推进/跳过 → WASD → Shift 疾行/体力 → Space 跳跃/落地 → 鼠标视角 → 信标碰撞 → 东林信标 → 未集齐星门拒绝与提示 → 镜池信标 → 高坡信标 → 星门完成 → 继续漫步 → Esc 暂停 → 手动存档 → 静音/恢复 → 刷新 → 继续旅程恢复。

## GitHub 状态

- 账户：`ghjxyc`
- 仓库：`ghjxyc/Project-Everworld`（Public，repo id `1516072932`）
- 远程：`origin` → `https://github.com/ghjxyc/Project-Everworld.git`
- 分支：`main`、`develop` 已推送并设置 upstream 追踪；Phase 02 在 `feature/phase02-core-slice` 开发，收尾时合并入 `develop` 与 `main` 并推送
- 工作流：`.github/workflows/ci.yml`（lint → typecheck → test → build），触发分支 `main`/`develop` 与 PR
- Actions：<https://github.com/ghjxyc/Project-Everworld/actions>。实测 CI #1–#4（Phase 01 推送与 Phase 02 合并至 `develop`/`main`）均为 `completed successfully`；随后将 `checkout`/`setup-node` 升级到 v5 消除 Node 20 依赖警告并推送复验（最终结论见阶段汇报）
- 敏感信息：已执行密钥模式扫描，无匹配；未提交 `.env`、令牌、密码或本机凭证

## Git 提交记录（本阶段）

| 提交 | 说明 |
| --- | --- |
| `e000684` | `chore: initialize Project Everworld phase 01 baseline` |
| `3130773` | `docs: record phase 01 git baseline` |
| `b8edf5a` | `feat: implement Phase 02 core vertical slice and formalize design baseline`（43 files，+10192/-446） |
| `a276d56` | `docs: record Phase 02 verification, evidence and Phase 03 plan`（12 files，含版本 0.2.0） |
| `265be15` | `merge: Phase 02 core vertical slice into develop` |
| `7c94ed9` | `merge: deliver Phase 02 core vertical slice to main` |
| 收尾 CI 提交 | `chore(ci): update actions to v5` 与对应文档提交，紧随其后推送至 `develop`/`main`；精确哈希以 `git branch -vv` 与远程分支为准 |

## 已锁定的项目约束

- 五项正式设计：开场体验 `E` 全面融合、核心体验 `E` 全面融合、首发规模 `B` 完整区域、操作方式 `A` 键鼠优先适合 PC 浏览器、质量目标 `D` 全面高品质。
- 定位：3D 开放世界动作 RPG + 生活模拟 + 沙盒冒险；原创东西方融合幻想世界；第三人称越肩；浏览器优先 PC；TypeScript + Three.js + WebGL；单人优先预留联机扩展。
- Phase 02 是技术与体验样板，不提前扩图；所有功能结论必须来自真实测试。

## 本阶段发现并修复的问题

1. GLSL 保留字 `active` 用作星门 portal shader uniform 导致编译失败 → 重命名为 `gatePower`。
2. `THREE.PCFSoftShadowMap` 在 three r188 已移除 → 改用 `THREE.PCFShadowMap`；移除弃用的 `THREE.Clock`。
3. `renderer.info` 多 pass 统计被重置 → `autoReset = false` 并在 `composer.render` 前手动重置，使 draw call/三角面统计真实累加。
4. 起始广场原散落悬空石板、远景为圆锥山、树冠/岩石法线平坦 → 改为圆形星盘石板贴图广场、三层程序化山脊、平滑法线树冠与岩石、更密草丛。
5. 星门完成状态 Bloom/点光/光晕过曝导致画面发白 → 调整 Bloom（0.34/0.55/0.68）与星门/信标 emissive、点光、光晕强度，完成后符纹与旅者轮廓清晰可辨（见 `phase02-gate-awake.png`）。
6. `save.ts` 的 camera.pitch 夹取范围为 `[-1.05, 0.35]`，与新相机约定相反 → 改为 `[-0.2, 0.92]` 并同步测试。

## 下一步

进入 **Phase 03 — Core Gameplay**（详见 `PROJECT_ROADMAP.md`）：在保持 60 fps 预算和现有画质的前提下，先做角色/战斗/交互对象与第一层生活模拟闭环，并同步升级程序化角色与植被质量，不提前扩张地图。完整 Phase 02 汇报和风险分析见最终回复与 `TEST_REPORT.md`。