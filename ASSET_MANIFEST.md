# Asset Manifest

- 更新时间：2026-12-29
- 当前阶段：Phase 02 — Core Vertical Slice（v0.2.0）
- 结论：**所有游戏画面、角色、建筑、植被、贴图、音频与 UI 视觉均在本仓库内以代码程序化生成；无任何外部模型、贴图、音频、音乐或字体文件。**

## 1. 项目自产资源（运行时代码生成，无独立二进制文件）

| 类别 | 生成位置 | 方式 | 状态 / 限制 |
| --- | --- | --- | --- |
| 地形高度场与着色 | `src/game/terrain.ts`、`world.ts` | 确定性噪声 + 顶点色 + Canvas 细节贴图 | 程序化样板，可继续提质 |
| 远山 | `src/game/world.ts` | 三层环形山脊几何 + 顶点色 + 雾融 | 程序化；Phase 05 可再提质 |
| 天空 / 水面 / 光尘 | `src/game/sky.ts` | GLSL shader + Sprite/Points | 程序化，已实机验证 |
| 树 / 草 / 花 / 石 / 芦苇 | `src/game/nature.ts` | 扰动几何 + InstancedMesh + 风摆 shader 注入 | 程序化样板，近景偏风格化 |
| 广场 / 星门 / 信标 / 亭 / 观测站 / 桥 / 灯柱 / 围栏 | `src/game/structures.ts` | Three.js 基础几何体 + 程序化材质 + Canvas 贴图 + 自定义 portal/符文 shader | 程序化，已实机验证 |
| Canvas 贴图 | `src/game/textures.ts` | 地形细节、光晕、接触阴影、符文、星盘广场贴图 | 运行期由 Canvas2D 生成，无图片文件 |
| 角色“旅者” | `src/game/character.ts` | 分段几何体 + 披风动态网格 + 分层动画 | 程序化样板，非最终写实美术 |
| 环境音与反馈音 | `src/game/audio.ts` | Web Audio 振荡器/噪声/滤波/延迟合成 | 无音频文件；已实测 AudioContext running |
| UI 视觉与舆图 | `index.html`、`src/style.css`、`src/game/ui.ts`、`minimap.ts` | 原生 DOM/CSS/Canvas2D | 深墨绿—石青—旧金纸质舆图风；非模板 UI |
| 矢量图标 | `public/favicon.svg` | 项目自绘 SVG | 可用，非最终品牌定稿 |
| 实机截图与冒烟 JSON | `docs/evidence/phase02-*.png`（13 张）、`phase02-smoke.json` | 本地无头 Edge 实测生成 | 测试证据，真实渲染画面 |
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
| 外部 3D 模型 | 0 | 未使用 |
| 外部贴图/图片 | 0 | 未使用（截图除外，属于测试证据） |
| 外部音频/音乐 | 0 | 未使用；全部 Web Audio 合成 |
| 外部字体 | 0 | 未打包 |
| 商用素材 | 0 | 未采购 |
| 敏感凭证 / 密钥 | 0 | 未提交 |

## 4. 发布前合规待办

- 打包产物包含 Three.js，发布前生成并随附 `THIRD_PARTY_NOTICES`（至少包含 Three.js MIT 版权与许可全文）。
- 后续每新增模型、贴图、音频、字体或工具，都在本表登记来源、作者、许可证、商业使用、署名与限制。
- 禁止将来源不明或仅“网上可下载”的素材直接放入项目；若 Phase 03+ 考虑引入外部资产，需先评估许可、包体与风格一致性，重大采购需用户确认。