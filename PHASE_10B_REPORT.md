# Phase 10-B 报告 — 三域沉浸体验打磨

- 日期：2026-12-30；分支：`phase/10-b-polish`（基于 `develop` `5dc9852`）
- 证据等级：无头 Edge 自动断言 + 有头 Edge 1920×1080 性能采样 + 实机截图（AI 目检）；**非真人试玩**。

## 1. 本阶段完成内容

### 1.1 Toast 提示调度（`src/game/ui.ts`）

- 建立统一调度器：可见上限由 4 降至 **3**，待显示队列容量 **12**，同类（tone+title+message）1.6 秒内去重。
- 优先级：`warn`=3（关键/警示）> `good` 或任务/奖励/谜题等关键词=2 > 普通=1 > 存档类=0；高优先级入队时可抢占最低优先级的可见普通提示（关键提示不会被普通提示覆盖）。
- 分级停留时长：low 2.3s / normal 3.2s / important 3.9s / critical 4.7s；离场动画 340ms；所有定时器/队列在 `clearToasts()` 中统一清理。
- 区域切换（星岚↔湿地↔霜垣）与 `enterPlaying()` 时调用 `ui.clearToasts()`，避免旧区域提示残留；长期运行时 recent 去重表自动裁剪（上限 96 键）。
- 未重写任何界面系统，只替换 `toast()` 内部实现并新增 `clearToasts()/getToastState()`；调试 API 增 `debugToast/getToastState/debugClearToasts` 供自动化验证。
- E2E 实测（`scripts/phase10-e2e.mjs`，无头 Edge）：4 条普通提示 → 可见 3、排队 1；重复提示不新增；`warn` 抢占后优先级数组含 3 且标题"重要警报"可见；切入湿地后 visible=0、queued=0。

### 1.2 湿地首次进入卡顿调查（KI 观察项）

- 测量脚本：`scripts/perf-phase10b.mjs`（有头 Edge 1920×1080、DPR1、high，新开局→等待环境/角色 GLB 就绪→星门锚点→传送到湿地渡口，记录 3.2s rAF 帧间隔；**脚本驱动的传送进入，不是真人步行**）。
- 原始证据：`docs/evidence/phase10b-wetland-entry-before2.json/.log`（基线）、`phase10b-wetland-entry-after4.json/.log`（试验）。
- 基线 3 次：首次帧 4.2/4.2/8.1 ms；p95 中位 11.1 ms；**单次最大帧 8.3 / 424.6 / 216.8 ms（中位 216.8 ms）**，>50ms 帧中位 1 次、>75ms 中位 1 次（3 次中 2 次出现 200–425ms 停顿，1 次无停顿）。
- 归因尝试与结果：
  1. 曾怀疑湿地 GLB 芦苇/石灯在进入时首次编译/上传。实现过"环境 GLB 完成后 700ms 在 64×64 HalfFloat 离屏目标以湿地相机渲染两帧"的预热；但对比测量显示无可靠收益（after4 单次最大 8.4 / 429.0 / 202.9 ms，中位 202.9 ms，>50ms 帧反而中位 2 次），且预热自身阻塞 0.8–1.9 s。**已回退预热代码**，避免用无收益的后台开销换取虚假优化。
  2. 临时帧内分段（已移除）显示慢帧期间 `stepPlaying`≈0.7ms、`world.update`≈0ms、`composer.render` CPU 端仅 4–19ms，但相邻 rAF 间隔达 200–430ms：停顿主要发生在 JS 帧外（GPU 驱动/合成呈现或浏览器调度），不是 `app.ts` 同步逻辑；未取得 GPU trace，不能进一步命名。
- 结论：未能稳定复现历史 75ms 单帧，当前记录为**间歇性首次进入停顿（200–430ms，2/3 次）**；保留为 KI-46 观察项，不宣称已修复。现有场景质量/资源治理未降级。

### 1.3 三域天气与光照视觉打磨

- `frostveilWeather.ts` 新增 `exposureMultiplier` / `bloomMultiplier`；`app.ts` 在 `refreshDayNightEnvironment()` 中与昼夜曝光/泛光相乘（约 7Hz 采样，无额外每帧开销）：
  - `cold-wind`：fogMultiplier 1.18→**1.08**，exposure **0.90**，bloom **0.82**（缓解泛白/局部偏亮与雾感）。
  - `salt-dust`：fogMultiplier 1.42→**1.24**，exposure **0.87**，bloom **0.74**（远景可读性提升，减少雾糊）。
  - `calm` 保持 1/1/1；时段循环/确定性/天气 kind 与 `windStrength/dustStrength` 不变。
- `frostveil.ts` 材质降高光：星晷/刻石/指针 `glint` emissiveIntensity 0.45→0.34，观星镜未解 0.3→0.24、已解 0.95→0.85，claim glow 0.18→0.14；盐镜 roughness 0.2→0.28、metalness 0.35→0.30、opacity 0.30→0.24；晶盐簇 GLB roughness 0.36→0.46（fallback 0.42→0.52）并略降冷白基色，缓解盐晶/盐镜过曝。
- 星岚昼夜、灯柱与湿地雾/水面保持既有基线；未改地形、光照贴图或后处理管线。
- 视觉截图：`phase10b-cold-wind-ridge.png`、`phase10b-cold-wind-basin.png`、`phase10b-salt-dust-basin.png`、`phase10b-salt-dust-observatory.png`、`phase10b-wetland-ferry-day.png`（见 `PHASE_10B_VISUAL_REVIEW.md`）。以上为 high 档 1280×720 无头 Edge 实机画面，AI 目检只确认"未出现明显整体泛白、路径/盐镜轮廓可辨"，不等同真人视觉验收。

### 1.4 交互锚点、余烬休息竞争（KI-45）与区域引导

- **KI-45 修复**：`findInteractionTarget()` 对休息点候选距离施加 0.68 权重（工作台 0.9），当夜晚/黄昏 NPC 站位与余烬交互半径重叠时，休息提示优先；不改变 `interactables.ts` 全局纯函数优先级与历史交互单测。
- 无头 E2E 回归：第 1 日 01:08 `teleportToStation('rest')` 得到 `interaction.kind='rest'`，按 E 后 `restCount` 0→1，无残留 overlay。
- 渡口/地标引导：复核 `lore-ferry-stone` 等锚点与 HUD 区域名，渡口白天画面见 `phase10b-wetland-ferry-day.png`；未发现新的遮挡/不可读问题，未改地图布局与线性化引导（保持自由探索）。

## 2. 测试结果

| 检查 | 结果 |
| --- | --- |
| `tsc --noEmit` | 0 错误 |
| ESLint（改动文件） | 0 错误/警告 |
| Vitest | 33 文件 / **326** 项通过（新增 `tests/phase10.test.ts` 3 项） |
| Vite build | 成功 |
| `scripts/phase10-e2e.mjs` | **7/7** 通过（Toast 4 项、KI-45 1 项、天气 1 项、无错误 1 项）；证据 `docs/evidence/phase10-e2e.json` |
| 实机截图 | 10 张 `phase10b-*` + 10-C 预留 4 张；见视觉报告 |

## 3. 未完成 / 风险

- 湿地首次进入 200–430ms 间歇停顿未定位到 GPU 层根因、未修复（KI-46，保留观察）。
- 真人观感（cold-wind/盐尘调整是否足够、渡口构图）仍需真人检查（KI-42 开放）；无 Chrome/Firefox/Safari/低端实测（KI-43 开放）。
- GPU 帧时间/显存仍为 `null`。