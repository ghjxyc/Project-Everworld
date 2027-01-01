# Asset Manifest

- 更新时间：2027-01-01（v2.0.0 正式版 — 合规与许可文件落地；资产基线沿用 v1.10.0 / 音频升级）
- 当前阶段：v1.10.0 — 音频资源升级（不改玩法/剧情/存档；`SAVE_VERSION = 6`）
- 当前资产事实（以此为准，下方 §1 表格为 Phase 03-C 历史快照）：仓库内共有 **8 个原创 GLB**（`traveler-rigged.glb`、`wetland-reed-cluster.glb`、`wetland-stone-lantern.glb`、`npc-keeper.glb`、`npc-artisan.glb`、`mire-marauder.glb`、`frostveil-salt-spire.glb`、`frostveil-observatory-arch.glb`，全部 author-owned，由 `tools/assetgen/` 生成，详见 `public/assets/models/ASSET_SOURCES.md` 与 `public/assets/models/asset-manifest.generated.json`）＋ **131 条静态语音 MP3**（v1.10.0 起由 Kokoro-82M-v1.1-zh 离线生成，Apache-2.0）＋ **6 首循环配乐 MP3**（ACE-Step 1.5 `acestep-v15-turbo` 离线生成，MIT）；其余场景/植被/生态/UI/程序化环境音与反馈音均为仓库内代码程序化生成或 WebAudio 合成；**无任何外部模型、贴图、字体文件入库；无第三方采样/素材**。

## 1. 项目自产资源（运行时代码生成，无独立二进制文件）

