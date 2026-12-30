# Phase 11-A 自动化体验审查（Automated Audit）

> 性质：**C 自动化测试 / D 浏览器自动化运行**，不是 E 真人体验。所有“通过”仅表示脚本断言通过。
> 环境：Windows 11，Node 22.23.2，Microsoft Edge（无头，本机 ANGLE D3D11 / RTX 5060 Laptop），vite preview 构建产物。
> 真人试玩（KI-42）：**WAITING_FOR_USER_PLAYTEST**。

## 1. 本轮实际运行结果（2026-12-30）

| 项目 | 命令 | 结果 | 备注 |
| --- | --- | --- | --- |
| 全量单元测试 | `npx vitest run` | **35 文件 / 357 测试全部通过** | 新增 `tests/phase11.test.ts` 28 条；既有 34 文件 329 条未回归 |
| 类型检查 | `npx tsc --noEmit` | 通过 | — |
| 生产构建 | `npm run build` | 通过 | 89 modules，main 482.22 kB / gzip 166.81 kB 等（11-D 再测） |
| Phase 11 新系统 E2E | `node scripts/phase11-e2e.mjs` | **28 / 28 通过** | 真实构建 + 真实键盘/按钮交互/刷新存档，截图 4 张 + JSON |
| Phase 10 既有 E2E | `node scripts/phase10-e2e.mjs` | 第一次 11/12，第二次 **12/12** | 第一次唯一失败为“区域切换清空 toast”测试与探索熟练度升级 toast 的 320ms 时序竞争（见 11A-08），非确定性崩溃 |
| Phase 10-D 整合回归 | `node scripts/integration-phase10d.mjs` | **7 / 7 通过** | 三域往返、天气、UI、画质、v6 存档恢复与幂等 |

Phase 11 E2E 证据：`docs/evidence/phase11-e2e.json`，截图：
- `phase11-title-recommendation.png`（标题页设备建议行）
- `phase11-tutorial-hint.png`（旅途小笺提示卡）
- `phase11-journal.png`（旅者见闻录，锁定条目不剧透）
- `phase11-commissions.png`（驿使委托页签，含锁定/可接取状态）

## 2. 自动化覆盖矩阵（对照 11-A 审查项）

| 审查项 | 覆盖方式 | 结果 | 局限 |
| --- | --- | --- | --- |
| 三域自动化路线复核 | Phase 10 E2E（12 项）+ integration 7 项（星岚→湿地→霜原→星岚）+ Phase 11 E2E 湿地/霜原传送与 journal/委托 | 通过/部分通过 | 传送与少量真实按键移动，不等于完整步行路线体验 |
| 关键交互可达性 | Phase 11 E2E：指针锁定下用真实 Enter 收起提示、暂停菜单按钮、V 开见闻录、委托页签按钮交付；Phase 10 E2E：休息点、对话、夜晚生态、天气 | 通过 | 触屏与手柄未验证 |
| 任务完成闭环 | Phase 10 E2E 主线/休息流程；Phase 11 E2E：ferry-salt 全流程接取→备料→交付→奖励→不可重复；twin-winds 两域到访→交付；north-road-ledger 接取与未达条件拒绝交付 | 通过（自动化） | north-road-ledger 成功交付由单元测试覆盖，E2E 只测拒绝路径；未穷举主线全分支 |
| NPC 对话 | Phase 10 E2E keeper 对话/交互；Phase 11 回归检查旧任务状态保留 | 通过 | 未逐句走完所有对话分支 |
| 存档恢复 | Phase 11 E2E 刷新→继续：见闻录/委托/教程开关/画质偏好全部保留；integration-phase10d 两次刷新幂等；单测 v6 旧档/损坏字段/往返 | 通过 | 真实用户旧档只有单测合成样例 |
| 新手引导可理解性 | Phase 11 E2E：move 首次提示出现、Enter 收起、不阻挡移动、暂停关闭、关闭后不再出现、卡片关闭、重载保持；单测 9 条触发条件与冷却 | 通过（行为与 DOM） | “玩家是否觉得提示清楚”只能真人判断 |
| UI 层级与提示冲突 | Phase 11 E2E：overlayTop=journal、见闻录不剧透、锁定条目无标题/正文泄漏、委托页签与状态；Phase 10 E2E：toast 优先级/去重/清空 | 通过；发现 1 项真实交互问题（11A-01 指针锁定按钮不可点）已修复；1 项测试时序竞争（11A-08）已登记 | 未做系统性的全分辨率视觉走查 |
| 截图审查 | 既有 `phase09a-*`、`phase10a-*`、`phase10c-*`、`phase10d-*` 全量保留未覆盖；新增 4 张 Phase 11 截图 | 已归档 | 仅静态截图，不能判断动画流畅度 |
| 历史问题复查 | 见 `PHASE_11A_ISSUE_REGISTER.md`：KI-42 等待用户；KI-43 本机仅 Edge；KI-46/KI-44/KI-41 交由 11-D 实测 | 部分待 11-D | 不声称已解决 |

## 3. 本轮修复的体验缺陷（均由自动化确认）

1. **11A-01 指针锁定下提示卡按钮不可点击**：游玩时浏览器指针锁定会把鼠标事件交给 canvas。为提示卡增加 `Enter` / `X` 收起；卡片底部显示“Enter 收起 · Esc 暂停菜单可关闭全部提示”；“不再提示”仍可在暂停菜单开关与未锁定鼠标时点击。E2E 用真实 `keyboard.press('Enter')` 验证收起与继续移动。
2. **11A-02 霜原到达判定缺失**：`frostveil.visited` 只在读北门盐碑时置真，玩家直达霜原时区域见闻录与“风过两域”不推进。增加运行时到达检测并持久化 `region-frostveil`；委托到访判定兼容见闻录解锁。E2E 在盐镜盆地确认 `region-frostveil` 解锁、twin-winds 变 ready。
3. **11A-03 wetland 事件字段克隆缺失**：`createGameStateStore` 复制 wetland 时补 `eventDay/eventClaims`，防止状态克隆丢事件领取记录。

## 4. 新登记问题

- **11A-04（P3，未改）**：霜原谜题/旧匣仍偏读石碑驱动，真人是否卡住待反馈。
- **11A-05（P2/P3，待量化）**：首次进入湿地/霜原加载期间模拟帧时间拉长；11-D 记录实测数据，不在 11-A 下结论。
- **11A-06（P3，待真人）**：部分见闻录地标依赖历史 `landmark:*` 事件，老档不会凭空解锁。
- **11A-07（P3，待真人）**：跨区委托位于见闻录的“驿使委托”页签，发现性待真人确认。
- **11A-08（P3，测试稳定性）**：`phase10-e2e.mjs` 的“区域切换清空 toast”断言在传送后 320ms 采样，可能撞上同一区域抵达触发的探索熟练度 Lv.2 升级 toast；两次运行中一次 11/12、一次 12/12。属于既有测试对时序敏感，非游戏功能回归；建议后续把断言改为“切换前 toast 已清空且不包含旧标题”，或在测试中预先领取 landmark 事件。Phase 11-D 回归以重复运行/记录说明，不掩盖。

## 5. 结论

- 自动化审查完成：**C/D 级确认**，覆盖新系统与主要旧系统交互，无页面错误/控制台错误。
- **不能替代真人试玩**：镜头舒适度、战斗手感、重复跑图、NPC 生命感、任务是否让人想继续等主观体验仍为空白；KI-42 保持 `WAITING_FOR_USER_PLAYTEST`。