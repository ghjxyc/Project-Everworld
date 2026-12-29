# Project Everworld — Phase 07-B 报告（湿地生态丰富化）

- 分支：`phase/07-b-wetland-ecology` ｜ 版本：`v1.0.0` 候选 ｜ 存档：`SAVE_VERSION = 6`（additive 扩展，未升版）
- 原则：不新增敌人种类，不改变既有敌人的生命/攻击/防御/仇恨/警戒/冷却/掉落/经验/清场/每日上限；全部视觉变体复用现有骨骼、动画、AI、攻击判定与碰撞；湿地事件只增加可选拾遗点，不阻断任务、不随机破坏已完成内容、奖励每日最多一次。

## 1. 队长/精英视觉变体

### 1.1 mire-marauder（复用 `mire-marauder.glb`，无新增/重做 GLB）

| 实例 id | 位置/组 | variant | 视觉差异 | 共用管线 |
| --- | --- | --- | --- | --- |
| mire-1 | (17,90) wetland-wild | `default` | 原版（2,320 tris / 23 骨骼 / 8 clip / 448,080 B，sha256 未变） | SkeletonUtils 克隆、独立材质/mixer、原 clip 路由 |
| mire-2、mire-3 | (-12.5,100.8)、(-8.2,104.6) wetland-camp | `elite` | 根缩放 1.14×；Armor 板岩蓝 `#2f3b4a` + 紫辉 emissive `#b78cff`；Blade 紫 `#9b7ad6`/emissive `#a678ff`；Eye 琥珀；头部挂 3 根紫晶棘冠（共 +少量三角形，独立材质） | 同一 `createMireMarauderSkin(source, variant)`、同一骨架/clip/状态机缓存 |
| mire-4 | (30,104) tower-front | `alpha` | 根缩放 1.24×；Armor 锈红 `#4a2f36` + 橙辉 emissive `#ff8a5c`；Blade `#e06a48`/emissive `#ff6a3a`；Eye 更亮琥珀；头部挂 3 根更大锈红棘冠 | 同上 |

- 代码：`src/game/enemyAsset.ts` `MireMarauderVariant` + `createMireMarauderSkin(source, variant='default')`（只改皮肤根缩放、材质色与 Head 棘冠，不改动画 clip 路由/同步逻辑）；`enemySystem.ts` 导出 `mireVariantFor(id)` 并在 `applyMireSkins` 传入 variant；`getAssetStates()` 新增 `variant` 字段；`getAssetState().enemies.mireMarauder.variants` 暴露映射。
- 战斗兼容性：`EnemyEntity.def/radius/home/patrol/attackCooldown/stagger/knockback` 等逻辑完全未改；AI 更新、`applyPlayerHit`、掉落/经验/每日限制沿用 Phase 06；`respawnEnemy` 仍恢复 `root.scale = baseScale`（皮肤根缩放独立，不与逻辑缩放冲突）；GLB 失败时全部回退原程序化 mire 视觉（包括变体 id，不改变属性）。

### 1.2 哨兵队长（`sentinel-captain`，程序化几何强化）

- `createSentinelVisual('captain')` 追加：3 枚晶体冠饰（中 0.34 / 两侧 0.24，共用 crystalMat）与双肩甲（brassMat 半球壳，±0.3），保留原 1.22× 体型、铜/暗金属/橙晶材质、肩灯/灯壳、冠刺、橙 glow 与 PointLight（原青色光未改以免影响夜战可读性，记入后续清理）。
- 未新建 GLB，不改生命 150、攻击、判定、重生 120 s 等定义；`ENEMY_SPAWN_PLAN` 9 点位与 `tests/phase04b` 精确数值/位置断言全通过。

## 2. 湿地事件与刷新点轮换

- 代码：`src/game/wetlandEvents.ts`（纯函数，不依赖 Three/浏览器，可单测），`src/game/wetlandEventMarker.ts`（1 Sprite + 1 Octahedron mote，共 2 draw calls/可见，隐藏时 0 draw calls，无新增灯光），`app.ts` 交互候选 `tide`（优先级 35，`service` 交互策略）与 `handleWetlandTide`。
- 轮换规则（确定式，无随机）：`kind = WETLAND_EVENT_ORDER[(day - 1) % 3]`：
  1. `still-mist` 静雾低潮：site (4,88)，奖励 `starlight-grass ×2`，色 `#9fe8ff`，描述雾贴浅滩星屑。
  2. `lantern-tide` 灯潮：site (-19.5,88.6)（渡口旧灯柱附近），奖励 `lamp-oil ×1`，色 `#ffd08a`，描述旧灯影顺水线漂来。
  3. `reed-bloom` 芦花返青：site (9,86)（东侧芦苇区外缘），奖励 `frostwood ×2`，色 `#a6efcf`，描述芦苇返青/冷木清香。
