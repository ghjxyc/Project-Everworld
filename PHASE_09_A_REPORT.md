# Phase 09-A 报告：三域体验与兼容性验证

- 报告日期：2026-12-30
- 版本基线：v1.1.0 + Phase 09 开发中热修
- 证据文件：`docs/evidence/phase09-e2e.json`、`docs/evidence/phase09a-experience.json`、`docs/evidence/phase09a-headed-*.png`、`docs/evidence/phase09a-xinglan-inventory.png`、`docs/evidence/phase09a-wetland-ferry.png`、`docs/evidence/phase09c-*.png`

## 0. 结论先行：证据等级严格区分

| 证据类型 | 本轮是否完成 | 说明 |
| --- | --- | --- |
| 代码静态检查 | 完成 | `tsc --noEmit` 0 error、`eslint .` 0 error |
| 自动化单元测试 | 完成 | Vitest 32 文件 / 323 项全过（含 Phase 09 16 项） |
| 无头 E2E（Edge Chromium） | 完成 | `browser-phase09-e2e.mjs` 30/30 PASS，无 console/page error |
| 有头自动化（Edge，headed） | 完成 | `experience-phase09a.mjs` 6/6 PASS，1600×900，有头真实窗口 |
| AI 截图审阅 | 完成（非真人） | 对下列有头/无头自动截图逐张目检；**不是真人试玩** |
| 真人实际体验 | **未完成** | 本轮没有真人坐在屏幕前用键盘鼠标完成全流程；见 §5 人工检查清单 |
| Chrome / Firefox / Safari | **未验证** | 本机未安装 Chrome/Firefox，Safari 在 Windows 不可用（脚本检测 `installed:false`） |
| 移动端 | **未验证** | 无真机/无移动浏览器自动化签名 |
| 真实低端设备 | **未验证** | 本机为 i9-13900HX + RTX 5060 Laptop + 16 GB；Low 画质档是软件限制档，**不能称为低端硬件测试** |

> 本节所有“完成”仅指上表对应等级；不把自动截图说成真人视觉验收，不把软件 Low 档说成真实低端硬件。

## 1. 三片区域统一测试路线与覆盖

统一路线：**星岚驿 → 沉星渡湿地 → 星岚驿 → 星岚北门 → 霜垣盐原（盐镜盆地/听风脊/旧观星台/支线/谜题/环境事件）**。

| 区域 | 覆盖内容 | 执行方式 | 证据 |
| --- | --- | --- | --- |
| 星岚驿 | WASD 移动（有头实测 `moveDist=2.683m`；无头 E2E 另测 >0.2m）、鼠标拖动/锁定转向（`yawDelta=-1.088`、`pitchDelta=-0.178`、pointerLocked=true）、NPC 岑岚对话打开、札记 KeyL、背包 KeyB、制作台真实点击制作、任务提示、HUD | 有头自动 + 无头 E2E + 单测 | `phase09a-experience.json`、`phase09a-headed-xinglan.png`、`phase09a-headed-dialogue.png`、`phase09a-headed-questlog.png`、`phase09a-xinglan-inventory.png` |
| 沉星渡湿地 | 渡口传送与探索、敌人近战 J 轻击（attackCount 4，HP 120→120）、战斗 HUD、湿地水域/芦苇/营地场景、HUD 区域名修复为「沉星渡湿地 / SINKFALL WETLAND」 | 有头自动 + 无头 E2E | `phase09a-headed-wetland-explore.png`、`phase09a-headed-wetland-combat.png`、`phase09a-wetland-ferry.png` |
| 霜垣盐原 | 北门连接与盐碑；盐镜盆地；听风脊；旧观星台星晷校准回归；支线 A 四步；支线 B 三步；三镜谜题（提示碑、失败重试、`[北,东,北]` 解谜、领奖）；霜盐晶采集；环境事件 `salt-dust`/`cold-wind`/`calm` 雾密度与粒子；制作两个新配方；存档/刷新恢复；离开区域 `liveResources=0`；重新进入 `liveResources=77` 且谜题视觉恢复 | 无头 E2E 30 项 + 有头自动 + 单测 | `phase09-e2e.json`、`phase09a-headed-frostveil-*.png`、`phase09c-*.png` |
| 昼夜变化 | `setWorldTime` 切换昼/夜并检查 HUD/环境；环境事件按日+时段确定性轮换，离开/暂停清理 | 无头 E2E + 单测 | `phase09-e2e.json`、`tests/phase09.test.ts` |

## 2. 有头自动化实测（Edge 有头，非真人）

