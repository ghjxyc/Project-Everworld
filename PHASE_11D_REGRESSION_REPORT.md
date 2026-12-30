# Phase 11-D 全项目回归报告（v1.4.0）

> 等级：**C 自动化测试确认** + **D 浏览器运行确认（Edge，自动化）**；不含 E 真人体验确认。
> 环境：Windows 11 / Node 22.23.2 / Edge（无头或有头自动化）/ 本地生产构建（`vite preview` 4173）。
> 运行时间：2026-12-30（修复 KI-46 后的最终代码）。

## 1. 静态门禁与构建（本地 `npm run ci`）

| 项 | 结果 |
| --- | --- |
| ESLint | **PASS**（0 error / 0 warning） |
| `tsc --noEmit` | **PASS** |
| Vitest | **35 文件 / 357 测试全部通过**（Phase 10 基线 34/329 + `tests/phase11.test.ts` 28 项） |
| Vite build | **PASS**（89 modules；`main-w8jsorDf.js` 483.73 kB / gzip 167.40 kB；`three-vendor-Cl66O5D3.js` 632.93 kB / gzip 156.63 kB；`gltf-loader-DDq2jOy-.js` 44.90 kB / gzip 13.16 kB；`main-heeamNJn.css` 43.27 kB / gzip 10.06 kB；仅 >500 kB chunk 提示） |

## 2. 自动化浏览器回归（全部在最终代码上重跑）

| 套件 | 结果 | 说明 / 证据 |
| --- | --- | --- |
| `scripts/phase11-e2e.mjs`（Phase 11 专项，无头 Edge 1280×720） | **28/28 PASS** | 设备推荐与手动偏好、教程提示/关闭/暂停开关、见闻录 24 条 6 类/无剧透/未读、3 委托接取/交付/幂等/满包拒绝/持久化、旧任务保留、存档刷新、无错误；`docs/evidence/phase11-e2e.json` + 4 张 `phase11-*.png` |
| `scripts/phase10-e2e.mjs`（Phase 10 专项） | **12/12 PASS** | Toast 调度与手动存档抢占、KI-45 夜间休憩、天气、湿地夜间生态、霜垣风尘、画质降采样；`docs/evidence/phase11d-reg-phase10-e2e.json` |
| `scripts/integration-phase10d.mjs`（三域整合） | **7/7 PASS** | 三域往返/时间、天气与霜垣 scope 释放、NPC/对话、画质只改表现、存档 v6 往返幂等、无错误；`docs/evidence/phase11d-reg-integration.json` |
| `scripts/browser-phase09-e2e.mjs` | **30/30 PASS** | 三域、天气、支线 A/B、三镜谜题、两配方、存档刷新、资源释放；`docs/evidence/phase11d-reg-phase09-e2e.json` |
| `scripts/browser-phase08-e2e.mjs` | **16/16 PASS** | 霜垣主闭环、画质档、切换；`docs/evidence/phase11d-reg-phase08-e2e.json` |
| `scripts/browser-phase08c-fallback.mjs` | **PASS** | 阻断霜垣 GLB 时 fallback 正常、无页面错误；`docs/evidence/phase11d-reg-phase08c-fallback.json` |
| `scripts/browser-phase07d-e2e.mjs` | **9/9 PASS** | 镜头遮挡/画质档/切换；`docs/evidence/phase11d-reg-phase07d-e2e.json` |
| `scripts/browser-phase06-regression.mjs` | **173/173 PASS** | Phase 02→05 历史功能、v1–v6 迁移、损坏存档回退、无错误；`docs/evidence/phase11d-reg-phase06-regression.json` |
| 线上探针 `scripts/pages-phase11-live-probe.mjs` | 见 `PHASE_11D_FINAL_REPORT.md` §4 | 发布后对线上执行，结果以 `docs/evidence/phase11-pages-live.json` 为准 |

## 3. 覆盖清单对照（11-D §8.4）

- 主菜单/画质选择/设备建议：`phase11-e2e`、`phase11d-perf`、`phase10-e2e`、`phase06`。
- 序章/进入游戏：`phase11-e2e`、Phase 06 回归、线上探针。
- 角色移动、镜头、战斗、敌人 AI、背包、采集、制作、装备、熟练度、成长：`vitest` 357 项（含 Phase 04/05/06/07/08/09/10/11 单测）+ `phase06` 173 项 + `phase07d` 9 项。
- NPC/对话/任务/天气/昼夜/三域/地图/信标/谜题/画质/Toast/资源缓存：`phase09` 30 项、`phase10-e2e` 12 项、`integration` 7 项、`phase08` 16 项、`phase06` 173 项。
- 见闻录/新手引导/跨区域委托：`tests/phase11.test.ts` 28 项 + `phase11-e2e` 28 项 + 线上探针。
- 存档/刷新恢复/损坏存档：单测 357 项中含 v1–v6 迁移/损坏/清洗/往返；`phase11-e2e` 与线上探针刷新持久化；`phase06` 损坏存档回归。

## 4. 回归过程中发现与处理

1. **KI-46 修复后回归**：敌方点光从 LOD 隐藏根节点解耦后，`phase11-e2e` 28/28、`phase10-e2e` 12/12、`integration` 7/7、`phase09` 30/30、`phase08` 16/16、`fallback`、`phase07d` 9/9、`phase06` 173/173 全部通过，无战斗/敌人视觉/LOD 回归。
2. **整合断言适配（非删除覆盖）**：`integration-phase10d.mjs` 中“区域切换清空 Toast 后 visible ≤ 1”在 Phase 11 下失败——因为首次到访湿地/解锁见闻录产生了**合法的新 Toast**（`成长 · 探索熟练度`、`见闻录 · 落星台的残塔`，可见 2 条，队列 0）。新系统交互属于预期行为；将断言改为 `!titles.includes('普通测试') && queued === 0 && visible <= 3`（仍验证旧测试 Toast 被清空、队列清空、不超过调度器上限 3，并保留 NPC/对话断言），重跑 **7/7**。未删除任何测试项。
3. **历史不稳定项**：`phase10-e2e` 曾出现 320 ms Toast 时序竞争（11A-08），本次最终代码运行 12/12；不影响发布。
4. **脚本清理**：11-D 调试期间临时脚本（`tmp-program-diff.mjs`、`tmp-assets.mjs`、`tmp-find.mjs`、`tmp-lights.mjs`）已删除；`ki46-phase11d.mjs`/`soak-phase11d.mjs`/`phase11-e2e.mjs` 的 ESLint 全局声明与未使用变量已修正，`npm run lint` 0 错误。

## 5. 未覆盖项（如实保留）
- 真人完整试玩（KI-42，`WAITING_FOR_USER_PLAYTEST`）。
- Chrome / Firefox / Safari / 移动端 / 真实低端设备（KI-43，`NOT_TESTED`）。
- `north-road-ledger` 成功交付在浏览器 E2E 中未实际解完观星镜后点击交付；其成功路径由 `tests/phase11.test.ts` 单元测试覆盖（三条件各自通过、奖励、幂等）。
- 音频听感、镜头舒适度、探索乐趣等主观体验未自动化覆盖。