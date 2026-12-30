# Phase 09-C 报告：霜垣盐原内容深化

- 报告日期：2026-12-30
- 目标版本：v1.2.0 候选
- 范围：在不改变核心世界观/核心玩法、不扩建大型地图、控制在既有垂直切片约 1.5 倍内容规模内的前提下，为霜垣盐原加入 2 条支线、1 个遗迹谜题、2 个霜盐晶配方、1 套轻量环境事件与相应程序化视觉。
- 设计文档：`FROSTVEIL_QUESTS.md`、`FROSTVEIL_PUZZLE_DESIGN.md`、`FROSTVEIL_ENVIRONMENT_EVENTS.md`

## 1. 实际实现内容

| 模块 | 内容 | 代码 |
| --- | --- | --- |
| 存档与纯逻辑 | `SaveFrostveil` 追加 `saltArchiveStage(0..4)`、`windVowStage(0..3)`、`mirrorA/B/C(0..3)`、`mirrorSolved`、`mirrorRewardClaimed`；`sanitizeFrostveil` 夹取/推导；仍 `SAVE_VERSION = 6` additive；新增 `grantItemsAtomic`、`progressSaltArchive`、`progressWindVow`、`cycleMirror`、`claimMirrorReward`、`mirrorsMatchTarget`、`frostveilSideContentSummary`；交互从 4 个扩到 15 个 | `src/game/frostveilData.ts` |
| 支线 A 盐镜中的旧影 | `archive-case → archive-mirror → archive-ledger → archive-case`，奖励 `frost-salt×3 + healing-potion×1`；原子发奖、幂等、背包满保留 stage 3 | 同上 + `app.ts` |
| 支线 B 听风者的遗愿 | `wind-strip → ridge-overlook → wind-stele`，奖励 `lamp-oil×2 + frost-salt×2`；原子发奖、幂等、背包满保留 stage 2 | 同上 + `app.ts` |
| 星光三镜谜题 | 三面可转观星镜 `[0,1,0]`（北/东/北）、星图刻石提示、馈赠座领奖 `frost-salt×2 + frost-salt-tonic×1`；未解拒绝、可无限重试、解开后镜面发光/指针更新；不影响既有星晷校准 | 同上 + `frostveil.ts` + `app.ts` |
| 霜盐晶配方 | `frost-salt-tonic`（消耗品，堆叠 5，使用恢复生命 +14/体力 +32，`useEffect.kind='tonic'`）；`frost-salt-charm`（可制作护符，防御 +3/体力上限 +12，不超过唯一护符 `stargazer-lens` 的 +3/+14）；配方 `recipe-frost-salt-tonic`（`frost-salt×1 + starlight-grass×2`，680 ms，workbench）与 `recipe-frost-salt-charm`（`frost-salt×2 + star-ore×1 + lamp-oil×1`，860 ms，workbench） | `src/game/items.ts`、`app.ts`（道具使用分支、工作台 UI 复用） |
| 环境事件 | `frostveilWeatherAt(day,minuteOfDay)`：每 480 游戏分钟一段，`selector=(day+slotIndex)%4`：0=`salt-dust`（雾 ×1.42、风 0.55、尘 150 粒）、2=`cold-wind`（雾 ×1.18、风 1.0、冰晶 90 粒）、1/3=`calm`（雾 ×1.0）；不扣血、无需存档、随世界时钟派生 | `src/game/frostveilWeather.ts`、`src/game/frostveil.ts`、`src/game/app.ts`、`src/game/audio.ts` |
| 音频 | `audio.setWeatherAmbience('calm'|'cold-wind'|'salt-dust')`：风寒/盐尘时风声滤波频率 +170、增益 +0.05（盐尘系数 0.55） | `src/game/audio.ts` |
| 视觉/资产 | `frostveil.ts` 新增 38 个 `questObjects`（三镜、刻石、馈赠座、旧匣、盐镜/石环、手记、木架、风幡、崖口、侧碑等）与两套天气点云；全部程序化几何 + `currentScope.own` 登记，离开区域释放；GLB 沿用 Phase 08 已有的 `frostveil-salt-spire.glb` 与 `frostveil-observatory-arch.glb`（`tools/assetgen/build-frostveil.mjs` 生成，原创，无第三方素材） | `src/game/frostveil.ts` |
| HUD/反馈 | 霜垣 HUD 目标描述追加 `天气：{label}。支线：{summary}`；调试快照暴露 `frostveil.weather`、`questSummary`、`system.questObjects/puzzleMirrors/puzzleSolved/weatherKind/weatherParticlesVisible`；新增 `getSceneResourceReport()` 用于 09-B 归因 | `src/game/app.ts` |
| 观察到的公共修复 | 统一 fog 写入：`fog.density = dayNightSample.fogDensity * qualityFogScale * weatherMult`，修复 Phase 08 中 `sky.update` 覆盖 `qualityFogScale` 的问题；湿地 HUD 区域名改为「沉星渡湿地」 | `src/game/app.ts` |

