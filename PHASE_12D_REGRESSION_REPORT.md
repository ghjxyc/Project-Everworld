# Phase 12-D — 全量回归报告

- 执行时间：2026-12-30
- 代码版本：`feature/phase12-first-hour-experience`（Phase 12 全部改动，v1.5.0）
- 环境：Windows 11 / Edge 159（无头，真实生产构建）+ Vitest / ESLint / tsc

## 1. 本地 CI（`npm run ci`）

| 项 | 结果 |
| --- | --- |
| ESLint（src / tests / scripts） | 0 error |
| `tsc --noEmit` | 0 error |
| Vitest 单元测试 | **36 文件 / 366 项全部通过**（含新增 `tests/phase12.test.ts` 9 项） |
| Vite 生产构建 | 成功（main 487.41 kB / gzip 168.60；three-vendor 632.93 / 156.63；gltf-loader 44.90 / 13.16；CSS 43.44 / 10.09；构建时版本 1.4.0，发布前 bump 后重建） |

## 2. E2E 与集成回归（全部重跑，非引用 Phase 11 结果）

| 回归集 | 结果 | 证据（新文件） | 覆盖要点 |
| --- | --- | --- | --- |
| Phase 11 主 E2E | **28/28 PASS** | `docs/evidence/phase12d-reg-phase11-e2e.json` | 标题/画质/序章跳过/移动/NPC/对话/接取/采集/制作/交付/战斗/背包/地图/信标/谜题/见闻录/跨区委托/存档/刷新/死亡复活等 |
| Phase 10 E2E | **12/12 PASS** | `docs/evidence/phase12d-reg-phase10-e2e.json` | 三区域/无人机/天气/存档/移动端视口等 |
| 集成测试 | **7/7 PASS** | `docs/evidence/phase12d-reg-integration.json` | 系统间协作 |
| Phase 9 E2E | **30/30 PASS** | `docs/evidence/phase12d-reg-phase09-e2e.json` | 湿地/战斗/生态/委托等 |
| Phase 8 E2E | **16/16 PASS** | `docs/evidence/phase12d-reg-phase08-e2e.json` | 视觉/GLB/动画/NPC |
| Phase 8-C fallback | **PASS**（passed=true，pageErrors 0） | `docs/evidence/phase12d-reg-phase08c-fallback.json` | GLB 加载失败时程序化回退正常（控制台预期 `Failed to fetch` 被捕获） |
| Phase 7-D E2E | **9/9 PASS** | `docs/evidence/phase12d-reg-phase07d-e2e.json` | 跨区域/信标/日常 |
| Phase 6 回归 | **173/173 PASS** | `docs/evidence/phase12d-reg-phase06-regression.json` | 章节/存档/任务/谜题底层回归 |

> 回归脚本会写回同名 tracked 证据文件；本次每跑完一个即复制为 `phase12d-reg-*.json` 并用 `git checkout --` 还原旧证据，未覆盖任何 Phase 6–11 历史证据。

## 3. Phase 12 新增专项检查

| 检查 | 结果 | 证据 |
| --- | --- | --- |
| 首小时自动化审查（18 项） | **18/18 PASS** | `docs/evidence/phase12-first-hour-audit.json` + 3 张截图 |
| 浏览器兼容 Edge | 20/20 PASS | `phase12-compat-edge.json` |
| 浏览器兼容 Chrome for Testing | 20/20 PASS | `phase12-compat-chrome.json` |
| 浏览器兼容 Playwright Firefox | 20/20 PASS | `phase12-compat-firefox.json` |
| 移动视口模拟（键鼠驱动） | 20/20 PASS（仅模拟） | `phase12-compat-mobile.json` |
| 首屏统一规范 v1 | 3 cold runs 完成，errors 0 | `phase12d-first-screen.json` |
| KI-46 复测 | 3 runs，残余 1 帧 58.3 ms | `phase12d-ki46.json` |
| KI-41 长跑 120 s | 82 轮，errors [] | `phase12d-soak.json` |
| 全量场景性能 16 场景 | consoleErrors/pageErrors [] | `phase12d-perf.json` |

## 4. 8.4 要求的功能清单对照

| 功能 | 覆盖回归 | 结果 |
| --- | --- | --- |
| 开场 / 序章 | phase11-e2e + first-hour-audit | PASS（含 Space/Enter/点击/跳过） |
| 角色移动 / 相机 | phase11-e2e + phase12-compat | PASS |
| 战斗 / 敌人 AI | phase11-e2e + phase09-e2e + phase12 perf 战斗场景 | PASS（自动化） |
| 背包 / 采集 / 制作 / 装备 / 成长 | phase11-e2e + first-hour-audit + phase06 回归 | PASS |
| NPC / 对话 / 任务 | phase11-e2e + first-hour-audit | PASS |
| 天气 / 昼夜 | phase10-e2e + phase12 perf 霜垣天气场景 | PASS |
| 三个区域 / 地图 / 信标 / 谜题 | phase08/09/10/11 e2e | PASS |
| 画质三档 | phase11-e2e + perf 档位切换 | PASS |
| 新手引导 / 跨区域委托 / 旅者见闻录 | phase11-e2e + first-hour-audit | PASS |
| 存档 / 刷新恢复 / 死亡复活 | phase11-e2e + phase12-compat | PASS |
| 旧存档 v6 保护 | 存档 schema 未变；phase11-e2e / phase09 回归通过 | PASS |

## 5. 未覆盖 / 非真实环境项

- 真人完整通关：**未完成**（KI-42；须由用户本人试玩）。
- Safari、真实移动设备、真实低端设备：`NOT_TESTED`。
- 触屏操控：未实现。
- GPU 时间/显存：不可得。
- 所有自动化 PASS 均不等同于真人体验验收或真实低端/跨全浏览器认证。
