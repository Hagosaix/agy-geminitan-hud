---
name: agy-geminitan-hud
description: 打开或使用 AGY Gemini-tan HUD（Gemini-tan 上下文观察窗与伴生挂件），查看当前对话的上下文长度、Token 消耗、缓存命中率与模型剩余额度。
---

# AGY Gemini-tan HUD

当用户询问上下文窗口占用、压缩次数、Token 用量、缓存命中率、模型剩余额度，或希望打开上下文观察窗 / 调整应用内 Gemini-tan 伴生挂件时：

1. 直接在回复中提供原生伴生侧栏跳转胶囊链接：
   `[Gemini-tan 上下文观察窗](sidecar://agy-geminitan-hud/geminitan-hud/ui.html)`
2. 应用内 Gemini-tan 伴生挂件交互方式：
   - **8 状态自动响应**：按优先级 `poke` > `easter` > `ask` > `think_deep` / `think_light` > `done_deep` / `done_light` > `idle` 切换立绘差分（上下文 > 50% 或累计思考 > 5 分钟进入重度态，等待审批/提问时进入 `ask` 态并暂停计时）；
   - **每轮对话完成**：进入完成态并弹出本轮额度与新增 Token 报告气泡，点击气泡、在输入框聚焦/键入或按 `Esc` 返回待机；
   - **左键单击形象**：触发 `poke` 差分与音效，打开额度与上下文气泡；再次单击气泡切换内置台词，第三次单击关闭气泡；
   - **左键三连戳形象**：触发 `easter` 彩蛋差分与音效；
   - **右键单击形象**：打开上下文 / Token / 额度详情卡片，可进入「上下文观察窗」或「挂件设置」（尺寸、气泡缩放、透明度、轮换周期、音效与贴边停靠）。
3. 校验与维护命令（仓库目录下）：
   - `node setup.cjs --check` 检查安装状态
   - `node setup.cjs --doctor` 执行 Antigravity 契约自检
   - `install-hud.bat`（一键安装/更新并重启 Antigravity） / `uninstall-hud.bat`（一键安全卸载）。
