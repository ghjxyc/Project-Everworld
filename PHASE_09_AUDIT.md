# Project Everworld — Phase 09 审计报告（PHASE_09_AUDIT）

- 审计时间：2026-12-30
- 审计基线：`main` @ `29be44e`（Phase 08 v1.1.0 文档收尾，工作树干净；标签 `v1.1.0` 存在）
- 目标版本：v1.2.0 候选
- 执行环境：Windows 11 / PowerShell 7.6.4 / Node 22.23.2 / Vite 8 / TypeScript / Vitest；浏览器自动化使用 Playwright-core + 本机 Microsoft Edge 159（Chromium 内核）
- 审计范围：仓库、文档、代码、存档、三片区域、资源生命周期、画质/相机、首屏性能、测试与发布链路

## 1. v1.1.0 实际代码状态

| 项目 | 审计结果 |
| --- | --- |
| 分支 / 标签 | 当前 `main`；`develop` 分支存在；版本标签 `v0.9.0`、`v1.0.0`、`v1.1.0` 保留；历史 `phase/07-*`、`phase/08-*` 分支保留 |
| 工作树（审计时） | 干净，无未提交改动 |
| 构建 / CI | `npm run ci` = ESLint → `tsc --noEmit` → Vitest → Vite build；`.github/workflows/ci.yml`、`pages.yml` 存在；GitHub Pages 部署 `dist/` |
| 模块规模 | `src/game/` 34 个 TS 模块：`app.ts`（主循环/系统整合/调试 API）、`world.ts`、`terrain.ts`、`sky.ts`、`nature.ts`、`structures.ts`、`character.ts`、`camera.ts`、`npcSystem.ts`、`enemySystem.ts`、`quests.ts`、`items.ts`、`inventory.ts`、`crafting`（在 `items.ts`/`app.ts`）、`save.ts`、`qualityProfiles.ts`、`frostveil.ts`、`frostveilData.ts`、`wetland*`、`lifeData.ts`、`lifeStations.ts`、`audio.ts`、`minimap.ts` 等 |
| 资产 | `public/models/` 下 8 个原创 GLB（旅者、岑岚、闻砚、湿地敌人、芦苇、霜垣盐晶柱、旧观星台拱门等），`tools/assetgen/` 生成脚本 + `ASSET_MANIFEST`；`assetPipeline.ts` 单飞预取 + LRU（16 项 / 24 MiB）+ 程序化 fallback |
| 自动化 | 31 个 Vitest 文件 / 307 项全过（Phase 08 基线）；浏览器脚本覆盖 Phase 03–08 的 E2E/回归/性能/内存/线上探针；Phase 08 E2E 16/16、fallback 通过、Phase 07-D 回归 9/9、Phase 06 回归 173/173 |

## 2. 三片区域实际完成情况（v1.1.0）

| 区域 | 已有内容 | 缺口 |
| --- | --- | --- |
| 星岚驿 Xinglan | 初始聚落；玩家旅者；NPC 岑岚/闻砚及日程、对话、委托、赠礼；采集/采集点；背包/制作台/装备/强化；敌人与战斗成长；星门/信标；昼夜；存档；HUD/札记/小地图 | 真人全流程体验未做；Phase 09 需并入统一路线复验 |
| 沉星渡湿地 Sinkfall Wetland | 南部矩形湿地区；水深/涉水减速；芦苇/莎草/水域生态（GLB + 实例化）；湿地敌人/队长/营地；采集与宝箱；环境叙事（渡口石碑等）；事件轮换；NPC 委托 | 战斗高负载场景在普通设备上的表现未验证；无 Chrome/Firefox 交叉验证 |
| 霜垣盐原 Frostveil Saltlands | 星岚北门走廊 → 盐镜盆地 → 听风脊 → 旧观星台；三处环境线索（北门盐碑/盐镜刻痕/听风石）；星晷校准谜题（星环点亮）；唯一护符 `stargazer-lens`；新资源 `frost-salt`（可采集）；原创 GLB 盐晶柱/观星台拱门 + 程序化 fallback；区域级 `ResourceScope` 与 `PinnedLruCache`；退出区域可释放至 `liveResources=0` | 内容较薄（仅主线式 4 步循环 + 采集）；**旧观星台传送视角在此版本存在严重遮挡问题**；无支线、无声环境事件、`frost-salt` 只采集不进入制作经济 |

## 3. 存档 v6 结构

