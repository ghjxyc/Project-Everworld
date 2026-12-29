# Project Everworld — Phase 07-A 报告（星岚生活圈扩展）

- 目标版本：`v1.0.0` 候选 ｜ 存档：`SAVE_VERSION = 6`（additive 扩展，未升版）｜ 分支：`phase/07-a-life-circle`
- 角色选择：**闻砚（artisan，星岚工坊匠人）** 作为第二位真实 GLB 常驻 NPC。理由见 `PHASE_07_AUDIT.md` §3：已有工坊服务与独立对话、与岑岚“守望/提灯”形成“工匠/炉火/工具”互补、日程与支线能自然落在现有工坊/井台/东廊空间，不触碰云朔与既有主线/关系设定。

## 1. 原创资产：`npc-artisan.glb`

| 项目 | 内容 |
| --- | --- |
| 资产名称 | 闻砚（星岚工坊匠人）带骨骼角色 |
| 文件路径 | `public/assets/models/npc-artisan.glb` |
| 生成方式 | `tools/assetgen/build-artisan.mjs`（由 `build-keeper.mjs` 演变，零第三方依赖，自有几何/程序化关键帧） |
| 是否原创 | 是，author-owned；无外部模型/贴图/第三方授权素材 |
| 使用工具 | Node.js 零依赖生成器 `npm run assets:build` → `tools/assetgen/build-assets.mjs` |
| 资产许可 | Original work（与 Phase 05/06 一致） |
| 面数 | 3,044 triangles（10 primitives / 10 材质） |
| 骨骼 | 23 骨骼，带蒙皮（与岑岚同管线） |
| 动画 clip | 6：`Idle, Walk, Talk, Turn, Rest, Work`（`Work` 为工坊炉前工作动作） |
| 文件大小 | 529,204 B；SHA-256 `e4d1b936c1c307faee14c76ea96e5fc37a5c5a32402f0f5d741ade2111ff81f0` |
| 外观差异 | 棕色皮甲/工匠围裙、发髻+铜护目镜、背部工具卷、腰带锤、青色 Glow；与岑岚宽袍斗笠提灯轮廓清晰区分 |
| fallback 方式 | `loadArtisanAsset` 失败/超时/缺 clip 时回退程序化闻砚（`npcSystem` 仍可对话/维持日程/不消失）；`setNpcAssetMode('procedural')` 可切回；资产预取缓存失败不缓存 |
| 登记位置 | `assetPipeline.ts` `ASSET_MANIFEST` 新增 `npc.artisan.rigged`（slot character，license Original work）；`asset-manifest.generated.json` 重生成（现有 6 GLB）；`tests/phase05b.test.ts` 期望更新 |

管线复用：`assetPipeline.ts`（loadRiggedGltf / 预取缓存）→ `npcAsset.ts`（`loadArtisanAsset` / `createArtisanAssetSkin`）→ `npcSystem.ts` 现有 `attachSkin/detachSkin`；没有新建独立加载系统。app 预取顺序 `traveler → keeper → artisan → mire`，串行加载；`getAssetState().npcs.artisan` 暴露状态/裁剪/面数/当前 clip。

动画接入：`Idle/Walk/Talk/Turn` 路由与岑岚一致；白天 activity=`work` 且存在 `Work` 时播放 `work`，夜晚/休息播放 `rest`，对话 `talk`，移动 `walk`；夜间 Glow 增强。

## 2. 独立日程（`npcData.ts`）

| 时段 | activity | 地点 / 路径 | 说明 |
| --- | --- | --- | --- |
| 清晨 dawn | patrol | 工坊 → 西侧井台打水：(-2.6,34.35)→(-1.5,35.6)→(-0.1,36.1)→返回 | 与岑岚清晨路线错开，不抢锚点 |
| 白天 day | work | 工坊炉前 (-2.6,34.35) | 播放 `Work` clip；可正常交互/工坊服务 |
| 黄昏 dusk | patrol | 收工具沿东廊：(-2.6,34.35)→(2.8,32.4)→(6.2,30.2)→(8.6,28.6) | 移动路径在可行走区，避开玩家出生/主通道 |
| 夜晚 night | rest | 东廊工坊间 (8.6,28.6) | 与岑岚夜休点 (7.9,31.0) 分离，避免重叠/卡住 |

行为只复用现有 NPC 日程/锚点/巡逻/避让/交互距离/刷新增量，不引入社会模拟；对话打开时行为按现有 `npcSystem` 规则暂停/保持；读档后按 `worldTime` 时段恢复。

