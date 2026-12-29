# Changelog

## [0.5.0-phase03c] — 2026-12-29

### Added

- **世界时间核心与存档 v4（C1）**：`src/game/worldTime.ts` 纯时钟（`day/minuteOfDay/timeScale`，默认 0.8 游戏分/现实秒、范围 0.05–10，1 游戏日=30 现实分；起始第 1 日 17:30 黄昏；时段 dawn 05:00–07:00 / day 07:00–17:00 / dusk 17:00–19:30 / night 19:30–05:00）；`advanceWorldClockTick` 仅在 `mode==='playing' && overlays.size()===0` 推进；休息完成固定推进 120 游戏分钟；HUD `#world-clock`；QA `setWorldTime/setTimeScale/advanceGameMinutes`；`SAVE_VERSION=4`，新增 `worldTime/quests/npcs` 切片与 v1/v2/v3→v4 迁移清洗；`tests/worldTime.test.ts` 10 项。
- **昼夜环境与夜间表现（C2）**：`src/game/timeOfDay.ts` 连续调色纯函数（17:30 精确等于 03-B 既有暮色配方）；`sky.ts` 动态太阳/天空/云/雾/水色/星点/浮尘；`structures.ts` 按 `nightFactor` 点亮灯柱、石灯 PointLight 与亭灯，消除每帧 `new Color` 分配；`audio.ts` 夜间环境音层；`app.ts` 约 7 Hz 采样驱动曝光/Bloom/环境；`tests/timeOfDay.test.ts` 9 项。
- **统一 Overlay 栈、NPC 与对话（C3）**：`src/game/overlay.ts` 互斥栈（open/嵌套 push/LIFO/top/size/close）；`npcData.ts` 3 位 NPC（岑岚 keeper 守望者、闻砚 artisan 工坊匠人、云朔 ranger 夜巡旅人）四时段锚点/往返巡逻日程与确定性插值；`npcSystem.ts` 程序化人形、共享 ECS（`transform/npc/schedule`）、动态圆形碰撞、夜间提灯；`dialogues.ts` 数据驱动对话树/状态机/动态条件选项与接取/交付动作；`npcs.talked` 持久化；HUD `#quest-tracker`、`#btn-hud-quest-log`、`#dialogue-screen`、`#quest-log-screen` 及墨绿—石青—旧金样式；`tests/overlay.test.ts` 5 项、`tests/npcData.test.ts` 9 项、`tests/dialogue.test.ts` 12 项。
- **任务链与世界模拟（C4）**：`src/game/quests.ts` 纯任务状态机：`ember` 驿火重燃（采集 2 草 + 沉霜木 1 的合成链→交付 1 瓶灯油并扣除→基础恢复药剂 ×2）、`highland` 高地驱扰（真实肃清星风营地→复命→灯油 ×1 + 药剂 ×1）、`night` 夜巡星岚（入夜+使用灯油点灯→巡查星道中段/东林口/镜池岔口→复命→药剂 ×1 + 灯油 ×1）；前置解锁 ember→highland→night；HUD 追踪、`L` 任务札记；5 Hz `syncQuestWorld()` 投影背包/阶段/提灯/位置/营地并在 `persistGame` 前强制同步；`enemySystem.isCampCleared()`；接取/交付/奖励原子幂等、满包交付整单拒绝并回滚对话；`tests/quests.test.ts` 20 项；`tests/save.test.ts` 扩至 16 项。
- **系统修复与整合**：`handlePlayerAttackHit` 改用 `getDerivedAttributes()`（关闭 KI-18）；共享 ECS 扩至 15 实体（3 敌 + 7 节点 + 2 站点 + 3 NPC）；完成夜巡后 `sanitizeQuests` 强制 `patrolSites` 全 true；`executeDialogueAction` 返回成功/失败并重建对话树，失败不显示虚假感谢节点。
- **QA API 与测试证据**：快照版本 `phase03c-world-simulation`，新增 `worldTime/environment/npcs/dialogue/quests/overlayTop` 等切片与 `teleportToNpc/setWorldTime/setTimeScale/advanceGameMinutes`；新增 `scripts/browser-phase03c-e2e.mjs`（73 项）、`scripts/browser-phase03c-regression.mjs`（173 项，输出 `phase03c-reg-*`/`phase03c-reg-legacy-*` 不覆盖旧证据）、`scripts/perf-phase03c.mjs`（6 阶段有头 1080p）；`package.json` 版本 `0.5.0`，`npm run smoke` 指向 03-C E2E、`npm run regression` 历史回归、`npm run perf` 指向 03-C 采样（保留 `smoke:phase03b`/`perf:phase03b`）。
- **证据归档**：`docs/evidence/phase03c-smoke.json`、`phase03c-regression.json`、`phase03c-perf-headed.json`；`phase03c-*.png`（E2E 18 张 + 回归 43 张 + 有头 6 张 = 67 张）。旧 `phase03b-*`/`phase03a-*`/`phase02-*`/`phase01-*` 零修改。

