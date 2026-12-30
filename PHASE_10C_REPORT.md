# Phase 10-C 报告 — 世界生命感深化（v1.3.0 开发中）

- 日期：2026-12-30（Asia/Shanghai）
- 分支：`phase/10-c-liveliness`
- 证据等级：本地代码审计、本地构建、无头 Edge 功能 E2E、**有头 Edge 自动观察与截图（非真人试玩）**、Vitest 单元测试。

## 1. 本阶段目标

在不新增第四地图、不增加大型系统、不改世界观与核心玩法的前提下，为星岚驿、沉星渡湿地、霜垣盐原补充轻量、克制、可随画质降级的生命感，并保持世界时钟、天气、NPC 日程、存档与交互兼容。

## 2. 已完成（代码层面，已自测）

### 2.1 星岚驿 NPC 日常生活

- `src/game/npcSystem.ts`：
  - 复用现有日程状态机与动作引用；新增工作/休息时段环境手势（工作时双手小幅操作、休息时呼吸与低频伸展）、短促招呼（靠近 4.6 m 内举手 1.5 s，冷却 11 s，离开 4.6 m 后重置），不修改日程、活动标签、碰撞体与交互半径。
  - 玩家靠近且 NPC 静止时缓慢转向玩家；仍保留对话时完全面向玩家。
  - 新增轻量天气姿态（cold-wind / salt-dust 时前倾 0.035 rad），仅表现层。
  - 新增 `getLivelinessState()` 只读调试接口；`update()` 新增可选 `weatherKind` 参数（向后兼容既有调用）。
- `src/game/app.ts`：
  - 每帧把当前天气类型传入 NPC 系统。
  - 星岚驿增加低频环境闲谈：初始约 34 s、之后约 78 s 间隔，仅在岑岚/闻砚相邻且玩家可听见时触发一次普通 Toast（四条轮换短句），不写入存档、不影响任务状态。

### 2.2 沉星渡湿地生态

- `src/game/nature.ts`：
  - 湿地 680 株芦苇材质加入与草地共享风时钟 `uWindTime` 的顶点风摆（按实例相位与高度弯曲）；`applyReedAsset()` 替换为原创 GLB 芦苇时同样重新挂载风摆并保留 `customProgramCacheKey`，无新增 draw call。
  - 新增 `wetland-fireflies`（单个 Points，64 粒子，1 次 draw call，加法混合，无新贴图）与 4 个共享几何/材质的 `wetland-ripple` 环形网格；仅黄昏/夜晚（`lampFactor > 0.18`）显示萤火，仅在玩家位于湿地范围附近时更新与显示，离开湿地后零更新、零显示。
  - 画质分档：`high` 64 萤火/4 涟漪，`standard` 约 42/3，`low` 约 29/2（由 `vegetationScale` 驱动）；纯视觉参数，不改变玩法状态。
  - 新增导出纯函数 `wetlandEcologyBudget()` 供单元测试与实现共用。
- `src/game/audio.ts` / `app.ts`：环境音随生境与时段轻量变化——湿地在既有 rustle/pad/shimmer 上增加芦苇沙沙与夜间微光音偏置；霜垣增加常驻风声底噪；`weather` 风声按与听风脊距离（0.4–1.0）缩放。均由既有 WebAudio 节点参数驱动，无新增音频资源。

### 2.3 霜垣盐原风与盐尘

- `src/game/frostveil.ts`：
  - 导出确定性 `frostveilWindAt(time)`：风向缓慢摆动（约 0.18±0.46 rad 范围）、低频阵风（0.46–1.10）；盐尘与寒风流均按当前风向与阵风速度移动，并加入 z 轴漂移与回绕。
  - 新增 `setParticleScale(scale)`：`high` 150 盐尘/90 风寒粒子；`standard` 约 98/59；`low` 约 68/41，通过 `BufferGeometry.setDrawRange` 实现，粒子规则与天气确定性不变。
  - `app.ts` 的 `applyQualityProfile()` 调用 `frostveilSystem.setParticleScale(profile.vegetationScale)`。
  - 调试状态新增 `windAngle / windGust / particleScale / activeDust / activeWind`。

### 2.4 统一世界时间与环境反馈（复用既有系统）

- 未引入区域独立时钟；继续复用 `worldTime`（日/分钟）与现有 `frostveilWeatherAt()` 确定性天气表。
- 有头自动观察确认：在盐尘天气中等待 1.2 s，`worldTime.day` 不变，风向持续变化；低画质切换后时间仍一致。
- 存档字段未改动（仍为 v6）；萤火、涟漪、手势、闲谈均为派生表现，不写入存档，刷新后按世界时钟/天气恢复。

