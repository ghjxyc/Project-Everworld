# Technical Architecture

- 状态：Phase 10（v1.3.0 / 存档 v6 / 三域整合 + 世界生命感；本地 CI、回归、性能与线上探针见 `PHASE_10_FINAL_REPORT.md`）— 下文 §1–§13 主体为 Phase 04-A 时期记录，最新增补见文末 §14 Phase 05–10 增补
- 更新时间：2026-12-30
- 产品约束：PC 浏览器优先、键鼠优先、TypeScript + Three.js + WebGL、单人优先预留联机扩展；静态托管优先兼容 GitHub Pages（`base: './'`）。

## 1. 技术选型（已验证）

| 领域 | 当前决策 | 状态 | 说明 |
| --- | --- | --- | --- |
| 语言 | TypeScript 6，`strict` | `VERIFIED` | `tsc --noEmit` 通过 |
| 构建 | Vite 8.4.6 | `VERIFIED` | 生产构建通过（约 1.1 s）；单 JS chunk 789.23 kB（gzip 214.36 kB），分包列入 03-D 优化 |
| 3D 渲染 | Three.js 0.188.0 + WebGL2 | `VERIFIED` | 无头与有头 Edge ANGLE D3D11 实测；`EffectComposer` + `RenderPass` + `UnrealBloomPass(0.34, 0.55, 0.68)` + `OutputPass`；ACES Filmic，曝光 1.06，sRGB 输出，`PCFShadowMap` 2048 阴影；PMREM 程序化暮色 `scene.environment`（强度 0.42） |
| 物理 | 自写 2D 圆/AABB 碰撞 + 地形高度场 + 联合可行走区域投影 | `VERIFIED` | `resolveCircleMovementInBounds(..., projectBounds)` 先解障再投影到「旧圆 ∪ 入口走廊 ∪ 湿地矩形」；统一水深 `waterDepthAt`（`WADE_START_DEPTH=0.06`、`SPRINT_MAX_DEPTH=0.35`、`MAX_WADE_DEPTH=0.88`）；连续减速 `WADE_SPEED_PENALTY=0.58`（参考深度 0.95）；两处湿地甲板与入口/残塔结构偏移；旧区碰撞/涉水阈值保持 |
| 状态 | `core/store.ts` 单一状态源 + 共享轻量 ECS | `VERIFIED` | `GameState{mode,progress,stats,settings,combat,world,inventory,life,proficiency,worldClock,wetland…}`；`wetland` 切片为 04-A 基础结构（`visited/loreRead/campCleared/captainDefeated/openedChests/dailyDrops`）；`app.ts` 经 `commitState` 提交并镜像 legacy 变量；共享 ECS：3 敌人 + 10 资源节点 + 2 生活站点 + NPC 等 |
| 战斗 | 纯逻辑公式 + 阶段机控制器 + 属性派生 | `VERIFIED` | `core/combat.ts`、`game/playerCombat.ts`；护符修正经 `deriveAttributes` 派生并同步 `setMaxHp`；`applyPlayerDamage` 用 `mitigateDamage(raw, attrs.defense)` 减伤后进入 `takeDamage` |
| 物品/生活 | 物品定义 + 事务式背包/制作 + 生活数据 | `VERIFIED` | `items.ts`（7 物品 / 6 配方，04-A 新增材料 `sunken-sand` 沉星砂）、`inventory.ts`（12 格背包、堆叠/转移/装备/原子制作/清洗）、`lifeData.ts`（10 节点 = 旧 7 + 湿地 `herb-4/ore-3/ore-4`、2 站点、重生/灯油常量） |
| 性能监控 | `core/perf.ts` + `scripts/perf-sample.mjs` | `VERIFIED` | 滚动窗口（≤600 帧）均值/P95、渲染统计、JS Heap 趋势、场景加载耗时；有头 1080p 采样见 `phase03b-perf-headed.json`（5 阶段，含 lifeSimulation）；GPU timer/显存不可得时为 `null` |
| 存档 | IndexedDB（主）+ localStorage（回退） | `VERIFIED` | `everworld-save` / store `saves` / key `slot-1`；**存档 v6**：新增 `wetland` 基础切片与 `sanitizeWetland`；`parseSaveGame` 接受 v1–v6；旧档 `gateCompleted` v1–v5 原 true 保留不降级，v6 当前档要求三座星门信标全激活；旧档坐标位于湿地保留并投影到联合可行走区域 |
| 音频 | Web Audio API 程序化合成 | `VERIFIED` | 新增采集开始/完成、制作、物品使用（药剂/灯油）、装备、休憩、操作拒绝音效 |
| UI | 原生 DOM/CSS + Canvas2D 小地图 | `VERIFIED` | 新增背包/装备面板（12 格、图标 SVG、详情、操作按钮、统计条、反馈）、工作台配方面板（材料/不足/进度/禁用态）、HUD 行囊计数与提灯倒计时、休憩闪光；全部沿用墨绿/石青/旧金令牌 |
| 单元测试 | Vitest 5.1.2 | `VERIFIED` | **19 files / 205 tests**（04-A 新增 `wetland.test.ts` 13、collision +1、progression 扩为 6、save 扩为 24、inventory 资源集合更新） |
| 浏览器端到端 | Playwright Core 1.66.1 + 本机 Edge | `VERIFIED` | `browser-phase04a-e2e.mjs` 26/26（1600×900）；`browser-phase04a-regression.mjs` 173/173（1440×900）；证据前缀 `phase04a-*` |
| 有头性能采样 | Playwright Core + 有头 Edge | `VERIFIED` | `npm run perf`：1920×1080、dpr 1、8 阶段（含湿地 9 s + 62 s 长跑）；idle 833 calls / 870,598 tris；GPU timer/显存 `null` |
| 静态检查 | ESLint 10 + typescript-eslint | `VERIFIED` | 0 错误 0 警告 |
| 自动化 | GitHub Actions | `VERIFIED` | `.github/workflows/ci.yml`：lint → typecheck → test → build；不依赖本机 Edge；04-A 合并推送后核验 |
| 托管 | GitHub Pages | `VERIFIED`（04-0） | `https://ghjxyc.github.io/Project-Everworld/` 已部署；04-A 新构建待 main 合并后自动更新并线上实测 |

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
- `resetSamples()` 由 QA `resetPerf()` 调用以隔离各采样阶段；Phase 03-D 起 `npm run perf`（`scripts/perf-phase03d.mjs <label>`）在**有头 GUI Edge** 1920×1080 运行 7 个阶段（idleOverview 5 s / exploration 6 s / combat 7 s / lifeSimulation 12 s / dayNightCycle 9 s / npcDialogue 10 s / longRun 62 s，31 s 处跳至第 2 日 04:40 覆盖黄昏→夜晚→黎明→白昼与 UI 开关），每阶段输出 `fps`、`frameMsAvg`、`frameMsP95`、`cpuFrameMsAvg/P95`、`renderMsAvg/P95`、`drawCalls`、`triangles`、`jsHeapMb`、`fpsConsistency{fps, impliedFpsFromAvgFrameMs, ratio}` 与 `idleRenderBreakdown` / `longRunTimeline` / `longRunHeapSummary`，写入 `docs/evidence/phase03d-perf-<label>.json` + 7 张截图；`scripts/probe-phase03d.mjs <label>` 是快速 Draw Calls 拆解探针；`scripts/perf-phase03c.mjs` 保留为历史脚本（`npm run perf:phase03c`）。无头 smoke 仅验证链路，历史 `phase03b-*` / `phase03c-*` 证据保持不覆盖。`npm run regression` 运行 `scripts/browser-phase03d-regression.mjs`（173 项，输出 `phase03d-reg-*`）。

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
- **生活场景程序化资产（03-B）与通用静态合批（03-D）**：`src/game/renderBatch.ts` 的 `bakeStaticGroup(root, { directOnly, exclude, minBucket })` 是通用静态刚体合批工具：按 `material.uuid + castShadow + receiveShadow + 顶点属性布局` 分桶，用 `BufferGeometryUtils.mergeGeometries` 合并相对 root 变换后的几何体，自动跳过透明 / `depthWrite=false` / 非 NormalBlending / 非 Standard|Basic 材质 / `renderOrder≠0` / 负行列式 / `userData.noBake` 子树 / 带子节点 Mesh / InstancedMesh / SkinnedMesh / morph，合并失败保留原 Mesh。接入位置：`structures.ts`（亭 / 桥 / 观星台塔身 / 5 石灯 / 3 信标底座散石 / 星门石构金饰；水晶、轨道环、浑天仪、门环节点、符文盘、光柱等动态件标 `userData.noBake`）、`npcSystem.ts`（各 NPC 头 / 双臂 / 双腿枢轴内合批 + 静态躯干件）、`enemySystem.ts`（躯干件、头、双肩、双腿）、`character.ts`（静态躯干件、头、帽子、上臂、前臂、大腿、小腿、收鞘剑柄、手持剑、提灯）；资源节点（03-B）与生活站点同样走静态合批，仅保留火焰、炭火、星徽、发光精灵等动画件独立。结果：默认 idle 视角 Draw Calls 1166→811、阴影投射体 339→204、网格 551→387、几何体 543→379、可见三角面 339,506 不变（见 `docs/PERFORMANCE.md`）。
- **后处理**：Bloom 参数经实测下调避免过曝；`renderer.info.autoReset=false` 以跨 pass 累加统计。
- **光照**：太阳平行光（2048 阴影）+ 半球环境光 + 轮廓光；信标/星门/提灯（`character.ts` 新增随身 `PointLight`）/工坊炭炉/驿火点光随状态变化；灯油增益将提灯点光强度/距离由 0.9/4.6 提升至 13.5/12.5（阻尼过渡），驿火在休憩时亮度 ×1.35。

