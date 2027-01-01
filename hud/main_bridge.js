// ===== AGY_GEMINITAN_HUD_BEGIN =====
(function () {
  try {
    const electron = require('electron');
    const ipcMain = electron && electron.ipcMain;
    if (!ipcMain || globalThis.__AGY_GEMINITAN_MAIN_BRIDGE__) return;
    globalThis.__AGY_GEMINITAN_MAIN_BRIDGE__ = true;

    const fs = require('fs');
    const os = require('os');
    const path = require('path');
    const http = require('http');
    const https = require('https');

    const CONFIG_DIR = process.env.ANTIGRAVITY_CONFIG_DIR
      ? path.resolve(process.env.ANTIGRAVITY_CONFIG_DIR)
      : path.join(os.homedir(), '.gemini', 'config');
    const APP_DATA_DIR = process.env.ANTIGRAVITY_EXECUTABLE_DATA_DIR
      ? path.resolve(process.env.ANTIGRAVITY_EXECUTABLE_DATA_DIR)
      : path.join(os.homedir(), '.gemini', 'antigravity');
    const PLUGIN_DIR = path.join(CONFIG_DIR, 'plugins', 'agy-geminitan-hud');
    const PLUGIN_MANIFEST_PATH = path.join(PLUGIN_DIR, 'plugin.json');
    const FALLBACK_PLUGIN_VERSION = '0.10.15-rc.1+0102';
    const PREFS_PATH = path.join(PLUGIN_DIR, 'hud_prefs.json');
    const DAEMON_DIR = path.join(APP_DATA_DIR, 'daemon');
    const BRAIN_DIR = path.join(APP_DATA_DIR, 'brain');
    const PROJECTS_DIR = path.join(CONFIG_DIR, 'projects');
    const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const FRAME_KEYS = ['idle', 'think_light', 'think_deep', 'ask', 'poke', 'easter', 'done_light', 'done_deep'];
    const MAX_FRAMES_PER_STATE = 5;
    const FRAME_IMAGE_RE = /\.(webp|png|jpe?g)$/i;

    const DEFAULT_ANCHOR = {
      v: 2,
      hAnchor: 'right',
      hDist: 0,
      vAnchor: 'bottom',
      vDist: 0
    };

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

    const BUBBLE_PALETTE_KEYS = [
      'auto',
      'pure_white',
      'classic',
      'flexoki_std',
      'flexoki_eye',
      'cool_white',
      'night_gray'
    ];

    const DEFAULT_PREFS = {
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
      turnCost5h: [...DEFAULT_TURN_COST_5H],
      turnCostWeek: [...DEFAULT_TURN_COST_WEEK],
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
      anchor: { ...DEFAULT_ANCHOR },
      patCount: 0
    };

    const IMAGE_MIME_MAP = {
      '.png': 'image/png',
      '.webp': 'image/webp',
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg'
    };

    function readJsonSafe(filePath) {
      try {
        if (!fs.existsSync(filePath)) return null;
        return JSON.parse(fs.readFileSync(filePath, 'utf8'));
      } catch {
        return null;
      }
    }

    function normalizeAnchor(raw, prefsVersion) {
      if (!raw || typeof raw !== 'object') return { ...DEFAULT_ANCHOR };
      const hAnchor = raw.hAnchor === 'left' ? 'left' : 'right';
      const vAnchor = raw.vAnchor === 'top' ? 'top' : 'bottom';
      let hDist = Number.isFinite(Number(raw.hDist)) ? Math.max(0, Math.min(4000, Math.round(Number(raw.hDist)))) : DEFAULT_ANCHOR.hDist;
      let vDist = Number.isFinite(Number(raw.vDist)) ? Math.max(0, Math.min(4000, Math.round(Number(raw.vDist)))) : DEFAULT_ANCHOR.vDist;
      // Migrate old v1 default/snapped margin (e.g. 14/16, 26) to flush bottom-right (0, 0)
      if ((!prefsVersion || Number(prefsVersion) < 2) && hAnchor === 'right' && vAnchor === 'bottom' && hDist <= 24 && vDist <= 32) {
        hDist = 0;
        vDist = 0;
      }
      return { v: 2, hAnchor, hDist, vAnchor, vDist };
    }

    const EMOJI_CHAR_RE = /\p{Extended_Pictographic}/u;
    const MONTH_MAX_DAYS = [0, 31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

    function clipUserNameFullWidth(raw, maxUnits = 3.0) {
      if (typeof raw !== 'string') return '';
      const clean = raw.replace(/[\r\n\t]+/g, ' ').trim();
      if (!clean) return '';
      let used = 0;
      let out = '';
      for (const ch of Array.from(clean)) {
        const cp = ch.codePointAt(0) || 0;
        if (cp < 0x20 || cp === 0x7F) continue;
        const w = (cp <= 0x7E || (cp >= 0xFF61 && cp <= 0xFF9F))
          ? 0.5
          : (EMOJI_CHAR_RE.test(ch) ? 1.2 : 1.0);
        if (used + w > maxUnits + 1e-9) break;
        used += w;
        out += ch;
      }
      return out.trim();
    }

    function normalizeUserBirthday(raw) {
      if (typeof raw !== 'string') return '';
      const m = raw.trim().match(/^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/);
      if (!m) return '';
      const month = Number(m[1]);
      const day = Number(m[2]);
      return day >= 1 && day <= MONTH_MAX_DAYS[month] ? `${m[1]}-${m[2]}` : '';
    }

    function normalizePrefs(raw) {
      const src = raw && typeof raw === 'object' ? raw : {};
      const rawVer = src.prefsVersion;
      const sz = Number(src.size);
      const bs = Number(src.bubbleScale);
      const op = Number(src.opacity);
      const hasIdleSec = src.idleRotateSec !== undefined && src.idleRotateSec !== null && src.idleRotateSec !== '' && typeof src.idleRotateSec !== 'boolean';
      const idleSec = hasIdleSec ? Number(src.idleRotateSec) : NaN;
      const hasThinkSec = src.thinkRotateSec !== undefined && src.thinkRotateSec !== null && src.thinkRotateSec !== '' && typeof src.thinkRotateSec !== 'boolean';
      const thinkSec = hasThinkSec ? Number(src.thinkRotateSec) : NaN;
      const hasVol = src.volume !== undefined && src.volume !== null && src.volume !== '' && typeof src.volume !== 'boolean';
      const vol = hasVol ? Number(src.volume) : NaN;
      const pats = Number(src.patCount);
      const fullCostRange = src.turnCostFullRange === true;
      return {
        prefsVersion: 2,
        enabled: src.enabled !== false,
        minimized: src.minimized === true,
        showStatsBar: src.showStatsBar !== false,
        size: Number.isFinite(sz) ? Math.max(64, Math.min(200, Math.round(sz))) : DEFAULT_PREFS.size,
        bubbleScale: Number.isFinite(bs) ? Math.max(0.65, Math.min(1.6, Math.round(bs * 100) / 100)) : 1,
        bubbleFlipHint: src.bubbleFlipHint !== false,
        bubblePalette: BUBBLE_PALETTE_KEYS.includes(src.bubblePalette) ? src.bubblePalette : 'auto',
        bgStarEnabled: src.bgStarEnabled !== false,
        bgStarSize: ['sm', 'md', 'lg', 'xl'].includes(src.bgStarSize) ? src.bgStarSize : DEFAULT_PREFS.bgStarSize,
        opacity: Number.isFinite(op) ? Math.max(0.35, Math.min(1, Math.round(op * 100) / 100)) : 1,
        idleRotateSec: !Number.isFinite(idleSec)
          ? DEFAULT_PREFS.idleRotateSec
          : (idleSec <= 0 ? 0 : ([180, 300, 600].includes(Math.round(idleSec)) ? Math.round(idleSec) : Math.max(5, Math.min(60, Math.round(idleSec))))),
        thinkRotateSec: !Number.isFinite(thinkSec)
          ? DEFAULT_PREFS.thinkRotateSec
          : (thinkSec <= 0 ? 0 : Math.max(5, Math.min(30, Math.round(thinkSec)))),
        idleBubbleAutoPop: src.idleBubbleAutoPop !== false,
        idleBubbleAlwaysAutoPop: src.idleBubbleAlwaysAutoPop === true,
        bubblePaceShow: src.bubblePaceShow === true,
        bubblePace5h: src.bubblePace5h !== false,
        bubblePaceWeek: src.bubblePaceWeek !== false,
        weekPaceMode: ['sensitive', 'balanced', 'workday'].includes(src.weekPaceMode) ? src.weekPaceMode : 'balanced',
        soundMaster: src.soundMaster !== false,
        volume: Number.isFinite(vol) ? Math.max(0, Math.min(1, Math.round(vol * 100) / 100)) : DEFAULT_PREFS.volume,
        soundInteract: src.soundInteract !== false,
        soundStart: src.soundStart !== false,
        soundFgDone: src.soundFgDone !== false,
        soundFgAsk: src.soundFgAsk !== false,
        soundFgError: src.soundFgError !== false,
        soundBgDone: src.soundBgDone !== false,
        soundBgInterrupt: src.soundBgInterrupt !== false,
        soundBgError: src.soundBgError !== false,
        bgPushEnabled: src.bgPushEnabled !== false,
        turnCostBubble: src.turnCostBubble !== false,
        turnCostColor: src.turnCostColor !== false,
        turnCostFullRange: fullCostRange,
        turnCost5h: normalizeTurnCostPair(src.turnCost5h, DEFAULT_TURN_COST_5H, fullCostRange),
        turnCostWeek: normalizeTurnCostPair(src.turnCostWeek, DEFAULT_TURN_COST_WEEK, fullCostRange),
        thinkingBubble: src.thinkingBubble !== false,
        thinkingBubbleAutoPop: src.thinkingBubbleAutoPop !== false,
        contextPollMs: Number(src.contextPollMs) === 1000 ? 1000 : 400,
        turnQuotaMode: ['off', 'cache', 'standard'].includes(src.turnQuotaMode) ? src.turnQuotaMode : 'standard',
        thinkingQuotaMode: ['off', 'cache', 'force'].includes(src.thinkingQuotaMode) ? src.thinkingQuotaMode : 'off',
        cloudQuotaDetect: src.cloudQuotaDetect !== false,
        cloudQuotaStar: src.cloudQuotaStar !== false,
        cloudQuotaReset: src.cloudQuotaReset !== false,
        cloudQuotaPokeClear: src.cloudQuotaPokeClear !== false,
        debugRpcAudit: src.debugRpcAudit !== false,
        autoAvoidRightSidebar: src.autoAvoidRightSidebar === true,
        scheduleMode: ['workday', 'work', 'chill'].includes(src.scheduleMode) ? src.scheduleMode : 'workday',
        userName: clipUserNameFullWidth(src.userName, 3.0),
        userBirthday: src.userBirthday === undefined ? DEFAULT_PREFS.userBirthday : normalizeUserBirthday(src.userBirthday),
        anchor: normalizeAnchor(src.anchor, rawVer),
        patCount: Number.isFinite(pats) && pats >= 0 ? Math.floor(pats) : 0
      };
    }

    let _cachedPrefs = null;
    let _prefsLoadCorrupted = false;

    function loadPrefs() {
      const exists = fs.existsSync(PREFS_PATH);
      const saved = exists ? readJsonSafe(PREFS_PATH) : null;
      _prefsLoadCorrupted = Boolean(exists && (!saved || typeof saved !== 'object' || Array.isArray(saved)));
      const normalized = normalizePrefs(saved);
      if (saved && normalized.enabled !== false && (!saved.prefsVersion || Number(saved.prefsVersion) < 2)) {
        try {
          fs.mkdirSync(PLUGIN_DIR, { recursive: true });
          fs.writeFileSync(PREFS_PATH, JSON.stringify(normalized, null, 2), 'utf8');
        } catch {}
      }
      _cachedPrefs = normalized;
      return normalized;
    }

    function getCachedPrefs() {
      return _cachedPrefs || loadPrefs();
    }

    function savePrefs(patch) {
      const current = loadPrefs();
      const nextRaw = { ...current, ...(patch && typeof patch === 'object' ? patch : {}), prefsVersion: 2 };
      const next = normalizePrefs(nextRaw);
      _cachedPrefs = next;
      try {
        fs.mkdirSync(PLUGIN_DIR, { recursive: true });
        const tmp = `${PREFS_PATH}.tmp.${process.pid}.${Date.now()}`;
        fs.writeFileSync(tmp, JSON.stringify(next, null, 2), 'utf8');
        try {
          fs.renameSync(tmp, PREFS_PATH);
        } catch {
          fs.copyFileSync(tmp, PREFS_PATH);
          fs.rmSync(tmp, { force: true });
        }
        _prefsLoadCorrupted = false;
      } catch {}
      return next;
    }

    function readBase64Asset(absPath, maxBytes = 8 * 1024 * 1024) {
      try {
        if (!absPath || !fs.existsSync(absPath)) return '';
        const st = fs.statSync(absPath);
        if (!st.isFile() || st.size <= 0 || st.size > maxBytes) return '';
        return fs.readFileSync(absPath).toString('base64');
      } catch {
        return '';
      }
    }

    function readImageDataUrl(absPath, maxBytes = 6 * 1024 * 1024) {
      if (!absPath) return '';
      const ext = path.extname(absPath).toLowerCase();
      const mime = IMAGE_MIME_MAP[ext];
      if (!mime) return '';
      const b64 = readBase64Asset(absPath, maxBytes);
      return b64 ? `data:${mime};base64,${b64}` : '';
    }

    function listFrameFiles(dir) {
      try {
        if (!fs.existsSync(dir)) return [];
        return fs.readdirSync(dir)
          .filter((name) => {
            if (!FRAME_IMAGE_RE.test(name)) return false;
            try {
              return fs.statSync(path.join(dir, name)).isFile();
            } catch {
              return false;
            }
          })
          .sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }))
          .slice(0, MAX_FRAMES_PER_STATE);
      } catch {
        return [];
      }
    }

    const EXPECTED_DIALOGUE_FILES = [
      'routing.json',
      'busy_ask.json',
      'busy_thinking.json',
      'custom_hotwords.json',
      'idle_bg.json',
      'idle_birthday.json',
      'idle_general.json',
      'idle_holidays.json',
      'idle_milestone.json',
      'idle_pace.json',
      'idle_quota.json',
      'idle_season.json',
      'idle_timer.json',
      'schedule_chill_common.json',
      'schedule_chill_days.json',
      'schedule_work_common.json',
      'schedule_work_days.json',
      'turn_done.json'
    ];
    const SINGLE_LINE_DIALOGUE_FILES = new Set([
      'busy_ask.json',
      'busy_thinking.json',
      'turn_done.json'
    ]);

    function isValidDialoguePoolEntry(item, isSingle) {
      if (isSingle) {
        if (typeof item === 'string') return item.trim().length > 0;
        if (!Array.isArray(item) || item.length < 1 || item.length > 2) return false;
        if (typeof item[0] !== 'string' || !item[0].trim()) return false;
        return item.length === 1 || (typeof item[1] === 'number' && Number.isFinite(item[1]));
      }
      if (!Array.isArray(item) || item.length < 2 || item.length > 3) return false;
      if (typeof item[0] !== 'string' || !item[0].trim()) return false;
      if (typeof item[1] !== 'string' || !item[1].trim()) return false;
      return item.length === 2 || (typeof item[2] === 'number' && Number.isFinite(item[2]));
    }

    function formatAssetFileSummary(files, limit = 4) {
      if (!Array.isArray(files) || files.length === 0) return '';
      if (files.length <= limit) return files.join(', ');
      return `${files.slice(0, limit).join(', ')} 等 ${files.length} 个文件`;
    }

    let cachedStaticAssets = { sig: '', frames: null, dialogues: null, assetNotices: [] };

    function listDialogueJsonFiles(dialoguesDir) {
      try {
        if (!dialoguesDir || !fs.existsSync(dialoguesDir)) return [];
        return fs.readdirSync(dialoguesDir)
          .filter((name) => {
            if (!name.toLowerCase().endsWith('.json')) return false;
            try {
              return fs.statSync(path.join(dialoguesDir, name)).isFile();
            } catch {
              return false;
            }
          })
          .sort((a, b) => a.localeCompare(b));
      } catch {
        return [];
      }
    }

    function computeStaticAssetsSig(framesRoot, dialoguesDir) {
      const parts = [];
      for (const name of FRAME_KEYS) {
        const stateDir = path.join(framesRoot, name);
        const files = listFrameFiles(stateDir);
        for (const f of files) {
          try {
            const st = fs.statSync(path.join(stateDir, f));
            parts.push(`f:${name}/${f}:${st.size}:${Math.trunc(st.mtimeMs)}`);
          } catch {}
        }
      }
      for (const f of listDialogueJsonFiles(dialoguesDir)) {
        try {
          const st = fs.statSync(path.join(dialoguesDir, f));
          parts.push(`d:${f}:${st.size}:${Math.trunc(st.mtimeMs)}`);
        } catch {}
      }
      return parts.join('|');
    }

    function flattenPoolsTree(obj, prefix, targetMap) {
      if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return;
      for (const k of Object.keys(obj)) {
        const val = obj[k];
        const nextKey = prefix ? `${prefix}.${k}` : k;
        if (Array.isArray(val)) {
          targetMap[nextKey] = val;
        } else if (val && typeof val === 'object') {
          flattenPoolsTree(val, nextKey, targetMap);
        }
      }
    }

    function loadBootAssets() {
      const framesRoot = path.join(PLUGIN_DIR, 'assets', 'frames');
      const dialoguesDir = path.join(PLUGIN_DIR, 'assets', 'dialogues');
      const sig = computeStaticAssetsSig(framesRoot, dialoguesDir);

      let frames = cachedStaticAssets.frames;
      let dialogues = cachedStaticAssets.dialogues;
      let assetNotices = cachedStaticAssets.assetNotices || [];
      if (!frames || cachedStaticAssets.sig !== sig) {
        assetNotices = [];
        frames = {};
        const rejectedFrames = [];
        for (const name of FRAME_KEYS) {
          const stateDir = path.join(framesRoot, name);
          const files = listFrameFiles(stateDir);
          const urls = [];
          for (const f of files) {
            const url = readImageDataUrl(path.join(stateDir, f), 4 * 1024 * 1024);
            if (url) {
              urls.push(url);
            } else {
              rejectedFrames.push(`${name}/${f}`);
            }
          }
          frames[name] = urls;
        }

        const jsonFiles = listDialogueJsonFiles(dialoguesDir);
        const presentLower = new Set(jsonFiles.map((f) => f.toLowerCase()));
        const missingFiles = EXPECTED_DIALOGUE_FILES.filter((ef) => !presentLower.has(ef));
        const badFiles = [];
        const badEntryFiles = [];
        let routingDoc = null;
        const flatPools = Object.create(null);
        for (const f of jsonFiles) {
          const fLower = f.toLowerCase();
          const parsed = readJsonSafe(path.join(dialoguesDir, f));
          if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
            badFiles.push(f);
            continue;
          }
          if (fLower === 'routing.json') {
            if (
              parsed.rules && typeof parsed.rules === 'object' && !Array.isArray(parsed.rules) &&
              parsed.routing && typeof parsed.routing === 'object' && !Array.isArray(parsed.routing)
            ) {
              routingDoc = parsed;
            } else {
              badFiles.push(f);
            }
          } else if (parsed.pools && typeof parsed.pools === 'object' && !Array.isArray(parsed.pools)) {
            const filePools = Object.create(null);
            flattenPoolsTree(parsed.pools, '', filePools);
            const poolKeys = Object.keys(filePools);
            if (poolKeys.length === 0) {
              badFiles.push(f);
              continue;
            }
            let hasBadEntry = false;
            for (const pk of poolKeys) {
              const arr = filePools[pk];
              flatPools[pk] = arr;
              const isSingle = SINGLE_LINE_DIALOGUE_FILES.has(fLower) || /^(?:ask_|think_|done_)/.test(pk);
              for (let i = 0; i < arr.length; i++) {
                if (!isValidDialoguePoolEntry(arr[i], isSingle)) {
                  hasBadEntry = true;
                }
              }
            }
            if (hasBadEntry) {
              badEntryFiles.push(f);
            }
          } else {
            badFiles.push(f);
          }
        }
        dialogues = routingDoc
          ? {
              meta: (routingDoc.meta && typeof routingDoc.meta === 'object' && !Array.isArray(routingDoc.meta)) ? routingDoc.meta : {},
              rules: routingDoc.rules,
              routing: routingDoc.routing,
              pools: flatPools
            }
          : null;

        let validGeneralCount = 0;
        if (Array.isArray(flatPools.general)) {
          for (let i = 0; i < flatPools.general.length; i++) {
            if (isValidDialoguePoolEntry(flatPools.general[i], false)) {
              validGeneralCount += 1;
            }
          }
        }

        const isFullFallback = !dialogues || Object.keys(flatPools).length === 0 || validGeneralCount === 0;
        if (isFullFallback || missingFiles.length > 0 || badFiles.length > 0 || badEntryFiles.length > 0) {
          const reasons = [];
          if (missingFiles.length > 0) {
            reasons.push(`缺失 ${formatAssetFileSummary(missingFiles)}`);
          }
          if (badFiles.length > 0) {
            reasons.push(`JSON 或结构损坏 ${formatAssetFileSummary(badFiles)}`);
          }
          if (badEntryFiles.length > 0) {
            reasons.push(`含无效格式条目 ${formatAssetFileSummary(badEntryFiles)}`);
          }
          const affectedSet = new Set(
            [...missingFiles, ...badFiles, ...badEntryFiles].map((f) => f.toLowerCase())
          );
          if (isFullFallback) {
            assetNotices.push({
              key: 'dialogue_degraded',
              short: '词库未生效，正在使用内置兜底词库',
              detail: `外部模块化词库未生效，当前已回退内置 29 条兜底台词：${reasons.join('；') || '核心路由或通用池为空'}`
            });
          } else if (affectedSet.size === 1 && affectedSet.has('custom_hotwords.json')) {
            assetNotices.push({
              key: 'dialogue_degraded',
              short: '自定义热词词库异常，已跳过',
              detail: `custom_hotwords.json 校验异常（其余标准词库正常运行）：${reasons.join('；')}`
            });
          } else {
            assetNotices.push({
              key: 'dialogue_degraded',
              short: '部分词库异常，已跳过受损项',
              detail: `词库完整性校验异常（受影响池已跳过或回退兜底台词）：${reasons.join('；')}`
            });
          }
        }

        const isIdleFramesEmpty = !frames.idle || frames.idle.length === 0;
        if (isIdleFramesEmpty || rejectedFrames.length > 0) {
          const frameReasons = [];
          if (isIdleFramesEmpty) {
            frameReasons.push('idle 目录缺少可用图片');
          }
          if (rejectedFrames.length > 0) {
            frameReasons.push(`图片超 4MB 或无法读取 (${formatAssetFileSummary(rejectedFrames)})`);
          }
          assetNotices.push({
            key: 'frame_degraded',
            short: '立绘资产异常，请检查图片目录',
            detail: `立绘资产异常：${frameReasons.join('；')}`
          });
        }

        cachedStaticAssets = { sig, frames, dialogues, assetNotices };
      }

      return { frames, dialogues, assetNotices };
    }

    function isPidAlive(pid) {
      const n = Number(pid);
      if (!Number.isFinite(n) || n <= 0) return false;
      try {
        process.kill(n, 0);
        return true;
      } catch (e) {
        return e && e.code === 'EPERM';
      }
    }

    const MAX_HTTP_RESPONSE_BYTES = 24 * 1024 * 1024;
    const lsHttpAgent = new http.Agent({ keepAlive: true, maxSockets: 4, keepAliveMsecs: 15000 });
    const lsHttpsAgent = new https.Agent({ keepAlive: true, maxSockets: 4, keepAliveMsecs: 15000, rejectUnauthorized: false });

    function httpJsonRequest({ port, path: reqPath, method = 'GET', headers = {}, body = null, useHttps = false, timeoutMs = 1500 }) {
      return new Promise((resolve) => {
        const mod = useHttps ? https : http;
        const bodyBuf = body !== null
          ? Buffer.from(typeof body === 'string' ? body : JSON.stringify(body), 'utf8')
          : null;
        const opts = {
          hostname: '127.0.0.1',
          port: Number(port),
          path: reqPath,
          method,
          agent: useHttps ? lsHttpsAgent : lsHttpAgent,
          headers: {
            Accept: 'application/json',
            ...(bodyBuf ? { 'Content-Length': bodyBuf.length } : {}),
            ...headers
          },
          timeout: timeoutMs,
          ...(useHttps ? { rejectUnauthorized: false } : {})
        };
        const req = mod.request(opts, (res) => {
          const chunks = [];
          let totalBytes = 0;
          let aborted = false;
          res.on('data', (c) => {
            if (aborted) return;
            totalBytes += c.length;
            if (totalBytes > MAX_HTTP_RESPONSE_BYTES) {
              aborted = true;
              req.destroy();
              resolve({ ok: false, status: 0, code: 'ETOOBIG', error: 'Response too large' });
              return;
            }
            chunks.push(c);
          });
          res.on('end', () => {
            if (aborted) return;
            const raw = Buffer.concat(chunks).toString('utf8').trim();
            if (res.statusCode < 200 || res.statusCode >= 300) {
              resolve({ ok: false, status: res.statusCode, code: '', error: raw || `HTTP ${res.statusCode}` });
              return;
            }
            try {
              resolve({ ok: true, status: res.statusCode, code: '', data: raw ? JSON.parse(raw) : {} });
            } catch {
              resolve({ ok: false, status: res.statusCode, code: 'EBADJSON', error: 'Invalid JSON' });
            }
          });
        });
        req.on('timeout', () => {
          req.destroy();
          resolve({ ok: false, status: 0, code: 'ETIMEDOUT', error: 'Timeout' });
        });
        req.on('error', (err) => resolve({
          ok: false,
          status: 0,
          code: (err && err.code) ? String(err.code) : '',
          error: (err && err.message) || 'Request error'
        }));
        if (bodyBuf) {
          req.write(bodyBuf);
        }
        req.end();
      });
    }

    // --- Direct standalone pipeline against Language Server + transcript.jsonl ---
    const HUB_DEAD_COOLDOWN_MS = 8000;
    const HUB_ALL_DEAD_BACKOFF_MS = 5000;
    let cachedHub = { info: null, checkedAt: 0 };
    const deadHubMap = new Map();       // hubKey -> expireAtMs
    const verifiedHubProto = new Map(); // hubKey -> 'http' | 'https'
    let lastAllDeadHubProbeAtMs = 0;

    function makeHubKey(info) {
      if (!info || typeof info !== 'object') return '';
      return `${info.pid || 0}:${info.httpPort || 0}:${info.httpsPort || 0}`;
    }

    function pruneDeadHubMap(now) {
      for (const [k, exp] of deadHubMap.entries()) {
        if (exp <= now) deadHubMap.delete(k);
      }
    }

    function discoverLiveHubDaemon() {
      const now = Date.now();
      pruneDeadHubMap(now);
      if (cachedHub.info && now - cachedHub.checkedAt < 10000 && isPidAlive(cachedHub.info.pid)) {
        const ck = makeHubKey(cachedHub.info);
        if (!deadHubMap.has(ck)) {
          return cachedHub.info;
        }
        cachedHub = { info: null, checkedAt: 0 };
      }
      try {
        if (!fs.existsSync(DAEMON_DIR)) return null;
        const files = fs.readdirSync(DAEMON_DIR)
          .filter((n) => n.startsWith('hub_') && n.endsWith('.json'))
          .map((n) => {
            const fp = path.join(DAEMON_DIR, n);
            try {
              const st = fs.statSync(fp);
              return { fp, mtimeMs: st.mtimeMs };
            } catch {
              return null;
            }
          })
          .filter(Boolean)
          .sort((a, b) => b.mtimeMs - a.mtimeMs);
        const aliveCandidates = [];
        for (const f of files) {
          const info = readJsonSafe(f.fp);
          if (info && info.csrfToken && (info.httpPort || info.httpsPort) && isPidAlive(info.pid)) {
            const hk = makeHubKey(info);
            if (!deadHubMap.has(hk)) {
              cachedHub = { info, checkedAt: now };
              return info;
            }
            aliveCandidates.push(info);
          }
        }
        if (aliveCandidates.length > 0 && now - lastAllDeadHubProbeAtMs >= HUB_ALL_DEAD_BACKOFF_MS) {
          lastAllDeadHubProbeAtMs = now;
          return aliveCandidates[0];
        }
      } catch {}
      return null;
    }

    function cleanUserTierField(val) {
      if (typeof val !== 'string') return '';
      const trimmed = val.trim();
      if (!trimmed || /^(?:null|undefined)$/i.test(trimmed)) return '';
      return trimmed;
    }

    function simplifyUserTierKeyword(text) {
      if (!text) return '';
      const norm = text.replace(/[_-]+/g, ' ');
      if (/\bultra\b/i.test(norm)) return 'Ultra';
      if (/\bpro\b/i.test(norm)) return 'Pro';
      if (/\bplus\b/i.test(norm)) return 'Plus';
      if (/\bfree\b/i.test(norm)) return 'Free';
      return '';
    }

    function resolveUserPlan(userStatus) {
      const us = userStatus && typeof userStatus === 'object' ? userStatus : null;
      const ut = us ? us.userTier : null;
      let tierName = '';
      let tierId = '';
      if (typeof ut === 'string') {
        tierName = cleanUserTierField(ut);
      } else if (ut && typeof ut === 'object') {
        tierName = cleanUserTierField(ut.name);
        tierId = cleanUserTierField(ut.id);
      }
      if (!tierName && !tierId) {
        return { planName: '', rawPlanName: '', tierId: '' };
      }
      const simplified = simplifyUserTierKeyword(tierName) || simplifyUserTierKeyword(tierId);
      const rawPlanName = tierName || tierId;
      return {
        planName: simplified || rawPlanName,
        rawPlanName,
        tierId
      };
    }

    // ===== [DEBUG BEGIN] RPC 请求审计日志模块 (可配置热开关 prefs.debugRpcAudit) =====
    const debugRpcAudit = (() => {
      const DEBUG_DIR = path.join(PLUGIN_DIR, 'debug_logs');
      const MAX_SESSION_FILES = 30;
      const LOCAL_HIGH_FREQ_RPCS = new Set([
        'GetAllCascadeTrajectories',
        'GetCascadeTrajectoryGeneratorMetadata'
      ]);

      let _logPath = '';
      let _seq = 0;
      let _lastQuotaFp = '';
      let _writeChain = Promise.resolve();
      let _skippedTotal = 0;
      let _skippedByReason = {};

      function isAuditEnabled() {
        const p = getCachedPrefs();
        return p.enabled !== false && p.debugRpcAudit !== false;
      }

      function pad2(n) {
        return String(n).padStart(2, '0');
      }

      function pad3(n) {
        return String(n).padStart(3, '0');
      }

      function formatLocalIso(ms) {
        const d = new Date(ms);
        const offMin = -d.getTimezoneOffset();
        const sign = offMin >= 0 ? '+' : '-';
        const absMin = Math.abs(offMin);
        const oh = pad2(Math.floor(absMin / 60));
        const om = pad2(absMin % 60);
        return (
          `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}` +
          `T${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}.${pad3(d.getMilliseconds())}` +
          `${sign}${oh}:${om}`
        );
      }

      function formatFileStamp(ms) {
        const d = new Date(ms);
        return (
          `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}_` +
          `${pad2(d.getHours())}${pad2(d.getMinutes())}${pad2(d.getSeconds())}`
        );
      }

      function nowPerfMs() {
        return (typeof performance !== 'undefined' && typeof performance.now === 'function')
          ? performance.now()
          : Date.now();
      }

      function pruneOldLogs() {
        try {
          const files = fs.readdirSync(DEBUG_DIR)
            .filter((n) => n.startsWith('quota_rpc_') && n.endsWith('.jsonl'))
            .map((n) => {
              const fp = path.join(DEBUG_DIR, n);
              try {
                return { fp, mtimeMs: fs.statSync(fp).mtimeMs };
              } catch {
                return null;
              }
            })
            .filter(Boolean)
            .sort((a, b) => b.mtimeMs - a.mtimeMs);
          for (let i = MAX_SESSION_FILES - 1; i < files.length; i++) {
            try { fs.rmSync(files[i].fp, { force: true }); } catch {}
          }
        } catch {}
      }

      function enqueueLine(obj) {
        if (!isAuditEnabled() || !_logPath) return;
        let line = '';
        try {
          line = JSON.stringify(obj) + '\n';
        } catch {
          return;
        }
        _writeChain = _writeChain
          .then(() => fs.promises.appendFile(_logPath, line, 'utf8'))
          .catch(() => {});
      }

      function summarizeQuotaData(data) {
        const summary = parseUserQuotaSummary(data);
        if (!summary || !Array.isArray(summary.groups)) return 'invalid_quota';
        if (summary.groups.length === 0) return 'empty_groups';
        const winShort = { '5h': '5h', daily: '1d', weekly: 'wk', monthly: 'mo' };
        return summary.groups.map((g) => {
          const gName = String(g.label || g.key || 'Group')
            .replace(/^Google\s+|^Anthropic\s+/i, '')
            .replace(/\s*models?\s*/gi, '')
            .trim() || 'Group';
          const bTxt = (Array.isArray(g.buckets) ? g.buckets : []).map((b) => {
            const wk = winShort[b.windowKind] || b.windowLabel || 'q';
            const val = b.disabled
              ? 'off'
              : (b.remainingPct !== null ? `${b.remainingPct}%` : (b.remainingAmount !== null ? `#${b.remainingAmount}` : '?'));
            return `${wk}:${val}`;
          }).join(',');
          return `${gName}[${bTxt}]`;
        }).join(' | ');
      }

      function summarizeRpcResult(method, ok, data, errMsg) {
        try {
          if (!ok || data === null || data === undefined) {
            return `err:${errMsg || 'null_response'}`;
          }
          if (method === 'RetrieveUserQuotaSummary') {
            return summarizeQuotaData(data);
          }
          if (method === 'GetUserStatus') {
            const resolved = resolveUserPlan(data && data.userStatus);
            const legacyPlan = cleanUserTierField(data?.userStatus?.planStatus?.planInfo?.planName) || '-';
            const rawTier = resolved.rawPlanName
              ? `${resolved.rawPlanName}${resolved.tierId && resolved.tierId !== resolved.rawPlanName ? `[${resolved.tierId}]` : ''}`
              : (resolved.tierId || '-');
            return `plan=${resolved.planName || 'none'} (tier=${rawTier}, legacy=${legacyPlan})`;
          }
          if (method === 'GetCascadeModelConfigData') {
            const parsed = parseCascadeModelConfigs(data);
            return `models=${parsed.models.length}`;
          }
          return 'ok';
        } catch {
          return 'summary_err';
        }
      }

      function ensureLogInitialized() {
        if (!isAuditEnabled()) return false;
        if (_logPath) return true;
        try {
          fs.mkdirSync(DEBUG_DIR, { recursive: true });
          pruneOldLogs();
          const bootMs = Date.now();
          const manifest = readJsonSafe(PLUGIN_MANIFEST_PATH);
          const version = (manifest && typeof manifest.version === 'string' && manifest.version.trim()) || FALLBACK_PLUGIN_VERSION;
          _logPath = path.join(DEBUG_DIR, `quota_rpc_${formatFileStamp(bootMs)}_pid${process.pid}.jsonl`);
          const bootRecord = {
            seq: 0,
            ts: formatLocalIso(bootMs),
            event: 'BOOT',
            pid: process.pid,
            version
          };
          fs.writeFileSync(_logPath, JSON.stringify(bootRecord) + '\n', 'utf8');
          return true;
        } catch {
          _logPath = '';
          return false;
        }
      }

      function recordSkip(reason = 'lock') {
        try {
          if (!isAuditEnabled()) return;
          _skippedTotal += 1;
          _skippedByReason[reason] = (_skippedByReason[reason] || 0) + 1;
        } catch {}
      }

      function beginRpc(method) {
        try {
          if (!isAuditEnabled() || LOCAL_HIGH_FREQ_RPCS.has(method)) return null;
          return { t0: nowPerfMs() };
        } catch {
          return null;
        }
      }

      function finishRpc(token, { method, bodyObj, debugMeta, ok, data, errMsg }) {
        try {
          if (!isAuditEnabled() || !token) return;
          if (!ensureLogInitialized()) return;
          const doneMs = Date.now();
          const rttMs = Math.max(0, Math.round((nowPerfMs() - token.t0) * 10) / 10);
          const isForce = Boolean((bodyObj && bodyObj.forceRefresh) || (debugMeta && debugMeta.force));
          const mode = isForce ? 'force' : 'natural';
          const origin = (debugMeta && debugMeta.origin) ? String(debugMeta.origin) : 'untagged';
          _seq += 1;

          const entry = {
            seq: _seq,
            ts: formatLocalIso(doneMs),
            rpc: method,
            mode,
            origin,
            rttMs,
            ok: Boolean(ok && data !== null)
          };

          if (method === 'RetrieveUserQuotaSummary') {
            let fpChanged = null;
            if (ok && data !== null) {
              const nextFp = computeRawQuotaFingerprint(data);
              if (nextFp) {
                fpChanged = _lastQuotaFp === '' ? true : (_lastQuotaFp !== nextFp);
                _lastQuotaFp = nextFp;
              }
            }
            entry.fpChanged = fpChanged;
          }

          entry.res = summarizeRpcResult(method, Boolean(ok && data !== null), data, errMsg);

          if (method === 'RetrieveUserQuotaSummary') {
            entry.lockSkipped = _skippedTotal;
            if (_skippedTotal > 0) {
              entry.lockDetail = { ..._skippedByReason };
              _skippedTotal = 0;
              _skippedByReason = {};
            }
          }

          enqueueLine(entry);
        } catch {}
      }

      function ensureBooted() {
        if (isAuditEnabled()) {
          ensureLogInitialized();
        }
      }
      return { ensureBooted, recordSkip, beginRpc, finishRpc };
    })();
    // ===== [DEBUG END] =====

    const CLOUD_FORWARDED_RPCS = new Set([
      'RetrieveUserQuotaSummary',
      'GetUserStatus'
    ]);

    function createInitialLsConnState() {
      return {
        noHubStreak: 0,
        rpcFailStreak: 0,
        pidAlive: false,
        reason: '',
        lastErr: ''
      };
    }

    let _lsConnState = createInitialLsConnState();

    function sanitizeShortLsErr(res) {
      if (!res || typeof res !== 'object') return 'RPC_ERR';
      if (typeof res.code === 'string' && res.code.trim()) return res.code.trim().slice(0, 40);
      if (Number(res.status) > 0) return `HTTP_${Number(res.status)}`;
      const clean = String(res.error || 'RPC_ERR').replace(/[\r\n\t]+/g, ' ').trim();
      return clean ? clean.slice(0, 60) : 'RPC_ERR';
    }

    function isLocalBridgeRpcFailure(method, res) {
      if (!CLOUD_FORWARDED_RPCS.has(method)) return true;
      if (!res || typeof res !== 'object') return false;
      const st = Number(res.status) || 0;
      if (st === 401 || st === 403 || st === 404) return true;
      const code = String(res.code || '');
      return code === 'ECONNREFUSED' || code === 'ECONNRESET';
    }

    function getLsHealthSnapshot() {
      if (_lsConnState.reason === 'bridge_rejected' && _lsConnState.rpcFailStreak >= 2) {
        return { ok: false, reason: 'bridge_rejected', pidAlive: true, error: _lsConnState.lastErr };
      }
      if (_lsConnState.reason === 'no_hub' && _lsConnState.noHubStreak >= 3) {
        return { ok: false, reason: 'no_hub', pidAlive: false, error: 'no_hub' };
      }
      return { ok: true, reason: '', pidAlive: _lsConnState.pidAlive, error: '' };
    }

    async function callLsRpc(method, bodyObj, timeoutMs = 3000, debugMeta = null) {
      const dbgToken = debugRpcAudit.beginRpc(method); // [DEBUG]
      const hub = discoverLiveHubDaemon();
      if (!hub) {
        if (deadHubMap.size === 0) {
          _lsConnState.noHubStreak += 1;
          _lsConnState.rpcFailStreak = 0;
          _lsConnState.pidAlive = false;
          if (_lsConnState.noHubStreak >= 3) {
            _lsConnState.reason = 'no_hub';
            _lsConnState.lastErr = 'no_hub';
          }
        }
        debugRpcAudit.finishRpc(dbgToken, { method, bodyObj, debugMeta, ok: false, data: null, errMsg: 'no_hub' }); // [DEBUG]
        return null;
      }
      const hubKey = makeHubKey(hub);
      const lockedProto = verifiedHubProto.get(hubKey) || '';
      const headers = {
        'Content-Type': 'application/json',
        'Connect-Protocol-Version': '1',
        'x-codeium-csrf-token': hub.csrfToken
      };
      const reqPath = `/exa.language_server_pb.LanguageServerService/${method}`;
      const isFatalHubStatus = (st) => st === 0 || st === 401 || st === 403 || st === 404;
      const isImmediateConnRefused = (res) =>
        Boolean(res && res.status === 0 && (res.code === 'ECONNREFUSED' || /ECONNREFUSED/i.test(res.error || '')));
      const blacklistHub = () => {
        if (hubKey) {
          deadHubMap.set(hubKey, Date.now() + HUB_DEAD_COOLDOWN_MS);
          verifiedHubProto.delete(hubKey);
        }
        cachedHub = { info: null, checkedAt: 0 };
      };
      const markHubHealthy = (proto) => {
        if (hubKey) {
          deadHubMap.delete(hubKey);
          if (proto) verifiedHubProto.set(hubKey, proto);
        }
        if (!cachedHub.info) {
          cachedHub = { info: hub, checkedAt: Date.now() };
        }
        _lsConnState = { noHubStreak: 0, rpcFailStreak: 0, pidAlive: true, reason: '', lastErr: '' };
      };
      const recordLsRpcFailure = (failRes) => {
        if (isLocalBridgeRpcFailure(method, failRes)) {
          _lsConnState.rpcFailStreak += 1;
          _lsConnState.noHubStreak = 0;
          _lsConnState.pidAlive = true;
          _lsConnState.lastErr = sanitizeShortLsErr(failRes);
          if (_lsConnState.rpcFailStreak >= 2) {
            _lsConnState.reason = 'bridge_rejected';
          }
        }
      };

      let lastErr = ''; // [DEBUG]
      let lastFailRes = null;

      if ((lockedProto === 'http' && hub.httpPort) || (lockedProto === 'https' && hub.httpsPort)) {
        const useHttps = lockedProto === 'https';
        const res = await httpJsonRequest({
          port: useHttps ? hub.httpsPort : hub.httpPort,
          path: reqPath,
          method: 'POST',
          headers,
          body: bodyObj || {},
          useHttps,
          timeoutMs
        });
        if (res.ok) {
          markHubHealthy(lockedProto);
          debugRpcAudit.finishRpc(dbgToken, { method, bodyObj, debugMeta, ok: true, data: res.data, errMsg: '' }); // [DEBUG]
          return res.data;
        }
        lastFailRes = res;
        lastErr = res.error || `HTTP_${res.status}`; // [DEBUG]
        if (isFatalHubStatus(res.status)) {
          blacklistHub();
        }
        recordLsRpcFailure(lastFailRes);
        debugRpcAudit.finishRpc(dbgToken, { method, bodyObj, debugMeta, ok: false, data: null, errMsg: lastErr || 'rpc_failed' }); // [DEBUG]
        return null;
      }

      if (hub.httpPort) {
        const res = await httpJsonRequest({
          port: hub.httpPort,
          path: reqPath,
          method: 'POST',
          headers,
          body: bodyObj || {},
          useHttps: false,
          timeoutMs
        });
        if (res.ok) {
          markHubHealthy('http');
          debugRpcAudit.finishRpc(dbgToken, { method, bodyObj, debugMeta, ok: true, data: res.data, errMsg: '' }); // [DEBUG]
          return res.data;
        }
        lastFailRes = res;
        lastErr = res.error || `HTTP_${res.status}`; // [DEBUG]
        if (!(isImmediateConnRefused(res) && hub.httpsPort)) {
          if (isFatalHubStatus(res.status)) {
            blacklistHub();
          }
          recordLsRpcFailure(lastFailRes);
          debugRpcAudit.finishRpc(dbgToken, { method, bodyObj, debugMeta, ok: false, data: null, errMsg: lastErr || 'rpc_failed' }); // [DEBUG]
          return null;
        }
      }

      if (hub.httpsPort) {
        const res = await httpJsonRequest({
          port: hub.httpsPort,
          path: reqPath,
          method: 'POST',
          headers,
          body: bodyObj || {},
          useHttps: true,
          timeoutMs
        });
        if (res.ok) {
          markHubHealthy('https');
          debugRpcAudit.finishRpc(dbgToken, { method, bodyObj, debugMeta, ok: true, data: res.data, errMsg: '' }); // [DEBUG]
          return res.data;
        }
        lastFailRes = res;
        lastErr = res.error || `HTTP_${res.status}`; // [DEBUG]
        if (isFatalHubStatus(res.status)) {
          blacklistHub();
        }
      }

      recordLsRpcFailure(lastFailRes);
      debugRpcAudit.finishRpc(dbgToken, { method, bodyObj, debugMeta, ok: false, data: null, errMsg: lastErr || 'rpc_failed' }); // [DEBUG]
      return null;
    }

    function raceTimeout(promise, ms) {
      let timer = null;
      return Promise.race([
        promise,
        new Promise((resolve) => {
          timer = setTimeout(() => resolve(null), ms);
        })
      ]).finally(() => {
        if (timer) clearTimeout(timer);
      });
    }

    // --- Model Config & Quota Parsers ---
    function parseModelFamilyAndTier(label) {
      const clean = (typeof label === 'string' ? label : '').trim();
      const m = /^(.*?)\s*\(([^()]+)\)$/.exec(clean);
      if (m && m[1].trim()) {
        return { family: m[1].trim(), tier: m[2].trim() };
      }
      return { family: clean, tier: '' };
    }

    function getTierSortWeight(tier) {
      const t = (tier || '').trim().toLowerCase();
      if (!t) return 0;
      if (t === 'max' || t === 'extra high' || t === 'xhigh' || t === 'x-high' || t === 'ultra' || t === 'elite' || t === 'pro') return 10;
      if (t === 'high') return 20;
      if (t === 'thinking') return 25;
      if (t === 'medium') return 30;
      if (t === 'low thinking') return 40;
      if (t === 'low') return 50;
      if (t === 'extra low' || t === 'minimal' || t === 'lite') return 60;
      return 35;
    }

    function toModelSlug(s) {
      return String(s || '')
        .toLowerCase()
        .replace(/\s*\([^)]*\)\s*/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
    }

    function parseCascadeModelConfigs(data) {
      if (!data || typeof data !== 'object' || data.error) {
        return { models: [], defaultModelEnum: '' };
      }
      const defaultModelEnum =
        (data.defaultOverrideModelConfig &&
          data.defaultOverrideModelConfig.modelOrAlias &&
          (data.defaultOverrideModelConfig.modelOrAlias.model ||
            data.defaultOverrideModelConfig.modelOrAlias.alias)) ||
        '';

      const recommendedLabelOrder = new Map();
      const recommendedFamilyOrder = new Map();
      const sorts = Array.isArray(data.clientModelSorts) ? data.clientModelSorts : [];
      for (const s of sorts) {
        const groups = Array.isArray(s && s.groups) ? s.groups : [];
        for (const g of groups) {
          const labels = Array.isArray(g && g.modelLabels) ? g.modelLabels : [];
          for (const lbl of labels) {
            if (typeof lbl === 'string' && lbl.trim()) {
              const cleanLbl = lbl.trim();
              if (!recommendedLabelOrder.has(cleanLbl)) {
                recommendedLabelOrder.set(cleanLbl, recommendedLabelOrder.size);
              }
              const { family } = parseModelFamilyAndTier(cleanLbl);
              if (family && !recommendedFamilyOrder.has(family)) {
                recommendedFamilyOrder.set(family, recommendedFamilyOrder.size);
              }
            }
          }
        }
      }

      const rawConfigs = Array.isArray(data.clientModelConfigs) ? data.clientModelConfigs : [];
      const seenEnums = new Set();
      const models = [];

      for (const cfg of rawConfigs) {
        if (!cfg || cfg.disabled) continue;
        const label = typeof cfg.label === 'string' ? cfg.label.trim() : '';
        const isAlias = Boolean(cfg.modelOrAlias && !cfg.modelOrAlias.model && cfg.modelOrAlias.alias);
        const modelEnum =
          (cfg.modelOrAlias && (cfg.modelOrAlias.model || cfg.modelOrAlias.alias)) || '';
        if (!label || !modelEnum || modelEnum === 'MODEL_UNSPECIFIED') continue;
        if (seenEnums.has(modelEnum)) continue;
        seenEnums.add(modelEnum);

        const { family, tier } = parseModelFamilyAndTier(label);
        const recommended =
          recommendedFamilyOrder.has(family) ||
          recommendedLabelOrder.has(label) ||
          Boolean(cfg.isRecommended);

        models.push({
          label,
          modelEnum,
          isAlias,
          modelId: typeof cfg.modelId === 'string' ? cfg.modelId.trim() : '',
          slug: toModelSlug(label),
          family,
          tier,
          recommended,
          tagTitle: typeof cfg.tagTitle === 'string' ? cfg.tagTitle.trim() : ''
        });
      }

      models.sort((a, b) => {
        const aFamRec = recommendedFamilyOrder.has(a.family) ? recommendedFamilyOrder.get(a.family) : 9999;
        const bFamRec = recommendedFamilyOrder.has(b.family) ? recommendedFamilyOrder.get(b.family) : 9999;
        if (aFamRec !== bFamRec) return aFamRec - bFamRec;

        if (a.family !== b.family) {
          if (a.recommended !== b.recommended) return a.recommended ? -1 : 1;
          return a.family.localeCompare(b.family, undefined, { numeric: true, sensitivity: 'base' });
        }

        const aLblRec = recommendedLabelOrder.has(a.label) ? recommendedLabelOrder.get(a.label) : 9999;
        const bLblRec = recommendedLabelOrder.has(b.label) ? recommendedLabelOrder.get(b.label) : 9999;
        if (aLblRec !== bLblRec && aLblRec !== 9999 && bLblRec !== 9999) {
          return aLblRec - bLblRec;
        }

        const aWeight = getTierSortWeight(a.tier);
        const bWeight = getTierSortWeight(b.tier);
        if (aWeight !== bWeight) {
          if (aWeight === 35 && aLblRec !== 9999) return -1;
          if (bWeight === 35 && bLblRec !== 9999) return 1;
          return aWeight - bWeight;
        }
        if (aLblRec !== bLblRec) return aLblRec - bLblRec;
        return a.label.localeCompare(b.label, undefined, { numeric: true, sensitivity: 'base' });
      });

      return { models, defaultModelEnum };
    }

    const GEMINI_FAMILY_RE = /gemini|google|\b(?:neon|hydrogen|helium|carbon|orchestrator)\b/i;
    const CLAUDE_FAMILY_RE = /claude|anthropic|\b(?:opus|sonnet|haiku)\b/i;

    const QUOTA_FAMILY_RULES = [
      { key: 'gemini', label: 'Google Gemini', re: GEMINI_FAMILY_RE },
      { key: 'claude', label: 'Anthropic Claude', re: CLAUDE_FAMILY_RE }
    ];

    const QUOTA_WINDOW_ORDER = { '5h': 0, daily: 1, weekly: 2, monthly: 3, other: 4 };
    const QUOTA_WINDOW_LABELS = { '5h': '5-hour', daily: 'Daily', weekly: 'Weekly', monthly: 'Monthly' };
    const QUOTA_DURATION_UNIT_SECONDS = { s: 1, m: 60, h: 3600, d: 86400, w: 604800 };

    function classifyQuotaFamilies(...texts) {
      const joined = texts.filter((t) => typeof t === 'string' && t).join(' ');
      if (!joined) return [];
      return QUOTA_FAMILY_RULES.filter((r) => r.re.test(joined));
    }

    function classifyQuotaFamily(...texts) {
      return classifyQuotaFamilies(...texts)[0] || null;
    }

    function parseQuotaWindowSeconds(windowText) {
      const m = /^\s*(\d+(?:\.\d+)?)\s*([smhdw])\s*$/i.exec(windowText || '');
      return m ? Number(m[1]) * QUOTA_DURATION_UNIT_SECONDS[m[2].toLowerCase()] : 0;
    }

    function classifyQuotaWindow(windowText, ...hints) {
      const seconds = parseQuotaWindowSeconds(windowText);
      if (seconds > 0) {
        if (Math.abs(seconds - 18000) < 60) return { kind: '5h', label: QUOTA_WINDOW_LABELS['5h'] };
        if (Math.abs(seconds - 86400) < 60) return { kind: 'daily', label: QUOTA_WINDOW_LABELS.daily };
        if (Math.abs(seconds - 604800) < 60) return { kind: 'weekly', label: QUOTA_WINDOW_LABELS.weekly };
        const hours = seconds / 3600;
        const label = hours >= 48 && hours % 24 === 0 ? `${hours / 24}-day` : `${Number(hours.toFixed(1))}-hour`;
        return { kind: 'other', label };
      }
      const text = [windowText, ...hints].filter((t) => typeof t === 'string' && t).join(' ').toLowerCase();
      if (/week|7\s*-?\s*d(ay)?\b|168\s*h/.test(text)) return { kind: 'weekly', label: QUOTA_WINDOW_LABELS.weekly };
      if (/(^|[^\d.])5\s*-?\s*h(our|r)?s?\b|five[\s_-]*hour/.test(text)) return { kind: '5h', label: QUOTA_WINDOW_LABELS['5h'] };
      if (/\bdaily\b|\bday\b|24\s*-?\s*h/.test(text)) return { kind: 'daily', label: QUOTA_WINDOW_LABELS.daily };
      if (/month|30\s*-?\s*d/.test(text)) return { kind: 'monthly', label: QUOTA_WINDOW_LABELS.monthly };
      return { kind: 'other', label: '' };
    }

    function normalizeQuotaBucket(raw) {
      if (!raw || typeof raw !== 'object') return null;
      const fraction = Number(raw.remainingFraction);
      const hasFraction = raw.remainingFraction !== undefined && raw.remainingFraction !== null && Number.isFinite(fraction);
      const amount = Number(raw.remainingAmount);
      const hasAmount = raw.remainingAmount !== undefined && raw.remainingAmount !== null && Number.isFinite(amount);
      if (!hasFraction && !hasAmount && !raw.disabled) return null;

      const displayName = typeof raw.displayName === 'string' ? raw.displayName.trim() : '';
      const bucketId = typeof raw.bucketId === 'string' ? raw.bucketId.trim() : '';
      const windowText = typeof raw.window === 'string' ? raw.window.trim() : '';
      const win = classifyQuotaWindow(windowText, bucketId, displayName);
      const remainingPct = hasFraction ? Math.min(100, Math.max(0, fraction * 100)) : null;
      const resetMs = typeof raw.resetTime === 'string' ? Date.parse(raw.resetTime) || 0 : 0;
      return {
        id: bucketId || displayName || windowText,
        label: displayName,
        description: typeof raw.description === 'string' ? raw.description.trim() : '',
        windowKind: win.kind,
        windowLabel: win.label || displayName || windowText || 'Quota',
        usedPct: remainingPct === null ? null : Number((100 - remainingPct).toFixed(1)),
        remainingPct: remainingPct === null ? null : Number(remainingPct.toFixed(1)),
        remainingAmount: hasAmount ? amount : null,
        resetMs,
        disabled: Boolean(raw.disabled)
      };
    }

    function finalizeQuotaGroups(groupMap) {
      const groups = [];
      for (const g of groupMap.values()) {
        if (g.buckets.length === 0) continue;
        g.buckets.sort((a, b) =>
          (QUOTA_WINDOW_ORDER[a.windowKind] ?? 9) - (QUOTA_WINDOW_ORDER[b.windowKind] ?? 9) ||
          (a.resetMs || 0) - (b.resetMs || 0)
        );
        const usedValues = g.buckets.filter((b) => !b.disabled && b.usedPct !== null).map((b) => b.usedPct);
        g.maxUsedPct = usedValues.length > 0 ? Math.max(...usedValues) : null;
        groups.push(g);
      }
      const familyRank = (key) => {
        const idx = QUOTA_FAMILY_RULES.findIndex((r) => r.key === key);
        return idx === -1 ? QUOTA_FAMILY_RULES.length : idx;
      };
      groups.sort((a, b) => {
        const aOrder = typeof a.orderIndex === 'number' ? a.orderIndex : 9999;
        const bOrder = typeof b.orderIndex === 'number' ? b.orderIndex : 9999;
        if (aOrder !== bOrder) return aOrder - bOrder;
        return familyRank(a.family) - familyRank(b.family) || a.label.localeCompare(b.label);
      });
      for (const g of groups) {
        delete g.orderIndex;
      }
      return groups;
    }

    function addQuotaBucketToGroup(groupMap, familyRules, fallbackLabel, bucket, explicitKey = '') {
      const rules = Array.isArray(familyRules) ? familyRules : (familyRules ? [familyRules] : []);
      const primaryRule = rules[0] || null;
      const families = rules.map((r) => r.key);
      const key = explicitKey || (primaryRule ? primaryRule.key : (fallbackLabel || 'general').toLowerCase());
      let group = groupMap.get(key);
      if (!group) {
        group = {
          key,
          family: primaryRule ? primaryRule.key : '',
          families,
          label: fallbackLabel || (primaryRule ? primaryRule.label : 'General'),
          description: '',
          buckets: [],
          maxUsedPct: null
        };
        groupMap.set(key, group);
      } else {
        for (const f of families) {
          if (!group.families.includes(f)) group.families.push(f);
        }
      }
      group.buckets.push(bucket);
      return group;
    }

    function parseUserQuotaSummary(res) {
      if (!res || typeof res !== 'object' || res.error) return null;
      const root = res.response && typeof res.response === 'object' ? res.response : res;
      const groupMap = new Map();

      const rawGroups = Array.isArray(root.groups) ? root.groups : [];
      for (let gi = 0; gi < rawGroups.length; gi++) {
        const g = rawGroups[gi];
        if (!g || typeof g !== 'object') continue;
        const groupLabel = typeof g.displayName === 'string' ? g.displayName.trim() : '';
        const rawBuckets = Array.isArray(g.buckets) ? g.buckets : [];
        const bucketHints = rawBuckets.flatMap((b) => [b && b.displayName, b && b.bucketId]);
        let familyRules = classifyQuotaFamilies(groupLabel);
        if (familyRules.length === 0) familyRules = classifyQuotaFamilies(g.description);
        if (familyRules.length === 0) familyRules = classifyQuotaFamilies(...bucketHints);
        const primaryKey = familyRules[0] ? familyRules[0].key : '';
        const baseKey = primaryKey || (groupLabel ? groupLabel.toLowerCase().replace(/[^a-z0-9_]+/g, '_') : `group_${gi}`);
        const existingGroup = groupMap.get(baseKey);
        const groupKey = (existingGroup && existingGroup.label && groupLabel && existingGroup.label !== groupLabel)
          ? `${baseKey}_${gi}`
          : baseKey;

        for (const rb of rawBuckets) {
          const bucket = normalizeQuotaBucket(rb);
          if (!bucket) continue;
          const group = addQuotaBucketToGroup(groupMap, familyRules, groupLabel, bucket, groupKey);
          if (typeof group.orderIndex !== 'number') {
            group.orderIndex = gi;
          }
          if (!group.description && typeof g.description === 'string') {
            group.description = g.description.trim();
          }
        }
      }

      const rawTopBuckets = Array.isArray(root.buckets) ? root.buckets : [];
      for (const rb of rawTopBuckets) {
        const bucket = normalizeQuotaBucket(rb);
        if (!bucket) continue;
        const familyRules = classifyQuotaFamilies(rb.displayName, rb.bucketId, rb.description);
        const primaryRule = familyRules[0] || null;
        const existing = primaryRule ? groupMap.get(primaryRule.key) : null;
        addQuotaBucketToGroup(groupMap, familyRules, existing ? existing.label : '', bucket);
      }

      return {
        source: 'quota_summary',
        description: typeof root.description === 'string' ? root.description.trim() : '',
        groups: finalizeQuotaGroups(groupMap)
      };
    }

    // --- Step-Deduplicated transcript.jsonl Parser ---
    function cleanUserPrompt(rawContent) {
      if (!rawContent || typeof rawContent !== 'string') return '';
      let text = rawContent;
      const reqMatch = /<USER_REQUEST>\s*([\s\S]*?)\s*<\/USER_REQUEST>/i.exec(text);
      if (reqMatch) {
        text = reqMatch[1];
      } else {
        const sysMsgMatch = /^The following is a <SYSTEM_MESSAGE>[\s\S]*?<SYSTEM_MESSAGE[^>]*>\s*([\s\S]*?)\s*<\/SYSTEM_MESSAGE>/i.exec(text);
        if (sysMsgMatch && sysMsgMatch[1].trim()) {
          text = sysMsgMatch[1];
        } else {
          text = text
            .replace(/<ADDITIONAL_METADATA>[\s\S]*?<\/ADDITIONAL_METADATA>/gi, '')
            .replace(/<USER_SETTINGS_CHANGE>[\s\S]*?<\/USER_SETTINGS_CHANGE>/gi, '')
            .replace(/<EPHEMERAL_MESSAGE>[\s\S]*?<\/EPHEMERAL_MESSAGE>/gi, '');
        }
      }
      return text.replace(/\r\n/g, '\n').trim();
    }

    function isSmartHandoffRequestText(rawContent) {
      if (!rawContent || typeof rawContent !== 'string') return false;
      const trimmed = rawContent.trimStart();
      if (trimmed.startsWith('[AGY Cockpit Smart Handoff]')) return true;
      return trimmed.includes('<USER_REQUEST>') && cleanUserPrompt(trimmed).startsWith('[AGY Cockpit Smart Handoff]');
    }

    const transcriptCache = new Map();
    const MAX_TRANSCRIPT_CACHE = 32;

    function createTranscriptAccum() {
      return {
        offsetBytes: 0,
        fileSize: 0,
        mtimeMs: 0,
        ino: 0,
        birthtimeMs: 0,
        lastParsedStepIndex: -1,
        maxPlannerStepIndex: -1,
        plannerStepTokens: new Map(),
        userRoundStack: [],
        rollbackCount: 0,
        seenCheckpointIndices: new Set(),
        userRoundTimestamps: [],
        roundBase: null,
        roundHasPlanner: false,
        lastPlannerTokens: 0,
        baseContextTokens: 0,
        firstPromptEstTok: 0,
        lastActiveMs: 0,
        postCompactPending: false,
        rounds: 0,
        steps: 0,
        inputTokens: 0,
        cacheReadTokens: 0,
        outputTokens: 0,
        contextTokens: 0,
        compactions: 0,
        lastStepType: '',
        lastStepStatus: '',
        lastStepMs: 0
      };
    }

    function applyTranscriptLine(acc, obj) {
      if (!obj || typeof obj !== 'object') return;
      const stepIdx = typeof obj.step_index === 'number' ? obj.step_index : -1;
      if (stepIdx >= 0 && stepIdx + 1 > acc.steps) {
        acc.steps = stepIdx + 1;
      }
      const isLatestOrUnindexed = stepIdx < 0 || stepIdx >= acc.lastParsedStepIndex;
      const createdMs = typeof obj.created_at === 'string' && obj.created_at ? (Date.parse(obj.created_at) || 0) : 0;
      if (createdMs > 0) {
        if (createdMs > acc.lastStepMs) acc.lastStepMs = createdMs;
        if (createdMs > acc.lastActiveMs) acc.lastActiveMs = createdMs;
      }
      const type = obj.type || '';
      const content = typeof obj.content === 'string' ? obj.content : '';

      if (type === 'USER_INPUT') {
        const clean = cleanUserPrompt(content);
        if (!clean || isSmartHandoffRequestText(content) || isSmartHandoffRequestText(clean)) {
          return;
        }
        const objStatus = typeof obj.status === 'string' && obj.status ? obj.status : 'DONE';
        const pushNewUserRound = () => {
          const stackEntry = {
            stepIndex: stepIdx,
            cleanText: clean,
            preContextTokens: acc.contextTokens,
            preMaxPlannerStepIndex: acc.maxPlannerStepIndex,
            preLastPlannerTokens: acc.lastPlannerTokens,
            preCompactions: acc.compactions,
            prePostCompactPending: acc.postCompactPending,
            preBaseContextTokens: acc.baseContextTokens,
            preFirstPromptEstTok: acc.firstPromptEstTok
          };
          const prevRounds = acc.userRoundStack.length;
          const preDenom = acc.inputTokens + acc.cacheReadTokens;
          const isForkMidStepWithoutCtx = prevRounds === 0 && stepIdx > 0 && acc.contextTokens === 0;
          acc.userRoundStack.push(stackEntry);
          acc.rounds = acc.userRoundStack.length;
          acc.roundHasPlanner = false;
          acc.roundBase = {
            round: acc.rounds,
            userStepIndex: stepIdx,
            totalTokens: acc.inputTokens + acc.cacheReadTokens + acc.outputTokens,
            contextTokens: isForkMidStepWithoutCtx ? null : acc.contextTokens,
            cacheHitPct: preDenom > 0 ? Math.min(100, Math.round((acc.cacheReadTokens / preDenom) * 1000) / 10) : null
          };
          if (createdMs > 0) acc.userRoundTimestamps.push(createdMs);
          if (!acc.firstPromptEstTok) {
            acc.firstPromptEstTok = Math.round(clean.length / 4);
          }
        };

        if (stepIdx < 0 || stepIdx > acc.lastParsedStepIndex) {
          acc.lastStepType = 'USER_INPUT';
          acc.lastStepStatus = objStatus;
          pushNewUserRound();
          if (stepIdx > acc.lastParsedStepIndex) acc.lastParsedStepIndex = stepIdx;
          return;
        }

        const top = acc.userRoundStack.length > 0 ? acc.userRoundStack[acc.userRoundStack.length - 1] : null;
        if (
          top &&
          top.stepIndex === stepIdx &&
          top.cleanText === clean &&
          (objStatus === 'CANCELED' || objStatus === 'ERROR')
        ) {
          if (isLatestOrUnindexed) {
            acc.lastStepType = 'USER_INPUT';
          }
          acc.lastStepStatus = objStatus;
          return;
        }
        if (
          top &&
          top.stepIndex === stepIdx &&
          stepIdx === acc.lastParsedStepIndex &&
          top.cleanText === clean &&
          !acc.roundHasPlanner &&
          acc.lastStepStatus !== 'CANCELED' &&
          acc.lastStepStatus !== 'ERROR'
        ) {
          acc.lastStepType = 'USER_INPUT';
          acc.lastStepStatus = objStatus;
          return;
        }

        try {
          let earliestPopped = null;
          while (
            acc.userRoundStack.length > 0 &&
            acc.userRoundStack[acc.userRoundStack.length - 1].stepIndex >= stepIdx
          ) {
            earliestPopped = acc.userRoundStack.pop();
          }
          if (earliestPopped) {
            acc.contextTokens = earliestPopped.preContextTokens;
            acc.maxPlannerStepIndex = earliestPopped.preMaxPlannerStepIndex;
            acc.lastPlannerTokens = earliestPopped.preLastPlannerTokens;
            acc.compactions = earliestPopped.preCompactions;
            acc.postCompactPending = earliestPopped.prePostCompactPending;
            acc.baseContextTokens = earliestPopped.preBaseContextTokens;
            acc.firstPromptEstTok = earliestPopped.preFirstPromptEstTok;
          }
          for (const k of Array.from(acc.plannerStepTokens.keys())) {
            if (k >= stepIdx) acc.plannerStepTokens.delete(k);
          }
          for (const ck of Array.from(acc.seenCheckpointIndices)) {
            if (ck >= stepIdx) acc.seenCheckpointIndices.delete(ck);
          }
          if (acc.userRoundTimestamps.length > acc.userRoundStack.length) {
            acc.userRoundTimestamps.length = acc.userRoundStack.length;
          }
          acc.rounds = acc.userRoundStack.length;
          acc.steps = stepIdx + 1;
          acc.lastParsedStepIndex = stepIdx;
          acc.lastStepType = 'USER_INPUT';
          acc.lastStepStatus = objStatus;
          acc.rollbackCount += 1;
          pushNewUserRound();
        } catch {
          acc.lastStepType = 'USER_INPUT';
          acc.lastStepStatus = objStatus;
          pushNewUserRound();
        }
        return;
      }

      if (type === 'PLANNER_RESPONSE') {
        if (!acc.roundBase || stepIdx < 0 || stepIdx > acc.roundBase.userStepIndex) {
          acc.roundHasPlanner = true;
        }
        if (isLatestOrUnindexed) {
          acc.lastStepType = 'PLANNER_RESPONSE';
          acc.lastStepStatus = typeof obj.status === 'string' && obj.status ? obj.status : 'DONE';
        }

        const inTok = typeof obj.input_tokens === 'number' && obj.input_tokens > 0 ? obj.input_tokens : 0;
        const cacheTok = typeof obj.cache_read_tokens === 'number' && obj.cache_read_tokens > 0 ? obj.cache_read_tokens : 0;
        const outTok = typeof obj.output_tokens === 'number' && obj.output_tokens > 0 ? obj.output_tokens : 0;
        const prevTok = (stepIdx >= 0 && acc.plannerStepTokens.get(stepIdx)) || { inTok: 0, cacheTok: 0, outTok: 0 };
        const effInTok = inTok > 0 ? inTok : prevTok.inTok;
        const effCacheTok = cacheTok > 0 ? cacheTok : prevTok.cacheTok;
        const effOutTok = outTok > 0 ? outTok : prevTok.outTok;
        const promptTok = effInTok + effCacheTok;
        if (promptTok > 0) {
          if (!acc.baseContextTokens) {
            acc.baseContextTokens = Math.max(4000, promptTok - acc.firstPromptEstTok);
          }
          if (stepIdx < 0 || stepIdx >= acc.maxPlannerStepIndex) {
            const stepCtxTok = promptTok + effOutTok;
            acc.lastPlannerTokens = stepCtxTok;
            acc.contextTokens = stepCtxTok;
            acc.postCompactPending = false;
            if (stepIdx >= 0) acc.maxPlannerStepIndex = stepIdx;
          }
        }
        const deltaIn = effInTok - prevTok.inTok;
        const deltaCache = effCacheTok - prevTok.cacheTok;
        const deltaOut = effOutTok - prevTok.outTok;
        if (deltaIn !== 0 || deltaCache !== 0 || deltaOut !== 0) {
          acc.inputTokens = Math.max(0, acc.inputTokens + deltaIn);
          acc.cacheReadTokens = Math.max(0, acc.cacheReadTokens + deltaCache);
          acc.outputTokens = Math.max(0, acc.outputTokens + deltaOut);
        }
        if (stepIdx >= 0) {
          acc.plannerStepTokens.set(stepIdx, { inTok: effInTok, cacheTok: effCacheTok, outTok: effOutTok });
          if (stepIdx > acc.lastParsedStepIndex) acc.lastParsedStepIndex = stepIdx;
        }
        return;
      }

      if (type === 'CHECKPOINT') {
        if (stepIdx >= 0) {
          if (acc.seenCheckpointIndices.has(stepIdx)) return;
          acc.seenCheckpointIndices.add(stepIdx);
        }
        if (stepIdx > acc.lastParsedStepIndex) acc.lastParsedStepIndex = stepIdx;
        acc.compactions += 1;
        const truncMatch = /<truncated\s+(\d+)\s+bytes>/i.exec(content);
        const extraBytes = truncMatch ? (parseInt(truncMatch[1], 10) || 0) : 0;
        const summaryTokens = Math.max(500, Math.round((content.length + extraBytes) / 4));
        const baseTok = acc.baseContextTokens > 0 ? acc.baseContextTokens : 21000;
        const estimatedPostCompact = baseTok + summaryTokens;
        if (stepIdx < 0 || stepIdx >= acc.maxPlannerStepIndex) {
          acc.contextTokens = acc.lastPlannerTokens > 0
            ? Math.min(acc.lastPlannerTokens, estimatedPostCompact)
            : estimatedPostCompact;
          acc.postCompactPending = true;
        }
        return;
      }

      if (type === 'GENERIC' || type === 'SYSTEM_MESSAGE') {
        if (isLatestOrUnindexed) {
          acc.lastStepType = type;
          acc.lastStepStatus = typeof obj.status === 'string' && obj.status ? obj.status : 'DONE';
        }
        if (stepIdx > acc.lastParsedStepIndex) acc.lastParsedStepIndex = stepIdx;
        return;
      }

      if (type === 'ERROR_MESSAGE') {
        if (isLatestOrUnindexed) {
          acc.lastStepType = 'ERROR_MESSAGE';
          acc.lastStepStatus = 'ERROR';
        }
        if (stepIdx > acc.lastParsedStepIndex) acc.lastParsedStepIndex = stepIdx;
      }
    }

    function applyTranscriptChunk(acc, rawChunk) {
      const lines = rawChunk.split('\n');
      for (const ln of lines) {
        const s = ln.trim();
        if (!s) continue;
        try {
          applyTranscriptLine(acc, JSON.parse(s));
        } catch {}
      }
    }

    function getTranscriptMtimeMs(convId) {
      try {
        const tp = path.join(BRAIN_DIR, convId, '.system_generated', 'logs', 'transcript.jsonl');
        if (!fs.existsSync(tp)) return 0;
        return Number(fs.statSync(tp).mtimeMs) || 0;
      } catch {
        return 0;
      }
    }

    function parseTranscript(convId) {
      const out = {
        id: convId,
        rounds: 0,
        steps: 0,
        inputTokens: 0,
        cacheReadTokens: 0,
        outputTokens: 0,
        totalTokens: 0,
        contextTokens: 0,
        compactions: 0,
        cacheHitPct: null,
        roundBase: null,
        roundHasPlanner: false,
        userRoundTimestamps: [],
        isThinking: false,
        waitState: '',
        lastStepType: '',
        lastStepStatus: '',
        lastActMs: 0,
        postCompactPending: false
      };
      try {
        const tp = path.join(BRAIN_DIR, convId, '.system_generated', 'logs', 'transcript.jsonl');
        if (!fs.existsSync(tp)) return out;
        const st = fs.statSync(tp);
        const fileIno = Number(st.ino) || 0;
        const fileBirth = Number(st.birthtimeMs) || 0;
        let acc = transcriptCache.get(convId);
        if (
          !acc ||
          st.size < acc.offsetBytes ||
          (acc.ino && fileIno && acc.ino !== fileIno) ||
          (acc.birthtimeMs && fileBirth && Math.abs(acc.birthtimeMs - fileBirth) > 1)
        ) {
          acc = createTranscriptAccum();
        }
        if (st.size > acc.offsetBytes || st.mtimeMs !== acc.mtimeMs) {
          const prevOffset = acc.offsetBytes;
          const prevRollback = acc.rollbackCount;
          const toRead = st.size - acc.offsetBytes;
          if (toRead > 0) {
            const fd = fs.openSync(tp, 'r');
            try {
              const buf = Buffer.allocUnsafe(toRead);
              const bytesRead = fs.readSync(fd, buf, 0, toRead, acc.offsetBytes);
              if (bytesRead > 0) {
                const slice = buf.subarray(0, bytesRead);
                const lastNl = slice.lastIndexOf(0x0a);
                if (lastNl !== -1) {
                  applyTranscriptChunk(acc, slice.subarray(0, lastNl + 1).toString('utf8'));
                  acc.offsetBytes += lastNl + 1;
                } else if (acc.offsetBytes === 0 && bytesRead < 2 * 1024 * 1024) {
                  const fullTxt = slice.toString('utf8').trim();
                  if (fullTxt.startsWith('{') && fullTxt.endsWith('}')) {
                    applyTranscriptChunk(acc, fullTxt);
                    acc.offsetBytes += bytesRead;
                  }
                }
              }
            } finally {
              try { fs.closeSync(fd); } catch {}
            }
          }
          acc.fileSize = st.size;
          acc.mtimeMs = st.mtimeMs;
          acc.ino = fileIno;
          acc.birthtimeMs = fileBirth;
          if (transcriptCache.has(convId)) transcriptCache.delete(convId);
          else if (transcriptCache.size >= MAX_TRANSCRIPT_CACHE) {
            const oldest = transcriptCache.keys().next().value;
            if (oldest !== undefined) transcriptCache.delete(oldest);
          }
          transcriptCache.set(convId, acc);
          if (prevOffset > 0 && acc.rollbackCount > prevRollback && typeof _onTranscriptRollbackHook === 'function') {
            try { _onTranscriptRollbackHook(convId, acc.steps); } catch {}
          }
        }

        out.rounds = acc.rounds;
        out.steps = acc.steps;
        out.lastStepType = acc.lastStepType || '';
        out.lastStepStatus = acc.lastStepStatus || '';
        out.inputTokens = acc.inputTokens;
        out.cacheReadTokens = acc.cacheReadTokens;
        out.outputTokens = acc.outputTokens;
        out.contextTokens = acc.contextTokens;
        out.compactions = acc.compactions;
        out.postCompactPending = Boolean(acc.postCompactPending);
        out.roundBase = acc.roundBase ? { ...acc.roundBase } : null;
        out.roundHasPlanner = Boolean(acc.roundHasPlanner);
        out.userRoundTimestamps = acc.userRoundTimestamps.slice();
        out.totalTokens = out.inputTokens + out.cacheReadTokens + out.outputTokens;
        const denom = out.inputTokens + out.cacheReadTokens;
        out.cacheHitPct = denom > 0 ? Math.min(100, Math.round((out.cacheReadTokens / denom) * 1000) / 10) : null;
        if (out.rounds === 0 && out.steps > 0) out.rounds = 1;
        out.lastActMs = Math.max(st.mtimeMs || 0, acc.lastStepMs || 0, acc.lastActiveMs || 0);
      } catch {}
      return out;
    }

    function classifyWaitingStep(ws, isRunningOrBusy = false) {
      if (!ws || typeof ws !== 'object') return '';
      const stepObj = (ws.step && typeof ws.step === 'object') ? ws.step : {};
      if (stepObj.case === 'askQuestion' || stepObj.askQuestion) return 'question';
      const ri =
        stepObj.requestedInteraction ||
        (stepObj.value && stepObj.value.requestedInteraction) ||
        ws.requestedInteraction;
      const hasRi = Boolean(ri && typeof ri === 'object' && Object.keys(ri).length > 0);
      const inter = hasRi ? ((ri.interaction && typeof ri.interaction === 'object') ? ri.interaction : ri) : null;
      if (inter) {
        if (inter.case === 'askQuestion' || inter.askQuestion || inter.case === 'question' || inter.question) return 'question';
        if (inter.case === 'permission' || inter.permission) return 'permission';
        return 'review';
      }
      if (isRunningOrBusy) return '';
      if (stepObj.case === 'runCommand' || stepObj.runCommand) return 'permission';
      if (stepObj.case === 'openBrowserUrl' || stepObj.openBrowserUrl) return 'permission';
      return 'review';
    }

    function isBareUnstartedUserInput(parsed) {
      if (!parsed || typeof parsed !== 'object') return false;
      return (
        parsed.lastStepType === 'USER_INPUT' &&
        !parsed.roundHasPlanner &&
        parsed.lastStepStatus !== 'CANCELED' &&
        parsed.lastStepStatus !== 'ERROR'
      );
    }

    function evaluateTrajectoryState(traj, parsed = null, opts = null) {
      const hasObservedTurn = Boolean(opts && opts.hasObservedTurn);

      if (traj && typeof traj === 'object') {
        const st = String(traj.status || '');
        const reason = String(traj.latestExecutorTerminationReason || '');

        // Layer 1: Present-tense active lifecycle (Scheme A: CANCELING stays active teardown until IDLE)
        if (st === 'CASCADE_RUN_STATUS_CANCELING') {
          return { phase: 'canceling', isThinking: true, waitState: '', terminalState: 'ok' };
        }

        const isRunningOrBusy =
          st === 'CASCADE_RUN_STATUS_RUNNING' ||
          st === 'CASCADE_RUN_STATUS_BUSY' ||
          Boolean(traj.hasActiveChildren);
        if (isRunningOrBusy) {
          let waitKind = '';
          if (Array.isArray(traj.waitingSteps)) {
            for (let i = 0; i < traj.waitingSteps.length; i++) {
              const kind = classifyWaitingStep(traj.waitingSteps[i], true);
              if (kind) {
                waitKind = kind;
                break;
              }
            }
          }
          if (waitKind) {
            return { phase: 'interrupt', isThinking: false, waitState: waitKind, terminalState: 'ok' };
          }
          return { phase: 'working', isThinking: true, waitState: '', terminalState: 'ok' };
        }

        // Layer 2: Stationary / IDLE lifecycle
        const hasTrajCancel =
          Boolean(traj.killed) ||
          reason === 'EXECUTOR_TERMINATION_REASON_USER_CANCELED' ||
          /CANCEL/i.test(reason);

        if (st === 'CASCADE_RUN_STATUS_IDLE' && !hasTrajCancel && Array.isArray(traj.waitingSteps)) {
          for (let i = 0; i < traj.waitingSteps.length; i++) {
            const kind = classifyWaitingStep(traj.waitingSteps[i], false);
            if (kind) {
              return { phase: 'interrupt', isThinking: false, waitState: kind, terminalState: 'ok' };
            }
          }
        }

        if (parsed && parsed.lastStepStatus === 'CANCELED') {
          return { phase: 'idle', isThinking: false, waitState: '', terminalState: 'canceled' };
        }

        const suppressStaleTrajReason = isBareUnstartedUserInput(parsed) && !hasObservedTurn;
        if (!suppressStaleTrajReason && hasTrajCancel) {
          return { phase: 'idle', isThinking: false, waitState: '', terminalState: 'canceled' };
        }

        if (parsed && (parsed.lastStepType === 'ERROR_MESSAGE' || parsed.lastStepStatus === 'ERROR')) {
          return { phase: 'idle', isThinking: false, waitState: '', terminalState: 'error' };
        }

        const hasTrajError =
          /ERROR|FAIL|CRASH|PANIC|TIMEOUT/i.test(st) ||
          (Boolean(reason) &&
            !/UNSPECIFIED|NO_REASON|NONE|COMPLETE|DONE|FINISHED|SUCCESS|NORMAL|STOP|USER_CANCELED|CANCEL/i.test(reason) &&
            /ERROR|FAIL|ABORT|EXCEED|LIMIT|EXHAUST|CRASH|PANIC|TIMEOUT|INTERNAL|UNAVAILABLE/i.test(reason));
        if (!suppressStaleTrajReason && hasTrajError) {
          return { phase: 'idle', isThinking: false, waitState: '', terminalState: 'error' };
        }

        return { phase: 'idle', isThinking: false, waitState: '', terminalState: 'ok' };
      }

      if (parsed && parsed.lastStepStatus === 'CANCELED') {
        return { phase: 'idle', isThinking: false, waitState: '', terminalState: 'canceled' };
      }
      if (parsed && (parsed.lastStepType === 'ERROR_MESSAGE' || parsed.lastStepStatus === 'ERROR')) {
        return { phase: 'idle', isThinking: false, waitState: '', terminalState: 'error' };
      }
      return { phase: 'idle', isThinking: false, waitState: '', terminalState: 'ok' };
    }

    function computeRawQuotaFingerprint(res) {
      if (!res || typeof res !== 'object' || res.error) return '';
      const root = res.response && typeof res.response === 'object' ? res.response : res;
      const parts = [];
      const pushBucket = (prefix, rb) => {
        if (!rb || typeof rb !== 'object') return;
        const id = String(rb.bucketId || rb.displayName || rb.window || '');
        const frac = rb.remainingFraction !== undefined && rb.remainingFraction !== null ? String(rb.remainingFraction) : '';
        const amt = rb.remainingAmount !== undefined && rb.remainingAmount !== null ? String(rb.remainingAmount) : '';
        const rst = typeof rb.resetTime === 'string' ? rb.resetTime : '';
        const dis = rb.disabled ? '1' : '0';
        parts.push(`${prefix}:${id}:${frac}:${amt}:${rst}:${dis}`);
      };
      const rawGroups = Array.isArray(root.groups) ? root.groups : [];
      for (let gi = 0; gi < rawGroups.length; gi++) {
        const g = rawGroups[gi];
        if (!g || typeof g !== 'object') continue;
        const gName = String(g.displayName || gi);
        const buckets = Array.isArray(g.buckets) ? g.buckets : [];
        for (let bi = 0; bi < buckets.length; bi++) pushBucket(`g${gi}_${gName}_${bi}`, buckets[bi]);
      }
      const topBuckets = Array.isArray(root.buckets) ? root.buckets : [];
      for (let bi = 0; bi < topBuckets.length; bi++) pushBucket(`top_${bi}`, topBuckets[bi]);
      return parts.length > 0 ? parts.join('|') : '__EMPTY_QUOTA__';
    }

    // --- 3-Tier Project Name & Session Title Cache ---
    let _cachedProjectsRegistry = new Map();
    let _cachedProjectsScan = { dirMtimeMs: -1, checkedAt: 0 };
    const _convMetaCache = new Map();
    const MAX_CONV_META_CACHE = 256;

    function extractLabelFromWorkspaceUri(uri) {
      if (!uri || typeof uri !== 'string') return '';
      let p = uri.trim();
      if (!p) return '';
      try {
        if (/^file:\/\//i.test(p)) {
          const u = new URL(p);
          p = decodeURIComponent(u.pathname || '');
          if (/^\/[a-zA-Z]:/.test(p)) p = p.slice(1);
        } else {
          p = decodeURIComponent(p);
        }
      } catch {}
      p = p.replace(/[\\/]+$/, '');
      if (!p) return '';
      const base = path.basename(p);
      return base || p;
    }

    function loadProjectsRegistry() {
      const now = Date.now();
      if (_cachedProjectsScan.checkedAt > 0 && now - _cachedProjectsScan.checkedAt < 2000) {
        return _cachedProjectsRegistry;
      }
      _cachedProjectsScan.checkedAt = now;
      try {
        if (!fs.existsSync(PROJECTS_DIR)) return _cachedProjectsRegistry;
        const dirStat = fs.statSync(PROJECTS_DIR);
        if (_cachedProjectsScan.dirMtimeMs >= 0 && dirStat.mtimeMs === _cachedProjectsScan.dirMtimeMs) {
          return _cachedProjectsRegistry;
        }
        _cachedProjectsScan.dirMtimeMs = dirStat.mtimeMs;
        const next = new Map();
        const files = fs.readdirSync(PROJECTS_DIR);
        for (const f of files) {
          if (!f.toLowerCase().endsWith('.json')) continue;
          const projId = f.slice(0, -5).toLowerCase();
          if (!UUID_RE.test(projId)) continue;
          const raw = readJsonSafe(path.join(PROJECTS_DIR, f));
          if (!raw || typeof raw !== 'object') continue;
          let fallbackLabel = '';
          const resources = raw.projectResources && Array.isArray(raw.projectResources.resources)
            ? raw.projectResources.resources
            : [];
          for (const r of resources) {
            if (!r || typeof r !== 'object') continue;
            fallbackLabel = extractLabelFromWorkspaceUri(r.folderUri || (r.gitFolder && r.gitFolder.folderUri) || '');
            if (fallbackLabel) break;
          }
          const name = (typeof raw.name === 'string' && raw.name.trim()) || fallbackLabel || '';
          if (name) next.set(projId, name);
        }
        _cachedProjectsRegistry = next;
      } catch {}
      return _cachedProjectsRegistry;
    }

    function collectTrajectoryWorkspaceUris(traj) {
      const uris = [];
      if (!traj || typeof traj !== 'object') return uris;
      if (Array.isArray(traj.workspaces)) {
        for (const w of traj.workspaces) {
          if (w && typeof w.workspaceFolderAbsoluteUri === 'string' && w.workspaceFolderAbsoluteUri.trim()) {
            uris.push(w.workspaceFolderAbsoluteUri);
          }
        }
      }
      const tm = traj.trajectoryMetadata;
      if (tm && typeof tm !== 'string' && typeof tm === 'object') {
        if (Array.isArray(tm.workspaceUris)) {
          for (const u of tm.workspaceUris) {
            if (typeof u === 'string' && u.trim()) uris.push(u);
          }
        }
        if (Array.isArray(tm.workspaces)) {
          for (const w of tm.workspaces) {
            if (w && typeof w.workspaceFolderAbsoluteUri === 'string' && w.workspaceFolderAbsoluteUri.trim()) {
              uris.push(w.workspaceFolderAbsoluteUri);
            }
          }
        }
      }
      return uris;
    }

    const NON_MAINLINE_TRAJ_TYPES = new Set([
      'CORTEX_TRAJECTORY_TYPE_INTERACTIVE_CASCADE',
      'CORTEX_TRAJECTORY_TYPE_BROWSER',
      'CORTEX_TRAJECTORY_TYPE_COMMIT_MESSAGE_GENERATION',
      'CORTEX_TRAJECTORY_TYPE_CHECKPOINT',
      'CORTEX_TRAJECTORY_TYPE_APPLIER',
      'CORTEX_TRAJECTORY_TYPE_TOOL_CALL_PROPOSAL',
      'CORTEX_TRAJECTORY_TYPE_TRAJECTORY_CHOICE',
      'CORTEX_TRAJECTORY_TYPE_LLM_JUDGE',
      'CORTEX_TRAJECTORY_TYPE_BRAIN_UPDATE',
      'CORTEX_TRAJECTORY_TYPE_KNOWLEDGE_GENERATION',
      17, 20, 23, 6, 11, 12, 13, 14, 16, 21
    ]);

    function isSideQuestionTrajectory(traj) {
      if (!traj || typeof traj !== 'object') return false;
      const t = traj.trajectoryType;
      return t === 'CORTEX_TRAJECTORY_TYPE_SIDE_QUESTION' || t === 22;
    }

    function extractForkParentConvId(traj) {
      if (!traj || typeof traj !== 'object') return '';
      const raw = String(
        traj.forkParentConversationId ||
        traj.parentConversationId ||
        (traj.trajectoryMetadata && traj.trajectoryMetadata.parentConversationId) ||
        ''
      ).trim().toLowerCase();
      return UUID_RE.test(raw) ? raw : '';
    }

    const MAX_SIDE_PARENT_LINKS = 256;
    const _sideParentByChildMap = new Map(); // normSideCid -> normDirectParentCid

    function rememberSideParentLink(rawChildId, rawParentId) {
      const cCid = String(rawChildId || '').trim().toLowerCase();
      const pCid = String(rawParentId || '').trim().toLowerCase();
      if (!UUID_RE.test(cCid) || !UUID_RE.test(pCid) || cCid === pCid) return;
      if (_sideParentByChildMap.has(cCid)) {
        _sideParentByChildMap.delete(cCid);
      } else if (_sideParentByChildMap.size >= MAX_SIDE_PARENT_LINKS) {
        const oldest = _sideParentByChildMap.keys().next().value;
        if (oldest !== undefined) _sideParentByChildMap.delete(oldest);
      }
      _sideParentByChildMap.set(cCid, pCid);
    }

    function ingestSideParentLinksFromTraj(rawParentId, traj) {
      const ann = traj && traj.annotations;
      if (!ann || typeof ann !== 'object') return;
      const pCid = String(rawParentId || '').trim().toLowerCase();
      if (!UUID_RE.test(pCid)) return;
      if (Array.isArray(ann.sideQuestionCascadeIds)) {
        for (let i = 0; i < ann.sideQuestionCascadeIds.length; i++) {
          rememberSideParentLink(ann.sideQuestionCascadeIds[i], pCid);
        }
      }
      if (ann.sideQuestionTitles && typeof ann.sideQuestionTitles === 'object') {
        for (const childKey of Object.keys(ann.sideQuestionTitles)) {
          rememberSideParentLink(childKey, pCid);
        }
      }
    }

    function extractRootConvIdHint(traj) {
      if (!traj || typeof traj !== 'object') return '';
      const raw = String(
        traj.rootConversationId ||
        (traj.trajectoryMetadata && traj.trajectoryMetadata.rootConversationId) ||
        ''
      ).trim().toLowerCase();
      return UUID_RE.test(raw) ? raw : '';
    }

    function extractSubagentSpecLabel(traj) {
      const spec = traj && traj.trajectoryMetadata && traj.trajectoryMetadata.subagentSpec;
      if (!spec || typeof spec !== 'object') return '';
      return normalizeSingleLineText(
        (typeof spec.role === 'string' && spec.role.trim()) ||
        (typeof spec.name === 'string' && spec.name.trim()) ||
        (typeof spec.typeName === 'string' && spec.typeName.trim()) ||
        ''
      );
    }

    function isOrchestratorSubagentTrajectory(traj) {
      if (!traj || typeof traj !== 'object') return false;
      if (isSideQuestionTrajectory(traj)) return false;
      if (traj.trajectoryType !== undefined && traj.trajectoryType !== null && NON_MAINLINE_TRAJ_TYPES.has(traj.trajectoryType)) {
        return false;
      }
      const tm = traj.trajectoryMetadata && typeof traj.trajectoryMetadata === 'object'
        ? traj.trajectoryMetadata
        : null;
      if (!tm || !tm.subagentSpec || typeof tm.subagentSpec !== 'object') return false;
      if (tm.isBattleModeFork) return false;
      if (tm.sourceMetadata && tm.sourceMetadata.hideFromConversationList) return false;
      if (tm.swarmId || tm.swarmSpec || tm.isSwarm) return false;
      const scriptName = String((tm.agentScript && tm.agentScript.name) || '');
      if (scriptName && /swarm/i.test(scriptName)) return false;
      return Boolean(extractForkParentConvId(traj) || extractRootConvIdHint(traj));
    }

    function isTrackableTrajectory(traj) {
      if (!traj || typeof traj !== 'object') return false;
      if (isSideQuestionTrajectory(traj) || isOrchestratorSubagentTrajectory(traj)) return true;
      const tm = traj.trajectoryMetadata && typeof traj.trajectoryMetadata === 'object'
        ? traj.trajectoryMetadata
        : null;
      if (tm) {
        if (tm.parentConversationId || tm.subagentSpec || tm.isBattleModeFork) return false;
        if (tm.sourceMetadata && tm.sourceMetadata.hideFromConversationList) return false;
      }
      if (traj.trajectoryType !== undefined && traj.trajectoryType !== null && NON_MAINLINE_TRAJ_TYPES.has(traj.trajectoryType)) {
        return false;
      }
      return true;
    }

    function parseProtoTimestampMs(tsVal) {
      if (!tsVal) return 0;
      if (typeof tsVal === 'string') {
        const ms = Date.parse(tsVal);
        return Number.isFinite(ms) && ms > 0 ? ms : 0;
      }
      if (typeof tsVal === 'number') {
        if (!Number.isFinite(tsVal) || tsVal <= 0) return 0;
        return tsVal < 1e11 ? Math.round(tsVal * 1000) : Math.round(tsVal);
      }
      if (typeof tsVal === 'object') {
        const sec = Number(tsVal.seconds);
        const nanos = Number(tsVal.nanos) || 0;
        if (Number.isFinite(sec) && sec > 0) {
          return Math.round(sec * 1000 + nanos / 1e6);
        }
      }
      return 0;
    }

    function normalizeSingleLineText(val) {
      if (typeof val !== 'string') return '';
      return val.replace(/[\r\n\t]+/g, ' ').replace(/\s{2,}/g, ' ').trim();
    }

    function extractTrajRawTitle(traj) {
      if (!traj || typeof traj !== 'object') return '';
      return normalizeSingleLineText(
        (typeof traj.summary === 'string' && traj.summary.trim()) ||
        (typeof traj.title === 'string' && traj.title.trim()) ||
        (traj.annotations && typeof traj.annotations.title === 'string' && traj.annotations.title.trim()) ||
        ''
      );
    }

    function lookupSideQuestionTitle(parentTraj, convId) {
      const map = parentTraj && parentTraj.annotations && parentTraj.annotations.sideQuestionTitles;
      if (!map || typeof map !== 'object') return '';
      const normCid = String(convId || '').trim().toLowerCase();
      if (!normCid) return '';
      if (typeof map[normCid] === 'string' && map[normCid].trim()) return normalizeSingleLineText(map[normCid]);
      if (typeof map[convId] === 'string' && map[convId].trim()) return normalizeSingleLineText(map[convId]);
      for (const k of Object.keys(map)) {
        if (k.trim().toLowerCase() === normCid && typeof map[k] === 'string' && map[k].trim()) {
          return normalizeSingleLineText(map[k]);
        }
      }
      return '';
    }

    function lookupTrajFromSummaries(summariesMap, targetCid) {
      if (!summariesMap || typeof summariesMap !== 'object' || !targetCid) return null;
      if (summariesMap[targetCid]) return summariesMap[targetCid];
      const norm = String(targetCid).trim().toLowerCase();
      if (summariesMap[norm]) return summariesMap[norm];
      for (const k of Object.keys(summariesMap)) {
        if (k.trim().toLowerCase() === norm) return summariesMap[k];
      }
      return null;
    }

    function resolveRootParentConvId(convId, traj, summariesMap = null, maxHops = 6) {
      const selfId = String(convId || '').trim().toLowerCase();
      const effSummaries = (summariesMap && typeof summariesMap === 'object')
        ? summariesMap
        : _getCachedSummariesMapHook();
      const rootHint = extractRootConvIdHint(traj);
      const visited = new Set();
      if (selfId) visited.add(selfId);

      let curTraj = traj;
      let lastValidParent = '';
      for (let hop = 0; hop < maxHops && curTraj; hop++) {
        const nextParent = extractForkParentConvId(curTraj);
        if (!nextParent || visited.has(nextParent)) break;
        visited.add(nextParent);
        lastValidParent = nextParent;
        const nextTraj = lookupTrajFromSummaries(effSummaries, nextParent);
        if (!nextTraj) {
          if (rootHint && rootHint !== selfId && !visited.has(rootHint)) {
            return rootHint;
          }
          break;
        }
        curTraj = nextTraj;
      }
      if (lastValidParent) return lastValidParent;
      if (rootHint && rootHint !== selfId) return rootHint;
      return '';
    }

    function resolveSideParentConvId(convId, traj, summariesMap = null) {
      const selfId = String(convId || '').trim().toLowerCase();
      const effSummaries = (summariesMap && typeof summariesMap === 'object')
        ? summariesMap
        : _getCachedSummariesMapHook();
      let directParent = extractForkParentConvId(traj);
      if (!directParent && selfId) {
        directParent = _sideParentByChildMap.get(selfId) || '';
      }
      if (!directParent && selfId && effSummaries && typeof effSummaries === 'object') {
        for (const k of Object.keys(effSummaries)) {
          ingestSideParentLinksFromTraj(k, effSummaries[k]);
        }
        directParent = _sideParentByChildMap.get(selfId) || '';
      }
      if (!directParent || directParent === selfId) return '';
      const directParentTraj = lookupTrajFromSummaries(effSummaries, directParent);
      if (directParentTraj) {
        const rootAncestor = resolveRootParentConvId(directParent, directParentTraj, effSummaries);
        if (rootAncestor && rootAncestor !== selfId) {
          return rootAncestor;
        }
      }
      return directParent;
    }

    function resolveConvMeta(convId, traj, summariesMap = null, _depth = 0) {
      const normCid = String(convId || '').trim().toLowerCase();
      const cacheKey = normCid || String(convId || '');
      const cached = cacheKey ? _convMetaCache.get(cacheKey) : null;
      const effSummaries = (summariesMap && typeof summariesMap === 'object')
        ? summariesMap
        : _getCachedSummariesMapHook();
      const effTraj = traj || (normCid ? lookupTrajFromSummaries(effSummaries, normCid) : null);
      const isSide = effTraj ? isSideQuestionTrajectory(effTraj) : Boolean(cached && cached.isSide);
      const isSubagent = effTraj ? isOrchestratorSubagentTrajectory(effTraj) : Boolean(cached && cached.isSubagent);
      const isCompanion = isSide || isSubagent;

      const parentId = isSubagent
        ? (resolveRootParentConvId(normCid, effTraj, effSummaries) || (cached && cached.parentId) || '')
        : (isSide ? (resolveSideParentConvId(normCid, effTraj, effSummaries) || (cached && cached.parentId) || '') : '');
      const parentTraj = (isCompanion && parentId && parentId !== normCid)
        ? lookupTrajFromSummaries(effSummaries, parentId)
        : null;

      let realProjectName = (cached && cached.realProjectName) ? cached.realProjectName : '';
      if (!realProjectName && effTraj) {
        const tm = effTraj.trajectoryMetadata && typeof effTraj.trajectoryMetadata === 'object'
          ? effTraj.trajectoryMetadata
          : null;
        const rawProjId = String(effTraj.projectId || (tm && tm.projectId) || '').trim().toLowerCase();
        if (rawProjId) {
          const reg = loadProjectsRegistry();
          realProjectName = normalizeSingleLineText(reg.get(rawProjId) || '');
        }
        if (!realProjectName) {
          const uris = collectTrajectoryWorkspaceUris(effTraj);
          for (const u of uris) {
            const lbl = normalizeSingleLineText(extractLabelFromWorkspaceUri(u));
            if (lbl) {
              realProjectName = lbl;
              break;
            }
          }
        }
      }

      let parentTitle = '';
      if (isCompanion && parentId && parentId !== normCid && _depth < 1) {
        const parentMeta = resolveConvMeta(parentId, parentTraj, effSummaries, _depth + 1);
        if (!realProjectName && parentMeta && parentMeta.realProjectName) {
          realProjectName = parentMeta.realProjectName;
        }
        parentTitle = (parentMeta && parentMeta.title) || '';
      }

      const effParentTitle = isCompanion
        ? (parentTitle || (cached && cached.lastKnownParentTitle) || '')
        : '';
      const rawTitle = extractTrajRawTitle(effTraj);
      let sideTitle = isSide ? lookupSideQuestionTitle(parentTraj, normCid) : '';
      if (isSide && !sideTitle && normCid) {
        const directPid = _sideParentByChildMap.get(normCid) || '';
        if (directPid && directPid !== parentId) {
          sideTitle = lookupSideQuestionTitle(lookupTrajFromSummaries(effSummaries, directPid), normCid);
        }
      }
      const subSpecLabel = isSubagent ? extractSubagentSpecLabel(effTraj) : '';
      const liveTitle = isSubagent
        ? (effParentTitle || subSpecLabel || rawTitle)
        : (isSide ? (sideTitle || rawTitle) : rawTitle);
      const title = liveTitle || (cached && cached.lastKnownTitle) || '';

      const hasProject = Boolean(realProjectName);
      const projectName = realProjectName || (!isCompanion && title) || '当前项目';

      if (cacheKey) {
        const nextCache = {
          isSide,
          isSubagent,
          parentId,
          realProjectName,
          lastKnownTitle: title,
          lastKnownParentTitle: effParentTitle
        };
        if (_convMetaCache.has(cacheKey)) _convMetaCache.delete(cacheKey);
        else if (_convMetaCache.size >= MAX_CONV_META_CACHE) {
          const oldest = _convMetaCache.keys().next().value;
          if (oldest !== undefined) _convMetaCache.delete(oldest);
        }
        _convMetaCache.set(cacheKey, nextCache);
      }

      return {
        projectName,
        realProjectName,
        hasProject,
        title,
        parentTitle: effParentTitle
      };
    }

    // --- Single-Window State Registry (shared by lsBridgeManager, bgTracker, hiddenPushManager) ---
    const windowRegistry = (() => {
      const _winMap = new Map(); // wcId -> { wc, hidden: boolean, convId: string, visibleConvIds: Set<string>, lastPushedBgEventSeq: number, lastPushedConvSig: string }

      function prune() {
        for (const [wcId, entry] of _winMap.entries()) {
          if (!entry || !entry.wc || entry.wc.isDestroyed()) {
            _winMap.delete(wcId);
          }
        }
      }

      function entries() {
        prune();
        return _winMap;
      }

      function getEntry(wc) {
        if (!wc || wc.isDestroyed()) return null;
        return _winMap.get(wc.id) || null;
      }

      function isWindowVisible(wc) {
        if (!wc || wc.isDestroyed()) return false;
        const entry = _winMap.get(wc.id);
        return entry ? !entry.hidden : true;
      }

      function areAllWindowsHidden() {
        prune();
        if (_winMap.size === 0) return false;
        for (const entry of _winMap.values()) {
          if (!entry.hidden) return false;
        }
        return true;
      }

      function isPrimaryConvVisibleForeground(cid) {
        if (!cid) return false;
        prune();
        for (const entry of _winMap.values()) {
          if (!entry.hidden && entry.convId === cid) return true;
        }
        return false;
      }

      function isConvVisibleInAnyPane(cid) {
        if (!cid) return false;
        prune();
        for (const entry of _winMap.values()) {
          if (!entry.hidden && (entry.convId === cid || (entry.visibleConvIds && entry.visibleConvIds.has(cid)))) {
            return true;
          }
        }
        return false;
      }

      function isConvActiveInAnyWindow(cid) {
        if (!cid) return false;
        prune();
        for (const entry of _winMap.values()) {
          if (entry.convId === cid) return true;
        }
        return false;
      }

      function isConvOpenInAnyWindow(cid) {
        if (!cid) return false;
        prune();
        for (const entry of _winMap.values()) {
          if (entry.convId === cid || (entry.visibleConvIds && entry.visibleConvIds.has(cid))) {
            return true;
          }
        }
        return false;
      }

      function unregister(wc) {
        if (!wc) return;
        _winMap.delete(wc.id);
      }

      function clearAll() {
        _winMap.clear();
      }

      return {
        entries,
        getEntry,
        isWindowVisible,
        areAllWindowsHidden,
        isPrimaryConvVisibleForeground,
        isConvVisibleForeground: isPrimaryConvVisibleForeground,
        isConvVisibleInAnyPane,
        isConvActiveInAnyWindow,
        isConvOpenInAnyWindow,
        unregister,
        clearAll
      };
    })();

    const _mutedWcIds = new Set();

    function markWcSessionMuted(wc) {
      if (!wc || wc.isDestroyed()) return;
      const wcId = wc.id;
      if (!_mutedWcIds.has(wcId)) {
        _mutedWcIds.add(wcId);
        wc.once('destroyed', () => {
          _mutedWcIds.delete(wcId);
        });
      }
    }

    function clearWcSessionMuted(wc) {
      if (!wc) return;
      _mutedWcIds.delete(wc.id);
    }

    function isSilentForWc(wc = null) {
      const p = getCachedPrefs();
      if (p.enabled === false || p.minimized === true) return true;
      if (wc && _mutedWcIds.has(wc.id)) return true;
      return false;
    }

    function collectAllLiveWebContents(excludeWcId = -1) {
      const targets = new Map();
      for (const [wcId, entry] of windowRegistry.entries().entries()) {
        if (wcId !== excludeWcId && entry && entry.wc && !entry.wc.isDestroyed()) {
          targets.set(wcId, entry.wc);
        }
      }
      const BrowserWindow = electron && electron.BrowserWindow;
      if (BrowserWindow && typeof BrowserWindow.getAllWindows === 'function') {
        for (const win of BrowserWindow.getAllWindows()) {
          const wc = win && !win.isDestroyed() ? win.webContents : null;
          if (wc && !wc.isDestroyed() && wc.id !== excludeWcId) {
            targets.set(wc.id, wc);
          }
        }
      }
      return targets;
    }

    function broadcastToAllWindows(channel, payload, excludeWcId = -1) {
      const targets = collectAllLiveWebContents(excludeWcId);
      for (const wc of targets.values()) {
        try { wc.send(channel, payload); } catch {}
      }
    }

    const GEMINI_FIXED_CONTEXT_MAX = 512000;

    function round1(n) {
      return Math.round(Number(n) * 10) / 10;
    }

    function classifyModelFamilyText(text) {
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

    function resolveEffectiveContextMax(modelHint, rawServerMax, contextSource) {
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

    function extractBucketUsedPct(bucket) {
      if (!bucket) return null;
      if (typeof bucket.usedPct === 'number' && Number.isFinite(bucket.usedPct)) return bucket.usedPct;
      if (typeof bucket.remainingPct === 'number' && Number.isFinite(bucket.remainingPct)) {
        return round1(100 - bucket.remainingPct);
      }
      return null;
    }

    let _hasGlobalActiveSessionHook = () => false;
    let _onQuotaUpdatedHook = null;
    let _onIdleParsedSnapshotHook = null;
    let _getCachedSummariesMapHook = () => null;
    let _getActiveTurnWorkMsHook = () => 0;
    let _onTranscriptRollbackHook = null;

    const lsBridgeManager = (() => {
      const NATURAL_LOCK_MS = 15000;          // Shared 15s lock for poke / right-click card / short-refresh / blur>=5m / thinking-cache
      const THINK_FORCE_LOCK_MS = 5000;       // 5s lock for thinking real-time force mode
      const TURN_FORCE_GUARD_MS = 3000;       // 3s anti-spam guard for cloud force at turn-end
      const FULL_FORCE_LOCK_MS = 15000;       // 15s anti-spam lock for 1s hold full refresh
      const FAIL_RETRY_BACKOFF_MS = 5000;     // 5s backoff when LS is unreachable/cold
      const UNKNOWN_MODEL_PROBE_MS = 60000;   // 60s cooldown when probing catalog for an unseen modelEnum
      const TRAJ_SUMMARY_ACTIVE_TTL_MS = 300; // 300ms TTL when any session is working/interrupt on visible window
      const TRAJ_SUMMARY_IDLE_TTL_MS = 1000;  // 1000ms TTL when all sessions are IDLE or all windows are hidden
      const LS_STATE_FREEZE_TTL_MS = 15000;   // 15s freeze window during transient LS dropouts
      const MAX_GEN_META_CACHE = 64;
      const MAX_LAST_KNOWN_CONV_STATE = 64;

      // Static Infinite-TTL Layer (Plan + Model Catalog bundled)
      let _cachedPlan = null;
      let _planInFlight = null;
      let _lastPlanFailAtMs = 0;
      let _cachedModelsCatalog = { models: [], defaultModelEnum: '', fetchedAtMs: 0 };
      let _modelsInFlight = null;
      let _lastModelsFailAtMs = 0;
      let _lastUnknownModelProbeAtMs = 0;

      // Quota Gatekeeper Layer
      let _cacheEpoch = 0;
      let _cachedQuota = null;
      let _lastQuotaAtMs = 0;
      let _lastQuotaFailAtMs = 0;
      let _lastThinkForceAtMs = 0;
      let _lastTurnForceAtMs = 0;
      let _lastFullForceAtMs = 0;
      let _quotaInFlight = null;

      // Local Trajectory & Metadata Layer
      let _cachedLsSummaries = { summaries: null, fetchedAt: 0, lastOk: false };
      let _summariesInFlight = null;
      const _genMetaCache = new Map();
      const _lastKnownLsConvState = new Map(); // convId -> { isThinking, waitState, terminalState, steps, ts }

      function lookupModelLabel(modelEnum) {
        if (!modelEnum) return '';
        const found = _cachedModelsCatalog.models.find((m) => m.modelEnum === modelEnum);
        return found ? found.label : '';
      }

      function lookupModelByAny(val) {
        const clean = (typeof val === 'string' ? val : '').trim();
        if (!clean) return null;
        const lower = clean.toLowerCase();
        const exact = _cachedModelsCatalog.models.find(
          (m) =>
            m.modelEnum === clean ||
            m.modelId === clean ||
            m.label === clean ||
            (m.modelId && m.modelId.toLowerCase() === lower) ||
            m.label.toLowerCase() === lower
        );
        if (exact) return exact;
        const slug = toModelSlug(clean);
        if (!slug) return null;
        return _cachedModelsCatalog.models.find((m) => m.slug === slug) || null;
      }

      function getDefaultModelEnum() {
        return _cachedModelsCatalog.defaultModelEnum || '';
      }

      function hasRecentThinkingVisibleConv() {
        const now = Date.now();
        for (const entry of windowRegistry.entries().values()) {
          if (!entry.hidden && entry.convId) {
            const st = _lastKnownLsConvState.get(entry.convId);
            if (st && now - st.ts <= LS_STATE_FREEZE_TTL_MS && (st.isThinking || st.waitState)) {
              return true;
            }
          }
        }
        return false;
      }

      function getUserStatus(force = false, debugOrigin = '') { // [DEBUG] debugOrigin
        if (!force && _cachedPlan) {
          return Promise.resolve(_cachedPlan);
        }
        if (_planInFlight) {
          return _planInFlight;
        }
        if (!force && !_cachedPlan && _lastPlanFailAtMs > 0 && Date.now() - _lastPlanFailAtMs < FAIL_RETRY_BACKOFF_MS) {
          return Promise.resolve(null);
        }
        _planInFlight = (async () => {
          try {
            const res = await callLsRpc(
              'GetUserStatus',
              { metadata: { ideName: 'antigravity', extensionName: 'antigravity', locale: 'en' } },
              5000,
              { origin: debugOrigin || (force ? 'force-status' : 'boot-init'), force: Boolean(force) } // [DEBUG]
            );
            if (res && res.userStatus) {
              const resolved = resolveUserPlan(res.userStatus);
              _cachedPlan = {
                planName: resolved.planName,
                rawPlanName: resolved.rawPlanName
              };
              _lastPlanFailAtMs = 0;
            } else {
              _lastPlanFailAtMs = Date.now();
            }
          } catch {
            _lastPlanFailAtMs = Date.now();
          } finally {
            _planInFlight = null;
          }
          return _cachedPlan;
        })();
        return _planInFlight;
      }

      function getModelCatalog(force = false, debugOrigin = '') { // [DEBUG] debugOrigin
        if (!force && _cachedModelsCatalog.models.length > 0) {
          return Promise.resolve(_cachedModelsCatalog);
        }
        if (_modelsInFlight) {
          return _modelsInFlight;
        }
        if (
          !force &&
          _cachedModelsCatalog.models.length === 0 &&
          _lastModelsFailAtMs > 0 &&
          Date.now() - _lastModelsFailAtMs < FAIL_RETRY_BACKOFF_MS
        ) {
          return Promise.resolve(_cachedModelsCatalog);
        }
        _modelsInFlight = (async () => {
          try {
            const res = await callLsRpc(
              'GetCascadeModelConfigData',
              {},
              4000,
              { origin: debugOrigin || (force ? 'force-catalog' : 'boot-init'), force: Boolean(force) } // [DEBUG]
            );
            if (res !== null) {
              const parsed = parseCascadeModelConfigs(res);
              if (parsed.models.length > 0) {
                _cachedModelsCatalog = {
                  models: parsed.models,
                  defaultModelEnum: parsed.defaultModelEnum,
                  fetchedAtMs: Date.now()
                };
                _lastModelsFailAtMs = 0;
              } else {
                _lastModelsFailAtMs = Date.now();
              }
            } else {
              _lastModelsFailAtMs = Date.now();
            }
          } catch {
            _lastModelsFailAtMs = Date.now();
          } finally {
            _modelsInFlight = null;
          }
          return _cachedModelsCatalog;
        })();
        return _modelsInFlight;
      }

      function ensureStaticBundle(force = false, debugOrigin = 'boot-init') { // [DEBUG] debugOrigin
        return Promise.all([getUserStatus(force, debugOrigin), getModelCatalog(force, debugOrigin)]);
      }

      function _runQuotaFetch(forceRemote, forceOrigin = '') {
        const isForce = Boolean(forceRemote);
        if (_quotaInFlight) {
          if (_quotaInFlight.isForce) {
            if (isForce && forceOrigin === 'turn-end') _quotaInFlight.markTurnForce = true;
            if (isForce && forceOrigin === 'thinking') _quotaInFlight.markThinkForce = true;
            debugRpcAudit.recordSkip('inFlight'); // [DEBUG]
            return _quotaInFlight.promise;
          }
          if (!isForce) {
            debugRpcAudit.recordSkip('inFlight'); // [DEBUG]
            return _quotaInFlight.promise;
          }
        }
        const prevPromise = _quotaInFlight ? _quotaInFlight.promise : null;
        const flight = {
          promise: null,
          isForce,
          markThinkForce: isForce && forceOrigin === 'thinking',
          markTurnForce: isForce && (forceOrigin === 'turn-end' || forceOrigin === 'full')
        };
        flight.promise = (async () => {
          const reqEpoch = _cacheEpoch;
          try {
            if (prevPromise) {
              try { await prevPromise; } catch {}
            }
            if (reqEpoch !== _cacheEpoch) return null;
            const res = await callLsRpc(
              'RetrieveUserQuotaSummary',
              isForce ? { forceRefresh: true } : {},
              5000,
              { origin: forceOrigin || (isForce ? 'force' : 'natural'), force: isForce } // [DEBUG]
            );
            if (reqEpoch !== _cacheEpoch) return null;
            if (res !== null) {
              const summary = parseUserQuotaSummary(res);
              if (summary) {
                const doneAt = Date.now();
                _cachedQuota = { ...summary, fetchedAtMs: doneAt };
                _lastQuotaAtMs = doneAt;
                _lastQuotaFailAtMs = 0;
                if (flight.markThinkForce) _lastThinkForceAtMs = doneAt;
                if (flight.markTurnForce) _lastTurnForceAtMs = doneAt;
                if (typeof _onQuotaUpdatedHook === 'function') {
                  try { _onQuotaUpdatedHook(_cachedQuota, forceOrigin || (isForce ? 'force' : 'natural')); } catch {}
                }
              } else {
                _lastQuotaFailAtMs = Date.now();
              }
            } else {
              _lastQuotaFailAtMs = Date.now();
            }
          } catch {
            _lastQuotaFailAtMs = Date.now();
          } finally {
            if (_quotaInFlight === flight) {
              _quotaInFlight = null;
            }
          }
          return _cachedQuota;
        })();
        _quotaInFlight = flight;
        return flight.promise;
      }

      function getQuotaSnapshot() {
        return _cachedQuota;
      }

      function getPlanSnapshot() {
        return _cachedPlan;
      }

      function getQuotaInfoNatural() {
        const now = Date.now();
        if (_cachedQuota && _lastQuotaAtMs > 0 && now - _lastQuotaAtMs < NATURAL_LOCK_MS) {
          debugRpcAudit.recordSkip('naturalLock'); // [DEBUG]
          return Promise.resolve(_cachedQuota);
        }
        if (_quotaInFlight) {
          debugRpcAudit.recordSkip('inFlight'); // [DEBUG]
          return _quotaInFlight.promise;
        }
        if (!_cachedQuota && _lastQuotaFailAtMs > 0 && now - _lastQuotaFailAtMs < FAIL_RETRY_BACKOFF_MS) {
          debugRpcAudit.recordSkip('failBackoff'); // [DEBUG]
          return Promise.resolve(null);
        }
        return _runQuotaFetch(false, 'natural'); // [DEBUG] origin='natural'
      }

      async function getQuotaForceTurnEnd() {
        if (_quotaInFlight && _quotaInFlight.isForce) {
          _quotaInFlight.markTurnForce = true;
          debugRpcAudit.recordSkip('inFlight'); // [DEBUG]
          return _quotaInFlight.promise;
        }
        if (_cachedQuota && _lastTurnForceAtMs > 0 && Date.now() - _lastTurnForceAtMs < TURN_FORCE_GUARD_MS) {
          debugRpcAudit.recordSkip('turnGuard'); // [DEBUG]
          return _cachedQuota;
        }
        if (_quotaInFlight && !_quotaInFlight.isForce) {
          await _quotaInFlight.promise;
          if (_quotaInFlight && _quotaInFlight.isForce) {
            _quotaInFlight.markTurnForce = true;
            debugRpcAudit.recordSkip('inFlight'); // [DEBUG]
            return _quotaInFlight.promise;
          }
          if (_cachedQuota && _lastTurnForceAtMs > 0 && Date.now() - _lastTurnForceAtMs < TURN_FORCE_GUARD_MS) {
            debugRpcAudit.recordSkip('turnGuard'); // [DEBUG]
            return _cachedQuota;
          }
        }
        return _runQuotaFetch(true, 'turn-end'); // [DEBUG] origin='turn-end'
      }

      async function getQuotaForceAtThinking() {
        const now = Date.now();
        if (_quotaInFlight && _quotaInFlight.isForce) {
          _quotaInFlight.markThinkForce = true;
          debugRpcAudit.recordSkip('inFlight'); // [DEBUG]
          return _quotaInFlight.promise;
        }
        if (_cachedQuota && _lastThinkForceAtMs > 0 && now - _lastThinkForceAtMs < THINK_FORCE_LOCK_MS) {
          debugRpcAudit.recordSkip('thinkLock'); // [DEBUG]
          return _cachedQuota;
        }
        if (_quotaInFlight && !_quotaInFlight.isForce) {
          await _quotaInFlight.promise;
        }
        return _runQuotaFetch(true, 'thinking');
      }

      async function forceRefreshAll() {
        const now = Date.now();
        const elapsed = now - _lastFullForceAtMs;
        if (_lastFullForceAtMs > 0 && elapsed < FULL_FORCE_LOCK_MS && _cachedQuota) {
          debugRpcAudit.recordSkip('fullLock'); // [DEBUG]
          const retryAfterSec = Math.max(1, Math.ceil((FULL_FORCE_LOCK_MS - elapsed) / 1000));
          return { quota: _cachedQuota, plan: getPlanSnapshot(), throttled: true, retryAfterSec };
        }
        _lastFullForceAtMs = now;
        if (_quotaInFlight && !_quotaInFlight.isForce) {
          await _quotaInFlight.promise;
        }
        await Promise.all([
          getUserStatus(true, 'full'), // [DEBUG]
          getModelCatalog(true, 'full'), // [DEBUG]
          _runQuotaFetch(true, 'full')
        ]);
        return { quota: _cachedQuota, plan: getPlanSnapshot(), throttled: false, retryAfterSec: 0 };
      }

      function computeTrajSummaryTtlMs(forceActiveTtl = false) {
        if (forceActiveTtl) return TRAJ_SUMMARY_ACTIVE_TTL_MS;
        if (windowRegistry.areAllWindowsHidden()) return TRAJ_SUMMARY_IDLE_TTL_MS;
        if (_hasGlobalActiveSessionHook() || hasRecentThinkingVisibleConv()) {
          return TRAJ_SUMMARY_ACTIVE_TTL_MS;
        }
        return TRAJ_SUMMARY_IDLE_TTL_MS;
      }

      function _fetchLsTrajectorySummaries(opts = null) {
        const now = Date.now();
        const forceActiveTtl = Boolean(opts && opts.forceActiveTtl);
        const ttlMs = computeTrajSummaryTtlMs(forceActiveTtl);
        if (_cachedLsSummaries.lastOk && _cachedLsSummaries.summaries && now - _cachedLsSummaries.fetchedAt < ttlMs) {
          return Promise.resolve({
            ok: true,
            summaries: _cachedLsSummaries.summaries,
            fetchedAt: _cachedLsSummaries.fetchedAt
          });
        }
        if (_summariesInFlight) {
          return _summariesInFlight;
        }
        _summariesInFlight = (async () => {
          const reqEpoch = _cacheEpoch;
          try {
            const trajRes = await callLsRpc('GetAllCascadeTrajectories', { excludeSubtrajectories: false }, 2500);
            if (reqEpoch !== _cacheEpoch) {
              return { ok: false, summaries: {}, fetchedAt: 0 };
            }
            if (trajRes && trajRes.trajectorySummaries && typeof trajRes.trajectorySummaries === 'object') {
              const rawSummaries = trajRes.trajectorySummaries;
              const filteredSummaries = {};
              for (const k of Object.keys(rawSummaries)) {
                const traj = rawSummaries[k];
                ingestSideParentLinksFromTraj(k, traj);
                if (!isTrackableTrajectory(traj)) continue;
                const normKey = String(k || '').trim().toLowerCase();
                filteredSummaries[UUID_RE.test(normKey) ? normKey : k] = traj;
              }
              const fetchedAt = Date.now();
              _cachedLsSummaries = {
                summaries: filteredSummaries,
                fetchedAt,
                lastOk: true
              };
              return {
                ok: true,
                summaries: _cachedLsSummaries.summaries,
                fetchedAt
              };
            }
          } catch {} finally {
            if (reqEpoch === _cacheEpoch) {
              _summariesInFlight = null;
            }
          }
          if (reqEpoch !== _cacheEpoch) {
            return { ok: false, summaries: {}, fetchedAt: 0 };
          }
          _cachedLsSummaries.lastOk = false;
          return {
            ok: false,
            summaries: _cachedLsSummaries.summaries || {},
            fetchedAt: _cachedLsSummaries.fetchedAt
          };
        })();
        return _summariesInFlight;
      }

      function rememberKnownLsConvState(convId, entry) {
        if (_lastKnownLsConvState.has(convId)) _lastKnownLsConvState.delete(convId);
        else if (_lastKnownLsConvState.size >= MAX_LAST_KNOWN_CONV_STATE) {
          const oldest = _lastKnownLsConvState.keys().next().value;
          if (oldest !== undefined) _lastKnownLsConvState.delete(oldest);
        }
        _lastKnownLsConvState.set(convId, entry);
      }

      async function ensureConvGenMetadata(convId, curSteps, isThinking, forSettlement = false) {
        const now = Date.now();
        const gmCached = _genMetaCache.get(convId);
        if (gmCached && gmCached.data) {
          if (forSettlement) {
            if (
              !gmCached.isThinking &&
              gmCached.steps === curSteps &&
              (gmCached.data.modelLabel || gmCached.data.modelEnum)
            ) {
              return gmCached.data;
            }
          } else if (
            now - gmCached.ts < 3000 &&
            gmCached.steps === curSteps &&
            gmCached.isThinking === isThinking
          ) {
            return gmCached.data;
          }
        }

        const gmRes = await callLsRpc('GetCascadeTrajectoryGeneratorMetadata', {
          cascadeId: convId,
          generatorMetadataOffset: 0,
          includeMessages: false
        }, 3000);
        const list = gmRes && Array.isArray(gmRes.generatorMetadata)
          ? gmRes.generatorMetadata
          : (gmRes && gmRes.data && Array.isArray(gmRes.data.generatorMetadata) ? gmRes.data.generatorMetadata : []);
        let maxContextTokens = 0;
        let estimatedTokensUsed = 0;
        let foundEnum = '';
        let foundLabel = '';
        let foundRawModel = '';
        let rawModelMaxStep = -1;
        let visitedLatestGen = false;
        for (let i = list.length - 1; i >= 0; i--) {
          const item = list[i];
          if (!item) continue;
          const cm = item.chatModel;
          const mEnum =
            (item.plannerConfig &&
              item.plannerConfig.requestedModel &&
              (item.plannerConfig.requestedModel.model || item.plannerConfig.requestedModel.alias)) ||
            (item.plannerConfig && item.plannerConfig.planModel) ||
            (cm && cm.model) ||
            '';
          const respModel = (cm && typeof cm.responseModel === 'string') ? cm.responseModel.trim() : '';
          const mLabel =
            (cm && cm.modelDisplayName) ||
            (item.plannerConfig && item.plannerConfig.modelName) ||
            respModel ||
            '';
          if (!visitedLatestGen && ((mEnum && mEnum !== 'MODEL_UNSPECIFIED') || mLabel || respModel)) {
            visitedLatestGen = true;
            foundRawModel = respModel;
            if (Array.isArray(item.stepIndices) && item.stepIndices.length > 0) {
              for (let si = 0; si < item.stepIndices.length; si++) {
                const sn = Number(item.stepIndices[si]);
                if (Number.isFinite(sn) && sn > rawModelMaxStep) rawModelMaxStep = sn;
              }
            }
          }
          if (!foundEnum && !foundLabel && ((mEnum && mEnum !== 'MODEL_UNSPECIFIED') || mLabel)) {
            foundEnum = mEnum && mEnum !== 'MODEL_UNSPECIFIED' ? String(mEnum) : '';
            foundLabel = mLabel ? String(mLabel) : '';
          }
          if (cm) {
            const cwm = cm.chatStartMetadata && cm.chatStartMetadata.contextWindowMetadata;
            if (cwm) {
              if (!maxContextTokens && Number(cwm.maxContextTokens) > 0) {
                maxContextTokens = Number(cwm.maxContextTokens);
              }
              if (!estimatedTokensUsed && Number(cwm.estimatedTokensUsed) > 0) {
                estimatedTokensUsed = Number(cwm.estimatedTokensUsed);
              }
            }
          }
          if ((foundEnum || foundLabel) && maxContextTokens > 0) break;
        }

        if (foundEnum && !lookupModelByAny(foundEnum)) {
          if (_cachedModelsCatalog.models.length === 0) {
            await getModelCatalog(false, 'catalog-init'); // [DEBUG]
          } else if (Date.now() - _lastUnknownModelProbeAtMs >= UNKNOWN_MODEL_PROBE_MS) {
            _lastUnknownModelProbeAtMs = Date.now();
            await getModelCatalog(true, 'model-probe'); // [DEBUG]
          }
        }

        let modelEnum = foundEnum;
        let modelLabel = foundLabel || lookupModelLabel(foundEnum) || foundEnum;
        if (foundEnum || foundLabel) {
          const catalogHit =
            (foundEnum && lookupModelByAny(foundEnum)) ||
            (foundLabel && lookupModelByAny(foundLabel)) ||
            null;
          if (catalogHit) {
            modelEnum = catalogHit.modelEnum;
            modelLabel = catalogHit.label;
          }
        }

        const prevData = gmCached && gmCached.data ? gmCached.data : null;
        const hasFreshRpc = gmRes !== null;
        const gm = {
          maxContextTokens: maxContextTokens || (prevData ? prevData.maxContextTokens : 0),
          estimatedTokensUsed: estimatedTokensUsed || (prevData ? prevData.estimatedTokensUsed : 0),
          modelLabel: modelLabel || (prevData ? prevData.modelLabel : ''),
          modelEnum: modelEnum || (prevData ? prevData.modelEnum : ''),
          rawModel: hasFreshRpc ? foundRawModel : (prevData ? (prevData.rawModel || '') : ''),
          rawModelMaxStep: hasFreshRpc
            ? rawModelMaxStep
            : (prevData && typeof prevData.rawModelMaxStep === 'number' ? prevData.rawModelMaxStep : -1)
        };
        if (gmRes !== null) {
          if (_genMetaCache.has(convId)) _genMetaCache.delete(convId);
          else if (_genMetaCache.size >= MAX_GEN_META_CACHE) {
            const oldestKey = _genMetaCache.keys().next().value;
            if (oldestKey !== undefined) _genMetaCache.delete(oldestKey);
          }
          _genMetaCache.set(convId, { ts: Date.now(), steps: curSteps, isThinking: Boolean(isThinking), data: gm });
        }
        return gm;
      }

      async function getContextInfo(reqConvId, preFetchedSummariesRes = null) {
        if (!_cachedPlan && (_lastPlanFailAtMs === 0 || Date.now() - _lastPlanFailAtMs >= FAIL_RETRY_BACKOFF_MS)) {
          void ensureStaticBundle(false, 'lazy-boot'); // [DEBUG]
        }
        const convId = (reqConvId && UUID_RE.test(String(reqConvId).trim())) ? String(reqConvId).trim().toLowerCase() : '';
        if (!convId) return null;

        const summariesRes = preFetchedSummariesRes || (await _fetchLsTrajectorySummaries());
        const now = Date.now();
        const parsed = parseTranscript(convId);
        let terminalState = 'ok';
        let currentPhase = 'idle';

        if (summariesRes && summariesRes.ok) {
          const summaries = summariesRes.summaries || {};
          const traj = summaries[convId] || null;
          if (traj) {
            if (Number(traj.stepCount) > parsed.steps) parsed.steps = Number(traj.stepCount);
            const ev = evaluateTrajectoryState(traj, parsed);
            currentPhase = ev.phase;
            parsed.isThinking = ev.isThinking;
            parsed.waitState = ev.waitState;
            terminalState = ev.terminalState;
            rememberKnownLsConvState(convId, {
              phase: currentPhase,
              isThinking: parsed.isThinking,
              waitState: parsed.waitState || '',
              terminalState,
              steps: parsed.steps,
              ts: now
            });
            if (ev.phase === 'idle' && !isBareUnstartedUserInput(parsed) && typeof _onIdleParsedSnapshotHook === 'function') {
              try { _onIdleParsedSnapshotHook(convId, parsed); } catch {}
            }
          } else {
            const ev = evaluateTrajectoryState(null, parsed);
            currentPhase = 'idle';
            parsed.isThinking = false;
            parsed.waitState = '';
            terminalState = ev.terminalState;
          }
        } else {
          // Transient LS failure: freeze to last known online LS state (15s TTL) instead of blind transcript guess
          const frozen = _lastKnownLsConvState.get(convId);
          if (frozen && now - frozen.ts <= LS_STATE_FREEZE_TTL_MS) {
            currentPhase = frozen.phase || (frozen.waitState ? 'interrupt' : (frozen.isThinking ? 'working' : 'idle'));
            parsed.isThinking = frozen.isThinking;
            parsed.waitState = frozen.waitState;
            if (frozen.steps > parsed.steps) parsed.steps = frozen.steps;
            terminalState = frozen.terminalState;
          } else if (
            summariesRes &&
            summariesRes.summaries &&
            summariesRes.summaries[convId] &&
            summariesRes.fetchedAt > 0 &&
            now - summariesRes.fetchedAt <= LS_STATE_FREEZE_TTL_MS
          ) {
            const cachedTraj = summariesRes.summaries[convId];
            if (Number(cachedTraj.stepCount) > parsed.steps) parsed.steps = Number(cachedTraj.stepCount);
            const ev = evaluateTrajectoryState(cachedTraj, parsed);
            currentPhase = ev.phase;
            parsed.isThinking = ev.isThinking;
            parsed.waitState = ev.waitState;
            terminalState = ev.terminalState;
          } else {
            const ev = evaluateTrajectoryState(null, parsed);
            currentPhase = 'idle';
            parsed.isThinking = false;
            parsed.waitState = '';
            terminalState = ev.terminalState;
          }
        }

        const gm = await ensureConvGenMetadata(convId, parsed.steps, parsed.isThinking, false);

        const ctxTok = (parsed.postCompactPending || parsed.contextTokens > 0)
          ? parsed.contextTokens
          : (gm.estimatedTokensUsed || 0);
        const modelHint = `${gm.modelLabel || ''} ${gm.modelEnum || ''}`.trim();
        const rawSrvMax = gm.maxContextTokens || 0;
        const ctxMax = (modelHint && CLAUDE_FAMILY_RE.test(modelHint))
          ? rawSrvMax
          : ((modelHint && GEMINI_FAMILY_RE.test(modelHint)) ? GEMINI_FIXED_CONTEXT_MAX : rawSrvMax);
        const zeroConvPct = (parsed.steps === 0 && ctxTok === 0) ? 0 : null;
        const contextSource = rawSrvMax > 0 ? 'server' : ((parsed.steps === 0 && ctxTok === 0) ? 'none' : 'observed');

        const activeWorkMs = (parsed.isThinking || parsed.waitState) && typeof _getActiveTurnWorkMsHook === 'function'
          ? _getActiveTurnWorkMsHook(convId, now)
          : 0;

        return {
          id: convId,
          phase: currentPhase,
          isThinking: parsed.isThinking,
          waitState: parsed.waitState || '',
          terminalState,
          workMs: activeWorkMs,
          lastActMs: parsed.lastActMs || 0,
          modelEnum: gm.modelEnum || '',
          modelLabel: gm.modelLabel || '',
          rawModel: gm.rawModel || '',
          rounds: parsed.rounds,
          steps: parsed.steps,
          totalTokens: parsed.totalTokens,
          inputTokens: parsed.inputTokens,
          cacheReadTokens: parsed.cacheReadTokens,
          outputTokens: parsed.outputTokens,
          cacheHitPct: parsed.cacheHitPct,
          contextTokens: ctxTok,
          contextMaxTokens: ctxMax,
          contextPct: ctxMax > 0 ? Math.min(100, Math.round((ctxTok / ctxMax) * 1000) / 10) : zeroConvPct,
          contextSource,
          compactions: parsed.compactions
        };
      }

      function getCachedSummariesMap() {
        return _cachedLsSummaries && _cachedLsSummaries.summaries ? _cachedLsSummaries.summaries : null;
      }

      function clearConvRollbackCaches(rawConvId) {
        const cid = typeof rawConvId === 'string' ? rawConvId.trim().toLowerCase() : '';
        if (!cid) return;
        _genMetaCache.delete(cid);
        _lastKnownLsConvState.delete(cid);
      }

      function resetRuntimeCachesForSleep() {
        _cacheEpoch += 1;
        _cachedQuota = null;
        _lastQuotaAtMs = 0;
        _lastQuotaFailAtMs = 0;
        _quotaInFlight = null;
        _cachedLsSummaries = { summaries: null, fetchedAt: 0, lastOk: false };
        _summariesInFlight = null;
        _lastKnownLsConvState.clear();
        _sideParentByChildMap.clear();
        _lsConnState = createInitialLsConnState();
      }

      return {
        getUserStatus,
        getModelCatalog,
        getDefaultModelEnum,
        lookupModelByAny,
        hasRecentThinkingVisibleConv,
        ensureStaticBundle,
        getQuotaSnapshot,
        getPlanSnapshot,
        getLsHealthSnapshot,
        getQuotaInfoNatural,
        getQuotaForceTurnEnd,
        getQuotaForceAtThinking,
        forceRefreshAll,
        fetchTrajectorySummaries: _fetchLsTrajectorySummaries,
        getCachedSummariesMap,
        clearConvRollbackCaches,
        resetRuntimeCachesForSleep,
        ensureConvGenMetadata,
        getContextInfo
      };
    })();

    // --- Cross-Session Global Tracker (bgTracker) & Unified Turn Settlement Ledger ---
    const bgTracker = (() => {
      const MAX_RECENT_REPORTS = 100;
      const MAX_BG_EVENTS = 16;
      const BG_INTERRUPT_COOLDOWN_MS = 1500;
      const DELAYED_HIST_MTIME_LIMIT_MS = 5000;
      const SIDE_START_SOUND_WINDOW_MS = 3000;
      const FG_SETTLE_HEADSTART_MS = 650;
      const BG_TRANSCRIPT_FLUSH_GRACE_MS = 350;
      const PREV_SETTLED_REUSE_WINDOW_MS = 15000;
      const UNSTARTED_INPUT_ABANDON_MS = 60000;

      let _sleepEpoch = 0;
      let _isBootSeeded = false;
      const _knownStepMap = new Map();           // convId -> number
      const _bgMap = new Map();                  // convId -> { convId, state, projectName, stepIndex, updatedAtMs }
      const _idleSnapMap = new Map();            // convId -> { rounds, steps, totalTokens, contextTokens, cacheHitPct }
      const _activeTurns = new Map();            // convId -> TurnEntry
      const _settleInFlightMap = new Map();      // convId -> Promise<ReportItem | null>
      const _lastSettledMap = new Map();         // convId -> { key: string, report: ReportItem }
      const _idleGraceSinceMap = new Map();      // convId -> firstIdleObservedMs
      const _lastInterruptEventAtMap = new Map();// convId -> lastEmittedMs
      const _knownSideInputMap = new Map();      // sideConvId -> { inputStep: number, rounds: number }
      const _rollbackSeqMap = new Map();         // convId -> number (monotonic rollback generation)
      const _quotaWatermark = new Map();         // groupKey -> { used5h, reset5h, usedWeek, resetWeek }
      const _settledSeqByGroup = Object.create(null);
      const _settlingTurns = new Map();          // convId -> TurnEntry (Pop-Before-Await RPC window)
      let _pendingClusterReports = [];           // ReportItem[] (unsealed Gemini merged reports in active cluster)

      const _recentReports = [];
      let _reportsRev = 0;
      let _cloudQuotaStarState = '';
      const _bgEvents = [];
      let _bgEventSeq = 0;

      function clearCloudStar() {
        if (_cloudQuotaStarState) {
          _cloudQuotaStarState = '';
        }
      }

      function handleConvRollback(rawConvId, newSteps) {
        const cid = typeof rawConvId === 'string' ? rawConvId.trim().toLowerCase() : '';
        if (!cid) return;
        _rollbackSeqMap.set(cid, (_rollbackSeqMap.get(cid) || 0) + 1);
        _idleSnapMap.delete(cid);
        _lastSettledMap.delete(cid);
        _idleGraceSinceMap.delete(cid);
        _knownSideInputMap.delete(cid);
        if (_knownStepMap.has(cid)) {
          _knownStepMap.set(cid, Math.max(0, Number(newSteps) || 0));
        }
      }

      function pushBgEvent(type, convId, ts = Date.now()) {
        const ev = {
          seq: ++_bgEventSeq,
          type,
          convId,
          ts
        };
        _bgEvents.push(ev);
        if (_bgEvents.length > MAX_BG_EVENTS) {
          _bgEvents.splice(0, _bgEvents.length - MAX_BG_EVENTS);
        }
        return ev;
      }

      function onQuotaUpdated(quotaSummary, origin = '') {
        const curPrefs = getCachedPrefs();
        if (curPrefs.enabled === false || curPrefs.minimized === true) return;
        if (!quotaSummary || !Array.isArray(quotaSummary.groups)) return;
        const isTurnEndOrigin = origin === 'turn-end';
        const isThinkingOrigin = origin === 'thinking';
        const isClusterIdle =
          !hasActiveWork() &&
          _activeTurns.size === 0 &&
          _settleInFlightMap.size === 0 &&
          !lsBridgeManager.hasRecentThinkingVisibleConv();
        for (const g of quotaSummary.groups) {
          if (!g || !g.key) continue;
          const buckets = Array.isArray(g.buckets) ? g.buckets : [];
          const b5 = buckets.find((b) => b.windowKind === '5h') || buckets[0] || null;
          const bW = buckets.find((b) => b.windowKind === 'weekly') || null;
          const nextWm = {
            used5h: extractBucketUsedPct(b5),
            reset5h: (b5 && Number(b5.resetMs)) || 0,
            usedWeek: extractBucketUsedPct(bW),
            resetWeek: (bW && Number(bW.resetMs)) || 0
          };
          if (!_quotaWatermark.has(g.key)) {
            if (!isTurnEndOrigin) {
              _quotaWatermark.set(g.key, nextWm);
            }
            continue;
          }
          if (isClusterIdle && !isTurnEndOrigin && !isThinkingOrigin) {
            const prevWm = _quotaWatermark.get(g.key);
            _quotaWatermark.set(g.key, nextWm);
            if (prevWm && doesQuotaGroupMatchFamily(g, 'gemini')) {
              const rawDelta5h = (prevWm.used5h !== null && nextWm.used5h !== null)
                ? round1(prevWm.used5h - nextWm.used5h)
                : 0;
              const rawDeltaWeek = (prevWm.usedWeek !== null && nextWm.usedWeek !== null)
                ? round1(prevWm.usedWeek - nextWm.usedWeek)
                : 0;
              const isReset5h = rawDelta5h >= 0.1 && (
                nextWm.used5h <= 0.1 ||
                (prevWm.reset5h > 0 && nextWm.reset5h > prevWm.reset5h + 60000)
              );
              const isResetWeek = rawDeltaWeek >= 0.1 && (
                nextWm.usedWeek <= 0.1 ||
                (prevWm.resetWeek > 0 && nextWm.resetWeek > prevWm.resetWeek + 60000)
              );
              const prefs = getCachedPrefs();
              if (prefs.cloudQuotaDetect !== false) {
                const allowReset = prefs.cloudQuotaReset !== false;
                const eff5h = (isReset5h && !allowReset) ? 0 : rawDelta5h;
                const effWeek = (isResetWeek && !allowReset) ? 0 : rawDeltaWeek;
                const has5h = Math.abs(eff5h) >= 0.1;
                const hasWeek = Math.abs(effWeek) >= 0.1;
                if (has5h || hasWeek) {
                  const cloudDir = ((has5h && eff5h < 0) || (hasWeek && effWeek < 0)) ? 'down' : 'up';
                  const nowMs = Date.now();
                  _reportsRev += 1;
                  _recentReports.unshift({
                    id: `cloud:${nowMs}:${_reportsRev}`,
                    kind: 'cloud',
                    finishedAtMs: nowMs,
                    cloudDelta5h: has5h ? eff5h : null,
                    cloudDeltaWeek: hasWeek ? effWeek : null,
                    cloudDir
                  });
                  if (_recentReports.length > MAX_RECENT_REPORTS) {
                    _recentReports.length = MAX_RECENT_REPORTS;
                  }
                  if (prefs.cloudQuotaStar !== false) {
                    _cloudQuotaStarState = cloudDir === 'up' ? 'cloud_up' : 'cloud_down';
                  }
                }
              }
            }
          }
        }
      }

      function recordIdleSnapshotIfClean(convId, parsed) {
        if (
          !convId ||
          !parsed ||
          isBareUnstartedUserInput(parsed) ||
          !_knownStepMap.has(convId) ||
          _activeTurns.has(convId) ||
          _settleInFlightMap.has(convId) ||
          _idleGraceSinceMap.has(convId)
        ) {
          return;
        }
        const knownSteps = _knownStepMap.get(convId);
        if (parsed.steps > knownSteps) return;
        _idleSnapMap.set(convId, {
          rounds: parsed.rounds || 0,
          steps: parsed.steps || 0,
          totalTokens: parsed.totalTokens || 0,
          contextTokens: parsed.contextTokens || 0,
          cacheHitPct: parsed.cacheHitPct
        });
      }

      function resolveTurnBaseline(convId, curSteps, preParsed = null, strictStepLt = false) {
        const snap = _idleSnapMap.get(convId);
        const parsed = preParsed || parseTranscript(convId);
        const rb = parsed && parsed.roundBase ? parsed.roundBase : null;
        const snapStepValid = snap
          ? (strictStepLt ? snap.steps < curSteps : snap.steps <= curSteps)
          : false;
        if (snapStepValid) {
          const rbIsNewer = Boolean(
            rb && (
              (typeof rb.round === 'number' && rb.round > (snap.rounds || 0) + 1) ||
              ((rb.totalTokens || 0) > (snap.totalTokens || 0))
            )
          );
          if (!rbIsNewer) {
            return {
              totalTokens: snap.totalTokens || 0,
              contextTokens: snap.contextTokens || 0,
              cacheHitPct: snap.cacheHitPct !== undefined ? snap.cacheHitPct : null,
              hasSource: true
            };
          }
        }
        if (rb) {
          return {
            totalTokens: rb.totalTokens || 0,
            contextTokens: rb.contextTokens === null ? null : (rb.contextTokens || 0),
            cacheHitPct: rb.cacheHitPct !== undefined ? rb.cacheHitPct : null,
            hasSource: true
          };
        }
        return { totalTokens: 0, contextTokens: 0, cacheHitPct: null, hasSource: false };
      }

      function countSideUserTurnsFromParsed(parsed, traj) {
        const tsList = parsed && Array.isArray(parsed.userRoundTimestamps) ? parsed.userRoundTimestamps : [];
        const forkCreatedMs = parseProtoTimestampMs(traj && traj.createdTime);
        if (forkCreatedMs > 0 && tsList.length > 0) {
          return tsList.filter((ts) => ts >= forkCreatedMs - 2000).length;
        }
        return (parsed && parsed.rounds) || 0;
      }

      function readSideUserTurnCount(cid, traj) {
        return countSideUserTurnsFromParsed(parseTranscript(cid), traj);
      }

      function parseOptionalStepIndex(val) {
        if (val === undefined || val === null || val === '') return -1;
        const n = Number(val);
        return Number.isFinite(n) && n >= 0 ? Math.floor(n) : -1;
      }

      function extractSideLiveInputState(traj) {
        if (!traj || typeof traj !== 'object') {
          return { hasLsField: false, ownInputStep: -1, rawInputStep: -1, inputMs: 0, createdMs: 0 };
        }
        const rawInputStep = parseOptionalStepIndex(traj.lastUserInputStepIndex);
        const inputMs = parseProtoTimestampMs(traj.lastUserInputTime);
        const createdMs = parseProtoTimestampMs(traj.createdTime);
        const hasLsField = rawInputStep >= 0 || inputMs > 0;
        let ownInputStep = rawInputStep;
        if (rawInputStep >= 0 && createdMs > 0 && inputMs > 0 && inputMs < createdMs - 500) {
          ownInputStep = -1;
        }
        return { hasLsField, ownInputStep, rawInputStep, inputMs, createdMs };
      }

      function advanceKnownSideInputWatermark(cid, traj, minRounds = 0) {
        if (!cid) return;
        const ls = extractSideLiveInputState(traj);
        const prev = _knownSideInputMap.get(cid);
        const nextInputStep = prev ? Math.max(prev.inputStep, ls.ownInputStep) : ls.ownInputStep;
        const nextRounds = Math.max(prev ? prev.rounds : 0, Math.max(0, Number(minRounds) || 0));
        _knownSideInputMap.set(cid, { inputStep: nextInputStep, rounds: nextRounds });
      }

      function seedKnownSideInputFromExisting(cid, traj) {
        if (!cid) return;
        const ls = extractSideLiveInputState(traj);
        const rounds = ls.hasLsField
          ? (ls.ownInputStep >= 0 ? 1 : 0)
          : readSideUserTurnCount(cid, traj);
        _knownSideInputMap.set(cid, {
          inputStep: ls.ownInputStep,
          rounds: Math.max(0, rounds)
        });
      }

      function consumeNewSideUserInput(cid, traj) {
        if (!cid) return false;
        const ls = extractSideLiveInputState(traj);
        const prev = _knownSideInputMap.get(cid);
        if (!prev) {
          if (ls.hasLsField) {
            const effStep = ls.ownInputStep >= 0 ? ls.ownInputStep : ls.rawInputStep;
            _knownSideInputMap.set(cid, { inputStep: effStep, rounds: 1 });
            return true;
          }
          const curRounds = readSideUserTurnCount(cid, traj);
          _knownSideInputMap.set(cid, { inputStep: -1, rounds: Math.max(1, curRounds) });
          return true;
        }
        if (ls.hasLsField) {
          if (ls.ownInputStep >= 0 && ls.ownInputStep > prev.inputStep) {
            _knownSideInputMap.set(cid, {
              inputStep: ls.ownInputStep,
              rounds: Math.max(1, prev.rounds + 1)
            });
            return true;
          }
          return false;
        }
        const curRounds = readSideUserTurnCount(cid, traj);
        if (curRounds > prev.rounds) {
          _knownSideInputMap.set(cid, {
            inputStep: prev.inputStep,
            rounds: curRounds
          });
          return true;
        }
        return false;
      }

      function createTurnEntry(convId, liveState, curSteps, now, preParsed = null, traj = null, bootSeeded = false) {
        const isSide = isSideQuestionTrajectory(traj);
        const parentConvId = isSide ? resolveSideParentConvId(convId, traj) : '';
        return {
          convId,
          isSide,
          parentConvId,
          base: resolveTurnBaseline(convId, curSteps, preParsed, liveState === 'idle'),
          startedAtMs: now,
          lastWorkTickMs: liveState === 'working' ? now : 0,
          accumWorkMs: 0,
          overlapped: false,
          startSettledSeqByGroup: { ..._settledSeqByGroup },
          sideStartPending: false,
          sideStartDone: Boolean(bootSeeded || liveState === 'idle')
        };
      }

      function syncOverlapFlags() {
        const distinctConvs = new Set(_activeTurns.keys());
        for (const cid of _settleInFlightMap.keys()) {
          distinctConvs.add(cid);
        }
        for (const cid of _settlingTurns.keys()) {
          distinctConvs.add(cid);
        }
        if (distinctConvs.size >= 2) {
          for (const entry of _activeTurns.values()) {
            entry.overlapped = true;
          }
          for (const entry of _settlingTurns.values()) {
            entry.overlapped = true;
          }
        }
      }

      function maybeAnchorFirstTurnQuota(prevActiveCount) {
        if (prevActiveCount === 0 && _activeTurns.size >= 1) {
          if (lsBridgeManager.getQuotaSnapshot() === null) {
            const prefs = getCachedPrefs();
            const effMode = prefs.turnCostBubble === false ? 'off' : (prefs.turnQuotaMode || 'standard');
            if (effMode !== 'off') {
              void lsBridgeManager.getQuotaInfoNatural();
            }
          }
        }
      }

      function hasActiveWork() {
        if (_activeTurns.size > 0 || _settleInFlightMap.size > 0) return true;
        for (const item of _bgMap.values()) {
          if (item.state === 'working' || item.state === 'side_working' || item.state === 'interrupt') return true;
        }
        return false;
      }

      function sealClusterIfDrained(force = false) {
        if (!force && hasActiveWork()) return;
        if (_pendingClusterReports.length === 0) return;
        const items = _pendingClusterReports;
        _pendingClusterReports = [];
        if (items.length < 2) return;

        let minStartMs = Infinity;
        let maxEndMs = 0;
        let sum5h = 0;
        let sumWeek = 0;
        let has5h = false;
        let hasWeek = false;

        for (const r of items) {
          if (!r || typeof r !== 'object') continue;
          const endMs = Number(r.finishedAtMs) || 0;
          const workMs = Math.max(0, Number(r.workMs) || 0);
          const rawStart = Number(r.startedAtMs) > 0 ? Number(r.startedAtMs) : endMs;
          const effStart = endMs > 0 ? Math.min(rawStart, Math.max(0, endMs - workMs)) : rawStart;
          if (effStart > 0 && effStart < minStartMs) minStartMs = effStart;
          if (endMs > maxEndMs) maxEndMs = endMs;

          if (!r.quotaHidden) {
            if (r.delta5h !== null && r.delta5h !== undefined && Number.isFinite(Number(r.delta5h))) {
              has5h = true;
              sum5h += Math.max(0, Number(r.delta5h));
            }
            if (r.deltaWeek !== null && r.deltaWeek !== undefined && Number.isFinite(Number(r.deltaWeek))) {
              hasWeek = true;
              sumWeek += Math.max(0, Number(r.deltaWeek));
            }
          }
        }

        const spanMs = (maxEndMs > 0 && Number.isFinite(minStartMs) && maxEndMs >= minStartMs)
          ? Math.round(maxEndMs - minStartMs)
          : 0;

        const summary = Object.freeze({
          count: items.length,
          spanMs,
          sum5h: has5h ? round1(sum5h) : null,
          sumWeek: hasWeek ? round1(sumWeek) : null
        });

        for (const r of items) {
          if (r && typeof r === 'object') {
            r.clusterSummary = summary;
          }
        }
        _reportsRev += 1;
      }

      function getActiveTurnWorkMs(rawConvId, now = Date.now()) {
        const cid = typeof rawConvId === 'string' ? rawConvId.trim().toLowerCase() : '';
        const te = cid ? _activeTurns.get(cid) : null;
        if (!te) return 0;
        let ms = te.accumWorkMs || 0;
        if (te.lastWorkTickMs > 0) {
          ms += Math.max(0, now - te.lastWorkTickMs);
        }
        return Math.max(0, Math.round(ms));
      }

      async function settleTurn(rawConvId, opts = {}) {
        const convId = (typeof rawConvId === 'string' && UUID_RE.test(rawConvId.trim()))
          ? rawConvId.trim().toLowerCase()
          : '';
        if (!convId) return null;

        const existingFlight = _settleInFlightMap.get(convId);
        if (existingFlight) {
          let rep = null;
          try {
            rep = await existingFlight;
          } catch {}
          if (!_activeTurns.has(convId)) {
            if (rep && opts && typeof opts.fgWorkMs === 'number' && opts.fgWorkMs > rep.workMs) {
              rep.workMs = Math.round(opts.fgWorkMs);
            }
            if (rep && opts && opts.isBackground === false) {
              rep.isBg = false;
            }
            if (rep && opts && opts.fromForeground) {
              const lastEntry = _lastSettledMap.get(convId);
              if (lastEntry && lastEntry.report === rep) {
                lastEntry.fgConsumed = true;
              }
            }
            return rep;
          }
        }

        const settleEpoch = _sleepEpoch;
        let settlingEntry = null;
        const runPromise = (async () => {
          if (settleEpoch !== _sleepEpoch) return null;
          const now = Date.now();
          let traj = (opts && opts.traj && typeof opts.traj === 'object') ? opts.traj : null;
          if (!traj) {
            const sumRes = await lsBridgeManager.fetchTrajectorySummaries({ forceActiveTtl: true });
            if (settleEpoch !== _sleepEpoch) return null;
            if (sumRes && sumRes.ok && sumRes.summaries && sumRes.summaries[convId]) {
              traj = sumRes.summaries[convId];
            }
          }
          const cachedMeta = _convMetaCache.get(convId);
          if ((traj && isOrchestratorSubagentTrajectory(traj)) || (cachedMeta && cachedMeta.isSubagent)) {
            return null;
          }
          if (traj && evaluateTrajectoryState(traj, null).phase !== 'idle') {
            if (opts && opts.outMeta && typeof opts.outMeta === 'object') {
              opts.outMeta.stillActive = true;
            }
            return null;
          }

          const existingTurn = _activeTurns.get(convId) || null;
          const hasObservedTurn = Boolean(existingTurn || (opts && opts.fromForeground));
          const isSide = Boolean(
            (opts && opts.isSide) ||
            isSideQuestionTrajectory(traj) ||
            (existingTurn && existingTurn.isSide)
          );
          const parentConvId = isSide
            ? (resolveSideParentConvId(convId, traj) || (opts && opts.parentConvId) || (existingTurn && existingTurn.parentConvId) || '')
            : '';

          const parsed = parseTranscript(convId);
          const finalSteps = Math.max(
            parsed.steps || 0,
            traj && Number(traj.stepCount) > 0 ? Number(traj.stepCount) : 0
          );
          let finalRounds = parsed.rounds || (finalSteps > 0 ? 1 : 0);
          let sideUserCount = 0;
          if (isSide) {
            sideUserCount = countSideUserTurnsFromParsed(parsed, traj);
            const forkCreatedMs = parseProtoTimestampMs(traj && traj.createdTime);
            if (forkCreatedMs > 0 && Array.isArray(parsed.userRoundTimestamps) && parsed.userRoundTimestamps.length > 0) {
              if (sideUserCount > 0) {
                finalRounds = sideUserCount;
              }
            }
          }
          const evalSt = evaluateTrajectoryState(traj, parsed, { hasObservedTurn });
          if (evalSt.phase !== 'idle') {
            if (opts && opts.outMeta && typeof opts.outMeta === 'object') {
              opts.outMeta.stillActive = true;
            }
            return null;
          }
          const terminalState = evalSt.terminalState;
          if (!existingTurn && isBareUnstartedUserInput(parsed) && terminalState === 'ok') {
            return null;
          }
          const settledKey = `${finalSteps}:${finalRounds}:${terminalState}`;

          const prevSettled = _lastSettledMap.get(convId);
          if (prevSettled && prevSettled.key === settledKey) {
            _activeTurns.delete(convId);
            _idleGraceSinceMap.delete(convId);
            _knownStepMap.set(convId, Math.max(_knownStepMap.get(convId) || 0, finalSteps));
            if (isSide) {
              advanceKnownSideInputWatermark(convId, traj, Math.max(sideUserCount, 1));
            }
            const prevFinishedAt = Number(prevSettled.report && prevSettled.report.finishedAtMs) || 0;
            if (
              !prevFinishedAt ||
              now - prevFinishedAt > PREV_SETTLED_REUSE_WINDOW_MS ||
              (prevSettled.fgConsumed && opts && opts.fromForeground)
            ) {
              return null;
            }
            if (opts && opts.fromForeground) {
              prevSettled.fgConsumed = true;
            }
            if (opts && typeof opts.fgWorkMs === 'number' && opts.fgWorkMs > prevSettled.report.workMs) {
              prevSettled.report.workMs = Math.round(opts.fgWorkMs);
            }
            if (opts && opts.isBackground === false) {
              prevSettled.report.isBg = false;
            }
            return prevSettled.report;
          }

          let turnEntry = existingTurn;
          if (!turnEntry) {
            let hasStepCatchup = false;
            if (_knownStepMap.has(convId)) {
              hasStepCatchup = finalSteps > _knownStepMap.get(convId);
            } else if (finalSteps > 0) {
              const actMs = Math.max(getTranscriptMtimeMs(convId), parseProtoTimestampMs(traj && traj.lastModifiedTime));
              if (actMs > 0 && now - actMs <= DELAYED_HIST_MTIME_LIMIT_MS) {
                hasStepCatchup = true;
              } else {
                _knownStepMap.set(convId, finalSteps);
              }
            }
            if (!hasStepCatchup) {
              return null;
            }
            const otherSettling = _settleInFlightMap.size - (_settleInFlightMap.has(convId) ? 1 : 0);
            const hadOtherActive = (_activeTurns.size + Math.max(0, otherSettling)) >= 1;
            turnEntry = createTurnEntry(convId, 'idle', finalSteps, now, parsed, traj);
            if (hadOtherActive) {
              turnEntry.overlapped = true;
              for (const other of _activeTurns.values()) {
                other.overlapped = true;
              }
              for (const other of _settlingTurns.values()) {
                other.overlapped = true;
              }
            }
          } else if (!turnEntry.base.hasSource && parsed.roundBase) {
            turnEntry.base = resolveTurnBaseline(convId, finalSteps, parsed, true);
          }

          // Pop Before Await: release active slot immediately before slow metadata/cloud RPCs
          const myRollbackSeq = _rollbackSeqMap.get(convId) || 0;
          if (turnEntry.lastWorkTickMs > 0) {
            turnEntry.accumWorkMs += Math.max(0, now - turnEntry.lastWorkTickMs);
            turnEntry.lastWorkTickMs = 0;
          }
          _activeTurns.delete(convId);
          settlingEntry = turnEntry;
          _settlingTurns.set(convId, turnEntry);
          _idleGraceSinceMap.delete(convId);
          if ((_rollbackSeqMap.get(convId) || 0) === myRollbackSeq) {
            _knownStepMap.set(convId, Math.max(_knownStepMap.get(convId) || 0, finalSteps));
            if (isSide) {
              advanceKnownSideInputWatermark(convId, traj, Math.max(sideUserCount, 1));
            }
            _idleSnapMap.set(convId, {
              rounds: parsed.rounds || finalRounds,
              steps: finalSteps,
              totalTokens: Number(parsed.totalTokens) || 0,
              contextTokens: Number(parsed.contextTokens) || 0,
              cacheHitPct: parsed.cacheHitPct !== null && parsed.cacheHitPct !== undefined
                ? Math.max(0, Math.min(100, Number(parsed.cacheHitPct)))
                : null
            });
          }

          let gm = {
            maxContextTokens: 0,
            estimatedTokensUsed: 0,
            modelLabel: '',
            modelEnum: '',
            rawModel: '',
            rawModelMaxStep: -1
          };
          try {
            const fetchedGm = await lsBridgeManager.ensureConvGenMetadata(convId, finalSteps, false, true);
            if (fetchedGm && typeof fetchedGm === 'object') {
              gm = fetchedGm;
            }
          } catch {}
          if (settleEpoch !== _sleepEpoch) return null;

          let resolvedModelLabel = normalizeSingleLineText(gm.modelLabel || '');
          let modelHint = `${gm.modelLabel || ''} ${gm.modelEnum || ''}`.trim();
          if (!modelHint || !resolvedModelLabel) {
            const defEnum = lsBridgeManager.getDefaultModelEnum();
            const defHit = defEnum ? lsBridgeManager.lookupModelByAny(defEnum) : null;
            if (!resolvedModelLabel && defHit && defHit.label) {
              resolvedModelLabel = normalizeSingleLineText(defHit.label);
            }
            if (!modelHint) {
              modelHint = defHit ? `${defHit.label} ${defHit.modelEnum}` : defEnum;
            }
          }
          const rawFamily = classifyModelFamilyText(modelHint);
          const targetFamily = rawFamily && rawFamily !== 'unknown' ? rawFamily : 'gemini';

          const prefs = getCachedPrefs();
          const effectiveQuotaMode = prefs.turnCostBubble === false ? 'off' : (prefs.turnQuotaMode || 'standard');
          let quotaRpcThrew = false;
          try {
            if (effectiveQuotaMode === 'standard') {
              await lsBridgeManager.getQuotaForceTurnEnd();
            } else if (effectiveQuotaMode === 'cache') {
              await lsBridgeManager.getQuotaInfoNatural();
            }
          } catch {
            quotaRpcThrew = true;
          }
          if (settleEpoch !== _sleepEpoch) return null;

          const quota = lsBridgeManager.getQuotaSnapshot();
          const groups = quota && Array.isArray(quota.groups) ? quota.groups : [];
          const matchedGrp = rawFamily === 'unknown'
            ? null
            : (groups.find((g) => doesQuotaGroupMatchFamily(g, targetFamily)) || null);
          const isFastFail =
            rawFamily === 'unknown' ||
            (groups.length > 0 && !matchedGrp) ||
            (!gm.modelLabel && !gm.modelEnum && (parsed.totalTokens || 0) === 0 && terminalState !== 'ok');

          const mFiveH = matchedGrp && Array.isArray(matchedGrp.buckets)
            ? (matchedGrp.buckets.find((b) => b.windowKind === '5h') || matchedGrp.buckets[0] || null)
            : null;
          const mWeekly = matchedGrp && Array.isArray(matchedGrp.buckets)
            ? (matchedGrp.buckets.find((b) => b.windowKind === 'weekly') || null)
            : null;

          const rem5h = mFiveH && typeof mFiveH.remainingPct === 'number' ? mFiveH.remainingPct : null;
          const remWeek = mWeekly && typeof mWeekly.remainingPct === 'number' ? mWeekly.remainingPct : null;
          let delta5h = null;
          let deltaWeek = null;
          let rebound5h = null;
          let reboundWeek = null;
          let up5h = false;
          let upWeek = false;
          let settledReset5h = null;
          let settledResetWeek = null;

          if (effectiveQuotaMode !== 'off' && !isFastFail && matchedGrp) {
            const curUsed5h = extractBucketUsedPct(mFiveH);
            const curReset5h = (mFiveH && Number(mFiveH.resetMs)) || 0;
            const curUsedWeek = extractBucketUsedPct(mWeekly);
            const curResetWeek = (mWeekly && Number(mWeekly.resetMs)) || 0;
            const isGeminiGroup = doesQuotaGroupMatchFamily(matchedGrp, 'gemini');

            let wm = _quotaWatermark.get(matchedGrp.key);
            if (!wm) {
              wm = {
                used5h: curUsed5h,
                reset5h: curReset5h,
                usedWeek: curUsedWeek,
                resetWeek: curResetWeek
              };
              _quotaWatermark.set(matchedGrp.key, wm);
            } else {
              if (curUsed5h !== null) {
                const prevUsed5h = wm.used5h;
                const reset5hDetected = wm.reset5h > 0 && curReset5h > wm.reset5h + 60000;
                if (reset5hDetected) {
                  const hadPriorUsed5h = prevUsed5h !== null && round1(prevUsed5h) >= 0.1;
                  if (hadPriorUsed5h) {
                    up5h = true;
                    if (isGeminiGroup) {
                      settledReset5h = round1(prevUsed5h);
                    }
                  }
                  delta5h = Math.max(0, round1(curUsed5h));
                } else if (prevUsed5h !== null) {
                  const rawDiff5h = round1(curUsed5h - prevUsed5h);
                  if (rawDiff5h <= -0.1) {
                    delta5h = 0;
                    rebound5h = round1(prevUsed5h - curUsed5h);
                    up5h = true;
                  } else {
                    delta5h = Math.max(0, rawDiff5h);
                  }
                }
                wm.used5h = curUsed5h;
                if (curReset5h > 0) wm.reset5h = curReset5h;
              }
              if (curUsedWeek !== null) {
                const prevUsedWeek = wm.usedWeek;
                const resetWeekDetected = wm.resetWeek > 0 && curResetWeek > wm.resetWeek + 60000;
                if (resetWeekDetected) {
                  const hadPriorUsedWeek = prevUsedWeek !== null && round1(prevUsedWeek) >= 0.1;
                  if (hadPriorUsedWeek) {
                    upWeek = true;
                    if (isGeminiGroup) {
                      settledResetWeek = round1(prevUsedWeek);
                    }
                  }
                  deltaWeek = Math.max(0, round1(curUsedWeek));
                } else if (prevUsedWeek !== null) {
                  const rawDiffWeek = round1(curUsedWeek - prevUsedWeek);
                  if (rawDiffWeek <= -0.1) {
                    deltaWeek = 0;
                    reboundWeek = round1(prevUsedWeek - curUsedWeek);
                    upWeek = true;
                  } else {
                    deltaWeek = Math.max(0, rawDiffWeek);
                  }
                }
                wm.usedWeek = curUsedWeek;
                if (curResetWeek > 0) wm.resetWeek = curResetWeek;
              }
            }
            _settledSeqByGroup[matchedGrp.key] = (_settledSeqByGroup[matchedGrp.key] || 0) + 1;
          }
          for (const g of groups) {
            if (!g || !g.key || _quotaWatermark.has(g.key)) continue;
            const buckets = Array.isArray(g.buckets) ? g.buckets : [];
            const b5 = buckets.find((b) => b.windowKind === '5h') || buckets[0] || null;
            const bW = buckets.find((b) => b.windowKind === 'weekly') || null;
            _quotaWatermark.set(g.key, {
              used5h: extractBucketUsedPct(b5),
              reset5h: (b5 && Number(b5.resetMs)) || 0,
              usedWeek: extractBucketUsedPct(bW),
              resetWeek: (bW && Number(bW.resetMs)) || 0
            });
          }

          const isMerged = Boolean(
            turnEntry.overlapped ||
            (matchedGrp &&
              effectiveQuotaMode !== 'off' &&
              !isFastFail &&
              (_settledSeqByGroup[matchedGrp.key] || 0) - 1 > (turnEntry.startSettledSeqByGroup[matchedGrp.key] || 0))
          );
          if (_settlingTurns.get(convId) === turnEntry) {
            _settlingTurns.delete(convId);
          }

          const afterCtxTok = (parsed.postCompactPending || parsed.contextTokens > 0)
            ? parsed.contextTokens
            : (gm.estimatedTokensUsed || 0);
          const rawSrvMax = gm.maxContextTokens || 0;
          const effCtxMax = resolveEffectiveContextMax(
            `${gm.modelLabel || ''} ${gm.modelEnum || ''}`.trim() || modelHint,
            rawSrvMax,
            rawSrvMax > 0 ? 'server' : 'observed'
          );
          const afterCtxPct = effCtxMax > 0 ? Math.min(100, round1((afterCtxTok / effCtxMax) * 100)) : null;
          const hasBaseCtxTok = turnEntry.base.contextTokens !== null && typeof turnEntry.base.contextTokens === 'number';
          const baseCtxTok = hasBaseCtxTok ? turnEntry.base.contextTokens : null;
          const baseCtxPct = (baseCtxTok !== null && effCtxMax > 0) ? Math.min(100, round1((baseCtxTok / effCtxMax) * 100)) : null;
          const deltaCtxPct = (baseCtxPct !== null && afterCtxPct !== null)
            ? round1(afterCtxPct - baseCtxPct)
            : null;

          const afterCacheHit = parsed.cacheHitPct !== null && parsed.cacheHitPct !== undefined
            ? Math.max(0, Math.min(100, Number(parsed.cacheHitPct)))
            : null;
          const baseCacheHit = turnEntry.base.cacheHitPct !== null && turnEntry.base.cacheHitPct !== undefined
            ? Number(turnEntry.base.cacheHitPct)
            : null;
          const deltaCacheHit = (baseCacheHit !== null && afterCacheHit !== null)
            ? round1(afterCacheHit - baseCacheHit)
            : null;

          const afterTotTok = Number(parsed.totalTokens) || 0;
          const baseTotTok = typeof turnEntry.base.totalTokens === 'number' ? turnEntry.base.totalTokens : 0;
          const deltaTokens = Math.max(0, afterTotTok - baseTotTok);

          const doneAtMs = Date.now();
          const trackedWorkMs = Math.max(0, Math.round(turnEntry.accumWorkMs));
          const fgWorkMs = (opts && typeof opts.fgWorkMs === 'number' && Number.isFinite(opts.fgWorkMs))
            ? Math.max(0, Math.round(opts.fgWorkMs))
            : 0;
          const workMs = Math.max(trackedWorkMs, fgWorkMs);
          const meta = resolveConvMeta(convId, traj);
          let effRealProj = meta.realProjectName || '';
          let effParentTitle = isSide ? (meta.parentTitle || '') : '';
          if (isSide && parentConvId && (!effParentTitle || !effRealProj)) {
            const fallbackParentMeta = resolveConvMeta(parentConvId, null, null, 1);
            if (!effRealProj && fallbackParentMeta.realProjectName) {
              effRealProj = fallbackParentMeta.realProjectName;
            }
            if (!effParentTitle && fallbackParentMeta.title) {
              effParentTitle = fallbackParentMeta.title;
            }
          }
          const groupShort = matchedGrp
            ? String(matchedGrp.label || 'Gemini').replace(/\s*models?\s*/gi, '').trim()
            : '未匹配';
          const userStepIdx = (parsed.roundBase && typeof parsed.roundBase.userStepIndex === 'number')
            ? parsed.roundBase.userStepIndex
            : -1;
          const isStalePrevRoundRawModel =
            (userStepIdx >= 0 && typeof gm.rawModelMaxStep === 'number' && gm.rawModelMaxStep >= 0 && gm.rawModelMaxStep <= userStepIdx) ||
            (parsed.roundBase !== null && !parsed.roundHasPlanner && deltaTokens === 0 && terminalState !== 'ok' && (typeof gm.rawModelMaxStep !== 'number' || gm.rawModelMaxStep < 0));
          const resolvedRawModel = isStalePrevRoundRawModel
            ? ''
            : normalizeSingleLineText(gm.rawModel || '');

          const reportItem = {
            id: `${convId}:${finalSteps}:${doneAtMs}`,
            convId,
            isSide,
            parentConvId,
            hasProject: Boolean(effRealProj),
            projectName: effRealProj,
            title: meta.title,
            parentTitle: effParentTitle,
            modelLabel: resolvedModelLabel,
            rawModel: resolvedRawModel,
            round: finalRounds,
            steps: finalSteps,
            startedAtMs: (turnEntry && Number(turnEntry.startedAtMs) > 0) ? turnEntry.startedAtMs : doneAtMs,
            finishedAtMs: doneAtMs,
            workMs,
            isBg: Boolean(opts && opts.isBackground),
            terminalState,
            isMerged,
            clusterSummary: null,
            groupShort,
            quotaHidden: effectiveQuotaMode === 'off' || isFastFail || (quotaRpcThrew && !quota),
            delta5h,
            deltaWeek,
            rebound5h,
            reboundWeek,
            up5h,
            upWeek,
            rem5h,
            remWeek,
            ctxPct: afterCtxPct,
            deltaCtxPct,
            cacheHitPct: afterCacheHit,
            deltaCacheHit,
            totalTokens: afterTotTok,
            deltaTokens
          };

          if (
            (settledReset5h !== null || settledResetWeek !== null) &&
            prefs.cloudQuotaDetect !== false &&
            prefs.cloudQuotaReset !== false
          ) {
            const resetAtMs = Math.max(0, doneAtMs - 1);
            _reportsRev += 1;
            _recentReports.unshift({
              id: `cloud:${resetAtMs}:${_reportsRev}`,
              kind: 'cloud',
              finishedAtMs: resetAtMs,
              cloudDelta5h: settledReset5h,
              cloudDeltaWeek: settledResetWeek,
              cloudDir: 'up'
            });
          }

          _recentReports.unshift(reportItem);
          const isGeminiPoolReport = matchedGrp
            ? doesQuotaGroupMatchFamily(matchedGrp, 'gemini')
            : (rawFamily === 'gemini');
          if (isMerged && isGeminiPoolReport) {
            _pendingClusterReports.push(reportItem);
          }
          if (_recentReports.length > MAX_RECENT_REPORTS) {
            _recentReports.length = MAX_RECENT_REPORTS;
          }
          _reportsRev += 1;
          if (!_activeTurns.has(convId) && (_rollbackSeqMap.get(convId) || 0) === myRollbackSeq) {
            _lastSettledMap.set(convId, {
              key: settledKey,
              report: reportItem,
              fgConsumed: Boolean(opts && opts.fromForeground)
            });
            _knownStepMap.set(convId, Math.max(_knownStepMap.get(convId) || 0, finalSteps));
            if (isSide) {
              advanceKnownSideInputWatermark(convId, traj, Math.max(sideUserCount, 1));
            }
            _idleSnapMap.set(convId, {
              rounds: parsed.rounds || finalRounds,
              steps: finalSteps,
              totalTokens: afterTotTok,
              contextTokens: afterCtxTok,
              cacheHitPct: afterCacheHit
            });
          }
          return reportItem;
        })();

        _settleInFlightMap.set(convId, runPromise);
        try {
          return await runPromise;
        } finally {
          if (settlingEntry && _settlingTurns.get(convId) === settlingEntry) {
            _settlingTurns.delete(convId);
          }
          if (_settleInFlightMap.get(convId) === runPromise) {
            _settleInFlightMap.delete(convId);
          }
          if (settleEpoch === _sleepEpoch && !hasActiveWork()) {
            sealClusterIfDrained(false);
            onQuotaUpdated(lsBridgeManager.getQuotaSnapshot(), 'cluster-idle-sync');
          }
        }
      }

      function applyPostSettleBgPolicy(cid, report, traj, fromForegroundSettle = false) {
        try {
          if (!report) {
            if (!_activeTurns.has(cid)) {
              const stale = _bgMap.get(cid);
              if (stale && (stale.state === 'working' || stale.state === 'side_working' || stale.state === 'interrupt')) {
                _bgMap.delete(cid);
              }
            }
            return;
          }
          const curBg = _bgMap.get(cid);
          if (curBg && (curBg.state === 'working' || curBg.state === 'side_working' || curBg.state === 'interrupt') && _activeTurns.has(cid)) {
            return;
          }
          const term = report.terminalState;
          if (term === 'canceled') {
            _bgMap.delete(cid);
            return;
          }
          const isSide = Boolean((report && report.isSide) || isSideQuestionTrajectory(traj));
          if (isSide) {
            _bgMap.delete(cid);
            const now = Date.now();
            if (term === 'error') {
              pushBgEvent('bg_error', cid, now);
            } else {
              pushBgEvent('bg_done', cid, now);
            }
            return;
          }
          if (fromForegroundSettle && windowRegistry.isConvActiveInAnyWindow(cid)) {
            _bgMap.delete(cid);
            return;
          }
          if (windowRegistry.isPrimaryConvVisibleForeground(cid)) {
            _bgMap.delete(cid);
            return;
          }
          if (windowRegistry.isConvVisibleInAnyPane(cid)) {
            _bgMap.delete(cid);
            const now = Date.now();
            if (term === 'error') {
              pushBgEvent('bg_error', cid, now);
            } else {
              pushBgEvent('bg_done', cid, now);
            }
            return;
          }
          const meta = resolveConvMeta(cid, traj);
          const now = Date.now();
          if (term === 'error') {
            _bgMap.set(cid, {
              convId: cid,
              isSide: false,
              state: 'error',
              projectName: meta.projectName,
              title: meta.title || '',
              stepIndex: report.steps,
              updatedAtMs: now
            });
            pushBgEvent('bg_error', cid, now);
          } else {
            _bgMap.set(cid, {
              convId: cid,
              isSide: false,
              state: 'done',
              projectName: meta.projectName,
              title: meta.title || '',
              stepIndex: report.steps,
              updatedAtMs: now
            });
            pushBgEvent('bg_done', cid, now);
          }
        } finally {
          sealClusterIfDrained(false);
        }
      }

      async function settleAndFinalizeFromTracker(cid, traj) {
        try {
          const isBackground = !windowRegistry.isConvActiveInAnyWindow(cid);
          const report = await settleTurn(cid, { isBackground, traj });
          applyPostSettleBgPolicy(cid, report, traj, false);
        } catch {
          applyPostSettleBgPolicy(cid, null, traj, false);
        }
      }

      function isReadyToSettleIdle(cid, traj, now, hasActiveTurn = false) {
        const parsed = parseTranscript(cid);
        const trajSteps = Math.max(0, Number(traj && traj.stepCount) || 0);
        const transcriptLagging = trajSteps > (parsed.steps || 0);

        if (!hasActiveTurn) {
          if (transcriptLagging) {
            let idleSince = _idleGraceSinceMap.get(cid) || 0;
            if (!idleSince) {
              idleSince = now;
              _idleGraceSinceMap.set(cid, now);
            }
            if (now - idleSince < BG_TRANSCRIPT_FLUSH_GRACE_MS) {
              return false;
            }
          }
          if (isBareUnstartedUserInput(parsed)) {
            const actMs = Math.max(
              parsed.lastActMs || 0,
              parseProtoTimestampMs(traj && traj.lastModifiedTime)
            );
            if (actMs > 0 && now - actMs > UNSTARTED_INPUT_ABANDON_MS) {
              _knownStepMap.set(cid, Math.max(_knownStepMap.get(cid) || 0, trajSteps, parsed.steps || 0));
              _idleGraceSinceMap.delete(cid);
            }
            return false;
          }
        }

        const evalSt = evaluateTrajectoryState(traj, parsed, { hasObservedTurn: hasActiveTurn });
        if (evalSt.terminalState === 'ok' && parsed.lastActMs > 0 && now < parsed.lastActMs + 600) {
          return false;
        }

        const isFgVisible = windowRegistry.isPrimaryConvVisibleForeground(cid);
        const needBgFlushGrace = !isFgVisible && transcriptLagging;
        if (isFgVisible || needBgFlushGrace) {
          let idleSince = _idleGraceSinceMap.get(cid) || 0;
          if (!idleSince) {
            idleSince = now;
            _idleGraceSinceMap.set(cid, now);
          }
          const graceLimit = isFgVisible ? FG_SETTLE_HEADSTART_MS : BG_TRANSCRIPT_FLUSH_GRACE_MS;
          if (now - idleSince < graceLimit) {
            return false;
          }
        }
        return true;
      }

      function tick(summariesRes) {
        const curPrefs = getCachedPrefs();
        if (curPrefs.enabled === false || curPrefs.minimized === true) return;
        if (!summariesRes || !summariesRes.ok || !summariesRes.summaries || typeof summariesRes.summaries !== 'object') {
          return;
        }
        const summaries = summariesRes.summaries;
        const now = Date.now();
        const rawKeys = Object.keys(summaries);

        if (!_isBootSeeded) {
          _isBootSeeded = true;
          const prevActiveCount = _activeTurns.size;
          for (const rawCid of rawKeys) {
            const cid = String(rawCid || '').trim().toLowerCase();
            if (!UUID_RE.test(cid)) continue;
            const traj = summaries[rawCid];
            if (isOrchestratorSubagentTrajectory(traj)) {
              const cls = evaluateTrajectoryState(traj, null);
              if (cls.phase === 'working' || cls.phase === 'canceling' || cls.phase === 'interrupt') {
                const stepCount = Math.max(0, Number(traj && traj.stepCount) || 0);
                const rootParentCid = resolveRootParentConvId(cid, traj, summaries);
                const isRawInterrupt = cls.phase === 'interrupt';
                const isFgHandled =
                  (rootParentCid && windowRegistry.isPrimaryConvVisibleForeground(rootParentCid)) ||
                  windowRegistry.isPrimaryConvVisibleForeground(cid);
                const bgState = (isRawInterrupt && !isFgHandled) ? 'interrupt' : 'side_working';
                const meta = resolveConvMeta(cid, traj, summaries);
                _bgMap.set(cid, {
                  convId: cid,
                  isSide: true,
                  isSubagent: true,
                  parentConvId: rootParentCid,
                  rawInterrupt: isRawInterrupt,
                  state: bgState,
                  projectName: meta.projectName,
                  title: meta.title || '',
                  stepIndex: stepCount,
                  updatedAtMs: now
                });
              }
              continue;
            }
            const stepCount = Math.max(0, Number(traj && traj.stepCount) || 0);
            _knownStepMap.set(cid, stepCount);
            const isSide = isSideQuestionTrajectory(traj);
            if (isSide) {
              seedKnownSideInputFromExisting(cid, traj);
            }
            const cls = evaluateTrajectoryState(traj, null);
            if (cls.phase === 'working' || cls.phase === 'canceling' || cls.phase === 'interrupt') {
              const bgState = cls.phase === 'interrupt'
                ? 'interrupt'
                : (isSide ? 'side_working' : 'working');
              _activeTurns.set(cid, createTurnEntry(cid, cls.phase, stepCount, now, null, traj, true));
              const meta = resolveConvMeta(cid, traj, summaries);
              _bgMap.set(cid, {
                convId: cid,
                isSide,
                state: bgState,
                projectName: meta.projectName,
                title: meta.title || '',
                stepIndex: stepCount,
                updatedAtMs: now
              });
            }
          }
          syncOverlapFlags();
          maybeAnchorFirstTurnQuota(prevActiveCount);
          return;
        }

        if (rawKeys.length > 0) {
          const liveSet = new Set(rawKeys.map((k) => String(k || '').trim().toLowerCase()));
          for (const trackedCid of Array.from(_bgMap.keys())) {
            if (!liveSet.has(trackedCid)) {
              _bgMap.delete(trackedCid);
            }
          }
          for (const sideCid of Array.from(_knownSideInputMap.keys())) {
            if (!liveSet.has(sideCid)) {
              _knownSideInputMap.delete(sideCid);
            }
          }
          for (const turnCid of Array.from(_activeTurns.keys())) {
            if (!liveSet.has(turnCid) && !_settleInFlightMap.has(turnCid)) {
              _activeTurns.delete(turnCid);
              _idleGraceSinceMap.delete(turnCid);
            }
          }
        }

        const prevActiveCount = _activeTurns.size;

        for (const rawCid of rawKeys) {
          const cid = String(rawCid || '').trim().toLowerCase();
          if (!UUID_RE.test(cid)) continue;
          const traj = summaries[rawCid];
          const stepCount = Math.max(0, Number(traj && traj.stepCount) || 0);
          const cls = evaluateTrajectoryState(traj, null);

          if (isOrchestratorSubagentTrajectory(traj)) {
            if (cls.phase === 'working' || cls.phase === 'canceling' || cls.phase === 'interrupt') {
              const rootParentCid = resolveRootParentConvId(cid, traj, summaries);
              const isRawInterrupt = cls.phase === 'interrupt';
              const isFgHandled =
                (rootParentCid && windowRegistry.isPrimaryConvVisibleForeground(rootParentCid)) ||
                windowRegistry.isPrimaryConvVisibleForeground(cid);
              const bgState = (isRawInterrupt && !isFgHandled) ? 'interrupt' : 'side_working';
              const prevBg = _bgMap.get(cid);
              const wasRawInterrupt = Boolean(prevBg && prevBg.rawInterrupt);
              const meta = resolveConvMeta(cid, traj, summaries);
              const changed =
                !prevBg ||
                prevBg.state !== bgState ||
                prevBg.stepIndex !== stepCount ||
                prevBg.rawInterrupt !== isRawInterrupt;
              _bgMap.set(cid, {
                convId: cid,
                isSide: true,
                isSubagent: true,
                parentConvId: rootParentCid,
                rawInterrupt: isRawInterrupt,
                state: bgState,
                projectName: meta.projectName,
                title: meta.title || '',
                stepIndex: stepCount,
                updatedAtMs: changed ? now : prevBg.updatedAtMs
              });
              if (isRawInterrupt && !wasRawInterrupt && !isFgHandled) {
                const lastIntAt = _lastInterruptEventAtMap.get(cid) || 0;
                if (now - lastIntAt >= BG_INTERRUPT_COOLDOWN_MS) {
                  _lastInterruptEventAtMap.set(cid, now);
                  pushBgEvent('bg_interrupt', cid, now);
                }
              }
            } else {
              _bgMap.delete(cid);
            }
            continue;
          }

          if (cls.phase === 'working' || cls.phase === 'canceling' || cls.phase === 'interrupt') {
            _idleGraceSinceMap.delete(cid);
            _knownStepMap.set(cid, Math.max(_knownStepMap.get(cid) || 0, stepCount));

            let te = _activeTurns.get(cid);
            if (!te) {
              te = createTurnEntry(cid, cls.phase, stepCount, now, null, traj);
              _activeTurns.set(cid, te);
            } else {
              if (!te.isSide && isSideQuestionTrajectory(traj)) {
                te.isSide = true;
              }
              if (te.isSide && !te.parentConvId) {
                te.parentConvId = resolveSideParentConvId(cid, traj, summaries);
              }
              if (cls.phase === 'working') {
                if (te.lastWorkTickMs > 0) {
                  te.accumWorkMs += Math.max(0, now - te.lastWorkTickMs);
                }
                te.lastWorkTickMs = now;
              } else if (te.lastWorkTickMs > 0) {
                te.accumWorkMs += Math.max(0, now - te.lastWorkTickMs);
                te.lastWorkTickMs = 0;
              }
            }

            const isSide = isSideQuestionTrajectory(traj);
            if (isSide && !te.sideStartDone) {
              if (now - te.startedAtMs > SIDE_START_SOUND_WINDOW_MS) {
                te.sideStartPending = false;
                te.sideStartDone = true;
              } else {
                if (!te.sideStartPending && consumeNewSideUserInput(cid, traj)) {
                  te.sideStartPending = true;
                }
                if (te.sideStartPending && cls.phase === 'working') {
                  const parentCid = te.parentConvId || resolveSideParentConvId(cid, traj, summaries);
                  if (parentCid) {
                    te.parentConvId = parentCid;
                    te.sideStartPending = false;
                    te.sideStartDone = true;
                    if (windowRegistry.isConvOpenInAnyWindow(parentCid)) {
                      pushBgEvent('bg_start', cid, now);
                    }
                  }
                }
              }
            }

            const bgState = cls.phase === 'interrupt'
              ? 'interrupt'
              : (isSide ? 'side_working' : 'working');
            const prevBg = _bgMap.get(cid);
            const wasInterrupt = Boolean(prevBg && prevBg.state === 'interrupt');
            const meta = resolveConvMeta(cid, traj, summaries);
            const changed = !prevBg || prevBg.state !== bgState || prevBg.stepIndex !== stepCount;
            _bgMap.set(cid, {
              convId: cid,
              isSide,
              state: bgState,
              projectName: meta.projectName,
              title: meta.title || '',
              stepIndex: stepCount,
              updatedAtMs: changed ? now : prevBg.updatedAtMs
            });

            if (bgState === 'interrupt' && !wasInterrupt && !windowRegistry.isPrimaryConvVisibleForeground(cid)) {
              const lastIntAt = _lastInterruptEventAtMap.get(cid) || 0;
              if (now - lastIntAt >= BG_INTERRUPT_COOLDOWN_MS) {
                _lastInterruptEventAtMap.set(cid, now);
                pushBgEvent('bg_interrupt', cid, now);
              }
            }
            continue;
          }

          // cls.phase === 'idle'
          const existingBg = _bgMap.get(cid);
          if (existingBg && !existingBg.title) {
            const meta = resolveConvMeta(cid, traj, summaries);
            if (meta.title) existingBg.title = meta.title;
          }
          if (_settleInFlightMap.has(cid)) continue;

          if (_activeTurns.has(cid)) {
            const te = _activeTurns.get(cid);
            if (te.lastWorkTickMs > 0) {
              te.accumWorkMs += Math.max(0, now - te.lastWorkTickMs);
              te.lastWorkTickMs = 0;
            }
            if (!isReadyToSettleIdle(cid, traj, now, true)) {
              continue;
            }
            _idleGraceSinceMap.delete(cid);
            void settleAndFinalizeFromTracker(cid, traj);
            continue;
          }

          if (!_knownStepMap.has(cid)) {
            const isSide = isSideQuestionTrajectory(traj);
            if (isSide) {
              const lsInput = extractSideLiveInputState(traj);
              const transcriptMtime = getTranscriptMtimeMs(cid);
              // 第 1 步 StartCascade 刚建好的未开火空壳（尚无旁支自身输入，或本地尚未生成旁支 transcript.jsonl）
              if (lsInput.ownInputStep < 0 || transcriptMtime <= 0) {
                _knownStepMap.set(cid, stepCount);
                _knownSideInputMap.set(cid, { inputStep: lsInput.ownInputStep, rounds: 0 });
                continue;
              }
            }
            const actMs = stepCount > 0
              ? Math.max(getTranscriptMtimeMs(cid), parseProtoTimestampMs(traj && traj.lastModifiedTime))
              : 0;
            if (!actMs || now - actMs > DELAYED_HIST_MTIME_LIMIT_MS) {
              _knownStepMap.set(cid, stepCount);
              if (isSide) {
                seedKnownSideInputFromExisting(cid, traj);
              }
              continue;
            }
            if (!isReadyToSettleIdle(cid, traj, now, false)) {
              continue;
            }
            _idleGraceSinceMap.delete(cid);
            void settleAndFinalizeFromTracker(cid, traj);
            continue;
          }

          const prevKnownSteps = _knownStepMap.get(cid);
          if (stepCount < prevKnownSteps) {
            if (typeof _onTranscriptRollbackHook === 'function') {
              try { _onTranscriptRollbackHook(cid, stepCount); } catch {}
            } else {
              handleConvRollback(cid, stepCount);
            }
            continue;
          }
          if (stepCount > prevKnownSteps) {
            if (!isReadyToSettleIdle(cid, traj, now, false)) {
              continue;
            }
            _idleGraceSinceMap.delete(cid);
            void settleAndFinalizeFromTracker(cid, traj);
          }
        }

        syncOverlapFlags();
        maybeAnchorFirstTurnQuota(prevActiveCount);
        sealClusterIfDrained(false);
      }

      function markReadIfDoneOrError(convId) {
        if (!convId) return;
        const item = _bgMap.get(convId);
        if (item && (item.state === 'done' || item.state === 'error')) {
          _bgMap.delete(convId);
        }
      }

      function getSnapshotPayload() {
        return {
          bgItems: Array.from(_bgMap.values()),
          bgEventSeq: _bgEventSeq,
          bgEvents: _bgEvents.slice(),
          reportCount: _recentReports.length,
          reportsRev: _reportsRev,
          cloudStarState: _cloudQuotaStarState
        };
      }

      function getReportsSnapshot() {
        const summaries = lsBridgeManager.getCachedSummariesMap();
        const reports = _recentReports.map((r) => {
          if (!r || typeof r !== 'object') return r;
          if (r.kind === 'cloud') return { ...r };
          const liveTraj = r.convId ? lookupTrajFromSummaries(summaries, r.convId) : null;
          const meta = resolveConvMeta(r.convId, liveTraj, summaries);
          if (meta.hasProject && meta.realProjectName) {
            r.hasProject = true;
            r.projectName = meta.realProjectName;
          }
          if (meta.title) {
            r.title = meta.title;
          }
          if (r.isSide) {
            if (!r.parentConvId && r.convId) {
              const lateParentId = resolveSideParentConvId(r.convId, liveTraj, summaries);
              if (lateParentId) r.parentConvId = lateParentId;
            }
            let pTitle = meta.parentTitle || '';
            if ((!pTitle || !r.hasProject) && r.parentConvId) {
              const pTraj = lookupTrajFromSummaries(summaries, r.parentConvId);
              const pMeta = resolveConvMeta(r.parentConvId, pTraj, summaries, 1);
              if (!r.hasProject && pMeta.hasProject && pMeta.realProjectName) {
                r.hasProject = true;
                r.projectName = pMeta.realProjectName;
              }
              if (!pTitle && pMeta.title) {
                pTitle = pMeta.title;
              }
            }
            if (pTitle) {
              r.parentTitle = pTitle;
            }
          }
          return { ...r };
        });
        return {
          reports,
          rev: _reportsRev,
          count: reports.length
        };
      }

      function getEventSeq() {
        return _bgEventSeq;
      }

      function resetForSilentMode() {
        sealClusterIfDrained(true);
        _settlingTurns.clear();
        _pendingClusterReports = [];
        _sleepEpoch += 1;
        _isBootSeeded = false;
        _knownStepMap.clear();
        _bgMap.clear();
        _idleSnapMap.clear();
        _activeTurns.clear();
        _settleInFlightMap.clear();
        _lastSettledMap.clear();
        _idleGraceSinceMap.clear();
        _lastInterruptEventAtMap.clear();
        _knownSideInputMap.clear();
        _sideParentByChildMap.clear();
        _rollbackSeqMap.clear();
        _quotaWatermark.clear();
        for (const k of Object.keys(_settledSeqByGroup)) {
          delete _settledSeqByGroup[k];
        }
        _cloudQuotaStarState = '';
        _bgEvents.length = 0;
      }

      return {
        onQuotaUpdated,
        clearCloudStar,
        handleConvRollback,
        recordIdleSnapshotIfClean,
        hasActiveWork,
        getActiveTurnWorkMs,
        tick,
        settleTurn,
        applyPostSettleBgPolicy,
        markReadIfDoneOrError,
        getSnapshotPayload,
        getReportsSnapshot,
        getEventSeq,
        resetForSilentMode
      };
    })();

    _hasGlobalActiveSessionHook = () => bgTracker.hasActiveWork();
    _onQuotaUpdatedHook = (q, origin) => bgTracker.onQuotaUpdated(q, origin);
    _onIdleParsedSnapshotHook = (cid, parsed) => bgTracker.recordIdleSnapshotIfClean(cid, parsed);
    _getCachedSummariesMapHook = () => lsBridgeManager.getCachedSummariesMap();
    _getActiveTurnWorkMsHook = (cid, now) => bgTracker.getActiveTurnWorkMs(cid, now);
    _onTranscriptRollbackHook = (cid, newSteps) => {
      lsBridgeManager.clearConvRollbackCaches(cid);
      bgTracker.handleConvRollback(cid, newSteps);
    };

    function loadPluginVersion() {
      const manifest = readJsonSafe(PLUGIN_MANIFEST_PATH);
      const raw = manifest && typeof manifest.version === 'string' ? manifest.version.trim() : '';
      return raw || FALLBACK_PLUGIN_VERSION;
    }

    // --- Background Push Metronome for Hidden / Minimized Windows ---
    const hiddenPushManager = (() => {
      const HIDDEN_PUSH_INTERVAL_MS = 1000;
      let _timer = null;
      let _tickInFlight = false;

      function computeConvPushSig(conv) {
        if (!conv) return 'null';
        return `${conv.id}:${conv.phase || ''}:${conv.isThinking ? 1 : 0}:${conv.waitState || ''}:${conv.terminalState || ''}:${conv.steps || 0}`;
      }

      function pruneAndCheckEligible() {
        const prefs = getCachedPrefs();
        const allowPush = Boolean(
          prefs &&
          prefs.enabled !== false &&
          prefs.minimized !== true &&
          prefs.bgPushEnabled !== false
        );
        const winMap = windowRegistry.entries();
        if (!allowPush) return false;
        const bgActive = bgTracker.hasActiveWork();
        const curBgSeq = bgTracker.getEventSeq();
        for (const entry of winMap.values()) {
          if (entry.hidden && (Boolean(entry.convId) || bgActive || entry.lastPushedBgEventSeq < curBgSeq)) {
            return true;
          }
        }
        return false;
      }

      async function runTick() {
        if (_tickInFlight) return;
        if (!pruneAndCheckEligible()) {
          syncTimer();
          return;
        }
        _tickInFlight = true;
        try {
          const summariesRes = await lsBridgeManager.fetchTrajectorySummaries();
          bgTracker.tick(summariesRes);

          const winMap = windowRegistry.entries();
          const targetsByConv = new Map();
          for (const entry of winMap.values()) {
            if (!entry.hidden) continue;
            const key = entry.convId || '';
            let list = targetsByConv.get(key);
            if (!list) {
              list = [];
              targetsByConv.set(key, list);
            }
            list.push(entry);
          }

          for (const [convId, entries] of targetsByConv.entries()) {
            const conv = convId ? await lsBridgeManager.getContextInfo(convId, summariesRes) : null;
            const convSig = computeConvPushSig(conv);
            const convActive = Boolean(conv && (conv.isThinking || conv.waitState));
            const bgSnap = bgTracker.getSnapshotPayload();
            const payload = {
              ok: true,
              ts: Date.now(),
              reqConvId: convId,
              conv,
              quota: lsBridgeManager.getQuotaSnapshot(),
              plan: lsBridgeManager.getPlanSnapshot(),
              lsHealth: lsBridgeManager.getLsHealthSnapshot(),
              prefsCorrupted: _prefsLoadCorrupted,
              ...bgSnap
            };
            for (const entry of entries) {
              try {
                if (!entry.wc || entry.wc.isDestroyed() || !entry.hidden || entry.convId !== convId) continue;
                const sigChanged = entry.lastPushedConvSig !== convSig;
                const bgSeqChanged = entry.lastPushedBgEventSeq !== bgSnap.bgEventSeq;
                if (convActive || sigChanged || bgSeqChanged) {
                  entry.lastPushedConvSig = convSig;
                  entry.lastPushedBgEventSeq = bgSnap.bgEventSeq;
                  entry.wc.send('geminitan-hud:state-push', payload);
                }
              } catch {}
            }
          }
        } catch {} finally {
          _tickInFlight = false;
          if (!pruneAndCheckEligible()) syncTimer();
        }
      }

      function syncTimer() {
        if (pruneAndCheckEligible()) {
          if (!_timer) {
            _timer = setInterval(() => {
              void runTick();
            }, HIDDEN_PUSH_INTERVAL_MS);
          }
        } else if (_timer) {
          clearInterval(_timer);
          _timer = null;
        }
      }

      function registerOrUpdate(wc, patch) {
        if (!wc || wc.isDestroyed()) return;
        const winMap = windowRegistry.entries();
        const wcId = wc.id;
        let entry = winMap.get(wcId);
        if (!entry) {
          entry = {
            wc,
            hidden: false,
            convId: '',
            visibleConvIds: new Set(),
            lastPushedBgEventSeq: bgTracker.getEventSeq(),
            lastPushedConvSig: ''
          };
          winMap.set(wcId, entry);
          wc.once('destroyed', () => {
            winMap.delete(wcId);
            syncTimer();
          });
        }
        if (patch && typeof patch.hidden === 'boolean') {
          const wasHidden = entry.hidden;
          entry.hidden = patch.hidden;
          if (!wasHidden && entry.hidden) {
            entry.lastPushedBgEventSeq = bgTracker.getEventSeq();
            entry.lastPushedConvSig = '';
          }
        }
        if (!entry.hidden) {
          entry.lastPushedBgEventSeq = bgTracker.getEventSeq();
        }
        if (patch && typeof patch.convId === 'string') {
          const clean = patch.convId.trim();
          const nextCid = UUID_RE.test(clean) ? clean.toLowerCase() : '';
          if (entry.convId !== nextCid) {
            entry.convId = nextCid;
            entry.lastPushedConvSig = '';
          }
        }
        if (patch && Array.isArray(patch.visibleConvIds)) {
          const nextSet = new Set();
          if (entry.convId) nextSet.add(entry.convId);
          for (let i = 0; i < patch.visibleConvIds.length && nextSet.size < 16; i++) {
            const rawId = patch.visibleConvIds[i];
            if (typeof rawId !== 'string') continue;
            const cleanId = rawId.trim().toLowerCase();
            if (UUID_RE.test(cleanId)) nextSet.add(cleanId);
          }
          entry.visibleConvIds = nextSet;
        } else if (entry.convId && entry.visibleConvIds) {
          entry.visibleConvIds.add(entry.convId);
        }
        syncTimer();
      }

      return { registerOrUpdate, syncTimer };
    })();

    function markWindowVisibleConvsRead(wc) {
      if (!wc || !windowRegistry.isWindowVisible(wc)) return;
      const entry = windowRegistry.getEntry(wc);
      if (!entry) return;
      if (entry.convId) bgTracker.markReadIfDoneOrError(entry.convId);
      if (entry.visibleConvIds && entry.visibleConvIds.size > 0) {
        for (const vid of entry.visibleConvIds) {
          bgTracker.markReadIfDoneOrError(vid);
        }
      }
    }

    ipcMain.on('geminitan-hud:sync-visibility', (event, payload) => {
      const wc = event && event.sender;
      if (!wc) return;
      if (isSilentForWc(wc)) {
        windowRegistry.unregister(wc);
        hiddenPushManager.syncTimer();
        return;
      }
      const p = payload && typeof payload === 'object' ? payload : {};
      const isHidden = Boolean(p.hidden);
      hiddenPushManager.registerOrUpdate(wc, {
        hidden: isHidden,
        ...(typeof p.convId === 'string' ? { convId: p.convId } : {}),
        ...(Array.isArray(p.visibleConvIds) ? { visibleConvIds: p.visibleConvIds } : {})
      });
      if (!isHidden) {
        markWindowVisibleConvsRead(wc);
      }
    });

    ipcMain.handle('geminitan-hud:get-boot', async (event, opts) => {
      const senderWc = event && event.sender ? event.sender : null;
      if (senderWc) {
        clearWcSessionMuted(senderWc);
      }
      const prefs = loadPrefs();
      if (prefs.enabled === false) {
        return { ok: true, enabled: false, prefs };
      }
      const forceAssets = Boolean(opts && opts.includeAssets === true);
      if (prefs.minimized === true && !forceAssets) {
        return {
          ok: true,
          enabled: true,
          assetsDeferred: true,
          pluginVersion: loadPluginVersion(),
          prefs,
          prefsCorrupted: _prefsLoadCorrupted,
          bootNotices: [],
          frames: {},
          dialogues: null
        };
      }
      debugRpcAudit.ensureBooted();
      const assets = loadBootAssets();
      return {
        ok: true,
        enabled: true,
        assetsDeferred: false,
        pluginVersion: loadPluginVersion(),
        prefs,
        prefsCorrupted: _prefsLoadCorrupted,
        bootNotices: assets.assetNotices || [],
        frames: assets.frames,
        dialogues: assets.dialogues || null
      };
    });

    ipcMain.on('geminitan-hud:clear-cloud-star', () => {
      bgTracker.clearCloudStar();
    });

    ipcMain.handle('geminitan-hud:save-prefs', async (event, patch) => {
      const prevPrefs = getCachedPrefs();
      const wasMinimized = prevPrefs.minimized === true;
      const safePatch = patch && typeof patch === 'object' ? { ...patch } : {};
      const next = savePrefs(safePatch);
      if (next.cloudQuotaDetect === false || next.cloudQuotaStar === false) {
        bgTracker.clearCloudStar();
      }
      const nowMinimized = next.minimized === true;
      const nowDisabled = next.enabled === false;
      if (nowDisabled || wasMinimized !== nowMinimized) {
        if (nowDisabled || nowMinimized) {
          windowRegistry.clearAll();
        }
        lsBridgeManager.resetRuntimeCachesForSleep();
        bgTracker.resetForSilentMode();
        if (!nowDisabled && !nowMinimized) {
          debugRpcAudit.ensureBooted();
        }
      }
      hiddenPushManager.syncTimer();
      const senderId = event && event.sender ? event.sender.id : -1;
      broadcastToAllWindows('geminitan-hud:prefs-sync', next, senderId);
      return next;
    });

    ipcMain.on('geminitan-hud:enter-session-mute', (event) => {
      const senderWc = event && event.sender ? event.sender : null;
      const senderId = senderWc ? senderWc.id : -1;
      for (const wc of collectAllLiveWebContents(-1).values()) {
        markWcSessionMuted(wc);
      }
      broadcastToAllWindows('geminitan-hud:session-mute', { muted: true }, senderId);
      windowRegistry.clearAll();
      lsBridgeManager.resetRuntimeCachesForSleep();
      bgTracker.resetForSilentMode();
      hiddenPushManager.syncTimer();
    });

    ipcMain.handle('geminitan-hud:get-state', async (event, rawArg) => {
      const senderWc = event && event.sender ? event.sender : null;
      if (isSilentForWc(senderWc)) {
        return { ok: false, silent: true };
      }
      const rawConvId = typeof rawArg === 'string'
        ? rawArg
        : (rawArg && typeof rawArg === 'object' && typeof rawArg.convId === 'string' ? rawArg.convId : '');
      const normalizedConvId = (rawConvId && UUID_RE.test(rawConvId.trim())) ? rawConvId.trim().toLowerCase() : '';
      const rawVisibleIds = (rawArg && typeof rawArg === 'object' && Array.isArray(rawArg.visibleConvIds))
        ? rawArg.visibleConvIds
        : null;
      const forceActive = Boolean(rawArg && typeof rawArg === 'object' && rawArg.forceActive === true);
      if (senderWc) {
        hiddenPushManager.registerOrUpdate(senderWc, {
          convId: normalizedConvId,
          ...(rawVisibleIds ? { visibleConvIds: rawVisibleIds } : {})
        });
      }
      const summariesRes = await lsBridgeManager.fetchTrajectorySummaries({ forceActiveTtl: forceActive });
      if (isSilentForWc(senderWc)) {
        return { ok: false, silent: true };
      }
      bgTracker.tick(summariesRes);
      if (senderWc) {
        markWindowVisibleConvsRead(senderWc);
      }
      const conv = normalizedConvId
        ? await lsBridgeManager.getContextInfo(normalizedConvId, summariesRes)
        : null;
      if (isSilentForWc(senderWc)) {
        return { ok: false, silent: true };
      }
      return {
        ok: true,
        ts: Date.now(),
        conv,
        quota: lsBridgeManager.getQuotaSnapshot(),
        plan: lsBridgeManager.getPlanSnapshot(),
        lsHealth: lsBridgeManager.getLsHealthSnapshot(),
        prefsCorrupted: _prefsLoadCorrupted,
        ...bgTracker.getSnapshotPayload()
      };
    });

    ipcMain.handle('geminitan-hud:settle-turn', async (event, payload) => {
      const senderWc = event && event.sender ? event.sender : null;
      if (isSilentForWc(senderWc)) {
        return { ok: false, silent: true };
      }
      const p = payload && typeof payload === 'object' ? payload : {};
      const normalizedConvId = (typeof p.convId === 'string' && UUID_RE.test(p.convId.trim()))
        ? p.convId.trim().toLowerCase()
        : '';
      const fgWorkMs = typeof p.workMs === 'number' && Number.isFinite(p.workMs) ? Math.max(0, Math.round(p.workMs)) : 0;
      const settleMeta = { stillActive: false };
      const report = normalizedConvId
        ? await bgTracker.settleTurn(normalizedConvId, {
            isBackground: false,
            fromForeground: true,
            fgWorkMs,
            outMeta: settleMeta
          })
        : null;
      if (isSilentForWc(senderWc)) {
        return { ok: false, silent: true };
      }
      if (normalizedConvId && report) {
        bgTracker.applyPostSettleBgPolicy(normalizedConvId, report, null, true);
      }
      let stillActive = Boolean(!report && settleMeta.stillActive);
      if (!report && !stillActive && normalizedConvId) {
        const liveTraj = lookupTrajFromSummaries(lsBridgeManager.getCachedSummariesMap(), normalizedConvId);
        if (liveTraj && evaluateTrajectoryState(liveTraj, null).phase !== 'idle') {
          stillActive = true;
        }
      }
      const snap = bgTracker.getReportsSnapshot();
      return {
        ok: true,
        report,
        stillActive,
        quota: lsBridgeManager.getQuotaSnapshot(),
        plan: lsBridgeManager.getPlanSnapshot(),
        reportCount: snap.count,
        reportsRev: snap.rev
      };
    });

    ipcMain.handle('geminitan-hud:get-reports', async (event) => {
      if (isSilentForWc(event && event.sender)) {
        return { ok: false, silent: true, reports: [], rev: 0 };
      }
      bgTracker.clearCloudStar();
      await lsBridgeManager.fetchTrajectorySummaries();
      const snap = bgTracker.getReportsSnapshot();
      return {
        ok: true,
        reports: snap.reports,
        rev: snap.rev
      };
    });

    ipcMain.handle('geminitan-hud:fetch-quota', async (event, rawMode) => {
      const senderWc = event && event.sender ? event.sender : null;
      if (isSilentForWc(senderWc)) {
        return { ok: false, silent: true };
      }
      const mode = typeof rawMode === 'string' ? rawMode : 'natural';
      let throttled = false;
      let retryAfterSec = 0;
      if (mode === 'boot-init') {
        await lsBridgeManager.ensureStaticBundle(false);
      } else if (mode === 'full-force') {
        const res = await lsBridgeManager.forceRefreshAll();
        throttled = Boolean(res && res.throttled);
        retryAfterSec = throttled ? Math.max(1, Number(res && res.retryAfterSec) || 15) : 0;
      } else {
        const needStatic = !lsBridgeManager.getPlanSnapshot();
        const quotaTask = mode === 'turn-end-force'
          ? lsBridgeManager.getQuotaForceTurnEnd()
          : (mode === 'thinking-force' ? lsBridgeManager.getQuotaForceAtThinking() : lsBridgeManager.getQuotaInfoNatural());
        if (needStatic) {
          await Promise.all([lsBridgeManager.ensureStaticBundle(false), quotaTask]);
        } else {
          await quotaTask;
        }
      }
      if (isSilentForWc(senderWc)) {
        return { ok: false, silent: true };
      }
      const bgSnap = bgTracker.getSnapshotPayload();
      return {
        ok: true,
        ts: Date.now(),
        throttled,
        retryAfterSec,
        quota: lsBridgeManager.getQuotaSnapshot(),
        plan: lsBridgeManager.getPlanSnapshot(),
        lsHealth: lsBridgeManager.getLsHealthSnapshot(),
        prefsCorrupted: _prefsLoadCorrupted,
        reportCount: bgSnap.reportCount,
        reportsRev: bgSnap.reportsRev,
        cloudStarState: bgSnap.cloudStarState
      };
    });

    // DEBUG留用 禁止删除
    // function resolveDebugDesktopDir() {
    //   const direct = path.join(os.homedir(), 'Desktop');
    //   if (fs.existsSync(direct)) return direct;
    //   const oneDrive = path.join(os.homedir(), 'OneDrive', 'Desktop');
    //   if (fs.existsSync(oneDrive)) return oneDrive;
    //   return os.homedir();
    // }
    //
    // ipcMain.handle('geminitan-hud:debug-dump-user-status', async () => {
    //   const rawResponse = await callLsRpc('GetUserStatus', {
    //     metadata: { ideName: 'antigravity', extensionName: 'antigravity', locale: 'en' }
    //   }, 5000);
    //   const source = rawResponse ? 'ls_rpc' : 'none';
    //   const dumpPath = path.join(resolveDebugDesktopDir(), 'debug_get_user_status.json');
    //   const payload = {
    //     dumpedAt: new Date().toISOString(),
    //     source,
    //     getUserStatus: rawResponse
    //   };
    //   try {
    //     fs.writeFileSync(dumpPath, JSON.stringify(payload, null, 2), 'utf8');
    //     return { ok: true, path: dumpPath, source };
    //   } catch (err) {
    //     return { ok: false, path: dumpPath, error: err && err.message ? err.message : 'write_failed' };
    //   }
    // });
  } catch (err) {
    try { console.error('[agy-geminitan-hud] main bridge error:', err); } catch {}
  }
})();
// ===== AGY_GEMINITAN_HUD_END =====
