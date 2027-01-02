# 《Project Everworld · 星岚驿》v2.0.0 问题清单修复报告

- 报告日期：2027-01-02（Asia/Shanghai）
- 原始清单：`ISSUE_LIST_v2.0.0_2027-01-02.md`（基线 `main` @ `fd68f45`，v2.0.0 正式版）
- 版本：仍为 `2.0.0`（维护更新；`SAVE_VERSION = 6` 未升版，旧存档兼容）
- 结论：**清单 9 项中 7 项已关闭（EW-01 / 02 / 03 / 05 / 06 / 07 / 08），1 项延后（EW-04），1 项为待用户定夺的风险提示（EW-09）**。所有「通过」均来自本机真实运行（命令输出见 §3），未验证项在 §5 如实列出。

---

## 1. 状态总览

| 编号 | 优先级 | 标题 | 状态 | 一句话结果 |
| --- | --- | --- | --- | --- |
| EW-01 | P1 | 相机被树冠遮挡 | **已修复** | 76 棵树注册为仅相机使用的树冠障碍，镜头臂被树冠挡住时收短到树冠外；实测期望镜头位深入树冠 0.57–0.94 m 时臂长 4.35 → 3.56 m，镜头落在树冠外 |
| EW-02 | P2 | 无触屏 / 移动端适配 | **已修复（最小集）** | 虚拟摇杆 + 6 键（轻击/重击/翻滚/跳跃/互动/暂停）+ 拖动转视角 + 双击摇杆疾行；触屏默认「低」画质；Chromium 移动视口模拟自动化实测通过 |
| EW-03 | P2 | 无存档导出 / 导入 | **已修复** | 暂停面板导出/导入 `EWSAVE1:` 文本码，解码走既有迁移与校验链；非法码提示原因且不覆盖存档 |
| EW-04 | P2 | `app.ts` 单文件 8,382 行 | **延后（开放）** | 未拆分，现 8,500 行；清单原本即注明「不单独排期」，建议后续按 `worldAssembly / uiBindings / inputBindings` 分批搬移 |
| EW-05 | P3 | 战斗时提示条 3 张 + 左侧 5 面板 | **已修复** | 战斗 toast ≤ 2、非紧急通知延后到脱战；熟练度默认折叠、札记可折叠（`C`/`T` 热键）；战斗隐藏键位条；1080p / 720p 实测 |
| EW-06 | P3 | 霜垣盐原高画质过曝 | **已修复（高画质）** | 盐壳基色下调 + 霜垣区域曝光 ×0.9 / 泛光 ×0.6；同机位高画质 meanLuma 199.1 → 159.5、高亮像素 60.57% → 0.43%、暗部 0.94% → 5.53% |
| EW-07 | P3 | 生产构建携带 sourcemap | **已修复** | 默认不产 `.map`（`EVERWORLD_SOURCEMAP=1` 才开启）；`dist` 161 文件 / 12,538,460 B / 0 个 `.map` |
| EW-08 | P4 | 文档口径不一致 + `GAME_OVERVIEW.md` 未入库 | **已修复** | 口径改为 84 文件 45,428 行（约 4.5 万）、45 文件 463 项测试、`dist` 161 文件 11.95 MiB；总览入库并列入 README 索引 |
| EW-09 | P4 | “Everworld” 名称未查重 | **已登记，待定夺** | 公开检索见同名 Steam 游戏与小说，中文名「星岚驿」未见重名；未做官方商标检索，未改名 |

---

## 2. 逐项说明

### EW-01 相机被树冠遮挡（P1，已修复）

- **改法**：按清单方案 A——不复用玩法碰撞体，新增一份仅相机读取的障碍列表。
  - `src/game/camera.ts`：`CanopyObstacle { x, z, baseY, stepY, radii }`（6 层半径自下而上描述树冠剖面）、`canopyRadiusAt()`、`hitsCanopy()`；`sampleBoomOcclusion()` 增加可选 `canopies` 参数，在原有地形高度 / 碰撞体采样之外逐采样点检测树冠（包裹镜头枢轴自身的树冠跳过）；`CameraController.setObstacles()`。
  - `src/game/nature.ts`：`measureCanopyProfile(geometry)` 从几何顶点量取树冠轮廓（`CANOPY_MIN_LOCAL_Y = 1.9`、`CANOPY_SLICE_COUNT = 6`，不手填魔数）；`createNature(scene, colliders, cameraObstacles?)` 为 76 棵树注册障碍，`baseY = terrainHeightAt(x, z) − 0.05 + canopy.minY × scale`。
  - `src/game/world.ts` → `app.ts`：`WorldSystem.cameraObstacles` 交给 `cameraController.setObstacles(...)`；调试 API 增加 `getCameraObstacles()`。