## 7. 玩家、相机与碰撞

- 玩家胶囊以 2D 圆（半径 0.42）处理水平碰撞，高度由 `walkableHeightAt` 决定地面；上坡/台阶按 `STEP_HEIGHT=0.52` 平滑过渡，下坡按 `SNAP_DOWN=0.46` 吸附，超出则进入重力/跳跃。
- 移动方向由相机 yaw 旋转输入向量；碰撞解算 2 次迭代并夹紧世界半径；涉水按水深限速，超过 `MAX_WADE_DEPTH=0.88` 禁止继续深入。
- 体力：上限为派生属性 `maxStamina`（基础 100，探索熟练度每级 +2，沉稳词缀 +6；经 `syncEquipmentStats()` → `player.setMaxStamina()` 同步），疾行 17/s 消耗，停止后 12.5/s 恢复；耗尽进入 `exhausted`，需恢复阈值后解除。
- 相机：目标点在玩家 `+ (0, 1.48, 0) + right*0.56`，默认距离 4.35（2.8–6.4），pitch `[-0.2, 0.92]`（正值为相机升高俯视），yaw 右移减小；阻尼跟随；沿玩家→相机方向步进检测大型障碍并贴地抬高；`snap` 用于读档/传送后避免跨越。

## 8. 状态与存档（v5）

