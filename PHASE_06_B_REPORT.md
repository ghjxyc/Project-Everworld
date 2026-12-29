# Phase 06-B 报告：NPC 真实 3D 资产试点（岑岚）

- 日期：2026-12-30；分支 `phase/06-b-npc-assets`；目标版本线 v0.9.0；存档保持 v6（无新增持久化字段）
- 证据：`public/assets/models/npc-keeper.glb`、`tools/assetgen/build-keeper.mjs`、`src/game/npcAsset.ts`、`tests/phase06b.test.ts`、`docs/evidence/phase06b-e2e.json`、`phase06b-keeper-*.png`

## 1. 试点选择

选择 **岑岚（星岚守望者，id `keeper`）**：位于星岚驿核心广场、玩家最早接触的 NPC，承担主线/日常引导，四时段日程完整，是验证 NPC GLB 管线最合适的对象；其宽檐帽 + 长袍 + 长杖轮廓也与程序化模型保持辨识一致。

## 2. 资产设计（原创）

- 世界观：东方幻想 × 星象守望者；深青长袍 `#214247`、暗青内襟 `#152c31`、哑金镶边 `#d6b170`、亚麻披肩 `#c9c0a2`、皮革腰包 `#4a382a`、发髻/侧发 `#2c3138`、肤色 `#e7c3a1`、右手木杖 + 金箍 + 暖金星核（Glow `#ffcf8a`）。
- 轮廓：宽檐斗笠（16 段车削 + 帽冠 + 金带 + 帽星）、及踝长袍/裙摆、前后襟、肩披、星扣、腰包、额前金环、宽袖口、长靴、长杖；`+Z` 前向与 NPC yaw 约定一致。
- 技术：2,788 tris / 10 primitives / 10 材质 / 23 骨骼 / 5 clips / 479,976 B；零外部贴图与第三方资产；23 骨骼（Root/Hips/Spine/Chest/Neck/Head/Shoulder/UpperArm/ForeArm/Hand/Thigh/Shin/Foot L/R + CapeUpper/Mid/Lower），按骨段反距离双权重蒙皮。
- 动画：Idle 2.8s、Walk 1.15s、Talk 2.0s（左手叙述 + 点头 + 身体轻转）、Turn 0.85s（原地重心转 + 头肩扫）、Rest 3.4s。

## 3. 接入与保护

- `src/game/npcAsset.ts`：`createKeeperAssetSkin` 统计网格/三角面/材质/缺失 clip；状态路由：talking→Talk，moving→Walk（timeScale 0.72–1.35），rest→Rest，原地转身 turnTimer>0.02→Turn（LoopOnce 同步进度），否则 Idle；缺 clip 自动回退到可用 clip；Glow 随 nightFactor 增强（0.72–1.67×）；`dispose` 停 mixer、释放材质并清理 asset。
- `npcSystem.ts`：新增 `attachSkin/detachSkin/getSkinStates`，只把皮肤根挂到既有 runtime.root 下并隐藏程序化 rig；重建 shadow LOD controller；`applyPose` 由实际 yaw 变化驱动 turnTimer。原有四时段日程、锚点/巡逻、对话/分支、任务、交互距离、LOD 滞回、碰撞、存档 v6 均未改写。
- `app.ts`：旅者资产加载完成后加载 keeper（关键资源优先），标题显示时预取 `npc-keeper.glb`；`getAssetState().npcs.keeper` 暴露 status/mode/clips/missing/triangles/loadMs/activeClip/error；`setNpcAssetMode('auto'|'procedural')`；失败仅 `console.warn` 并保持程序化模型。
- 资产管线：`npc-keeper.glb` 加入 `npcs:build` 生成流程、`ASSET_MANIFEST`、`asset-manifest.generated.json`、`ASSET_SOURCES.md`。

## 4. 测试结果

| 项目 | 结果 | 证据 |
| --- | --- | --- |
| 本地 `npm run ci`（lint/tsc/Vitest/build） | **PASS**，25 文件 / 272 项 | `docs/evidence/phase06-ci.log` |
| `tests/phase06b.test.ts` | **PASS 3/3**（GLB 头/骨骼/5 clip/Glow 材质；状态路由与夜间发光；缺 clip 退化） | Vitest |
| `scripts/browser-phase06b-e2e.mjs`（有头 Playwright，真实构建产物） | **PASS 12/12**，consoleErrors=0 | `phase06b-e2e.json`、4 张截图 |
| fallback（route.abort 拦截 keeper GLB） | fallback/procedural，仍可对话，无 page error | 同上 |

## 5. 遗留与边界

- 无头浏览器 E2E 不等同真人试玩；仅截图抽查 Idle/Talk，Walk/Turn/Rest 未逐帧视频验收。
- 尚未在 06-B 阶段重跑完整 13 阶段性能；keeper 仅 1 个蒙皮实例（2,788 tris），在 06-D 性能验收中复核湿战斗/长跑预算与帧时间。
- keeper 的 LOD 继承原 NPC 显隐/阴影分级，未单独为 NPC 加骨骼动画降频（单实例成本低；06-C 对多敌人实现降频）。

## 6. 结论

06-B 完成：原创岑岚 GLB 进入真实游戏，正常加载、对话触发、模式切换与 GLB 缺失 fallback 全部实测通过，既有 NPC 玩法与存档未破坏。具备开工 06-C 条件。