- **验证**：`tests/camera-canopy.test.ts` 5 项；浏览器验收（`scripts/v200-issue-fixes-verify.mjs`，无头 Edge）在出生点附近探测最多 12 棵树，选中期望镜头位深入树冠 0.57–0.94 m 的一棵（坐标 23.79, −2.08）：`occlusion.occluded = true`、`occlusionRatio ≈ 0.808`、臂长 4.35 → 3.56 m，实际镜头位在树冠半径之外；对照（镜头背向树）`occluded = false`、`ratio = 1`。截图：`docs/evidence/v200fix-ew01-canopy-occlusion.png`。
- **残余**：只做「收短镜头臂」；清单方案 B 的树冠透明淡化未做（树是 `InstancedMesh`，不能只淡化单棵）。遮挡极端贴脸时仍可能看到树冠边缘，但不再整屏被盖住。

### EW-02 触屏 / 移动端适配（P2，已修复——范围：最小集）

- **改法**：
  - `src/game/touchControls.ts`（新建）：`isTouchUiPreferred()`、`computeStickAxes()`（死区 0.14、半径 52 px、上推为前进）、`TOUCH_DOUBLE_TAP_MS = 320` 双击摇杆疾行、DOM 层（`.touch-stick` + `.touch-actions` 3×2 网格：轻击 / 重击 / 翻滚 / 跳跃 / 互动 / 暂停，暂停键占左上格 `grid-column: 1; grid-row: 1`）。
  - `src/game/input.ts`：新增虚拟输入通道 `setVirtualAxes / setVirtualSprint / queueVirtualAction / addLookDelta / onEnabledChange`；修触屏拖视角——`pointerType === 'touch'` 时不走 pointer lock，`pointermove` 一律按 client 差值累计，`dragPointerId` 在松手 / 失能 / reset / blur / 失锁时清空。
  - `src/game/app.ts`：挂载触控层，暴露 `getTouchState()`；触屏设备无已保存画质偏好时默认 `low`。
  - `src/style.css`：`body.touch-ui` 下 `touch-action: none`（画布、触控层、摇杆、按钮）、`overscroll-behavior: none`、禁用文本选择；`(pointer: coarse) and (max-height: 560px)` 下缩放左侧 HUD 并给出触屏紧凑布局；把紧凑版「旅途小笺」教程卡从右侧（会压住触屏按钮簇）改泊到指南针下方居中并置于触控层之上。
  - `index.html`：`description` / `twitter:description` 文案更新为 PC 键鼠或手机横屏触屏。
- **验证**：`tests/touch-controls.test.ts` 7 项；浏览器验收使用 Playwright 移动上下文（844×390、DPR 1、`hasTouch`、`isMobile`、iPhone UA）：
  - 默认画质 `low`；摇杆与 6 键可见；
  - 推摇杆 `axes.z = 0.92` 且角色实际位移 > 0.4 m；双击摇杆 `sprint = true`；松手后轴与疾行归零；
  - 拖屏 `yaw` 变化；轻击按钮 `attackCount` 递增；
  - 传送苔金林信标后出现 `interaction.kind === 'beacon' && allowed === true`，按互动键唤醒第一座信标；
  - 暂停键打开暂停面板并隐藏触控层，继续后恢复；
  - 640×360 下摇杆 / 6 键 / 状态卡（及在屏的教学提示卡）全部在视口内且两两不重叠。
  - 截图：`docs/evidence/v200fix-ew02-touch-landscape.png`（844×390）、`v200fix-ew02-touch-640x360.png`。
- **残余（KI-43 仍开放）**：真实 Android Chrome / iOS Safari 实机、真实手机性能、双指缩放未测；本轮只在无头 Chromium 移动模拟下验证。

### EW-03 存档导出 / 导入（P2，已修复）