- `SaveGame`：`version: 5`、`savedAt`、`player{x,y,z,yaw}`、`camera{yaw,pitch}`、`progress{activatedBeacons,gateCompleted}`、`stats{playTime,distanceTraveled}`、`settings{soundEnabled}`、`combat{playerHp,maxHp,defeatedEnemies[],enemiesDefeated}`、`world{flags}`、`inventory{capacity,slots[{itemId,count}],equipment{weapon,charm}}`、`life{depletedNodes{nodeId:epochMs},lanternOilUntil,restCount,crafts,totalGathered}`、`worldTime{day,minuteOfDay,timeScale}`、`quests{ember,highland,night,flags,patrolSites}`、`npcs{talked{keeper,artisan,ranger}}`、`proficiency{tracks{exploration,combat,life}{xp,level},claimedEvents,daily{day,exploration,combat,life}}`。完整字段与清洗规则见 `docs/SAVE_SYSTEM.md`。
- `parseSaveGame(raw, now)` 接受 v1/v2/v3/v4/v5，其他版本/损坏结构返回 `null`；所有版本走**同一条** `parseCommon(raw, now)` 管线：基础字段校验 → 先 `sanitizeWorldTime` 得到当天 `day` → 各切片 `sanitize*` 补齐默认值并清洗（v1→v2 补 combat/world；v2→v3 补 inventory/life；v3→v4 补 worldTime/quests/npcs；v4→v5 补 proficiency 与双槽 equipment、确定性词缀物品定义）。`migrateSaveGame(raw)` 返回 `{save, fromVersion}`；`createSaveGame` 始终写出 v5。
- 清洗：HP 范围、击败 ID 去重限长、flags 仅布尔合法 key、pitch 夹取、位置夹取（x/z ∈ [-70,70]、y ∈ [-10,30]）；`sanitizeInventory` 拒绝未知物品、数量夹取堆叠上限、合并重复堆叠、装备槽位类型匹配校验；`sanitizeLife` 丢弃过期/未知节点并夹取重生与灯油时间戳；`sanitizeWorldTime` day≥1 取整、minuteOfDay 取模、timeScale 夹取；`sanitizeQuests` 修复非法阶段、断链后续任务、奖励标志与已完成夜巡巡查点；`sanitizeNpcs` 仅保留已知 NPC；`sanitizeProficiency(raw, day)` 对 XP 取整夹取 `[0, 1170]`、等级由 XP 重算、`claimedEvents` 过滤去重限 256、`daily` 计数夹取到上限，防原型链污染。
- 写入：自动存档（新游戏进入、信标激活、地标/任务/营地/击杀/采集/制作触发成长后的持久化点、星门完成、营地肃清、每 20 s、暂停、返回标题、开始旅程、采集完成、制作完成、物品使用/装备/丢弃/卸下、休憩完成、任务接取/交付/奖励） + 手动存档；`persistGame` 开头强制 `syncQuestWorld(true)` 以防任务投影落后。
- 读取：启动时读取并校验后，hydrate 到 store（含 `inventory`、`life`、`worldTime`、`quests`、`npcs`、`proficiency` 深拷贝）；`applySaveToGame` 顺序为先 `syncEquipmentStats()`（按基础 + 装备 + 熟练度派生 `maxHp` / `maxStamina`），再设置 `player.stamina = player.maxStamina`、`playerCombat.hp = clamp(save.combat.playerHp, 1, maxHp)`，然后恢复玩家位置/朝向、相机、击败列表、任务/时钟/NPC 对话计数并同步 HUD/舆图/背包/装备栏/体力/熟练度条/节点/任务追踪/NPC；损坏存档返回 `null`，标题安全回退为“开始新的旅程”。
- `storage.ts`：IndexedDB（`everworld-save` / `saves` / `slot-1`）为主，失败或超时（1.8 s）回退 `localStorage`（`everworld-save-slot-1`）；写入 IndexedDB 成功时同步写镜像；清除时两端同时删除。

