# Phase 05 基线审计报告（v0.7.0 → v0.8.0）

- 日期：2026-12-29（Asia/Shanghai）
- 审计对象：`E:\开放世界`（本地仓库）↔ `https://github.com/ghjxyc/Project-Everworld`
- 结论位置：本阶段后续报告 `PHASE_05A_REPORT.md`、`PHASE_05B_REPORT.md`、`PHASE_05C_REPORT.md`、`PHASE_05_FINAL_REPORT.md`
- 证据口径：本报告把每条结论标注为 **代码检查 / 自动化测试 / 浏览器实测 / 历史报告 / 尚未验证** 之一。历史报告中的数字只有在本次审计重新执行后才会升级为“本次确认”。

---

## 1. 仓库与版本状态

| 项目 | 审计结果 | 口径 |
| --- | --- | --- |
| 本地分支 | `main`，工作区干净（`git status` 无改动） | 代码检查（本次执行） |
| 当前 HEAD | `38f5a8e`（Merge branch 'develop'） | 代码检查（本次执行） |
| 远程一致 | `git fetch --all --prune`（经本地代理 `http://127.0.0.1:10808`）后 `main` 与 `origin/main` 一致；`origin/develop` = `8ed2304` | 代码检查（本次执行） |
| 已有分支 | `main`、`develop`、12 条历史 `feature/*`；本阶段新增 `phase/05-a-quality`、`phase/05-b-visual`、`phase/05-c-integration` | 代码检查（本次执行） |
| 推送凭据 | `git push --dry-run origin main` 返回 `Everything up-to-date`，https 经代理可推送 | 代码检查（本次执行） |
| 版本基线 | `package.json` `0.7.0`；`SAVE_VERSION = 6`；快照字符串 `phase04c-wetland` | 代码检查 |
| GitHub Actions | 本次审计时 GitHub REST API 匿名配额返回 403（rate limit），未能重新查询最近 run；历史报告记录 main `5a1aa1d` 的 CI #40、Pages #8 成功 | 历史报告（本次未重新确认） |
| GitHub Pages | `https://ghjxyc.github.io/Project-Everworld/` 返回 HTTP 200；HTML 引用的入口脚本为 `assets/index-CgDtwN0u.js` / `three-vendor-BgSYppFO.js` / `index-e1GGJlkE.css`，与本次在本地执行 `npm run build` 生成的产物文件名完全一致 → 线上当前代码 = v0.7.0 本地构建 | 浏览器/网络实测（本次执行） |

### 1.1 工程架构（代码检查）

- 技术栈：TypeScript 6（strict）+ Three.js `^0.188.0` + Vite 8.4.6 + Vitest 5.1.2 + Playwright Core 1.66.1 + ESLint 10；
- `src/core/`：纯逻辑（math / collision / combat / ecs / store / perf / environment）；
- `src/game/`：`app.ts`（约 4,620 行，唯一编排层）+ 40 余个职责模块（world/terrain/sky/nature/structures/character/player/playerCombat/enemySystem/npcSystem/inventory/items/quests/dialogues/proficiency/save/storage/ui/minimap/assets 等）；
- 渲染链：`EffectComposer → RenderPass → UnrealBloomPass(0.34,0.55,0.68) → OutputPass`，ACES Filmic，PCF 2048 阴影，PMREM 程序化暮色环境；
- 打包：Vite 手动 codeSplitting 将 `three` 拆为 `three-vendor`，应用为 `index-*.js`，构建成功（本次 `npm run ci` 实测）：
  - `dist/index.html` 17.08 kB / gzip 4.32 kB
  - `dist/assets/index-e1GGJlkE.css` 35.82 kB / gzip 8.69 kB
  - `dist/assets/index-CgDtwN0u.js` 334.13 kB / gzip 113.63 kB
  - `dist/assets/three-vendor-BgSYppFO.js` 594.90 kB / gzip 146.43 kB
- 公共静态资源：`public/` 仅有 `favicon.svg`（957 B）；`src/`、`public/` 下**不存在任何** `.glb/.gltf/.png/.jpg/.webp/.hdr/.mp3/.wav` 二进制资产。

---

## 2. 本次执行的验证