环境（`docs/evidence/phase09a-experience.json`）：Windows，UA `Chrome/159.0.0.0 Safari/537.36 Edg/159.0.0.0`，32 逻辑核，`deviceMemory 16GB`，DPR 1，viewport 1600×900，WebGL2=true，renderer `ANGLE (NVIDIA, NVIDIA GeForce RTX 5060 Laptop GPU (0x00002D19) Direct3D11 vs_5_0 ps_5_0, D3D11)`，maxTextureSize 16384。标题页可见耗时（有头窗口启动，`wallToApiMs` 约 1601 ms，boot `title-shown` 1578.4 ms）。GLB 状态：旅者/岑岚/闻砚/湿地敌人/芦苇/灯柱全部 `loaded/glb`（无 fallback）。

自动采样帧率（有头 1600×900 DPR1，rAF 采样，测试机高刷开发机；**不代表普通/低端设备**）：

| 阶段 | 帧数 | 平均 FPS | p50 | p95 | p99 | max | >16.67ms 帧数 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 湿地探索 | 391 | 216.7 | 4.2 ms | 7.8 ms | 14.7 ms | 29.1 ms | 3 |
| 湿地战斗 | 358 | 238.7 | 4.2 ms | 4.9 ms | 7.2 ms | 8.7 ms | 0 |
| 霜垣盆地 High | 431 | 239.4 | 4.2 ms | 4.3 ms | 5.4 ms | 7.1 ms | 0 |
| 霜垣盆地 Low | 432 | 240.1 | 4.2 ms | 4.3 ms | 5.0 ms | 6.2 ms | 0 |

Low 档实测配置：`pixelRatio=0.70`、`cameraFar=320`、`shadows=false`、`bloom=false`、`vegetationScale=0.65`、`lodBias=1.35`，激活芦苇 442 / 莎草 2340 / 草地 9425。**该 Low 运行在 RTX 5060 Laptop 上，是软件限制档验证，不是低端硬件验证。**

## 3. 无头 E2E 覆盖结果（30/30）

`docs/evidence/phase09-e2e.json`（`scripts/browser-phase09-e2e.mjs`，headless Edge）：三域冒烟、Xinglan WASD 移动、KeyB 背包、湿地 ferry HUD 区域名、天气三态（雾密度/粒子/不扣血）、GLB+questObjects、支线 A 0→1→2→3→4 与幂等、支线 B 0→1→2→3 与幂等、谜题未解领奖拒绝、提示碑只读、左镜转 4 次可重试、`[北,东,北]` 解谜、领奖一次、Phase 08 观星台回归（`stargazer-lens` 唯一）、保存/刷新恢复且奖励不重复、工作台 UI 真实点击制作两个配方扣料正确、离开 `liveResources=0`、重进资源 77 一致且恢复谜题视觉、无 console/page error。

## 4. AI 截图审阅发现（审阅自动截图，不是真人验收）

审阅了 `phase09a-headed-*.png` 与 `phase09c-*.png` 关键帧（1600×900 / 1280×720）：

1. **【严重，已定位并热修】旧观星台传送视角全空白**：初次有头截图 `phase09a-headed-frostveil-observatory.png` 与 `phase09c-observatory-complete.png` 只有雾色天空与 HUD；对比旧 `phase08c-frostveil-observatory.png` 同样空白，属 Phase 08 遗留。定位：`world.ts` 第一层 `mountain-ring` 虽在 Phase 08 设 `northStretch 0.62`，但其北向内脚在 z≈−162.5、脊线 z≈−176、高 14–18 m，正好横穿旧观星台（z≈−174）并把相机/玩家包在环山体内。修复：`northStretch` 0.62→1.35（北向内脚推到 z≈−200 之外）；修复后有头截图可见观星台石拱、三面观星镜、刻石、领奖座、远处山脊与角色。
2. **【严重，已热修】`puzzle-clue` 锚点近景石碑遮挡半屏**：玩家在 (-14.4,-172.0) 时越肩相机肩位落入刻石碰撞圆（r=0.66），`sampleBoomOcclusion` 立即把吊臂缩到 0.12，相机贴到刻石旁。修复：调试锚点移到 (-15.4,-172.4)（仍在交互半径内，碰撞/相机占比 `occlusionRatio=1`）；重测截图可见完整刻石与三面镜子。
3. **【已修复】湿地 HUD 区域名显示“星岚驿”**：Phase 08 遗留；`getHudData()` 补湿地判断后重测 `phase09a-headed-wetland-explore.png` 左上为「沉星渡湿地 / SINKFALL WETLAND」。
4. **【保留观察】盐原局部偏亮/雾感**：盆地在 `cold-wind` 时雾倍率 1.18，盐晶与盐面偏亮泛白；有头截图中远景对比度较低，尚未达“过曝不可接受”，列入 Known Issues 观察项，待真人在不同显示器/亮度下确认。
5. **【保留观察】UI 提示叠放**：快速自动交互时多条 toast/居中提示会短暂叠放（`phase09c-wind-ridge.png`、`phase09c-observatory-complete.png`），不影响操作，列入体验优化项。
6. **【保留观察】渡口锚点相机贴近石碑/立柱**：`phase09a-headed-wetland-explore.png` 中玩家头部较大、左侧被渡口立柱占据一部分视野；自动锚点贴近地标，真人正常步行角度未必如此，列入人工检查清单确认。