## 9. 成长、装备与性能架构（Phase 03-D）

### 9.1 成长数据流（`src/game/proficiency.ts`）

- **模块定位**：`proficiency.ts` 为纯函数数据切片与配置表，与既有世界目标 `progression.ts`（信标/星门）并列职责分离；不建平行玩家属性系统。
- **配置表（全部集中在 `proficiency.ts`）**：`PROFICIENCY_LEVEL_THRESHOLDS = [0, 50, 120, 210, 320, 450, 600, 770, 960, 1170]`、`PROFICIENCY_MAX_LEVEL = 10`、`PROFICIENCY_MAX_XP = 1170`；一次性事件表 `PROFICIENCY_ONCE_EVENTS`（`gate:completed`、`camp:cleared`、`quest:ember`、`quest:highland`、`quest:night` 以及前缀规则 `beacon:` / `landmark:` / `enemy:`）；重复事件表（`gather` / `craft` / `combat:repeat-kill`）；每日上限 `{exploration: 30, combat: 48, life: 60}`；每级加成与里程碑表（探索 体力+2/移速+0.02，战斗 攻+1/生命+2，生活 生命+2、Lv.4/7/10 防御+1）与采集倍率函数 `getGatherDurationMultiplier(level)`。
- **核心 API**：`createInitialProficiency`、`cloneProficiency`、`awardProficiency(state, eventId, ...)`（纯函数，返回新状态 + 奖励结果；未知事件忽略；一次性事件记入 `claimedEvents` 幂等；重复事件受 `daily` 上限截断）、`sanitizeProficiency(raw, day)`、`getProficiencyViews(state)`（HUD 视图）、`getProficiencyModifiers(state)`（`Modifier[]` 供 `deriveAttributes`）。
- **事件钩子（`app.ts`，全部绑定真实事件）**：信标激活 → `beacon:<id>`；星门完成 → `gate:completed`；5 Hz `syncLandmarks()` 发现地标 → `landmark:<id>`；任务交付成功 → `quest:<id>`；营地肃清 → `camp:cleared`；敌人首次击败 → `enemy:<id>`、重复击败 → `combat:repeat-kill`；采集完成 → `gather`；制作完成 → `craft`。采集读条时长乘以 `getGatherDurationMultiplier(level)`。
- **统一派生**：`app.ts` 的 `getDerivedAttributes()` = `deriveAttributes(PLAYER_BASE_ATTRIBUTES, [...getEquipmentModifiers(inventory), ...getProficiencyModifiers(proficiency)])`；`syncEquipmentStats()` 是唯一同步点：刷新 `playerCombat.setMaxHp(attrs.maxHp, healDelta)`、`player.setMaxStamina(attrs.maxStamina, staminaDelta)` 并更新 HUD；升级 / 装备变化 / 读档均调用它。

### 9.2 装备数据流（`src/game/items.ts`、`inventory.ts`）

