# Project Status

- 更新时间：2026-12-29 14:50（Asia/Shanghai）
- 当前阶段：**Phase 03-B — 背包、采集、制作与生活模拟**
- 阶段状态：**VERIFIED（本地完整验证 + 已合并推送 + 远程 Actions #11/#12 成功；远程分支追踪已核验）**
- 当前版本：`0.4.0`
- 可玩状态：**是**。`npm run dev` / `npm run preview` 可在浏览器游玩星岚驿探索、第三人称战斗与敌人营地、采集/背包/制作/使用/休息/存档完整生活循环。

## Phase 03-B 已完成并验证

| 项目 | 状态 | 证据 |
| --- | --- | --- |
| 统一物品定义（6 物品 / 3 配方）与实例槽位分离 | `VERIFIED` | `src/game/items.ts`、`src/game/inventory.ts`；`tests/inventory.test.ts` 24 项 |
| 12 格背包、堆叠/合并/截断、丢弃、护符装备栏、满包处理 | `VERIFIED` | `inventory.ts`；浏览器真实 `B`/`Esc`/点击使用/装备/卸下/丢弃/满包 12/12；`phase03b-inventory-*.png` |
| 三类 7 个采集节点（星辉草/星铁矿/沉霜木）、提示/通道/耗尽/重生 | `VERIFIED` | `lifeData.ts`、`resourceNodes.ts`；7 节点全采、herb-2 移动取消、herb-1/wood-1/ore-1 真实等待重生复采、连点无效 |
| 星岚工坊工作台与配方链（药剂/灯油/护符）、事务一致性 | `VERIFIED` | `lifeStations.ts`、`inventory.ts`；缺料禁用与强制点击无效、4 连点单例制作、完成前不扣料、完成后只扣一次产 1 件；灯油→护符链式制作 |
| 物品使用接入属性与战斗：药剂回血、灯油提灯强化、护符防御/生命上限 | `VERIFIED` | `app.ts`、`playerCombat.ts`、`character.ts`；满血拒绝/60→105、灯油 90 s HUD 倒计时/燃烧拒绝、护符 derived 9/130、真实近战单次 9→8、卸下恢复 120/6 |
| 驿火休憩处：恢复生命体力、反馈、自动存档、03-C 时间挂点 | `VERIFIED` | `lifeStations.ts`、`app.ts`；HP 50→130、体力 100、`restCount=1`、toast/闪光/v3 自动存档；`life.restCount` 与 `save.life` 已预留 |
| 存档 v3 + v1/v2→v3 迁移 + 清洗回退 | `VERIFIED` | `save.ts`、`state.ts`；`tests/save.test.ts` 10 项；浏览器 v3 刷新恢复（背包/装备/HP/灯油/耗尽/计数）、注入 v2 迁移、损坏存档拒绝并安全新开局 |
| 共享 ECS 接入（3 敌 + 7 节点 + 2 站点 = 12） | `VERIFIED` | `app.ts` `gameEcs`；`enemySystem.ts` 支持共享 world；节点 `resource` 组件 3 帧可查询、站点 `station` 组件；冒烟 `/snapshot` `ecs=12` |
| 场景表现与静态合批优化 | `VERIFIED` | `resourceNodes.ts`、`lifeStations.ts` `bakeStaticGroup`；探针起始视角 calls 1318→1046；有头 217–240 fps |
| 背包/工作台 UI、HUD、提灯点光、生活音效 | `VERIFIED` | `ui.ts`、`style.css`、`index.html`、`audio.ts`、`character.ts`；截图 `phase03b-*.png` 人工复核 |
| 单元测试 | `VERIFIED` | 8 文件 / **71** 项通过（较 03-A +30：`inventory.test.ts` 24、`save.test.ts` +4、`playerCombat.test.ts` +2） |
| 静态检查 / 类型 / 构建 | `VERIFIED` | ESLint 0 错误；`tsc --noEmit` 0；Vite 构建成功（JS 789.23 kB / gzip 214.36 kB；仅 >500 kB 提示） |
| 真实浏览器端到端冒烟 | `VERIFIED` | `scripts/browser-smoke.mjs` 无头 Edge 1440×900 **173/173** 通过，控制台错误 0；`docs/evidence/phase03b-smoke.json`；48 张 `phase03b-*.png` |
| 有头真实性能采样 | `VERIFIED` | `npm run perf` 有头 Edge 1920×1080 5 阶段；`docs/evidence/phase03b-perf-headed.json`；GPU timer/显存 `null` 如实标注 |
| 远程 CI / 分支合并 | `VERIFIED` | feature `7731d07` 已推送；`develop` `0f9d38c`（CI #11 success，25 s）、`main` `bc938be`（CI #12 success，24 s）；远程分支追踪已核验 |

## 关键实测数据

### 无头 Edge 1440×900（功能冒烟，不作实机性能结论）

