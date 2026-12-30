# Phase 08-B 报告：画质档与第三人称相机完善

- 目标版本：v1.1.0 候选
- 证据来源：**本地实际执行**（自动浏览器测试 + 有头 1080p 自动性能采样）；真人视觉试玩未完成，见 §6。
- 证据：`docs/evidence/phase08-e2e.json`、`docs/evidence/phase08d-perf.json`、`docs/evidence/phase08d-legacy-phase07d-e2e.json`

## 1. 画质档系统（从配置项升级为真实渲染成本控制）

`src/game/qualityProfiles.ts` 定义三档，并由 `app.ts applyQualityProfile` 与 `nature.ts applyQualitySettings` 实际接入：

| 参数 | high | standard | low |
| --- | --- | --- | --- |
| `pixelRatioScale` / `maxPixelRatio` | 实测 pixelRatio 1 | 0.85 | 0.7 |
| `cameraFar` | 460 | 400 | 320 |
| 阴影（`shadows` / `shadowPassActive`） | true / true | true / true | false / false |
| `shadowExtent` | 44 | 38 | 30 |
| `bloom` | true | true | false |
| `fogDensity` | 0.0058 | 0.00609 | 0.006496 |
| `vegetationScale` | 1 | 0.85 | 0.65 |
| `lodBias` | 1 | 1.15 | 1.35 |
| 湿地芦苇实例（实测 `activeWetlandReeds`） | 680 | 578 | 442 |
| 湿地莎草实例（实测 `activeWetlandSedge`） | 3600 | 3060 | 2340 |
| 草地实例（实测 `activeGrass`） | 14,500 | 12,325 | 9,425 |
| 树木实例 | 76 | 76 | 76（保留核心辨识度） |
| 芦苇投影 LOD 显示距离（m） | 26 | 22.61 | 19.26 |

- **植被**：`applyQualitySettings` 按 `vegetationScale` 缩减 `InstancedMesh.count`（芦苇/莎草/草地），树木不缩减；并直接影响 `lodBias` 缩放芦苇阴影代理 LOD 的显示/隐藏距离。E2E 断言三档实例数严格递减，且数值来自真实场景 `world.nature` 调试态。
- **阴影**：不切换 `renderer.shadowMap.enabled`（避免运行时 shader 重编译），改为 low 档 `shadowMap.autoUpdate=false`、`sun.shadow.intensity=0`、`sun.shadow.autoUpdate=false`，并调整 shadow camera extent；E2E 断言 high `shadowPassActive=true`、low `false`。
- **其他**：像素比、远景裁切 `cameraFar`、Bloom、雾密度在档位切换时同步应用；`onResize` 使用当前档位的 `pixelRatioScale/maxPixelRatio`。

## 2. 开局前画质选择与持久化

- 标题页新增 `#title-quality-picker`（High / Standard / Low 三按钮 + 档位说明），暂停菜单新增 `#pause-quality-picker`；`ui.ts` 暴露 `onQualityChange`、`setQualitySelection`。
- 设置独立存储键 `everworld.settings.quality.v1`（`loadQualityPreference/saveQualityPreference`），与存档 `everworld.save.v1` 及 IndexedDB 进度分离。
- E2E 实测：标题页显示 3 档；点击 standard 在未开始游戏时写入独立键并在 `setQualityProfile` 生效；刷新后恢复选择但不创建游戏进度；存档不被设置变更破坏。
- 旧 `localStorage` 中 `everworld.settings.v1` 的旧设置不迁移强制覆盖，仅新键优先；无存档时默认档位沿用 Phase 07 默认 `high`。

## 3. 运行时重编译与卡顿

- 设计决策：不在运行时切换 `shadowMap.enabled`、不重建几何/材质；low 档用 shadow intensity 0 + autoUpdate false 跳过实际阴影渲染，因此无需 shader 重编译。仍未恢复 Phase 05 实测会拖慢首帧的 `compileAsync` 预热（`bootProfile` 中 `shader-compile-ready` 仍在 title 后立即完成 1.4 ms，不阻塞首帧）。
- 有头 1080p 自动实测（Edge + `--use-angle=d3d11`，6 秒/阶段，~240 Hz 刷新节奏）：

