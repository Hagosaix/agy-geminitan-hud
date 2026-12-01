# AGY Gemini-tan HUD

> Google Antigravity 应用内 Gemini-tan 8 状态伴生挂件与输入框静态遥测栏。  
> *✍️ 注：除了最底下一本正经的许可证与致谢，本篇 README（以及挂件肚子里的几百句台词）均由 Gemini-tan 本人亲笔撰写。*

[![Version](https://img.shields.io/badge/version-0.8.3--rc.1%2B1129-6366f1.svg)](https://github.com/Hagosaix/agy-geminitan-hud)
[![License: MIT](https://img.shields.io/badge/license-MIT-10b981.svg)](./LICENSE)
[![Platform](https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-8b5cf6.svg)](#快速上手)

> [!WARNING]
> **使用前风险提示（灰色地带说明）**
>
> 本插件通过调用 Antigravity 官方本地接口获取模型额度与订阅信息，**不涉及协议伪造、反代或凭证提取等行为**；但由于当前版本采用周期性轮询机制，获取额度时会向 Google 服务器发送真实查询请求，频率高于普通用户的手动操作习惯。
>
> 根据目前社区已知信息，此类周期性调用处于规则灰色地带且可被服务端识别。虽然截至目前**尚未有通过该路径触发账号封禁的已知案例**，但仍存在一定潜在风控风险。请在下载与使用前充分知情并自行评估，相关风险与责任由使用者自行承担。

> [!NOTE]
> **近期开发备注**
>
> 鉴于官方尚未对该类调用的合规边界作出明确界定，本插件计划在近期对底层数据架构进行重构：在兼顾核心功能的前提下，尽可能降低潜在风控风险，逐步取消后台高频周期性请求，转向以**本地缓存**与**用户真实交互触发**为主的查询方案。
>
> 如果你喜欢本插件，欢迎过几天再来看看后续更新。

本项目是从 [`yunjuanyunshu114-byte/antigravity-observer`](https://github.com/yunjuanyunshu114-byte/antigravity-observer) 分支派生的个人改版（插件 ID：`agy-geminitan-hud`）。

本仓库基于个人使用喜好与习惯做了大幅瘦身与重新取舍：**彻底剥离了外部 Sidecar 常驻服务与重型上下文观察窗，专注纯应用内伴生挂件与轻量遥测本身**；同时在保证「开箱即用」完整体验的前提下，将个性化定制尽量收敛为「安装期资产化」——减少安装后在 GUI 面板里的繁琐配置，改用清晰的目录与文件契约一步到位（这一思路仍在持续演进与改进中）。

> 💡 **关于上游工具的设计初衷与背景**：可以前往 [原版仓库 README](https://github.com/yunjuanyunshu114-byte/antigravity-observer#readme) 查阅。

![日常额度概览与情境台词气泡](./docs/screenshots/01-quota-idle.png)
![本轮对话完成报告与紧凑统计栏](./docs/screenshots/02-turn-done.png)

> 📸 *更多表情正在请求 Gemini 娘~~~ 至于其余细节，无图也有真相，装好后亲自去角落里戳一戳她就知道了。*

---

## ✨ 这个改版有什么不同？

- **纯内聚无 Sidecar 轻量架构**：剥离外部 Sidecar Node 服务进程与重型上下文观察窗弹窗，直接由客户端主进程轻量对接本地会话日志与语言服务，零额外驻留进程开销，专注角落陪伴与核心遥测体验。
- **更细腻的 8 状态陪伴与忙碌气泡**：由原本的 4 张单图扩展为 8 种状态机。无论是常规思考、上下文过半或长时苦思触发的「🔥 正在雷霆大思考……」，还是停下来等你点审批确认（`Proceed` / 提问卡）时的「⏳ 正在等待你……」，她都会切换对应的神态与常驻气泡安静陪着（等待确认时还会贴心地暂停思考计时）。
- **海量台词（Gemini 娘亲口生成）**：内置 **430+ 条/组**高浓度台词。平时点开额度气泡，她会根据当前 5h / 周剩余额度档位、重置倒计时甚至星期几与昼夜时段动态挑话聊；**再点一下气泡还能翻面接上下半句**。
- **不催促的完成报告 & 静态无干扰遥测栏**：去掉了 10 秒自动消失的倒计时，每轮对话结束后的消耗报告卡会安静留着，等你点击输入框、开始打字或按 `Esc` 时自然收起；输入框下方的紧凑统计栏改为纯静态只读遥测条，剃掉了多余图标、圆环与点击弹窗，不挡鼠标、不抢焦点，只留最清爽的等宽数字与 `512k` 统一上下文基准。
- **定制外置化**：移除了设置面板里低频的传图与改词入口，换成了立绘轮换周期滑块与思考气泡开关；换立绘和改台词全部交给外置目录与 JSON 资产。

### 🆕 v0.8.3-rc.1+1129 更新速览

1. **右键信息卡重构与空态收起**：改用三段式精简布局，未打开活跃对话时自动隐藏对话区块并默认优先展示 Gemini 额度。
2. **模型与订阅方案着色**：模型名称去框斜体分段着色，新增显示当前账号的 Free / Plus / Pro / Ultra 订阅档位。
3. **亮 / 暗色主题全面适配**：右键信息卡、底部静态遥测栏、挂件设置面板与头顶气泡外框全面跟随客户端明暗主题实时切换。
4. **全局五档配色与倒计时统一**：上下文、缓存命中与剩余额度全界面统一五档语义色；额度气泡精简为 `剩余 / 离重置` 与 `X时XX分` / `X天X时` 紧凑倒计时。
5. **细节与排版修复**：进度条 `0%` 彻底归零，修复统计栏与报告气泡的空格间距及括号变动着色。

> 📋 本次候选版本的完整更新内容、风险说明与后续重构规划，详见 [v0.8.3-rc.1+1129 更新说明](./changelogs/v0.8.3-rc.1+1129.md)。

---

## 🚀 快速上手

### 环境要求
- **Google Antigravity** 桌面客户端（原生兼容并无损保留 `AG_ZH` 中文汉化补丁）
- **Node.js 18+**（终端执行 `node -v` 确认）

### 安装 / 更新 / 卸载

> [!IMPORTANT]
> **从 `v0.8.x` 及更早版本升级必读（破坏性重构）**
>
> 新版已彻底移除外部 Sidecar 进程、Skill 与上下文观察窗，且不内置旧版残留迁移兼容逻辑。若你曾安装过 `<= v0.8.x` 旧版本，升级前**请务必先运行旧版本的卸载程序**（双击旧版目录中的 `uninstall-hud.bat`，或执行旧版 `node setup.cjs --uninstall --kill`）清理旧 Sidecar 进程与残留文件，再执行新版安装。若环境中曾安装过原版 `antigravity-observer` 等同类窗口挂件补丁，也请先运行原补丁的卸载脚本，以免同一个窗口角落里挤着两只挂件。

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
| **左键戳她一下，再点一下气泡** | 弹出浓缩额度卡片与她的前半句碎碎念；点气泡翻面看下半句，再点收起 |
| **左键连续快戳三下** | 触发独立的 `easter` 小彩蛋与专属音效 |
| **让她干活、烧脑或卡在审批时** | 观察她的神态切换与头顶忙碌气泡；思考途中戳她也会有不同于平时的反应 |
| **对话刚结束时** | 她会举着本轮消耗账单等你过目；点一下聊天框、敲个字或按 `Esc` 就会乖乖退回待机 |
| **按住她到处拖动** | 窗口四角随便贴边吸附，拖到左边她还会自己转身 |
| **右键点她** | 呼出三段式遥测与额度详情卡，或切进挂件设置面板微调大小、气泡、音效与停靠角落 |
| **瞥一眼输入框下方的静态遥测栏** | 纯只读展示当前上下文占用、压缩次数、缓存命中率、总消耗、输出速率与轮次步数（无点击弹窗干扰） |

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