| 项目 | 结果 | 口径 |
| --- | --- | --- |
| `npm run lint` | 0 错误 0 警告 | 自动化测试（本次） |
| `npm run typecheck` | `tsc --noEmit` 0 错误 | 自动化测试（本次） |
| `npm test`（Vitest） | **21 文件 / 244 项通过**（2.06 s） | 自动化测试（本次） |
| `npm run build` | 成功（65 modules，927 ms） | 自动化测试（本次） |
| 浏览器 E2E（`browser-phase04c-e2e.mjs`） | 历史证据 64/64；本次未重跑（Phase 05 收尾会重跑新门禁） | 历史报告 |
| 历史回归（`browser-phase04c-regression.mjs`） | 历史证据 173/173；本次未重跑 | 历史报告 |
| 有头性能（`perf-phase04c.mjs after`） | 历史证据 `passed=true`；本次未重跑（Phase 05 会重新采样对比） | 历史报告 |
| 线上页面可打开 | HTTP 200，引用文件哈希与本机构建一致 | 网络实测（本次） |

本地测试文件（21）：`collision / core / dialogue / environment / equipment / inventory / npcData / overlay / phase04b / phase04c / player / playerCombat / proficiency / progression / quests / renderBatch / save / terrain / timeOfDay / wetland / worldTime`。

---

## 3. 性能基线（引用 04-C 有头证据，待 Phase 05 复测）

来源：`docs/evidence/phase04c-perf-after.json` 与 `docs/PERFORMANCE.md` §0；环境为 Windows 11 / Edge 159.0.4402.78 有头 1920×1080 / dpr 1 / RTX 5060 Laptop / ANGLE D3D11。

| 指标 | 04-C 基线 | 备注 |
| --- | ---: | --- |
| 默认视角 Draw Calls / Triangles | 836 / 673,486 | 预算上限 933 / 878,000 |
| 湿地遍历 Draw Calls / Triangles | 282 / 299,134 | — |
| 湿地战斗 Draw Calls / Triangles | 776 / 737,892 | — |
| 185 s 长跑 Draw Calls / Triangles | 799 / 741,934 | — |
| `sceneLoadMs` / `wallTimeToPlayingMs` | 2366.8 ms / 3192 ms | 单次测量，未分段归因（KI-30） |
| fps（idle / 湿地战斗 / 长跑） | 224.0 / 190.5 / 237.6 | 240 Hz 面板量化，运行间波动大（KI-25） |
| JS Heap（185 s） | 35.10 → 36.02 MB，前半 40.17 → 后半 40.74 MB（+0.57） | 无对象级归因（KI-27） |
| GPU 帧时间 / 显存 | `null` / `null` | 本机不暴露扩展（KI-11） |

仅来自历史报告；Phase 05-C/D 将用同一脚本口径重新采样并与该基线对比。

---

## 4. 存档与迁移

- `SAVE_VERSION = 6`（`src/game/save.ts`），`parseSaveGame` 接受 v1–v6 并共用同一 `parseCommon + sanitize*` 管线；`migrateSaveGame` 返回 `{save, fromVersion}`。
- v6 内存字段：`progress / stats / settings / combat / world / inventory / life / worldTime / quests / npcs / proficiency / wetland{visited,loreRead,campCleared,captainDefeated,openedChests,dailyDrops} / equipmentUpgrades / daily{day,accepted,lit,completed} / npcChoices`。
- 存储：IndexedDB `everworld-save/saves/slot-1` 为主，localStorage 回退；损坏存档返回 `null` 安全回退新开局。
- Phase 05 视觉升级只替换/增量模型与材质，**计划不修改存档 schema（保持 v6）**。

---

## 5. 视觉资产结构（代码检查）

| 类别 | 现状 | 位置 |
| --- | --- | --- |
| 真实 3D 外部资产 | **0 个** `.glb/.gltf`；全部程序化 | `src/`、`public/` |
| 资产管线 | `ASSET_MANIFEST`（4 条程序化条目）、`loadRiggedGltf`（动态 import GLTFLoader/DRACOLoader）、`createRiggedCharacterSystem`（AnimationMixer 适配）、`validateAssetManifest` — **均未被运行路径调用** | `src/game/assetPipeline.ts`（KI-15） |
| 玩家旅者 | 程序化骨架分组：斗笠、披风、皮甲、剑、提灯（PointLight + Sprite），约 58 个网格，经 `bakeStaticGroup` 合批；`CharacterSystem` 接口 `{group, update, getPosition}` | `src/game/character.ts` |
| 敌人 | 程序化 marauder / sentinel / 变体，共享几何+材质，并按 `enemySystem.ts:982` 在 >55 m 硬切换 `visible` | `src/game/enemySystem.ts` |
| NPC | 3 位程序化人形，按 `npcSystem.ts:400` 在 >58 m 硬切换 `visible` | `src/game/npcSystem.ts` |
| 环境 | 地形、三层远山（顶点色）、天空 shader、水面 shader、InstancedMesh 草丛/野花/树/石 / 芦苇（旧区 1 个 InstancedMesh；湿地 `wetland-reeds` 680 簇 / `wetland-sedge` 3600 簇，芦苇 `castShadow=false`）、程序化建筑与湿地结构（合批后 9 个合并网格） | `world.ts`、`nature.ts`、`structures.ts` |
| 贴图 | 全部 Canvas 程序化贴图（地形细节、光晕、接触阴影、符文、星盘、灯柱光点） | `textures.ts`、`wetlandLamp.ts` |
| 音频 | 全部 Web Audio 程序化合成 | `audio.ts` |
| 视觉规范文档 | `docs/GRAPHICS_PIPELINE_RESEARCH.md`（研究草案）；尚无正式 `ART_PIPELINE.md` | `docs/` |

