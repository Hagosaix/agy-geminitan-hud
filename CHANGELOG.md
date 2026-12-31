# v0.10.14+0101 (dev) 更新说明

> **分支 / 性质**：`dev` 开发测试版（基于 `v0.10.13+1231` 的气泡 7 档纸墨配色方案、气泡翻页小气泡提示与设置面板 5 页签重组更新）。
> **阅读说明**：每项变更均提供两层说明——首行为面向用户的简述，次行为面向开发者的详细技术变更。

---

## 新功能

### 7 档正极性气泡配色方案（`bubblePalette`）
- **简述**：在「挂件设置 → 样式」新增 **`🖌️ 气泡配色方案`**，提供 `自动` / `纯白` / `经典白` / `Flexoki标准白` / `Flexoki护眼白` / `冷白` / `夜间灰` 共 7 档正极性漫画纸墨色板。默认 **`自动`** 会随宿主亮暗主题实时切换（亮色主题使用 `Flexoki标准白` `#FFFCF0`，暗色主题使用 `冷白` `#E6ECF5`），亦可手动锁定纯白 `#FFFFFF`、v0.7~v0.10 经典 4% 微透白、Flexoki 护眼暖白 `#F2F0E5` 或深夜护眼夜间灰 `#D6DFEC`（并自动加深文字与数值阶梯对比度）。
- **开发详述**：
  - `hud/main_bridge.js`：新增 `BUBBLE_PALETTE_KEYS` 常量，并在 `DEFAULT_PREFS` 与 `normalizePrefs()` 中新增配置项 `bubblePalette`（默认 `'auto'`）。
  - `hud/preload_hud.js`：使用 CSS 变量（`--agt-th-fill`、`--agt-th-fill-op`、`--agt-th-stroke`、`--agt-th-title`、`--agt-th-line`、`--agt-th-label`、`--agt-th-quote`、`--agt-th-sep`、`--agt-th-ask`、`--agt-th-memorial`、`--agt-th-alert` 及 `night_gray` 专属深阶 `--agt-tier-*`）全面接管 `.agt-thought-wrap` 与 `.agt-thought-svg ellipse` 色板；新增 `BUBBLE_PALETTE_LIST` / `BUBBLE_PALETTE_KEYS` / `BUBBLE_PALETTE_HINTS`、`resolveEffectiveBubblePalette()` 与 `syncBubblePaletteDom()`，接入 `syncHostThemeClasses()`、气泡渲染、挂载初始化与设置面板 `data-agt-bubble-pal` 色块胶囊。

### 气泡右下边缘翻页小气泡（`bubbleFlipHint`）
- **简述**：待机额度气泡与本轮完成报告气泡的右下弧线边缘默认新增一枚椭圆 **`•••` 对话翻页小气泡**，鼠标悬停气泡或小气泡时触发轻晃与三点波浪提示；点击气泡或小气泡翻至背面时，小气泡 3D 翻转为 **`×`**（再次点击即可收起），忙碌/等待气泡不显示。可在「挂件设置 → 高级 → **`💬 气泡翻页提示`**」随时开关（默认开启）。
- **开发详述**：
  - `hud/main_bridge.js`：`DEFAULT_PREFS` 与 `normalizePrefs()` 新增布尔配置项 `bubbleFlipHint`（默认 `true`）。
  - `hud/preload_hud.js`：在 `.agt-thought-wrap` 内新增 `.agt-flip-badge` 椭圆 SVG 徽标（含 `.agt-fb-disc`、`.agt-fb-front` 三点 `.agt-fb-dot.d1~d3` 与 `.agt-fb-back` 路径 `.agt-fb-glyph`），配套 `@keyframes agtBadgeRock` / `agtDotWave` 悬停动效、3D `rotateY(180deg)` 翻面切换、`.is-snap` 首次展开无闪烁定帧、`.is-top` 贴顶纵坐标适配与 `prefers-reduced-motion` 降级；点击事件直连 `handleBubbleLeftClick()`；在 `renderThoughtBubbleContent()` 中限定仅 Stage 1/2 及含摘要或翻面的 Stage 3 显示，并在「高级」页新增开关。

---

## 改动与调整