### 内容规模控制

- 新增交互点 11 个（总交互 4→15），新增程序化 Q 版物件 38 个 `questObjects`，无新增大地图区域、无新增敌人/NPC 种类、无新增主线章节、无新增 GLB 文件/外部依赖。
- 以既有霜垣垂直切片（1 个主线循环 + 3 线索 + 观星台 + 采集）为 1 倍，本次新增体验时长与内容量约 1.3–1.5 倍：2 条 3–4 步支线、1 个 3 镜谜题、2 个配方、1 套三态天气，符合 1.5 倍上限。

## 2. 截图审阅中发现并修复的问题

1. **旧观星台传送画面全空白（Phase 08 遗留，严重）**：`world.ts` 第一层 `mountain-ring` 北向弧 `northStretch 0.62` 时其内脚 z≈−162.5、脊线 z≈−176，横穿旧观星台（z≈−174），从南侧相机看被环山体内壁完全填满。修复：`northStretch` 0.62→1.35，把内脚推出 z≈−200。重测有头截图可见完整石拱/三镜/刻石/领奖座/远景山脊。
2. **`puzzle-clue` 锚点石碑遮挡近半屏**：越肩相机肩位落入刻石碰撞圆导致吊臂缩到 0.12；修复调试锚点至 `(-15.4,-172.4)`（仍在 2.8 m 交互半径内）。重测 `occlusionRatio=1`，画面完整。
3. **主路相机走廊防穿模**：把盐晶柱/风蚀岩的程序化散布排除带从 `distanceToPath 3.3/3.8`、观星台 `8.5/9.5` 提升到 `5.0/5.6` 与 `16/17`（同时增加尝试次数），保持 `saltSpires=72`、`windRocks=46` 不变，避免第三人称相机在主路/观星台附近钻入实例化岩石。
4. **湿地 HUD 区域名仍为星岚驿**：`getHudData()` 补湿地判断后重测显示「沉星渡湿地 / SINKFALL WETLAND」。
5. **待观察（未修改）**：盐原 `cold-wind` 时局部偏亮/雾较浓；快速自动交互时 toast 叠放；渡口锚点贴近立柱。均列入 Known Issues / 人工检查清单，不当成阻断。

## 3. 验收结果

