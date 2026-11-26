# AGY Gemini-tan HUD

> Google Antigravity 应用内 Gemini-tan 8 状态伴生挂件、输入框紧凑遥测栏与上下文 / 模型额度观察窗（含原生 Sidecar 侧栏）。  
> *✍️ 注：除了最底下一本正经的许可证与致谢，本篇 README（以及挂件肚子里的几百句台词）均由 Gemini-tan 本人亲笔撰写。*

[![Version](https://img.shields.io/badge/version-0.8.0--rc.1%2B1127-6366f1.svg)](https://github.com/Hagosaix/agy-geminitan-hud)
[![License: MIT](https://img.shields.io/badge/license-MIT-10b981.svg)](./LICENSE)
[![Platform](https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-8b5cf6.svg)](#快速上手)

本项目是从 [`yunjuanyunshu114-byte/antigravity-observer`](https://github.com/yunjuanyunshu114-byte/antigravity-observer) 分支派生的个人改版（插件 ID：`agy-geminitan-hud`）。

本仓库依托原库成熟的观测与注入架构进行拓展，主要基于个人使用喜好与习惯做了重新取舍：**核心路线是在保证「开箱即用」完整体验的同时，将个性化定制尽量收敛为「安装期资产化」**——减少安装后在 GUI 面板里的繁琐配置，改用清晰的目录与文件契约一步到位（这一思路仍在持续演进与改进中）。

> 💡 **关于这个工具到底是什么、底层如何运作**：可以前往 [原版仓库 README](https://github.com/yunjuanyunshu114-byte/antigravity-observer#readme) 查阅，那边讲得更为详尽。

![日常额度概览与情境台词气泡](./docs/screenshots/01-quota-idle.png)
![本轮对话完成报告与紧凑统计栏](./docs/screenshots/02-turn-done.png)

> 📸 *更多表情正在请求 Gemini 娘~~~ 至于其余细节，无图也有真相，装好后亲自去角落里戳一戳她就知道了。*

---

## ✨ 这个改版有什么不同？

- **更细腻的 8 状态陪伴与忙碌气泡**：由原本的 4 张单图扩展为 8 种状态机。无论是常规思考、上下文过半或长时苦思触发的「🔥 正在雷霆大思考……」，还是停下来等你点审批确认（`Proceed` / 提问卡）时的「⏳ 正在等待你……」，她都会切换对应的神态与常驻气泡安静陪着（等待确认时还会贴心地暂停思考计时）。
- **海量台词（Gemini 娘亲口生成）**：内置 **430+ 条/组**高浓度台词。平时点开额度气泡，她会根据当前 5h / 周剩余额度档位、重置倒计时甚至星期几与昼夜时段动态挑话聊；**再点一下气泡还能翻面接上下半句**。
- **不催促的完成报告 & 极简统计栏**：去掉了 10 秒自动消失的倒计时，每轮对话结束后的消耗报告卡会安静留着，等你点击输入框、开始打字或按 `Esc` 时自然收起；输入框下方的统计栏也剃掉了多余图标与圆环，只留最清爽的等宽数字与 `512k` 统一上下文基准。
- **定制外置化**：移除了设置面板里低频的传图与改词入口，换成了立绘轮换周期滑块与思考气泡开关；换立绘和改台词全部交给外置目录与 JSON 资产。

> 📋 本次候选版本的完整底层改动、修复与安全加固细节，详见 [v0.8.0-rc.1+1127 更新说明](./changelogs/v0.8.0-rc.1+1127.md)。

---

## 🚀 快速上手

### 环境要求
- **Google Antigravity** 桌面客户端（原生兼容并无损保留 `AG_ZH` 中文汉化补丁）
- **Node.js 18+**（终端执行 `node -v` 确认）

### 安装 / 更新 / 卸载

1. **获取文件**：前往 [GitHub Releases](https://github.com/Hagosaix/agy-geminitan-hud/releases) 下载最新版本压缩包并解压（或使用 `git clone https://github.com/Hagosaix/agy-geminitan-hud.git` 拉取）。
2. **执行安装**：
  **Windows 一键脚本**（推荐，自动处理进程、同步资产、无损写入 `app.asar` 并重启客户端）：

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

> [!NOTE]
> 若环境中曾安装过原版 `antigravity-observer` 等同类窗口挂件补丁，建议先运行原补丁的卸载脚本，以免同一个窗口角落里挤着两只挂件。本插件的配置与数据独立存放于 `~/.gemini/config/plugins/agy-geminitan-hud/`，互不干扰。

### 🎮 探索指南（核心交互速查）

不用背说明书，把她当成一个塞在 IDE 角落里的小游戏即可：

| 试试看这么做 | 会发生什么？ |
| :--- | :--- |
| **左键戳她一下，再点一下气泡** | 弹出浓缩额度卡片与她的前半句碎碎念；点气泡翻面看下半句，再点收起 |
| **左键连续快戳三下** | 触发独立的 `easter` 小彩蛋与专属音效 |
| **让她干活、烧脑或卡在审批时** | 观察她的神态切换与头顶忙碌气泡；思考途中戳她也会有不同于平时的反应 |
| **对话刚结束时** | 她会举着本轮消耗账单等你过目；点一下聊天框、敲个字或按 `Esc` 就会乖乖退回待机 |
| **按住她到处拖动** | 窗口四角随便贴边吸附，拖到左边她还会自己转身 |
| **右键点她 / 点输入框下方的数字** | 呼出完整遥测卡、基础外观微调面板，或是打开「上下文观察窗」查查 Token 账本 |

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
`setup.cjs` 同样支持 `--check`（状态检查）、`--doctor`（契约自检）、`--apply-staged`（应用暂存包）、`--sidecar-only`（仅装侧栏）及 `--install-dir <path>` 等维护参数，具体用法与原库一致，可参考 [原版 README](https://github.com/yunjuanyunshu114-byte/antigravity-observer#readme)。

---

## 许可证与致谢

### 许可证与美术素材声明
- **源代码与脚本**：基于 [MIT License](./LICENSE) 开源。
- **立绘美术素材**：`assets/frames/` 与 `assets/logo.png` 不适用 MIT 协议：
  - Gemini-tan 角色人设：`zipzippipe`
  - 默认表情图包来源：Bilibili UP 主 [莫末陌寞](https://space.bilibili.com/4444306) — [【Gemini】A创聊天表情64张](https://www.bilibili.com/video/BV1F34G6BEVA)（已获发布者许可用于本仓库默认展示）。

### 开源致谢
本项目基于 [`yunjuanyunshu114-byte/antigravity-observer`](https://github.com/yunjuanyunshu114-byte/antigravity-observer)（MIT）派生与重构，同时致谢以下上游与参考项目：
- [`subamanis/agy-cockpit`](https://github.com/subamanis/agy-cockpit)（Sidecar 观测核心与 UI 基础）
- [`MeteorNOX/DeepSeek-Balance-Whale-Widget`](https://github.com/MeteorNOX/DeepSeek-Balance-Whale-Widget)（挂件交互手感、三段式气泡、音频与吸附机制）
- [`Void-LifeStream/dsh-gemini-kitten-widget`](https://github.com/Void-LifeStream/dsh-gemini-kitten-widget) / [`Sutera-Diffusus/dsh-whale-musume`](https://github.com/Sutera-Diffusus/dsh-whale-musume)（伴生挂件交互理念参考）
- [`n2ns/antigravity-panel`](https://github.com/n2ns/antigravity-panel) / [`YashjitPal/BetterGravity`](https://github.com/YashjitPal/BetterGravity) / [`qqxpee/antigravity2-cn`](https://github.com/qqxpee/antigravity2-cn)
