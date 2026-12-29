# Phase 05-A 阶段报告 — 系统质量与体验打磨（v0.8.0 前置）

- 日期：2026-12-29（Asia/Shanghai）
- 分支：`phase/05-a-quality`（基于 `main` / `develop` 基线 `38f5a8e`；审计报告提交 `5639c53`；实现提交 `b0285a7`）
- 版本：本阶段实现期间 `package.json` 保持 `0.7.0`，版本升级在 Phase 05-C/D 统一为 `0.8.0`；快照版本随 05-C 改为 `phase05-visual`
- 存档：`SAVE_VERSION = 6`，**未修改 schema 与迁移管线**
- 范围：A1 战斗交互规则（KI-33）、A2 LOD 滞回与阴影分级（KI-32）、A3 首屏分段剖析（KI-30）、A4 5 分钟内存长跑与对象级归因（KI-27）、A5 全功能回归
- 结论：**05-A 目标全部落地并经自动化与浏览器实测验证**；无阻断问题。KI-33/KI-32 关闭，KI-30 建立分段剖析并定位主瓶颈（保留观察），KI-27 获得 5 分钟 + 堆快照证据并如实保留“不能宣称零泄漏”。

---

## 1. 完成内容

### A1. KI-33：战斗中 `E` 交互门控

- 新增 `src/game/interactionRules.ts`（纯函数）：
  - 交互策略分类 `INTERACTION_POLICY`：`instant`（`beacon` / `gate`，无引导条、无治疗/奖励捷径）、`read`（`lore`，只读文本面板）、`service`（`npc` / `workbench` / `rest` / `resource` / `chest` / `ferry-lamp`，含引导条、菜单、治疗或掉落）。
  - 威胁判定：最近敌对敌人（aggro/alert/attacking）距离 ≤ `INTERACTION_THREAT_RADIUS = 8.5 m`。
  - 规则：玩家 `dead` → 拒绝 `dead`；玩家非 `idle`（攻击/翻滚/受击中）→ 拒绝 `busy`；`service` 且在威胁内 → 拒绝 `combat`；`instant`/`read` 在非 `dead`/`busy` 时即使敌人在侧也允许。避免通过交互绕过战斗（不能战斗中开箱/采集/制作/休憩回血/NPC 菜单/换灯）。
  - HUD 与执行同源：`formatInteractionPrompt` 在受阻时追加 `（战斗中不可用）` / `（动作中）` / `（倒地无法行动）`；`app.ts` 的提示与 `E` 执行共用同一 `evaluateInteractionCombat` 结果，被拒时提示 toast（`describeInteractionBlock`）。
  - 既有交互优先级、0.05 m 距离并列 priority、稳定 ID 排序保持不动（`findInteractionTarget` 未改）。
- 实际修复：移除 `app.ts` 中 `input.consumeInteract() && playerCombat.phase === 'idle'` 的全局硬门控；交互对象死亡/消失/状态变化后仍按最新快照重新解析（每帧 `findInteractionTarget` 实时计算，不缓存过期目标）。

### A2. KI-32：LOD 滞回、过渡与阴影分级

- 新增 `src/game/lod.ts`（纯函数）：`nextHysteresisVisibility`（show/hide 双阈值 + 配置校验）、`nextLodTier`（full/reduced/hidden + 滞回）、`createLodEnvelope`（0.82↔1 缩放缓入淡出，避免透明材质排序/Draw Calls 增长）。
- 新增 `src/game/lodScene.ts`：场景侧可视性/阴影档位辅助，统一暴露状态到 QA `getLodStates()`。
- 接入：
  - 敌人（`enemySystem.ts`）：`show 48 m / hide 58 m`（原 55 m 硬切）；阴影 `full ≤ 36 m / reduced ≤ 44 m`（reduced 关闭 castShadow）；隐藏/出现使用缩放过渡；死亡动画结束与重生/读档走 `snap` 立即同步。
  - NPC（`npcSystem.ts`）：`show 50 m / hide 60 m`（原 58 m 硬切）；阴影 `full ≤ 32 m / reduced ≤ 46 m`；同样缩放过渡 + `snap`。
  - 湿地芦苇（`nature.ts`）：阴影滞回 `< 26 m` 开启、`> 34 m` 关闭（原恒 `castShadow=false` 或硬阈值），不改变 680 实例密度、碰撞或通道；保留实例矩阵。
  - 敌人/NPC 逻辑、AI、ECS、可交互范围不受视觉 LOD 影响；不新增透明材质或模型数量。