- **改法**：
  - `src/game/save.ts`：`SAVE_CODE_PREFIX = 'EWSAVE1:'`、`encodeSaveCode / decodeSaveCode / saveCodeErrorMessage`（区分 空 / 格式错 / 损坏 / 不支持的版本 / 内容非法），解码后走既有 `migrateSaveGame → parseSaveGame`，不另写解析。
  - `index.html` + `src/game/ui.ts`：暂停面板新增 `#save-transfer` 区块（`#save-transfer-code` 文本框、`#btn-save-export`、`#btn-save-import`、`#save-transfer-status`）；导出时填入文本码、自动聚焦选中并尝试写入剪贴板（不可用时保留选中供手动复制）。
  - `src/game/app.ts`：`exportSaveCode() / importSaveCode()`——导入解码成功后重盖 `savedAt`、`applySaveToGame`、写回存储并 toast；任何失败只提示原因，不触碰现有存档。
- **验证**：`tests/save-transfer.test.ts` 6 项；浏览器验收：导出码 3,256 字符、`EWSAVE1:` 开头；修改角色状态后导入成功（状态行 `good`），位置 / 世界时间 / 熟练度 / 朝向恢复（yaw 按角度归一比较，−π 与 π 等价）；粘贴非法码后提示 `warn` 且角色状态与 `localStorage['everworld-save-slot-1']` 未被改动。截图：`docs/evidence/v200fix-ew03-save-transfer.png`。
- **残余**：验收口径中「在另一台机器的干净浏览器导入」在本机以「清空运行时状态 + 同一存档键重建」的等价路径验证，未用第二台真机。

### EW-04 `app.ts` 拆分（P2，延后）

- 现状：`src/game/app.ts` 8,500 行（基线 8,382 行，本轮 EW 接线 +118 行），本轮未拆分。
- 理由：清单将其列为「与功能迭代并行推进，不单独排期」；一次搬移 5,000+ 行、涉及 30 余个模块的闭包依赖，单独作为一次性重构风险远高于收益，且 17 套历史回归本轮没有条件全部重跑兜底。
- 建议路径（沿用清单）：① 世界装配（地形 / 植被 / 建筑 / 碰撞体注册）→ `worldAssembly.ts`；② 面板与 HUD 绑定 → `uiBindings.ts`；③ 输入分发 → `inputBindings.ts`；每批只搬不改行为，跑 `npm run test` + `phase13-full-run` 后再进入下一批。

### EW-05 战斗 HUD 降密度（P3，已修复）

- **改法**：
  - 战斗判定：`ui.ts` 以 `updateEnemyBar` 可见性驱动 `#hud[data-combat]`；战斗中 toast 上限 3 → 2，`priority < 2` 的非紧急通知（见闻录解锁、拾取、自动存档等）延后到脱战后放出；脱战恢复上限 3 并放出延后队列。
  - 左列：`#proficiency-hud` 默认 `data-collapsed="true"`（摘要「探索 Lv.x · 战斗 Lv.x · 生活 Lv.x」，`C` 展开查看进度条）；`#quest-tracker` 可折叠（`T`）；战斗中隐藏 `.objective-detail` 与底部 `.controls-hint`。
  - 交互可达性：探索中浏览器处于 pointer lock，鼠标事件落在画布上，HUD 按钮真实鼠标点不到（与历史 11A-01 同因）。因此加键盘热键 `C` / `T`（`playing`、无 overlay 时生效），按钮上标出 `C` / `T` 角标，键位条注明「C 熟练度详情 / T 折叠札记」。
  - `ui.ts` 新增 `toggleProficiencyExpanded() / toggleQuestCollapsed() / getPanelCollapseState()`；`getToastState()` 增加 `limit / combat`；`toast()` / `debugToast()` 增加仅调试用的 `hold` 参数（`hold = true` 跳过自动消失计时，供慢速软件渲染截图取证；游戏内正常通知不受影响）。
- **验证**（浏览器，无头 Edge，真实战斗）：
  - 1920×1080 与 1280×720 战斗态：左侧常驻面板 3 块（`.objective-card`、`#quest-tracker`、`#proficiency-hud`），顶部可见 toast 2 张且 DOM 同步、`limit = 2`，中心窗口（宽 32%–68% × 高 28%–82%）无任何 HUD / toast 侵占，`.controls-hint` 为 `display: none`；
  - 按 `C` / `T` 切换生效，DOM `.click()` 绑定也已验证；脱战后 `limit` 回到 3 且 `visible ≥ 1`（延后通知被放出）；
  - 截图：`docs/evidence/v200fix-ew05-hud-combat-1080p.png`、`v200fix-ew05-hud-combat-720p.png`（顶部各 2 张高优先级提示、左侧 3 块面板、无底部键位条）。
