# v0.9.1+1202 更新说明

本版本是一次核心底层重构：彻底移除外置 Sidecar 伴生服务与上下文观察窗，转为纯 Electron 主进程直连本地遥测架构；全面取消后台周期性云端额度轮询，改为本地状态与按需额度严格分离的事件驱动机制，并在设置面板与右键信息卡中提供更精细的轮询频率、额度策略与双段刷新控制。

> **⚠️ 破坏性升级提示（从 `v0.8.x` 及更早版本升级必读）**
> 本版本已完全移除旧版 Sidecar 服务与关联 Skill。从 `<= v0.8.x` 升级前，请先运行旧版本的 `uninstall-hud.bat`（或 `node setup.cjs --uninstall`）彻底卸载，再运行新版本的 `install-hud.bat`（或 `node setup.cjs`）完成干净安装。

---

### 架构重构与精简

* **彻底移除 Sidecar 后台服务与 Skill 伴生组件**：不再需要启动额外的本地 HTTP 伴生进程，插件体积与运行时开销大幅降低，同时精简了安装与体检流程。物理删除 `sidecars/` 与 `skills/` 目录，将 `hud/main_bridge.js` 升级为独立的 Electron 主进程本地直连管道（直接读取 `transcript.jsonl` 并通过 Connect-RPC 通信），同步重构 `setup.cjs`（移除 `--sidecar-only`、`restartRunningSidecarServer()` 及 Sidecar/Skill 部署逻辑，改写 `--check` / `--doctor` 为独立资产与 `daemon/hub_*.json` 活性校验）并清理 `plugin.json` 与 `.bat` 文案。
* **移除应用内上下文观察窗，底部栏转为纯静态展示**：移除了点击底部栏或右键卡片打开的独立观察窗弹窗，输入框下方的统计栏现在仅作为轻量静态遥测条展示核心数据，不再拦截鼠标悬停或点击，右键卡片底部也精简为「刷新 / 挂件设置」双按钮布局。彻底清理 `#agy-geminitan-hud-modal` DOM、CSS 与 `openObserverModal` 等渲染逻辑，移除 `geminitan-hud:get-breakdown` 与 `geminitan-hud:list-conversations` 两个 IPC 通道，并去除 `#agy-geminitan-stats-bar` 的点击事件、悬浮样式与 `title` 提示。
* **彻底取消后台定时云端额度轮询，转为事件驱动按需查询**：现在插件在后台待机或高频刷新本地对话状态时不会再自动向云端发起额度或账号轮询，仅在冷启动、回合结算或主动查看卡片/气泡等明确交互时按锁更新，大幅降低异常请求频率风险。在 `hud/main_bridge.js` 内新增闭包单例 `lsBridgeManager` 实施严格双平面隔离——平面 A（`geminitan-hud:get-state` / `refreshContextOnly()`）仅读本地日志与本地内存快照，平面 B（`geminitan-hud:fetch-quota` / `requestQuotaUpdate(mode)`）集中管控 `boot-init` / `natural` / `turn-end-force` / `thinking-force` / `full-force` 意图并将 `{ forceRefresh: true }` 严格收敛于私有 `_runQuotaFetch()`。
* **订阅方案与模型目录改为单次冷启动常驻缓存**：账号订阅档位与可用模型列表现在仅在冷启动时获取一次并常驻内存，日常使用不再周期性重复拉取，仅在遇到未知新模型或主动全量刷新时按冷却重新探测。将 `GetUserStatus` 与 `GetCascadeModelConfigData` 整合为无限 TTL 的 `ensureStaticBundle()` 静态层（失败后按 `5000ms` 退避，未知 `modelEnum` 探测冷却 `UNKNOWN_MODEL_PROBE_MS = 60000ms`）。

### 新增功能与交互升级