### 设置面板 5 页签重组（`基础 / 功能 / 样式 / 音效 / 高级`）与文档同步
- **简述**：将「⚙️ 挂件设置」底部导航由原来的 4 页签（`基础 / 会话 / 音效 / 高级`）拆分为更清晰的 **5 页签（`基础 / 功能 / 样式 / 音效 / 高级`）**：原「会话」页的交互行为类选项（自动弹出、配速指示与容差、忙碌气泡、完成报告）归入 **`功能`** 页；视觉样式类选项（`💭 气泡大小`、新增 `🖌️ 气泡配色方案` 与 `🎨 消耗预警着色`）统一归入 **`样式`** 页。
- **开发详述**：
  - `hud/preload_hud.js`：`.agt-tab-bar` 网格由 `repeat(4, 1fr)` 调整为 `repeat(5, 1fr)`，`hud.settingsTab` 及切换校验白名单更新为 `['basic', 'feature', 'style', 'sound', 'advanced']`，拆分对应渲染分支。
  - `docs/MANUAL.md` / `docs/RISK_NOTICE.md` / `README.md`：同步 §1.2、§1.3、§4、§5 / §5.1 及相关设置路径引用至「功能」「样式」页签并补充配色与翻页提示说明。

---

# v0.10.13+1231 (dev) 更新说明

> **分支 / 性质**：`dev` 开发测试版（基于 `v0.10.12+1231` 的右侧边栏自动避让功能与使用手册同步更新）。
> **阅读说明**：每项变更均提供两层说明——首行为面向用户的简述，次行为面向开发者的详细技术变更。

---

## 新功能

### 右侧边栏自动避让（`autoAvoidRightSidebar`）
- **简述**：在「挂件设置 → 高级」新增可选开关 **`↔️ 右侧边栏自动避让`**（默认关闭）。开启后，仅当挂件基准位置贴靠窗口右边缘时生效：当右侧展开工作区右栏、Artifact 预览栏、`/btw` 旁支提问、Orchestrator 子代理分屏标签页或 `Split Right` 右分屏等立柱面板时，挂件会自动临时翻转镜像至屏幕左侧避让，关闭右栏后自动翻回右侧原位（不影响 `Split Down` 上下分屏、宽屏留白或小型下拉浮层；挂件原本放在左侧或中间悬空时不触发）。拖拽中或右键面板打开期间暂缓横跳以防抢鼠标（手动切换开关本身则即时反馈）；避让在左侧时沿左边缘上下微调不会锁死在左侧，强行拖回右边缘会提供本轮留右豁免并在关闭右栏后自愈恢复，多窗口与 `✦ 待机` 互不串扰。
- **开发详述**：
  - `hud/main_bridge.js`：`DEFAULT_PREFS` 与 `normalizePrefs()` 新增布尔配置项 `autoAvoidRightSidebar`（默认 `false`）。
  - `hud/preload_hud.js`：`hud.prefs` 同步 `autoAvoidRightSidebar: false`，运行时状态新增纯内存电平 `rightSidebarAvoidActive` 与 `rightSidebarManualStay`（严禁覆写持久化 `hud.prefs.anchor`）；新增靠右贴边判据 `isBaseAnchorRightDocked()`（`RIGHT_DOCK_MAX_HDIST_PX = 8`）、主对话定位 `findMainChatComposerOrView()`、三态视口物理几何探针 `detectRightSidebarOpenState()`（`RIGHT_SIDEBAR_OPEN_MIN_W = 180` / `RIGHT_SIDEBAR_KEEP_MIN_W = 100`，带过渡帧保态与异常 `Fail-Open`）、渲染层镜像派生 `getEffectivePetAnchor()` 及状态同步函数 `syncRightSidebarAvoidance()`；复用既有 `pollTimer` 心跳与 `window.resize` 防抖（零新增定时器、零侵入 `MutationObserver`），补齐避让期拖拽分流、面板关闭补对齐、`prefs-sync`、`✦ 待机` 进出及设置面板「高级」页开关。
  - `docs/MANUAL.md`：更新 §1.1 与 §5.1，补充右侧边栏自动避让说明与高级设置表项。

---

# v0.10.12+1231 (dev) 更新说明

> **分支 / 性质**：`dev` 开发测试版（基于 `v0.10.11+1230` 的周配速基准游标与气泡配速指示、周配速容差模式、任务记录并发区间合算悬停汇总、右键信息卡插件隐性异常诊断及遥测台词 T0/T2 物理校准与洗词扩容更新）。
> **阅读说明**：每项变更均提供两层说明——首行为面向用户的简述，次行为面向开发者的详细技术变更。

