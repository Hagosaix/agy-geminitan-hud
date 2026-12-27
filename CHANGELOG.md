# v0.10.10-rc.1+1228 (main) 候选版发布说明

> **分支 / 性质**：`main` 候选版（基于 `v0.10.9+1227 (dev)` 封板汇总自 `v0.9.3+1207` 以来的全部改动与文档同步）。
> **用户版汇总日志**：面向一般用户的完整更新说明与升级提示已归档至 [`changelogs/v0.10.10-rc.1+1228.md`](./changelogs/v0.10.10-rc.1+1228.md)。

- **简述**：整理并发布 `v0.10.10-rc.1+1228` 主分支候选版文档、更新速览、预览截图与版本同步（功能与稳定性基线与 `v0.10.9+1227` 一致）。
- **开发详述**：
  - 新增 [`changelogs/v0.10.10-rc.1+1228.md`](./changelogs/v0.10.10-rc.1+1228.md) 汇总 `v0.9.3+1207 → v0.10.10-rc.1+1228` 全量用户向更新说明；
  - 同步升级 `plugin.json`、`README.md`、`docs/MANUAL.md`、`hud/main_bridge.js` 与 `hud/preload_hud.js` 版本标识至 `0.10.10-rc.1+1228`，更新 `README.md` 更新速览、预览图与协作边界说明，补齐 `docs/MANUAL.md` 细节说明。

---

# v0.10.9+1227 (dev) 更新说明

> **分支 / 性质**：`dev` 开发测试版（基于 `v0.10.8+1225` 的安装脚本单文件收敛与同会话快速续发并发误标修复更新）。
> **阅读说明**：每项变更均提供两层说明——首行为面向用户的简述，次行为面向开发者的详细技术变更。

---

## 改动与调整

### 安装脚本单文件自包含收敛
- **简述**：将原 `src/asar_patcher.js` 中的 `app.asar` 解析、补丁写入与完整性校验逻辑直接整合进根目录 `setup.cjs` 并移除 `src/` 目录，进一步精简仓库与分发包结构；安装、更新、卸载及校验命令的使用方式与行为保持完全不变。
- **开发详述**：
  - `setup.cjs` & `src/asar_patcher.js`：引入 `node:crypto` 并内联 `ASAR_BLOCK_SIZE`、`computeIntegrity()`、`readAsarLayout()`、`patchAsarArchive()` 与 `validateAsarCandidate()`，移除外部 `./src/asar_patcher` 模块依赖并删除 `src/asar_patcher.js`。

---

## 问题修复

### 修复同会话快速续发误触发「并发区间合算（`🔀`）」标记
- **简述**：修复单个对话在上一轮刚结束、结算请求尚在返回途中的极短窗口内立即续发下一轮时，任务记录表错误将新回合标为紫色底纹与 `🔀`（并发区间合算）的问题；仅当确有 2 个及以上不同会话同时运行或交叉结算时才触发并发合算标记。
- **开发详述**：
  - `hud/main_bridge.js`（`bgTracker.syncOverlapFlags`）：将原有 `_activeTurns.size + _settleInFlightMap.size >= 2` 计数改为按 `convId` 去重统计 `_activeTurns` 与 `_settleInFlightMap` 并集大小（仅累加 `!_activeTurns.has(cid)` 的在途结算会话），避免同一会话同时命中两张表时被重复计为并发。

---

# v0.10.8+1225 (dev) 更新说明

> **分支 / 性质**：`dev` 开发测试版（基于 `v0.10.7+1225` 的任务记录扩容与相对日期补全、跨会话思考计时水合、完成报告防误关收窄、启动音与打断/回滚生命周期重构及全链路自愈兜底更新）。
> **阅读说明**：每项变更均提供两层说明——首行为面向用户的简述，次行为面向开发者的详细技术变更。

---

## 改动与调整

### 任务记录扩容至 100 条与悬停提示补齐相对日期
- **简述**：将右键「📋 任务记录」的内存保存上限由 `40 条` 提升至 `100 条`；同时在悬停提示中补齐自然日相对日期（`今天 / 昨天 / 前天`，更早显示 `MM-DD`，跨年显示 `YYYY-MM-DD`），常规会话/旁支行展示 `完成于 <日期> HH:MM:SS 耗时 m'ss"`，`云端` 变动行由单行扩展为两行并补充 `记录于 <日期> HH:MM:SS`，便于跨天追溯历史账本。
- **开发详述**：
  - `hud/main_bridge.js`：`bgTracker` 常量 `MAX_RECENT_REPORTS` 由 `40` 调整为 `100`。
  - `hud/preload_hud.js`：将 `fmtHistClockHMS()` 升级为 `fmtHistTooltipDateTime(ms, nowMs)` 按本地自然日差值拼接相对日期；`renderHistoryPanel()` 在单次渲染入口统一采样 `nowMs = Date.now()` 传入 `buildHistRowTitle(r, nowMs)` 与 `云端` 行两行 `title`（`侦测到云端额度变化\n记录于 ...`）。
  - `README.md` & `docs/MANUAL.md`：同步更新任务记录 `100 条` 上限与第 3.2 节悬停日期格式说明。

---

## 问题修复

### 跨会话思考计时单向水合（修复切回漏进「雷霆大思考」）
- **简述**：修复后台对话思考已超过 `5 分钟`（且上下文占比未超 `50%`）时，从其他会话切回前台查看后前端计时归零、未能立即进入「🔥 正在雷霆大思考……」且 `{work}` 台词耗时从 `0秒` 重算的问题；切回活跃会话现可无缝延续主进程已累计的在途思考时长，结束后结算耗时也不会双倍叠加。
- **开发详述**：
  - `hud/main_bridge.js`：新增顶层 `_getActiveTurnWorkMsHook` 与只读方法 `bgTracker.getActiveTurnWorkMs(rawConvId, now)`；`lsBridgeManager.getContextInfo()` 在 `parsed.isThinking || parsed.waitState` 在途态下随状态对象下发 `workMs`（空闲态恒为 `0`，不纳入 `computeConvPushSig` 避免空闲冗余推送）。
  - `hud/preload_hud.js`：新增 `getAlignedBackendWorkMs()` 校验 `hud.convSwitchSettled`、`conv.id === mainCid` 与后端在途态；在 `syncThinkingTransition()` 内先推进本地 tick 再以 `Math.max` 单向对齐后端下界，并在 `idle -> active` 建档时直接以 `trackedWorkMs` 初始化 `hud.turnWorkAccumMs`（规避切换二次清零）。

### 修复完成报告（Stage 3）点击对话区空白/代码块与跨窗格输入法误关
- **简述**：修复回合结束弹出完成报告后，点击对话消息流空白处（触发客户端自动将焦点重定向回底部输入框）、展开折叠面板、点击回复内嵌代码块，或在分屏副窗格/侧栏旁支框内使用中文/日文输入法打字时，完成报告被意外关闭的问题；直接点击当前主会话聊天输入框、在主输入框内打字或按 `Esc` 仍可正常收起。
- **开发详述**：
  - `hud/preload_hud.js`：移除 `document.addEventListener('focusin')` 及仅服务于该监听的防抖字段 `hud.doneEnteredAt`、`hud.lastWindowFocusAt`（真实点击落点由 `pointerdown` 覆盖，自动聚焦后真实输入由 `keydown` 与 `compositionstart` 覆盖）；将 `isChatInputTarget()` 严格收窄至主会话 `[data-testid="agent-input-box"]`（移除宽泛的 `textarea / input / [contenteditable] / [role="textbox"]` 兜底并排除 Sidecar）；在 `compositionstart` 监听中保持 `hud.composing = true` 全局生效的同时，为 `exitDoneState()` 补齐 `isChatInputTarget(e && e.target)` 隔离门控。

