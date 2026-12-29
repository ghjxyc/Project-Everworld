# Technical Architecture

- 状态：Phase 03-B Baseline（`VERIFIED`，v0.4.0）
- 更新时间：2026-12-29
- 产品约束：PC 浏览器优先、键鼠优先、TypeScript + Three.js + WebGL、单人优先预留联机扩展；静态托管优先兼容 GitHub Pages（`base: './'`）。

## 1. 技术选型（已验证）

| 领域 | 当前决策 | 状态 | 说明 |
| --- | --- | --- | --- |
| 语言 | TypeScript 6，`strict` | `VERIFIED` | `tsc --noEmit` 通过 |
| 构建 | Vite 8.4.6 | `VERIFIED` | 生产构建通过（约 1.1 s）；单 JS chunk 789.23 kB（gzip 214.36 kB），分包列入 03-D 优化 |
| 3D 渲染 | Three.js 0.188.0 + WebGL2 | `VERIFIED` | 无头与有头 Edge ANGLE D3D11 实测；`EffectComposer` + `RenderPass` + `UnrealBloomPass(0.34, 0.55, 0.68)` + `OutputPass`；ACES Filmic，曝光 1.06，sRGB 输出，`PCFShadowMap` 2048 阴影；PMREM 程序化暮色 `scene.environment`（强度 0.42） |
| 物理 | 自写 2D 圆/AABB 碰撞 + 地形高度场 | `VERIFIED` | 静态碰撞体 146 个（03-A 136 + 7 资源节点圆 + 工坊工作台箱/侧桶 + 休息点火塘圆）；敌人动态圆形碰撞每帧与玩家碰撞合并；2 次迭代推出与滑移；世界边界夹紧；台阶/涉水/深水阻挡内置在玩家控制器 |
| 状态 | `core/store.ts` 单一状态源 + 共享轻量 ECS | `VERIFIED` | `GameState{mode,progress,stats,settings,combat,world,inventory,life}`；`app.ts` 经 `commitState` 提交并镜像 legacy 变量；**单一共享 `EcsWorld`**：3 敌人 + 7 资源节点 + 2 生活站点 = 12 实体（`enemySystem` 接受 `sharedEcs`，节点/站点通过 `transform`、`resource`、`station` 组件接入） |
| 战斗 | 纯逻辑公式 + 阶段机控制器 + 属性派生 | `VERIFIED` | `core/combat.ts`、`game/playerCombat.ts`；护符修正经 `deriveAttributes` 派生并同步 `setMaxHp`；`applyPlayerDamage` 用 `mitigateDamage(raw, attrs.defense)` 减伤后进入 `takeDamage` |
| 物品/生活 | 物品定义 + 事务式背包/制作 + 生活数据 | `VERIFIED` | `items.ts`（6 物品 / 3 配方）、`inventory.ts`（12 格背包、堆叠/转移/装备/原子制作/清洗）、`lifeData.ts`（7 节点、2 站点、重生/灯油常量）、`resourceNodes.ts`、`lifeStations.ts` |
| 性能监控 | `core/perf.ts` + `scripts/perf-sample.mjs` | `VERIFIED` | 滚动窗口（≤600 帧）均值/P95、渲染统计、JS Heap 趋势、场景加载耗时；有头 1080p 采样见 `phase03b-perf-headed.json`（5 阶段，含 lifeSimulation）；GPU timer/显存不可得时为 `null` |
| 存档 | IndexedDB（主）+ localStorage（回退） | `VERIFIED` | `everworld-save` / store `saves` / key `slot-1`；**存档 v3**：新增 `inventory` 与 `life{depletedNodes,lanternOilUntil,restCount,crafts,totalGathered}`；v1/v2→v3 迁移、字段清洗与损坏回退 |
| 音频 | Web Audio API 程序化合成 | `VERIFIED` | 新增采集开始/完成、制作、物品使用（药剂/灯油）、装备、休憩、操作拒绝音效 |
| UI | 原生 DOM/CSS + Canvas2D 小地图 | `VERIFIED` | 新增背包/装备面板（12 格、图标 SVG、详情、操作按钮、统计条、反馈）、工作台配方面板（材料/不足/进度/禁用态）、HUD 行囊计数与提灯倒计时、休憩闪光；全部沿用墨绿/石青/旧金令牌 |
| 单元测试 | Vitest 5.1.2 | `VERIFIED` | 8 files / 71 tests（较 03-A 新增 30 项：`inventory.test.ts` 24、`save.test.ts` +4、`playerCombat.test.ts` +2） |
| 浏览器端到端 | Playwright Core 1.66.1 + 本机 Edge | `VERIFIED` | 173/173 项断言（Phase 02/03-A 回归 + Phase 03-B：背包/采集/制作/使用/休息/存档 v3 迁移/满包/快速连点/战斗冲突/损坏存档）；1440×900 无头；真实键盘鼠标与 IndexedDB |
| 有头性能采样 | Playwright Core + 有头 Edge | `VERIFIED` | `npm run perf`：1920×1080、dpr 1、可见窗口、5 阶段（idleOverview/exploration/combat/lifeSimulation/longRun），约 60 s |
| 静态检查 | ESLint 10 + typescript-eslint | `VERIFIED` | 0 错误 0 警告 |
| 自动化 | GitHub Actions | `IMPLEMENTED` | `.github/workflows/ci.yml`：lint → typecheck → test → build；不依赖本机 Edge |
| 托管 | GitHub Pages | `PLANNED` | 静态路径已兼容；待部署与在线实测 |

