# 《Project Everworld · 星岚驿》v2.0.0 问题清单

- 复核日期：2027-01-02
- 代码基线：`main` 分支 `fd68f45`（v2.0.0 正式版）
- 来源：独立复核（阅读 `GAME_OVERVIEW.md` → 核对源码与行号 → 实跑测试 / 类型检查 / 规范检查 → 线上站点可达性 → 抽查 `docs/evidence/` 实机截图）
- 说明：本清单只列**复核中新发现问题**以及**文档已承认但优先级需要明确的缺口**；`KNOWN_ISSUES.md` 已登记的历史条目不再重复。

---

## 1. 问题总览

| 编号 | 优先级 | 标题 | 类型 | 涉及位置 |
| --- | --- | --- | --- | --- |
| EW-01 | **P1** | 相机被树冠遮挡，画面被整块挡住 | 体验缺陷 | `src/game/camera.ts`、`src/game/nature.ts` |
| EW-02 | P2 | 无触屏 / 移动端适配 | 功能缺口 | 全局（KI-43） |
| EW-03 | P2 | 无存档导出 / 导入 | 功能缺口 | `src/game/save.ts`、`storage.ts` |
| EW-04 | P2 | `app.ts` 单文件 8,382 行，耦合过重 | 可维护性 | `src/game/app.ts` |
| EW-05 | P3 | 战斗时顶部提示条叠 3 张 + 左侧常驻 5 个面板 | 界面密度 | `src/game/ui.ts`、`src/style.css` |
| EW-06 | P3 | 霜垣盐原高画质整体过曝、主体发灰 | 画面可读性 | `src/game/frostveil.ts`、`sky.ts`、画质配置 |
| EW-07 | P3 | 生产构建携带 sourcemap 一并部署 | 发布卫生 | `vite.config.ts:7` |
| EW-08 | P4 | 文档口径与实际不一致 + `GAME_OVERVIEW.md` 未入库 | 文档 | `GAME_OVERVIEW.md` |
| EW-09 | P4 | “Everworld” 名称未做查重 | 合规/品牌 | — |

---

## 2. 已复核通过项（无需处理，供开发对照）

| 项目 | 文档口径 | 实测结果 |
| --- | --- | --- |
| 单元测试 | 42 文件 / 446 项 | `npx vitest run`：42 文件 **446/446 通过**，3.4 s |
| 类型检查 | tsc 0 错 | `npm run typecheck` 无输出 |
| 代码规范 | ESLint 0 错 | `npm run lint` 无输出 |
| 源码规模 | 83 文件 | 83 文件，**44,298 行**（见 EW-08） |
| 音频资产 | 131 语音 + 6 配乐 | `dist/audio` 内 131 个 mp3（5.1 MB）+ 6 个 mp3（2.8 MB） |
| 构建产物 | 164 文件 / 约 17.3 MiB | 164 文件，18 MB；gzip 后 main 198 KB + three-vendor 155 KB + gltf-loader 13 KB + css 13 KB |
| 线上部署 | 已上线 v2.0.0 | `https://ghjxyc.github.io/Project-Everworld/` 可访问，标题页含「v2.0.0 正式版 · 三幕主线《长夜有灯》」与画质档位 |

---

## 3. 问题详情

### EW-01（P1）相机被树冠遮挡，画面被整块挡住

**现象**
第三人称镜头会停在大树树冠内部或正后方，整个屏幕被一块树冠锥体占满，玩家角色只露出斗笠和腿，无法观察前方。

**证据**
- 截图：`docs/evidence/phase15-hud-1920x1080.png`（星岚驿 17:30，画面中央被一棵针叶树树冠完全覆盖）。
- 该截图出自 Phase 15；经 `git log` 核对，`src/game/camera.ts` 与 `src/game/nature.ts` 自 2026-12-30（Phase 08 / 10-C）后**未再修改**，Phase 16 与 v2.0.0 均未触碰相机碰撞逻辑，因此判定该问题在当前 `main`（`fd68f45`）仍然存在。