* **新增本地状态轮询频率切换**：现在可以在挂件设置中自由选择「快速 0.4s」或「低速 1.0s」两种本地读取节奏，兼顾动画响应灵敏度与省电需求，切换后立即生效且全程不触发云端请求。新增持久化偏好 `contextPollMs`（`400 | 1000`，默认 `400`），由 `startOrSyncContextPollTimer()` 动态重建本地轮询定时器，并缩短本地轨迹缓存 `TRAJ_SUMMARY_TTL_MS` 至 `300ms`、结束防抖 `TURN_END_DEBOUNCE_MS` 至 `400ms` 及 `idleGraceMs` 至 `600ms`。
* **新增「对话完成报告」三档额度策略与无额度精简气泡**：现在既可以一键关闭完成报告，也可以在开启报告时分别选择「关闭（仅看命中与上下文，零额度请求）」「仅缓存」或「标准（结算自动对比并获取准确消耗）」；关闭报告内额度后气泡会自动收拢为三行居中排版。新增偏好 `turnQuotaMode`（`'off' | 'cache' | 'standard'`，默认 `'standard'`），`finalizeTurnEnd()` 在 `standard` 模式下调用 `getQuotaForceTurnEnd()` 执行「先查本地 LS 缓存指纹比对（Stage 1）→ 未变再穿透云端（Stage 2）」两段结算，关闭时为 Stage 3 气泡附加 `.is-no-quota` 样式并隐藏消耗/剩余两行。
* **新增「思考中实时额度」三档模式与风险提示**：默认关闭思考期额度查询以保障安全，有需要时可在设置中手动切换为「仅缓存」或带醒目红色警示的「!! 实时 !!」模式，在 AI 思考期间查看额度动态。新增偏好 `thinkingQuotaMode`（`'off' | 'cache' | 'force'`，默认 `'off'`），通过独立 5 秒定时器 `syncThinkingQuotaTimer()`（仅在 `isThinkingNow()` 期间运行）分别触发 `natural` 或 `thinking-force` 请求，并配以 `.agt-chip-danger` 警示样式。
* **右键信息卡「刷新」按钮升级为短按 / 长按双段交互**：点按刷新按钮可安全读取缓存刷新（共享 15 秒自然防抖锁），按住按钮 1 秒待充能进度条填满后可触发全量强制刷新，同步更新订阅方案、模型目录与最新云端额度。在 `.agt-btn-refresh` 上实现 `pointerdown` / `pointerup` 1000ms 线性充能动画，分别路由至 `requestQuotaUpdate('natural')` 与 `requestQuotaUpdate('full-force')`（含 `15000ms` `FULL_FORCE_LOCK_MS` 锁），并通过 `hud.isChargingRefresh` 在充能期间挂起 `renderTelemetryCard()` DOM 重绘防止中断。
* **本地倒计时无请求自动刷新与窗口失焦回归同步**：打开额度气泡或右键卡片后，重置倒计时每 15 秒自动平滑更新且不发任何网络请求；离开窗口超过 5 分钟后切回时会自动触发一次安全的自然额度刷新。新增零 IPC 的 15 秒 `syncLocalCountdownTimer()` 本地重绘定时器，并监听 `window` 的 `blur` / `focus` 事件记录 `hud.lastWindowBlurAt`，切回窗口超过 `5min` 时调用 `requestQuotaUpdate('natural')`（`visibilitychange`、切换对话与思考期戳一戳均不再触发额度查询）。
* **新增本地 RPC 请求审计日志（调试核验用）**：现在会在插件目录下自动记录每次账号与额度相关的本地 RPC 调用明细，方便核验各交互触发时机、防抖拦截效果与云端穿透次数。在 `hud/main_bridge.js` 中新增 `debugRpcAudit` 模块（默认 `ENABLED = true`，自动过滤 `GetAllCascadeTrajectories` 与 `GetCascadeTrajectoryGeneratorMetadata` 高频本地调用），按进程会话写入 `~/.gemini/config/plugins/agy-geminitan-hud/debug_logs/quota_rpc_<timestamp>_pid<pid>.jsonl`，记录调用来源、是否穿透、原始指纹变动及拦截计数，并自动滚动保留最近 `30` 份日志（`MAX_SESSION_FILES = 30`）。

### 修复与优化

