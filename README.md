# AGY Gemini-tan HUD

> Google Antigravity 应用内 Gemini-tan 8 状态伴生挂件、输入框紧凑遥测栏与上下文 / 模型额度观察窗（含原生 Sidecar 侧栏）。

[![Version](https://img.shields.io/badge/version-0.7.1%2B1126-6366f1.svg)](https://github.com/Hagosaix/agy-geminitan-hud)
[![License: MIT](https://img.shields.io/badge/license-MIT-10b981.svg)](./LICENSE)
[![Platform](https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-8b5cf6.svg)](#快速上手)

- **插件 ID**：`agy-geminitan-hud`（Sidecar URI：`sidecar://agy-geminitan-hud/geminitan-hud/ui.html`）
- **定位路线**：普通用户开箱即用（一键安装即生效）；进阶用户按目录与源码契约在安装前自行定制立绘与台词，不堆砌低频 GUI 配置。

---

## 快速上手

### 环境要求
- **Google Antigravity** 桌面客户端（原生兼容保留 `AG_ZH` 中文汉化补丁）
- **Node.js 18+**（终端执行 `node -v` 确认）

### 安装 / 更新 / 卸载

**Windows 一键脚本**（推荐，自动结束进程、同步资源、无损写入 `app.asar` 并重启客户端）：
- 安装 / 更新：双击 [`install-hud.bat`](./install-hud.bat)
- 安全卸载：双击 [`uninstall-hud.bat`](./uninstall-hud.bat)

**命令行（Windows / macOS / Linux）**：
```bash
# 安装 / 更新（Windows 如客户端运行中可加 --kill --relaunch）
node setup.cjs
node setup.cjs --kill --relaunch

# 校验安装状态与运行契约
node setup.cjs --check
node setup.cjs --doctor

# 安全卸载
node setup.cjs --uninstall --kill --relaunch
```

> [!NOTE]
> 如环境中曾安装过其他同类 ASAR 窗口挂件补丁（例如上游 `antigravity-observer`），建议先卸载旧补丁，避免同一窗口内同时渲染两个挂件。本插件配置与数据独立存储于 `~/.gemini/config/plugins/agy-geminitan-hud/`，与旧版互不干扰。

### 核心交互速查

| 交互 | 行为 |
| :--- | :--- |
| **左键单击挂件（第 1 次）** | 触发 `poke` 差分与音效，弹出当前主模型 5h / 周剩余额度与上下文气泡 |
| **左键单击气泡（第 2 次）** | 切换随机内置台词（支持实时变量占位符） |
| **左键单击气泡（第 3 次）** | 关闭气泡 |
| **左键三连戳挂件** | 触发 `easter` 彩蛋差分与音效 |
| **每轮对话完成** | 进入 `done_light` / `done_deep` 状态并弹出本轮额度消耗与新增 Token 气泡；点击气泡、在输入框聚焦/键入或按 `Esc` 解除并返回 `idle` |
| **右键单击挂件** | 打开上下文 / Token / 额度详情卡，可进入「Gemini-tan 上下文观察窗」或「挂件设置」（尺寸、气泡缩放、透明度、轮换周期、音效与贴边停靠） |
| **按住拖拽挂件** | 自由拖动并自动四边贴边吸附（靠左自动水平翻转） |
| **点击输入框紧凑遥测栏** | 打开上下文深度观察窗（支持多会话切换与 `System / Tools / Chat` 构成拆解） |

---

## 进阶定制契约

### 1. 8 状态机与优先级

严格按以下优先级判定当前渲染状态：

```text
poke > easter > ask > think_deep / think_light > done_deep / done_light > idle
```

| 状态键 (`stateKey`) | 触发条件与说明 |
| :--- | :--- |
| `poke` | 左键点击挂件的短时交互反馈 |
| `easter` | 左键三连戳触发的彩蛋状态 |
| `ask` | 等待用户审批或提问；处于该状态时**暂停**本轮思考计时 |
| `think_light` | AI 思考/生成中（常规负载） |
| `think_deep` | AI 思考/生成中，且满足 `contextPct > 50%` 或本轮累计思考 `> 5min` |
| `done_light` | 常规轮次结束（含 `800ms` 结束防抖） |
| `done_deep` | 重度轮次结束（含 `800ms` 结束防抖） |
| `idle` | 默认待机态 |

### 2. 立绘资产目录契约 (`assets/frames/<stateKey>/`)

替换仓库下 `assets/frames/` 对应子目录中的图片后，重新运行 [`install-hud.bat`](./install-hud.bat) 或 `node setup.cjs` 即可全量覆盖同步到插件目录：

- **目录列表**：`idle`、`think_light`、`think_deep`、`ask`、`poke`、`easter`、`done_light`、`done_deep`
- **格式与限制**：支持 `.png` / `.webp` / `.jpg` / `.jpeg`；每个目录按文件名自然排序最多取前 **5** 张，单图上限 **4MB**
- **空目录回退规则**：
  - `think_deep` 实际立绘池会合并 `think_light` + `think_deep`（两者皆空时回退 `idle`）
  - 其余非 `idle` 目录留空时自动回退至 `idle`（`idle` 至少需保留 1 张有效图片）

### 3. 内置台词与占位符

修改 [`hud/preload_hud.js`](./hud/preload_hud.js) 顶部的 `BUILTIN_DIALOGUES` 数组并重新运行安装脚本即可生效。支持以下 7 个实时占位符：

| 占位符 | 含义 | 占位符 | 含义 |
| :--- | :--- | :--- | :--- |
| `{quota_5h}` | 主模型 5h 剩余百分比 | `{ctx_max}` | 上下文窗口上限 |
| `{quota_week}` | 主模型每周剩余百分比 | `{tokens}` | 本会话累计 Token |
| `{ctx_pct}` | 上下文窗口占用百分比 | `{model}` | 当前会话模型名 |
| `{ctx_used}` | 上下文已用 Token | | |

### 4. CLI 维护参数

| 参数 | 说明 |
| :--- | :--- |
| `--check` | 检查插件资源同步状态、ASAR 注入状态及 `AG_ZH` 汉化完整性 |
| `--doctor` | 运行完整契约自检（支持附加 `--json` 输出 JSON 报告） |
| `--apply-staged` | 应用已校验暂存的 `app.asar.geminitan-staged` |
| `--sidecar-only` | 仅部署 Sidecar 侧栏与 Skill，不修改客户端 `app.asar` |
| `--install-dir <path>` | 手动指定 Antigravity `resources` 目录路径 |
| `--kill --relaunch` | 配合安装/卸载/应用暂存自动结束并重启 Antigravity（Windows） |
| `--uninstall` | 卸载 Sidecar 插件并还原 `app.asar` 中的 HUD 注入块 |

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