---

## 新功能

### 周配速基准游标、待机气泡配速指示与「周配速线容差模式」
- **简述**：右键信息卡的 `Weekly` 周额度进度条新增一根代表 `7×24h` 客观时间匀速基准的垂直游标针，鼠标悬停该行即可查看当前周配速档位（`宽裕 / 均衡 / 过快`）及当前余量与基准余量对比；「挂件设置 → 会话」新增可选的 **`📏 额度气泡配速指示`**（默认关闭，支持独立控制 `5h / 周` 箭头，宽裕标绿 `↑`、过快标红 `↓`、均衡与极值/首尾门禁期隐藏）与 **`📐 周配速线容差模式`**（提供 `灵敏 ±10%`、`均衡 ±15%`（默认）与 `工作日 ±20%` 三档，缓解 5 天工作制误报过快，同源驱动右键卡悬停定性、待机气泡周箭头与周配速台词；游标位置始终保持客观时间比例，`5h` 配速锁定 `±10%` 不变）。
- **开发详述**：
  - `hud/main_bridge.js`：`DEFAULT_PREFS` 与 `normalizePrefs()` 新增 `bubblePaceShow`（默认 `false`）、`bubblePace5h`（默认 `true`）、`bubblePaceWeek`（默认 `true`）与 `weekPaceMode`（`'sensitive' | 'balanced' | 'workday'`，默认 `'balanced'`）。
  - `hud/preload_hud.js`：抽取带内置门禁兜底的共用纯函数 `evalPace5h()` 与 `evalPaceWeek()`（新增 `DEFAULT_PACE_GATES_5H` / `DEFAULT_PACE_GATES_WEEK` / `DEFAULT_PACE_TIERS`、`WEEK_PACE_TOLERANCE_MAP`、`WEEK_PACE_HINTS` 与 `PACE_TIER_LABELS`）；`evalPaceWeek()` 容差唯一读取 `hud.prefs.weekPaceMode`；右键卡 `Weekly` 进度条挂载 `.agt-bar-track-wrap` / `.agt-pace-tick` 游标与原生 `title`；待机 Stage 1 气泡新增 `.agt-th-pace-arr` 箭头及 `.has-pace-arr` 紧凑边距防裁切；设置面板「会话」页新增对应开关与三档胶囊（切换容差时若处于 Stage 1/2 气泡置 `hud.scheduleDirtyForStage1 = true`，关闭面板时延迟重抽）。
  - `docs/MANUAL.md`：更新 §1.2、§1.3 与 §5.1，补充气泡配速箭头、周进度条基准游标与周配速线容差模式说明。

### 任务记录并发区间合算（`🔀`）悬停终态汇总
- **简述**：当多个会话并行产生多条紫色 `🔀`（并发区间合算）记录时，待整段并发任务全部运行结束闭合后，鼠标悬停在任一 `Gemini` 合算记录行上，提示末尾会自动附带该区间的合算总条数、物理总时长与累计纯消耗（中途夹杂重置回血自动剥离，仅累加真实消耗；并发未全部闭合前及 `Claude / GPT` 记录不显示）。
- **开发详述**：
  - `hud/main_bridge.js`（`bgTracker`）：新增 `_settlingTurns` 补齐 `Pop-Before-Await` 结算尾窗的成对 `🔀` 并发标记（`syncOverlapFlags()` 改为合并 `_activeTurns`、`_settlingTurns` 与 `_settleInFlightMap` 的 `convId` 并集）；新增 `_pendingClusterReports` 与 `sealClusterIfDrained()`，在全局 `!hasActiveWork()` 闭合瞬间对 `count >= 2` 的 `Gemini` 合算记录一次性汇总并挂载冻结对象 `Object.freeze({ count, spanMs, sum5h, sumWeek })` 至各条记录的 `clusterSummary`。
  - `hud/preload_hud.js`：新增 `fmtHistClusterDuration()`（`<1h` 为 `m'ss"`、`>=1h` 为 `H时MM分`）、`fmtHistClusterBucketPct()` 与 `fmtHistClusterSummaryLine()`，在 `buildHistRowTitle()` 中为已闭合的 `Gemini` `isMerged` 记录末行追加 `🔀 区间合算：X 条 | 区间时长 ... | 消耗 ... 5h / ... 周`。
  - `docs/MANUAL.md`：更新 §3.1 与 §3.2 补充并发区间闭合汇总悬停行说明。