| 类别 | 生成位置 | 方式 | 状态 / 限制 |
| --- | --- | --- | --- |
| 地形高度场与着色 | `src/game/terrain.ts`、`world.ts` | 确定性噪声 + 顶点色 + Canvas 细节贴图 | 程序化样板，可继续提质 |
| 远山 | `src/game/world.ts` | 三层环形山脊几何 + 顶点色 + 雾融 | 程序化；Phase 05 可再提质 |
| 天空 / 水面 / 光尘 / 星点 | `src/game/sky.ts`、`timeOfDay.ts` | GLSL shader + Sprite/Points + 连续昼夜调色纯函数（17:30 保留 03-B 暮色配方；动态太阳/云/雾/水色/星点/浮尘） | 程序化，已实机验证；有头跨夜→黎明→白昼采样 |
| 树 / 草 / 花 / 石 / 芦苇 | `src/game/nature.ts` | 扰动几何 + InstancedMesh + 风摆 shader 注入 | 程序化样板，近景偏风格化 |
| 广场 / 星门 / 信标 / 亭 / 观测站 / 桥 / 灯柱 / 围栏 / 夜间石灯 | `src/game/structures.ts` | Three.js 基础几何体 + 程序化材质 + Canvas 贴图 + 自定义 portal/符文 shader；夜间灯柱自发光、石灯 `PointLight`、亭灯强度随 `nightFactor` 变化 | 程序化，已实机验证 |
| 日程 NPC ×3（岑岚/闻砚/云朔） | `src/game/npcSystem.ts`、`npcData.ts` | 程序化分段人形：袍服/披肩/腰带/手/头/发髻/斗笠或兜帽/工具/夜间提灯；共享 PBR 材质；四时段确定性锚点/往返巡逻路径；共享 ECS（`transform/npc/schedule`）与动态圆碰撞 | 程序化样板（非最终写实高模）；NPC 近景可读，`assetPipeline.ts` 可替换表现层 |
| Canvas 贴图 | `src/game/textures.ts` | 地形细节、光晕、接触阴影、符文、星盘广场贴图 | 运行期由 Canvas2D 生成，无图片文件 |
| 角色“旅者” | `src/game/character.ts` | 升级版程序化分段骨架 + PBR `MeshPhysicalMaterial` + 斗笠/肩甲/膝甲/围巾/灯笼/挎包/剑鞘/右手绘制剑 + 挥砍残影 `bladeTrail` + 12×14 披风风摆；动作覆盖 idle/walk/run/sprint/air/land/attack0-2/heavy/dodge/hurt/dead + **gather/craft/rest（03-B）**；腰间提灯新增真实 `PointLight`（灯油增益 0.9/4.6→13.5/12.5） | 程序化样板（可读、非最终写实美术）；GLB 适配架构已就绪 |
| 采集资源节点 ×7（星辉草/星铁矿/沉霜木） | `src/game/resourceNodes.ts` | 共享 PBR 材质 + 分簇几何：星辉草（发光星徽/叶片/光晕）、星铁矿（岩簇/矿脉晶体）、沉霜木（倒木/年轮/霜晶）；地面光环、耗尽/重生缓动过渡、摇动、加性光晕 Sprite；静态部分 `bakeStaticGroup` 合并；3 套图标同时用于 UI 内联 SVG | 程序化统一暮色风格；非最终写实高模；节点实体接入共享 ECS 与碰撞 |
| 生活站点 ×2（星岚工坊 / 驿火休憩处） | `src/game/lifeStations.ts` | 工坊：木棚架/工作台/工具架/铁砧锤/炭炉与玻璃瓶药剂/灯笼/侧桶，动态炭火与暖光；休憩处：石圈营火/三脚架吊锅/长凳/柴堆/灯笼/柔和光晕，休憩时火光 ×1.35；静态部分 `bakeStaticGroup` 合并 | 程序化统一风格；含真实 `PointLight` 动画；接入共享 ECS 与碰撞 |
| 背包/工作台/对话/任务札记面板与图标 | `src/game/ui.ts`、`index.html`、`src/style.css` | 原生 DOM/CSS（03-C 新增墨绿—石青—旧金对话/札记/时钟/追踪样式）；12 格行囊、护符装备栏、详情/属性统计、操作按钮、配方面板/材料计数/进度条/禁用态、HUD 行囊/提灯倒计时/世界时钟/任务追踪、对话逐句与选项、星岚札记列表、休憩闪光；自绘内联 SVG 物品/任务图标 | 深墨绿—石青—旧金风格；未使用外部图标/字体；`ID` 复用见 `KNOWN_ISSUES.md` KI-21 |
| 敌人（苔铠游荡者 ×2、星辉哨兵 ×1）与营地道具 | `src/game/enemySystem.ts` | 程序化分段几何 + PBR 材质 + 受击闪白/倒地；符文石/立石/破旗/篝火/木箱 | 当前偏方块化、可读性优先；非最终美术 |
| 环境光（PMREM） | `src/game/environment.ts` | `PMREMGenerator.fromScene` 烘焙程序化暮色穹顶 + 暖太阳 + 冷补光生成环境贴图 | 运行期生成，无 HDR 文件；03-C 昼夜环境按 7 Hz 调曝光/Bloom/光色，不逐帧重建 PMREM |
| 环境音与反馈音 | `src/game/audio.ts` | Web Audio 振荡器/噪声/滤波/延迟合成；03-A 战斗音效；03-B 采集/制作/物品/装备/休憩/拒绝；03-C 新增夜间环境音层随 `timeOfDay` 淡入 | 无音频文件；已实测 AudioContext running |
| 证据（Phase 03-C） | `docs/evidence/phase03c-*.png`（67 张：E2E 18 + 回归 43 + 有头 6）、`phase03c-smoke.json`、`phase03c-regression.json`、`phase03c-perf-headed.json` | 无头 Edge 1440×900 专用 E2E 73/73 + 历史回归 173/173；有头 Edge 1920×1080 6 阶段性能采样 | 测试证据，真实渲染画面与实测数据；旧 phase01/02/03a/03b 证据零修改 |
| UI 视觉与舆图 | `index.html`、`src/style.css`、`src/game/ui.ts`、`minimap.ts` | 原生 DOM/CSS/Canvas2D；Phase 03-A 血条/敌人条/伤害数字层/F3 性能面板；Phase 03-B 背包/装备/工作台/HUD 行囊与提灯/休憩闪光 | 深墨绿—石青—旧金纸质舆图风；非模板 UI |
| 矢量图标 | `public/favicon.svg`、`ui.ts` 内联物品 SVG | 项目自绘 SVG | 可用，非最终品牌定稿 |
| 实机证据（Phase 03-B） | `docs/evidence/phase03b-*.png`（48 张：功能 20 + 回归 23 + 有头 perf 5）、`phase03b-smoke.json`、`phase03b-perf-headed.json` | 无头 Edge 1440×900 冒烟（173/173）+ 有头 Edge 1920×1080 性能采样（5 阶段） | 测试证据，真实渲染画面与实测数据；旧 phase01/02/03a 证据未覆盖 |
| 实机证据（Phase 03-A） | `docs/evidence/phase03a-*.png`（14 张）、`phase03a-smoke.json`、`phase03a-perf-headed.json` | 无头 Edge 1440×900 冒烟 + 有头 Edge 1920×1080 性能采样 | 历史阶段证据，保持未改动 |
| 实机证据（Phase 02） | `docs/evidence/phase02-*.png`（13 张，曾由 Phase 03-A 构建重跑更新）、`phase02-smoke.json` | 无头 Edge 实测生成 | 回归证据（历史） |
| Phase 01 历史证据 | `docs/evidence/phase01-smoke.png`、`phase01-smoke.json` | Phase 01 无头 Edge 实测生成 | 历史占位页证据，非游戏画面 |