- `SAVE_VERSION = 6`（`src/game/save.ts`）；`parseSaveGame` 支持 `version` 1–6 统一走 sanitizer 补默认字段，`migrateSaveGame` 返回 `{ save, fromVersion }`；拒绝非对象/未知版本。
- `SaveGame` 顶层：`version`、`player`（位置/朝向/生命/体力等）、`inventory`、`equipment`/`equipmentUpgrades`、`combat`、`world`（星门/信标/宝箱等旗标）、`worldTime`（day/minuteOfDay）、`npcs`、`quests`、`proficiency`、`wetland`、`daily`、`npcChoices`、`artisan`、`frostveil`。
- `SaveFrostveil`（v1.1.0）：`visited`、`gateClue`、`basinClue`、`ridgeClue`、`observatoryLit`、`rewardClaimed`；旧档缺失时由 `sanitizeFrostveil` 补默认，不破坏 v1–v6 迁移。
- 设置类（画质档）独立存 `localStorage` 键，不写入进度存档；存档写入与读取由 `storage.ts` / `save.ts` 封装，损坏存档返回 `null` 而非崩溃。
- Phase 09 策略：继续保持 `SAVE_VERSION = 6`，只在 `SaveFrostveil` 追加字段（`saltArchiveStage`、`windVowStage`、`mirrorA/B/C`、`mirrorSolved`、`mirrorRewardClaimed`），由 sanitizer 夹取/推导，保持旧档兼容与奖励幂等。

## 4. KI-41 / KI-44 当前状态

### KI-41 残余资源增长（未归因）
- Phase 08 三区域往返 300 s 长跑（`docs/evidence/phase08a-longrun.json`）：强制 GC 后 Heap 增长 +2.544 MB → 第二轮 +0.227 MB → 第三轮 −0.116 MB；Renderer geometries +17、textures +2 后趋稳；Detached DOM 16 稳定、事件监听 71 稳定；霜垣 `ResourceScope` 每轮 `liveResources=0`。
- **第三轮仍有 8 个残余 Geometry、1 个残余 Texture**，未做对象级归因；可能属于共享资源、缓存保留、Renderer 内部资源、延迟释放、重复创建或未释放，审计阶段**不作预设结论**。
- 现有基础：`ResourceScope`（own/adopt/共享租约/释放）、`PinnedLruCache`、`assetPipeline.ts`、`renderer.info.memory`；缺少场景对象级快照/差集工具（Phase 09-B 增加 `getSceneResourceReport()` 并做多轮差集归因）。

### KI-44 首屏时间回退（未归因）
- Phase 07-D 有头 1080p：`titleReady ~1220.7 ms`、`firstFrame 2867.7 ms`；
- Phase 08-D 有头 1080p：`apiReady 1252 ms`、`titleReady 1263 ms`、`firstFrame 3186.4 ms`（较 Phase 07 慢约 10.5%），`rendererInit 15.9 ms`、`worldCreate 475.7 ms`、`environment 248.8 ms`、`systemsInit 185.1 ms`、`saveLoad 26.5 ms`、`firstRender 1976 ms`（`docs/evidence/phase08d-perf.json`）。
- 初步观察：慢点主要在 `firstRender`（首帧渲染/首场景编译与上载）与启动世界创建，而非 UI；Phase 08 新增 Frostveil 地形网格扩展（180×256）、山环外推、额外 GLB 预取、画质档同步与额外测试/调试采样可能相关。
- 审计阶段**不牺牲资源治理、GLB fallback、出生点、存档与画质**来换首屏数字；Phase 09-B 将建立当前版本分段基线（区分冷启动/有头/无头/复用进程），再决定低风险优化。

## 5. 浏览器与设备测试能力（审计实测）

| 能力 | 审计结果 |
| --- | --- |
| Microsoft Edge | 已安装：`C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe`（UA Chromium 159 / Edg 159），全部自动化可用，WebGL2 可用 |
| Google Chrome | 本机未安装（标准路径/App Paths/Playwright 缓存未找到）→ **无法验证**，不得编造 |
| Mozilla Firefox | 本机未安装（标准路径/App Paths 未找到）→ **无法验证**，不得编造 |
| Safari | Windows 环境不可用 → **无法验证** |
| 移动端 | 无真机/无模拟设备签名 → **无法验证**，不得以桌面视口模拟冒充 |
| 真实低端设备 | 本机为 i9-13900HX + RTX 5060 Laptop + 16 GB（高配开发机）→ **没有真实低端设备**；Low 画质档运行只是软件限制档，不是低端硬件测试 |
| 真人体验 | 本阶段可进行“有头自动化浏览器 + AI 人工看图审阅”，但**不等于真人试玩**；无真人坐在屏幕前完成全程键盘鼠标试玩的条件，须诚实标记 |
| GPU 帧时间 / 显存 | WebGL 扩展未暴露稳定计时 → 报告中保持 `null` |