- 渲染环境：ANGLE NVIDIA RTX 5060 Laptop GPU（D3D11），WebGL 2.0。
- 首帧：`colliders=146`、`calls=1046`、`triangles=755616`、`ecs=12`（3 敌 + 7 节点 + 2 站点）、分享快照 `version=phase03b-inventory-life`。
- 冒烟实测摘要：空背包 12 槽；7 节点全部真实 `E` 采集并记录耗尽与重生（`totalGathered` 14→16→18→20）；4 连点只启动一次制作、完成前不扣料、完成后只产 1；满血药剂拒绝、60→105；灯油 HUD 01:30 与燃烧拒绝；护符装备 105→115、`defense 9/maxHp 130`、真实敌人单次近战 无护符 9 vs 有护符 8、卸下恢复 120/6；休憩 HP 50→130/体力 100/`restCount=1`/自动存档；v3 刷新恢复草 2/矿 3/木 2、护符、HP 70、`crafts=4/restCount=1/totalGathered=20`、灯油 active、ore-1 耗尽；注入 v2 迁移 schema3 并保留 grove/HP 88/击败 marauder-1；损坏存档安全新开局；满包 12/12 采集拒绝→丢弃→成功→满包装备/卸下往返→满包制作拒绝；攻击中/死亡时按 B 拒绝。
- 无头面板读数仅用于链路验证（240 Hz 未锁帧），**不得当作实机性能**。

### 有头 Edge 159、1920×1080、dpr 1（`npm run perf`，Playwright 驱动真实可见窗口）

| 阶段（5–24 s 窗口） | 帧率 | 帧间隔均值 / p95 | CPU 帧内 JS 均值 / p95 | render 均值 / p95 | Draw calls | 三角面 | JS Heap 末值 |
| --- | ---: | --- | --- | --- | ---: | ---: | ---: |
| idleOverview（5 s 待机概览） | 233.0 | 4.22 / 4.30 ms | 1.77 / 2.8 ms | 1.55 / 2.6 ms | 394 | 402,614 | 28.80 MB |
| exploration（6 s 疾行探索） | 239.8 | 4.17 / 4.30 ms | 3.02 / 3.7 ms | 2.79 / 3.4 ms | 450 | 409,386 | 25.65 MB |
| combat（7 s 营地战斗） | 221.9 | 5.01 / 4.30 ms | 1.80 / 2.2 ms | 1.57 / 1.9 ms | 512 | 412,294 | 29.86 MB |
| lifeSimulation（12 s 采集/制作/背包/休息） | 217.3 | 4.17 / 4.30 ms | 2.06 / 2.4 ms | 1.86 / 2.2 ms | 632 | 422,942 | 30.62 MB |
| longRun（24 s 混合，5759 样本） | 240.0 | 4.17 / 4.30 ms | 1.99 / 2.3 ms | 1.77 / 2.1 ms | 576 | 416,210 | 27.73 MB |

- 场景加载：`sceneLoadMs = 2645.7 ms`（较 03-A 有头基线 1825 ms 增加约 821 ms；已列为 03-D 优化项，来源为新节点/站点程序化构建、材质与静态合批）。
- 长时 JS Heap（24 s，24 采样）：首 30.62 → 末 19.12 MB，净变化 **−11.5 MB**，范围 19.12–31.92 MB（GC 锯齿，无单调增长信号）。
- GPU 帧时间：`null`（Edge 159/驱动未暴露 `EXT_disjoint_timer_query_webgl2`，`gpuTimerSupported=false`，未估算）。
- GPU 显存：`null`（WebGL 无可靠查询接口，明确标记不可得）。
- 结论：当前开发机 1080p 有头窗口下各阶段帧率 217–240 fps、帧间隔 p95 4.3 ms 远低于 16.7 ms 预算；calls 394–632、三角面 40.3–42.3 万；但为脚本驱动、单机 RTX 5060 环境，不等同于低端设备或人工长时间自由游玩结论。

## GitHub 状态

- 账户：`ghjxyc`；仓库：`ghjxyc/Project-Everworld`（Public，repo id `1516072932`）
- 历史基线：Phase 03-A 合并 `develop 4154048`（CI #7 success）、`main 237b5a4`（CI #8 success）
- Phase 03-B 分支：`feature/phase03b-inventory-life`（基于 `develop` `686dddb`）
- Phase 03-B 提交（2026-12-29）：
  - `087407b` `feat: add item catalog, inventory/crafting rules and save v3 schema`（模块 1：物品/背包/生活数据/存档 v3 规则与单测）
  - `992e9e3` `feat: implement Phase 03-B inventory, gathering, crafting and life loop`（模块 2/3 + 场景/UI/音效/测试/证据，65 files, +12504/−97；含 48 张 `phase03b-*.png` 与 2 份 JSON 证据）
  - `7731d07` `docs: record Phase 03-B design, architecture, test evidence and Phase 03-C plan`（12 份文档更新）
- 合并与远程（均 `--no-ff`，保留 feature 历史）：
  - `feature/phase03b-inventory-life` → `origin/feature/phase03b-inventory-life` `7731d07`（upstream 已设置）
  - `develop` `0f9d38c` `merge: Phase 03-B inventory, gathering, crafting and life loop into develop` → `origin/develop`（upstream 已设置）；GitHub Actions **CI #11**（run `52466796258`）**Success**（总耗时约 25 s，verify job 17 s）
  - `main` `bc938be` `merge: Phase 03-B inventory, gathering, crafting and life loop into main` → `origin/main`（upstream 已设置）；GitHub Actions **CI #12**（run `52466950777`）**Success**（总耗时约 24 s，verify job 18 s）