### A3. KI-30：首屏加载分段剖析

- 新增 `src/game/bootProfile.ts`：按 `performance.now()` 记录阶段（相对导航起点）与 Resource Timing（仅 js/css/glb/gltf）；提供 `uiInitMs / rendererInitMs / worldCreateMs / environmentMs / systemsInitMs / saveLoadMs / titleShownMs / firstFrameMs / firstRenderMs` 与 `navigation`。
- `app.ts` 在 `entry`、`ui-init`、`renderer-init`、`world:terrain/peaks/sky/nature/structures`、`world-create`、`environment-pmrem`、`character-create`、`enemies-create`、`npcs-create`、`systems-init`、`save-load`、`title-shown`、`first-frame` 打点；`finalize()` 后通过 QA `getBootProfile()` 暴露，无额外运行时开销。
- 实测（headless 1600×900，`phase05a-e2e.json`，2026-12-29）：
  - `titleShownMs = 1200.3 ms`；`firstFrameMs = sceneLoadMs = 2684.9 ms`；`domInteractive 115.8 / domContentLoaded 1180.0 / loadEventEnd 1181.1`。
  - 分段：UI 初始化 0.4 ms；**渲染器/WebGL 初始化 434.2 ms**；世界创建 303.1 ms（地形 180.7、植被 95.5、结构 23）；环境 PMREM 158.2 ms；角色/敌人/NPC/系统初始化 161.5 ms（敌人创建 138.6）；存档读取 20.6 ms；**标题显示后到首帧 1484.6 ms**。
  - 资源：应用 JS 28.3 ms / 119.9 kB transfer、CSS 16.4 ms、three-vendor 33.4 ms / 155.8 kB。
- 瓶颈判断：主耗时在**首帧渲染准备**（着色器编译 + EffectComposer/Bloom 首次编译 + 320×320 舆图烘焙）与渲染器初始化；JS 加载与存档读取占比很小。
- 已采取措施：GLTFLoader 拆为独立懒加载 chunk（05-B，`gltf-loader-*.js` 44.90 kB / gzip 13.16 kB）；3 个 GLB 在首帧后异步加载，不阻塞标题与首次可操作。未削弱现有功能；后续优化建议（延后舆图烘焙、预热/合并 shader、加载进度）见 §5。

### A4. KI-27：5 分钟内存长跑与堆快照