### 启动音触发态减法重构、打断/回滚生命周期对齐与快速续发不吞单修复
- **简述**：系统性修复多项复杂交互下的音效误播与账本异常——包括回滚（Rollback）或思考初段早停撤回重发时错播后台异步恢复音（`bg_start`）、点击停止（Stop）拆卸期间误响提示音或继续计时、打断/完结后 `1~2.5 秒` 内快速续发或后台异步唤醒导致新回合被吞单，以及回滚后轮次号卡死、出现负上下文增量或同长步数重跑不记新账的问题。
- **开发详述**：
  - `hud/preload_hud.js`（启动音去水位化与稳态电平对账）：彻底移除 `seenMainUserTurns`、`lastMainUserStepNode`、`countMainDomUserSteps()`、`getMainUserTurnSignal()`、`getMainObservedUserTurns()` 混合单向水位，收敛为 `lastConsumedUserNode` + `consumedUserNodes (WeakSet)` + `idleReanchorCandidate`（`peekLastMainUserNode` / `consumeCurrentMainUserNodes` / `hasUnconsumedMainUserTail`）；为 `isFreshBlankCreate` 补齐未完结约束防止从空白页切入刚结束的 1 轮历史会话锁死 `newBlankConvTransition`；在前后端一致稳态 `idle` 时执行尾节点对账（空节点或已消费节点即时重锚，虚拟列表翻页新节点两拍确认重锚），并在 `visibilitychange` 切回可见时同步消费视口节点。
  - `hud/main_bridge.js` & `hud/preload_hud.js`（`canceling` 对齐、进场摘槽与 `'ending'` 双窗口抢占）：`lsBridgeManager.getContextInfo()` 全部分支统一暴露 `phase`（`hiddenPushManager.computeConvPushSig` 同步纳入），前端新增 `isCancelingNow()` 在拆卸期封死启动音、计时累加与 `syncThinkingQuotaTimer()`；可见态 `idle -> active` 与 `'ending'` 抢占首拍调用 `refreshContextOnly()`（带 `forceActive: true` 令 `geminitan-hud:get-state` 切换本地 LS `300ms` 活跃 TTL，零云端请求）；`bgTracker.settleTurn()` 确认 `phase === 'idle'` 后、发起任何 `await` RPC 前即释放 `_activeTurns` 槽位并预写基准（`syncOverlapFlags()` 纳入 `_settleInFlightMap`，`existingFlight` 仅在 `!_activeTurns.has(convId)` 时复用旧报告，经 `opts.outMeta` 与在线摘要透传 `stillActive`）；前端区分 `400ms` 防抖期与结算 RPC 飞行期（`settleRpcInFlight = hud.turnEndDebounceTimer === null`），抢占时递增 `hud.settleSeq += 1` 即时开启下一轮，旧 `finalizeTurnEnd()` 回调经 `syncQuietSettlementPayload()` 静默同步配额与账本版本。
  - `hud/main_bridge.js`（`transcript.jsonl` 回滚栈与 5 缓存统一清零防倒灌）：`createTranscriptAccum()` 与 `applyTranscriptLine()` 以 `userRoundStack` + `rollbackCount` 取代单向 `seenUserStepIndices`（保留同位 `CANCELED / ERROR` 与未启动重复刷盘保护防止误杀 `⛔`；真实回滚/早停重发弹出 `>= stepIdx` 轮次恢复上下文快照并清理 `plannerStepTokens` / `seenCheckpointIndices`）；新增 `_onTranscriptRollbackHook`（在 `parseTranscript` 在线增量读取 `prevOffset > 0` 检出回滚或 `bgTracker.tick()` `idle` 态检出 `stepCount < prevKnownSteps` 时触发），联动 `lsBridgeManager.clearConvRollbackCaches()` 与 `bgTracker.handleConvRollback()` 一键清除 `_genMetaCache` / `_lastKnownLsConvState` / `_idleSnapMap` / `_lastSettledMap` / `_knownSideUserRoundsMap` 并递增 `_rollbackSeqMap`，旧结算收尾校验 `_rollbackSeqMap` 与 `!_activeTurns.has(convId)` 防止旧数据倒灌。

### 全链路 IPC 硬超时与异常处理自愈兜底
- **简述**：加固前后端关键异步通道与宿主 DOM 探测的容错边界，避免极端情况下的 IPC 挂起、单次接口异常或宿主瞬态节点变动导致挂件思考态卡死、无法从静默态唤醒或丢弃本轮本地结算账本。
- **开发详述**：
  - `hud/preload_hud.js`：新增 `invokeIpcWithTimeout(channel, payload, timeoutMs = 6000)`（`finally` 自动 `clearTimeout`）统一保护 `finalizeTurnEnd()`（`settle-turn`）、`refreshContextOnly()`（`get-state`）与 `exitMinimizedMode()`（`get-boot` / `save-prefs`）；`finalizeTurnEnd()` 全程包裹 `try / catch / finally` 兜底复位 `'idle'`，切会话、进入 `✦ 待机` 与会话静默卸载统一递增 `hud.settleSeq`；高频 DOM 探测 `detectDomBusy()`、`detectDomWaitKind()`、`getMainDomUserStepNodes()` 外层包裹 `try / catch` 安全退化返回值。
  - `hud/main_bridge.js`：`bgTracker.settleTurn()` 对 `ensureConvGenMetadata()` 与配额查询 RPC 包裹独立 `try / catch` 实施局部降级（单点 RPC 异常不阻断本地 Token/耗时账本生成，仅在 `quotaRpcThrew && !quota` 时隐藏额度）；`parseTranscript()` 回滚处理独立 `try / catch` 保持 Fail-Open。

---

# v0.10.7+1225 (dev) 更新说明

> **分支 / 性质**：`dev` 开发测试版（基于 `v0.10.6+1223` 的回合内额度回升指示、无时间重置字面记账、死代码清理与开箱默认偏好调优更新）。
> **阅读说明**：每项变更均提供两层说明——首行为面向用户的简述，次行为面向开发者的详细技术变更。

---

## 改动与调整

### 回合内额度回升指示（`↑`）、无时间重置字面记账（`+X%`）与死代码清理
- **简述**：适配官方不改变周期 `resetTime` 直接拉满额度（如节日/补偿重置、重置卡）或滑动窗口/预扣校准净回升的场景——本轮任务完成报告「剩余」行在对应窗口百分比前新增绿色 `↑` 标记（百分比数字本身保留原有 5 档余量色，「消耗」行保持纯扣费语义不破坏）；任务记录表对无时间跳变的净回升直接在本轮会话行内以绿色 `+X%` 记录字面净回升量（变时间自然重置维持现役前置独立 `云端` 行 + 新周期消耗双行记法），并在悬停提示追加第 4 行「本轮思考期间，侦测到额度回升」；同时防止 `100%` 满额滚动桶首轮起跑锁锚时误标 `↑`。
- **开发详述**：
  - `hud/main_bridge.js`（`bgTracker.settleTurn`）：移除因 `hasResetTs` 恒真而永不执行的 `: (prevUsed !== null && curUsed <= 5 && prevUsed - curUsed >= 20)` 死代码分支；新增 `rebound5h / reboundWeek / up5h / upWeek` 计算并扩展 `reportItem` 载荷；变时间重置触发 `up* = true` 叠加 `prevUsed* !== null && round1(prevUsed*) >= 0.1` 守卫防止满额滚动桶首轮起跑误标；未命中时间重置且 `round1(curUsed - prevUsed) <= -0.1` 时置 `delta* = 0`、`rebound* = round1(prevUsed - curUsed)`、`up* = true`（零百分比猜测魔数，跨套餐通用）。
  - `hud/preload_hud.js` & `docs/MANUAL.md`：Stage 3 完成报告 `剩余` 行按 `ts.up5h / ts.upWeek` 复用 `.agt-t2` 渲染 `<span class="agt-t2">↑</span>`；`fmtHistQuotaCellHtml()` 在 `!r.quotaHidden` 下优先将 `rebound >= 0.1` 按 `.agt-fw-semi.agt-t2` 渲染为 `+X%`；`buildHistRowTitle()` 在 `!r.quotaHidden && (r.up5h || r.upWeek)` 时追加第 4 行 `本轮思考期间，侦测到额度回升`；同步补全 `docs/MANUAL.md` 第 1.2、3.1、3.2 节与 FAQ 说明。

### 三项偏好默认值开箱体验调优
- **简述**：调整三项开箱默认设置以改善初次使用体验——**「💬 额度气泡自动弹出」**改为默认开启（待机或报告解除满 `5 秒` 自动展开额度与碎碎念，零额外云端请求）、**「☁️ 戳挂件消除星标」**改为默认开启（待机左键戳挂件同步消除云端变动常亮星标）、**「⚡ 思考轮换周期」**默认间隔由 `5s` 放缓至 `8s` 减少思考态频繁切换（注：仅对全新配置或缺失对应字段的 `hud_prefs.json` 生效，已有配置保持用户原设定）。
- **开发详述**：
  - `hud/main_bridge.js` & `hud/preload_hud.js`：`DEFAULT_PREFS`、`normalizePrefs()` 与前端初始状态同步更新 `thinkRotateSec: 8`、`idleBubbleAutoPop: true`（`!== false`）与 `cloudQuotaPokeClear: true`（`!== false`），同步更新 `lastNonZeroThinkSec`、姿态轮换与 `armStage4PokeHold()` 兜底值 `8`，以及设置面板状态读取与开关取反判断。
  - `README.md` & `docs/MANUAL.md`：同步更新使用说明、交互表、四角星及第 5.1 节设置默认值说明。

---

# v0.10.6+1223 (dev) 更新说明

> **分支 / 性质**：`dev` 开发测试版（基于 `v0.10.5+1222` 的多级静默与停用模式实装、轨迹生命周期单一权威源重构与跨轮次假取消/漏结算修复更新）。
> **阅读说明**：每项变更均提供两层说明——首行为面向用户的简述，次行为面向开发者的详细技术变更。

---

## 新增特性

### 多级静默与停用模式（`✦ 待机` 四棱星静默、本次运行完全静默与全局硬停用）
- **简述**：针对会议演示、不便于展示挂件时的临时隐藏、远程桌面（Remote）操作等场景，提供完整的三级静默与停用能力：
  - **四棱星静默待机（`✦ 待机`）**：右键信息卡顶栏正中央新增 `✦ 待机` 胶囊，点击后将立绘、气泡、面板、副星标及输入框下方遥测栏一并收起，仅保留一颗 `28px` 静音虹彩四棱星（跨重启记忆、真实缩小碰撞盒、屏蔽右键且拖拽/单双戳全静音）；待机本质为真正休眠，期间零轮询、零云端结算穿透、零后台提醒，左键快戳星标 3 下即时唤醒。
  - **本次运行完全静默**：在「挂件设置 → 高级」底部新增 `🔕 本次运行完全静默`（内联二次确认），不修改配置文件，当前会话内彻底卸载全部 DOM、样式、遥测栏与监听（多窗同步生效），重启或 `Reload Window` 自动无损恢复。
  - **配置文件全局硬停用**：收口 `hud_prefs.json` 中 `"enabled": false` 的语义，由原先仅隐藏挂件升级为全局底层硬短路（挂件与底部遥测栏一并停用，零资产加载、零日志生成、零驻留）。