- **追加修复（用户反馈，2027-01-02）**：按 `E` 交互后，顶部提示条（toast）与目标指南针（如「星辉信标 · 约 139 m」）上下叠在一起，提示条文字压在罗盘胶囊上影响阅读。原因：`.toast-layer` 原为 `top: 22px`、`.objective-compass` 原为 `top: 34px`，二者在垂直方向重叠。修复：指南针上移至 `top: 10px`（矮屏 ≤560px 仍为 8px），`.toast-layer` 下移至 `top: 48px`（矮屏 36px），提示条始终堆叠在罗盘下方；验收脚本新增 2 项（1920×1080 与 1280×720 下提示条顶边 ≥ 罗盘底边且无矩形相交），总计 **51/51 PASS**，截图 `v200fix-ew05-hud-combat-1080p.png` / `-720p.png` 可见罗盘与提示条分行显示。
- **残余**：桌面正常游玩时鼠标锁定，折叠按钮仍需用 `C` / `T`；鼠标样式不锁定的场景（暂停、对话等）可点击。

### EW-06 霜垣盐原过曝（P3，已修复——高画质）

- **改法**：`src/game/terrain.ts` 下调 `SALT_CRUST [0.6,0.66,0.7]`、`SALT_CRUST_SHADE [0.44,0.53,0.6]`、`SALT_MIRROR [0.38,0.53,0.61]`、`FROST_ROCK [0.34,0.39,0.47]`、`FROST_PATH [0.52,0.56,0.61]`；`src/game/app.ts` 新增 `FROSTVEIL_REGION_EXPOSURE_TRIM = 0.9`、`FROSTVEIL_REGION_BLOOM_TRIM = 0.6`，叠乘到 `weatherExposureMult / weatherBloomMult`（只调参数，不改几何）。
- **验证**（同机位 `setWorldTime(1, 630)` + `teleportToFrostveil('basin')`，high 画质，中央窗口亮度统计，0–255）：

| 指标 | 修复前 `phase10d-perf-frostveil-basin-high.png` | 修复后 `v200fix-ew06-frostveil-basin-high.png` |
| --- | --- | --- |
| meanLuma | 199.1 | **159.5** |
| 高亮像素占比（亮度 ≥ 200） | 60.57% | **0.43%** |
| 暗部占比（亮度 ≤ 40） | 0.94% | **5.53%** |
| max / min | 251.8 / 26.9 | 252.1 / 9.5 |

  修复后截图目视：盐壳起伏纹理、角色轮廓与斗篷褶皱、远景山脊与天空层次均可分辨，未压成死黑。
- **残余**：清单验收里的「三档画质各出一张对比图」只完成了高画质；medium / low 未做前后对照，也未由真人复评观感。

### EW-07 生产构建携带 sourcemap（P3，已修复）

- **改法**：`vite.config.ts` `sourcemap: process.env.EVERWORLD_SOURCEMAP === '1'`。
- **验证**：最终 `npm run build` 后 `dist` 共 **161 个文件 / 12,538,460 B（11.95 MiB）/ 0 个 `.map`**（清单基线：164 文件，含约 5.5 MB map）；最大资源 `three-vendor-*.js` 618 KB、`main-*.js` 583.7 KB、`main-*.css` 62.5 KB、`gltf-loader-*.js` 43.8 KB。

### EW-08 文档口径 + `GAME_OVERVIEW.md` 入库（P4，已修复）

