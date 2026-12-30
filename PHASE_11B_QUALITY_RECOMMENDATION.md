# Phase 11-B 画质推荐与低端适配策略（Quality Recommendation）

> 实现：`src/game/deviceProfile.ts`、`src/game/qualityProfiles.ts`、`src/game/app.ts`、`src/game/ui.ts`、`index.html`、`src/style.css`。
> 证据：`docs/evidence/phase11-e2e.json`（设备建议显示、首次采用、手动覆盖、刷新保持）与 `tests/phase11.test.ts`。

## 1. 原则

1. **推荐不是强制**：只有玩家从未保存过有效画质偏好（`everworld.settings.quality.v1` 不存在或非法）时，首次启动才采用设备建议档；一旦玩家在标题页/暂停菜单点选过任何画质，该手动值持久化并优先，刷新后不会被建议覆盖。
2. **显式“采用建议”**：标题页与暂停菜单都显示 `.quality-recommendation` 行（文字 + “采用建议”按钮）。玩家手动切到别档后按钮恢复可点；当前已是建议档时按钮禁用并显示“已采用建议”。
3. **信息不足用安全默认**：无法获取 GPU/内存/核心数时推荐 `standard`；不编造硬件信息（VRAM 永远 `null`，见 `PHASE_11B_DEVICE_PROFILE.md`）。
4. **不破坏玩法信息**：低档只降低渲染成本，不删除区域地标轮廓、交互点、敌人/任务标识；不把低画质简单等同于降分辨率。
5. **不做未经证实的移动端承诺**：触屏控制未实现到可玩水平，标 `NOT_VERIFIED`；移动 UA/粗指针仅用于“建议低画质”，不等于触屏可玩。

## 2. 画质档实际参数（`QUALITY_PROFILES`）

| 参数 | high 高画质 | standard 标准 | low 低画质（软件限制模拟档） |
| --- | --- | --- | --- |
| pixelRatioScale | 1 | 0.85 | 0.7 |
| maxPixelRatio | 1.75 | 1.5 | 1.0 |
| cameraFar（视距） | 460 | 400 | 320 |
| shadows（阴影） | 开 | 开 | 关（跳过阴影贴图更新） |
| shadowExtent | 44 | 38 | 30 |
| bloom（泛光） | 开 | 开 | 关 |
| fogScale（雾效） | 1 | 1.05 | 1.12 |
| vegetationScale（植被密度） | 1 | 0.85 | 0.65 |
| lodBias（LOD 偏置） | 1 | 1.15 | 1.35 |

> 说明：现有档位已覆盖像素比、阴影、视距、LOD、植被密度、泛光、雾效；粒子密度与霜原尘/风、湿地夜间生态的降本由既有 Phase 10 质量逻辑联动（Phase 10 E2E `10-C quality` 已验证 low 档减少霜原尘/风与湿地生态表现且核心状态不变）。本阶段未引入“画质切换卡顿”的新路径；切换仍走既有 `applyQualityProfile`。

## 3. 设备分级 → 推荐档

| 设备画像 | tier / recommended | 文案 |
| --- | --- | --- |
| WebGL2 不可用 / 软件渲染 / 触屏或粗指针 / 小视口（≤540）/ 内存 ≤4GB / 核心 ≤2 | low → 低画质 | 设备建议：低画质（保留核心画面与玩法信息） |
| 强独显或 Apple GPU，且非上述低端信号、非弱 GPU | high → 高画质 | 设备建议：高画质（可随时在设置中切换） |
| 集成/移动 GPU、核心 ≤4、信号未知/混杂 | standard → 标准画质 | 设备建议：标准画质（兼顾画面与流畅度） |

> 判定顺序与细节见 `src/game/deviceProfile.ts` 与 `PHASE_11B_DEVICE_PROFILE.md`。

## 4. 启动与切换流程（`app.ts`）

1. 渲染器/gl 创建后：`deviceProfile = assessDeviceProfile(collectBrowserDeviceSignals(gl))`。
2. 首帧画质：若存在有效保存偏好 → 用保存值；否则采用 `deviceProfile.recommended`。
3. 标题页与暂停页 `ui.setDeviceRecommendation(...)` 显示建议文字；按钮点击 `onApplyRecommendedQuality` 应用并保存该档。
4. 手动点选画质 → `onQualityChange(profile)` 应用并写入 `saveQualityPreference`；`setQualitySelection` 刷新推荐行状态。
5. 调试 API `getDeviceProfile()` 返回 `activeProfile`、`savedPreference` 供测试核对。

## 5. 自动化验证结果（Edge 1280×720，真实构建）

| 检查 | 结果 | 证据 |
| --- | --- | --- |
| 标题页显示设备建议行 | PASS | `phase11-e2e.json` detail：“设备建议：高画质（可随时在设置中切换）” |
| 首次启动无保存偏好：采用推荐（不是覆盖手动） | PASS | saved=null active=high rec=high |
| 手动点选 high：写入 localStorage 且生效 | PASS | stored=high profile=high |
| 刷新后保存的手动偏好保留、不被推荐替换 | PASS | active=high saved=high rec=high |
| 软件渲染/粗指针/小屏/内存/核心 → low 或 standard 安全默认 | PASS（单测 5 条） | `tests/phase11.test.ts`；无真实低端设备，不声称实测 |
| 低/标准/高切换不改变核心进度 | PASS（Phase 10 integration `10-D quality`） | `docs/evidence/phase10d-integration.json` 等既有证据 |

## 6. 限制与后续

- 本机唯一硬件（RTX 5060 Laptop）只能验证 high 档与模拟 low 档，**未在真实低端设备/移动端实测**。
- 无 GPU 帧时间/显存查询；低档是否在真实旧核显上达到可玩帧率仍未知，不能把“low 推荐”当作性能保证。
- 触屏适配仅把粗指针用户导向 low 建议，没有虚拟摇杆；明确 `NOT_VERIFIED`。
- 后续如获得真实低端设备/Chrome/Firefox，可直接用 `window.__EVERWORLD__.getDeviceProfile()` 采样并更新本报告；无需改代码。