字体：UI 仅使用系统字体栈（如宋体/Georgia/Segoe UI/Microsoft YaHei 等），未打包或分发任何字体文件。

## 2. 直接代码依赖

版本与许可证读取自已安装包的 `package.json` 字段。

| 包 | 版本 | 许可证 | 用途 | 运行时分发 |
| --- | --- | --- | --- | --- |
| `three` | 0.188.0 | MIT | 3D 渲染、后处理（EffectComposer/RenderPass/UnrealBloomPass/OutputPass） | 是；发布前需随附 MIT 许可声明 |
| `vite` | 8.4.6 | MIT | 开发服务器与生产构建 | 否 |
| `typescript` | 6.0.3 | Apache-2.0 | 类型检查 | 否 |
| `vitest` | 5.1.2 | MIT | 单元测试 | 否 |
| `eslint` | 10.17.0 | MIT | 代码检查 | 否 |
| `@eslint/js` | 10.0.1 | MIT | ESLint 推荐规则 | 否 |
| `typescript-eslint` | 8.79.0 | MIT | TypeScript ESLint 支持 | 否 |
| `globals` | 17.15.1 | MIT | ESLint 全局变量定义 | 否 |
| `@types/three` | 0.188.0 | MIT | Three.js 类型声明 | 否 |
| `@types/node` | 22.20.8 | MIT | Node 类型声明 | 否 |
| `playwright-core` | 1.66.1 | Apache-2.0 | 驱动本机 Edge 做浏览器端到端冒烟 | 否 |

## 3. 外部美术/音频/模型资源

| 类别 | 数量 | 说明 |
| --- | ---: | --- |
| 外部 3D 模型 | 0 | 未使用（8 个 GLB 为项目自产 `tools/assetgen/`） |
| 外部贴图/图片 | 0 | 未使用（截图除外，属于测试证据） |
| 外部/生成音频文件 | 137 | 131 条语音 MP3 + 6 首配乐 MP3，**全部由开源模型离线合成**（无第三方录音/采样）；登记见 §3.1；其余环境音与反馈音仍为 Web Audio 合成 |
| 外部字体 | 0 | 未打包 |
| 商用素材 | 0 | 未采购 |
| 敏感凭证 / 密钥 | 0 | 未提交 |

### 3.1 生成式音频资产登记（v1.10.0）

