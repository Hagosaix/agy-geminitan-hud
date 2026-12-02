# AGY Gemini-tan HUD

> Google Antigravity 应用内 Gemini-tan 8 状态伴生挂件与输入框静态遥测栏。  
> *✍️ 注：除风险提示、许可证与致谢外，本篇 README（以及挂件肚子里的几百句台词）均由 Gemini-tan 本人亲笔撰写。*

[![Version](https://img.shields.io/badge/version-0.9.1%2B1202-6366f1.svg)](https://github.com/Hagosaix/agy-geminitan-hud)
[![License: MIT](https://img.shields.io/badge/license-MIT-10b981.svg)](./LICENSE)
[![Platform](https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-8b5cf6.svg)](#快速上手)

> [!WARNING]
> **使用前知情提示**
>
> 本插件所有对话上下文、Token 与缓存命中等遥测均基于纯本地日志与本地状态读取，**不涉及协议伪造、反代或凭证提取等行为**。出于透明告知义务，特对本插件涉及的两项底层行为及对应风险说明如下：
>
> 1. **注入客户端 `app.asar`**：本插件通过向 Antigravity 客户端 `app.asar` 注入 HUD 桥接与界面脚本实现应用内挂件展示（无损保留 `AG_ZH` 汉化补丁，可一键干净卸载）。结合目前社区大量同类客户端美化、部分汉化与皮肤插件的反馈，此类本地文件修改属于规则灰色地带，**截至目前无相关社区封禁报告，整体风险较低**。
> 2. **通过官方本地接口查询云端额度**：自 `v0.9` 起，本插件已彻底取消后台周期性心跳轮询，转为**事件驱动按需查询**并最大化复用本地缓存。常规额度查询与手动全量强制刷新均受 15 秒防抖冷却锁保护（**理论峰值 ≤ 4 次/分钟**），无后台周期性脉冲——除**客户端启动初始化**、**离开窗口超 5 分钟切回**以及**默认开启的对话完成报告结算**（可在设置中关闭报告内额度查询或切换为仅读本地缓存）外，其余查询均由用户主动交互触发，当前风险已收敛至最低水平，理论上极难产生服务端反向探测。
>    - *注：设置中另提供实验性的「思考中实时额度 → 实时」模式，**默认关闭**；若手动开启，仅在 AI 思考期间会产生每 5 秒一次（最高 12 次/分钟）的强制穿透查询，请按需谨慎启用。*
> 3. **本地 RPC 请求审计日志（透明可核验）**：当前版本默认启用本地请求审计记录，会在 `~/.gemini/config/plugins/agy-geminitan-hud/debug_logs/` 下按会话记录每次账号与额度相关的本地 RPC 调用来源、防抖拦截与是否穿透云端（自动滚动保留最近 30 份），使用者可随时自行核验实际请求频率。
>
> 截至目前，本插件的上述行为**均无社区封禁反馈**；但鉴于官方未对第三方客户端修改及接口调用作出明确书面豁免，出于告知义务在此明示，请在知情前提下自行评估使用。

本项目是从 [`yunjuanyunshu114-byte/antigravity-observer`](https://github.com/yunjuanyunshu114-byte/antigravity-observer) 分支派生的个人改版（插件 ID：`agy-geminitan-hud`）。

本仓库围绕个人使用习惯做了彻底瘦身与底层重构：**完全剥离外部 Sidecar 常驻服务与重型上下文观察窗，专注应用内轻量伴生挂件与无干扰遥测本身**；同时在保证「开箱即用」完整体验的前提下，将立绘、台词与音效定制收敛为清晰的目录与文件契约，减少面板内低频配置负担。

> 💡 **关于上游工具的设计初衷与背景**：可以前往 [原版仓库 README](https://github.com/yunjuanyunshu114-byte/antigravity-observer#readme) 查阅。

![日常额度概览与情境台词气泡](./docs/screenshots/01-quota-idle.png)
![本轮对话完成报告与紧凑统计栏](./docs/screenshots/02-turn-done.png)

> 📸 *更多表情正在请求 Gemini 娘~~~ 至于其余细节，无图也有真相，装好后亲自去角落里戳一戳她就知道了。*

---

## ✨ 这个改版有什么不同？（v0.9 综合特性）

- **纯主进程轻量架构 & 本地/云端双平面隔离**：彻底移除外部 Sidecar Node 进程与重型观察窗弹窗，由客户端 Electron 主进程直连本地会话日志与语言服务，零额外常驻进程开销。高频本地状态读取（零网络请求）与按需云端额度查询严格隔离，账号订阅方案与模型目录冷启动单次获取后常驻缓存，无后台静默轮询。
- **精细可控的轮询与额度策略**：设置面板支持按需切换本地状态读取节奏（快速 `0.4s` / 低速 `1.0s`）、自定义「对话完成报告」三档额度策略（关闭 / 仅缓存 / 标准）与「思考中实时额度」三档模式（默认关闭）；右键信息卡「刷新」按钮支持**短按安全读缓存 / 长按 1 秒充能全量强制刷新**双段交互，气泡与卡片内的重置倒计时每 15 秒本地自动平滑跳动、不产生网络开销。
- **更细腻的 8 状态陪伴与子代理感知**：由原本的 4 张单图扩展为 8 种状态机。无论是常规思考、上下文过半或长时苦思触发的「🔥 正在雷霆大思考……」，还是停下来等你点审批确认（`Proceed` / 提问卡）时的「⏳ 正在等待你……」，她都会切换对应神态与常驻气泡安静陪伴（等待确认时自动暂停思考计时；主对话暂歇但后台子代理仍在工作时亦能准确维持思考态）。
- **海量动态台词（Gemini 娘亲口生成）**：内置 **460+ 条/组**高浓度台词。点开额度气泡时，她会根据当前 `5h / 周` 剩余额度档位、重置倒计时甚至星期几与昼夜时段动态挑话聊；**再点一下气泡还能翻面接上下半句**。
- **不催促的完成报告 & 静态无干扰遥测栏**：取消自动消失倒计时，每轮对话结束后的消耗报告卡会安静留着，等你点击输入框、开始打字或按 `Esc` 时自然收起（关闭报告额度时自动切换为紧凑三行居中排版）；输入框下方的紧凑统计栏保持纯静态只读，剃掉多余图标、圆环与点击弹窗，不挡鼠标、不抢焦点，保留清爽的等宽数字与 `512k` 统一上下文基准。
- **定制资产外置化**：换立绘、改台词与换音效全部交给外置目录与 JSON 资产契约管理，配合一键脚本同步生效。

### 🆕 v0.9.1+1202 更新速览

1. **彻底移除 Sidecar 与上下文观察窗**：转为纯 Electron 主进程本地直连遥测架构，大幅缩减体积与后台开销，底部遥测条改为纯静态只读展示，右键卡片精简为「刷新 / 挂件设置」双按钮。
2. **双平面严格隔离，取消后台周期性额度轮询**：本地状态与云端额度彻底解耦，账号订阅档位与模型目录改为冷启动单次常驻缓存，所有额度查询均转为事件驱动并受冷却锁保护。
3. **精细化轮询与额度策略设置**：新增本地轮询频率切换（`0.4s / 1.0s`）、「对话完成报告」三档额度策略（关闭 / 仅缓存 / 标准，无额度自动切换紧凑三行居中气泡）与「思考中实时额度」三档模式（默认关闭）。
4. **双段充能刷新 & 零请求本地倒计时**：右键「刷新」支持短按读缓存 / 长按 1 秒充能全量强制刷新；气泡与卡片倒计时每 15 秒本地平滑刷新无网络开销，离开窗口超 5 分钟切回自动自然同步。
5. **本地解析精度与状态诊断增强**：升级按步骤去重统计、上下文压缩即时回落与后台子代理思考态维持；移除已下线模型规则与伪数据兜底，异常时诚实展示「无法获取额度」并弹出顶部诊断提示。
6. **内置本地 RPC 请求审计日志**：默认在插件 `debug_logs/` 目录记录额度与账号相关 RPC 详情与防抖拦截统计（滚动保留 30 份），便于透明核验。

> 📋 本次重构版本的完整更新明细与技术变更，详见 [CHANGELOG.md](./CHANGELOG.md)。

### 📌 v0.8.3-rc.1+1129 更新速览

1. **右键信息卡重构与空态收起**：改用三段式精简布局，未打开活跃对话时自动隐藏对话区块并默认优先展示 Gemini 额度。
2. **模型与订阅方案着色**：模型名称去框斜体分段着色，新增显示当前账号的 Free / Plus / Pro / Ultra 订阅档位。
3. **亮 / 暗色主题全面适配**：右键信息卡、底部静态遥测栏、挂件设置面板与头顶气泡外框全面跟随客户端明暗主题实时切换。
4. **全局五档配色与倒计时统一**：上下文、缓存命中与剩余额度全界面统一五档语义色；额度气泡精简为 `剩余 / 离重置` 与 `X时XX分` / `X天X时` 紧凑倒计时。
5. **细节与排版修复**：进度条 `0%` 彻底归零，修复统计栏与报告气泡的空格间距及括号变动着色。

> 📋 该历史候选版本的完整更新内容，详见 [v0.8.3-rc.1+1129 更新说明](./changelogs/v0.8.3-rc.1+1129.md)。

---

## 🚀 快速上手

### 环境要求
- **Google Antigravity** 桌面客户端（原生兼容并无损保留 `AG_ZH` 中文汉化补丁）
- **Node.js 18+**（终端执行 `node -v` 确认）

### 安装 / 更新 / 卸载

> [!IMPORTANT]
> **从 `<= v0.8.x` 升级至 `v0.9.x` 必读（破坏性重构）**
>
> `v0.9.x` 已彻底移除旧版外部 Sidecar 进程、Skill 与上下文观察窗，且不内置旧版残留迁移兼容逻辑。若你曾安装过 `<= v0.8.x` 旧版本，升级前**请务必先运行旧版本的卸载程序**（双击旧版目录中的 `uninstall-hud.bat`，或执行旧版 `node setup.cjs --uninstall --kill`）清理旧 Sidecar 进程与残留文件，再执行新版安装。若环境中曾安装过原版 `antigravity-observer` 等同类窗口挂件补丁，也请先运行原补丁的卸载脚本，以免同一个窗口角落里挤着两只挂件。

1. **获取文件**：前往 [GitHub Releases](https://github.com/Hagosaix/agy-geminitan-hud/releases) 下载最新版本压缩包并解压（或使用 `git clone https://github.com/Hagosaix/agy-geminitan-hud.git` 拉取）。
2. **执行安装**：
   **Windows 一键脚本**（推荐，自动处理进程、同步外置资产、无损写入 `app.asar` 并重启客户端）：

   - 安装 / 更新：双击 [`install-hud.bat`](./install-hud.bat)
   - 安全卸载：双击 [`uninstall-hud.bat`](./uninstall-hud.bat)

**命令行（Windows / macOS / Linux）**：
```bash
# 安装 / 更新（Windows 下如客户端正在运行，可加 --kill --relaunch 自动重启生效）
node setup.cjs
node setup.cjs --kill --relaunch

# 安全卸载
node setup.cjs --uninstall --kill --relaunch
```

本插件的配置与外置资产独立存放于 `~/.gemini/config/plugins/agy-geminitan-hud/`。

### 🎮 探索指南（核心交互速查）

不用背说明书，把她当成一个塞在 IDE 角落里的小游戏即可：

| 试试看这么做 | 会发生什么？ |
| :--- | :--- |
| **左键戳她一下，再点一下气泡** | 弹出浓缩额度卡片与她的前半句碎碎念（重置倒计时每 15 秒本地自动跳动）；点气泡翻面看下半句，再点收起 |
| **左键连续快戳三下** | 触发独立的 `easter` 小彩蛋与专属音效 |
| **让她干活、烧脑或卡在审批时** | 观察她的神态切换与头顶忙碌气泡；思考途中戳她也会切出专属互动台词（且不会额外触发额度查询） |
| **对话刚结束时** | 她会举着本轮消耗账单等你过目；点一下聊天框、敲个字或按 `Esc` 就会乖乖退回待机 |
| **按住她到处拖动** | 窗口四角随便贴边吸附，拖到左边她还会自己转身 |
| **右键点她** | 呼出三段式遥测与额度详情卡：**短按「刷新」**安全读取缓存，**长按 1 秒充能**全量强制刷新订阅/模型/云端额度；或切进「挂件设置」调整大小、轮询节奏、报告/思考额度策略、音效与停靠角落 |
| **瞥一眼输入框下方的静态遥测栏** | 纯只读展示当前上下文占用、压缩次数、缓存命中率、总消耗、输出速率与轮次步数（无点击弹窗干扰） |

> [!NOTE]
> **关于「对话完成报告」中的本轮额度消耗差值**
>
> 对话完成报告里展示的「本轮额度消耗」并非服务端直接下发，而是插件在回合前后分别采样额度快照后在**本地做差值运算**得出的参考值。由于云端额度的实际计费、异步入账、滑动窗口回血与数值舍入均属黑箱行为，在罕见情况下报告中的差值可能会出现看似反直觉的现象（例如本轮额度不降反升「倒涨」、或 `5h` 消耗反而小于 `周` 消耗等）。此类现象**均属正常情况，且仅限于完成报告中的差值估算**；左键额度气泡、右键详情卡以及报告内展示的当前剩余额度本身均为接口返回的正常实时值。

---

## 🛠️ 进阶定制与维护

### 1. 8 状态机简述
渲染状态按以下优先级严格裁决，并在每个轮换周期内自动切换同状态下的多张差分：
```text
poke > easter > ask > think_deep / think_light > done_deep / done_light > idle
```
- 当单轮思考累计超过 `5 分钟` 或当前上下文占用 `> 50%` 时，自动由轻度（`light`）升档为重度（`deep`）。
- 出现工具审批、提问或文档审查卡时进入 `ask`（等待确认态）并暂停思考计时；回合结束带有防抖缓冲以防工具调用间隙闪烁。

### 2. 立绘与台词资产替换
遵循「安装前定制，一键同步」思路，直接修改本仓库 `assets/` 下的对应文件后再运行安装脚本即可：
- **换立绘 (`assets/frames/<状态名>/`)**：共 8 个同名状态子目录，支持 `.png` / `.webp` / `.jpg` / `.jpeg`。每个目录按文件名自然排序最多取前 **5** 张（单图 `≤ 4MB`）。除 `idle` 至少需保留 1 张图外，其余目录留空会自动回退（`think_deep` 会合并 `think_light` 图池）。
- **改台词 (`assets/*_dialogues.json`)**：[`quota_dialogues.json`](./assets/quota_dialogues.json) 负责额度气泡的成对翻转台词，[`thinking_dialogues.json`](./assets/thinking_dialogues.json) 负责思考与等待确认台词。支持的所有动态变量（如 `{p5}`、`{ctx}`、`{work}` 等）均写在两个 JSON 文件顶部的 `meta.variables` 注释里。*(小贴士：如果只想临时调台词，直接改已安装插件目录 `~/.gemini/config/plugins/agy-geminitan-hud/assets/` 下的同名 JSON，刷新客户端窗口就能热生效。)*
- **角色性格与人物档案 ([`GEMINI_CHARACTER.md`](./GEMINI_CHARACTER.md))**：库内所有内置台词均使用这套由 Gemini 酱利用 Google 爸爸亲自搜集整理制作的个人档案生成。如果你喜欢这套性格设定，可以直接拿这份档案继续生成和追加专属台词，也欢迎一同更新与维护这份人物档案。

### 3. CLI 维护参数
`setup.cjs` 支持以下命令行维护参数：
- `node setup.cjs [--kill] [--relaunch]`：同步 `plugin.json` 与 `assets/` 外置资产，并构建/注入 `app.asar` 主窗口 HUD 补丁。
- `node setup.cjs --uninstall [--kill] [--relaunch]`：移除插件外置资产目录，并无损剥离 `app.asar` 中的 HUD 补丁（完整保留 `AG_ZH` 中文汉化）。
- `node setup.cjs --apply-staged [--kill] [--relaunch]`：应用客户端运行期间预先构建暂存的 `app.asar.geminitan-staged` 候选包。
- `node setup.cjs --check`：输出插件清单、立绘/台词/音效资产及 `app.asar` 注入状态的 JSON 校验报告。
- `node setup.cjs --doctor [--json]`：执行插件资产完整性、`app.asar` 桥接补丁与本地语言服务 `hub_*.json` 发现自检。
- `--install-dir <path>`：手动指定 Antigravity 客户端的 `resources` 目录路径（可配合以上任意命令使用）。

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