- 触发/刷新：仅当玩家进入过湿地（`wetland.visited`）才显示交互点；每日第一次 E 拾取；同一世界日第二次 E 无候选/无奖励；跨世界日自动换新事件与刷新；不修改敌人点位、不删除/不额外生成敌人、不改变资源节点/宝箱/lore/任务状态、不阻断既有日常委托（ferry-lamp/shallow-sample）或主线。
- 奖励与原子性：`claimWetlandEvent(wetland, day)` 纯校验（非法 day 拒绝；同日重复返回原对象 `already-claimed`）→ `addItem` 先在原背包上分配并校验容量（失败返回原 inventory）→ 两者在同一次 `commitState` 写入；背包满时 toast 提示且不推进 `eventDay/eventClaims`，不扣任何物品；`eventClaims` 仅作为累计领取次数记录（不参与奖励倍率）；重复领取无奖励、无状态变化。
- 存档/读档：`SaveWetland` 新增可选 `eventDay?/eventClaims?`（v6 additive）；`createInitialWetland` 为 0；`sanitizeWetland` 对旧档缺省填 0、对篡改值取整并 clamp 0..999999；`createSaveGame`/`applySaveToGame`/`load`/`snapshot` 均同步保留；`SAVE_VERSION` 仍为 6、v1–v6 迁移表未改；旧 v6 存档原字段（visited/loreRead/campCleared/captainDefeated/openedChests/dailyDrops）保持原值。
- 性能：事件标记最多 2 draw calls（仅湿地可见时），纯函数每日计算一次（app `syncWetlandEventMarker` 只在 day 变化时 `setEvent`，每帧仅 pulse 更新）；无新增 PointLight、无每帧对象分配；不新增敌人/模型。

## 3. 验证证据（本地实际执行，2026-12-30）

> 均为本地真实执行：Windows 11 / Node 22.23.2 / Vitest 5.1.2 / Microsoft Edge 无头 1280×720 预览 4173；无头 E2E 不是真人试玩；性能数据以 07-D 有头采样为准。

- `npx tsc --noEmit`：0 错误。
- `npx vitest run`：**28 文件 / 289 项全部通过**（其中 `tests/phase07b.test.ts` 5 项：mireVariantFor 映射；elite/alpha 缩放/甲色/3 棘冠且 clip 路由与 default 一致；事件 3 日确定性循环；同日重复拒绝/跨日领取/非法 day；旧 v6 wetland 缺省与篡改清洗/round-trip）。旧测试 `phase04b/phase04c/save.test` 仅因新增 v6 additive 字段补齐期望，原断言数值未放宽；既有全部敌人精确数值/点位断言通过。
- `npm run build`：成功（three-vendor 632.92 kB / gzip 156.63 kB）。
- `node scripts/browser-phase06-regression.mjs`：**173/173 PASS**（在含 07-A/07-B 代码的同一构建上执行；证明既有两片地图/战斗/存档 v1–v6/UI 回归通过；历史 `phase06-reg-*` 证据文件已还原不覆盖）。
- `node scripts/browser-phase07b-e2e.mjs`（无头 Edge，preview）：**14/14 PASS**，`passed=true`；证据 `docs/evidence/phase07b-e2e.json`；`unexpectedConsoleErrors=[]`、`pageErrors=[]`。覆盖：
  - mire GLB loaded，8 clip，2320 tris，无 missing clip；
  - variants：mire-1 default、mire-2/3 elite、mire-4 alpha，4 实例 activeClip 均在真实 clip 路由中；
  - Day1 事件 still-mist 未领；传送到 (4,88) 触发 wetland.visited；E 领取后 `starlight-grass +2`、eventDay=1、eventClaims=1；同日再按 E 无奖励；
  - 切到 Day2（setWorldTime(2,600)）事件变 lantern-tide 且 claimed=false；在 (-19.5,88.6) E 领取 `lamp-oil +1`、eventDay=2、eventClaims=2；
  - `saveNow` 后刷新页面点 `#btn-continue` 恢复 Day2 lantern-tide claimed=true、eventDay=2、eventClaims=2、lamp-oil 数量不变；
  - Day3 reed-bloom、Day4 still-mist（循环回绕、均未领取）；
  - 传送至 mire-2 附近后其 activeClip 仍为 GLB clip（非 procedural/none）；
  - 模式 playing，无 unexpected console/page error；`localStorage` 存档 schema 若可得应保持 6（未取到时只记录 null，不编造）。
- `node scripts/browser-phase07a-e2e.mjs`：**21/21 PASS**（07-B 改动后复跑；其中将湿地步骤的固定 600 ms 等待改为 `waitForFunction` 以消除偶发时序抖动，不降低断言标准）。
- 人工视觉检查：本轮无新增人工视觉评审；mire 变体/队长冠饰的视觉辨识度仅通过代码/材质与截图由 07-D 视觉补拍统一复核（未宣称已人工验收）。
- 未验证/限制：未在真实低端设备/多浏览器/移动端测试；GPU 帧时间/显存不可得（`null`）；07-B 独立性能采样未做（07-D 统一 300 s 长跑/性能档/Draw Call 复核）；mire 棘冠为皮肤局部附加几何，极端 LOD 远距时与其他皮肤相同隐藏，不影响逻辑。

## 4. 技术债务与下一步

- 哨兵队长仍为程序化视觉（本轮只补轮廓），后续可评估 GLB 化。
- mire 变体共享原 8 clip，无独立精英攻击动作；动画精细度仍受 KI-39 限制。
- 事件仅 3 种轻量轮换、1 个每日拾遗点，未扩展为复杂事件框架（符合本阶段范围）。
- 下一步进入 **07-C 第三片区域灰盒预研**（仅候选与隔离灰盒，不正式建图、不定稿世界观、不污染存档）；随后 07-D 做 KI-40 镜头/内存 300 s+CDP、KI-38、低端档、全量回归与 v1.0.0 评估。