- **开发详述**：
  - `hud/main_bridge.js`：`DEFAULT_PREFS` 与 `normalizePrefs()` 新增 `minimized: false`；`debugRpcAudit` 改为按需 `ensureBooted()` 并叠加 `enabled !== false` 门控，避免硬停用与待机冷启动生成空日志文件；新增 `windowRegistry.unregister() / clearAll()`、`broadcastToAllWindows()` 与 `_mutedWcIds` / `isSilentForWc()` 对全量业务 IPC（`sync-visibility / get-state / settle-turn / get-reports / fetch-quota`）实施静默期短路守卫；新增 `lsBridgeManager._cacheEpoch / resetRuntimeCachesForSleep()` 与 `bgTracker._sleepEpoch / resetForSilentMode()` 在进出静默时归零水位线与运行缓存并丢弃在途异步结算/RPC；`get-boot` 支持 `enabled: false` 短路与 `minimized: true` 资产懒加载（`assetsDeferred`），`save-prefs` 广播 `geminitan-hud:prefs-sync`，新增 `geminitan-hud:enter-session-mute` 多窗卸载通道；唤醒后 `fetch-quota` 在缺静态订阅快照时自动并行补齐 `ensureStaticBundle(false)`。
  - `hud/preload_hud.js`：重构 DOM 生命周期句柄为 `AbortController` + 显式可回收观察器/定时器，新增 `enterMinimizedMode()`、`exitMinimizedMode()`（按需补拉资产并走 `activeConvId = '__init__'` 复用冷启动 Boot-Seed 与 `'natural'` 重定锚）与 `unmountHudForSession()`（释放 DOM、样式、事件、粒子与 `AudioContext`）；复用 `buildStarSvg('agt-mins')` 渲染 `28px` 虹彩四棱星并按 `getEffectiveWidgetSize()` 缩放碰撞盒与贴边钳制；右键卡顶栏新增 `✦ 待机` 胶囊，设置面板 `高级` Tab 底部新增 `🔕 本次运行完全静默` 二次确认交互；响应 `prefs-sync` 与 `session-mute` 多窗广播。
  - `README.md` & `docs/MANUAL.md` & `docs/RISK_NOTICE.md`：同步补充三级静默与停用使用说明、FAQ 对照表（含原生 Plugins 面板 Disable 隔离说明）、进出待机后首轮额度计算误差原因说明及审计日志冷启动边界说明。

---

## 问题修复

### 轨迹生命周期单一权威源收口与跨轮次假取消/漏结算修复
- **简述**：修复上一轮对话手动停止（`⛔`）后，下一轮正常发送运行却在开局瞬间连续记录多条 `0%` 增量假 `⛔` 条目、且本轮真正完成时反而被静默吞没（无记录、无完成气泡、无提示音）的问题，同时消除取消拆卸期间步数跳变引发的重复结算。
- **开发详述**：
  - `hud/main_bridge.js`（单一状态权威源 `evaluateTrajectoryState`）：移除此前分裂在 4 处的状态推导函数（`extractTrajectoryWaitKind`、`resolveConvTerminalState`、`applyTrajLiveStateToParsed`、`bgTracker.classifyTrajState`），统一收口为单一纯函数 `evaluateTrajectoryState(traj, parsed, opts)` 同时驱动 `lsBridgeManager.getContextInfo()` 与 `bgTracker`；严格按「Layer 1 现在时活跃态 → Layer 2 过去时静止态」两层求值，运行期（`RUNNING / BUSY / hasActiveChildren`）彻底忽略上轮遗留的 `killed` 与 `latestExecutorTerminationReason`；`CASCADE_RUN_STATUS_CANCELING` 落回 `IDLE` 前视为活跃拆卸态（冻结 `accumWorkMs`、禁止抢跑结算与误派后台事件）。
  - `hud/main_bridge.js`（结构不变量去胶水与全终态平权）：新增 `isBareUnstartedUserInput(parsed)` 替代 `USER_INPUT < 2500ms` 硬超时与 `if (preTerm === 'ok')` 外层短路——未观测到活跃执行期的裸新输入一律拒结且禁止污染静态基线快照（停滞满 `UNSTARTED_INPUT_ABANDON_MS = 60000ms` 仅静默对齐 `_knownStepMap` 而不伪造记录）；`BG_TRANSCRIPT_FLUSH_GRACE_MS (350ms)` 刷盘宽限与 `FG_SETTLE_HEADSTART_MS (650ms)` 前台移交宽限对 `ok / canceled / error` 全终态平权生效，前台 `settle-turn` 显式透传 `fromForeground: true`。
  - `hud/main_bridge.js`（清理本地启发式残留）：彻底删除 `parseTranscript()` 中遗留的 `180s` `out.isThinking` 盲猜逻辑及 `acc.lastToolCalls`，回归纯静态指标累加器。

---

# v0.10.5+1222 (dev) 更新说明

> **分支 / 性质**：`dev` 开发测试版（基于 `v0.10.4+1221` 的分屏多窗格后台感知修复、四角星悬停明细提示与交互补全、回合结算跨重置窗口补记及文档勘误更新）。
> **阅读说明**：每项变更均提供两层说明——首行为面向用户的简述，次行为面向开发者的详细技术变更。

---

## 改动与调整

### 四角星指示灯支持悬停查看后台会话清单及右键/拖拽操作
- **简述**：鼠标悬停在亮起的四角星指示灯上时，可查看当前「被暂停」与「已结束」后台会话的短 ID 与标题清单（报错项带 `⚠` 标记）；同时支持在四角星区域直接右键呼出信息卡或左键拖拽移动挂件（单击四角星不会误触戳一戳反应）。
- **开发详述**：
  - `hud/main_bridge.js`（`bgTracker`）：在 `_bgMap` 的运行、暂停、完成、报错及空闲回填路径中补充写入会话标题 `title` 字段。
  - `hud/preload_hud.js` & `docs/MANUAL.md`：新增 `clipBgStarConvTitle()`（按全角 `1.0` / 半角 `0.5` / Emoji `1.2` 字宽上限 `10.0` 截断）、`formatBgStarTooltipLine()` 与 `buildBgStarTooltipText()`，在 `syncBgStarDom()` 中按活跃时间倒序生成原生 `title` 提示；为 `.agt-bg-star.has-tip` 启用 `pointer-events: auto`（内部 `svg` 置 `pointer-events: none`），并复用 `handleStageContextMenu()` 与 `startPetPointerDrag()` / `handlePetPointerMove()` / `finishDragOrPoke()`（标记 `fromStar: true` 跳过单击戳挂件与按压音效）；同步更新 `docs/MANUAL.md` 第 2 节四角星交互说明。

---

## 问题修复

### 分屏多窗格下的后台未读残留与旁支启动提醒修复
- **简述**：修复同一窗口分屏打开多个对话时，副窗格对话结束后仍残留后台未读绿/红星、回焦窗口无法自动消星，以及从副窗格发起旁支提问（Side Question）时未能触发后台启动提醒的问题。
- **开发详述**：
  - `hud/preload_hud.js`：新增 `extractCascadeIdFromViewNode()` 与 `collectVisibleConvIds()`，采集当前可见窗口内尺寸 `>= 40px` 的所有 `[data-testid="conversation-view"]` 会话 ID（上限 `16` 个），随 `geminitan-hud:sync-visibility` 与 `geminitan-hud:get-state` 上报至主进程；`getBgStarSummary()` 同步过滤当前窗口可见分屏内的 `done / error` 条目。
  - `hud/main_bridge.js`：`windowRegistry` 扩展 `visibleConvIds: Set<string>`，拆分 `isPrimaryConvVisibleForeground`（保留 `isConvVisibleForeground` 兼容别名）、`isConvVisibleInAnyPane` 与 `isConvOpenInAnyWindow`；新增 `markWindowVisibleConvsRead()` 在窗口可见同步与状态轮询时批量标记所有可见窗格的已完成/报错会话为已读；副窗格可见会话结束时清除 `_bgMap` 残留并照常推送 `bg_done / bg_error` 音效事件；旁支 `bg_start` 归属判断由 `isConvActiveInAnyWindow` 放宽为 `isConvOpenInAnyWindow`。

### 回合结算跨重置窗口补记云端回血、双向变动方向判定及文档笔误修复
- **简述**：修复本机对话结算时恰好跨过 `5h` 或 `周` 额度重置点导致「云端回血重置」记录漏记的问题，修复 `5h` 与 `周` 额度同时反向变动时可能漏判下降标红的问题，并修正风险说明与使用手册中「刷新」按钮按键描述的笔误。
- **开发详述**：
  - `hud/main_bridge.js`（`bgTracker` 回合结算与 `onQuotaUpdated`）：结算检测到 `Gemini` 池 `5h / 周` 重置且旧水位 `>= 0.1%` 时，在 `cloudQuotaDetect` 与 `cloudQuotaReset` 开启条件下，于本轮会话记录前以 `doneAtMs - 1` 补插一条 `kind: 'cloud'`（`cloudDir: 'up'`）重置记录；空闲期云端侦测中，`5h` 与 `周` 同时变动时的方向判定改为任一有效窗口 `< 0` 即判 `cloudDir = 'down'`，避免扣减被另一侧回血掩盖。
  - `docs/RISK_NOTICE.md` & `docs/MANUAL.md`：修正「刷新」按钮短按/长按的鼠标按键描述笔误（`右键` → `左键`）。

---

# v0.10.4+1221 (dev) 更新说明

