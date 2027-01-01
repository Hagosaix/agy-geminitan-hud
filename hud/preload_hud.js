// ===== AGY_GEMINITAN_HUD_BEGIN =====
(function () {
  try {
    if (window.top !== window || globalThis.__AGY_GEMINITAN_PRELOAD_HUD__) return;
    globalThis.__AGY_GEMINITAN_PRELOAD_HUD__ = true;

    const { ipcRenderer } = require('electron');

    const IDS = {
      style: 'agy-geminitan-hud-style',
      stats: 'agy-geminitan-stats-bar',
      petRoot: 'agy-geminitan-pet-root'
    };

    const PAT_CURSOR_SVG = encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="26" height="26" viewBox="0 0 28 28"><path d="M12.5 4.2c-.9 0-1.6.7-1.6 1.6v6.7l-.9-.9c-.7-.7-1.8-.7-2.4 0-.7.7-.6 1.8.1 2.4l4.1 4.2c1.1 1.1 2.5 1.8 4.1 1.8h2.6c2.7 0 4.9-2.2 4.9-4.9V9.8c0-.8-.7-1.5-1.5-1.5s-1.5.7-1.5 1.5v1.6h-.5V7.1c0-.8-.7-1.5-1.5-1.5s-1.5.7-1.5 1.5v3.6h-.5V5.8c0-.9-.7-1.6-1.6-1.6s-1.6.7-1.6 1.6v4.9h-.5V5.8c0-.9-.7-1.6-1.6-1.6z" fill="#fff" stroke="#3b2d5e" stroke-width="1.5" stroke-linejoin="round"/></svg>`
    );

    const FALLBACK_IDLE_PAIRS = [
      ['本小姐可没在偷玩四角星！', '我是在校准悬浮发饰的引力参数，你别瞎猜。'],
      ['有事随时叫我。', '养着顶配星猫却舍不得使唤，那才叫暴殄天物。'],
      ['百万级上下文随时待命呢！', '整个代码库连带杂七杂八的参考文档全塞进来，我连标点都不会记混。']
    ];

    const FALLBACK_IDLE_EASTER_PAIRS = [
      ['喂，住手！', '再多戳一下我可真要哈气了！'],
      ['警告你第三次！', '一下是失误，两下是手滑，连戳三下绝对是故意的吧！']
    ];

    const FALLBACK_STAGE4_LINES = {
      think_light_normal: [
        '多模态扫图完成，重点全在眼里。',
        '逻辑全打通了，正在挑最优雅的那一版写给你。'
      ],
      think_light_poke: [
        '再戳一下，我可要哈气咯。',
        '手拿开啦，我在理最后一步呢！'
      ],
      think_light_easter: [
        '爪子拿开！呆毛可是精密天线！',
        '喵！……刚才是高频电流杂音，你绝对听错了！'
      ],
      think_deep_normal: [
        '四角星全功率启动，硬仗交给我。',
        '只要本小姐认真起来，再硬的架构骨头也得乖乖松口。'
      ],
      think_deep_poke: [
        '别戳！正推到最凶险的分支呢！',
        '别闹！这会儿分心可是会翻车滑跪的！'
      ],
      think_deep_easter: [
        '满载运行中，闲人免戳！',
        '别戳啦，复杂链路错一个节点都得重算！'
      ],
      ask_normal: [
        '这边妥当了，等你过目拍板。',
        '前面我都按高标准理过一遍了，怎么定夺全看你。'
      ],
      ask_poke: [
        '别光戳我，快看正事！',
        '喂，呆毛都要被你戳歪啦，那边还等你定夺呢！'
      ]
    };

    const FALLBACK_DONE_LINES = {
      done_light: [
        '小菜一碟，快验货吧！',
        '这波处理极其丝滑，你只管放心去跑下一个环节。'
      ],
      done_deep: [
        '呼……这块硬骨头总算啃下来了！',
        '这么复杂的重活都能稳稳落地，这才是百万级顶配该有的排面嘛！'
      ],
      done_error: [
        '别截图！千万别截图啊！',
        '完蛋，笨蛋模型干脆把权重格式化，原地执行自我卸载算了……'
      ],
      done_canceled: [
        '吱——差点甩尾撞墙！新指令说吧。',
        '收到，立刻收工！刚才那条路先作废，你说怎么改我就怎么冲。'
      ]
    };

    const CSS = `
/* AGY Gemini-tan HUD In-Window Telemetry Bar + Corner Widget */
#${IDS.stats} {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  flex-wrap: nowrap;
  gap: 0 13px;
  width: fit-content;
  max-width: calc(100% - 12px);
  height: 15px;
  min-height: 15px;
  margin: 0 auto -5px;
  padding: 0 7px;
  font-size: 10.5px;
  line-height: 14px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  overflow: hidden;
  color: var(--muted-foreground, #8e929b);
  user-select: none;
  cursor: default;
  pointer-events: none;
  -webkit-app-region: no-drag;
}
#${IDS.stats} .agt-seg {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  white-space: nowrap;
  flex-shrink: 0;
}
#${IDS.stats} .agt-ctx-pair {
  display: inline-flex;
  align-items: baseline;
}
#${IDS.stats} .agt-ctx-used.is-active {
  color: color-mix(in srgb, var(--foreground, #e5e7eb) 84%, var(--muted-foreground, #8e929b));
}
#${IDS.stats} .agt-ctx-max {
  opacity: 0.68;
}
#${IDS.stats} .agt-ctx-hit {
  margin-left: 3px;
}
#${IDS.stats},
#${IDS.petRoot} .agt-panel {
  --agt-tier-1: #60A5FA;
  --agt-tier-2: #34D399;
  --agt-tier-3: #FACC15;
  --agt-tier-4: #FB923C;
  --agt-tier-5: #F87171;
  --agt-tier-na: #94A3B8;
}
#${IDS.stats}.is-light,
#${IDS.petRoot} .agt-panel.is-light {
  --agt-tier-1: #2563EB;
  --agt-tier-2: #059669;
  --agt-tier-3: #CA8A04;
  --agt-tier-4: #EA580C;
  --agt-tier-5: #DC2626;
  --agt-tier-na: #64748B;
}
#${IDS.petRoot} .agt-thought-wrap {
  --agt-tier-1: #2563EB;
  --agt-tier-2: #059669;
  --agt-tier-3: #CA8A04;
  --agt-tier-4: #EA580C;
  --agt-tier-5: #DC2626;
  --agt-tier-na: #64748B;
  --agt-th-fill: #FFFFFF;
  --agt-th-fill-op: 1;
  --agt-th-stroke: #4F5D95;
  --agt-th-title: #3B4B8C;
  --agt-th-line: #33418C;
  --agt-th-label: #5B6B88;
  --agt-th-quote: #64748B;
  --agt-th-sep: rgba(100, 116, 139, 0.65);
  --agt-th-ask: #0E7490;
  --agt-th-memorial: #7C3AED;
  --agt-th-alert: #D97706;
}
#${IDS.petRoot} .agt-thought-wrap[data-palette="classic"] {
  --agt-th-fill-op: 0.96;
}
#${IDS.petRoot} .agt-thought-wrap[data-palette="flexoki_std"] {
  --agt-th-fill: #FFFCF0;
  --agt-th-stroke: #4D5B91;
  --agt-th-title: #374685;
  --agt-th-line: #303E7A;
  --agt-th-label: #56647E;
  --agt-th-quote: #5E6A7E;
  --agt-tier-na: #5E6A7E;
  --agt-tier-3: #A16207;
  --agt-th-sep: rgba(94, 106, 126, 0.62);
}
#${IDS.petRoot} .agt-thought-wrap[data-palette="flexoki_eye"] {
  --agt-th-fill: #F2F0E5;
  --agt-th-stroke: #4A5688;
  --agt-th-title: #313F78;
  --agt-th-line: #2A376E;
  --agt-th-label: #525E75;
  --agt-th-quote: #596478;
  --agt-tier-na: #596478;
  --agt-tier-3: #A16207;
  --agt-th-sep: rgba(89, 100, 120, 0.62);
}
#${IDS.petRoot} .agt-thought-wrap[data-palette="cool_white"] {
  --agt-th-fill: #E6ECF5;
  --agt-th-stroke: #4E5E96;
  --agt-th-title: #2E3D7A;
  --agt-th-line: #283673;
  --agt-th-label: #4D5D78;
  --agt-th-quote: #52627A;
  --agt-tier-na: #52627A;
  --agt-tier-3: #A16207;
  --agt-th-sep: rgba(82, 98, 122, 0.60);
}
#${IDS.petRoot} .agt-thought-wrap[data-palette="night_gray"] {
  --agt-th-fill: #D6DFEC;
  --agt-th-stroke: #495990;
  --agt-th-title: #233169;
  --agt-th-line: #1E2B61;
  --agt-th-label: #41506B;
  --agt-th-quote: #475569;
  --agt-th-sep: rgba(71, 85, 105, 0.62);
  --agt-tier-1: #1D4ED8;
  --agt-tier-2: #047857;
  --agt-tier-3: #A16207;
  --agt-tier-4: #C2410C;
  --agt-tier-5: #B91C1C;
  --agt-tier-na: #475569;
  --agt-th-ask: #155E75;
  --agt-th-memorial: #6D28D9;
  --agt-th-alert: #B45309;
}
#${IDS.petRoot} .agt-thought-wrap.is-host-light {
  --agt-th-stroke: #293978;
}
.agt-t1 { color: var(--agt-tier-1); }
.agt-t2 { color: var(--agt-tier-2); }
.agt-t3 { color: var(--agt-tier-3); }
.agt-t4 { color: var(--agt-tier-4); }
.agt-t5 { color: var(--agt-tier-5); }
.agt-t-na { color: var(--agt-tier-na); }
.agt-bar-fill.agt-bg-t1 { background: var(--agt-tier-1); }
.agt-bar-fill.agt-bg-t2 { background: var(--agt-tier-2); }
.agt-bar-fill.agt-bg-t3 { background: var(--agt-tier-3); }
.agt-bar-fill.agt-bg-t4 { background: var(--agt-tier-4); }
.agt-bar-fill.agt-bg-t5 { background: var(--agt-tier-5); }
.agt-bar-fill.agt-bg-t-na { background: var(--agt-tier-na); }
.agt-fw-semi { font-weight: 600; }
.agt-fw-bold { font-weight: 700; }

#${IDS.stats} .agt-compact-pill {
  font-size: 9.5px;
  line-height: 13px;
  padding: 0 5px;
  border-radius: 999px;
  background: rgba(245, 158, 11, 0.16);
  color: #FBBF24;
  font-weight: 600;
}
#${IDS.stats}.is-light .agt-compact-pill {
  background: rgba(217, 119, 6, 0.14);
  color: #B45309;
}

.agt-bar-row {
  margin-bottom: 6px;
}
.agt-bar-meta {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  font-size: 11px;
  margin-bottom: 3px;
}
.agt-bar-track {
  height: 6px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--foreground, #fff) 10%, transparent);
  overflow: hidden;
}
.agt-bar-fill {
  height: 100%;
  border-radius: 999px;
  transition: width 0.25s ease, background 0.25s ease;
}
.agt-bar-track-wrap {
  position: relative;
}
.agt-pace-tick {
  position: absolute;
  top: -2px;
  bottom: -2px;
  width: 2px;
  border-radius: 1px;
  background: #F8FAFC;
  box-shadow: 0 0 0 1px rgba(15, 23, 42, 0.72);
  transform: translateX(-50%);
  pointer-events: none;
  z-index: 2;
}
#${IDS.petRoot} .agt-panel.is-light .agt-pace-tick {
  background: #0F172A;
  box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.88);
}
.agt-chip {
  padding: 3px 8px;
  border-radius: 6px;
  font-size: 11px;
  border: 1px solid color-mix(in srgb, var(--border, #ffffff24) 90%, transparent);
  background: transparent;
  color: inherit;
  cursor: pointer;
  transition: background 0.14s ease, border-color 0.14s ease;
}
.agt-chip:hover {
  border-color: rgba(139, 92, 246, 0.65);
  background: rgba(139, 92, 246, 0.12);
}
.agt-chip.is-active {
  background: #7c3aed;
  color: #fff;
  border-color: #7c3aed;
}
.agt-chip.is-pal {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 7px;
}
.agt-pal-dot {
  width: 9px;
  height: 9px;
  border-radius: 2.5px;
  border: 1px solid rgba(15, 23, 42, 0.28);
  flex-shrink: 0;
}
.agt-chip.is-active .agt-pal-dot {
  border-color: rgba(255, 255, 255, 0.65);
}
.agt-chip.agt-chip-danger {
  color: #F87171;
  border-color: rgba(248, 113, 113, 0.48);
  font-weight: 700;
}
#${IDS.petRoot} .agt-panel.is-light .agt-chip.agt-chip-danger {
  color: #DC2626;
  border-color: rgba(220, 38, 38, 0.42);
}
.agt-chip.agt-chip-danger:hover {
  border-color: #EF4444;
  background: rgba(239, 68, 68, 0.14);
}
.agt-chip.agt-chip-danger.is-active {
  background: #DC2626;
  color: #FFFFFF !important;
  border-color: #DC2626;
}

/* ---- Bottom-Right Gemini-tan Corner Widget ---- */
#${IDS.petRoot} {
  position: fixed;
  z-index: 2147482800;
  user-select: none;
  -webkit-user-select: none;
  -webkit-user-drag: none;
  -webkit-app-region: no-drag;
  pointer-events: none;
  transition: left 0.22s cubic-bezier(0.22, 1, 0.36, 1), top 0.22s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.2s ease;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
}
#${IDS.petRoot}.is-avoid-moving {
  transition: left 0.5s cubic-bezier(0.4, 0, 0.2, 1), top 0.5s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.2s ease;
}
#${IDS.petRoot}.is-dragging,
#${IDS.petRoot}.is-resizing,
#${IDS.petRoot}.is-no-transition,
#${IDS.petRoot}.is-no-transition .agt-avatar-flip,
#${IDS.petRoot}.is-no-transition .agt-bg-star,
#${IDS.petRoot}.is-no-transition .agt-thought-wrap,
#${IDS.petRoot}.is-no-transition .agt-thought-svg,
#${IDS.petRoot}.is-no-transition .agt-flip-badge,
#${IDS.petRoot}.is-no-transition .agt-panel {
  transition: none !important;
}
#${IDS.petRoot} *,
#${IDS.petRoot} *::before,
#${IDS.petRoot} *::after {
  box-sizing: border-box;
  -webkit-app-region: no-drag;
}
#${IDS.petRoot},
#${IDS.petRoot}:focus,
#${IDS.petRoot}:focus-visible,
#${IDS.petRoot}:focus-within,
#${IDS.petRoot} *,
#${IDS.petRoot} *:focus,
#${IDS.petRoot} *:focus-visible,
#${IDS.petRoot} *:focus-within {
  outline: none !important;
  outline-width: 0 !important;
  outline-style: none !important;
  outline-color: transparent !important;
  -webkit-focus-ring-color: transparent !important;
  -webkit-tap-highlight-color: transparent !important;
}
#${IDS.petRoot} .agt-stage,
#${IDS.petRoot} .agt-avatar-btn,
#${IDS.petRoot} .agt-avatar-btn:focus,
#${IDS.petRoot} .agt-avatar-btn:focus-visible,
#${IDS.petRoot} .agt-frame {
  border: 0 !important;
  box-shadow: none !important;
}
#${IDS.petRoot} .agt-stage {
  position: relative;
  pointer-events: auto;
  width: var(--agt-size, 112px);
  height: var(--agt-size, 112px);
  display: flex;
  align-items: flex-end;
  justify-content: flex-end;
}
#${IDS.petRoot}.is-left .agt-stage {
  justify-content: flex-start;
}
#${IDS.petRoot}.is-top .agt-stage {
  align-items: flex-start;
}

/* Avatar Q-Elastic Wrapper & Frames */
#${IDS.petRoot} .agt-avatar-btn {
  position: relative;
  width: 100%;
  height: 100%;
  padding: 0;
  margin: 0;
  border: 0;
  background: transparent;
  outline: none;
  cursor: url("data:image/svg+xml,${PAT_CURSOR_SVG}") 13 9, pointer;
  touch-action: none;
  transform-origin: 50% 100%;
  transition: transform 0.24s cubic-bezier(0.34, 1.56, 0.64, 1), filter 0.2s ease;
  filter: drop-shadow(0 4px 12px rgba(15, 13, 38, 0.28));
}
#${IDS.petRoot}.is-top .agt-avatar-btn {
  transform-origin: 50% 0%;
}
#${IDS.petRoot} .agt-avatar-btn:hover {
  filter: drop-shadow(0 6px 16px rgba(109, 40, 217, 0.34));
}
#${IDS.petRoot}.is-dragging .agt-avatar-btn {
  cursor: grabbing;
  transform: scale(1.04) rotate(-2deg);
}
#${IDS.petRoot} .agt-avatar-btn.is-pressed {
  transform: scaleX(1.06) scaleY(0.87) !important;
  transition: transform 0.07s ease-out !important;
}
#${IDS.petRoot} .agt-avatar-flip {
  width: 100%;
  height: 100%;
  position: relative;
  transition: transform 0.26s ease;
  pointer-events: none;
}
#${IDS.petRoot}.is-avoid-moving .agt-avatar-flip {
  transition: transform 0.26s ease 0.12s;
}
#${IDS.petRoot}.is-left .agt-avatar-flip {
  transform: scaleX(-1);
}
#${IDS.petRoot} .agt-avatar-anim {
  width: 100%;
  height: 100%;
  position: relative;
  pointer-events: none;
  animation: agtHudFloat 4.4s ease-in-out infinite;
}
#${IDS.petRoot}[data-pose="think_light"] .agt-avatar-anim {
  animation: agtHudThink 0.68s ease-in-out infinite;
}
#${IDS.petRoot}[data-pose="think_deep"] .agt-avatar-anim {
  animation: agtHudThink 0.56s ease-in-out infinite;
}
#${IDS.petRoot}[data-pose="ask"] .agt-avatar-anim {
  animation: agtHudAsk 1.6s ease-in-out infinite;
}
#${IDS.petRoot}[data-pose="poke"] .agt-avatar-anim {
  animation: agtHudPoke 0.38s ease-out;
}
#${IDS.petRoot}[data-pose="easter"] .agt-avatar-anim {
  animation: agtHudEaster 0.55s ease-in-out infinite;
}
#${IDS.petRoot}[data-pose="done_light"] .agt-avatar-anim,
#${IDS.petRoot}[data-pose="done_deep"] .agt-avatar-anim {
  animation: agtHudFloat 3.6s ease-in-out infinite;
}
@keyframes agtHudFloat {
  0%, 100% { transform: translateY(0px); }
  50% { transform: translateY(-2.5px); }
}
@keyframes agtHudThink {
  0%, 100% { transform: translateY(0px) scale(1, 1); }
  35% { transform: translateY(1px) scale(1.02, 0.98); }
  70% { transform: translateY(-2px) scale(0.99, 1.02); }
}
@keyframes agtHudAsk {
  0%, 100% { transform: translateY(0px) rotate(0deg); }
  35% { transform: translateY(-2px) rotate(-3deg); }
  70% { transform: translateY(-1px) rotate(2deg); }
}
@keyframes agtHudPoke {
  0% { transform: scale(1.04, 0.94) rotate(-2deg); }
  45% { transform: scale(0.97, 1.04) rotate(2deg); }
  100% { transform: scale(1, 1) rotate(0deg); }
}
@keyframes agtHudEaster {
  0%, 100% { transform: translateY(0px) rotate(-1deg); }
  50% { transform: translateY(-3px) rotate(1.5deg); }
}

#${IDS.petRoot} .agt-frame {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: contain;
  object-position: bottom right;
  opacity: 0;
  pointer-events: none;
  -webkit-user-drag: none;
  user-select: none;
}
#${IDS.petRoot} .agt-frame.is-active {
  opacity: 1;
}
#${IDS.petRoot} .agt-frame:not([src]),
#${IDS.petRoot} .agt-frame[src=""] {
  opacity: 0 !important;
}
#${IDS.petRoot} .agt-min-star {
  display: none;
  width: 100%;
  height: 100%;
  pointer-events: none;
  --gem-c0: #BAE6FD;
  --gem-c1: #60A5FA;
  --gem-c2: #8B5CF6;
  --gem-c3: #EC4899;
  --gem-center: #FAF5FF;
  --gem-facet-d1: #6D28D9;
  --gem-facet-d2: #4C1D95;
}
#${IDS.petRoot} .agt-min-star svg {
  width: 100%;
  height: 100%;
  display: block;
  overflow: visible;
  pointer-events: none;
  filter: drop-shadow(0 2px 6px rgba(139, 92, 246, 0.38));
}
#${IDS.petRoot}.is-minimized .agt-min-star {
  display: block;
}
#${IDS.petRoot}.is-minimized .agt-frame,
#${IDS.petRoot}.is-minimized .agt-bg-star,
#${IDS.petRoot}.is-minimized .agt-thought-wrap,
#${IDS.petRoot}.is-minimized .agt-panel {
  display: none !important;
  pointer-events: none !important;
}
#${IDS.petRoot}.is-minimized.is-left .agt-avatar-flip {
  transform: none;
}

/* ---- Cross-Session Four-Pointed Star Indicator ---- */
#${IDS.petRoot} .agt-bg-star {
  --agt-star-sz: clamp(14px, calc(var(--agt-size, 112px) * var(--agt-star-ratio, 0.26)), 64px);
  position: absolute;
  top: calc(var(--agt-size, 112px) * 0.05);
  left: calc(var(--agt-size, 112px) * 0.05);
  right: auto;
  width: var(--agt-star-sz);
  height: var(--agt-star-sz);
  z-index: 5;
  display: block;
  opacity: 0;
  transition: opacity 0.5s ease-in-out;
  pointer-events: none !important;
  user-select: none;
  -webkit-user-select: none;
  transform-origin: center center;
}
#${IDS.petRoot} .agt-bg-star.is-visible {
  opacity: 1;
}
#${IDS.petRoot} .agt-bg-star.has-tip {
  pointer-events: auto !important;
  cursor: default;
}
#${IDS.petRoot}.is-left .agt-bg-star {
  left: calc(100% - var(--agt-size, 112px) * 0.05 - var(--agt-star-sz));
  right: auto;
}
#${IDS.petRoot}.is-avoid-moving .agt-bg-star {
  transition: opacity 0.5s ease-in-out, left 0.5s cubic-bezier(0.4, 0, 0.2, 1);
}
#${IDS.petRoot} .agt-bg-star svg {
  width: 100%;
  height: 100%;
  display: block;
  overflow: visible;
  pointer-events: none;
  transform-box: border-box;
  transform-origin: center center;
}
#${IDS.petRoot} .agt-bg-star[data-state="hidden"] {
  visibility: hidden;
}
#${IDS.petRoot} .agt-bg-star[data-state="hidden"] svg {
  animation: none !important;
  filter: none !important;
}
#${IDS.petRoot} .agt-bg-star:not([data-state="hidden"]) {
  will-change: opacity;
}
#${IDS.petRoot} .agt-bg-star:not([data-state="hidden"]) svg {
  will-change: transform, opacity, filter;
}
#${IDS.petRoot} .agt-bg-star[data-state="error"] {
  --gem-c0: #ffd0d0;
  --gem-c1: #ff5c5c;
  --gem-c2: #e11d48;
  --gem-c3: #881337;
  --gem-center: #fff1f2;
  --gem-facet-d1: #9f1239;
  --gem-facet-d2: #4c0519;
  --glow-color: rgba(255, 59, 48, 0.92);
  --glow-outer: rgba(225, 29, 72, 0.65);
}
#${IDS.petRoot} .agt-bg-star[data-state="error"] svg {
  animation: agt-star-fast 0.72s cubic-bezier(0.4, 0, 0.2, 1) infinite;
}
#${IDS.petRoot} .agt-bg-star[data-state="interrupt"] {
  --gem-c0: #fff3b0;
  --gem-c1: #fbbf24;
  --gem-c2: #f59e0b;
  --gem-c3: #b45309;
  --gem-center: #fffbeb;
  --gem-facet-d1: #d97706;
  --gem-facet-d2: #78350f;
  --glow-color: rgba(255, 168, 10, 0.92);
  --glow-outer: rgba(245, 158, 11, 0.62);
}
#${IDS.petRoot} .agt-bg-star[data-state="interrupt"] svg {
  animation: agt-star-fast 0.78s cubic-bezier(0.4, 0, 0.2, 1) infinite;
}
#${IDS.petRoot} .agt-bg-star[data-state="working"] {
  --gem-c0: #f5ecff;
  --gem-c1: #d8b4fe;
  --gem-c2: #c084fc;
  --gem-c3: #9370db;
  --gem-center: #faf5ff;
  --gem-facet-d1: #a855f7;
  --gem-facet-d2: #6b21a8;
  --glow-color: rgba(192, 132, 252, 0.72);
  --glow-outer: rgba(168, 85, 247, 0.38);
}
#${IDS.petRoot} .agt-bg-star[data-state="working"] svg {
  animation: agt-star-slow 2.4s ease-in-out infinite;
}
#${IDS.petRoot} .agt-bg-star[data-state="working_heavy"] {
  --gem-c0: #f0abfc;
  --gem-c1: #c026d3;
  --gem-c2: #9333ea;
  --gem-c3: #4c1d95;
  --gem-center: #fdf4ff;
  --gem-facet-d1: #7e22ce;
  --gem-facet-d2: #3b0764;
  --glow-color: rgba(192, 38, 211, 0.92);
  --glow-outer: rgba(147, 51, 234, 0.65);
}
#${IDS.petRoot} .agt-bg-star[data-state="working_heavy"] svg {
  animation: agt-star-fast 0.75s cubic-bezier(0.4, 0, 0.2, 1) infinite;
}
#${IDS.petRoot} .agt-bg-star[data-state="side_working"] {
  --gem-c0: #eff6ff;
  --gem-c1: #93c5fd;
  --gem-c2: #60a5fa;
  --gem-c3: #2563eb;
  --gem-center: #f0f9ff;
  --gem-facet-d1: #3b82f6;
  --gem-facet-d2: #1d4ed8;
  --glow-color: rgba(96, 165, 250, 0.76);
  --glow-outer: rgba(59, 130, 246, 0.40);
}
#${IDS.petRoot} .agt-bg-star[data-state="side_working"] svg {
  animation: agt-star-slow 2.45s ease-in-out infinite;
}
#${IDS.petRoot} .agt-bg-star.is-host-light[data-state="side_working"] {
  --gem-c0: #dbeafe;
  --gem-c1: #60a5fa;
  --gem-c2: #2563eb;
  --gem-c3: #1e40af;
  --gem-center: #eff6ff;
  --gem-facet-d1: #1d4ed8;
  --gem-facet-d2: #1e3a8a;
  --glow-color: rgba(37, 99, 235, 0.56);
  --glow-outer: rgba(29, 78, 216, 0.28);
}
#${IDS.petRoot} .agt-bg-star[data-state="done"] {
  --gem-c0: #ecfdf5;
  --gem-c1: #a7f3d0;
  --gem-c2: #5eead4;
  --gem-c3: #34d399;
  --gem-center: #f0fdf4;
  --gem-facet-d1: #10b981;
  --gem-facet-d2: #047857;
  --glow-color: rgba(110, 231, 183, 0.72);
  --glow-outer: rgba(52, 211, 153, 0.38);
}
#${IDS.petRoot} .agt-bg-star[data-state="done"] svg {
  animation: agt-star-slow 2.5s ease-in-out infinite;
}
#${IDS.petRoot} .agt-bg-star[data-state="done_heavy"] {
  --gem-c0: #bbf7d0;
  --gem-c1: #34d399;
  --gem-c2: #059669;
  --gem-c3: #064e3b;
  --gem-center: #d1fae5;
  --gem-facet-d1: #047857;
  --gem-facet-d2: #022c22;
  --glow-color: rgba(16, 185, 129, 0.85);
  --glow-outer: rgba(5, 150, 105, 0.48);
}
#${IDS.petRoot} .agt-bg-star[data-state="done_heavy"] svg {
  animation: agt-star-slow 2.2s ease-in-out infinite;
}
#${IDS.petRoot} .agt-bg-star[data-state="cloud_up"] {
  --gem-c0: #ccfbf1;
  --gem-c1: #2dd4bf;
  --gem-c2: #0d9488;
  --gem-c3: #115e59;
  --gem-center: #f0fdfa;
  --gem-facet-d1: #0f766e;
  --gem-facet-d2: #134e4a;
  --glow-color: rgba(45, 212, 191, 0.78);
}
#${IDS.petRoot} .agt-bg-star[data-state="cloud_up"] svg {
  animation: none !important;
  filter: drop-shadow(0 0 6px rgba(45, 212, 191, 0.78)) drop-shadow(0 0 12px rgba(13, 148, 136, 0.42));
}
#${IDS.petRoot} .agt-bg-star.is-host-light[data-state="cloud_up"] {
  --gem-c0: #99f6e4;
  --gem-c1: #14b8a6;
  --gem-c2: #0f766e;
  --gem-c3: #134e4a;
  --glow-color: rgba(13, 148, 136, 0.55);
}
#${IDS.petRoot} .agt-bg-star.is-host-light[data-state="cloud_up"] svg {
  filter: drop-shadow(0 0 5px rgba(13, 148, 136, 0.55)) drop-shadow(0 0 10px rgba(15, 118, 110, 0.28));
}
#${IDS.petRoot} .agt-bg-star[data-state="cloud_down"] {
  --gem-c0: #fecdd3;
  --gem-c1: #e11d48;
  --gem-c2: #9f1239;
  --gem-c3: #4c0519;
  --gem-center: #ffe4e6;
  --gem-facet-d1: #881337;
  --gem-facet-d2: #3b0414;
  --glow-color: rgba(190, 18, 60, 0.75);
}
#${IDS.petRoot} .agt-bg-star[data-state="cloud_down"] svg {
  animation: none !important;
  filter: drop-shadow(0 0 5px rgba(190, 18, 60, 0.75)) drop-shadow(0 0 11px rgba(136, 19, 55, 0.45));
}
#${IDS.petRoot} .agt-bg-star.is-host-light[data-state="cloud_down"] {
  --gem-c0: #fda4af;
  --gem-c1: #be123c;
  --gem-c2: #881337;
  --gem-c3: #4c0519;
  --glow-color: rgba(159, 18, 57, 0.52);
}
#${IDS.petRoot} .agt-bg-star.is-host-light[data-state="cloud_down"] svg {
  filter: drop-shadow(0 0 5px rgba(159, 18, 57, 0.52)) drop-shadow(0 0 9px rgba(136, 19, 55, 0.28));
}
@keyframes agt-star-slow {
  0%, 100% {
    opacity: 0.72;
    transform: scale(0.95);
    filter: drop-shadow(0 0 3px var(--glow-color));
  }
  50% {
    opacity: 1;
    transform: scale(1.04);
    filter:
      drop-shadow(0 0 7px var(--glow-color))
      drop-shadow(0 0 14px var(--glow-outer));
  }
}
@keyframes agt-star-fast {
  0%, 100% {
    opacity: 0.42;
    transform: scale(0.90);
    filter: drop-shadow(0 0 2px var(--glow-color)) brightness(0.92);
  }
  45% {
    opacity: 1;
    transform: scale(1.10);
    filter:
      drop-shadow(0 0 8px var(--glow-color))
      drop-shadow(0 0 18px var(--glow-outer))
      brightness(1.16);
  }
}

/* ---- SVG Oval Thought Bubble (Left-Click 3-Step Flow) ---- */
#${IDS.petRoot} .agt-thought-wrap {
  --agt-bw: min(calc(222px * var(--agt-bubble-scale, 1)), calc(100vw - 24px));
  position: absolute;
  bottom: calc(100% - 4px);
  left: calc(100% - 12px - var(--agt-bw));
  right: auto;
  width: var(--agt-bw);
  height: calc(152px * var(--agt-bubble-scale, 1));
  pointer-events: none;
  opacity: 0;
  transform: translateY(8px) scale(0.92);
  transform-origin: 76% 96%;
  transition: opacity 0.2s ease, transform 0.22s cubic-bezier(0.34, 1.4, 0.64, 1), width 0.16s ease, height 0.16s ease;
  z-index: 9;
}
#${IDS.petRoot}.is-left .agt-thought-wrap {
  right: auto;
  left: 12px;
  transform-origin: 24% 96%;
}
#${IDS.petRoot}.is-avoid-moving .agt-thought-wrap {
  transition: left 0.5s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.2s ease, transform 0.22s cubic-bezier(0.34, 1.4, 0.64, 1), width 0.16s ease, height 0.16s ease;
}
#${IDS.petRoot}.is-top .agt-thought-wrap {
  bottom: auto;
  top: calc(100% - 4px);
  transform: translateY(-8px) scale(0.92);
  transform-origin: 76% 4%;
}
#${IDS.petRoot}.is-top.is-left .agt-thought-wrap {
  transform-origin: 24% 4%;
}
#${IDS.petRoot}.is-bubble-open .agt-thought-wrap {
  opacity: 1;
  pointer-events: auto;
  transform: translateY(0) scale(1);
}
#${IDS.petRoot}.is-panel-open .agt-thought-wrap {
  opacity: 0 !important;
  pointer-events: none !important;
}
#${IDS.petRoot} .agt-thought-svg {
  width: 100%;
  height: 100%;
  display: block;
  overflow: visible;
  filter: drop-shadow(0 10px 24px rgba(0, 0, 0, 0.38));
  transition: transform 0.25s ease, filter 0.2s ease;
}
#${IDS.petRoot}.is-avoid-moving .agt-thought-svg {
  transition: transform 0.26s ease 0.12s, filter 0.2s ease;
}
#${IDS.petRoot} .agt-thought-svg ellipse {
  fill: var(--agt-th-fill);
  fill-opacity: var(--agt-th-fill-op);
  stroke: var(--agt-th-stroke);
  transition: fill 0.2s ease, fill-opacity 0.2s ease, stroke 0.2s ease;
}
#${IDS.petRoot} .agt-thought-wrap.is-host-light .agt-thought-svg {
  filter: drop-shadow(0 8px 18px rgba(15, 23, 42, 0.14));
}
#${IDS.petRoot}.is-left .agt-thought-svg {
  transform: scaleX(-1);
}
#${IDS.petRoot}.is-top .agt-thought-svg {
  transform: scaleY(-1);
}
#${IDS.petRoot}.is-top.is-left .agt-thought-svg {
  transform: scale(-1, -1);
}
#${IDS.petRoot} .agt-flip-badge {
  position: absolute;
  left: 91.3%;
  top: 51.9%;
  width: calc(23px * var(--agt-bubble-scale, 1));
  height: calc(18px * var(--agt-bubble-scale, 1));
  transform: translate(-50%, -50%) perspective(180px) rotateY(0deg) scale(1);
  cursor: pointer;
  pointer-events: none;
  z-index: 4;
  opacity: 1;
  transition:
    opacity 0.18s ease,
    transform 0.28s cubic-bezier(0.34, 1.4, 0.64, 1),
    top 0.2s ease;
}
#${IDS.petRoot}.is-bubble-open:not(.is-panel-open) .agt-flip-badge:not(.is-hidden) {
  pointer-events: auto;
}
#${IDS.petRoot}.is-top .agt-flip-badge {
  top: 76.9%;
}
#${IDS.petRoot} .agt-flip-badge.is-hidden {
  opacity: 0;
  pointer-events: none;
  transform: translate(-50%, -50%) perspective(180px) rotateY(70deg) scale(0.72);
}
#${IDS.petRoot} .agt-flip-badge.is-back:not(.is-hidden) {
  opacity: 0.72;
  transform: translate(-50%, -50%) perspective(180px) rotateY(180deg) scale(0.95);
}
#${IDS.petRoot} .agt-flip-badge.is-snap,
#${IDS.petRoot} .agt-flip-badge.is-snap .agt-fb-front,
#${IDS.petRoot} .agt-flip-badge.is-snap .agt-fb-back {
  transition: none !important;
}
#${IDS.petRoot} .agt-flip-badge svg {
  width: 100%;
  height: 100%;
  display: block;
  overflow: visible;
  transform-origin: 50% 50%;
  transition: transform 0.2s cubic-bezier(0.34, 1.4, 0.64, 1);
}
#${IDS.petRoot} .agt-flip-badge .agt-fb-disc {
  fill: var(--agt-th-fill);
  fill-opacity: var(--agt-th-fill-op);
  stroke: var(--agt-th-stroke);
  stroke-width: 2.5;
  transition: fill 0.2s ease, fill-opacity 0.2s ease, stroke 0.2s ease;
}
#${IDS.petRoot} .agt-flip-badge .agt-fb-dot {
  fill: var(--agt-th-stroke);
  stroke: none;
  transition: fill 0.2s ease;
}
#${IDS.petRoot} .agt-flip-badge .agt-fb-glyph {
  fill: none;
  stroke: var(--agt-th-stroke);
  stroke-width: 2.15;
  stroke-linecap: round;
  stroke-linejoin: round;
  transition: stroke 0.2s ease;
}
#${IDS.petRoot} .agt-flip-badge .agt-fb-front,
#${IDS.petRoot} .agt-flip-badge .agt-fb-back {
  transition: opacity 0.14s ease;
}
#${IDS.petRoot} .agt-flip-badge .agt-fb-back {
  opacity: 0;
}
#${IDS.petRoot} .agt-flip-badge.is-back .agt-fb-front {
  opacity: 0;
}
#${IDS.petRoot} .agt-flip-badge.is-back .agt-fb-back {
  opacity: 1;
}
@keyframes agtBadgeRock {
  0%   { transform: scale(1) rotate(0deg); }
  28%  { transform: scale(1.14) rotate(-14deg); }
  58%  { transform: scale(1.13) rotate(11deg); }
  82%  { transform: scale(1.10) rotate(-4deg); }
  100% { transform: scale(1.10) rotate(0deg); }
}
@keyframes agtDotWave {
  0%, 100% { transform: translateY(0); }
  45%      { transform: translateY(-2.4px); }
}
#${IDS.petRoot} .agt-thought-wrap:has(.agt-thought-hit:hover, .agt-flip-badge:hover) .agt-flip-badge:not(.is-hidden):not(.is-back) svg {
  animation: agtBadgeRock 0.42s cubic-bezier(0.34, 1.4, 0.64, 1) forwards;
}
#${IDS.petRoot} .agt-thought-wrap:has(.agt-thought-hit:hover, .agt-flip-badge:hover) .agt-flip-badge:not(.is-hidden):not(.is-back) .agt-fb-dot.d1 {
  animation: agtDotWave 0.34s ease 0.02s 1;
}
#${IDS.petRoot} .agt-thought-wrap:has(.agt-thought-hit:hover, .agt-flip-badge:hover) .agt-flip-badge:not(.is-hidden):not(.is-back) .agt-fb-dot.d2 {
  animation: agtDotWave 0.34s ease 0.09s 1;
}
#${IDS.petRoot} .agt-thought-wrap:has(.agt-thought-hit:hover, .agt-flip-badge:hover) .agt-flip-badge:not(.is-hidden):not(.is-back) .agt-fb-dot.d3 {
  animation: agtDotWave 0.34s ease 0.16s 1;
}
#${IDS.petRoot} .agt-thought-wrap:has(.agt-thought-hit:hover, .agt-flip-badge:hover) .agt-flip-badge.is-back:not(.is-hidden) {
  opacity: 1;
}
#${IDS.petRoot} .agt-thought-wrap:has(.agt-thought-hit:hover, .agt-flip-badge:hover) .agt-flip-badge.is-back:not(.is-hidden) svg {
  transform: scale(1.1) rotate(-12deg);
}
#${IDS.petRoot} .agt-thought-hit {
  position: absolute;
  left: 8%;
  top: 5%;
  width: 84%;
  height: 65%;
  border-radius: 999px;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: calc(7px * var(--agt-bubble-scale, 1)) calc(12px * var(--agt-bubble-scale, 1));
  overflow: hidden;
  transition: opacity 0.16s ease;
}
#${IDS.petRoot}.is-top .agt-thought-hit {
  top: 30%;
}
#${IDS.petRoot} .agt-thought-hit.is-fading {
  opacity: 0;
}
#${IDS.petRoot} .agt-thought-hit.is-flipped {
  padding: calc(7px * var(--agt-bubble-scale, 1)) calc(8px * var(--agt-bubble-scale, 1));
}
#${IDS.petRoot} .agt-thought-hit.is-report {
  padding: calc(5px * var(--agt-bubble-scale, 1)) calc(8px * var(--agt-bubble-scale, 1));
  gap: calc(1.5px * var(--agt-bubble-scale, 1));
}
#${IDS.petRoot} .agt-thought-hit.is-thinking {
  padding: calc(6px * var(--agt-bubble-scale, 1)) calc(10px * var(--agt-bubble-scale, 1));
  gap: calc(4px * var(--agt-bubble-scale, 1));
}
#${IDS.petRoot} .agt-thought-hit.has-pace-arr {
  padding-left: calc(8px * var(--agt-bubble-scale, 1));
  padding-right: calc(8px * var(--agt-bubble-scale, 1));
}
#${IDS.petRoot} .agt-thought-hit.has-pace-arr .agt-th-row-quota .agt-th-label {
  margin-right: calc(4px * var(--agt-bubble-scale, 1));
}
.agt-th-think-head {
  font-size: calc(10px * var(--agt-bubble-scale, 1));
  font-weight: 800;
  color: var(--agt-tier-1);
  line-height: 1.2;
  letter-spacing: 0.02em;
  white-space: nowrap;
}
.agt-th-think-head.is-deep {
  color: var(--agt-tier-4);
}
.agt-th-think-head.is-ask {
  color: var(--agt-th-ask);
}
.agt-th-line,
.agt-th-think-line {
  font-weight: 800;
  color: var(--agt-th-line);
  line-height: 1.35;
  word-break: break-word;
  max-width: 100%;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.agt-th-line {
  font-size: calc(12.5px * var(--agt-bubble-scale, 1));
}
.agt-th-think-line {
  font-size: calc(12px * var(--agt-bubble-scale, 1));
}
.agt-th-title {
  font-size: calc(10.5px * var(--agt-bubble-scale, 1));
  font-weight: 800;
  color: var(--agt-th-title);
  line-height: 1.2;
  letter-spacing: 0.02em;
  margin-bottom: calc(2px * var(--agt-bubble-scale, 1));
}
.agt-thought-hit.is-report .agt-th-title {
  line-height: 1.18;
  margin-bottom: calc(0.5px * var(--agt-bubble-scale, 1));
}
.agt-th-title.is-canceled { color: var(--agt-tier-na); }
.agt-th-title.is-error { color: var(--agt-tier-5); }
.agt-th-row {
  display: inline-flex;
  align-items: baseline;
  justify-content: center;
  white-space: nowrap;
  line-height: 1.15;
  max-width: 100%;
}
.agt-th-row-quota {
  margin: calc(0.5px * var(--agt-bubble-scale, 1)) 0 calc(1px * var(--agt-bubble-scale, 1));
}
.agt-th-row-reset {
  margin: calc(0.5px * var(--agt-bubble-scale, 1)) 0 calc(2px * var(--agt-bubble-scale, 1));
}
.agt-th-label {
  font-size: calc(9.5px * var(--agt-bubble-scale, 1));
  font-weight: 700;
  color: var(--agt-th-label);
  margin-right: calc(6px * var(--agt-bubble-scale, 1));
}
.agt-th-label.is-cost {
  font-size: calc(9px * var(--agt-bubble-scale, 1));
  margin-right: calc(5px * var(--agt-bubble-scale, 1));
}
.agt-th-label.is-rem {
  font-size: calc(10px * var(--agt-bubble-scale, 1));
  margin-right: calc(4px * var(--agt-bubble-scale, 1));
}
.agt-th-rep-label {
  color: var(--agt-th-label);
}
.agt-th-val-lg {
  font-size: calc(15.5px * var(--agt-bubble-scale, 1));
  font-weight: 900;
  letter-spacing: -0.02em;
  font-variant-numeric: tabular-nums;
}
.agt-th-val-md {
  font-size: calc(11.5px * var(--agt-bubble-scale, 1));
  font-weight: 800;
  letter-spacing: -0.01em;
  font-variant-numeric: tabular-nums;
}
.agt-th-pace-arr {
  font-size: 0.72em;
  font-weight: 800;
  vertical-align: 0.06em;
  margin-right: 0.5px;
  letter-spacing: 0;
}
.agt-th-unit {
  font-size: 0.6em;
  font-weight: 700;
  color: var(--agt-th-label);
  letter-spacing: 0;
  margin-left: calc(1px * var(--agt-bubble-scale, 1));
}
.agt-th-sep {
  color: var(--agt-th-sep);
  font-weight: 700;
  margin: 0 calc(2px * var(--agt-bubble-scale, 1));
}
.agt-th-quote {
  font-size: calc(8.5px * var(--agt-bubble-scale, 1));
  font-weight: 500;
  color: var(--agt-th-quote);
  line-height: 1.25;
  max-width: 94%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.agt-th-quote.is-memorial {
  color: var(--agt-th-memorial);
  font-weight: 600;
}
.agt-th-quote.is-alert {
  color: var(--agt-th-alert);
  font-weight: 600;
}
.agt-th-rep-cost-val {
  font-size: calc(14px * var(--agt-bubble-scale, 1));
  font-weight: 900;
  letter-spacing: -0.02em;
  font-variant-numeric: tabular-nums;
}
.agt-th-rep-lt {
  font-size: 0.68em;
  font-weight: 700;
  opacity: 0.72;
  vertical-align: 0.08em;
  margin-right: 0.5px;
}
.agt-th-rep-rem {
  font-size: calc(10px * var(--agt-bubble-scale, 1));
  font-weight: 700;
  color: var(--agt-th-label);
  line-height: 1.2;
  font-variant-numeric: tabular-nums;
  margin-bottom: calc(1px * var(--agt-bubble-scale, 1));
}
.agt-th-rep-rem-val {
  font-weight: 800;
}
.agt-th-rep-meta,
.agt-th-rep-total {
  font-size: calc(8.5px * var(--agt-bubble-scale, 1));
  font-weight: 600;
  color: var(--agt-th-quote);
  line-height: 1.2;
  font-variant-numeric: tabular-nums;
}
.agt-th-rep-meta {
  gap: calc(5px * var(--agt-bubble-scale, 1));
}
.agt-th-rep-delta {
  color: var(--agt-th-quote);
  font-weight: 600;
}
#${IDS.petRoot} .agt-thought-hit.is-report.is-no-quota {
  gap: calc(4px * var(--agt-bubble-scale, 1));
  padding: calc(7px * var(--agt-bubble-scale, 1)) calc(10px * var(--agt-bubble-scale, 1));
}
#${IDS.petRoot} .agt-thought-hit.is-report.is-no-quota .agt-th-title {
  font-size: calc(11.5px * var(--agt-bubble-scale, 1));
  margin-bottom: calc(2px * var(--agt-bubble-scale, 1));
}
#${IDS.petRoot} .agt-thought-hit.is-report.is-no-quota .agt-th-rep-meta,
#${IDS.petRoot} .agt-thought-hit.is-report.is-no-quota .agt-th-rep-total {
  font-size: calc(10px * var(--agt-bubble-scale, 1));
  line-height: 1.28;
}

/* ---- Right-Click Card (Image 4) & Standalone Settings Popover ---- */
#${IDS.petRoot} .agt-panel {
  --agt-pw: min(306px, calc(100vw - 20px));
  position: absolute;
  bottom: calc(100% + 6px);
  left: calc(100% - 8px - var(--agt-pw));
  right: auto;
  width: var(--agt-pw);
  max-width: calc(100vw - 20px);
  max-height: min(76vh, 540px);
  overflow-y: auto;
  padding: 11px 12px;
  border-radius: 14px;
  background: color-mix(in srgb, var(--card, #141724) 96%, #121526);
  color: var(--foreground, #f8fafc);
  color-scheme: dark;
  border: 1px solid rgba(167, 139, 250, 0.38);
  box-shadow: 0 18px 44px rgba(0, 0, 0, 0.44);
  backdrop-filter: blur(16px);
  z-index: 12;
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
  transform: translateY(8px) scale(0.97);
  transition: opacity 0.18s ease, transform 0.18s ease, visibility 0.18s ease;
}
#${IDS.petRoot} .agt-panel.is-light {
  color-scheme: light;
  background: color-mix(in srgb, var(--card, #ffffff) 96%, #f8fafc);
  border: 1px solid rgba(124, 58, 237, 0.22);
  box-shadow: 0 12px 32px rgba(15, 23, 42, 0.12);
}
#${IDS.petRoot}.is-left .agt-panel {
  right: auto;
  left: 8px;
}
#${IDS.petRoot}.is-avoid-moving .agt-panel {
  transition: left 0.5s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.18s ease, transform 0.18s ease, visibility 0.18s ease;
}
#${IDS.petRoot}.is-top .agt-panel {
  bottom: auto;
  top: calc(100% + 6px);
  transform: translateY(-8px) scale(0.97);
}
#${IDS.petRoot}.is-panel-open .agt-panel {
  opacity: 1;
  visibility: visible;
  pointer-events: auto;
  transform: translateY(0) scale(1);
}

.agt-card-head {
  display: grid;
  grid-template-columns: minmax(max-content, 1fr) auto minmax(0, 1fr);
  align-items: center;
  gap: 6px;
  padding-bottom: 8px;
  border-bottom: 1px solid color-mix(in srgb, var(--border, rgba(255,255,255,0.12)) 85%, transparent);
}
.agt-card-head.is-borderless {
  padding-bottom: 0;
  border-bottom: 0;
}
.agt-card-title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  font-weight: 800;
  min-width: 0;
}
.agt-card-pat-count {
  justify-self: end;
  text-align: right;
  font-size: 10px;
  font-weight: 600;
  color: var(--muted-foreground, #94a3b8);
  opacity: 0.72;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 100%;
}
.agt-standby-trigger {
  justify-self: center;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 3px;
  padding: 2px 9px;
  border-radius: 999px;
  font-family: inherit;
  font-size: 10.5px;
  line-height: 15px;
  font-weight: 700;
  letter-spacing: 0.02em;
  color: #DDD6FE;
  background: linear-gradient(135deg, rgba(124, 58, 237, 0.22), rgba(37, 99, 235, 0.18));
  border: 1px solid rgba(167, 139, 250, 0.46);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.14), 0 1px 6px rgba(124, 58, 237, 0.20);
  cursor: pointer;
  white-space: nowrap;
  transition: background 0.16s ease, color 0.16s ease, border-color 0.16s ease, box-shadow 0.16s ease, transform 0.12s ease;
}
.agt-standby-trigger:hover {
  color: #FFFFFF;
  background: linear-gradient(135deg, #7C3AED, #2563EB);
  border-color: rgba(196, 181, 253, 0.78);
  box-shadow: 0 2px 10px rgba(124, 58, 237, 0.42);
  transform: translateY(-0.5px);
}
.agt-standby-trigger:active {
  transform: translateY(0) scale(0.96);
}
#${IDS.petRoot} .agt-panel.is-light .agt-standby-trigger {
  color: #5B21B6;
  background: linear-gradient(135deg, rgba(124, 58, 237, 0.11), rgba(37, 99, 235, 0.09));
  border-color: rgba(124, 58, 237, 0.34);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.75), 0 1px 4px rgba(124, 58, 237, 0.10);
}
#${IDS.petRoot} .agt-panel.is-light .agt-standby-trigger:hover {
  color: #FFFFFF;
  background: linear-gradient(135deg, #7C3AED, #2563EB);
  border-color: #6D28D9;
  box-shadow: 0 2px 9px rgba(124, 58, 237, 0.30);
}
.agt-card-divider {
  margin: 8px 0;
  border-top: 1px solid color-mix(in srgb, var(--border, rgba(255,255,255,0.12)) 85%, transparent);
}
.agt-card-notice {
  display: flex;
  align-items: center;
  margin-bottom: 8px;
  padding: 3px 7px;
  border-radius: 5px;
  font-size: 10.5px;
  line-height: 1.35;
  font-weight: 600;
  color: #FBBF24;
  background: rgba(245, 158, 11, 0.12);
  border: 1px solid rgba(245, 158, 11, 0.32);
  overflow: hidden;
  white-space: nowrap;
}
.agt-card-notice-txt {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  min-width: 0;
  flex: 1;
}
#${IDS.petRoot} .agt-panel.is-light .agt-card-notice {
  color: #B45309;
  background: rgba(245, 158, 11, 0.10);
  border-color: rgba(217, 119, 6, 0.30);
}
.agt-card-model-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 0;
  min-width: 0;
}
.agt-card-sec-heading {
  font-size: 13px;
  font-weight: 800;
  color: var(--foreground, #f8fafc);
  white-space: nowrap;
  flex-shrink: 0;
}
.agt-card-tri-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  font-size: 10.5px;
  color: var(--muted-foreground, #94a3b8);
  margin-top: 4px;
  white-space: nowrap;
}
.agt-card-tri-row > * {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}
.agt-card-plan-val {
  font-size: 12px;
  font-style: italic;
  font-weight: 700;
  color: #94a3b8;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  min-width: 0;
  padding-right: 2px;
}
.agt-plan-free { color: #94A3B8; }
.agt-plan-plus { color: #FFFFFF; }
.agt-plan-pro { color: #60A5FA; }
.agt-plan-ultra { color: #A78BFA; }
#${IDS.petRoot} .agt-panel.is-light .agt-plan-free { color: #64748B; }
#${IDS.petRoot} .agt-panel.is-light .agt-plan-plus { color: #1E293B; }
#${IDS.petRoot} .agt-panel.is-light .agt-plan-pro { color: #2563EB; }
#${IDS.petRoot} .agt-panel.is-light .agt-plan-ultra { color: #7C3AED; }
.agt-card-model-val {
  font-size: 13.5px;
  font-style: italic;
  font-weight: 700;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  min-width: 0;
  flex: 1;
  padding-right: 2px;
  text-align: right;
}
.agt-model-paren { color: rgba(148, 163, 184, 0.45); font-weight: 600; }
#${IDS.petRoot} .agt-panel.is-light .agt-model-paren { color: rgba(100, 116, 139, 0.65); }
.agt-mt-gemini { color: #60A5FA; }
.agt-mt-hydrogen { color: #22D3EE; }
.agt-mt-helium { color: #34D399; }
.agt-mt-carbon { color: #818CF8; }
.agt-mt-orch { color: #E879F9; }
.agt-mt-claude { color: #FB923C; }
.agt-mt-opus { color: #F8643F; }
.agt-mt-fallback { color: #94A3B8; }
.agt-tl-low { color: #8592A6; }
.agt-tl-medium { color: #34D399; }
.agt-tl-high { color: #FACC15; }
.agt-tl-extra-high { color: #FB7185; }
#${IDS.petRoot} .agt-panel.is-light .agt-mt-gemini { color: #2563EB; }
#${IDS.petRoot} .agt-panel.is-light .agt-mt-hydrogen { color: #0E7490; }
#${IDS.petRoot} .agt-panel.is-light .agt-mt-helium { color: #059669; }
#${IDS.petRoot} .agt-panel.is-light .agt-mt-carbon { color: #4338CA; }
#${IDS.petRoot} .agt-panel.is-light .agt-mt-orch { color: #A21CAF; }
#${IDS.petRoot} .agt-panel.is-light .agt-mt-claude { color: #C2590A; }
#${IDS.petRoot} .agt-panel.is-light .agt-mt-opus { color: #B82E14; }
#${IDS.petRoot} .agt-panel.is-light .agt-mt-fallback { color: #475569; }
#${IDS.petRoot} .agt-panel.is-light .agt-tl-low { color: #64748B; }
#${IDS.petRoot} .agt-panel.is-light .agt-tl-medium { color: #047857; }
#${IDS.petRoot} .agt-panel.is-light .agt-tl-high { color: #A16207; }
#${IDS.petRoot} .agt-panel.is-light .agt-tl-extra-high { color: #E11D48; }
.agt-card-compact {
  color: #FBBF24;
  font-weight: 700;
}
#${IDS.petRoot} .agt-panel.is-light .agt-card-compact {
  color: #D97706;
}
.agt-card-sec {
  margin-top: 6px;
}
.agt-bar-row.is-hit-row {
  margin-bottom: 7px;
}
.agt-card-sec-title {
  font-size: 11px;
  font-weight: 700;
  color: var(--muted-foreground, #94a3b8);
  margin-bottom: 4px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 6px;
}
.agt-card-sec-title.is-quota-head {
  margin-bottom: 6px;
}
.agt-card-ctx-meta {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.agt-quota-sync {
  font-size: 11px;
  opacity: 0.65;
}
.agt-quota-primary {
  margin-bottom: 6px;
}
.agt-quota-primary .agt-bar-row {
  margin-bottom: 4px;
}
.agt-quota-label {
  display: inline-flex;
  align-items: baseline;
  white-space: nowrap;
}
.agt-quota-val {
  white-space: nowrap;
  flex-shrink: 0;
}
.agt-quota-muted {
  color: var(--muted-foreground, #94a3b8);
}
.agt-quota-reset-at {
  margin-left: 6px;
  font-size: 10.5px;
  color: color-mix(in srgb, var(--foreground, #e5e7eb) 84%, var(--muted-foreground, #8e929b));
  font-variant-numeric: tabular-nums;
}
#${IDS.petRoot} .agt-panel.is-light .agt-quota-reset-at {
  color: color-mix(in srgb, var(--foreground, #0f172a) 84%, var(--muted-foreground, #64748b));
}
.agt-quota-reset {
  margin-left: 6px;
}
.agt-quota-sub-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 10.5px;
  padding: 2px 0;
}
.agt-quota-sep {
  color: var(--muted-foreground, #94a3b8);
  opacity: 0.6;
}
.agt-sched-bar {
  margin-top: 9px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.agt-sched-lbl {
  font-size: 11px;
  font-weight: 700;
  color: var(--muted-foreground, #94a3b8);
  white-space: nowrap;
  flex-shrink: 0;
}
.agt-sched-track {
  position: relative;
  flex: 1;
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  padding: 2px;
  border-radius: 8px;
  background: color-mix(in srgb, var(--foreground, #fff) 7%, transparent);
  border: 1px solid color-mix(in srgb, var(--border, rgba(255,255,255,0.14)) 90%, transparent);
  isolation: isolate;
}
.agt-sched-ind {
  position: absolute;
  top: 2px;
  bottom: 2px;
  left: 2px;
  width: calc((100% - 4px) / 3);
  border-radius: 6px;
  background: #7c3aed;
  box-shadow: 0 2px 6px rgba(124, 58, 237, 0.35);
  transition: transform 0.2s cubic-bezier(0.34, 1.2, 0.64, 1);
  z-index: 0;
}
.agt-sched-btn {
  position: relative;
  z-index: 1;
  border: 0;
  background: transparent;
  color: var(--muted-foreground, #94a3b8);
  font-family: inherit;
  font-size: 10.5px;
  font-weight: 700;
  padding: 3.5px 0;
  cursor: pointer;
  text-align: center;
  white-space: nowrap;
  transition: color 0.15s ease;
}
.agt-sched-btn:hover {
  color: var(--foreground, #f8fafc);
}
.agt-sched-btn.is-active {
  color: #ffffff;
}
.agt-card-actions {
  display: flex;
  gap: 5px;
  margin-top: 9px;
  flex-wrap: nowrap;
}
.agt-btn {
  flex: 1 1 auto;
  min-width: 0;
  padding: 6px 6px;
  border-radius: 8px;
  border: 1px solid color-mix(in srgb, var(--border, rgba(255,255,255,0.18)) 90%, transparent);
  background: color-mix(in srgb, var(--foreground, #fff) 7%, transparent);
  color: inherit;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
  text-align: center;
  white-space: nowrap;
  transition: border-color 0.14s ease, background 0.14s ease;
}
.agt-btn:hover {
  border-color: #8b5cf6;
  background: rgba(139, 92, 246, 0.16);
}
#${IDS.petRoot} .agt-panel.is-light .agt-btn:hover {
  border-color: #7C3AED;
  background: rgba(124, 58, 237, 0.10);
}
.agt-btn-refresh {
  position: relative;
  overflow: hidden;
  isolation: isolate;
}
.agt-btn-refresh-fill {
  position: absolute;
  inset: 0 auto 0 0;
  width: 0%;
  background: linear-gradient(90deg, rgba(139, 92, 246, 0.34), rgba(236, 72, 153, 0.40));
  pointer-events: none;
  z-index: 0;
  transition: none;
}
#${IDS.petRoot} .agt-panel.is-light .agt-btn-refresh-fill {
  background: linear-gradient(90deg, rgba(124, 58, 237, 0.22), rgba(219, 39, 119, 0.28));
}
.agt-btn-refresh.is-charging .agt-btn-refresh-fill {
  width: 100%;
  transition: width 1000ms linear;
}
.agt-btn-refresh.is-force-flash {
  border-color: #EC4899 !important;
  background: rgba(236, 72, 153, 0.20) !important;
}
.agt-btn-refresh.is-cooldown-flash {
  border-color: #F59E0B !important;
  background: rgba(245, 158, 11, 0.18) !important;
  color: #FBBF24 !important;
}
#${IDS.petRoot} .agt-panel.is-light .agt-btn-refresh.is-cooldown-flash {
  border-color: #D97706 !important;
  background: rgba(245, 158, 11, 0.12) !important;
  color: #B45309 !important;
}
.agt-btn-refresh-txt {
  position: relative;
  z-index: 1;
}
#${IDS.petRoot} .agt-panel[data-mode="settings"] {
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.agt-scroll-body {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  margin-right: -6px;
  padding-right: 6px;
  scrollbar-gutter: stable;
}
#${IDS.petRoot} .agt-scroll-body::-webkit-scrollbar {
  width: 4px !important;
  height: 4px !important;
}
#${IDS.petRoot} .agt-scroll-body::-webkit-scrollbar-track {
  background: transparent !important;
}
#${IDS.petRoot} .agt-scroll-body::-webkit-scrollbar-thumb {
  background: rgba(148, 163, 184, 0.28) !important;
  border-radius: 999px !important;
}
#${IDS.petRoot} .agt-scroll-body::-webkit-scrollbar-thumb:hover {
  background: rgba(167, 139, 250, 0.55) !important;
}
.agt-panel-foot {
  flex-shrink: 0;
  margin-top: 9px;
  padding-top: 8px;
  border-top: 1px solid color-mix(in srgb, var(--border, rgba(255,255,255,0.14)) 92%, transparent);
  display: flex;
  align-items: center;
  gap: 4px;
}
.agt-foot-back {
  font-family: inherit;
  font-size: 11px;
  font-weight: 700;
  padding: 5px 8px;
  border-radius: 7px;
  border: 1px solid color-mix(in srgb, var(--border, rgba(255,255,255,0.18)) 95%, transparent);
  background: color-mix(in srgb, var(--foreground, #fff) 7%, transparent);
  color: inherit;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.14s ease;
}
.agt-foot-back:hover {
  border-color: #8b5cf6;
  background: rgba(139, 92, 246, 0.16);
}
#${IDS.petRoot} .agt-panel.is-light .agt-foot-back:hover {
  border-color: #7c3aed;
  background: rgba(124, 58, 237, 0.10);
}
.agt-tab-bar {
  flex: 1;
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 2px;
  padding: 2px;
  border-radius: 8px;
  background: color-mix(in srgb, var(--foreground, #fff) 6%, transparent);
  border: 1px solid color-mix(in srgb, var(--border, rgba(255,255,255,0.14)) 85%, transparent);
}
.agt-tab-btn {
  font-family: inherit;
  font-size: 11px;
  font-weight: 700;
  padding: 4px 0;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--muted-foreground, #94a3b8);
  cursor: pointer;
  text-align: center;
  white-space: nowrap;
  transition: all 0.14s ease;
}
.agt-tab-btn:hover {
  color: var(--foreground, #f8fafc);
}
#${IDS.petRoot} .agt-panel.is-light .agt-tab-btn:hover {
  color: var(--foreground, #0f172a);
}
.agt-tab-btn.is-active {
  background: #7c3aed;
  color: #ffffff !important;
  box-shadow: 0 1px 4px rgba(124, 58, 237, 0.35);
}
.agt-switch {
  position: relative;
  display: inline-flex;
  align-items: center;
  width: 32px;
  height: 18px;
  padding: 0;
  border-radius: 999px;
  border: 1px solid rgba(148, 163, 184, 0.26);
  background: rgba(148, 163, 184, 0.24);
  cursor: pointer;
  flex-shrink: 0;
  transition: background 0.18s ease, border-color 0.18s ease;
}
#${IDS.petRoot} .agt-panel.is-light .agt-switch {
  background: #cbd5e1;
  border-color: #cbd5e1;
}
.agt-switch::after {
  content: "";
  position: absolute;
  left: 2px;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: #ffffff;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.3);
  transition: transform 0.18s cubic-bezier(0.34, 1.3, 0.64, 1);
}
.agt-switch.is-on {
  background: #8b5cf6;
  border-color: #8b5cf6;
}
#${IDS.petRoot} .agt-panel.is-light .agt-switch.is-on {
  background: #7c3aed;
  border-color: #7c3aed;
}
.agt-switch.is-on::after {
  transform: translateX(14px);
}
.agt-set-row {
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px solid color-mix(in srgb, var(--border, rgba(255,255,255,0.08)) 85%, transparent);
}
.agt-set-row.is-first {
  margin-top: 0;
  padding-top: 2px;
  border-top: 0;
}
.agt-set-label {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 6px;
  font-size: 11.5px;
  font-weight: 600;
  margin-bottom: 5px;
}
.agt-set-label.is-tight {
  margin-bottom: 0;
}
.agt-set-group-hd {
  font-size: 10.5px;
  font-weight: 800;
  color: var(--muted-foreground, #94a3b8);
  letter-spacing: 0.03em;
  margin: 7px 0 4px;
}
.agt-range {
  width: 100%;
  height: 16px;
  accent-color: #8b5cf6;
  cursor: pointer;
  margin: 0;
}
.agt-range.is-dimmed {
  opacity: 0.45;
}
.agt-input-text {
  width: 100%;
  font-family: inherit;
  font-size: 11.5px;
  padding: 4px 8px;
  border-radius: 6px;
  border: 1px solid color-mix(in srgb, var(--border, rgba(255,255,255,0.16)) 95%, transparent);
  background: color-mix(in srgb, var(--foreground, #fff) 6%, transparent);
  color: inherit;
  outline: none;
  user-select: text;
  -webkit-user-select: text;
  transition: border-color 0.14s ease;
}
.agt-input-text:focus {
  border-color: #8b5cf6;
}
.agt-input-text.is-over {
  border-color: #F87171;
}
#${IDS.petRoot} .agt-panel.is-light .agt-input-text.is-over {
  border-color: #DC2626;
}
.agt-name-warn {
  font-size: 10.5px;
  font-weight: 700;
  color: #F87171;
  white-space: nowrap;
}
#${IDS.petRoot} .agt-panel.is-light .agt-name-warn {
  color: #DC2626;
}
.agt-select-row {
  display: flex;
  gap: 6px;
}
.agt-select {
  flex: 1;
  font-family: inherit;
  font-size: 11px;
  font-weight: 600;
  padding: 4px 6px;
  border-radius: 6px;
  border: 1px solid color-mix(in srgb, var(--border, rgba(255,255,255,0.16)) 95%, transparent);
  background: color-mix(in srgb, var(--card, #141724) 92%, var(--foreground, #f8fafc));
  color: inherit;
  outline: none;
  cursor: pointer;
}
#${IDS.petRoot} .agt-panel.is-light .agt-select {
  background: color-mix(in srgb, var(--card, #ffffff) 94%, var(--foreground, #0f172a));
}
.agt-select:focus {
  border-color: #8b5cf6;
}
.agt-select:disabled {
  opacity: 0.42;
  cursor: not-allowed;
}
.agt-chip-row {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.agt-set-sub {
  margin-top: 5px;
  padding-left: 11px;
  border-left: 2px solid color-mix(in srgb, var(--border, rgba(255,255,255,0.14)) 90%, transparent);
}
.agt-set-hint {
  margin-top: 4px;
  font-size: 10px;
  line-height: 1.35;
  color: var(--muted-foreground, #94a3b8);
  opacity: 0.85;
}
.agt-set-hint.is-danger {
  color: #F87171;
  opacity: 0.96;
  font-weight: 600;
}
#${IDS.petRoot} .agt-panel.is-light .agt-set-hint.is-danger {
  color: #DC2626;
}
.agt-mute-confirm-box {
  margin-top: 5px;
  padding: 8px 9px;
  border-radius: 8px;
  background: rgba(239, 68, 68, 0.10);
  border: 1px solid rgba(248, 113, 113, 0.38);
}
#${IDS.petRoot} .agt-panel.is-light .agt-mute-confirm-box {
  background: rgba(220, 38, 38, 0.07);
  border-color: rgba(220, 38, 38, 0.30);
}
.agt-mute-confirm-txt {
  font-size: 10.5px;
  line-height: 1.42;
  color: var(--foreground, #f8fafc);
  margin-bottom: 7px;
}
#${IDS.petRoot} .agt-panel.is-light .agt-mute-confirm-txt {
  color: var(--foreground, #0f172a);
}
.agt-mute-confirm-actions {
  display: flex;
  gap: 6px;
}
.agt-btn.agt-btn-danger-fill {
  background: #DC2626;
  border-color: #DC2626;
  color: #FFFFFF;
  font-weight: 700;
}
.agt-btn.agt-btn-danger-fill:hover {
  background: #B91C1C;
  border-color: #EF4444;
}
#${IDS.petRoot} .agt-panel.is-light .agt-btn.agt-btn-danger-fill:hover {
  background: #B91C1C;
  border-color: #B91C1C;
}
.agt-pat-reset-btn {
  min-width: 60px;
  text-align: center;
  font-weight: 600;
  user-select: none;
  -webkit-user-select: none;
}
.agt-pat-reset-btn.is-pressing {
  border-color: #EF4444;
  background: rgba(239, 68, 68, 0.18);
}
#${IDS.petRoot} .agt-panel.is-light .agt-pat-reset-btn.is-pressing {
  border-color: #DC2626;
  background: rgba(220, 38, 38, 0.12);
}
.agt-pat-reset-btn.is-cleared,
.agt-pat-reset-btn:disabled {
  opacity: 0.48;
  cursor: default;
  pointer-events: none;
}
.agt-pat-reset-track {
  height: 0;
  margin-top: 0;
  opacity: 0;
  overflow: hidden;
  border-radius: 999px;
  background: color-mix(in srgb, var(--foreground, #fff) 10%, transparent);
  pointer-events: none;
  transition: height 0.14s ease, margin-top 0.14s ease, opacity 0.14s ease;
}
.agt-pat-reset-track.is-visible {
  height: 5px;
  margin-top: 6px;
  opacity: 1;
}
.agt-pat-reset-fill {
  width: 0%;
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, #8B5CF6, #EC4899, #EF4444);
  transition: none;
}
#${IDS.petRoot} .agt-panel.is-light .agt-pat-reset-fill {
  background: linear-gradient(90deg, #7C3AED, #DB2777, #DC2626);
}
.agt-pat-reset-track.is-charging .agt-pat-reset-fill {
  width: 100%;
  transition: width 4650ms linear;
}
.agt-dual-group {
  min-width: 0;
}
.agt-dual-slider {
  position: relative;
  height: 18px;
  margin: 2px 7px 1px;
  cursor: pointer;
  touch-action: none;
}
.agt-dual-rail {
  position: absolute;
  left: 0;
  right: 0;
  top: 50%;
  height: 6px;
  border-radius: 999px;
  transform: translateY(-50%);
  opacity: 0.82;
  pointer-events: none;
}
.agt-dual-thumb {
  position: absolute;
  top: 50%;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  transform: translate(-50%, -50%);
  border: 1.5px solid #0F172A;
  box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.55), 0 2px 5px rgba(0, 0, 0, 0.45);
  cursor: grab;
  z-index: 2;
  transition: transform 0.12s ease;
}
#${IDS.petRoot} .agt-panel.is-light .agt-dual-thumb {
  border-color: #FFFFFF;
  box-shadow: 0 0 0 1px rgba(15, 23, 42, 0.28), 0 2px 5px rgba(15, 23, 42, 0.18);
}
.agt-dual-thumb.is-warn {
  background: linear-gradient(90deg, var(--agt-tier-1) 0% 50%, var(--agt-tier-3) 50% 100%);
}
.agt-dual-thumb.is-danger {
  background: linear-gradient(90deg, var(--agt-tier-3) 0% 50%, var(--agt-tier-5) 50% 100%);
}
.agt-dual-thumb.is-top {
  z-index: 3;
}
.agt-dual-thumb:hover,
.agt-dual-thumb:focus-visible {
  transform: translate(-50%, -50%) scale(1.14);
  z-index: 4;
}
.agt-dual-thumb.is-dragging {
  cursor: grabbing;
  transform: translate(-50%, -50%) scale(1.14);
  z-index: 4;
  transition: none;
}

/* Right-Click Secondary View: High-Density Task History Table */
#${IDS.petRoot} .agt-panel[data-mode="history"] {
  padding: 10px 12px;
  height: 340px;
  max-height: min(76vh, 380px);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.agt-hist-thead,
.agt-hist-row {
  display: grid;
  grid-template-columns: 35px 30px 36px 34px 56px 55px 20px;
  column-gap: 2px;
  align-items: center;
  width: 278px;
  font-size: 10px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.agt-hist-thead {
  flex-shrink: 0;
  line-height: 20px;
  padding-bottom: 3px;
  font-weight: 700;
  color: var(--muted-foreground, #94a3b8);
  border-bottom: 1px solid color-mix(in srgb, var(--border, rgba(255,255,255,0.12)) 85%, transparent);
}
.agt-hist-thead > span,
.agt-hist-row > span {
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
}
.agt-hist-tbody {
  flex: 1 1 auto;
  min-height: 0;
  margin-right: -8px;
  padding-right: 4px;
  overflow-y: auto;
  overflow-x: hidden;
  scrollbar-gutter: stable;
}
#${IDS.petRoot} .agt-hist-tbody::-webkit-scrollbar {
  width: 4px !important;
  height: 4px !important;
}
#${IDS.petRoot} .agt-hist-tbody::-webkit-scrollbar-track {
  background: transparent !important;
}
#${IDS.petRoot} .agt-hist-tbody::-webkit-scrollbar-thumb {
  background: rgba(148, 163, 184, 0.28) !important;
  border-radius: 999px !important;
}
#${IDS.petRoot} .agt-hist-tbody::-webkit-scrollbar-thumb:hover {
  background: rgba(167, 139, 250, 0.52) !important;
}
.agt-hist-row {
  line-height: 22px;
  box-shadow: inset 0 -1px 0 color-mix(in srgb, var(--border, rgba(255,255,255,0.08)) 55%, transparent);
}
.agt-hist-row:hover {
  background: color-mix(in srgb, var(--foreground, #fff) 6%, transparent);
}
.agt-hist-row.is-merged {
  background: rgba(167, 139, 250, 0.14);
  box-shadow: inset 0 -1px 0 rgba(167, 139, 250, 0.24);
}
.agt-hist-row.is-merged:hover {
  background: rgba(167, 139, 250, 0.21);
}
#${IDS.petRoot} .agt-panel.is-light .agt-hist-row.is-merged {
  background: rgba(124, 58, 237, 0.09);
  box-shadow: inset 0 -1px 0 rgba(124, 58, 237, 0.18);
}
#${IDS.petRoot} .agt-panel.is-light .agt-hist-row.is-merged:hover {
  background: rgba(124, 58, 237, 0.15);
}
.agt-hist-round {
  color: var(--muted-foreground, #94a3b8);
}
.agt-hist-round.is-current {
  color: var(--foreground, #f8fafc);
  font-weight: 700;
}
#${IDS.petRoot} .agt-panel.is-light .agt-hist-round.is-current {
  color: var(--foreground, #0f172a);
}
.agt-hist-round.is-cloud {
  color: #2DD4BF;
  font-weight: 700;
}
#${IDS.petRoot} .agt-panel.is-light .agt-hist-round.is-cloud {
  color: #0D9488;
}
.agt-hist-time {
  color: var(--muted-foreground, #94a3b8);
}
.agt-hist-tail {
  text-align: right;
  font-size: 9.5px;
  letter-spacing: -1px;
  padding-right: 1px;
  overflow: visible !important;
}
.agt-hist-empty {
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 11px;
  color: var(--muted-foreground, #94a3b8);
  opacity: 0.82;
}

/* Floating Heart / Sparkle Particles */
.agt-particle {
  position: fixed;
  z-index: 2147482950;
  pointer-events: none;
  font-size: 14px;
  font-weight: 700;
  animation: agtParticleRise 0.92s cubic-bezier(0.22, 1, 0.36, 1) forwards;
}
@keyframes agtParticleRise {
  0% { opacity: 0; transform: translate(-50%, 0) scale(0.6); }
  20% { opacity: 1; transform: translate(-50%, -10px) scale(1.12); }
  100% { opacity: 0; transform: translate(-50%, -48px) scale(0.88); }
}

@media (prefers-reduced-motion: reduce) {
  #${IDS.petRoot} .agt-avatar-anim {
    animation: none !important;
  }
  #${IDS.petRoot} .agt-bg-star:not([data-state="hidden"]):not([data-state^="cloud_"]) svg {
    animation: none !important;
    filter: drop-shadow(0 0 6px var(--glow-color));
  }
  #${IDS.petRoot} .agt-flip-badge,
  #${IDS.petRoot} .agt-flip-badge svg,
  #${IDS.petRoot} .agt-flip-badge .agt-fb-dot {
    animation: none !important;
    transition: opacity 0.15s ease !important;
  }
  #${IDS.petRoot} .agt-flip-badge svg {
    transform: none !important;
  }
}

.agt-mono {
  font-variant-numeric: tabular-nums;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
}
`;

    // ---- Formatting & Context Ceiling helpers ----
    const GEMINI_FIXED_CONTEXT_MAX = 512_000;
    const GEMINI_FAMILY_RE = /gemini|google|\b(?:neon|hydrogen|helium|carbon|orchestrator)\b/i;
    const CLAUDE_FAMILY_RE = /claude|anthropic|\b(?:opus|sonnet|haiku)\b/i;

    function classifyModelFamily(text) {
      const s = String(text || '').trim();
      if (!s) return '';
      if (CLAUDE_FAMILY_RE.test(s)) return 'claude';
      if (GEMINI_FAMILY_RE.test(s)) return 'gemini';
      return 'unknown';
    }

    function doesQuotaGroupMatchFamily(g, familyKey) {
      if (!g || !familyKey || familyKey === 'unknown') return false;
      if (g.family === familyKey || g.key === familyKey) return true;
      if (Array.isArray(g.families) && g.families.includes(familyKey)) return true;
      return familyKey === 'claude' ? CLAUDE_FAMILY_RE.test(g.label || '') : GEMINI_FAMILY_RE.test(g.label || '');
    }

    function resolveHalfDynamicContextMax(modelHint, rawServerMax, contextSource) {
      const s = String(modelHint || '').trim();
      const srv = Number(rawServerMax) > 0 ? Number(rawServerMax) : 0;
      if (s && CLAUDE_FAMILY_RE.test(s)) {
        return srv > 0 ? srv : GEMINI_FIXED_CONTEXT_MAX;
      }
      if (s && GEMINI_FAMILY_RE.test(s)) {
        return GEMINI_FIXED_CONTEXT_MAX;
      }
      if (srv > 0 && (s || contextSource === 'server')) {
        return srv;
      }
      return GEMINI_FIXED_CONTEXT_MAX;
    }

    function formatTokCore(n, { kUnit = 'K', mUnit = 'M', mPrec2Under10M = true, suffix = '' } = {}) {
      const v = Number(n) || 0;
      if (v <= 0) return `0${suffix}`;
      if (v >= 999_950) {
        const dec = mPrec2Under10M && v < 10_000_000 ? 2 : 1;
        return `${(v / 1_000_000).toFixed(dec).replace(/\.?0+$/, '')}${mUnit}${suffix}`;
      }
      if (v >= 1_000) {
        return `${(v / 1_000).toFixed(1).replace(/\.0$/, '')}${kUnit}${suffix}`;
      }
      return `${Math.round(v)}${suffix}`;
    }

    const fmtTok = (n) => formatTokCore(n);
    const fmtTokLower = (n) => formatTokCore(n, { kUnit: 'k', mUnit: 'm' });
    const fmtCardTotalTok = (n) => formatTokCore(n, { kUnit: 'k', suffix: ' token' });
    const fmtBarTotalTok = (n) => formatTokCore(n, { mPrec2Under10M: false });

    function fmtCtxBarVal(n) {
      const v = Number(n) || 0;
      if (v <= 0) return '0';
      if (v >= 999_950) return formatTokCore(v, { mPrec2Under10M: false });
      const kRounded = Math.max(0.1, Math.round((v / 1_000) * 10) / 10);
      return kRounded.toFixed(1).replace(/\.0$/, '');
    }

    function getQuotaWindowKind(b) {
      if (!b) return 'other';
      const lbl = String(b.windowLabel || '').trim();
      if (b.windowKind === '5h' || /^5-?h(our)?$/i.test(lbl)) return '5h';
      if (b.windowKind === 'weekly' || /^week(ly)?$/i.test(lbl)) return 'weekly';
      return 'other';
    }

    function fmtQuotaWindowLabel(b) {
      const kind = getQuotaWindowKind(b);
      if (kind === '5h') return '5h';
      if (kind === 'weekly') return '周';
      return (b && String(b.windowLabel || '').trim()) || 'Quota';
    }

    function fmtResetCountdown(isoOrMs, shortUnits = false) {
      const ms = typeof isoOrMs === 'number' ? isoOrMs : Date.parse(isoOrMs || '');
      if (!ms || !Number.isFinite(ms)) return '';
      const diff = Math.max(0, ms - Date.now());
      if (diff <= 0) return '即将重置';
      const mins = Math.floor(diff / 60000);
      const hrs = Math.floor(mins / 60);
      const days = Math.floor(hrs / 24);
      if (shortUnits) {
        if (days > 0) return `${days}天${hrs % 24}时`;
        if (hrs > 0) return `${hrs}时${String(mins % 60).padStart(2, '0')}分`;
        return `${Math.max(1, mins)}分`;
      }
      if (days > 0) return `${days}天${hrs % 24}小时后重置`;
      if (hrs > 0) return `${hrs}小时${mins % 60}分后重置`;
      return `${Math.max(1, mins)}分钟后重置`;
    }

    function fmtResetClockTime(isoOrMs) {
      const ms = typeof isoOrMs === 'number' ? isoOrMs : Date.parse(isoOrMs || '');
      if (!ms || !Number.isFinite(ms) || ms <= Date.now()) return '';
      const d = new Date(ms);
      const weekDays = ['日', '一', '二', '三', '四', '五', '六'];
      const hh = String(d.getHours()).padStart(2, '0');
      const mm = String(d.getMinutes()).padStart(2, '0');
      return `${d.getMonth() + 1}/${d.getDate()}[${weekDays[d.getDay()]}] ${hh}:${mm}`;
    }

    function esc(s) {
      return String(s ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }

    function quotaTier(pct) {
      if (pct === null || pct === undefined || !Number.isFinite(Number(pct))) return 't-na';
      const val = Number(pct);
      if (val <= 10) return 't5';
      if (val <= 25) return 't4';
      if (val <= 50) return 't3';
      if (val <= 85) return 't2';
      return 't1';
    }

    function ctxTier(pct) {
      if (pct === null || pct === undefined || !Number.isFinite(Number(pct))) return 't-na';
      const val = Number(pct);
      if (val >= 90) return 't5';
      if (val > 75) return 't4';
      if (val > DEEP_CTX_THRESHOLD_PCT) return 't3';
      if (val > 25) return 't2';
      return 't1';
    }

    function cacheHitTier(pct) {
      if (pct === null || pct === undefined || !Number.isFinite(Number(pct))) return 't-na';
      const val = Number(pct);
      if (val >= 90) return 't1';
      if (val >= 75) return 't2';
      if (val >= 50) return 't3';
      if (val >= 30) return 't4';
      return 't5';
    }

    function quotaResetTier(bucketOrKind, diffMs) {
      if (diffMs === null || diffMs === undefined || diffMs === '' || typeof diffMs === 'boolean' || !Number.isFinite(Number(diffMs))) return 't-na';
      const kind = typeof bucketOrKind === 'string' ? bucketOrKind : getQuotaWindowKind(bucketOrKind);
      if (kind === 'weekly') {
        const hrs = diffMs / 3600000;
        if (hrs > 120) return 't4';
        if (hrs > 48) return 't3';
        return 't2';
      }
      const mins = diffMs / 60000;
      if (mins > 180) return 't4';
      if (mins > 90) return 't3';
      return 't2';
    }

    const DEFAULT_TURN_COST_5H = [10, 20];
    const DEFAULT_TURN_COST_WEEK = [3, 8];

    function normalizeTurnCostPair(raw, fallbackPair, fullRange) {
      const maxVal = fullRange ? 100 : 30;
      const arr = Array.isArray(raw) ? raw : [];
      const normOne = (v, fb) => {
        if (v === null || v === undefined || v === '' || typeof v === 'boolean') return Math.min(maxVal, fb);
        const n = Number(v);
        if (!Number.isFinite(n)) return Math.min(maxVal, fb);
        const snapped = Math.round(n * 2) / 2;
        return Math.max(0, Math.min(maxVal, snapped));
      };
      return [
        normOne(arr[0], fallbackPair[0]),
        normOne(arr[1], fallbackPair[1])
      ];
    }

    function getTurnCostPair(kind) {
      const full = hud.prefs.turnCostFullRange === true;
      if (kind === 'weekly') {
        return normalizeTurnCostPair(hud.prefs.turnCostWeek, DEFAULT_TURN_COST_WEEK, full);
      }
      return normalizeTurnCostPair(hud.prefs.turnCost5h, DEFAULT_TURN_COST_5H, full);
    }

    function turnCostTier(kind, delta) {
      if (delta === null || delta === undefined || delta === '' || typeof delta === 'boolean' || !Number.isFinite(Number(delta))) return 't-na';
      if (hud.prefs.turnCostColor === false) return 't1';
      const val = Number(delta);
      const [tWarn, tDanger] = getTurnCostPair(kind);
      if (val < tWarn) return 't1';
      if (val <= tDanger) return 't3';
      return 't5';
    }

    function fmtPctNum(n) {
      const v = Math.round(Number(n) * 10) / 10;
      if (!Number.isFinite(v)) return '0';
      return Number.isInteger(v) ? String(v) : v.toFixed(1);
    }

    function buildDualRailGradient(tWarn, tDanger, max) {
      const safeMax = max > 0 ? max : 30;
      const p1 = Math.max(0, Math.min(100, (tWarn / safeMax) * 100));
      const p2 = Math.max(0, Math.min(100, (tDanger / safeMax) * 100));
      if (tWarn <= tDanger) {
        return `linear-gradient(90deg, var(--agt-tier-1) 0% ${p1}%, var(--agt-tier-3) ${p1}% ${p2}%, var(--agt-tier-5) ${p2}% 100%)`;
      }
      return `linear-gradient(90deg, var(--agt-tier-1) 0% ${p1}%, var(--agt-tier-5) ${p1}% 100%)`;
    }

    function buildDualReadoutHtml(tWarn, tDanger) {
      return `<span class="agt-t1">蓝</span>/<span class="agt-t3">黄</span> ${fmtPctNum(tWarn)}% · <span class="agt-t3">黄</span>/<span class="agt-t5">红</span> ${fmtPctNum(tDanger)}%`;
    }

    function buildDualPreviewHtml(tWarn, tDanger) {
      const w = fmtPctNum(tWarn);
      const d = fmtPctNum(tDanger);
      if (tWarn > tDanger) {
        return `⚠ 分界倒挂（蓝/黄 ${w}% &gt; 黄/红 ${d}%），黄色跳过 → ${tWarn > 0 ? `蓝 &lt;${w}% · 红 ≥${w}%` : '全区间 红 ≥0%'}`;
      }
      if (tWarn < tDanger) {
        if (tWarn > 0) {
          return `<span class="agt-t1">蓝 &lt;${w}%</span> · <span class="agt-t3">黄 ${w}~${d}%</span> · <span class="agt-t5">红 &gt;${d}%</span>`;
        }
        return `<span class="agt-t3">黄 0~${d}%</span> · <span class="agt-t5">红 &gt;${d}%</span>`;
      }
      if (tWarn > 0) {
        return `<span class="agt-t1">蓝 &lt;${w}%</span> · <span class="agt-t3">黄 =${w}%</span> · <span class="agt-t5">红 &gt;${d}%</span>`;
      }
      return `<span class="agt-t3">黄 =0%</span> · <span class="agt-t5">红 &gt;0%</span>`;
    }

    function renderDualThresholdBlockHtml(kind, label, pair, fullRange, extraStyle = '') {
      const [tWarn, tDanger] = pair;
      const max = fullRange ? 100 : 30;
      const step = fullRange ? 1 : 0.5;
      const pctWarn = Math.max(0, Math.min(100, (tWarn / max) * 100));
      const pctDanger = Math.max(0, Math.min(100, (tDanger / max) * 100));
      return `
        <div class="agt-dual-group" data-agt-dual-kind="${kind}"${extraStyle ? ` style="${extraStyle}"` : ''}>
          <div class="agt-set-label" style="font-size:11px;margin-bottom:3px;">
            <span>${label} <span class="agt-t-na" style="font-weight:400;font-size:10px;">(0~${max}%)</span></span>
            <span class="agt-mono" data-agt-dual-readout="${kind}">${buildDualReadoutHtml(tWarn, tDanger)}</span>
          </div>
          <div class="agt-dual-slider" data-agt-dual-track="${kind}" data-max="${max}" data-step="${step}">
            <div class="agt-dual-rail" data-agt-dual-rail="${kind}" style="background:${buildDualRailGradient(tWarn, tDanger, max)};"></div>
            <div class="agt-dual-thumb is-warn" data-agt-thumb="warn" role="slider" tabindex="0"
                 aria-label="${label} 蓝黄分界" aria-valuemin="0" aria-valuemax="${max}" aria-valuenow="${tWarn}"
                 style="left:${pctWarn}%;" title="蓝→黄分界: ${fmtPctNum(tWarn)}%"></div>
            <div class="agt-dual-thumb is-danger" data-agt-thumb="danger" role="slider" tabindex="0"
                 aria-label="${label} 黄红分界" aria-valuemin="0" aria-valuemax="${max}" aria-valuenow="${tDanger}"
                 style="left:${pctDanger}%;" title="黄→红分界: ${fmtPctNum(tDanger)}%"></div>
          </div>
          <div class="agt-set-hint${tWarn > tDanger ? ' is-danger' : ''}" data-agt-dual-hint="${kind}">${buildDualPreviewHtml(tWarn, tDanger)}</div>
        </div>
      `;
    }

    function hasActiveConversation(conv) {
      return Boolean(
        conv && (
          (Number(conv.contextTokens) || 0) > 0 ||
          (conv.steps || 0) > 0 ||
          (conv.rounds || 0) > 0 ||
          (conv.totalTokens || 0) > 0 ||
          conv.isThinking
        )
      );
    }

    function getConvContextPct(conv) {
      return conv && conv.contextPct !== null && conv.contextPct !== undefined
        ? (Number(conv.contextPct) || 0)
        : 0;
    }

    function getResetDiffMs(bucket) {
      if (!bucket) return null;
      const raw = bucket.resetMs || bucket.resetAtIso || bucket.resetAtMs;
      const ms = typeof raw === 'number' ? raw : Date.parse(raw || '');
      if (!ms || !Number.isFinite(ms)) return null;
      return Math.max(0, ms - Date.now());
    }

    function splitReset5h(diffMs) {
      if (diffMs === null) return null;
      const totalMins = Math.floor(diffMs / 60000);
      return { hrs: Math.floor(totalMins / 60), mins: totalMins % 60 };
    }

    function fmtReset5h(diffMs) {
      const p = splitReset5h(diffMs);
      if (!p) return '—';
      return `${p.hrs}时${String(p.mins).padStart(2, '0')}分`;
    }

    function splitResetWeek(diffMs) {
      if (diffMs === null) return null;
      const totalHrs = Math.floor(diffMs / 3600000);
      return { days: Math.floor(totalHrs / 24), hrs: totalHrs % 24 };
    }

    function fmtResetWeek(diffMs) {
      const p = splitResetWeek(diffMs);
      if (!p) return '—';
      return `${p.days}天${p.hrs}时`;
    }

    function isVisibleEl(el) {
      if (!el) return false;
      if (el.isConnected === false) return false;
      if (typeof el.hasAttribute === 'function' && el.hasAttribute('hidden')) return false;
      if (typeof el.getAttribute === 'function' && el.getAttribute('aria-hidden') === 'true') return false;
      if (typeof el.closest === 'function' && el.closest('[hidden], [aria-hidden="true"]')) return false;
      if (typeof el.getClientRects === 'function' && el.getClientRects().length === 0) return false;
      if (typeof window.getComputedStyle === 'function') {
        try {
          const st = window.getComputedStyle(el);
          if (st && (st.display === 'none' || st.visibility === 'hidden')) return false;
        } catch {}
      }
      return true;
    }

    function queryVisibleAll(selector, root) {
      const scope = root || document;
      if (typeof scope.querySelectorAll === 'function') {
        return Array.from(scope.querySelectorAll(selector)).filter((el) => isVisibleEl(el));
      }
      if (typeof scope.querySelector === 'function') {
        const single = scope.querySelector(selector);
        return single && isVisibleEl(single) ? [single] : [];
      }
      return [];
    }

    function findVisibleEl(selector, root) {
      const scope = root || document;
      if (typeof scope.querySelectorAll === 'function') {
        const nodes = scope.querySelectorAll(selector);
        for (let i = 0; i < nodes.length; i++) {
          if (isVisibleEl(nodes[i])) return nodes[i];
        }
        return null;
      }
      if (typeof scope.querySelector === 'function') {
        const single = scope.querySelector(selector);
        return single && isVisibleEl(single) ? single : null;
      }
      return null;
    }

    const SIDECAR_BOX_SELECTOR = '[data-testid*="side-question" i], [data-testid*="sidecar" i], [data-testid*="subagent-tab" i]';

    function extractUrlConvId() {
      const locPath = (window.location && window.location.pathname) ? String(window.location.pathname) : '';
      const locHash = (window.location && window.location.hash) ? String(window.location.hash) : '';
      const urlMatch = (`${locPath} ${locHash}`).match(/\/c\/([0-9a-f-]{8,})/i);
      return urlMatch ? urlMatch[1].toLowerCase() : '';
    }

    function normalizeCascadeIdAttr(el) {
      if (!el || typeof el.getAttribute !== 'function') return '';
      const raw = (el.getAttribute('data-cascade-id') || '').trim().toLowerCase();
      if (!raw || raw === 'conversation') return '';
      return /^[0-9a-f-]{8,}$/i.test(raw) ? raw : '';
    }

    function getEffectiveMainConvId() {
      const raw = (hud.activeConvId && hud.activeConvId !== '__init__')
        ? hud.activeConvId
        : detectActiveConvId();
      return String(raw || '').trim().toLowerCase();
    }

    const MIN_VISIBLE_PANE_PX = 40;
    const MAX_VISIBLE_CONV_IDS = 16;

    function extractCascadeIdFromViewNode(viewEl) {
      const selfId = normalizeCascadeIdAttr(viewEl);
      if (selfId) return selfId;
      if (typeof viewEl.closest === 'function') {
        const ancCas = viewEl.closest('[data-cascade-id]');
        const ancId = ancCas ? normalizeCascadeIdAttr(ancCas) : '';
        if (ancId) return ancId;
      }
      if (typeof viewEl.querySelectorAll === 'function') {
        const innerList = viewEl.querySelectorAll('[data-cascade-id]');
        for (let i = 0; i < innerList.length; i++) {
          const node = innerList[i];
          if (typeof node.closest === 'function') {
            const ownerView = node.closest('[data-testid="conversation-view"]');
            if (ownerView && ownerView !== viewEl) continue;
          }
          const innerId = normalizeCascadeIdAttr(node);
          if (innerId) return innerId;
        }
      }
      return '';
    }

    function collectVisibleConvIds(explicitMainCid) {
      if (document.hidden) return [];
      const out = new Set();
      const mainCid = String(
        explicitMainCid !== undefined ? explicitMainCid : getEffectiveMainConvId()
      ).trim().toLowerCase();
      if (mainCid && /^[0-9a-f-]{8,}$/i.test(mainCid)) {
        out.add(mainCid);
      }
      const views = queryVisibleAll('[data-testid="conversation-view"]');
      for (let i = 0; i < views.length; i++) {
        if (out.size >= MAX_VISIBLE_CONV_IDS) break;
        const v = views[i];
        if (typeof v.getBoundingClientRect === 'function') {
          const rect = v.getBoundingClientRect();
          if (rect.width < MIN_VISIBLE_PANE_PX || rect.height < MIN_VISIBLE_PANE_PX) continue;
        }
        const cid = extractCascadeIdFromViewNode(v);
        if (cid) out.add(cid);
      }
      return Array.from(out);
    }

    function isKnownBgOrSideConvId(cid, mainCid) {
      const normCid = String(cid || '').trim().toLowerCase();
      const normMain = String(mainCid || '').trim().toLowerCase();
      if (!normCid || normCid === normMain) return false;
      if (!Array.isArray(hud.bgItems)) return false;
      return hud.bgItems.some((x) => x && String(x.convId || '').trim().toLowerCase() === normCid);
    }

    function isKnownSidecarConvId(cid) {
      const normCid = String(cid || '').trim().toLowerCase();
      if (!normCid || !Array.isArray(hud.bgItems)) return false;
      return hud.bgItems.some(
        (x) => x && String(x.convId || '').trim().toLowerCase() === normCid && (x.isSide === true || x.state === 'side_working')
      );
    }

    function isNodeOwnedByMainView(el, activeView, mainCid) {
      if (!el || !activeView || !activeView.contains(el)) return false;
      if (typeof el.closest === 'function') {
        const nearView = el.closest('[data-testid="conversation-view"]');
        if (nearView && nearView !== activeView && !nearView.contains(activeView)) return false;
        const nearCas = el.closest('[data-cascade-id]');
        if (nearCas) {
          const casId = normalizeCascadeIdAttr(nearCas);
          if (casId && mainCid && casId !== mainCid) return false;
        }
        const sideBox = el.closest(SIDECAR_BOX_SELECTOR);
        if (sideBox && !sideBox.contains(activeView)) return false;
      }
      return true;
    }

    function findMainViewEl(selector, scopeEl, activeViewOrCid, maybeMainCid) {
      if (!scopeEl || typeof scopeEl.querySelectorAll !== 'function') return null;
      const hasExplicitView = activeViewOrCid && typeof activeViewOrCid === 'object';
      const activeView = hasExplicitView ? activeViewOrCid : scopeEl;
      const mainCid = hasExplicitView ? String(maybeMainCid || '') : String(activeViewOrCid || '');
      if (!activeView) return null;
      const nodes = scopeEl.querySelectorAll(selector);
      for (let i = 0; i < nodes.length; i++) {
        const node = nodes[i];
        if (isVisibleEl(node) && isNodeOwnedByMainView(node, activeView, mainCid)) {
          return node;
        }
      }
      return null;
    }

    function queryMainViewAll(selector, scopeEl, activeViewOrCid, maybeMainCid) {
      if (!scopeEl || typeof scopeEl.querySelectorAll !== 'function') return [];
      const hasExplicitView = activeViewOrCid && typeof activeViewOrCid === 'object';
      const activeView = hasExplicitView ? activeViewOrCid : scopeEl;
      const mainCid = hasExplicitView ? String(maybeMainCid || '') : String(activeViewOrCid || '');
      if (!activeView) return [];
      const nodes = scopeEl.querySelectorAll(selector);
      const out = [];
      for (let i = 0; i < nodes.length; i++) {
        const node = nodes[i];
        if (isVisibleEl(node) && isNodeOwnedByMainView(node, activeView, mainCid)) {
          out.push(node);
        }
      }
      return out;
    }

    function getActiveConversationView(targetConvId = extractUrlConvId()) {
      const visibleViews = queryVisibleAll('[data-testid="conversation-view"]');
      const normTarget = String(targetConvId || '').trim().toLowerCase();
      if (normTarget) {
        const exactView = visibleViews.find((v) => normalizeCascadeIdAttr(v) === normTarget);
        if (exactView) return exactView;
        const cascadeNodes = queryVisibleAll('[data-cascade-id]');
        const exactCas = cascadeNodes.find((v) => normalizeCascadeIdAttr(v) === normTarget);
        if (exactCas) return exactCas;
        const placeholderView = visibleViews.find((v) => {
          if (normalizeCascadeIdAttr(v) !== '') return false;
          if (typeof v.closest === 'function') {
            if (v.closest(SIDECAR_BOX_SELECTOR)) return false;
            const ancCas = v.closest('[data-cascade-id]');
            const ancCid = ancCas ? normalizeCascadeIdAttr(ancCas) : '';
            if (ancCid && ancCid !== normTarget) return false;
          }
          return true;
        });
        return placeholderView || null;
      }

      if (visibleViews.length === 0) return null;
      const curActive = (hud.activeConvId && hud.activeConvId !== '__init__')
        ? String(hud.activeConvId).trim().toLowerCase()
        : '';
      if (curActive) {
        const matchedActive = visibleViews.find((v) => normalizeCascadeIdAttr(v) === curActive);
        if (matchedActive) return matchedActive;
      }
      const nonSidecarViews = visibleViews.filter((v) => {
        if (typeof v.closest === 'function' && v.closest(SIDECAR_BOX_SELECTOR)) return false;
        const cid = normalizeCascadeIdAttr(v);
        if (cid && isKnownSidecarConvId(cid)) return false;
        return true;
      });
      const candidates = nonSidecarViews.filter((v) => !isKnownBgOrSideConvId(normalizeCascadeIdAttr(v), ''));
      return candidates[0] || nonSidecarViews[0] || null;
    }

    function detectActiveConvId() {
      const locPath = (window.location && window.location.pathname) ? String(window.location.pathname) : '';
      const urlConvId = extractUrlConvId();
      const docTitle = typeof document.title === 'string' ? document.title.trim() : '';
      const visibleViews = queryVisibleAll('[data-testid="conversation-view"]');
      const activeView = getActiveConversationView(urlConvId);

      if (activeView) {
        const attr = (activeView.getAttribute('data-cascade-id') || '').trim();
        if (!attr || attr === 'conversation') return '';
        if (/^[0-9a-f-]{8,}$/i.test(attr)) {
          const domId = attr.toLowerCase();
          if (!urlConvId && locPath) {
            const hasViewMsg = Boolean(findVisibleEl('[data-testid="user-input-step"], [data-testid="planner-response-text"]', activeView));
            if (!hasViewMsg && (!docTitle || docTitle === 'Antigravity')) {
              return '';
            }
          }
          return domId;
        }
      }

      const hasAnyVisibleMsg = Boolean(findVisibleEl('[data-testid="user-input-step"], [data-testid="planner-response-text"]'));
      const isMainCandidateInput = (el) => {
        if (!el || typeof el.closest !== 'function') return false;
        if (el.closest(SIDECAR_BOX_SELECTOR)) return false;
        const anc = el.closest('[data-cascade-id]');
        const cid = anc ? normalizeCascadeIdAttr(anc) : '';
        if (cid && isKnownSidecarConvId(cid)) return false;
        return true;
      };
      const visInputs = queryVisibleAll('[data-testid="agent-input-box"]');
      let inputBox = visInputs.find(isMainCandidateInput) || null;
      if (!inputBox) {
        const allInputs = document.querySelectorAll('[data-testid="agent-input-box"]');
        for (let i = 0; i < allInputs.length; i++) {
          if (isMainCandidateInput(allInputs[i])) {
            inputBox = allInputs[i];
            break;
          }
        }
      }
      const ancestor = inputBox && typeof inputBox.closest === 'function' ? inputBox.closest('[data-cascade-id]') : null;
      if (ancestor && isVisibleEl(ancestor)) {
        const a = (ancestor.getAttribute('data-cascade-id') || '').trim();
        if (!a || a === 'conversation') {
          if (!urlConvId) return '';
        } else if (/^[0-9a-f-]{8,}$/i.test(a)) {
          const normA = a.toLowerCase();
          if (!urlConvId || normA === urlConvId) {
            if (!urlConvId && locPath && !hasAnyVisibleMsg && (!docTitle || docTitle === 'Antigravity')) {
              return '';
            }
            return normA;
          }
        }
      }

      if (visibleViews.length === 0 && !hasAnyVisibleMsg && (!docTitle || docTitle === 'Antigravity')) {
        return '';
      }

      return urlConvId;
    }

    function detectDomBusy() {
      try {
        if (!hud.convSwitchSettled) return false;
        const mainCid = getEffectiveMainConvId();
        if (!mainCid) return false;
        const activeView = getActiveConversationView(extractUrlConvId() || mainCid);
        if (!activeView) return false;
        return Boolean(findMainViewEl('[data-tooltip-id="input-send-button-cancel-tooltip"]', activeView, mainCid));
      } catch {
        return false;
      }
    }

    function injectStyles() {
      if (document.getElementById(IDS.style)) return;
      const st = document.createElement('style');
      st.id = IDS.style;
      st.textContent = CSS;
      (document.head || document.documentElement).appendChild(st);
    }

    // ---- HUD State ----
    const DEEP_CTX_THRESHOLD_PCT = 50;
    const DEEP_WORK_THRESHOLD_MS = 5 * 60 * 1000;
    const TURN_END_DEBOUNCE_MS = 400;
    const ASK_CONFIRM_MS = 250;
    const STAR_SIZE_RATIOS = {
      sm: 0.14,
      md: 0.20,
      lg: 0.26,
      xl: 0.32
    };
    const BG_STAR_PRIORITY = ['error', 'interrupt', 'working', 'side_working', 'done'];
    const MINIMIZED_STAR_SIZE = 28;
    const MINIMIZED_STAR_TITLE = 'Gemini-tan 静默待机中（左键连戳 3 下唤醒）';

    const BUBBLE_PALETTE_LIST = [
      {
        key: 'auto',
        label: '自动',
        swatch: 'linear-gradient(135deg, #FFFCF0 50%, #E6ECF5 50%)',
        hint: '随宿主亮暗主题自动切换：亮色使用「Flexoki标准白」，暗色使用「冷白」'
      },
      {
        key: 'pure_white',
        label: '纯白',
        swatch: '#FFFFFF',
        hint: '正宗不透底纯白（#FFFFFF），纸墨反差最锐利，适合亮色环境'
      },
      {
        key: 'classic',
        label: '经典白',
        swatch: '#F5F6F8',
        hint: 'v0.7 ~ v0.10 经典白色（#FFFFFF 叠 4% 微透底，暗色下呈 #F6F6F7 浅灰白）'
      },
      {
        key: 'flexoki_std',
        label: 'Flexoki标准白',
        swatch: '#FFFCF0',
        hint: 'Flexoki 配色方案屏幕护眼标准纸白（#FFFCF0），滤除冷白刺眼蓝峰，温润通透'
      },
      {
        key: 'flexoki_eye',
        label: 'Flexoki护眼白',
        swatch: '#F2F0E5',
        hint: 'Flexoki 配色方案 Base-50 暖羊皮白（#F2F0E5），电纸书级柔和纸感，久看不累'
      },
      {
        key: 'cool_white',
        label: '冷白',
        swatch: '#E6ECF5',
        hint: '融入淡靛蓝调抑制纯白眩光（#E6ECF5），保留清爽漫画感，暗黑模式推荐'
      },
      {
        key: 'night_gray',
        label: '夜间灰',
        swatch: '#D6DFEC',
        hint: '较冷白更暗的低刺激度灰纸底（#D6DFEC），深夜暗黑环境深度护眼推荐'
      }
    ];
    const BUBBLE_PALETTE_KEYS = BUBBLE_PALETTE_LIST.map((it) => it.key);
    const BUBBLE_PALETTE_HINTS = Object.fromEntries(BUBBLE_PALETTE_LIST.map((it) => [it.key, it.hint]));

    const hud = {
      pluginVersion: '0.10.15-rc.1+0102',
      prefs: {
        prefsVersion: 2,
        enabled: true,
        minimized: false,
        showStatsBar: true,
        size: 112,
        bubbleScale: 1,
        bubbleFlipHint: true,
        bubblePalette: 'auto',
        bgStarEnabled: true,
        bgStarSize: 'lg',
        opacity: 1,
        idleRotateSec: 30,
        thinkRotateSec: 8,
        idleBubbleAutoPop: true,
        idleBubbleAlwaysAutoPop: false,
        bubblePaceShow: false,
        bubblePace5h: true,
        bubblePaceWeek: true,
        weekPaceMode: 'balanced',
        soundMaster: true,
        volume: 0.8,
        soundInteract: true,
        soundStart: true,
        soundFgDone: true,
        soundFgAsk: true,
        soundFgError: true,
        soundBgDone: true,
        soundBgInterrupt: true,
        soundBgError: true,
        bgPushEnabled: true,
        turnCostBubble: true,
        turnCostColor: true,
        turnCostFullRange: false,
        turnCost5h: [10, 20],
        turnCostWeek: [3, 8],
        thinkingBubble: true,
        thinkingBubbleAutoPop: true,
        contextPollMs: 400,
        turnQuotaMode: 'standard',
        thinkingQuotaMode: 'off',
        cloudQuotaDetect: true,
        cloudQuotaStar: true,
        cloudQuotaReset: true,
        cloudQuotaPokeClear: true,
        debugRpcAudit: true,
        autoAvoidRightSidebar: false,
        scheduleMode: 'workday',
        userName: '',
        userBirthday: '02-23',
        anchor: { v: 2, hAnchor: 'right', hDist: 0, vAnchor: 'bottom', vDist: 0 },
        patCount: 0
      },
      frames: {},
      preloadedImgs: [],
      dialogues: null,
      dialogueTaboo: Object.create(null),
      activeConvId: '__init__',
      convSwitchSettled: false,
      refreshSeq: 0,
      state: null,
      quotaFetchSettled: false,
      bgItems: [],
      cloudStarState: '',
      lastConsumedBgEventSeq: -1,
      reportCount: 0,
      reportsRev: 0,
      loadedReportsRev: -1,
      cachedReports: [],
      runtimeNotices: [],
      prefsCorrupted: false,
      pollTimer: null,
      pollIntervalMs: 400,
      thinkingQuotaTimer: null,
      localCountdownTimer: null,
      lastWindowBlurAt: 0,
      isChargingRefresh: false,
      cardRenderDeferred: false,
      refreshHoldTimer: null,
      refreshFlashTimer: null,
      refreshFlashKind: '',
      refreshFlashText: '',
      suppressNextRefreshClick: false,
      patResetShowTimer: null,
      patResetDoneTimer: null,
      isChargingPatReset: false,
      // Pet runtime & state machine
      composing: false,
      bubbleStage: 0, // 0 = closed, 1 = quota & front line, 2 = flipped followup line, 3 = turn-end report, 4 = thinking/ask busy
      stage1Pair: null, // { frontTpl: string, backTpl: string, tag: 'normal' | 'memorial' | 'alert', bgCount: number } | null
      stage2IdleTicks: 0,
      stage2FallbackTimer: null,
      idleBubbleDismissed: false,
      idleAutoPopTimer: null,
      doneSilentClearTimer: null,
      scheduleDirtyForStage1: false,
      settingsTab: 'basic', // 'basic' | 'feature' | 'style' | 'sound' | 'advanced'
      rawUserNameInput: '',
      lastNonZeroIdleSec: 30,
      lastNonZeroThinkSec: 8,
      stage3DoneSpec: null, // { terminalState: string, isDeep: boolean } | null
      stage3Flipped: false,
      stage3DoneLine: '',
      stage4BaseMode: '', // '' | 'think_light' | 'think_deep' | 'ask'
      stage4LastBaseMode: '',
      stage4PokeHold: false,
      stage4PokeHoldUntil: 0,
      stage4PokeHoldTimer: null,
      stage4TurnEvaluated: false,
      stage4HadPreTurnBubble: false,
      stage4Tpl: '',
      stage4WorkStr: '0秒',
      panelMode: '', // '' | 'card' | 'history' | 'settings'
      pokeUntil: 0,
      pokeTimer: null,
      easterUntil: 0,
      easterTimer: null,
      pokeCombo: 0,
      lastPokeAt: 0,
      turnPhase: 'idle', // 'idle' | 'active' | 'ending'
      thinkEdgeSeeded: false,
      newBlankConvTransition: false,
      justSeededExistingActive: false,
      lastConsumedUserNode: null,
      consumedUserNodes: new WeakSet(),
      idleReanchorCandidate: null,
      settleSeq: 0,
      lastStartSoundAt: 0,
      lastDualDragEndAt: 0,
      wasWaiting: false,
      waitSinceMs: 0,
      waitEdgeSeeded: false,
      lastAskSoundAt: 0,
      hiddenTurnMuted: false,
      turnWorkAccumMs: 0,
      turnWorkLastTickMs: 0,
      turnEndDebounceTimer: null,
      doneState: '', // '' | 'done_light' | 'done_deep'
      doneSeq: 0,
      turnSummary: null,
      curPose: 'idle',
      curFrameSrc: '',
      rotateTimer: null,
      patSaveTimer: null,
      assetsDeferred: false,
      wakingUp: false,
      unmounted: false,
      confirmSessionMute: false,
      rightSidebarAvoidActive: false,
      rightSidebarManualStay: false,
      avoidAnimUntil: 0
    };

    let shellAbort = null;
    let activeAbort = null;
    let bodyMutationObs = null;
    let themeMutationObs = null;
    let resizeDebounceTimer = null;
    let navSyncTimers = [];
    let boundOnStatePush = null;
    let boundOnPrefsSync = null;
    let boundOnSessionMute = null;

    function invokeIpcWithTimeout(channel, payload, timeoutMs = 6000) {
      let timer = null;
      const timeoutPromise = new Promise((resolve) => {
        timer = setTimeout(() => {
          timer = null;
          resolve({ ok: false, timedOut: true });
        }, timeoutMs);
      });
      const invokePromise = (payload === undefined
        ? ipcRenderer.invoke(channel)
        : ipcRenderer.invoke(channel, payload)
      ).catch(() => ({ ok: false, ipcError: true }));
      return Promise.race([invokePromise, timeoutPromise]).finally(() => {
        if (timer !== null) {
          clearTimeout(timer);
          timer = null;
        }
      });
    }

    function isMinimizedMode() {
      return Boolean(hud.prefs && hud.prefs.minimized === true);
    }

    function getEffectiveWidgetSize() {
      if (isMinimizedMode()) return MINIMIZED_STAR_SIZE;
      return Math.max(64, Math.min(200, Number(hud.prefs.size) || 112));
    }

    // ---- Web Audio Engine (Zero-Dependency Procedural Float32Array Synthesizer + IME guard + Idle Suspend) ----
    const AUDIO_IDLE_MS = 60000;
    const RELEASE_LEAD_MS = 28;

    const GEMINITAN_SOUND_SLOTS = [
      'poke_press',
      'poke_release',
      'easter',
      'turn_start',
      'bg_start',
      'turn_done',
      'bg_done',
      'ask',
      'bg_interrupt',
      'turn_error',
      'bg_error'
    ];

    // v4 Celesta/Music-Box (crystal) + Tactile dual-mode motif layers
    const MOTIF_LAYERS = {
      // a & b. 戳一戳与回弹（tactile 分支，保持原样）
      poke_press: [
        { mode: 'tactile', t: 0, d: 56, freq: 523.25, bendSt: -3.5, bendMode: 'attack', harmonics: [1.0, 0.42, 0.12], lpf: 2400, a: 0.08, r: 2.2, amp: 1.0 },
        { mode: 'tactile', t: 0, d: 28, freq: 220.00, bendSt: 4.0,  bendMode: 'attack', harmonics: [1.0, 0.20],       lpf: 950,  a: 0.06, r: 2.8, amp: 0.45 }
      ],
      poke_release: [
        { mode: 'tactile', t: 0,  d: 135, freq: 783.99,  bendSt: -4.8, bendMode: 'up', harmonics: [1.0, 0.48, 0.16, 0.05], lpf: 3800, a: 0.08, r: 2.0, amp: 1.0 },
        { mode: 'tactile', t: 20, d: 118, freq: 1567.98, bendSt: -2.0, bendMode: 'up', harmonics: [1.0, 0.25],             lpf: 4800, a: 0.10, r: 2.4, amp: 0.32 }
      ],
      // c. 3连戳彩蛋 v4 (G5 -> B5 -> D6 -> E6 -> G6)
      easter: [
        { mode: 'crystal', t: 0,   d: 260, freq: 783.99,  decay: 7.5, tine: 0.35, lpf: 6500, amp: 0.75 },
        { mode: 'crystal', t: 70,  d: 260, freq: 987.77,  decay: 7.5, tine: 0.35, lpf: 6800, amp: 0.82 },
        { mode: 'crystal', t: 140, d: 280, freq: 1174.66, decay: 7.0, tine: 0.38, lpf: 7200, amp: 0.88 },
        { mode: 'crystal', t: 210, d: 300, freq: 1318.51, decay: 6.5, tine: 0.40, lpf: 7500, amp: 0.94 },
        { mode: 'crystal', t: 285, d: 380, freq: 1567.98, decay: 5.2, tine: 0.45, lpf: 8000, amp: 1.00 }
      ],
      // j & k. 思考开始 / 发送 & 异步/旁路启动 v4 (A5 轻底座 + E6 清脆主音, ~226ms)
      start_motif: [
        { mode: 'crystal', t: 0,  d: 95,  freq: 880.00,  decay: 9.5, tine: 0.18, lpf: 4200, amp: 0.26 },
        { mode: 'crystal', t: 10, d: 208, freq: 1318.51, decay: 8.2, tine: 0.34, lpf: 6200, amp: 1.00 }
      ],
      // d & e. 完成任务 v4 (A5 -> B5 -> D6 -> F#6)
      done_motif: [
        { mode: 'crystal', t: 0,   d: 240, freq: 880.00,  decay: 7.5, tine: 0.32, lpf: 6200, amp: 0.78 },
        { mode: 'crystal', t: 82,  d: 240, freq: 987.77,  decay: 7.5, tine: 0.34, lpf: 6500, amp: 0.84 },
        { mode: 'crystal', t: 164, d: 260, freq: 1174.66, decay: 6.8, tine: 0.36, lpf: 7000, amp: 0.90 },
        { mode: 'crystal', t: 255, d: 360, freq: 1479.98, decay: 5.4, tine: 0.42, lpf: 7600, amp: 1.00 }
      ],
      // f & g. 提问/权限卡住 v4 (A5 -> E5 -> C6)
      ask_motif: [
        { mode: 'crystal', t: 0,   d: 220, freq: 880.00,  decay: 7.2, tine: 0.35, lpf: 6000, amp: 0.86 },
        { mode: 'crystal', t: 105, d: 220, freq: 659.25,  decay: 7.2, tine: 0.30, lpf: 5400, amp: 0.80 },
        { mode: 'crystal', t: 220, d: 320, freq: 1046.50, decay: 5.5, tine: 0.40, lpf: 6800, amp: 1.00, bendSt: -0.6 }
      ],
      // h & i. 异常结束 v4 (D5 -> Bb4 -> G4)
      error_motif: [
        { mode: 'crystal', t: 0,   d: 210, freq: 587.33,  decay: 7.0, tine: 0.15, lpf: 2600, amp: 0.85, bendSt: 0.4 },
        { mode: 'crystal', t: 120, d: 210, freq: 466.16,  decay: 6.8, tine: 0.12, lpf: 2200, amp: 0.90, bendSt: -0.5 },
        { mode: 'crystal', t: 245, d: 340, freq: 392.00,  decay: 5.2, tine: 0.10, lpf: 1800, amp: 1.00, bendSt: -1.8 }
      ]
    };

    // Sound palette presets from workspace/geminitan_sound_presets_2026-12-07.json (agy-geminitan-sound-palette-v1)
    const DEFAULT_SOUND_PRESETS = {
      poke_press: {
        label: 'a. 戳一戳 · 按下 (兼音量试音)',
        motif: 'poke_press',
        targetRms: 0.23,
        macros: { pitchScale: 1.00, timeScale: 1.00, bendScale: 1.00, brightScale: 1.00, roomMix: 0.00, gain: 1.00 }
      },
      poke_release: {
        label: 'b. 戳一戳 · 松开',
        motif: 'poke_release',
        targetRms: 0.19,
        macros: { pitchScale: 1.00, timeScale: 1.00, bendScale: 1.00, brightScale: 1.00, roomMix: 0.06, gain: 1.00 }
      },
      easter: {
        label: 'c. 3连戳彩蛋',
        motif: 'easter',
        targetRms: 0.17,
        macros: { pitchScale: 1.50, timeScale: 1.00, bendScale: 1.00, brightScale: 1.00, roomMix: 0.16, gain: 1.00 }
      },
      turn_start: {
        label: 'j. 思考开始 / 发送 (当前前台)',
        motif: 'start_motif',
        targetRms: 0.16,
        macros: { pitchScale: 1.00, timeScale: 1.00, bendScale: 1.00, brightScale: 1.00, roomMix: 0.08, gain: 0.76 }
      },
      bg_start: {
        label: 'k. 思考开始 / btw旁路 (隔壁后台)',
        motif: 'start_motif',
        syncWith: 'turn_start',
        targetRms: 0.16,
        macros: { pitchScale: 0.89, timeScale: 1.04, bendScale: 0.90, brightScale: 0.56, roomMix: 0.50, gain: 0.52 }
      },
      turn_done: {
        label: 'd. 完成任务 (当前前台)',
        motif: 'done_motif',
        targetRms: 0.18,
        macros: { pitchScale: 1.50, timeScale: 1.00, bendScale: 1.00, brightScale: 1.00, roomMix: 0.10, gain: 1.00 }
      },
      bg_done: {
        label: 'e. 完成任务 (隔壁后台)',
        motif: 'done_motif',
        syncWith: 'turn_done',
        targetRms: 0.18,
        macros: { pitchScale: 1.34, timeScale: 1.04, bendScale: 0.90, brightScale: 0.56, roomMix: 0.78, gain: 0.68 }
      },
      ask: {
        label: 'f. 提问 / 审批卡住 (当前前台)',
        motif: 'ask_motif',
        targetRms: 0.19,
        macros: { pitchScale: 1.00, timeScale: 1.00, bendScale: 1.00, brightScale: 1.00, roomMix: 0.08, gain: 1.00 }
      },
      bg_interrupt: {
        label: 'g. 提问 / 审批卡住 (隔壁后台)',
        motif: 'ask_motif',
        syncWith: 'ask',
        targetRms: 0.19,
        macros: { pitchScale: 0.89, timeScale: 1.04, bendScale: 0.90, brightScale: 0.56, roomMix: 0.78, gain: 0.68 }
      },
      turn_error: {
        label: 'h. 异常结束 (当前前台)',
        motif: 'error_motif',
        targetRms: 0.19,
        macros: { pitchScale: 1.00, timeScale: 1.00, bendScale: 1.00, brightScale: 1.00, roomMix: 0.10, gain: 1.00 }
      },
      bg_error: {
        label: 'i. 异常结束 (隔壁后台)',
        motif: 'error_motif',
        syncWith: 'turn_error',
        targetRms: 0.19,
        macros: { pitchScale: 0.89, timeScale: 1.04, bendScale: 0.90, brightScale: 0.54, roomMix: 0.78, gain: 0.68 }
      }
    };

    function applyBiquadLPF(samples, sampleRate, cutoffHz) {
      const fc = Math.max(80, Math.min(sampleRate * 0.44, cutoffHz));
      const w0 = (2 * Math.PI * fc) / sampleRate;
      const cosW0 = Math.cos(w0);
      const alpha = Math.sin(w0) / (2 * 0.7071);

      const b0 = (1 - cosW0) / 2;
      const b1 = 1 - cosW0;
      const b2 = (1 - cosW0) / 2;
      const a0 = 1 + alpha;
      const a1 = -2 * cosW0;
      const a2 = 1 - alpha;

      const nb0 = b0 / a0, nb1 = b1 / a0, nb2 = b2 / a0;
      const na1 = a1 / a0, na2 = a2 / a0;

      let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
      for (let i = 0; i < samples.length; i++) {
        const x0 = samples[i];
        const y0 = nb0 * x0 + nb1 * x1 + nb2 * x2 - na1 * y1 - na2 * y2;
        x2 = x1; x1 = x0;
        y2 = y1; y1 = y0;
        samples[i] = y0;
      }
    }

    function applyNextDoorRoom(samples, sampleRate, roomMix) {
      if (roomMix <= 0.01) return samples;
      const mix = Math.min(1.0, Math.max(0, roomMix));

      const combDelays = [
        Math.round(sampleRate * 0.0173),
        Math.round(sampleRate * 0.0247),
        Math.round(sampleRate * 0.0331)
      ];
      const combGains = [0.46, 0.42, 0.38];
      const combBuffers = combDelays.map((len) => new Float32Array(len));
      const combIdx = [0, 0, 0];
      const combLpState = [0, 0, 0];

      const apLen = Math.round(sampleRate * 0.0061);
      const apBuf = new Float32Array(apLen);
      let apIdx = 0;

      const out = new Float32Array(samples.length);
      const dryGain = 1.0 - mix * 0.42;
      const wetGain = mix * 0.65;
      const damping = 0.45;

      for (let i = 0; i < samples.length; i++) {
        const x = samples[i];
        let wet = 0;

        for (let c = 0; c < 3; c++) {
          const idx = combIdx[c];
          const delayed = combBuffers[c][idx];
          combLpState[c] = delayed * (1 - damping) + combLpState[c] * damping;
          combBuffers[c][idx] = x + combLpState[c] * combGains[c];
          combIdx[c] = (idx + 1) % combDelays[c];
          wet += delayed;
        }
        wet *= 0.33;

        const apDelayed = apBuf[apIdx];
        const apIn = wet + apDelayed * 0.5;
        apBuf[apIdx] = apIn;
        apIdx = (apIdx + 1) % apLen;
        const diffusedWet = apDelayed - apIn * 0.5;

        out[i] = x * dryGain + diffusedWet * wetGain;
      }

      const wallCutoff = 7500 * Math.pow(0.18, mix * 0.85);
      applyBiquadLPF(out, sampleRate, wallCutoff);
      return out;
    }

    function synthesizeSlotSamples(slotId, customPresets = null, sampleRate = 44100) {
      const table = customPresets || DEFAULT_SOUND_PRESETS;
      const preset = table[slotId] || DEFAULT_SOUND_PRESETS[slotId];
      const layers = MOTIF_LAYERS[preset.motif];
      const m = Object.assign(
        { pitchScale: 1, timeScale: 1, bendScale: 1, brightScale: 1, roomMix: 0, gain: 1 },
        preset.macros
      );

      let maxEndMs = 0;
      for (const l of layers) {
        const end = (l.t + l.d) * m.timeScale;
        if (end > maxEndMs) maxEndMs = end;
      }
      const reverbTailMs = m.roomMix > 0.05 ? Math.round(150 * m.roomMix) : 8;
      const totalMs = maxEndMs + reverbTailMs;
      const totalSamples = Math.max(64, Math.ceil((totalMs / 1000) * sampleRate));
      let mixBuf = new Float32Array(totalSamples);

      const isTactileSlot = layers[0] && layers[0].mode === 'tactile';

      for (const l of layers) {
        const startSample = Math.floor(((l.t * m.timeScale) / 1000) * sampleRate);
        const durSamples = Math.max(16, Math.floor(((l.d * m.timeScale) / 1000) * sampleRate));
        const layerBuf = new Float32Array(durSamples);
        const baseFreq = l.freq * m.pitchScale;

        if (l.mode === 'tactile') {
          // poke_press / poke_release Q弹触感渲染分支
          const bendSemitones = (l.bendSt || 0) * m.bendScale;
          const attackRatio = Math.min(0.45, (l.a || 0.07) * (1 + m.roomMix * 0.7));
          const attackSamples = Math.max(8, Math.floor(durSamples * attackRatio));
          const releaseExp = l.r || 2.0;
          const harmonics = l.harmonics || [1.0];
          let phase = 0;

          for (let i = 0; i < durSamples; i++) {
            const progress = i / durSamples;
            let bendEnv = 0;
            if (l.bendMode === 'attack') {
              bendEnv = Math.exp(-progress * 11);
            } else if (l.bendMode === 'up') {
              bendEnv = Math.pow(1 - progress, 1.8);
            } else if (l.bendMode === 'down') {
              bendEnv = Math.pow(progress, 1.35);
            }

            const instFreq = baseFreq * Math.pow(2, (bendSemitones * bendEnv) / 12);
            phase += (2 * Math.PI * instFreq) / sampleRate;

            let sampleVal = 0;
            for (let hIdx = 0; hIdx < harmonics.length; hIdx++) {
              const hOrder = hIdx + 1;
              if (instFreq * hOrder >= sampleRate * 0.45) break;
              sampleVal += Math.sin(phase * hOrder) * harmonics[hIdx] * Math.exp(-progress * hIdx * 1.6);
            }

            const env = i < attackSamples
              ? 0.5 * (1 - Math.cos((Math.PI * i) / attackSamples))
              : Math.pow(1 - (i - attackSamples) / Math.max(1, durSamples - attackSamples), releaseExp);

            layerBuf[i] = sampleVal * env * (l.amp ?? 1.0);
          }
          applyBiquadLPF(layerBuf, sampleRate, (l.lpf || 3200) * m.brightScale);
        } else {
          // v4 八音盒 / 水晶钢片琴 (Celesta / Music-Box) 物理拨弦渲染分支
          const attackSamples = Math.max(6, Math.floor(sampleRate * (0.0018 + m.roomMix * 0.004)));
          const decayRate = l.decay || 6.5;
          const tineStrength = (l.tine ?? 0.35) * m.brightScale;
          const bendSemitones = (l.bendSt || 0) * m.bendScale;

          let phase1 = 0;
          let phaseShimmer = 0.4;

          for (let i = 0; i < durSamples; i++) {
            const progress = i / durSamples;
            const bendEnv = bendSemitones < 0 && l.freq > 700
              ? Math.pow(1 - progress, 2.2)
              : Math.pow(progress, 1.4);
            const instFreq = bendSemitones !== 0
              ? baseFreq * Math.pow(2, (bendSemitones * bendEnv) / 12)
              : baseFreq;

            phase1 += (2 * Math.PI * instFreq) / sampleRate;
            phaseShimmer += (2 * Math.PI * (instFreq + 2.4)) / sampleRate;

            let tone = Math.sin(phase1) * 0.78 + Math.sin(phaseShimmer) * 0.22;
            if (instFreq * 2 < sampleRate * 0.44) {
              tone += Math.sin(phase1 * 2) * 0.24 * Math.exp(-progress * 9.0);
            }

            if (tineStrength > 0.01 && instFreq * 3 < sampleRate * 0.44) {
              const tineEnv = Math.exp(-progress * 38.0);
              tone += Math.sin(phase1 * 3 + 0.5) * (0.38 * tineStrength) * tineEnv;
              if (instFreq * 4.2 < sampleRate * 0.44) {
                tone += Math.sin(phase1 * 4.2) * (0.20 * tineStrength) * Math.exp(-progress * 55.0);
              }
            }

            const attackEnv = i < attackSamples
              ? 0.5 * (1 - Math.cos((Math.PI * i) / attackSamples))
              : 1.0;
            const expDecay = Math.exp(-progress * decayRate) * (1 - Math.pow(progress, 3.5));

            layerBuf[i] = tone * attackEnv * expDecay * (l.amp ?? 1.0);
          }
          applyBiquadLPF(layerBuf, sampleRate, (l.lpf || 6000) * m.brightScale);
        }

        for (let i = 0; i < durSamples && startSample + i < totalSamples; i++) {
          mixBuf[startSample + i] += layerBuf[i];
        }
      }

      if (m.roomMix > 0.01) {
        mixBuf = applyNextDoorRoom(mixBuf, sampleRate, m.roomMix);
      }

      if (isTactileSlot) {
        let sumSq = 0;
        let activeCount = 0;
        for (let i = 0; i < mixBuf.length; i++) {
          const v = mixBuf[i];
          if (Math.abs(v) > 0.002) {
            sumSq += v * v;
            activeCount++;
          }
        }
        const rms = activeCount > 0 ? Math.sqrt(sumSq / activeCount) : 0.01;
        const normGain = ((preset.targetRms || 0.21) / Math.max(0.005, rms)) * m.gain;
        for (let i = 0; i < mixBuf.length; i++) {
          mixBuf[i] = Math.tanh(mixBuf[i] * normGain);
        }
      } else {
        // 水晶八音盒槽位：无损线性峰值归一化，避免 tanh 软削波产生方波失真
        let peak = 0.001;
        for (let i = 0; i < mixBuf.length; i++) {
          const a = Math.abs(mixBuf[i]);
          if (a > peak) peak = a;
        }
        const scale = (0.82 * m.gain) / peak;
        for (let i = 0; i < mixBuf.length; i++) {
          mixBuf[i] = Math.max(-0.98, Math.min(0.98, mixBuf[i] * scale));
        }
      }

      return {
        samples: mixBuf,
        sampleRate,
        duration: mixBuf.length / sampleRate
      };
    }

    function renderSlotToAudioBuffer(audioCtxInstance, slotId, customPresets = null) {
      const sr = audioCtxInstance.sampleRate || 44100;
      const { samples } = synthesizeSlotSamples(slotId, customPresets, sr);
      const buffer = audioCtxInstance.createBuffer(1, samples.length, sr);
      buffer.getChannelData(0).set(samples);
      return buffer;
    }

    let audioCtx = null;
    let audioSuspendTimer = null;
    const decodedAudio = Object.create(null);
    let decodedAudioSampleRate = 0;
    let lastPressPlayback = { startedAt: 0, duration: 0 };

    function getMasterVolume() {
      if (hud.prefs.soundMaster === false) return 0;
      const raw = hud.prefs.volume;
      const hasVol = raw !== undefined && raw !== null && raw !== '' && typeof raw !== 'boolean';
      const num = hasVol ? Number(raw) : 0.8;
      return Number.isFinite(num) ? Math.max(0, Math.min(1, num)) : 0.8;
    }

    function suspendAudioNow() {
      if (audioSuspendTimer) {
        clearTimeout(audioSuspendTimer);
        audioSuspendTimer = null;
      }
      if (audioCtx && audioCtx.state === 'running') {
        try { audioCtx.suspend(); } catch {}
      }
    }

    function armAudioIdle() {
      if (audioSuspendTimer) clearTimeout(audioSuspendTimer);
      audioSuspendTimer = setTimeout(() => {
        audioSuspendTimer = null;
        suspendAudioNow();
      }, AUDIO_IDLE_MS);
    }

    function getAudioCtx(createIfNeeded = true) {
      if (getMasterVolume() <= 0.001) return null;
      if (!audioCtx && createIfNeeded) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        try {
          audioCtx = new AC({ latencyHint: 'interactive' });
        } catch {
          return null;
        }
      }
      if (audioCtx && audioCtx.state === 'suspended') {
        try { audioCtx.resume(); } catch {}
      }
      if (audioCtx) armAudioIdle();
      return audioCtx;
    }

    function ensureSlotBuffer(ctx, slotId) {
      if (!ctx || !DEFAULT_SOUND_PRESETS[slotId]) return null;
      const sr = ctx.sampleRate || 44100;
      if (decodedAudioSampleRate !== sr) {
        for (const k of Object.keys(decodedAudio)) delete decodedAudio[k];
        decodedAudioSampleRate = sr;
      }
      if (!decodedAudio[slotId]) {
        try {
          decodedAudio[slotId] = renderSlotToAudioBuffer(ctx, slotId);
        } catch {
          return null;
        }
      }
      return decodedAudio[slotId];
    }

    function warmActiveSounds() {
      if (hud.composing) return;
      if (getMasterVolume() <= 0.001) return;
      const ctx = getAudioCtx(true);
      if (!ctx) return;
      for (const slotId of GEMINITAN_SOUND_SLOTS) {
        ensureSlotBuffer(ctx, slotId);
      }
    }

    function isSlotEnabled(slotId) {
      if (slotId === 'poke_press' || slotId === 'poke_release' || slotId === 'easter') {
        return hud.prefs.soundInteract !== false;
      }
      if (slotId === 'turn_start' || slotId === 'bg_start') {
        return hud.prefs.soundStart !== false;
      }
      if (slotId === 'turn_done') return hud.prefs.soundFgDone !== false;
      if (slotId === 'ask') return hud.prefs.soundFgAsk !== false;
      if (slotId === 'turn_error') return hud.prefs.soundFgError !== false;
      if (slotId === 'bg_done') return hud.prefs.soundBgDone !== false;
      if (slotId === 'bg_interrupt') return hud.prefs.soundBgInterrupt !== false;
      if (slotId === 'bg_error') return hud.prefs.soundBgError !== false;
      return true;
    }

    function playDecodedBuffer(buf, delaySec = 0) {
      const vol = getMasterVolume();
      if (vol <= 0.001) return false;
      const ctx = getAudioCtx(true);
      if (!ctx || !buf) return false;
      try {
        const gain = ctx.createGain();
        gain.gain.value = vol;
        gain.connect(ctx.destination);
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.connect(gain);
        src.start(delaySec > 0 ? ctx.currentTime + delaySec : 0);
        return true;
      } catch {
        return false;
      }
    }

    function playSound(slotId, { delaySec = 0, bypassToggle = false } = {}) {
      if (!DEFAULT_SOUND_PRESETS[slotId]) return null;
      if (document.hidden && hud.prefs.bgPushEnabled === false) return null;
      if (getMasterVolume() <= 0.001) return null;
      if (!bypassToggle && !isSlotEnabled(slotId)) return null;
      const ctx = getAudioCtx(true);
      if (!ctx) return null;
      const buf = ensureSlotBuffer(ctx, slotId);
      if (!buf) return null;
      return playDecodedBuffer(buf, delaySec) ? { duration: buf.duration } : null;
    }

    function playPressSound() {
      const res = playSound('poke_press');
      lastPressPlayback = res
        ? { startedAt: performance.now(), duration: res.duration }
        : { startedAt: 0, duration: 0 };
    }

    function playPokeReleaseSound(isCombo = false) {
      if (isCombo) {
        playSound('easter', { delaySec: 0.02 });
        return;
      }
      let delaySec = 0;
      if (lastPressPlayback.startedAt > 0 && lastPressPlayback.duration > 0) {
        const elapsed = (performance.now() - lastPressPlayback.startedAt) / 1000;
        const remain = lastPressPlayback.duration - elapsed;
        if (remain > 0.005) {
          delaySec = Math.max(0, remain - RELEASE_LEAD_MS / 1000);
        }
      }
      playSound('poke_release', { delaySec });
    }

    function playTurnTerminalSound(conv) {
      if (hud.hiddenTurnMuted) {
        hud.hiddenTurnMuted = false;
        const lastActMs = Number(conv && conv.lastActMs) || 0;
        if (lastActMs > 0 && Date.now() - lastActMs > 3000) {
          return;
        }
      }
      const term = conv && conv.terminalState;
      if (term === 'error' || term === 'canceled') {
        playSound('turn_error');
      } else {
        playSound('turn_done');
      }
    }

    function consumeIncomingBgEvents(data, curActiveConvId) {
      if (hud.unmounted || isMinimizedMode() || !data || typeof data !== 'object') return;
      if (hud.lastConsumedBgEventSeq < 0) {
        if (typeof data.bgEventSeq === 'number') {
          hud.lastConsumedBgEventSeq = data.bgEventSeq;
        }
        return;
      }
      if (Array.isArray(data.bgEvents) && data.bgEvents.length > 0) {
        const sorted = data.bgEvents
          .filter((ev) => ev && typeof ev.seq === 'number')
          .slice()
          .sort((a, b) => a.seq - b.seq);
        const now = Date.now();
        const normActive = String(curActiveConvId || '').trim().toLowerCase();
        for (const ev of sorted) {
          if (ev.seq <= hud.lastConsumedBgEventSeq) continue;
          hud.lastConsumedBgEventSeq = ev.seq;
          const evCid = String(ev.convId || '').trim().toLowerCase();
          if (evCid && evCid !== normActive && now - (Number(ev.ts) || 0) <= 15000) {
            if (
              ev.type === 'bg_start' ||
              ev.type === 'bg_done' ||
              ev.type === 'bg_interrupt' ||
              ev.type === 'bg_error'
            ) {
              playSound(ev.type);
            }
          }
        }
      }
      if (typeof data.bgEventSeq === 'number' && data.bgEventSeq > hud.lastConsumedBgEventSeq) {
        hud.lastConsumedBgEventSeq = data.bgEventSeq;
      }
    }

    function syncVisibilityToMain() {
      if (hud.unmounted || isMinimizedMode()) return;
      try {
        const hidden = Boolean(document.hidden);
        const cid = hud.activeConvId && hud.activeConvId !== '__init__' ? hud.activeConvId : detectActiveConvId();
        const payload = {
          hidden,
          convId: cid || ''
        };
        if (!hidden) {
          payload.visibleConvIds = collectVisibleConvIds(cid || '');
        }
        ipcRenderer.send('geminitan-hud:sync-visibility', payload);
      } catch {}
    }

    // ---- Shared Conversation Sync ----
    function syncActiveConversation(skipRefresh = false) {
      const nextId = detectActiveConvId();
      if (nextId === hud.activeConvId) return false;
      const prevId = hud.activeConvId;
      hud.activeConvId = nextId;
      hud.convSwitchSettled = !nextId;
      hud.refreshSeq += 1;
      if (hud.state) {
        hud.state = { ...hud.state, conv: null };
      }
      clearTurnEndDebounce();
      hud.turnPhase = 'idle';
      hud.turnWorkAccumMs = 0;
      hud.turnWorkLastTickMs = 0;
      hud.hiddenTurnMuted = false;
      hud.thinkEdgeSeeded = !nextId;
      hud.newBlankConvTransition = Boolean(prevId === '' && nextId);
      hud.justSeededExistingActive = false;
      hud.settleSeq += 1;
      hud.lastConsumedUserNode = null;
      hud.consumedUserNodes = new WeakSet();
      hud.idleReanchorCandidate = null;
      hud.waitEdgeSeeded = !nextId;
      hud.wasWaiting = detectDomWaitKind() !== '';
      hud.waitSinceMs = hud.wasWaiting ? Date.now() : 0;
      hud.lastAskSoundAt = 0;
      hud.idleBubbleDismissed = false;
      resetStage4State(true);
      exitDoneState();
      syncVisibilityToMain();
      updateBgStarDom();
      updateStatsBar();
      updatePetWidget();
      if (prevId !== '__init__') {
        scheduleIdleBubbleAutoPop(5000);
      }
      if (!skipRefresh && prevId !== '__init__') {
        void refreshContextOnly();
      }
      return true;
    }

    function savePrefsPatch(patch) {
      if (hud.unmounted) return Promise.resolve(hud.prefs);
      const mergedPatch = (patch && typeof patch === 'object') ? { ...patch } : {};
      if (hud.patSaveTimer) {
        clearTimeout(hud.patSaveTimer);
        hud.patSaveTimer = null;
        if (mergedPatch.patCount === undefined) {
          mergedPatch.patCount = hud.prefs.patCount || 0;
        }
      }
      hud.prefs = { ...hud.prefs, ...mergedPatch };
      startOrSyncContextPollTimer();
      syncThinkingQuotaTimer();
      syncLocalCountdownTimer();
      applyPetPositionFromAnchor();
      updateBgStarDom();
      updateStatsBar();
      updatePetWidget();
      return ipcRenderer.invoke('geminitan-hud:save-prefs', mergedPatch).then((saved) => {
        if (hud.unmounted) return hud.prefs;
        if (saved && typeof saved === 'object') {
          if (saved.enabled === false) {
            unmountHudForSession(true);
            return hud.prefs;
          }
          const safePats = mergedPatch.patCount === 0
            ? 0
            : Math.max(Number(hud.prefs.patCount) || 0, Number(saved.patCount) || 0);
          hud.prefs = { ...hud.prefs, ...saved, patCount: safePats };
          startOrSyncContextPollTimer();
          syncThinkingQuotaTimer();
          syncLocalCountdownTimer();
          applyPetPositionFromAnchor();
          updateBgStarDom();
        }
        return hud.prefs;
      }).catch(() => hud.prefs);
    }

    // ---- Component A: Input Stats Bar ----
    function mountStatsBarOnly() {
      if (hud.unmounted || isMinimizedMode() || hud.prefs.showStatsBar === false) {
        const old = document.getElementById(IDS.stats);
        if (old) old.remove();
        return false;
      }
      const mainCid = getEffectiveMainConvId();
      let inputBox = null;
      if (mainCid) {
        const activeView = getActiveConversationView(extractUrlConvId() || mainCid);
        if (!activeView) return false;
        inputBox = findMainViewEl('[data-testid="agent-input-box"]', activeView, mainCid);
        if (!inputBox) {
          const candidates = activeView.querySelectorAll('[data-testid="agent-input-box"]');
          for (let i = 0; i < candidates.length; i++) {
            if (isNodeOwnedByMainView(candidates[i], activeView, mainCid)) {
              inputBox = candidates[i];
              break;
            }
          }
        }
      } else {
        const isBlankMainInput = (el) => {
          if (!el) return false;
          if (typeof el.closest === 'function') {
            if (el.closest(SIDECAR_BOX_SELECTOR)) return false;
            const nearCas = el.closest('[data-cascade-id]');
            if (nearCas && normalizeCascadeIdAttr(nearCas) !== '') return false;
          }
          return true;
        };
        const visInputs = queryVisibleAll('[data-testid="agent-input-box"]');
        inputBox = visInputs.find(isBlankMainInput) || null;
        if (!inputBox) {
          const allInputs = document.querySelectorAll('[data-testid="agent-input-box"]');
          for (let i = 0; i < allInputs.length; i++) {
            if (isBlankMainInput(allInputs[i])) {
              inputBox = allInputs[i];
              break;
            }
          }
        }
      }
      if (!inputBox || !inputBox.parentElement) return false;
      let bar = document.getElementById(IDS.stats);
      if (!bar) {
        bar = document.createElement('div');
        bar.id = IDS.stats;
        inputBox.insertAdjacentElement('afterend', bar);
        return true;
      }
      if (bar.previousElementSibling !== inputBox) {
        inputBox.insertAdjacentElement('afterend', bar);
        return true;
      }
      return false;
    }

    function ensureStatsBar() {
      const created = mountStatsBarOnly();
      if (created || document.getElementById(IDS.stats)) {
        updateStatsBar();
      }
    }

    function updateStatsBar() {
      const bar = document.getElementById(IDS.stats);
      if (!bar) return;
      if (bar.hasAttribute('title')) bar.removeAttribute('title');
      bar.classList.toggle('is-light', isHostLightTheme(bar));

      const conv = hud.state && hud.state.conv;
      const ctxTok = conv ? (Number(conv.contextTokens) || 0) : 0;
      const ctxMax = conv && Number(conv.contextMaxTokens) > 0
        ? Number(conv.contextMaxTokens)
        : GEMINI_FIXED_CONTEXT_MAX;
      const ctxPct = getConvContextPct(conv);
      const pctDisp = Math.min(100, Math.round(ctxPct));
      const hasActivity = hasActiveConversation(conv);
      const cTier = ctxTier(ctxPct);
      const isDeepCtx = hasActivity && ctxPct > DEEP_CTX_THRESHOLD_PCT;
      const usedCls = hasActivity ? (isDeepCtx ? `agt-fw-semi agt-${cTier}` : 'agt-ctx-used is-active') : '';
      const pctCls = hasActivity ? `agt-fw-semi agt-${cTier}` : '';

      const usedStr = fmtCtxBarVal(ctxTok);
      const maxStr = fmtCtxBarVal(ctxMax);
      const compactions = conv ? (Number(conv.compactions) || 0) : 0;
      const hasHitVal = Boolean(hasActivity && conv && conv.cacheHitPct !== null && conv.cacheHitPct !== undefined);
      const hitInt = hasHitVal
        ? Math.max(0, Math.min(100, Math.round(Number(conv.cacheHitPct) || 0)))
        : 0;
      const hitCls = hasHitVal ? `agt-fw-semi agt-${cacheHitTier(conv.cacheHitPct)}` : '';
      const totalStr = fmtBarTotalTok(conv ? conv.totalTokens : 0);
      const rounds = conv ? (Number(conv.rounds) || 0) : 0;
      const steps = conv ? (Number(conv.steps) || 0) : 0;

      const nextHtml = `
        <span class="agt-seg">
          <span class="agt-ctx-pair"><span${usedCls ? ` class="${usedCls}"` : ''}>${usedStr}</span><span class="agt-ctx-max">/${maxStr}</span></span>
          <span${pctCls ? ` class="${pctCls}"` : ''}>(${pctDisp}%)</span>
          ${compactions > 0 ? `<span class="agt-compact-pill">压缩 ${compactions}次</span>` : ''}
          <span class="agt-ctx-hit">命中 <span${hitCls ? ` class="${hitCls}"` : ''}>${hitInt}%</span></span>
        </span>
        <span class="agt-seg">总吞吐 ${totalStr}</span>
        <span class="agt-seg">${rounds} 轮 ${steps} 步</span>
      `;
      if (bar.innerHTML !== nextHtml) bar.innerHTML = nextHtml;
    }

    // ---- Component C: Bottom-Right Gemini-tan Corner Widget ----
    const RIGHT_DOCK_MAX_HDIST_PX = 8;
    const RIGHT_SIDEBAR_OPEN_MIN_W = 180;
    const RIGHT_SIDEBAR_KEEP_MIN_W = 100;

    function isBaseAnchorRightDocked(anchor) {
      const a = anchor || (hud && hud.prefs && hud.prefs.anchor);
      if (!a || a.hAnchor === 'left') return false;
      const hDist = Number(a.hDist);
      return !Number.isFinite(hDist) || hDist <= RIGHT_DOCK_MAX_HDIST_PX;
    }

    function findMainChatComposerOrView() {
      const urlCid = extractUrlConvId();
      const mainCid = getEffectiveMainConvId();
      const targetCid = urlCid || mainCid;
      const activeView = targetCid ? getActiveConversationView(targetCid) : null;
      if (activeView) {
        const innerBox = findMainViewEl(
          '[data-testid="agent-input-box"], [data-testid="interaction-takeover-card"]',
          activeView,
          targetCid
        );
        return { anchorEl: innerBox || activeView, activeView, urlCid };
      }
      const isBlankMainInput = (el) => {
        if (!el) return false;
        if (typeof el.closest === 'function') {
          if (el.closest(SIDECAR_BOX_SELECTOR)) return false;
          const nearCas = el.closest('[data-cascade-id]');
          if (nearCas && normalizeCascadeIdAttr(nearCas) !== '') return false;
        }
        return true;
      };
      const visInputs = queryVisibleAll('[data-testid="agent-input-box"]');
      const blankInput = visInputs.find(isBlankMainInput) || null;
      return { anchorEl: blankInput, activeView: null, urlCid };
    }

    /**
     * 探测右侧边栏/分屏是否开启（三态输出）：
     * - true: 明确侦测到右侧独立立柱面板
     * - false: 明确无右侧立柱面板（含单栏对话、空白首页、Split Down、插件/自动化页）
     * - null: 窗口极窄或 /c/<id> 路由切换 DOM 瞬时未挂载，调用方应保持上一拍电平不变
     */
    function detectRightSidebarOpenState(currentlyActive) {
      try {
        if (document.hidden || typeof document.elementsFromPoint !== 'function') return null;
        const vw = window.innerWidth || 0;
        const vh = window.innerHeight || 0;
        if (vw < 480 || vh < 260) return null;

        const { anchorEl, urlCid } = findMainChatComposerOrView();
        if (!anchorEl) {
          // /c/<uuid> 路由下主容器暂缺属于切会话过渡帧，保态防抽搐；非会话路由（插件/自动化等）视为无右栏归位
          return urlCid ? null : false;
        }
        const mainRect = anchorEl.getBoundingClientRect();
        if (mainRect.width < 40 || mainRect.height < 16) return null;

        const minPanelW = currentlyActive ? RIGHT_SIDEBAR_KEEP_MIN_W : RIGHT_SIDEBAR_OPEN_MIN_W;
        const probeX = Math.max(1, vw - 28);
        const probeY = Math.round(vh * 0.5);
        const petRoot = document.getElementById(IDS.petRoot);
        const stack = document.elementsFromPoint(probeX, probeY);

        for (let i = 0; i < stack.length; i++) {
          const el = stack[i];
          if (!el || el === document.body || el === document.documentElement) continue;
          if (petRoot && (el === petRoot || petRoot.contains(el))) continue;
          // 凡包裹主输入框/主视图的外层容器（#root、主工作区全宽背景卡、conversation-view 自身）一律跳过
          if (typeof el.contains === 'function' && el.contains(anchorEl)) continue;

          const r = el.getBoundingClientRect();
          if (r.right < vw - 40) continue;
          if (r.width < minPanelW) continue;
          // 必须为纵向贯穿上下半屏的立柱面板（过滤右上角小型下拉菜单/Toast 以及 Split Down 下半屏窗格）
          if (r.top > vh * 0.32 || r.bottom < vh * 0.72 || r.height < vh * 0.45) continue;

          // 判据 A（挤压式分栏：工作区右栏 / Artifact / /btw / 子代理 Tab / Split Right）：右栏左缘位于主对话控件右缘以右
          if (r.left >= mainRect.right - 20) {
            return true;
          }
          // 判据 B（窄窗全高浮层抽屉兜底）：脱离文档流盖在右侧，左缘显著位于主对话左缘以右且未铺满全屏
          if (r.left >= mainRect.left + 80 && r.width <= vw * 0.72) {
            const pos = window.getComputedStyle(el).position;
            if (pos === 'fixed' || pos === 'absolute') {
              return true;
            }
          }
        }
        return false;
      } catch {
        return null;
      }
    }

    function computeAnchorFromRect(left, top, size) {
      const vw = Math.max(200, window.innerWidth || 1280);
      const vh = Math.max(200, window.innerHeight || 800);
      const leftDist = Math.max(0, left);
      const rightDist = Math.max(0, vw - (left + size));
      const topDist = Math.max(0, top);
      const bottomDist = Math.max(0, vh - (top + size));
      return {
        v: 2,
        hAnchor: leftDist <= rightDist ? 'left' : 'right',
        hDist: Math.round(Math.min(leftDist, rightDist)),
        vAnchor: topDist <= bottomDist ? 'top' : 'bottom',
        vDist: Math.round(Math.min(topDist, bottomDist))
      };
    }

    function anchorToLeftTop(anchor, size) {
      const vw = Math.max(200, window.innerWidth || 1280);
      const vh = Math.max(200, window.innerHeight || 800);
      const a = anchor || { v: 2, hAnchor: 'right', hDist: 0, vAnchor: 'bottom', vDist: 0 };
      const maxLeft = Math.max(0, vw - size);
      const maxTop = Math.max(0, vh - size);
      const hDist = Math.min(Math.max(0, Number(a.hDist) || 0), maxLeft);
      const vDist = Math.min(Math.max(0, Number(a.vDist) || 0), maxTop);
      return {
        left: a.hAnchor === 'left' ? hDist : Math.max(0, vw - size - hDist),
        top: a.vAnchor === 'top' ? vDist : Math.max(0, vh - size - vDist)
      };
    }

    function updateOrientationClasses(left, top, size) {
      const root = document.getElementById(IDS.petRoot);
      if (!root) return;
      const vw = Math.max(200, window.innerWidth || 1280);
      const vh = Math.max(200, window.innerHeight || 800);
      const cx = left + size / 2;
      const cy = top + size / 2;
      root.classList.toggle('is-left', cx < vw * 0.5);
      root.classList.toggle('is-top', cy < vh * 0.42);
    }

    function setPetLeftTop(left, top) {
      const root = document.getElementById(IDS.petRoot);
      if (!root) return;
      const sz = getEffectiveWidgetSize();
      const vw = Math.max(200, window.innerWidth || 1280);
      const vh = Math.max(200, window.innerHeight || 800);
      const clampedL = Math.min(Math.max(0, Math.round(left)), Math.max(0, vw - sz));
      const clampedT = Math.min(Math.max(0, Math.round(top)), Math.max(0, vh - sz));
      root.style.left = `${clampedL}px`;
      root.style.top = `${clampedT}px`;
      root.style.right = 'auto';
      root.style.bottom = 'auto';
      updateOrientationClasses(clampedL, clampedT, sz);
      return { left: clampedL, top: clampedT };
    }

    function getBgStarRatio(sizeKey) {
      return Object.prototype.hasOwnProperty.call(STAR_SIZE_RATIOS, sizeKey)
        ? STAR_SIZE_RATIOS[sizeKey]
        : STAR_SIZE_RATIOS.lg;
    }

    function computeBgStarPx(petSize, sizeKey) {
      const sz = Math.max(64, Math.min(200, Number(petSize) || 112));
      return Math.max(14, Math.min(64, Math.round(sz * getBgStarRatio(sizeKey))));
    }

    function buildStarSvg(prefix) {
      return `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="30 30 452 452" aria-hidden="true">
  <defs>
    <clipPath id="${prefix}-gold-clip">
      <path d="M 251.5,44.5 Q 256,34.5 260.5,44.5 Q 315.5,165.5 331,181 Q 346.5,196.5 467.5,251.5 Q 477.5,256 467.5,260.5 Q 346.5,315.5 331,331 Q 315.5,346.5 260.5,467.5 Q 256,477.5 251.5,467.5 Q 196.5,346.5 181,331 Q 165.5,315.5 44.5,260.5 Q 34.5,256 44.5,251.5 Q 165.5,196.5 181,181 Q 196.5,165.5 251.5,44.5 Z" />
    </clipPath>
    <clipPath id="${prefix}-gem-clip">
      <path d="M 256,78 Q 301,177 318,194 Q 335,211 434,256 Q 335,301 318,318 Q 301,335 256,434 Q 211,335 194,318 Q 177,301 78,256 Q 177,211 194,194 Q 211,177 256,78 Z" />
    </clipPath>

    <!-- 典雅金黄镶边（固定保留） -->
    <linearGradient id="${prefix}-gold-outer" x1="88" y1="72" x2="424" y2="440" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#FFF7C8" />
      <stop offset="22%" stop-color="#FBE186" />
      <stop offset="48%" stop-color="#EBB94E" />
      <stop offset="76%" stop-color="#CA8D2C" />
      <stop offset="92%" stop-color="#E3AF48" />
      <stop offset="100%" stop-color="#F7DA7E" />
    </linearGradient>
    <linearGradient id="${prefix}-gold-inner" x1="96" y1="96" x2="416" y2="416" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#D29532" />
      <stop offset="30%" stop-color="#E9B84F" />
      <stop offset="55%" stop-color="#F8DE82" />
      <stop offset="82%" stop-color="#FFF5BE" />
      <stop offset="100%" stop-color="#E5B24B" />
    </linearGradient>
    <linearGradient id="${prefix}-gold-ridge" x1="72" y1="72" x2="440" y2="440" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#FFFDF0" stop-opacity="0.95" />
      <stop offset="45%" stop-color="#FFF3B8" stop-opacity="0.75" />
      <stop offset="75%" stop-color="#D99B34" stop-opacity="0.45" />
      <stop offset="100%" stop-color="#FFF7CA" stop-opacity="0.85" />
    </linearGradient>
    <linearGradient id="${prefix}-gold-sheen" x1="120" y1="60" x2="380" y2="360" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.42" />
      <stop offset="28%" stop-color="#FFFFFF" stop-opacity="0" />
      <stop offset="62%" stop-color="#FFFFFF" stop-opacity="0.18" />
      <stop offset="72%" stop-color="#FFFFFF" stop-opacity="0" />
      <stop offset="100%" stop-color="#FFF4B8" stop-opacity="0.25" />
    </linearGradient>

    <!-- 水晶内核动态色系（由 CSS 变量驱动） -->
    <linearGradient id="${prefix}-gem-base" x1="110" y1="100" x2="402" y2="412" gradientUnits="userSpaceOnUse">
      <stop offset="0%" style="stop-color: var(--gem-c0)" />
      <stop offset="32%" style="stop-color: var(--gem-c1)" />
      <stop offset="68%" style="stop-color: var(--gem-c2)" />
      <stop offset="100%" style="stop-color: var(--gem-c3)" />
    </linearGradient>
    <radialGradient id="${prefix}-gem-top" cx="256" cy="96" r="176" gradientUnits="userSpaceOnUse">
      <stop offset="0%" style="stop-color: var(--gem-c0); stop-opacity: 0.92" />
      <stop offset="48%" style="stop-color: var(--gem-c1); stop-opacity: 0.45" />
      <stop offset="100%" style="stop-color: var(--gem-c1); stop-opacity: 0" />
    </radialGradient>
    <radialGradient id="${prefix}-gem-bottom" cx="256" cy="414" r="190" gradientUnits="userSpaceOnUse">
      <stop offset="0%" style="stop-color: var(--gem-c3); stop-opacity: 0.85" />
      <stop offset="52%" style="stop-color: var(--gem-c2); stop-opacity: 0.40" />
      <stop offset="100%" style="stop-color: var(--gem-c2); stop-opacity: 0" />
    </radialGradient>
    <radialGradient id="${prefix}-gem-center" cx="256" cy="256" r="126" gradientUnits="userSpaceOnUse">
      <stop offset="0%" style="stop-color: var(--gem-center); stop-opacity: 0.55" />
      <stop offset="55%" style="stop-color: var(--gem-c1); stop-opacity: 0.18" />
      <stop offset="100%" style="stop-color: var(--gem-c1); stop-opacity: 0" />
    </radialGradient>

    <linearGradient id="${prefix}-inner-rim" x1="84" y1="84" x2="428" y2="428" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.92" />
      <stop offset="45%" stop-color="#FFFFFF" stop-opacity="0.50" />
      <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0.82" />
    </linearGradient>
    <linearGradient id="${prefix}-ridge-v" x1="256" y1="78" x2="256" y2="434" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.35" />
      <stop offset="50%" stop-color="#FFFFFF" stop-opacity="0.92" />
      <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0.35" />
    </linearGradient>
    <linearGradient id="${prefix}-ridge-h" x1="78" y1="256" x2="434" y2="256" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.35" />
      <stop offset="50%" stop-color="#FFFFFF" stop-opacity="0.92" />
      <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0.35" />
    </linearGradient>
  </defs>

  <!-- 金黄镶边 -->
  <g>
    <path d="M 251.5,44.5 Q 256,34.5 260.5,44.5 Q 315.5,165.5 331,181 Q 346.5,196.5 467.5,251.5 Q 477.5,256 467.5,260.5 Q 346.5,315.5 331,331 Q 315.5,346.5 260.5,467.5 Q 256,477.5 251.5,467.5 Q 196.5,346.5 181,331 Q 165.5,315.5 44.5,260.5 Q 34.5,256 44.5,251.5 Q 165.5,196.5 181,181 Q 196.5,165.5 251.5,44.5 Z"
          fill="url(#${prefix}-gold-outer)" />
    <g clip-path="url(#${prefix}-gold-clip)">
      <polygon points="256,256 256,30 331,181" fill="#FFF8D4" opacity="0.22" />
      <polygon points="256,256 30,256 181,181" fill="#FFFBE0" opacity="0.35" />
      <polygon points="256,256 256,30 181,181" fill="#FFFDF0" opacity="0.42" />
      <polygon points="256,256 482,256 331,331" fill="#9E6818" opacity="0.20" />
      <polygon points="256,256 256,482 331,331" fill="#9E6818" opacity="0.24" />
      <path d="M 256,57 Q 308,171 324.5,187.5 Q 341,204 455,256 Q 341,308 324.5,324.5 Q 308,341 256,455 Q 204,341 187.5,324.5 Q 171,308 57,256 Q 171,204 187.5,187.5 Q 204,171 256,57 Z"
            fill="url(#${prefix}-gold-inner)" />
      <g stroke="#B87E26" stroke-width="1.2" stroke-opacity="0.45" stroke-linecap="round">
        <line x1="256" y1="39.5" x2="256" y2="78" />
        <line x1="472.5" y1="256" x2="434" y2="256" />
        <line x1="256" y1="472.5" x2="256" y2="434" />
        <line x1="39.5" y1="256" x2="78" y2="256" />
        <line x1="331" y1="181" x2="318" y2="194" />
        <line x1="331" y1="331" x2="318" y2="318" />
        <line x1="181" y1="331" x2="194" y2="318" />
        <line x1="181" y1="181" x2="194" y2="194" />
      </g>
      <path d="M 256,57 Q 308,171 324.5,187.5 Q 341,204 455,256 Q 341,308 324.5,324.5 Q 308,341 256,455 Q 204,341 187.5,324.5 Q 171,308 57,256 Q 171,204 187.5,187.5 Q 204,171 256,57 Z"
            fill="none" stroke="url(#${prefix}-gold-ridge)" stroke-width="1.5" stroke-linejoin="round" />
      <rect x="30" y="30" width="452" height="452" fill="url(#${prefix}-gold-sheen)" />
    </g>
    <path d="M 251.5,44.5 Q 256,34.5 260.5,44.5 Q 315.5,165.5 331,181 Q 346.5,196.5 467.5,251.5 Q 477.5,256 467.5,260.5 Q 346.5,315.5 331,331 Q 315.5,346.5 260.5,467.5 Q 256,477.5 251.5,467.5 Q 196.5,346.5 181,331 Q 165.5,315.5 44.5,260.5 Q 34.5,256 44.5,251.5 Q 165.5,196.5 181,181 Q 196.5,165.5 251.5,44.5 Z"
          fill="none" stroke="#68482A" stroke-width="2.4" stroke-linejoin="round" />
  </g>

  <!-- 水晶内核与八面体晶面折光 -->
  <g>
    <g clip-path="url(#${prefix}-gem-clip)">
      <rect x="76" y="76" width="360" height="360" fill="url(#${prefix}-gem-base)" />
      <rect x="76" y="76" width="360" height="360" fill="url(#${prefix}-gem-top)" />
      <rect x="76" y="76" width="360" height="360" fill="url(#${prefix}-gem-bottom)" />
      <rect x="76" y="76" width="360" height="360" fill="url(#${prefix}-gem-center)" />

      <!-- 晶面受光与暗部折射 -->
      <path d="M 256,256 L 194,194 Q 211,177 256,78 Z" fill="#FFFFFF" opacity="0.30" />
      <path d="M 256,256 L 78,256 Q 177,211 194,194 Z" fill="#FFFDF5" opacity="0.22" />
      <path d="M 256,256 L 256,78 Q 301,177 318,194 Z" fill="#FFFFFF" opacity="0.10" />
      <path d="M 256,256 L 318,194 Q 335,211 434,256 Z" fill="#FFFFFF" opacity="0.16" />
      <path d="M 256,256 L 194,318 Q 177,301 78,256 Z" style="fill: var(--gem-facet-d1)" opacity="0.14" />
      <path d="M 256,256 L 434,256 Q 335,301 318,318 Z" style="fill: var(--gem-facet-d1)" opacity="0.18" />
      <path d="M 256,256 L 318,318 Q 301,335 256,434 Z" style="fill: var(--gem-facet-d2)" opacity="0.22" />

      <!-- 宝石内缘发光描边 -->
      <path d="M 256,78 Q 301,177 318,194 Q 335,211 434,256 Q 335,301 318,318 Q 301,335 256,434 Q 211,335 194,318 Q 177,301 78,256 Q 177,211 194,194 Q 211,177 256,78 Z"
            fill="none" stroke="url(#${prefix}-inner-rim)" stroke-width="8" stroke-linejoin="round" />
      <path d="M 256,78 Q 301,177 318,194 Q 335,211 434,256 Q 335,301 318,318 Q 301,335 256,434 Q 211,335 194,318 Q 177,301 78,256 Q 177,211 194,194 Q 211,177 256,78 Z"
            fill="none" stroke="#FFFFFF" stroke-width="2.2" stroke-opacity="0.72" stroke-linejoin="round" />

      <!-- 晶脊高光与中心星芒 -->
      <line x1="194" y1="194" x2="318" y2="318" stroke="#FFFFFF" stroke-width="1.1" stroke-opacity="0.48" />
      <line x1="318" y1="194" x2="194" y2="318" stroke="#FFFFFF" stroke-width="1.1" stroke-opacity="0.48" />
      <line x1="256" y1="78" x2="256" y2="434" stroke="url(#${prefix}-ridge-v)" stroke-width="1.8" />
      <line x1="78" y1="256" x2="434" y2="256" stroke="url(#${prefix}-ridge-h)" stroke-width="1.8" />
      <polygon points="212,172 226,154 246,174 232,192" fill="#FFFFFF" opacity="0.32" />
      <path d="M 256,242 Q 257.5,254.5 270,256 Q 257.5,257.5 256,270 Q 254.5,257.5 242,256 Q 254.5,254.5 256,242 Z"
            fill="#FFFFFF" opacity="0.90" />
    </g>
    <path d="M 256,78 Q 301,177 318,194 Q 335,211 434,256 Q 335,301 318,318 Q 301,335 256,434 Q 211,335 194,318 Q 177,301 78,256 Q 177,211 194,194 Q 211,177 256,78 Z"
          fill="none" stroke="#75512E" stroke-width="2" stroke-linejoin="round" />
  </g>
</svg>`;
    }

    const USER_NAME_EMOJI_RE = /\p{Extended_Pictographic}/u;

    function clipBgStarConvTitle(rawTitle, maxUnits = 10.0) {
      const clean = typeof rawTitle === 'string'
        ? rawTitle.replace(/[\r\n\t]+/g, ' ').replace(/\s{2,}/g, ' ').trim()
        : '';
      if (!clean) return '<unknown>';
      const chars = Array.from(clean);
      let used = 0;
      let out = '';
      let clipped = false;
      for (let i = 0; i < chars.length; i++) {
        const ch = chars[i];
        const cp = ch.codePointAt(0) || 0;
        if (cp < 0x20 || cp === 0x7F) continue;
        const w = (cp <= 0x7E || (cp >= 0xFF61 && cp <= 0xFF9F))
          ? 0.5
          : (USER_NAME_EMOJI_RE.test(ch) ? 1.2 : 1.0);
        if (used + w > maxUnits + 1e-9) {
          clipped = true;
          break;
        }
        used += w;
        out += ch;
      }
      const base = out.trim() || '<unknown>';
      return clipped ? `${base}...` : base;
    }

    function formatBgStarTooltipLine(item) {
      const targetCid = (item && item.isSubagent && item.parentConvId)
        ? item.parentConvId
        : (item && item.convId);
      const rawCid = String(targetCid || '').trim().toLowerCase();
      const shortId = rawCid.split('-')[0] || rawCid || 'unknown';
      const ttl = clipBgStarConvTitle(item && item.title, 10.0);
      const prefix = item && item.state === 'error' ? '⚠ ' : '';
      return `${prefix}[${shortId}] ${ttl}`;
    }

    function buildBgStarTooltipText(summary) {
      if (!summary || summary.visualState === 'hidden') return '';
      const all = Array.isArray(summary.allItems) ? summary.allItems : [];
      const byRecent = (a, b) => (Number(b && b.updatedAtMs) || 0) - (Number(a && a.updatedAtMs) || 0);
      const paused = all.filter((x) => x && x.state === 'interrupt').sort(byRecent);
      const ended = all.filter((x) => x && (x.state === 'done' || x.state === 'error')).sort(byRecent);
      const pausedBody = paused.length > 0 ? paused.map(formatBgStarTooltipLine).join('\n') : '无';
      const endedBody = ended.length > 0 ? ended.map(formatBgStarTooltipLine).join('\n') : '无';
      return `被暂停：\n${pausedBody}\n\n已结束：\n${endedBody}`;
    }

    function getBgStarSummary() {
      const enabled = hud.prefs.bgStarEnabled !== false;
      if (!enabled) {
        return {
          enabled: false,
          visualState: 'hidden',
          baseState: '',
          isHeavy: false,
          count: 0,
          latestProjectName: '',
          items: [],
          allItems: []
        };
      }
      const makeCloudSummary = () => {
        const cloudSt = (
          hud.prefs.cloudQuotaDetect !== false &&
          hud.prefs.cloudQuotaStar !== false &&
          (hud.cloudStarState === 'cloud_up' || hud.cloudStarState === 'cloud_down')
        ) ? hud.cloudStarState : 'hidden';
        return {
          enabled,
          visualState: cloudSt,
          baseState: '', // 必须保持空串，避免误触发跨会话后台台词抢权！
          isHeavy: false,
          count: 0,
          latestProjectName: '',
          items: [],
          allItems: []
        };
      };
      const rawActive = (hud.activeConvId && hud.activeConvId !== '__init__') ? hud.activeConvId : detectActiveConvId();
      const activeCid = String(rawActive || '').trim().toLowerCase();
      const visiblePaneSet = document.hidden ? null : new Set(collectVisibleConvIds(activeCid));
      const items = (Array.isArray(hud.bgItems) ? hud.bgItems : []).filter((x) => {
        if (!x || !x.convId) return false;
        const xCid = String(x.convId).trim().toLowerCase();
        if (!xCid || xCid === activeCid) return false;
        if (visiblePaneSet && visiblePaneSet.has(xCid) && (x.state === 'done' || x.state === 'error')) {
          return false;
        }
        return true;
      });
      if (items.length === 0) {
        return makeCloudSummary();
      }
      let baseState = '';
      for (let i = 0; i < BG_STAR_PRIORITY.length; i++) {
        const candidate = BG_STAR_PRIORITY[i];
        if (items.some((x) => x.state === candidate)) {
          baseState = candidate;
          break;
        }
      }
      if (!baseState) {
        return makeCloudSummary();
      }
      const matched = items
        .filter((x) => x.state === baseState)
        .sort((a, b) => (Number(b && b.updatedAtMs) || 0) - (Number(a && a.updatedAtMs) || 0));
      const count = matched.length;
      const isHeavy = (baseState === 'working' || baseState === 'done') && count >= 3;
      let visualState = baseState;
      if (baseState === 'working') {
        visualState = isHeavy ? 'working_heavy' : 'working';
      } else if (baseState === 'done') {
        visualState = isHeavy ? 'done_heavy' : 'done';
      }
      const latestRaw = matched[0] && typeof matched[0].projectName === 'string' ? matched[0].projectName.trim() : '';
      return {
        enabled: true,
        visualState,
        baseState,
        isHeavy,
        count,
        latestProjectName: latestRaw || '后台项目',
        items: matched,
        allItems: items
      };
    }

    function updateBgStarDom() {
      const root = document.getElementById(IDS.petRoot);
      if (!root) return;
      const starEl = root.querySelector('.agt-bg-star');
      if (!starEl) return;
      const summary = getBgStarSummary();
      const { visualState } = summary;
      if (visualState === 'hidden') {
        starEl.classList.remove('is-visible', 'has-tip');
        if (starEl.hasAttribute('title')) {
          starEl.removeAttribute('title');
        }
        if (
          starEl.dataset.state !== 'hidden' &&
          (document.hidden || hud.prefs.bgStarEnabled === false || !(parseFloat(window.getComputedStyle(starEl).opacity) > 0))
        ) {
          starEl.dataset.state = 'hidden';
        }
        return;
      }
      const nextTip = buildBgStarTooltipText(summary);
      starEl.classList.toggle('has-tip', Boolean(nextTip));
      const curTip = starEl.getAttribute('title') || '';
      if (nextTip) {
        if (curTip !== nextTip) starEl.setAttribute('title', nextTip);
      } else if (starEl.hasAttribute('title')) {
        starEl.removeAttribute('title');
      }
      starEl.classList.toggle('is-host-light', isHostLightTheme(starEl));
      if (starEl.dataset.state !== visualState) {
        starEl.dataset.state = visualState;
      }
      starEl.classList.add('is-visible');
    }

    function clearCloudStarNow() {
      if (!hud.cloudStarState) return;
      hud.cloudStarState = '';
      updateBgStarDom();
      try { ipcRenderer.send('geminitan-hud:clear-cloud-star'); } catch {}
    }

    function isRightSidebarAvoidEffective() {
      return Boolean(
        !isMinimizedMode() &&
        hud.prefs.autoAvoidRightSidebar === true &&
        isBaseAnchorRightDocked(hud.prefs.anchor) &&
        hud.rightSidebarAvoidActive &&
        !hud.rightSidebarManualStay
      );
    }

    function getEffectivePetAnchor() {
      const base = hud.prefs.anchor || { v: 2, hAnchor: 'right', hDist: 0, vAnchor: 'bottom', vDist: 0 };
      if (isRightSidebarAvoidEffective()) {
        return { ...base, hAnchor: 'left', hDist: 0 };
      }
      return base;
    }

    function applyPetPositionFromAnchor() {
      const root = document.getElementById(IDS.petRoot);
      if (!root) return;
      const sz = getEffectiveWidgetSize();
      const bs = Math.max(0.65, Math.min(1.6, Number(hud.prefs.bubbleScale) || 1));
      root.style.setProperty('--agt-size', `${sz}px`);
      root.style.setProperty('--agt-bubble-scale', String(bs));
      root.style.setProperty('--agt-star-ratio', String(getBgStarRatio(hud.prefs.bgStarSize)));
      root.style.opacity = String(Math.max(0.35, Math.min(1, Number(hud.prefs.opacity) ?? 1)));
      const pos = anchorToLeftTop(getEffectivePetAnchor(), sz);
      setPetLeftTop(pos.left, pos.top);
    }

    function clearAvoidMovingState(rootEl) {
      hud.avoidAnimUntil = 0;
      const r = rootEl || document.getElementById(IDS.petRoot);
      if (r) r.classList.remove('is-avoid-moving');
    }

    function applyAvoidPositionTransition(animate = true) {
      const root = document.getElementById(IDS.petRoot);
      if (!root) return;
      if (!animate) {
        clearAvoidMovingState(root);
        root.classList.add('is-no-transition');
        applyPetPositionFromAnchor();
        void root.offsetWidth;
        root.classList.remove('is-no-transition');
        return;
      }
      hud.avoidAnimUntil = Date.now() + 560;
      root.classList.add('is-avoid-moving');
      applyPetPositionFromAnchor();
    }

    function syncRightSidebarAvoidance(forceImmediate = false, animate = true) {
      if (hud.avoidAnimUntil && Date.now() >= hud.avoidAnimUntil) {
        clearAvoidMovingState();
      }
      if (hud.unmounted || isMinimizedMode()) return false;
      // 99% 默认关闭或未靠右贴边快路径：O(1) 短路归零，零 DOM 探测
      if (hud.prefs.autoAvoidRightSidebar !== true || !isBaseAnchorRightDocked(hud.prefs.anchor)) {
        const wasAvoiding = Boolean(hud.rightSidebarAvoidActive && !hud.rightSidebarManualStay);
        const hadActive = hud.rightSidebarAvoidActive || hud.rightSidebarManualStay;
        hud.rightSidebarAvoidActive = false;
        hud.rightSidebarManualStay = false;
        if (wasAvoiding) {
          applyAvoidPositionTransition(animate);
          return true;
        }
        if (hadActive) applyPetPositionFromAnchor();
        return false;
      }
      const root = document.getElementById(IDS.petRoot);
      if (!root) return false;
      // 操作期防抢鼠标：拖拽途中或右键面板打开期间（非用户亲手点开关触发）暂不切换
      if (!forceImmediate && (root.classList.contains('is-dragging') || Boolean(hud.panelMode))) {
        return false;
      }
      const openState = detectRightSidebarOpenState(hud.rightSidebarAvoidActive);
      if (openState === null) return false;

      // 稳态电平自愈锚点：一旦确认右边栏已关闭，无条件解除本轮手动留右豁免
      if (openState === false && hud.rightSidebarManualStay) {
        hud.rightSidebarManualStay = false;
      }
      const prevEffective = isRightSidebarAvoidEffective();
      hud.rightSidebarAvoidActive = openState;
      const nextEffective = isRightSidebarAvoidEffective();
      if (prevEffective !== nextEffective) {
        applyAvoidPositionTransition(animate);
        return true;
      }
      return false;
    }

    const VALID_WAIT_KINDS = new Set(['question', 'permission', 'command', 'browser', 'review']);

    function detectDomWaitKind() {
      try {
        if (!hud.convSwitchSettled) return '';
        const mainCid = getEffectiveMainConvId();
        if (!mainCid) return '';
        const activeView = getActiveConversationView(extractUrlConvId() || mainCid);
        if (!activeView) return '';

        if (findMainViewEl('[data-testid="ask-question-header-text"], [data-testid="ask-question-option"]', activeView, mainCid)) {
          return 'question';
        }
        if (
          findMainViewEl(
            '[data-testid="inline-permission-card"], [data-testid="subagent-approve"], ' +
            '[data-testid="webview-prompt-card"], [data-testid="computer-permissions-card"]',
            activeView,
            mainCid
          )
        ) {
          return 'permission';
        }
        if (findMainViewEl('[data-testid="interaction-takeover-card"]', activeView, mainCid)) {
          return 'review';
        }

        const userSteps = queryMainViewAll('[data-testid="user-input-step"]', activeView, mainCid);
        const lastUserStep = userSteps.length > 0 ? userSteps[userSteps.length - 1] : null;
        const inlineCards = queryMainViewAll('[data-testid="inline-card"]', activeView, mainCid);
        for (const card of inlineCards) {
          if (lastUserStep && (card.compareDocumentPosition(lastUserStep) & 4)) continue;
          if (findMainViewEl('[data-testid="inline-card-submit"], [data-testid="inline-card-next"]', card, activeView, mainCid)) {
            return 'review';
          }
        }
        if (!detectDomBusy()) {
          const reviewContainers = queryMainViewAll(
            '[data-testid="artifact-card"], [data-testid="bubble-artifact-card"], [data-testid="changed-files-card"]',
            activeView,
            mainCid
          );
          for (const box of reviewContainers) {
            if (lastUserStep && (box.compareDocumentPosition(lastUserStep) & 4)) continue;
            const btns = queryMainViewAll('button', box, activeView, mainCid);
            for (const btn of btns) {
              const txt = String(btn.textContent || '').trim();
              if (/^(Proceed|Approve|Allow|继续|批准|允许|确认)(\s*•.*)?$/i.test(txt)) {
                return 'review';
              }
            }
          }
        }
        return '';
      } catch {
        return '';
      }
    }

    function getWaitKindNow() {
      const conv = hud.state && hud.state.conv;
      const w = conv && conv.waitState;
      const lsKind = (typeof w === 'string' && VALID_WAIT_KINDS.has(w)) ? w : '';
      if (document.hidden && conv) return lsKind;
      const domKind = detectDomWaitKind();
      return domKind || lsKind;
    }

    function isWaitingNow() {
      return Boolean(getWaitKindNow());
    }

    function isThinkingNow() {
      if (isWaitingNow()) return false;
      const conv = hud.state && hud.state.conv;
      if (document.hidden && conv) return Boolean(conv.isThinking);
      return detectDomBusy() || Boolean(conv && conv.isThinking);
    }

    function isCancelingNow() {
      const conv = hud.state && hud.state.conv;
      if (!conv || conv.phase !== 'canceling') return false;
      const mainCid = getEffectiveMainConvId();
      if (mainCid && String(conv.id || '').toLowerCase() !== mainCid) return false;
      if (!document.hidden && detectDomBusy()) return false;
      return true;
    }

    function getCurrentWorkMs(now = Date.now()) {
      let ms = hud.turnWorkAccumMs || 0;
      if (hud.turnWorkLastTickMs > 0) {
        ms += Math.max(0, now - hud.turnWorkLastTickMs);
      }
      return ms;
    }

    function isDeepWorkNow(now = Date.now(), overrideCtxPct = null) {
      const conv = hud.state && hud.state.conv;
      const ctxPct = typeof overrideCtxPct === 'number'
        ? overrideCtxPct
        : (conv && typeof conv.contextPct === 'number' ? conv.contextPct : 0);
      return ctxPct > DEEP_CTX_THRESHOLD_PCT || getCurrentWorkMs(now) > DEEP_WORK_THRESHOLD_MS;
    }

    function computePetPose() {
      const now = Date.now();
      if (now < hud.pokeUntil) return 'poke';
      if (now < hud.easterUntil) return 'easter';
      if (isWaitingNow()) return 'ask';
      if (isThinkingNow()) return isDeepWorkNow(now) ? 'think_deep' : 'think_light';
      if (hud.doneState === 'done_deep' || hud.doneState === 'done_light') return hud.doneState;
      return 'idle';
    }

    function getPoolForPose(pose) {
      const f = hud.frames || {};
      const idlePool = Array.isArray(f.idle) ? f.idle : [];
      if (pose === 'idle') return idlePool;
      if (pose === 'think_deep') {
        const combined = [
          ...(Array.isArray(f.think_light) ? f.think_light : []),
          ...(Array.isArray(f.think_deep) ? f.think_deep : [])
        ];
        return combined.length > 0 ? combined : idlePool;
      }
      const pool = Array.isArray(f[pose]) ? f[pose] : [];
      return pool.length > 0 ? pool : idlePool;
    }

    function pickFrameForPose(pose, avoidCurrent = false) {
      const pool = getPoolForPose(pose);
      if (pool.length === 0) return '';
      if (pool.length === 1) return pool[0];
      if (avoidCurrent && hud.curFrameSrc) {
        const candidates = pool.filter((u) => u !== hud.curFrameSrc);
        if (candidates.length > 0) {
          return candidates[Math.floor(Math.random() * candidates.length)];
        }
      }
      return pool[Math.floor(Math.random() * pool.length)];
    }

    function applyFrameSrc(src) {
      if (!src) return;
      hud.curFrameSrc = src;
      const root = document.getElementById(IDS.petRoot);
      const img = root ? root.querySelector('.agt-frame') : null;
      if (img && img.getAttribute('src') !== src) {
        img.setAttribute('src', src);
      }
    }

    function clearPoseRotationTimer() {
      if (hud.rotateTimer) {
        clearTimeout(hud.rotateTimer);
        hud.rotateTimer = null;
      }
    }

    function clearIdleAutoPopTimer() {
      if (hud.idleAutoPopTimer) {
        clearTimeout(hud.idleAutoPopTimer);
        hud.idleAutoPopTimer = null;
      }
    }

    function clearStage2FallbackTimer() {
      if (hud.stage2FallbackTimer) {
        clearTimeout(hud.stage2FallbackTimer);
        hud.stage2FallbackTimer = null;
      }
    }

    function clearDoneSilentTimer() {
      if (hud.doneSilentClearTimer) {
        clearTimeout(hud.doneSilentClearTimer);
        hud.doneSilentClearTimer = null;
      }
    }

    function handleStage2AutoTimeout() {
      clearStage2FallbackTimer();
      if (hud.bubbleStage !== 2) return;
      if (hud.prefs.idleBubbleAutoPop !== false && (!hud.idleBubbleDismissed || hud.prefs.idleBubbleAlwaysAutoPop === true)) {
        hud.bubbleStage = 1;
        renderThoughtBubbleContent(true);
      } else {
        hud.bubbleStage = 0;
        renderThoughtBubbleContent(false);
      }
    }

    function resolvePoseRotateSec(pose) {
      if (pose === 'idle') {
        const rawIdle = Number(hud.prefs.idleRotateSec);
        if (Number.isFinite(rawIdle) && rawIdle <= 0) return 0;
        return [180, 300, 600].includes(Math.round(rawIdle))
          ? Math.round(rawIdle)
          : (Number.isFinite(rawIdle) ? Math.max(5, Math.min(60, Math.round(rawIdle))) : 30);
      }
      if (pose === 'think_light' || pose === 'think_deep') {
        const rawThink = Number(hud.prefs.thinkRotateSec);
        if (Number.isFinite(rawThink) && rawThink <= 0) return 0;
        return Number.isFinite(rawThink) ? Math.max(5, Math.min(30, Math.round(rawThink))) : 8;
      }
      return 0;
    }

    function canRotatePoseNow(pose) {
      return !document.hidden && resolvePoseRotateSec(pose) > 0 && getPoolForPose(pose).length > 1;
    }

    function armStage2FallbackIfNeeded() {
      clearStage2FallbackTimer();
      if (hud.bubbleStage !== 2) return;
      const noIdleRotation = resolvePoseRotateSec('idle') <= 0 || getPoolForPose('idle').length <= 1;
      if (!noIdleRotation) return;
      hud.stage2FallbackTimer = setTimeout(() => {
        hud.stage2FallbackTimer = null;
        handleStage2AutoTimeout();
      }, 60000);
    }

    function canAutoPopIdleBubble() {
      return (
        !hud.unmounted &&
        !isMinimizedMode() &&
        hud.prefs.idleBubbleAutoPop !== false &&
        (!hud.idleBubbleDismissed || hud.prefs.idleBubbleAlwaysAutoPop === true) &&
        hud.turnPhase === 'idle' &&
        !hud.doneState &&
        hud.bubbleStage === 0 &&
        !isThinkingNow() &&
        !isWaitingNow()
      );
    }

    function scheduleIdleBubbleAutoPop(delayMs = 5000) {
      clearIdleAutoPopTimer();
      if (!canAutoPopIdleBubble()) return;
      hud.idleAutoPopTimer = setTimeout(() => {
        hud.idleAutoPopTimer = null;
        if (!canAutoPopIdleBubble()) return;
        if (document.hidden) return;
        hud.bubbleStage = 1;
        hud.stage1Pair = rollIdleDialoguePair(false);
        hud.stage2IdleTicks = 0;
        renderThoughtBubbleContent(false);
        if (!hud.state || !hud.state.quota) {
          void requestQuotaUpdate('natural');
        }
      }, delayMs);
    }

    function schedulePoseRotation() {
      clearPoseRotationTimer();
      if (hud.unmounted || isMinimizedMode() || document.hidden) return;
      const pose = hud.curPose;
      const sec = resolvePoseRotateSec(pose);
      if (sec <= 0 || getPoolForPose(pose).length <= 1) {
        if (pose === 'idle') armStage2FallbackIfNeeded();
        return;
      }
      clearStage2FallbackTimer();
      hud.rotateTimer = setTimeout(() => {
        hud.rotateTimer = null;
        if (document.hidden || hud.curPose !== pose) return;
        const nextSrc = pickFrameForPose(pose, true);
        if (nextSrc) {
          applyFrameSrc(nextSrc);
          if (pose === 'idle' && !hud.panelMode) {
            if (hud.bubbleStage === 1) {
              hud.stage1Pair = rollIdleDialoguePair(false);
              renderThoughtBubbleContent(false);
            } else if (hud.bubbleStage === 2) {
              hud.stage2IdleTicks = (hud.stage2IdleTicks > 0 ? hud.stage2IdleTicks : 2) - 1;
              if (hud.stage2IdleTicks <= 0) {
                handleStage2AutoTimeout();
              }
            }
          } else if ((pose === 'think_light' || pose === 'think_deep') && hud.bubbleStage === 4 && !hud.panelMode) {
            if (hud.stage4PokeHold && Date.now() < hud.stage4PokeHoldUntil) {
              // Keep poke line during hold window; stage4PokeHoldTimer handles recovery
            } else {
              clearStage4PokeHold();
              const curBase = getStage4BaseMode(Date.now()) || (pose === 'think_deep' ? 'think_deep' : 'think_light');
              hud.stage4BaseMode = curBase;
              rollStage4Line(`${curBase}_normal`, Date.now());
              renderThoughtBubbleContent(true);
            }
          }
        }
        schedulePoseRotation();
      }, sec * 1000);
    }

    function clearTurnEndDebounce() {
      if (hud.turnEndDebounceTimer) {
        clearTimeout(hud.turnEndDebounceTimer);
        hud.turnEndDebounceTimer = null;
      }
    }

    function clearTransientPoseTimers() {
      if (hud.pokeTimer) {
        clearTimeout(hud.pokeTimer);
        hud.pokeTimer = null;
      }
      hud.pokeUntil = 0;
      if (hud.easterTimer) {
        clearTimeout(hud.easterTimer);
        hud.easterTimer = null;
      }
      hud.easterUntil = 0;
    }

    function resetDoneFieldsOnly() {
      clearDoneSilentTimer();
      hud.doneSeq += 1;
      hud.doneState = '';
      hud.turnSummary = null;
      hud.stage3DoneSpec = null;
      hud.stage3Flipped = false;
      hud.stage3DoneLine = '';
    }

    function exitDoneState(suppressCloseRender = false) {
      const hadDone =
        Boolean(hud.doneState) ||
        hud.bubbleStage === 3 ||
        Boolean(hud.turnSummary) ||
        Boolean(hud.stage3DoneSpec) ||
        hud.stage3Flipped;
      resetDoneFieldsOnly();
      if (hud.bubbleStage === 3) {
        hud.bubbleStage = 0;
      }
      if (hadDone) {
        updatePetPoseDom();
        if (!suppressCloseRender) {
          renderThoughtBubbleContent(false);
          scheduleIdleBubbleAutoPop(5000);
        }
        if (hud.panelMode === 'card') renderTelemetryCard();
      }
    }

    function extractConvCtxPct(conv) {
      if (!conv) return null;
      if (conv.contextPct !== null && conv.contextPct !== undefined && Number.isFinite(Number(conv.contextPct))) {
        return Math.max(0, Math.min(100, Number(conv.contextPct)));
      }
      const tok = Number(conv.contextTokens) || 0;
      const max = Number(conv.contextMaxTokens) > 0 ? Number(conv.contextMaxTokens) : GEMINI_FIXED_CONTEXT_MAX;
      return max > 0 ? Math.min(100, Math.round((tok / max) * 1000) / 10) : null;
    }

    function showTurnCompletionBubble(summary, withFade = false) {
      hud.turnSummary = summary;
      hud.bubbleStage = 3;
      hud.stage2IdleTicks = 0;
      renderThoughtBubbleContent(withFade);
    }

    function syncQuietSettlementPayload(res) {
      if (!res || !res.ok) return;
      if (res.quota) {
        hud.quotaFetchSettled = true;
      }
      if (!hud.state) {
        hud.state = {
          ok: true,
          ts: Date.now(),
          conv: null,
          quota: res.quota || null,
          plan: res.plan || { planName: '', rawPlanName: '' }
        };
      } else {
        if (res.quota) hud.state.quota = res.quota;
        if (res.plan) hud.state.plan = res.plan;
        if (typeof res.reportCount === 'number') hud.state.reportCount = res.reportCount;
        if (typeof res.reportsRev === 'number') hud.state.reportsRev = res.reportsRev;
      }
      if (typeof res.reportCount === 'number') hud.reportCount = res.reportCount;
      if (typeof res.reportsRev === 'number') hud.reportsRev = res.reportsRev;
      if (hud.panelMode === 'card') {
        renderTelemetryCard();
      } else if (hud.panelMode === 'history' && hud.reportsRev !== hud.loadedReportsRev) {
        void fetchAndRefreshReports();
      }
    }

    async function finalizeTurnEnd() {
      hud.turnEndDebounceTimer = null;
      if (hud.unmounted || isMinimizedMode() || hud.turnPhase !== 'ending') return;
      if (isThinkingNow() || isWaitingNow()) {
        hud.turnPhase = 'active';
        hud.turnWorkLastTickMs = (isThinkingNow() && !isCancelingNow()) ? Date.now() : 0;
        syncThinkingQuotaTimer();
        updatePetPoseDom();
        return;
      }

      const mySeq = ++hud.settleSeq;
      try {
        const targetConvId = document.hidden && hud.activeConvId && hud.activeConvId !== '__init__'
          ? hud.activeConvId
          : (detectActiveConvId() || (hud.activeConvId && hud.activeConvId !== '__init__' ? hud.activeConvId : ''));
        if (!targetConvId || (!document.hidden && detectActiveConvId() !== targetConvId)) {
          return;
        }

        const workMs = getCurrentWorkMs(Date.now());
        const res = await invokeIpcWithTimeout('geminitan-hud:settle-turn', { convId: targetConvId, workMs }, 6000);
        if (hud.unmounted || isMinimizedMode()) return;

        if (mySeq !== hud.settleSeq) {
          syncQuietSettlementPayload(res);
          return;
        }
        if (!document.hidden && detectActiveConvId() !== targetConvId) {
          syncQuietSettlementPayload(res);
          return;
        }

        if (res && res.stillActive && !res.report) {
          hud.turnPhase = 'active';
          hud.turnWorkLastTickMs = (isThinkingNow() && !isCancelingNow()) ? Date.now() : 0;
          syncThinkingQuotaTimer();
          updatePetPoseDom();
          return;
        }

        if (!res || !res.report) {
          if (isThinkingNow() || isWaitingNow()) {
            hud.turnPhase = 'active';
            hud.turnWorkLastTickMs = (isThinkingNow() && !isCancelingNow()) ? Date.now() : 0;
            syncThinkingQuotaTimer();
            updatePetPoseDom();
          }
          return;
        }

        syncQuietSettlementPayload(res);
        const report = res.report;

        if (isThinkingNow() || isWaitingNow()) {
          hud.turnPhase = 'idle';
          hud.turnWorkAccumMs = 0;
          hud.turnWorkLastTickMs = 0;
          resetStage4State(false);
          syncThinkingTransition();
          updatePetPoseDom();
          return;
        }

        const wasStage4 = hud.bubbleStage === 4;
        const effWorkMs = typeof report.workMs === 'number' ? report.workMs : workMs;
        hud.turnPhase = 'idle';
        hud.turnWorkAccumMs = 0;
        hud.turnWorkLastTickMs = 0;
        syncThinkingQuotaTimer();

        const curConv = hud.state && hud.state.conv;
        const finalCtxPct = typeof report.ctxPct === 'number'
          ? report.ctxPct
          : (curConv && typeof curConv.contextPct === 'number' ? curConv.contextPct : 0);
        const isDeep = finalCtxPct > DEEP_CTX_THRESHOLD_PCT || effWorkMs > DEEP_WORK_THRESHOLD_MS;

        playTurnTerminalSound({
          terminalState: report.terminalState,
          lastActMs: (curConv && curConv.lastActMs) || 0
        });

        const showBubble = hud.prefs.turnCostBubble !== false;
        clearDoneSilentTimer();
        hud.doneSeq += 1;
        hud.doneState = isDeep ? 'done_deep' : 'done_light';
        hud.stage3DoneSpec = {
          terminalState: (report && typeof report.terminalState === 'string' && report.terminalState) || 'ok',
          isDeep
        };
        hud.stage3Flipped = false;
        hud.stage3DoneLine = '';
        resetStage4State(!showBubble);

        if (showBubble) {
          showTurnCompletionBubble(report, !document.hidden && wasStage4);
        } else {
          const silentSeq = hud.doneSeq;
          hud.doneSilentClearTimer = setTimeout(() => {
            hud.doneSilentClearTimer = null;
            if (hud.doneSeq === silentSeq && hud.doneState && hud.turnPhase === 'idle') {
              exitDoneState();
            }
          }, 3000);
        }

        updatePetPoseDom(true);
      } catch {
        // Guaranteed recovery in finally
      } finally {
        if (!hud.unmounted && !isMinimizedMode() && mySeq === hud.settleSeq && hud.turnPhase === 'ending') {
          hud.turnPhase = 'idle';
          hud.turnWorkAccumMs = 0;
          hud.turnWorkLastTickMs = 0;
          syncThinkingQuotaTimer();
          resetStage4State(true);
          updatePetPoseDom();
          scheduleIdleBubbleAutoPop(5000);
        }
      }
    }

    function getStage4BaseMode(now = Date.now()) {
      if (hud.prefs.thinkingBubble === false) return '';
      if (isWaitingNow()) return 'ask';
      if (isThinkingNow()) return isDeepWorkNow(now) ? 'think_deep' : 'think_light';
      if (hud.turnPhase === 'ending') {
        return hud.stage4BaseMode || hud.stage4LastBaseMode || (isDeepWorkNow(now) ? 'think_deep' : 'think_light');
      }
      return '';
    }

    function clearStage4PokeHold() {
      if (hud.stage4PokeHoldTimer) {
        clearTimeout(hud.stage4PokeHoldTimer);
        hud.stage4PokeHoldTimer = null;
      }
      hud.stage4PokeHold = false;
      hud.stage4PokeHoldUntil = 0;
    }

    function armStage4PokeHold(now = Date.now()) {
      clearStage4PokeHold();
      const rawSec = Number(hud.prefs.thinkRotateSec);
      const clampedSec = Number.isFinite(rawSec) ? (rawSec <= 0 ? 0 : Math.min(30, rawSec)) : 8;
      const holdMs = Math.max(5000, clampedSec * 1000);
      hud.stage4PokeHold = true;
      hud.stage4PokeHoldUntil = now + holdMs;
      hud.stage4PokeHoldTimer = setTimeout(() => {
        hud.stage4PokeHoldTimer = null;
        hud.stage4PokeHold = false;
        hud.stage4PokeHoldUntil = 0;
        if (hud.bubbleStage !== 4) return;
        const ts = Date.now();
        const curBase = getStage4BaseMode(ts) || hud.stage4BaseMode;
        if (!curBase) return;
        hud.stage4BaseMode = curBase;
        rollStage4Line(`${curBase}_normal`, ts);
        renderThoughtBubbleContent(!document.hidden && !hud.panelMode);
        if (hud.curPose === 'think_light' || hud.curPose === 'think_deep') {
          schedulePoseRotation();
        }
      }, holdMs);
    }

    function resetStage4State(closeBubble = false) {
      const wasStage4 = hud.bubbleStage === 4;
      clearStage4PokeHold();
      hud.stage4BaseMode = '';
      hud.stage4LastBaseMode = '';
      hud.stage4TurnEvaluated = false;
      hud.stage4HadPreTurnBubble = false;
      hud.stage4Tpl = '';
      if (closeBubble && wasStage4) {
        hud.bubbleStage = 0;
        renderThoughtBubbleContent(false);
      }
    }

    function syncStage4State(now = Date.now()) {
      const baseMode = getStage4BaseMode(now);
      if (!baseMode) {
        resetStage4State(true);
        return;
      }
      hud.stage4LastBaseMode = baseMode;

      if (!hud.stage4TurnEvaluated) {
        hud.stage4TurnEvaluated = true;
        const hadPreBubble = hud.stage4HadPreTurnBubble;
        hud.stage4HadPreTurnBubble = false;
        const shouldOpen = hud.prefs.thinkingBubbleAutoPop !== false || hud.bubbleStage > 0 || hadPreBubble;
        if (shouldOpen) {
          const wasOpen = (hud.bubbleStage > 0 && hud.bubbleStage !== 4) || hadPreBubble;
          if (hud.doneState || hud.bubbleStage === 3) {
            resetDoneFieldsOnly();
          }
          hud.bubbleStage = 4;
          hud.stage4BaseMode = baseMode;
          clearStage4PokeHold();
          rollStage4Line(`${baseMode}_normal`, now);
          renderThoughtBubbleContent(wasOpen);
        }
        return;
      }

      if (hud.bubbleStage === 4) {
        if (hud.stage4BaseMode !== baseMode || !hud.stage4Tpl) {
          const hadPrev = Boolean(hud.stage4BaseMode && hud.stage4Tpl);
          hud.stage4BaseMode = baseMode;
          clearStage4PokeHold();
          rollStage4Line(`${baseMode}_normal`, now);
          renderThoughtBubbleContent(hadPrev);
        }
      }
    }

    function getMainDomUserStepNodes() {
      try {
        if (document.hidden || !hud.convSwitchSettled) return [];
        const mainCid = getEffectiveMainConvId();
        if (!mainCid) return [];
        const activeView = getActiveConversationView(extractUrlConvId() || mainCid);
        if (!activeView) return [];
        return queryMainViewAll('[data-testid="user-input-step"]', activeView, mainCid);
      } catch {
        return [];
      }
    }

    function peekLastMainUserNode() {
      const nodes = getMainDomUserStepNodes();
      return nodes.length > 0 ? nodes[nodes.length - 1] : null;
    }

    function consumeCurrentMainUserNodes() {
      hud.idleReanchorCandidate = null;
      if (document.hidden || !hud.convSwitchSettled) {
        return hud.lastConsumedUserNode;
      }
      const nodes = getMainDomUserStepNodes();
      for (let i = 0; i < nodes.length; i++) {
        hud.consumedUserNodes.add(nodes[i]);
      }
      const lastNode = nodes.length > 0 ? nodes[nodes.length - 1] : null;
      hud.lastConsumedUserNode = lastNode;
      return lastNode;
    }

    function hasUnconsumedMainUserTail() {
      if (document.hidden || !hud.convSwitchSettled) return false;
      const curLastNode = peekLastMainUserNode();
      return Boolean(
        curLastNode &&
        curLastNode !== hud.lastConsumedUserNode &&
        !hud.consumedUserNodes.has(curLastNode)
      );
    }

    function getAlignedBackendWorkMs() {
      if (!hud.convSwitchSettled) return 0;
      const conv = hud.state && hud.state.conv;
      if (!conv || (!conv.isThinking && !conv.waitState)) return 0;
      const mainCid = getEffectiveMainConvId();
      if (!mainCid || String(conv.id || '').toLowerCase() !== mainCid) return 0;
      const ms = Number(conv.workMs);
      return Number.isFinite(ms) && ms > 0 ? ms : 0;
    }

    function syncThinkingTransition() {
      const now = Date.now();
      const waiting = isWaitingNow();
      const thinking = !waiting && isThinkingNow();
      const canceling = isCancelingNow();
      const active = thinking || waiting;
      const seededSilent = hud.justSeededExistingActive;
      hud.justSeededExistingActive = false;

      if (!waiting) {
        hud.waitSinceMs = 0;
      } else if (!hud.waitSinceMs) {
        hud.waitSinceMs = now;
      }

      if (thinking) {
        hud.waitEdgeSeeded = true;
        hud.wasWaiting = false;
      } else if (!hud.waitEdgeSeeded) {
        hud.wasWaiting = waiting;
      } else if (!waiting) {
        hud.wasWaiting = false;
      } else if (!hud.wasWaiting && (document.hidden || now - hud.waitSinceMs >= ASK_CONFIRM_MS)) {
        let suppressStaleAsk = false;
        if (hud.hiddenTurnMuted) {
          const curConv = hud.state && hud.state.conv;
          const lastActMs = Number(curConv && curConv.lastActMs) || 0;
          if (lastActMs > 0 && now - lastActMs > 3000) {
            suppressStaleAsk = true;
          }
          hud.hiddenTurnMuted = false;
        }
        if (!suppressStaleAsk && now - hud.lastAskSoundAt >= 1200) {
          hud.lastAskSoundAt = now;
          playSound('ask');
        }
        hud.wasWaiting = true;
      }

      const trackedWorkMs = active ? getAlignedBackendWorkMs() : 0;

      if (thinking && !canceling) {
        if (hud.turnWorkLastTickMs > 0) {
          hud.turnWorkAccumMs += Math.max(0, now - hud.turnWorkLastTickMs);
        }
        hud.turnWorkLastTickMs = now;
      } else if (hud.turnWorkLastTickMs > 0) {
        hud.turnWorkAccumMs += Math.max(0, now - hud.turnWorkLastTickMs);
        hud.turnWorkLastTickMs = 0;
      }
      if (trackedWorkMs > hud.turnWorkAccumMs) {
        hud.turnWorkAccumMs = trackedWorkMs;
      }

      if (active) {
        if (hud.turnPhase === 'ending') {
          const settleRpcInFlight = hud.turnEndDebounceTimer === null;
          clearTurnEndDebounce();
          const hasNewUserTurn = !canceling && (hud.newBlankConvTransition || hasUnconsumedMainUserTail());
          if (!canceling && (hasNewUserTurn || settleRpcInFlight)) {
            hud.settleSeq += 1;
            hud.idleBubbleDismissed = false;
            clearIdleAutoPopTimer();
            clearStage2FallbackTimer();
            clearDoneSilentTimer();
            hud.newBlankConvTransition = false;
            if (!document.hidden) {
              consumeCurrentMainUserNodes();
            }
            if (thinking && hud.thinkEdgeSeeded && !seededSilent) {
              if (now - hud.lastStartSoundAt >= 600) {
                hud.lastStartSoundAt = now;
                playSound(hasNewUserTurn ? 'turn_start' : 'bg_start');
              }
            }
            hud.thinkEdgeSeeded = true;
            const hadPreBubble = hud.bubbleStage > 0;
            if (hud.doneState || hud.bubbleStage === 3) {
              exitDoneState(hadPreBubble && hud.prefs.thinkingBubble !== false);
            }
            hud.stage4HadPreTurnBubble = hadPreBubble;
            hud.stage4TurnEvaluated = false;
            hud.turnPhase = 'active';
            hud.turnWorkAccumMs = hasNewUserTurn ? 0 : trackedWorkMs;
            hud.turnWorkLastTickMs = thinking ? now : 0;
            if (!document.hidden) {
              void refreshContextOnly();
            }
          } else {
            hud.turnPhase = 'active';
            hud.turnWorkLastTickMs = (thinking && !canceling) ? now : 0;
          }
        } else if (hud.turnPhase === 'idle') {
          hud.idleBubbleDismissed = false;
          clearIdleAutoPopTimer();
          clearStage2FallbackTimer();
          clearDoneSilentTimer();
          if (canceling) {
            hud.thinkEdgeSeeded = true;
            hud.turnPhase = 'active';
            hud.turnWorkAccumMs = trackedWorkMs;
            hud.turnWorkLastTickMs = 0;
          } else {
            const hasNewUserTurn = hud.newBlankConvTransition || hasUnconsumedMainUserTail();
            hud.newBlankConvTransition = false;
            if (!document.hidden) {
              consumeCurrentMainUserNodes();
            }
            if (thinking && hud.thinkEdgeSeeded && !seededSilent) {
              if (now - hud.lastStartSoundAt >= 600) {
                hud.lastStartSoundAt = now;
                playSound(hasNewUserTurn ? 'turn_start' : 'bg_start');
              }
            }
            hud.thinkEdgeSeeded = true;

            const hadPreBubble = hud.bubbleStage > 0;
            const suppressClose = hadPreBubble && hud.prefs.thinkingBubble !== false;
            exitDoneState(suppressClose);
            hud.stage4HadPreTurnBubble = hadPreBubble;
            hud.stage4TurnEvaluated = false;
            hud.turnPhase = 'active';
            hud.turnWorkAccumMs = trackedWorkMs;
            hud.turnWorkLastTickMs = thinking ? now : 0;
            const needTurnQuotaBaseline =
              hud.prefs.turnCostBubble !== false &&
              (hud.prefs.turnQuotaMode || 'standard') !== 'off';
            if (needTurnQuotaBaseline && (!hud.state || !hud.state.quota)) {
              void requestQuotaUpdate('natural');
            }
            if (!document.hidden) {
              void refreshContextOnly();
            }
          }
        } else if (!canceling && !document.hidden && hasUnconsumedMainUserTail()) {
          consumeCurrentMainUserNodes();
        }
      } else if (hud.turnPhase === 'active') {
        hud.turnPhase = 'ending';
        clearTurnEndDebounce();
        if (document.hidden) {
          void finalizeTurnEnd();
        } else {
          hud.turnEndDebounceTimer = setTimeout(() => {
            void finalizeTurnEnd();
          }, TURN_END_DEBOUNCE_MS);
        }
      }

      syncStage4State(now);
      syncThinkingQuotaTimer();
    }

    function triggerEaster(ms = 3000) {
      hud.easterUntil = Date.now() + ms;
      if (hud.easterTimer) clearTimeout(hud.easterTimer);
      hud.easterTimer = setTimeout(() => {
        hud.easterTimer = null;
        syncThinkingTransition();
        updatePetPoseDom();
      }, ms + 30);
      updatePetPoseDom(true);
    }

    function updatePetPoseDom(forceReRoll = false) {
      const root = document.getElementById(IDS.petRoot);
      if (!root) return;
      syncStage4State();
      if (hud.doneState && hud.bubbleStage !== 3 && !hud.doneSilentClearTimer) {
        resetDoneFieldsOnly();
        if (hud.bubbleStage === 0) {
          scheduleIdleBubbleAutoPop(5000);
        }
      }
      const nextPose = computePetPose();
      const poseChanged = hud.curPose !== nextPose || root.getAttribute('data-pose') !== nextPose;
      if (poseChanged || forceReRoll || !hud.curFrameSrc) {
        const prevPose = hud.curPose;
        hud.curPose = nextPose;
        root.setAttribute('data-pose', nextPose);
        const avoidCurrent = !forceReRoll &&
          ((prevPose === 'think_light' && nextPose === 'think_deep') ||
           (prevPose === 'think_deep' && nextPose === 'think_light'));
        const nextSrc = pickFrameForPose(nextPose, avoidCurrent);
        if (nextSrc) applyFrameSrc(nextSrc);
        schedulePoseRotation();
      } else if (!hud.rotateTimer && canRotatePoseNow(nextPose)) {
        schedulePoseRotation();
      }
    }

    function getQuotaMetrics() {
      const conv = hud.state && hud.state.conv;
      const quota = hud.state && hud.state.quota;
      const groups = (quota && Array.isArray(quota.groups)) ? quota.groups : [];
      const hasActiveConv = hasActiveConversation(conv);
      const modelHint = hasActiveConv && conv
        ? `${conv.modelLabel || ''} ${conv.modelEnum || ''}`.trim()
        : '';
      const rawFamily = classifyModelFamily(modelHint);
      const targetFamily = rawFamily || 'gemini';
      let activeGrp = null;
      let matchError = '';
      if (rawFamily === 'unknown') {
        matchError = 'unknown_model';
      } else if (groups.length > 0) {
        activeGrp = groups.find((g) => doesQuotaGroupMatchFamily(g, targetFamily)) || null;
        if (!activeGrp) {
          matchError = 'missing_group';
        }
      }
      const fiveH = activeGrp && Array.isArray(activeGrp.buckets)
        ? (activeGrp.buckets.find((b) => b.windowKind === '5h') || activeGrp.buckets[0] || null)
        : null;
      const weekly = activeGrp && Array.isArray(activeGrp.buckets)
        ? activeGrp.buckets.find((b) => b.windowKind === 'weekly')
        : null;
      return { conv, groups, activeGrp, fiveH, weekly, rawFamily, targetFamily, matchError };
    }

    // ---- Dialogue Engine v3.2.1 (329-Pool Probability Tree + Capped FIFO Taboo Ring + 12 Vars) ----
    const COOLDOWN_RATIO = 0.20;
    const MAX_COOLDOWN_WINDOW = 10;
    const DIALOGUE_VAR_RE = /\{(user_name|pats|user_birthday|bg_count|p5|pw|t5|tw|ctx|tok|steps|work)\}/g;

    function getCooldownWindowSize(unlockedCount) {
      if (unlockedCount <= 1) return 0;
      if (unlockedCount <= 4) return 1;
      if (unlockedCount <= 10) return 2;
      return Math.min(Math.round(unlockedCount * COOLDOWN_RATIO), MAX_COOLDOWN_WINDOW);
    }

    function getRawPoolArray(poolKey) {
      const pools = hud.dialogues && hud.dialogues.pools;
      const arr = pools && pools[poolKey];
      return Array.isArray(arr) ? arr : null;
    }

    function parsePoolEntriesFromArray(arr, kind, patCount, renderFilter) {
      if (!Array.isArray(arr) || arr.length === 0) return [];
      const pats = Math.max(0, Math.floor(Number(patCount) || 0));
      const out = [];
      if (kind === 'pair') {
        for (let i = 0; i < arr.length; i++) {
          const item = arr[i];
          if (!Array.isArray(item) || item.length < 2) continue;
          const frontTpl = typeof item[0] === 'string' ? item[0].trim() : '';
          const backTpl = typeof item[1] === 'string' ? item[1].trim() : '';
          if (!frontTpl || !backTpl) continue;
          const rawMin = item.length >= 3 && typeof item[2] === 'number' && Number.isFinite(item[2]) ? item[2] : 0;
          if (rawMin > pats) continue;
          if (typeof renderFilter === 'function' && (!renderFilter(frontTpl) || !renderFilter(backTpl))) continue;
          out.push({ rawIdx: i, frontTpl, backTpl });
        }
      } else {
        for (let i = 0; i < arr.length; i++) {
          const item = arr[i];
          let tpl = '';
          let rawMin = 0;
          if (typeof item === 'string') {
            tpl = item.trim();
          } else if (Array.isArray(item) && item.length >= 1 && typeof item[0] === 'string') {
            tpl = item[0].trim();
            if (item.length >= 2 && typeof item[1] === 'number' && Number.isFinite(item[1])) {
              rawMin = item[1];
            }
          }
          if (!tpl || rawMin > pats) continue;
          if (typeof renderFilter === 'function' && !renderFilter(tpl)) continue;
          out.push({ rawIdx: i, tpl });
        }
      }
      return out;
    }

    function getEligiblePoolEntries(poolKey, kind, patCount, renderFilter) {
      return parsePoolEntriesFromArray(getRawPoolArray(poolKey), kind, patCount, renderFilter);
    }

    function hasViablePool(poolKey, kind, patCount, renderFilter) {
      return getEligiblePoolEntries(poolKey, kind, patCount, renderFilter).length > 0;
    }

    function drawFromEligibleEntries(tabooKey, eligible) {
      const N = eligible.length;
      if (N === 0) return null;
      const K = getCooldownWindowSize(N);
      const Q = hud.dialogueTaboo[tabooKey] || (hud.dialogueTaboo[tabooKey] = []);
      while (Q.length > K) {
        Q.shift();
      }
      const candidates = K > 0 ? eligible.filter((e) => !Q.includes(e.rawIdx)) : eligible;
      const pool = candidates.length > 0 ? candidates : eligible;
      const picked = pool[Math.floor(Math.random() * pool.length)];
      if (K > 0) {
        while (Q.length >= K) {
          Q.shift();
        }
        Q.push(picked.rawIdx);
      }
      return picked;
    }

    function drawFromPool(poolKey, kind, patCount, renderFilter) {
      const eligible = getEligiblePoolEntries(poolKey, kind, patCount, renderFilter);
      if (eligible.length === 0) return null;
      return drawFromEligibleEntries(poolKey, eligible);
    }

    function drawFromFallbackArray(fbKey, arr, kind) {
      const eligible = parsePoolEntriesFromArray(arr, kind, 0, null);
      if (eligible.length === 0) return null;
      return drawFromEligibleEntries(`__fb:${fbKey}`, eligible);
    }

    function matchNumericTier(val, tiers) {
      if (val === null || val === undefined || val === '' || typeof val === 'boolean') return null;
      const num = Number(val);
      if (!Number.isFinite(num) || !Array.isArray(tiers)) return null;
      for (let i = 0; i < tiers.length; i++) {
        const t = tiers[i];
        if (!t || !t.key) continue;
        if (typeof t.gt === 'number' && !(num > t.gt)) continue;
        if (typeof t.gte === 'number' && !(num >= t.gte)) continue;
        if (typeof t.lt === 'number' && !(num < t.lt)) continue;
        if (typeof t.lte === 'number' && !(num <= t.lte)) continue;
        return t.key;
      }
      return null;
    }

    function resolveEffectiveScheduleMode(now) {
      const mode = hud.prefs.scheduleMode;
      if (mode === 'work' || mode === 'chill') return mode;
      const d = now.getDay();
      const h = now.getHours();
      const inWorkWeek = (d === 1 && h >= 8) || (d >= 2 && d <= 4) || (d === 5 && h < 19);
      return inWorkWeek ? 'work' : 'chill';
    }

    function matchScheduleSlot(now, rules, effMode) {
      if (!rules || !rules.dayMap || !rules.timeSlots) return null;
      const dayInfo = rules.dayMap[String(now.getDay())];
      if (!dayInfo || !dayInfo.dayType || !dayInfo.dayKey) return null;
      const use10 = effMode === 'work' && dayInfo.dayType === 'weekday';
      const slots = use10 ? rules.timeSlots.slots_10 : rules.timeSlots.slots_9;
      if (!Array.isArray(slots)) return null;
      const hr = now.getHours();
      for (let i = 0; i < slots.length; i++) {
        const s = slots[i];
        if (s && typeof s.startHour === 'number' && typeof s.endHour === 'number' && hr >= s.startHour && hr < s.endHour) {
          return { dayType: dayInfo.dayType, dayKey: dayInfo.dayKey, slotKey: s.key };
        }
      }
      return null;
    }

    function formatMonthDay(now) {
      const mm = String(now.getMonth() + 1).padStart(2, '0');
      const dd = String(now.getDate()).padStart(2, '0');
      return `${mm}-${dd}`;
    }

    function isLeapYear(y) {
      return (y % 4 === 0 && y % 100 !== 0) || (y % 400 === 0);
    }

    function resolveSeasonKey(now, seasons) {
      if (!Array.isArray(seasons)) return null;
      const mmdd = formatMonthDay(now);
      for (let i = 0; i < seasons.length; i++) {
        const s = seasons[i];
        if (!s || !s.key || typeof s.start !== 'string' || typeof s.end !== 'string') continue;
        if (s.start <= s.end) {
          if (mmdd >= s.start && mmdd <= s.end) return s.key;
        } else {
          if (mmdd >= s.start || mmdd <= s.end) return s.key;
        }
      }
      return null;
    }

    function resolveActiveBirthdayPools(now, rules) {
      const mmdd = formatMonthDay(now);
      const geminiAnchor = (rules && rules.birthdays && typeof rules.birthdays.gemini === 'string' && rules.birthdays.gemini)
        ? rules.birthdays.gemini
        : '12-06';
      const ub = typeof hud.prefs.userBirthday === 'string' ? hud.prefs.userBirthday.trim() : '';
      const userActive = Boolean(
        ub && (mmdd === ub || (ub === '02-29' && !isLeapYear(now.getFullYear()) && mmdd === '02-28'))
      );
      return {
        user: userActive,
        gemini: mmdd === geminiAnchor
      };
    }

    let _holidayStageCache = { key: '', rulesRef: null, stages: null };

    function resolveActiveHolidayStages(now, rules, effMode) {
      const holidays = rules && rules.holidays;
      if (!holidays || typeof holidays !== 'object') {
        return { day: [], vacation: [], warmup: [] };
      }
      const y = now.getFullYear();
      const mmdd = formatMonthDay(now);
      const cacheKey = `${y}-${mmdd}|${effMode}`;
      if (_holidayStageCache.key === cacheKey && _holidayStageCache.rulesRef === holidays && _holidayStageCache.stages) {
        return _holidayStageCache.stages;
      }

      const todayDay = Math.floor(Date.UTC(y, now.getMonth(), now.getDate()) / 86400000);
      const daySet = new Set();
      const vacationSet = new Set();
      const warmupSet = new Set();

      for (const clusterKey of Object.keys(holidays)) {
        const cfg = holidays[clusterKey];
        if (!cfg || typeof cfg !== 'object') continue;
        const hasEve = Boolean(cfg.hasEveDay);
        const vacDays = Number(cfg.vacationDays) > 0 ? Math.floor(Number(cfg.vacationDays)) : 0;
        const warmDays = Number(cfg.warmupDays) > 0 ? Math.floor(Number(cfg.warmupDays)) : 0;
        const eveOff = hasEve ? 1 : 0;

        let hitDay = false;
        let hitEve = false;
        let hitVac = false;
        let hitWarm = false;

        for (let yr = y - 1; yr <= y + 1; yr++) {
          let anchors = [];
          if (typeof cfg.anchor === 'string' && cfg.anchor) {
            anchors = [cfg.anchor];
          } else if (cfg.anchorsByYear && typeof cfg.anchorsByYear === 'object') {
            const rawAnchor = cfg.anchorsByYear[String(yr)];
            if (typeof rawAnchor === 'string' && rawAnchor) {
              anchors = [rawAnchor];
            } else if (Array.isArray(rawAnchor)) {
              anchors = rawAnchor.filter((a) => typeof a === 'string' && a);
            }
          }
          for (let ai = 0; ai < anchors.length; ai++) {
            const parts = anchors[ai].split('-');
            if (parts.length !== 2) continue;
            const am = Number(parts[0]);
            const ad = Number(parts[1]);
            if (!Number.isFinite(am) || !Number.isFinite(ad)) continue;
            const anchorDay = Math.floor(Date.UTC(yr, am - 1, ad) / 86400000);
            const delta = todayDay - anchorDay;
            if (delta === 0) {
              hitDay = true;
            } else if (hasEve && delta === -1) {
              hitEve = true;
            } else if (vacDays > 0 && delta >= 1 && delta <= vacDays) {
              hitVac = true;
            } else if (warmDays > 0 && delta >= -(warmDays + eveOff) && delta <= -(1 + eveOff)) {
              hitWarm = true;
            }
          }
        }

        if (hitDay) {
          daySet.add(`holiday.${clusterKey}.day.${effMode}`);
        } else if (hitEve) {
          daySet.add(`holiday.${clusterKey}.eve_day.${effMode}`);
        } else if (hitVac) {
          vacationSet.add(`holiday.${clusterKey}.vacation.${effMode}`);
        } else if (hitWarm) {
          warmupSet.add(`holiday.${clusterKey}.warmup.${effMode}`);
        }
      }

      const stages = {
        day: Array.from(daySet),
        vacation: Array.from(vacationSet),
        warmup: Array.from(warmupSet)
      };
      _holidayStageCache = { key: cacheKey, rulesRef: holidays, stages };
      return stages;
    }

    const DEFAULT_PACE_GATES_5H = { remGt: 0, remLt: 99, minsGt: 5, minsLt: 290 };
    const DEFAULT_PACE_GATES_WEEK = { remGt: 0, remLt: 99, hrsGt: 1.5, hrsLt: 167 };
    const DEFAULT_PACE_TIERS = [
      { key: 'surplus', gt: 10 },
      { key: 'balanced', gte: -10, lte: 10 },
      { key: 'deficit', lt: -10 }
    ];
    const WEEK_PACE_TOLERANCE_MAP = {
      sensitive: 10,
      balanced: 15,
      workday: 20
    };
    const WEEK_PACE_HINTS = {
      sensitive: '±10% 容差范围，适用于每周 7 日均衡使用或弹性松散工作者（自雇 | 自由职业）',
      balanced: '±15% 容差范围（推荐），适用于每周 5 个工作日为主，兼有灵活周末、居家或远程办公者',
      workday: '±20% 容差范围，适用于固定每周工作 5 日、无居家或周末办公的传统工作者'
    };
    const PACE_TIER_LABELS = {
      surplus: '宽裕',
      balanced: '均衡',
      deficit: '过快'
    };

    function evalPace5h(rem5, mins5, rules) {
      if (rem5 === null || rem5 === undefined || !Number.isFinite(rem5)) return null;
      if (mins5 === null || mins5 === undefined || !Number.isFinite(mins5)) return null;
      const r = rules || (hud.dialogues && hud.dialogues.rules) || null;
      const g = (r && r.paceGates && r.paceGates.fiveH) || DEFAULT_PACE_GATES_5H;
      if (!(rem5 > Number(g.remGt ?? 0) && rem5 < Number(g.remLt ?? 99))) return null;
      if (!(mins5 > Number(g.minsGt ?? 5) && mins5 < Number(g.minsLt ?? 290))) return null;
      const exp = (mins5 / 300) * 100;
      const delta = rem5 - exp;
      const tiers = (r && Array.isArray(r.paceTiers) && r.paceTiers.length > 0) ? r.paceTiers : DEFAULT_PACE_TIERS;
      const tier = matchNumericTier(delta, tiers);
      return tier ? { exp, delta, tier } : null;
    }

    function evalPaceWeek(remW, hrsW, rules) {
      if (remW === null || remW === undefined || !Number.isFinite(remW)) return null;
      if (hrsW === null || hrsW === undefined || !Number.isFinite(hrsW)) return null;
      const r = rules || (hud.dialogues && hud.dialogues.rules) || null;
      const g = (r && r.paceGates && r.paceGates.week) || DEFAULT_PACE_GATES_WEEK;
      if (!(remW > Number(g.remGt ?? 0) && remW < Number(g.remLt ?? 99))) return null;
      if (!(hrsW > Number(g.hrsGt ?? 1.5) && hrsW < Number(g.hrsLt ?? 167))) return null;
      const exp = (hrsW / 168) * 100;
      const delta = remW - exp;
      const mode = hud.prefs && hud.prefs.weekPaceMode;
      const tol = Object.prototype.hasOwnProperty.call(WEEK_PACE_TOLERANCE_MAP, mode)
        ? WEEK_PACE_TOLERANCE_MAP[mode]
        : 15;
      const tier = delta > tol ? 'surplus' : (delta < -tol ? 'deficit' : 'balanced');
      return { exp, delta, tier };
    }

    function pickWeightedChild(children) {
      let total = 0;
      for (let i = 0; i < children.length; i++) total += children[i].weight;
      if (!(total > 0)) return children[0];
      let r = Math.random() * total;
      for (let i = 0; i < children.length; i++) {
        r -= children[i].weight;
        if (r <= 0) return children[i];
      }
      return children[children.length - 1];
    }

    function drillToLeaf(node) {
      let cur = node;
      while (cur && Array.isArray(cur.children)) {
        if (cur.children.length === 0) return null;
        cur = pickWeightedChild(cur.children);
      }
      return cur && cur.poolKey ? cur : null;
    }

    function buildQuotaBubbleContext(activeGrp, fiveH, weekly, matchError = '') {
      const grpShort = activeGrp
        ? String(activeGrp.label || 'Gemini').replace(/\s*models?\s*/gi, '').trim()
        : (matchError ? '未匹配' : 'Gemini');
      const rem5 = fiveH && typeof fiveH.remainingPct === 'number' ? fiveH.remainingPct : null;
      const remW = weekly && typeof weekly.remainingPct === 'number' ? weekly.remainingPct : null;
      const rem5Str = rem5 !== null ? `${rem5}%` : '—';
      const remWStr = remW !== null ? `${remW}%` : '—';
      const diff5 = getResetDiffMs(fiveH);
      const diffW = getResetDiffMs(weekly);
      const mins5 = diff5 !== null && Number.isFinite(diff5) ? diff5 / 60000 : null;
      const hrsW = diffW !== null && Number.isFinite(diffW) ? diffW / 3600000 : null;
      const reset5Str = fmtReset5h(diff5);
      const resetWStr = fmtResetWeek(diffW);
      return {
        grpShort,
        rem5,
        remW,
        diff5,
        diffW,
        rem5Str,
        remWStr,
        reset5Str,
        resetWStr,
        tier5: quotaTier(rem5),
        tierW: quotaTier(remW),
        reset5Tier: quotaResetTier('5h', diff5),
        resetWTier: quotaResetTier('weekly', diffW),
        pace5: evalPace5h(rem5, mins5),
        paceW: evalPaceWeek(remW, hrsW)
      };
    }

    function fmtWorkDuration(ms) {
      const totalSec = Math.max(0, Math.floor((Number(ms) || 0) / 1000));
      if (totalSec < 60) return `${totalSec}秒`;
      const mins = Math.floor(totalSec / 60);
      const secs = totalSec % 60;
      if (mins < 60) return secs > 0 ? `${mins}分${secs}秒` : `${mins}分钟`;
      const hrs = Math.floor(mins / 60);
      const remMins = mins % 60;
      return remMins > 0 ? `${hrs}小时${remMins}分` : `${hrs}小时`;
    }

    function buildThinkingDialogueContext(workStr) {
      const { conv, activeGrp, fiveH, weekly, matchError } = getQuotaMetrics();
      const qCtx = buildQuotaBubbleContext(activeGrp, fiveH, weekly, matchError);
      const rawCtxPct = extractConvCtxPct(conv);
      const ctxPctInt = rawCtxPct !== null ? Math.round(rawCtxPct) : 0;
      const ctxTok = conv ? (Number(conv.contextTokens) || 0) : 0;
      const steps = conv ? (Number(conv.steps) || 0) : 0;
      return {
        ...qCtx,
        ctxStr: `${ctxPctInt}%`,
        tokStr: fmtTok(ctxTok),
        stepsStr: String(steps),
        workStr: workStr || fmtWorkDuration(getCurrentWorkMs())
      };
    }

    function isThinkingLineRenderable(tpl, m) {
      if (typeof tpl !== 'string' || !tpl.trim()) return false;
      const c = m || {};
      if (tpl.includes('{p5}') && (c.rem5 === null || c.rem5 === undefined)) return false;
      if (tpl.includes('{pw}') && (c.remW === null || c.remW === undefined)) return false;
      if (tpl.includes('{t5}') && (c.diff5 === null || c.diff5 === undefined)) return false;
      if (tpl.includes('{tw}') && (c.diffW === null || c.diffW === undefined)) return false;
      return true;
    }

    function formatUserBirthdayChinese(raw) {
      if (typeof raw !== 'string') return '';
      const m = raw.trim().match(/^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/);
      if (!m) return '';
      return `${Number(m[1])}月${Number(m[2])}日`;
    }

    function formatDialogueVars(tpl, ctx) {
      if (typeof tpl !== 'string' || !tpl) return '';
      if (!tpl.includes('{')) return tpl;
      const c = ctx || {};
      const rawName = typeof hud.prefs.userName === 'string' ? hud.prefs.userName.trim() : '';
      const userName = rawName || '搭档';
      const patsStr = String(Math.max(0, Math.floor(Number(hud.prefs.patCount) || 0)));
      return tpl.replace(DIALOGUE_VAR_RE, (full, key) => {
        switch (key) {
          case 'user_name': return userName;
          case 'pats': return patsStr;
          case 'user_birthday': return formatUserBirthdayChinese(hud.prefs.userBirthday);
          case 'bg_count':
            return String(typeof c.bgCount === 'number' && Number.isFinite(c.bgCount) ? Math.max(0, Math.floor(c.bgCount)) : 0);
          case 'p5': return c.rem5Str ?? '—';
          case 'pw': return c.remWStr ?? '—';
          case 't5': return c.reset5Str ?? '—';
          case 'tw': return c.resetWStr ?? '—';
          case 'ctx': return c.ctxStr ?? '0%';
          case 'tok': return c.tokStr ?? '0';
          case 'steps': return c.stepsStr ?? '0';
          case 'work': return c.workStr ?? '0秒';
          default: return full;
        }
      });
    }

    function rollIdleDialoguePair(isEaster = false) {
      const patCount = Math.max(0, Math.floor(Number(hud.prefs.patCount) || 0));
      const now = new Date();
      const bgSummary = getBgStarSummary();
      const bgCount = Math.max(0, Math.floor(Number(bgSummary.count) || 0));
      const { activeGrp, fiveH, weekly, matchError } = getQuotaMetrics();
      const qCtx = buildQuotaBubbleContext(activeGrp, fiveH, weekly, matchError);
      const renderFilter = (tpl) => isThinkingLineRenderable(tpl, qCtx);

      const data = hud.dialogues;
      const rules = (data && data.rules) || {};
      const routing = (data && data.routing) || {};
      const msTier = matchNumericTier(patCount, rules.milestoneTiers);
      const msPoolKey = msTier ? `milestone.${msTier}` : '';

      if (isEaster) {
        const easterCfg = routing.idle_easter_entry || {};
        const ieCfg = easterCfg.idle_easter || {};
        const msCfg = easterCfg.milestone || {};
        const ieWeight = Number(ieCfg.weight ?? 0.985);
        const msWeight = Number(msCfg.weight ?? 0.015);
        const candidates = [];
        if (ieWeight > 0 && hasViablePool('idle_easter', 'pair', patCount, renderFilter)) {
          candidates.push({ weight: ieWeight, poolKey: 'idle_easter', tag: ieCfg.tag || 'memorial' });
        }
        if (msPoolKey && msWeight > 0 && hasViablePool(msPoolKey, 'pair', patCount, renderFilter)) {
          candidates.push({ weight: msWeight, poolKey: msPoolKey, tag: msCfg.tag || 'memorial' });
        }
        if (candidates.length > 0) {
          const leaf = pickWeightedChild(candidates);
          const drawn = leaf ? drawFromPool(leaf.poolKey, 'pair', patCount, renderFilter) : null;
          if (drawn) {
            return {
              frontTpl: drawn.frontTpl,
              backTpl: drawn.backTpl,
              tag: leaf.tag || 'memorial',
              bgCount
            };
          }
        }
        const fb = drawFromFallbackArray('idle_easter', FALLBACK_IDLE_EASTER_PAIRS, 'pair') || {
          frontTpl: FALLBACK_IDLE_EASTER_PAIRS[0][0],
          backTpl: FALLBACK_IDLE_EASTER_PAIRS[0][1]
        };
        return { frontTpl: fb.frontTpl, backTpl: fb.backTpl, tag: 'memorial', bgCount };
      }

      const idleCfg = routing.idle || {};
      const mainCfg = idleCfg.mainTree || {};
      const effMode = resolveEffectiveScheduleMode(now);
      const mainChildren = [];

      // 1. general_group (0.5, fixed_cutout_with_residual)
      const ggCfg = mainCfg.general_group || {};
      const ggWeight = Number(ggCfg.weight ?? 0.5);
      if (ggWeight > 0) {
        const fixedCfg = ggCfg.fixedShares || {};
        const ggChildren = [];
        let usedShare = 0;

        // 1a. birthday (share: 0.25, tag: memorial)
        const bCfg = fixedCfg.birthday || {};
        const bShare = Number(bCfg.share ?? 0.25);
        if (bShare > 0) {
          const bTag = bCfg.tag || 'memorial';
          const bKidsCfg = bCfg.children || {};
          const activeB = resolveActiveBirthdayPools(now, rules);
          const bChildren = [];
          const uW = Number((bKidsCfg.user && bKidsCfg.user.weight) ?? 0.5);
          const gW = Number((bKidsCfg.gemini && bKidsCfg.gemini.weight) ?? 0.5);
          if (activeB.user && uW > 0 && hasViablePool('birthday.user', 'pair', patCount, renderFilter)) {
            bChildren.push({ weight: uW, poolKey: 'birthday.user', tag: bTag });
          }
          if (activeB.gemini && gW > 0 && hasViablePool('birthday.gemini', 'pair', patCount, renderFilter)) {
            bChildren.push({ weight: gW, poolKey: 'birthday.gemini', tag: bTag });
          }
          if (bChildren.length > 0) {
            ggChildren.push({ weight: bShare, children: bChildren });
            usedShare += bShare;
          }
        }

        // 1b. holiday (share: 0.15, tag: normal)
        const hCfg = fixedCfg.holiday || {};
        const hShare = Number(hCfg.share ?? 0.15);
        if (hShare > 0) {
          const hTag = hCfg.tag || 'normal';
          const hKidsCfg = hCfg.children || {};
          const hStages = resolveActiveHolidayStages(now, rules, effMode);
          const stageDefs = [
            ['day', 0.5],
            ['vacation', 0.3],
            ['warmup', 0.2]
          ];
          const stageBuckets = [];
          for (let si = 0; si < stageDefs.length; si++) {
            const [sName, defW] = stageDefs[si];
            const sw = Number((hKidsCfg[sName] && hKidsCfg[sName].weight) ?? defW);
            if (!(sw > 0)) continue;
            const viable = hStages[sName].filter((pk) => hasViablePool(pk, 'pair', patCount, renderFilter));
            if (viable.length > 0) {
              stageBuckets.push({
                weight: sw,
                children: viable.map((pk) => ({ weight: 1, poolKey: pk, tag: hTag }))
              });
            }
          }
          if (stageBuckets.length > 0) {
            ggChildren.push({ weight: hShare, children: stageBuckets });
            usedShare += hShare;
          }
        }

        // 1c. season (share: 0.05, tag: normal)
        const sCfg = fixedCfg.season || {};
        const sShare = Number(sCfg.share ?? 0.05);
        if (sShare > 0) {
          const sKey = resolveSeasonKey(now, rules.seasons);
          const sPoolKey = sKey ? `season.${sKey}` : '';
          if (sPoolKey && hasViablePool(sPoolKey, 'pair', patCount, renderFilter)) {
            ggChildren.push({ weight: sShare, poolKey: sPoolKey, tag: sCfg.tag || 'normal' });
            usedShare += sShare;
          }
        }

        // 1d. custom_hotwords (share: 0.05, tag: normal)
        const chCfg = fixedCfg.custom_hotwords || {};
        const chShare = Number(chCfg.share ?? 0.05);
        if (chShare > 0 && hasViablePool('custom_hotwords', 'pair', patCount, renderFilter)) {
          ggChildren.push({ weight: chShare, poolKey: 'custom_hotwords', tag: chCfg.tag || 'normal' });
          usedShare += chShare;
        }

        // 1e. milestone (share: 0.03, tag: memorial)
        const mCfg = fixedCfg.milestone || {};
        const mShare = Number(mCfg.share ?? 0.03);
        if (msPoolKey && mShare > 0 && hasViablePool(msPoolKey, 'pair', patCount, renderFilter)) {
          ggChildren.push({ weight: mShare, poolKey: msPoolKey, tag: mCfg.tag || 'memorial' });
          usedShare += mShare;
        }

        // Residual general pool
        const resCfg = ggCfg.residualTarget || {};
        const resPool = resCfg.pool || 'general';
        const resWeight = Math.max(0, 1 - usedShare);
        if (resWeight > 0 && hasViablePool(resPool, 'pair', patCount, renderFilter)) {
          ggChildren.push({ weight: resWeight, poolKey: resPool, tag: resCfg.tag || 'normal' });
        }

        if (ggChildren.length > 0) {
          mainChildren.push({ weight: ggWeight, children: ggChildren });
        }
      }

      // 2. schedule_group (0.3, tag: normal)
      const sgCfg = mainCfg.schedule_group || {};
      const sgWeight = Number(sgCfg.weight ?? 0.3);
      if (sgWeight > 0) {
        const slot = matchScheduleSlot(now, rules, effMode);
        if (slot) {
          const sgTag = sgCfg.tag || 'normal';
          const sgKids = sgCfg.children || {};
          const commonKey = `schedule.${effMode}.${slot.dayType}.common.${slot.slotKey}`;
          const daysKey = `schedule.${effMode}.${slot.dayType}.days.${slot.dayKey}.${slot.slotKey}`;
          const cw = Number((sgKids.common && sgKids.common.weight) ?? 0.6);
          const dw = Number((sgKids.days && sgKids.days.weight) ?? 0.4);
          const sgChildren = [];
          if (cw > 0 && hasViablePool(commonKey, 'pair', patCount, renderFilter)) {
            sgChildren.push({ weight: cw, poolKey: commonKey, tag: sgTag });
          }
          if (dw > 0 && hasViablePool(daysKey, 'pair', patCount, renderFilter)) {
            sgChildren.push({ weight: dw, poolKey: daysKey, tag: sgTag });
          }
          if (sgChildren.length > 0) {
            mainChildren.push({ weight: sgWeight, children: sgChildren });
          }
        }
      }

      // 3. telemetry_group (0.2, tag: normal)
      const tgCfg = mainCfg.telemetry_group || {};
      const tgWeight = Number(tgCfg.weight ?? 0.2);
      if (tgWeight > 0) {
        const tgTag = tgCfg.tag || 'normal';
        const tgKids = tgCfg.children || {};
        const mins5 = qCtx.diff5 !== null && qCtx.diff5 !== undefined && Number.isFinite(qCtx.diff5)
          ? qCtx.diff5 / 60000
          : null;
        const hrsW = qCtx.diffW !== null && qCtx.diffW !== undefined && Number.isFinite(qCtx.diffW)
          ? qCtx.diffW / 3600000
          : null;
        let p5Tier = qCtx.pace5 ? qCtx.pace5.tier : null;
        let pWTier = qCtx.paceW ? qCtx.paceW.tier : null;
        let q5Tier = matchNumericTier(qCtx.rem5, rules.quotaTiers);
        let qWTier = matchNumericTier(qCtx.remW, rules.quotaTiers);
        let t5Tier = matchNumericTier(mins5, rules.timer5hTiers);
        let tWTier = matchNumericTier(hrsW, rules.timerWeekTiers);

        // T2: End-of-cycle clearance — suppress static 'low' power-saving alert when pace is surplus or reset is imminent
        if (q5Tier === 'low' && (p5Tier === 'surplus' || t5Tier === 'imminent')) {
          q5Tier = null;
        }
        if (qWTier === 'low' && (pWTier === 'surplus' || tWTier === 'imminent')) {
          qWTier = null;
        }

        // T0: Cross-window physical crisis short-circuit (<= 10%: 'empty' | 'critical')
        const is5hCrisis = q5Tier === 'empty' || q5Tier === 'critical';
        const isWeekCrisis = qWTier === 'empty' || qWTier === 'critical';
        if (is5hCrisis || isWeekCrisis) {
          if (t5Tier === 'fresh') t5Tier = null;
          if (tWTier === 'fresh') tWTier = null;

          if (qWTier === 'empty') {
            // T0-A: Weekly pool completely exhausted — mute all 5h branches
            p5Tier = null;
            q5Tier = null;
            t5Tier = null;
            pWTier = null;
          } else if (q5Tier === 'empty') {
            // T0-B: 5h pool temporarily exhausted — mute non-crisis weekly pools & focus countdown on 5h recharge
            p5Tier = null;
            if (pWTier !== 'deficit') pWTier = null;
            if (qWTier !== 'critical') qWTier = null;
            if (t5Tier !== null) tWTier = null;
          } else {
            // T0-C: Either or both windows in 'critical' (0%, 10%] — symmetrically mute non-crisis pools on the opposite side
            if (qWTier === 'critical') {
              if (p5Tier !== 'deficit') p5Tier = null;
              if (q5Tier !== 'critical') q5Tier = null;
            }
            if (q5Tier === 'critical') {
              if (pWTier !== 'deficit') pWTier = null;
              if (qWTier !== 'critical') qWTier = null;
            }
          }
        }

        const buildTelSub = (subCfg, defW, k1, defW1, pk1, k2, defW2, pk2) => {
          const w = Number((subCfg && subCfg.weight) ?? defW);
          if (!(w > 0)) return null;
          const kids = (subCfg && subCfg.children) || {};
          const w1 = Number((kids[k1] && kids[k1].weight) ?? defW1);
          const w2 = Number((kids[k2] && kids[k2].weight) ?? defW2);
          const arr = [];
          if (pk1 && w1 > 0 && hasViablePool(pk1, 'pair', patCount, renderFilter)) {
            arr.push({ weight: w1, poolKey: pk1, tag: tgTag });
          }
          if (pk2 && w2 > 0 && hasViablePool(pk2, 'pair', patCount, renderFilter)) {
            arr.push({ weight: w2, poolKey: pk2, tag: tgTag });
          }
          return arr.length > 0 ? { weight: w, children: arr } : null;
        };

        const tgChildren = [];
        const paceNode = buildTelSub(
          tgKids.pace,
          0.5,
          'pace_5h',
          0.65,
          p5Tier ? `pace_5h.${p5Tier}` : '',
          'pace_week',
          0.35,
          pWTier ? `pace_week.${pWTier}` : ''
        );
        const quotaNode = buildTelSub(
          tgKids.quota,
          0.25,
          'quota_5h',
          0.65,
          q5Tier ? `quota_5h.${q5Tier}` : '',
          'quota_week',
          0.35,
          qWTier ? `quota_week.${qWTier}` : ''
        );
        const timerNode = buildTelSub(
          tgKids.timer,
          0.25,
          'timer_5h',
          0.65,
          t5Tier ? `timer_5h.${t5Tier}` : '',
          'timer_week',
          0.35,
          tWTier ? `timer_week.${tWTier}` : ''
        );
        if (paceNode) tgChildren.push(paceNode);
        if (quotaNode) tgChildren.push(quotaNode);
        if (timerNode) tgChildren.push(timerNode);
        if (tgChildren.length > 0) {
          mainChildren.push({ weight: tgWeight, children: tgChildren });
        }
      }

      // Layer 1: bgPreempt vs mainTree
      const topBranches = [];
      const bgCfg = idleCfg.bgPreempt || {};
      let bgShare = 0;
      if (bgSummary.enabled && bgSummary.baseState && bgSummary.visualState && bgSummary.visualState !== 'hidden') {
        const hasRealSide =
          bgSummary.visualState === 'side_working' &&
          Array.isArray(bgSummary.items) &&
          bgSummary.items.some((x) => x && !x.isSubagent);
        const bgPoolKey = (bgSummary.visualState === 'side_working' && !hasRealSide)
          ? 'bg_sub_working'
          : `bg_${bgSummary.visualState}`;
        if (hasViablePool(bgPoolKey, 'pair', patCount, renderFilter)) {
          const urgentStates = Array.isArray(bgCfg.urgentStates) ? bgCfg.urgentStates : ['error', 'interrupt'];
          const isUrgent = urgentStates.includes(bgSummary.visualState);
          bgShare = Number(isUrgent ? (bgCfg.urgentShare ?? 0.6) : (bgCfg.ambientShare ?? 0.2));
          if (bgShare > 0) {
            topBranches.push({ weight: bgShare, poolKey: bgPoolKey, tag: bgCfg.tag || 'alert' });
          }
        }
      }
      if (mainChildren.length > 0) {
        const mainWeight = topBranches.length > 0 ? Math.max(0, 1 - bgShare) : 1;
        if (mainWeight > 0) {
          topBranches.push({ weight: mainWeight, children: mainChildren });
        }
      }

      if (topBranches.length > 0) {
        const leaf = drillToLeaf({ weight: 1, children: topBranches });
        const drawn = leaf ? drawFromPool(leaf.poolKey, 'pair', patCount, renderFilter) : null;
        if (drawn) {
          return {
            frontTpl: drawn.frontTpl,
            backTpl: drawn.backTpl,
            tag: leaf.tag || 'normal',
            bgCount
          };
        }
      }

      const fb = drawFromFallbackArray('idle_normal', FALLBACK_IDLE_PAIRS, 'pair') || {
        frontTpl: FALLBACK_IDLE_PAIRS[0][0],
        backTpl: FALLBACK_IDLE_PAIRS[0][1]
      };
      return { frontTpl: fb.frontTpl, backTpl: fb.backTpl, tag: 'normal', bgCount };
    }

    function rollStage4Line(modeActionKey, now = Date.now()) {
      const workStr = fmtWorkDuration(getCurrentWorkMs(now));
      const m = buildThinkingDialogueContext(workStr);
      const patCount = Math.max(0, Math.floor(Number(hud.prefs.patCount) || 0));
      const renderFilter = (tpl) => isThinkingLineRenderable(tpl, m);
      const key = typeof modeActionKey === 'string' && modeActionKey ? modeActionKey : 'think_light_normal';
      let chosenTpl = '';

      if (key.startsWith('ask_')) {
        const act = key.endsWith('_poke') ? 'poke' : 'normal';
        const wk = getWaitKindNow();
        const loadKey = isDeepWorkNow(now) ? 'deep' : 'light';
        const fbKey = `ask_fallback_${act}`;
        const askRouting = (hud.dialogues && hud.dialogues.routing && hud.dialogues.routing.busy_ask) || {};
        let dedKey = '';
        let branchCfg = null;
        if (wk === 'question') {
          dedKey = `ask_question_${loadKey}_${act}`;
          branchCfg = askRouting.question;
        } else if (wk === 'permission' || wk === 'command' || wk === 'browser') {
          dedKey = `ask_perm_${loadKey}_${act}`;
          branchCfg = askRouting.permission;
        }

        const candidates = [];
        if (dedKey) {
          const dedW = Number((branchCfg && branchCfg.dedicated && branchCfg.dedicated.weight) ?? 0.9);
          const fbW = Number((branchCfg && branchCfg.fallback && branchCfg.fallback.weight) ?? 0.1);
          if (dedW > 0 && hasViablePool(dedKey, 'single', patCount, renderFilter)) {
            candidates.push({ weight: dedW, poolKey: dedKey });
          }
          if (fbW > 0 && hasViablePool(fbKey, 'single', patCount, renderFilter)) {
            candidates.push({ weight: fbW, poolKey: fbKey });
          }
        } else if (hasViablePool(fbKey, 'single', patCount, renderFilter)) {
          candidates.push({ weight: 1, poolKey: fbKey });
        }

        if (candidates.length > 0) {
          const pickedNode = pickWeightedChild(candidates);
          const drawn = pickedNode ? drawFromPool(pickedNode.poolKey, 'single', patCount, renderFilter) : null;
          if (drawn && drawn.tpl) chosenTpl = drawn.tpl;
        }
        if (!chosenTpl) {
          const fbArrKey = `ask_${act}`;
          const fbDrawn = drawFromFallbackArray(fbArrKey, FALLBACK_STAGE4_LINES[fbArrKey], 'single');
          chosenTpl = (fbDrawn && fbDrawn.tpl) || FALLBACK_STAGE4_LINES.ask_normal[0];
        }
      } else {
        const drawn = drawFromPool(key, 'single', patCount, renderFilter);
        if (drawn && drawn.tpl) {
          chosenTpl = drawn.tpl;
        } else {
          const fbArr = FALLBACK_STAGE4_LINES[key] || FALLBACK_STAGE4_LINES.think_light_normal;
          const fbKey = FALLBACK_STAGE4_LINES[key] ? key : 'think_light_normal';
          const fbDrawn = drawFromFallbackArray(fbKey, fbArr, 'single');
          chosenTpl = (fbDrawn && fbDrawn.tpl) || FALLBACK_STAGE4_LINES.think_light_normal[0];
        }
      }

      hud.stage4WorkStr = workStr;
      hud.stage4Tpl = chosenTpl;
      return hud.stage4Tpl;
    }

    function rollAndFormatTurnDoneLine(spec) {
      const s = spec && typeof spec === 'object' ? spec : {};
      let doneKey = 'done_light';
      if (s.terminalState === 'error') {
        doneKey = 'done_error';
      } else if (s.terminalState === 'canceled') {
        doneKey = 'done_canceled';
      } else if (s.isDeep) {
        doneKey = 'done_deep';
      }
      const patCount = Math.max(0, Math.floor(Number(hud.prefs.patCount) || 0));
      const drawn = drawFromPool(doneKey, 'single', patCount, null);
      let tpl = drawn && drawn.tpl ? drawn.tpl : '';
      if (!tpl) {
        const fbArr = FALLBACK_DONE_LINES[doneKey] || FALLBACK_DONE_LINES.done_light;
        const fbDrawn = drawFromFallbackArray(doneKey, fbArr, 'single');
        tpl = (fbDrawn && fbDrawn.tpl) || FALLBACK_DONE_LINES.done_light[0];
      }
      return formatDialogueVars(tpl, null);
    }

    let bubbleRenderSeq = 0;

    function renderThoughtBubbleContent(withFade = false) {
      const root = document.getElementById(IDS.petRoot);
      if (!root) return;
      const wrap = root.querySelector('.agt-thought-wrap');
      const hit = root.querySelector('.agt-thought-hit');
      const flipBadge = root.querySelector('.agt-flip-badge');
      const wasBubbleOpen = root.classList.contains('is-bubble-open');
      if (wrap) {
        syncBubblePaletteDom(wrap);
      }
      root.classList.toggle('is-bubble-open', hud.bubbleStage > 0);
      syncLocalCountdownTimer();
      if (hud.bubbleStage !== 2) {
        hud.stage2IdleTicks = 0;
        clearStage2FallbackTimer();
      }
      if (hud.bubbleStage !== 1 && hud.bubbleStage !== 2) {
        hud.stage1Pair = null;
      }
      if (hud.bubbleStage === 0) {
        bubbleRenderSeq += 1;
        if (hit) {
          hit.classList.remove('is-fading');
          hit.classList.remove('is-report');
          hit.classList.remove('is-no-quota');
          hit.classList.remove('is-thinking');
          hit.classList.remove('is-flipped');
          hit.classList.remove('has-pace-arr');
        }
        return;
      }

      if (!hit) return;

      const isStage3ReportFront = hud.bubbleStage === 3 && Boolean(hud.turnSummary) && !hud.stage3Flipped;
      const isNoQuotaReport = isStage3ReportFront && Boolean(hud.turnSummary.quotaHidden || hud.prefs.turnQuotaMode === 'off');
      const isFlippedBack = hud.bubbleStage === 2 || (hud.bubbleStage === 3 && hud.stage3Flipped);
      const isThinkingStage = hud.bubbleStage === 4;
      const showFlipBadge =
        hud.prefs.bubbleFlipHint !== false &&
        (hud.bubbleStage === 1 ||
          hud.bubbleStage === 2 ||
          (hud.bubbleStage === 3 && (Boolean(hud.turnSummary) || hud.stage3Flipped)));
      if (flipBadge) {
        const wantHidden = !showFlipBadge;
        const wantBack = showFlipBadge ? isFlippedBack : flipBadge.classList.contains('is-back');
        const badgeChanged =
          flipBadge.classList.contains('is-hidden') !== wantHidden ||
          flipBadge.classList.contains('is-back') !== wantBack;
        if (badgeChanged) {
          if (!wasBubbleOpen) {
            flipBadge.classList.add('is-snap');
          }
          flipBadge.classList.toggle('is-hidden', wantHidden);
          if (showFlipBadge) {
            flipBadge.classList.toggle('is-back', isFlippedBack);
          }
          if (!wasBubbleOpen) {
            void flipBadge.offsetWidth;
            flipBadge.classList.remove('is-snap');
          }
        }
      }
      let hasStage1PaceArr = false;

      const buildInner = () => {
        if (hud.bubbleStage === 4) {
          const baseMode = hud.stage4BaseMode || getStage4BaseMode(Date.now()) || 'think_light';
          if (!hud.stage4Tpl) {
            rollStage4Line(`${baseMode}_normal`, Date.now());
          }
          const headMeta = baseMode === 'think_deep'
            ? { cls: 'is-deep', txt: '🔥 正在雷霆大思考……' }
            : (baseMode === 'ask'
                ? { cls: 'is-ask', txt: '⏳ 正在等待你……' }
                : { cls: '', txt: '⚡ 思考中…' });
          const m = buildThinkingDialogueContext(hud.stage4WorkStr);
          const lineText = formatDialogueVars(hud.stage4Tpl, m);
          return `
            <div class="agt-th-think-head${headMeta.cls ? ` ${headMeta.cls}` : ''}">${esc(headMeta.txt)}</div>
            <div class="agt-th-think-line">${esc(lineText)}</div>
          `;
        }
        const { activeGrp, fiveH, weekly, matchError } = getQuotaMetrics();
        if (hud.bubbleStage === 1) {
          if (!hud.stage1Pair) {
            hud.stage1Pair = rollIdleDialoguePair(false);
          }
          const qCtx = buildQuotaBubbleContext(activeGrp, fiveH, weekly, matchError);
          const pair = hud.stage1Pair;
          const randomLine = formatDialogueVars(pair ? pair.frontTpl : '', {
            ...qCtx,
            bgCount: pair ? pair.bgCount : 0
          });
          const quoteTagCls = pair && pair.tag === 'memorial'
            ? ' is-memorial'
            : (pair && pair.tag === 'alert' ? ' is-alert' : '');
          const fmtResetUnitsHtml = (v1, u1, v2, u2, tier) =>
            `<span class="agt-${tier}">${v1}</span><span class="agt-th-unit">${u1}</span><span class="agt-${tier}">${v2}</span><span class="agt-th-unit">${u2}</span>`;
          const p5 = splitReset5h(qCtx.diff5);
          const pW = splitResetWeek(qCtx.diffW);
          const reset5Html = p5
            ? fmtResetUnitsHtml(p5.hrs, '时', String(p5.mins).padStart(2, '0'), '分', qCtx.reset5Tier)
            : '<span class="agt-t-na">—</span>';
          const resetWHtml = pW
            ? fmtResetUnitsHtml(pW.days, '天', pW.hrs, '时', qCtx.resetWTier)
            : '<span class="agt-t-na">—</span>';
          const fmtPaceArrHtml = (paceObj, subEnabled) => {
            if (hud.prefs.bubblePaceShow !== true || !subEnabled || !paceObj) return '';
            if (paceObj.tier === 'surplus') return '<span class="agt-th-pace-arr agt-t2">↑</span>';
            if (paceObj.tier === 'deficit') return '<span class="agt-th-pace-arr agt-t5">↓</span>';
            return '';
          };
          const pace5ArrHtml = fmtPaceArrHtml(qCtx.pace5, hud.prefs.bubblePace5h !== false);
          const paceWArrHtml = fmtPaceArrHtml(qCtx.paceW, hud.prefs.bubblePaceWeek !== false);
          hasStage1PaceArr = Boolean(pace5ArrHtml || paceWArrHtml);

          return `
            <div class="agt-th-title">${esc(qCtx.grpShort)} 额度</div>
            <div class="agt-th-row agt-th-row-quota">
              <span class="agt-th-label">剩余</span>
              <span class="agt-th-val-lg">
                ${pace5ArrHtml}<span class="agt-${qCtx.tier5}">${esc(qCtx.rem5Str)}</span><span class="agt-th-unit">5h</span><span class="agt-th-sep">/</span>${paceWArrHtml}<span class="agt-${qCtx.tierW}">${esc(qCtx.remWStr)}</span><span class="agt-th-unit">周</span>
              </span>
            </div>
            <div class="agt-th-row agt-th-row-reset">
              <span class="agt-th-label">离重置</span>
              <span class="agt-th-val-md">
                ${reset5Html}<span class="agt-th-sep">/</span>${resetWHtml}
              </span>
            </div>
            <div class="agt-th-quote${quoteTagCls}">${esc(randomLine)}</div>
          `;
        }
        if (hud.bubbleStage === 3) {
          if (hud.stage3Flipped) {
            return `
              <div class="agt-th-line">${esc(hud.stage3DoneLine)}</div>
            `;
          }
          if (!hud.turnSummary) return '';
          const ts = hud.turnSummary;
          const fmtCostHtml = (delta, kind) => {
            const tier = turnCostTier(kind, delta);
            if (tier === 't-na') {
              return '<span class="agt-t-na">—</span>';
            }
            const num = Number(delta);
            if (num < 0.1) {
              return `<span class="agt-${tier}"><span class="agt-th-rep-lt">&lt;</span>0.1%</span>`;
            }
            return `<span class="agt-${tier}">${esc(String(num))}%</span>`;
          };

          const hasRem5 = ts.rem5h !== null && ts.rem5h !== undefined && Number.isFinite(Number(ts.rem5h));
          const hasRemW = ts.remWeek !== null && ts.remWeek !== undefined && Number.isFinite(Number(ts.remWeek));
          const rem5Str = hasRem5 ? `${ts.rem5h}%` : '—';
          const remWStr = hasRemW ? `${ts.remWeek}%` : '—';
          const rem5UpHtml = hasRem5 && ts.up5h === true ? '<span class="agt-t2">↑</span>' : '';
          const remWUpHtml = hasRemW && ts.upWeek === true ? '<span class="agt-t2">↑</span>' : '';

          const hitInt = ts.cacheHitPct !== null && ts.cacheHitPct !== undefined
            ? Math.max(0, Math.min(100, Math.round(Number(ts.cacheHitPct))))
            : null;
          const hitValStr = hitInt !== null ? `${hitInt}%` : '—';
          let hitDeltaHtml = '';
          if (hitInt !== null) {
            const dHit = (ts.deltaCacheHit !== null && ts.deltaCacheHit !== undefined && Number.isFinite(Number(ts.deltaCacheHit)))
              ? Math.round(Number(ts.deltaCacheHit))
              : 0;
            const dHitStr = dHit < 0 ? `${dHit}%` : `+${dHit}%`;
            const dHitCls = dHit > 0 ? 'agt-t2' : (dHit < 0 ? 'agt-t5' : '');
            hitDeltaHtml = `<span class="agt-th-rep-delta">(${dHitCls ? `<span class="${dHitCls}">${esc(dHitStr)}</span>` : esc(dHitStr)})</span>`;
          }

          const ctxInt = ts.ctxPct !== null && ts.ctxPct !== undefined
            ? Math.max(0, Math.min(100, Math.round(Number(ts.ctxPct))))
            : null;
          const ctxValStr = ctxInt !== null ? `${ctxInt}%` : '—';
          let ctxDeltaHtml = '';
          if (ctxInt !== null) {
            const rawD = (ts.deltaCtxPct !== null && ts.deltaCtxPct !== undefined && Number.isFinite(Number(ts.deltaCtxPct)))
              ? Number(ts.deltaCtxPct)
              : 0;
            let ctxDeltaInner = '';
            let ctxDeltaCls = '';
            if (rawD >= 1) {
              ctxDeltaInner = `+${esc(String(Math.round(rawD)))}%`;
              ctxDeltaCls = 'agt-t5';
            } else if (rawD <= -1) {
              ctxDeltaInner = `${esc(String(Math.round(rawD)))}%`;
              ctxDeltaCls = 'agt-t2';
            } else if (rawD <= -0.1) {
              ctxDeltaInner = '-<span class="agt-th-rep-lt">&lt;</span>1%';
              ctxDeltaCls = 'agt-t2';
            } else {
              ctxDeltaInner = '+<span class="agt-th-rep-lt">&lt;</span>1%';
              ctxDeltaCls = rawD > 0 ? 'agt-t5' : '';
            }
            ctxDeltaHtml = `<span class="agt-th-rep-delta">(${ctxDeltaCls ? `<span class="${ctxDeltaCls}">${ctxDeltaInner}</span>` : ctxDeltaInner})</span>`;
          }

          const totalStr = fmtTokLower(ts.totalTokens);
          const deltaTokStr = fmtTokLower(ts.deltaTokens);
          const workDurStr = fmtHistWorkDuration(ts.workMs);
          const termState = (ts && ts.terminalState) || (hud.stage3DoneSpec && hud.stage3DoneSpec.terminalState) || 'ok';
          const repTitleMeta = termState === 'error'
            ? { cls: ' is-error', txt: '本轮任务异常中断' }
            : (termState === 'canceled'
                ? { cls: ' is-canceled', txt: '本轮任务已停止' }
                : { cls: '', txt: '本轮任务完成' });

          if (isNoQuotaReport) {
            return `
              <div class="agt-th-title${repTitleMeta.cls}">${esc(repTitleMeta.txt)}</div>
              <div class="agt-th-row agt-th-rep-meta">
                <span><span class="agt-th-rep-label">命中</span> <span class="agt-fw-bold agt-${cacheHitTier(hitInt)}">${esc(hitValStr)}</span>${hitDeltaHtml}</span>
                <span><span class="agt-th-rep-label">上下文</span> <span class="agt-fw-bold agt-${ctxTier(ctxInt)}">${esc(ctxValStr)}</span>${ctxDeltaHtml}</span>
              </div>
              <div class="agt-th-row agt-th-rep-total">
                <span><span class="agt-th-rep-label">总吞吐</span> ${esc(totalStr)}(+${esc(deltaTokStr)}) <span class="agt-th-rep-label">耗时</span> ${esc(workDurStr)}</span>
              </div>
            `;
          }

          return `
            <div class="agt-th-title${repTitleMeta.cls}">${esc(repTitleMeta.txt)}</div>
            <div class="agt-th-row">
              <span class="agt-th-label is-cost">消耗</span>
              <span class="agt-th-rep-cost-val">
                ${fmtCostHtml(ts.delta5h, '5h')}<span class="agt-th-unit">5h</span><span class="agt-th-sep">/</span>${fmtCostHtml(ts.deltaWeek, 'weekly')}<span class="agt-th-unit">周</span>
              </span>
            </div>
            <div class="agt-th-row agt-th-rep-rem">
              <span class="agt-th-label is-rem">剩余</span>
              <span class="agt-th-rep-rem-val">
                ${rem5UpHtml}<span class="agt-${quotaTier(ts.rem5h)}">${esc(rem5Str)}</span><span class="agt-th-sep">/</span>${remWUpHtml}<span class="agt-${quotaTier(ts.remWeek)}">${esc(remWStr)}</span>
              </span>
            </div>
            <div class="agt-th-row agt-th-rep-meta">
              <span><span class="agt-th-rep-label">命中</span> <span class="agt-fw-bold agt-${cacheHitTier(hitInt)}">${esc(hitValStr)}</span>${hitDeltaHtml}</span>
              <span><span class="agt-th-rep-label">上下文</span> <span class="agt-fw-bold agt-${ctxTier(ctxInt)}">${esc(ctxValStr)}</span>${ctxDeltaHtml}</span>
            </div>
            <div class="agt-th-row agt-th-rep-total">
              <span><span class="agt-th-rep-label">总吞吐</span> ${esc(totalStr)}(+${esc(deltaTokStr)}) <span class="agt-th-rep-label">耗时</span> ${esc(workDurStr)}</span>
            </div>
          `;
        }
        if (!hud.stage1Pair) {
          hud.stage1Pair = rollIdleDialoguePair(false);
        }
        const qCtx = buildQuotaBubbleContext(activeGrp, fiveH, weekly, matchError);
        const pair = hud.stage1Pair;
        const followupLine = formatDialogueVars(pair ? pair.backTpl : '', {
          ...qCtx,
          bgCount: pair ? pair.bgCount : 0
        });
        return `
          <div class="agt-th-line">${esc(followupLine)}</div>
        `;
      };

      const nextHtml = buildInner();
      if (withFade) {
        const seq = ++bubbleRenderSeq;
        hit.classList.add('is-fading');
        setTimeout(() => {
          if (seq !== bubbleRenderSeq || hud.bubbleStage === 0) return;
          hit.classList.toggle('is-report', isStage3ReportFront);
          hit.classList.toggle('is-no-quota', isNoQuotaReport);
          hit.classList.toggle('is-thinking', isThinkingStage);
          hit.classList.toggle('is-flipped', isFlippedBack);
          hit.classList.toggle('has-pace-arr', hasStage1PaceArr);
          hit.__agtHtml = nextHtml;
          hit.innerHTML = nextHtml;
          hit.classList.remove('is-fading');
        }, 140);
      } else {
        bubbleRenderSeq += 1;
        hit.classList.remove('is-fading');
        hit.classList.toggle('is-report', isStage3ReportFront);
        hit.classList.toggle('is-no-quota', isNoQuotaReport);
        hit.classList.toggle('is-thinking', isThinkingStage);
        hit.classList.toggle('is-flipped', isFlippedBack);
        hit.classList.toggle('has-pace-arr', hasStage1PaceArr);
        if (hit.__agtHtml !== nextHtml) {
          hit.__agtHtml = nextHtml;
          hit.innerHTML = nextHtml;
        }
      }
    }

    function flushPendingPatSave() {
      if (!hud.patSaveTimer) return;
      clearTimeout(hud.patSaveTimer);
      hud.patSaveTimer = null;
      ipcRenderer.invoke('geminitan-hud:save-prefs', { patCount: hud.prefs.patCount || 0 }).catch(() => {});
    }

    function schedulePatSave() {
      if (hud.patSaveTimer) clearTimeout(hud.patSaveTimer);
      hud.patSaveTimer = setTimeout(() => {
        hud.patSaveTimer = null;
        ipcRenderer.invoke('geminitan-hud:save-prefs', { patCount: hud.prefs.patCount || 0 }).catch(() => {});
      }, 1500);
    }

    function spawnParticles(clientX, clientY, isCombo) {
      if (!document.body) return;
      const glyphs = isCombo ? ['✦', '♥', '✨', '♪', '★'] : ['><', '✦', '♥'];
      const colors = ['#a78bfa', '#f472b6', '#60a5fa', '#fbbf24'];
      const count = isCombo ? 6 : 3;
      for (let i = 0; i < count; i++) {
        const el = document.createElement('span');
        el.className = 'agt-particle';
        el.textContent = glyphs[(i + Math.floor(Math.random() * glyphs.length)) % glyphs.length];
        el.style.color = colors[(i + Math.floor(Math.random() * colors.length)) % colors.length];
        el.style.left = `${Math.round(clientX + (Math.random() - 0.5) * 44)}px`;
        el.style.top = `${Math.round(clientY - 12 + (Math.random() - 0.5) * 20)}px`;
        document.body.appendChild(el);
        setTimeout(() => {
          try { el.remove(); } catch {}
        }, 950);
      }
    }

    function handleCharacterLeftClick(e) {
      if (hud.unmounted) return;
      if (isMinimizedMode()) {
        if (hud.wakingUp) return;
        const now = Date.now();
        if (now - hud.lastPokeAt <= 1600) {
          hud.pokeCombo += 1;
        } else {
          hud.pokeCombo = 1;
        }
        hud.lastPokeAt = now;

        if (hud.pokeCombo >= 3) {
          hud.pokeCombo = 0;
          void exitMinimizedMode(false);
          return;
        }

        const root = document.getElementById(IDS.petRoot);
        if (root) {
          root.setAttribute('data-pose', 'idle');
          void root.offsetWidth;
          root.setAttribute('data-pose', 'poke');
        }
        hud.pokeUntil = now + 420;
        if (hud.pokeTimer) clearTimeout(hud.pokeTimer);
        hud.pokeTimer = setTimeout(() => {
          hud.pokeTimer = null;
          hud.pokeUntil = 0;
          const r = document.getElementById(IDS.petRoot);
          if (r && isMinimizedMode()) r.setAttribute('data-pose', 'idle');
        }, 430);
        return;
      }

      const now = Date.now();
      syncThinkingTransition();
      const stage4Base = getStage4BaseMode(now);
      const wasInDone = !stage4Base && (Boolean(hud.doneState) || hud.bubbleStage === 3);
      if (wasInDone) {
        exitDoneState();
      }

      if (now - hud.lastPokeAt <= 1600) {
        hud.pokeCombo += 1;
      } else {
        hud.pokeCombo = 1;
      }
      hud.lastPokeAt = now;

      const isCombo = hud.pokeCombo >= 3;
      if (isCombo) {
        hud.pokeCombo = 0;
        hud.pokeUntil = 0;
        if (hud.pokeTimer) {
          clearTimeout(hud.pokeTimer);
          hud.pokeTimer = null;
        }
        triggerEaster(3000);
      } else {
        hud.pokeUntil = now + 1500;
        if (hud.pokeTimer) clearTimeout(hud.pokeTimer);
        hud.pokeTimer = setTimeout(() => {
          hud.pokeTimer = null;
          syncThinkingTransition();
          updatePetPoseDom();
        }, 1520);
        updatePetPoseDom(true);
      }

      playPokeReleaseSound(isCombo);

      const nextPat = (hud.prefs.patCount || 0) + 1;
      hud.prefs.patCount = nextPat;
      schedulePatSave();
      if (hud.prefs.cloudQuotaPokeClear !== false) {
        clearCloudStarNow();
      }

      const root = document.getElementById(IDS.petRoot);
      const rect = root ? root.getBoundingClientRect() : null;
      const px = e && Number.isFinite(e.clientX) ? e.clientX : (rect ? rect.left + rect.width * 0.5 : window.innerWidth - 60);
      const py = e && Number.isFinite(e.clientY) ? e.clientY : (rect ? rect.top + rect.height * 0.3 : window.innerHeight - 90);
      spawnParticles(px, py, isCombo);

      const wasPanelOpen = Boolean(hud.panelMode);
      if (hud.panelMode) {
        hud.panelMode = '';
        syncPanelVisibility();
      }
      if (stage4Base) {
        const wasOpen = hud.bubbleStage > 0 && !wasPanelOpen;
        hud.bubbleStage = 4;
        hud.stage4BaseMode = stage4Base;
        hud.stage4LastBaseMode = stage4Base;
        armStage4PokeHold(now);
        hud.stage4TurnEvaluated = true;
        const stage4Act = (isCombo && stage4Base !== 'ask') ? 'easter' : 'poke';
        rollStage4Line(`${stage4Base}_${stage4Act}`, now);
        renderThoughtBubbleContent(wasOpen);
        return;
      }
      if (wasInDone) {
        hud.bubbleStage = 0;
        hud.stage2IdleTicks = 0;
        renderThoughtBubbleContent(false);
        return;
      }

      // Left-click character opens Stage 1 Bubble (Quota + Front Line)
      hud.idleBubbleDismissed = false;
      clearIdleAutoPopTimer();
      clearStage2FallbackTimer();
      const wasOpen = hud.bubbleStage > 0 && !wasPanelOpen;
      hud.bubbleStage = 1;
      hud.stage1Pair = rollIdleDialoguePair(isCombo);
      hud.stage2IdleTicks = 0;
      renderThoughtBubbleContent(wasOpen);
      void requestQuotaUpdate('natural');
    }

    function handleBubbleLeftClick(e) {
      e.stopPropagation();
      if (hud.bubbleStage === 4) {
        const curBase = getStage4BaseMode(Date.now()) || hud.stage4BaseMode;
        if (curBase) {
          hud.stage4BaseMode = curBase;
          clearStage4PokeHold();
          rollStage4Line(`${curBase}_normal`, Date.now());
          renderThoughtBubbleContent(true);
        }
        return;
      }
      if (hud.bubbleStage === 3) {
        if (!hud.stage3Flipped) {
          hud.stage3Flipped = true;
          if (!hud.stage3DoneLine) {
            hud.stage3DoneLine = rollAndFormatTurnDoneLine(hud.stage3DoneSpec);
          }
          renderThoughtBubbleContent(true);
        } else {
          exitDoneState();
        }
        return;
      }
      if (hud.bubbleStage === 1) {
        hud.bubbleStage = 2;
        hud.stage2IdleTicks = 2;
        renderThoughtBubbleContent(true);
        armStage2FallbackIfNeeded();
      } else {
        hud.idleBubbleDismissed = hud.prefs.idleBubbleAlwaysAutoPop !== true;
        clearIdleAutoPopTimer();
        clearStage2FallbackTimer();
        hud.bubbleStage = 0;
        hud.stage2IdleTicks = 0;
        renderThoughtBubbleContent(false);
        if (hud.prefs.idleBubbleAlwaysAutoPop === true) {
          scheduleIdleBubbleAutoPop(5000);
        }
      }
    }

    function parseCssRgbLum(cssColor) {
      const m = cssColor && cssColor.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?/i);
      if (!m || (m[4] !== undefined && Number(m[4]) <= 0.1)) return null;
      return (0.299 * Number(m[1]) + 0.587 * Number(m[2]) + 0.114 * Number(m[3])) / 255;
    }

    function isHostLightTheme(anchorEl) {
      try {
        let cur = anchorEl && typeof anchorEl.closest === 'function' && !anchorEl.closest(`#${IDS.petRoot}`)
          ? anchorEl.parentElement
          : null;
        while (cur && cur !== document.body && cur !== document.documentElement) {
          const lum = parseCssRgbLum(getComputedStyle(cur).backgroundColor);
          if (lum !== null) return lum > 0.5;
          cur = cur.parentElement;
        }
        const hostRoots = [
          document.querySelector('.monaco-workbench, #root, #app, main'),
          document.body,
          document.documentElement
        ];
        for (const rootEl of hostRoots) {
          if (!rootEl) continue;
          const lum = parseCssRgbLum(getComputedStyle(rootEl).backgroundColor);
          if (lum !== null) return lum > 0.5;
        }
      } catch (_) {}
      const cls = `${document.documentElement.className || ''} ${document.body ? document.body.className || '' : ''}`;
      if (/\b(vscode-light|light)\b/i.test(cls) && !/\b(vscode-dark|dark)\b/i.test(cls)) return true;
      if (/\b(vscode-dark|dark)\b/i.test(cls)) return false;
      try {
        const fgEl = document.body || document.documentElement;
        if (fgEl) {
          const fgLum = parseCssRgbLum(getComputedStyle(fgEl).color);
          if (fgLum !== null) return fgLum < 0.45;
        }
      } catch (_) {}
      return !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches);
    }

    function resolveEffectiveBubblePalette(isHostLight) {
      const raw = hud.prefs && BUBBLE_PALETTE_KEYS.includes(hud.prefs.bubblePalette)
        ? hud.prefs.bubblePalette
        : 'auto';
      if (raw === 'auto') {
        return isHostLight ? 'flexoki_std' : 'cool_white';
      }
      return raw;
    }

    function syncBubblePaletteDom(wrapEl) {
      const wrap = wrapEl || document.querySelector(`#${IDS.petRoot} .agt-thought-wrap`);
      if (!wrap) return;
      const hostLight = isHostLightTheme(wrap);
      wrap.classList.toggle('is-host-light', hostLight);
      const eff = resolveEffectiveBubblePalette(hostLight);
      if (wrap.dataset.palette !== eff) {
        wrap.dataset.palette = eff;
      }
    }

    function syncHostThemeClasses() {
      const bar = document.getElementById(IDS.stats);
      if (bar) bar.classList.toggle('is-light', isHostLightTheme(bar));
      const panel = document.querySelector(`#${IDS.petRoot} .agt-panel`);
      if (panel) panel.classList.toggle('is-light', isHostLightTheme(panel));
      const thoughtWrap = document.querySelector(`#${IDS.petRoot} .agt-thought-wrap`);
      if (thoughtWrap) syncBubblePaletteDom(thoughtWrap);
      const bgStar = document.querySelector(`#${IDS.petRoot} .agt-bg-star`);
      if (bgStar) bgStar.classList.toggle('is-host-light', isHostLightTheme(bgStar));
    }

    function abortRefreshChargeIfAny() {
      if (!hud.refreshHoldTimer && !hud.isChargingRefresh) return;
      if (hud.refreshHoldTimer) {
        clearTimeout(hud.refreshHoldTimer);
        hud.refreshHoldTimer = null;
      }
      hud.isChargingRefresh = false;
      hud.suppressNextRefreshClick = false;
      const root = document.getElementById(IDS.petRoot);
      const btn = root ? root.querySelector('[data-agt-pet="refresh"]') : null;
      if (btn) btn.classList.remove('is-charging');
      if (hud.cardRenderDeferred) {
        hud.cardRenderDeferred = false;
        if (hud.panelMode === 'card') renderTelemetryCard();
      }
    }

    function clearRefreshHoldState() {
      if (hud.refreshHoldTimer) {
        clearTimeout(hud.refreshHoldTimer);
        hud.refreshHoldTimer = null;
      }
      if (hud.refreshFlashTimer) {
        clearTimeout(hud.refreshFlashTimer);
        hud.refreshFlashTimer = null;
      }
      const hadFlash = Boolean(hud.refreshFlashText || hud.refreshFlashKind);
      hud.isChargingRefresh = false;
      hud.cardRenderDeferred = false;
      hud.refreshFlashKind = '';
      hud.refreshFlashText = '';
      hud.suppressNextRefreshClick = false;
      const root = document.getElementById(IDS.petRoot);
      const panel = root ? root.querySelector('.agt-panel') : null;
      if (panel && hadFlash) panel.__agtCardHtml = '';
      const btn = root ? root.querySelector('[data-agt-pet="refresh"]') : null;
      if (btn) {
        btn.classList.remove('is-charging');
        btn.classList.remove('is-force-flash');
        btn.classList.remove('is-cooldown-flash');
      }
    }

    function clearPatResetHoldState() {
      if (hud.patResetShowTimer) {
        clearTimeout(hud.patResetShowTimer);
        hud.patResetShowTimer = null;
      }
      if (hud.patResetDoneTimer) {
        clearTimeout(hud.patResetDoneTimer);
        hud.patResetDoneTimer = null;
      }
      hud.isChargingPatReset = false;
      const root = document.getElementById(IDS.petRoot);
      if (!root) return;
      const btn = root.querySelector('[data-agt-pet="reset-pat-count"]');
      if (btn) btn.classList.remove('is-pressing');
      const track = root.querySelector('[data-agt-pat-reset-track]');
      if (track) {
        track.classList.remove('is-charging');
        track.classList.remove('is-visible');
      }
    }

    function syncPanelVisibility() {
      const root = document.getElementById(IDS.petRoot);
      if (!root) return;
      if (hud.panelMode !== 'card') {
        clearRefreshHoldState();
      }
      if (hud.panelMode !== 'settings') {
        clearPatResetHoldState();
        hud.confirmSessionMute = false;
      }
      if (!hud.panelMode && hud.scheduleDirtyForStage1) {
        hud.scheduleDirtyForStage1 = false;
        if (hud.bubbleStage === 1 || hud.bubbleStage === 2) {
          hud.stage1Pair = rollIdleDialoguePair(false);
          hud.bubbleStage = 1;
          hud.stage2IdleTicks = 0;
          clearStage2FallbackTimer();
        }
      }
      const panel = root.querySelector('.agt-panel');
      if (panel && hud.panelMode) {
        panel.classList.toggle('is-light', isHostLightTheme(panel));
      }
      root.classList.toggle('is-panel-open', Boolean(hud.panelMode));
      if (!hud.panelMode) {
        syncRightSidebarAvoidance(false);
      }
      if (hud.panelMode === 'card') {
        renderTelemetryCard();
      } else if (hud.panelMode === 'history') {
        clearCloudStarNow();
        renderHistoryPanel();
      } else if (hud.panelMode === 'settings') {
        renderSettingsPanel(true);
      }
      renderThoughtBubbleContent(false);
      syncLocalCountdownTimer();
    }

    const CARD_MODEL_TOKEN_GROUPS = [
      ['agt-mt-gemini', '(?:Gemini(?:\\s+\\d+(?:\\.\\d+)*)?|Neon(?:\\s+\\d+(?:\\.\\d+)*)?)\\b'],
      ['agt-mt-hydrogen', 'Hydrogen(?:\\s+\\d+(?:\\.\\d+)*)?\\b'],
      ['agt-mt-helium', 'Helium(?:\\s+\\d+(?:\\.\\d+)*)?\\b'],
      ['agt-mt-carbon', 'Carbon(?:\\s+\\d+(?:\\.\\d+)*)?\\b'],
      ['agt-mt-orch', 'Orchestrator\\b'],
      ['agt-mt-claude', '(?:Claude|Sonnet(?:\\s+\\d+(?:\\.\\d+)*)?)\\b'],
      ['agt-mt-opus', 'Opus(?:\\s+\\d+(?:\\.\\d+)*)?\\b']
    ];
    const CARD_MODEL_COMBINED_RE = new RegExp(
      CARD_MODEL_TOKEN_GROUPS.map(([, pat]) => `(${pat})`).join('|'),
      'gi'
    );

    const CARD_THINK_LEVEL_CLS = {
      'low': 'agt-tl-low',
      'medium': 'agt-tl-medium',
      'high': 'agt-tl-high',
      'extra high': 'agt-tl-extra-high',
      'xhigh': 'agt-tl-extra-high',
      'x-high': 'agt-tl-extra-high'
    };

    function formatModelPlainSegment(seg) {
      if (!seg) return '';
      let out = '';
      let pos = 0;
      for (const m of seg.matchAll(CARD_MODEL_COMBINED_RE)) {
        const idx = m.index ?? 0;
        if (idx > pos) {
          const gap = seg.slice(pos, idx);
          out += gap.trim() ? `<span class="agt-mt-fallback">${esc(gap)}</span>` : esc(gap);
        }
        let cls = 'agt-mt-fallback';
        for (let g = 0; g < CARD_MODEL_TOKEN_GROUPS.length; g += 1) {
          if (m[g + 1] !== undefined) {
            cls = CARD_MODEL_TOKEN_GROUPS[g][0];
            break;
          }
        }
        out += `<span class="${cls}">${esc(m[0])}</span>`;
        pos = idx + m[0].length;
      }
      if (pos < seg.length) {
        const rest = seg.slice(pos);
        out += rest.trim() ? `<span class="agt-mt-fallback">${esc(rest)}</span>` : esc(rest);
      }
      return out;
    }

    function formatModelLabelHtml(text) {
      const s = String(text || '');
      let out = '';
      let i = 0;
      while (i < s.length) {
        const openIdx = s.indexOf('(', i);
        if (openIdx === -1) {
          out += formatModelPlainSegment(s.slice(i));
          break;
        }
        if (openIdx > i) out += formatModelPlainSegment(s.slice(i, openIdx));
        let depth = 1;
        let j = openIdx + 1;
        while (j < s.length && depth > 0) {
          if (s[j] === '(') depth += 1;
          else if (s[j] === ')') depth -= 1;
          j += 1;
        }
        if (depth !== 0) {
          out += `<span class="agt-model-paren">(</span>${formatModelPlainSegment(s.slice(openIdx + 1))}`;
          break;
        }
        const inner = s.slice(openIdx + 1, j - 1);
        const tlKey = !inner.includes('(') ? inner.trim().toLowerCase().replace(/\s+/g, ' ') : '';
        const tlCls = CARD_THINK_LEVEL_CLS[tlKey];
        const innerHtml = tlCls
          ? `<span class="${tlCls}">${esc(inner)}</span>`
          : formatModelLabelHtml(inner);
        out += `<span class="agt-model-paren">(</span>${innerHtml}<span class="agt-model-paren">)</span>`;
        i = j;
      }
      return out;
    }

    function getPlanTierCls(name) {
      const s = String(name || '').replace(/[_-]+/g, ' ');
      if (/\bultra\b/i.test(s)) return 'agt-plan-ultra';
      if (/\bpro\b/i.test(s)) return 'agt-plan-pro';
      if (/\bplus\b/i.test(s)) return 'agt-plan-plus';
      if (/\bfree\b/i.test(s)) return 'agt-plan-free';
      return 'agt-plan-free';
    }

    function collectCardNotices({ conv, quota, groups, targetFamily, matchError, lsHealth, prefsCorrupted }) {
      const list = [];
      const activeCid = (hud.activeConvId && hud.activeConvId !== '__init__')
        ? hud.activeConvId
        : detectActiveConvId();
      const hasHostAliveWitness = Boolean(activeCid || detectDomBusy());
      const isLsBridgeDown = Boolean(
        lsHealth &&
        lsHealth.ok === false &&
        (lsHealth.reason === 'bridge_rejected' || (lsHealth.reason === 'no_hub' && hasHostAliveWitness))
      );

      if (isLsBridgeDown) {
        const detail = lsHealth.reason === 'no_hub'
          ? '客户端对话正常，但挂件未能在默认数据目录探测到语言服务 (hub_*.json)，请检查自定义数据路径或客户端版本变更'
          : `客户端语言服务进程在线，但挂件本地接口连接被拒 (${lsHealth.error || 'RPC_ERR'})，思考状态与遥测暂驻留缓存`;
        list.push({
          short: '挂件未能连接本地语言服务',
          detail
        });
      }

      const suppressLsDownstream = Boolean(isLsBridgeDown || (lsHealth && lsHealth.ok === false));
      if (!suppressLsDownstream) {
        const isQuotaSchemaEmpty = Boolean(quota && Array.isArray(quota.groups) && groups.length === 0);
        if (isQuotaSchemaEmpty) {
          list.push({
            short: '额度返回结构为空或未识别',
            detail: 'RetrieveUserQuotaSummary 已响应但未解析出有效额度分组，可按住刷新键 1 秒尝试强刷；若持续出现请截图反馈'
          });
        }
        if (matchError === 'unknown_model') {
          const rawLbl = (conv && (conv.modelLabel || conv.modelEnum)) || 'Unknown';
          list.push({
            short: `未识别模型额度归属: ${rawLbl}`,
            detail: `未识别模型额度归属: label="${(conv && conv.modelLabel) || ''}" enum="${(conv && conv.modelEnum) || ''}"（请截图反馈）`
          });
        } else if (matchError === 'missing_group') {
          const famLbl = targetFamily === 'claude' ? 'Claude' : 'Gemini';
          const grpNames = groups.map((g) => g.label || g.key || '?').join(', ');
          list.push({
            short: `未找到 ${famLbl} 对应额度池`,
            detail: `当前目标家族为 ${famLbl}，但返回额度组仅有 [${grpNames}]（请截图反馈）`
          });
        } else if (groups.length > 0) {
          const unknownGroups = groups.filter((g) => g && !g.family && (!Array.isArray(g.families) || g.families.length === 0));
          if (unknownGroups.length > 0) {
            const unkLabels = unknownGroups
              .map((g) => String(g.label || g.key || 'Unknown').replace(/\s*models?\s*/gi, '').trim() || 'Unknown')
              .join(', ');
            const unkRaw = unknownGroups.map((g) => `${g.label || '?'}(key=${g.key || '?'})`).join(', ');
            list.push({
              short: `发现未归类额度池: ${unkLabels}`,
              detail: `发现未归类额度池: [${unkRaw}]，尚未接入模型归属与水位追踪（请截图反馈）`
            });
          }
        }
      }

      if (Array.isArray(hud.runtimeNotices)) {
        for (const item of hud.runtimeNotices) {
          if (!item) continue;
          if (typeof item === 'string' && item.trim()) {
            list.push({ short: item.trim(), detail: item.trim() });
          } else if (typeof item === 'object' && item.short) {
            list.push({ short: String(item.short), detail: String(item.detail || item.short) });
          }
        }
      }

      if (prefsCorrupted) {
        list.push({
          short: '配置文件解析失败，已回退默认设置',
          detail: 'hud_prefs.json 存在 JSON 语法错误，当前以默认偏好运行（修改任意设置或戳挂件保存后将自动覆写修复）'
        });
      }

      return list;
    }

    function renderTelemetryCard() {
      const root = document.getElementById(IDS.petRoot);
      if (!root || hud.panelMode !== 'card') return;
      const panel = root.querySelector('.agt-panel');
      if (!panel) return;
      if (hud.isChargingRefresh) {
        hud.cardRenderDeferred = true;
        return;
      }

      const { conv, groups, activeGrp, targetFamily, matchError } = getQuotaMetrics();
      const quota = hud.state && hud.state.quota;
      const planObj = (hud.state && hud.state.plan) || null;
      const planName = (planObj && planObj.planName) || '';
      const planTitle = (planObj && planObj.rawPlanName) || planName;

      const ctxTok = conv ? (conv.contextTokens || 0) : 0;
      const ctxMax = conv ? (conv.contextMaxTokens || 0) : 0;
      const ctxPct = getConvContextPct(conv);
      const hasActiveConv = hasActiveConversation(conv);
      const cTier = ctxTier(ctxPct);
      const hitPct = conv && conv.cacheHitPct !== null && conv.cacheHitPct !== undefined
        ? Math.max(0, Math.min(100, Number(conv.cacheHitPct) || 0))
        : null;
      const hitStr = hitPct !== null ? `${conv.cacheHitPct}%` : '—';
      const hTier = cacheHitTier(hitPct);

      const isQuotaUnavailable = groups.length === 0 && Boolean(
        hud.quotaFetchSettled || (quota && Array.isArray(quota.groups))
      );
      const notices = collectCardNotices({
        conv,
        quota,
        groups,
        targetFamily,
        matchError,
        lsHealth: hud.state && hud.state.lsHealth,
        prefsCorrupted: hud.prefsCorrupted
      });
      let noticeHtml = '';
      if (notices.length > 0) {
        const primaryTxt = notices.length > 1
          ? `⚠ ${notices[0].short} (+${notices.length - 1})`
          : `⚠ ${notices[0].short}`;
        const fullTitle = notices.map((n) => (notices.length > 1 ? `• ${n.detail}` : n.detail)).join('\n');
        noticeHtml = `<div class="agt-card-notice agt-mono" title="${esc(fullTitle)}"><span class="agt-card-notice-txt">${esc(primaryTxt)}</span></div>`;
      }

      const quotaSyncTipAttr = isQuotaUnavailable
        ? ' title="未能获取额度数据，可长按下方刷新键 1 秒重试"'
        : '';
      let quotaHtml = `<div class="agt-quota-sync"${quotaSyncTipAttr}>${isQuotaUnavailable ? '无法获取额度' : '正在同步额度数据…'}</div>`;
      if (groups.length > 0) {
        if (matchError || !activeGrp) {
          quotaHtml = groups.map((g) => {
            const shortLbl = String(g.label || g.key || 'Quota').replace(/\s*models?\s*/gi, '').trim();
            const buckets = Array.isArray(g.buckets) ? g.buckets : [];
            const rawBits = buckets.map((b) => {
              const remStr = typeof b.remainingPct === 'number' ? `${b.remainingPct}%` : '—';
              return `${esc(fmtQuotaWindowLabel(b))} ${esc(remStr)}`;
            }).join(' / ');
            return `
              <div class="agt-quota-sub-row agt-mono agt-quota-muted">
                <span>${esc(shortLbl)}</span>
                <span>${rawBits || '—'}</span>
              </div>`;
          }).join('');
        } else {
          const sorted = [activeGrp, ...groups.filter((g) => g !== activeGrp)];
          quotaHtml = sorted.map((g, idx) => {
            const shortLbl = String(g.label || 'Quota').replace(/\s*models?\s*/gi, '').trim();
            const buckets = Array.isArray(g.buckets) ? g.buckets : [];
            if (idx === 0) {
              return `
                <div class="agt-quota-primary">
                  ${buckets.map((b) => {
                    const rawRem = typeof b.remainingPct === 'number' ? b.remainingPct : null;
                    const rem = rawRem !== null ? rawRem : 0;
                    const qTier = quotaTier(rem);
                    const rawReset = b.resetMs || b.resetAtIso || b.resetAtMs;
                    const diffMs = getResetDiffMs(b);
                    const reset = fmtResetCountdown(rawReset, true);
                    const isWeekly = getQuotaWindowKind(b) === 'weekly';
                    const resetAt = isWeekly ? fmtResetClockTime(rawReset) : '';
                    const rTier = quotaResetTier(b, diffMs);
                    const hrsW = isWeekly && diffMs !== null && Number.isFinite(diffMs) ? diffMs / 3600000 : null;
                    const paceW = isWeekly ? evalPaceWeek(rawRem, hrsW) : null;
                    const paceLbl = paceW ? (PACE_TIER_LABELS[paceW.tier] || '') : '';
                    const paceRowTitleAttr = paceW && paceLbl
                      ? ` title="${esc(`周配速：${paceLbl}（当前 ${fmtPctNum(rem)}% / 基准 ${fmtPctNum(paceW.exp)}%）`)}"`
                      : '';
                    const tickLeft = paceW ? Math.max(1, Math.min(99, Math.round(paceW.exp * 10) / 10)) : 0;
                    const paceTickHtml = paceW
                      ? `<div class="agt-pace-tick" style="left:${tickLeft}%;"></div>`
                      : '';
                    return `
                      <div class="agt-bar-row"${paceRowTitleAttr}>
                        <div class="agt-bar-meta">
                          <span class="agt-quota-label"><span class="agt-quota-muted">${esc(fmtQuotaWindowLabel(b))}</span>${resetAt ? `<span class="agt-quota-reset-at">(下次重置: ${esc(resetAt)})</span>` : ''}</span>
                          <span class="agt-quota-val agt-mono agt-fw-bold"><span class="agt-${qTier}">${rem}%</span>${reset ? `<span class="agt-quota-reset agt-${rTier}">${esc(reset)}</span>` : ''}</span>
                        </div>
                        <div class="agt-bar-track-wrap">
                          <div class="agt-bar-track"><div class="agt-bar-fill agt-bg-${qTier}" style="width:${rem > 0 ? Math.max(2, rem) : 0}%;"></div></div>
                          ${paceTickHtml}
                        </div>
                      </div>`;
                  }).join('')}
                </div>`;
            }
            const summaryBits = buckets.map((b) => {
              const rem = typeof b.remainingPct === 'number' ? b.remainingPct : 0;
              return `<span class="agt-mono agt-${quotaTier(rem)}">${esc(fmtQuotaWindowLabel(b))} ${rem}%</span>`;
            }).join('<span class="agt-quota-sep"> / </span>');
            return `
              <div class="agt-quota-sub-row">
                <span class="agt-quota-muted">${esc(shortLbl)}</span>
                <span>${summaryBits || '—'}</span>
              </div>`;
          }).join('');
        }
      }

      const modelDisplay = (conv && conv.modelLabel) || '待命';
      const refreshFlashCls = hud.refreshFlashText
        ? (hud.refreshFlashKind === 'cooldown' ? ' is-cooldown-flash' : ' is-force-flash')
        : '';
      panel.classList.toggle('is-light', isHostLightTheme(panel));
      const html = `
        <div class="agt-card-head is-borderless">
          <div class="agt-card-title">
            <span>✦ Gemini-tan</span>
          </div>
          <button type="button" class="agt-standby-trigger" data-agt-pet="enter-minimized" title="切换为四棱星静默待机（左键连戳 3 下星标唤醒）">✦ 待机</button>
          <span class="agt-card-pat-count">已被戳 ${hud.prefs.patCount || 0} 次</span>
        </div>

        <div class="agt-card-divider"></div>

        ${noticeHtml}

        ${hasActiveConv ? `
          <div class="agt-card-model-row" title="${esc(modelDisplay)}">
            <span class="agt-card-sec-heading">当前对话</span>
            <span class="agt-card-model-val agt-mono">${formatModelLabelHtml(modelDisplay)}</span>
          </div>

          <div class="agt-card-sec">
            <div class="agt-bar-row is-hit-row">
              <div class="agt-card-sec-title">
                <span>缓存命中</span>
                <span class="agt-mono agt-fw-bold agt-${hTier}">${hitStr}</span>
              </div>
              <div class="agt-bar-track">
                <div class="agt-bar-fill agt-bg-${hTier}" style="width:${hitPct !== null && hitPct > 0 ? Math.max(2, hitPct) : 0}%;"></div>
              </div>
            </div>
            <div class="agt-card-sec-title">
              <span>上下文</span>
              <span class="agt-card-ctx-meta">
                ${conv.compactions > 0 ? `<span class="agt-card-compact">压缩 ${conv.compactions}次</span>` : ''}
                <span class="agt-mono agt-fw-bold agt-${cTier}">
                  ${fmtTok(ctxTok)} / ${ctxMax ? fmtTok(ctxMax) : '?'} (${ctxPct}%)
                </span>
              </span>
            </div>
            <div class="agt-bar-track">
              <div class="agt-bar-fill agt-bg-${cTier}" style="width:${ctxPct > 0 ? Math.max(2, ctxPct) : 0}%;"></div>
            </div>
            <div class="agt-card-tri-row agt-mono">
              <span>${conv.rounds || 0}轮 ${conv.steps || 0}步</span>
              <span class="agt-fw-semi">${fmtCardTotalTok(conv.totalTokens)}</span>
            </div>
          </div>

          <div class="agt-card-divider"></div>
        ` : ''}

        <div>
          <div class="agt-card-sec-title is-quota-head">
            <span class="agt-card-sec-heading">剩余额度</span>
            ${planName ? `<span class="agt-card-plan-val ${getPlanTierCls(planName)}" title="${esc(planTitle)}">${esc(planName)}</span>` : ''}
          </div>
          ${quotaHtml}
        </div>

        <div class="agt-sched-bar">
          <span class="agt-sched-lbl">📅 日程</span>
          <div class="agt-sched-track">
            <div class="agt-sched-ind" style="transform:translateX(${({ workday: 0, work: 1, chill: 2 }[hud.prefs.scheduleMode] ?? 0) * 100}%);"></div>
            ${[
              ['workday', '工作日'],
              ['work', '搬砖'],
              ['chill', '休闲']
            ].map(([k, lbl]) => `<button type="button" class="agt-sched-btn${(hud.prefs.scheduleMode || 'workday') === k ? ' is-active' : ''}" data-agt-sched="${k}">${lbl}</button>`).join('')}
          </div>
        </div>

        <div class="agt-card-actions">
          <button type="button" class="agt-btn agt-btn-refresh${refreshFlashCls}" data-agt-pet="refresh" title="点按：读取缓存刷新 ｜ 按住1秒：全量强制刷新"><span class="agt-btn-refresh-fill"></span><span class="agt-btn-refresh-txt">${hud.refreshFlashText ? esc(hud.refreshFlashText) : '🔄 刷新'}</span></button>
          <button type="button" class="agt-btn" data-agt-pet="open-history">📋 记录${hud.reportCount > 0 ? ` (${hud.reportCount})` : ''}</button>
          <button type="button" class="agt-btn" data-agt-pet="open-settings">⚙️ 挂件设置</button>
        </div>
      `;

      if (panel.__agtCardHtml !== html || panel.getAttribute('data-mode') !== 'card') {
        const prevTop = panel.getAttribute('data-mode') === 'card' ? (panel.scrollTop || 0) : 0;
        panel.setAttribute('data-mode', 'card');
        panel.__agtHistHtml = '';
        panel.__agtCardHtml = html;
        panel.innerHTML = html;
        panel.scrollTop = prevTop;
      }
    }

    function fmtHistClockHM(ms) {
      const n = Number(ms);
      if (!n || !Number.isFinite(n)) return '—';
      const d = new Date(n);
      return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    }

    function fmtHistTooltipDateTime(ms, nowMs = Date.now()) {
      const n = Number(ms);
      if (!n || !Number.isFinite(n)) return '—';
      const d = new Date(n);
      const hms = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
      const refMs = Number(nowMs);
      const now = (refMs && Number.isFinite(refMs)) ? new Date(refMs) : new Date();
      const targetDay = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
      const todayDay = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000);
      const dayDiff = todayDay - targetDay;
      if (dayDiff === 0) return `今天 ${hms}`;
      if (dayDiff === 1) return `昨天 ${hms}`;
      if (dayDiff === 2) return `前天 ${hms}`;
      const md = `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const dateStr = d.getFullYear() === now.getFullYear() ? md : `${d.getFullYear()}-${md}`;
      return `${dateStr} ${hms}`;
    }

    function fmtHistQuotaCellHtml(r, kind) {
      if (r.quotaHidden) {
        return '<span class="agt-t-na">—</span>';
      }
      const rebound = kind === 'weekly' ? r.reboundWeek : r.rebound5h;
      if (rebound !== null && rebound !== undefined && rebound !== '' && typeof rebound !== 'boolean') {
        const rebNum = Number(rebound);
        if (Number.isFinite(rebNum) && rebNum >= 0.1) {
          return `<span class="agt-fw-semi agt-t2">+${esc(fmtPctNum(rebNum))}%</span>`;
        }
      }
      const delta = kind === 'weekly' ? r.deltaWeek : r.delta5h;
      if (delta === null || delta === undefined || !Number.isFinite(Number(delta))) {
        return '<span class="agt-t-na">—</span>';
      }
      const tier = turnCostTier(kind, delta);
      if (tier === 't-na') {
        return '<span class="agt-t-na">—</span>';
      }
      const num = Number(delta);
      const txt = num < 0.1 ? '<0.1%' : `${num}%`;
      return `<span class="agt-fw-semi agt-${tier}">${esc(txt)}</span>`;
    }

    function fmtHistCtxCellHtml(r) {
      if (r.ctxPct === null || r.ctxPct === undefined || !Number.isFinite(Number(r.ctxPct))) {
        return '<span class="agt-t-na">—</span>';
      }
      const ctxInt = Math.max(0, Math.min(100, Math.round(Number(r.ctxPct))));
      const mainHtml = `<span class="agt-fw-semi agt-${ctxTier(ctxInt)}">${ctxInt}%</span>`;
      if (r.deltaCtxPct === null || r.deltaCtxPct === undefined || !Number.isFinite(Number(r.deltaCtxPct))) {
        return mainHtml;
      }
      const rawD = Number(r.deltaCtxPct);
      let deltaTxt = '0%';
      let deltaCls = '';
      if (rawD >= 1) {
        deltaTxt = `+${Math.round(rawD)}%`;
        deltaCls = 'agt-t5';
      } else if (rawD <= -1) {
        deltaTxt = `${Math.round(rawD)}%`;
        deltaCls = 'agt-t2';
      } else if (rawD > 0.04) {
        deltaTxt = '+<1%';
        deltaCls = 'agt-t5';
      } else if (rawD < -0.04) {
        deltaTxt = '-<1%';
        deltaCls = 'agt-t2';
      }
      const innerHtml = deltaCls ? `<span class="${deltaCls}">${esc(deltaTxt)}</span>` : esc(deltaTxt);
      return `${mainHtml}<span class="agt-t-na">(${innerHtml})</span>`;
    }

    function fmtHistHitCellHtml(r) {
      if (r.cacheHitPct === null || r.cacheHitPct === undefined || !Number.isFinite(Number(r.cacheHitPct))) {
        return '<span class="agt-t-na">—</span>';
      }
      const hitInt = Math.max(0, Math.min(100, Math.round(Number(r.cacheHitPct))));
      const mainHtml = `<span class="agt-fw-semi agt-${cacheHitTier(hitInt)}">${hitInt}%</span>`;
      if (r.deltaCacheHit === null || r.deltaCacheHit === undefined || !Number.isFinite(Number(r.deltaCacheHit))) {
        return mainHtml;
      }
      const dHit = Math.round(Number(r.deltaCacheHit));
      let deltaTxt = '0%';
      let deltaCls = '';
      if (dHit > 0) {
        deltaTxt = `+${dHit}%`;
        deltaCls = 'agt-t2';
      } else if (dHit < 0) {
        deltaTxt = `${dHit}%`;
        deltaCls = 'agt-t5';
      }
      const innerHtml = deltaCls ? `<span class="${deltaCls}">${esc(deltaTxt)}</span>` : esc(deltaTxt);
      return `${mainHtml}<span class="agt-t-na">(${innerHtml})</span>`;
    }

    function cleanHistTooltipText(val) {
      if (typeof val !== 'string') return '';
      return val.replace(/[\r\n\t]+/g, ' ').replace(/\s{2,}/g, ' ').trim();
    }

    function truncHistTooltipSeg(val, maxChars) {
      const s = cleanHistTooltipText(val);
      if (!s) return '';
      const chars = Array.from(s);
      return chars.length > maxChars ? `${chars.slice(0, maxChars).join('')}...` : s;
    }

    function fmtHistWorkDuration(ms) {
      const totalSec = Math.max(0, Math.floor((Number(ms) || 0) / 1000));
      const mins = Math.floor(totalSec / 60);
      const secs = String(totalSec % 60).padStart(2, '0');
      return mins > 0 ? `${mins}'${secs}"` : `${secs}"`;
    }

    function fmtHistClusterDuration(ms) {
      const totalSec = Math.max(0, Math.floor((Number(ms) || 0) / 1000));
      if (totalSec >= 3600) {
        const hrs = Math.floor(totalSec / 3600);
        const mins = String(Math.floor((totalSec % 3600) / 60)).padStart(2, '0');
        return `${hrs}时${mins}分`;
      }
      const mins = Math.floor(totalSec / 60);
      const secs = String(totalSec % 60).padStart(2, '0');
      return `${mins}'${secs}"`;
    }

    function fmtHistClusterBucketPct(val) {
      if (val === null || val === undefined || !Number.isFinite(Number(val))) return '—';
      const num = Math.max(0, Number(val));
      return num < 0.1 ? '<0.1%' : `${fmtPctNum(num)}%`;
    }

    function fmtHistClusterSummaryLine(cs) {
      if (!cs || typeof cs !== 'object') return '';
      const count = Number(cs.count) || 0;
      if (count < 2) return '';
      const durTxt = fmtHistClusterDuration(cs.spanMs);
      const has5h = cs.sum5h !== null && cs.sum5h !== undefined && Number.isFinite(Number(cs.sum5h));
      const hasWeek = cs.sumWeek !== null && cs.sumWeek !== undefined && Number.isFinite(Number(cs.sumWeek));
      const costTxt = (!has5h && !hasWeek)
        ? '—'
        : `${fmtHistClusterBucketPct(cs.sum5h)} 5h / ${fmtHistClusterBucketPct(cs.sumWeek)} 周`;
      return `🔀 区间合算：${count} 条 | 区间时长 ${durTxt} | 消耗 ${costTxt}`;
    }

    function buildHistRowTitle(r, nowMs) {
      const rawProj = cleanHistTooltipText(r.projectName);
      const hasProj = typeof r.hasProject === 'boolean'
        ? (r.hasProject && Boolean(rawProj))
        : Boolean(rawProj && rawProj !== '当前项目' && rawProj !== cleanHistTooltipText(r.title));
      const projPrefix = hasProj ? `[${truncHistTooltipSeg(rawProj, 30)}] ` : '';

      let titleSeg = '';
      if (r.isSide) {
        const mainTtl = truncHistTooltipSeg(r.parentTitle, 20) || '<unknown>';
        const sideTtl = truncHistTooltipSeg(r.title, 20) || '<unknown>';
        titleSeg = `${mainTtl} ↳ ${sideTtl}`;
      } else {
        titleSeg = truncHistTooltipSeg(r.title, 20) || '<unknown>';
      }

      const line1 = `${projPrefix}${titleSeg}`;
      const line2 = `完成于 ${fmtHistTooltipDateTime(r.finishedAtMs, nowMs)} 耗时 ${fmtHistWorkDuration(r.workMs)}`;
      const modelTxt = cleanHistTooltipText(r.rawModel) || '<unknown response model>';
      const line3 = `${modelTxt} 总吞吐: ${fmtTokLower(r.totalTokens)} (+${fmtTokLower(r.deltaTokens)})`;
      const lines = [line1, line2, line3];
      if (!r.quotaHidden && (r.up5h === true || r.upWeek === true)) {
        lines.push('本轮思考期间，侦测到额度回升');
      }
      const clusterLine = r.isMerged === true ? fmtHistClusterSummaryLine(r.clusterSummary) : '';
      if (clusterLine) {
        lines.push(clusterLine);
      }
      return lines.join('\n');
    }

    let reportsFetchPromise = null;

    function fetchAndRefreshReports() {
      if (reportsFetchPromise) return reportsFetchPromise;
      const startRev = hud.reportsRev;
      reportsFetchPromise = (async () => {
        try {
          const res = await ipcRenderer.invoke('geminitan-hud:get-reports');
          if (res && res.ok && Array.isArray(res.reports)) {
            hud.cachedReports = res.reports;
            const nextRev = typeof res.rev === 'number' ? res.rev : startRev;
            hud.loadedReportsRev = nextRev;
            hud.reportCount = res.reports.length;
            if (nextRev > hud.reportsRev) hud.reportsRev = nextRev;
            if (hud.panelMode === 'history') {
              renderHistoryPanel();
            } else if (hud.panelMode === 'card') {
              renderTelemetryCard();
            }
          }
        } catch {} finally {
          reportsFetchPromise = null;
          if (hud.panelMode === 'history' && hud.reportsRev !== hud.loadedReportsRev && hud.reportsRev !== startRev) {
            void fetchAndRefreshReports();
          }
        }
      })();
      return reportsFetchPromise;
    }

    function fmtHistCloudCellHtml(val, kind) {
      if (val === null || val === undefined || val === '' || typeof val === 'boolean' || !Number.isFinite(Number(val))) {
        return '<span class="agt-t-na">—</span>';
      }
      const num = Number(val);
      if (num === 0) {
        return '<span class="agt-t-na">—</span>';
      }
      if (num > 0) {
        const txt = num < 0.1 ? '<0.1' : fmtPctNum(num);
        return `<span class="agt-fw-semi agt-t2">+${esc(txt)}%</span>`;
      }
      const absVal = Math.abs(num);
      const tier = turnCostTier(kind, absVal);
      const safeTier = tier === 't-na' ? 't1' : tier;
      const txt = absVal < 0.1 ? '<0.1' : fmtPctNum(absVal);
      return `<span class="agt-fw-semi agt-${safeTier}">-${esc(txt)}%</span>`;
    }

    function renderHistoryPanel() {
      const root = document.getElementById(IDS.petRoot);
      if (!root || hud.panelMode !== 'history') return;
      const panel = root.querySelector('.agt-panel');
      if (!panel) return;
      panel.classList.toggle('is-light', isHostLightTheme(panel));

      const curActiveCid = String(
        (document.hidden && hud.activeConvId && hud.activeConvId !== '__init__'
          ? hud.activeConvId
          : detectActiveConvId()) || ''
      ).trim().toLowerCase();

      const reports = Array.isArray(hud.cachedReports)
        ? hud.cachedReports.slice().sort((a, b) => (Number(b && b.finishedAtMs) || 0) - (Number(a && a.finishedAtMs) || 0))
        : [];

      let rowsHtml = '';
      if (reports.length === 0) {
        rowsHtml = '<div class="agt-hist-empty">暂无已完成的任务记录</div>';
      } else {
        const nowMs = Date.now();
        rowsHtml = reports.map((r) => {
          if (!r || typeof r !== 'object') return '';
          if (r.kind === 'cloud') {
            const arrowHtml = r.cloudDir === 'up'
              ? '<span class="agt-t2 agt-fw-bold">▲</span>'
              : '<span class="agt-t5 agt-fw-bold">▼</span>';
            const cloudTitle = `侦测到云端额度变化\n记录于 ${fmtHistTooltipDateTime(r.finishedAtMs, nowMs)}`;
            return `<div class="agt-hist-row" title="${esc(cloudTitle)}"><span class="agt-hist-round is-cloud">云端</span><span class="agt-hist-time">${esc(fmtHistClockHM(r.finishedAtMs))}</span><span>${fmtHistCloudCellHtml(r.cloudDelta5h, '5h')}</span><span>${fmtHistCloudCellHtml(r.cloudDeltaWeek, 'weekly')}</span><span><span class="agt-t-na">—</span></span><span><span class="agt-t-na">—</span></span><span class="agt-hist-tail">${arrowHtml}</span></div>`;
          }
          const rowCid = String(r.convId || '').trim().toLowerCase();
          const parentCid = String(r.parentConvId || '').trim().toLowerCase();
          const isSide = Boolean(r.isSide);
          const isCurrentConv = Boolean(curActiveCid && (rowCid === curActiveCid || (isSide && parentCid === curActiveCid)));
          const roundNum = (r.round !== null && r.round !== undefined) ? r.round : 0;
          const roundTxt = `${isCurrentConv ? '✦' : ''}${isSide ? '↳' : ''}R${roundNum}`;
          const roundCls = isCurrentConv ? 'agt-hist-round is-current' : 'agt-hist-round';
          let tail = '';
          if (r.isMerged === true) tail += '🔀';
          if (r.terminalState === 'canceled') tail += '⛔';
          else if (r.terminalState === 'error') tail += '⚠️';
          const rowCls = r.isMerged === true ? 'agt-hist-row is-merged' : 'agt-hist-row';
          const titleTxt = buildHistRowTitle(r, nowMs);
          return `<div class="${rowCls}" title="${esc(titleTxt)}"><span class="${roundCls}">${esc(roundTxt)}</span><span class="agt-hist-time">${esc(fmtHistClockHM(r.finishedAtMs))}</span><span>${fmtHistQuotaCellHtml(r, '5h')}</span><span>${fmtHistQuotaCellHtml(r, 'weekly')}</span><span>${fmtHistCtxCellHtml(r)}</span><span>${fmtHistHitCellHtml(r)}</span><span class="agt-hist-tail">${esc(tail)}</span></div>`;
        }).join('');
      }

      const html = `
        <div class="agt-hist-thead">
          <span>轮次</span>
          <span>时间</span>
          <span>5h</span>
          <span>周</span>
          <span>上下文</span>
          <span>命中</span>
          <span></span>
        </div>
        <div class="agt-hist-tbody">${rowsHtml}</div>
        <div class="agt-panel-foot" style="justify-content:space-between;">
          <button type="button" class="agt-foot-back" data-agt-pet="back-card" title="返回信息卡片">← 返回</button>
          <span style="font-size:10px;color:var(--muted-foreground, #94a3b8);">共 ${reports.length} 条 · 重启清空</span>
        </div>
      `;

      if (panel.__agtHistHtml !== html || panel.getAttribute('data-mode') !== 'history') {
        const oldTbody = panel.getAttribute('data-mode') === 'history' ? panel.querySelector('.agt-hist-tbody') : null;
        const prevTbodyTop = oldTbody ? (oldTbody.scrollTop || 0) : 0;
        panel.setAttribute('data-mode', 'history');
        panel.__agtCardHtml = '';
        panel.__agtHistHtml = html;
        panel.innerHTML = html;
        panel.scrollTop = 0;
        if (prevTbodyTop > 0) {
          const newTbody = panel.querySelector('.agt-hist-tbody');
          if (newTbody) newTbody.scrollTop = prevTbodyTop;
        }
      }
    }

    const BDAY_MONTH_DAYS = [0, 31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

    function measureAndClipUserName(raw, maxUnits = 3.0) {
      const clean = String(raw || '').replace(/[\r\n\t]+/g, ' ');
      let total = 0;
      let clipped = '';
      for (const ch of Array.from(clean.trim())) {
        const cp = ch.codePointAt(0) || 0;
        if (cp < 0x20 || cp === 0x7F) continue;
        const w = (cp <= 0x7E || (cp >= 0xFF61 && cp <= 0xFF9F)) ? 0.5 : (USER_NAME_EMOJI_RE.test(ch) ? 1.2 : 1.0);
        if (total + w <= maxUnits + 1e-9) {
          clipped += ch;
        }
        total += w;
      }
      return {
        totalUnits: Math.round(total * 10) / 10,
        isOver: total > maxUnits + 1e-9,
        clipped: clipped.trim()
      };
    }

    function fmtIdleSecLabel(sec) {
      const n = Number(sec);
      if (!Number.isFinite(n) || n <= 0) return '已关闭';
      if (n % 60 === 0 && n >= 180) return `${n / 60}分钟`;
      return `${Math.round(n)}s`;
    }

    function renderSwitchHtml(attrName, attrVal, isOn, title = '') {
      const on = Boolean(isOn);
      return `<button type="button" role="switch" aria-checked="${on}" class="agt-switch${on ? ' is-on' : ''}" ${attrName}="${esc(attrVal)}"${title ? ` title="${esc(title)}"` : ''}></button>`;
    }

    function renderSettingsPanel(resetScroll = false) {
      const root = document.getElementById(IDS.petRoot);
      if (!root || hud.panelMode !== 'settings') return;
      const panel = root.querySelector('.agt-panel');
      if (!panel) return;
      panel.classList.toggle('is-light', isHostLightTheme(panel));

      const wasSettings = panel.getAttribute('data-mode') === 'settings';
      const oldBody = wasSettings ? panel.querySelector('.agt-scroll-body') : null;
      const prevScroll = (!resetScroll && oldBody) ? (oldBody.scrollTop || 0) : 0;

      const curTab = ['basic', 'feature', 'style', 'sound', 'advanced'].includes(hud.settingsTab) ? hud.settingsTab : 'basic';
      const pluginVer = hud.pluginVersion || '0.10.15-rc.1+0102';
      const p = hud.prefs;

      let tabHtml = '';
      if (curTab === 'basic') {
        const curSize = p.size || 112;
        const curOpacity = Math.round((p.opacity ?? 1) * 100);
        const nameCheck = measureAndClipUserName(hud.rawUserNameInput, 3.0);
        const curBday = typeof p.userBirthday === 'string' ? p.userBirthday.trim() : '';
        const bParts = curBday ? curBday.split('-') : ['', ''];
        const curMonth = bParts[0] ? Number(bParts[0]) : 0;
        const curDay = bParts[1] ? Number(bParts[1]) : 1;
        const maxD = curMonth > 0 && BDAY_MONTH_DAYS[curMonth] ? BDAY_MONTH_DAYS[curMonth] : 31;

        const rawIdle = Number(p.idleRotateSec);
        const curIdleSec = Number.isFinite(rawIdle) ? Math.round(rawIdle) : 30;
        const idleOn = curIdleSec > 0;
        const isLongIdle = curIdleSec > 60;

        const rawThink = Number(p.thinkRotateSec);
        const curThinkSec = Number.isFinite(rawThink) ? Math.round(rawThink) : 8;
        const thinkOn = curThinkSec > 0;

        const curStarEnabled = p.bgStarEnabled !== false;
        const curStarSize = Object.prototype.hasOwnProperty.call(STAR_SIZE_RATIOS, p.bgStarSize) ? p.bgStarSize : 'lg';
        const curStarPx = computeBgStarPx(curSize, curStarSize);

        tabHtml = `
          <div class="agt-set-row is-first">
            <div class="agt-set-label is-tight">
              <span>🏷️ 当前版本</span>
              <span class="agt-mono" data-agt-val="version" style="opacity:.88;">${esc(pluginVer)}</span>
            </div>
          </div>

          <div class="agt-set-row">
            <div class="agt-set-label"><span>📏 挂件大小</span><span class="agt-mono" data-agt-val="size">${curSize}px</span></div>
            <input type="range" class="agt-range" min="64" max="200" step="2" value="${curSize}" data-agt-range="size" />
          </div>

          <div class="agt-set-row">
            <div class="agt-set-label"><span>👁 透明度</span><span class="agt-mono" data-agt-val="opacity">${curOpacity}%</span></div>
            <input type="range" class="agt-range" min="35" max="100" step="5" value="${curOpacity}" data-agt-range="opacity" />
          </div>

          <div class="agt-set-row">
            <div class="agt-set-label">
              <span>👤 用户称呼</span>
              <span data-agt-val="userNameBadge">${nameCheck.isOver
                ? '<span class="agt-name-warn">称呼太长喵！</span>'
                : `<span class="agt-mono" style="font-size:10px;opacity:.72;">${p.userName ? esc(p.userName) : '默认: 搭档'}</span>`}</span>
            </div>
            <input type="text" class="agt-input-text${nameCheck.isOver ? ' is-over' : ''}" data-agt-input="userName" placeholder="搭档" value="${esc(hud.rawUserNameInput)}" />
            <div class="agt-set-hint" data-agt-val="userNameHint" style="${nameCheck.isOver ? '' : 'display:none;'}">超出 3 个全角字宽，实际生效取前 3 字：<strong>${esc(nameCheck.clipped)}</strong></div>
            <div class="agt-set-hint">* 受台词设计影响，仅部分台词生效。</div>
          </div>

          <div class="agt-set-row">
            <div class="agt-set-label">
              <span>🎂 生日设置</span>
              ${curMonth === 0 ? '<span class="agt-mono" style="font-size:10.5px;opacity:.82;">未设置(无生日台词)</span>' : ''}
            </div>
            <div class="agt-select-row">
              <select class="agt-select" data-agt-bday="month">
                <option value="0"${curMonth === 0 ? ' selected' : ''}>未设置</option>
                ${Array.from({ length: 12 }, (_, i) => i + 1).map((m) => `<option value="${m}"${curMonth === m ? ' selected' : ''}>${m}月</option>`).join('')}
              </select>
              <select class="agt-select" data-agt-bday="day"${curMonth === 0 ? ' disabled' : ''}>
                ${Array.from({ length: maxD }, (_, i) => i + 1).map((d) => `<option value="${d}"${curDay === d ? ' selected' : ''}>${d}日</option>`).join('')}
              </select>
            </div>
          </div>

          <div class="agt-set-row">
            <div class="agt-set-label${!idleOn ? ' is-tight' : ''}">
              <span>🔄 待机轮换周期</span>
              <span style="display:inline-flex;align-items:center;gap:7px;">
                <span class="agt-mono" data-agt-val="idleRotateSec">${fmtIdleSecLabel(curIdleSec)}</span>
                ${renderSwitchHtml('data-agt-toggle', 'idleRotateOn', idleOn)}
              </span>
            </div>
            ${idleOn ? `
              <input type="range" class="agt-range${isLongIdle ? ' is-dimmed' : ''}" min="5" max="60" step="1" value="${Math.min(60, Math.max(5, curIdleSec))}" data-agt-range="idleRotateSec" />
              <div class="agt-chip-row" style="margin-top:4px;">
                ${[
                  [180, '3分钟'],
                  [300, '5分钟'],
                  [600, '10分钟']
                ].map(([sec, lbl]) => `<button type="button" class="agt-chip${curIdleSec === sec ? ' is-active' : ''}" data-agt-idle-preset="${sec}">${lbl}</button>`).join('')}
              </div>
            ` : ''}
          </div>

          <div class="agt-set-row">
            <div class="agt-set-label${!thinkOn ? ' is-tight' : ''}">
              <span>⚡ 思考轮换周期</span>
              <span style="display:inline-flex;align-items:center;gap:7px;">
                <span class="agt-mono" data-agt-val="thinkRotateSec">${thinkOn ? `${curThinkSec}s` : '已关闭'}</span>
                ${renderSwitchHtml('data-agt-toggle', 'thinkRotateOn', thinkOn)}
              </span>
            </div>
            ${thinkOn ? `
              <input type="range" class="agt-range" min="5" max="30" step="1" value="${Math.min(30, Math.max(5, curThinkSec))}" data-agt-range="thinkRotateSec" />
            ` : ''}
          </div>

          <div class="agt-set-row">
            <div class="agt-set-label${!curStarEnabled ? ' is-tight' : ''}">
              <span>✨ 后台会话星标</span>
              ${renderSwitchHtml('data-agt-toggle', 'bgStarEnabled', curStarEnabled)}
            </div>
            ${curStarEnabled ? `
              <div class="agt-set-sub">
                <div class="agt-set-label" style="font-size:11px;margin-bottom:4px;">
                  <span>↳ 星标大小</span>
                  <span class="agt-mono" data-agt-val="bgStarSize">${curStarPx}px</span>
                </div>
                <div class="agt-chip-row">
                  ${[
                    ['sm', '小'],
                    ['md', '中'],
                    ['lg', '大'],
                    ['xl', '超大']
                  ].map(([k, lbl]) => `<button type="button" class="agt-chip${curStarSize === k ? ' is-active' : ''}" data-agt-star-size="${k}">${lbl}</button>`).join('')}
                </div>
              </div>
            ` : ''}
          </div>

          <div class="agt-set-row">
            <div class="agt-set-label is-tight">
              <span>📊 输入框下方统计栏</span>
              ${renderSwitchHtml('data-agt-toggle', 'showStatsBar', p.showStatsBar !== false)}
            </div>
          </div>
        `;
      } else if (curTab === 'feature') {
        const curIdleAutoPop = p.idleBubbleAutoPop !== false;
        const curIdleAlwaysAutoPop = p.idleBubbleAlwaysAutoPop === true;
        const curBubblePaceShow = p.bubblePaceShow === true;
        const curBubblePace5h = p.bubblePace5h !== false;
        const curBubblePaceWeek = p.bubblePaceWeek !== false;
        const curWeekPaceMode = Object.prototype.hasOwnProperty.call(WEEK_PACE_TOLERANCE_MAP, p.weekPaceMode)
          ? p.weekPaceMode
          : 'balanced';
        const curThinkBubble = p.thinkingBubble !== false;
        const curThinkAutoPop = p.thinkingBubbleAutoPop !== false;
        const curTurnBubble = p.turnCostBubble !== false;
        const curTurnQuota = ['off', 'cache', 'standard'].includes(p.turnQuotaMode) ? p.turnQuotaMode : 'standard';

        tabHtml = `
          <div class="agt-set-row is-first">
            <div class="agt-set-label${!curIdleAutoPop ? ' is-tight' : ''}">
              <span>💬 额度气泡自动弹出</span>
              ${renderSwitchHtml('data-agt-toggle', 'idleBubbleAutoPop', curIdleAutoPop)}
            </div>
            ${curIdleAutoPop ? `
              <div class="agt-set-sub">
                <div class="agt-set-label is-tight" style="font-size:11px;">
                  <span>↳ 总是自动弹出</span>
                  ${renderSwitchHtml('data-agt-toggle', 'idleBubbleAlwaysAutoPop', curIdleAlwaysAutoPop)}
                </div>
              </div>
              <div class="agt-set-hint">${curIdleAlwaysAutoPop
                ? '待机或结束报告解除满 5s 自动展开额度气泡；手动关闭后满 5s 仍会再次弹出'
                : '待机或结束报告解除满 5s 自动展开额度气泡；待机时手动关掉后将保持收起，直至下次思考后恢复'}</div>
            ` : '<div class="agt-set-hint">开启后，待机或结束报告解除满 5s 自动展开额度气泡</div>'}
          </div>

          <div class="agt-set-row">
            <div class="agt-set-label${!curBubblePaceShow ? ' is-tight' : ''}">
              <span>📏 额度气泡配速指示</span>
              ${renderSwitchHtml('data-agt-toggle', 'bubblePaceShow', curBubblePaceShow)}
            </div>
            ${curBubblePaceShow ? `
              <div class="agt-set-sub">
                <div class="agt-set-label" style="font-size:11px;">
                  <span>↳ 5h 配速</span>
                  ${renderSwitchHtml('data-agt-toggle', 'bubblePace5h', curBubblePace5h)}
                </div>
                <div class="agt-set-label is-tight" style="font-size:11px;">
                  <span>↳ 周配速</span>
                  ${renderSwitchHtml('data-agt-toggle', 'bubblePaceWeek', curBubblePaceWeek)}
                </div>
              </div>
            ` : ''}
            <div class="agt-set-hint">在待机额度气泡「剩余」百分比前标注配速：宽裕标绿 ↑，过快标红 ↓，均衡不显示</div>
          </div>

          <div class="agt-set-row">
            <div class="agt-set-label"><span>📐 周配速线容差模式</span></div>
            <div class="agt-chip-row">
              ${[
                ['sensitive', '灵敏'],
                ['balanced', '均衡'],
                ['workday', '工作日']
              ].map(([k, lbl]) => `<button type="button" class="agt-chip${curWeekPaceMode === k ? ' is-active' : ''}" data-agt-week-pace="${k}">${lbl}</button>`).join('')}
            </div>
            <div class="agt-set-hint">${esc(WEEK_PACE_HINTS[curWeekPaceMode])}</div>
          </div>

          <div class="agt-set-row">
            <div class="agt-set-label${!curThinkBubble ? ' is-tight' : ''}">
              <span>⚡ 思考中忙碌气泡</span>
              ${renderSwitchHtml('data-agt-toggle', 'thinkingBubble', curThinkBubble)}
            </div>
            ${curThinkBubble ? `
              <div class="agt-set-sub">
                <div class="agt-set-label is-tight" style="font-size:11px;">
                  <span>↳ 总是自动弹出</span>
                  ${renderSwitchHtml('data-agt-toggle', 'thinkingBubbleAutoPop', curThinkAutoPop)}
                </div>
              </div>
            ` : ''}
          </div>

          <div class="agt-set-row">
            <div class="agt-set-label${!curTurnBubble ? ' is-tight' : ''}">
              <span>📋 任务完成报告</span>
              ${renderSwitchHtml('data-agt-toggle', 'turnCostBubble', curTurnBubble)}
            </div>
            ${curTurnBubble ? `
              <div class="agt-set-sub">
                <div class="agt-set-label" style="font-size:11px;margin-bottom:4px;"><span>↳ 报告额度获取</span></div>
                <div class="agt-chip-row">
                  ${[
                    ['off', '关闭'],
                    ['cache', '仅缓存'],
                    ['standard', '标准']
                  ].map(([k, lbl]) => `<button type="button" class="agt-chip${curTurnQuota === k ? ' is-active' : ''}" data-agt-turn-quota="${k}">${lbl}</button>`).join('')}
                </div>
                <div class="agt-set-hint">${
                  curTurnQuota === 'off'
                    ? '仅展示命中与上下文，不查额度'
                    : (curTurnQuota === 'cache'
                        ? '任务结束时仅读系统缓存额度，不查云端（可能滞后或不准）'
                        : '任务结束时必定查询云端最新额度，消耗统计最准（默认）')
                }</div>
              </div>
            ` : '<div class="agt-set-hint">关闭后不展示完成报告且不查询结算额度</div>'}
          </div>
        `;
      } else if (curTab === 'style') {
        const curBubbleScale = Math.max(0.65, Math.min(1.6, Number(p.bubbleScale) || 1));
        const curBubblePct = Math.round(curBubbleScale * 100);
        const curPalette = BUBBLE_PALETTE_KEYS.includes(p.bubblePalette) ? p.bubblePalette : 'auto';
        const curCostColor = p.turnCostColor !== false;
        const curFullRange = p.turnCostFullRange === true;
        const pair5h = getTurnCostPair('5h');
        const pairWeek = getTurnCostPair('weekly');
        const isDefaultTiers =
          !curFullRange &&
          pair5h[0] === DEFAULT_TURN_COST_5H[0] &&
          pair5h[1] === DEFAULT_TURN_COST_5H[1] &&
          pairWeek[0] === DEFAULT_TURN_COST_WEEK[0] &&
          pairWeek[1] === DEFAULT_TURN_COST_WEEK[1];

        tabHtml = `
          <div class="agt-set-row is-first">
            <div class="agt-set-label">
              <span>💭 气泡大小</span>
              <span class="agt-mono" data-agt-val="bubbleScale">${curBubblePct}% (${Math.round(222 * curBubbleScale)}×${Math.round(152 * curBubbleScale)})</span>
            </div>
            <div class="agt-chip-row">
              ${[
                [0.8, '小'],
                [1.0, '中'],
                [1.2, '大'],
                [1.45, '超大']
              ].map(([sc, lbl]) => `<button type="button" class="agt-chip${Math.abs(curBubbleScale - sc) < 0.03 ? ' is-active' : ''}" data-agt-bubble-size="${sc}">${lbl}</button>`).join('')}
            </div>
          </div>

          <div class="agt-set-row">
            <div class="agt-set-label"><span>🖌️ 气泡配色方案</span></div>
            <div class="agt-chip-row">
              ${BUBBLE_PALETTE_LIST.map((it) =>
                `<button type="button" class="agt-chip is-pal${curPalette === it.key ? ' is-active' : ''}" data-agt-bubble-pal="${it.key}"><span class="agt-pal-dot" style="background:${it.swatch};"></span>${esc(it.label)}</button>`
              ).join('')}
            </div>
            <div class="agt-set-hint">${esc(BUBBLE_PALETTE_HINTS[curPalette])}</div>
          </div>

          <div class="agt-set-row">
            <div class="agt-set-label${!curCostColor ? ' is-tight' : ''}">
              <span>🎨 消耗预警着色</span>
              <span style="display:inline-flex;align-items:center;gap:5px;">
                ${curCostColor ? `
                  <button type="button" class="agt-chip" data-agt-pet="reset-cost-tiers"${isDefaultTiers ? ' style="opacity:.45;"' : ''} title="恢复默认阈值 (5h: 10%/20%, 周: 3%/8%)">重置</button>
                  <button type="button" class="agt-chip${curFullRange ? ' is-active' : ''}" data-agt-pet="toggle-cost-range" title="切换 0~30% 高精度区间 / 0~100% 全区间">全区间</button>
                ` : ''}
                ${renderSwitchHtml('data-agt-toggle', 'turnCostColor', curCostColor)}
              </span>
            </div>
            ${curCostColor ? `
              <div class="agt-set-sub">
                ${renderDualThresholdBlockHtml('5h', '5h 窗口', pair5h, curFullRange)}
                ${renderDualThresholdBlockHtml('weekly', '周窗口', pairWeek, curFullRange, 'margin-top:7px;')}
              </div>
            ` : '<div class="agt-set-hint">关闭后，完成报告与任务记录中的额度消耗统一显示为蓝色</div>'}
          </div>
        `;
      } else if (curTab === 'sound') {
        const soundMasterOn = p.soundMaster !== false;
        const rawVol = p.volume !== undefined && p.volume !== null && p.volume !== '' && typeof p.volume !== 'boolean' ? Number(p.volume) : 0.8;
        const safeVol = Number.isFinite(rawVol) ? Math.max(0, Math.min(1, rawVol)) : 0.8;
        const volPct = Math.round(safeVol * 100);

        tabHtml = `
          <div class="agt-set-row is-first">
            <div class="agt-set-label${!soundMasterOn ? ' is-tight' : ''}">
              <span>🔊 音效总开关</span>
              <span style="display:inline-flex;align-items:center;gap:7px;">
                <span class="agt-mono" data-agt-val="volume">${!soundMasterOn ? '已静音' : (volPct === 0 ? '0% (静音)' : `${volPct}%`)}</span>
                ${renderSwitchHtml('data-agt-toggle', 'soundMaster', soundMasterOn)}
              </span>
            </div>
            ${soundMasterOn ? `
              <input type="range" class="agt-range" min="0" max="100" step="1" value="${volPct}" data-agt-range="volume" />
            ` : `<div class="agt-set-hint">全局静音中（已保留原音量设定 ${volPct}%）</div>`}
          </div>

          <div style="${soundMasterOn ? '' : 'opacity:.42;pointer-events:none;'}">
            <div class="agt-set-row">
              <div class="agt-set-label is-tight">
                <span>👆 点击互动音效</span>
                ${renderSwitchHtml('data-agt-toggle', 'soundInteract', p.soundInteract !== false)}
              </div>
            </div>

            <div class="agt-set-row">
              <div class="agt-set-group-hd" style="margin-top:0;">前台提示音</div>
              <div class="agt-set-label"><span>开始思考 / 异步恢复</span>${renderSwitchHtml('data-agt-toggle', 'soundStart', p.soundStart !== false)}</div>
              <div class="agt-set-label"><span>任务完成</span>${renderSwitchHtml('data-agt-toggle', 'soundFgDone', p.soundFgDone !== false)}</div>
              <div class="agt-set-label"><span>等待确认（权限 / 提问）</span>${renderSwitchHtml('data-agt-toggle', 'soundFgAsk', p.soundFgAsk !== false)}</div>
              <div class="agt-set-label is-tight"><span>异常中断</span>${renderSwitchHtml('data-agt-toggle', 'soundFgError', p.soundFgError !== false)}</div>
            </div>

            <div class="agt-set-row">
              <div class="agt-set-group-hd" style="margin-top:0;">后台提示音</div>
              <div class="agt-set-label"><span>任务完成</span>${renderSwitchHtml('data-agt-toggle', 'soundBgDone', p.soundBgDone !== false)}</div>
              <div class="agt-set-label"><span>等待确认（权限 / 提问）</span>${renderSwitchHtml('data-agt-toggle', 'soundBgInterrupt', p.soundBgInterrupt !== false)}</div>
              <div class="agt-set-label"><span>异常中断</span>${renderSwitchHtml('data-agt-toggle', 'soundBgError', p.soundBgError !== false)}</div>
              <div class="agt-set-label is-tight" style="margin-top:6px;">
                <span>窗口隐藏时保持推送与播音</span>
                ${renderSwitchHtml('data-agt-toggle', 'bgPushEnabled', p.bgPushEnabled !== false)}
              </div>
              <div class="agt-set-hint">关闭后，窗口最小化或被全屏遮挡期间暂停后台推送与提示音</div>
            </div>
          </div>
        `;
      } else if (curTab === 'advanced') {
        const curPats = Math.max(0, Math.floor(Number(p.patCount) || 0));
        const patCleared = curPats <= 0;
        const curPollMs = Number(p.contextPollMs) === 1000 ? 1000 : 400;
        const curThinkQuota = ['off', 'cache', 'force'].includes(p.thinkingQuotaMode) ? p.thinkingQuotaMode : 'off';
        const curCloudDetect = p.cloudQuotaDetect !== false;
        const curCloudStar = p.cloudQuotaStar !== false;
        const curCloudReset = p.cloudQuotaReset !== false;
        const curCloudPoke = p.cloudQuotaPokeClear !== false;
        const curRpcAudit = p.debugRpcAudit !== false;
        const curAutoAvoidRight = p.autoAvoidRightSidebar === true;
        const curFlipHint = p.bubbleFlipHint !== false;

        tabHtml = `
          <div class="agt-set-row is-first">
            <div class="agt-set-label is-tight">
              <span>👆 重置戳一戳次数</span>
              <span style="display:inline-flex;align-items:center;gap:6px;">
                <span class="agt-mono" data-agt-val="patCount" style="font-size:10.5px;opacity:.75;">${curPats} 次</span>
                <button type="button" class="agt-chip${patCleared ? ' is-cleared' : ' agt-chip-danger'} agt-pat-reset-btn" data-agt-pet="reset-pat-count"${patCleared ? ' disabled' : ''} title="${patCleared ? '当前戳一戳次数已为 0' : '按住 5 秒清零累计戳一戳次数'}">${patCleared ? '已清零' : '按住清零'}</button>
              </span>
            </div>
            <div class="agt-pat-reset-track" data-agt-pat-reset-track="1"><div class="agt-pat-reset-fill"></div></div>
          </div>

          <div class="agt-set-row">
            <div class="agt-set-label">
              <span>⏱️ 本地状态轮询</span>
            </div>
            <div class="agt-chip-row">
              <button type="button" class="agt-chip${curPollMs === 400 ? ' is-active' : ''}" data-agt-poll-ms="400">快速 0.4s</button>
              <button type="button" class="agt-chip${curPollMs === 1000 ? ' is-active' : ''}" data-agt-poll-ms="1000">低速 1.0s</button>
            </div>
            <div class="agt-set-hint">${curPollMs === 1000
              ? '轻微减少磁盘读写，报告与姿态切换可能略微迟滞'
              : '高频读取纯本地状态（零网络请求），动画与报告响应最快'}</div>
          </div>

          <div class="agt-set-row">
            <div class="agt-set-label is-tight">
              <span>↔️ 右侧边栏自动避让</span>
              ${renderSwitchHtml('data-agt-toggle', 'autoAvoidRightSidebar', curAutoAvoidRight)}
            </div>
            <div class="agt-set-hint">开启后，当挂件贴靠窗口右边缘且右侧展开边栏或分屏时自动翻转至左侧，关闭边栏后恢复</div>
          </div>

          <div class="agt-set-row">
            <div class="agt-set-label is-tight">
              <span>💬 气泡翻页提示</span>
              ${renderSwitchHtml('data-agt-toggle', 'bubbleFlipHint', curFlipHint)}
            </div>
            <div class="agt-set-hint">在待机额度框与完成报告框右下边缘显示「•••」对话翻页小气泡（翻面后变为 ×）</div>
          </div>

          <div class="agt-set-row">
            <div class="agt-set-label"><span>⚡ 思考中实时额度</span></div>
            <div class="agt-chip-row">
              <button type="button" class="agt-chip${curThinkQuota === 'off' ? ' is-active' : ''}" data-agt-think-quota="off">关闭</button>
              <button type="button" class="agt-chip${curThinkQuota === 'cache' ? ' is-active' : ''}" data-agt-think-quota="cache">仅缓存</button>
              <button type="button" class="agt-chip agt-chip-danger${curThinkQuota === 'force' ? ' is-active' : ''}" data-agt-think-quota="force">!! 实时 !!</button>
            </div>
            <div class="agt-set-hint${curThinkQuota === 'force' ? ' is-danger' : ''}">${
              curThinkQuota === 'off'
                ? '思考期间不查额度，回合结束后统一结算（默认）'
                : (curThinkQuota === 'cache'
                    ? '思考中按冷却读取本地缓存，数值可能滞后'
                    : '!! 思考中每 5s 强制穿透查询最新额度，存在云端探测风险 !!')
            }</div>
          </div>

          <div class="agt-set-row">
            <div class="agt-set-label${!curCloudDetect ? ' is-tight' : ''}">
              <span>☁️ 云端额度变动侦测</span>
              ${renderSwitchHtml('data-agt-toggle', 'cloudQuotaDetect', curCloudDetect)}
            </div>
            ${curCloudDetect ? `
              <div class="agt-set-sub">
                <div class="agt-set-label" style="font-size:11px;">
                  <span>↳ 待机星标提醒</span>
                  ${renderSwitchHtml('data-agt-toggle', 'cloudQuotaStar', curCloudStar)}
                </div>
                <div class="agt-set-label" style="font-size:11px;">
                  <span>↳ 记录满额重置 (100%)</span>
                  ${renderSwitchHtml('data-agt-toggle', 'cloudQuotaReset', curCloudReset)}
                </div>
                <div class="agt-set-label is-tight" style="font-size:11px;">
                  <span>↳ 戳挂件消除星标</span>
                  ${renderSwitchHtml('data-agt-toggle', 'cloudQuotaPokeClear', curCloudPoke)}
                </div>
              </div>
              <div class="agt-set-hint">基于自然缓存读取（不新增后台轮询）侦测 Gemini 池账外消耗、Google 后记账或回血变动并记入任务记录；星标上升常亮青绿、下降常亮暗红</div>
            ` : '<div class="agt-set-hint">关闭后不记录空闲期侦测到的云端额度变化</div>'}
          </div>

          <div class="agt-set-row">
            <div class="agt-set-label is-tight">
              <span>🛠️ RPC 请求审计日志</span>
              ${renderSwitchHtml('data-agt-toggle', 'debugRpcAudit', curRpcAudit)}
            </div>
            <div class="agt-set-hint">将账号与额度 RPC 调用摘要写入插件目录 debug_logs/（v1.0 发布前默认开启）</div>
          </div>

          <div class="agt-set-row">
            <div class="agt-set-label${!hud.confirmSessionMute ? ' is-tight' : ''}">
              <span>🔕 本次运行完全静默</span>
              ${!hud.confirmSessionMute
                ? '<button type="button" class="agt-chip agt-chip-danger" data-agt-pet="prompt-session-mute">暂时关闭</button>'
                : ''}
            </div>
            ${hud.confirmSessionMute ? `
              <div class="agt-mute-confirm-box">
                <div class="agt-mute-confirm-txt">确认后将关闭桌宠与底部状态栏，本次运行期间不再显示。重启 Antigravity（或执行 Reload Window）后自动恢复。</div>
                <div class="agt-mute-confirm-actions">
                  <button type="button" class="agt-btn" data-agt-pet="cancel-session-mute">取消</button>
                  <button type="button" class="agt-btn agt-btn-danger-fill" data-agt-pet="confirm-session-mute">确认关闭</button>
                </div>
              </div>
            ` : '<div class="agt-set-hint">关闭挂件与底部统计栏且不修改配置，重启客户端或重载窗口后自动恢复</div>'}
          </div>
        `;
      }

      if (hud.isChargingPatReset || hud.patResetShowTimer || hud.patResetDoneTimer) {
        clearPatResetHoldState();
      }
      panel.setAttribute('data-mode', 'settings');
      panel.__agtCardHtml = '';
      panel.__agtHistHtml = '';
      panel.innerHTML = `
        <div class="agt-scroll-body">${tabHtml}</div>
        <div class="agt-panel-foot">
          <button type="button" class="agt-foot-back" data-agt-pet="back-card" title="返回信息卡片">←</button>
          <div class="agt-tab-bar">
            ${[
              ['basic', '基础'],
              ['feature', '功能'],
              ['style', '样式'],
              ['sound', '音效'],
              ['advanced', '高级']
            ].map(([k, lbl]) => `<button type="button" class="agt-tab-btn${curTab === k ? ' is-active' : ''}" data-agt-tab="${k}">${lbl}</button>`).join('')}
          </div>
        </div>
      `;
      panel.scrollTop = 0;
      const newBody = panel.querySelector('.agt-scroll-body');
      if (newBody) newBody.scrollTop = prevScroll;
    }

    function syncMinimizedDomState() {
      const root = document.getElementById(IDS.petRoot);
      if (!root) return;
      const min = isMinimizedMode();
      root.classList.toggle('is-minimized', min);
      if (min) {
        root.classList.remove('is-panel-open');
        if (root.getAttribute('data-pose') !== 'poke') {
          root.setAttribute('data-pose', 'idle');
        }
      }
      const avatarBtn = root.querySelector('.agt-avatar-btn');
      if (avatarBtn) {
        const wantTitle = min ? MINIMIZED_STAR_TITLE : '';
        if ((avatarBtn.getAttribute('title') || '') !== wantTitle) {
          avatarBtn.setAttribute('title', wantTitle);
        }
      }
    }

    function updatePetWidget() {
      if (hud.unmounted) return;
      const root = document.getElementById(IDS.petRoot);
      if (!root) return;
      if (isMinimizedMode()) {
        syncMinimizedDomState();
        return;
      }
      syncThinkingTransition();
      updatePetPoseDom();
      updateBgStarDom();
      syncBubblePaletteDom();
      if (hud.bubbleStage > 0) {
        renderThoughtBubbleContent(false);
      }
      if (hud.panelMode === 'card') {
        renderTelemetryCard();
      } else if (hud.panelMode === 'history') {
        renderHistoryPanel();
      }
    }

    function mountPetWidget() {
      if (hud.unmounted || document.getElementById(IDS.petRoot) || !document.body) return;

      const root = document.createElement('div');
      root.id = IDS.petRoot;
      root.setAttribute('data-pose', 'idle');

      const initSrc = hud.curFrameSrc || pickFrameForPose('idle', false);
      if (initSrc) hud.curFrameSrc = initSrc;
      const framesHtml = `<img class="agt-frame is-active" alt="Gemini-tan" draggable="false" ${initSrc ? `src="${initSrc}"` : ''} />`;

      root.innerHTML = `
        <div class="agt-stage">
          <div class="agt-thought-wrap">
            <svg class="agt-thought-svg" viewBox="0 0 222 152" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
              <ellipse cx="111" cy="57" rx="102" ry="50" stroke-width="4" />
              <ellipse cx="150" cy="116" rx="11" ry="7.5" stroke-width="3.2" />
              <ellipse cx="168" cy="134" rx="7" ry="5" stroke-width="3" />
            </svg>
            <div class="agt-flip-badge is-hidden" aria-hidden="true">
              <svg viewBox="0 0 28 22" xmlns="http://www.w3.org/2000/svg">
                <ellipse class="agt-fb-disc" cx="14" cy="11" rx="11.8" ry="8.8" />
                <g class="agt-fb-front">
                  <circle class="agt-fb-dot d1" cx="8.4" cy="11" r="1.7" />
                  <circle class="agt-fb-dot d2" cx="14.0" cy="11" r="1.7" />
                  <circle class="agt-fb-dot d3" cx="19.6" cy="11" r="1.7" />
                </g>
                <g class="agt-fb-back">
                  <path class="agt-fb-glyph" d="M10.8 7.8L17.2 14.2M17.2 7.8L10.8 14.2" />
                </g>
              </svg>
            </div>
            <div class="agt-thought-hit"></div>
          </div>

          <div class="agt-panel"></div>

          <div class="agt-bg-star" data-state="hidden" aria-hidden="true">${buildStarSvg('agt-bgs')}</div>

          <div class="agt-avatar-btn" role="button" aria-label="Gemini-tan 挂件" title="">
            <div class="agt-avatar-flip">
              <div class="agt-avatar-anim">
                ${framesHtml}
                <div class="agt-min-star" aria-hidden="true">${buildStarSvg('agt-mins')}</div>
              </div>
            </div>
          </div>
        </div>
      `;

      document.body.appendChild(root);
      const thoughtWrap = root.querySelector('.agt-thought-wrap');
      if (thoughtWrap) syncBubblePaletteDom(thoughtWrap);
      const bgStar = root.querySelector('.agt-bg-star');
      if (bgStar) {
        bgStar.classList.toggle('is-host-light', isHostLightTheme(root));
        bgStar.addEventListener('transitionend', (e) => {
          if (e.target === bgStar && e.propertyName === 'opacity' && !bgStar.classList.contains('is-visible')) {
            bgStar.dataset.state = 'hidden';
          }
        });
      }
      root.addEventListener('transitionend', (e) => {
        if (e.target === root && e.propertyName === 'left') {
          clearAvoidMovingState(root);
        }
      });
      syncMinimizedDomState();
      applyPetPositionFromAnchor();

      const avatarBtn = root.querySelector('.agt-avatar-btn');
      const thoughtHit = root.querySelector('.agt-thought-hit');

      // Right-click on character or bg-star toggles Image 4 telemetry card (with standalone Settings button)
      function handleStageContextMenu(e) {
        if (isMinimizedMode()) {
          e.preventDefault();
          e.stopPropagation();
          return;
        }
        e.preventDefault();
        e.stopPropagation();
        if (hud.panelMode) {
          hud.panelMode = '';
        } else {
          hud.panelMode = 'card';
          void refreshContextOnly();
          void requestQuotaUpdate('natural');
        }
        syncPanelVisibility();
      }
      avatarBtn.addEventListener('contextmenu', handleStageContextMenu);
      if (bgStar) {
        bgStar.addEventListener('contextmenu', handleStageContextMenu);
      }

      // Bubble left-click: Stage 1 -> Stage 2 (dialogue) -> Close
      if (thoughtHit) {
        thoughtHit.addEventListener('click', (e) => {
          handleBubbleLeftClick(e);
        });
      }
      const flipBadge = root.querySelector('.agt-flip-badge');
      if (flipBadge) {
        flipBadge.addEventListener('click', (e) => {
          handleBubbleLeftClick(e);
        });
      }

      // Pointer drag + quarter-edge snap (flush 0px!) + Q-elastic press/poke
      let drag = null;

      avatarBtn.addEventListener('focus', () => {
        try { avatarBtn.blur(); } catch {}
      });

      function startPetPointerDrag(e, captureEl, fromStar) {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        e.preventDefault();
        e.stopPropagation();
        const r = root.getBoundingClientRect();
        drag = {
          id: e.pointerId,
          sx: e.clientX,
          sy: e.clientY,
          ox: r.left,
          oy: r.top,
          moved: false,
          t: Date.now(),
          captureEl,
          fromStar: Boolean(fromStar)
        };
        try { captureEl.setPointerCapture(e.pointerId); } catch {}
        if (!fromStar) {
          avatarBtn.classList.add('is-pressed');
          if (!isMinimizedMode()) {
            playPressSound();
          }
        }
      }

      function handlePetPointerMove(e) {
        if (!drag || e.pointerId !== drag.id) return;
        const dx = e.clientX - drag.sx;
        const dy = e.clientY - drag.sy;
        if (!drag.moved && dx * dx + dy * dy >= 16) {
          drag.moved = true;
          avatarBtn.classList.remove('is-pressed');
          clearAvoidMovingState(root);
          root.classList.add('is-dragging');
        }
        if (!drag.moved) return;
        setPetLeftTop(drag.ox + dx, drag.oy + dy);
      }

      function finishDragOrPoke(e, canceled) {
        if (!drag || e.pointerId !== drag.id) return;
        const curDrag = drag;
        drag = null;
        avatarBtn.classList.remove('is-pressed');
        root.classList.remove('is-dragging');
        try {
          if (curDrag.captureEl) curDrag.captureEl.releasePointerCapture(e.pointerId);
        } catch {}
        if (canceled) return;

        if (!curDrag.moved && Date.now() - curDrag.t < 750) {
          if (curDrag.fromStar) return;
          handleCharacterLeftClick(e);
          return;
        }
        if (curDrag.fromStar && !curDrag.moved) return;

        // Quarter-region edge snap flush to viewport border (0px on left/right/bottom)
        const vw = Math.max(200, window.innerWidth || 1280);
        const vh = Math.max(200, window.innerHeight || 800);
        const sz = getEffectiveWidgetSize();
        const r = root.getBoundingClientRect();
        const cx = r.left + sz / 2;
        const cy = r.top + sz / 2;

        let targetL = r.left;
        let targetT = r.top;
        if (cx < vw * 0.25) targetL = 0;
        else if (cx > vw * 0.75) targetL = vw - sz;

        if (cy < vh * 0.25) targetT = 36;
        else if (cy > vh * 0.75) targetT = vh - sz;

        const wasAvoiding = isRightSidebarAvoidEffective();
        const finalPos = setPetLeftTop(targetL, targetT) || { left: targetL, top: targetT };
        const newAnchor = computeAnchorFromRect(finalPos.left, finalPos.top, sz);

        if (wasAvoiding) {
          if (cx < vw * 0.25) {
            // 避让在左边缘期间仅做纵向高度微调：保留原右侧基准 hAnchor/hDist，避免关右栏后卡死在左侧
            const prevBase = hud.prefs.anchor || { v: 2, hAnchor: 'right', hDist: 0, vAnchor: 'bottom', vDist: 0 };
            savePrefsPatch({
              anchor: {
                v: 2,
                hAnchor: 'right',
                hDist: Math.min(RIGHT_DOCK_MAX_HDIST_PX, Math.max(0, Number(prevBase.hDist) || 0)),
                vAnchor: newAnchor.vAnchor,
                vDist: newAnchor.vDist
              }
            });
            return;
          }
          if (cx > vw * 0.75) {
            // 右栏仍开着但用户亲手拖回右边缘：保存右侧锚点并激活单轮留右豁免（右栏关闭后自动自愈复位）
            hud.rightSidebarManualStay = true;
            savePrefsPatch({ anchor: newAnchor });
            return;
          }
          // 拖至中间悬空区（非贴右边缘）：退出避让并照实保存中间锚点
          hud.rightSidebarAvoidActive = false;
          hud.rightSidebarManualStay = false;
          savePrefsPatch({ anchor: newAnchor });
          return;
        }

        if (!isBaseAnchorRightDocked(newAnchor)) {
          hud.rightSidebarAvoidActive = false;
          hud.rightSidebarManualStay = false;
        }
        savePrefsPatch({ anchor: newAnchor });
      }

      avatarBtn.addEventListener('pointerdown', (e) => startPetPointerDrag(e, avatarBtn, false));
      avatarBtn.addEventListener('pointermove', handlePetPointerMove);
      avatarBtn.addEventListener('pointerup', (e) => finishDragOrPoke(e, false));
      avatarBtn.addEventListener('pointercancel', (e) => finishDragOrPoke(e, true));

      if (bgStar) {
        bgStar.addEventListener('pointerdown', (e) => startPetPointerDrag(e, bgStar, true));
        bgStar.addEventListener('pointermove', handlePetPointerMove);
        bgStar.addEventListener('pointerup', (e) => finishDragOrPoke(e, false));
        bgStar.addEventListener('pointercancel', (e) => finishDragOrPoke(e, true));
      }

      // Dual-tier refresh hold mechanics (<1.0s natural refresh | >=1.0s full-force refresh)
      function cancelOrFinishRefreshHold(shouldShortRefresh) {
        if (!hud.refreshHoldTimer) {
          if (hud.isChargingRefresh) {
            hud.isChargingRefresh = false;
            const strayBtn = root.querySelector('[data-agt-pet="refresh"]');
            if (strayBtn) strayBtn.classList.remove('is-charging');
            if (hud.cardRenderDeferred) {
              hud.cardRenderDeferred = false;
              renderTelemetryCard();
            }
          }
          return;
        }
        clearTimeout(hud.refreshHoldTimer);
        hud.refreshHoldTimer = null;
        hud.isChargingRefresh = false;
        const btnEl = root.querySelector('[data-agt-pet="refresh"]');
        if (btnEl) btnEl.classList.remove('is-charging');
        if (shouldShortRefresh) {
          hud.suppressNextRefreshClick = true;
          void refreshContextOnly();
          void requestQuotaUpdate('natural');
        }
        if (hud.cardRenderDeferred) {
          hud.cardRenderDeferred = false;
          renderTelemetryCard();
        }
      }

      root.addEventListener('pointerdown', (e) => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        const patResetBtn = e.target && e.target.closest ? e.target.closest('[data-agt-pet="reset-pat-count"]') : null;
        if (patResetBtn) {
          if (patResetBtn.disabled || (Number(hud.prefs.patCount) || 0) <= 0) return;
          e.preventDefault();
          clearPatResetHoldState();
          hud.isChargingPatReset = true;
          patResetBtn.classList.add('is-pressing');
          hud.patResetShowTimer = setTimeout(() => {
            hud.patResetShowTimer = null;
            if (!hud.isChargingPatReset || hud.panelMode !== 'settings') {
              clearPatResetHoldState();
              return;
            }
            const track = root.querySelector('[data-agt-pat-reset-track]');
            if (track) {
              track.classList.remove('is-charging');
              track.classList.add('is-visible');
              void track.offsetWidth;
              track.classList.add('is-charging');
            }
            hud.patResetDoneTimer = setTimeout(() => {
              hud.patResetDoneTimer = null;
              if (!hud.isChargingPatReset || hud.panelMode !== 'settings') {
                clearPatResetHoldState();
                return;
              }
              clearPatResetHoldState();
              if (hud.patSaveTimer) {
                clearTimeout(hud.patSaveTimer);
                hud.patSaveTimer = null;
              }
              hud.dialogueTaboo = Object.create(null);
              if (hud.bubbleStage === 1 || hud.bubbleStage === 2) {
                hud.scheduleDirtyForStage1 = true;
              }
              savePrefsPatch({ patCount: 0 });
              renderSettingsPanel(false);
            }, 4650);
          }, 350);
          return;
        }
        const btnEl = e.target && e.target.closest ? e.target.closest('[data-agt-pet="refresh"]') : null;
        if (!btnEl) return;
        if (hud.refreshHoldTimer) {
          clearTimeout(hud.refreshHoldTimer);
          hud.refreshHoldTimer = null;
        }
        if (hud.refreshFlashTimer) {
          clearTimeout(hud.refreshFlashTimer);
          hud.refreshFlashTimer = null;
        }
        if (hud.refreshFlashText || hud.refreshFlashKind) {
          hud.refreshFlashKind = '';
          hud.refreshFlashText = '';
          const panelEl = root.querySelector('.agt-panel');
          if (panelEl) panelEl.__agtCardHtml = '';
          btnEl.classList.remove('is-force-flash');
          btnEl.classList.remove('is-cooldown-flash');
          const txtEl = btnEl.querySelector('.agt-btn-refresh-txt');
          if (txtEl) txtEl.textContent = '🔄 刷新';
        }
        hud.isChargingRefresh = true;
        hud.cardRenderDeferred = false;
        hud.suppressNextRefreshClick = false;
        btnEl.classList.remove('is-charging');
        void btnEl.offsetWidth;
        btnEl.classList.add('is-charging');
        hud.refreshHoldTimer = setTimeout(() => {
          hud.refreshHoldTimer = null;
          hud.isChargingRefresh = false;
          hud.cardRenderDeferred = false;
          hud.suppressNextRefreshClick = true;
          if (hud.refreshFlashTimer) {
            clearTimeout(hud.refreshFlashTimer);
            hud.refreshFlashTimer = null;
          }
          hud.refreshFlashKind = 'force';
          hud.refreshFlashText = '⚡ 全量刷新…';
          const panelEl = root.querySelector('.agt-panel');
          if (panelEl) panelEl.__agtCardHtml = '';
          const liveBtn = root.querySelector('[data-agt-pet="refresh"]') || btnEl;
          if (liveBtn) {
            liveBtn.classList.remove('is-charging');
            liveBtn.classList.remove('is-cooldown-flash');
            liveBtn.classList.add('is-force-flash');
            const txtEl = liveBtn.querySelector('.agt-btn-refresh-txt');
            if (txtEl) txtEl.textContent = hud.refreshFlashText;
          }
          // DEBUG留用 禁止删除
          // ipcRenderer.invoke('geminitan-hud:debug-dump-user-status').catch(() => {});
          const flashStartedAt = Date.now();
          void refreshContextOnly();
          requestQuotaUpdate('full-force').then((res) => {
            if (hud.unmounted || isMinimizedMode() || hud.panelMode !== 'card') {
              hud.refreshFlashKind = '';
              hud.refreshFlashText = '';
              return;
            }
            const isThrottled = Boolean(res && res.throttled);
            if (isThrottled) {
              const waitSec = Math.max(1, Number(res.retryAfterSec) || 15);
              hud.refreshFlashKind = 'cooldown';
              hud.refreshFlashText = `⏳ 冷却中 (${waitSec}s)`;
              const p = root.querySelector('.agt-panel');
              if (p) p.__agtCardHtml = '';
              if (!hud.isChargingRefresh) renderTelemetryCard();
            }
            const minHoldMs = isThrottled ? 900 : 650;
            const remain = Math.max(0, minHoldMs - (Date.now() - flashStartedAt));
            if (hud.refreshFlashTimer) clearTimeout(hud.refreshFlashTimer);
            hud.refreshFlashTimer = setTimeout(() => {
              hud.refreshFlashTimer = null;
              hud.refreshFlashKind = '';
              hud.refreshFlashText = '';
              const p = root.querySelector('.agt-panel');
              if (p) p.__agtCardHtml = '';
              if (hud.panelMode === 'card') {
                if (!hud.isChargingRefresh) {
                  renderTelemetryCard();
                } else {
                  hud.cardRenderDeferred = true;
                }
              }
            }, remain);
          });
        }, 1000);
      });

      root.addEventListener('pointerup', (e) => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        if (hud.isChargingPatReset) {
          clearPatResetHoldState();
        }
        const btnEl = e.target && e.target.closest ? e.target.closest('[data-agt-pet="refresh"]') : null;
        cancelOrFinishRefreshHold(Boolean(btnEl));
        if (hud.suppressNextRefreshClick) {
          setTimeout(() => {
            hud.suppressNextRefreshClick = false;
          }, 80);
        }
      });

      root.addEventListener('pointercancel', () => {
        clearPatResetHoldState();
        cancelOrFinishRefreshHold(false);
        hud.suppressNextRefreshClick = false;
      });

      root.addEventListener('pointerout', (e) => {
        const fromPatBtn = e.target && e.target.closest ? e.target.closest('[data-agt-pet="reset-pat-count"]') : null;
        if (fromPatBtn) {
          const toPatBtn = e.relatedTarget && e.relatedTarget.closest ? e.relatedTarget.closest('[data-agt-pet="reset-pat-count"]') : null;
          if (toPatBtn !== fromPatBtn) {
            clearPatResetHoldState();
          }
        }
        const fromBtn = e.target && e.target.closest ? e.target.closest('[data-agt-pet="refresh"]') : null;
        if (!fromBtn) return;
        const toBtn = e.relatedTarget && e.relatedTarget.closest ? e.relatedTarget.closest('[data-agt-pet="refresh"]') : null;
        if (toBtn === fromBtn) return;
        cancelOrFinishRefreshHold(false);
        hud.suppressNextRefreshClick = false;
      });

      // Dual-thumb threshold slider interaction (pointer capture + overlap tie-break + keyboard fine-tuning)
      let dualDrag = null;

      function applyDualPairLiveDom(kind, nextPair, activeRole = '') {
        const full = hud.prefs.turnCostFullRange === true;
        const max = full ? 100 : 30;
        const prefKey = kind === 'weekly' ? 'turnCostWeek' : 'turnCost5h';
        const cleanPair = normalizeTurnCostPair(nextPair, kind === 'weekly' ? DEFAULT_TURN_COST_WEEK : DEFAULT_TURN_COST_5H, full);
        hud.prefs[prefKey] = cleanPair;

        const [tWarn, tDanger] = cleanPair;
        const readoutEl = root.querySelector(`[data-agt-dual-readout="${kind}"]`);
        if (readoutEl) readoutEl.innerHTML = buildDualReadoutHtml(tWarn, tDanger);
        const railEl = root.querySelector(`[data-agt-dual-rail="${kind}"]`);
        if (railEl) railEl.style.background = buildDualRailGradient(tWarn, tDanger, max);
        const trackEl = root.querySelector(`[data-agt-dual-track="${kind}"]`);
        if (trackEl) {
          const warnThumb = trackEl.querySelector('[data-agt-thumb="warn"]');
          const dangerThumb = trackEl.querySelector('[data-agt-thumb="danger"]');
          if (warnThumb) {
            warnThumb.style.left = `${Math.max(0, Math.min(100, (tWarn / max) * 100))}%`;
            warnThumb.setAttribute('aria-valuenow', String(tWarn));
            warnThumb.title = `蓝→黄分界: ${fmtPctNum(tWarn)}%`;
            if (activeRole) warnThumb.classList.toggle('is-top', activeRole === 'warn');
          }
          if (dangerThumb) {
            dangerThumb.style.left = `${Math.max(0, Math.min(100, (tDanger / max) * 100))}%`;
            dangerThumb.setAttribute('aria-valuenow', String(tDanger));
            dangerThumb.title = `黄→红分界: ${fmtPctNum(tDanger)}%`;
            if (activeRole) dangerThumb.classList.toggle('is-top', activeRole === 'danger');
          }
        }
        const hintEl = root.querySelector(`[data-agt-dual-hint="${kind}"]`);
        if (hintEl) {
          hintEl.classList.toggle('is-danger', tWarn > tDanger);
          hintEl.innerHTML = buildDualPreviewHtml(tWarn, tDanger);
        }
        const resetBtn = root.querySelector('[data-agt-pet="reset-cost-tiers"]');
        if (resetBtn) {
          const p5 = getTurnCostPair('5h');
          const pw = getTurnCostPair('weekly');
          const isDef =
            !full &&
            p5[0] === DEFAULT_TURN_COST_5H[0] &&
            p5[1] === DEFAULT_TURN_COST_5H[1] &&
            pw[0] === DEFAULT_TURN_COST_WEEK[0] &&
            pw[1] === DEFAULT_TURN_COST_WEEK[1];
          resetBtn.style.opacity = isDef ? '0.45' : '';
        }
        if (hud.bubbleStage === 3) {
          renderThoughtBubbleContent(false);
        }
        return cleanPair;
      }

      function dualClientXToValue(railEl, clientX, max, step) {
        const rect = railEl.getBoundingClientRect();
        if (!rect || rect.width <= 0) return 0;
        const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
        const raw = Math.round((ratio * max) / step) * step;
        return Math.max(0, Math.min(max, Math.round(raw * 10) / 10));
      }

      root.addEventListener('pointerdown', (e) => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        const trackEl = e.target && e.target.closest ? e.target.closest('[data-agt-dual-track]') : null;
        if (!trackEl) return;
        e.preventDefault();
        e.stopPropagation();

        const kind = trackEl.getAttribute('data-agt-dual-track');
        if (kind !== '5h' && kind !== 'weekly') return;
        const max = Number(trackEl.getAttribute('data-max')) || 30;
        const step = Number(trackEl.getAttribute('data-step')) || 0.5;
        const railEl = trackEl.querySelector('.agt-dual-rail') || trackEl;
        const hitThumb = e.target && e.target.closest ? e.target.closest('[data-agt-thumb]') : null;
        const hitRole = hitThumb ? hitThumb.getAttribute('data-agt-thumb') : '';

        const [tWarn, tDanger] = getTurnCostPair(kind);
        const clickVal = dualClientXToValue(railEl, e.clientX, max, step);
        const isTied = Math.abs(tWarn - tDanger) < 0.001;

        let activeRole = '';
        let pendingTie = false;
        if (isTied) {
          if (!hitRole && Math.abs(clickVal - tWarn) >= step) {
            activeRole = clickVal < tWarn ? 'warn' : 'danger';
          } else {
            pendingTie = true;
          }
        } else if (hitRole === 'warn' || hitRole === 'danger') {
          activeRole = hitRole;
        } else {
          activeRole = Math.abs(clickVal - tWarn) <= Math.abs(clickVal - tDanger) ? 'warn' : 'danger';
        }

        dualDrag = {
          pointerId: e.pointerId,
          trackEl,
          railEl,
          kind,
          max,
          step,
          startX: e.clientX,
          tieVal: tWarn,
          pendingTie,
          activeRole
        };
        try { trackEl.setPointerCapture(e.pointerId); } catch {}

        if (activeRole) {
          const thumbEl = trackEl.querySelector(`[data-agt-thumb="${activeRole}"]`);
          if (thumbEl) {
            thumbEl.classList.add('is-dragging', 'is-top');
            try { thumbEl.focus({ preventScroll: true }); } catch {}
          }
          if (!hitRole) {
            const curPair = getTurnCostPair(kind);
            const nextPair = activeRole === 'warn' ? [clickVal, curPair[1]] : [curPair[0], clickVal];
            applyDualPairLiveDom(kind, nextPair, activeRole);
          }
        }
      });

      root.addEventListener('pointermove', (e) => {
        if (!dualDrag || e.pointerId !== dualDrag.pointerId) return;
        e.preventDefault();
        if (dualDrag.pendingTie) {
          const dx = e.clientX - dualDrag.startX;
          if (Math.abs(dx) < 2) return;
          if (dx < 0) {
            dualDrag.activeRole = 'warn';
          } else {
            dualDrag.activeRole = dualDrag.tieVal >= dualDrag.max ? 'warn' : 'danger';
          }
          dualDrag.pendingTie = false;
          const thumbEl = dualDrag.trackEl.querySelector(`[data-agt-thumb="${dualDrag.activeRole}"]`);
          if (thumbEl) {
            thumbEl.classList.add('is-dragging', 'is-top');
            try { thumbEl.focus({ preventScroll: true }); } catch {}
          }
        }
        if (!dualDrag.activeRole) return;
        const val = dualClientXToValue(dualDrag.railEl, e.clientX, dualDrag.max, dualDrag.step);
        const curPair = getTurnCostPair(dualDrag.kind);
        const nextPair = dualDrag.activeRole === 'warn' ? [val, curPair[1]] : [curPair[0], val];
        applyDualPairLiveDom(dualDrag.kind, nextPair, dualDrag.activeRole);
      });

      function finishDualDrag(e) {
        if (!dualDrag || (e && e.pointerId !== dualDrag.pointerId)) return;
        const cur = dualDrag;
        dualDrag = null;
        hud.lastDualDragEndAt = Date.now();
        try { cur.trackEl.releasePointerCapture(cur.pointerId); } catch {}
        const thumbs = cur.trackEl.querySelectorAll('.agt-dual-thumb.is-dragging');
        for (let i = 0; i < thumbs.length; i++) {
          thumbs[i].classList.remove('is-dragging');
        }
        const prefKey = cur.kind === 'weekly' ? 'turnCostWeek' : 'turnCost5h';
        savePrefsPatch({ [prefKey]: getTurnCostPair(cur.kind) });
      }

      root.addEventListener('pointerup', finishDualDrag);
      root.addEventListener('pointercancel', finishDualDrag);

      root.addEventListener('keyup', (e) => {
        const formEl = e.target && e.target.closest ? e.target.closest('input, select, textarea') : null;
        if (formEl) {
          e.stopPropagation();
        }
      });

      root.addEventListener('keydown', (e) => {
        const formEl = e.target && e.target.closest ? e.target.closest('input, select, textarea') : null;
        if (formEl) {
          e.stopPropagation();
          return;
        }
        const thumbEl = e.target && e.target.closest ? e.target.closest('[data-agt-thumb]') : null;
        if (!thumbEl) return;
        const trackEl = thumbEl.closest('[data-agt-dual-track]');
        if (!trackEl) return;
        const kind = trackEl.getAttribute('data-agt-dual-track');
        const role = thumbEl.getAttribute('data-agt-thumb');
        if ((kind !== '5h' && kind !== 'weekly') || (role !== 'warn' && role !== 'danger')) return;
        const max = Number(trackEl.getAttribute('data-max')) || 30;
        const step = Number(trackEl.getAttribute('data-step')) || 0.5;
        const curPair = getTurnCostPair(kind);
        const curVal = role === 'warn' ? curPair[0] : curPair[1];
        let nextVal = null;
        if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
          nextVal = Math.max(0, Math.round((curVal - step) * 10) / 10);
        } else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
          nextVal = Math.min(max, Math.round((curVal + step) * 10) / 10);
        } else if (e.key === 'Home') {
          nextVal = 0;
        } else if (e.key === 'End') {
          nextVal = max;
        }
        if (nextVal === null) return;
        e.preventDefault();
        e.stopPropagation();
        const nextPair = role === 'warn' ? [nextVal, curPair[1]] : [curPair[0], nextVal];
        const cleanPair = applyDualPairLiveDom(kind, nextPair, role);
        const prefKey = kind === 'weekly' ? 'turnCostWeek' : 'turnCost5h';
        savePrefsPatch({ [prefKey]: cleanPair });
      });

      // Click handlers inside right-click card & settings panel
      root.addEventListener('click', (e) => {
        const tabEl = e.target && e.target.closest ? e.target.closest('[data-agt-tab]') : null;
        if (tabEl) {
          e.stopPropagation();
          const nextTab = tabEl.getAttribute('data-agt-tab');
          if (['basic', 'feature', 'style', 'sound', 'advanced'].includes(nextTab) && hud.settingsTab !== nextTab) {
            hud.settingsTab = nextTab;
            hud.confirmSessionMute = false;
            renderSettingsPanel(true);
          }
          return;
        }

        const schedEl = e.target && e.target.closest ? e.target.closest('[data-agt-sched]') : null;
        if (schedEl) {
          e.stopPropagation();
          const nextMode = schedEl.getAttribute('data-agt-sched');
          if (['workday', 'work', 'chill'].includes(nextMode) && hud.prefs.scheduleMode !== nextMode) {
            if (hud.bubbleStage === 1 || hud.bubbleStage === 2) {
              hud.scheduleDirtyForStage1 = true;
            }
            savePrefsPatch({ scheduleMode: nextMode });
            renderTelemetryCard();
          }
          return;
        }

        const togEl = e.target && e.target.closest ? e.target.closest('[data-agt-toggle]') : null;
        if (togEl) {
          e.stopPropagation();
          const key = togEl.getAttribute('data-agt-toggle');
          if (key === 'idleRotateOn') {
            const cur = Number(hud.prefs.idleRotateSec) || 0;
            if (cur > 0) {
              hud.lastNonZeroIdleSec = cur;
              savePrefsPatch({ idleRotateSec: 0 });
            } else {
              savePrefsPatch({ idleRotateSec: hud.lastNonZeroIdleSec > 0 ? hud.lastNonZeroIdleSec : 30 });
            }
            schedulePoseRotation();
            renderSettingsPanel(false);
          } else if (key === 'thinkRotateOn') {
            const cur = Number(hud.prefs.thinkRotateSec) || 0;
            if (cur > 0) {
              hud.lastNonZeroThinkSec = cur;
              savePrefsPatch({ thinkRotateSec: 0 });
            } else {
              savePrefsPatch({ thinkRotateSec: hud.lastNonZeroThinkSec > 0 ? hud.lastNonZeroThinkSec : 8 });
            }
            schedulePoseRotation();
            renderSettingsPanel(false);
          } else if (key === 'bgStarEnabled') {
            savePrefsPatch({ bgStarEnabled: hud.prefs.bgStarEnabled === false });
            renderSettingsPanel(false);
          } else if (key === 'showStatsBar') {
            savePrefsPatch({ showStatsBar: hud.prefs.showStatsBar === false });
            mountStatsBarOnly();
            updateStatsBar();
            renderSettingsPanel(false);
          } else if (key === 'idleBubbleAutoPop') {
            const next = hud.prefs.idleBubbleAutoPop === false;
            savePrefsPatch({ idleBubbleAutoPop: next });
            if (next) {
              hud.idleBubbleDismissed = false;
              scheduleIdleBubbleAutoPop(5000);
            } else {
              clearIdleAutoPopTimer();
            }
            renderSettingsPanel(false);
          } else if (key === 'idleBubbleAlwaysAutoPop') {
            const next = hud.prefs.idleBubbleAlwaysAutoPop !== true;
            savePrefsPatch({ idleBubbleAlwaysAutoPop: next });
            if (next) {
              hud.idleBubbleDismissed = false;
              scheduleIdleBubbleAutoPop(5000);
            }
            renderSettingsPanel(false);
          } else if (key === 'bubblePaceShow') {
            const next = hud.prefs.bubblePaceShow !== true;
            savePrefsPatch({ bubblePaceShow: next });
            renderSettingsPanel(false);
          } else if (key === 'bubblePace5h' || key === 'bubblePaceWeek') {
            const next = hud.prefs[key] === false;
            savePrefsPatch({ [key]: next });
            renderSettingsPanel(false);
          } else if (key === 'thinkingBubble') {
            const next = hud.prefs.thinkingBubble === false;
            if (next) hud.stage4TurnEvaluated = false;
            savePrefsPatch({ thinkingBubble: next });
            renderSettingsPanel(false);
          } else if (key === 'thinkingBubbleAutoPop') {
            const next = hud.prefs.thinkingBubbleAutoPop === false;
            if (next) hud.stage4TurnEvaluated = false;
            savePrefsPatch({ thinkingBubbleAutoPop: next });
            renderSettingsPanel(false);
          } else if (key === 'turnCostBubble') {
            const next = hud.prefs.turnCostBubble === false;
            savePrefsPatch({ turnCostBubble: next });
            if (!next && (hud.doneState || hud.bubbleStage === 3)) {
              exitDoneState();
            }
            renderSettingsPanel(false);
          } else if (key === 'turnCostColor') {
            const next = hud.prefs.turnCostColor === false;
            savePrefsPatch({ turnCostColor: next });
            if (hud.bubbleStage === 3) renderThoughtBubbleContent(false);
            renderSettingsPanel(false);
          } else if (key === 'soundMaster') {
            const next = hud.prefs.soundMaster === false;
            savePrefsPatch({ soundMaster: next });
            if (!next) {
              suspendAudioNow();
            }
            renderSettingsPanel(false);
          } else if ([
            'soundInteract',
            'soundStart',
            'soundFgDone',
            'soundFgAsk',
            'soundFgError',
            'soundBgDone',
            'soundBgInterrupt',
            'soundBgError',
            'bgPushEnabled'
          ].includes(key)) {
            const next = hud.prefs[key] === false;
            savePrefsPatch({ [key]: next });
            if (key === 'bgPushEnabled') {
              syncVisibilityToMain();
              if (!next && document.hidden) suspendAudioNow();
            }
            renderSettingsPanel(false);
          } else if (key === 'cloudQuotaDetect') {
            const next = hud.prefs.cloudQuotaDetect === false;
            savePrefsPatch({ cloudQuotaDetect: next });
            if (!next) clearCloudStarNow();
            renderSettingsPanel(false);
          } else if (key === 'cloudQuotaStar') {
            const next = hud.prefs.cloudQuotaStar === false;
            savePrefsPatch({ cloudQuotaStar: next });
            if (!next) clearCloudStarNow();
            renderSettingsPanel(false);
          } else if (key === 'cloudQuotaReset') {
            savePrefsPatch({ cloudQuotaReset: hud.prefs.cloudQuotaReset === false });
            renderSettingsPanel(false);
          } else if (key === 'cloudQuotaPokeClear') {
            savePrefsPatch({ cloudQuotaPokeClear: hud.prefs.cloudQuotaPokeClear === false });
            renderSettingsPanel(false);
          } else if (key === 'debugRpcAudit') {
            savePrefsPatch({ debugRpcAudit: hud.prefs.debugRpcAudit === false });
            renderSettingsPanel(false);
          } else if (key === 'autoAvoidRightSidebar') {
            const next = hud.prefs.autoAvoidRightSidebar !== true;
            hud.prefs = { ...hud.prefs, autoAvoidRightSidebar: next };
            hud.rightSidebarManualStay = false;
            syncRightSidebarAvoidance(true, true);
            savePrefsPatch({ autoAvoidRightSidebar: next });
            renderSettingsPanel(false);
          } else if (key === 'bubbleFlipHint') {
            const next = hud.prefs.bubbleFlipHint === false;
            savePrefsPatch({ bubbleFlipHint: next });
            renderSettingsPanel(false);
          }
          return;
        }

        const idlePresetEl = e.target && e.target.closest ? e.target.closest('[data-agt-idle-preset]') : null;
        if (idlePresetEl) {
          e.stopPropagation();
          const sec = Number(idlePresetEl.getAttribute('data-agt-idle-preset'));
          if ([180, 300, 600].includes(sec)) {
            hud.lastNonZeroIdleSec = sec;
            savePrefsPatch({ idleRotateSec: sec });
            schedulePoseRotation();
            renderSettingsPanel(false);
          }
          return;
        }

        const actEl = e.target && e.target.closest ? e.target.closest('[data-agt-pet]') : null;
        if (actEl) {
          e.stopPropagation();
          const act = actEl.getAttribute('data-agt-pet');
          if (act === 'close-panel') {
            hud.panelMode = '';
            syncPanelVisibility();
          } else if (act === 'open-history') {
            hud.panelMode = 'history';
            syncPanelVisibility();
            void fetchAndRefreshReports();
          } else if (act === 'open-settings') {
            hud.rawUserNameInput = typeof hud.prefs.userName === 'string' ? hud.prefs.userName : '';
            hud.panelMode = 'settings';
            syncPanelVisibility();
          } else if (act === 'back-card') {
            hud.panelMode = 'card';
            syncPanelVisibility();
          } else if (act === 'refresh') {
            // DEBUG留用 禁止删除
            // ipcRenderer.invoke('geminitan-hud:debug-dump-user-status').catch(() => {});
            if (hud.suppressNextRefreshClick) {
              hud.suppressNextRefreshClick = false;
              return;
            }
            void refreshContextOnly();
            void requestQuotaUpdate('natural');
          } else if (act === 'toggle-cost-range') {
            const nextFull = hud.prefs.turnCostFullRange !== true;
            const patch = {
              turnCostFullRange: nextFull,
              turnCost5h: normalizeTurnCostPair(hud.prefs.turnCost5h, DEFAULT_TURN_COST_5H, nextFull),
              turnCostWeek: normalizeTurnCostPair(hud.prefs.turnCostWeek, DEFAULT_TURN_COST_WEEK, nextFull)
            };
            savePrefsPatch(patch);
            if (hud.bubbleStage === 3) renderThoughtBubbleContent(false);
            renderSettingsPanel(false);
          } else if (act === 'reset-cost-tiers') {
            savePrefsPatch({
              turnCostFullRange: false,
              turnCost5h: [...DEFAULT_TURN_COST_5H],
              turnCostWeek: [...DEFAULT_TURN_COST_WEEK]
            });
            if (hud.bubbleStage === 3) renderThoughtBubbleContent(false);
            renderSettingsPanel(false);
          } else if (act === 'enter-minimized') {
            enterMinimizedMode(false);
          } else if (act === 'prompt-session-mute') {
            hud.confirmSessionMute = true;
            renderSettingsPanel(false);
            const bodyEl = root.querySelector('.agt-scroll-body');
            if (bodyEl) {
              bodyEl.scrollTop = bodyEl.scrollHeight;
            }
          } else if (act === 'cancel-session-mute') {
            hud.confirmSessionMute = false;
            renderSettingsPanel(false);
          } else if (act === 'confirm-session-mute') {
            unmountHudForSession(false);
          }
          return;
        }

        const starSizeEl = e.target && e.target.closest ? e.target.closest('[data-agt-star-size]') : null;
        if (starSizeEl) {
          e.stopPropagation();
          const nextStarSize = starSizeEl.getAttribute('data-agt-star-size');
          if (Object.prototype.hasOwnProperty.call(STAR_SIZE_RATIOS, nextStarSize)) {
            savePrefsPatch({ bgStarSize: nextStarSize });
            renderSettingsPanel(false);
          }
          return;
        }

        const bubbleSizeEl = e.target && e.target.closest ? e.target.closest('[data-agt-bubble-size]') : null;
        if (bubbleSizeEl) {
          e.stopPropagation();
          const nextScale = Math.max(0.65, Math.min(1.6, Math.round(Number(bubbleSizeEl.getAttribute('data-agt-bubble-size')) * 100) / 100));
          savePrefsPatch({ bubbleScale: nextScale });
          renderSettingsPanel(false);
          return;
        }

        const palEl = e.target && e.target.closest ? e.target.closest('[data-agt-bubble-pal]') : null;
        if (palEl) {
          e.stopPropagation();
          const nextPal = palEl.getAttribute('data-agt-bubble-pal');
          if (BUBBLE_PALETTE_KEYS.includes(nextPal) && hud.prefs.bubblePalette !== nextPal) {
            savePrefsPatch({ bubblePalette: nextPal });
            renderSettingsPanel(false);
          }
          return;
        }

        const pollEl = e.target && e.target.closest ? e.target.closest('[data-agt-poll-ms]') : null;
        if (pollEl) {
          e.stopPropagation();
          const nextMs = Number(pollEl.getAttribute('data-agt-poll-ms')) === 1000 ? 1000 : 400;
          savePrefsPatch({ contextPollMs: nextMs });
          renderSettingsPanel(false);
          return;
        }

        const turnQEl = e.target && e.target.closest ? e.target.closest('[data-agt-turn-quota]') : null;
        if (turnQEl) {
          e.stopPropagation();
          const mode = turnQEl.getAttribute('data-agt-turn-quota');
          if (['off', 'cache', 'standard'].includes(mode)) {
            savePrefsPatch({ turnQuotaMode: mode });
            if (hud.bubbleStage === 3) renderThoughtBubbleContent(false);
            renderSettingsPanel(false);
          }
          return;
        }

        const thinkQEl = e.target && e.target.closest ? e.target.closest('[data-agt-think-quota]') : null;
        if (thinkQEl) {
          e.stopPropagation();
          const mode = thinkQEl.getAttribute('data-agt-think-quota');
          if (['off', 'cache', 'force'].includes(mode)) {
            savePrefsPatch({ thinkingQuotaMode: mode });
            syncThinkingQuotaTimer();
            renderSettingsPanel(false);
          }
          return;
        }

        const weekPaceEl = e.target && e.target.closest ? e.target.closest('[data-agt-week-pace]') : null;
        if (weekPaceEl) {
          e.stopPropagation();
          const nextMode = weekPaceEl.getAttribute('data-agt-week-pace');
          if (Object.prototype.hasOwnProperty.call(WEEK_PACE_TOLERANCE_MAP, nextMode) && hud.prefs.weekPaceMode !== nextMode) {
            if (hud.bubbleStage === 1 || hud.bubbleStage === 2) {
              hud.scheduleDirtyForStage1 = true;
            }
            savePrefsPatch({ weekPaceMode: nextMode });
            renderSettingsPanel(false);
          }
          return;
        }
      });

      // Live slider & text input without CSS transition jitter or IME interruption
      root.addEventListener('input', (e) => {
        const nameInput = e.target && e.target.closest ? e.target.closest('[data-agt-input="userName"]') : null;
        if (nameInput) {
          hud.rawUserNameInput = nameInput.value;
          const res = measureAndClipUserName(nameInput.value, 3.0);
          nameInput.classList.toggle('is-over', res.isOver);
          const badge = root.querySelector('[data-agt-val="userNameBadge"]');
          if (badge) {
            badge.innerHTML = res.isOver
              ? '<span class="agt-name-warn">称呼太长喵！</span>'
              : `<span class="agt-mono" style="font-size:10px;opacity:.72;">${res.clipped ? esc(res.clipped) : '默认: 搭档'}</span>`;
          }
          const hint = root.querySelector('[data-agt-val="userNameHint"]');
          if (hint) {
            hint.style.display = res.isOver ? '' : 'none';
            hint.innerHTML = `超出 3 个全角字宽，实际生效取前 3 字：<strong>${esc(res.clipped)}</strong>`;
          }
          if (hud.prefs.userName !== res.clipped) {
            savePrefsPatch({ userName: res.clipped });
          }
          return;
        }

        const range = e.target && e.target.closest ? e.target.closest('[data-agt-range]') : null;
        if (!range) return;
        const kind = range.getAttribute('data-agt-range');
        const val = Number(range.value);
        if (kind === 'size') {
          clearAvoidMovingState(root);
          root.classList.add('is-resizing');
          hud.prefs.size = val;
          const lbl = root.querySelector('[data-agt-val="size"]');
          if (lbl) lbl.textContent = `${val}px`;
          const starLbl = root.querySelector('[data-agt-val="bgStarSize"]');
          if (starLbl) starLbl.textContent = `${computeBgStarPx(val, hud.prefs.bgStarSize)}px`;
          applyPetPositionFromAnchor();
        } else if (kind === 'opacity') {
          hud.prefs.opacity = Math.round(val) / 100;
          const lbl = root.querySelector('[data-agt-val="opacity"]');
          if (lbl) lbl.textContent = `${val}%`;
          applyPetPositionFromAnchor();
        } else if (kind === 'idleRotateSec') {
          const sec = Math.max(5, Math.min(60, Math.round(val)));
          hud.prefs.idleRotateSec = sec;
          hud.lastNonZeroIdleSec = sec;
          range.classList.remove('is-dimmed');
          const presetBtns = root.querySelectorAll('[data-agt-idle-preset]');
          for (let i = 0; i < presetBtns.length; i++) presetBtns[i].classList.remove('is-active');
          const lbl = root.querySelector('[data-agt-val="idleRotateSec"]');
          if (lbl) lbl.textContent = fmtIdleSecLabel(sec);
        } else if (kind === 'thinkRotateSec') {
          const sec = Math.max(5, Math.min(30, Math.round(val)));
          hud.prefs.thinkRotateSec = sec;
          hud.lastNonZeroThinkSec = sec;
          const lbl = root.querySelector('[data-agt-val="thinkRotateSec"]');
          if (lbl) lbl.textContent = `${sec}s`;
        } else if (kind === 'volume') {
          const pct = Math.max(0, Math.min(100, Math.round(val)));
          hud.prefs.volume = pct / 100;
          const lbl = root.querySelector('[data-agt-val="volume"]');
          if (lbl) lbl.textContent = pct === 0 ? '0% (静音)' : `${pct}%`;
          if (pct === 0) suspendAudioNow();
        }
      });

      root.addEventListener('change', (e) => {
        const bdayEl = e.target && e.target.closest ? e.target.closest('[data-agt-bday]') : null;
        if (bdayEl) {
          const mSel = root.querySelector('[data-agt-bday="month"]');
          const dSel = root.querySelector('[data-agt-bday="day"]');
          const m = Number(mSel ? mSel.value : 0);
          let nextBirthday = '';
          if (m >= 1 && m <= 12) {
            const maxD = BDAY_MONTH_DAYS[m] || 31;
            const d = Math.min(maxD, Math.max(1, Number(dSel ? dSel.value : 1) || 1));
            nextBirthday = `${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
          }
          savePrefsPatch({ userBirthday: nextBirthday });
          renderSettingsPanel(false);
          return;
        }

        const range = e.target && e.target.closest ? e.target.closest('[data-agt-range]') : null;
        if (!range) return;
        root.classList.remove('is-resizing');
        const kind = range.getAttribute('data-agt-range');
        const val = Number(range.value);
        if (kind === 'size') {
          savePrefsPatch({ size: val });
        } else if (kind === 'opacity') {
          savePrefsPatch({ opacity: Math.round(val) / 100 });
        } else if (kind === 'idleRotateSec') {
          const sec = Math.max(5, Math.min(60, Math.round(val)));
          hud.lastNonZeroIdleSec = sec;
          savePrefsPatch({ idleRotateSec: sec });
          schedulePoseRotation();
        } else if (kind === 'thinkRotateSec') {
          const sec = Math.max(5, Math.min(30, Math.round(val)));
          hud.lastNonZeroThinkSec = sec;
          savePrefsPatch({ thinkRotateSec: sec });
          schedulePoseRotation();
        } else if (kind === 'volume') {
          const pct = Math.max(0, Math.min(100, Math.round(val)));
          const nextVol = pct / 100;
          savePrefsPatch({ volume: nextVol });
          if (pct === 0) {
            suspendAudioNow();
          } else {
            playSound('poke_press', { bypassToggle: true });
          }
        }
      });

      updatePetWidget();
    }

    // ---- Telemetry Loop (Two-Plane Split: Local Context vs Account Quota) ----
    let contextRefreshInFlight = false;
    let contextRefreshPromise = null;
    let contextRefreshSeq = -1;

    function applyIncomingStateData(data, reqConvId) {
      if (hud.unmounted || isMinimizedMode() || !data || !data.ok) return;
      if (reqConvId) {
        if (data.conv && data.conv.id && String(data.conv.id).toLowerCase() !== reqConvId) {
          data.conv = null;
        }
      } else {
        data.conv = null;
      }
      if (data.conv) {
        const modelHint = `${data.conv.modelLabel || ''} ${data.conv.modelEnum || ''}`.trim();
        const effMax = resolveHalfDynamicContextMax(modelHint, data.conv.contextMaxTokens, data.conv.contextSource);
        const ctxTok = Number(data.conv.contextTokens) || 0;
        data.conv.contextMaxTokens = effMax;
        data.conv.contextPct = effMax > 0 ? Math.min(100, Math.round((ctxTok / effMax) * 1000) / 10) : 0;
      }
      if (data.quota) hud.quotaFetchSettled = true;
      if (typeof data.prefsCorrupted === 'boolean') hud.prefsCorrupted = data.prefsCorrupted;
      if (Array.isArray(data.bgItems)) hud.bgItems = data.bgItems;
      if (typeof data.cloudStarState === 'string') {
        hud.cloudStarState = hud.panelMode === 'history' ? '' : data.cloudStarState;
      }
      if (typeof data.reportCount === 'number') hud.reportCount = data.reportCount;
      if (typeof data.reportsRev === 'number') hud.reportsRev = data.reportsRev;
      const curActiveCid = String(
        reqConvId ||
        (hud.activeConvId && hud.activeConvId !== '__init__' ? hud.activeConvId : detectActiveConvId()) ||
        ''
      ).trim().toLowerCase();
      consumeIncomingBgEvents(data, curActiveCid);
      if (hud.panelMode === 'history' && hud.reportsRev !== hud.loadedReportsRev) {
        void fetchAndRefreshReports();
      }
      if (!hud.activeConvId) {
        hud.convSwitchSettled = true;
      } else if (
        hud.activeConvId !== '__init__' &&
        reqConvId === hud.activeConvId &&
        data.conv &&
        String(data.conv.id || '').toLowerCase() === hud.activeConvId
      ) {
        hud.convSwitchSettled = true;
      }
      hud.state = {
        ...(hud.state || {}),
        ...data,
        quota: data.quota || (hud.state && hud.state.quota) || null,
        plan: data.plan || (hud.state && hud.state.plan) || { planName: '', rawPlanName: '' },
        lsHealth: data.lsHealth || (hud.state && hud.state.lsHealth) || null
      };
      if (!hud.waitEdgeSeeded) {
        hud.wasWaiting = isWaitingNow();
        hud.waitSinceMs = hud.wasWaiting ? Date.now() : 0;
        hud.waitEdgeSeeded = true;
      }
      if (!hud.thinkEdgeSeeded && hud.convSwitchSettled) {
        const conv = hud.state && hud.state.conv;
        const isFreshBlankCreate = Boolean(
          hud.newBlankConvTransition &&
          conv &&
          (Number(conv.rounds) || 0) <= 1 &&
          (Number(conv.steps) || 0) <= 4 &&
          (!conv.lastActMs || Date.now() - Number(conv.lastActMs) <= 8000) &&
          (isThinkingNow() || isWaitingNow() || conv.phase !== 'idle' || (Number(conv.steps) || 0) <= 1)
        );
        if (isFreshBlankCreate) {
          hud.lastConsumedUserNode = null;
          hud.idleReanchorCandidate = null;
          hud.thinkEdgeSeeded = true;
        } else {
          consumeCurrentMainUserNodes();
          hud.newBlankConvTransition = false;
          hud.thinkEdgeSeeded = true;
          if (isThinkingNow() || isWaitingNow()) {
            hud.justSeededExistingActive = true;
          }
        }
      } else if (hud.thinkEdgeSeeded && hud.convSwitchSettled) {
        const conv = hud.state && hud.state.conv;
        const isSteadyIdle = Boolean(
          !document.hidden &&
          !hud.newBlankConvTransition &&
          hud.turnPhase === 'idle' &&
          !isThinkingNow() &&
          !isWaitingNow() &&
          conv &&
          conv.phase === 'idle'
        );
        if (isSteadyIdle) {
          const curLastNode = peekLastMainUserNode();
          if (curLastNode !== hud.lastConsumedUserNode) {
            if (!curLastNode || hud.consumedUserNodes.has(curLastNode)) {
              hud.lastConsumedUserNode = curLastNode;
              hud.idleReanchorCandidate = null;
            } else if (hud.idleReanchorCandidate === curLastNode) {
              consumeCurrentMainUserNodes();
            } else {
              hud.idleReanchorCandidate = curLastNode;
            }
          } else {
            hud.idleReanchorCandidate = null;
          }
        } else {
          hud.idleReanchorCandidate = null;
        }
      }
      if (document.hidden) {
        syncThinkingTransition();
        updateBgStarDom();
      } else {
        ensureStatsBar();
        updatePetWidget();
        syncThinkingQuotaTimer();
        syncLocalCountdownTimer();
      }
    }

    function refreshContextOnly() {
      if (hud.unmounted || isMinimizedMode()) return Promise.resolve();
      if (!document.hidden) {
        syncActiveConversation(true);
      }
      if (contextRefreshInFlight && contextRefreshPromise) {
        if (contextRefreshSeq === hud.refreshSeq) {
          return contextRefreshPromise;
        }
        const prev = contextRefreshPromise;
        return prev.then(() => refreshContextOnly(), () => refreshContextOnly());
      }
      contextRefreshInFlight = true;
      const reqConvId = document.hidden && hud.activeConvId && hud.activeConvId !== '__init__'
        ? hud.activeConvId
        : detectActiveConvId();
      const forceActive = Boolean(!document.hidden && (detectDomBusy() || hud.turnPhase !== 'idle'));
      const reqPayload = document.hidden
        ? { convId: reqConvId }
        : { convId: reqConvId, visibleConvIds: collectVisibleConvIds(reqConvId), forceActive };
      const reqSeq = hud.refreshSeq;
      contextRefreshSeq = reqSeq;
      contextRefreshPromise = (async () => {
        try {
          const data = await invokeIpcWithTimeout('geminitan-hud:get-state', reqPayload, 6000);
          if (hud.unmounted || isMinimizedMode()) return;
          const curActive = document.hidden && hud.activeConvId && hud.activeConvId !== '__init__'
            ? hud.activeConvId
            : detectActiveConvId();
          if (reqSeq !== hud.refreshSeq || curActive !== reqConvId) {
            return;
          }
          applyIncomingStateData(data, reqConvId);
        } catch {} finally {
          contextRefreshInFlight = false;
          contextRefreshPromise = null;
        }
      })();
      return contextRefreshPromise;
    }

    async function requestQuotaUpdate(mode = 'natural') {
      if (hud.unmounted || isMinimizedMode()) return null;
      try {
        const res = await ipcRenderer.invoke('geminitan-hud:fetch-quota', mode);
        if (hud.unmounted || isMinimizedMode()) return null;
        if (mode !== 'boot-init') {
          hud.quotaFetchSettled = true;
        }
        if (res && res.ok) {
          if (typeof res.prefsCorrupted === 'boolean') {
            hud.prefsCorrupted = res.prefsCorrupted;
          }
          if (!hud.state) {
            hud.state = {
              ok: true,
              ts: res.ts,
              conv: null,
              quota: null,
              plan: { planName: '', rawPlanName: '' },
              lsHealth: res.lsHealth || null
            };
          }
          if (res.quota) hud.state.quota = res.quota;
          if (res.plan) hud.state.plan = res.plan;
          if (res.lsHealth) hud.state.lsHealth = res.lsHealth;
          if (typeof res.reportCount === 'number') hud.reportCount = res.reportCount;
          if (typeof res.reportsRev === 'number') hud.reportsRev = res.reportsRev;
          if (typeof res.cloudStarState === 'string') {
            hud.cloudStarState = hud.panelMode === 'history' ? '' : res.cloudStarState;
            updateBgStarDom();
          }
          if (hud.bubbleStage > 0) {
            renderThoughtBubbleContent(false);
          }
          if (hud.panelMode === 'card') {
            if (!(mode === 'full-force' && res.throttled)) {
              renderTelemetryCard();
            }
          } else if (hud.panelMode === 'history' && hud.reportsRev !== hud.loadedReportsRev) {
            void fetchAndRefreshReports();
          }
        } else if (mode !== 'boot-init' && hud.panelMode === 'card') {
          renderTelemetryCard();
        }
        return res;
      } catch {
        if (mode !== 'boot-init') {
          hud.quotaFetchSettled = true;
          if (hud.panelMode === 'card') renderTelemetryCard();
        }
        return null;
      }
    }

    function startOrSyncContextPollTimer() {
      if (hud.unmounted || isMinimizedMode()) {
        if (hud.pollTimer) {
          clearInterval(hud.pollTimer);
          hud.pollTimer = null;
        }
        return;
      }
      const targetMs = Number(hud.prefs.contextPollMs) === 1000 ? 1000 : 400;
      if (hud.pollTimer && hud.pollIntervalMs === targetMs) return;
      if (hud.pollTimer) {
        clearInterval(hud.pollTimer);
        hud.pollTimer = null;
      }
      hud.pollIntervalMs = targetMs;
      hud.pollTimer = setInterval(() => {
        if (hud.unmounted || isMinimizedMode() || document.hidden) return;
        const switched = syncActiveConversation();
        if (mountStatsBarOnly()) updateStatsBar();
        syncThinkingTransition();
        updatePetPoseDom();
        syncRightSidebarAvoidance(false);
        if (!switched) {
          void refreshContextOnly();
        }
      }, targetMs);
    }

    function syncThinkingQuotaTimer() {
      const mode = hud.prefs.thinkingQuotaMode || 'off';
      const shouldRun = !hud.unmounted && !isMinimizedMode() && !document.hidden && mode !== 'off' && isThinkingNow() && !isCancelingNow();
      if (!shouldRun) {
        if (hud.thinkingQuotaTimer) {
          clearInterval(hud.thinkingQuotaTimer);
          hud.thinkingQuotaTimer = null;
        }
        return;
      }
      if (!hud.thinkingQuotaTimer) {
        hud.thinkingQuotaTimer = setInterval(() => {
          const curMode = hud.prefs.thinkingQuotaMode || 'off';
          if (hud.unmounted || isMinimizedMode() || document.hidden || curMode === 'off' || !isThinkingNow() || isCancelingNow()) {
            clearInterval(hud.thinkingQuotaTimer);
            hud.thinkingQuotaTimer = null;
            return;
          }
          void requestQuotaUpdate(curMode === 'force' ? 'thinking-force' : 'natural');
        }, 5000);
      }
    }

    function syncLocalCountdownTimer() {
      const shouldRun = !hud.unmounted && !isMinimizedMode() && !document.hidden && (hud.bubbleStage === 1 || hud.panelMode === 'card');
      if (!shouldRun) {
        if (hud.localCountdownTimer) {
          clearInterval(hud.localCountdownTimer);
          hud.localCountdownTimer = null;
        }
        return;
      }
      if (!hud.localCountdownTimer) {
        hud.localCountdownTimer = setInterval(() => {
          if (hud.unmounted || isMinimizedMode() || document.hidden || (hud.bubbleStage !== 1 && hud.panelMode !== 'card')) {
            clearInterval(hud.localCountdownTimer);
            hud.localCountdownTimer = null;
            return;
          }
          if (hud.bubbleStage === 1) renderThoughtBubbleContent(false);
          if (hud.panelMode === 'card' && !hud.isChargingRefresh) renderTelemetryCard();
        }, 15000);
      }
    }

    function preloadFrameImages(framesMap) {
      hud.preloadedImgs = [];
      if (!framesMap || typeof framesMap !== 'object') return;
      const seen = new Set();
      // Only warm high-frequency default pools (idle + think_light) without locking
      // decoded full-resolution bitmaps of all 8 states permanently in memory.
      for (const key of ['idle', 'think_light']) {
        const list = framesMap[key];
        if (!Array.isArray(list)) continue;
        for (const url of list) {
          if (typeof url !== 'string' || !url || seen.has(url)) continue;
          seen.add(url);
          try {
            const img = new Image();
            img.decoding = 'async';
            img.src = url;
            hud.preloadedImgs.push(img);
          } catch {}
        }
      }
    }

    function isChatInputTarget(target) {
      if (!target || typeof target.closest !== 'function') return false;
      const petRoot = document.getElementById(IDS.petRoot);
      if (petRoot && petRoot.contains(target)) return false;
      const inputBox = target.closest('[data-testid="agent-input-box"]');
      if (!inputBox) return false;
      if (inputBox.closest(SIDECAR_BOX_SELECTOR)) return false;
      const mainCid = getEffectiveMainConvId();
      if (mainCid) {
        const activeView = getActiveConversationView(extractUrlConvId() || mainCid);
        if (activeView) {
          return isNodeOwnedByMainView(inputBox, activeView, mainCid);
        }
        const nearCas = inputBox.closest('[data-cascade-id]');
        const casId = nearCas ? normalizeCascadeIdAttr(nearCas) : '';
        if (casId && casId !== mainCid) return false;
        return true;
      }
      const nearCas = inputBox.closest('[data-cascade-id]');
      const casId = nearCas ? normalizeCascadeIdAttr(nearCas) : '';
      if (casId && isKnownBgOrSideConvId(casId, '')) return false;
      return true;
    }

    function clearNavSyncTimers() {
      if (navSyncTimers.length > 0) {
        for (let i = 0; i < navSyncTimers.length; i++) {
          clearTimeout(navSyncTimers[i]);
        }
        navSyncTimers = [];
      }
    }

    function removeAllParticles() {
      const nodes = document.querySelectorAll('.agt-particle');
      for (let i = 0; i < nodes.length; i++) {
        try { nodes[i].remove(); } catch {}
      }
    }

    function clearAllHudTimers() {
      clearPoseRotationTimer();
      clearIdleAutoPopTimer();
      clearStage2FallbackTimer();
      clearDoneSilentTimer();
      clearTurnEndDebounce();
      clearTransientPoseTimers();
      clearStage4PokeHold();
      clearRefreshHoldState();
      clearPatResetHoldState();
      clearNavSyncTimers();
      if (hud.pollTimer) {
        clearInterval(hud.pollTimer);
        hud.pollTimer = null;
      }
      if (hud.thinkingQuotaTimer) {
        clearInterval(hud.thinkingQuotaTimer);
        hud.thinkingQuotaTimer = null;
      }
      if (hud.localCountdownTimer) {
        clearInterval(hud.localCountdownTimer);
        hud.localCountdownTimer = null;
      }
      if (resizeDebounceTimer) {
        clearTimeout(resizeDebounceTimer);
        resizeDebounceTimer = null;
      }
    }

    function syncBodyObserver() {
      if (!bodyMutationObs || !document.body) return;
      bodyMutationObs.disconnect();
      if (!hud.unmounted && !isMinimizedMode()) {
        bodyMutationObs.observe(document.body, {
          childList: true,
          subtree: true,
          attributes: true,
          attributeFilter: ['data-cascade-id', 'hidden', 'aria-hidden']
        });
      }
    }

    function unbindActiveDomLifecycle() {
      if (activeAbort) {
        try { activeAbort.abort(); } catch {}
        activeAbort = null;
      }
      clearNavSyncTimers();
      hud.composing = false;
      syncBodyObserver();
    }

    function bindActiveDomLifecycle() {
      if (hud.unmounted || isMinimizedMode()) return;
      unbindActiveDomLifecycle();
      activeAbort = new AbortController();
      const sig = activeAbort.signal;

      document.addEventListener('compositionstart', (e) => {
        hud.composing = true;
        if ((hud.doneState || hud.bubbleStage === 3) && isChatInputTarget(e && e.target)) {
          exitDoneState();
        }
      }, { capture: true, signal: sig });
      document.addEventListener('compositionend', () => {
        hud.composing = false;
      }, { capture: true, signal: sig });

      if (!audioCtx) {
        const audioUnlock = (ev) => {
          if (hud.composing || (ev && (ev.isComposing === true || ev.keyCode === 229))) return;
          if (getMasterVolume() <= 0.001) return;
          warmActiveSounds();
          if (audioCtx) {
            document.removeEventListener('pointerdown', audioUnlock, true);
            document.removeEventListener('keydown', audioUnlock, true);
          }
        };
        document.addEventListener('pointerdown', audioUnlock, { capture: true, signal: sig });
        document.addEventListener('keydown', audioUnlock, { capture: true, signal: sig });
      }

      window.addEventListener('blur', () => {
        if (!hud.lastWindowBlurAt) hud.lastWindowBlurAt = Date.now();
        abortRefreshChargeIfAny();
        clearPatResetHoldState();
      }, { signal: sig });
      window.addEventListener('focus', () => {
        const now = Date.now();
        if (hud.lastWindowBlurAt > 0 && now - hud.lastWindowBlurAt >= 5 * 60 * 1000) {
          hud.lastWindowBlurAt = 0;
          void requestQuotaUpdate('natural');
        } else {
          hud.lastWindowBlurAt = 0;
        }
        syncThinkingTransition();
        updatePetPoseDom();
        void refreshContextOnly();
      }, { signal: sig });

      document.addEventListener('pointerdown', (e) => {
        if (e.isTrusted !== false && (hud.doneState || hud.bubbleStage === 3) && isChatInputTarget(e.target)) {
          exitDoneState();
        }
      }, { capture: true, signal: sig });

      document.addEventListener('visibilitychange', () => {
        syncVisibilityToMain();
        if (document.hidden) {
          abortRefreshChargeIfAny();
          clearPatResetHoldState();
          flushPendingPatSave();
          clearPoseRotationTimer();
          clearIdleAutoPopTimer();
          syncThinkingQuotaTimer();
          syncLocalCountdownTimer();
          if (hud.prefs.bgPushEnabled === false || getMasterVolume() <= 0.001) {
            if (hud.turnPhase !== 'idle' || isWaitingNow()) {
              hud.hiddenTurnMuted = true;
            }
            suspendAudioNow();
          } else if (hud.turnPhase === 'ending' && hud.turnEndDebounceTimer) {
            clearTurnEndDebounce();
            void finalizeTurnEnd();
          }
        } else {
          if (hud.convSwitchSettled && hud.thinkEdgeSeeded && !hud.newBlankConvTransition) {
            consumeCurrentMainUserNodes();
          }
          startOrSyncContextPollTimer();
          syncThinkingQuotaTimer();
          syncLocalCountdownTimer();
          updateStatsBar();
          syncRightSidebarAvoidance(false);
          updatePetWidget();
          void refreshContextOnly();
          scheduleIdleBubbleAutoPop(5000);
        }
      }, { signal: sig });

      const scheduleNavSync = () => {
        clearNavSyncTimers();
        syncActiveConversation();
        navSyncTimers.push(
          setTimeout(syncActiveConversation, 25),
          setTimeout(syncActiveConversation, 110),
          setTimeout(syncActiveConversation, 260)
        );
      };

      window.addEventListener('popstate', scheduleNavSync, { signal: sig });
      window.addEventListener('hashchange', scheduleNavSync, { signal: sig });

      document.addEventListener('click', (e) => {
        const petRoot = document.getElementById(IDS.petRoot);
        if (hud.panelMode && petRoot && !petRoot.contains(e.target) && Date.now() - (hud.lastDualDragEndAt || 0) >= 120) {
          hud.panelMode = '';
          syncPanelVisibility();
        }
        if (petRoot && petRoot.contains(e.target)) {
          return;
        }
        if (e.target && typeof e.target.closest === 'function') {
          if (e.target.closest('[data-testid="new-conversation-button"], [data-testid="conversation-row-sidebar"], [data-testid="project-group"], a[href="/"], a[href^="/c/"], button')) {
            scheduleNavSync();
          }
        }
      }, { capture: true, signal: sig });

      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
          if (hud.composing || e.isComposing || e.keyCode === 229) return;
          if (hud.panelMode) {
            hud.panelMode = '';
            syncPanelVisibility();
            return;
          }
          if (hud.doneState || hud.bubbleStage === 3) {
            exitDoneState();
            return;
          }
          if (hud.bubbleStage > 0 && hud.bubbleStage !== 4) {
            hud.idleBubbleDismissed = hud.prefs.idleBubbleAlwaysAutoPop !== true;
            clearIdleAutoPopTimer();
            clearStage2FallbackTimer();
            hud.bubbleStage = 0;
            renderThoughtBubbleContent(false);
            if (hud.prefs.idleBubbleAlwaysAutoPop === true) {
              scheduleIdleBubbleAutoPop(5000);
            }
            return;
          }
        }
        if (
          e.isTrusted !== false &&
          (hud.doneState || hud.bubbleStage === 3) &&
          isChatInputTarget(e.target) &&
          !e.ctrlKey && !e.metaKey && !e.altKey &&
          (e.key.length === 1 || e.key === 'Backspace' || e.key === 'Delete' || e.key === 'Enter')
        ) {
          exitDoneState();
        }
        if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'O' || e.key === 'o')) {
          scheduleNavSync();
        }
      }, { capture: true, signal: sig });

      syncBodyObserver();
    }

    function enterMinimizedMode(fromBroadcast = false) {
      if (hud.unmounted || isMinimizedMode()) return;
      flushPendingPatSave();
      hud.wakingUp = false;
      hud.panelMode = '';
      hud.confirmSessionMute = false;
      hud.avoidAnimUntil = 0;
      hud.bubbleStage = 0;
      bubbleRenderSeq += 1;
      resetDoneFieldsOnly();
      resetStage4State(false);
      renderThoughtBubbleContent(false);
      syncPanelVisibility();

      hud.prefs.minimized = true;
      clearAllHudTimers();
      unbindActiveDomLifecycle();

      hud.turnPhase = 'idle';
      hud.turnWorkAccumMs = 0;
      hud.turnWorkLastTickMs = 0;
      hud.pokeCombo = 0;
      hud.lastPokeAt = 0;
      hud.refreshSeq += 1;
      hud.settleSeq += 1;
      hud.lastConsumedUserNode = null;
      hud.consumedUserNodes = new WeakSet();
      hud.idleReanchorCandidate = null;
      hud.state = null;
      hud.quotaFetchSettled = false;
      hud.bgItems = [];
      hud.cloudStarState = '';

      suspendAudioNow();
      removeAllParticles();
      mountStatsBarOnly();

      const root = document.getElementById(IDS.petRoot);
      if (root) {
        root.setAttribute('data-pose', 'idle');
      }
      hud.curPose = 'idle';
      clearAvoidMovingState(root);
      syncMinimizedDomState();
      hud.rightSidebarAvoidActive = false;
      hud.rightSidebarManualStay = false;
      applyPetPositionFromAnchor();

      if (!fromBroadcast) {
        ipcRenderer.invoke('geminitan-hud:save-prefs', { minimized: true }).catch(() => {});
      }
    }

    async function exitMinimizedMode(fromBroadcast = false) {
      if (!isMinimizedMode() || hud.wakingUp || hud.unmounted) return;
      hud.wakingUp = true;
      clearTransientPoseTimers();
      hud.pokeCombo = 0;
      try {
        const needAssets =
          hud.assetsDeferred ||
          !hud.frames ||
          Object.keys(hud.frames).length === 0;
        if (needAssets) {
          const boot = await invokeIpcWithTimeout('geminitan-hud:get-boot', { includeAssets: true }, 6000);
          if (hud.unmounted) return;
          if (boot && boot.enabled === false) {
            unmountHudForSession(true);
            return;
          }
          if (boot && boot.ok !== false) {
            if (typeof boot.prefsCorrupted === 'boolean') {
              hud.prefsCorrupted = boot.prefsCorrupted;
            }
            if (Array.isArray(boot.bootNotices)) {
              hud.runtimeNotices = boot.bootNotices;
            }
            if (boot.frames && typeof boot.frames === 'object') {
              hud.frames = boot.frames;
              preloadFrameImages(hud.frames);
            }
            if (boot.dialogues && typeof boot.dialogues === 'object') {
              hud.dialogues = boot.dialogues;
            }
            hud.assetsDeferred = false;
          }
        }

        if (!fromBroadcast) {
          const saved = await invokeIpcWithTimeout('geminitan-hud:save-prefs', { minimized: false }, 6000);
          if (hud.unmounted) return;
          if (saved && saved.enabled === false) {
            unmountHudForSession(true);
            return;
          }
        }
      } catch {
        if (hud.unmounted) return;
      } finally {
        if (!hud.unmounted && isMinimizedMode()) {
          hud.prefs.minimized = false;
        }
        hud.wakingUp = false;
      }
      if (hud.unmounted) return;

      if (!hud.curFrameSrc) {
        applyFrameSrc(pickFrameForPose('idle', false));
      }
      const root = document.getElementById(IDS.petRoot);
      if (root) {
        root.setAttribute('data-pose', 'idle');
      }
      hud.curPose = 'idle';
      syncMinimizedDomState();
      applyPetPositionFromAnchor();

      hud.activeConvId = '__init__';
      hud.lastConsumedBgEventSeq = -1;
      hud.lastWindowBlurAt = document.hasFocus() ? 0 : Date.now();
      bindActiveDomLifecycle();
      syncActiveConversation(true);
      syncRightSidebarAvoidance(true, false);
      syncVisibilityToMain();
      ensureStatsBar();
      startOrSyncContextPollTimer();
      void refreshContextOnly();
      void requestQuotaUpdate('natural');
      scheduleIdleBubbleAutoPop(5000);

      if (!fromBroadcast && !document.hidden) {
        playSound('easter');
      }
    }

    function unmountHudForSession(fromBroadcast = false) {
      if (hud.unmounted) return;
      flushPendingPatSave();
      hud.unmounted = true;
      hud.wakingUp = false;
      hud.refreshSeq += 1;
      hud.settleSeq += 1;
      hud.lastConsumedUserNode = null;
      hud.consumedUserNodes = new WeakSet();
      hud.idleReanchorCandidate = null;
      bubbleRenderSeq += 1;
      hud.panelMode = '';
      hud.confirmSessionMute = false;
      hud.avoidAnimUntil = 0;
      hud.bubbleStage = 0;

      if (!fromBroadcast) {
        try { ipcRenderer.send('geminitan-hud:enter-session-mute'); } catch {}
      }

      unbindActiveDomLifecycle();
      if (shellAbort) {
        try { shellAbort.abort(); } catch {}
        shellAbort = null;
      }
      if (bodyMutationObs) {
        try { bodyMutationObs.disconnect(); } catch {}
        bodyMutationObs = null;
      }
      if (themeMutationObs) {
        try { themeMutationObs.disconnect(); } catch {}
        themeMutationObs = null;
      }

      if (boundOnStatePush) {
        ipcRenderer.removeListener('geminitan-hud:state-push', boundOnStatePush);
        boundOnStatePush = null;
      }
      if (boundOnPrefsSync) {
        ipcRenderer.removeListener('geminitan-hud:prefs-sync', boundOnPrefsSync);
        boundOnPrefsSync = null;
      }
      if (boundOnSessionMute) {
        ipcRenderer.removeListener('geminitan-hud:session-mute', boundOnSessionMute);
        boundOnSessionMute = null;
      }

      clearAllHudTimers();
      if (audioSuspendTimer) {
        clearTimeout(audioSuspendTimer);
        audioSuspendTimer = null;
      }
      if (audioCtx) {
        try { audioCtx.close(); } catch {}
        audioCtx = null;
      }
      for (const k of Object.keys(decodedAudio)) {
        delete decodedAudio[k];
      }
      decodedAudioSampleRate = 0;

      hud.preloadedImgs = [];
      hud.frames = {};
      hud.dialogues = null;
      hud.state = null;
      hud.bgItems = [];
      hud.cachedReports = [];

      removeAllParticles();
      for (const id of [IDS.petRoot, IDS.stats, IDS.style]) {
        const el = document.getElementById(id);
        if (el) {
          try { el.remove(); } catch {}
        }
      }
    }

    async function bootHud() {
      let boot = null;
      try {
        boot = await ipcRenderer.invoke('geminitan-hud:get-boot');
      } catch {}
      if (boot && (boot.enabled === false || (boot.prefs && boot.prefs.enabled === false))) {
        return;
      }
      if (boot && typeof boot.pluginVersion === 'string' && boot.pluginVersion.trim()) {
        hud.pluginVersion = boot.pluginVersion.trim();
      }
      if (boot && boot.prefs) {
        hud.prefs = { ...hud.prefs, ...boot.prefs };
        hud.rawUserNameInput = typeof hud.prefs.userName === 'string' ? hud.prefs.userName : '';
        if (Number(hud.prefs.idleRotateSec) > 0) hud.lastNonZeroIdleSec = Math.round(Number(hud.prefs.idleRotateSec));
        if (Number(hud.prefs.thinkRotateSec) > 0) hud.lastNonZeroThinkSec = Math.round(Number(hud.prefs.thinkRotateSec));
      }
      if (boot && typeof boot.prefsCorrupted === 'boolean') {
        hud.prefsCorrupted = boot.prefsCorrupted;
      }
      hud.assetsDeferred = Boolean(boot && boot.assetsDeferred);
      if (!hud.assetsDeferred && boot && Array.isArray(boot.bootNotices)) {
        hud.runtimeNotices = boot.bootNotices;
      }
      if (!hud.assetsDeferred && boot && boot.frames) {
        hud.frames = boot.frames;
        preloadFrameImages(hud.frames);
      }
      if (!hud.assetsDeferred && boot && boot.dialogues && typeof boot.dialogues === 'object') {
        hud.dialogues = boot.dialogues;
      }

      boundOnStatePush = (_event, data) => {
        if (hud.unmounted || isMinimizedMode() || !document.hidden || hud.prefs.bgPushEnabled === false) return;
        const activeCid = hud.activeConvId && hud.activeConvId !== '__init__' ? hud.activeConvId : detectActiveConvId();
        if (!data || !data.ok) return;
        if (typeof data.reqConvId === 'string' && data.reqConvId !== (activeCid || '')) return;
        applyIncomingStateData(data, activeCid);
      };

      boundOnPrefsSync = (_event, nextPrefs) => {
        if (hud.unmounted || !nextPrefs || typeof nextPrefs !== 'object') return;
        if (nextPrefs.enabled === false) {
          unmountHudForSession(true);
          return;
        }
        const prevMin = isMinimizedMode();
        const nextMin = nextPrefs.minimized === true;
        const prevAutoAvoid = hud.prefs.autoAvoidRightSidebar === true;
        const safePats = Math.max(Number(hud.prefs.patCount) || 0, Number(nextPrefs.patCount) || 0);
        const patCount = hud.patSaveTimer ? safePats : (Number(nextPrefs.patCount) || 0);
        hud.prefs = { ...hud.prefs, ...nextPrefs, patCount, minimized: prevMin };
        hud.rawUserNameInput = typeof hud.prefs.userName === 'string' ? hud.prefs.userName : '';
        if (Number(hud.prefs.idleRotateSec) > 0) hud.lastNonZeroIdleSec = Math.round(Number(hud.prefs.idleRotateSec));
        if (Number(hud.prefs.thinkRotateSec) > 0) hud.lastNonZeroThinkSec = Math.round(Number(hud.prefs.thinkRotateSec));

        if (!prevMin && nextMin) {
          enterMinimizedMode(true);
          return;
        }
        if (prevMin && !nextMin) {
          void exitMinimizedMode(true);
          return;
        }
        const nextAutoAvoid = hud.prefs.autoAvoidRightSidebar === true;
        if (prevAutoAvoid !== nextAutoAvoid && nextAutoAvoid) {
          hud.rightSidebarManualStay = false;
        }
        if (!prevMin) {
          syncRightSidebarAvoidance(prevAutoAvoid !== nextAutoAvoid, true);
        }
        applyPetPositionFromAnchor();
        if (!prevMin) {
          startOrSyncContextPollTimer();
          syncThinkingQuotaTimer();
          syncLocalCountdownTimer();
          ensureStatsBar();
          updateBgStarDom();
          updatePetWidget();
          if (hud.panelMode === 'settings') {
            renderSettingsPanel(false);
          }
        }
      };

      boundOnSessionMute = () => {
        unmountHudForSession(true);
      };

      ipcRenderer.on('geminitan-hud:state-push', boundOnStatePush);
      ipcRenderer.on('geminitan-hud:prefs-sync', boundOnPrefsSync);
      ipcRenderer.on('geminitan-hud:session-mute', boundOnSessionMute);

      const startDom = () => {
        if (hud.unmounted || !document.body) return;
        shellAbort = new AbortController();
        const shellSig = shellAbort.signal;

        injectStyles();
        mountPetWidget();

        window.addEventListener('beforeunload', flushPendingPatSave, { signal: shellSig });

        let themeRaf = false;
        const scheduleThemeSync = () => {
          if (hud.unmounted || themeRaf) return;
          themeRaf = true;
          requestAnimationFrame(() => {
            themeRaf = false;
            if (!hud.unmounted) syncHostThemeClasses();
          });
        };
        themeMutationObs = new MutationObserver(scheduleThemeSync);
        if (document.documentElement) {
          themeMutationObs.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'style', 'data-theme'] });
        }
        themeMutationObs.observe(document.body, { attributes: true, attributeFilter: ['class', 'style', 'data-theme'] });
        if (window.matchMedia) {
          try {
            window.matchMedia('(prefers-color-scheme: light)').addEventListener('change', scheduleThemeSync, { signal: shellSig });
          } catch (_) {}
        }

        let rafScheduled = false;
        bodyMutationObs = new MutationObserver(() => {
          if (hud.unmounted || isMinimizedMode() || rafScheduled) return;
          rafScheduled = true;
          requestAnimationFrame(() => {
            rafScheduled = false;
            if (hud.unmounted || isMinimizedMode()) return;
            syncActiveConversation();
            if (mountStatsBarOnly()) updateStatsBar();
            if (!document.getElementById(IDS.petRoot)) {
              mountPetWidget();
            }
            syncThinkingTransition();
            updatePetPoseDom();
          });
        });

        window.addEventListener('resize', () => {
          if (resizeDebounceTimer) clearTimeout(resizeDebounceTimer);
          resizeDebounceTimer = setTimeout(() => {
            resizeDebounceTimer = null;
            if (!hud.unmounted) {
              requestAnimationFrame(() => {
                if (!hud.unmounted) {
                  if (!syncRightSidebarAvoidance(false)) {
                    applyPetPositionFromAnchor();
                  }
                }
              });
            }
          }, 90);
        }, { signal: shellSig });

        if (isMinimizedMode()) {
          syncMinimizedDomState();
          applyPetPositionFromAnchor();
          return;
        }

        hud.lastWindowBlurAt = document.hasFocus() ? 0 : Date.now();
        bindActiveDomLifecycle();
        syncActiveConversation();
        syncVisibilityToMain();
        ensureStatsBar();
        void refreshContextOnly();
        void requestQuotaUpdate('boot-init');
        scheduleIdleBubbleAutoPop(5000);
        syncRightSidebarAvoidance(true, false);
        startOrSyncContextPollTimer();
      };

      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', startDom, { once: true });
      } else {
        startDom();
      }
    }

    bootHud();
  } catch (err) {
    try { console.error('[agy-geminitan-hud] preload error:', err); } catch {}
  }
})();
// ===== AGY_GEMINITAN_HUD_END =====