## 2. Unreal Engine 边界

Unreal Engine 仅可作为未来能力研究，不作为当前浏览器首发实现。若未来确实需要改成 UE 原生 PC 游戏，必须先向用户说明必要性、迁移影响、重构范围、成本、硬件要求与发布方式，并取得明确同意。

## 3. 运行环境基线

### 已验证开发机

- CPU：Intel Core i9-13900HX（24 核 / 32 线程）
- 内存：15.7 GB
- 独立显卡：NVIDIA GeForce RTX 5060 Laptop GPU，8151 MiB 显存，驱动 621.24
- 系统：Windows，PowerShell 7.6.4
- 浏览器：Microsoft Edge 159.0.4402.78（无头 WebGL2 渲染器 `ANGLE ... Direct3D11 vs_5_0 ps_5_0`）

### 目标兼容策略（后续实测）

- 首发优先：当前代与上一代桌面 Chromium（Chrome / Edge），WebGL2 为硬门槛。
- 随后验证：Firefox、Safari。
- 移动端浏览器：在桌面核心稳定后单独立项，必须单独测触控、横竖屏与性能。
- 不满足 WebGL2 时给出明确提示页，不静默黑屏。

## 4. 目录与模块边界（当前实现）

```text
src/
├─ core/
│  ├─ environment.ts     # 运行时能力检测（纯函数 + 浏览器入口）
│  ├─ math.ts            # clamp/lerp/smoothstep/damp/gaussian/shortestAngle/dampAngle/moveToward/createRng/hash2D/valueNoise2D/fbm2D
│  ├─ collision.ts       # resolveCircleMovement：圆-AABB 碰撞滑移
│  ├─ store.ts           # 同步不可变 store（getState/setState/subscribe/reset）
│  ├─ ecs.ts             # 轻量 EcsWorld（实体、组件 Map、query、system）
│  ├─ combat.ts          # 属性/修正/减伤/伤害公式/攻击弧/招式表（纯函数）
│  └─ perf.ts            # PerformanceMonitor（帧/CPU/render/渲染统计/Heap/GPU 可选计时/场景加载）
├─ game/
│  ├─ config.ts          # 世界半径、水体、玩家参数、三信标/星门/桥/亭/观测站/路径配置
│  ├─ terrain.ts         # 确定性高度场、structureOffsetAt、walkableHeightAt、路径/水体判定（纯函数）
│  ├─ progression.ts     # 目标文案、激活去重、完成/拒绝条件（纯函数）
│  ├─ state.ts           # GameState（含 inventory/life/worldTime/quests/npcs）、createGameStateStore、saveFromState、addPlayStats、setModeState
│  ├─ items.ts           # 6 物品定义 + 3 配方定义 + 装备修正（纯数据/纯函数）
│  ├─ inventory.ts       # 12 格背包、堆叠、转移、装备/卸下、原子制作、背包清洗（纯函数）
│  ├─ lifeData.ts        # 7 采集节点、2 生活站点、重生/灯油常量与查询（纯数据/纯函数）
│  ├─ worldTime.ts       # 世界时钟纯函数：day/minuteOfDay/timeScale、时段划分、推进/格式化/夹取
│  ├─ timeOfDay.ts       # 连续昼夜调色纯函数（17:30 精确等于 03-B 暮色配方）
│  ├─ overlay.ts         # 统一 overlay 栈（inventory/station/dialogue/questLog，互斥、嵌套 push、LIFO、size/top）
│  ├─ npcData.ts         # 3 NPC 定义、四时段日程锚点/巡逻路径与确定性插值（纯数据/纯函数）
│  ├─ dialogues.ts       # 数据驱动对话树、动态节点、状态机、条件选项与推进/选择纯函数
│  ├─ quests.ts          # 3 条委托状态机、步骤推进、原子交付、奖励、清洗、HUD 追踪/札记条目（纯函数）
│  ├─ save.ts            # 存档 v4 模型、序列化、migrateSaveGame(v1/v2/v3→v4)、各切片清洗（纯函数）
│  ├─ resourceNodes.ts   # 3 类资源节点程序化模型、烘焙合并、耗尽/重生动画、ECS 实体与快照
│  ├─ lifeStations.ts    # 星岚工坊与驿火休憩处程序化场景、静态合批、火光/炭炉动画、ECS 实体
│  ├─ npcSystem.ts       # 3 NPC 程序化人形、共享 ECS（transform/npc/schedule）、动态碰撞、夜间提灯、快照
│  ├─ textures.ts        # Canvas 程序化贴图：地形细节、光晕、接触阴影、符文、星盘广场
│  ├─ sky.ts             # 动态天空 shader、太阳/半球/轮廓光、阴影、水面、星点/浮尘，按世界时间驱动
│  ├─ environment.ts     # PMREMGenerator 从程序化暮色场景生成 scene.environment
│  ├─ assetPipeline.ts   # ASSET_MANIFEST、loadRiggedGltf（GLTFLoader/DRACOLoader）、RiggedCharacterSystem（AnimationMixer 适配）
│  ├─ nature.ts          # 树/草/花/石/芦苇几何与风摆
│  ├─ structures.ts      # 广场/星门/三信标/亭/观测站/桥/灯柱/围栏；夜间灯柱/石灯/亭灯强度随 nightFactor；信标/星门视觉状态机
│  ├─ world.ts           # 组装 scene、地形 Mesh、三层山脊、sky、nature、structures、colliders
│  ├─ character.ts       # 程序化旅者、PBR 衣物/金属、斗笠/披风/剑/提灯 PointLight；战斗 + 采集/制作/休憩姿态
│  ├─ playerCombat.ts    # 玩家战斗阶段机：三连击、重击、翻滚无敌帧、受击、死亡/复活、软锁定、setMaxHp
│  ├─ enemySystem.ts     # ECS 敌人营地：2 游荡者 + 1 哨兵、AI 状态机、投射物、敌方动态碰撞、清场事件；支持共享 EcsWorld
│  ├─ input.ts           # 键盘、鼠标、滚轮、Pointer Lock、攻击/闪避/F3 队列
│  ├─ camera.ts          # 第三人称越肩弹簧相机、障碍步进、地形最低高度
│  ├─ player.ts          # 控制器：移动/碰撞/重力/跳跃/台阶/涉水/体力/spendStamina/强制位移覆盖
│  ├─ audio.ts           # Web Audio 程序化音景与战斗/环境反馈音（含夜晚环境层）
│  ├─ storage.ts         # IndexedDB + localStorage 回退
│  ├─ minimap.ts         # Canvas2D 舆图（烘焙底图 + 动态标记）
│  ├─ ui.ts              # DOM UI（loading/title/intro/HUD/暂停/完成/伤害数字/性能面板/背包/工作台/休憩闪光/时钟/对话/任务札记/追踪）
│  └─ app.ts             # 系统编排、主循环、store 同步、战斗/敌人/生活/时间/NPC/任务整合、overlay 镜像、QA API
├─ main.ts               # 入口
└─ style.css             # 全部游戏 UI 样式
```

