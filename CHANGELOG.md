# v0.10.11+1230 (dev) 更新说明

> **分支 / 性质**：`dev` 开发测试版（基于 `v0.10.10-rc.1+1228` 的后台子代理四角星感知与专属台词、全量刷新冷却倒计时反馈、模型/档位着色补齐及旁支提问溯源与结算边界修复更新）。
> **阅读说明**：每项变更均提供两层说明——首行为面向用户的简述，次行为面向开发者的详细技术变更。

---

## 新功能

### 后台子代理（Orchestrator Subagent）四角星感知、专属台词与 DOM 隔离
- **简述**：后台四角星指示灯现已支持感知主对话派出的后台子代理（Orchestrator Subagent）运行状态——子代理运行期间点亮**冰蓝慢呼吸**星标，若子代理卡在权限审批或确认且主对话不在前台则升格为**琥珀急闪**并触发后台等待提醒音；子代理结束时静音灭灯、不残留未读星标也不单独记入任务记录，交由主对话无缝收尾。同时新增 30 组子代理专属待机情境台词（全词库扩展至 329 池、4,500+ 条），悬停清单自动归属展示根主对话短 ID 与标题。
- **开发详述**：
  - `hud/main_bridge.js`：新增 `isOrchestratorSubagentTrajectory()`、`extractRootConvIdHint()`、`extractSubagentSpecLabel()` 与 `resolveRootParentConvId()`（最多 6 跳防环溯源），在 `isTrackableTrajectory()` 放行正式子代理（同时排除 Battle Mode fork、`hideFromConversationList` 与 Swarm 轨迹）；`bgTracker.tick()` 与冷启动扫描将运行中/拆卸中/中断态子代理写入 `_bgMap`（标记 `isSubagent: true`、`parentConvId: rootParentCid`，前景豁免判定对齐根主对话；非前台 `interrupt` 升格触发带冷却的 `bg_interrupt` 事件；结束直接删除 `_bgMap` 条目），并在 `settleTurn()` 入口直接短路跳过子代理结算；`resolveConvMeta()` 对子代理优先复用根父对话项目名与标题并回退 `subagentSpec` 标签。
  - `assets/dialogues/idle_bg.json`：新增 `bg_sub_working` 台词池（30 组双行台词，覆盖基础与 `500 / 1000 / 5000` 戳戳里程碑梯度）。
  - `hud/preload_hud.js`：`SIDECAR_BOX_SELECTOR` 补入 `[data-testid*="subagent-tab" i]` 防止打开子代理页签干扰主对话 DOM 识别；`formatBgStarTooltipLine()` 对子代理项改用 `parentConvId` 生成短 ID；待机后台抢占路由在 `visualState === 'side_working'` 且仅含子代理时自动切换至 `bg_sub_working` 池。
  - `docs/MANUAL.md`：更新「后台与云端四角星状态指示灯」章节，补充后台子代理的冰蓝星标显示、悬停与静音灭灯规则。

---

## 改动与调整

### 长按全量刷新冷却期原位倒计时反馈
- **简述**：长按右键信息卡 `🔄 刷新` 触发全量强制刷新时，若命中 15 秒防连发冷却锁，按钮不再静默结束，而是在原位以琥珀色高亮显示 `⏳ 冷却中 (Xs)` 剩余秒数提示，清晰反馈当前冷却状态。
- **开发详述**：
  - `hud/main_bridge.js`：`lsBridgeManager.forceRefreshAll()` 与 `geminitan-hud:refresh-quota` IPC 命中 `FULL_FORCE_LOCK_MS` 时计算并返回 `retryAfterSec`（向上取整秒数，最小 `1`）。
  - `hud/preload_hud.js`：新增 `.agt-btn-refresh.is-cooldown-flash` 明暗主题样式与 `hud.refreshFlashKind` 状态；长按返回 `throttled` 时原位渲染 `⏳ 冷却中 (${waitSec}s)` 并保持 `900ms`（避免被当次 `requestQuotaUpdate` 的常规卡片重绘覆盖，再次按下或关闭面板时即时清理定时器与样式类）。
  - `docs/MANUAL.md`：补充右键信息卡 `🔄 刷新` 按钮冷却期原位秒数提示说明。