**根因（代码定位）**
1. `src/game/camera.ts:47-68` `sampleBoomOcclusion()` 只对两类东西做逐段探测：地形高度、以及 `colliders` 里的碰撞体。
2. `src/game/camera.ts:267-282` `hitsCameraObstacle()` 第 270 行有一个过滤：`if (collider.radius < 0.58) continue;`。
3. `src/game/nature.ts:342` 给树注册的碰撞半径是 `0.48 * scale`，而 `scale` 取 `0.82 + rng() * 0.42`（`nature.ts:331`），即半径落在 **0.39–0.60 m**，绝大多数小于 0.58 阈值，被 `hitsCameraObstacle` 直接跳过；即便个别超过阈值，撞到的也只是树干位置，**树冠不参与检测**。
4. `src/game/app.ts:1056` 的 `applyPlayerCameraFade()` 只在 `occlusionRatio < 0.72` 时把**玩家角色自己**淡到 0.42，对遮挡物（树）没有任何透明化处理。
5. 结构限制：树是 `InstancedMesh`（`nature.ts:346-355`，每类一个实例化网格、共 76 棵），**不能靠改材质 opacity 单独淡化某一棵**——改材质会把同类的树全部变透明。

**建议方案（按推荐顺序）**
- **方案 A（改动小、推荐先做）**：在 `Collider` 之外新增一份**仅相机使用**的障碍列表 `cameraObstacles`（不要复用玩法碰撞体，避免挡住玩家走路），给每棵树按 `scale` 注册一个覆盖树冠的圆柱/球体（例如半径 `1.3–1.8 * scale`、高度到树冠中部）。`sampleBoomOcclusion` 额外检测这份列表，让镜头臂主动缩短到树冠之外。树冠尺寸可在 `nature.ts` 生成 `treeGeometries` 处量取，不必手填魔数。
- **方案 B（需要透明反馈时）**：当镜头臂被树挡住时，用屏幕中心射线与树冠实例求交，命中则把**该类树**的实例化网格临时改走一个透明材质变体，或仅把命中的那一棵切到独立 Mesh 再淡化。成本高于 A，建议作为 A 的后续增强。
- 验收：在星岚驿东林小径、湿地芦苇丛、霜垣听风脊三处，把视角主动推到树后，玩家角色与前方 8 m 内的目标始终可见；`tests/` 增加纯函数用例（树冠遮挡时 `sampleBoomOcclusion` 返回 `blocked: true` 且 `allowed < 1`）。

---

### EW-02（P2）无触屏 / 移动端适配

**现状**：`KNOWN_ISSUES.md` 的 KI-43 已登记，仅 PC 键鼠，无虚拟摇杆、无触屏交互。输入层 `src/game/input.ts` 只绑定键盘与鼠标事件。
**影响**：直接损失手机端与 TapTap 类平台的用户入口，也导致分享链接在移动端基本无法游玩。
**建议**：先做最小可用集——左下虚拟摇杆（移动）+ 右下 4 键（轻击 / 重击 / 翻滚 / 互动）+ 拖动转视角 + 双击方向键疾行；面板类（背包 / 札记 / 见闻录 / 暂停）复用现有 DOM 按钮，不做新 UI。画质默认落到「低」。
**验收**：Android Chrome 与 iOS Safari 各录一次「标题 → 序章 → 唤醒第一座信标」的完整流程；触控期间不触发页面滚动与缩放（`touch-action: none`）。

---

### EW-03（P2）无存档导出 / 导入