### Verified

- `npm run ci`：ESLint 0 错误；`tsc --noEmit` 0；Vitest **14 文件 / 142 测试**通过（较 03-B +71）；Vite build 成功（58 modules，JS 838.12 kB / gzip 230.36 kB，CSS 33.49 kB，仅 >500 kB 提示）。
- `npm run smoke`（Phase 03-C E2E，无头 Edge 159、1440×900）：**73/73** 通过，控制台错误 0；真实键鼠/DOM 覆盖完整任务链、对话互斥、采集/制作/战斗/休息/夜巡联动、满包交付拒绝与回滚、双击防重、刷新恢复、v3→v4 迁移、篡改清洗、损坏存档拒绝。
- `npm run regression`：**173/173** 通过，控制台错误 0；Phase 02/03-A/03-B 全量回归保持；历史证据未覆盖。
- `npm run perf`（有头 Edge 159、1920×1080、dpr 1，约 81 s）：6 阶段 idle/exploration/combat/lifeSimulation/worldSimulation/longRun(30 s 跨夜→黎明→白昼)；帧率 226.6 / 235.3 / 220.9 / 224.3 / 229.7 / 240.0 fps；帧间隔均值 4.17–5.06 ms、p95 4.3 ms（idle 首测 8.3 ms）；CPU JS 均值 1.44–3.74 ms；calls 1180（idle）/400–657；三角面 404,228–763,140；`sceneLoadMs=2144.5 ms`；longRun Heap 20.1–33.13 MB 锯齿、无单调增长；GPU 帧时间 `null`（`gpuTimerSupported=false`）、GPU 显存 `null`（WebGL 不可靠）并注明。

### Fixed

- 完成夜巡后 `sanitizeQuests` 会把 `patrolSites` 洗回 false → 已完成 `night` 强制三处为 true，补单测与 E2E 断言。
- 满包交付失败仍显示感谢节点 → `executeDialogueAction` 返回 boolean，失败时以新状态重建对话树回到起点；E2E 验证任务未推进、材料未扣、奖励未发且无虚假感谢。
- E2E 持久化前满包采集超时 → 脚本真实打开背包丢弃 1 个护符腾格再采集；刷新耗尽节点断言改为“新鲜节点时间戳精确恢复、其余为存档子集、过期节点正常重生”。
- 回归脚本 20 张生活截图仍写 `phase03b-*.png` 有覆盖旧证据风险 → 改名 `phase03c-reg-legacy-*.png` 并重跑 173/173；git 校验 `phase03b-*` 无差异。
- 修复 C3 碰撞导入路径 `../core/collision`、残留 `closeCurrentOverlay`/重复函数、对话测试最后一行选项。

### Not Included

- 天气/季节、关系/声望/经济/商店、任务失败分支、随机事件（Phase 03-D 或后续）。
- 成长曲线/熟练度、完整装备词缀、最终性能优化（默认视角 Draw Calls 压降、单 chunk 拆分、sceneLoad 进一步降低）——Phase 03-D。
- 真实 GLB/PBR 高模与骨骼动画资产替换（管线与调研就绪）；扩图/城市/地下城（Phase 04）；移动端/触控、联机、GitHub Pages 部署。

## [0.4.0-phase03b] — 2026-12-29

### Added