### 模型名称着色、档位排序权重与额度族规则补齐
- **简述**：补齐右键信息卡对通用 `Gemini` 系列模型名及 `XHigh` / `X-High` 档位的高亮样式与排序权重，修复 `Helium` 模型在额度池归族规则中的关键字遗漏，并移除右键信息卡中干扰性较强的「上下文窗口上限未知」冗余告警。
- **开发详述**：
  - `hud/main_bridge.js`：将 `GEMINI_FAMILY_RE` 与 `CLAUDE_FAMILY_RE` 提至顶层复用至 `QUOTA_FAMILY_RULES`，补齐此前遗漏的 `helium` 关键字；`getTierSortWeight()` 补充 `xhigh` / `x-high` 别名映射至权重 `10`。
  - `hud/preload_hud.js`：`CARD_MODEL_TOKEN_GROUPS` 将 Gemini 匹配从 `Gemini 4(.x)` 放宽为通用 `Gemini(\s+\d+(.\d+)*)?`；`CARD_TIER_CLASS_MAP` 补充 `xhigh` / `x-high` → `agt-tl-extra-high`；`collectCardNotices()` 移除 `hasActiveConv && !(ctxMax > 0)` 对应的「上下文窗口上限未知」提示项。

---

## 问题修复

### 修复旁支提问（Side Question）父会话溯源缺漏、启动音误播与空壳误判
- **简述**：修复侧栏旁支提问在缺少直接父 ID 或嵌套派生时无法关联主对话（导致任务记录标题/项目名缺失或启动音漏播）的问题；同时拦截刚建立但尚未发问的旁支空壳轨迹，避免误播启动音或污染后续回合计数。
- **开发详述**：
  - `hud/main_bridge.js`：新增 `_sideParentByChildMap`（LRU 上限 256）与 `ingestSideParentLinksFromTraj()`，在每次拉取摘要时从宿主 `annotations.sideQuestionCascadeIds` / `sideQuestionTitles` 反向沉淀父子映射，并经 `resolveSideParentConvId()` 与根父溯源联合解析 `parentConvId`；`extractTrajRawTitle()` 补充读取 `annotations.title`；`getReportsSnapshot()` 为历史旁支记录增加缺失 `parentConvId` 延迟补全。
  - `hud/main_bridge.js`：以 `_knownSideInputMap`（`{ inputStep, rounds }`）替代原 `_knownSideUserRoundsMap`，新增 `extractSideLiveInputState()`、`seedKnownSideInputFromExisting()`、`advanceKnownSideInputWatermark()` 与 `consumeNewSideUserInput()`，优先通过 LS `lastUserInputStepIndex` / `lastUserInputTime`（比对 `createdTime` 排除继承的父步索引）识别旁支自有输入，退化回落 transcript 计数；在首次发现未记录的旁支轨迹时若 `ownInputStep < 0` 或本地尚无 `transcript.jsonl`，直接记为 `rounds: 0` 空壳跳过；旁支 `bg_start` 触发升级为 `SIDE_START_SOUND_WINDOW_MS`（`3000ms`）门控下的 `sideStartPending` / `sideStartDone` 两阶段状态机，确保仅在观测到真实新输入且进入 `working`、父会话打开时播音。

### 修复集群空闲水位误判与前台结算旧报告二次消费
- **简述**：修复后台对话或子代理仍在运行时云端额度侦测提前判定集群空闲导致的水位线偏移，以及 15 秒复用窗口内同一份已完成报告被前台二次重复消费的边界问题。
- **开发详述**：
  - `hud/main_bridge.js`：`bgTracker.onQuotaUpdated()` 与 `settleTurn()` 结束后的 `cluster-idle-sync` 均改用 `!hasActiveWork()` 统一校验，将 `_bgMap` 中的活跃后台与子代理纳入非空闲门控；`_lastSettledMap` 记录新增 `fgConsumed` 标记，在 `settleTurn()` 复用在途或历史已结算报告时若 `prevSettled.fgConsumed && opts.fromForeground` 则直接返回 `null` 阻断二次前台消费。