- `EquipmentSlot = 'weapon' | 'charm'`，`InventoryEquipment = Record<EquipmentSlot, string | null>`；`InventoryState{capacity, slots, equipment}`。
- 物品定义：`baseModifiers: Modifier[]` + `affixIds: AffixId[]`（装备类）；`AFFIX_DEFINITIONS`（`keen` 锋锐 / `vital` 生息 / `warding` 守御 / `steadfast` 沉稳 / `swift` 轻灵）；`getItemModifiers(itemId)` = 基础 + 词缀求和；`describeModifiers()` 生成 `statsLabel` 并由单测校验一致性。
- 装备函数：`equipFromSlot(inventory, slotIndex)`（校验物品类型与对应槽位，旧装备回包、满包拒绝）、`unequipSlot(inventory, slot)`、`sanitizeInventory(raw)`（类型-槽位匹配校验）、`describeEquipmentComparison(currentId, candidateId)`。
- 战斗链路：玩家攻击（`handlePlayerAttackHit` → `enemySystem.applyPlayerHit`）与敌人对玩家伤害（`mitigateDamage`）全部读取 `getDerivedAttributes()`，不存在旁路计算。

### 9.3 打包与性能架构

- `vite.config.ts`：`build.rolldownOptions.output.codeSplitting.groups = [{ name: 'three-vendor', test: /node_modules[\\/]three/ }]`（Vite 8 / Rolldown），将 Three.js 引擎与应用代码拆为两块可并行下载、独立缓存。
- 合批：见 §6「通用静态合批」；新增静态世界物件默认经 `bakeStaticGroup`，需独立动画/换材质/负缩放的部件通过 `userData.noBake = true` 或 `exclude` 排除。
- 性能证据：`docs/evidence/phase03d-perf-baseline.json`（旧构建基线）、`phase03d-perf-after.json`（优化后最终构建）、`phase03d-perf-after-run2.json`（同构建复跑，用于量化运行间噪声）；`docs/PERFORMANCE.md` 记录口径、逐项优化、对比表与未优化项。GPU 帧时间与显存恒为 `null`（接口不可得）；fps 同构建运行间波动 15–30%，不据此宣称帧率提升。

## 10. 输入、UI 与音频

- 输入模块把键盘/鼠标事件转为瞬态队列（跳跃、交互、暂停、视角增量、滚轮缩放、攻击/闪避、背包开关、F3）；`app.ts` 主键盘监听包含 `L` 打开任务札记、对话中 `E`/`Space`/`Enter` 逐句推进、overlay 栈顶层 `Esc` 优先关闭；所有面板打开时输入锁定、释放指针锁；`E` 队列在面板关闭瞬间清空避免误触采集/交谈。`clearTransient()` 清除攻击/闪避/交互队列，不清 F3。
- UI 不直接访问游戏对象，只通过 `UIHooks` 与 `app.ts` 通信；03-B/03-C 的 hooks 与面板保持，03-D 新增熟练度 HUD（`#proficiency-hud`、`.proficiency-row[data-track]`）、武器栏按钮 `#btn-weapon-slot`、物品详情词缀/对比/已装备状态、`#inventory-stats` 增加体力上限、升级 toast 与提示音；`showToast` 区分普通与 `good` 类反馈，E2E 扫描全部 `.toast.good`。
- 音频全部由 Web Audio 振荡器/滤波噪声/延迟节点合成，无外部音频文件；首次点击开始时 `resume()`；静音通过总增益与状态控制。战斗/生活/夜间环境音层沿用，03-D 增加熟练度升级提示音。

## 11. 验证策略

| 层级 | 工具 | 当前状态 |
| --- | --- | --- |
| 静态检查 | ESLint | 已接入且通过（0 错误） |
| 类型检查 | `tsc --noEmit` | 已接入且通过（0 错误） |
| 单元测试 | Vitest | **19 文件 / 205 测试**通过（04-A：新增 `wetland.test.ts` 13；collision +1；progression 扩为 6；save 扩为 24；inventory 资源集合含 `sunken-sand`） |
| 生产构建 | Vite build | 通过（2 JS chunk：`three-vendor` 594.90 kB + 应用 284.94 kB；CSS 34.69 kB） |
| 无头浏览器端到端 | Playwright Core + Edge | `scripts/browser-phase04a-e2e.mjs` **26/26** 通过（1600×900）；`scripts/browser-phase04a-regression.mjs` **173/173** 通过（1440×900）；证据 `docs/evidence/phase04a-e2e.json`、`phase04a-regression.json` 与 13 + 43 张截图（保留 03-D 及更早证据） |
| 有头性能采样 | Playwright Core + 可见 Edge 1920×1080 | `scripts/perf-phase04a.mjs` 通过；`phase04a-perf-after.json`（8 阶段含湿地 9 s + 62 s 长跑）；idle 833 calls / 870,598 tris、wetland 216 / 338,266、Heap +5.64 MB 观察；GPU timer/显存为 `null` |
| 远程 CI | GitHub Actions | 04-A 合并推送后核验，见 `PHASE_04A_REPORT.md` §8 |
| 部署验证 | GitHub Pages + 在线打开 | 04-0 已部署；04-A 新构建待 main 合并后自动更新，用 `pages-phase04a-live-probe.mjs` 实测标题/进入/快照 `phase04a-wetland`/schema 6 |