## 3. 支线任务「旧模的余温」

- 模块：`src/game/artisanStory.ts`，`SaveArtisan.sideStage: not-started → craft → travel → return → completed`。
- 流程：闻砚对话接取（`acceptArtisanSide` → `craft`，要求先在星岚工坊试制一件器物）→ 真实工作台完成任意制作（`onArtisanCrafted`，app commitState 内触发 `craft → travel`）→ 进入沉星渡湿地（`syncArtisanTravel`，wetland.visited → `return`）→ 回星岚找闻砚交付（`turnInArtisanSide`）。
- 完成条件：`sideStage === 'return'`；一次性奖励 `lamp-oil ×1 + healing-potion ×2`；重复交付拒绝且零奖励；对话起始文本完成后变化（`p07-side-thanks` 分支）。
- 存档：`artisan` 写入 SaveGame；读档后阶段恢复；不破坏既有任务链（仅附加节点）。
- 原子性：`turnInArtisanSide` 先 clone 背包并校验容量，再一次性返回 `nextArtisan + nextInventory`；失败返回原对象、零扣除。

## 4. 赠礼系统（轻量、事务安全）

- 可赠送物品（`ARTISAN_GIFTS`，6 种现有日常材料）：`starlight-grass +1`、`frostwood +1`、`star-ore +2`、`sunken-sand +2`、`lamp-oil +2`、`healing-potion +1`；不可赠送：装备、唯一物品、其余未知/非列表 id（拒绝且零扣除）。
- 消耗：成功赠送消耗 1 件对应物品。
- 限制：每世界日 1 次（`giftDay/giftCount`）；累计 `giftPoints` 上限 6；达到上限后拒收；重复赠礼需等次日；不提供无限刷奖励。
- 反馈/对话：`artisanAffectionLabel` 初识(0–1)/熟识(2–3)/信赖(4–5)/挚友(6)；首次赠礼与重复赠礼对话节点不同（`p07-gift-reply` / `p07-gift-used`），闻砚对矿/砂/灯油评价高于草/木，体现工匠偏好。
- 事务：`applyGift` 先校验可赠/次数/上限/持有/背包容量，再 clone→removeItem→update；失败返回原对象原背包，不会“扣了物品没加点”。
- 持久化：`giftPoints/giftDay/giftCount/giftLastItem` 存入 `SaveArtisan`；跨日 `normalizeArtisan` 重置每日计数但保留点数/阶段；读档恢复。

## 5. 每日委托轮换

- 按 `(worldTime.day - 1) % 3` 固定轮换，不依赖随机数，跨日一致：
  1. Day ≡ 1 mod 3：`flue-ore`（星铁矿石 ×2 → 灯油 ×1）
  2. Day ≡ 2 mod 3：`herb-bundle`（星辉草 ×3 → 基础恢复药剂 ×1）
  3. Day ≡ 0 mod 3：`sand-polish`（沉星砂 ×1 → 灯油 ×1）
- 触发：与闻砚对话可选接取（`acceptCommission` → `commissionAccepted=true`，记录 `commissionDay`），交付需材料足够；`turnInCommission` 原子校验/扣除/发奖；缺料零扣除、满包失败回滚原对象、重复交付拒绝；跨日 `normalizeArtisan` 重置 accepted/completed/commissionDay 但保留支线与赠礼状态。
- 复用现有物品/任务/奖励/存档机制，不新增日常委托系统；与既有 `ferry-lamp/shallow-sample` 日常委托不冲突（独立字段/独立 ID）。
- 对话树新增 `p07-commission / p07-commission-accepted / p07-commission-thanks / p07-commission-done` 节点；动作 `accept-artisan-commission / turnin-artisan-commission`。

## 6. 对话与调试接口

- `dialogues.ts`：`DialogueContext` 增加 `artisan` 与 `artisanItems`（六种物品计数）；`DialogueAction` 新增 `accept-artisan-side | turnin-artisan-side | accept-artisan-commission | turnin-artisan-commission | gift-artisan:<id>`；`decorateArtisanPhase07` 在原有闻砚对话树末尾附加支线/委托/赠礼选择；不删除/改写原节点。
- `app.ts`：`handleArtisanSide` / `handleArtisanCommission` / `handleArtisanGift` 统一走 `commitState` + `persistGame` + toast + HUD/任务/交互刷新；制作成功在同一个 state commit 内推进 `onArtisanCrafted`；`DebugSnapshot.artisan` 与 `DebugApi.artisanAction(action, itemId?)` 暴露 QA 验证路径（走同一 handler，不绕过存档/原子逻辑）。

