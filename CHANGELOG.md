# v0.9.8+1216 (dev) 更新说明

> **分支 / 性质**：`dev` 开发测试版（基于 `v0.9.7+1215` 的增量功能更新，聚焦自定义消耗预警着色双滑块配置与思考开始 / 异步恢复 / 旁支启动提示音支持）。
> **阅读说明**：每项变更均提供两层说明——首行为面向用户的简述，次行为面向开发者的详细技术变更。

---

## 新增特性

### 自定义消耗预警着色与三色双滑块阈值设置
- **简述**：实装设置面板「🎨 消耗预警着色」完整配置，支持独立开启/关闭着色、一键重置、切换 `0~30%` 高精度（`0.5%` 步进）与 `0~100%` 全区间（`1%` 步进），并通过三色双滑块分别微调 `5h` 与周窗口的蓝/黄/红预警分界，实时同步至完成报告与任务记录。
- **开发详述**：
  - `hud/main_bridge.js` & `hud/preload_hud.js`：新增偏好字段 `turnCostFullRange`（默认 `false`）、`turnCost5h`（默认 `[10, 20]`）与 `turnCostWeek`（默认 `[3, 8]`），统一通过 `normalizeTurnCostPair()` 完成 `0.5%` 步进吸附与区间裁剪；`turnCostTier()` 改为读取动态阈值 `getTurnCostPair()`。
  - `hud/preload_hud.js`：移除原 `// 自定义报告预警(WIP)` 占位，新增「🎨 消耗预警着色」控制区及自定义双滑块组件（`.agt-dual-slider` / `.agt-dual-thumb`、`renderDualThresholdBlockHtml()`、`buildDualRailGradient()`、`buildDualPreviewHtml()`），支持指针拖拽捕获（`setPointerCapture`）、双滑块重合方向仲裁（`pendingTie`）、方向键 / `Home` / `End` 键盘微调及分界倒挂预警（`tWarn > tDanger` 时跳过黄色区间）。
  - 拖拽调整过程中通过 `applyDualPairLiveDom()` 实时更新轨道着色、分界文案与当前展示的完成报告气泡（`bubbleStage === 3`），并在拖拽释放后设置 `120ms` 保护窗（`lastDualDragEndAt`）防止触发面板外点击误收起。

### 思考开始、异步恢复与旁支提问启动提示音
- **简述**：新增思考启动提示音及设置面板「开始思考 / 异步恢复」独立开关：当前会话新发消息开始思考时播放清脆前台启动音，异步恢复或当前会话下发起/追问旁支提问时播放柔和区分音，且切会话与启动首帧不误响。
- **开发详述**：
  - `hud/main_bridge.js` & `hud/preload_hud.js`：新增偏好字段 `soundStart`（默认 `true`），并在设置面板音效区开放控制；内置合成引擎 v4 新增 `start_motif`（A5 + E6 水晶双音）及 `turn_start`（前台发送/思考开始）、`bg_start`（异步恢复 / 隔壁旁支启动）两个音效槽位。
  - `hud/preload_hud.js`：在 `syncThinkingTransition()` 中引入 `getMainUserTurnSignal()`（联合 LS 会话轮次与主视图 `user-input-step` 尾节点位置）与边沿门控（`thinkEdgeSeeded`、`newBlankConvTransition`、`justSeededExistingActive`），区分用户新发消息（播 `turn_start`）与无新增用户轮次的异步恢复（播 `bg_start`），配合 `600ms` 冷却防抖（`lastStartSoundAt`）抑制高频抖动与切会话误播；`consumeIncomingBgEvents()` 放行 `bg_start` 后台事件播音。
  - `hud/main_bridge.js`：`bgTracker` 新增 `_knownSideUserRoundsMap` 与 `countSideUserTurnsFromParsed()` / `readSideUserTurnCount()`，在启动预热与轨迹清理周期同步维护已知旁支轮次；当监测到新建旁支或已有旁支在 `2500ms` 窗口内出现新增用户轮次且所属父会话正处于任意窗口激活态时，派发 `bg_start` 事件。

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
