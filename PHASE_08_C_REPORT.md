# Phase 08-C 报告：霜垣盐原垂直切片

- 目标版本：v1.1.0 候选
- 证据来源：本地实际执行（自动化无头 Edge 1280×720 功能 E2E；有头 1080p 自动性能采样）；自动截图已人工查看 1 张（`phase08c-frostveil-basin.png` 旧版 HUD 标题），其余截图未人工逐张检查。
- 证据文件：`docs/evidence/phase08-e2e.json`（16/16）、`docs/evidence/phase08c-fallback.json`、`docs/evidence/phase08d-perf.json` 及其 PNG。

## 1. 交付范围

- 第三片区域「霜垣盐原 Frostveil Saltlands」正式接入现有单场景世界（未重构世界地图架构），位于星岚驿北侧，地形网格扩为 176×356 m（中心 z=-28，180×256 段，整张地形 92,160 tris）。
- 区域坐标：`FROSTVEIL_BOUNDS {minX:-56,maxX:56,minZ:-192,maxZ:-64}`，北门走廊 `x∈[-10,10], z∈[-86,-56]`；区域边界与可行走投影并入 `isInPlayableRegion/clampToPlayableRegion`，北侧山环开 `northGap` 与 `northStretch` 外推，避免地形断层/卡住。
- 四个核心地点与路线（沿 `FROSTVEIL_PATH` 11 点连续路径）：
  1. **星岚北门** (0,-60)：门柱/路碑（盐碑）、北门交互 `frostveil-gate`、进入引导与区域 HUD 标题切换；
  2. **盐镜盆地** (0,-108)：浅色盐壳/盐镜盘（`frostveilHeightAt` 1.12 m）、反光盐镜薄面（透明 PBR）、72 实例晶盐簇、46 实例风蚀岩、盐镜刻痕石环与 `frostveil-basin-clue` 交互、霜盐晶采集点 `frost-salt-1` (14,-100)；
  3. **听风脊** (26,-144)：高台 ~6.65 m、听风石与风向仪、`frostveil-ridge-clue` 交互、霜盐晶采集点 `frost-salt-2` (32,-137)；
  4. **旧观星台** (-10,-174)：高台 ~5.05 m、原创 GLB 星晷拱门（1,148 tris，双材质）、星环增亮、`frostveil-observatory` 交互（位于拱门南侧 -10,-168.6）。
- 地图/小地图：小地图半径 122→226、中心 z 26→-28，揭示范围覆盖盐原，绘制新路径/四个地标；未加入 `BEACONS` 以保持原信标计数与旧测试语义。

## 2. 探索闭环与奖励

`src/game/frostveilData.ts`：

- 存档增量 `SaveFrostveil { visited, gateClue, basinClue, ridgeClue, observatoryLit, rewardClaimed }`，`sanitize` 保证 `rewardClaimed` 隐含 `observatoryLit`；旧档缺省补默认值。
- 交互顺序：北门（gate）→ 盐镜刻痕（basin）→ 听风石（ridge）→ 旧观星台星晷（observatory）。观星台在校准完成前返回 `missing-clues` 并提示剩余线索；线索满足后 `completeObservatory` 点亮点星环、给予唯一护符 `stargazer-lens`（防御+3 / 体力上限+14）；重复交互返回 `already-claimed`（奖励幂等）；背包满返回 `inventory-full` 且不标记领取，腾出空间可再次领取。
- 新物品：`frost-salt`（霜垣盐晶，材料，堆叠 20，新图标类型 `crystal`）、`stargazer-lens`（观星残镜，unique 护符）；两处采集节点已加入 `lifeData.ts`，沿用现有采集/背包/存档流程。
- 指引：HUD 区域标题改为动态（`hud-locale-name` / `hud-locale-sub`），进入霜垣显示「霜垣盐原 / FROSTVEIL SALTLANDS」，副标题按线索阶段变化（辨认盐镜刻痕→登听风脊→点亮星晷→已获观星残镜）。
- 交互策略：`interactables` 新增 `frostveil` kind（priority 28），`interactionRules` 映射 `service`，不破坏现有 E 交互与软锁定。

## 3. 原创 3D 资产与 fallback

详见 `FROSTVEIL_ASSET_REPORT.md`：

- `frostveil-salt-spire.glb`：128 tris、1 材质、16,576 B，实例化 72 份（程序化 fallback 六棱晶柱）。
- `frostveil-observatory-arch.glb`：1,148 tris、2 材质、133,904 B，单实例（程序化石台/双柱/横梁/星环 fallback）。
- 程序化：盐镜反光面、46 风蚀岩实例、北门门柱/盐碑、盐镜石环、听风石、星环 Sprite；全部由区域 `ResourceScope` 持有。
- 生成脚本 `tools/assetgen/build-frostveil.mjs`，登记于 `ASSET_SOURCES.md` 与 `asset-manifest.generated.json`（共 8 个 GLB）。