---

## 改动与调整

### 右键信息卡异常提示扩展（插件专属隐性盲区）与词库/配置自检
- **简述**：右键信息卡顶部 `⚠` 黄色提示条现全面覆盖「客户端本身未报错、但挂件侧出现异常」的隐性盲区（多条并存时末尾折叠显示 `(+N)`，悬停一次查看全部明细）：包括挂件单边本地语言服务失联、额度返回结构为空、发现未归类额度池、词库/立绘资产缺失或格式非法降级、以及 `hud_prefs.json` 配置文件解析失败；同时移除纯断网场景下的顶部重复黄条（保留下方 `无法获取额度` 及悬停长按 `1s` 重试提示）。
- **开发详述**：
  - `hud/main_bridge.js`：`lsBridgeManager` 新增 `CLOUD_FORWARDED_RPCS`、`createInitialLsConnState()`、`isLocalBridgeRpcFailure()`、`sanitizeShortLsErr()` 与 `getLsHealthSnapshot()`，严格区分纯本地桥接失联与上游云端断网；`loadBootAssets()` 新增 `EXPECTED_DIALOGUE_FILES`（18 份）、`SINGLE_LINE_DIALOGUE_FILES`、`isValidDialoguePoolEntry()` 与 `formatAssetFileSummary()`，在零额外 I/O 下检测词库缺失/解析失败/池内条目格式错误（合法空数组 `[]` 不误报）及立绘 `4MB` 上限/`idle` 非空并输出 `assetNotices`；新增 `_prefsLoadCorrupted` 稳态布尔电平（真实落盘成功后复位），经 `boot` / `state` / `prefs` 全路径下发。
  - `hud/preload_hud.js`：`collectCardNotices()` 接入单边 LS 失联判定（存活 `hub` 拒绝或连续 `≥ 3` 拍 `no_hub` 且存在前端活跃见证，触发时压制下游配额告警）、`quota.groups` 空结构检测、未归类额度池 `unknown_quota_group`、`assetNotices` 与 `prefsCorrupted`；纯断网时移除顶部告警并在 `.agt-quota-sync` 挂载重试提示 `title`。
  - `docs/MANUAL.md`：更新 §1.3 与 §9 FAQ 异常提示排查说明。

### 遥测台词路由 T0 / T2 物理校准、底线池扩容与倒计时去越界洗词
- **简述**：校准待机遥测台词在不同额度状态下的事实一致性：临近周期重置前的低余量不再触发过时的省电警报；当 `5h` 或 `周` 任一窗口打空（`0%`）或跌入 `≤ 10%` 血皮危急态时，自动屏蔽另一侧“满管催大活 / 新周期开张”等穿帮台词。同时扩充空管/危急底线池与高频倒计时池并清理存量倒计时池中的越界文案与重复百分号（净增 `+68` 组，全词库保持 `329` 池、`4,500+` 组·条）。
- **开发详述**：
  - `hud/preload_hud.js`：在 `rollIdleDialoguePair()` 的 `telemetry_group`（主树 `20%`）内按序引入纯布尔短路让权（复用既有子树权重重归一化，不外溢影响其他大组）：**T2 单窗盘尾免省电**（`low` 且命中 `surplus` 或 `imminent` 时置空）；**T0 跨窗物理危机短路**（任一侧 `empty` / `critical` 时全局禁言双侧 `timer_*.fresh`；T0-A 周空管锁死 `5h` 全三支；T0-B `5h` 空管屏蔽非危急周池并在 `t5Tier !== null` 时聚焦 `5h` 倒计时；T0-C `critical` 跨窗对称禁言对侧非危急催工池）。
  - `assets/dialogues/idle_quota.json`：`quota_5h.empty`、`quota_week.critical`、`quota_week.empty` 各扩充 `+10` 组（10 → 20，合计 140 → 170）。
  - `assets/dialogues/idle_timer.json`：存量 `30` 组原地去越界洗词并修正 3 处 `{pw}%` 重复百分号；`timer_5h.fresh` / `timer_week.fresh` 各 `+4`（6 → 10），`timer_5h.short` / `timer_week.medium` / `timer_week.short` 各 `+10`（10 → 20），净增 `+38` 组（84 → 122）。

---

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