> **分支 / 性质**：`dev` 开发测试版（基于 `v0.10.3+1221` 的回合结算额度准确度优化、订阅等级 `userTier` 字段解析适配与全量云端交互透明告知更新）。
> **阅读说明**：每项变更均提供两层说明——首行为面向用户的简述，次行为面向开发者的详细技术变更。

---

## 改动与调整

### 完成报告「标准」额度结算改为直接查询云端与全量云端触发点明文告知
- **简述**：将任务完成报告默认的「标准」额度结算调整为任务结束时直接向云端查询最新额度（带并发合并与 `3 秒` 防连发保护），解决本地语言服务缓存滞后导致本轮消耗漏算及后续空闲期误报 `云端 ▼` 的问题；同时润色设置面板「报告额度获取」提示，并在 `docs/RISK_NOTICE.md` 与 `docs/MANUAL.md` 中明文列出所有涉及云端的触发时机与关闭方式。
- **开发详述**：
  - `hud/main_bridge.js`（`lsBridgeManager.getQuotaForceTurnEnd` & `bgTracker.onQuotaUpdated`）：移除 `_rawQuotaFingerprint` 与旧版 `Stage 1 (turn-end-s1)` 本地缓存指纹比对短路（官方 Language Server 在回合结束时不会自动刷新配额，其独立后台轮询会导致 `turn-end-s1` 误采待机期或长回合半途快照），统一收口为 `_runQuotaFetch(true, 'turn-end')` 直接调用 `RetrieveUserQuotaSummary({ forceRefresh: true })`，保留 `inFlight` 全局并发合并与 `TURN_FORCE_GUARD_MS = 3000`（`turnGuard`）冷却保护；`isTurnEndOrigin` 同步简化为 `origin === 'turn-end'`。
  - `hud/preload_hud.js` & `docs/RISK_NOTICE.md` & `docs/MANUAL.md`：更新设置面板 `会话 → 报告额度获取` 的 `标准` / `仅缓存` 动态提示文案；重构 `RISK_NOTICE.md` 第 2 节为分级明文告知清单（逐项说明全部 3 处显式云端强刷点、客户端启动单次初始化与零主动穿透的日常操作边界），并同步对齐 `MANUAL.md` 第 5.1、6.1、6.2 节与审计日志 `origin` 枚举说明。

---

## 问题修复

### 订阅方案（`userTier`）字段解析适配与信息卡长方案名溢出防护
- **简述**：修复新版接口下右键信息卡订阅方案等级可能无法识别或显示过长挤压布局的问题，自动提炼 `Ultra / Pro / Plus / Free` 等级着色展示，并支持鼠标悬停查看完整原始方案名称。
- **开发详述**：
  - `hud/main_bridge.js`：新增 `cleanUserTierField()`、`simplifyUserTierKeyword()` 与 `resolveUserPlan()`，将 `GetUserStatus` 的订阅等级读取源由旧字段 `userStatus.planStatus.planInfo.planName` 迁移至 `userStatus.userTier`（兼容字符串与 `{ name, id }` 对象），主进程缓存结构精简为 `{ planName, rawPlanName }`（移除未使用的 `email / userName`）；`debugRpcAudit` 审计摘要同步记录 `plan=<简写> (tier=<原始值>, legacy=<旧字段>)`。
  - `hud/preload_hud.js`：`getPlanTierCls()` 支持下划线/连字符分隔匹配；右键信息卡 `.agt-card-plan-val` 补齐 `overflow: hidden; text-overflow: ellipsis; min-width: 0` 防溢出样式与 `title="${esc(planTitle)}"` 完整方案名悬停提示，并修正 `plan` 空态同步覆盖条件。

---

# v0.10.3+1221 (dev) 更新说明

> **分支 / 性质**：`dev` 开发测试版（自 `v0.10.1+1221` 累计集成内部 `0.10.2` 上下文 Token 计算修复与本轮 `0.10.3` 挂件完成态 / 姿态轮换状态机健壮性修复）。
> **阅读说明**：每项变更均提供两层说明——首行为面向用户的简述，次行为面向开发者的详细技术变更。

---

## 问题修复

### 上下文 Token 口径修正与多模态估算误覆盖修复
- **简述**：修正单步上下文 Token 统计口径，将当前步输出 Token 纳入上下文占用，同时修复发送图片等多模态内容时，服务端粗估 Token 反而覆写掉真实上下文数值导致占比虚高的问题。
- **开发详述**：
  - `hud/main_bridge.js`（planner step Token 解析）：先合并同 `stepIdx` 已有记录 `prevTok` 得到有效 `effInTok / effCacheTok / effOutTok`；`baseContextTokens` 仍基于 `promptTok = effInTok + effCacheTok` 推算，而 `lastPlannerTokens` 与 `contextTokens` 更新为 `promptTok + effOutTok`，避免漏算本步输出或被分段回调覆盖归零。
  - `hud/main_bridge.js`（实时上下文与回合结算 `afterCtxTok`）：将 `Math.max(parsed.contextTokens, gm.estimatedTokensUsed || 0)` 调整为 `(parsed.postCompactPending || parsed.contextTokens > 0) ? parsed.contextTokens : (gm.estimatedTokensUsed || 0)`，只要已解析出真实上下文即优先采用，仅在尚无真实值时回退 `estimatedTokensUsed`。

### 挂件完成态残留、姿态轮换漏挂与瞬时动画切态修复
- **简述**：修复挂件在回合结束、切窗回焦、戳一戳/三连戳彩蛋结束后偶发的立绘停止轮换、完成态姿态卡死或思考态同步滞后问题；在设置中关闭「任务完成报告」时也会立即收起当前残留的完成态。
- **开发详述**：
  - `hud/preload_hud.js`（姿态轮换统一与防漏挂）：抽离 `resolvePoseRotateSec(pose)` 与 `canRotatePoseNow(pose)` 收拢 `armStage2FallbackIfNeeded()` 与 `schedulePoseRotation()` 的重复逻辑；在 `updatePetPoseDom()` 中新增补挂分支（姿态未变但 `!hud.rotateTimer && canRotatePoseNow(nextPose)` 时自动重挂），并移除 `mountPetWidget`、`focus`、`visibilitychange` 处的冗余直接调用。
  - `hud/preload_hud.js`（完成态 `doneState` 生命周期收口）：抽离 `resetDoneFieldsOnly()` 与 `clearTransientPoseTimers()`；调整 `finalizeTurnEnd()` 顺序，先 `clearDoneSilentTimer()` 并先调用 `showTurnCompletionBubble()` 或挂载 `doneSilentClearTimer`，再执行 `updatePetPoseDom(true)` 与面板刷新，消除渲染竞态；在 `updatePetPoseDom()` 入口增加孤儿完成态自愈兜底（`doneState && bubbleStage !== 3 && !doneSilentClearTimer` 时自动清理并重排 `scheduleIdleBubbleAutoPop(5000)`）；同步补全 `syncStage4State()` 切入思考前、关闭 `turnCostBubble` 开关及禁用卸载挂件（`enabled === false`）三处的状态清理。
  - `hud/preload_hud.js`（瞬时动画与窗口回焦同步）：在 `easterTimer` 结束、`pokeTimer` 结束以及 `window.focus` 回调中，统一先执行 `syncThinkingTransition()` 再调用 `updatePetPoseDom()`。

---

# v0.10.1+1221 (dev) 更新说明

> **分支 / 性质**：`dev` 开发测试版（基于 `v0.10.0+1220` 的体验打磨与安装兼容性维护更新，涵盖待机自动弹窗子开关与戳戳清零交互、四角星淡入淡出动画、全词库称呼动态泛化、安装器去特化共存与解包环境拦截，以及外围文档同步）。
> **阅读说明**：每项变更均提供两层说明——首行为面向用户的简述，次行为面向开发者的详细技术变更。

---

## 新增特性

### 待机额度气泡「总是自动弹出」子开关与「重置戳一戳次数」长按清零
- **简述**：在「挂件设置 → 会话 → 💬 额度气泡自动弹出」下新增子开关「↳ 总是自动弹出」（默认关闭），开启后待机手动收起或按 `Esc` 关闭气泡满 `5 秒` 仍会自动重弹，并补齐切会话空闲自动弹出；同时在「高级」Tab 置顶新增「👆 重置戳一戳次数」，长按 `5 秒`（按下 `0.35 秒` 浮现独立进度条）即可清零累计次数。
- **开发详述**：
  - `hud/main_bridge.js` & `hud/preload_hud.js`：新增偏好字段 `idleBubbleAlwaysAutoPop`（默认 `false`），在 `Stage 2` 关闭与 `Esc` 收起分支按该开关决定是否压制 `idleBubbleDismissed` 并重挂 `scheduleIdleBubbleAutoPop(5000)`，同步补齐会话切换回空闲态时的自动弹出调度。
  - `hud/preload_hud.js`：设置面板 `advanced` Tab 置顶新增 `reset-pat-count` 长按按钮（`0.35s` 延迟展示 `.agt-pat-reset-track` 充能进度条，满 `5s` 即时清零 `patCount`、清空 `hud.dialogueTaboo` 并标记 `scheduleDirtyForStage1`，全路径监听 `pointerup / pointercancel / pointerout / blur / visibilitychange` 中断清理）。