- **物品与背包（模块 A）**：`src/game/items.ts`（6 件物品：星辉草、星铁矿石、沉霜木、基础恢复药剂、灯油、基础护符，含 ID/名称/描述/图标/分类/堆叠上限/基础数量/可使用/可装备/用途；3 张统一配方定义）；`src/game/inventory.ts`（12 格背包、堆叠合并/截断、增删/丢弃/消耗、护符栏装备/卸下、`checkCraft`/`craftItem` 原子制作、`sanitizeInventory` 清洗）；可操作背包 UI（`B` 开关、`Esc` 关闭、12 格网格、SVG 图标、选中详情、使用/装备/丢弃按钮、属性统计条、装备栏与操作反馈）。
- **采集系统（模块 B）**：`src/game/lifeData.ts`（3 类 7 节点：星辉草 ×3 / 星铁矿 ×2 / 沉霜木 ×2，产量 2、采集 1.05–1.55 s、重生 14–20 s；工坊与休憩处站点配置）；`src/game/resourceNodes.ts`（节点程序化模型、光环、耗尽/重生过渡、摇动、交互提示、采集通道、完成浮字/音效/自动存档、共享 ECS 实体与碰撞）；防连点/中断/刷新绕过/复制。
- **星岚工坊与制作（模块 C）**：`src/game/lifeStations.ts` 工作台场景（棚架/工具/炭炉/玻璃瓶/光源动画）；三张配方 `recipe-healing-potion`（2 草 + 1 矿 → 1，0.52 s）、`recipe-lamp-oil`（2 草 + 1 木 → 1，0.48 s）、`recipe-ward-charm`（2 矿 + 2 木 + 1 灯油 → 1，0.70 s）；配方面板展示材料/缺少提示/满包提示/进度条，制作中单例锁定、完成时原子扣料并生成。
- **物品使用与战斗联动（模块 D）**：恢复药剂 +45 生命（满血拒绝不消耗）；灯油 90 s 提灯强化（随身 `PointLight` 0.9/4.6 → 13.5/12.5、HUD 倒计时、燃烧中拒绝再用）；基础护符防御 +3/生命上限 +10，经 `deriveAttributes` 派生并 `playerCombat.setMaxHp` 同步，敌方伤害 `mitigateDamage` 实际减伤（单次近战 9→8）。
- **休息与生活循环（模块 E）**：`lifeStations.ts` 驿火休憩处（营火/三脚架/长凳/柴堆/灯笼/动态火光）；`E` 进入 1.25 s 休憩通道，完成恢复全部生命与体力、`restCount+1`、闪光/音效/toast 与自动存档；为 03-C 世界时间保留 `life.restCount` 与 `save.life` 挂点。
- **存档 v3 与迁移（模块 F）**：`SaveGame.version=3`，新增 `inventory` 与 `life{depletedNodes,lanternOilUntil,restCount,crafts,totalGathered}`；v1/v2→v3 自动迁移、背包/生活字段清洗与夹取、损坏存档安全回退；`tests/save.test.ts` 扩至 10 项。
- **场景与表现**：节点/站点静态子网格 `bakeStaticGroup` 按材质+阴影分桶合并；角色新增 `gather/craft/rest` 姿态与提灯 `PointLight`；工坊/驿火动态火光与暖光；背包/工作台 UI 新增约 600 行墨绿—石青—旧金样式（未使用科技蓝模板）；新增采集/制作/使用/装备/休憩/拒绝 7 组 Web Audio 音效。
- **QA API 与测试**：快照版本 `phase03b-inventory-life`，新增 `attributes/inventory/life/ui/world` 切片与 `teleportToNode/teleportToStation/resetResources/grantItem`；新增 `tests/inventory.test.ts`（24）、`tests/save.test.ts`（+4）、`tests/playerCombat.test.ts`（+2）。
- **测试与证据**：`scripts/browser-smoke.mjs` 扩展至 **173 项**（历史回归 + 45 项 03-B），输出 `docs/evidence/phase03b-smoke.json` 与 43 张截图（23 张回归重命名 `phase03b-reg-*`，不覆盖旧证据）；`scripts/perf-sample.mjs` 扩展至 5 阶段并输出 `docs/evidence/phase03b-perf-headed.json` + 5 张有头 1080p 截图。