**以上均为自动化 + AI 截图审阅结论，不构成真人体验验收。**

## 5. 浏览器兼容性与未完成设备测试

| 浏览器/设备 | 状态 | 说明 |
| --- | --- | --- |
| Microsoft Edge 159（本机） | 已验证（自动） | WebGL2、GLB 加载（全 `glb`）、Shader/阴影/画质档、键鼠输入、存档、资源释放、console/page error 0；有头 + 无头均跑 |
| Google Chrome | **未验证** | 检测 `chrome.installed=false`，本机无 Chrome 可执行文件 |
| Mozilla Firefox | **未验证** | 检测 `firefox.installed=false`，本机无 Firefox |
| Safari | **未验证** | Windows 无法运行；需 macOS/iOS 真机 |
| 移动端（触屏/移动 GPU） | **未验证** | 无真机、无移动浏览器自动化环境 |
| 真实低端 Windows/集成显卡/老 CPU | **未验证** | 本机无第二台低端设备；RTX 5060 Laptop 的 Low 档 ≠ 低端硬件 |
| GPU 帧时间 / 显存 | 不可得（`null`） | WebGL 扩展未提供稳定计时/显存查询 |

## 6. 真人试玩未完成原因与人工检查清单（KI-42 仍未关闭）

**原因**：当前执行环境为自动化代理，没有真人用户坐在本机前完成连续键鼠试玩；本阶段按诚实原则只交付有头自动化 + AI 截图审阅，不冒充真人验收。建议用户按以下清单在在线版本或 `npm run preview` 亲手确认（约 15–25 分钟）：

1. 标题页分别以 High / Standard / Low 开局；观察首屏加载、标题可交互时间与画质差异。
2. 星岚驿：WASD + 鼠标绕行建筑/NPC/树木/星门，重点确认相机是否穿墙、贴墙时是否自然拉近、玩家是否异常透明或闪烁；与岑岚/闻砚对话、打开背包/札记/制作台、完成一次制作与采集。
3. 从星岚驿北门步行至霜垣盐原（约 z −56 向北）：确认北门盐碑、HUD 区域名切换为「霜垣盐原」、引导文字是否清楚、行走/爬坡是否流畅、有无卡地形。
4. 盐镜盆地：观察盐面反光、盐晶是否过曝；确认「盐封旧匣 → 盐镜回望 → 观测手记」支线起点的交互提示醒目、调查顺序可理解、奖励入包；等待/推进至 `salt-dust` 与 `cold-wind`，确认粒子/雾/风声变化、不误扣血、结束后恢复、HUD 天气文字正确。
5. 听风脊：徒步上山，观察坡度/相机遮挡/LOD 是否跳变、风幡/崖口/侧碑支线 B 的引导是否足够；观察远景雾与风寒视觉。
6. 旧观星台：从听风脊步行抵达（不传送），确认石拱/三镜/刻石/领奖座可见、星晷校准闭环正常；阅读刻石提示后转动三面镜子（左北/中東/右北）解谜，观察镜面/指针/发光反馈；故意转错确认可重试；领奖后确认奖励进入背包且重复交互不重复发奖。
7. 战斗：在湿地与敌人交战 2–3 场，确认帧感、相机是否被敌人/芦苇挡住、伤害数字与战斗提示是否可读。
8. 存档：在不同区域保存→刷新→继续，确认位置、任务阶段、镜子状态、奖励、天气时间恢复正确；测试导出/清档/继续。
9. 性能观感：在真实低端机/Chrome/Firefox/移动设备上体验 Low/Standard（当前环境无法完成）。
10. 记录任何相机穿墙、过曝、LOD 跳变、HUD 遮挡、引导缺失、卡地形或手感问题，附截图/设备/分辨率返回。

## 7. 本阶段遗留/转入 09-B、09-D 的事项

- KI-41 对象级归因 → 09-B `PHASE_09_B_REPORT.md`。
- KI-44 首屏分段与基线 → 09-B。
- 真实 Chrome/Firefox/Safari/移动端/低端设备 → 保持未验证，列入 Known Issues 与 Phase 10 建议。
- 真人试玩 → 保持未完成（KI-42），提供上述人工检查清单；不因自动化通过而关闭。