| 验收项 | 结果 | 证据 |
| --- | --- | --- |
| 支线起点 | PASS（旧匣/风幡交互文案与首次 `E` 进入 stage 1） | `tests/phase09.test.ts`、`docs/evidence/phase09-e2e.json` |
| 支线推进 | PASS（A: 0→1→2→3→4；B: 0→1→2→3；错序拒绝） | 同上 |
| 支线奖励 | PASS（A `frost-salt×3+healing-potion×1`；B `lamp-oil×2+frost-salt×2`；仅交付时发放） | 单测 + E2E |
| 谜题提示 | PASS（刻石只读 toast 不改变状态） | 单测 + E2E |
| 谜题交互 | PASS（三镜方向变化、指针/视觉更新） | 单测 + E2E |
| 谜题失败重试 | PASS（左镜转 4 次回原位，不误判；可继续重试） | 单测 + E2E |
| 谜题完成 | PASS（`[0,1,0]` → `solved`，`phase09c-puzzle-mirrors.png`、`phase09c-observatory-complete.png`） | E2E + 截图 |
| 谜题领奖与幂等 | PASS（未解拒绝；解后一次发放 `frost-salt×2 + frost-salt-tonic×1`；重复交互不再发） | 单测 + E2E |
| 霜盐晶配方 | PASS（工作台 UI 列出两配方；真实点击制作扣料正确并产出 `frost-salt-tonic`/`frost-salt-charm`；`tonic` 使用恢复 HP/体力并满值拒绝） | 单测 + E2E（`phase09-e2e.json` recipes 用例） |
| 材料消耗/背包满 | PASS（`grantItemsAtomic`/`addItem` 原子回滚；单测覆盖满包制作拒绝不扣料、满包领奖不标记） | `tests/phase09.test.ts` |
| 环境事件触发 | PASS（`cold-wind`/`salt-dust`/`calm` 雾密度倍率、粒子可见性、HUD label、不扣血） | 单测 + E2E + `phase09a-headed-frostveil-salt-dust.png` |
| 环境事件结束 | PASS（时段/日切换到 calm 恢复雾与粒子；离开区域粒子隐藏） | 单测 + E2E |
| 昼夜兼容 | PASS（按世界时间派生 + fog 与昼夜密度相乘） | 单测 + E2E |
| 存档恢复 | PASS（save→reload 恢复支线阶段、镜子方向/解谜、奖励领取、观星台，且奖励不重复） | E2E + 单测 |
| 重复奖励幂等 | PASS（支线 A/B、谜题、观星台奖励均只发一次） | 单测 + E2E |
| 区域退出与资源释放 | PASS（离开霜垣 `liveResources=0`；重进 `77` 与首次一致并恢复谜题视觉；无 console/page error） | E2E + 有头 `scope` 证据（`liveByKind: geometry 54 / material 19 / other 3 / texture 1`） |

### 自动化汇总（本地，2026-12-30）

- `npx tsc --noEmit`：0 error
- `npx eslint .`：0 error（新增测试脚本已加浏览器全局声明）
- `npx vitest run`：**32 文件 / 323 tests 全过**（新增 `tests/phase09.test.ts` 16 项；更新 `tests/phase08.test.ts` 交互数 4→15、`tests/save.test.ts` 字段期望）
- `npm run build`：成功（vite 8.4.6；main 约 437–446 kB / gzip 约 148–152 kB，three-vendor 632.92/156.63，gltf-loader 44.90/13.16，CSS 36.68/8.87）
- `node scripts/browser-phase09-e2e.mjs`：**30/30 PASS**，console/page error 0（`docs/evidence/phase09-e2e.json`）
- `node scripts/experience-phase09a.mjs`：**有头 Edge 6/6 PASS**（`docs/evidence/phase09a-experience.json`，14 张 1600×900 截图）
- 证据等级提醒：以上均为自动化/静态检查/截图审阅，**不是真人试玩，也不是真实低端硬件验证**。

## 4. 资产来源与许可记录

| 资产/模块 | 来源 | 许可/说明 |
| --- | --- | --- |
| 盐晶柱、旧观星台石拱 GLB | `tools/assetgen/build-frostveil.mjs`（Phase 08 原创生成，v1.2.0 未改动） | 项目原创，无第三方模型/贴图 |
| Phase 09 新物件（三镜/刻石/旧匣/风幡/侧碑/馈赠座等 38 个） | `src/game/frostveil.ts` 内代码程序化几何 | 项目原创，无外部素材；`ResourceScope` 释放 |
| 盐尘/风寒粒子 | `src/game/frostveil.ts` 代码生成 Points | 无外部贴图 |
| 风声氛围 | `src/game/audio.ts` WebAudio 实时合成 | 无外部音频文件 |
| 文字/UI | 项目原创 | 无第三方字体/图片 |

## 5. 未完成/风险

- 真人完整试玩仍未完成（KI-42），见 `PHASE_09_A_REPORT.md` 人工检查清单。
- 真实 Chrome/Firefox/Safari/移动端/低端设备未验证（KI-43）。
- 盐原局部亮部/雾感、toast 叠放、渡口锚点构图列入观察项。
- KI-41/KI-44 归因与首屏治理见 `PHASE_09_B_REPORT.md`；三域整合与发布见 `PHASE_09_D_REPORT.md` 与 `PHASE_09_FINAL_REPORT.md`。