### Verified

- `npm run ci`：ESLint 0 错误；`tsc --noEmit` 0；Vitest **8 文件 / 71 测试**通过；Vite build 成功（51 modules，JS 789.23 kB / gzip 214.36 kB，CSS 28.95 kB，仅 >500 kB 提示）。
- `npm run smoke`：无头 Edge 159、1440×900，**173/173** 通过，控制台错误 0；覆盖背包开关/选择/使用/装备/卸下/丢弃、三类 7 节点采集与重生、中断与连点防护、缺料/满包/重复制作、药剂/灯油/护符效果、休息点恢复与自动保存、v3 刷新恢复、v2→v3 迁移、损坏存档回退、满包装备往返、攻击/死亡冲突、战斗减伤对比。
- `npm run perf`：有头 Edge 159、1920×1080、dpr 1，约 65 s；场景加载 2645.7 ms（较 03-A 1825 ms 增加约 821 ms，已列优化）；idle/exploration/combat/lifeSimulation/longRun 帧率 233.0 / 239.8 / 221.9 / 217.3 / 240.0 fps，帧间隔 p95 4.3 ms，CPU JS p95 2.2–3.7 ms，calls 394–632，三角面 40.3–42.3 万；24 s 长跑 Heap 首 30.62 → 末 19.12 MB（Δ −11.5 MB，无单调增长）；GPU 帧时间 `null`（扩展未暴露）、GPU 显存 `null`（WebGL 不可靠）并注明。
- 证据人工复核：`phase03b-inventory-equipped.png`、`phase03b-headed-life.png`、`phase03b-perf-1080p.png` 等界面布局、文字可读性与风格统一；48 张 `phase03b-*.png` 均已生成。

### Fixed

- 新增节点/站点导致起始场景 Draw Calls 1318 → `bakeStaticGroup` 静态合并后同视角 1046，有头保持 217–240 fps。
- 冒烟脚本配方 id 误用（`healing-potion` → `recipe-healing-potion`）修正；03-A 敌人首击采样改按首次 HP 下降取单次伤害快照（9 vs 8）。
- 收尾类型问题：移除未使用 `ITEM_DEFINITIONS`/`missing`，`spawnDamageAt` 支持 `'gain'`，通道进度空值收窄。

### Not Included

- 完整昼夜/天气、NPC 对话、任务链、经济/商店、装备词缀/随机属性、种植/烹饪（Phase 03-C/D 或以后）。
- 真实 GLB/PBR 高模与骨骼动画资产替换（仍为统一风格程序化样板 + 烘焙合并；管线与调研就绪）。
- 大型城市、多生态区域、地下城、完整任务线（Phase 04）；联机、移动端、GitHub Pages 部署（后续）。

## [0.3.0-phase03a] — 2026-12-29

### Added

