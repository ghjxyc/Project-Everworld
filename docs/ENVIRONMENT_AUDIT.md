# Phase 01 — Environment Audit

- 审计时间：2026-12-29 12:09–12:14（Asia/Shanghai）
- 审计对象：本机 Windows 执行环境、`E:\开放世界`、GitHub 连接器与可检索历史资料
- 原则：只记录实际检查结果；未执行的权限不写成已验证

## 1. 执行环境与模型

| 项目 | 实测结果 | 结论 |
| --- | --- | --- |
| 执行环境 | 豆包本地工作环境（本地电脑，Windows） | 可用 |
| Shell | PowerShell 7.6.4 | 可用 |
| 当前工作目录 | `E:\开放世界` | 已确认 |
| 模型选择器 / 模型 ID / 路由日志 | 运行时未暴露 | **无法验证底层模型名称** |
| 本阶段模型切换 / Auto 调度 | 未执行任何切换或 Auto 操作 | 可观测事实；用户指定的模型约束已写入开发规则，但无法由 Agent 强制绑定 |

说明：Agent 不能凭代码风格、工具调用或会话表现推断底层模型 ID；如需固定模型，应在平台侧配置。

## 2. 本机工具与浏览器

| 工具 | 实测结果 | 状态 |
| --- | --- | --- |
| Node.js | v22.23.2 | 可用 |
| npm | 10.9.8 | 可用；依赖安装成功 |
| Corepack | 0.34.6 | 可用 |
| Git | 2.56.0.windows.4 | 可用；全局 `user.name` / `user.email` 已配置（不在此记录具体值） |
| GitHub CLI (`gh`) | 未找到 | 不可用；GitHub 操作走 MCP |
| Microsoft Edge | 159.0.4402.78，位于 `C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe` | 可用；已用于无头冒烟 |
| Google Chrome | 未找到 | 不可用 |
| Playwright 浏览器缓存 | `ms-playwright` 目录不存在 | 无预装；本次使用 `playwright-core` 驱动本机 Edge |

浏览器测试能力结论：**可用并已实际验证**。已用 Playwright Core 启动无头 Edge，加载 Vite 预览产物、执行页面断言并保存截图；其他浏览器尚未验证。

## 3. 硬件与磁盘

| 项目 | 实测结果 |
| --- | --- |
| CPU | 13th Gen Intel Core i9-13900HX，24 核 / 32 线程 |
| 内存 | 15.7 GB |
| 独立显卡 | NVIDIA GeForce RTX 5060 Laptop GPU，8151 MiB 显存，驱动 621.24 |
| 集成显卡 | Intel UHD Graphics |
| 系统盘 / 数据盘 | C 盘空闲 535.3 GB；D 盘空闲 64.9 GB；E 盘空闲 59.9 GB（审计时） |

E 盘空间可支撑当前阶段；后续引入大型资源前需继续监控剩余空间并保持资源预算。

## 4. 项目资产审计

| 检查项 | 实测结果 | 结论 |
| --- | --- | --- |
| `E:\开放世界` 初始化前内容 | 空目录（含隐藏项扫描为空） | 无既有代码/文档/资产需要保留 |
| 本地 Git 仓库 | `git rev-parse --is-inside-work-tree` 返回 not a git repository | 初始化前无仓库 |
| E 盘根目录相关目录 | 仅有 `E:\开放世界` 匹配 Everworld/开放世界 | 未发现其他相关工程 |
| 既有 Unreal Engine 代码或实验 | 未发现 | 无需迁移 |
| 长期记忆检索 | 检索 Everworld 与五个设计字母相关记录，0 条 | 无既有设计决策释义 |
| 可检索豆包历史 | 仅检索到本轮 Master Prompt；未找到更早的选项原文 | 无法恢复 `E/E/B/A/D` 的原文释义 |
| GitHub 同名项目仓库 | `ghjxyc` 名下仅 `lgstudio-cn`，与 Everworld 无关 | 需要新建仓库 |

## 5. GitHub MCP 权限审计

### 5.1 已验证

- `get_me`：授权账户 `ghjxyc`，公开仓库数 1。
- `search_repositories("user:ghjxyc")`：返回 1 个仓库 `ghjxyc/lgstudio-cn`（public），返回权限字段 `admin/maintain/pull/push/triage` 均为 `true`。
- `get_file_contents`：可读取 `ghjxyc/lgstudio-cn` 根目录（README、assets、favicon、index.html、og.png）。
- `list_branches`：可读取 `main` 分支，SHA `46e42173a02786685e3ed8271802e09af5cc1605`，`protected=false`。
- `list_commits`：可读取最近提交，SHA 与 `main` 一致。

### 5.2 工具存在但未执行（权限未实测）

- 创建仓库：`create_repository`
- 创建/更新文件：`create_or_update_file`
- 批量推送文件：`push_files`
- 创建分支：`create_branch`

以上属于外部写操作，在用户确认仓库可见性前不执行，因此不写成“已有权限”。

