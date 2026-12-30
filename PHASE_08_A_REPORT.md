# Phase 08-A 报告：资源生命周期与内存治理

- 目标版本：v1.1.0 候选
- 分支：`phase/08-a-resource-lifecycle`（以 `main@9074c8d` 为基线）
- 证据文件：`docs/evidence/phase08a-longrun.json`、`docs/evidence/phase08-e2e.json`
- 证据来源：**本地实际执行**（Node 22 + Chromium/Edge CDP，无头，1280×720；非真人试玩）。

## 1. 结论摘要

1. Phase 07 中 Renderer 资源随 300 秒长跑持续增长（geometries 435→539，+104；textures 73→194，+121）。本阶段在真实页面中执行 300 秒、3 个完整区域往返周期（星岚驿→湿地战斗/NPC→霜垣进入→离开）后，Renderer 资源在首周期因全局 shader/纹理首次上载后趋于平台：
   - geometries：429 → 438（第 1 轮 +9）→ 438（第 2 轮 +0）→ 446（第 3 轮 +8）
   - textures：72 → 73（+1）→ 73（+0）→ 74（+1）
   - programs：98 → 128（+30，首次编译湿地/霜垣材质变体）→ 127 → 128
   - JS Heap（强制 GC 后）：32.524 → 34.957 → 35.184 → 35.068 MB（第 1 轮 +2.433 MB，第 2 轮 +0.227 MB，第 3 轮 −0.116 MB）
   - detached DOM：16 → 16 → 16 → 16；事件监听：71 → 71 → 71 → 71；DOM 节点数：468,389 → 496,292 → 497,914 → 494,356（含每轮新生成/回收的 UI/对象，事件监听与 detached 无增长）
2. 霜垣区域作用域每轮离开后 `liveResources = 0`，三轮 `cycleScopeLive = [0,0,0]`，重新进入的三角面数 `cycleTriangles = [0,0,0]`（卸载态），单次进入区域加载耗时 7.7 / 14.4 / 8.7 ms（GLB 缓存/GPU 已热；不含初次页面编译）。
3. 与 Phase 07 相比，Renderer geometries 300 秒增量由 +104 降到 +17（且第 2 轮为 0），textures 由 +121 降到 +2。**没有宣称“零泄漏”**：第 3 轮 +8 geometry / +1 texture 的来源尚未完全归因，见 §5。

## 2. 根因分析

### 2.1 已确认原因

| 来源 | 证据 | 处理 |
| --- | --- | --- |
| 区域/环境资源缺少生命周期归属，离开后不释放 | 审计发现 `app.ts` 持有单一 `root`，区域对象（湿地/霜垣）创建几何、材质与纹理后没有所有者登记或释放入口；霜垣是新增区域，必须避免复制该问题 | 新增 `src/game/resourceLifecycle.ts`：`ResourceScope` 记录独占资源，`release()` 幂等 `dispose()`；支持父子作用域与 `acquireShared` 引用租约；`PinnedLruCache` 支持 `pin/unpin`，正在使用的条目不被淘汰 |
| 霜垣区域异步加载竞态会导致晚到资源悬挂 | 代码审计：区域在 `setActive(false)` 后才返回的 GLB 若不检查 token 会挂回场景 | `frostveil.ts` 使用 `loadToken`，晚到结果立即释放；作用域 `release()` 后再次进入重新创建（不复活已 dispose 资源） |
| GLB 缓存需要保护活动模型 | 原有单飞 LRU（16 项 / 24 MiB）只有淘汰逻辑，没有 pin 概念 | `PinnedLruCache` 在 LRU 之外增加 pin 集合；evict 跳过 pinned 条目；缓存释放不 dispose 活动模型（模型克隆在反序列化后由使用方持有） |
| 区域退出仅隐藏不释放 | 霜垣若持续挂在 `scene` 中，则实例化网格/GLB 克隆会永久持有 | 退出时 `setActive(false)` → `group.visible=false` 并从场景移除，释放作用域并移除临时碰撞体 |

### 2.2 非缺陷/正常长期保留

- 基础世界（地形、天空、星岚建筑、常驻角色/NPC 模板、玩家角色 GLB 与骨架动画、共享环境资源）属于全局常驻，随页面存活；本轮基线中 geometries 429、textures 72 即为此类。
- GLB 预取缓存中的 6 个原始资源（2,146,092 B）按设计长期驻留；新区域 2 个 GLB 由区域作用域直接加载并释放，未进入常驻缓存。
- Shader programs 首次增加约 30 个属于材质编译缓存（不可也不应每轮 dispose），第 2/3 轮不再增加（127/128，±1）。

### 2.3 尚未完全归因的残余

- 300 秒末轮 Renderer geometries +8、textures +1，同时 `frostveil-region` 作用域 `liveResources=0`、JS Heap 第 3 轮为 −0.116 MB。怀疑来自：战斗/掉落/交互临时网格或粒子纹理在最后一个周期恰好未释放、或 Three.js 材质变体/环境贴图按需创建。对照 Phase 07 的 +104/+121 已缩小约 6 倍/60 倍，但**证据不足以断言为零**。
- 后续计划：在 08-D/Phase 09 用 `renderer.info.memory` + 场景遍历 UUID 差异和 `dispose` 埋点进一步定位；当前不把它描述为已修复。

## 3. 资源作用域设计

### 3.1 `ResourceScope`（`src/game/resourceLifecycle.ts`）