- **长期开发规范**（用户确认写入 `GAME_DESIGN_DOCUMENT.md` §6、`DEVELOPMENT_RULES.md` §5.1–5.2、README）：Phase 03 拆分为 03-A 角色/动画/战斗基础、03-B 背包/采集/制作与生活模拟、03-C NPC/任务/昼夜与世界模拟、03-D 系统整合/成长/存档与性能优化；统一状态/ECS/属性战斗/物品/任务/时间/版本存档架构；程序化到高品质资产过渡；持续真实性能监控（1080p 60 FPS 目标，禁止无头 rAF 估算冒充实机）。
- **核心架构模块**：`src/core/store.ts`（同步不可变 store）、`src/core/ecs.ts`（轻量 EcsWorld）、`src/core/combat.ts`（属性/修正/减伤/暴击/攻击弧纯函数与玩家招式表）、`src/core/perf.ts`（PerformanceMonitor：帧/CPU/render 均值与 P95、draw calls/三角面/点/几何/纹理、JS Heap 趋势、可选 GPU timer、GPU 显存显式 null、场景加载耗时、resetSamples 分阶段隔离）、`src/game/state.ts`（GameState 与 store 工厂）。
- **玩家战斗与动画**：`src/game/playerCombat.ts`（三连轻击 `light-1/2/3`、重击 `heavy`、翻滚无敌帧与位移、软锁定、受击硬直与保护、死亡/复活）；`src/game/character.ts` 重写为分段骨架 + PBR 材质 + 斗笠/肩甲/膝甲/围巾/灯笼/挎包/剑鞘/右手绘制剑/挥砍残影 `bladeTrail`，新增 attack0–2/heavy/dodge/hurt/dead 动作与披风风摆；`player.ts` 强制位移/速度覆盖/体力消耗。
- **敌人营地（星风营地）**：`src/game/enemySystem.ts` — ECS 驱动的 2 名苔铠游荡者（近战）+ 1 名星辉哨兵（远程蓄力投射物），AI 状态 idle/patrol/alert/chase/windup/recover/stagger/return/dead；弧形命中结算（轻击最多 2、重击最多 3 目标）；营地道具符文石/立石/破旗/篝火/木箱加入碰撞（碰撞体 127 → 136）；全灭触发营地肃清状态并写入 `world.flags.campCleared`。
- **战斗输入与反馈**：J/鼠标左键轻击、K/鼠标右键重击、F 翻滚、F3 性能面板；血条与低血警示、敌人血条/名称/状态、浮动伤害数字（普通/暴击/受击/闪避/击破）、体力不足节流提示、8 组新增 Web Audio 战斗音效。
- **存档 v2 与迁移**：`save.ts` 增加 `combat{playerHp,maxHp,defeatedEnemies,enemiesDefeated}`、`world{flags}`，`settings.soundEnabled`；新增 `migrateSaveGame(raw)` 支持 v1→v2 并清洗字段；`tests/save.test.ts` 扩展至 6 项。
- **环境与资产管线预备**：`src/game/environment.ts` 用 `PMREMGenerator` 烘焙程序化暮色环境贴图（`scene.environment`，强度 0.42）；`src/game/assetPipeline.ts`（`ASSET_MANIFEST`、`loadRiggedGltf`、`createRiggedCharacterSystem`、`validateAssetManifest`）；新增 `docs/GRAPHICS_PIPELINE_RESEARCH.md`（模型/骨骼动画/PBR/光照/植被/后处理与资产量化预算研究）。
- **真实性能采样**：`scripts/perf-sample.mjs`（`npm run perf`）以有头 Edge 1920×1080 分段采样 idleOverview/exploration/combat/longRun（24 s）并输出 `docs/evidence/phase03a-perf-headed.json` 与截图。
- **QA API 扩展**：`teleportToCamp`、`teleportNearEnemy`、`resetEnemies`、`setPlayerHp`、`damagePlayer`、`getPerf`、`resetPerf`；快照版本 `phase03a-character-combat`，新增 `combat/state/perf/save.schemaVersion`。
- **测试与证据**：新增 `tests/core.test.ts`（12）、`tests/playerCombat.test.ts`（7）；`scripts/browser-smoke.mjs` 扩展至 90 项（Phase 02 回归 62 + Phase 03-A 28），新增 14 张 `phase03a-*.png`、`phase03a-smoke.json`、`phase03a-perf-headed.json`。

### Verified

- `npm run ci`：ESLint 0 错误；`tsc --noEmit` 0；Vitest 7 文件 / 41 测试全部通过；Vite build 成功（JS 730.91 kB / gzip 195.44 kB，Vite >500 kB 提示仍在，非错误）。
- `npm run smoke`：无头 Edge 159、1440×900，90/90 通过，控制台错误 0。
- `npm run perf`：有头 Edge 159、1920×1080、dpr 1，约 50 s；场景加载 1825 ms；各阶段帧间隔 p95 4.3 ms、CPU JS p95 1.3–1.7 ms；长时 Heap 首 25.61 → 末 23.85 MB（Δ −1.76 MB，24 采样无单调增长）；GPU timer 不可用 `null`、显存 `null` 并注明原因。详见 `TEST_REPORT.md`。

### Fixed