### 后台与云端四角星平滑淡入淡出动画
- **简述**：为挂件角落的水晶四角星指示灯新增 `0.5 秒` 平滑淡入淡出过渡，状态出现与消退不再突兀闪现/瞬灭。
- **开发详述**：
  - `hud/preload_hud.js`：将 `.agt-bg-star` 外壳显隐切换重构为 `opacity: 0` → `.is-visible { opacity: 1 }`（`transition: opacity 0.5s ease-in-out`），并将呼吸/急闪 `animation` 与 `filter` 从外壳下沉至内部 `svg`（含 `prefers-reduced-motion` 覆盖），避免动画与外壳透明度过渡互相打架；`[data-state="hidden"]` 改由 `visibility: hidden` 配合 `transitionend` 收口隐藏，窗口不可见或关闭星标开关时即时置隐避免残留。

---

## 改动与调整

### 安装脚本剥离特定汉化绑定、标准 `app.asar` 排队共存与解包目录拦截
- **简述**：移除安装/卸载脚本对特定汉化补丁的硬编码绑定，改为中立的标准 `app.asar` 增量排队共存模式（安全保留其他标准 ASAR 插件改动）；同时新增对 `resources/app` 解包目录的前置检测与明确报错拦截，避免在非标准解包环境下静默失效。
- **开发详述**：
  - `setup.cjs` & `install.bat` & `uninstall.bat`：移除 `checkAsarStatus()` 中的 `AG_ZH_BEGIN:engine` 特化探测与 `zhLocalizationIntact` 输出，同步更新脚本与 `--doctor` 文案；新增 `hasUnpackedAppDir()` / `formatUnpackedAppError()` 覆盖安装、`--apply-staged`、`--check` 与 `--doctor` 诊断（卸载期打印不受控提醒）；调整默认安装顺序，先校验 `resourcesDir`、解包状态与 `app.asar` 存在性再调用 `installHudAssets()` 防止半安装残留；修复 `stripHudMarkers()` 的 CRLF 兼容及移除中间块时的换行拼接。
  - `README.md` & `docs/RISK_NOTICE.md` & `docs/MANUAL.md`：同步移除 `AG_ZH` 特指表述，补充与其他标准 `app.asar` 插件的安装顺序说明及 `resources/app` 解包目录拦截排查指南。

### 全词库「搭档」硬编码称呼泛化审计清理
- **简述**：对 `assets/dialogues/` 下 15 份词库文件中遗留的 `212` 处硬编码「搭档」称呼进行全量梳理，分别改写为动态 `{user_name}` 占位符或自然人称，让自定义称呼设置完整贯通所有待机、思考、节日与完成评语池。
- **开发详述**：
  - `assets/dialogues/*.json`（15 份词库，共 212 处改动）：其中 `98` 处替换为 `{user_name}` 动态变量（默认缺省仍回退「搭档」），`114` 处按语境改为「你」「拍档」等自然措辞，消除自定义称呼后仍偶发夹杂硬编码称呼的割裂感。

---

# v0.10.0+1220 (dev) 更新说明

> **分支 / 性质**：`dev` 开发测试版（自 `v0.9.7+1215` 累计集成未单独上线的本地 `v0.9.8` 增量、情境概率路由台词系统全量重构与 `4,470+` 模块化词库、右键日程拨杆与分页设置重整、云端额度变动侦测、待机额度气泡自动弹出、完成报告翻面评语与三态终态标题、消耗预警三色双滑块、思考启动提示音及多项状态机与元数据修复）。
> **阅读说明**：每项变更均提供两层说明——首行为面向用户的简述，次行为面向开发者的详细技术变更。

---

## 新增特性

### 情境路由台词系统全量重构、`4,470+` 模块化词库与完成报告翻面评语
- **简述**：将原有双文件台词库全面升级为 `assets/dialogues/` 模块化情境路由系统（`routing.json` 概率树 + 17 份分类词库 JSON，共 328 个细分池、`4,477` 组·条亲笔台词），新增日程作息、节假日四阶段、季节、用户与 Gemini 生日、戳戳里程碑、额度配速、跨窗体后台提醒抽卡及**完成报告点击翻面结算评语**，支持单池滑动防重、12 个动态变量与待机底栏三色语义高亮。
- **开发详述**：
  - `assets/dialogues/` & `GEMINI_CHARACTER.md` & `setup.cjs` & `hud/main_bridge.js`：移除旧版 `assets/quota_dialogues.json` 与 `assets/thinking_dialogues.json`，拆分为 `routing.json`（含经 `GB/T 33661-2017` 官方历表核验的 `2026–2031` 年度浮动节日公历锚点表 `anchorsByYear`）与 17 份分类词库 JSON，并同步扩充 `GEMINI_CHARACTER.md` 人设规范；`loadBootAssets()` 启动期通过 `flattenPoolsTree()` 递归拍平嵌套池为点分字典并按全文件签名缓存；`setup.cjs` 切换安装校验至 `assets/dialogues/*.json` 并在升级时自动清理旧版双词库残留。
  - `hud/preload_hud.js`：实装四通道概率路由抽卡器（`rollIdleDialoguePair()` / `rollStage4Line()` / `rollAndFormatTurnDoneLine()`），支持 `bgPreempt` 跨会话抢权（急诊 `60%` / 伴随 `20%`，兑现原预留后台台词钩子）、`fixedShares` 生日/节日/季节/热词切块与残差归并、好感解锁门槛过滤（`500 / 1000 / 5000`）、每池独立动态容量 FIFO 禁忌环（`hud.dialogueTaboo`，`20%` 冷却比、上限 `10`）、12 变量渲染校验及 29 条零变量内置兜底台词。
  - `hud/preload_hud.js`：`Stage 1` 正面底栏 `.agt-th-quote` 按路由 `tag` 分流常规灰（`#64748B`）、纪念紫（`.is-memorial` `#7C3AED`）与后台告警橙（`.is-alert` `#D97706`）；`Stage 3` 完成报告新增点击翻面交互（首次翻面懒抽取 `turn_done.json` 轻/重度完成、手动停止或异常中断评语，未翻面直接关闭不消耗防重窗口；再次点击收起）；`Stage 4` 思考态支持左键三连戳抽取 `*_easter` 彩蛋台词。

### 右键一级卡日程拨杆、挂件设置面板重整与个性化选项
- **简述**：重构右键二级面板与设置交互——一级信息卡新增 `📅 日程`（`工作日 | 搬砖 | 休闲`）三段滑动拨杆；挂件设置按 `基础 | 会话 | 音效 | 高级` 底部分页重组并统一为滑动开关，新增用户称呼、生日设置、轮换独立开关与待机长周期预设、音效总开关。
- **开发详述**：
  - `hud/main_bridge.js` & `hud/preload_hud.js`：扩展并白名单归一化偏好字段 `scheduleMode`（`'workday' | 'work' | 'chill'`）、`userName`（`clipUserNameFullWidth` `<= 3.0` 全角字宽，ASCII/半角假名计 `0.5`、Emoji 计 `1.2`、全角计 `1.0`）、`userBirthday`（默认 `'02-23'`，显式区分 `undefined` 首次默认与 `''` 未设置空串防覆盖，`2月` 兼容 `29日`）、`idleRotateSec`（支持 `0` 关闭、`5~60s` 滑块及 `180/300/600s` 长周期预设，记忆 `lastNonZeroIdleSec`）、`thinkRotateSec`（支持 `0` 关闭或 `5~30s`，记忆 `lastNonZeroThinkSec`）与 `soundMaster`（默认 `true`，`getMasterVolume()` 首行短路静音并保留原 `volume`）。
  - `hud/preload_hud.js`：右键一级卡接入 `.agt-sched-bar` 滑动胶囊，通过 `hud.scheduleDirtyForStage1` 延迟至面板关闭时单次重抽 `Stage 1` 台词，防止面板开启期连续切档冲刷防重窗口；设置面板拆分为 `basic / session / sound / advanced` 4-Tab（切 Tab 置顶、同 Tab 保滚动），移除原贴边停靠角落四按钮与气泡大小 `±` 按钮；用户称呼输入框实时按字宽局部更新状态徽标与生效预览而不重建 `innerHTML`，避免打断输入法组合态。

### 云端额度变动侦测与常亮双色四角星提醒
- **简述**：在不新增任何后台轮询的前提下，依托既有自然缓存读取侦测同账号 `Gemini` 额度池的非本机实时结算变动（其他设备账外消耗、Google 后记账非同步额度变更与满额回血重置），自动记入任务记录 `云端` 行（配 `▲ / ▼` 尾标）并点亮常亮青绿/暗酒红四角星，提供待机星标、记录满额重置与戳挂件消星 3 个子开关。
- **开发详述**：
  - `hud/main_bridge.js`：新增偏好 `cloudQuotaDetect`（默认 `true`）、`cloudQuotaStar`（默认 `true`）、`cloudQuotaReset`（默认 `true`）、`cloudQuotaPokeClear`（默认 `false`）；`lsBridgeManager` 导出 `hasRecentThinkingVisibleConv()`；`bgTracker.onQuotaUpdated()` 在集群完全空闲且非回合结算/思考强刷来源时推进 `_quotaWatermark`，针对 `Gemini` 池比对 `>= 0.1%` 剩余差值与窗口重置条件，生成 `kind: 'cloud'` 记录并更新 `_cloudQuotaStarState`（`'cloud_up' | 'cloud_down'`）；`getReportsSnapshot()` 对 `r.kind === 'cloud'` 首行短路防会话标题回填污染，联动 `get-reports`、`clear-cloud-star` 与 `save-prefs` IPC 消星。
  - `hud/preload_hud.js`：新增 `.agt-bg-star[data-state="cloud_up"]`（青绿常亮 `animation: none`）与 `[data-state="cloud_down"]`（暗酒红常亮 `animation: none`）及 `.is-host-light` 亮色宿主适配；`getBgStarSummary()` 仅在无跨会话任务时回退展示云端星标且保持 `baseState: ''` 隔离跨会话后台台词抢权；打开记录面板、关闭侦测/星标开关或开启 `cloudQuotaPokeClear` 后左键戳挂件均通过 `clearCloudStarNow()` 即时消星；`renderHistoryPanel()` 新增青绿 `云端` 行与带符号增减着色渲染。