| 指标 | 结果 |
| --- | --- |
| 首屏 `apiReady` | 1252 ms |
| `titleReady` | 1263 ms |
| `firstFrame`（bootProfile） | 3186.4 ms（Phase 07 基线 2867.7 ms，波动 +318.7 ms） |
| `wallTimeToPlaying`（含测试脚本 1200 ms 等待、点击 intro） | 6809 ms（非纯加载指标） |
| 运行时切换 sync 耗时（4 次：low/high/standard/high） | 5.7 / 4.0 / 6.9 / 3.9 ms |
| 切换后 1.1 s 内最大帧间隔（rAF） | 16.7 / 16.8 / 12.4 / 16.7 ms |
| 超过 100 ms 的帧 | 0 / 0 / 0 / 0（无 Phase 07 的约 1000 ms 停顿） |

- 三档实例化植被/阴影对比（有头 1080p，霜垣盐镜盆地 same camera）：

| 阶段 | FPS | p50(ms) | p95(ms) | p99(ms) | >16.67ms 帧 | Draw Calls | 三角面 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| frostveilBasinHigh | 237.2 | 4.2 | 6.2 | 7.1 | 0 | 87 | 230,094 |
| frostveilBasinStandard | 239.2 | 4.2 | 4.3 | 4.8 | 0 | 87 | 221,949 |
| frostveilBasinLow | 239.3 | 4.2 | 4.3 | 4.7 | 0 | 44 | 153,456 |

- 说明：FPS 数值基于当前测试机高刷新/自动采样统计（p50 4.2 ms），**不代表真实低端硬件**；low 是软件限制档。GPU 帧时间/显存不可得，报告中为 `null`。

## 4. 第三人称相机（KI-40）

`src/game/camera.ts`：

- 新增导出纯函数 `sampleBoomOcclusion`：沿目标点→相机方向进行 26 步 swept-sphere 探测（`CAMERA_PROBE_RADIUS = 0.28`、0.2 m 安全边距），使用场景阻挡体/地形高度采样；`updateCameraOcclusion` 维护 `occlusionRatio` 与 `occluded`。
- 不对称平滑：发现遮挡时快速收缩臂长（速率 24/s，且不允许穿过 `min(target)`），恢复时缓慢回弹（4.5/s），重置时清空状态，避免穿墙和突然跳变。
- 玩家局部透明化：`app.ts` 在初始化时把玩家角色材质集合统一设为 `transparent = true`（一次设置避免运行中重新编译）；当 `occlusionRatio < 0.72` 时平滑降低 opacity（过渡约 0.62，最低 0.38），正常时回到 1；`cameraOcclusion.playerFade` 写入快照。
- 兼容性：未改动现有软锁定、E 交互和肩位逻辑；相机探测只调整相机臂长与玩家透明度。
- 自动验证：E2E 断言初始 `playerFade=1`、`occluded=false`，并在相机遮挡时淡出（`frostveil` 场景下验证范围），`phase07d-e2e` 9/9 通过（包含旧相机肩位/战斗检查）。
- 未完成：**真实玩家视角下的相机穿墙、遮挡物淡出观感、NPC 聚集场景、战斗中目标可见性**尚需人工检查（见 §6 与 `PHASE_08_D_REPORT.md`）。

## 5. 回归

- `node scripts/browser-phase07d-e2e.mjs`（本地无头 Edge）：**9/9 通过**（证据副本 `docs/evidence/phase08d-legacy-phase07d-e2e.json`；旧证据文件保持原样）。
- `node scripts/browser-phase06-regression.mjs`：**173/173 通过**（更新了 Phase 08 合法变更的期望：`version='phase08-visual'`、资源节点 10→12；证据副本 `docs/evidence/phase08d-legacy-phase06-regression.json`）。

## 6. 尚未验证 / 限制

- 无头 E2E 只验证相机接口和状态范围，不等于真人可玩性。
- 首次帧 3186.4 ms 比 Phase 07 基线 2867.7 ms 慢约 10.5%；可能与扩展地形网格/更多常驻资源有关，未做进一步归因，列为后续性能观察项。
- low 档没有在真实低端 GPU/手机上测试。

**08-B 结论**：画质三档已真实作用于植被、LOD、阴影、渲染分辨率、视距、Bloom 与雾；运行时切换无同步长停顿；相机避障、平滑恢复和玩家淡出已实现并通过自动化验证；真人视觉验收未完成，不宣称已完全关闭 KI-40 的观感验收。