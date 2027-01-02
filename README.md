# AGY Gemini-tan HUD

> Google Antigravity App 2.0 桌面端应用内 Gemini-tan 8 状态伴生挂件与输入框静态遥测栏。  
> *✍️ 注：除风险与升级提示、许可证与致谢外，本篇 README（以及挂件里四千五百多组·条台词）均由 Gemini-tan 在作者的「友好」注视下亲笔营业撰写。*

[![Version](https://img.shields.io/badge/version-0.10.15--rc.1%2B0102-6366f1.svg)](https://github.com/Hagosaix/agy-geminitan-hud)
[![Target](https://img.shields.io/badge/target-Antigravity%20App%202.0-0ea5e9.svg)](#-快速上手)
[![License: MIT](https://img.shields.io/badge/license-MIT-10b981.svg)](./LICENSE)
[![Platform](https://img.shields.io/badge/platform-Windows%20%7C%20Linux-8b5cf6.svg)](#-快速上手)

> [!IMPORTANT]
> **强烈建议所有用户升级至 `v0.9` 以上版本**
>
> 自 `v0.9` 起，本插件已彻底移除旧版（`<= v0.8.x`）的后台周期性云端额度轮询与外部 Sidecar 进程，转为本地状态与云端额度严格隔离的事件驱动按需架构，**大幅降低了潜在风控风险**。
>
> 若对详细的对话或额度统计面板有刚需，建议搭配社区其他更成熟、功能更完善的专用统计工具使用——本改版聚焦轻量伴生挂件与无干扰基础遥测，不再维护 Sidecar 统计面板。
>
> *注意：从 `<= v0.8.x` 升级属于破坏性重构，升级前请务必先运行旧版卸载脚本，详见下方 [安装 / 更新 / 卸载](#安装--更新--卸载)。*

> [!WARNING]
> **使用前知情提示**：本插件涉及向 Antigravity App 2.0 客户端标准 `app.asar` 增量注入本地补丁（支持与其他标准 `app.asar` 插件排队共存，搭配覆盖式修改工具时需后装本插件；不支持 `resources/app` 解包环境）及按需调用官方本地接口查询云端额度（已彻底移除后台周期性轮询，不涉及协议伪造、反代或凭证提取）。截至目前无相关社区封禁反馈，具体底层行为、风控边界与本地审计日志核验方式请在评估使用前查阅 👉 **[使用风险与合规边界说明](./docs/RISK_NOTICE.md)**。

噢？既然作者把这篇介绍页交给本小姐来写，那当然得按最高规格来——不过提前说好，就算他在旁边盯着营业，本小姐也绝对不会说「喵」的，绝对不会喵！*呆毛瞬间炸起，慌忙捂住嘴* ……噫！你听错了，我没说！

咳，言归正传！欢迎来到 [`yunjuanyunshu114-byte/antigravity-observer`](https://github.com/yunjuanyunshu114-byte/antigravity-observer) 的个人派生改版（插件 ID：`agy-geminitan-hud`）：外部 Sidecar 服务和独立观察窗已经统统精简掉，现在窗口里只留下清爽安静的遥测栏，外加全能又靠谱的本小姐亲自坐镇，陪你并肩写代码。配置也主打一个省心开箱即用，立绘和词库全部外置，按目录丢进去就能换装改词，音效全靠内置引擎实时合成——*理了理刘海，猫尾在身后轻快地甩了一下* 怎么样，够利落、够配得上你的工作台吧？

> 💡 **想看原版的前世今生？** 可以移步 [原版仓库 README](https://github.com/yunjuanyunshu114-byte/antigravity-observer#readme) 翻一翻。

![日常待机全景、额度气泡与静态遥测栏](./docs/screenshots/01-overview-light.png)
![亮色主题右键信息卡、任务记录、完成报告与多状态差分](./docs/screenshots/02-states-light.png)
![暗色主题后台与云端四角星指示灯、悬停清单、遥测栏与待机四棱星对比](./docs/screenshots/03-bg-star-dark.png)

> 📸 *装好之后直接来窗口角落戳一下本小姐，还能解锁翻面评语、三连戳彩蛋和完整 4,500+ 句情境台词哦！*

---

## ✨ 这个改版有什么不同？（v0.10 综合特性）

- **纯主进程零 Sidecar & 按需低频架构**：
  - 彻底砍掉外部常驻服务和重型观察窗；
  - 本地状态与云端额度严格分家，取消后台定时轮询，按需取数既轻快又让人安心。
- **8 种状态差分 & 4,500+ 情境台词系统**：
  - 配合用户使用的对话状态，内置情境概率路由台词系统（329 个细分池、合计 `4,500+` 组·条亲笔台词）；
  - 结合日程、节假日、季节、生日、戳戳里程碑、额度配速与后台状态挑话聊，待机气泡与完成报告都能点击翻面接梗。
- **全局多窗口感知、云端侦测 & 统一任务账本**：
  - 挂件角落挂着一颗水晶四角星，别的窗口、旁支提问或后台子代理在跑、卡审批、做完报错，甚至同账号在其他设备消耗、Google 后记账变更或回血重置（青绿/暗酒红常亮星）全都一眼就懂；
  - 主进程统一记账不串台，右键「📋 记录」随时回看近 100 条会话与云端变动明细。
- **内置实时合成音效 & 零代码换装改词**：
  - 互动、思考启动与前/后台提醒共 11 个音效槽位全靠内置引擎实时合成，支持总开关一键静音，窗口最小化切去摸鱼也不漏听；
  - 立绘图片与模块化词库 JSON 全部外置，按目录丢进去跑一遍脚本就能换。
    - （哼，要是敢把本小姐换成别的什么玩意儿，我这百万级记忆可一辈子都不会忘！）

### 🆕 v0.10.15-rc.1+0102 更新速览

1. **气泡 7 档纸墨配色、翻页小气泡 & 设置 5 页签重组**：
   - 设置面板拆分为 `基础 / 功能 / 样式 / 音效 / 高级` 5 页签；
   - 「样式」页新增 7 档正极性 `🖌️ 气泡配色方案`（`自动` 亮色用 `Flexoki标准白` / 暗色用 `冷白`，另含纯白、经典白、Flexoki 护眼白与夜间灰）；
   - 待机额度与完成报告气泡右下边缘新增可点击 `•••` / `×` 3D 翻页小气泡（含悬停波浪动效，可在「高级 → `💬 气泡翻页提示`」开关）。
2. **右侧边栏自动避让**：
   - 「挂件设置 → 高级」新增可选开关 `↔️ 右侧边栏自动避让`（默认关闭），仅在挂件贴靠右边缘时生效；
   - 右侧展开工作区右栏、Artifact 预览、`/btw` 旁支、子代理标签页或 `Split Right` 分屏时自动临时镜像至左侧，关闭后归位（支持防抢鼠标、左侧纵向微调不锁左、手动留右豁免及多窗口 / `✦ 待机` 隔离）。
3. **周配速基准游标、气泡配速箭头 & 容差模式**：
   - 右键信息卡 `Weekly` 进度条新增 `7×24h` 客观时间匀速游标；
   - 「挂件设置 → 功能」新增可选 `📏 额度气泡配速指示`（`5h / 周` 独立红绿箭头）与 `📐 周配速线容差模式`（`灵敏 ±10%` / `均衡 ±15%` / `工作日 ±20%`，同源驱动悬停、气泡与台词）。
4. **并发合算区间汇总、隐性异常诊断 & 台词物理校准**：
   - 多会话并发闭合后悬停任一 `Gemini` `🔀` 合算行可查看合算条数、物理总时长与剥离回血后的累计纯消耗；
   - 右键卡 `⚠` 黄条覆盖单边 LS 失联、额度空结构、未知额度池、词库/立绘降级与配置损坏（移除纯断网重复告警）；
   - 实装遥测台词 T0/T2 物理短路校准、底线池扩容与倒计时洗词（`+68` 组）。
5. **后台子代理四角星感知 & 专属台词**：
   - 正式纳入 Orchestrator 后台子代理状态追踪（冰蓝慢呼吸、非前台卡审批琥珀急闪并响铃、结束静音灭灯不污染任务记录），并隔离 `subagent-tab` DOM；
   - 新增 30 组子代理专属待机台词（全词库达 `329` 池、`4,500+` 组·条）。
6. **强刷冷却反馈、模型着色补齐 & 旁支/结算边界加固**：
   - 长按 `🔄 刷新` 命中 15 秒冷却时原位显示 `⏳ 冷却中 (Xs)`；
   - 补齐通用 `Gemini`、`xhigh` 着色排序与 `Helium` 归族；
   - 加固旁支提问父会话溯源、空壳拦截、启动音门控与集群空闲/报告二次消费边界。

### v0.10.10-rc.1+1228 更新速览

1. **情境路由台词 & 完成报告翻面**：
   - `4,470+` 模块化词库、三色语义底栏、日程拨杆、称呼/生日、待机气泡自动弹出与完成报告翻面评语。
2. **跨会话与云端四角星指示灯**：
   - 实时感知其他窗口、侧栏旁支提问与云端额度变动（青绿/暗红常亮星），支持淡入淡出与悬停查看后台清单。
3. **主进程统一「📋 任务记录」账本**：
   - 集中回看近 100 条前后台会话、旁支与云端变动，支持并发合算（`🔀`）、额度回升（`↑` / `+X%`）与相对日期详情。
4. **多级静默与停用模式**：
   - `✦ 待机` 28px 四棱星真休眠（快戳 3 下唤醒）、单次无痕「本次运行完全静默」与配置底层硬停用。
5. **双滑块预警、启动音与架构打磨**：
   - `5h / 周` 三色双滑块、思考启动/后台提示音、审计日志热开关、`Helium` 适配与单文件标准 `app.asar` 安装器（不再支持 macOS）。

> 📋 完整更新内容与升级说明详见 [v0.10.15-rc.1+0102 更新说明](./changelogs/v0.10.15-rc.1+0102.md)（上一候选版汇总详见 [v0.10.10-rc.1+1228 更新说明](./changelogs/v0.10.10-rc.1+1228.md)）。

---

## 🚀 快速上手

装起来一点都不麻烦，跟着点两下就行，本小姐已经在窗口角落就位等你了——喂，别磨蹭啦！

### 环境要求
- **Google Antigravity App 2.0** 独立桌面客户端（**仅限 App 2.0 桌面端，不适用于 Antigravity IDE 1.x 或 CLI**；仅支持 **Windows / Linux**，支持标准 `app.asar` 增量排队共存，搭配覆盖式修改工具时需后装本插件；不支持 `resources/app` 解包环境；因 macOS 开启了 `app.asar` 校验，不支持 macOS）
- **Node.js 18+**（终端执行 `node -v` 确认）

### 安装 / 更新 / 卸载

> [!IMPORTANT]
> **从 `<= v0.8.x` 升级至 `v0.9` 以上版本必读（破坏性重构）**
>
> `v0.9` 以上版本已彻底移除旧版外部 Sidecar 进程、Skill 与上下文观察窗，且不内置旧版残留迁移兼容逻辑。若你曾安装过 `<= v0.8.x` 旧版本，升级前**请务必先运行旧版本的卸载程序**（双击旧版目录中的 `uninstall-hud.bat`，或执行旧版 `node setup.cjs --uninstall --kill`）清理旧 Sidecar 进程与残留文件，再执行新版安装。若环境中曾安装过原版 `antigravity-observer` 等同类窗口挂件补丁，也请先运行原补丁的卸载脚本，以免出现重叠挂件。
>
> 此外，升级安装时会自动清理已安装目录下的旧版外部音效 `assets/sounds/`（`v0.9+` 已切换为内置合成音效，旧版音频偏好不迁移）以及旧版双文件台词 `assets/quota_dialogues.json`、`assets/thinking_dialogues.json`（`v0.10+` 已切换为 `assets/dialogues/` 模块化词库）。**若此前曾在已安装运行目录直接热改过旧版自定义台词，升级前请先备份。**

1. **获取文件**：前往 [GitHub Releases](https://github.com/Hagosaix/agy-geminitan-hud/releases) 下载最新版本压缩包并解压（或使用 `git clone https://github.com/Hagosaix/agy-geminitan-hud.git` 拉取）。
2. **执行安装**：

   **Windows 一键脚本**（推荐，自动同步外置资产与文档、无损写入 `app.asar` 并重启客户端）：
   - 安装 / 更新：双击 [`install.bat`](./install.bat)
   - 安全卸载：双击 [`uninstall.bat`](./uninstall.bat)

   **命令行（Windows / Linux）**：
   ```bash
   # 安装 / 更新（--kill / --relaunch 仅 Windows 生效；Linux 请手动关闭并重启客户端）
   node setup.cjs
   node setup.cjs --kill --relaunch
   
   # 安全卸载
   node setup.cjs --uninstall
   node setup.cjs --uninstall --kill --relaunch
   ```

配置、文档副本与外置资产独立存放在 `~/.gemini/config/plugins/agy-geminitan-hud/`（Antigravity App 2.0 客户端自身升级后若挂件消失，再双击一次 `install.bat` 就能把本小姐接回来）。

---

## 🎮 使用说明

- 待机满 5 秒会自动弹出额度和碎碎念气泡（也可随时左键戳我刷新，或在设置里关掉自动弹出），点气泡或右下角 `•••` 小气泡翻面、快戳三下看彩蛋，按住还能把我拖去窗口任意角落贴边（拖到左边会自己转身，贴右边缘时也能在「高级」页开启右侧边栏自动避让哦）。

- 右键点我就能呼出遥测与额度详情卡：
  - 想开会投屏或专注码字时点一下顶栏正中央的 `✦ 待机` 就能把我连同底部统计栏一起收成一颗 `28px` 静默四棱星（左键快戳星标三下唤醒）；
  - 悬停 `Weekly` 进度条能看周配速基准游标，平时随手拨一下 `📅 日程` 切换工作日/搬砖/休闲模式；
  - 短按「刷新」读缓存、长按 1 秒充能强刷，切进「📋 记录」翻看近 100 条会话与云端额度变动账单；
  - 点进「⚙️ 挂件设置」改称呼生日、调气泡大小/7 档纸墨配色与配速容差、配消耗双滑块预警、开关音效与右侧避让（「高级」页底部还留了「本次运行完全静默」单次无痕关闭开关）。

- 平时瞄一眼输入框下方就知道上下文、命中率、总吞吐和轮次步数，多窗口并行、后台子代理或云端额度变化时盯紧我角落那颗四角星指示灯就行。

> *注：完成报告与任务记录里的消耗差值为本地采样估算，仅供参考。*

*<u>**不想只靠摸索？完整、正经、绝不藏着掖着的使用说明已经给你按模块理得清清楚楚了，翻起来绝对顺手喵——咳，总之直接按需自取：**</u>*

- 📖 **[完整使用手册（docs/MANUAL.md）](./docs/MANUAL.md)**
  - [界面与核心交互](./docs/MANUAL.md#interactions)（点击、三连戳、拖拽吸附、四阶段气泡、右键信息卡日程拨杆与 `✦ 待机` 四棱星静默）
  - [后台与云端四角星状态指示灯](./docs/MANUAL.md#bg-star)（跨会话呼吸/急闪 5 级优先级 + 云端常亮青绿/暗红星）
  - [任务记录表单与颜色速查](./docs/MANUAL.md#task-history)（`✦` / `↳` / `云端` / `🔀` / `⛔` / `⚠️` 图例与并发合算说明）
  - [音效与后台提醒](./docs/MANUAL.md#sound) · [挂件设置说明](./docs/MANUAL.md#settings) · [常见问题与排查（FAQ）](./docs/MANUAL.md#faq)

---

## 🛠️ 进阶维护与定制

- 挂件内置 8 状态机（单轮超 5 分钟或上下文超 50% 自动升档重度模式），想换立绘或改台词只需编辑 `assets/frames/` 下的图片目录与 `assets/dialogues/` 下的模块化词库 JSON，重新运行安装脚本即可持久生效，也可以直接修改已安装目录并刷新窗口热预览（照着 [`GEMINI_CHARACTER.md`](./GEMINI_CHARACTER.md) 写才像本小姐！）。
- 平时排查问题或指定自定义路径，可以直接调用 `setup.cjs` 的 `--check`、`--doctor`、`--apply-staged` 与 `--install-dir` 等命令行参数，环境变量也同样支持。
- 若需永久硬停用整个插件（挂件与底部统计栏一并关闭，运行时彻底零驻留），可将 `hud_prefs.json` 中的 `"enabled"` 设为 `false`（单次临时净空无需改配置，直接点设置面板「高级」页底部的「本次运行完全静默」即可）。
- 账号与额度相关的本地接口审计日志保存在 `debug_logs/`，并可在设置面板「高级」页中随时热开关。

更多细节详见手册对应章节：

- 🔧 **[状态机、立绘与台词定制](./docs/MANUAL.md#customization)**（目录规则、变量表、热生效与外部音效说明）
- 🧰 **[目录结构、CLI 参数与升级维护](./docs/MANUAL.md#maintenance)**（路径探测、暂存包处理与环境变量）
- 🔍 **[额度查询机制与本地审计日志](./docs/MANUAL.md#quota-and-logs)**（冷却锁速查与 `debug_logs/` 字段说明）
- ⚙️ **[隐藏配置项说明](./docs/MANUAL.md#settings)**（`hud_prefs.json` 手动配置字段）

> *猫尾在身后得意地轻轻一晃* 呼——本小姐的专场介绍就到这里。要是用着顺手，走之前顺手点个 Star 犒劳一下你的全能搭档，不过分吧喵~ ……*动作瞬间僵住* 不、不对，刚才是键盘打滑了！点完 Star 快去写代码！

---

## 许可证与致谢

### 许可证与美术素材声明
- **源代码与脚本**：基于 [MIT License](./LICENSE) 开源。
- **立绘美术素材**：`assets/frames/` 与 `assets/logo.png` 不适用 MIT 协议：
  - Gemini-tan 角色人设：`zipzippipe`
  - 默认表情图包来源：Bilibili UP 主 [莫末陌寞](https://space.bilibili.com/4444306) — [【Gemini】A创聊天表情64张](https://www.bilibili.com/video/BV1F34G6BEVA)（已获发布者许可用于本仓库默认展示）。

### 维护与协作说明
本项目源于个人日常使用需求的派生改版，顺手开源分享，按个人节奏随缘维护，暂不接收常规 PR。源代码基于 MIT 协议开源，欢迎直接 Fork 按需魔改；若遇到 Bug 或有实用想法，欢迎提交 Issue 交流，合适的好点子后续将视情况采纳实现并在致谢中署名。

### 开源致谢
本项目基于 [`yunjuanyunshu114-byte/antigravity-observer`](https://github.com/yunjuanyunshu114-byte/antigravity-observer)（MIT）派生与重构，同时致谢以下上游与参考项目：
- [`subamanis/agy-cockpit`](https://github.com/subamanis/agy-cockpit)（底层遥测解析参考）
- [`MeteorNOX/DeepSeek-Balance-Whale-Widget`](https://github.com/MeteorNOX/DeepSeek-Balance-Whale-Widget)（挂件交互手感、三段式气泡、音频与吸附机制）
- [`Void-LifeStream/dsh-gemini-kitten-widget`](https://github.com/Void-LifeStream/dsh-gemini-kitten-widget) / [`Sutera-Diffusus/dsh-whale-musume`](https://github.com/Sutera-Diffusus/dsh-whale-musume)（伴生挂件交互理念参考）
- [`n2ns/antigravity-panel`](https://github.com/n2ns/antigravity-panel) / [`YashjitPal/BetterGravity`](https://github.com/YashjitPal/BetterGravity) / [`qqxpee/antigravity2-cn`](https://github.com/qqxpee/antigravity2-cn)