**现状**：`GAME_OVERVIEW.md` §2.2 与 §10 均写明未实现。存档仅在 IndexedDB `everworld-save` + localStorage 镜像 `everworld-save-slot-1`。
**影响**：主线 35–60 分钟，清站点数据、换浏览器、无痕窗口都会丢档；这也是当前最容易被玩家投诉的一类问题。
**建议**：暂停面板增加「导出存档」（把 `SAVE_VERSION = 6` 的存档对象序列化后 base64 填入文本框，一键复制）与「导入存档」（粘贴 → 校验版本与 schema → 走现有迁移链 → 写回 IndexedDB 与 localStorage）。复用 `save.ts` 已有的清洗与迁移逻辑，不要新写一套解析。
**验收**：导出码在另一台机器的干净浏览器中导入后，位置、背包、任务进度、唯一装备、熟练度全部恢复；非法或损坏的导入码给出明确错误提示且不覆盖现有存档。

---

### EW-04（P2）`app.ts` 单文件 8,382 行，耦合过重

**现状**：`src/game/app.ts` 8,382 行，占 `src/` 44,298 行的 19%，同时承担世界装配、面板绑定、输入分发、主线推进、相机与玩家淡化。同量级文件：`enemySystem.ts` 2,437 行、`ui.ts` 2,222 行、`structures.ts` 1,424 行。
**影响**：单点改动容易波及全局；新增区域或系统的边际成本会随行数上升；不利于多人协作与 code review。
**建议**：项目已经验证了「拆出去写成独立模块」的模式可行（`playerCombat.ts`、`combatPresentation.ts`、`frostveilWeather.ts` 都是这样），沿同一模式分批拆：
1. 世界装配（地形 / 植被 / 建筑 / 碰撞体注册）→ `worldAssembly.ts`
2. 面板与 HUD 绑定（DOM 事件、overlay 栈联动）→ `uiBindings.ts`
3. 输入分发（键位 → 行为映射）→ `inputBindings.ts`
每拆一步只搬代码不改行为，靠现有 446 项单测 + `phase13-full-run` 回归兜底。
**验收**：`app.ts` 降到 3,000 行以内，446 项单测与 17 套历史回归结果不变。

---

### EW-05（P3）战斗时顶部提示条叠加 3 张 + 左侧常驻 5 个面板，中心视野被压缩

**现状**：
- `src/game/ui.ts:514-552` 已有统一的 toast 调度器（有界队列、优先级、去重），但**同时可见数量上限为 3**（`phase16-pages-live-hit.png` 顶部同时出现「见闻录 / 探索熟练度提升 / 击败……奖励」三张卡片），加上战斗纹理与底部键位条，1080p 下中心可视野约剩一半。
- 左侧常驻 5 块：区域名 + 世界时钟、当前指引、星岚札记、三条熟练度、旅者状态，垂直占用接近整个屏幕高度。
**建议**：
1. 战斗状态下把「同时可见 toast」上限压到 1–2 张，或把非紧急通知（见闻录解锁、熟练度提升）改到右侧窄条 / 延后到脱战再展示。
2. 熟练度面板在非暂停时折叠为 3 个等级数字（展开后再看进度条）；札记面板加折叠按钮。属于纯 CSS + 一个 state 位，不改逻辑。
**验收**：1920×1080 与 1280×720 下，战斗状态顶部可见 toast ≤ 2 张、左侧常驻面板 ≤ 3 块，中心区域无 DOM 遮挡玩家角色。

---

### EW-06（P3）霜垣盐原高画质整体过曝、主体发灰

**证据**：`docs/evidence/phase10d-perf-frostveil-basin-high.png`。盐原整体接近纯白，角色斗篷与地面明度太近，远景山体几乎失去轮廓，可读性明显弱于星岚驿（`phase15-hud-1920x1080.png`）与湿地（`phase10d-perf-wetland-explore-high.png`）。
**建议**：在 `frostveil` 区域的画质/环境参数里降低 Bloom 强度与雾色亮度，或压低盐壳材质的基色明度、给角色加深色轮廓（Rim Light / 描边）。只调参数，不改几何。
**验收**：同机位高画质截图里角色轮廓与地面可区分，远景山脊可见；三档画质各出一张对比图。

