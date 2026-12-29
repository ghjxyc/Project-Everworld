# Changelog

## [0.1.0-phase01] — 2026-12-29

### Added

- Project Everworld 本地工程初始化（`E:\开放世界`）。
- Vite 8 + TypeScript 6（strict）+ Three.js r188 最小依赖基线。
- Phase 01 启动检查页：展示 WebGL2、WebGPU API 暴露、Three.js 版本与下一阶段状态；明确标记为占位页面。
- 运行时能力检测模块 `src/core/environment.ts` 与单元测试。
- 无头 Edge 浏览器冒烟脚本 `scripts/browser-smoke.mjs`，输出 `docs/evidence/phase01-smoke.json` 与 `docs/evidence/phase01-smoke.png`。
- `npm run verify` 质量门：ESLint、类型检查、Vitest、生产构建、浏览器冒烟。
- GitHub Actions CI 工作流 `.github/workflows/ci.yml`（尚未远程运行）。
- 项目文档体系：README、PROJECT_STATUS、PROJECT_ROADMAP、GDD、技术架构、开发规则、任务板、测试报告、已知问题、资源清单、环境审计。
- 自绘 SVG favicon，无外部图片/字体/音频/模型资源。

### Verified

- `npm run lint` 通过。
- `npm run typecheck` 通过。
- `npm run test`：1 个测试文件、3 个测试通过。
- `npm run build` 通过：`dist/index.html`、CSS 4.14 KB、JS 3.60 KB。
- 无头 Edge 159 加载构建产物成功：标题正确、`BOOT OK`、控制台错误 0、WebGL2 可用、截图已保存。

### Not Included

- 没有 3D 场景、角色、玩法、敌人、任务、NPC、音效、存档或任何可玩内容。
- 没有创建 GitHub 远程仓库、推送代码、运行远程 Actions 或部署 GitHub Pages。

### Fixed

- 首次浏览器冒烟出现 1 条 404 控制台错误；定位为缺少 favicon，补充 `public/favicon.svg` 并在 `index.html` 声明后复跑通过。
- 将 WebGPU 检测口径由“存在 API”修正为 `webgpuApi`，避免把 API 暴露误写成实际适配器/渲染支持。