## 4. 自动化验收（真实输出）

`node scripts/browser-phase08-e2e.mjs`（本地无头 Edge 1280×720）：**16/16 PASS**，`consoleErrors=[]`、`pageErrors=[]`。

1. 标题页显示开局前画质选择（3 档）
2. 点击画质在开局前生效并独立持久化
3. 刷新后恢复画质偏好且不创建游戏进度
4. `vegetationScale` 真实改变实例化植被数量与 LOD 距离
5. low 档真实关闭阴影 pass（保持 shader-safe）
6. 霜垣流式加载并加载两个 GLB（或 fallback）
7. 三处线索解锁观星台目标
8. 观星台完成闭环、点亮星环、唯一镜片只发一次
9. 相机遮挡时玩家淡出、初始清晰
10. 重复交互奖励幂等
11. 霜盐晶采集进入背包
12. 保存/刷新/继续恢复霜垣线索、位置、星环与镜片
13. 离开霜垣卸载区域并释放独占资源（`liveResources=0`）
14. 再次进入资源计数一致（周期无增长）
15. 运行时切换画质无长同步卡顿（实测 2.1–4.4 ms）
16. 无未预期的 console/page 错误

补充脚本：

- `node scripts/browser-phase08c-fallback.mjs`：阻断 2 个 `frostveil-*.glb` 请求后仍加载成功，`saltSpireSource='procedural'`、`observatorySource='procedural'`、72 盐晶/46 风蚀岩、`pageErrors=[]`；证据 `docs/evidence/phase08c-fallback.json`。
- GLB 正常路径：E2E 断言 `saltSpireSource='glb'`、`observatorySource='glb'`。

## 5. 有头 1080p 性能（自动采样）

`node scripts/perf-phase08d.mjs`（Edge 有头 1920×1080 DPR1，`--use-angle=d3d11`，每阶段 6–7 秒；自动操作，非真人）：

| 场景 | FPS | p50 | p95 | p99 | >16.67 ms | Draw Calls | 三角面 | 预算对比（calls ≤933 / tris ≤878,000） |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 霜垣盐镜盆地 high | 237.2 | 4.2 | 6.2 | 7.1 | 0 | 87 | 230,094 | 远低于预算 |
| 霜垣盐镜盆地 standard | 239.2 | 4.2 | 4.3 | 4.8 | 0 | 87 | 221,949 | 远低于预算 |
| 霜垣盐镜盆地 low | 239.3 | 4.2 | 4.3 | 4.7 | 0 | 44 | 153,456 | 远低于预算 |
| 旧观星台 high | 237.2 | 4.2 | 4.3 | 4.9 | 1 | 68 | 226,450 | 预算内 |
| 听风脊 high | 239.5 | 4.2 | 4.3 | 5.4 | 0 | 76 | 228,842 | 预算内 |
| 原湿地战斗 high | 75.4 | 4.2 | 12.5 | 20.7 | 8 | 594 | 704,686 | 预算内（较 Phase 07 689,602 tris 略增约 2.2%，来自地形扩展） |

- 性能证据：`docs/evidence/phase08d-perf.json` 与 7 张 `phase08d-perf-*.png`。
- 结论：新区域最重视角在原湿地战斗预算内且远低于全区预算；未观察到因新区域导致原湿地战斗退化到超预算（p95 12.5 ms，p99 20.7 ms，8/≈560 帧超 16.67 ms）。
- GPU 帧时间/显存不可得（`null`）；测试机为开发用 PC，不代表真实低端设备。

## 6. 尚未验证 / 限制

- 真人从星岚驿步行贯穿北门→盆地→听风脊→观星台的完整操作与视觉体验未完成（E2E 使用 `teleportToFrostveil` 调试接口定位，不是步行路线验收）。
- 自动截图仅人工查看了旧版 `phase08c-frostveil-basin.png`；新 HUD 动态标题改后的 4 张截图与 perf 7 张截图尚未逐张人工检查。
- 盐晶材质是否过曝、盐镜反光是否影响观察、LOD 是否跳变、相机穿墙/遮挡观感未完成人眼验收。
- 未新增敌人/NPC/天气/经济系统（符合 08-C 范围限制）。

**08-C 结论**：霜垣盐原垂直切片已真正进入游戏，四地点、线索→奖励闭环、两件新物品、存档恢复、区域卸载、GLB fallback 与三档画质均通过自动化验证；性能预算内。真人体验项留待 08-D 如实记录/人工补验。