规则：

- 纯逻辑（地形、进度、存档、碰撞、数学）不依赖 DOM 或 Three.js 渲染器，可直接被 Vitest 测试。
- `app.ts` 是唯一编排层；渲染/世界/玩家/相机/输入/UI/音频/存储各自保持单一职责。
- 平台 API（存储、音频、指针锁）在模块内部封装，未来联机/多端通过适配层接入，不污染核心逻辑。
- 所有随机性使用 `createRng` 或确定性哈希，保证地形与场景可复现。

## 5. 主循环与状态机

- `requestAnimationFrame` 驱动；按真实时间戳计算 `dt` 并夹取上限（避免切页后物理跳跃），`playTime` 在游玩状态下累计。
- 每帧顺序（Phase 03-C）：`perf.beginFrame(now)` → 输入消费（F3/暂停/攻击/重击/闪避/滚轮/overlay 键）→ 状态更新（`playing` 下：overlay 打开时冻结模拟并仅推进对应面板动画；采集/休憩通道分支冻结移动并累加进度；正常分支：`advanceWorldClockTick`（仅无 overlay 时推进）→ `playerCombat.update` → 玩家控制器 override → 敌人营地 `enemySystem.update` → NPC `npcSystem.update`（日程插值/动态碰撞/提灯）→ 角色动画/相机/音频/UI → 资源节点 `resourceSystem.update` + 生活站点 `lifeStations.update` → 5 Hz `syncQuestWorld` 与 ~7 Hz 昼夜环境采样 `refreshDayNightEnvironment`）→ `renderer.info.reset()` → `perf.beginGpuTimer()` → `composer.render(dt)` → `perf.endGpuTimer()` → `perf.endFrame(frameMs, cpuMs, renderMs, stats)`。
- 世界时间仅在 `mode === 'playing' && overlays.size() === 0` 时由 `advanceWorldTime` 推进；暂停/标题/序章/任何面板打开均冻结，页面刷新不做离线追赶。
- 玩家倒地时进入 `playerRespawnTimer` 分支：角色倒地姿态、跳过输入/敌人更新，定时结束调用 `respawnAfterDeath()` 回到星岚驿广场、恢复 60% 生命并重置营地。
- 状态：`loading` → `title` → `intro` → `playing ↔ paused`；`playing` → `complete` → `playing`（继续漫步）或 `title`；`GameState.mode` 与 `ui.setMode` 同步。
- 指针锁丢失自动暂停；Esc 在暂停超过 220 ms 后可恢复，避免与浏览器退出指针锁事件冲突。
- 标题与序章使用围绕星门的电影化摆动镜头，进入 `playing` 后切换为越肩相机并 `snap`。

### 5.1 统一状态、共享 ECS 与战斗数据流（Phase 03-A / 03-B / 03-C）

