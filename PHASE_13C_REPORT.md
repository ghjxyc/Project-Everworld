# Project Everworld — Phase 13-C 三域精英与 Boss 战斗系统

- 版本：v1.6.0
- 范围：沿用既有 `enemySystem.ts` 敌人 AI、碰撞、受击、动画、预警、资源管理架构，新增 3 精英 + 3 Boss；不新增地图，不引入动态敌人点光（遵守 KI-46 约束）。

## 1. 主线敌人一览

| ID | 名称 | 区域/坐标 | 角色 | HP / 防 | 攻击方式 | 阶段 |
| --- | --- | --- | --- | --- | --- | --- |
| `elite-grove` | 林径狩影 | 星岚东林 (22, 5) | 精英（近战） | 120 / 6 | 普通挥击、突进斩 `lunge` | 单阶段 |
| `elite-reed` | 芦影哨卫 | 湿地芦苇栈道东 (34, 93) | 精英（近战） | 140 / 7 | 普通挥击、大范围横扫 `sweep` | 单阶段 |
| `elite-frost` | 听风残卫 | 霜垣听风脊 (16, -128) | 精英（远程） | 150 / 7 | 单发霜晶、三连扇形齐射 `fan`，玩家贴近时后撤保持距离 | 单阶段 |
| `boss-mire` | 蚀潮沼主 | 湿地塔前潮门 (18, 106) | Boss（近战） | 260 / 9 | 一阶段挥击/震地 `slam`；50% 进入二阶段：节奏加快，交替三连爪 `combo` 与更大范围蚀潮喷涌 `ring` | 2 阶段（阈值 0.5） |
| `boss-frost` | 霜镜司辰 | 霜垣旧观星台 (-10, -164) | Boss（远程） | 300 / 10 | 一阶段单发霜晶；55% 进入二阶段：三连扇形 `fan`，贴近时释放自身周围 `ring`，保持中距离 | 2 阶段（阈值 0.55） |
| `boss-gate` | 守夜残影·无相 | 星门南侧 (0, -25) | 最终 Boss（近战/混合） | 360 / 11 | 一阶段近战斩击与单发星弹 `bolt`；50% 进入二阶段：十字星爆 `cross`、约 4 m 星环 `ring`，节奏加快 | 2 阶段（阈值 0.5） |

- 所有特殊攻击都有前摇（`windup`）、地面/范围预警网格（`telegraph`）、锁定后可躲避的出手时机与 `recover` 反击窗口；伤害判定与预警范围/动画使用同一参数。
- 动态生成：仅在当前主线任务激活对应敌人时由 `setMainlineSpawns` 创建；击败后记录 `defeatedElites/defeatedBosses` 并推进主线；死亡后延迟卸载几何/材质/纹理；玩家死亡/读档/复活时以 `freshActive` 重置满血与 AI 状态，避免残留血量和仇恨。
- 重复击杀防护：主线击败记录、任务奖励 `claimedRewards` 唯一结算；已击败 Boss 不再生成。
- 性能约束：主线敌人不挂载 `PointLight`，避免湿地点光动态变化引发 shader 批量重编译；预警/投射物使用共享资源并随死亡/超时释放；Boss 击败/离开区域后卸载（见 `phase13-perf.json`）。

## 2. 奖励（唯一装备，`unique: true`, `craftable: false`）
| 任务 | 奖励 | 定位 |
| --- | --- | --- |
| `main-05` | 林径风针 (`grove-pin`) | 探索型护符（移动/体力辅助） |
| `main-07` | 苇影织护 (`mire-braid-charm`) | 生存型护符（生命/减伤偏向） |
| `main-08` | 潮纹短刃 (`tide-cutlass`) | 攻击型单手武器 |
| `main-11` | 听风残甲 (`frost-ward-charm`) | 防御型护符 |
| `main-12` | 霜镜长剑 (`froststeel-blade`) | 高攻长剑 |
| `main-14` | 破晓星坠 (`dawnbreak-charm`) | 特殊效果型护符 |

## 3. 验证

| 检查 | 结果 | 等级 |
| --- | --- | --- |
| `tests/phase13.test.ts` 敌人数值/阶段阈值/奖励唯一性 | 通过 | B |
| `scripts/phase13-full-run.mjs` 6 场真实战斗 | 通过：3 精英 + 3 Boss 均通过真实 `playerCombat.requestLight` 击杀；全部观测到 windup；3 Boss 均进入二阶段且观测到 ≥2 种预警 pattern | C |
| `scripts/phase13-special-e2e.mjs` | 通过：精英角色/血量、玩家 Boss 战中死亡→回星岚驿复活、Boss 满血重置且任务保持、Boss 击杀后刷新不再生成、奖励唯一只领取一次 | C |
| `scripts/phase13-perf.mjs` | 5/5 PASS：3 Boss+3 精英同时存在（QA 压力夹具）资源/FPS 记录，战后卸载，Boss 击败与离开霜垣后卸载 | C |
| GPU 帧时间/显存 | 平台未提供 WebGL timer 时为 `null`（本次 `gpuFrameMs=null`, `vramMb=null`）；不伪造 | — |

## 4. 已知边界
- 数值平衡依据确定性模拟 + 自动化战斗；不能替代真人战斗手感/难度体验（KI-42）。
- 同时 3 Boss 的压力场景通过 QA `debugMainlineStressSpawn` 触发；正常流程主线状态机同一时刻仅生成当前任务的遭遇。