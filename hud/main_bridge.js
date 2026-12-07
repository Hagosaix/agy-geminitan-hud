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
    const FALLBACK_PLUGIN_VERSION = '0.9.3+1207';
    const PREFS_PATH = path.join(PLUGIN_DIR, 'hud_prefs.json');
    const DAEMON_DIR = path.join(APP_DATA_DIR, 'daemon');
    const BRAIN_DIR = path.join(APP_DATA_DIR, 'brain');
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

    const DEFAULT_PREFS = {
      prefsVersion: 2,
      enabled: true,
      showStatsBar: true,
      size: 112,
      bubbleScale: 1,
      opacity: 1,
      idleRotateSec: 30,
      thinkRotateSec: 5,
      volume: 0.8,
      soundInteract: true,
      soundFgDone: true,
      soundFgAsk: true,
      soundFgError: true,
      // Phase 2 (bgTracker): soundBgDone, soundBgInterrupt, soundBgError
      bgPushEnabled: true,
      turnCostBubble: true,
      turnCostColor: true,
      thinkingBubble: true,
      thinkingBubbleAutoPop: true,
      contextPollMs: 400,
      turnQuotaMode: 'standard',
      thinkingQuotaMode: 'off',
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

    function normalizePrefs(raw) {
      const src = raw && typeof raw === 'object' ? raw : {};
      const rawVer = src.prefsVersion;
      const sz = Number(src.size);
      const bs = Number(src.bubbleScale);
      const op = Number(src.opacity);
      const idleSec = Number(src.idleRotateSec);
      const thinkSec = Number(src.thinkRotateSec);
      const hasVol = src.volume !== undefined && src.volume !== null && src.volume !== '' && typeof src.volume !== 'boolean';
      const vol = hasVol ? Number(src.volume) : NaN;
      const pats = Number(src.patCount);
      return {
        prefsVersion: 2,
        enabled: src.enabled !== false,
        showStatsBar: src.showStatsBar !== false,
        size: Number.isFinite(sz) ? Math.max(64, Math.min(200, Math.round(sz))) : DEFAULT_PREFS.size,
        bubbleScale: Number.isFinite(bs) ? Math.max(0.65, Math.min(1.6, Math.round(bs * 100) / 100)) : 1,
        opacity: Number.isFinite(op) ? Math.max(0.35, Math.min(1, Math.round(op * 100) / 100)) : 1,
        idleRotateSec: Number.isFinite(idleSec) ? Math.max(3, Math.min(60, Math.round(idleSec))) : DEFAULT_PREFS.idleRotateSec,
        thinkRotateSec: Number.isFinite(thinkSec) ? Math.max(1, Math.min(30, Math.round(thinkSec))) : DEFAULT_PREFS.thinkRotateSec,
        volume: Number.isFinite(vol) ? Math.max(0, Math.min(1, Math.round(vol * 100) / 100)) : DEFAULT_PREFS.volume,
        soundInteract: src.soundInteract !== false,
        soundFgDone: src.soundFgDone !== false,
        soundFgAsk: src.soundFgAsk !== false,
        soundFgError: src.soundFgError !== false,
        // Phase 2 (bgTracker): soundBgDone, soundBgInterrupt, soundBgError
        bgPushEnabled: src.bgPushEnabled !== false,
        turnCostBubble: src.turnCostBubble !== false,
        turnCostColor: src.turnCostColor !== false,
        thinkingBubble: src.thinkingBubble !== false,
        thinkingBubbleAutoPop: src.thinkingBubbleAutoPop !== false,
        contextPollMs: Number(src.contextPollMs) === 1000 ? 1000 : 400,
        turnQuotaMode: ['off', 'cache', 'standard'].includes(src.turnQuotaMode) ? src.turnQuotaMode : 'standard',
        thinkingQuotaMode: ['off', 'cache', 'force'].includes(src.thinkingQuotaMode) ? src.thinkingQuotaMode : 'off',
        anchor: normalizeAnchor(src.anchor, rawVer),
        patCount: Number.isFinite(pats) && pats >= 0 ? Math.floor(pats) : 0
      };
    }

    let _cachedPrefs = null;

    function loadPrefs() {
      const saved = readJsonSafe(PREFS_PATH);
      const normalized = normalizePrefs(saved);
      if (saved && (!saved.prefsVersion || Number(saved.prefsVersion) < 2)) {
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

    let cachedStaticAssets = { sig: '', frames: null, quotaDialogues: null, thinkingDialogues: null };

    function computeStaticAssetsSig(framesRoot, dialoguesPath, thinkingDialoguesPath) {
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
      if (dialoguesPath) {
        try {
          if (fs.existsSync(dialoguesPath)) {
            const st = fs.statSync(dialoguesPath);
            parts.push(`d:quota_dialogues:${st.size}:${Math.trunc(st.mtimeMs)}`);
          }
        } catch {}
      }
      if (thinkingDialoguesPath) {
        try {
          if (fs.existsSync(thinkingDialoguesPath)) {
            const st = fs.statSync(thinkingDialoguesPath);
            parts.push(`d:thinking_dialogues:${st.size}:${Math.trunc(st.mtimeMs)}`);
          }
        } catch {}
      }
      return parts.join('|');
    }

    function loadBootAssets() {
      const framesRoot = path.join(PLUGIN_DIR, 'assets', 'frames');
      const dialoguesPath = path.join(PLUGIN_DIR, 'assets', 'quota_dialogues.json');
      const thinkingDialoguesPath = path.join(PLUGIN_DIR, 'assets', 'thinking_dialogues.json');
      const sig = computeStaticAssetsSig(framesRoot, dialoguesPath, thinkingDialoguesPath);

      let frames = cachedStaticAssets.frames;
      let quotaDialogues = cachedStaticAssets.quotaDialogues;
      let thinkingDialogues = cachedStaticAssets.thinkingDialogues;
      if (!frames || cachedStaticAssets.sig !== sig) {
        frames = {};
        for (const name of FRAME_KEYS) {
          const stateDir = path.join(framesRoot, name);
          const files = listFrameFiles(stateDir);
          const urls = [];
          for (const f of files) {
            const url = readImageDataUrl(path.join(stateDir, f), 4 * 1024 * 1024);
            if (url) urls.push(url);
          }
          frames[name] = urls;
        }

        const parsedDialogues = readJsonSafe(dialoguesPath);
        quotaDialogues = (parsedDialogues && typeof parsedDialogues === 'object' && parsedDialogues.pools)
          ? parsedDialogues
          : null;
        const parsedThinking = readJsonSafe(thinkingDialoguesPath);
        thinkingDialogues = (parsedThinking && typeof parsedThinking === 'object' && parsedThinking.pools)
          ? parsedThinking
          : null;
        cachedStaticAssets = { sig, frames, quotaDialogues, thinkingDialogues };
      }

      return { frames, quotaDialogues, thinkingDialogues };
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

    const MAX_HTTP_RESPONSE_BYTES = 5 * 1024 * 1024;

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
              resolve({ ok: false, status: 0, error: 'Response too large' });
              return;
            }
            chunks.push(c);
          });
          res.on('end', () => {
            if (aborted) return;
            const raw = Buffer.concat(chunks).toString('utf8').trim();
            if (res.statusCode < 200 || res.statusCode >= 300) {
              resolve({ ok: false, status: res.statusCode, error: raw || `HTTP ${res.statusCode}` });
              return;
            }
            try {
              resolve({ ok: true, status: res.statusCode, data: raw ? JSON.parse(raw) : {} });
            } catch {
              resolve({ ok: false, status: res.statusCode, error: 'Invalid JSON' });
            }
          });
        });
        req.on('timeout', () => {
          req.destroy();
          resolve({ ok: false, status: 0, error: 'Timeout' });
        });
        req.on('error', (err) => resolve({ ok: false, status: 0, error: err.message }));
        if (bodyBuf) {
          req.write(bodyBuf);
        }
        req.end();
      });
    }

    // --- Direct standalone pipeline against Language Server + transcript.jsonl ---
    let cachedHub = { info: null, checkedAt: 0 };
    function discoverLiveHubDaemon() {
      const now = Date.now();
      if (cachedHub.info && now - cachedHub.checkedAt < 10000 && isPidAlive(cachedHub.info.pid)) {
        return cachedHub.info;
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
        for (const f of files) {
          const info = readJsonSafe(f.fp);
          if (info && info.csrfToken && (info.httpPort || info.httpsPort) && isPidAlive(info.pid)) {
            cachedHub = { info, checkedAt: now };
            return info;
          }
        }
      } catch {}
      return null;
    }

    // ===== [DEBUG BEGIN] RPC 请求审计日志模块 (核验请求数专用，后续可改 ENABLED=false 或整体剥离) =====
    const debugRpcAudit = (() => {
      const ENABLED = true;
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
        if (!ENABLED || !_logPath) return;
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
            const planName = data?.userStatus?.planStatus?.planInfo?.planName || 'unknown';
            return `plan=${planName}`;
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

      function init() {
        if (!ENABLED) return;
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
        } catch {
          _logPath = '';
        }
      }

      function recordSkip(reason = 'lock') {
        try {
          if (!ENABLED) return;
          _skippedTotal += 1;
          _skippedByReason[reason] = (_skippedByReason[reason] || 0) + 1;
        } catch {}
      }

      function beginRpc(method) {
        try {
          if (!ENABLED || LOCAL_HIGH_FREQ_RPCS.has(method)) return null;
          return { t0: nowPerfMs() };
        } catch {
          return null;
        }
      }

      function finishRpc(token, { method, bodyObj, debugMeta, ok, data, errMsg }) {
        try {
          if (!ENABLED || !token || !_logPath) return;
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

      init();
      return { recordSkip, beginRpc, finishRpc };
    })();
    // ===== [DEBUG END] =====

    async function callLsRpc(method, bodyObj, timeoutMs = 3000, debugMeta = null) {
      const dbgToken = debugRpcAudit.beginRpc(method); // [DEBUG]
      const hub = discoverLiveHubDaemon();
      if (!hub) {
        debugRpcAudit.finishRpc(dbgToken, { method, bodyObj, debugMeta, ok: false, data: null, errMsg: 'no_hub' }); // [DEBUG]
        return null;
      }
      const headers = {
        'Content-Type': 'application/json',
        'Connect-Protocol-Version': '1',
        'x-codeium-csrf-token': hub.csrfToken
      };
      const reqPath = `/exa.language_server_pb.LanguageServerService/${method}`;
      let triedPort = false;
      let allTransportFailed = true;
      let lastErr = ''; // [DEBUG]
      if (hub.httpPort) {
        triedPort = true;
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
          debugRpcAudit.finishRpc(dbgToken, { method, bodyObj, debugMeta, ok: true, data: res.data, errMsg: '' }); // [DEBUG]
          return res.data;
        }
        lastErr = res.error || `HTTP_${res.status}`; // [DEBUG]
        if (res.status !== 0) allTransportFailed = false;
      }
      if (hub.httpsPort) {
        triedPort = true;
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
          debugRpcAudit.finishRpc(dbgToken, { method, bodyObj, debugMeta, ok: true, data: res.data, errMsg: '' }); // [DEBUG]
          return res.data;
        }
        lastErr = res.error || `HTTP_${res.status}`; // [DEBUG]
        if (res.status !== 0) allTransportFailed = false;
      }
      if (triedPort && allTransportFailed) {
        cachedHub = { info: null, checkedAt: 0 };
      }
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

    function parseDurationMs(val) {
      if (typeof val === 'number' && Number.isFinite(val)) return val;
      if (typeof val !== 'string') return 0;
      const m = /^([\d.]+)s$/i.exec(val.trim());
      if (!m) return 0;
      const sec = parseFloat(m[1]);
      return Number.isFinite(sec) && sec > 0 ? Math.round(sec * 1000) : 0;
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
      if (t === 'max' || t === 'extra high' || t === 'ultra' || t === 'elite' || t === 'pro') return 10;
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

    const QUOTA_FAMILY_RULES = [
      { key: 'gemini', label: 'Google Gemini', re: /gemini|google|\b(?:neon|hydrogen|carbon|orchestrator)\b/i },
      { key: 'claude', label: 'Anthropic Claude', re: /claude|anthropic|\b(?:opus|sonnet|haiku)\b/i }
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

    function classifyToolCallsWait(toolCalls) {
      if (!Array.isArray(toolCalls) || toolCalls.length === 0) return { kind: '', delayMs: 0 };
      let hasPerm = false;
      let maxDelayMs = 0;
      for (const tc of toolCalls) {
        if (!tc || typeof tc !== 'object') continue;
        const name = typeof tc.name === 'string' ? tc.name.trim() : '';
        const args = tc.args && typeof tc.args === 'object' ? tc.args : {};
        if (name === 'ask_question' || name === 'ask_user' || name === 'ask_followup_question') {
          return { kind: 'question', delayMs: 0 };
        }
        if (name === 'ask_custom_permission' || name.includes('permission')) {
          return { kind: 'permission', delayMs: 0 };
        }
        if (name === 'run_command') {
          const rawWait = parseInt(String(args.WaitMsBeforeAsync ?? '').replace(/^["'\s]+|["'\s]+$/g, ''), 10);
          const waitMs = Number.isFinite(rawWait) && rawWait > 0 ? Math.min(Math.max(rawWait, 500), 15000) : 5000;
          hasPerm = true;
          maxDelayMs = Math.max(maxDelayMs, waitMs + 3000);
          continue;
        }
        if (['read_file', 'write_file', 'edit_file', 'view_file', 'list_dir', 'delete_file'].includes(name)) {
          hasPerm = true;
          maxDelayMs = Math.max(maxDelayMs, 5000);
        }
      }
      return hasPerm ? { kind: 'permission', delayMs: maxDelayMs } : { kind: '', delayMs: 0 };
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
        lastPlannerStepTok: null,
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
        lastToolCalls: [],
        lastStepMs: 0,
        lastPlannerCreatedMs: 0,
        lastOut: 0
      };
    }

    function applyTranscriptLine(acc, obj) {
      if (!obj || typeof obj !== 'object') return;
      const stepIdx = typeof obj.step_index === 'number' ? obj.step_index : -1;
      if (stepIdx >= 0 && stepIdx + 1 > acc.steps) {
        acc.steps = stepIdx + 1;
      }
      const isRepeatStep = stepIdx >= 0 && stepIdx === acc.lastParsedStepIndex;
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
        acc.lastStepType = 'USER_INPUT';
        acc.lastStepStatus = typeof obj.status === 'string' && obj.status ? obj.status : 'DONE';
        acc.lastToolCalls = [];
        if (!isRepeatStep) {
          acc.rounds += 1;
          if (!acc.firstPromptEstTok) {
            acc.firstPromptEstTok = Math.round(clean.length / 4);
          }
          if (stepIdx >= 0) acc.lastParsedStepIndex = stepIdx;
        }
        return;
      }

      if (type === 'PLANNER_RESPONSE') {
        acc.lastStepType = 'PLANNER_RESPONSE';
        acc.lastStepStatus = typeof obj.status === 'string' && obj.status ? obj.status : 'DONE';
        acc.lastToolCalls = Array.isArray(obj.tool_calls) ? obj.tool_calls : [];

        const inTok = typeof obj.input_tokens === 'number' && obj.input_tokens > 0 ? obj.input_tokens : 0;
        const cacheTok = typeof obj.cache_read_tokens === 'number' && obj.cache_read_tokens > 0 ? obj.cache_read_tokens : 0;
        const outTok = typeof obj.output_tokens === 'number' && obj.output_tokens > 0 ? obj.output_tokens : 0;
        const totalTok = inTok + cacheTok;
        if (totalTok > 0) {
          if (!acc.baseContextTokens) {
            acc.baseContextTokens = Math.max(4000, totalTok - acc.firstPromptEstTok);
          }
          acc.lastPlannerTokens = totalTok;
          acc.contextTokens = totalTok;
          acc.postCompactPending = false;
        }
        const prevTok = (isRepeatStep && acc.lastPlannerStepTok)
          ? acc.lastPlannerStepTok
          : { inTok: 0, cacheTok: 0, outTok: 0 };
        const effInTok = inTok > 0 ? inTok : prevTok.inTok;
        const effCacheTok = cacheTok > 0 ? cacheTok : prevTok.cacheTok;
        const effOutTok = outTok > 0 ? outTok : prevTok.outTok;
        const deltaIn = effInTok - prevTok.inTok;
        const deltaCache = effCacheTok - prevTok.cacheTok;
        const deltaOut = effOutTok - prevTok.outTok;
        if (deltaIn !== 0 || deltaCache !== 0 || deltaOut !== 0) {
          acc.inputTokens = Math.max(0, acc.inputTokens + deltaIn);
          acc.cacheReadTokens = Math.max(0, acc.cacheReadTokens + deltaCache);
          acc.outputTokens = Math.max(0, acc.outputTokens + deltaOut);
        }
        acc.lastPlannerStepTok = { inTok: effInTok, cacheTok: effCacheTok, outTok: effOutTok };
        if (createdMs > 0) acc.lastPlannerCreatedMs = createdMs;
        if (effOutTok > 0) acc.lastOut = effOutTok;
        if (stepIdx >= 0) acc.lastParsedStepIndex = stepIdx;
        return;
      }

      if (type === 'CHECKPOINT') {
        if (isRepeatStep) return;
        if (stepIdx >= 0) acc.lastParsedStepIndex = stepIdx;
        acc.compactions += 1;
        const truncMatch = /<truncated\s+(\d+)\s+bytes>/i.exec(content);
        const extraBytes = truncMatch ? (parseInt(truncMatch[1], 10) || 0) : 0;
        const summaryTokens = Math.max(500, Math.round((content.length + extraBytes) / 4));
        const baseTok = acc.baseContextTokens > 0 ? acc.baseContextTokens : 21000;
        const estimatedPostCompact = baseTok + summaryTokens;
        acc.contextTokens = acc.lastPlannerTokens > 0
          ? Math.min(acc.lastPlannerTokens, estimatedPostCompact)
          : estimatedPostCompact;
        acc.postCompactPending = true;
        return;
      }

      if (type === 'GENERIC' || type === 'SYSTEM_MESSAGE') {
        acc.lastStepType = type;
        acc.lastStepStatus = typeof obj.status === 'string' && obj.status ? obj.status : 'DONE';
        acc.lastToolCalls = [];
        if (stepIdx >= 0) acc.lastParsedStepIndex = stepIdx;
        return;
      }

      if (type === 'ERROR_MESSAGE') {
        acc.lastStepType = 'ERROR_MESSAGE';
        acc.lastStepStatus = 'ERROR';
        acc.lastToolCalls = [];
        if (stepIdx >= 0) acc.lastParsedStepIndex = stepIdx;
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
        tokPerSec: 0,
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
        out.totalTokens = out.inputTokens + out.cacheReadTokens + out.outputTokens;
        const denom = out.inputTokens + out.cacheReadTokens;
        out.cacheHitPct = denom > 0 ? Math.min(100, Math.round((out.cacheReadTokens / denom) * 1000) / 10) : null;
        if (out.rounds === 0 && out.steps > 0) out.rounds = 1;
        if (acc.lastOut > 0 && acc.lastPlannerCreatedMs > 0) {
          const dt = Math.max(0.5, (st.mtimeMs - acc.lastPlannerCreatedMs) / 1000);
          if (dt <= 120) {
            const spd = Math.round((acc.lastOut / dt) * 10) / 10;
            if (spd <= 1500) out.tokPerSec = spd;
          }
        }
        const lastHasTools = acc.lastToolCalls.length > 0;
        const nowMs = Date.now();
        const lastActMs = Math.max(st.mtimeMs || 0, acc.lastStepMs || 0, acc.lastActiveMs || 0);
        out.lastActMs = lastActMs;
        const isTerminalErrOrCancel = acc.lastStepStatus === 'CANCELED' || acc.lastStepStatus === 'ERROR';
        if (!isTerminalErrOrCancel && acc.lastStepType === 'PLANNER_RESPONSE' && lastHasTools && lastActMs > 0) {
          const waitInfo = classifyToolCallsWait(acc.lastToolCalls);
          const elapsed = nowMs - lastActMs;
          if (waitInfo.kind && elapsed >= waitInfo.delayMs && elapsed <= 12 * 60 * 60 * 1000) {
            out.waitState = waitInfo.kind;
          }
        }
        out.isThinking =
          !out.waitState &&
          !isTerminalErrOrCancel &&
          lastActMs > 0 &&
          nowMs - lastActMs <= 180000 &&
          (acc.lastStepStatus === 'RUNNING' ||
            acc.lastStepType === 'USER_INPUT' ||
            acc.lastStepType === 'GENERIC' ||
            acc.lastStepType === 'SYSTEM_MESSAGE' ||
            (acc.lastStepType === 'PLANNER_RESPONSE' && lastHasTools));
      } catch {}
      return out;
    }

    function classifyWaitingStep(ws) {
      const stepObj = (ws && ws.step && typeof ws.step === 'object') ? ws.step : {};
      if (stepObj.case === 'askQuestion' || stepObj.askQuestion) return 'question';
      if (stepObj.case === 'runCommand' || stepObj.runCommand) return 'permission';
      if (stepObj.case === 'openBrowserUrl' || stepObj.openBrowserUrl) return 'permission';
      const ri =
        stepObj.requestedInteraction ||
        (stepObj.value && stepObj.value.requestedInteraction) ||
        (ws && ws.requestedInteraction);
      const inter = (ri && ri.interaction) || ri;
      if (inter && (inter.case === 'permission' || inter.permission)) return 'permission';
      return 'review';
    }

    function extractTrajectoryWaitKind(traj) {
      if (!traj || typeof traj !== 'object') return '';
      if (traj.killed || traj.latestExecutorTerminationReason === 'EXECUTOR_TERMINATION_REASON_USER_CANCELED') {
        return '';
      }
      if (!Array.isArray(traj.waitingSteps) || traj.waitingSteps.length === 0) return '';
      const st = String(traj.status || '');
      if (
        st === 'CASCADE_RUN_STATUS_RUNNING' ||
        st === 'CASCADE_RUN_STATUS_BUSY' ||
        st === 'CASCADE_RUN_STATUS_IDLE' ||
        Boolean(traj.hasActiveChildren)
      ) {
        return classifyWaitingStep(traj.waitingSteps[0]);
      }
      return '';
    }

    function resolveConvTerminalState(traj, parsed) {
      const st = String((traj && traj.status) || '');
      const reason = String((traj && traj.latestExecutorTerminationReason) || '');
      if (
        (traj && (
          Boolean(traj.killed) ||
          st === 'CASCADE_RUN_STATUS_CANCELING' ||
          reason === 'EXECUTOR_TERMINATION_REASON_USER_CANCELED' ||
          /CANCEL/i.test(reason)
        )) ||
        (parsed && parsed.lastStepStatus === 'CANCELED')
      ) {
        return 'canceled';
      }
      if (
        (parsed && (parsed.lastStepType === 'ERROR_MESSAGE' || parsed.lastStepStatus === 'ERROR')) ||
        (traj && (
          /ERROR|FAIL|CRASH|PANIC|TIMEOUT/i.test(st) ||
          (reason &&
            !/UNSPECIFIED|NO_REASON|NONE|COMPLETE|DONE|FINISHED|SUCCESS|NORMAL|STOP|USER_CANCELED|CANCEL/i.test(reason) &&
            /ERROR|FAIL|ABORT|EXCEED|LIMIT|EXHAUST|CRASH|PANIC|TIMEOUT|INTERNAL|UNAVAILABLE/i.test(reason))
        ))
      ) {
        return 'error';
      }
      return 'ok';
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

    const lsBridgeManager = (() => {
      const NATURAL_LOCK_MS = 15000;          // Shared 15s lock for poke / right-click card / short-refresh / blur>=5m / thinking-cache
      const THINK_FORCE_LOCK_MS = 5000;       // 5s lock for thinking real-time force mode
      const TURN_FORCE_GUARD_MS = 3000;       // 3s anti-spam guard for Stage 2 cloud force at turn-end
      const FULL_FORCE_LOCK_MS = 15000;       // 15s anti-spam lock for 1s hold full refresh
      const FAIL_RETRY_BACKOFF_MS = 5000;     // 5s backoff when LS is unreachable/cold
      const UNKNOWN_MODEL_PROBE_MS = 60000;   // 60s cooldown when probing catalog for an unseen modelEnum
      const TRAJ_SUMMARY_TTL_MS = 300;        // 300ms cache + single-flight for local GetAllCascadeTrajectories
      const MAX_GEN_META_CACHE = 64;

      // Static Infinite-TTL Layer (Plan + Model Catalog bundled)
      let _cachedPlan = null;
      let _planInFlight = null;
      let _lastPlanFailAtMs = 0;
      let _cachedModelsCatalog = { models: [], defaultModelEnum: '', fetchedAtMs: 0 };
      let _modelsInFlight = null;
      let _lastModelsFailAtMs = 0;
      let _lastUnknownModelProbeAtMs = 0;

      // Quota Gatekeeper Layer
      let _cachedQuota = null;
      let _rawQuotaFingerprint = '';
      let _lastQuotaAtMs = 0;
      let _lastQuotaFailAtMs = 0;
      let _lastThinkForceAtMs = 0;
      let _lastTurnForceAtMs = 0;
      let _lastFullForceAtMs = 0;
      let _quotaInFlight = null;

      // Local Trajectory & Metadata Layer
      let _cachedLsSummaries = { summaries: null, fetchedAt: 0 };
      let _summariesInFlight = null;
      const _genMetaCache = new Map();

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
              const us = res.userStatus;
              _cachedPlan = {
                planName: (us.planStatus && us.planStatus.planInfo && us.planStatus.planInfo.planName) || '',
                email: us.email || '',
                userName: us.name || ''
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
            if (isForce && (forceOrigin === 'turn-end' || forceOrigin === 'turn-end-s2')) _quotaInFlight.markTurnForce = true;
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
          markTurnForce: isForce && (forceOrigin === 'turn-end' || forceOrigin === 'turn-end-s2' || forceOrigin === 'full')
        };
        flight.promise = (async () => {
          try {
            if (prevPromise) {
              try { await prevPromise; } catch {}
            }
            const res = await callLsRpc(
              'RetrieveUserQuotaSummary',
              isForce ? { forceRefresh: true } : {},
              5000,
              { origin: forceOrigin || (isForce ? 'force' : 'natural'), force: isForce } // [DEBUG]
            );
            if (res !== null) {
              const summary = parseUserQuotaSummary(res);
              if (summary) {
                const doneAt = Date.now();
                const nextFp = computeRawQuotaFingerprint(res);
                _cachedQuota = { ...summary, fetchedAtMs: doneAt };
                _rawQuotaFingerprint = nextFp;
                _lastQuotaAtMs = doneAt;
                _lastQuotaFailAtMs = 0;
                if (flight.markThinkForce) _lastThinkForceAtMs = doneAt;
                if (flight.markTurnForce) _lastTurnForceAtMs = doneAt;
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
        return _cachedPlan || { planName: '', email: '', userName: '' };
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
        const prevFp = _rawQuotaFingerprint;
        if (_quotaInFlight) {
          if (_quotaInFlight.isForce) {
            _quotaInFlight.markTurnForce = true;
            debugRpcAudit.recordSkip('inFlight'); // [DEBUG]
            return _quotaInFlight.promise;
          }
          await _quotaInFlight.promise;
          if (prevFp && _rawQuotaFingerprint && _rawQuotaFingerprint !== prevFp) {
            return _cachedQuota;
          }
        }
        // Stage 1: Always inspect local 127.0.0.1 LS memory cache first (0 cloud penetration)
        if (_cachedQuota && prevFp) {
          await _runQuotaFetch(false, 'turn-end-s1'); // [DEBUG] origin='turn-end-s1'
          if (_rawQuotaFingerprint && _rawQuotaFingerprint !== prevFp) {
            return _cachedQuota;
          }
        }
        // Stage 2: Gate cloud-penetrating remote force behind dedicated 3s turn-force cooldown
        if (_cachedQuota && _lastTurnForceAtMs > 0 && Date.now() - _lastTurnForceAtMs < TURN_FORCE_GUARD_MS) {
          debugRpcAudit.recordSkip('turnGuard'); // [DEBUG]
          return _cachedQuota;
        }
        return _runQuotaFetch(true, 'turn-end-s2'); // [DEBUG] origin='turn-end-s2'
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
        if (_lastFullForceAtMs > 0 && now - _lastFullForceAtMs < FULL_FORCE_LOCK_MS && _cachedQuota) {
          debugRpcAudit.recordSkip('fullLock'); // [DEBUG]
          return { quota: _cachedQuota, plan: getPlanSnapshot(), throttled: true };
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
        return { quota: _cachedQuota, plan: getPlanSnapshot(), throttled: false };
      }

      function _fetchLsTrajectorySummaries() {
        const now = Date.now();
        if (_cachedLsSummaries.summaries && now - _cachedLsSummaries.fetchedAt < TRAJ_SUMMARY_TTL_MS) {
          return Promise.resolve(_cachedLsSummaries.summaries);
        }
        if (_summariesInFlight) {
          return _summariesInFlight;
        }
        _summariesInFlight = (async () => {
          try {
            const trajRes = await callLsRpc('GetAllCascadeTrajectories', { excludeSubtrajectories: true }, 2500);
            if (trajRes && trajRes.trajectorySummaries && typeof trajRes.trajectorySummaries === 'object') {
              _cachedLsSummaries = { summaries: trajRes.trajectorySummaries, fetchedAt: Date.now() };
              return _cachedLsSummaries.summaries;
            }
          } catch {} finally {
            _summariesInFlight = null;
          }
          return _cachedLsSummaries.summaries || {};
        })();
        return _summariesInFlight;
      }

      async function getContextInfo(reqConvId) {
        if (!_cachedPlan && (_lastPlanFailAtMs === 0 || Date.now() - _lastPlanFailAtMs >= FAIL_RETRY_BACKOFF_MS)) {
          void ensureStaticBundle(false, 'lazy-boot'); // [DEBUG]
        }
        const convId = (reqConvId && UUID_RE.test(String(reqConvId).trim())) ? String(reqConvId).trim().toLowerCase() : '';
        if (!convId) return null;

        const summaries = await _fetchLsTrajectorySummaries();
        const now = Date.now();
        const parsed = parseTranscript(convId);
        const traj = summaries ? (summaries[convId] || null) : null;
        if (traj) {
          if (Number(traj.stepCount) > parsed.steps) parsed.steps = Number(traj.stepCount);
          const lsWaitKind = extractTrajectoryWaitKind(traj);
          if (lsWaitKind) {
            parsed.waitState = lsWaitKind;
            parsed.isThinking = false;
          } else if (traj.status === 'CASCADE_RUN_STATUS_CANCELING' || traj.killed) {
            parsed.isThinking = false;
            parsed.waitState = '';
          } else if (
            (traj.status === 'CASCADE_RUN_STATUS_RUNNING' ||
              traj.status === 'CASCADE_RUN_STATUS_BUSY' ||
              Boolean(traj.hasActiveChildren)) &&
            !parsed.waitState
          ) {
            parsed.isThinking = true;
          } else if (traj.status === 'CASCADE_RUN_STATUS_IDLE' && !traj.hasActiveChildren) {
            const preTerm = resolveConvTerminalState(traj, parsed);
            const idleGraceMs = preTerm !== 'ok' ? 0 : 600;
            if (!parsed.lastActMs || now >= parsed.lastActMs + idleGraceMs) {
              parsed.isThinking = false;
              parsed.waitState = '';
            }
          }
        }
        const terminalState = resolveConvTerminalState(traj, parsed);

        const gmCached = _genMetaCache.get(convId);
        let gm = (
          gmCached &&
          (now - gmCached.ts < 3000) &&
          gmCached.steps === parsed.steps &&
          gmCached.isThinking === parsed.isThinking
        )
          ? gmCached.data
          : null;

        if (!gm) {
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
          let ttftMs = 0;
          let tokPerSec = 0;
          let fallbackSpd = 0;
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
            const mLabel =
              (cm && cm.modelDisplayName) ||
              (item.plannerConfig && item.plannerConfig.modelName) ||
              (cm && cm.responseModel) ||
              '';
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
              const sm = parseDurationMs(cm.streamingDuration);
              const ot = Number(cm.usage && (cm.usage.responseOutputTokens || cm.usage.outputTokens)) || 0;
              if (sm > 0 && ot > 0) {
                const spd = Math.round((ot / (sm / 1000)) * 10) / 10;
                if (spd > 0 && spd <= 1500) {
                  if (!tokPerSec && sm >= 450) tokPerSec = spd;
                  else if (!fallbackSpd && sm >= 150) fallbackSpd = spd;
                }
              }
              if (!ttftMs) ttftMs = parseDurationMs(cm.timeToFirstToken);
            }
            if ((foundEnum || foundLabel) && maxContextTokens > 0 && tokPerSec > 0) break;
          }
          if (!tokPerSec && fallbackSpd) tokPerSec = fallbackSpd;
          if (tokPerSec > 1500) tokPerSec = 0;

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
          gm = {
            maxContextTokens: maxContextTokens || (prevData ? prevData.maxContextTokens : 0),
            estimatedTokensUsed: estimatedTokensUsed || (prevData ? prevData.estimatedTokensUsed : 0),
            modelLabel: modelLabel || (prevData ? prevData.modelLabel : ''),
            modelEnum: modelEnum || (prevData ? prevData.modelEnum : ''),
            ttftMs: ttftMs || (prevData ? prevData.ttftMs : 0),
            tokPerSec: tokPerSec || (prevData ? prevData.tokPerSec : 0)
          };
          if (gmRes !== null) {
            if (_genMetaCache.has(convId)) _genMetaCache.delete(convId);
            else if (_genMetaCache.size >= MAX_GEN_META_CACHE) {
              const oldestKey = _genMetaCache.keys().next().value;
              if (oldestKey !== undefined) _genMetaCache.delete(oldestKey);
            }
            _genMetaCache.set(convId, { ts: Date.now(), steps: parsed.steps, isThinking: parsed.isThinking, data: gm });
          }
        }

        const ctxTok = parsed.postCompactPending
          ? parsed.contextTokens
          : Math.max(parsed.contextTokens, gm.estimatedTokensUsed || 0);
        const modelHint = `${gm.modelLabel || ''} ${gm.modelEnum || ''}`.trim();
        const rawSrvMax = gm.maxContextTokens || 0;
        const ctxMax = (modelHint && /claude|anthropic|\b(?:opus|sonnet|haiku)\b/i.test(modelHint))
          ? rawSrvMax
          : ((modelHint && /gemini|google|\b(?:neon|hydrogen|carbon|orchestrator)\b/i.test(modelHint)) ? 512000 : rawSrvMax);
        const zeroConvPct = (parsed.steps === 0 && ctxTok === 0) ? 0 : null;
        const rawSpd = gm.tokPerSec || parsed.tokPerSec || 0;
        const finalTokPerSec = rawSpd > 0 && rawSpd <= 1500 ? rawSpd : 0;
        const contextSource = rawSrvMax > 0 ? 'server' : ((parsed.steps === 0 && ctxTok === 0) ? 'none' : 'observed');

        return {
          id: convId,
          isThinking: parsed.isThinking,
          waitState: parsed.waitState || '',
          terminalState,
          lastActMs: parsed.lastActMs || 0,
          modelEnum: gm.modelEnum || '',
          modelLabel: gm.modelLabel || '',
          rounds: parsed.rounds,
          steps: parsed.steps,
          tokPerSec: finalTokPerSec,
          ttftMs: gm.ttftMs || 0,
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

      return {
        getUserStatus,
        getModelCatalog,
        ensureStaticBundle,
        getQuotaSnapshot,
        getPlanSnapshot,
        getQuotaInfoNatural,
        getQuotaForceTurnEnd,
        getQuotaForceAtThinking,
        forceRefreshAll,
        getContextInfo
      };
    })();

    function loadPluginVersion() {
      const manifest = readJsonSafe(PLUGIN_MANIFEST_PATH);
      const raw = manifest && typeof manifest.version === 'string' ? manifest.version.trim() : '';
      return raw || FALLBACK_PLUGIN_VERSION;
    }

    // --- Background Push Metronome for Hidden / Minimized Windows ---
    const hiddenPushManager = (() => {
      const HIDDEN_PUSH_INTERVAL_MS = 1000;
      const _winMap = new Map(); // wcId -> { wc, hidden: boolean, convId: string }
      let _timer = null;
      let _tickInFlight = false;

      function pruneAndCheckEligible() {
        const prefs = getCachedPrefs();
        const allowPush = Boolean(prefs && prefs.enabled !== false && prefs.bgPushEnabled !== false);
        let hasTarget = false;
        for (const [wcId, entry] of _winMap.entries()) {
          if (!entry || !entry.wc || entry.wc.isDestroyed()) {
            _winMap.delete(wcId);
            continue;
          }
          // Phase 2 (bgTracker): cross-session pushes can also wake hidden windows without active convId
          if (allowPush && entry.hidden && entry.convId) {
            hasTarget = true;
          }
        }
        return hasTarget;
      }

      async function runTick() {
        if (_tickInFlight) return;
        if (!pruneAndCheckEligible()) {
          syncTimer();
          return;
        }
        _tickInFlight = true;
        try {
          const targetsByConv = new Map();
          for (const entry of _winMap.values()) {
            if (!entry.wc || entry.wc.isDestroyed() || !entry.hidden || !entry.convId) continue;
            let list = targetsByConv.get(entry.convId);
            if (!list) {
              list = [];
              targetsByConv.set(entry.convId, list);
            }
            list.push(entry);
          }
          for (const [convId, entries] of targetsByConv.entries()) {
            const conv = await lsBridgeManager.getContextInfo(convId);
            const payload = {
              ok: true,
              ts: Date.now(),
              reqConvId: convId,
              conv,
              quota: lsBridgeManager.getQuotaSnapshot(),
              plan: lsBridgeManager.getPlanSnapshot()
            };
            for (const entry of entries) {
              try {
                if (entry.wc && !entry.wc.isDestroyed() && entry.hidden && entry.convId === convId) {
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
        const wcId = wc.id;
        let entry = _winMap.get(wcId);
        if (!entry) {
          entry = { wc, hidden: false, convId: '' };
          _winMap.set(wcId, entry);
          wc.once('destroyed', () => {
            _winMap.delete(wcId);
            syncTimer();
          });
        }
        if (patch && typeof patch.hidden === 'boolean') {
          entry.hidden = patch.hidden;
        }
        if (patch && typeof patch.convId === 'string') {
          const clean = patch.convId.trim();
          entry.convId = UUID_RE.test(clean) ? clean.toLowerCase() : '';
        }
        syncTimer();
      }

      return { registerOrUpdate, syncTimer };
    })();

    ipcMain.on('geminitan-hud:sync-visibility', (event, payload) => {
      const wc = event && event.sender;
      if (!wc) return;
      const p = payload && typeof payload === 'object' ? payload : {};
      hiddenPushManager.registerOrUpdate(wc, {
        hidden: Boolean(p.hidden),
        ...(typeof p.convId === 'string' ? { convId: p.convId } : {})
      });
    });

    ipcMain.handle('geminitan-hud:get-boot', async () => {
      const prefs = loadPrefs();
      const assets = loadBootAssets();
      return {
        ok: true,
        pluginVersion: loadPluginVersion(),
        prefs,
        frames: assets.frames,
        quotaDialogues: assets.quotaDialogues || null,
        thinkingDialogues: assets.thinkingDialogues || null
      };
    });

    ipcMain.handle('geminitan-hud:save-prefs', async (_event, patch) => {
      const safePatch = patch && typeof patch === 'object' ? { ...patch } : {};
      const next = savePrefs(safePatch);
      hiddenPushManager.syncTimer();
      return next;
    });

    ipcMain.handle('geminitan-hud:get-state', async (event, convId) => {
      const normalizedConvId = (typeof convId === 'string' && UUID_RE.test(convId.trim())) ? convId.trim().toLowerCase() : '';
      if (event && event.sender) {
        hiddenPushManager.registerOrUpdate(event.sender, { convId: normalizedConvId });
      }
      const conv = await lsBridgeManager.getContextInfo(normalizedConvId);
      return {
        ok: true,
        ts: Date.now(),
        conv,
        quota: lsBridgeManager.getQuotaSnapshot(),
        plan: lsBridgeManager.getPlanSnapshot()
      };
    });

    ipcMain.handle('geminitan-hud:fetch-quota', async (_event, rawMode) => {
      const mode = typeof rawMode === 'string' ? rawMode : 'natural';
      let throttled = false;
      if (mode === 'boot-init') {
        await lsBridgeManager.ensureStaticBundle(false);
      } else if (mode === 'turn-end-force') {
        await lsBridgeManager.getQuotaForceTurnEnd();
      } else if (mode === 'thinking-force') {
        await lsBridgeManager.getQuotaForceAtThinking();
      } else if (mode === 'full-force') {
        const res = await lsBridgeManager.forceRefreshAll();
        throttled = Boolean(res && res.throttled);
      } else {
        await lsBridgeManager.getQuotaInfoNatural();
      }
      return {
        ok: true,
        ts: Date.now(),
        throttled,
        quota: lsBridgeManager.getQuotaSnapshot(),
        plan: lsBridgeManager.getPlanSnapshot()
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
