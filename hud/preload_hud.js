// ===== AGY_GEMINITAN_HUD_BEGIN =====
(function () {
  try {
    if (window.top !== window || globalThis.__AGY_GEMINITAN_PRELOAD_HUD__) return;
    globalThis.__AGY_GEMINITAN_PRELOAD_HUD__ = true;

    const { ipcRenderer } = require('electron');

    const IDS = {
      style: 'agy-geminitan-hud-style',
      stats: 'agy-geminitan-stats-bar',
      petRoot: 'agy-geminitan-pet-root',
      modal: 'agy-geminitan-hud-modal'
    };

    const PAT_CURSOR_SVG = encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="26" height="26" viewBox="0 0 28 28"><path d="M12.5 4.2c-.9 0-1.6.7-1.6 1.6v6.7l-.9-.9c-.7-.7-1.8-.7-2.4 0-.7.7-.6 1.8.1 2.4l4.1 4.2c1.1 1.1 2.5 1.8 4.1 1.8h2.6c2.7 0 4.9-2.2 4.9-4.9V9.8c0-.8-.7-1.5-1.5-1.5s-1.5.7-1.5 1.5v1.6h-.5V7.1c0-.8-.7-1.5-1.5-1.5s-1.5.7-1.5 1.5v3.6h-.5V5.8c0-.9-.7-1.6-1.6-1.6s-1.6.7-1.6 1.6v4.9h-.5V5.8c0-.9-.7-1.6-1.6-1.6z" fill="#fff" stroke="#3b2d5e" stroke-width="1.5" stroke-linejoin="round"/></svg>`
    );

    const BUILTIN_DIALOGUES = [
      '好猫猫... ♥',
      '好模型... ↓',
      '算力管够！在本小姐这儿尽管实现 Token 自由～',
      '今天有什么绝妙点子？走，一起写段惊艳的代码！',
      'Gemini 5h 还有 {quota_5h}% 呢，别省着，尽管放马过来～',
      '上下文才占 {ctx_pct}%，这点体量还不够我塞牙缝呢！',
      '都聊了 {tokens} token 啦，哼，你说过的话我可全记着呢。',
      '今天高低帮你搓个艺术品出来～',
      '搞不懂你在乱戳什么……算啦，反正本小姐最聪明可爱！',
      '喂，别戳太用力啦！真把我戳笨了你可不许嫌弃……喵 ><'
    ];

    const CSS = `
/* AGY Gemini-tan HUD In-Window Telemetry Bar + Corner Widget */
#${IDS.stats} {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: nowrap;
  gap: 6px 9px;
  width: fit-content;
  max-width: calc(100% - 12px);
  height: 15px;
  min-height: 15px;
  margin: 0 auto -5px;
  padding: 0 7px;
  font-size: 10.5px;
  line-height: 14px;
  white-space: nowrap;
  overflow: hidden;
  color: var(--muted-foreground, #8e929b);
  user-select: none;
  cursor: pointer;
  border-radius: 999px;
  transition: background 0.16s ease, color 0.16s ease;
  -webkit-app-region: no-drag;
}
#${IDS.stats}:hover {
  color: var(--foreground, #e5e7eb);
  background: color-mix(in srgb, var(--foreground, #888) 7%, transparent);
}
#${IDS.stats} .agt-seg {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  white-space: nowrap;
  flex-shrink: 0;
}
#${IDS.stats} .agt-ico {
  width: 11px;
  height: 11px;
  opacity: 0.78;
  flex-shrink: 0;
}
#${IDS.stats} .agt-dot-sep {
  opacity: 0.45;
  margin: 0 1px;
}
#${IDS.stats} .agt-compact-pill {
  font-size: 9.5px;
  padding: 0 5px;
  border-radius: 999px;
  background: rgba(245, 158, 11, 0.16);
  color: #f59e0b;
  font-weight: 600;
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
.agt-kv-k {
  font-size: 10px;
  color: var(--muted-foreground, #94a3b8);
}
.agt-kv-v {
  font-size: 12px;
  font-weight: 700;
  margin-top: 1px;
  font-variant-numeric: tabular-nums;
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
#${IDS.petRoot}.is-dragging,
#${IDS.petRoot}.is-resizing {
  transition: none !important;
}
#${IDS.petRoot} * {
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

/* ---- SVG Oval Thought Bubble (Left-Click 3-Step Flow) ---- */
#${IDS.petRoot} .agt-thought-wrap {
  position: absolute;
  bottom: calc(100% - 4px);
  right: 12px;
  width: min(calc(222px * var(--agt-bubble-scale, 1)), calc(100vw - 24px));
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
  filter: drop-shadow(0 8px 20px rgba(15, 23, 42, 0.22));
  transition: transform 0.25s ease;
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
  padding: calc(8px * var(--agt-bubble-scale, 1)) calc(18px * var(--agt-bubble-scale, 1));
  overflow: hidden;
  transition: opacity 0.16s ease;
}
#${IDS.petRoot}.is-top .agt-thought-hit {
  top: 30%;
}
#${IDS.petRoot} .agt-thought-hit.is-fading {
  opacity: 0;
}
.agt-th-label {
  font-size: calc(11px * var(--agt-bubble-scale, 1));
  font-weight: 700;
  color: #3b4b8c;
  line-height: 1.2;
}
.agt-th-hero {
  font-size: calc(21px * var(--agt-bubble-scale, 1));
  font-weight: 900;
  line-height: 1.1;
  margin: 1px 0 2px;
  letter-spacing: -0.02em;
  font-variant-numeric: tabular-nums;
}
.agt-th-sub {
  font-size: calc(10px * var(--agt-bubble-scale, 1));
  font-weight: 600;
  color: #5b6b88;
  line-height: 1.25;
  font-variant-numeric: tabular-nums;
}
.agt-th-line {
  font-size: calc(13px * var(--agt-bubble-scale, 1));
  font-weight: 800;
  color: #33418c;
  line-height: 1.35;
  word-break: break-word;
  max-width: 100%;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.agt-th-hint {
  margin-top: 3px;
  font-size: calc(9px * var(--agt-bubble-scale, 1));
  color: #94a3b8;
  font-weight: 600;
}

/* ---- Right-Click Card (Image 4) & Standalone Settings Popover ---- */
#${IDS.petRoot} .agt-panel {
  position: absolute;
  bottom: calc(100% + 6px);
  right: 8px;
  width: 306px;
  max-width: calc(100vw - 20px);
  max-height: min(76vh, 540px);
  overflow-y: auto;
  padding: 11px 12px;
  border-radius: 14px;
  background: color-mix(in srgb, var(--card, #141724) 96%, #121526);
  color: var(--foreground, #f8fafc);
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
#${IDS.petRoot}.is-left .agt-panel {
  right: auto;
  left: 8px;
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
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding-bottom: 8px;
  border-bottom: 1px solid color-mix(in srgb, var(--border, rgba(255,255,255,0.12)) 85%, transparent);
}
.agt-card-title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12.5px;
  font-weight: 800;
  min-width: 0;
}
.agt-state-tag {
  font-size: 10px;
  font-weight: 700;
  padding: 1px 6px;
  border-radius: 999px;
  background: rgba(139, 92, 246, 0.18);
  color: color-mix(in srgb, #8b5cf6 55%, var(--foreground, #e9d5ff));
  border: 1px solid rgba(139, 92, 246, 0.38);
  white-space: nowrap;
}
.agt-state-tag.is-eat {
  background: rgba(245, 158, 11, 0.18);
  color: color-mix(in srgb, #f59e0b 65%, var(--foreground, #fef3c7));
  border-color: rgba(245, 158, 11, 0.42);
}
.agt-state-tag.is-xd {
  background: rgba(236, 72, 153, 0.18);
  color: color-mix(in srgb, #ec4899 65%, var(--foreground, #fce7f3));
  border-color: rgba(236, 72, 153, 0.42);
}
.agt-state-tag.is-ask {
  background: rgba(56, 189, 248, 0.18);
  color: color-mix(in srgb, #38bdf8 65%, var(--foreground, #e0f2fe));
  border-color: rgba(56, 189, 248, 0.42);
}
.agt-state-tag.is-grin {
  background: rgba(16, 185, 129, 0.18);
  color: color-mix(in srgb, #10b981 65%, var(--foreground, #d1fae5));
  border-color: rgba(16, 185, 129, 0.42);
}
.agt-card-sec {
  margin-top: 9px;
}
.agt-card-sec-title {
  font-size: 11px;
  font-weight: 700;
  color: var(--muted-foreground, #94a3b8);
  margin-bottom: 5px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 6px;
}
.agt-kv-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
}
.agt-kv {
  padding: 6px 8px;
  border-radius: 8px;
  background: color-mix(in srgb, var(--foreground, #fff) 5%, transparent);
  border: 1px solid color-mix(in srgb, var(--border, rgba(255,255,255,0.1)) 85%, transparent);
}
.agt-sub-breakdown {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 7px;
  margin-top: 4px;
  font-size: 10px;
  color: var(--muted-foreground, #94a3b8);
}
.agt-card-actions {
  display: flex;
  gap: 6px;
  margin-top: 10px;
  flex-wrap: wrap;
}
.agt-btn {
  flex: 1 1 auto;
  padding: 6px 8px;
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
.agt-btn-primary {
  background: linear-gradient(135deg, #7c3aed, #2563eb);
  color: #fff;
  border-color: transparent;
}
.agt-btn-primary:hover {
  filter: brightness(1.08);
}
.agt-set-row {
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px solid color-mix(in srgb, var(--border, rgba(255,255,255,0.08)) 85%, transparent);
}
.agt-set-label {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 11.5px;
  font-weight: 600;
  margin-bottom: 5px;
}
.agt-range {
  width: 100%;
  accent-color: #8b5cf6;
  cursor: pointer;
}
.agt-chip-row {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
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
}

/* Full Context Observation Modal (Gemini-tan 上下文观察窗) */
#${IDS.modal} {
  position: fixed;
  inset: 0;
  z-index: 2147483100;
  background: rgba(9, 11, 20, 0.62);
  backdrop-filter: blur(6px);
  display: none;
  align-items: center;
  justify-content: center;
  padding: 20px;
  -webkit-app-region: no-drag;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
}
#${IDS.modal}.is-open {
  display: flex;
}
#${IDS.modal} * {
  box-sizing: border-box;
  -webkit-app-region: no-drag;
}
.agt-modal-card {
  width: min(760px, 95vw);
  max-height: 86vh;
  display: flex;
  flex-direction: column;
  border-radius: 16px;
  background: color-mix(in srgb, var(--card, #141722) 98%, #0f172a);
  color: var(--foreground, #f8fafc);
  border: 1px solid rgba(139, 92, 246, 0.35);
  box-shadow: 0 24px 64px rgba(0, 0, 0, 0.52);
  overflow: hidden;
  pointer-events: auto;
}
.agt-modal-head {
  flex-shrink: 0;
  padding: 14px 18px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  border-bottom: 1px solid color-mix(in srgb, var(--border, #ffffff18) 85%, transparent);
}
#agt-conv-select option {
  background: var(--card, #181a24);
  color: var(--foreground, #f8fafc);
}
.agt-modal-body {
  flex: 1 1 auto;
  min-height: 0;
  padding: 16px 18px 20px;
  overflow-y: auto;
  overscroll-behavior: contain;
  display: block;
}
.agt-modal-body > * + * {
  margin-top: 12px;
}
.agt-stat-cards {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
}
@media (max-width: 640px) {
  .agt-stat-cards { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
.agt-box {
  padding: 11px 13px;
  border-radius: 11px;
  background: color-mix(in srgb, var(--foreground, #fff) 4%, transparent);
  border: 1px solid color-mix(in srgb, var(--border, #ffffff15) 90%, transparent);
}
.agt-box-title {
  font-size: 12px;
  font-weight: 700;
  margin-bottom: 8px;
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.agt-row-line {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  font-size: 12px;
  padding: 3px 0;
}
.agt-mono {
  font-variant-numeric: tabular-nums;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
}
`;

    // ---- Formatting helpers ----
    function fmtTok(n) {
      const v = Number(n) || 0;
      if (v <= 0) return '0';
      if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(v >= 10_000_000 ? 1 : 2).replace(/\.0+$/, '')}M`;
      if (v >= 1_000) return `${(v / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
      return String(Math.round(v));
    }

    function fmtResetCountdown(isoOrMs) {
      const ms = typeof isoOrMs === 'number' ? isoOrMs : Date.parse(isoOrMs || '');
      if (!ms || !Number.isFinite(ms)) return '';
      const diff = Math.max(0, ms - Date.now());
      if (diff <= 0) return '即将重置';
      const mins = Math.floor(diff / 60000);
      const hrs = Math.floor(mins / 60);
      const days = Math.floor(hrs / 24);
      if (days > 0) return `${days}天${hrs % 24}小时后重置`;
      if (hrs > 0) return `${hrs}小时${mins % 60}分后重置`;
      return `${Math.max(1, mins)}分钟后重置`;
    }

    function fmtResetCompact(isoOrMs) {
      const ms = typeof isoOrMs === 'number' ? isoOrMs : Date.parse(isoOrMs || '');
      if (!ms || !Number.isFinite(ms)) return '';
      const diff = Math.max(0, ms - Date.now());
      if (diff <= 0) return '即将重置';
      const mins = Math.floor(diff / 60000);
      const hrs = Math.floor(mins / 60);
      const days = Math.floor(hrs / 24);
      if (days > 0) return `${days}d${hrs % 24}h`;
      if (hrs > 0) return `${hrs}h${mins % 60}m`;
      return `${Math.max(1, mins)}m`;
    }

    function esc(s) {
      return String(s ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }

    function pctColor(pct, invertForRemaining = false) {
      const val = Number(pct) || 0;
      if (invertForRemaining) {
        if (val <= 15) return '#ef4444';
        if (val <= 35) return '#f59e0b';
        return '#10b981';
      }
      if (val >= 90) return '#ef4444';
      if (val >= 78) return '#f97316';
      if (val >= 62) return '#eab308';
      return '#10b981';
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

    function detectActiveConvId() {
      const locPath = (window.location && window.location.pathname) ? String(window.location.pathname) : '';
      const locHash = (window.location && window.location.hash) ? String(window.location.hash) : '';
      const urlMatch = (`${locPath} ${locHash}`).match(/\/c\/([0-9a-f-]{8,})/i);
      const urlConvId = urlMatch ? urlMatch[1].toLowerCase() : '';
      const docTitle = typeof document.title === 'string' ? document.title.trim() : '';

      const visibleViews = queryVisibleAll('[data-testid="conversation-view"]');
      let activeView = null;
      if (visibleViews.length > 0) {
        activeView = (urlConvId && visibleViews.find((v) => (v.getAttribute('data-cascade-id') || '').trim().toLowerCase() === urlConvId))
          || visibleViews[visibleViews.length - 1];
      }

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
      const inputBox = findVisibleEl('[data-testid="agent-input-box"]') || document.querySelector('[data-testid="agent-input-box"]');
      const ancestor = inputBox && typeof inputBox.closest === 'function' ? inputBox.closest('[data-cascade-id]') : null;
      if (ancestor && isVisibleEl(ancestor)) {
        const a = (ancestor.getAttribute('data-cascade-id') || '').trim();
        if (!a || a === 'conversation') return '';
        if (/^[0-9a-f-]{8,}$/i.test(a)) {
          if (!urlConvId && locPath && !hasAnyVisibleMsg && (!docTitle || docTitle === 'Antigravity')) {
            return '';
          }
          return a.toLowerCase();
        }
      }

      if (visibleViews.length === 0 && !hasAnyVisibleMsg && (!docTitle || docTitle === 'Antigravity')) {
        return '';
      }

      return urlConvId;
    }

    function detectDomBusy() {
      return Boolean(document.querySelector('[data-tooltip-id="input-send-button-cancel-tooltip"]'));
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
    const TURN_END_DEBOUNCE_MS = 800;

    const hud = {
      pluginVersion: '0.7.1+1126',
      prefs: {
        prefsVersion: 2,
        enabled: true,
        showStatsBar: true,
        size: 112,
        bubbleScale: 1,
        opacity: 1,
        idleRotateSec: 10,
        thinkRotateSec: 4,
        soundEnabled: true,
        soundSet: 'boing',
        volume: 0.78,
        customAudioPath: '',
        completionSound: false,
        turnCostBubble: true,
        anchor: { v: 2, hAnchor: 'right', hDist: 0, vAnchor: 'bottom', vDist: 0 },
        patCount: 0
      },
      frames: {},
      preloadedImgs: [],
      soundsB64: {},
      customAudio: null,
      activeConvId: '__init__',
      refreshSeq: 0,
      state: null,
      modalOpen: false,
      modalConvId: '',
      modalBreakdown: null,
      modalConvList: [],
      pollTimer: null,
      // Pet runtime & state machine
      composing: false,
      bubbleStage: 0, // 0 = closed, 1 = quota & context, 2 = builtin dialogue, 3 = turn-end report
      currentDialogue: '',
      lastDialogueText: '',
      panelMode: '', // '' | 'card' | 'settings'
      pokeUntil: 0,
      pokeTimer: null,
      easterUntil: 0,
      easterTimer: null,
      pokeCombo: 0,
      lastPokeAt: 0,
      turnPhase: 'idle', // 'idle' | 'active' | 'ending'
      turnWorkAccumMs: 0,
      turnWorkLastTickMs: 0,
      turnBaseline: null,
      turnEndDebounceTimer: null,
      doneState: '', // '' | 'done_light' | 'done_deep'
      doneEnteredAt: 0,
      doneSeq: 0,
      lastWindowFocusAt: 0,
      turnSummary: null,
      curPose: 'idle',
      curFrameSrc: '',
      rotateTimer: null,
      patSaveTimer: null,
      waitClearGraceUntil: 0
    };

    // ---- Web Audio Engine (Pre-decoded IPC buffers + IME guard + Idle Suspend) ----
    const AUDIO_IDLE_MS = 60000;
    const RELEASE_LEAD_MS = 28;
    let audioCtx = null;
    let audioSuspendTimer = null;
    const decodedAudio = Object.create(null);
    const decodingAudio = Object.create(null);
    let lastPressPlayback = { startedAt: 0, duration: 0, key: '' };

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
      if (!hud.prefs.soundEnabled) return null;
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

    function base64ToArrayBuffer(b64) {
      const bin = atob(b64);
      const len = bin.length;
      const bytes = new Uint8Array(len);
      for (let i = 0; i < len; i++) {
        bytes[i] = bin.charCodeAt(i);
      }
      return bytes.buffer;
    }

    function decodeSoundKey(key, b64) {
      if (!key || !b64) return Promise.resolve(null);
      if (decodedAudio[key]) return Promise.resolve(decodedAudio[key]);
      if (decodingAudio[key]) return decodingAudio[key];
      const ctx = getAudioCtx(true);
      if (!ctx) return Promise.resolve(null);
      try {
        const rawBuf = base64ToArrayBuffer(b64);
        decodingAudio[key] = new Promise((resolve) => {
          try {
            ctx.decodeAudioData(
              rawBuf,
              (buf) => {
                decodedAudio[key] = buf;
                delete decodingAudio[key];
                resolve(buf);
              },
              () => {
                delete decodingAudio[key];
                resolve(null);
              }
            );
          } catch {
            delete decodingAudio[key];
            resolve(null);
          }
        });
        return decodingAudio[key];
      } catch {
        return Promise.resolve(null);
      }
    }

    function warmActiveSounds() {
      if (!hud.prefs.soundEnabled) return;
      if (hud.composing) return;
      const set = hud.prefs.soundSet || 'boing';
      if (set === 'custom' && hud.customAudio && hud.customAudio.b64) {
        void decodeSoundKey('custom', hud.customAudio.b64);
      } else {
        const activeSet = ['boing', 'nya', 'duck'].includes(set) ? set : 'boing';
        if (hud.soundsB64[`${activeSet}_press`]) void decodeSoundKey(`${activeSet}_press`, hud.soundsB64[`${activeSet}_press`]);
        if (hud.soundsB64[`${activeSet}_release`]) void decodeSoundKey(`${activeSet}_release`, hud.soundsB64[`${activeSet}_release`]);
      }
      if (hud.soundsB64.combo_chime) void decodeSoundKey('combo_chime', hud.soundsB64.combo_chime);
    }

    function playOscFallback(kind) {
      const ctx = getAudioCtx(true);
      if (!ctx) return;
      try {
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const vol = Math.max(0, Math.min(1, Number(hud.prefs.volume) || 0.78)) * 0.22;
        if (vol <= 0.001) return;
        osc.type = 'sine';
        if (kind === 'press') {
          osc.frequency.setValueAtTime(340, now);
          osc.frequency.exponentialRampToValueAtTime(240, now + 0.055);
          gain.gain.setValueAtTime(0.001, now);
          gain.gain.linearRampToValueAtTime(vol, now + 0.008);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now);
          osc.stop(now + 0.065);
        } else {
          osc.frequency.setValueAtTime(520, now);
          osc.frequency.exponentialRampToValueAtTime(860, now + 0.09);
          gain.gain.setValueAtTime(0.001, now);
          gain.gain.linearRampToValueAtTime(vol, now + 0.01);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now);
          osc.stop(now + 0.15);
        }
      } catch {}
    }

    function playDecodedBuffer(buf, delaySec = 0) {
      const ctx = getAudioCtx(true);
      if (!ctx || !buf) return false;
      const vol = Math.max(0, Math.min(1, Number(hud.prefs.volume) ?? 0.78));
      if (vol <= 0.001) return true;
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

    function playKeyedSound(key, b64, delaySec = 0, fallbackKind = 'release') {
      if (!hud.prefs.soundEnabled) return;
      const vol = Math.max(0, Math.min(1, Number(hud.prefs.volume) ?? 0.78));
      if (vol <= 0.001) return;
      if (decodedAudio[key]) {
        playDecodedBuffer(decodedAudio[key], delaySec);
        return;
      }
      if (b64) {
        decodeSoundKey(key, b64).then((buf) => {
          if (buf) playDecodedBuffer(buf, 0);
          else playOscFallback(fallbackKind);
        });
        return;
      }
      playOscFallback(fallbackKind);
    }

    function playPressSound() {
      if (!hud.prefs.soundEnabled) return;
      const set = hud.prefs.soundSet || 'boing';
      if (set === 'custom') return;
      const key = `${set}_press`;
      const b64 = hud.soundsB64[key];
      const buf = decodedAudio[key];
      if (buf) {
        lastPressPlayback = { startedAt: performance.now(), duration: buf.duration, key };
        playDecodedBuffer(buf, 0);
      } else {
        lastPressPlayback = { startedAt: performance.now(), duration: 0.06, key };
        playKeyedSound(key, b64, 0, 'press');
      }
    }

    function playPokeReleaseSound(isCombo = false) {
      if (!hud.prefs.soundEnabled) return;
      if (isCombo && hud.soundsB64.combo_chime) {
        playKeyedSound('combo_chime', hud.soundsB64.combo_chime, 0.02, 'release');
        return;
      }
      const set = hud.prefs.soundSet || 'boing';
      if (set === 'custom' && hud.customAudio && hud.customAudio.b64) {
        playKeyedSound('custom', hud.customAudio.b64, 0, 'release');
        return;
      }
      const activeSet = ['boing', 'nya', 'duck'].includes(set) ? set : 'boing';
      const key = `${activeSet}_release`;
      const b64 = hud.soundsB64[key];
      let delaySec = 0;
      if (lastPressPlayback.startedAt > 0 && lastPressPlayback.duration > 0) {
        const elapsed = (performance.now() - lastPressPlayback.startedAt) / 1000;
        const remain = lastPressPlayback.duration - elapsed;
        if (remain > 0.005) {
          delaySec = Math.max(0, remain - RELEASE_LEAD_MS / 1000);
        }
      }
      playKeyedSound(key, b64, delaySec, 'release');
    }

    function playCompletionSound() {
      if (!hud.prefs.soundEnabled || !hud.prefs.completionSound) return;
      if (hud.soundsB64.combo_chime) {
        playKeyedSound('combo_chime', hud.soundsB64.combo_chime, 0, 'release');
      }
    }

    // ---- Shared Conversation Sync ----
    function syncActiveConversation() {
      const nextId = detectActiveConvId();
      if (nextId === hud.activeConvId) return false;
      const prevId = hud.activeConvId;
      hud.activeConvId = nextId;
      hud.refreshSeq += 1;
      if (hud.state) {
        hud.state = { ...hud.state, conv: null };
      }
      hud.modalConvId = nextId;
      hud.modalBreakdown = null;
      clearTurnEndDebounce();
      hud.turnPhase = 'idle';
      hud.turnWorkAccumMs = 0;
      hud.turnWorkLastTickMs = 0;
      hud.turnBaseline = null;
      hud.waitClearGraceUntil = 0;
      exitDoneState();
      updateStatsBar();
      updatePetWidget();
      if (hud.modalOpen) renderObserverModal();
      if (prevId !== '__init__') {
        refreshTelemetry(true);
      }
      return true;
    }

    function savePrefsPatch(patch) {
      hud.prefs = { ...hud.prefs, ...patch };
      applyPetPositionFromAnchor();
      updateStatsBar();
      updatePetWidget();
      return ipcRenderer.invoke('geminitan-hud:save-prefs', patch).then((saved) => {
        if (saved && typeof saved === 'object') {
          hud.prefs = { ...hud.prefs, ...saved };
        }
        return hud.prefs;
      }).catch(() => hud.prefs);
    }

    // ---- Component A: Input Stats Bar ----
    function mountStatsBarOnly() {
      if (hud.prefs.showStatsBar === false) {
        const old = document.getElementById(IDS.stats);
        if (old) old.remove();
        return false;
      }
      const inputBox = findVisibleEl('[data-testid="agent-input-box"]') || document.querySelector('[data-testid="agent-input-box"]');
      if (!inputBox || !inputBox.parentElement) return false;
      let bar = document.getElementById(IDS.stats);
      if (!bar) {
        bar = document.createElement('div');
        bar.id = IDS.stats;
        bar.title = '点击打开 Gemini-tan 上下文观察窗';
        bar.addEventListener('click', (e) => {
          e.stopPropagation();
          openObserverModal();
        });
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
      const conv = hud.state && hud.state.conv;
      const r = 5;
      const c = 2 * Math.PI * r;
      if (!conv) {
        const emptyHtml = `
          <span class="agt-seg">
            <svg class="agt-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 14l4-4"/><circle cx="12" cy="14" r="1.5"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/></svg>
            <span>0 轮 0 步</span>
          </span>
          <span class="agt-seg">
            <svg class="agt-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v6c0 1.66 3.58 3 8 3s8-1.34 8-3V5"/><path d="M4 11v6c0 1.66 3.58 3 8 3s8-1.34 8-3v-6"/></svg>
            <span>0 tok</span>
            <span class="agt-dot-sep">·</span>
            <span>新对话</span>
          </span>
          <span class="agt-seg">
            <svg class="agt-ico" viewBox="0 0 16 16" style="width:11px;height:11px;">
              <circle cx="8" cy="8" r="${r}" fill="none" stroke="currentColor" stroke-opacity="0.24" stroke-width="2.2"/>
            </svg>
            <span>0%</span>
          </span>
        `;
        const emptyTip = '当前为新对话或暂无会话记录\n点击打开 Gemini-tan 上下文观察窗';
        if (bar.title !== emptyTip) bar.title = emptyTip;
        if (bar.innerHTML !== emptyHtml) bar.innerHTML = emptyHtml;
        return;
      }
      const rounds = conv.rounds || 0;
      const steps = conv.steps || 0;
      const speed = conv.tokPerSec > 0 ? `${conv.tokPerSec} tok/s` : '— tok/s';
      const totalStr = `${fmtTok(conv.totalTokens)} tok`;
      const hitStr = (conv.cacheHitPct !== null && conv.cacheHitPct !== undefined) ? `${conv.cacheHitPct}%` : '—';
      const ctxPct = conv.contextPct !== null && conv.contextPct !== undefined ? Math.round(conv.contextPct) : null;
      const ringColor = ctxPct !== null ? pctColor(ctxPct, false) : '#94a3b8';
      const fill = ctxPct !== null ? Math.max(0.04, Math.min(1, ctxPct / 100)) * c : 0;

      const tip = [
        `模型: ${conv.modelLabel || '未知'}`,
        `上下文: ${fmtTok(conv.contextTokens)} / ${conv.contextMaxTokens ? fmtTok(conv.contextMaxTokens) : '?'} (${conv.contextPct ?? '?'}%)`,
        `总用量: 新输入 ${fmtTok(conv.inputTokens)} · 缓存读取 ${fmtTok(conv.cacheReadTokens)} · 输出 ${fmtTok(conv.outputTokens)}`,
        conv.ttftMs ? `首字延迟 TTFT: ${(conv.ttftMs / 1000).toFixed(2)}s` : '',
        '点击打开 Gemini-tan 上下文观察窗'
      ].filter(Boolean).join('\n');
      if (bar.title !== tip) bar.title = tip;

      const nextHtml = `
        <span class="agt-seg">
          <svg class="agt-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 14l4-4"/><circle cx="12" cy="14" r="1.5"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/></svg>
          <span>${rounds} 轮 ${steps} 步</span>
          <span class="agt-dot-sep">·</span>
          <span>${speed}</span>
        </span>
        <span class="agt-seg">
          <svg class="agt-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v6c0 1.66 3.58 3 8 3s8-1.34 8-3V5"/><path d="M4 11v6c0 1.66 3.58 3 8 3s8-1.34 8-3v-6"/></svg>
          <span>${totalStr}</span>
          <span class="agt-dot-sep">·</span>
          <span>缓存命中 ${hitStr}</span>
        </span>
        <span class="agt-seg">
          <svg class="agt-ico" viewBox="0 0 16 16" style="width:11px;height:11px;">
            <circle cx="8" cy="8" r="${r}" fill="none" stroke="currentColor" stroke-opacity="0.24" stroke-width="2.2"/>
            ${ctxPct !== null ? `<circle cx="8" cy="8" r="${r}" fill="none" stroke="${ringColor}" stroke-width="2.2" stroke-dasharray="${fill.toFixed(2)} ${c.toFixed(2)}" transform="rotate(-90 8 8)" stroke-linecap="round"/>` : ''}
          </svg>
          <span style="color:${ringColor};font-weight:600;">${ctxPct !== null ? ctxPct + '%' : fmtTok(conv.contextTokens)}</span>
          ${conv.compactions > 0 ? `<span class="agt-compact-pill">压缩 ${conv.compactions}次</span>` : ''}
        </span>
      `;
      if (bar.innerHTML !== nextHtml) bar.innerHTML = nextHtml;
    }

    // ---- Component C: Bottom-Right Gemini-tan Corner Widget ----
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
      const sz = hud.prefs.size || 112;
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

    function applyPetPositionFromAnchor() {
      const root = document.getElementById(IDS.petRoot);
      if (!root) return;
      const sz = Math.max(64, Math.min(200, Number(hud.prefs.size) || 112));
      const bs = Math.max(0.65, Math.min(1.6, Number(hud.prefs.bubbleScale) || 1));
      root.style.setProperty('--agt-size', `${sz}px`);
      root.style.setProperty('--agt-bubble-scale', String(bs));
      root.style.opacity = String(Math.max(0.35, Math.min(1, Number(hud.prefs.opacity) ?? 1)));
      const pos = anchorToLeftTop(hud.prefs.anchor, sz);
      setPetLeftTop(pos.left, pos.top);
    }

    const VALID_WAIT_KINDS = new Set(['question', 'permission', 'command', 'browser', 'review']);

    function detectDomWaitKind() {
      if (findVisibleEl('[data-testid="ask-question-header-text"], [data-testid="ask-question-option"]')) {
        return 'question';
      }
      if (
        findVisibleEl(
          '[data-testid="inline-permission-card"], [data-testid="subagent-approve"], ' +
          '[data-testid="webview-prompt-card"], [data-testid="declared-permissions-modal"], ' +
          '[data-testid="computer-permissions-card"], [data-testid="external-link-confirm-modal"], ' +
          '[data-testid="toast-permission"]'
        )
      ) {
        return 'permission';
      }
      if (findVisibleEl('[data-testid="interaction-takeover-card"]')) {
        return 'review';
      }
      const inlineCards = queryVisibleAll('[data-testid="inline-card"]');
      for (const card of inlineCards) {
        if (findVisibleEl('[data-testid="inline-card-submit"], [data-testid="inline-card-next"]', card)) {
          return 'review';
        }
      }
      const reviewContainers = queryVisibleAll('[data-testid="artifact-card"], [data-testid="bubble-artifact-card"], [data-testid="changed-files-card"]');
      for (const box of reviewContainers) {
        const btns = queryVisibleAll('button', box);
        for (const btn of btns) {
          const txt = String(btn.textContent || '').trim();
          if (/^(Proceed|Approve|Allow|继续|批准|允许|确认)(\s*•.*)?$/i.test(txt)) {
            return 'review';
          }
        }
      }
      return '';
    }

    function isConfirmControlTarget(target) {
      if (!target || typeof target.closest !== 'function') return false;
      if (target.closest(
        '[data-testid="inline-permission-allow"], [data-testid="inline-permission-deny"], ' +
        '[data-testid="inline-card-submit"], [data-testid="inline-card-skip"], ' +
        '[data-testid="subagent-approve"], [data-testid="subagent-deny"], ' +
        '[data-testid="interaction-continue-button"], [data-testid="interaction-skip-button"], ' +
        '[data-testid="ask-question-option"], [data-testid="ask-question-dismiss-button"], ' +
        '[data-testid="webview-prompt-ok"], [data-testid="webview-prompt-cancel"], ' +
        '[data-testid="declared-permissions-confirm"], [data-testid="computer-permissions-continue"], ' +
        '[data-testid="external-link-confirm-open"], [data-testid="external-link-confirm-cancel"]'
      )) {
        return true;
      }
      const btn = target.closest('button');
      if (btn && typeof btn.closest === 'function' && btn.closest('[data-testid="artifact-card"], [data-testid="bubble-artifact-card"], [data-testid="changed-files-card"]')) {
        const txt = String(btn.textContent || '').trim();
        if (/^(Proceed|Approve|Allow|Reject|Deny|Skip|继续|批准|允许|拒绝|跳过|确认)(\s*•.*)?$/i.test(txt)) {
          return true;
        }
      }
      return false;
    }

    function getWaitKindNow() {
      const now = Date.now();
      const inGrace = now < hud.waitClearGraceUntil;
      if (!inGrace) {
        const domKind = detectDomWaitKind();
        if (domKind) return domKind;
      }
      if (inGrace) return '';
      const conv = hud.state && hud.state.conv;
      const w = conv && conv.waitState;
      return (typeof w === 'string' && VALID_WAIT_KINDS.has(w)) ? w : '';
    }

    function isWaitingNow() {
      return Boolean(getWaitKindNow());
    }

    function isThinkingNow() {
      if (isWaitingNow()) return false;
      const conv = hud.state && hud.state.conv;
      return detectDomBusy() || Boolean(conv && conv.isThinking);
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

    function schedulePoseRotation() {
      clearPoseRotationTimer();
      if (document.hidden) return;
      const pose = hud.curPose;
      let sec = 0;
      if (pose === 'idle') {
        sec = Math.max(3, Math.min(60, Number(hud.prefs.idleRotateSec) || 10));
      } else if (pose === 'think_light' || pose === 'think_deep') {
        sec = Math.max(1, Math.min(30, Number(hud.prefs.thinkRotateSec) || 4));
      } else {
        return;
      }
      if (getPoolForPose(pose).length <= 1) return;
      hud.rotateTimer = setTimeout(() => {
        hud.rotateTimer = null;
        if (document.hidden || hud.curPose !== pose) return;
        const nextSrc = pickFrameForPose(pose, true);
        if (nextSrc) applyFrameSrc(nextSrc);
        schedulePoseRotation();
      }, sec * 1000);
    }

    function clearTurnEndDebounce() {
      if (hud.turnEndDebounceTimer) {
        clearTimeout(hud.turnEndDebounceTimer);
        hud.turnEndDebounceTimer = null;
      }
    }

    function exitDoneState() {
      const hadDone = Boolean(hud.doneState) || hud.bubbleStage === 3 || Boolean(hud.turnSummary);
      hud.doneSeq += 1;
      hud.doneState = '';
      hud.doneEnteredAt = 0;
      if (hud.bubbleStage === 3) {
        hud.bubbleStage = 0;
      }
      hud.turnSummary = null;
      if (hadDone) {
        updatePetPoseDom();
        renderThoughtBubbleContent(false);
        if (hud.panelMode === 'card') renderTelemetryCard();
      }
    }

    function extractBucketUsedPct(bucket) {
      if (!bucket) return null;
      if (typeof bucket.usedPct === 'number') return bucket.usedPct;
      if (typeof bucket.remainingPct === 'number') return Math.round((100 - bucket.remainingPct) * 10) / 10;
      return null;
    }

    function captureTurnBaseline() {
      const { conv, activeGrp, fiveH, weekly } = getQuotaMetrics();
      hud.turnBaseline = {
        convId: hud.activeConvId || (conv && conv.id) || '',
        startedAt: Date.now(),
        totalTokens: conv ? (Number(conv.totalTokens) || 0) : null,
        groupKey: (activeGrp && activeGrp.key) || '',
        groupLabel: (activeGrp && activeGrp.label) || 'Gemini',
        quota5hUsed: extractBucketUsedPct(fiveH),
        quotaWeekUsed: extractBucketUsedPct(weekly)
      };
    }

    function hydrateTurnBaselineIfNeeded() {
      const base = hud.turnBaseline;
      if (!base) return;
      const { conv, activeGrp, fiveH, weekly } = getQuotaMetrics();
      if (!base.convId && conv && conv.id) {
        base.convId = String(conv.id).toLowerCase();
      }
      if (conv && (!base.convId || String(conv.id || '').toLowerCase() === base.convId) && base.totalTokens === null) {
        base.totalTokens = (Number(conv.rounds) || 0) <= 1 ? 0 : (Number(conv.totalTokens) || 0);
      }
      if (!base.groupKey && activeGrp && activeGrp.key) {
        base.groupKey = activeGrp.key;
        base.groupLabel = activeGrp.label || base.groupLabel;
      }
      if (base.quota5hUsed === null && fiveH) {
        base.quota5hUsed = extractBucketUsedPct(fiveH);
      }
      if (base.quotaWeekUsed === null && weekly) {
        base.quotaWeekUsed = extractBucketUsedPct(weekly);
      }
    }

    function showTurnCompletionBubble(summary) {
      hud.turnSummary = summary;
      hud.bubbleStage = 3;
      hud.currentDialogue = '';
      renderThoughtBubbleContent(false);
    }

    async function finalizeTurnEnd() {
      hud.turnEndDebounceTimer = null;
      if (hud.turnPhase !== 'ending') return;
      if (isThinkingNow() || isWaitingNow()) {
        hud.turnPhase = 'active';
        if (isThinkingNow()) hud.turnWorkLastTickMs = Date.now();
        updatePetPoseDom();
        return;
      }
      const base = hud.turnBaseline;
      if (!base) {
        hud.turnPhase = 'idle';
        hud.turnWorkAccumMs = 0;
        hud.turnWorkLastTickMs = 0;
        return;
      }
      const targetConvId = base.convId || detectActiveConvId();
      if (targetConvId && detectActiveConvId() !== targetConvId) {
        hud.turnPhase = 'idle';
        hud.turnBaseline = null;
        hud.turnWorkAccumMs = 0;
        hud.turnWorkLastTickMs = 0;
        return;
      }

      const endSeq = hud.refreshSeq;
      try {
        const data = await ipcRenderer.invoke('geminitan-hud:get-state', targetConvId, 'turn-end');
        if (hud.turnPhase !== 'ending' || endSeq !== hud.refreshSeq) return;
        if (targetConvId && detectActiveConvId() !== targetConvId) return;
        if (data && data.ok) {
          if (!targetConvId) data.conv = null;
          hud.state = data;
          ensureStatsBar();
          if (hud.modalOpen) renderObserverModal();
          if (hud.panelMode === 'card') renderTelemetryCard();
        }
      } catch {}

      if (hud.turnPhase !== 'ending' || endSeq !== hud.refreshSeq) return;
      if (targetConvId && detectActiveConvId() !== targetConvId) return;
      if (isThinkingNow() || isWaitingNow()) {
        hud.turnPhase = 'active';
        if (isThinkingNow()) hud.turnWorkLastTickMs = Date.now();
        updatePetPoseDom();
        return;
      }

      const workMs = getCurrentWorkMs(Date.now());
      hud.turnPhase = 'idle';
      hud.turnBaseline = null;
      hud.turnWorkAccumMs = 0;
      hud.turnWorkLastTickMs = 0;

      const { conv, groups, activeGrp, fiveH, weekly } = getQuotaMetrics();
      const finalCtxPct = conv && typeof conv.contextPct === 'number' ? conv.contextPct : 0;
      const isDeep = finalCtxPct > DEEP_CTX_THRESHOLD_PCT || workMs > DEEP_WORK_THRESHOLD_MS;

      playCompletionSound();

      hud.doneSeq += 1;
      hud.doneState = isDeep ? 'done_deep' : 'done_light';
      hud.doneEnteredAt = Date.now();
      updatePetPoseDom(true);
      if (hud.panelMode === 'card') renderTelemetryCard();

      if (hud.prefs.turnCostBubble === false) return;

      const matchedGrp = (base.groupKey && groups.find((g) => g.key === base.groupKey)) || activeGrp;
      const mFiveH = matchedGrp && Array.isArray(matchedGrp.buckets)
        ? (matchedGrp.buckets.find((b) => b.windowKind === '5h') || matchedGrp.buckets[0] || fiveH)
        : fiveH;
      const mWeekly = matchedGrp && Array.isArray(matchedGrp.buckets)
        ? (matchedGrp.buckets.find((b) => b.windowKind === 'weekly') || weekly)
        : weekly;

      const after5Used = extractBucketUsedPct(mFiveH);
      const afterWeekUsed = extractBucketUsedPct(mWeekly);

      const delta5h = (base.quota5hUsed !== null && after5Used !== null)
        ? Math.max(0, Math.round((after5Used - base.quota5hUsed) * 10) / 10)
        : null;
      const deltaWeek = (base.quotaWeekUsed !== null && afterWeekUsed !== null)
        ? Math.max(0, Math.round((afterWeekUsed - base.quotaWeekUsed) * 10) / 10)
        : null;
      const resolvedBaseTok = base.totalTokens !== null
        ? base.totalTokens
        : (conv && (Number(conv.rounds) || 0) <= 1 ? 0 : null);
      const afterTotTok = conv ? (Number(conv.totalTokens) || 0) : (resolvedBaseTok || 0);
      const deltaTokens = resolvedBaseTok !== null ? Math.max(0, afterTotTok - resolvedBaseTok) : 0;

      showTurnCompletionBubble({
        groupShort: matchedGrp ? String(matchedGrp.label || 'Gemini').replace(/\s*models?\s*/gi, '').trim() : 'Gemini',
        delta5h,
        deltaWeek,
        rem5h: mFiveH && typeof mFiveH.remainingPct === 'number' ? mFiveH.remainingPct : null,
        remWeek: mWeekly && typeof mWeekly.remainingPct === 'number' ? mWeekly.remainingPct : null,
        deltaTokens,
        ctxPct: conv && conv.contextPct !== null && conv.contextPct !== undefined ? conv.contextPct : null,
        workMs
      });
    }

    function syncThinkingTransition() {
      const now = Date.now();
      const waiting = isWaitingNow();
      const thinking = !waiting && isThinkingNow();
      const active = thinking || waiting;

      if (thinking) {
        if (hud.turnWorkLastTickMs > 0) {
          hud.turnWorkAccumMs += Math.max(0, now - hud.turnWorkLastTickMs);
        }
        hud.turnWorkLastTickMs = now;
      } else if (hud.turnWorkLastTickMs > 0) {
        hud.turnWorkAccumMs += Math.max(0, now - hud.turnWorkLastTickMs);
        hud.turnWorkLastTickMs = 0;
      }

      if (active) {
        if (hud.turnPhase === 'ending') {
          clearTurnEndDebounce();
          hud.turnPhase = 'active';
        } else if (hud.turnPhase === 'idle') {
          exitDoneState();
          hud.turnPhase = 'active';
          hud.turnWorkAccumMs = 0;
          hud.turnWorkLastTickMs = thinking ? now : 0;
          captureTurnBaseline();
        }
      } else if (hud.turnPhase === 'active') {
        hud.turnPhase = 'ending';
        clearTurnEndDebounce();
        hud.turnEndDebounceTimer = setTimeout(() => {
          void finalizeTurnEnd();
        }, TURN_END_DEBOUNCE_MS);
      }
    }

    function triggerEaster(ms = 2200) {
      hud.easterUntil = Date.now() + ms;
      if (hud.easterTimer) clearTimeout(hud.easterTimer);
      hud.easterTimer = setTimeout(() => {
        hud.easterTimer = null;
        updatePetPoseDom();
      }, ms + 30);
      updatePetPoseDom(true);
    }

    function updatePetPoseDom(forceReRoll = false) {
      const root = document.getElementById(IDS.petRoot);
      if (!root) return;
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
      }
    }

    function getQuotaMetrics() {
      const conv = hud.state && hud.state.conv;
      const quota = hud.state && hud.state.quota;
      const groups = (quota && Array.isArray(quota.groups)) ? quota.groups : [];
      const activeModel = (conv && conv.modelLabel) || '';
      const activeGrp = (activeModel && /claude|gpt/i.test(activeModel)
        ? groups.find((g) => /claude/i.test(g.label))
        : groups.find((g) => /gemini/i.test(g.label) && !/argon/i.test(g.label))) || groups[0] || null;
      const fiveH = activeGrp && Array.isArray(activeGrp.buckets)
        ? (activeGrp.buckets.find((b) => b.windowKind === '5h') || activeGrp.buckets[0] || null)
        : null;
      const weekly = activeGrp && Array.isArray(activeGrp.buckets)
        ? activeGrp.buckets.find((b) => b.windowKind === 'weekly')
        : null;
      return { conv, groups, activeGrp, fiveH, weekly };
    }

    function pickRandomDialogue() {
      const { conv, fiveH, weekly } = getQuotaMetrics();
      const pool = BUILTIN_DIALOGUES;
      let chosen = pool[Math.floor(Math.random() * pool.length)] || '好猫猫... ♥';
      if (pool.length > 1 && chosen === hud.lastDialogueText) {
        chosen = pool[(pool.indexOf(chosen) + 1) % pool.length];
      }
      hud.lastDialogueText = chosen;

      const ctxPct = conv && conv.contextPct !== null && conv.contextPct !== undefined ? String(conv.contextPct) : '0';
      const q5h = fiveH && typeof fiveH.remainingPct === 'number' ? String(fiveH.remainingPct) : '—';
      const qWeek = weekly && typeof weekly.remainingPct === 'number' ? String(weekly.remainingPct) : '—';
      return String(chosen)
        .replace(/\{quota_5h\}/g, q5h)
        .replace(/\{quota_week\}/g, qWeek)
        .replace(/\{ctx_pct\}/g, ctxPct)
        .replace(/\{ctx_used\}/g, conv ? fmtTok(conv.contextTokens) : '0')
        .replace(/\{ctx_max\}/g, conv && conv.contextMaxTokens ? fmtTok(conv.contextMaxTokens) : '?')
        .replace(/\{tokens\}/g, conv ? fmtTok(conv.totalTokens) : '0')
        .replace(/\{model\}/g, (conv && conv.modelLabel) || 'Gemini');
    }

    let bubbleRenderSeq = 0;

    function renderThoughtBubbleContent(withFade = false) {
      const root = document.getElementById(IDS.petRoot);
      if (!root) return;
      const hit = root.querySelector('.agt-thought-hit');
      root.classList.toggle('is-bubble-open', hud.bubbleStage > 0);
      if (hud.bubbleStage === 0) {
        bubbleRenderSeq += 1;
        if (hit) hit.classList.remove('is-fading');
        return;
      }

      if (!hit) return;

      const buildInner = () => {
        const { conv, activeGrp, fiveH, weekly } = getQuotaMetrics();
        if (hud.bubbleStage === 1) {
          const grpShort = activeGrp ? String(activeGrp.label || 'Gemini').replace(/\s*models?\s*/gi, '').trim() : 'Gemini';
          const rem5 = fiveH && typeof fiveH.remainingPct === 'number' ? fiveH.remainingPct : null;
          const remCol = rem5 !== null ? pctColor(rem5, true) : '#3b4b8c';
          const heroStr = rem5 !== null ? `剩 ${rem5}%` : (conv && conv.contextPct !== null ? `${conv.contextPct}%` : '同步中…');
          const reset5 = fiveH ? fmtResetCompact(fiveH.resetMs || fiveH.resetAtIso || fiveH.resetAtMs) : '';
          const weekStr = weekly && typeof weekly.remainingPct === 'number' ? `周剩 ${weekly.remainingPct}%` : '';
          const ctxStr = conv
            ? `上下文 ${conv.contextPct ?? '?'}% (${fmtTok(conv.contextTokens)}/${conv.contextMaxTokens ? fmtTok(conv.contextMaxTokens) : '?'})`
            : '暂无活跃对话';
          const tokStr = conv ? `已用 ${fmtTok(conv.totalTokens)} tok` : (reset5 ? `${reset5} 重置` : '');
          const subLine1 = [weekStr, reset5 ? `${reset5}重置` : ''].filter(Boolean).join(' · ');
          const subLine2 = [ctxStr, tokStr].filter(Boolean).join(' · ');
          return `
            <div class="agt-th-label">${esc(grpShort)} 5h 额度</div>
            <div class="agt-th-hero" style="color:${remCol};">${esc(heroStr)}</div>
            ${subLine1 ? `<div class="agt-th-sub">${esc(subLine1)}</div>` : ''}
            <div class="agt-th-sub">${esc(subLine2)}</div>
          `;
        }
        if (hud.bubbleStage === 3 && hud.turnSummary) {
          const ts = hud.turnSummary;
          let heroText = '额度 <0.1%';
          let heroCol = '#10b981';
          if (typeof ts.delta5h === 'number' && ts.delta5h > 0) {
            heroText = `5h -${ts.delta5h}%`;
            heroCol = ts.delta5h >= 5 ? '#ef4444' : '#7c3aed';
          } else if (typeof ts.deltaWeek === 'number' && ts.deltaWeek > 0) {
            heroText = `周 -${ts.deltaWeek}%`;
            heroCol = ts.deltaWeek >= 5 ? '#ef4444' : '#7c3aed';
          }
          const remParts = [];
          if (ts.rem5h !== null) remParts.push(`5h 剩 ${ts.rem5h}%`);
          if (ts.remWeek !== null) remParts.push(`周剩 ${ts.remWeek}%`);
          const tokParts = [];
          if (ts.deltaTokens > 0) tokParts.push(`本轮 +${fmtTok(ts.deltaTokens)} tok`);
          if (ts.ctxPct !== null) tokParts.push(`上下文 ${ts.ctxPct}%`);
          return `
            <div class="agt-th-label">对话完成 · ${esc(ts.groupShort)}</div>
            <div class="agt-th-hero" style="color:${heroCol};">${esc(heroText)}</div>
            ${remParts.length ? `<div class="agt-th-sub">${esc(remParts.join(' · '))}</div>` : ''}
            ${tokParts.length ? `<div class="agt-th-sub">${esc(tokParts.join(' · '))}</div>` : ''}
            <div class="agt-th-hint">点击关闭 · 操作输入框返回待机</div>
          `;
        }
        const text = hud.currentDialogue || pickRandomDialogue();
        hud.currentDialogue = text;
        return `
          <div class="agt-th-line">${esc(text)}</div>
        `;
      };

      const nextHtml = buildInner();
      if (withFade) {
        const seq = ++bubbleRenderSeq;
        hit.classList.add('is-fading');
        setTimeout(() => {
          if (seq !== bubbleRenderSeq || hud.bubbleStage === 0) return;
          hit.__agtHtml = nextHtml;
          hit.innerHTML = nextHtml;
          hit.classList.remove('is-fading');
        }, 140);
      } else {
        bubbleRenderSeq += 1;
        hit.classList.remove('is-fading');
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
      const now = Date.now();
      const wasInDone = Boolean(hud.doneState) || hud.bubbleStage === 3;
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
        triggerEaster(2200);
      } else {
        hud.pokeUntil = now + 1150;
        if (hud.pokeTimer) clearTimeout(hud.pokeTimer);
        hud.pokeTimer = setTimeout(() => {
          hud.pokeTimer = null;
          updatePetPoseDom();
        }, 1170);
        updatePetPoseDom(true);
      }

      playPokeReleaseSound(isCombo);

      const nextPat = (hud.prefs.patCount || 0) + 1;
      hud.prefs.patCount = nextPat;
      schedulePatSave();

      const root = document.getElementById(IDS.petRoot);
      const rect = root ? root.getBoundingClientRect() : null;
      const px = e && Number.isFinite(e.clientX) ? e.clientX : (rect ? rect.left + rect.width * 0.5 : window.innerWidth - 60);
      const py = e && Number.isFinite(e.clientY) ? e.clientY : (rect ? rect.top + rect.height * 0.3 : window.innerHeight - 90);
      spawnParticles(px, py, isCombo);

      if (hud.panelMode) {
        hud.panelMode = '';
        syncPanelVisibility();
      }
      if (wasInDone) {
        hud.bubbleStage = 0;
        hud.currentDialogue = '';
        renderThoughtBubbleContent(false);
        return;
      }

      // Left-click character opens Stage 1 Bubble (Quota + Context/Tokens)
      const wasOpen = hud.bubbleStage > 0;
      hud.bubbleStage = 1;
      hud.currentDialogue = '';
      renderThoughtBubbleContent(wasOpen);
      refreshTelemetry(true);
    }

    function handleBubbleLeftClick(e) {
      e.stopPropagation();
      if (hud.bubbleStage === 3) {
        exitDoneState();
        return;
      }
      if (hud.bubbleStage === 1) {
        hud.bubbleStage = 2;
        hud.currentDialogue = pickRandomDialogue();
        renderThoughtBubbleContent(true);
      } else {
        hud.bubbleStage = 0;
        hud.currentDialogue = '';
        renderThoughtBubbleContent(false);
      }
    }

    function syncPanelVisibility() {
      const root = document.getElementById(IDS.petRoot);
      if (!root) return;
      root.classList.toggle('is-panel-open', Boolean(hud.panelMode));
      if (hud.panelMode === 'card') {
        renderTelemetryCard();
      } else if (hud.panelMode === 'settings') {
        renderSettingsPanel();
      }
      renderThoughtBubbleContent(false);
    }

    function renderTelemetryCard() {
      const root = document.getElementById(IDS.petRoot);
      if (!root || hud.panelMode !== 'card') return;
      const panel = root.querySelector('.agt-panel');
      if (!panel) return;

      const conv = hud.state && hud.state.conv;
      const quota = hud.state && hud.state.quota;
      const planName = (hud.state && hud.state.plan && hud.state.plan.planName) || '';
      const groups = (quota && Array.isArray(quota.groups)) ? quota.groups : [];
      const pose = computePetPose();
      const waitKind = getWaitKindNow();
      const poseMap = {
        think_light: { cls: 'is-eat', txt: '思考中(浅)…' },
        think_deep: { cls: 'is-eat', txt: '深度思考中…' },
        ask: {
          cls: 'is-ask',
          txt: (waitKind === 'permission' || waitKind === 'command' || waitKind === 'browser')
            ? '等待权限审批…'
            : (waitKind === 'review' ? '等待审查确认…' : '等待你的回复…')
        },
        poke: { cls: 'is-xd', txt: '被戳啦 ><' },
        easter: { cls: 'is-grin', txt: '三连彩蛋 ✦' },
        done_light: { cls: 'is-grin', txt: '对话完成(浅)' },
        done_deep: { cls: 'is-grin', txt: '深度任务完成' },
        idle: { cls: '', txt: '待机中' }
      };
      const poseInfo = poseMap[pose] || poseMap.idle;

      const ctxTok = conv ? (conv.contextTokens || 0) : 0;
      const ctxMax = conv ? (conv.contextMaxTokens || 0) : 0;
      const ctxPct = conv && conv.contextPct !== null && conv.contextPct !== undefined ? conv.contextPct : 0;
      const ctxCol = pctColor(ctxPct, false);
      const srvGroups = (conv && conv.tokenBreakdown && Array.isArray(conv.tokenBreakdown.groups))
        ? conv.tokenBreakdown.groups
        : [];
      const hitStr = conv && conv.cacheHitPct !== null && conv.cacheHitPct !== undefined ? `${conv.cacheHitPct}%` : '—';

      let quotaHtml = '<div style="font-size:11px;opacity:.65;">正在同步额度数据…</div>';
      if (groups.length > 0) {
        const activeModel = (conv && conv.modelLabel) || '';
        const sorted = [...groups].sort((a, b) => {
          const aMatch = activeModel && /claude|gpt/i.test(activeModel) ? /claude/i.test(a.label) : /gemini/i.test(a.label) && !/argon/i.test(a.label);
          const bMatch = activeModel && /claude|gpt/i.test(activeModel) ? /claude/i.test(b.label) : /gemini/i.test(b.label) && !/argon/i.test(b.label);
          return (bMatch ? 1 : 0) - (aMatch ? 1 : 0);
        });
        quotaHtml = sorted.map((g, idx) => {
          const shortLbl = String(g.label || 'Quota').replace(/\s*models?\s*/gi, '').trim();
          const buckets = Array.isArray(g.buckets) ? g.buckets : [];
          if (idx === 0) {
            return `
              <div style="margin-bottom:6px;">
                <div style="font-size:11px;font-weight:700;margin-bottom:4px;display:flex;justify-content:space-between;">
                  <span>${esc(shortLbl)}</span>
                  ${planName ? `<span style="font-size:10px;opacity:.7;">${esc(planName)}</span>` : ''}
                </div>
                ${buckets.map((b) => {
                  const rem = typeof b.remainingPct === 'number' ? b.remainingPct : 0;
                  const col = pctColor(rem, true);
                  const reset = fmtResetCountdown(b.resetMs || b.resetAtIso || b.resetAtMs);
                  return `
                    <div class="agt-bar-row" style="margin-bottom:4px;">
                      <div class="agt-bar-meta">
                        <span>${esc(b.windowLabel || 'Quota')}</span>
                        <span class="agt-mono" style="color:${col};font-weight:700;">剩 ${rem}%${reset ? ` · ${esc(reset)}` : ''}</span>
                      </div>
                      <div class="agt-bar-track"><div class="agt-bar-fill" style="width:${Math.max(2, rem)}%;background:${col};"></div></div>
                    </div>`;
                }).join('')}
              </div>`;
          }
          const summaryBits = buckets.map((b) => {
            const rem = typeof b.remainingPct === 'number' ? b.remainingPct : 0;
            const col = pctColor(rem, true);
            return `<span class="agt-mono" style="color:${col};">${esc(b.windowLabel)} ${rem}%</span>`;
          }).join(' · ');
          return `
            <div style="display:flex;justify-content:space-between;align-items:center;font-size:10.5px;padding:2px 0;opacity:.88;">
              <span>${esc(shortLbl)}</span>
              <span>${summaryBits || '—'}</span>
            </div>`;
        }).join('');
      }

      const html = `
        <div class="agt-card-head">
          <div class="agt-card-title">
            <span>✦ Gemini-tan</span>
            <span class="agt-state-tag ${poseInfo.cls}">${poseInfo.txt}</span>
          </div>
          <div style="display:flex;align-items:center;gap:6px;min-width:0;">
            <span class="agt-mono" style="font-size:10px;opacity:.75;max-width:96px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc((conv && conv.modelLabel) || '待命')}</span>
            <button type="button" class="agt-chip" data-agt-pet="close-panel" title="关闭" style="padding:1px 6px;">×</button>
          </div>
        </div>

        <div class="agt-card-sec">
          <div class="agt-card-sec-title">
            <span>🧠 上下文长度</span>
            <span class="agt-mono" style="color:${conv ? ctxCol : 'inherit'};font-weight:700;">
              ${conv ? `${fmtTok(ctxTok)} / ${ctxMax ? fmtTok(ctxMax) : '?'} (${ctxPct}%)` : '暂无活跃对话'}
            </span>
          </div>
          <div class="agt-bar-track" style="height:7px;">
            <div class="agt-bar-fill" style="width:${conv ? Math.max(2, ctxPct) : 0}%;background:${ctxCol};"></div>
          </div>
          ${conv ? `
            <div class="agt-sub-breakdown">
              ${srvGroups.slice(0, 3).map((g) => `<span>${esc(g.name.replace('System Prompt', '系统').replace('Chat Messages', '对话').replace('Tools', '工具'))}: ${fmtTok(g.numTokens)}</span>`).join('')}
              ${conv.compactions > 0 ? `<span style="color:#f59e0b;font-weight:700;">压缩 ${conv.compactions}次</span>` : ''}
            </div>
          ` : ''}
        </div>

        <div class="agt-card-sec">
          <div class="agt-card-sec-title">
            <span>📊 本对话已使用 Token</span>
            <span class="agt-mono">${conv ? `${conv.rounds || 0}轮 ${conv.steps || 0}步${conv.tokPerSec > 0 ? ` · ${conv.tokPerSec} tok/s` : ''}` : '新对话'}</span>
          </div>
          ${conv ? `
            <div class="agt-kv-grid">
              <div class="agt-kv">
                <div class="agt-kv-k">累计总 Token</div>
                <div class="agt-kv-v agt-mono">${fmtTok(conv.totalTokens)} tok</div>
              </div>
              <div class="agt-kv">
                <div class="agt-kv-k">缓存命中率</div>
                <div class="agt-kv-v agt-mono" style="color:#38bdf8;">${hitStr}</div>
              </div>
            </div>
            <div class="agt-sub-breakdown agt-mono">
              <span>新输入 ${fmtTok(conv.inputTokens)}</span>
              <span>· 缓存读 ${fmtTok(conv.cacheReadTokens)}</span>
              <span>· 输出 ${fmtTok(conv.outputTokens)}</span>
            </div>
          ` : '<div style="font-size:11px;opacity:.65;">开始对话后实时统计 Token 用量</div>'}
        </div>

        <div class="agt-card-sec">
          <div class="agt-card-sec-title">
            <span>⚡ 模型剩余额度</span>
            <span style="font-size:10px;opacity:.65;">已被戳 ${hud.prefs.patCount || 0} 次</span>
          </div>
          ${quotaHtml}
        </div>

        <div class="agt-card-actions">
          <button type="button" class="agt-btn agt-btn-primary" data-agt-pet="open-observer">🔍 上下文观察窗</button>
          <button type="button" class="agt-btn" data-agt-pet="refresh">🔄 刷新</button>
          <button type="button" class="agt-btn" data-agt-pet="open-settings">⚙️ 挂件设置</button>
        </div>
      `;

      if (panel.__agtCardHtml !== html || panel.getAttribute('data-mode') !== 'card') {
        const prevTop = panel.scrollTop || 0;
        panel.setAttribute('data-mode', 'card');
        panel.__agtCardHtml = html;
        panel.innerHTML = html;
        panel.scrollTop = prevTop;
      }
    }

    function renderSettingsPanel() {
      const root = document.getElementById(IDS.petRoot);
      if (!root || hud.panelMode !== 'settings') return;
      const panel = root.querySelector('.agt-panel');
      if (!panel) return;

      const pluginVer = hud.pluginVersion || '0.7.1+1126';
      const curSize = hud.prefs.size || 112;
      const curBubbleScale = Math.max(0.65, Math.min(1.6, Number(hud.prefs.bubbleScale) || 1));
      const curBubblePct = Math.round(curBubbleScale * 100);
      const curOpacity = Math.round((hud.prefs.opacity ?? 1) * 100);
      const curIdleSec = Math.max(3, Math.min(60, Number(hud.prefs.idleRotateSec) || 10));
      const curThinkSec = Math.max(1, Math.min(30, Number(hud.prefs.thinkRotateSec) || 4));
      const curVol = Math.round((hud.prefs.volume ?? 0.78) * 100);
      const curSet = hud.prefs.soundSet || 'boing';
      const a = hud.prefs.anchor || { hAnchor: 'right', vAnchor: 'bottom' };
      const curCorner = `${a.vAnchor}-${a.hAnchor}`;
      const customLabel = hud.customAudio && hud.customAudio.name
        ? hud.customAudio.name
        : (hud.prefs.customAudioPath ? hud.prefs.customAudioPath.split(/[\\/]/).pop() : '未选择');

      panel.setAttribute('data-mode', 'settings');
      panel.__agtCardHtml = '';
      panel.innerHTML = `
        <div class="agt-card-head">
          <div style="display:flex;align-items:center;gap:6px;">
            <button type="button" class="agt-chip" data-agt-pet="back-card" title="返回信息卡片">← 返回</button>
            <span class="agt-card-title">✦ 挂件设置</span>
          </div>
          <button type="button" class="agt-chip" data-agt-pet="close-panel" title="关闭">×</button>
        </div>

        <div class="agt-set-row" style="border-top:0;padding-top:4px;">
          <div class="agt-set-label" style="margin-bottom:0;">
            <span>🏷️ 当前版本</span>
            <span class="agt-mono" data-agt-val="version" style="opacity:.88;">${esc(pluginVer)}</span>
          </div>
        </div>

        <div class="agt-set-row">
          <div class="agt-set-label"><span>📏 挂件大小</span><span class="agt-mono" data-agt-val="size">${curSize}px</span></div>
          <input type="range" class="agt-range" min="64" max="200" step="2" value="${curSize}" data-agt-range="size" />
        </div>

        <div class="agt-set-row">
          <div class="agt-set-label"><span>💭 气泡大小</span><span class="agt-mono" data-agt-val="bubbleScale">${curBubblePct}% (${Math.round(222 * curBubbleScale)}×${Math.round(152 * curBubbleScale)})</span></div>
          <div class="agt-chip-row">
            <button type="button" class="agt-chip" data-agt-bubble-step="-0.1" title="缩小气泡">－</button>
            ${[
              [0.8, '小'],
              [1, '默认'],
              [1.2, '大'],
              [1.45, '超大']
            ].map(([sc, lbl]) => `<button type="button" class="agt-chip ${Math.abs(curBubbleScale - sc) < 0.03 ? 'is-active' : ''}" data-agt-bubble-size="${sc}">${lbl}</button>`).join('')}
            <button type="button" class="agt-chip" data-agt-bubble-step="0.1" title="放大气泡">＋</button>
          </div>
        </div>

        <div class="agt-set-row">
          <div class="agt-set-label"><span>👁 透明度</span><span class="agt-mono" data-agt-val="opacity">${curOpacity}%</span></div>
          <input type="range" class="agt-range" min="35" max="100" step="5" value="${curOpacity}" data-agt-range="opacity" />
        </div>

        <div class="agt-set-row">
          <div class="agt-set-label"><span>🔄 待机轮换周期</span><span class="agt-mono" data-agt-val="idleRotateSec">${curIdleSec}s</span></div>
          <input type="range" class="agt-range" min="3" max="60" step="1" value="${curIdleSec}" data-agt-range="idleRotateSec" />
          <div class="agt-set-label" style="margin-top:6px;"><span>⚡ 思考轮换周期</span><span class="agt-mono" data-agt-val="thinkRotateSec">${curThinkSec}s</span></div>
          <input type="range" class="agt-range" min="1" max="30" step="1" value="${curThinkSec}" data-agt-range="thinkRotateSec" />
        </div>

        <div class="agt-set-row">
          <div class="agt-set-label">
            <span>🔊 戳一下声音</span>
            <button type="button" class="agt-chip ${hud.prefs.soundEnabled ? 'is-active' : ''}" data-agt-pet="toggle-sound">${hud.prefs.soundEnabled ? '已开启' : '已静音'}</button>
          </div>
          <div class="agt-chip-row" style="margin-bottom:6px;">
            ${[
              ['boing', 'Q弹叮咚'],
              ['nya', '软萌喵呜'],
              ['duck', '小黄鸭'],
              ['custom', '自定义']
            ].map(([id, lbl]) => `<button type="button" class="agt-chip ${curSet === id ? 'is-active' : ''}" data-agt-soundset="${id}">${lbl}</button>`).join('')}
          </div>
          <div class="agt-set-label"><span style="font-size:10.5px;opacity:.8;">音量</span><span class="agt-mono" data-agt-val="volume">${curVol}%</span></div>
          <input type="range" class="agt-range" min="0" max="100" step="5" value="${curVol}" data-agt-range="volume" />
          <div class="agt-card-actions" style="margin-top:6px;">
            <button type="button" class="agt-btn" data-agt-pet="test-sound">▶ 试听</button>
            <button type="button" class="agt-btn" data-agt-pet="pick-audio">🎵 选本地音频</button>
          </div>
          ${curSet === 'custom' ? `<div style="font-size:10px;opacity:.75;margin-top:4px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">当前自定义: ${esc(customLabel)}</div>` : ''}
        </div>

        <div class="agt-set-row">
          <div class="agt-set-label">
            <span>📊 输入框下方统计栏</span>
            <button type="button" class="agt-chip ${hud.prefs.showStatsBar !== false ? 'is-active' : ''}" data-agt-pet="toggle-statsbar">${hud.prefs.showStatsBar !== false ? '显示中' : '已隐藏'}</button>
          </div>
          <div class="agt-set-label" style="margin-top:4px;">
            <span>💬 对话完成额度报告</span>
            <button type="button" class="agt-chip ${hud.prefs.turnCostBubble !== false ? 'is-active' : ''}" data-agt-pet="toggle-turn-bubble">${hud.prefs.turnCostBubble !== false ? '已开启' : '已关闭'}</button>
          </div>
          <div class="agt-set-label" style="margin-top:4px;">
            <span>🔔 思考完提示音</span>
            <button type="button" class="agt-chip ${hud.prefs.completionSound ? 'is-active' : ''}" data-agt-pet="toggle-done-sound">${hud.prefs.completionSound ? '已开启' : '已关闭'}</button>
          </div>
        </div>

        <div class="agt-set-row">
          <div class="agt-set-label"><span>📍 贴边停靠角落 (支持直接拖拽)</span></div>
          <div class="agt-chip-row">
            ${[
              ['bottom-right', '右下角'],
              ['bottom-left', '左下角'],
              ['top-right', '右上角'],
              ['top-left', '左上角']
            ].map(([k, lbl]) => `<button type="button" class="agt-chip ${curCorner === k ? 'is-active' : ''}" data-agt-corner="${k}">${lbl}</button>`).join('')}
          </div>
        </div>
      `;
    }

    function updatePetWidget() {
      const root = document.getElementById(IDS.petRoot);
      if (!root) return;
      syncThinkingTransition();
      updatePetPoseDom();
      if (hud.bubbleStage > 0) {
        renderThoughtBubbleContent(false);
      }
      if (hud.panelMode === 'card') {
        renderTelemetryCard();
      }
    }

    function mountPetWidget() {
      if (hud.prefs.enabled === false) {
        clearPoseRotationTimer();
        const old = document.getElementById(IDS.petRoot);
        if (old) old.remove();
        return;
      }
      if (document.getElementById(IDS.petRoot) || !document.body) return;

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
              <ellipse cx="111" cy="57" rx="102" ry="50" fill="#ffffff" fill-opacity="0.96" stroke="#293978" stroke-width="4" />
              <ellipse cx="150" cy="116" rx="11" ry="7.5" fill="#ffffff" fill-opacity="0.96" stroke="#293978" stroke-width="3.2" />
              <ellipse cx="168" cy="134" rx="7" ry="5" fill="#ffffff" fill-opacity="0.96" stroke="#293978" stroke-width="3" />
            </svg>
            <div class="agt-thought-hit"></div>
          </div>

          <div class="agt-panel"></div>

          <div class="agt-avatar-btn" role="button" aria-label="Gemini-tan 挂件" title="">
            <div class="agt-avatar-flip">
              <div class="agt-avatar-anim">
                ${framesHtml}
              </div>
            </div>
          </div>
        </div>
      `;

      document.body.appendChild(root);
      applyPetPositionFromAnchor();

      const avatarBtn = root.querySelector('.agt-avatar-btn');
      const thoughtHit = root.querySelector('.agt-thought-hit');

      // Right-click on character toggles Image 4 telemetry card (with standalone Settings button)
      avatarBtn.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (hud.panelMode) {
          hud.panelMode = '';
        } else {
          hud.panelMode = 'card';
          refreshTelemetry(true);
        }
        syncPanelVisibility();
      });

      // Bubble left-click: Stage 1 -> Stage 2 (dialogue) -> Close
      if (thoughtHit) {
        thoughtHit.addEventListener('click', (e) => {
          handleBubbleLeftClick(e);
        });
      }

      // Pointer drag + quarter-edge snap (flush 0px!) + Q-elastic press/poke
      let drag = null;

      avatarBtn.addEventListener('focus', () => {
        try { avatarBtn.blur(); } catch {}
      });

      avatarBtn.addEventListener('pointerdown', (e) => {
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
          t: Date.now()
        };
        avatarBtn.classList.add('is-pressed');
        try { avatarBtn.setPointerCapture(e.pointerId); } catch {}
        playPressSound();
      });

      avatarBtn.addEventListener('pointermove', (e) => {
        if (!drag || e.pointerId !== drag.id) return;
        const dx = e.clientX - drag.sx;
        const dy = e.clientY - drag.sy;
        if (!drag.moved && dx * dx + dy * dy >= 16) {
          drag.moved = true;
          avatarBtn.classList.remove('is-pressed');
          root.classList.add('is-dragging');
        }
        if (!drag.moved) return;
        setPetLeftTop(drag.ox + dx, drag.oy + dy);
      });

      function finishDragOrPoke(e, canceled) {
        if (!drag || e.pointerId !== drag.id) return;
        const curDrag = drag;
        drag = null;
        avatarBtn.classList.remove('is-pressed');
        root.classList.remove('is-dragging');
        try { avatarBtn.releasePointerCapture(e.pointerId); } catch {}
        if (canceled) return;

        if (!curDrag.moved && Date.now() - curDrag.t < 750) {
          handleCharacterLeftClick(e);
          return;
        }

        // Quarter-region edge snap flush to viewport border (0px on left/right/bottom)
        const vw = Math.max(200, window.innerWidth || 1280);
        const vh = Math.max(200, window.innerHeight || 800);
        const sz = hud.prefs.size || 112;
        const r = root.getBoundingClientRect();
        const cx = r.left + sz / 2;
        const cy = r.top + sz / 2;

        let targetL = r.left;
        let targetT = r.top;
        if (cx < vw * 0.25) targetL = 0;
        else if (cx > vw * 0.75) targetL = vw - sz;

        if (cy < vh * 0.25) targetT = 36;
        else if (cy > vh * 0.75) targetT = vh - sz;

        const finalPos = setPetLeftTop(targetL, targetT) || { left: targetL, top: targetT };
        const newAnchor = computeAnchorFromRect(finalPos.left, finalPos.top, sz);
        savePrefsPatch({ anchor: newAnchor });
      }

      avatarBtn.addEventListener('pointerup', (e) => finishDragOrPoke(e, false));
      avatarBtn.addEventListener('pointercancel', (e) => finishDragOrPoke(e, true));

      // Click handlers inside right-click card & settings panel
      root.addEventListener('click', (e) => {
        const actEl = e.target && e.target.closest ? e.target.closest('[data-agt-pet]') : null;
        if (actEl) {
          e.stopPropagation();
          const act = actEl.getAttribute('data-agt-pet');
          if (act === 'close-panel') {
            hud.panelMode = '';
            syncPanelVisibility();
          } else if (act === 'open-settings') {
            hud.panelMode = 'settings';
            syncPanelVisibility();
          } else if (act === 'back-card') {
            hud.panelMode = 'card';
            syncPanelVisibility();
          } else if (act === 'open-observer') {
            hud.panelMode = '';
            syncPanelVisibility();
            openObserverModal();
          } else if (act === 'refresh') {
            refreshTelemetry(true);
          } else if (act === 'toggle-sound') {
            const next = !hud.prefs.soundEnabled;
            savePrefsPatch({ soundEnabled: next });
            if (next) warmActiveSounds();
            else suspendAudioNow();
            renderSettingsPanel();
          } else if (act === 'test-sound') {
            if (!hud.prefs.soundEnabled) savePrefsPatch({ soundEnabled: true });
            warmActiveSounds();
            playPokeReleaseSound(false);
          } else if (act === 'pick-audio') {
            ipcRenderer.invoke('geminitan-hud:pick-audio').then((res) => {
              if (res && res.ok) {
                if (res.prefs) hud.prefs = { ...hud.prefs, ...res.prefs };
                if (res.customAudio) {
                  hud.customAudio = res.customAudio;
                  delete decodedAudio.custom;
                  delete decodingAudio.custom;
                  warmActiveSounds();
                  playPokeReleaseSound(false);
                }
                renderSettingsPanel();
              }
            }).catch(() => {});
          } else if (act === 'toggle-statsbar') {
            savePrefsPatch({ showStatsBar: hud.prefs.showStatsBar === false });
            mountStatsBarOnly();
            updateStatsBar();
            renderSettingsPanel();
          } else if (act === 'toggle-turn-bubble') {
            savePrefsPatch({ turnCostBubble: hud.prefs.turnCostBubble === false });
            renderSettingsPanel();
          } else if (act === 'toggle-done-sound') {
            savePrefsPatch({ completionSound: !hud.prefs.completionSound });
            renderSettingsPanel();
          }
          return;
        }

        const bubbleSizeEl = e.target && e.target.closest ? e.target.closest('[data-agt-bubble-size]') : null;
        if (bubbleSizeEl) {
          e.stopPropagation();
          const nextScale = Math.max(0.65, Math.min(1.6, Math.round(Number(bubbleSizeEl.getAttribute('data-agt-bubble-size')) * 100) / 100));
          savePrefsPatch({ bubbleScale: nextScale });
          renderSettingsPanel();
          return;
        }

        const bubbleStepEl = e.target && e.target.closest ? e.target.closest('[data-agt-bubble-step]') : null;
        if (bubbleStepEl) {
          e.stopPropagation();
          const cur = Math.max(0.65, Math.min(1.6, Number(hud.prefs.bubbleScale) || 1));
          const delta = Number(bubbleStepEl.getAttribute('data-agt-bubble-step')) || 0;
          const nextScale = Math.max(0.65, Math.min(1.6, Math.round((cur + delta) * 100) / 100));
          savePrefsPatch({ bubbleScale: nextScale });
          renderSettingsPanel();
          return;
        }

        const setEl = e.target && e.target.closest ? e.target.closest('[data-agt-soundset]') : null;
        if (setEl) {
          e.stopPropagation();
          const set = setEl.getAttribute('data-agt-soundset');
          savePrefsPatch({ soundSet: set, soundEnabled: true });
          warmActiveSounds();
          playPokeReleaseSound(false);
          renderSettingsPanel();
          return;
        }

        const cornerEl = e.target && e.target.closest ? e.target.closest('[data-agt-corner]') : null;
        if (cornerEl) {
          e.stopPropagation();
          const key = cornerEl.getAttribute('data-agt-corner');
          const [vAnchor, hAnchor] = key.split('-');
          const anchor = {
            v: 2,
            hAnchor: hAnchor === 'left' ? 'left' : 'right',
            hDist: 0,
            vAnchor: vAnchor === 'top' ? 'top' : 'bottom',
            vDist: vAnchor === 'top' ? 36 : 0
          };
          savePrefsPatch({ anchor });
          renderSettingsPanel();
        }
      });

      // Live slider input without CSS transition jitter
      root.addEventListener('input', (e) => {
        const range = e.target && e.target.closest ? e.target.closest('[data-agt-range]') : null;
        if (!range) return;
        const kind = range.getAttribute('data-agt-range');
        const val = Number(range.value);
        if (kind === 'size') {
          root.classList.add('is-resizing');
          hud.prefs.size = val;
          const lbl = root.querySelector('[data-agt-val="size"]');
          if (lbl) lbl.textContent = `${val}px`;
          applyPetPositionFromAnchor();
        } else if (kind === 'opacity') {
          hud.prefs.opacity = Math.round(val) / 100;
          const lbl = root.querySelector('[data-agt-val="opacity"]');
          if (lbl) lbl.textContent = `${val}%`;
          applyPetPositionFromAnchor();
        } else if (kind === 'idleRotateSec') {
          hud.prefs.idleRotateSec = Math.round(val);
          const lbl = root.querySelector('[data-agt-val="idleRotateSec"]');
          if (lbl) lbl.textContent = `${Math.round(val)}s`;
        } else if (kind === 'thinkRotateSec') {
          hud.prefs.thinkRotateSec = Math.round(val);
          const lbl = root.querySelector('[data-agt-val="thinkRotateSec"]');
          if (lbl) lbl.textContent = `${Math.round(val)}s`;
        } else if (kind === 'volume') {
          hud.prefs.volume = Math.round(val) / 100;
          const lbl = root.querySelector('[data-agt-val="volume"]');
          if (lbl) lbl.textContent = `${val}%`;
        }
      });

      root.addEventListener('change', (e) => {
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
          savePrefsPatch({ idleRotateSec: Math.round(val) });
          schedulePoseRotation();
        } else if (kind === 'thinkRotateSec') {
          savePrefsPatch({ thinkRotateSec: Math.round(val) });
          schedulePoseRotation();
        } else if (kind === 'volume') {
          savePrefsPatch({ volume: Math.round(val) / 100 });
        }
      });

      updatePetWidget();
      schedulePoseRotation();
    }

    // ---- Component B: In-Window Context HUD Modal ----
    function ensureObserverModal() {
      let modal = document.getElementById(IDS.modal);
      if (modal || !document.body) return modal;
      modal = document.createElement('div');
      modal.id = IDS.modal;
      modal.innerHTML = `
        <div class="agt-modal-card">
          <div class="agt-modal-head">
            <div style="display:flex;align-items:center;gap:10px;min-width:0;flex:1;">
              <span style="font-size:15px;font-weight:800;white-space:nowrap;">✦ Gemini-tan 上下文观察窗</span>
              <select id="agt-conv-select" style="max-width:300px;padding:4px 8px;border-radius:8px;border:1px solid rgba(148,163,184,.35);background:transparent;color:inherit;font-size:12px;"></select>
            </div>
            <button type="button" class="agt-chip" data-agt-close-modal="1" style="font-size:14px;padding:4px 10px;">关闭 ×</button>
          </div>
          <div class="agt-modal-body" id="agt-modal-body"></div>
        </div>
      `;
      modal.addEventListener('click', (e) => {
        if (e.target === modal || e.target.closest('[data-agt-close-modal]')) {
          closeObserverModal();
        }
      });
      modal.addEventListener('change', (e) => {
        const sel = e.target.closest('#agt-conv-select');
        if (sel) {
          hud.modalConvId = sel.value || '';
          if (hud.modalConvId) {
            loadObserverBreakdown(hud.modalConvId);
          } else {
            hud.modalBreakdown = null;
            renderObserverModal();
          }
        }
      });
      document.body.appendChild(modal);
      return modal;
    }

    async function loadObserverBreakdown(convId) {
      if (!convId) {
        hud.modalBreakdown = null;
        renderObserverModal();
        return;
      }
      hud.modalBreakdown = null;
      renderObserverModal();
      try {
        const bd = await ipcRenderer.invoke('geminitan-hud:get-breakdown', convId);
        if (hud.modalConvId === convId) {
          hud.modalBreakdown = bd;
        }
      } catch {}
      renderObserverModal();
    }

    async function openObserverModal() {
      const modal = ensureObserverModal();
      if (!modal) return;
      syncActiveConversation();
      hud.modalOpen = true;
      modal.classList.add('is-open');
      const activeId = detectActiveConvId();
      hud.modalConvId = activeId;
      hud.modalBreakdown = null;
      renderObserverModal();
      try {
        const [list] = await Promise.all([
          ipcRenderer.invoke('geminitan-hud:list-conversations').catch(() => []),
          refreshTelemetry(true)
        ]);
        hud.modalConvList = Array.isArray(list) ? list : [];
      } catch {}
      const latestId = detectActiveConvId();
      if (!hud.modalConvId || hud.modalConvId === latestId) {
        hud.modalConvId = latestId;
      }
      if (hud.modalConvId) {
        await loadObserverBreakdown(hud.modalConvId);
      } else {
        renderObserverModal();
      }
    }

    function closeObserverModal() {
      hud.modalOpen = false;
      const modal = document.getElementById(IDS.modal);
      if (modal) modal.classList.remove('is-open');
    }

    function renderObserverModal() {
      const modal = document.getElementById(IDS.modal);
      if (!modal || !hud.modalOpen) return;
      const stateConv = hud.state && hud.state.conv;
      const modalConv = (stateConv && hud.modalConvId && String(stateConv.id || '').toLowerCase() === String(hud.modalConvId).toLowerCase())
        ? stateConv
        : null;
      const bd = (hud.modalBreakdown && (!hud.modalConvId || !hud.modalBreakdown.id || String(hud.modalBreakdown.id).toLowerCase() === String(hud.modalConvId).toLowerCase()))
        ? hud.modalBreakdown
        : null;
      const quota = hud.state && hud.state.quota;
      const groups = (quota && Array.isArray(quota.groups)) ? quota.groups : [];

      const curTok = (bd && bd.currentTokens) || (modalConv && modalConv.contextTokens) || 0;
      const maxTok = (bd && bd.observedCeiling) || (modalConv && modalConv.contextMaxTokens) || 0;
      const pct = maxTok > 0 ? Math.min(100, Math.round((curTok / maxTok) * 1000) / 10) : 0;
      const srvGroups = (bd && bd.serverTokenBreakdown && bd.serverTokenBreakdown.groups) || (modalConv && modalConv.tokenBreakdown && modalConv.tokenBreakdown.groups) || [];
      const cats = (bd && Array.isArray(bd.categories)) ? bd.categories : [];
      const skills = (bd && Array.isArray(bd.activeSkills)) ? bd.activeSkills : [];
      const heavy = (bd && Array.isArray(bd.heaviestSteps)) ? bd.heaviestSteps : [];
      const topFiles = (bd && Array.isArray(bd.topFiles)) ? bd.topFiles : [];
      const hasExactMatch = Boolean(hud.modalConvId && hud.modalConvList.some((c) => c.id === hud.modalConvId));
      const convOptsList = [];
      if (!hud.modalConvId) {
        convOptsList.push(`<option value="" selected>当前新对话 (暂无会话记录)</option>`);
      } else if (!hasExactMatch) {
        convOptsList.push(`<option value="${esc(hud.modalConvId)}" selected>${esc((modalConv && modalConv.title) || '当前对话 (' + hud.modalConvId.slice(0, 8) + ')')}</option>`);
      }
      for (const c of hud.modalConvList) {
        convOptsList.push(`<option value="${esc(c.id)}" ${c.id === hud.modalConvId ? 'selected' : ''}>${esc(c.title)} (${c.rounds}轮 ${c.steps}步${c.contextPct !== null ? ' · ' + c.contextPct + '%' : ''})</option>`);
      }
      const convOpts = convOptsList.join('');

      const selEl = modal.querySelector('#agt-conv-select');
      const bodyEl = modal.querySelector('.agt-modal-body');
      if (selEl) {
        if (selEl.__agtOptsHtml !== convOpts) {
          selEl.__agtOptsHtml = convOpts;
          selEl.innerHTML = convOpts;
        }
        if (selEl.value !== (hud.modalConvId || '')) {
          selEl.value = hud.modalConvId || '';
        }
      }

      const rawHit = (bd && bd.cacheHitPct !== undefined) ? bd.cacheHitPct : (modalConv ? modalConv.cacheHitPct : null);
      const hitText = rawHit !== null && rawHit !== undefined ? `${rawHit}%` : '—';

      const bodyHtml = `
        <div class="agt-stat-cards">
          <div class="agt-box">
            <div class="agt-kv-k">轮次 / 步数</div>
            <div class="agt-kv-v agt-mono" style="font-size:15px;">${(bd && bd.rounds) ?? (modalConv && modalConv.rounds) ?? 0} 轮 ${(bd && bd.steps) ?? (modalConv && modalConv.steps) ?? 0} 步</div>
          </div>
          <div class="agt-box">
            <div class="agt-kv-k">上下文占用</div>
            <div class="agt-kv-v agt-mono" style="font-size:15px;color:${pctColor(pct, false)};">${fmtTok(curTok)} / ${maxTok ? fmtTok(maxTok) : '?'} (${pct}%)</div>
          </div>
          <div class="agt-box">
            <div class="agt-kv-k">精准缓存命中率</div>
            <div class="agt-kv-v agt-mono" style="font-size:15px;color:#38bdf8;">${hitText}</div>
          </div>
          <div class="agt-box">
            <div class="agt-kv-k">实时生成速度</div>
            <div class="agt-kv-v agt-mono" style="font-size:15px;">${((bd && bd.tokPerSec) || (modalConv && modalConv.tokPerSec) || 0)} tok/s</div>
          </div>
        </div>

        ${srvGroups.length > 0 ? `
          <div class="agt-box">
            <div class="agt-box-title"><span>🧠 服务端上下文精准构成 (Language Server)</span><span class="agt-mono">${fmtTok(curTok)} tok</span></div>
            ${srvGroups.map((g) => {
              const gp = curTok > 0 ? Math.min(100, Math.round((g.numTokens / curTok) * 1000) / 10) : 0;
              return `
                <div class="agt-bar-row">
                  <div class="agt-bar-meta"><span>${esc(g.name)}</span><span class="agt-mono">${fmtTok(g.numTokens)} tok (${gp}%)</span></div>
                  <div class="agt-bar-track"><div class="agt-bar-fill" style="width:${Math.max(2, gp)}%;background:#8b5cf6;"></div></div>
                </div>`;
            }).join('')}
          </div>
        ` : ''}

        ${groups.length > 0 ? `
          <div class="agt-box">
            <div class="agt-box-title"><span>⚡ 模型额度与重置时间</span><span style="font-size:11px;opacity:.75;">${esc((modalConv && modalConv.modelLabel) || '')}</span></div>
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px;">
              ${groups.map((g) => `
                <div style="padding:8px;border-radius:8px;background:rgba(148,163,184,.08);">
                  <div style="font-size:11.5px;font-weight:700;margin-bottom:5px;">${esc(g.label)}</div>
                  ${(g.buckets || []).map((b) => {
                    const rem = b.remainingPct ?? 0;
                    const col = pctColor(rem, true);
                    return `
                      <div class="agt-bar-row">
                        <div class="agt-bar-meta"><span>${esc(b.windowLabel)}</span><span class="agt-mono" style="color:${col};">${rem}%</span></div>
                        <div class="agt-bar-track"><div class="agt-bar-fill" style="width:${Math.max(2, rem)}%;background:${col};"></div></div>
                        <div style="font-size:9.5px;opacity:.6;text-align:right;">${esc(fmtResetCountdown(b.resetMs || b.resetAtIso || b.resetAtMs))}</div>
                      </div>`;
                  }).join('')}
                </div>
              `).join('')}
            </div>
          </div>
        ` : ''}

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:10px;">
          <div class="agt-box">
            <div class="agt-box-title"><span>🛠 活跃窗口工具消耗</span></div>
            ${cats.length > 0 ? cats.map((c) => `
              <div class="agt-row-line">
                <span>${esc(c.label)} (${c.count})</span>
                <span class="agt-mono" style="opacity:.85;">~${fmtTok(c.estTokens)} tok</span>
              </div>
            `).join('') : '<div style="font-size:11.5px;opacity:.6;">等待 sidecar 详细拆解或暂无工具调用</div>'}
          </div>

          <div class="agt-box">
            <div class="agt-box-title"><span>📚 已加载技能与压缩状态</span><span>压缩 ${(bd && bd.compactCount) ?? (modalConv && modalConv.compactions) ?? 0} 次</span></div>
            ${skills.length > 0 ? skills.map((s) => `
              <div class="agt-row-line"><span>${esc(s.name)}</span><span class="agt-mono">~${fmtTok(s.estTokens)} tok</span></div>
            `).join('') : '<div style="font-size:11.5px;opacity:.6;">当前窗口未额外加载 SKILL.md</div>'}
          </div>
        </div>

        ${heavy.length > 0 ? `
          <div class="agt-box">
            <div class="agt-box-title"><span>🏋 最重步骤 Top 5</span></div>
            ${heavy.map((s, i) => `
              <div class="agt-row-line">
                <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">#${i + 1} [${esc(s.tool)}] ${esc(s.target)}</span>
                <span class="agt-mono" style="flex-shrink:0;">~${fmtTok(s.estTokens)} tok</span>
              </div>
            `).join('')}
          </div>
        ` : ''}

        ${topFiles.length > 0 ? `
          <div class="agt-box">
            <div class="agt-box-title"><span>📄 高频读写文件</span></div>
            ${topFiles.map((f) => `
              <div class="agt-row-line">
                <span class="agt-mono" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(f.label)} (读${f.readCount}/写${f.editCount})</span>
                <span class="agt-mono" style="flex-shrink:0;">~${fmtTok(f.estTokens)} tok</span>
              </div>
            `).join('')}
          </div>
        ` : ''}

        <div style="font-size:11px;opacity:.68;display:flex;justify-content:space-between;align-items:center;">
          <span>提示：也可在右上角扩展 / Sidecar 面板打开完整「AGY Gemini-tan HUD」侧栏（按 Esc 关闭本窗口）。</span>
          <span class="agt-mono">总输入 ${fmtTok((bd && bd.totalInputTokens) ?? (modalConv && modalConv.inputTokens) ?? 0)} · 缓存 ${fmtTok((bd && bd.totalCacheReadTokens) ?? (modalConv && modalConv.cacheReadTokens) ?? 0)} · 输出 ${fmtTok((bd && bd.totalOutputTokens) ?? (modalConv && modalConv.outputTokens) ?? 0)}</span>
        </div>
      `;

      if (bodyEl && bodyEl.__agtBodyHtml !== bodyHtml) {
        const prevScrollTop = bodyEl.scrollTop || 0;
        bodyEl.__agtBodyHtml = bodyHtml;
        bodyEl.innerHTML = bodyHtml;
        bodyEl.scrollTop = prevScrollTop;
      }
    }

    // ---- Telemetry Loop ----
    let refreshInFlight = false;
    async function refreshTelemetry(force = false) {
      syncActiveConversation();
      if (refreshInFlight && !force) return;
      refreshInFlight = true;
      const reqConvId = detectActiveConvId();
      const reqSeq = hud.refreshSeq;
      try {
        const data = await ipcRenderer.invoke('geminitan-hud:get-state', reqConvId, force);
        if (reqSeq !== hud.refreshSeq || detectActiveConvId() !== reqConvId) {
          return;
        }
        if (data && data.ok) {
          if (reqConvId) {
            if (data.conv && data.conv.id && String(data.conv.id).toLowerCase() !== reqConvId) {
              data.conv = null;
            }
          } else {
            data.conv = null;
          }
          hud.state = data;
          hydrateTurnBaselineIfNeeded();
          ensureStatsBar();
          updatePetWidget();
          if (hud.modalOpen) renderObserverModal();
        }
      } catch {} finally {
        refreshInFlight = false;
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
      const modalEl = document.getElementById(IDS.modal);
      if ((petRoot && petRoot.contains(target)) || (modalEl && modalEl.contains(target))) return false;
      if (target.closest('[data-testid="agent-input-box"]')) return true;
      return Boolean(
        target.closest('textarea, input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([type="range"]), [contenteditable="true"], [role="textbox"]')
      );
    }

    async function bootHud() {
      try {
        const boot = await ipcRenderer.invoke('geminitan-hud:get-boot');
        if (boot && typeof boot.pluginVersion === 'string' && boot.pluginVersion.trim()) {
          hud.pluginVersion = boot.pluginVersion.trim();
        }
        if (boot && boot.prefs) hud.prefs = { ...hud.prefs, ...boot.prefs };
        if (boot && boot.frames) {
          hud.frames = boot.frames;
          preloadFrameImages(hud.frames);
        }
        if (boot && boot.sounds) hud.soundsB64 = boot.sounds;
        if (boot && boot.customAudio) hud.customAudio = boot.customAudio;
      } catch {}

      const startDom = () => {
        if (!document.body) return;
        syncActiveConversation();
        injectStyles();
        ensureStatsBar();
        mountPetWidget();
        refreshTelemetry(true);

        // IME composition tracking + lazy audio unlock
        document.addEventListener('compositionstart', () => {
          hud.composing = true;
          if (hud.doneState || hud.bubbleStage === 3) {
            exitDoneState();
          }
        }, true);
        document.addEventListener('compositionend', () => {
          hud.composing = false;
        }, true);

        const audioUnlock = (ev) => {
          if (hud.composing || (ev && (ev.isComposing === true || ev.keyCode === 229))) return;
          if (!hud.prefs.soundEnabled) return;
          warmActiveSounds();
          document.removeEventListener('pointerdown', audioUnlock, true);
          document.removeEventListener('keydown', audioUnlock, true);
        };
        document.addEventListener('pointerdown', audioUnlock, true);
        document.addEventListener('keydown', audioUnlock, true);

        // 3.a: dismiss done state on genuine user interaction with chat input box
        window.addEventListener('focus', () => {
          hud.lastWindowFocusAt = Date.now();
        });
        document.addEventListener('pointerdown', (e) => {
          if (e.isTrusted !== false && (hud.doneState || hud.bubbleStage === 3) && isChatInputTarget(e.target)) {
            exitDoneState();
          }
        }, true);
        document.addEventListener('focusin', (e) => {
          if ((hud.doneState || hud.bubbleStage === 3) && isChatInputTarget(e.target)) {
            const now = Date.now();
            if (now - hud.lastWindowFocusAt >= 300 && now - hud.doneEnteredAt >= 600) {
              exitDoneState();
            }
          }
        }, true);

        document.addEventListener('visibilitychange', () => {
          if (document.hidden) {
            flushPendingPatSave();
            suspendAudioNow();
            clearPoseRotationTimer();
          } else {
            schedulePoseRotation();
            refreshTelemetry(false);
          }
        });
        window.addEventListener('beforeunload', flushPendingPatSave);

        let rafScheduled = false;
        const obs = new MutationObserver(() => {
          if (rafScheduled) return;
          rafScheduled = true;
          requestAnimationFrame(() => {
            rafScheduled = false;
            syncActiveConversation();
            if (mountStatsBarOnly()) updateStatsBar();
            if (hud.prefs.enabled !== false && !document.getElementById(IDS.petRoot)) {
              mountPetWidget();
            }
            syncThinkingTransition();
            updatePetPoseDom();
          });
        });
        obs.observe(document.body, {
          childList: true,
          subtree: true,
          attributes: true,
          attributeFilter: ['data-cascade-id', 'hidden', 'aria-hidden']
        });

        const scheduleNavSync = () => {
          syncActiveConversation();
          setTimeout(syncActiveConversation, 25);
          setTimeout(syncActiveConversation, 110);
          setTimeout(syncActiveConversation, 260);
        };

        window.addEventListener('popstate', scheduleNavSync);
        window.addEventListener('hashchange', scheduleNavSync);

        let resizeTimer = null;
        window.addEventListener('resize', () => {
          if (resizeTimer) clearTimeout(resizeTimer);
          resizeTimer = setTimeout(() => {
            resizeTimer = null;
            requestAnimationFrame(applyPetPositionFromAnchor);
          }, 90);
        });

        document.addEventListener('click', (e) => {
          const petRoot = document.getElementById(IDS.petRoot);
          const modalEl = document.getElementById(IDS.modal);
          if (hud.panelMode && petRoot && !petRoot.contains(e.target)) {
            hud.panelMode = '';
            syncPanelVisibility();
          }
          if ((petRoot && petRoot.contains(e.target)) || (modalEl && modalEl.contains(e.target))) {
            return;
          }
          if (isWaitingNow() && isConfirmControlTarget(e.target)) {
            hud.waitClearGraceUntil = Date.now() + 2200;
            syncThinkingTransition();
            updatePetPoseDom();
            setTimeout(() => refreshTelemetry(true), 350);
          }
          if (e.target && typeof e.target.closest === 'function') {
            if (e.target.closest('[data-testid="new-conversation-button"], [data-testid="conversation-row-sidebar"], [data-testid="project-group"], a[href="/"], a[href^="/c/"], button')) {
              scheduleNavSync();
            }
          }
        }, true);

        document.addEventListener('keydown', (e) => {
          if (e.key === 'Escape') {
            if (hud.modalOpen) {
              closeObserverModal();
              return;
            }
            if (hud.panelMode) {
              hud.panelMode = '';
              syncPanelVisibility();
              return;
            }
            if (hud.doneState || hud.bubbleStage === 3) {
              exitDoneState();
              return;
            }
            if (hud.bubbleStage > 0) {
              hud.bubbleStage = 0;
              renderThoughtBubbleContent(false);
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
        }, true);

        let pollTick = 0;
        hud.pollTimer = setInterval(() => {
          pollTick += 1;
          const switched = syncActiveConversation();
          if (mountStatsBarOnly()) updateStatsBar();
          syncThinkingTransition();
          updatePetPoseDom();
          if (!switched && pollTick % 6 === 0) {
            const busy = isThinkingNow() || isWaitingNow();
            refreshTelemetry(busy);
          }
        }, 250);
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