- 所有权：`acquire(disposable)` 登记独占资源，记录 `kind`（geometry/material/texture/renderTarget/other）与来源；`acquireShared(owner, resource)` 从祖先作用域租用共享资源，增加引用计数，不重复登记。
- 释放：子作用域 `release()` 先释放自身独占资源、归还祖先共享租约；最后一个持有者归零时才 `dispose`。父作用域释放时级联销毁子作用域。重复 `release()` 幂等（不会二次 dispose）。
- 竞态保护：释放后的作用域拒绝新 `acquire`，调用方（`frostveil.ts`）用 `loadToken` 保证异步结果不写回已卸载区域。
- 调试统计：`getStats()` 提供 `liveResources/liveByKind/acquired/released/disposed`，进入 `getSnapshot().frostveil.system.scope` 与长跑脚本。

### 3.2 霜垣区域作用域

- `createFrostveilSystem(rootScope)` 创建 `ResourceScope('frostveil-region', rootScope)`。
- 盐晶 GLB：仅克隆首个网格几何 → `InstancedMesh(72)`，原始 GLTF 立即释放；几何登记到区域作用域。
- 观星台 GLB：场景对象加入区域组，递归登记其 geometry/material 到作用域（1,148 tris，2 材质）。
- 程序化 fallback 几何/材质同样登记，加载失败时 GLB 分支不留下半成品。
- 退出：`scene.remove(group)` → `group.clear()` → `scope.release()`；临时碰撞体从 `world` 移除。

### 3.3 GLB 缓存

- 沿用 Phase 06 单飞预取 + LRU（16 项 / 24 MiB）+ 失败不缓存；新增 `PinnedLruCache`（`pin/unpin`、`isPinned`、淘汰跳过 pinned）。
- 现有 6 个角色/环境 GLB 总大小约 2.1 MB，容量 24 MiB 足够；新区域两个 GLB（16,576 B + 133,904 B）按需加载并释放，不挤占常驻缓存。

## 4. 多轮测试结果（300 秒）

命令：`node scripts/memory-phase08a.mjs`（脚本内 `vite build` + `vite preview` 4173 + 无头 Edge，CDP `HeapProfiler.collectGarbage` + `HeapProfiler.takeHeapSnapshot`，每轮流程：`teleportToFrostveil('gate-return')` 进入北门→移动到盆地/资源点→往返湿地战斗/NPC→回到霜垣→传回星岚→采集卸载状态）。

- 实际时长：**301.99 s**（含每轮快照采集与 GC 等待）
- 控制台错误：`[]`；页面错误：`[]`

| 快照点 | JS Heap (MB) | DOM 节点 | Detached | 监听 | geometries | textures | programs | 霜垣 live | 构造器 Geometry/Texture 计数 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| baseline（星岚） | 32.524 | 468,389 | 16 | 71 | 429 | 72 | 98 | 0 | 1 / 0 |
| cycle-1-unloaded | 34.957 | 496,292 | 16 | 71 | 438 | 73 | 128 | 0 | 1 / 0 |
| cycle-2-unloaded | 35.184 | 497,914 | 16 | 71 | 438 | 73 | 127 | 0 | 1 / 0 |
| cycle-3-unloaded | 35.068 | 494,356 | 16 | 71 | 446 | 74 | 128 | 0 | 1 / 0 |

- Heap 增量：第 1 轮 +2.433 MB（一次性加载/编译湿地与霜垣资源与 shader），第 2 轮 +0.227 MB，第 3 轮 −0.116 MB；三轮合计 +2.544 MB（Phase 07：+1.427 MB/300.99 s，但 Renderer 资源 +104/+121；本阶段内容更多、Heap 增量相当，Renderer 增长显著收敛且第 2 轮平台）。
- 区域作用域：`baselineScopeLive=0`，`cycleScopeLive=[0,0,0]`，`frostveil system` 在快照时均为卸载态；`pageErrors/consoleErrors=[]`。
- 归因边界：CDP 构造器统计仅显示 `THREE.BufferGeometry=1`、`THREE.Texture=0` 的存活引用（脚本范围有限）；Renderer 几何/纹理计数为 `renderer.info.memory`，因此残留 8/1 的对象级来源尚未确认。

## 5. 其他测试

- 区域切换/重入（08-C E2E 第 13–14 项）：离开后 `liveResources=0`，再次进入资源计数/三角面一致，资源创建数不递增。
- 缓存淘汰/共享租约/幂等释放：`tests/phase08.test.ts` 单测通过（`PinnedLruCache` 跳过 pinned、`ResourceScope` 共享引用与父级级联）。
- GLB 加载失败 fallback：`docs/evidence/phase08c-fallback.json`。

## 6. 验收判定

| 项 | 状态 |
| --- | --- |
| 多轮 300 秒测试 | 已执行，证据 `phase08a-longrun.json` |
| 归因已确认增长来源 | 已确认：区域独占资源未释放、异步竞态、缓存无 pin、退出未释放；已修复 |
| 反复区域切换资源稳定 | 区域作用域 0 泄漏；Renderer 第 2 轮平台，第 3 轮 +8 geometries/+1 texture 残留未完全归因 |
| 缓存淘汰不破坏活动模型 | pin 机制单测通过；未在长跑中观察到模型消失/报错 |
| 共享资源不被误 dispose | 作用域租约单测通过 |
| 未宣称零泄漏 | 已保留 KNOWN_ISSUES KI-41 |

**08-A 结论**：核心问题已定位并修复；残余少量增长已记录为未关闭问题，不阻塞进入 08-B。