## 7. 存档兼容

- `SAVE_VERSION` 保持 `6`，v1–v6 迁移表未改。
- `SaveGame.artisan` 为 v6 内 additive 必填对象；`createSaveGame` 输入可选并生成初始值；`parseCommon` 使用 `sanitizeArtisan(raw.artisan, worldTime.day)`，旧 v6 缺该字段时默认 `not-started / 0 / 0 / 0 / '' / commissionDay=day / false / false`，不影响既有字段。
- 跨日/跨读档：读档 `applySaveToGame` 用 `normalizeArtisan(save.artisan, day)` 归一；`resetForNewGame`、`snapshot`、`saveFromState`、`createGameStateStore` 全部同步携带 `artisan`。
- 不删除/不重置旧存档；不重复发放支线/委托奖励；赠礼每日限制与点数可恢复。

## 8. 验证证据（本地实际执行，2026-12-30）

> 区分：以下均为**本地实际执行**（Windows 11，Node 22.23.2，Microsoft Edge 1280×720 无头预览）；无头 E2E 不等于真人试玩；未做 GitHub Actions 远程结果之前以 CI 运行记录为准。

- `npm run assets:build`：成功，重生成 6 个 GLB 的 manifest；其余 5 个 GLB 哈希与 Phase 06 保持一致。
- `npx tsc --noEmit`：0 错误。
- `npm run build`：成功（three-vendor 632.92 kB gzip 156.63 kB；index hash 更新）。
- `npx vitest run`：**28 文件 / 289 项通过**（截至 07-B 测试加入后的全量结果；仅 07-A 时为 27 文件 / 284 项，其中 `tests/phase07a.test.ts` 8 项覆盖：v6 旧档缺 artisan 默认、round-trip、sanitize/跨日、6 赠礼/拒绝装备未知/原子、每日限与满好感缺物品、支线流程与重复拒绝、三委托轮换与原子/重复拒绝、对话含支线/委托/送礼、Work clip 路由）。
- `scripts/browser-phase07a-e2e.mjs`（本地无头 Edge 1280×720，preview 4173）：**21/21 PASS**，`passed=true`；证据 `docs/evidence/phase07a-e2e.json`、截图 `docs/evidence/phase07a-artisan-work.png`、`phase07a-artisan-talk.png`、`phase07a-artisan-fallback.png`。覆盖：GLB loaded/glb 6 clips/3044 tris/10 meshes；四时段 activity/phase/锚点距离；day activeClip='work'、night='rest'；真实工作台 E 制作推进支线 craft→travel→湿地 return→交付 lamp-oil +1 / healing-potion +2→重复无奖励；送 `star-ore` 扣 1 加 2、同日二次拒绝零扣、`ward-charm` 拒绝零扣；Day1 委托 `flue-ore` 交付扣 star-ore×2 给 lamp-oil×1、重复无奖励；Day2 赠礼恢复且点数 3、委托轮换 `commissionAccepted/completed=false`；`saveNow` reload `#btn-continue` 恢复支线 completed / points 3 / giftDay 2 / commissionDay 2；路由拦截 `npc-artisan.glb` 后 fallback + 程序化 + 可对话。预期网络中断 `ERR_FAILED` 2 条（资源拦截产生）未计入 unexpected；unexpectedConsoleErrors=[]、pageErrors=[]。
- `scripts/browser-phase06-regression.mjs`：**173/173 PASS**（含闻砚新日程/新增 GLB 后旧回归全过；未修改旧玩法）。
- 静态代码检查：同上 tsc/vitest；人工视觉检查：GLB 截图/`phase07a-artisan-*.png` 已生成，未进行真人操作试玩。

## 9. 当前技术债务与未验证项

- 闻砚/岑岚 GLB 动画仍为程序化关键帧，精细度有限（KI-39 延续）。
- GLB fallback E2E 时 `ERR_FAILED` 是测试故意拦截资源产生，非正常用户路径。
- 无头 E2E 不等于真人完整通关；未覆盖低端 GPU/核显/Firefox/Safari/移动端；GPU 帧时间/显存不可得（标 null）。
- 07-B 视觉变体与湿地事件、07-C 灰盒、07-D 镜头/内存/低端档尚待后续子阶段；本报告不宣称其已完成。