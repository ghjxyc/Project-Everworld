# 3D 资产来源与授权记录（Asset Sources & Licenses）

- 更新时间：2026-12-30（v1.3.0 / Phase 10）
- 结论：当前仓库内 8 个 GLB 资产均为 **Project Everworld 原创作品（author-owned）**，由仓库内零依赖生成器生成，无任何第三方几何、贴图、动作或字体。
- Phase 09 / Phase 10 资产变动：**0 个新外部或生成资产**。Phase 09 的霜垣支线/谜题构件/粒子均为 `frostveil.ts` 程序化几何与 `Points`；Phase 10 的星岚 NPC 手势/招呼/闲谈、湿地芦苇风摆/萤火/涟漪、霜垣风尘降采样均复用既有 GLB/程序化几何/材质与 WebAudio 节点（萤火为无贴图 `PointsMaterial`，涟漪共享 `RingGeometry`，芦苇风摆仅注入顶点 shader），未引入贴图、音频文件、第三方模型或参考图片。8 个 GLB 的路径、字节数与 sha256 与 Phase 09 一致（`asset-manifest.generated.json` 未改），Phase 10 专项 E2E 与线上探针继续校验 8 个 GLB HTTP 200 与程序化 fallback。

| 文件 | 用途 | 生成来源 | 许可证 / 授权 | 允许修改与发布 | 统计（生成时） |
| --- | --- | --- | --- | --- | --- |
| `public/assets/models/traveler-rigged.glb` | 玩家旅者骨骼蒙皮角色皮肤（14 clip） | `node tools/assetgen/build-assets.mjs` ← `build-traveler.mjs` + `geometry.mjs` + `glb.mjs` | Original work — Project Everworld (author-owned) | 是（随项目仓库与 GitHub Pages 发布） | 627,500 B / 2,960 tris / 11 primitives / 23 bones / 14 clips；sha256 `0ad0cb29db69242f37a74e23c5079b46d035915cb78faba9af35d5ffba807d1e` |
| `public/assets/models/wetland-stone-lantern.glb` | 沉星渡湿地石灯（渡口栈桥、芦苇栈道、残塔前，5 实例） | 同上（`build-assets.mjs`） | 同上 | 是 | 48,360 B / 456 tris / 3 材质；sha256 `1faf395faf7280ee033ee43db709f6f9e61e37d770d83eefb6a5f5220be3c2f7` |
| `public/assets/models/wetland-reed-cluster.glb` | 沉星渡湿地芦苇簇（替换 `wetland-reeds` InstancedMesh 几何，680 实例） | 同上（`build-assets.mjs`） | 同上 | 是 | 12,972 B / 98 tris / 1 材质（vertexColors）；sha256 `91040660dd26875e64619af154d3d5daec503193f0e93c7cf3bf35e9d28ba000` |
| `public/assets/models/npc-keeper.glb` | 星岚守望者岑岚 NPC 骨骼蒙皮角色皮肤（Idle/Walk/Talk/Turn/Rest 5 clip）；程序化 keeper 保留为 fallback | `node tools/assetgen/build-assets.mjs` ← `build-keeper.mjs` + `geometry.mjs` + `glb.mjs` | Original work — Project Everworld (author-owned) | 是 | 479,976 B / 2,788 tris / 10 primitives / 10 材质 / 23 bones / 5 clips；无纹理贴图；sha256 `3ed1a088160fe94ecfffe3d01af93393c1c7c1f084a92ef8bb181c1de2c03a43` |
| `public/assets/models/mire-marauder.glb` | 沉星渡湿地游荡者 `mire-marauder` 敌人骨骼蒙皮皮肤（Idle/Walk/Chase/Alert/Attack/Hit/Stagger/Death 8 clip）；4 个实例独立材质克隆，程序化 marauder 保留为 fallback | `node tools/assetgen/build-assets.mjs` ← `build-mire-marauder.mjs` + `geometry.mjs` + `glb.mjs` | Original work — Project Everworld (author-owned) | 是 | 448,080 B / 2,320 tris / 10 primitives / 10 材质 / 23 bones / 8 clips；无纹理贴图；sha256 `cbcbbe182a2f65b36a5775ac763a30869fc598225afc5c5bb9acbb670799c601` |
| `public/assets/models/npc-artisan.glb` | 星岚工坊匠人闻砚 NPC 骨骼蒙皮角色皮肤（Idle/Walk/Talk/Turn/Rest/Work 6 clip）；程序化闻砚保留为 fallback | `node tools/assetgen/build-assets.mjs` ← `build-artisan.mjs` + `geometry.mjs` + `glb.mjs` | Original work — Project Everworld (author-owned) | 是 | 529,204 B / 3,044 tris / 10 primitives / 10 材质 / 23 bones / 6 clips；无纹理贴图；sha256 `e4d1b936c1c307faee14c76ea96e5fc37a5c5a32402f0f5d741ade2111ff81f0` |

| `public/assets/models/frostveil-observatory-arch.glb` | 霜垣盐原旧观星台星晷拱门（单实例，地标与探索终点） | `node tools/assetgen/build-frostveil.mjs` ← `geometry.mjs` + `glb.mjs` | Original work — Project Everworld (author-owned) | 是 | 133,904 B / 1,148 tris / 2 材质（石/星铜，vertexColors）；无纹理贴图；sha256 `9d2bfebf95a432173da17242ffb40b4f4470e90c6466b7455bf434803c6f0b7b` |
| `public/assets/models/frostveil-salt-spire.glb` | 霜垣盐原晶盐簇（InstancedMesh 72 实例，盐镜盆地/听风脊） | 同上（`build-frostveil.mjs`） | 同上 | 是 | 16,576 B / 128 tris / 1 材质（vertexColors）；无纹理贴图；sha256 `ac3e286ab81603fdf8d3ba9107bb13358015704c6c8d56429e61df3ab93e9193` |

- 生成清单与校验：`public/assets/models/asset-manifest.generated.json`（8 个 GLB 的 bytes / tris / sha256 / 授权；Phase 08 两条由 `build-frostveil.mjs` 补充登记）。
- 运行时清单：`src/game/assetPipeline.ts` 的 `ASSET_MANIFEST` 中五条 `kind: 'gltf'` 条目，`license` 字段与上表一致。
- 第三方依赖/使用许可：所有生成器仅依赖仓库内 `tools/assetgen/{glb,geometry}.mjs`；无外部模型、贴图、字体、付费资源；许可为项目作者所有，随仓库与 GitHub Pages 发布。
- fallback 方案：`npc-keeper.glb` 缺失、解析失败或动画 clip 异常时，`npcSystem` 保留程序化 keeper 模型与既有四时段/对话/任务/存档逻辑；`npcAsset.ts` 对缺失 clip 逐个跳过并至少播放可用 clip。
- 程序化回退资产（`character.ts`、`nature.ts`、石灯 fallback）仍为仓库内原创代码，未被删除。
- `frostveil` 回退：`salt-spire` 或 `observatory-arch` GLB 加载失败/超时/解析异常时，`frostveil.ts` 使用程序化盐晶几何、程序化观星台石拱与圆环，保留碰撞、交互、探索闭环与存档（见 `PHASE_08_C_REPORT.md` 阻断请求实测）。
- 历史/第三方资产：无。若后续添加外部资产，必须在本文件登记来源、作者、许可证、是否允许修改与再分发，并保留对应许可证文本。