| 资产 | 文件 | 数量 / 体积 | 生成模型（许可） | 生成方式与可复现依据 |
| --- | --- | --- | --- | --- |
| 角色 / Boss 语音（普通话） | `public/audio/voice/<speaker>/*.mp3` + `manifest.json` | 131 条 / **4,946,214 B**（813.6 s） | **Kokoro-82M-v1.1-zh** ONNX fp16（Apache-2.0；推理库 `kokoro-onnx 0.7.0`、普通话音素 `misaki-fork[zh] 0.9.6`） | `tools/voice/voice-script.json`（台词/说话人/声线）+ `tools/voice/build-voice-kokoro.py`；voice map 见 `tools/voice/README.md`；模型文件不入库（`kokoro-v1.1-zh.fp16.onnx` sha256 `a628ea5d…ea08b5`、`voices-v1.1-zh.bin` sha256 `14cb6186…3acd`） |
| 循环配乐（器乐，无人声） | `public/audio/music/<id>.mp3` + `manifest.json`（title / xinglan / wetland / frostveil / boss / ending） | 6 首 / **2,884,381 B**（360.0 s，64 kbps 联合立体声 44.1 kHz） | **ACE-Step 1.5 `acestep-v15-turbo`**（MIT；DiT-only，8 步；`vae`、`Qwen3-Embedding-0.6B` 文本编码器） | `tools/music/music-plan.json`（caption/bpm/调/时长/seed/take/响度）+ `tools/music/generate-music.py` + `tools/music/build-music.py`；完整参数、源文件 sha256 与实测响度见 `tools/music/music-build-report.json`；检查点不入库（`acestep-v15-turbo/model.safetensors` 4,787,825,604 B sha256 `3f6e0797…e422d7`、`vae/diffusion_pytorch_model.safetensors` 337,431,388 B sha256 `da17edb6…9a99b0`、`Qwen3-Embedding-0.6B/model.safetensors` 1,191,586,416 B sha256 `0437e45c…8e23fd`） |

- **署名/披露**：语音与配乐均为 AI 合成；游戏运行时零外部推理、零联网、零费用。`KNOWN_ISSUES.md` KI-54 记录「听感未经人工听校/复听」；`edge-tts` 旧语音（v1.9.0）已全部替换并只保留在仓库外备份，不再随仓库分发（KI-51 关闭）。
- **许可边界**：Kokoro 权重 Apache-2.0、ACE-Step 1.5 代码与权重 MIT，均允许商用与再分发合成结果；生成参数与 seed 已入库以便复现或重新生成。

## 4. 资产管线预留（尚未引入外部文件）

- `src/game/assetPipeline.ts` 不增加运行时依赖（`GLTFLoader`/`DRACOLoader` 来自已安装的 `three` 包），仅在调用 `loadRiggedGltf` 时动态加载；`public/` 当前未放置 `.glb` 或 Draco decoder 文件。
- Phase 03-B 的 `bakeStaticGroup` 仅使用 `three` 自带 `BufferGeometryUtils.mergeGeometries`，无新增依赖；后续接入真实 GLB/PBR 时，节点/站点/角色可保持相同实体与组件接口替换表现层。
- 未来引入真实 GLB、HDRI、压缩贴图、音效/音乐或字体时，必须先登记到本清单（来源、作者、许可证、商业使用、署名与限制）并更新发布前合规待办。

## 5. 发布合规状态（2027-01-01，v2.0.0 正式版已关闭）

- ✅ `THIRD_PARTY_NOTICES.md` 已生成并随构建复制进 `dist/`（Three.js MIT 版权与许可全文；Kokoro-82M-v1.1-zh Apache-2.0 与 ACE-Step 1.5 MIT 的离线生成来源、模型与授权声明、AI 生成披露；开发工具链许可；无外部素材入库）。
- ✅ `LICENSE`（**代码 MIT**，仅覆盖源码配置，明确不含游戏内容）、`CONTENT-LICENSE.md`（游戏内容 © 2027 ghjxyc 保留所有权利）、`PRIVACY.md`（无账号/无遥测/无后端，仅浏览器本地存储）已随 `scripts/copy-release-docs.mjs` 复制进 `dist/` 并随 GitHub Pages 发布。
- ✅ 后续每新增模型、贴图、音频、字体或工具，仍须在本表登记来源、作者、许可证、商业使用、署名与限制。
- ✅ 禁止将来源不明或仅“网上可下载”的素材直接放入项目；若后续引入外部资产，需先评估许可、包体与风格一致性，重大采购需用户确认。