### 5.3 未暴露能力

- 当前 GitHub MCP 工具集中未发现 GitHub Actions 工作流、Workflow Runs、Pages 部署状态查询工具；因此无法通过 MCP 验证 Actions 与部署状态。
- 仓库创建后需重新探测或改用可验证入口，不能因为 `.github/workflows/ci.yml` 存在就宣称 CI 已通过。

### 5.4 仓库可见性说明

| 选项 | 优点 | 代价 / 风险 |
| --- | --- | --- |
| 私有（Private） | 开发期不公开代码、设计与资源；便于早期试错 | GitHub Pages 受账户套餐限制；免费账户通常不能直接发布私有仓库 Pages，需要后续改公开或采用其他托管 |
| 公开（Public） | 可直接使用 GitHub Pages 与公开 Actions 记录；便于展示 | 代码、设计、测试证据与提交历史立即公开；早期未完成内容也会被看到 |

建议：先创建**私有**仓库保存开发成果；当垂直切片可玩并准备在线验证时，再由用户确认转为公开并启用 Pages。若希望现在就直接用 Pages，则需选择公开。

## 6. 技术方案审计结论

- 浏览器首发路线：**可行**，与当前工具链、Edge 浏览器和静态托管方向一致。
- 当前最小栈：TypeScript + Vite + Three.js + WebGL2；React、Zustand、Rapier、Web Audio、IndexedDB 按阶段引入，避免空依赖。
- 浏览器冒烟：已验证 WebGL2 上下文可创建；WebGPU 只确认 API 暴露，适配器与性能未验证。
- 主要限制：无头浏览器不等于真机性能；Actions/Pages 尚未远程验证；五个设计字母原文缺失。

## 7. 审计结论

Phase 01 **环境审计与本地工程初始化已完成并验证**；远程 GitHub 初始化因仓库可见性需用户确认而处于 `BLOCKED`。没有任何既有资产被删除或覆盖。
## 8. Phase 02 收尾更新（2026-12-29）

- 用户已确认公开仓库 `ghjxyc/Project-Everworld`；沿用现有本地历史与 `main`/`develop` 分支，已推送并配置 upstream。
- 用户已恢复五项设计正式释义（E/E/B/A/D），完整记录于 `GAME_DESIGN_DOCUMENT.md`，不再阻塞内容设计。
- Phase 02 已实现并在本机无头 Edge 159 实测：WebGL2（ANGLE D3D11，RTX 5060 Laptop GPU）、Pointer Lock、IndexedDB、AudioContext 均正常；具体断言与证据见 `TEST_REPORT.md`。
- 第 5 节关于“仓库创建前未执行写操作/可见性待确认/Actions 无法查询”的记录为 Phase 01 审计时的历史状态，已被本节替代；Actions 仍无 MCP 工具，收尾通过读取 GitHub Actions 页面 HTML 核验。

## 9. Phase 03-A 更新（2026-12-29）

- **有头浏览器验证能力**：Playwright Core 1.66.1 可启动本机可见 Edge 159 窗口（1920×1080，dpr 1，窗口位于 0,0），完成约 50 s 的真实渲染性能采样（`npm run perf`）；采样期间窗口确实可见、GPU 为 `ANGLE (NVIDIA, NVIDIA GeForce RTX 5060 Laptop GPU (0x00002D19) Direct3D11 vs_5_0 ps_5_0, D3D11)`、WebGL 2.0。
- **GPU 计时扩展**：本机 Edge 159 + RTX 5060 Laptop 未暴露 `EXT_disjoint_timer_query_webgl2`，`gpuFrameMs` 记录为 `null`、`gpuTimerSupported=false`；未使用估算值替代。
- **GPU 显存**：WebGL 无可靠显存查询接口，`gpuMemoryMb` 恒为 `null` 并在 JSON/面板注明。
- **JS Heap**：有头运行 `performance.memory` 可用，`jsHeapSizeLimit≈4192 MB`，可用于长时趋势采样。
- **显示环境**：有头窗口 rAF 节拍约 240 Hz（帧间隔约 4.17–4.23 ms，p95 4.3 ms）；该数值反映本机显示刷新节拍，不代表所有设备。
- **依赖环境**：Node v22.23.2、npm 10.9.8、three 0.188.0、vite 8.4.6、typescript 6.0.3、eslint 10.17.0、vitest 5.1.2、Playwright Core 1.66.1；无 Chrome、无 `gh` CLI；GitHub 仓库 Public，Actions 仍通过网页 HTML 核验。
- 说明：本机性能数据为高端独显环境实测，低端核显/其他浏览器尚未审计；详细数据见 `TEST_REPORT.md` §4 与 `docs/evidence/phase03a-perf-headed.json`。

## 10. Phase 03-B 更新（2026-12-29）

