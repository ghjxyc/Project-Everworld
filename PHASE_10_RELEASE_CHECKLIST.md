# Phase 10 发布检查清单（v1.3.0）

- 日期：2026-12-30（Asia/Shanghai）
- 发布范围：`phase/10-d-release` → `develop` → `main`，tag `v1.3.0`
- 说明：外部验收项（真人试玩 KI-42、多浏览器/低端设备 KI-43）**未完成且不打勾**；其存在不阻止 v1.3.0 发布，但必须在报告中保持开放。

## 1. 代码与文档

| 项 | 状态 | 证据 |
| --- | --- | --- |
| 版本号 `package.json` / `package-lock.json` = `1.3.0` | ✅ | 文件实值 |
| 存档版本保持 `SAVE_VERSION = 6`，无新增字段 | ✅ | `src/game/save.ts`、整合 7/7、Phase 06 173/173 |
| 所有 Phase 10 代码/脚本/测试/报告已提交 | ⏳ 发布后回填 | git log |
| 工作区干净（历史证据未修改） | ⏳ 发布后回填 | `git status` |
| 文档同步：README、CHANGELOG、GDD §23、KNOWN_ISSUES、TEST_REPORT、docs/PERFORMANCE §0-H、ASSET_SOURCES、ASSET_MANIFEST、TECHNICAL_ARCHITECTURE §14、10-A/B/C/D 报告与 6 份 10-D 交付报告 | ✅ | 文件已写入并提交（Phase 10 提交） |
| 无密钥/凭证/`.env` 进入提交 | ⏳ 发布前扫描回填 | 密钥正则扫描 + `git diff --cached --check` |

## 2. 本地验证（最终构建）

| 项 | 结果 | 证据 |
| --- | --- | --- |
| `npm run ci`（ESLint + tsc + Vitest + Vite build） | ✅ ESLint 0、tsc 0、Vitest **34 文件 / 329 项**、build 成功 | `docs/evidence/phase10d-ci-local.log` |
| Phase 10 专项 E2E | ✅ **12/12** | `docs/evidence/phase10-e2e.json`、`phase10d-reg-phase10-e2e.log` |
| 三域整合/画质/天气/Toast/NPC/存档幂等 | ✅ **7/7** | `docs/evidence/phase10d-integration.json` |
| Phase 09 E2E 回归 | ✅ **30/30** | `phase10d-reg-browser-phase09-e2e.log` |
| Phase 08 E2E 回归 | ✅ **16/16** | `phase10d-reg-browser-phase08-e2e.log` |
| GLB fallback 回归 | ✅ 通过（`passed=true`，无 pageErrors） | `phase10d-reg-browser-phase08c-fallback.log` |
| Phase 07-D E2E 回归 | ✅ **9/9** | `phase10d-reg-browser-phase07d-e2e.log` |
| Phase 06 全量回归（含 v1–v6 迁移、损坏存档） | ✅ **173/173** | `phase10d-reg-browser-phase06-regression.log` |
| 资源长跑（315 s+） | ✅ 318.52 s / 112 检查点，`passed=true`，Heap +0.065 MB，霜垣 scope 卸载 0 | `docs/evidence/phase10d-resources.json` |
| 冷启动（有头 1080p，3 次中位） | ✅ 已重建基线：title 1749.9 ms / firstFrame 4246.2 ms（观察项，未做代码级优化） | `docs/evidence/phase10d-boot.json`、`phase10d-boot-run1.json` |
| 有头 1080p 性能（15 阶段） | ✅ avg ≥125 FPS、p95 全 <16.67 ms、无 >100 ms 帧；p99 星岚 NPC 17.7 / 湿地首入 19.0 ms | `docs/evidence/phase10d-perf.json` + 16 张截图 |
| 10-A 有头自动走查 | ✅ 18/19（唯一失败 KI-45 已于 10-B 修复并回归） | `docs/evidence/phase10a-experience.json` |
| 10-C 有头自动生命感观察 | ✅ 10/10 | `docs/evidence/phase10c-liveliness.json` |
| 真人完整试玩（KI-42） | ❌ **未完成，保持开放** | `PHASE_10_PLAYTEST_STATUS.md`、`PHASE_10A_PLAYTEST_CHECKLIST.md` |
| Chrome / Firefox / Safari / 移动端 / 真实低端设备（KI-43） | ❌ **未验证，保持开放** | `PHASE_10_COMPATIBILITY_REPORT.md` |

## 3. Git / GitHub Actions / Pages / 线上探针（发布后回填）

| 项 | 状态 / 值 |
| --- | --- |
| 发布提交（`phase/10-d-release` → `develop` → `main`） | 待回填 |
| tag `v1.3.0` 指向 | 待回填 |
| `develop` CI run（push） | 待回填 |
| `main` CI run（push） | 待回填 |
| `main` Deploy Pages run | 待回填 |
| 线上探针 `scripts/pages-phase10-live-probe.mjs` | 待回填（证据 `docs/evidence/phase10-pages-live.json`） |
| 线上地址 | <https://ghjxyc.github.io/Project-Everworld/> |
| 仓库地址 | <https://github.com/ghjxyc/Project-Everworld> |

## 4. 最终结论

- 代码、文档、测试、报告、CI、Pages、线上探针全部完成后回填本节；**KI-42、KI-43 保持未完成/外部验收项，不伪造勾选**。
- 发布完成后本节由最终报告 §5 同步记录发布 tag、commit、CI、Pages 与探针实际结果。