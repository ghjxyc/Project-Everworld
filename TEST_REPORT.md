# Test Report

- 测试对象：Project Everworld Phase 01 本地工程基线（v0.1.0）
- 测试时间：2026-12-29 12:13–12:14（Asia/Shanghai）
- 测试环境：Windows；PowerShell 7.6.4；Node v22.23.2；npm 10.9.8；Microsoft Edge 159.0.4402.78；NVIDIA RTX 5060 Laptop GPU / i9-13900HX / 15.7 GB RAM
- 工作目录：`E:\开放世界`

## 1. 最终验证结果

执行命令：`npm run verify`，退出码 **0**。

| 步骤 | 结果 | 实测证据 |
| --- | --- | --- |
| ESLint | **PASS** | `eslint .` 无报错、无警告 |
| TypeScript | **PASS** | `tsc --noEmit` 退出码 0 |
| Vitest | **PASS** | 1 个测试文件，3 / 3 测试通过（3 ms） |
| Vite build | **PASS** | 8 个模块转换；构建耗时 131 ms |
| 无头 Edge 冒烟 | **PASS** | 预览服务器 `http://127.0.0.1:4173/` 真实加载，控制台错误 0 |

### 构建产物

| 文件 | 大小 | gzip |
| --- | ---: | ---: |
| `dist/index.html` | 0.67 KB | 0.42 KB |
| `dist/assets/index-D8kd2_Hm.css` | 4.14 KB | 1.62 KB |
| `dist/assets/index-BwSU4jUg.js` | 3.60 KB | 1.81 KB |
| `dist/assets/index-BwSU4jUg.js.map` | 5.79 KB | — |
| `dist/favicon.svg` | 957 B | — |

## 2. 单元测试

文件：`tests/environment.test.ts`

- WebGL2 检测：可用对象返回 `true`，空值返回 `false`，抛出异常返回 `false`。
- WebGPU API 检测：存在 `navigator.gpu` 返回 `true`，缺失返回 `false`；不将其等同于适配器可用。
- 非浏览器环境：`detectRuntimeCapabilities()` 返回安全默认值与当前 Three.js revision。

## 3. 真实浏览器冒烟

脚本：`scripts/browser-smoke.mjs`

证据：`docs/evidence/phase01-smoke.json`、`docs/evidence/phase01-smoke.png`

```json
{
  "timestamp": "2026-12-29T04:14:01.508Z",
  "url": "http://127.0.0.1:4173/",
  "browser": "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "title": "Project Everworld · 启动基线",
  "boot": "ok",
  "bootText": "BOOT OK / v0.1.0",
  "capabilities": {
    "webgl2": true,
    "webgpuApi": true,
    "threeRevision": "188"
  },
  "consoleErrors": [],
  "passed": true
}
```

说明：无头 Edge 中 `navigator.gpu` 已暴露，但这只证明 API 可见，**不代表 WebGPU 适配器、渲染质量、跨浏览器兼容或性能已经验证**。WebGL2 上下文在本次无头 Edge 中创建成功。

## 4. 首次失败与修复记录

- 首次运行 `npm run verify`：lint、typecheck、test、build 均通过；浏览器冒烟 `passed=false`，控制台出现 1 条 `Failed to load resource: ... 404 (Not Found)`。
- 原因：`/favicon.ico` 缺失。
- 修复：新增 `public/favicon.svg`，在 `index.html` 增加 `<link rel="icon" type="image/svg+xml" href="/favicon.svg" />`。
- 复跑：控制台错误 0，`passed=true`。
- 另将能力字段 `webgpu` 改名为 `webgpuApi`，界面文案改为“API 已暴露”，明确未验证适配器与实际渲染。

## 5. 已执行但非功能测试的检查

- GitHub 只读：`get_me` 返回登录账户 `ghjxyc`；仓库搜索 `user:ghjxyc` 仅返回 `ghjxyc/lgstudio-cn`；读取该仓库根目录与 `main` 分支成功。
- GitHub 写入与 Actions/Pages：未执行，未验证。

## 6. 尚未验证 / 未通过项

| 项目 | 状态 | 原因 |
| --- | --- | --- |
| GitHub Actions 远程运行 | 未验证 | 远程仓库尚未创建 |
| GitHub Pages 在线部署 | 未验证 | 未到发布阶段 |
| 真实 GPU 帧率、内存曲线、长时间稳定性 | 未验证 | 当前无游戏场景；无头环境不适合作为性能结论 |
| Firefox / Safari / 移动端浏览器 | 未验证 | 尚未纳入本阶段测试 |
| WebGPU 渲染与兼容性 | 未验证 | 仅检测 API 暴露 |
| 游戏玩法、操作、碰撞、交互、存档 | 未实现 | Phase 02 范围 |
| 最终美术与音频 | 未实现 | 无游戏资产；当前仅为占位样式 |

**结论：Phase 01 本地工程基线 `VERIFIED`；Phase 01 远程 GitHub 初始化 `BLOCKED`（等待公开/私有确认）；游戏可玩性尚未开始验证。**