- **Store**：`createGameStateStore()` 持有 `mode/progress/stats/settings/combat/world/inventory/life/worldTime/quests/npcs`；所有持久化字段写入经 `commitState(reason, mutator)`（或 `addPlayStats` / `setModeState`），保存时由 `saveFromState()` 组装，读档时经 `applySaveToGame/hydrate` 回填。`app.ts` 中 `mode/progress/stats` 为兼容旧调用点的同步镜像，不单独持有持久化真源。
- **共享 ECS**：`app.ts` 创建唯一 `gameEcs = new EcsWorld()` 并传入 `enemySystem.ts`、`resourceNodes.ts`、`lifeStations.ts` 与 `npcSystem.ts`。敌人实体带 `transform/health/ai`；7 个资源节点实体带 `transform` + `resource{id,kind,itemId,ready}`；2 个生活站点带 `transform` + `station{id,kind,name}`；3 个 NPC 实体带 `transform` + `npc{id}` + `schedule{phase,activity}`。共 15 个 ECS 实体；`getEnemyColliders()` 仍只返回存活敌人的动态圆碰撞，NPC 动态碰撞单独查询。
- **玩家战斗阶段机与派生属性**：`idle → attack / dodge / hurt / dead`；`handlePlayerAttackHit` 在 C3 已改用 `getDerivedAttributes()`（关闭 KI-18），装备/护符/未来攻击型增益均会真实参与命中公式；`setMaxHp` 仍同步装备生命上限变化。
- **玩家战斗阶段机**：`idle → attack（轻击 1/2/3 或重击，前摇→命中一次→收招）/ dodge（0.04–0.30 s 无敌帧）/ hurt（0.3 s 硬直 + 0.35 s 受击保护）/ dead`。`update()` 返回 `PlayerCombatFrame{speedScale, forcedVx, forcedVz, lockFacing, invulnerable, action, weaponDrawn}`，`app.ts` 将其转为 `PlayerMoveOverride` 传给 `player.update`，`character.update` 接收 `CharacterActionState` 播放对应动作。新增 `setMaxHp(nextMaxHp, healDelta=false)` 供装备生命上限变化同步（提升可选补差值、降低夹取当前 HP，死亡保持 0）。
- **命中结算**：`onAttackHit` → `enemySystem.applyPlayerHit(spec, {x,z,yaw}, PLAYER_BASE_ATTRIBUTES, rng)` → 弧内按距离排序（轻击 ≤2、重击 ≤3）→ `calculateDamage` → 扣血/击退/失衡/受击闪白 → `onDefeated` 更新 store `combat.defeatedEnemies/enemiesDefeated`，全灭置 `world.flags.campCleared=true`。
- **敌方伤害（接入防御）**：敌人近战与哨兵投射物统一回调 `applyPlayerDamage` → `getDerivedAttributes().defense` → `Math.max(1, Math.round(mitigateDamage(damage, defense)))` → `playerCombat.takeDamage`（遵守无敌帧与受击保护，返回 `{applied,dodged}`）→ 命中时取消采集/休憩通道、`onHurt/onDeath` 更新 HUD/音频/倒地流程。护符 +3 防御因此实际参与每次敌方伤害结算（无护符防御 6，有护符 9）。

### 5.1.1 生活模拟数据流（Phase 03-B）

- **派生属性**：`getDerivedAttributes()` = `deriveAttributes(PLAYER_BASE_ATTRIBUTES, getEquipmentModifiers(state.inventory.equipment))`；`syncEquipmentStats(healDelta)` 同步 `playerCombat.setMaxHp` 并在需要时把 `maxHp` 与当前 HP 写回 `combat`；`getLanternBoost()` 以 `life.lanternOilUntil > Date.now()` 决定提灯增益，角色 `lanternBoost` 驱动提灯 `PointLight` 强度/距离与光晕/灯芯自发光。
- **背包事务**：`inventory.ts` 所有操作接收 `InventoryState` 并返回新状态或 `{ok:false, reason}`，不原地修改；`addItem` 先合并已有堆叠再占用空槽（超限部分通过 `overflow` 报告）；`equipFromSlot` 将旧护符（若有）放回腾出的槽位或空槽，满包且无空槽时拒绝；`checkCraft` 校验材料与成品可容纳性，`craftItem` 在成功路径内一次性扣料并加成品。
- **采集事务**：`startGather` 先以 `addItem` 预演检查容量，再进入 `gatherState{nodeId,elapsed,duration}`；通道中角色播放 `gather` 姿态、提示隐藏、丢弃 `E` 队列；任何移动/跳跃/攻击/闪避/受击取消；`finishGather` 重验节点未耗尽与容量后一次提交 `inventory + life.depletedNodes[nodeId]=now+respawn*1000 + totalGathered`，随后浮字/音效/提示/自动存档。`resourceSystem.update` 每帧根据 `depletedNodes` 与 `Date.now()` 在 ready/depleted 两组烘焙网格之间做缓动过渡。
- **制作事务**：工作台面板打开时冻结模拟但 `updateStationOverlay(dt)` 继续推进角色 `craft` 动作与进度计时；`beginCraft` 只校验并建立单例 `craftingState`（所有制作按钮立即禁用且 DOM 重建）；到点 `finishCraft` 再次调用 `craftItem` 原子结算并提交 `inventory + life.crafts+1`，失败则显示原因且不扣料。
- **物品使用**：`useSelectedItem` 读取当前选中槽位，药剂检查满血→消耗 1 件→`playerCombat.setHp(min(maxHp,hp+45))`→提交背包→浮字/反馈/存档；灯油检查已激活→消耗 1 件→提交 `life.lanternOilUntil=now+90000`→反馈/存档；倒地状态拒绝使用。
- **休息**：`startRest` 进入 1.25 s `restState` 通道（坐姿、火光增强），`finishRest` 将体力置满/取消力竭、`playerCombat.refillHp()`、提交 `life.restCount+1`、推进 `worldTime` 120 游戏分钟（03-C 接入，触发环境/NPC/任务刷新）、触发闪光/音效/提示与自动存档。`life.restCount` 与 `save.life` 仍为世界时间/任务事件挂点。
- **界面状态**：`inventoryOpen / selectedSlotIndex / inventoryFeedback` 与 `stationOpenId / craftingState / stationFeedback` 均为 `app.ts` 编排层瞬态；`ui.ts` 只接收 `InventoryView / RecipeView` 视图快照渲染 DOM（`showInventory/updateInventory/hideInventory`、`showStation/updateStation/hideStation`），不直接读游戏对象。打开面板时 `input.setEnabled(false)` + `releasePointerLock` + 隐藏交互提示；关闭时恢复输入与指针锁并重新计算交互提示；`Esc` 在面板打开时只关闭面板，不触发暂停。