---

## 6. 重点遗留问题复核（对照实际代码）

| 编号 | 历史描述 | 本次复核 | 口径 |
| --- | --- | --- | --- |
| KI-33 | 战斗中 `E` 被 `playerCombat.phase === 'idle'` 门控 | **仍然存在**：`app.ts:3589` `if (input.consumeInteract() && playerCombat.phase === 'idle')`；`updateInteractionPrompt()` 与 `findInteractionTarget()` 未区分战斗状态，HUD 在非 idle 期间可能显示提示但按 E 无效 | 代码检查 |
| KI-32 | 敌人 >55 m / NPC >58 m 硬剔除、芦苇无阴影 | **仍然存在**：`enemySystem.ts:982` `entity.root.visible = distPlayer <= 55 && (...)`；`npcSystem.ts:400` `runtime.root.visible = ... <= 58`；无滞回、无过渡；`nature.ts:547` `wetlandReeds.castShadow = false` | 代码检查 |
| KI-30 | 首屏加载未分段归因 | **仍然存在**：`app.ts` 仅有 `bootStartedAt` → 首帧 `composer.render` 的 `sceneLoadMs` 总时长，无阶段切分；`initialize()` 中 `storage.load()` 后才进入 title | 代码检查 |
| KI-27 | Heap 长跑无对象级归因 | **仍然存在**：无 CDP Heap Snapshot/Allocation 采样脚本；`docs/evidence` 无 heap snapshot 证据 | 代码检查 |
| KI-15 | GLB 适配器未接线；同名 once 动作不重播；无 gather/craft/rest 动作映射 | **仍然存在**：`assetPipeline.ts:156-173` `if (!clipName || key === currentKey) return;`，且未处理 `gather/craft/rest`、`lanternBoost`/提灯、阴影/材质/材质优化 | 代码检查 |
| KI-06 | 程序化美术为样板、无外部资产 | **仍然存在**（同 §5） | 代码检查 |
| KI-05 | 仅 Edge + RTX 5060 Laptop 单硬件 | **仍然存在**（本阶段仍只有该实机；跨浏览器/低端机不宣称） | 代码检查 |
| KI-11 | GPU 帧时间/显存不可得 | **仍然存在**（沿用 `null` 标注） | 代码检查 |
| KI-25 | 帧率运行间波动大 | 风险保留：本阶段用确定性结构指标 + 多次采样中位数口径记录，不虚报帧率提升 | 历史报告 |
| KI-34 | 新开局出生点自动触发 `landmark:square` | **仍然存在**：`START_POSITION (0,35)` 位于 `square (0,30,r10)` 内，保持既有行为 | 代码检查 |
| KI-35 | lore 面板复用对话 DOM 选择器 | **仍然存在**：迁移/回归脚本依赖 `#dialogue-screen[data-panel-kind=lore]` 等选择器 | 代码检查 |

架构层补充发现（供 05-A/05-B 使用）：

1. `app.ts` 的 `character` 是 `const`，直接 `createCharacter()` 后 `world.scene.add(character.group)`；要做可回退资产切换，需要把角色系统改为可替换句柄（外观根节点交换、保留玩家位置/朝向与动画状态输入），不删除程序化角色代码。
2. `character.ts` 约 1,000 行，含斗笠/披风/剑/提灯 PointLight/Sprite、战斗与生活动作；新 GLB 适配器需要实现同一 `CharacterSystem` 接口并支持 `attack(comboIndex)/heavy/dodge/hurt/dead/gather/craft/rest` 与 `weaponDrawn/lanternBoost` 视图状态。
3. 主循环使用 `composer.render(dt)` 与 `renderer.info` 手动 reset；新资产必须在首帧前完成异步加载或以“加载完成后再切换”方式接入，不得阻塞 `initialize()` 的标题画面。
4. `nature.ts` 中 `wetland-reeds` 是一个 InstancedMesh（680 实例）；环境 GLB 试点可让同一 InstancedMesh 使用 GLB 提取的几何体（无额外 Draw Call），或在保留程序化回退时替换几何体。
5. `structures.ts` 中湿地结构已整体合批为 9 个合并网格；新增独立 GLB 环境物件（石灯/芦苇）应以独立网格或 InstancedMesh 加入，不破坏既有合批与碰撞。