`npm run verify` / `npm run ci` 是本地质量门；`npm run smoke` 为 Phase 04-A 无头功能浏览器门；`npm run regression` 为历史回归门；`npm run perf` 为有头性能采样门。任一失败不得声称 `VERIFIED`。历史 `smoke:phase03d`/`regression:phase03d`/`perf:phase03d` 保留但不再作为当前门禁。

## 12. 技术风险与应对

| 风险 | 影响 | 应对 |
| --- | --- | --- |
| 内容与系统过度扩张 | 首发长期不可玩 | 以垂直切片为闸门；Phase 03 按 03-A/B/C/D 子阶段拆分，不扩图，先打通玩法闭环；Phase 04 建议先做单个小区域验证扩展管线 |
| 程序化美术接近写实上限 | 不达质量目标 D | 03-A 已建立 GLB/DRACO/AnimationMixer 适配器与 PMREM 环境光；按 `docs/GRAPHICS_PIPELINE_RESEARCH.md` P1–P4 接入原创/合规高品质资产并保留回退 |
| JS 首屏加载 | 首屏等待 | 已拆 vendor/app 两块；`sceneLoadMs` 约 3.7–4.1 s（着色器编译与合成器首帧为主），Phase 04 候选做分段计时/进度条/延后初始化/画质档位 |
| 帧率测量噪声 | 无法证明帧时间收益 | 同构建运行间 fps 波动 15–30%（240 Hz vsync 量化 + 外负载）；以确定性结构指标（Draw Calls 1166→811、阴影投射体 339→204、三角面不变）为证据，不虚报帧率；后续固定电源多轮取中位数 |
| 成长/装备数值破坏战斗平衡 | 玩法失衡 | 全部数值集中配置表；单测 + E2E 真实伤害采样（非暴击下限对比）；数值保守起步，待人工试玩调参 |
| 成长奖励被重复领取 | 存档/数值被刷 | 稳定事件 ID 一次性 `claimedEvents` 幂等 + 重复事件每日上限 + 纯函数 `awardProficiency` + `sanitizeProficiency` 清洗 |
| 装备显示与伤害不一致 | 玩家不信任 | 所有加成经 `getDerivedAttributes()` 单一链路进入玩家攻击/敌伤/面板；E2E 真实 `J` 轻击 HP 降幅验证 |
| 存档迁移破坏旧档 | 玩家存档丢失 | v1–v5 共用 `parseCommon + sanitize*` 管线；单测 21 项 + E2E 注入 v1/v3/v4 迁移、篡改 v5 清洗、损坏拒绝 |
| 合批破坏动画/画面 | 动态部件错位 | 合批跳过带子节点/透明/特殊材质/负行列式；动态件 `noBake`；`renderBatch.test.ts` 4 项；截图对比一致性 |
| 浏览器性能/内存限制 | 掉帧、崩溃 | 持续真实监控；62 s 长跑 Heap 锯齿无增长；后续延长至 ≥3 分钟并带真实低端设备 |
| GPU 帧时间/显存接口不可用 | 指标缺失 | 明确标记 `null` 与原因，不以估算替代 |
| 无头测试与真实体验差异 | 自动化全绿但手感不佳 | 无头只做功能与回归；性能只用有头 `npm run perf`；手感/美术/乐趣仍以用户真实试玩反馈为准（KI-27） |
| CI 环境无本机 Edge | 远程 CI 只能跑逻辑与构建 | CI 只跑 lint/typecheck/test/build；浏览器端到端与 perf 保留本地脚本 |
| 指针锁/Esc/鼠标右键浏览器差异 | 暂停/攻击体验不一致 | 已提供 J/K/F 键盘等价键位与拖拽回退；Phase 04/06 做跨浏览器矩阵 |
| GitHub 不可用/权限不足 | 无法保存或发布 | 本地 Git 始终完整；远程失败明确报告不伪装成功 |

## 13. Phase 04-A 架构变更（沉星渡湿地）

### 13.1 地形、统一水深与联合可行走区域