---

### EW-07（P3）生产构建携带 sourcemap 一并部署

**现状**：`vite.config.ts:7` 固定 `sourcemap: true`，`dist/assets` 内随包发布 `main-*.js.map`（2.2 MB）、`three-vendor-*.js.map`（3.1 MB）、`gltf-loader-*.js.map`（194 KB），合计约 **5.5 MB**，且随 `dist/` 一起上传 GitHub Pages（`.github/workflows` 里 `upload-pages-artifact` 的 `path: ./dist`）。
**影响**：代码为 MIT，不构成泄密；但属于无用发布物，增加 Pages 产物体积，也让「164 个文件」这类体积口径失真。
**建议**：改为 `sourcemap: process.env.EVERWORLD_SOURCEMAP === '1'`（或 `mode === 'development'`），CI 与 Pages 构建默认关闭；需要排错时本地带环境变量开启。
**验收**：`npm run build` 后 `dist/assets` 无 `.map` 文件，文件总数由 164 降到约 161。

---

### EW-08（P4）文档口径与实际不一致 + `GAME_OVERVIEW.md` 未入库

1. `GAME_OVERVIEW.md` 第 17 行与第 315 行写「约 4.1 万行」，实测 `src/` 下 83 个 `.ts`/`.css` 文件共 **44,298 行**（约 4.4 万）。属于低估，建议改为「约 4.4 万行」。
2. `git status` 显示 `?? GAME_OVERVIEW.md`，该文件尚未提交，只存在于本地工作区。若这份总览要作为对外介绍，建议 `git add` 后提交并纳入 `README.md` 的文档索引。
**验收**：`git status` 干净；文档行数与 `find src -name '*.ts' -o -name '*.css' | xargs wc -l` 口径一致。

---

### EW-09（P4）“Everworld” 名称未做查重

**现状**：项目名 `Project Everworld`，英文词 “Everworld” 在海外已有同名出版作品与其他游戏类目使用。
**建议**：正式推广或上架平台前做一次商标与重名查重（中国商标网 + 应用的英文名检索）；若存在冲突，中文名「星岚驿」是原创且辨识度高，可考虑以中文名为主、英文名降级为副标题或另拟。
**说明**：这是风险提示，不是已确认的侵权结论。

---

## 4. 未独立复测项（如实标注）

以下项目本次复核**没有**重新执行，仅确认了代码与证据文件存在，结论沿用仓库记录：

- 17 套 Playwright 历史回归（Phase 06–16）：未运行。
- `pages-v200-live-probe.mjs` 线上探针：本机 240 s 内未跑完，`docs/evidence/v200-pages-live.json` 未被更新；语音清单、配乐切换、存档 schema 等线上功能项未独立复测。
- 有头性能基线（FPS / 帧时间 / 内存）：未采样，`docs/PERFORMANCE.md` 数值沿用 v1.9.0 记录。
- Safari / iOS / 真实移动设备 / 低端硬件：无环境，未测。

---

## 5. 建议排期

| 顺序 | 内容 | 理由 |
| --- | --- | --- |
| 1 | **EW-01** 树冠遮挡 | 唯一会被普通玩家一眼看出的体验缺陷，改动集中在 `camera.ts` + `nature.ts`，成本可控 |
| 2 | **EW-03** 存档导出 / 导入 | 成本最低、对玩家留存帮助最直接 |
| 3 | **EW-05、EW-07、EW-08** | 均为小改动，可合并为一次清理提交 |
| 4 | **EW-02** 触屏适配 | 工作量最大，但决定能否进入移动端流量池，建议单独立项 |
| 5 | **EW-04** `app.ts` 拆分 | 与功能迭代并行推进，不单独排期 |
| 6 | **EW-06、EW-09** | 画面调参与名称查重，可穿插进行 |
