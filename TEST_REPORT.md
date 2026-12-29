# Test Report

- 测试对象：Project Everworld Phase 02 — Core Vertical Slice（v0.2.0）
- 测试时间：2026-12-29 12:45–12:48（Asia/Shanghai）
- 测试环境：Windows；PowerShell 7.6.4；Node v22.23.2；npm 10.9.8；Microsoft Edge 159.0.4402.78；NVIDIA RTX 5060 Laptop GPU / i9-13900HX / 15.7 GB RAM
- 工作目录：`E:\开放世界`
- 代码提交：`b8edf5a`（`feat: implement Phase 02 core vertical slice and formalize design baseline`）

## 1. 最终验证结果

执行命令：`npm run ci` 与 `npm run smoke`，退出码均为 **0**（`verify` 等价于二者串联）。

| 步骤 | 结果 | 实测证据 |
| --- | --- | --- |
| ESLint | **PASS** | `eslint .` 无报错、无警告 |
| TypeScript | **PASS** | `tsc --noEmit` 退出码 0 |
| Vitest | **PASS** | 5 个测试文件、20 / 20 测试通过（658 ms） |
| Vite build | **PASS** | 38 modules transformed；构建 342 ms |
| 无头 Edge 端到端冒烟 | **PASS** | 62 / 62 检查通过；控制台错误 0；页面错误 0 |

### 构建产物

| 文件 | 大小 | gzip |
| --- | ---: | ---: |
| `dist/index.html` | 7.81 kB | 2.42 kB |
| `dist/assets/index-CmmyabNR.css` | 17.72 kB | 4.81 kB |
| `dist/assets/index-DG5v2OkE.js` | 674.23 kB | 176.15 kB |
| `dist/assets/index-DG5v2OkE.js.map` | 3,412.77 kB | — |
| `dist/favicon.svg` | 957 B | — |

说明：Vite 对 >500 kB 的单个 chunk 给出分包建议，这是提示不是错误；代码拆分列入 Phase 03/06 性能优化。

## 2. 单元测试（20 / 20）

| 文件 | 数量 | 覆盖内容 |
| --- | ---: | --- |
| `tests/environment.test.ts` | 3 | WebGL2 检测、WebGPU API 存在性（不夸大适配器）、非浏览器安全默认值 |
| `tests/collision.test.ts` | 4 | 无碰撞直行、圆-AABB 推出、滑移、世界边界夹紧 |
| `tests/terrain.test.ts` | 5 | 地形确定性、可行走高度与水深、路径/桥/广场高度、结构平台高度（广场 +0.02、星门 +0.46、亭 +0.42、信标台 +0.28 且水深 0） |
| `tests/progression.test.ts` | 4 | 目标文案与完成条件、重复激活去重、未集齐拒绝、集齐后完成 |
| `tests/save.test.ts` | 4 | 存档序列化往返、损坏/非法字段拒绝、相机 pitch 夹取 0.92、旧版本兼容入口 |

## 3. 真实浏览器端到端冒烟（62 / 62）

脚本：`scripts/browser-smoke.mjs`
证据：`docs/evidence/phase02-smoke.json`（完整快照与逐项明细）、`docs/evidence/phase02-*.png`（13 张截图）
浏览器：Playwright Core 1.66.1 驱动本机 Edge 159.0.4402.78，headless，1440×900
渲染环境（snapshot 实测）：`ANGLE (NVIDIA, NVIDIA GeForce RTX 5060 Laptop GPU (0x00002D19) Direct3D11 vs_5_0 ps_5_0, D3D11)`，`WebGL 2.0 (OpenGL ES 3.0 Chromium)`

### 3.1 覆盖链路与结果