- 新增 `scripts/browser-memory-phase05.mjs`：headless Edge（`--js-flags=--expose-gc`），300 s / 150 循环，每循环覆盖移动、战斗、采集、打开背包/札记、跨区（星岚驿↔湿地区域）、UI 操作；每 ~10 s 采样 Heap/渲染器资源/DOM/统计，并在前后通过 CDP 采集 2 次 Heap Snapshot。
- 实测（`docs/evidence/phase05-memory.json`，2026-12-29）：
  - Heap（`heapUsed`）：稳态首值 **23.17 MB** → 结束 **25.82 MB**（**+2.65 MB**）；范围 **23.17–50.37 MB**（明显 GC 锯齿）；300 s 内未见单调抬升，末值 25.82 MB 低于中段多次 40+ MB 峰值。
  - 渲染器资源：几何体 **356 → 497**、纹理 **29 → 31**、着色器程序 **61 → 107**；DOM 节点 **284 → 892**。时间线显示这些资源在前 ~210 s 逐步增加后进入平台期（497 / 107 / 892 不再增长）：属于首次进入战斗、营地、残塔等新场景/变体时的**一次性懒创建**（着色器变体与场景实例），不是每循环重复创建。
  - CDP Heap Snapshot：总大小 **25,818,107 → 30,124,392 B（+4,306,285 B）**，总对象数 374,799 → 438,064（+63,265）；**detached 节点 10 → 10、detached 大小 668,568 → 668,568 B（delta 0）**。增长最大的类型：`array:(object elements)` +1042.4 KiB（+9954）、`InstructionStream` +475.6 KiB、`Object` +447.4 KiB（+15370）、`(object properties)` +185.0 KiB、`WebGLVertexArrayObject` +176.1 KiB（+1409）、`WebGLUniformLocation` +165.6 KiB（+3028）、`TrustedByteArray` +172.2 KiB、`Array` +154.0 KiB（+9858）。
  - 归因分析：增长集中在几何/材质/着色器缓存与 JS 对象数组（场景一次创建变体、更多几何体对应 VAO/UniformLocation、更大 DOM 面板缓存），与渲染器资源“先增后平台”一致；未发现 detached DOM 或持续每循环增长路径。检查 `character`/`nature`/`environmentAssets`/`dispose` 路径：`applyReedAsset` 替换时 dispose 旧几何/材质；`RiggedAsset.dispose()` 去重释放。
- 限制与结论：仅单次 300 s 运行 + 单页 headless；未对同一快照做多轮强制 GC 后精确对比；因此**不宣称“已证明不存在内存泄漏”**。KI-27 更新为“已获得对象级归因证据、观察到有界平台期，仍需多轮/更长时验证及缓存上限治理（见 `KNOWN_ISSUES.md`）”。

### A5. 完整回归

- 单测新增 `tests/phase05a.test.ts` **14 项**（交互规则 8 项 + LOD 纯函数 6 项）；全量 Vitest：**23 文件 / 264 项通过**（含 05-B 6 项）。
- Phase 05-A 浏览器 E2E（`scripts/browser-phase05a-e2e.mjs`，headless Edge 1600×900）：**44 / 44 通过**（`docs/evidence/phase05a-e2e.json`）。覆盖：9 个启动阶段与 9 项分段指标有限且单调、资源计时含应用/three-vendor；`mire-1` 威胁下 service 交互受阻且 HUD 一致、E 不触发采集、lore 允许并可通过 E 打开；威胁解除后 service 允许并成功采集；敌人 LOD 距离 64/54/42/54 m 滞回与 36/44 m 阴影档位往返；NPC 远距隐藏/广场恢复；芦苇阴影 <26/>34 m 滞回；控制台 0 错误。
- 历史回归：`browser-phase04c-regression.mjs` 在 05-A 阶段运行 **173 / 173 通过**（日志 `docs/evidence/phase05a-regression-phase04c.log`，该日志被 `.gitignore` 忽略未入库）；05-C 会用更新版本断言的 `browser-phase05-regression.mjs` 再跑一遍并入库 JSON。
- 截图：`phase05a-boot-title.png`、`phase05a-combat-blocked.png`（战斗中 HUD 显示“（战斗中不可用）”）、`phase05a-combat-lore.png`（战斗中仍可阅读 lore）、`phase05a-reeds-near.png`（近景芦苇 GLB + 阴影）。

---

## 2. 修改文件