### 5.1.2 世界模拟数据流（Phase 03-C）

- **世界时钟**：`worldTime.ts` 纯函数（`advanceWorldTime`、`advanceWorldTimeByGameMinutes`、`getTimePhase`、`formatWorldClock`、`setWorldClock`、`setWorldTimeScale`）；`app.ts` 在主循环调用 `advanceWorldClockTick(dt)`，仅在 `mode === 'playing' && overlays.size() === 0` 时提交 `worldTime`；休息完成提交点调用 `advanceWorldTimeByGameMinutes(state, REST_TIME_ADVANCE_MINUTES=120)` 后统一刷新环境与 NPC。
- **昼夜环境**：`timeOfDay.ts` 按 `minuteOfDay` 连续插值输出太阳方向/强度、半球光、天空/雾/水色、曝光、星点、浮尘、`lampFactor` 等；`app.ts` 约 7 Hz 采样并写入 `sky.ts`/`structures.ts`/`audio.ts` 与后处理曝光/Bloom，避免每帧重建 PMREM 或新增分配；`17:30` 精确保持 03-B 暮色配色。
- **NPC 日程**：`npcData.ts` 以 `getNpcPose(definition, minuteOfDay)` 确定性插值四时段锚点/往返巡逻路径；`npcSystem.ts` 订阅同一 store 时钟、每帧更新共享 ECS 的 `transform/schedule` 与动态圆形碰撞，并在夜间把提灯亮度接入 NPC 表现；无独立计时器，刷新后位置由存档时钟与配方直接复现。
- **Overlay 栈**：`overlay.ts` 纯数据结构 `OverlayStack{kind,id}`，支持 `open`（不同面板互斥）/`push`（嵌套返回）/`close`/`top`/`size`；`app.ts` 持有唯一实例并镜像到瞬态面板状态，所有打开/关闭路径（B/L/E/Esc/点击）统一走它，修复 KI-19。
- **对话**：`dialogues.ts` 纯函数构建对话树与状态机（开始、当前句、下一句、可见选项、选择前进）；`app.ts` 的 `handleNpcTalk` 根据 NPC、任务状态、背包与时间生成动态树；选项动作（`accept-quest-*`/`turnin-quest-*`）经统一执行器调用 `quests.ts` 事务；`executeDialogueAction` 返回 boolean，失败（如满包）时重建对话树回到起点，不显示虚假成功节点。`npcs.talked` 只在真实完成对话时 +1。
- **任务**：`quests.ts` 纯状态机（`computeEmberStep`、`advanceQuestState`、`acceptQuest`、`turnInQuest`、`sanitizeQuests`、`getQuestTracker`、`getQuestLogEntries`）；`app.ts` 通过 5 Hz `syncQuestWorld()` 将背包/阶段/提灯/位置/营地投影为事件，并在 `persistGame` 开头强制同步以防存档落后；`enemySystem.isCampCleared()` 提供高地任务输入。交付/接取均通过单次 `commitState` 提交，满包交付原子拒绝，奖励标志防重复领取。
- **存档集成**：`saveFromState()` 纳入 `worldTime/quests/npcs.talked`；`migrateSaveGame` 支持 v1/v2/v3→v4，统一清洗时间范围、任务链修复、NPC ID 过滤与旧字段保留；详见 §8。

### 5.2 性能监控（`core/perf.ts`）

