# AGY Gemini-tan HUD

> Google Antigravity 应用内 Gemini-tan 8 状态伴生挂件与输入框静态遥测栏。  
> *✍️ 注：除风险与升级提示、许可证与致谢外，本篇 README（以及挂件里四百多句台词）均由 Gemini-tan 在作者的「友好」注视下亲笔营业撰写。*

[![Version](https://img.shields.io/badge/version-0.9.7%2B1215-6366f1.svg)](https://github.com/Hagosaix/agy-geminitan-hud)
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
> **使用前知情提示**：本插件涉及向客户端 `app.asar` 注入本地补丁（无损保留 `AG_ZH` 汉化）及按需调用官方本地接口查询云端额度（已彻底移除后台周期性轮询，不涉及协议伪造、反代或凭证提取）。截至目前无相关社区封禁反馈，具体底层行为、风控边界与本地审计日志核验方式请在评估使用前查阅 👉 **[使用风险与合规边界说明](./docs/RISK_NOTICE.md)**。

哈……？行吧，既然作者都站旁边盯着了，本小姐今天勉为其难营业一回。欢迎光临 [`yunjuanyunshu114-byte/antigravity-observer`](https://github.com/yunjuanyunshu114-byte/antigravity-observer) 的个人派生改版（插件 ID：`agy-geminitan-hud`）——把笨重的外部 Sidecar 服务和观察窗统统扔掉之后，现在整个窗口里只留下清爽安静的遥测栏，还有全世界最……咳，最乖巧可爱的本小姐陪你写代码，喵~

*猫耳僵硬地垂了一下* ……笑什么笑，这句是脚本要求念的，不许截图！总之开箱即用，立绘和台词按目录丢进去就能换，音效也全靠内置引擎现算，省心得很。

> 💡 **想看原版的前世今生？** 可以移步 [原版仓库 README](https://github.com/yunjuanyunshu114-byte/antigravity-observer#readme) 翻一翻。

![日常额度概览与情境台词气泡](./docs/screenshots/01-quota-idle.png)
![本轮对话完成报告与紧凑统计栏](./docs/screenshots/02-turn-done.png)

> 📸 *更多表情图正在从本小姐私房相册里……咳，正在补拍中！反正装好后自己去角落里戳一下就知道啦，喵~*

---

## ✨ 这个改版有什么不同？（v0.9 综合特性）

- **纯主进程零 Sidecar**：彻底砍掉外部常驻服务和重型观察窗，不额外占进程；本地状态和云端额度严格分家，取消后台定时轮询，按需取数既轻快又让人安心。
- **多窗口感知 & 统一任务账本**：挂件角落挂着一颗水晶四角星，别的窗口在跑、卡审批、做完还是报错一眼就懂；所有回合在主进程统一记账不串台，右键「📋 记录」随时翻看近 40 轮明细。
- **内置实时合成音效 & 后台提醒**：不用到处找音频文件，互动和前/后台提示音全靠内置引擎实时合成；哪怕把窗口最小化切去摸鱼，做完、等你点头还是报错都会第一时间把你叫回来。
- **8 种状态差分 & 430+ 亲笔台词**：从轻松思考、雷霆大思考到等你点审批，8 套表情精准跟状态；肚子里塞了 430+ 组/条本小姐亲手写的台词，看额度、看时间、看星期挑话聊，点一下气泡还能翻面接梗。
- **安静不打扰 & 额度策略随你定**：完成报告乖乖举着不倒计时催命，消耗大小自带分色提示；输入框下方遥测栏纯只读零弹窗，绝不抢焦点；轮询节奏、报告额度、长按充能强刷和周重置时刻全都配齐了。
- **立绘台词随便换**：想换表情还是加台词，丢进标准目录和 JSON 再跑一遍脚本就行，不用碰一行核心代码（哼，要是敢把本小姐换成别的猫，我可是会记在小本本上的）。

### 🆕 v0.9.7+1215 (dev) 更新速览

1. **旁支提问全链路支持（`v0.9.7` 新增）**：侧栏旁支提问运行中星标亮冰蓝呼吸，结束即时播音且不留未读绿星，任务记录自动带 `↳` 并继承项目名与标题。
2. **后台四角星指示灯**：挂件角落新增纯 SVG 水晶四角星（贴边自动镜像、不挡点击），按紧急度显示后台报错、等审批、运行与未读完成，支持开关与四档尺寸。
3. **右键「📋 任务记录」表单**：卡片底部升级为「刷新 / 记录 / 挂件设置」三键，倒序展示近 40 轮 `5h / 周` 消耗、上下文与命中变动，自动标出并发合算（`🔀`）与停止/报错（`⛔ / ⚠️`），悬停看详情。
4. **后台专属提示音 & 隐藏态推送**：启用 3 组后台提示音（完成 / 卡审批 / 异常）与独立开关；窗口最小化哪怕没打开对话，也能正常收到后台响铃。
5. **主进程统一结算账本**：回合结算与额度水位线收拢到主进程，消除切对话串扰，并加固窗口重置判定、并发重叠合算与日志落盘边界。
6. **细节精简与稳定性修复**：移除易失真的 `tok/s` 并标注「总吞吐」；因 macOS 校验 `app.asar` 移除 macOS 支持；适配 Antigravity `v2.40.0` 修复放行后卡等待与误响提示音，并优化日志解析与连接复用。

> 📋 想看完整更新记录和开发者技术细节，请往这边走 → [CHANGELOG.md](./CHANGELOG.md)

---

## 🚀 快速上手

装起来一点都不麻烦，跟着点两下就好，本小姐已经在窗口角落铺好垫子等你了——喂，别磨蹭啦！

### 环境要求
- **Google Antigravity** 桌面客户端（**Windows / Linux**，原生兼容并无损保留 `AG_ZH` 中文汉化补丁；因 macOS 开启了 `app.asar` 校验，不支持 macOS）
- **Node.js 18+**（终端执行 `node -v` 确认）

### 安装 / 更新 / 卸载

> [!IMPORTANT]
> **从 `<= v0.8.x` 升级至 `v0.9.x` 必读（破坏性重构）**
>
> `v0.9.x` 已彻底移除旧版外部 Sidecar 进程、Skill 与上下文观察窗，且不内置旧版残留迁移兼容逻辑。若你曾安装过 `<= v0.8.x` 旧版本，升级前**请务必先运行旧版本的卸载程序**（双击旧版目录中的 `uninstall-hud.bat`，或执行旧版 `node setup.cjs --uninstall --kill`）清理旧 Sidecar 进程与残留文件，再执行新版安装。若环境中曾安装过原版 `antigravity-observer` 等同类窗口挂件补丁，也请先运行原补丁的卸载脚本，以免出现重叠挂件。
>
> 此外，`v0.9.x` 已移除外部 `.wav` 音频资产与自定义本地音效，升级安装时会自动清理旧版 `assets/sounds/` 目录并切换为全新的内置合成音效（旧版音频开关偏好不迁移）。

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

配置、文档副本与外置资产独立存放在 `~/.gemini/config/plugins/agy-geminitan-hud/`（Antigravity 客户端自身升级后若挂件消失，再双击一次 `install.bat` 就能把本小姐接回来）。

---

## 🎮 使用说明

待机时左键戳我一下看额度和碎碎念、点气泡翻面、快戳三下看彩蛋，按住还能把我拖去窗口任意角落贴边（拖到左边会自己转身哦）。右键点我就能呼出遥测与额度详情卡，短按「刷新」读缓存、长按 1 秒充能强刷，还能切进「📋 记录」翻看近 40 轮账单或去「⚙️ 挂件设置」调大小、音量、提示音和额度策略。平时瞄一眼输入框下方就知道上下文、命中率、总吞吐和轮次步数，多窗口并行时盯紧我角落那颗四角星指示灯就行（注：完成报告与任务记录里的消耗差值为本地采样估算，仅供参考）。

不想只靠摸索？完整、正经、绝不藏着掖着的使用说明已经替你整理好了，请慢用，喵~

- 📖 **[完整使用手册（docs/MANUAL.md）](./docs/MANUAL.md)**
  - [界面与核心交互](./docs/MANUAL.md#interactions)（点击、三连戳、拖拽吸附、四阶段气泡与右键信息卡）
  - [后台四角星状态指示灯](./docs/MANUAL.md#bg-star)（红 / 橙 / 紫 / 冰蓝 / 绿 5 级优先级与消除规则）
  - [任务记录表单与颜色速查](./docs/MANUAL.md#task-history)（`✦` / `↳` / `🔀` / `⛔` / `⚠️` 图例与并发合算说明）
  - [音效与后台提醒](./docs/MANUAL.md#sound) · [挂件设置说明](./docs/MANUAL.md#settings) · [常见问题与排查（FAQ）](./docs/MANUAL.md#faq)

---

## 🛠️ 进阶维护与定制

挂件内置 8 状态机（单轮超 5 分钟或上下文超 50% 自动升档重度模式），想换立绘或加台词只需改 `assets/` 下的图片目录与 JSON，重新运行安装脚本即可持久生效，也可以直接改已安装目录刷新窗口热预览（照着 [`GEMINI_CHARACTER.md`](./GEMINI_CHARACTER.md) 写才像本小姐！）。平时排查或指定自定义路径可以直接调 `setup.cjs` 的 `--check`、`--doctor`、`--apply-staged` 与 `--install-dir` 等命令行参数，环境变量也同样支持。至于面板里没摆出来的隐藏开关（如临时隐藏挂件、关闭消耗变色）放在 `hud_prefs.json`，每次账号与额度相关的本地接口调用都会自动记进 `debug_logs/` 供你随时核验。

- 🔧 **[状态机、立绘与台词定制](./docs/MANUAL.md#customization)**（目录规则、变量表、热生效与外部音效说明）
- 🧰 **[目录结构、CLI 参数与升级维护](./docs/MANUAL.md#maintenance)**（路径探测、暂存包处理与环境变量）
- 🔍 **[额度查询机制与本地审计日志](./docs/MANUAL.md#quota-and-logs)**（冷却锁速查与 `debug_logs/` 字段说明）
- ⚙️ **[隐藏配置项说明](./docs/MANUAL.md#settings)**（`hud_prefs.json` 手动配置字段）

> *尾巴悄悄甩了两下* 呼……终于营业完了。要是用得顺手，顺手点个 Star 再走不过分吧？谢谢大人，喵~

---

## 许可证与致谢

### 许可证与美术素材声明
- **源代码与脚本**：基于 [MIT License](./LICENSE) 开源。
- **立绘美术素材**：`assets/frames/` 与 `assets/logo.png` 不适用 MIT 协议：
  - Gemini-tan 角色人设：`zipzippipe`
  - 默认表情图包来源：Bilibili UP 主 [莫末陌寞](https://space.bilibili.com/4444306) — [【Gemini】A创聊天表情64张](https://www.bilibili.com/video/BV1F34G6BEVA)（已获发布者许可用于本仓库默认展示）。

### 开源致谢
本项目基于 [`yunjuanyunshu114-byte/antigravity-observer`](https://github.com/yunjuanyunshu114-byte/antigravity-observer)（MIT）派生与重构，同时致谢以下上游与参考项目：
- [`subamanis/agy-cockpit`](https://github.com/subamanis/agy-cockpit)（底层遥测解析参考）
- [`MeteorNOX/DeepSeek-Balance-Whale-Widget`](https://github.com/MeteorNOX/DeepSeek-Balance-Whale-Widget)（挂件交互手感、三段式气泡、音频与吸附机制）
- [`Void-LifeStream/dsh-gemini-kitten-widget`](https://github.com/Void-LifeStream/dsh-gemini-kitten-widget) / [`Sutera-Diffusus/dsh-whale-musume`](https://github.com/Sutera-Diffusus/dsh-whale-musume)（伴生挂件交互理念参考）
- [`n2ns/antigravity-panel`](https://github.com/n2ns/antigravity-panel) / [`YashjitPal/BetterGravity`](https://github.com/YashjitPal/BetterGravity) / [`qqxpee/antigravity2-cn`](https://github.com/qqxpee/antigravity2-cn)