- 远程追踪：经 GitHub API `/branches` 核验远程 SHA 与本地一致：`main bc938be961f65af23c9c4dba6f9affc861b94768`、`develop 0f9d38c604e9485dc182fcbc83b00e647df0e5ce`、`feature/phase03b-inventory-life 7731d07b001f0b69ae49494419d3ce25a1baa065`；`git branch -vv` 本地追踪一致。
- 说明：阶段收尾将本次远程核验结果写入文档（仅文档变更）；该文档提交后的分支状态在最终汇报中按实际 CI 再核验，不伪写。
- 敏感信息：新增代码/脚本/文档未包含 API Key、密码、令牌或个人凭证；提交前密钥模式扫描无匹配。

## 已锁定的项目约束

- 五项正式设计：E/E/B/A/D（全面融合开场、全面融合核心、完整区域首发、键鼠优先 PC 浏览器、全面高品质）。
- Phase 03 长期规范：03-A/B/C/D 子阶段拆分，每子阶段独立可运行可验证；统一状态/ECS/属性战斗/物品/任务/时间/版本存档；程序化→高品质资产过渡；持续真实性能监控（无头不冒充实机）；长期自主开发。
- Phase 03-B 追加规则（`DEVELOPMENT_RULES.md` §5.3）：物品定义与实例分离；所有生活状态进入统一 store 与版本存档；世界节点/站点接入共享 ECS；扣料/产出类操作事务一致；装备/消耗效果必须走现有属性/战斗公式；历史证据只增不改；QA 辅助仅布景并须披露；新增静态物件按合批/实例化控制 Draw Calls。
- 不提前扩图；不为赶进度牺牲画面品质和基础架构；计划中的能力不得写成已完成。

## Phase 03-B 期间发现并修复的问题

1. **起始画面 Draw Calls 上升**：首轮探针发现新增 7 节点 + 2 站点使 calls 从 03-A 基线升至 1318 → 在 `resourceNodes.ts` / `lifeStations.ts` 增加 `bakeStaticGroup`（`BufferGeometryUtils.mergeGeometries` 按材质+阴影分桶烘焙静态子网格，保留火焰/星徽/光晕等动画部件）→ 同视角降至 1046；有头 1080p 全阶段 217–240 fps。
2. **冒烟配方 ID 错误**：首版脚本使用 `healing-potion`，实际配方 ID 为 `recipe-healing-potion` → 全部修正后 173/173。
3. **03-A 敌人首击伤害采样偏高**：固定等待期间同时吃到 marauder 近战 + sentinel 投射物（16）→ 改为等待 HP 首次下降后 30 ms 取单次快照，最终稳定无护符 9 / 有护符 8。
4. **收尾类型错误**：未使用 `ITEM_DEFINITIONS`/`missing`、`spawnDamageAt` 不接受 `'gain'`、采集通道进度变量可能 null → 清理导入、扩展浮字类型、空值收窄后 `tsc` 0 错误。
5. **背包/制作边界构造**：满包、低血量、死亡冲突等场景用 QA `grantItem/damagePlayer` 布景；核心采集/制作/使用/装备/休息/存档均走真实键鼠与 DOM，已在 `TEST_REPORT.md` §3.3 披露。

## 技术债务（当前真实状态）

- `sceneLoadMs` 由 1825 → 2645.7 ms（+约 0.82 s）：节点/站点程序化构建与静态烘焙成本；03-D 做延迟/并行初始化或预构建资产。
- 单 JS chunk 789.23 kB（gzip 214.36 kB）；仍未代码拆分。
- `handlePlayerAttackHit` 仍传入 `PLAYER_BASE_ATTRIBUTES` 给敌人命中公式；当前护符只修正防御/生命上限，不影响攻击，但未来若加入攻击型装备必须改为派生属性（已记入 `KNOWN_ISSUES.md`）。
- 护符仅一个装备槽位；无词缀/随机属性/成长体系（按计划留待 03-D/后续）。
- UI 图标 SVG 内联渐变 id 在多图标共存时未发现冲突，后续若动态增量渲染需检查唯一性。
- 浏览器 GPU 帧时间/显存仍不可得（`null`）；端到端脚本部分边界依赖 QA helper。
- 当前美术仍为程序化统一风格 + 烘焙合批，未接入真实 GLB/PBR 高品质资产。

## 下一步（Phase 03-C 建议计划）

按用户长期自主规划要求，Phase 03-C 建议拆为 **C1 世界时间核心与存档 v4 → C2 昼夜环境表现 → C3 可对话 NPC → C4 任务链与世界模拟 → C5 整合验证/性能/文档收尾**，优先建立统一时间/事件/任务接口，不扩图、不提前做 03-D 成长与最终美术替换。详细依赖、顺序、风险与质控见 `PROJECT_ROADMAP.md` 「Phase 03-C 建议实施计划」与最终阶段汇报。