- `config.ts`：`WETLAND_BOUNDS`（x∈[-48,48]、z∈[64,120]）、入口走廊（x∈[-13,13]、z∈[52,80]）、`WETLAND_SPOTS`（entry/pool/ferry/stele/lamp/log/reeds/camp/tower/towerBeacon/westPool）、`WETLAND_DECKS`（古渡口栈桥 deckY 1.32、芦苇栈道 deckY 0.42）与 6 条湿地路径。
- `terrain.ts` 为纯函数：`wetlandMaskAt/wetlandHeightAt` 生成浅水潭、7 个深水坑与 POI/采集台地；`walkableHeightAt` 合并地形、甲板与结构偏移；`waterDepthAt(x,z)` 统一为 `WATER_LEVEL - walkableHeightAt`（甲板/干地为 0）；`isDeepWater`、`waterSpeedMultiplier`、`isInPlayableRegion`/`clampToPlayableRegion` 供玩家、碰撞、测试、舆图共用；阈值 `WADE_START_DEPTH=0.06`、`SPRINT_MAX_DEPTH=0.35`、`MAX_WADE_DEPTH=0.88`、`WADE_SPEED_DEPTH_REF=0.95`、`WADE_SPEED_PENALTY=0.58`。
- `core/collision.ts`：`resolveCircleMovementInBounds(x,z,dx,dz,radius,colliders,projectBounds)` 在原圆-AABB 滑移后执行边界投影，旧 `resolveCircleMovement` 行为保持；`player.ts` 以 `clampToPlayableRegion` 作为 projector，涉水减速/禁冲刺/深水阻挡全部读取统一 `waterDepthAt`。
- 地形网格由旧尺寸扩为 176×216（184×226 段），远山环南移；旧区高度函数与旧路径/碰撞不回归。

### 13.2 世界表现、建筑与植被

- `sky.ts`：抽出水面片元 shader；湿地新增 `sunken-wetland-water` 独立半透明网格，与镜池共享时间/颜色/太阳方向 uniform 与波光，边缘按湿地遮罩渐隐。
- `structures.ts`：`createWetlandStructures(scene, colliders)` 构建入口石阶/矮墙/半塌牌坊、古渡口石铺/栈桥/断板/搁浅沉船/石碑/旧灯柱/半截航簿、芦苇荡栈道、沉星营地棚屋/火塘/箱桶/晾架/残旗杆、落星台空心残塔（16 列石块留西门、可进入、塔内铭牌与日志讲台、外部落石）与西侧苇塘木桩，统一挂 root 后一次 `bakeStaticGroup` 成 `wetland-structures` 9 个合并网格；碰撞体加入共享列表。星门视觉只对 `GATE_BEACON_IDS` 三座生效。
- `nature.ts`：`wetland-reeds` 680 簇 InstancedMesh（合并几何约 44 三角形/簇：3 开口 4 边茎 + 2 开口穗 + 2 交叉平面叶）与 `wetland-sedge` 3600 簇；原镜池芦苇与旧区植被保持。

### 13.3 星门/第四信标与存档 v6

- `progression.ts`：`GATE_BEACONS` 固定 `grove/pool/ridge`；`getActivatedBeaconCount`、`areAllBeaconsActivated`、`getObjective`、`getNearestUnactivatedBeacon` 全部仅按三座星门计算；`beacon:wetland` 可激活、独立 toast，不改变星门目标/完成。
- `save.ts`：`SAVE_VERSION=6`；`SaveWetland{visited,loreRead,campCleared,captainDefeated,openedChests,dailyDrops}` + `createInitialWetland` + `sanitizeWetland`（未知 lore/chest 丢弃、布尔回落、跨日 dailyDrops 重置）；`parseSaveGame` 接受 v1–v6；v1–v5 原 `gateCompleted:true` 保留不降级，v6 当前档要求三座星门全激活；player 坐标先夹取 x∈[-74,74]、z∈[-70,122] 再 `clampToPlayableRegion`（保留旧档位于湿地的坐标）。
- `state.ts` / `app.ts`：`wetland` 切片进入状态与持久化；首次进入湿地边界写 `visited=true`；快照版本 `phase04a-wetland`、`schemaVersion=6`；HUD 目标/星门完成/最近信标使用三座星门口径。
- 舆图 `minimap.ts`：世界中心 (0,26)、`MAP_RADIUS_WORLD=122`；水深着色调用 `waterDepthAt/MAX_WADE_DEPTH`（浅滩青蓝→深水暗蓝灰）；导出 `isMinimapRevealed/classifyMinimapWater/sampleMinimapColor` 纯函数供单测；新增 ferry/tower/camp/entry 地标与两处甲板，外圈新增目标方向小箭头。

### 13.4 阶段边界与未实施

- 04-B（未实施）：湿地敌人变体与掉落、沉星砂强化 0–3、渡灯坠唯一制作/装备、熟练度里程碑奖励。
- 04-C（未实施）：NPC 分支对话、2 条日常委托、5 处环境叙事交互。
- 测试/性能结论与遗留项见 `TEST_REPORT.md`、`docs/PERFORMANCE.md` §8、`KNOWN_ISSUES.md` KI-27~31。
---