- 滚动窗口最多 600 帧：`frameMs`（rAF 间隔，封顶 1000 ms）、`cpuMs`（rAF 回调内 JS 工作含 composer 调用）、`renderMs`（`composer.render(dt)` wall time）的均值与 P95。
- 渲染统计来自 `renderer.info`（`autoReset=false` + 每帧渲染前手动 reset）：calls、triangles、points、geometries、textures。
- JS Heap：Chromium `performance.memory`（缺失则 `null`），每 ≥1 s 采样一次，最多 3600 点，输出 `heapTrendMb{first,last,min,max,delta}`。
- GPU 帧时间：尝试 `EXT_disjoint_timer_query_webgl2` 硬件查询；不可用时 `gpuFrameMs=null`、`gpuTimerSupported=false` 并写明原因。`gpuMemoryMb` 恒为 `null`（WebGL 无可靠显存接口）。
- 场景加载耗时 `sceneLoadMs`：`boot()` 开始至首帧 `composer.render` 完成。
- `resetSamples()` 由 QA `resetPerf()` 调用以隔离各采样阶段；`npm run perf` 在**有头 GUI Edge** 1920×1080 运行 6 个阶段（idleOverview / exploration / combat / lifeSimulation / worldSimulation / longRun 30 s，longRun 以 10× 时钟从 04:30 扫到 ~08:30 跨越夜→黎明→白昼）并写入 `docs/evidence/phase03c-perf-headed.json`；无头 smoke 仅验证链路，`phase03b-perf-headed.json` 等历史证据保持不覆盖。`npm run regression` 运行 Phase 03-C 命名空间的历史回归脚本（173 项，输出 `phase03c-reg-*`），不覆盖 03-B 证据。

### 5.3 资产管线预备（`game/assetPipeline.ts`、`game/environment.ts`）

- `ASSET_MANIFEST` 声明程序化旅者/敌人与暮色 PMREM 环境；`loadRiggedGltf(url, {dracoDecoderPath, castShadow, receiveShadow})` 动态导入 `GLTFLoader` 与 `DRACOLoader`（尚未预置真实 GLB 与 decoder 文件到 `public/`）；`createRiggedCharacterSystem(asset, clipNames)` 用 `AnimationMixer` 适配 `CharacterSystem`，注意同名 once 动作需补 `reset()` 才能重播（已记入 `docs/GRAPHICS_PIPELINE_RESEARCH.md`）。
- `createDuskEnvironment(renderer)` 用 `PMREMGenerator.fromScene` 烘焙程序化暮色穹顶+暖太阳+冷补光，失败返回 `null`；`app.ts` 成功时赋值 `world.scene.environment`（强度 0.42）。

## 6. 渲染与场景架构

- **天空**：全屏 shader 渐变 + 太阳辉光 + 云层噪声；由 `sky.ts` 接收 `timeOfDay` 采样动态更新太阳方向/颜色、天空渐变、雾色、水面色、星点与浮尘强度；默认 17:30 与旧 `SUN_DIRECTION` 暮色配方一致。
- **昼夜光照（03-C）**：`timeOfDay.ts` 连续调色驱动平行光/半球光/轮廓光/曝光/Bloom；黄昏与夜晚由 `structures.ts` 点亮灯柱、石灯 PointLight 与亭灯自发光；`audio.ts` 叠加夜间环境音层；提灯与灯油增益链路保持。
- **地形**：184 段地形网格，`vertexColors` 按高度/坡度/路径/水体着色，叠加程序化细节贴图；`structureOffsetAt` 为广场、星门平台与台阶、亭子、信标台提供精确可行走高度与线性过渡。
- **远山**：三层程序化环形山脊（内半径 86/138/224，脊半径 106/174/262，外半径 128/228/310），顶点色随高度/距离渐变并与雾融合。
- **水体**：镜池水面平面 + 自定义 shader（波纹、深浅色、边缘泡沫），水深由 `terrain.ts` 纯函数计算，涉水/深水阻挡与视觉一致。
- **植被**：InstancedMesh 合批；草丛通过 `onBeforeCompile` 注入风摆；树/石带圆形碰撞（仅较大者）。
- **建筑**：全部由 Three.js 基础几何体 + 程序化 Canvas 贴图/材质组成；星门 portal 为自定义 shader（uniform：`time`、`gatePower`、`innerColor`、`outerColor`；注意 `active` 是 GLSL 保留字，禁止改回）；信标与星门均有 `level/target` 阻尼状态与调试输出。
- **生活场景程序化资产（03-B）**：资源节点（3 类共 7 个）与生活站点（工坊/休憩处）均为统一暮色风格的代码建模（几何 + 共享 PBR 材质 + 加性光晕 Sprite + 真实 `PointLight`）；每个节点/站点的静态网格由 `bakeStaticGroup` 按 `(material, castShadow, receiveShadow)` 合并为少量 Mesh（`BufferGeometryUtils.mergeGeometries`），仅保留火焰、炭火、星徽、发光精灵等需要动画的部分独立；未烘焙前无头起点画面 Draw Calls 为 1318，烘焙后降到 1046（同一视角），有头 1080p 各阶段帧率仍维持 217–240 fps。
- **后处理**：Bloom 参数经实测下调避免过曝；`renderer.info.autoReset=false` 以跨 pass 累加统计。
- **光照**：太阳平行光（2048 阴影）+ 半球环境光 + 轮廓光；信标/星门/提灯（`character.ts` 新增随身 `PointLight`）/工坊炭炉/驿火点光随状态变化；灯油增益将提灯点光强度/距离由 0.9/4.6 提升至 13.5/12.5（阻尼过渡），驿火在休憩时亮度 ×1.35。

## 7. 玩家、相机与碰撞

