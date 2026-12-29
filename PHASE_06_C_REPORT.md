# Phase 06-C 报告：敌人真实 3D 资产试点（湿地游荡者）

- 日期：2026-12-30；分支 `phase/06-c-enemy-assets`；目标版本线 v0.9.0；存档保持 v6
- 证据：`public/assets/models/mire-marauder.glb`、`tools/assetgen/build-mire-marauder.mjs`、`src/game/enemyAsset.ts`、`tests/phase06c.test.ts`、`docs/evidence/phase06c-e2e.json`、`phase06c-mire-*.png`

## 1. 资产设计（原创）

- 对象：沉星渡湿地普通敌人 `mire-marauder`（现有 4 实例 mire-1..4，未新增敌人种类）。
- 视觉：苔藓披风（`#36503f`/`#22362c`）+ 暗绿皮甲 + 铁灰绿护胸（`#56755c`）+ 苍白骨面具/分叉鹿角 + 琥珀发光双眼 + 双肩芦苇穗 + 破损长后披 + 右手锈蚀砍刀；与湿地生态一致，与程序化游荡者同轮廓语言，与哨兵/队长清晰区分。
- 技术：2,320 tris、10 primitives、10 材质（无贴图）、23 骨骼、8 clips、448,080 bytes；朝向 `-Z` 与敌人系统 yaw 约定一致。
- 动画：Idle 2.4s、Walk 1.0s、Chase 0.66s、Alert 0.42s、Attack 1.67s（0.72s 抬刀蓄力 + 0.95s 落刀/收势）、Hit 0.35s、Stagger 0.7s、Death 1.0s。

## 2. 接入现有战斗 AI

- `enemyAsset.ts`：解析后的 GLB 模板由 SkeletonUtils 克隆给 4 个实例，各自独立 AnimationMixer 与材质克隆（Armor 受击闪光、Eye 眼焰、Blade 蓄力发光互不影响），几何共享；`enemySystem.attachMireMarauderSource` 仅替换可视子节点并重建阴影 LOD controller。
- 状态映射：Alert→Alert（同步 0.42s）；Windup→Attack（进度 = stateTime/(windup+recover)）；Recover→Attack（进度 = (windup+stateTime)/(windup+recover)）；Stagger 前 0.28s→Hit、后段→Stagger（同步）；Dead→Death（按 deadTimer 同步直到 0.9s 隐藏）；Chase 移动→Chase；Patrol/Return 移动→Walk；其余→Idle。攻击命中时刻仍由逻辑层在 `stateTime >= def.windupTime` 触发 `hitPlayer` 并检查距离/垂直差，动画只读取同一状态时间，实现视觉落刀与判定同步。
- 保留：敌人定义属性（HP 54/攻 12/防 5/速 2.55）、仇恨与警戒、巡逻、追击、攻击范围/扇形判定/冷却 1.5s、受击硬直、失衡、脱战回营回血、死亡/队长复活、掉落、经验、营地清场与日常奖励限制，全部未改。
- 性能控制：单实例 2,320 tris；距离 >22m 循环剪辑以 1/2 频率更新、>36m 1/3 频率（累加 dt 保持速度），同步姿态每帧求值；沿用 48/58m 显隐滞回与 36/44m 阴影分级。
- 回退：GLB 请求失败/解析失败/无几何 → `status='fallback'`，4 个实例全部保持程序化模型；缺 clip 逐项回退；即使动画文件异常也无 page error、AI 与战斗正常；`setEnemyAssetMode('procedural'|'auto')` 可切换并暴露 `getAssetState().enemies.mireMarauder`。

## 3. 测试结果

| 项目 | 结果 | 证据 |
| --- | --- | --- |
| 本地 `npm run ci` | **PASS**，26 文件 / 276 项 | `docs/evidence/phase06-ci.log` |
| `tests/phase06c.test.ts` | **PASS 4/4**（GLB 头/骨骼/8 clip；AI 状态路由与 Attack 同步；材质克隆隔离受击闪光；缺 clip 退化） | Vitest |
| `scripts/browser-phase06c-e2e.mjs` | **PASS 15/15**，consoleErrors=0 | `phase06c-e2e.json`、4 张截图 |
| 真实战斗 | 玩家 J 攻击 mire-1：HP 54→6；敌方近战命中玩家 120→110；采样到 alert/chase/attack/hit/stagger 与 windup/recover/stagger 状态 | 同上 |
| fallback（route.abort 拦截） | status fallback / mode procedural；J 攻击仍使 mire-1 HP 54→22；pageErrors=[] | 同上 |

## 4. 遗留与边界

- 无头 E2E 非真人试玩；截图受第三人称视角与芦苇遮挡影响，敌人正面全身特写不足，06-D 视觉验收补拍。
- 未在 06-C 单独重测 4 敌人同时战斗的性能门禁；06-D 性能基准（wetlandCombat/longRun）复核三角面、Draw Calls、帧时间与内存。
- 动画为程序化关键帧，非手 K/动捕；Attack 同步依赖状态时间而非物理命中帧回传，若未来增加多段攻击需扩展同步映射。

## 5. 结论

06-C 完成：原创湿地游荡者 GLB 与 8 段动画进入真实游戏战斗，4 个实例独立材质与动画、逻辑判定保持权威、正常加载/切换/缺失回退均实测通过。具备进入 06-D 全量整合验收条件。