## 6. 霜垣盐原内容扩展点（09-C 依据，均在地图 1.5 倍规模内）

1. **支线 A「盐镜中的旧影」**：盐封旧匣 → 盐镜回望 → 观测手记，三步调查了解旧观测活动；起点在盐镜盆地西侧（约 12,-102），奖励 `frost-salt×3 + healing-potion×1`，不改写已确认世界观。
2. **支线 B「听风者的遗愿」**：风脊取旧风幡 → 崖口听风 → 侧碑刻名，围绕听风脊与旧观星台；起点听风脊（约 28.5,-139），奖励 `lamp-oil×2 + frost-salt×2`。
3. **遗迹谜题「星光三镜」**：旧观星台三面可转观星镜（北/东/南/西），星图刻石给提示「左镜朝北，中镜朝东，右镜朝北」，可无限重试，解开后领奖台发 `frost-salt×2 + frost-salt-tonic×1`；不阻断既有星晷校准闭环。
4. **霜盐晶制作配方**：`recipe-frost-salt-tonic`（`frost-salt×1 + starlight-grass×2 → frost-salt-tonic×1`，消耗品：恢复生命+14/体力+32）与 `recipe-frost-salt-charm`（`frost-salt×2 + star-ore×1 + lamp-oil×1 → frost-salt-charm`，护符：防御+3/体力上限+12，数值不超过唯一护符 `stargazer-lens`），使用现有制作台事务流程。
5. **轻量环境事件**：`frostveilWeather.ts` 按游戏日+时段确定性轮换 `salt-dust`（盐尘，雾×1.42/风 0.55/尘粒子）与 `cold-wind`（风寒，雾×1.18/风 1/冰晶粒子），其余 `calm`；与昼夜雾效叠加、不扣血，HUD/音频/粒子/雾反馈，离开或暂停时恢复。
6. **新增程序化物件**：全部在 `frostveil.ts` 中由 `ResourceScope` 登记，退出区域随 scope 释放；GLB 资产管线保持现状，不新增未登记外部来源。

## 7. 风险

| 风险 | 影响 | 对策 |
| --- | --- | --- |
| 旧观星台既有视角缺陷 | 09-A 发现传送/接近旧观星台时镜头被小北山环遮挡，画面纯雾色；`puzzle-clue` 传送点镜头被近景石碑遮挡 | 已在 09-C 热修：第一山环 `northStretch` 0.62→1.35；`puzzle-clue` 锚点西移；主路相机走廊排除大盐晶/风蚀岩并保持 72/46 计数；重测 |
| 多轮资源增长归因难 | KI-41 可能被误判为泄漏或正常缓存 | 建立对象级快照差集，给出保留原因/上限/生命周期；无法归因项明确列入 KNOWN_ISSUES |
| 首屏优化触及加载顺序 | 破坏 GLB fallback/资源释放/出生点 | 只做可回滚低风险项；先测 Phase 09 当前基线，再逐项测量；不能测量则不宣称 |
| 浏览器/设备覆盖不足 | Chrome/Firefox/Safari/移动端/低端机未测 | 如实标记未验证并给人工检查清单；不把 Edge/高配机结果外推 |
| 存档追加字段 | 旧档/损坏档/刷新/跨区状态丢失或重复奖励 | 保持 v6 additive，sanitizer + 原子奖励 + 单元/E2E 覆盖；不删旧档 |
| 霜垣新内容与既有交互冲突 | 新老交互抢占或资源计数/测试断言失效 | 交互半径/锚点逐一调整，保留旧观星台星晷闭环；同步更新 Phase 08 测试的交互数量与存档字段期望 |
| 构建体积增长 | 首屏/内存变大 | 新增逻辑控制在模块内，无新增第三方依赖；监控 bundle 与首屏数据 |

审计结论：v1.1.0 基线可进入 Phase 09；先做 09-A 体验与兼容性验证，再做 09-B 专项治理，随后 09-C 霜垣内容深化与 09-D 整合发布。