- 玩家胶囊以 2D 圆（半径 0.42）处理水平碰撞，高度由 `walkableHeightAt` 决定地面；上坡/台阶按 `STEP_HEIGHT=0.52` 平滑过渡，下坡按 `SNAP_DOWN=0.46` 吸附，超出则进入重力/跳跃。
- 移动方向由相机 yaw 旋转输入向量；碰撞解算 2 次迭代并夹紧世界半径；涉水按水深限速，超过 `MAX_WADE_DEPTH=0.88` 禁止继续深入。
- 体力：100 上限，疾行 17/s 消耗，停止后 12.5/s 恢复；耗尽进入 `exhausted`，需恢复阈值后解除。
- 相机：目标点在玩家 `+ (0, 1.48, 0) + right*0.56`，默认距离 4.35（2.8–6.4），pitch `[-0.2, 0.92]`（正值为相机升高俯视），yaw 右移减小；阻尼跟随；沿玩家→相机方向步进检测大型障碍并贴地抬高；`snap` 用于读档/传送后避免跨越。

## 8. 状态与存档（v4）

- `SaveGame`：`version: 4`、`savedAt`、`player{x,z,yaw}`、`camera{yaw,pitch}`、`progress{activatedBeacons,gateCompleted}`、`stats{playTime,distanceTraveled}`、`settings{soundEnabled}`、`combat{playerHp,maxHp,defeatedEnemies[],enemiesDefeated}`、`world{flags}`、`inventory{capacity,slots[{itemId,count}],equipment{charm}}`、`life{depletedNodes{nodeId:epochMs},lanternOilUntil,restCount,crafts,totalGathered}`、`worldTime{day,minuteOfDay,timeScale}`、`quests{ember,highland,night,flags,patrolSites}`、`npcs{talked{keeper,artisan,ranger}}`。
- `parseSaveGame(raw)` 接受 v1/v2/v3/v4，其他版本/损坏结构返回 `null`；`migrateSaveGame(raw)` 返回 `{save, fromVersion}`：v1→v2 补齐战斗/world，v2→v3 补齐 inventory/life，v3→v4 补齐默认 `worldTime`（第 1 日 17:30、timeScale 0.8）、默认未接取任务与空 `npcs.talked`；随后统一清洗：HP 范围、去重限长击败 id、过滤非布尔 flags、pitch 夹取；背包经 `sanitizeInventory`；life 丢弃过期/未知耗尽节点并夹取灯油上限；worldTime day≥1 取整、minuteOfDay 取模规范、timeScale 夹取 0.05–10；quests 经 `sanitizeQuests` 修复非法阶段、断链后续任务、奖励标志与已完成夜巡巡查点；`npcs.talked` 仅保留已知 NPC ID 且计数非负取整。保存时 HP 最低写 1。
- 写入：自动存档（新游戏进入、信标激活、星门完成、营地肃清、每 20 s、暂停、返回标题、开始旅程、采集完成、制作完成、物品使用/装备/丢弃、休憩完成、任务接取/交付/奖励） + 手动存档；`persistGame` 开头强制 `syncQuestWorld(true)` 以防任务投影落后。
- 读取：启动时读取并校验后，hydrate 到 store（含 `inventory`、`life`、`worldTime`、`quests`、`npcs` 深拷贝），按装备派生属性并同步 `playerCombat.setMaxHp` 后 `setHp`，按 `worldTime` 重建天空/NPC 日程，恢复标题世界视觉、已击败敌人与资源节点耗尽态；点击继续时 `applySaveToGame` 恢复玩家位置/朝向、相机、体力、HP、击败列表、任务/时钟/NPC 对话计数并同步 HUD/舆图/背包/节点/任务追踪/NPC；损坏存档返回 `null`，标题安全回退为“开始新的旅程”。
- IndexedDB 不可用或超时（1.8 s）时回退 localStorage；标题“继续”按钮由缓存有效存档决定。

## 9. 输入、UI 与音频

- 输入模块把键盘/鼠标事件转为瞬态队列（跳跃、交互、暂停、视角增量、滚轮缩放、攻击/闪避、背包开关、F3）；`app.ts` 主键盘监听新增 `L` 打开任务札记、对话中 `E`/`Space`/`Enter` 逐句推进、overlay 栈顶层 `Esc` 优先关闭；所有面板打开时输入锁定、释放指针锁；`E` 队列在面板关闭瞬间清空避免误触采集/交谈。`clearTransient()` 清除攻击/闪避/交互队列，不清 F3。
- UI 不直接访问游戏对象，只通过 `UIHooks` 与 `app.ts` 通信；03-B 已有 `onToggleInventory/.../onStationClose`，03-C 新增 `onDialogueAdvance/onDialogueChoice/onToggleQuestLog/onQuestLogClose` 等 hooks 与 `showDialogue/updateDialogue/hideDialogue`、`showQuestLog/updateQuestLog/hideQuestLog`、`updateQuestTracker`、`updateWorldClock`、`showPrompt` 交谈提示；新增 `#world-clock`、`#quest-tracker`、`#btn-hud-quest-log`、`#dialogue-screen`、`#quest-log-screen` 等 DOM（`index.html`/`style.css`），配色沿用旧金/石青/墨绿，不使用科技蓝模板；图标为内联 SVG。
- 音频全部由 Web Audio 振荡器/滤波噪声/延迟节点合成，无外部音频文件；首次点击开始时 `resume()`；静音通过总增益与状态控制。战斗/生活音效沿用，03-C 新增夜晚环境音层随 `timeOfDay` 淡入。

