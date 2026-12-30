# Phase 11-B 跨浏览器兼容性报告（v1.4.0 开发期）

> 等级说明：本文件的结果属于 **D 真实浏览器运行确认（仅本机 Edge）**、**C 自动化测试确认**、**B 代码/配置审计确认**；没有 E 真人体验确认。
> 测试日期：2026-12-30。被测构建：本地 `feature/phase11-experience-and-retention` 的 production build（vite preview），非线上旧版。

## 1. 环境与实际可用浏览器

| 浏览器 | 本机状态 | 本阶段状态 |
| --- | --- | --- |
| Microsoft Edge | 已安装 `C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe`；自动化实际运行 | **PASS（自动化，1280×720 与 1920×1080 性能项；仅本机）** |
| Google Chrome | 未安装（标准路径不存在，`%LOCALAPPDATA%\ms-playwright` 不存在） | **NOT_TESTED** |
| Mozilla Firefox | 未安装（同上） | **NOT_TESTED** |
| Safari | Windows 不可用 | **NOT_TESTED** |
| 移动端浏览器（iOS Safari / Android Chrome 等） | 无真机/无模拟设备 | **NOT_TESTED** |
| 真实低端设备 | 无（唯一设备为 i9-13900HX + RTX 5060 Laptop 8GB + 16GB RAM） | **NOT_TESTED** |

> 不能将 Edge 结果外推到 Chrome/Firefox/Safari/移动端；`NOT_TESTED` 不等于通过也不等于不兼容。项目使用标准 WebGL2 / IndexedDB / Web Audio / Pointer Lock API，理论兼容性见第 4 节，但未实测。

## 2. Edge 实测内容（D 级）

运行脚本：
- `node scripts/phase11-e2e.mjs`（无头 Edge，1280×720，真实构建，真实键盘/点击/刷新；证据 `docs/evidence/phase11-e2e.json`）：**28/28 通过，无页面错误/控制台错误**。
- `node scripts/phase10-e2e.mjs`：两次运行分别 11/12（时序竞争，见 11A-08）与 **12/12**。
- `node scripts/integration-phase10d.mjs`：**7/7 通过**。

| 检查项 | Edge 结果 | 证据/说明 |
| --- | --- | --- |
| 页面正常启动 | PASS | 标题页、开始、跳过序章、进入 playing |
| WebGL2 可用 | PASS | `getDeviceProfile().signals.webgl2 === true`；renderer = ANGLE NVIDIA RTX 5060 D3D11 |
| Three.js 渲染正常 | PASS | 截图正常（`phase11-journal.png`、`phase11-commissions.png`、`phase11-title-recommendation.png` 等） |
| 角色模型/GLB 动画加载 | PASS | Phase 10 既有 E2E/回归与本轮无资源错误；GLB 资产 8 个保留 |
| 材质/透明/阴影异常 | PASS（目视截图抽查） | 截图无缺材质；画质切换/低档验证见 Phase 10 e2e |
| 键盘输入 | PASS | WASD 移动、Enter 收起提示、V 开/关见闻录、Esc 暂停/恢复、J/K 战斗（性能脚本） |
| 鼠标操作与 Pointer Lock | PASS（有已知行为） | 指针锁定后 HUD 按钮鼠标不可达（浏览器机制）；提示卡支持 Enter/X，暂停菜单可鼠标操作 |
| 相机/镜头 | PASS（自动化检查不覆盖舒适度） | 无控制台错误；舒适度需真人 |
| UI 错位 | 未做全分辨率视觉回归；1280×720 截图正常 | 720px 响应式样式已写，未验证其他宽度 |
| 音频 | 未单独断言；无报错 | 音频自动播放策略：需要用户首次点击（从标题页“开始新旅程”进入，已有用户手势） |
| IndexedDB 存档读写 | PASS | 刷新→继续后见闻录/委托/教程/画质保留；Phase 10 存档测试幂等 |
| 区域切换 | PASS | 湿地、霜原（盐镜盆地）传送后见闻录/委托状态正确；integration 验证三域往返与霜原 scope 卸载 |
| 页面刷新恢复 | PASS | `phase11-e2e.json` 持久化检查 |
| 控制台错误 | PASS | `errors: []` |
| 严重卡顿 | 首屏/首次进入湿地数据见 11-D；自动化未用“是否卡顿”作主观判断 | — |