### 待机额度气泡自动弹出模式
- **简述**：新增「💬 额度气泡自动弹出」设置项（默认关闭）：开启后，待机或完成报告解除满 `5 秒` 自动展开额度气泡（已有额度快照时零云端请求）；待机期间手动收起后本轮保持安静直至下次思考恢复，翻面超时也会自动翻回额度正面而不消失。
- **开发详述**：
  - `hud/main_bridge.js` & `hud/preload_hud.js`：新增偏好 `idleBubbleAutoPop`（默认 `false`），实装 `scheduleIdleBubbleAutoPop(5000)`、`idleBubbleDismissed` 手动收起压制与思考边沿重置、`Stage 2` 超时自动翻回 `Stage 1` 以及关闭待机轮换时的 `60s` `stage2FallbackTimer` 兜底；当用户关闭「任务完成报告」导致回合结束无气泡可点收时，`doneState` 通过 `doneSilentTimer` 展示 `3s` 后自动归位 `idle`，避免阻塞待机自动弹窗。

### 自定义消耗预警着色与三色双滑块阈值设置
- **简述**：实装设置面板「🎨 消耗预警着色」完整配置，支持独立开启/关闭着色、一键重置、切换 `0~30%` 高精度（`0.5%` 步进）与 `0~100%` 全区间（`1%` 步进），并通过三色双滑块分别微调 `5h` 与周窗口的蓝/黄/红预警分界，实时同步至完成报告与任务记录。
- **开发详述**：
  - `hud/main_bridge.js` & `hud/preload_hud.js`：新增偏好字段 `turnCostFullRange`（默认 `false`）、`turnCost5h`（默认 `[10, 20]`）与 `turnCostWeek`（默认 `[3, 8]`），统一通过 `normalizeTurnCostPair()` 完成 `0.5%` 步进吸附与区间裁剪；`turnCostTier()` 改为读取动态阈值 `getTurnCostPair()`。
  - `hud/preload_hud.js`：移除原 `// 自定义报告预警(WIP)` 占位，新增「🎨 消耗预警着色」控制区及自定义双滑块组件（`.agt-dual-slider` / `.agt-dual-thumb`、`renderDualThresholdBlockHtml()`、`buildDualRailGradient()`、`buildDualPreviewHtml()`），支持指针拖拽捕获（`setPointerCapture`）、双滑块重合方向仲裁（`pendingTie`）、方向键 / `Home` / `End` 键盘微调及分界倒挂预警（`tWarn > tDanger` 时跳过黄色区间）；拖拽期通过 `applyDualPairLiveDom()` 实时刷新轨道与展示中的完成报告气泡，并在释放后设 `120ms` 保护窗（`lastDualDragEndAt`）防止误触发面板外点击收起。

### 思考开始、异步恢复与旁支提问启动提示音
- **简述**：新增思考启动提示音及设置面板「开始思考 / 异步恢复」独立开关：当前会话新发消息开始思考时播放清脆前台启动音，异步恢复或当前会话下发起/追问旁支提问时播放柔和区分音，且切会话与启动首帧不误响。
- **开发详述**：
  - `hud/main_bridge.js` & `hud/preload_hud.js`：新增偏好字段 `soundStart`（默认 `true`）；内置合成引擎 v4 新增 `start_motif`（A5 + E6 水晶双音）及 `turn_start`（前台发送/思考开始）、`bg_start`（异步恢复 / 隔壁旁支启动）两个音效槽位（总槽位扩展至 11 个）。
  - `hud/preload_hud.js`：在 `syncThinkingTransition()` 中引入 `getMainUserTurnSignal()`（联合 LS 会话轮次与主视图 `user-input-step` 尾节点位置）与边沿门控（`thinkEdgeSeeded`、`newBlankConvTransition`、`justSeededExistingActive`），区分用户新发消息（播 `turn_start`）与无新增用户轮次的异步恢复（播 `bg_start`），配合 `600ms` 冷却防抖（`lastStartSoundAt`）抑制高频抖动与切会话误播；`consumeIncomingBgEvents()` 放行 `bg_start` 后台事件播音。
  - `hud/main_bridge.js`：`bgTracker` 新增 `_knownSideUserRoundsMap` 与 `countSideUserTurnsFromParsed()` / `readSideUserTurnCount()`，在启动预热与轨迹清理周期同步维护已知旁支轮次；当监测到新建旁支或已有旁支在 `2500ms` 窗口内出现新增用户轮次且所属父会话正处于任意窗口激活态时，派发 `bg_start` 事件。

---

## 改动与调整

### 完成报告卡三态终态标题、底栏耗时整合与气泡字宽扩容
- **简述**：完成报告卡正面顶部标题现按正常完成、手动停止与异常中断自动分流三态颜色与文案，底栏统一展示「总吞吐 + 耗时」；同时微调翻面与待机气泡排版净宽，避免长台词行末标点避头换行被裁切。
- **开发详述**：
  - `hud/preload_hud.js`：`Stage 3` 正面标题按 `terminalState` 映射默认 `本轮任务完成`、`.is-canceled`（`#64748B` `本轮任务已停止`）与 `.is-error`（`#DC2626` `本轮任务异常中断`），底栏并入 `fmtHistWorkDuration(ts.workMs)` 统一渲染为 `总吞吐 X(+Y) 耗时 m'ss"`；翻面态新增 `.agt-thought-hit.is-flipped` 紧凑内边距并将 `.agt-th-line` 字号微调至 `12.5px`、`Stage 1` `.agt-th-quote` `max-width` 放宽至 `94%`。

### 新增 `Gemini 4 Helium` 模型家族支持与 RPC 审计日志面板热开关
- **简述**：新增 `Gemini 4 Helium` 翠绿家族高亮与 `512K` 上下文上限锁定；并将 `debug_logs/` 本地 RPC 请求审计日志改造为设置面板「高级」Tab 可随时热切换的开关。
- **开发详述**：
  - `hud/main_bridge.js` & `hud/preload_hud.js`：`GEMINI_FAMILY_RE` 与 `CARD_MODEL_TOKEN_GROUPS` 补入 `Helium`（`.agt-mt-helium`，暗底 `#34D399` / 亮底 `#059669`）；`debugRpcAudit` 移除硬编码 `ENABLED = true`，改为基于 `prefs.debugRpcAudit`（`v1.0` 前默认 `true`）的动态门控 `isAuditEnabled()` 与按需懒初始化 `ensureLogInitialized()`，关闭态下零磁盘 I/O 且启动不建目录或空文件。

### 任务记录三行精简悬停提示、动态元数据回填与模型原始标识透传
- **简述**：精简重构「📋 任务记录」悬停详情为清晰的三行格式，并在打开记录面板时自动回填结算后才生成的对话标题、项目名以及底层实际响应模型标识。
- **开发详述**：
  - `hud/main_bridge.js` & `hud/preload_hud.js`：`buildHistRowTitle()` 重构为三行元数据（`[项目名] 主会话 ↳ 旁支` / `完成于 HH:MM:SS 耗时 m'ss"` / `<responseModel> 总吞吐: X (+Y)`）；`geminitan-hud:get-reports` 调用前刷新轨迹摘要，`resolveConvMeta()` 与 `getReportsSnapshot()` 实时回填 `realProjectName`、`title` 与 `parentTitle`；`ensureConvGenMetadata()` 提取 `chatModel.responseModel`（`rawModel`）与对应步数上界 `rawModelMaxStep`，结算期跳过 `isThinking` 缓存并结合 `roundHasPlanner` / `userStepIndex` 过滤上一轮残留模型标识。

---

## 修复与优化

### 修复忙碌/等待气泡被戳台词 `1.5s` 秒刷问题并统一保底驻留锁
- **简述**：解决了等待确认（`ask`）状态下戳挂件触发的互动台词 `1.5 秒` 后随立绘恢复被瞬间刷掉，以及思考轮换周期较短或单图池时被戳台词驻留异常的问题。
- **开发详述**：
  - `hud/preload_hud.js`：移除 `updatePetPoseDom()` 中 `poke / easter` 瞬态立绘回落 `ask` 时的强刷分支，新增独立保底驻留定时器 `armStage4PokeHold()` / `clearStage4PokeHold()`（保底时长 `Math.max(5000, thinkRotateSec * 1000)`）；保护期内 `think_*` 立绘切帧仅换图不刷词，到期后平滑回退 `*_normal`（其中 `ask_normal` 恢复后保持静态不自动滚词），并在跨业务态跳变、手动点击气泡本体或回合结束时立即破锁。

### 修复任务记录 7 列网格右列尾标裁切与中文输入法 `Esc` 误关面板
- **简述**：修复了任务记录表格最右侧图标列被面板边缘裁切的问题，并避免在设置面板输入中文拼音按 `Esc` 取消候选词时误关整个面板或触发宿主快捷键。
- **开发详述**：
  - `hud/preload_hud.js`：将任务记录 7 列网格总宽由 `290px` 修正为 `278px`（`35px 30px 36px 34px 56px 55px 20px`，`column-gap: 2px`）且尾标列设为 `overflow: visible !important`，贴合 `280px` 面板净内容宽；拦截面板表单控件 `keydown / keyup` 冒泡，并在全局 `capture` 阶段 `Escape` 监听首行补齐 `hud.composing || e.isComposing || e.keyCode === 229` IME 守卫。