| 阶段 | 断言数 | 关键实测 |
| --- | ---: | --- |
| 启动与标题 | 4 | 进入 `title`；标题可见；无存档时隐藏“继续”；页面标题 `Project Everworld · 星岚驿` |
| 电影化序章 | 3 | 点击开始进入 `intro`；点击推进文本变化；跳过进入 `playing` |
| 起始状态 | 8 | HUD 可见；玩家 `(0, 2.17, 35)` 落地；相机 `(0.56, 4.684, 39.225)` 位于身后上方；IndexedDB 自动存档；AudioContext `running`；127 colliders；首帧 466 calls / 394,886 三角面 |
| WASD 行走 | 4 | 1.5 s 内 z 35 → 28.57（位移 6.43 m）；行程/用时累计；相机跟随；保持贴地 |
| Shift 疾行与体力 | 4 | 速度 7.40；体力 100 → 78.97；1.45 s 位移 10.73 m；停止后恢复至 90.43 |
| 跳跃与落地 | 2 | y 0.69 → 1.49（离地，vy 3.29）；落回 0.69 且 grounded |
| 鼠标视角 | 2 | 拖拽/指针锁后 yaw Δ -0.606、pitch Δ -0.276；相机保持高于地形 |
| 碰撞与东林信标 | 6 | 前进被基座阻挡（距中心 1.42 m）；仍在交互半径内；E 激活 `grove`；视觉 level 0.94；自动存档时间戳更新；HUD 1/3 |
| 未集齐星门拒绝 | 4 | 提示“还需 2 座星标”；E 后 `gateReject=0.52`、toast“星门尚未回应 还需要唤醒 2 座星辉信标…”；进度不变 |
| 镜池信标 | 3 | 玩家 `y=1.0` 且未涉水；E 激活 `pool`（2/3，视觉 0.95） |
| 高坡信标 | 4 | 高坡 `y=4.48` 落地；E 激活 `ridge`（3/3）；gateUnlock 0.87；HUD 指引“回到北侧星门” |
| 星门完成与继续 | 6 | 提示“触碰 · 星门”；E 进入 `complete`；gateAwake 1；完成界面含 3/3；继续漫步恢复 `playing`；可再次行走 1.0 m+ 且 HUD 显示“星门已苏醒” |
| 暂停/存档/声音 | 7 | Esc 暂停并释放指针锁（`pointerLocked:false`）；手动存档时间戳更新并弹 toast；静音/恢复切换生效；继续恢复 `playing` |
| 刷新与继续旅程 | 7 | 刷新后 `hasCachedSave:true`；继续按钮可见且摘要含“3 / 3 座信标 · 星门已苏醒”；位置误差 <0.01 m；相机 pitch/yaw 误差 0；进度与信门/信标视觉恢复为 1；HUD 4 个进度点全亮 |
| 控制台健康 | 1 | console errors 数组为空、无 pageerror |

### 3.2 截图证据清单

| 文件 | 内容 |
| --- | --- |
| `phase02-title.png` | 标题界面：星岚驿标题、星门环绕运镜、暮色山脊与树群 |
| `phase02-intro.png` | 电影化序章首段 |
| `phase02-explore.png` | 实机探索：越肩旅者、圆形星盘广场、草丛/树/远山、星门、HUD、小地图、声音按钮 |
| `phase02-beacon-grove-approach.png` | 东林信标接近与交互提示 |
| `phase02-beacon-grove.png` | 东林信标唤醒后晶体/光柱/符文变化与 1/3 HUD |
| `phase02-gate-locked.png` | 未集齐时星门拒绝反馈（变红抖动 + toast） |
| `phase02-beacon-pool.png` | 镜池小岛信标唤醒 |
| `phase02-beacon-ridge.png` | 残垣高坡信标唤醒与 3/3 HUD |
| `phase02-complete.png` | 星门完成界面（3/3、用时、行程、继续漫步/返回标题） |
| `phase02-gate-awake.png` | 完成后星门苏醒实机画面（符文与角色轮廓可读） |
| `phase02-title-continue.png` | 刷新后的标题与“继续旅程”存档摘要 |
| `phase02-restored.png` | 继续旅程恢复后的实机画面与“旅程已恢复”提示 |
| `phase02-title-continue.png` / `phase02-restored.png` 等 | 均由无头 Edge 真实渲染直接截取 |

### 3.3 关键快照数据

- 起始 `render`：`calls 466, triangles 394886, points 260, geometries 293, textures 22`。
- 完成界面时 `render`：`calls 344, triangles 388364, points 260, geometries 302, textures 22`。
- 快照 `fps`：约 120（无头环境 rAF 计时，仅说明循环正常运行，**不作为真实玩家帧率或性能结论**）。

## 4. 首次失败与修复记录（Phase 02）