## 3. 自动化验证

- `npx tsc --noEmit`：通过。
- `npx eslint` 改动文件：0 error / 0 warning。
- `npx vitest run`：**34 文件 / 329 项通过**（新增 `tests/phase10c.test.ts` 3 项：湿地生态画质预算、昼夜显隐、霜垣风确定性/范围）。
- `npm run build`：成功。
- 无头 E2E（`scripts/phase10-e2e.mjs`，`docs/evidence/phase10-e2e.json`）：**11/11 PASS**（10-B 6 项回归 + 10-C 4 项 + 无错误 1 项）；覆盖：离开重进后的 NPC 招呼、湿地夜间萤火/涟漪、霜垣盐尘风向/阵风/粒子、low 档粒子缩减。
- 有头 Edge 自动观察（`scripts/liveliness-phase10c.mjs`，`docs/evidence/phase10c-liveliness.json` / `.log`）：**10/10 PASS**，1280×720 high（低档测试时切 low），无 console/page error；覆盖：岑岚靠近招呼、闻砚日程状态、星岚低频闲谈触发（count=1）、湿地白天芦苇风/涟漪且萤火休眠、夜间萤火、low 档生态缩减、霜垣 cold-wind/salt-dust 风与粒子、low 档粒子缩减。**这是有头自动化，不是真人试玩。**

### 有头自动 rAF 采样（非标准性能报告，仅作观察，1920×1080 未复测）

| 场景（1280×720 high） | 帧数 | 平均 FPS | p95 帧间隔 | 最大帧间隔 |
|---|---|---|---|---|
| 星岚驿（含闲谈后） | 286 | 190.15 | 8.4 ms | 11.7 ms |
| 湿地夜间（萤火+涟漪） | 300 | 199.64 | 8.4 ms | 10.2 ms |
| 听风脊 cold-wind | 356 | 237.24 | 5.8 ms | 8.9 ms |

高刷开发机（RTX 5060 Laptop）自动采样，不代表低端设备或 1080p 标准预算；GPU 帧时间/显存仍为 `null`。正式 1080p 性能与资源治理见 10-D。

## 4. 截图

- `docs/evidence/phase10c-xinglan-npc-day.png`（岑岚抬手招呼）
- `docs/evidence/phase10c-xinglan-artisan-day.png`
- `docs/evidence/phase10c-xinglan-ambient-chat.png`（低频闲谈 Toast）
- `docs/evidence/phase10c-wetland-ecology-day.png`
- `docs/evidence/phase10c-wetland-fireflies-night.png`
- `docs/evidence/phase10c-wetland-low-night.png`
- `docs/evidence/phase10c-frostveil-cold-wind-ridge.png`
- `docs/evidence/phase10c-frostveil-salt-dust-ridge.png`
- `docs/evidence/phase10c-frostveil-low-salt-dust.png`

AI 仅做截图目检：确认招呼手臂姿态、夜间萤火可见、盐尘与风寒粒子可见、low 档画面正常、无报错文字；**不构成真人视觉验收（KI-42 保持开放）**。

## 5. 状态区分

- 已完成：星岚 NPC 环境手势/招呼/闲谈、湿地芦苇风摆/萤火/涟漪、霜垣风向阵风/盐尘漂移/画质降采样、生境与天气音频偏置、统一时钟一致性验证、测试与截图证据。
- 部分完成：湿地环境音仅做参数偏置，未新增独立音效资产；NPC 环境闲谈为普通 Toast 文案，未做头顶气泡或配音。
- 未完成（保持开放）：真人完整试玩（KI-42）、Chrome/Firefox/Safari/移动端/真实低端设备验证（KI-43）、KI-46 湿地首入间歇停顿根因定位、KI-41 残余资源增长对象级归因（转入 10-D）。
- 已验证：上述自动化与有头自动观察结果。
- 未验证：真实人工观感、低端硬件性能、GPU 指标。

## 6. 下一阶段（10-D）内容

KI-41 对象级资源追踪与 ≥300 s 长跑；KI-44 同条件冷启动基线重建与安全优化决策；三域整合回归与 v1–v6 存档迁移/幂等验证；全量测试、版本号 1.3.0、报告与文档、GitHub Actions / Pages / 线上探针、v1.3.0 发布与 Phase 11 建议。