* **解耦思考期与回合结算的强制刷新冷却锁**：修复开启「思考中实时额度」后，思考末期的 5 秒刷新可能意外挡住紧接着的回合结算刷新、导致本轮消耗统计滞后的问题。将原共享 `_lastForceAtMs` 拆分为独立的 `_lastThinkForceAtMs`（`5000ms`）与 `_lastTurnForceAtMs`（`TURN_FORCE_GUARD_MS` 由 `8000ms` 缩短为 `3000ms`），并将 `3s` 冷却校验下沉至 `getQuotaForceTurnEnd()` 的 Stage 2 前，确保 Stage 1 本地缓存检查始终执行。
* **移除过时的模型配置额度兜底，诚实展示「无法获取额度」状态**：修复额度接口返回空结果或获取失败时，右键卡片可能一直卡在「正在同步额度数据…」或展示无时间窗口伪数据的问题。删除 `modelQuotas` 提取逻辑与 `buildQuotaFromModelConfigs()` 兜底路径，在 `computeRawQuotaFingerprint()` 中为空响应返回 `'__EMPTY_QUOTA__'` 哨兵值，并在 `preload_hud.js` 新增 `hud.quotaFetchSettled` 状态以在异常或空返回后准确渲染「无法获取额度」。
* **严格兑现关闭报告额度时的零自动请求与设置提示**：修复冷启动后首次进入思考时，即使已关闭完成报告或关闭报告额度，仍可能静默触发一次基线额度请求的问题，并在设置页补充思考中途开启可能影响当轮统计的说明。在 `syncThinkingTransition()` 中为冷启动基线拉取补加 `turnCostBubble !== false && turnQuotaMode !== 'off'` 门控，并在 `renderSettingsPanel()` 补充对应场景的 `.agt-set-hint` 说明文案。
* **清理退役模型规则并升级额度组快速失败诊断提示**：移除已下线的 `OpenAI (GPT/Codex)` 与 `Gemini 4 Argon` 遗留识别规则，统一 `Gemini` 与 `Claude` 两大模型家族匹配；遇到无法归类的新模型或异常额度组时不再静默误匹配，而是在右键卡片顶部显示诊断提示并以无色兜底行呈现。精简 `QUOTA_FAMILY_RULES` 与两处模型匹配正则为 `Gemini`（`gemini|google|neon|hydrogen|carbon|orchestrator`）与 `Claude`（`claude|anthropic|opus|sonnet|haiku`），引入 Fast-Fail 额度匹配与 `.agt-card-notice` 顶部诊断提示条。
* **提升本地日志解析精度与子代理状态识别**：修复多条状态更新重复累计轮次与 Token 的问题，压缩后上下文占用可即时回落，且主对话空闲但后台子代理仍在工作时不再误判为思考结束；同时修复连续确认多问题弹窗时的短暂闪烁。在 `main_bridge.js` 中移植按 `step_index` 去重的增量 Token 统计、`cleanUserPrompt` / `isSmartHandoffRequestText` 过滤、`CHECKPOINT` 压缩估算与 `traj.hasActiveChildren` 思考态维持逻辑，优化 `callLsRpc()` 的 `Content-Length` / `Connect-Protocol-Version: 1` 头与断连自动刷新 `cachedHub`，并移除 `preload_hud.js` 中旧版 `waitClearGraceUntil` / `isConfirmControlTarget` 2.2s 盲区补丁。
* **修复戳一戳计数保存竞态并清理冗余卡片状态计算**：修复刚戳完 Gemini-tan 的 1.5 秒内修改设置或拖拽停靠位置时，待写入的戳一戳次数可能被并发保存覆盖的问题，并移除右键卡片中已停用的状态标签计算以减少无效开销。在 `savePrefsPatch()` 与 `pick-audio` 写入路径中同步落盘待定 `patCount` 避免单窗写覆盖，并永久删除 `renderTelemetryCard()` 内未渲染的 `poseInfo` / `getWaitKindNow()` 计算与 `.agt-state-tag*` 死样式。

### 安装与使用提示

* **全新安装**：直接双击 `install-hud.bat`（或运行 `node setup.cjs`）即可自动完成资源同步与 `app.asar` 注入。
* **旧版升级**：若此前安装过 `v0.8.x` 及更早版本，请务必先执行旧版卸载脚本清理残留 Sidecar 与 Skill 后再安装本版本。