## 10. 验证策略

| 层级 | 工具 | 当前状态 |
| --- | --- | --- |
| 静态检查 | ESLint | 已接入且通过 |
| 类型检查 | `tsc --noEmit` | 已接入且通过 |
| 单元测试 | Vitest | 142 个测试通过（14 文件；03-C 新增 71 项：worldTime 10 / timeOfDay 9 / overlay 5 / npcData 9 / dialogue 12 / quests 20 / save +6） |
| 生产构建 | Vite build | 通过（单 chunk 838.12 kB / gzip 230.36 kB） |
| 无头浏览器端到端 | Playwright Core + Edge | `phase03c-e2e` **73/73** 通过；历史回归 `phase03c-regression` **173/173** 通过；截图 + JSON 证据 `phase03c-smoke.json`、`phase03c-regression.json`（保留 03-B 及更早证据） |
| 有头性能采样 | Playwright Core + 可见 Edge 1920×1080 | `npm run perf` 通过；`phase03c-perf-headed.json`（6 阶段，含 worldSimulation 与 30 s 跨时段 longRun）；GPU timer/显存为 `null` |
| 远程 CI | GitHub Actions | 结论见 `TEST_REPORT.md` §7 |
| 部署验证 | GitHub Pages + 在线打开 | 未开始 |

`npm run verify` / `npm run ci` 是本地质量门；`npm run smoke` 为 Phase 03-C 无头功能浏览器门；`npm run regression` 为历史回归门；`npm run perf` 为有头性能采样门。任一失败不得声称 `VERIFIED`。

## 11. 技术风险与应对

| 风险 | 影响 | 应对 |
| --- | --- | --- |
| 内容与系统过度扩张 | 首发长期不可玩 | 以垂直切片为闸门；Phase 03 按 03-A/B/C/D 子阶段拆分，不扩图，先打通玩法闭环 |
| 程序化美术接近写实上限 | 不达质量目标 D | 03-A 已建立 GLB/DRACO/AnimationMixer 适配器与 PMREM 环境光；03-B 起按 `docs/GRAPHICS_PIPELINE_RESEARCH.md` P1–P4 接入原创/合规高品质资产并保留回退 |
| 单 chunk 838.12 kB（gzip 230.36 kB） | 首屏等待、内存 | 03-D 做代码拆分/按需初始化并复测冷启动；03-C 实测 `sceneLoadMs` 约 2.07 s（较 03-B 的 2.65 s 回落，仍需继续观察） |
| 昼夜/夜间照明与 NPC 让 Draw Calls 上升 | 帧率预算 | 有头 1080p 各阶段 221–240 fps、frame p95 4.3 ms；但 `idleOverview` calls 约 1180（新灯柱/石灯/NPC 与默认视角），列 03-D 用实例化/合批/剔除继续压降；longRun 30 s 跨夜→黎明→白昼 heap 20.1–33.1 MB 锯齿波动、无单调增长 |
| 场景静态路网/生活实体增加 Draw Calls | 帧率预算 | 03-B 已用 `bakeStaticGroup` 将节点/站点静态网格按材质/阴影分桶合并；有头 1080p 各阶段 217–240 fps、frame p95 4.3 ms；后续新增世界物件沿用合批/实例化 |
| 制作/采集/装备多入口引发重复结算或复制 | 破坏经济与存档 | 规则函数纯逻辑 + 单例进行中状态 + 完成时重验；单测覆盖重复点击/满包/缺料/异常存档，E2E 真实连点与刷新验证 |
| 敌人 AI 时序导致手感或测试不确定 | 体验与回归稳定性 | `resetAll` 重置全部 AI 计时；有头/无头实测；后续 03-B/03-C 复用状态机时补状态机单测 |
| 浏览器性能/内存限制 | 掉帧、崩溃 | 持续真实监控；1080p 60 FPS 预算与阈值见研究文档；长时 Heap 采样；实例化/LOD 列入优化 |
| GPU 帧时间/显存接口不可用 | 指标缺失 | 明确标记 `null` 与原因，不以估算替代；如需更底层 GPU 指标需系统级工具另立专项 |
| 无头测试与真实体验差异 | 自动化全绿但手感不佳 | 无头只做功能与回归；性能只用有头 `npm run perf`；手感/美术/乐趣仍以用户真实试玩反馈为准 |
| CI 环境无本机 Edge | 远程 CI 只能跑逻辑与构建 | CI 只跑 lint/typecheck/test/build；浏览器端到端与 perf 保留本地脚本 |
| 指针锁/Esc/鼠标右键浏览器差异 | 暂停/攻击体验不一致 | 已提供 J/K/F 键盘等价键位与拖拽回退；03-D/Phase 06 做跨浏览器矩阵 |
| GitHub 不可用/权限不足 | 无法保存或发布 | 本地 Git 始终完整；远程失败明确报告不伪装成功 |