- **工具链与依赖**：Node v22.23.2、npm 10.9.8、three 0.188.0、vite 8.4.6、typescript 6.0.3、eslint 10.17.0、vitest 5.1.2、Playwright Core 1.66.1；无 Chrome、无 `gh` CLI、无 GitHub Actions MCP；Git 操作使用本地 git CLI，Actions 通过网页 HTML 核验。未新增任何运行时/开发依赖（`BufferGeometryUtils` 来自已安装 `three`）。
- **有头采样能力复验**：`npm run perf` 以可见 Edge 159 窗口（1920×1080、dpr 1）完成 5 阶段采样（约 65 s，新增 12 s `lifeSimulation`），输出 `docs/evidence/phase03b-perf-headed.json` 与 5 张 1080p 截图；`consoleErrors=[]`。
- **GPU/内存能力复核**：`EXT_disjoint_timer_query_webgl2` 仍未暴露（`gpuTimerSupported=false`、`gpuFrameMs=null`）；WebGL 显存不可靠查询（`gpuMemoryMb=null`）；`performance.memory` 可用（JS Heap 上限 4192 MB），24 s 长跑采样净变化 −11.5 MB（19.12–31.92 MB 锯齿波动）。
- **性能变化与优化**：首轮探针起始视角 Draw Calls 1318（7 节点 + 2 站点独立 primitive）→ `bakeStaticGroup` 静态合并后同视角 1046；有头 5 阶段 217–240 fps、calls 394–632、三角面 40.3–42.3 万；`sceneLoadMs` 由 03-A 的 1825 ms 升至 2645.7 ms（+约 821 ms），已列 03-D 优化。
- **验证覆盖**：无头 Edge 1440×900 冒烟扩展到 173 项（71 单测 / 8 文件），覆盖背包/采集/制作/使用/休息/存档 v3 迁移/满包/快速连点/异常存档/战斗冲突；历史 03-A 性能与截图证据未覆盖。
- **网络/远程**：GitHub 远程访问可能偶发 TCP443 波动，使用本地 git CLI 重试并核验 push 成功；Actions 网页 HTML 读取可能延迟，阶段收尾以最终核验记录为准。

## 11. Phase 03-C 更新（2026-12-29）

- **工具链与依赖**：Node v22.23.2、npm 10.9.8、three 0.188.0、vite 8.4.6、typescript 6.0.3、eslint 10.17.0、vitest 5.1.2、Playwright Core 1.66.1 均保持不变；本阶段未新增任何运行时或开发依赖；`package.json` / `package-lock.json` 版本升至 `0.5.0`；新增脚本 `smoke`（Phase 03-C E2E）、`regression`（历史回归）、`perf`（Phase 03-C 有头采样），并保留 `smoke:phase03b` / `perf:phase03b` 供追溯。
- **有头采样能力复验**：`npm run perf` 以可见 Edge 159 窗口（1920×1080、dpr 1，GPU `ANGLE (NVIDIA GeForce RTX 5060 Laptop GPU)` D3D11，WebGL 2.0）完成 6 阶段采样（约 81 s；新增 11 s `worldSimulation`，`longRun` 延长到 30 s 并以 10× 时钟从 04:30 跨到 ~08:30 覆盖 night→dawn→day），输出 `docs/evidence/phase03c-perf-headed.json` 与 6 张 1080p 截图；`consoleErrors=[]`。
- **GPU/内存能力复核**：`EXT_disjoint_timer_query_webgl2` 仍未暴露（`gpuTimerSupported=false`、`gpuFrameMs=null`）；WebGL 显存不可靠查询（`gpuMemoryMb=null`）；`performance.memory` 可用（JS Heap 上限 4192 MB），30 s 长跑时间线 14 点 20.1–33.13 MB 锯齿波动、无单调增长。
- **性能变化**：`sceneLoadMs` 由 03-B 的 2645.7 ms 回落至 **2144.5 ms**（`wallTimeToPlayingMs=4721 ms` 含页面加载/点击/跳过序章）；帧率 221–240 fps、frame p95 4.3 ms（`idleOverview` 首测 8.3 ms）；`idleOverview` Draw Calls 由 394 升至 **1180**、三角面 402,614→763,140（新增 NPC/夜间灯柱/石灯/亭灯与默认视角），其余阶段 calls 400–657、三角面 40.4–42.1 万；Draw Calls 上升已列 03-D 优化项。
- **验证覆盖**：无头 Edge 1440×900 专用 E2E `browser-phase03c-e2e.mjs` 73/73、历史回归 `browser-phase03c-regression.mjs` 173/173；Vitest 14 文件 142 项（+71）；全部产出阶段独立前缀 `phase03c-*`，旧 `phase03b-*` 证据 git 校验零修改。
- **网络/远程**：GitHub 远程访问仍可能偶发 TCP443 超时/重置，本地 git 重试并核验 push；Actions 通过 `api.github.com/repos/ghjxyc/Project-Everworld/actions/runs` 核验，最终合并与 run 记录见 `TEST_REPORT.md` §7。