## 3. 跨浏览器可复现脚本

本机缺失浏览器的情况下，未来在装有对应浏览器的机器可执行：

```powershell
# 1) 构建并启动预览（或直接对线上地址做只读探针）
npm ci
npm run build
npx vite preview --host 127.0.0.1 --port 4173 --strictPort

# 2) Edge / Chrome：显式指定浏览器可执行路径
$env:EVERWORLD_BROWSER_PATH = "C:\Program Files\Google\Chrome\Application\chrome.exe"
node scripts/phase11-e2e.mjs
node scripts/integration-phase10d.mjs

# 3) 浏览器兼容静态探针（不含完整 E2E）：在目标浏览器 Console 执行
#   await window.__EVERWORLD__.getDeviceProfile() 查看 signals.webgl2 / renderer / tier
```

- `scripts/phase11-e2e.mjs` 当前硬编码 Edge 候选路径；移植到其他浏览器时需把 `executablePath` 改为 `process.env.EVERWORLD_BROWSER_PATH` 或使用 Playwright 对应 browserType。Firefox 需 `firefox.launch({ executablePath })`；Safari 需 macOS + `webkit`/Safari 驱动。
- 手动冒烟清单（适用于任何浏览器）：
  1. 打开页面→开始→跳过序章，确认画面与 HUD 出现；
  2. 按 V 开见闻录→切“驿使委托”→Esc 关闭；
  3. 点击标题页画质选项后刷新，确认仍保持手动选择；
  4. 走到湿地/霜原入口，确认加载完成、无控制台报错；
  5. 刷新→继续旅程，确认进度恢复；
  6. 记录 `getDeviceProfile().signals` 与任何报错，填入反馈模板。

## 4. 已知跨浏览器差异与理论风险（未实测，不是结论）

| 能力 | 差异 | 当前处理 |
| --- | --- | --- |
| WebGL2 | 旧设备/禁用硬件加速可能不可用或回落软件渲染 | 设备画像检测 `webgl2`；无 WebGL2 时现有启动兜底保持；不编造结果 |
| `WEBGL_debug_renderer_info` | Firefox 可能隐藏/需隐私设置，Safari 可能只返回模糊字符串 | 标识不可得时 `renderer=null`，设备分级走安全默认 `standard`，不猜测 GPU |
| `navigator.deviceMemory` | Firefox/Safari 不支持 | 缺失为 null，不猜测；仅作辅助信号 |
| IndexedDB | 隐私模式/存储配额可能失败 | 现有存档层已有失败兜底；本阶段未新增依赖 |
| 音频自动播放 | 各浏览器要求用户手势 | 从标题按钮进入；首次点击后才启动音频上下文 |
| Pointer Lock | 各浏览器实现和退出提示不同；Safari/iOS 支持差 | 提示卡支持 Enter/X，所有关键面板可用键盘关闭；触屏未验证 |
| 触屏/虚拟摇杆 | 未实现/未验证 | 明确标记 `NOT_VERIFIED`；不草率加入不可用摇杆 |
| 移动端性能与内存 | 无设备，完全未知 | 不声称支持；`deviceProfile` 对粗指针/小视口给 low 建议但不等于真机通过 |

## 5. 结论

- **Edge：PASS（仅自动化 + 目视截图抽查）**；本机其他浏览器与移动端：**NOT_TESTED**；触屏控制：**NOT_VERIFIED**；真实低端设备：**NOT_TESTED**。
- 所有跨浏览器结论保持保守：没有任何“Chrome/Firefox/Safari/移动端已兼容”的声明。