---

## 安装与更新提示

- **从 `v0.9.x` 覆盖升级**：直接双击 `install.bat`（Linux 关闭客户端后运行 `node setup.cjs`）即可。本版本升级脚本会自动清理已安装目录下的旧版双文件台词（`assets/quota_dialogues.json` 与 `assets/thinking_dialogues.json`）并切换至 `assets/dialogues/` 模块化词库；**若此前曾在已安装运行目录直接热改过自定义台词，请务必在升级前先行备份**。
- **从 `<= v0.8.x` 旧版升级**：请先运行旧版目录中的 `uninstall-hud.bat`（或 `node setup.cjs --uninstall --kill`）清理旧外部 Sidecar 进程与残留文件后再安装新版。

---

# v0.9.7+1215 (dev) 更新说明

> **分支 / 性质**：`dev` 开发测试版（基于 `v0.9.6+1214` 的增量适配更新，聚焦旁支提问 / Side Question 事件追踪、独立星标视觉与统一结算支持）。
> **阅读说明**：每项变更均提供两层说明——首行为面向用户的简述，次行为面向开发者的详细技术变更。

---

## 新增特性

### 旁支提问（Side Question）事件追踪与专属后台星标
- **简述**：新增对侧栏旁支提问（Side Question）的全链路状态感知：旁支运行期间挂件角落会亮起冰蓝色呼吸星标，完成后即时播放完成/异常提示音且不残留未读绿星，不再遗漏旁支提问的进度与状态。
- **开发详述**：
  - `hud/main_bridge.js`：
    - 将 `GetAllCascadeTrajectories` 参数调整为 `{ excludeSubtrajectories: false }`，并将本地 RPC 响应体上限 `MAX_HTTP_RESPONSE_BYTES` 从 `5MB` 提升至 `24MB` 以承接含子轨迹的摘要响应。
    - 新增 `isSideQuestionTrajectory()`（识别 `CORTEX_TRAJECTORY_TYPE_SIDE_QUESTION` / enum `22`）、`extractForkParentConvId()` 与 `isTrackableTrajectory()`，仅放行主线会话与旁支提问轨迹，同时基于 `NON_MAINLINE_TRAJ_TYPES` 与 `trajectoryMetadata`（`parentConversationId` / `subagentSpec` / `isBattleModeFork` / `hideFromConversationList`）过滤浏览器、子代理、Commit 生成、Checkpoint、Applier、Knowledge 等非主线内部子轨迹。
    - `bgTracker` 为运行中的旁支提问分配独立状态 `side_working`（纳入 `hasActiveWork()` 判断）；结算完成后直接清理 `_bgMap` 不残留未读 `done` 星标，并按终态派发 `bg_done` / `bg_error` 后台提示音事件。
  - `hud/preload_hud.js`：
    - 为 `.agt-bg-star` 新增 `side_working` 冰蓝水晶呼吸动效及浅色宿主主题样式（`.is-host-light`），并在挂件挂载、状态切换与宿主主题同步时自动切换浅色类。
    - 扩展 `BG_STAR_PRIORITY = ['error', 'interrupt', 'working', 'side_working', 'done']`，并将 `count >= 3` 重载急闪升级（`isHeavy`）收紧至 `working` / `done` 状态。

### 旁支提问统一结算与「📋 任务记录」展示适配
- **简述**：将旁支提问纳入主进程统一回合结算与「📋 任务记录」表单，支持自动继承所属项目名与旁支标题，并用 `↳` 标记区分主线对话与旁支提问。
- **开发详述**：
  - `hud/main_bridge.js`：
    - 新增 `lookupSideQuestionTitle()`、`lookupTrajFromSummaries()`、`parseProtoTimestampMs()` 与 `_getCachedSummariesMapHook`（桥接 `lsBridgeManager.getCachedSummariesMap()`）；`resolveConvMeta()` 为旁支提问优先从父会话 `annotations.sideQuestionTitles` 解析标题（兜底 `'旁支提问'`），并沿 `parentId` 自动继承父会话 `projectName`。
    - `parseTranscript()` 新增 `userRoundTimestamps`，旁支结算按 `traj.createdTime`（-2s 容差）统计分叉后的实际轮次；针对分叉中段启动且无初始上下文基线的场景（`isForkMidStepWithoutCtx`）将 `roundBase.contextTokens` 置为 `null` 并引入 `hasSource` 延迟补采，避免首轮上下文增量虚高。
    - 未知会话的延迟补结窗口改取 `Math.max(getTranscriptMtimeMs(cid), parseProtoTimestampMs(traj.lastModifiedTime))`，结算报告新增 `isSide` 与 `parentConvId` 字段。
  - `hud/preload_hud.js`：
    - 微调「📋 任务记录」表单列宽（`38px 32px 36px 34px 58px 58px 22px`）；轮次列为旁支记录追加 `↳` 标识，当前会话或其直属旁支均高亮标注 `✦`（如 `✦↳R1`），悬停提示区分展示「当前旁支 / 后台旁支」。

## 改动与调整

### 简化一键脚本命名与重组使用文档
- **简述**：将 Windows 安装/卸载脚本简化命名为 `install.bat` / `uninstall.bat`，并将完整操作说明独立拆分为 `docs/MANUAL.md`，让 `README.md` 保持精简直观。
- **开发详述**：
  - 将 `install-hud.bat` / `uninstall-hud.bat` 重命名为 `install.bat` / `uninstall.bat`，并同步更新 `setup.cjs` 的 CLI 提示与暂存包激活说明。
  - 新增完整使用手册 `docs/MANUAL.md`，精简重构 `README.md` 并更新 `docs/RISK_NOTICE.md`（补充旁支提问结算与临时快照回滚说明）；`setup.cjs` 的 `installHudAssets()` 同步将 `docs/` 目录复制至插件安装目录。

## 修复与优化

### 修复重复结算复用陈旧完成报告的边界问题
- **简述**：收紧同一回合的结算结果复用窗口，避免会话结束一段时间后因状态抖动或误触发结算而重复弹出旧的完成报告。
- **开发详述**：
  - `hud/main_bridge.js`：在 `bgTracker` 中新增 `PREV_SETTLED_REUSE_WINDOW_MS = 15000`；`settleTurn()` 命中相同 `settledKey` 时校验 `prevSettled.report.finishedAtMs`，仅在 `15s` 并发竞态窗口内复用既有报告，超时直接返回 `null`。

---

# v0.9.6+1214 (dev) 更新说明

> **分支 / 性质**：`dev` 开发测试版（自 `v0.9.3+1207` 累计集成 `v0.9.4+1213` 稳定性维护、`v0.9.5+1214` 跨会话并发感知与统一结算大更新，以及主进程账本/连接层边界加固）。
> **阅读说明**：每项变更均提供两层说明——首行为面向用户的简述，次行为面向开发者的详细技术变更。

---

## 新增特性

### 跨会话后台四角星状态指示器
- **简述**：添加了跨会话后台四角星状态指示器与对应设置项（后台星标开关及小/中/大/超大四档尺寸），可实时感知其他窗口或后台会话的运行、等待、完成与报错状态。
- **开发详述**：
  - `hud/preload_hud.js`：在挂件角落新增纯 SVG 金边水晶四角星 DOM（`.agt-bg-star`、`buildStarSvg()`），采用 `pointer-events: none` 不拦截点击，随挂件左右贴边自动镜像站位，并适配 `prefers-reduced-motion`。
  - 优先级仲裁按 `BG_STAR_PRIORITY = ['error', 'interrupt', 'working', 'done']` 聚合非当前激活会话状态，映射视觉动效：`error`（猩红急闪）> `interrupt`（琥珀急闪）> `working`（紫晶呼吸，`count >= 3` 升级紫红急闪）> `done`（薄荷绿呼吸，`count >= 3` 升级翠绿呼吸）；切回对应 `done`/`error` 会话时自动清除未读星标，人工取消任务不残留完成提醒。
  - 新增偏好字段 `bgStarEnabled`（默认 `true`）与 `bgStarSize`（`'sm' | 'md' | 'lg' | 'xl'`，默认 `'lg'`），通过 `STAR_SIZE_RATIOS` / `computeBgStarPx()` 随挂件尺寸等比缩放并在设置面板实时展示像素值；在 `getBgStarSummary()` 与台词抽卡入口预留跨会话待机台词分流钩子（`[RESERVED HOOK - BG DIALOGUE STATE MACHINE]`）。

### 右键二级视图「📋 任务记录」高密度结算表单
- **简述**：添加了右键信息卡二级视图「📋 任务记录」表单，集中回看最近 40 条前台与后台已完成回合的额度、上下文与缓存命中消耗，并支持并发合算与异常终态标注。
- **开发详述**：
  - `hud/preload_hud.js`：将右键信息卡底部操作栏重构为「刷新 / 记录(N) / 挂件设置」三键单行布局，通过 `hud.panelMode`（`'' | 'card' | 'history' | 'settings'`）在卡片与记录表间切换并保留滚动位置。
  - 接入主进程 IPC `geminitan-hud:get-reports`，按完成时间倒序展示最近 40 条统一结算记录，列含 `轮次`（当前会话标 `✦R#`）、`时间`（`fmtHistClockHM()`）、`5h`/`周` 消耗（沿用 `turnCostTier()` 三色预警）、`上下文`（占比及增减）、`命中`（命中率及增减）与尾标图标（`🔀` 并发区间合算配紫色底纹、`⛔` 人工停止、`⚠️` 异常报错）；悬停行 `title` 展示完整元数据（来源标签、项目名与会话标题、精确完成时刻 `fmtHistClockHMS()`、耗时、总吞吐与增量及命中额度池）。

