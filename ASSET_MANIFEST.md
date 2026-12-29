# Asset Manifest

- 更新时间：2026-12-29
- 当前阶段：Phase 01
- 结论：**尚无游戏美术/音频/3D 资源**；当前仅有自绘启动页样式、SVG 图标与开发依赖。

## 1. 项目自产资源

| 资源 | 路径 | 作者/来源 | 许可/限制 | 状态 |
| --- | --- | --- | --- | --- |
| 启动基线页样式与布局 | `src/style.css`、`src/main.ts` | 本项目生成 | 项目自产；纯 CSS/HTML，无外部图片/字体 | 占位视觉，非最终美术 |
| 矢量图标 | `public/favicon.svg` | 本项目自绘 | 项目自产；简单几何图形 | 可用，非最终品牌定稿 |
| 浏览器冒烟截图 | `docs/evidence/phase01-smoke.png` | 本地无头 Edge 实测生成 | 测试证据，不是游戏截图 | `VERIFIED` |
| 冒烟结果 JSON | `docs/evidence/phase01-smoke.json` | 本地脚本实测生成 | 测试证据 | `VERIFIED` |

字体仅使用系统字体栈（Segoe UI / Microsoft YaHei / Georgia 等），未打包或分发任何字体文件。

## 2. 直接代码依赖

版本与许可证读取自已安装包的 `package.json` 字段。

| 包 | 版本 | 许可证 | 用途 | 运行时分发 |
| --- | --- | --- | --- | --- |
| `three` | 0.188.0 | MIT | 3D 渲染库 | 当前仅使用 `REVISION` 常量；后续打包需保留版权与许可声明 |
| `vite` | 8.4.6 | MIT | 开发服务器与生产构建 | 否 |
| `typescript` | 6.0.3 | Apache-2.0 | 类型检查 | 否 |
| `vitest` | 5.1.2 | MIT | 单元测试 | 否 |
| `eslint` | 10.17.0 | MIT | 代码检查 | 否 |
| `@eslint/js` | 10.0.1 | MIT | ESLint 推荐规则 | 否 |
| `typescript-eslint` | 8.79.0 | MIT | TypeScript ESLint 支持 | 否 |
| `globals` | 17.15.1 | MIT | ESLint 全局变量定义 | 否 |
| `@types/three` | 0.188.0 | MIT | Three.js 类型声明 | 否 |
| `@types/node` | 22.20.8 | MIT | Node 类型声明 | 否 |
| `playwright-core` | 1.66.1 | Apache-2.0 | 驱动本机 Edge 做浏览器冒烟 | 否 |

## 3. 外部美术/音频/模型资源

| 类别 | 数量 | 说明 |
| --- | ---: | --- |
| 外部 3D 模型 | 0 | 未使用 |
| 外部贴图/图片 | 0 | 未使用 |
| 外部音频/音乐 | 0 | 未使用 |
| 外部字体 | 0 | 未打包 |
| 商用素材 | 0 | 未采购 |

## 4. 发布前合规待办

- 接入正式构建的第三方库若打包进产物，生成并随附 `THIRD_PARTY_NOTICES`（至少包含 Three.js MIT 版权与许可全文）。
- 后续每新增模型、贴图、音频、字体或工具，都在本表登记来源、作者、许可证、商业使用、署名与限制。
- 禁止将来源不明或仅“网上可下载”的素材直接放入项目。