- `GAME_OVERVIEW.md`：第 17 行 / 测试表 / 代码规模段 / 本地 CI 行统一改为 **84 个文件 45,428 行（约 4.5 万行）**、**Vitest 45 文件 463 项**、`tests/` 45 文件约 9,800 行、`scripts/` 93 个、`dist` 161 文件 / 11.95 MiB（默认不带 sourcemap）；§2.2 / §2.3 / §10 的「触屏未实现 / 无导出导入」改为现状并写明验证边界。
- `GAME_OVERVIEW.md` 已随本次提交入库，并在 `README.md` 顶部加入文档索引。
- 同步更新：`README.md`（环境 / 操作 / 存档 / 新版本摘要段）、`RELEASE_NOTES_v2.0.0.md`（维护更新段、操作表新增 `C` / `T`、已知限制改写触屏）、`KNOWN_ISSUES.md`（新增 2027-01-02 复核段）、`CHANGELOG.md`（新增 2027-01-02 条目）。
- 口径：行数为 `wc -l` 等价口径（统计换行符数量）得到的 45,428 行，与清单给出的 44,298 行同口径（本轮 EW 修复净增 1,130 行、1 个新文件 `touchControls.ts`）。

### EW-09 “Everworld” 名称查重（P4，风险提示，待用户定夺）

- 公开检索可见：Steam 游戏 `EverWorld`（Light Up Game Studios，2022 年，app 1630520）与 K.A. Applegate 的小说系列 `Everworld`；中文名「星岚驿」检索未见同名游戏。
- **未做**：中国商标网官方检索、应用商店英文名占用检索（需要用户或代理以申请人身份查询）。
- **未改名**：项目名与仓库、线上地址保持 `Project Everworld`，中文署名「星岚驿」。若进入正式推广，建议以「星岚驿」为主名、英文名降级为副标题或另拟——此项涉及仓库名、包名、页面标题、存档键等全局字面量，需用户明确拍板后再动。

---

## 3. 本轮验证记录（本机真实运行）

| 项目 | 命令 | 结果 |
| --- | --- | --- |
| 类型检查 | `npm run typecheck`（`tsc --noEmit`） | 0 错 |
| 代码规范 | `npm run lint`（ESLint，含 `scripts/v200-issue-fixes-verify.mjs`） | 0 错 |
| 单元测试 | `npm run test`（Vitest） | **45 文件 / 463 项全部通过**（基线 42 文件 446 项，新增 3 文件 18 项） |
| 生产构建 | `npm run build` | 成功；`dist` 161 文件 / 12,538,460 B / 0 map |
| 浏览器验收 | `node scripts/v200-issue-fixes-verify.mjs` | **51/51 PASS，consoleErrors = 0**（无头 Edge，production preview `http://127.0.0.1:4173/`，数分钟） |
| 证据 | `docs/evidence/v200-issue-fixes-verify.json`、`docs/evidence/v200fix-*.png` × 7 | 已生成并逐张目视复核（与数值统计一致） |

浏览器验收脚本结构（`scripts/v200-issue-fixes-verify.mjs`，可重复运行，运行前需先 `npm run build`）：

1. 桌面上下文（1920×1080 → 1280×720）：EW-01 选树并比较期望镜头位与实际臂长；EW-03 导出 / 导入 / 非法码；EW-05 热键折叠、战斗 toast 上限与延后、HUD 密度与中心窗口、两张战斗截图；随后关闭桌面上下文再启移动上下文（避免后台渲染抢 CPU）。
2. 移动上下文（844×390 → 640×360）：EW-02 默认画质、摇杆 / 6 键、移动位移、双击疾行、松手清零、拖屏转视角、轻击、信标互动、暂停开合、640×360 元素两两不重叠。
3. EW-06：同机位截图后在临时页面解码 PNG 计算亮度统计并与基线图对比；EW-07：检查 `dist` 无 `.map`。

调试脚本过程中遇到并已绕开的测试自身问题（供后续维护参考）：toast 去重窗口 1.6 s 导致重复推送被丢（改为每次推送带递增序号）；软件渲染下 1080p 截图耗时超过 toast 寿命、且入场动画要等到有帧呈现才到不透明（截图批次用 `debugToast(..., hold=true)` 并等两张 toast `opacity ≥ 0.99` 再截）；`setScriptExecutionDisabled` 冻结脚本会连带让 WebGL 帧循环停摆并把后续画面截黑（已放弃该做法）。

---

## 4. 改动文件清单