## 14. Phase 05–10 架构增补（v1.3.0，2026-12-30）

- **正式基线**：v1.3.0；存档 `SAVE_VERSION = 6`（v1–v6 迁移保留）；快照 `version` 保持 `phase08-visual`（历史回归断言兼容）；8 个原创 GLB + 程序化 fallback；三片连续区域（星岚驿、沉星渡湿地、霜垣盐原）。
- **资源生命周期**：`resourceLifecycle.ts`（`ResourceScope` 独占/共享租约/父子级联/幂等释放、`PinnedLruCache` pin 保护/LRU 淘汰）；`assetPipeline.ts` 缓存 8 项 / 2.30 MB（上限 16 项 / 24 MiB）。霜垣 `frostveil-region` 独占 77 项，离开区域卸载归 0；Phase 10 持续验证 90 轮往返无增长。
- **画质档**：`qualityProfiles.ts` high / standard / low（像素比、far、阴影、bloom、fog、vegetationScale、lodBias）；Phase 10-C 将 `vegetationScale` 接入湿地生态预算（萤火/涟漪）与霜垣粒子 `setDrawRange`，仅影响表现不影响任务/进度/时间。
- **渲染与场景**：Three.js r188 + WebGL2 + EffectComposer/Bloom；`world.ts`/`terrain.ts` 176×356 m 三域地形；`nature.ts` 湿地植被/芦苇风摆/夜间萤火/涟漪；`frostveil.ts` 流式霜垣区域、GLB 晶盐/拱门、确定性风与盐尘/寒流、三镜谜题与支线构件；`sky.ts`/`timeOfDay.ts` 昼夜与雾；天气视觉倍率（曝光/泛光/雾）在 `app.ts` 约 7 Hz 刷新。
- **玩法系统**：`player.ts`/`playerCombat.ts`/`character.ts`（第三人称越肩、疾行/翻滚/轻重击）、`enemySystem.ts`（敌人变体、精英、投射物共享几何/贴图 + 每次新建并 dispose 的 SpriteMaterial）、`npcSystem.ts`（日程/对话/任务 + Phase 10 手势/招呼/天气姿态/只读 `getLivelinessState`）、`interactables.ts` + `app.ts#findInteractionTarget`（休息点权重 0.68、工作台 0.9 修复 KI-45）、`lifeData.ts`/`inventory.ts`/`quests.ts`/`frostveilData.ts` 等。
- **UI / Toast**：原生 DOM/CSS + Canvas2D 小地图；Phase 10-B `ui.ts` 统一 Toast 调度（可见 3 / 队列 12 / 去重 / 优先级 0–3 / 抢占 / 分级时长 / 区域与重置清理），10-D 将手动存档确认提升至优先级 3；新增调试/探针接口 `debugToast/getToastState/debugClearToasts`、`getLivelinessDebug`。
- **音频**：`audio.ts` 纯 WebAudio 程序化合成，Phase 10-C 复用既有 wind/rustle/pad/shimmer 节点按生境/天气/与听风脊距离偏置，无外部音频文件。
- **存档**：IndexedDB（主）+ localStorage（回退），`parseSaveGame` 接受 v1–v6；Phase 09 `SaveFrostveil` additive 字段；Phase 10 未新增字段。`saveNow → reload → continue` 幂等由整合脚本与 Phase 06 回归覆盖。
- **自动化体系**：Vitest 34 文件/329 项；无头 E2E：`phase10-e2e`（12）、`browser-phase09-e2e`（30）、`browser-phase08-e2e`（16）、`browser-phase08c-fallback`、`browser-phase07d-e2e`（9）、`browser-phase06-regression`（173）、`integration-phase10d`（7）；有头/专项：`experience-phase10a`（18/19）、`liveliness-phase10c`（10/10）、`perf-phase10d`（15 阶段 1080p）、`boot-phase10d`（冷启动 3 次）、`pages-phase10-live-probe`；长跑 `resources-phase10d`（318.52 s / 112 检查点）。
- **最新报告**：`PHASE_10_FINAL_REPORT.md`、`PHASE_10_D_REPORT.md`、`PHASE_10_PERFORMANCE_REPORT.md`、`PHASE_10_PLAYTEST_STATUS.md`、`PHASE_10_COMPATIBILITY_REPORT.md`、`PHASE_10_RELEASE_CHECKLIST.md`、`KNOWN_ISSUES.md`、`TEST_REPORT.md`、`docs/PERFORMANCE.md` §0-H。