- `enemySystem.resetAll()` 补齐 attackCooldown/attackTimer/staggerDuration/alertFired/hasFiredStrike/stride/moveBlend/waitTimer/patrolIndex 重置，修复重置后敌人 AI 时序漂移与冒烟不稳定。
- 性能面板文字在窄宽度下换行 → 宽度 308px + `white-space: pre`；`PerformanceMonitor.resetSamples()` 支持阶段隔离。
- 冒烟脚本因 hurt/无敌/近战残留状态造成 K/J 偶发被忽略 → 新增 `prepareFreshFight`/`approachAliveEnemy` 与真实状态等待。

### Not Included

- 物品/背包/装备、采集、制作、生活模拟（Phase 03-B）。
- NPC 对话与任务系统、昼夜循环与世界模拟（Phase 03-C）。
- 成长曲线、Phase 03 最终系统整合与性能优化（Phase 03-D）。
- 真实 GLB 高模/骨骼动画资产接入（仅架构与调研）；当前角色/敌人/植被仍为程序化样板。
- 大型城市、多生态区域、地下城、完整任务线（Phase 04）；联机、移动端、GitHub Pages 部署（后续）。

## [0.2.0-phase02] — 2026-12-29

### Added

- **正式设计基线**：用户确认五项设计（E/E/B/A/D）及项目定位写入 `GAME_DESIGN_DOCUMENT.md`，作为后续约束。
- **星岚驿 Xinglan Crossing** 3D 场景：184 段起伏地形（顶点色 + 细节贴图）、三层程序化环形山脊、暮色动态天空 shader、太阳/半球光/轮廓光/2048 PCF 阴影、镜池水面 shader、260 漂浮光尘。
- **程序化建筑与设施**：圆形星盘石板广场、北侧观星星门（外/内环、12 齿、符文盘、portal shader、3 节点晶体、拒绝/完成状态）、三座可唤醒信标（东林/镜池/高坡）、东亭、西境观测站、镜池木桥、灯柱、围栏、石阶；127 个碰撞体。
- **程序化自然**：银杏/松/花树（76 棵，带圆碰撞）、14,500 草丛（风摆 shader）、360 花、46 岩石、190 池边芦苇。
- **程序化旅者**：斗笠、披风动态网格、围巾、左肩铜甲、腰间提灯与光晕、挎包、长刀鞘；待机/步行/疾行/跳跃/落地/披风风动分层动画。
- **第三人称越肩弹簧相机**：肩部偏移、2.8–6.4 距离、pitch -0.2..0.92、Pointer Lock + 拖拽回退、障碍步进射线与地形最低高度约束。
- **角色控制**：相机相对移动、Shift 疾行与体力、Space 跳跃与落地、台阶/吸附、涉水减速与深水阻挡、圆-AABB 碰撞滑移与边界夹紧。
- **完整交互闭环**：标题 → 5 段电影化序章（可推进/跳过）→ 自由探索 → 唤醒三信标 → 未集齐星门拒绝（抖动/变红/提示）→ 集齐触碰星门 → 完成界面 → 继续漫步/返回标题；HUD、Toast、进度条、距离、体力、交互提示同步变化。
- **UI**：标题/加载/序章/HUD/暂停/完成界面；深墨绿—石青—旧金视觉；Canvas2D 舆图小地图（烘焙地形/水体/路径/桥/地标，动态玩家箭头、视角扇形、目标脉冲）。
- **存档**：IndexedDB（`everworld-save`/`saves`/`slot-1`）+ localStorage 回退；自动存档与手动存档；刷新后“继续旅程”恢复位置/朝向/镜头/进度/信标与星门视觉；损坏或旧版本数据经 `parseSaveGame` 校验。
- **程序化音频**（Web Audio）：风声、树叶、和声 drone、高频 shimmer、脚步/涉水/落地、星门拒绝、信标五声琶音、星门完成和弦与 feedback delay；暂停面板静音开关。
- **QA API**：`window.__EVERWORLD__`（`getSnapshot`、`teleport`、`teleportToBeacon`、`teleportToGate`、`skipIntro`、`saveNow`、`clearSave`）。
- **测试与证据**：5 个 Vitest 文件 20 个测试；重写 `scripts/browser-smoke.mjs` 为 62 项无头 Edge 端到端断言；新增 13 张 `docs/evidence/phase02-*.png` 与 `phase02-smoke.json`。

### Verified