| 文件 | 改动 |
| --- | --- |
| `src/game/camera.ts` | EW-01：`CanopyObstacle`、`canopyRadiusAt`、`hitsCanopy`、`sampleBoomOcclusion` 增加树冠采样、`setObstacles` |
| `src/game/nature.ts` | EW-01：`measureCanopyProfile`、`createNature` 注册 76 棵树冠障碍 |
| `src/game/world.ts` | EW-01：`WorldSystem.cameraObstacles` |
| `src/game/app.ts` | EW-01 接线；EW-03 导出/导入；EW-05 `C`/`T` 热键与 toast 调试参数；EW-06 区域曝光/泛光系数；EW-02 挂载触控层与 `getTouchState`；调试 API 扩展 |
| `src/game/save.ts` | EW-03：存档码编解码与错误分类 |
| `src/game/ui.ts` | EW-03 存档码区块与状态行；EW-05 战斗态 toast 上限 / 延后、折叠状态与切换方法、`hold` 参数 |
| `src/game/input.ts` | EW-02：虚拟输入通道、触屏拖视角修正（`dragPointerId`） |
| `src/game/touchControls.ts`（新建） | EW-02：虚拟摇杆、动作键、双击疾行判定、触屏偏好检测 |
| `src/game/terrain.ts` | EW-06：盐壳 / 盐镜 / 岩 / 路配色下调 |
| `src/style.css` | EW-05 折叠与战斗裁剪、`C`/`T` 角标；EW-03 存档码区块；EW-02 触屏层、暂停键网格定位、窄屏与教学卡停泊 |
| `index.html` | EW-03 存档码区块；EW-05 折叠按钮与角标、键位条文案；EW-02 元描述 |
| `vite.config.ts` | EW-07：sourcemap 改为环境变量开关 |
| `tests/camera-canopy.test.ts` / `tests/save-transfer.test.ts` / `tests/touch-controls.test.ts`（新建） | 5 + 6 + 7 项单测 |
| `scripts/v200-issue-fixes-verify.mjs`（新建） | 51 项真实浏览器验收 |
| `docs/evidence/v200-issue-fixes-verify.json`、`v200fix-*.png` × 7 | 验收输出与截图证据 |
| `GAME_OVERVIEW.md`（新入库）、`README.md`、`RELEASE_NOTES_v2.0.0.md`、`KNOWN_ISSUES.md`、`CHANGELOG.md`、`V2_0_0_ISSUE_FIX_REPORT.md`（新建） | 文档与口径同步 |

---

## 5. 未验证 / 未做（如实标注）

- **触屏真机**：真实 Android Chrome、iOS Safari、真实手机帧率与发热未测；双指缩放 / 下拉刷新等整页手势只在 CSS 层做了 `touch-action: none` 与 `overscroll-behavior: none`，未在真机验证。
- **EW-06 中/低画质**：未做修复前后亮度对照，未出「三档各一张对比图」。
- **17 套历史回归**：本轮未重跑（清单原复核也未跑）；只跑了单测与本次新建的验收脚本。
- **有头性能 / 内存**：未重新采样 FPS、帧时间、堆曲线；不宣称新基线。
- **EW-04**：未拆分 `app.ts`。
- **EW-09**：未做官方商标检索，未改名。
- **线上探针**：验证在本地 production preview 完成；GitHub Pages 部署后的线上复测见 §6。

## 6. 发布

- 提交：`d7d8057`（`main`，同时快进 `develop`），已推送 `origin/main` 与 `origin/develop`。
- GitHub Actions：`CI`（main）53262095863 **success**、`Deploy to GitHub Pages`（main）53262095733 **success**、`CI`（develop）53262106611 **success**。
- 线上复核：`https://ghjxyc.github.io/Project-Everworld/` 返回的入口脚本为 `assets/main-kyKC8NSU.js`，与本地最终构建一致；页面元描述已含触屏文案；线上 `RELEASE_NOTES_v2.0.0.md` 已含「维护更新（2027-01-02）」段。
- 未做：未在本地重跑完整线上探针 `scripts/pages-v200-live-probe.mjs`（此前本机 240 s 内跑不完，结果文件未更新）；线上只做了首页 HTML 与发布说明的文本核对，未做线上实机试玩。
- 追加修复提交 `4a8e213`（`fix(ui): stack toasts below objective compass…`，含上一提交报告文档 `54d7813`）已推送 main / develop；线上复核：`assets/main-DPAdHd3Q.css` 与本地最终构建同名，且样式含 `.toast-layer{…top:48px}` 与 `.objective-compass{…top:10px}`，即线上已生效。