| 现象 | 原因 | 修复与复验 |
| --- | --- | --- |
| 星门 portal 大量 `useProgram: program not valid` 控制台错误 | 星门自定义 shader 使用 `uniform float active;`，`active` 为 GLSL 保留字 | 重命名 `gatePower`，TS 赋值同步；复跑控制台错误 0 |
| 控制台告警 `PCFSoftShadowMap` 已弃用/移除；`THREE.Clock` 弃用 | three r188 API 变化 | 改用 `THREE.PCFShadowMap`；移除 `THREE.Clock` 改用时间累加 |
| draw calls/三角面只显示最后一个 pass | EffectComposer 多 pass 下 `renderer.info` 自动重置 | `renderer.info.autoReset=false`，每帧 `composer.render` 前手动 `reset()` |
| 起始广场散落悬空石板、远山为三角锥、树冠/岩石偏平面低模 | 初版几何/布局问题 | 圆形星盘贴图广场、三层程序化山脊、平滑法线树冠/岩石、加密草丛；截图复核通过 |
| 星门完成时整屏泛白、符纹不可辨 | Bloom/点光/光晕/自发光叠加过曝 | 下调 Bloom 与星门/信标发光、点光、光晕后复跑 62/62，并人工查看 `phase02-gate-awake.png` |
| `save.ts` 读档后 pitch 被夹到 0.35 上限 | 夹取范围与新相机（pitch 正值为相机升高）相反 | 改为 `[-0.2, 0.92]`，`tests/save.test.ts` 断言同步，20 测试通过 |
| 第一次 lint 失败 | 临时探索脚本 `scripts/explore-phase02.mjs` 与冒烟脚本存在空 catch/未使用变量 | 删除临时脚本、重写正式 `browser-smoke.mjs`，lint 通过；临时 `explore-*.png` 一并清理 |

## 5. 未验证 / 不可夸大项

| 项目 | 状态 | 说明 |
| --- | --- | --- |
| 远景层叠山形是否为最终美术 | 未定 | 当前为程序化山脊，属 Phase 05 可继续提质范围 |
| 真实玩家手感、乐趣与美术观感 | 待用户体验 | 自动化测试只能证明流程与状态正确，不能替代主观体验结论 |
| Firefox / Safari / 移动浏览器 | 未验证 | 本阶段只验证 Windows 无头 Edge；WebGL2 为硬门槛 |
| 真实长时帧率、GPU 显存与内存曲线 | 未验证 | 快照 fps 来自无头 rAF 计时，不作为性能承诺；Phase 03 起做专业采样 |
| GitHub Pages 在线部署 | 未验证 | 尚未配置 Pages；属 Phase 07（或 Phase 03 末经确认提前） |
| 战斗、NPC、任务、制造、联机 | 未实现 | Phase 03/04 范围，不在本阶段宣称完成 |

## 6. GitHub 与 Actions 核验

- 仓库：`ghjxyc/Project-Everworld`（Public，id `1516072932`），创建时使用现有本地工程与提交历史，未重新初始化或覆盖。
- 首次推送（Phase 01 收尾）：`main`、`develop` 均推至 `3130773` 并设置 upstream；当时 Actions 页面看到 run `52448736334`（main，CI #1）与 `52448736430`（develop，CI #2）为 In progress。
- Phase 02 合并推送后 Actions 页面实测：
  - `CI #3`（main，`7c94ed9`，run `52452158919`）：**completed successfully**，耗时 24 s（verify job 17 s）。
  - `CI #4`（develop，`265be15`，run `52452159056`）：**completed successfully**，耗时 20 s。
  - `CI #1`（main，`3130773`，run `52448736334`）与 `CI #2`（develop，`3130773`，run `52448736430`）：**completed successfully**，耗时 47 s / 23 s。
  - 发现 1 条 annotation 警告：`actions/checkout@v4`、`actions/setup-node@v4` 仍目标 Node.js 20 并被强制运行在 Node.js 24；已升级为 `actions/checkout@v5` 与 `actions/setup-node@v5` 并推送复验（最终运行结论见阶段汇报及 Actions 页面）。
- 敏感信息：提交前执行 `git diff --cached --check` 与密钥模式扫描（`sk-*`、`ghp_*`、`github_pat_*`、`AKIA*`、`PRIVATE KEY`），无匹配；未提交 `.env`、令牌、密码或本机凭证。

### Actions 最终核验

- Phase 01 与 Phase 02 的四次运行（#1–#4）均为 `completed successfully`，说明 lint / typecheck / test / build 在 GitHub 托管 runner 上正常执行。
- 工作流升级 v5 后再次推送 `develop` / `main`，最终分支头与对应运行状态以本次阶段汇报记录的实测结果为准。