- `npm run lint`：0 错误。
- `npm run typecheck`：0 错误。
- `npm run test`：5 files / 20 tests passed。
- `npm run build`：38 modules；`dist/index.html` 7.81 kB，CSS 17.72 kB（gzip 4.81 kB），JS 674.23 kB（gzip 176.15 kB）；仅 Vite >500 kB 分包提示（非错误）。
- `npm run smoke`：无头 Edge 159、1440×900、ANGLE D3D11（RTX 5060 Laptop GPU），62/62 检查通过，控制台错误 0；首帧 466 draw calls / 394,886 三角面 / 293 geometries / 22 textures。
- 截图人工复核：标题、实机探索、三座信标、星门拒绝、完成界面、星门唤醒、继续旅程恢复画面正常。

### Fixed

- 星门 portal shader uniform `active` 是 GLSL 保留字导致程序无效 → 重命名 `gatePower`。
- `THREE.PCFSoftShadowMap` 在 three r188 已移除 → 改为 `THREE.PCFShadowMap`；移除弃用的 `THREE.Clock`。
- `renderer.info.autoReset = false` + 每帧手动 `reset()`，修复 composer 多 pass 统计失真。
- 起始广场散落悬空石板、圆锥远山、平面法线树冠/岩石 → 圆形星盘贴图广场、三层山脊、平滑法线几何、加密草丛。
- 星门完成时 Bloom/点光/光晕过曝 → 下调 Bloom（0.34/0.55/0.68）及星门/信标发光与点光强度，符纹与角色轮廓恢复可读。
- `save.ts` camera.pitch 夹取范围与新相机方向相反 → 改为 `[-0.2, 0.92]` 并更新测试。

### Not Included

- 战斗、敌人、NPC、背包/装备、制作、任务系统、昼夜循环（Phase 03）。
- 大型城市、多生态区域、地下城、完整任务线（Phase 04）。
- 联机、移动端触控、手柄、GitHub Pages 部署（Phase 03+ / Phase 07）。
- 外部美术/音频/模型资源；当前全部为程序化生成，角色与植被仍属风格化样板。

## [0.1.0-phase01] — 2026-12-29

### Added

- Project Everworld 本地工程初始化（`E:\开放世界`）。
- Vite 8 + TypeScript 6（strict）+ Three.js r188 最小依赖基线。
- Phase 01 启动检查页：展示 WebGL2、WebGPU API 暴露、Three.js 版本与下一阶段状态；明确标记为占位页面。
- 运行时能力检测模块 `src/core/environment.ts` 与单元测试。
- 无头 Edge 浏览器冒烟脚本 `scripts/browser-smoke.mjs`，输出 `docs/evidence/phase01-smoke.json` 与 `docs/evidence/phase01-smoke.png`。
- `npm run verify` 质量门：ESLint、类型检查、Vitest、生产构建、浏览器冒烟。
- GitHub Actions CI 工作流 `.github/workflows/ci.yml`（尚未远程运行）。
- 项目文档体系：README、PROJECT_STATUS、PROJECT_ROADMAP、GDD、技术架构、开发规则、任务板、测试报告、已知问题、资源清单、环境审计。
- 自绘 SVG favicon，无外部图片/字体/音频/模型资源。

### Verified

- `npm run lint` 通过。
- `npm run typecheck` 通过。
- `npm run test`：1 个测试文件、3 个测试通过。
- `npm run build` 通过：`dist/index.html`、CSS 4.14 KB、JS 3.60 KB。
- 无头 Edge 159 加载构建产物成功：标题正确、`BOOT OK`、控制台错误 0、WebGL2 可用、截图已保存。

### Not Included

- 没有 3D 场景、角色、玩法、敌人、任务、NPC、音效、存档或任何可玩内容。
- 没有创建 GitHub 远程仓库、推送代码、运行远程 Actions 或部署 GitHub Pages。

### Fixed

- 首次浏览器冒烟出现 1 条 404 控制台错误；定位为缺少 favicon，补充 `public/favicon.svg` 并在 `index.html` 声明后复跑通过。
- 将 WebGPU 检测口径由“存在 API”修正为 `webgpuApi`，避免把 API 暴露误写成实际适配器/渲染支持。