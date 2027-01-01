# Privacy Notice — Project Everworld

Last updated: 2027-01-01 · Applies to v2.0.0 (正式版) at <https://ghjxyc.github.io/Project-Everworld/>

## 一句话版本

**游戏不收集、不上传、不出售你的任何个人数据。没有账号、没有遥测、没有广告、没有第三方统计脚本；
游戏运行时不向任何外部服务器发起请求。**

## 1. 我们不收集什么

- 不要求注册或登录，不收集姓名、邮箱、手机号或任何身份信息；
- 不包含分析/埋点 SDK（无 Google Analytics、无 Sentry、无任何第三方统计）；
- 不收集设备指纹、位置、联系人、剪贴板或任何文件；
- 游戏逻辑全部在浏览器本地运行，**没有任何后端服务**，因此也没有服务器端玩家数据库。

## 2. 仅保存在你浏览器本地的东西

以下数据只写在你当前浏览器的本地存储中，**不会离开你的设备**，我们也无法读取：

| 数据 | 存储位置 | 用途 |
| --- | --- | --- |
| 游戏存档（进度、背包、任务、设置开关等） | IndexedDB 数据库 `everworld-save`（对象仓库 `saves`），并有 localStorage 镜像键 `everworld-save-slot-1` | 继续游戏、防丢失同步写入 |
| 画质档位 | localStorage `everworld.settings.quality.v1` | 记住你选择的画质 |
| 四轨音量（主/音乐/音效/语音） | localStorage `everworld.settings.volume.v1` | 记住你的音量设置 |

- 清除方式：在浏览器中清除本站点的站点数据（或使用隐私/无痕窗口），即可删除全部上述本地数据。
- 存档仅存在于当前浏览器与当前设备；换浏览器、换设备或清除缓存不会同步存档。

## 3. 网络请求与托管方

- 游戏页面与全部静态资源（脚本、模型、语音、配乐）均由 **GitHub Pages** 托管，页面只从自身所在源加载资源；
- 语音与配乐为仓库内置静态文件，**不是**在线调用任何 TTS/生成服务；
- GitHub Pages 作为托管方，可能按其自身隐私政策记录常规访问日志（如 IP 地址、浏览器 UA、访问时间）。
  这属于 GitHub 的隐私实践，详见 <https://docs.github.com/site-policy/privacy-policies/github-general-privacy-statement>，本项目无法读取或控制这些日志。

## 4. 儿童与第三方

- 游戏为单机单人向，不含内购、抽卡、聊天、用户生成内容上传或社交功能；
- 不包含任何第三方广告或外链追踪。

## 5. AI 生成内容声明

游戏内的中文语音（Kokoro-82M，Apache-2.0 离线生成）与背景配乐（ACE-Step 1.5，MIT 离线生成）
为 AI 合成内容，不包含真人配音或第三方采样；详见 `THIRD_PARTY_NOTICES.md`。

## 6. 联系方式

对隐私或数据有任何疑问：请到 <https://github.com/ghjxyc/Project-Everworld/issues> 留言。