| 文件 | 说明 |
| --- | --- |
| `src/game/interactionRules.ts`（新） | 战斗交互策略、威胁半径 8.5 m、HUD 后缀、拒绝文案 |
| `src/game/lod.ts`（新） | 滞回可见性、三级 LOD、缩放过渡包络 |
| `src/game/lodScene.ts`（新） | 场景 LOD 状态辅助与 QA 暴露 |
| `src/game/bootProfile.ts`（新） | 首屏分段计时与 Resource Timing |
| `src/game/app.ts` | 交互 HUD/执行同源、boot 打点、`getBootProfile`/`getLodStates`/`getRendererMemory` QA；05-B 资产挂点（同提交内） |
| `src/game/enemySystem.ts` | 敌人滞回显隐 + 阴影分级 + 过渡 + QA 状态 |
| `src/game/npcSystem.ts` | NPC 滞回显隐 + 阴影分级 + 过渡 + QA 状态 |
| `src/game/nature.ts` | 芦苇阴影滞回 + 状态暴露；`applyReedAsset` 挂点（05-B） |
| `src/game/world.ts` | 接入 LOD 状态辅助（05-A） |
| `tests/phase05a.test.ts`（新） | 14 项 |
| `scripts/browser-phase05a-e2e.mjs`（新） | 44 项 E2E |
| `scripts/browser-memory-phase05.mjs`（新） | 300 s 内存长跑 + CDP 快照 |
| `eslint.config.js` | `tools/**/*.mjs` node globals（05-B 需要） |
| `vite.config.ts` | GLTFLoader 独立 chunk（05-B，同一提交内） |

未改：`save.ts` / `state.ts` / 任务/战斗数值/区域布局/交互解析排序逻辑。

---

## 3. 测试结果（本次实测）

| 项目 | 结果 | 口径 |
| --- | --- | --- |
| `npm run ci`（05-A/05-B 完成后） | ESLint 0 错 0 警；tsc 0；Vitest 23 文件 / 264 项通过；Vite build 成功 | 自动化测试（本次） |
| `node scripts/browser-phase05a-e2e.mjs` | **44/44 通过**，consoleErrors 0 | 浏览器实测（本次） |
| `node scripts/browser-phase04c-regression.mjs`（05-A 阶段） | **173/173 通过** | 浏览器实测（本次） |
| `node scripts/browser-memory-phase05.mjs --seconds=300` | 完成；Heap 23.17→25.82 MB；detachedDelta 0 | 浏览器实测（本次） |
| 构建分包 | index 352.42 kB(gzip 120.58) / three-vendor 632.92(gzip 156.63) / gltf-loader 44.90(gzip 13.16) / css 35.82(gzip 8.69) | 构建统计（本次） |

---

## 4. 尚未解决 / 保留事项

1. **KI-30 首屏**：已分段归因，主耗时在首帧渲染准备（1484.6 ms）与渲染器初始化（434.2 ms）；本阶段只做了 GLTFLoader 懒加载分包（未拖慢首屏）。延后舆图烘焙/着色器预热列入 Phase 06 候选。
2. **KI-27 内存**：有界平台期 + 2 次快照证据，但单次 300 s 运行，不能排除缓慢累积；保留为观察项，建议后续多轮强制 GC 对比。
3. **KI-05/11**：仍仅 Edge + RTX 5060 Laptop 单硬件；GPU 帧时间与显存仍为 `null`。
4. 敌人/NPC 的 LOD 缩放过渡观感已在 E2E 与截图核验，但未做真人长时间主观试玩确认。

---

## 5. 下一步（交接 05-B / 05-C）

- 05-B：以 `traveler-rigged.glb`、`wetland-reed-cluster.glb`、`wetland-stone-lantern.glb` 接入实际游戏（已完成见 `PHASE_05B_REPORT.md`），沿用本阶段 `getLodStates()` 与阴影滞回验证。
- 05-C：有头 1920×1080 正式性能对比（检查 GLB 引入的三角面增量是否在 933/878,000 预算内）、存档 v6 兼容复测、整合验收。
- 后续建议：在 Phase 06 优先治理首屏首帧准备（舆图烘焙延后/着色器预热）与内存缓存上限，再扩展 NPC/敌人 GLB 皮肤。