### 跨会话后台提示音与隐藏态事件推送
- **简述**：添加了跨会话后台专属提示音（任务完成 / 权限或提问卡住 / 异常结束）及对应独立开关，并升级了窗口隐藏时的跨会话后台推送能力。
- **开发详述**：
  - `hud/main_bridge.js` & `hud/preload_hud.js`：启用内置合成引擎 v4 的 3 个后台槽位 `bg_done`、`bg_interrupt`、`bg_error` 及对应偏好开关 `soundBgDone` / `soundBgInterrupt` / `soundBgError`（默认均为 `true`），并在设置面板音效区开放控制。
  - `bgTracker` 通过事件队列下发 `bgEvents`，`bg_interrupt` 内置 `BG_INTERRUPT_COOLDOWN_MS = 1500ms` 冷却防抖；渲染进程 `consumeIncomingBgEvents()` 过滤超过 `15s` 的陈旧事件防止切回补播。
  - 升级 `hiddenPushManager`：即使当前隐藏窗口未绑定活动会话，只要 `bgTracker.hasActiveWork()` 为真或存在待派发跨会话事件，主进程仍按需推送 `geminitan-hud:state-push` 以触发后台播音。

---

## 架构与底层重构

### 跨会话全局追踪器与主进程统一回合结算账本
- **简述**：重构了回合统计与额度结算架构，将统计账本统一收敛至主进程管理，消除了切换对话或并发运行时的计数器串扰、漏结与重复结算问题。
- **开发详述**：
  - `hud/main_bridge.js`：新增 `windowRegistry`（跨窗口活跃会话映射）与 `bgTracker`（全局会话追踪与统一结算引擎），新增 IPC `geminitan-hud:settle-turn` 供前台提交结算、主进程原子落账，替代原渲染进程单会话基线/结算流程。
  - 引入按额度池维度的水位线 `_quotaWatermark` 与并发重叠追踪（`_activeTurns`、`overlapped` / `_settledSeqByGroup`），精准区分独立消耗与并发区间合算（`isMerged`），并在单轮结算后维护最近 40 条统一报告缓存供前后台共用。
  - 新增 `loadProjectsRegistry()` 及三级会话元数据解析缓存（`~/.gemini/config/projects` 注册表 → 会话工作区路径目录名 → 会话摘要/兜底标识），为后台星标与任务记录提供项目名与会话标题。

### 统一结算账本与水位线边界加固（`v0.9.6` 增量）
- **简述**：优化了多会话并发与窗口重置边界下的额度结算稳定性，避免额度抖动误判重置、空注册表重复扫描或后台日志落盘滞后导致的漏计与残留状态。
- **开发详述**：
  - `hud/main_bridge.js`：
    - `onQuotaUpdated(quotaSummary, origin)` 按调用来源区分 `turn-end` / `turn-end-s1` / `turn-end-s2`，避免结算期间误写未初始化水位线；结算完成后自动补齐未命中分组水位线，并在 `_activeTurns.size === 0 && _settleInFlightMap.size === 0` 时通过 `cluster-idle-sync` 同步最新快照。
    - 收紧 `5h` / `周` 额度重置窗口判定：存在有效 `resetMs` 时仅以时间戳向后跳变（`> +60000ms`）为准；仅在缺失时间戳时退化为大幅回落启发式（`curUsed <= 5 && wm.used - curUsed >= 20`），消除微小额度抖动误触发重置归零。
    - `recordIdleSnapshotIfClean()` 补齐 `_knownStepMap.has(convId)` 与 `!_idleGraceSinceMap.has(convId)` 门控；`resolveTurnBaseline(..., strictStepLt)` 区分瞬时 `idle` 回合与常规回合，引入 `rbIsNewer` 防止陈旧空闲快照覆盖更新的 `roundBase`。
    - `settleTurn()` 校验 `sumRes.ok` 并在 `classifyTrajState(traj).state !== 'idle'` 时中止结算；`applyPostSettleBgPolicy()` 与 `settleAndFinalizeFromTracker()` 补齐异常/空报告时的 `_bgMap` 残留 `working`/`interrupt` 清理。
    - `isReadyToSettleIdle()` 为后台会话新增 `BG_TRANSCRIPT_FLUSH_GRACE_MS = 350ms` 日志落盘宽限（当 `traj.stepCount > parsed.steps` 时等待日志刷盘）；`loadProjectsRegistry()` 修正空目录场景下 `size > 0` 导致的缓存失效。

---

## 改动与调整

### 移除 `tok/s` 测速并优化底部统计栏与右键卡片排版
- **简述**：移除了失真率较高的 `tok/s` 输出速率显示，并将底部统计栏累计 Token 标注为「总吞吐」，同时将右键信息卡统计行调整为左右两端对齐。
- **开发详述**：
  - `hud/main_bridge.js` & `hud/preload_hud.js`：清理 `tokPerSec` / `ttftMs` 采集、传输及渲染逻辑；底部统计栏累计 Token 明确展示 `总吞吐` 标签，右键信息卡底部统计行由三列收敛为左右两端对齐（左：轮次/步数，右：累计 Token）。

### 移除 macOS 支持
- **简述**：由于 macOS 已启用 `app.asar` 完整性校验，本插件不再提供 macOS 平台支持，仅面向 Windows / Linux。
- **开发详述**：
  - `setup.cjs`：移除 `resolveAntigravityResourcesDir()` 中的 `process.platform === 'darwin'` 路径探测分支，并将非 Windows 探测分支收紧为 `process.platform === 'linux'`。
  - `README.md` & `docs/RISK_NOTICE.md`：更新平台徽标与安装环境说明，移除 macOS 适配声明。

---

## 修复与优化

### 修复权限放行后卡在「正在等待你」及思考期间误弹等待提示音（适配 Antigravity `v2.40.0`）
- **简述**：解决了批准工具权限后仍卡在等待状态，以及 AI 思考或切换工具期间误报等待确认、误响提示音的问题。
- **开发详述**：
  - `hud/main_bridge.js`：移除遗留的 `transcript.jsonl` 5 秒工具权限盲猜逻辑（`classifyToolCallsWait`），统一以在线 LS `traj` 作为后端等待态权威源；收紧 LS `RUNNING / BUSY` 期间 `waitingSteps` 判定，仅当明确存在 `askQuestion` 或 `requestedInteraction` 交互请求时才进入 `ask` 状态。
  - `hud/preload_hud.js`：将 `detectDomWaitKind()` 与 `detectDomBusy()` 收敛至当前可见会话容器，并忽略最新 `user-input-step` 之前的历史确认/审核卡片；前台 `ask` 提示音增加 `250ms` 持续防抖并移除每帧冷却清零（隐藏窗口后台提醒仍保持即时触发）。

### 修复本地日志乱序/重复步数导致的统计偏移
- **简述**：解决了会话日志乱序写入或重复步数导致的轮次、上下文与总吞吐统计偏差问题。
- **开发详述**：
  - `hud/main_bridge.js`：重构 `transcript.jsonl` 增量解析，按步数索引独立追踪模型步数 Token、用户输入步数与 `CHECKPOINT` 压缩检查点，并持久化记录每轮启动基线 `roundBase`，防止历史记录回写覆盖最新状态或重复累加指标。

### 优化 Language Server 连接复用与瞬断保护
- **简述**：优化了本地语言服务的连接稳定性与空闲资源占用，避免短暂断连引发挂件状态闪烁。
- **开发详述**：
  - `hud/main_bridge.js`：为本地 Connect-RPC 启用 HTTP/HTTPS `Keep-Alive` 连接池并锁定已验证协议（`verifiedHubProto`），新增失效节点 `8s` 冷却黑名单（`deadHubMap`）、`markHubHealthy()` 成功恢复清理与全节点不可达 `5s` 退避重试。
  - 轨迹汇总缓存升级为动静分级 TTL（存在活跃任务且窗口可见时 `300ms`，全员空闲或全窗隐藏时 `1000ms`）；LS 短暂不可达时，前台会话状态冻结沿用最近一次已知在线状态（`15s` TTL）。

### 修复切会话瞬态误判与窗口切回同步
- **简述**：解决了切换对话瞬间因旧界面残留元素导致的误判，以及切回窗口后表情轮播偶发停滞的问题。
- **开发详述**：
  - `hud/preload_hud.js`：新增会话切换就绪门控，待新会话状态实际返回后再启用 DOM 忙碌/等待检测；切对话窗口时自动收起旧完成报告不残留弹出；在 `window.focus` 及可见态恢复时立即同步最新状态并兜底调度 `schedulePoseRotation()` + `updatePetPoseDom()`。

---

## 已知留存 / 待观察项（`dev`）

- **上游 LS 瞬态 Fail-Open 满额兜底快照**：偶发观测到上游 LS 配额降级返回单组 `100%` 默认桶，暂通过 `debugRpcAudit` 持续观察复现频率，待评估基于物理时钟不变量的通用兜底策略。
- **后台跨会话待机抽卡台词**：前端 `getBgStarSummary()` 与台词路由钩子已预留，具体台词库与抽卡分流待后续版本实装。

---

## 安装与更新提示

- 直接双击 `install.bat`（或运行 `node setup.cjs`）即可覆盖更新；若此前安装过 `<= v0.8.x` 旧版本，请先运行旧版 `uninstall-hud.bat` 卸载后再安装。