---

## 7. Phase 05 计划修改的模块与文件

| 子阶段 | 计划改动 |
| --- | --- |
| 05-A | 新增 `src/game/interactionRules.ts`（纯函数：战斗交互规则/提示后缀）、`src/game/lod.ts`（滞回 + 淡入/阴影分级纯函数）；改 `app.ts`（交互提示与执行共用规则、HUD 提示与执行一致、boot 分段计时、QA API 扩展、角色/环境资产挂点占位）、`enemySystem.ts` / `npcSystem.ts`（LOD 滞回与过渡，去掉硬剔除）、`nature.ts`（湿地芦苇 LOD/阴影策略）；新增 `tests/interactionRules.test.ts`、`tests/lod.test.ts`；新增 `scripts/browser-phase05a-e2e.mjs`、`scripts/perf-phase05.mjs`、`scripts/memory-phase05.mjs`（5 分钟 + CDP Heap Snapshot 归因）。 |
| 05-B | 新增 `ART_PIPELINE.md`、`tools/assetgen/`（零依赖 Node GLB 2.0 生成器：骨骼蒙皮 + 动画 + PBR 材质 + 顶点色，原创几何）；生成 `public/assets/models/traveler-rigged.glb`、`wetland-stone-lantern.glb`、`wetland-reed-cluster.glb`（+ 授权与来源记录 `public/assets/models/ASSET_SOURCES.md`）；改 `assetPipeline.ts`（修复 once 重播、clip 映射、dispose）、`character.ts`（可选 GLB 皮肤挂点/回退）、`structure`/`nature` 接入环境 GLB；新增测试与视觉验收脚本。 |
| 05-C/D | 视觉整合、光照/雾/LOD/回退/存档/首屏/性能/兼容验收；文档与版本 `0.8.0`；GitHub 分支合并、CI、Pages 线上探针 `scripts/pages-phase05-live-probe.mjs`。 |

**不改动**：存档 schema（保持 v6）、世界观与剧情、已确认玩法规则与数值（除非修复缺陷必需）、旧历史证据与旧脚本（只增不改）。

---

## 8. 风险与应对

| 风险 | 影响 | 应对 |
| --- | --- | --- |
| 本机无 Blender/外部建模工具 | 无法使用 DCC 导出 | 采用**自有原创程序化 GLB 生成器**（Node 零依赖，按 glTF 2.0 规范写二进制），几何/骨骼/动画/材质全部原创，无版权风险；保留程序化角色回退 |
| 新角色 GLB 与既有动作/碰撞/镜头不一致 | 穿地、动画错乱、动作丢失 | 复用 `CharacterSystem` 接口与玩家物理半径；GLB 以脚底原点、与程序化角色同高约 1.85 m；只替换外观根节点，不碰 `player.ts`/`playerCombat.ts` 规则；提供回退开关（QA API + 加载失败自动回退） |
| 首屏加载变慢 | 体验回退 | GLB 异步加载（不阻塞标题）；控制三角面/材质数；记录 boot 分段与 `sceneLoadMs` 对比；必要时延迟环境 GLB 到 `requestIdleCallback`/加载完成后替换 |
| 新资产拉高 Draw Calls/三角面 | 突破 933/878k 预算 | 单角色 ≤ 12 个材质网格（合批为少量 draw call）、单环境资产多材质 ≤ 4、芦苇复用 InstancedMesh；性能脚本闸门复测 |
| 无头环境下性能/内存噪声 | 结论失真 | 沿用有头 Edge 1920×1080 口径；内存用 CDP 做 5 分钟长跑 + 2 次 Heap Snapshot 对象级对比，如实标注残余限制 |
| 远程 CI 无法查询（API 限流） | 无法回填 run 号 | 通过网页 HTML/`gh` 或重试 API；如实记录不可得项，不编造 run 号 |
| 工作区已有用户改动 | 覆盖风险 | 本次审计确认 `git status` 干净；后续每次提交前检查并只提交本阶段相关文件 |

---

## 9. 审计结论

项目基线 `v0.7.0` 的工程状态、单测与构建全部通过（本次实测），线上 Pages 与本地构建一致；KI-33 / KI-32 / KI-30 / KI-27 / KI-15 均经代码复核确认仍然存在，构成 Phase 05-A 的直接工作项；项目目前没有任何二进制 3D 资产，`assetPipeline.ts` 具备可扩展接口但未接线，构成 Phase 05-B 的起点。审计完成，直接进入 Phase 05-A。