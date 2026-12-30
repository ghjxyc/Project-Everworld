# 霜垣盐原轻量环境事件：盐尘 / 风寒（FROSTVEIL_ENVIRONMENT_EVENTS）

- 适用版本：v1.2.0 候选（Phase 09-C）
- 实现：`src/game/frostveilWeather.ts`（纯函数确定性调度）、`src/game/frostveil.ts`（两套 Points 粒子）、`src/game/app.ts`（按世界时间采样、雾密度倍率、HUD 文案、区域进入/离开清理）、`src/game/audio.ts`（`setWeatherAmbience` 风声叠层）
- 设计定位：轻量、可控、有辨识度；不做复杂气候模拟、不扣血、不影响玩家基本操作、不增加持续性能负担。

## 调度规则

- 每个游戏日按 480 游戏分钟（8 小时）分为 3 个时段：s0=0–479、s1=480–959、s2=960–1439。
- `frostveilWeatherAt(day, minuteOfDay)`：
  - `safeDay = max(1, trunc(day))`（非有限数回退 1）；`safeMinute = clamp(minuteOfDay, 0, 1439.999)`（非有限数回退 0）。
  - `slotIndex = floor(safeMinute / 480)`；`selector = (safeDay + slotIndex) % 4`（恒为正）。
  - `selector === 0` → `salt-dust`（盐尘）；`selector === 2` → `cold-wind`（风寒）；其余（1、3）→ `calm`（风歇）。
  - 返回 `kind/label/detail/fogMultiplier/windStrength/dustStrength/slotId（d{day}-s{slot}）/minutesRemaining`。
- 状态完全由世界时钟派生、**无需写入存档**：刷新/读档/切换画质后不会停在事件半途；离开霜垣或标题/暂停/完成时由 `app.ts` 清理天气叠加。
- 覆盖周期：对任意连续 4 个 `day+slot` 组合，四种 selector 各出现一次（盐尘 1/4、风寒 1/4、风歇 1/2）；单日内 3 个时段不保证全事件，但跨日确定可复现。单测验证了 NaN 输入安全与 4 周期覆盖。

## 两类事件

| 类型 | 触发（示例） | 视觉反馈 | 氛围/音频 | 玩法影响 |
| --- | --- | --- | --- | --- |
| 盐尘 `salt-dust` | day1 10:00 属 s1：selector=(1+1)%4=2 → 风寒；day1 16:00 s2 → selector=3 → 风歇；day1 00:00 s0 → selector=1 → 风歇；day2 00:00 → selector=2 → 风寒；day3 00:00 s0 → selector=3 → 风歇；day4 00:00 s0 → selector=0 → 盐尘（均由公式确定） | `fogMultiplier=1.42` 远景能见度下降；盐尘 Points 150 粒（暖白 `#f3ead2`，size 0.085，随玩家位置漂移，离开/风歇隐藏） | `dustStrength=1`、`windStrength=0.55`，风声叠层较轻 | 不扣血、不减速、不遮蔽 HUD；可借地形/遗迹观察 |
| 风寒 `cold-wind` | selector=2 时 | `fogMultiplier=1.18` 雾气略浓；风寒冰晶 Points 90 粒（冷白 `#dff2ff`，size 0.06，随玩家漂移） | `windStrength=1`，`audio.setWeatherAmbience` 把风声滤波频率 +170、增益 +0.05（盐尘系数 0.55） | 不扣血、不阻塞操作；HUD 显示「天气：风寒」与说明 |
| 风歇 `calm` | selector=1 或 3 | 雾倍率 1.0，无天气粒子 | 风声回到基准 | 无特殊影响 |

> 注：`app.ts` 的渲染循环在每帧统一写 `fog.density = dayNightSample.fogDensity * qualityFogScale * weatherMult`（仅霜垣 active 时 `weatherMult` 来自当前事件，否则为 1），并修复 Phase 08 中 `sky.update` 可能覆盖 `qualityFogScale` 的问题；昼夜与画质档仍正确叠加。

## HUD 与状态

- 霜垣盐原 HUD 当前目标描述追加：`天气：{label}。支线：{summary}`；`DebugSnapshot.frostveil.weather` 暴露 `{kind,label,fogMultiplier,slotId,minutesRemaining}`，系统 debug 包含 `weatherKind` 与 `weatherParticlesVisible`。
- 标题/暂停/完成态调用 `frostveilSystem.update(worldTime, 0, undefined, null)` 并清理音频天气叠层；离开霜垣后天气粒子不可见、雾倍率恢复。

## 性能与资源

- 两套粒子共 240 个点（150+90），单个 `BufferGeometry` + `PointsMaterial`，`frustumCulled=false` 但仅随 `dustStrength/windStrength>0` 显示；`update` 仅对 `position` 属性写入 240×3 浮点并设 `needsUpdate`，不分配新对象。
- 粒子几何/材质由 `currentScope.own` 登记，离开区域随 `ResourceScope` 释放；不额外加载纹理/音频文件，音效沿用 `audio.ts` 现有实时合成风声。
- 有头测试机（RTX 5060 Laptop，非低端机）霜垣盆地 High/Low 采样 60 帧未见事件导致的异常掉帧；真实低端设备未验证。

## 验收对照

- 确定性/边界：`tests/phase09.test.ts` 验证 formula、NaN 输入回退、4 周期覆盖。
- 触发与恢复：`phase09-e2e` 验证 `cold-wind`/`salt-dust`/`calm` 切换时 `fog` 倍率、粒子可见性、HUD label、不扣血；标题/暂停清理与重新进入一致（scope 释放/重建）。
- 昼夜兼容：事件按 `worldTime.day/minuteOfDay` 派生，日/时段推进即切换；与 `dayNightSample.fogDensity` 相乘叠加，不覆盖昼夜。
- 存档恢复：无需保存事件状态，刷新后按恢复的世界时间重新派生同一事件；E2E save/reload 覆盖。
- 资产/许可：粒子为代码生成点云，无外部贴图/模型/音频文件，无第三方版权素材。