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
    const FALLBACK_PLUGIN_VERSION = '0.8.3-rc.1+1129';
    const PREFS_PATH = path.join(PLUGIN_DIR, 'hud_prefs.json');
    const RUNTIME_PTR_PATH = path.join(PLUGIN_DIR, 'runtime_server.json');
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
      soundEnabled: true,
      soundSet: 'boing',
      volume: 0.78,
      customAudioPath: '',
      completionSound: false,
      turnCostBubble: true,
      thinkingBubble: true,
      thinkingBubbleAutoPop: true,
      anchor: { ...DEFAULT_ANCHOR },
      patCount: 0
    };

    const SOUND_FILES = [
      'boing_press',
      'boing_release',
      'nya_press',
      'nya_release',
      'duck_press',
      'duck_release',
      'combo_chime'
    ];

    const AUDIO_MIME_MAP = {
      '.wav': 'audio/wav',
      '.mp3': 'audio/mpeg',
      '.ogg': 'audio/ogg',
      '.m4a': 'audio/mp4',
      '.aac': 'audio/aac',
      '.flac': 'audio/flac',
      '.webm': 'audio/webm'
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
      const vol = Number(src.volume);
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
        soundEnabled: src.soundEnabled !== false,
        soundSet: ['boing', 'nya', 'duck', 'custom'].includes(src.soundSet) ? src.soundSet : 'boing',
        volume: Number.isFinite(vol) ? Math.max(0, Math.min(1, Math.round(vol * 100) / 100)) : DEFAULT_PREFS.volume,
        customAudioPath: typeof src.customAudioPath === 'string' ? src.customAudioPath.trim() : '',
        completionSound: Boolean(src.completionSound),
        turnCostBubble: src.turnCostBubble !== false,
        thinkingBubble: src.thinkingBubble !== false,
        thinkingBubbleAutoPop: src.thinkingBubbleAutoPop !== false,
        anchor: normalizeAnchor(src.anchor, rawVer),
        patCount: Number.isFinite(pats) && pats >= 0 ? Math.floor(pats) : 0
      };
    }

    function loadPrefs() {
      const saved = readJsonSafe(PREFS_PATH);
      const normalized = normalizePrefs(saved);
      if (saved && (!saved.prefsVersion || Number(saved.prefsVersion) < 2)) {
        try {
          fs.mkdirSync(PLUGIN_DIR, { recursive: true });
          fs.writeFileSync(PREFS_PATH, JSON.stringify(normalized, null, 2), 'utf8');
        } catch {}
      }
      return normalized;
    }

    function savePrefs(patch) {
      const current = loadPrefs();
      const nextRaw = { ...current, ...(patch && typeof patch === 'object' ? patch : {}), prefsVersion: 2 };
      const next = normalizePrefs(nextRaw);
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

    let cachedStaticAssets = { sig: '', frames: null, sounds: null, quotaDialogues: null, thinkingDialogues: null };

    function computeStaticAssetsSig(framesRoot, soundsRoot, dialoguesPath, thinkingDialoguesPath) {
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
      for (const name of SOUND_FILES) {
        try {
          const sp = path.join(soundsRoot, `${name}.wav`);
          if (fs.existsSync(sp)) {
            const st = fs.statSync(sp);
            parts.push(`s:${name}:${st.size}:${Math.trunc(st.mtimeMs)}`);
          }
        } catch {}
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

    function loadBootAssets(prefs) {
      const framesRoot = path.join(PLUGIN_DIR, 'assets', 'frames');
      const soundsRoot = path.join(PLUGIN_DIR, 'assets', 'sounds');
      const dialoguesPath = path.join(PLUGIN_DIR, 'assets', 'quota_dialogues.json');
      const thinkingDialoguesPath = path.join(PLUGIN_DIR, 'assets', 'thinking_dialogues.json');
      const sig = computeStaticAssetsSig(framesRoot, soundsRoot, dialoguesPath, thinkingDialoguesPath);

      let frames = cachedStaticAssets.frames;
      let sounds = cachedStaticAssets.sounds;
      let quotaDialogues = cachedStaticAssets.quotaDialogues;
      let thinkingDialogues = cachedStaticAssets.thinkingDialogues;
      if (!frames || !sounds || cachedStaticAssets.sig !== sig) {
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

        sounds = {};
        for (const name of SOUND_FILES) {
          const sp = path.join(soundsRoot, `${name}.wav`);
          const b64 = readBase64Asset(sp, 2 * 1024 * 1024);
          if (b64) {
            sounds[name] = b64;
          }
        }
        const parsedDialogues = readJsonSafe(dialoguesPath);
        quotaDialogues = (parsedDialogues && typeof parsedDialogues === 'object' && parsedDialogues.pools)
          ? parsedDialogues
          : null;
        const parsedThinking = readJsonSafe(thinkingDialoguesPath);
        thinkingDialogues = (parsedThinking && typeof parsedThinking === 'object' && parsedThinking.pools)
          ? parsedThinking
          : null;
        cachedStaticAssets = { sig, frames, sounds, quotaDialogues, thinkingDialogues };
      }

      let customAudio = null;
      if (prefs && prefs.customAudioPath) {
        const ext = path.extname(prefs.customAudioPath).toLowerCase();
        const mime = AUDIO_MIME_MAP[ext] || '';
        const b64 = mime ? readBase64Asset(prefs.customAudioPath, 8 * 1024 * 1024) : '';
        if (b64) {
          customAudio = {
            path: prefs.customAudioPath,
            name: path.basename(prefs.customAudioPath),
            mime,
            b64
          };
        }
      }

      return { frames, sounds, quotaDialogues, thinkingDialogues, customAudio };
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

    function findSidecarServerInfo() {
      const candidates = [
        RUNTIME_PTR_PATH,
        path.join(APP_DATA_DIR, 'sidecar_data', 'agy-geminitan-hud', 'geminitan-hud', 'data', 'server_info.json')
      ];
      for (const p of candidates) {
        const info = readJsonSafe(p);
        if (info && info.port && (!info.pid || isPidAlive(info.pid))) {
          return info;
        }
      }
      return null;
    }

    const MAX_HTTP_RESPONSE_BYTES = 5 * 1024 * 1024;

    function httpJsonRequest({ port, path: reqPath, method = 'GET', headers = {}, body = null, useHttps = false, timeoutMs = 1500 }) {
      return new Promise((resolve) => {
        const mod = useHttps ? https : http;
        const opts = {
          hostname: '127.0.0.1',
          port: Number(port),
          path: reqPath,
          method,
          headers: { Accept: 'application/json', ...headers },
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
        if (body !== null) {
          req.write(typeof body === 'string' ? body : JSON.stringify(body));
        }
        req.end();
      });
    }

    // --- Direct fallback against Language Server + transcript.jsonl when sidecar isn't up yet ---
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

    async function callLsFallback(method, bodyObj) {
      const hub = discoverLiveHubDaemon();
      if (!hub) return null;
      const headers = {
        'Content-Type': 'application/json',
        'x-codeium-csrf-token': hub.csrfToken
      };
      const reqPath = `/exa.language_server_pb.LanguageServerService/${method}`;
      if (hub.httpPort) {
        const res = await httpJsonRequest({
          port: hub.httpPort,
          path: reqPath,
          method: 'POST',
          headers,
          body: bodyObj || {},
          useHttps: false,
          timeoutMs: 2500
        });
        if (res.ok) return res.data;
      }
      if (hub.httpsPort) {
        const res = await httpJsonRequest({
          port: hub.httpsPort,
          path: reqPath,
          method: 'POST',
          headers,
          body: bodyObj || {},
          useHttps: true,
          timeoutMs: 2500
        });
        if (res.ok) return res.data;
      }
      return null;
    }

    function parseDurationMs(val) {
      if (typeof val === 'number' && Number.isFinite(val)) return val;
      if (typeof val !== 'string') return 0;
      const m = /^([\d.]+)s$/i.exec(val.trim());
      if (!m) return 0;
      const sec = parseFloat(m[1]);
      return Number.isFinite(sec) && sec > 0 ? Math.round(sec * 1000) : 0;
    }

    function classifyFallbackToolCallsWait(toolCalls) {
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

    const fallbackTranscriptCache = new Map();
    const MAX_FALLBACK_TRANSCRIPT_CACHE = 32;

    function createTranscriptAccum() {
      return {
        offsetBytes: 0,
        fileSize: 0,
        mtimeMs: 0,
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

    function applyTranscriptChunk(acc, rawChunk) {
      const lines = rawChunk.split('\n');
      for (const ln of lines) {
        const s = ln.trim();
        if (!s) continue;
        try {
          const obj = JSON.parse(s);
          if (typeof obj.step_index === 'number' && obj.step_index + 1 > acc.steps) {
            acc.steps = obj.step_index + 1;
          }
          const t = obj.type || '';
          acc.lastStepType = t;
          acc.lastStepStatus = obj.status || '';
          acc.lastToolCalls = Array.isArray(obj.tool_calls) ? obj.tool_calls : [];
          if (obj.created_at) {
            const ms = Date.parse(obj.created_at);
            if (ms > 0) acc.lastStepMs = ms;
          }
          if (t === 'USER_INPUT') acc.rounds += 1;
          else if (t === 'CHECKPOINT') acc.compactions += 1;
          else if (t === 'PLANNER_RESPONSE') {
            const i = Number(obj.input_tokens) || 0;
            const c = Number(obj.cache_read_tokens) || 0;
            const o = Number(obj.output_tokens) || 0;
            acc.inputTokens += i;
            acc.cacheReadTokens += c;
            acc.outputTokens += o;
            if (i + c > 0) acc.contextTokens = i + c;
            if (obj.created_at) {
              const ms = Date.parse(obj.created_at);
              if (ms > 0) acc.lastPlannerCreatedMs = ms;
            }
            if (o > 0) acc.lastOut = o;
          }
        } catch {}
      }
    }

    function parseFallbackTranscript(convId) {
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
        waitState: ''
      };
      try {
        const tp = path.join(BRAIN_DIR, convId, '.system_generated', 'logs', 'transcript.jsonl');
        if (!fs.existsSync(tp)) return out;
        const st = fs.statSync(tp);
        let acc = fallbackTranscriptCache.get(convId);
        if (!acc || st.size < acc.offsetBytes) {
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
          if (fallbackTranscriptCache.has(convId)) fallbackTranscriptCache.delete(convId);
          else if (fallbackTranscriptCache.size >= MAX_FALLBACK_TRANSCRIPT_CACHE) {
            const oldest = fallbackTranscriptCache.keys().next().value;
            if (oldest !== undefined) fallbackTranscriptCache.delete(oldest);
          }
          fallbackTranscriptCache.set(convId, acc);
        }

        out.rounds = acc.rounds;
        out.steps = acc.steps;
        out.inputTokens = acc.inputTokens;
        out.cacheReadTokens = acc.cacheReadTokens;
        out.outputTokens = acc.outputTokens;
        out.contextTokens = acc.contextTokens;
        out.compactions = acc.compactions;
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
        const lastActMs = Math.max(st.mtimeMs || 0, acc.lastStepMs || 0);
        out.lastActMs = lastActMs;
        out.pendingWaitKind = '';
        if (acc.lastStepStatus !== 'CANCELED' && acc.lastStepType === 'PLANNER_RESPONSE' && lastHasTools && lastActMs > 0) {
          const waitInfo = classifyFallbackToolCallsWait(acc.lastToolCalls);
          out.pendingWaitKind = waitInfo.kind || '';
          const elapsed = nowMs - lastActMs;
          if (waitInfo.kind && elapsed >= waitInfo.delayMs && elapsed <= 12 * 60 * 60 * 1000) {
            out.waitState = waitInfo.kind;
          }
        }
        out.isThinking =
          !out.waitState &&
          acc.lastStepStatus !== 'CANCELED' &&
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

    let fallbackQuotaCache = { data: null, fetchedAt: 0 };
    let fallbackPlanCache = { data: null, fetchedAt: 0 };
    let fallbackModelMapCache = { map: new Map(), fetchedAt: 0 };
    let cachedLsSummaries = { summaries: null, fetchedAt: 0 };
    const fallbackMetaCache = new Map();
    const MAX_FALLBACK_META_CACHE = 64;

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

    async function fetchLsTrajectorySummaries(forceRefresh = false) {
      const now = Date.now();
      if (!forceRefresh && cachedLsSummaries.summaries && now - cachedLsSummaries.fetchedAt < 1200) {
        return cachedLsSummaries.summaries;
      }
      const trajRes = await callLsFallback('GetAllCascadeTrajectories', { excludeSubtrajectories: true });
      if (trajRes && trajRes.trajectorySummaries && typeof trajRes.trajectorySummaries === 'object') {
        cachedLsSummaries = { summaries: trajRes.trajectorySummaries, fetchedAt: now };
        return cachedLsSummaries.summaries;
      }
      return cachedLsSummaries.summaries || {};
    }

    async function getFallbackModelLabelMap(forceRefresh = false) {
      const now = Date.now();
      if (!forceRefresh && fallbackModelMapCache.map.size > 0 && now - fallbackModelMapCache.fetchedAt < 300000) {
        return fallbackModelMapCache.map;
      }
      try {
        const mcRes = await callLsFallback('GetCascadeModelConfigData', {});
        const configs = mcRes && Array.isArray(mcRes.clientModelConfigs) ? mcRes.clientModelConfigs : [];
        if (configs.length > 0) {
          const nextMap = new Map();
          for (const cfg of configs) {
            if (!cfg || !cfg.label) continue;
            const label = String(cfg.label).trim();
            const mId = cfg.modelOrAlias && (cfg.modelOrAlias.model || cfg.modelOrAlias.alias);
            if (mId) nextMap.set(String(mId).trim(), label);
            const slug = label.toLowerCase().replace(/\s*\([^)]*\)\s*/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
            if (slug && !nextMap.has(slug)) nextMap.set(slug, label);
          }
          fallbackModelMapCache = { map: nextMap, fetchedAt: now };
        }
      } catch {}
      return fallbackModelMapCache.map;
    }

    async function getFallbackSummary(reqConvId, forceRefresh) {
      const now = Date.now();
      const convId = (reqConvId && UUID_RE.test(String(reqConvId).trim())) ? String(reqConvId).trim().toLowerCase() : '';
      const summaries = convId ? (await fetchLsTrajectorySummaries(Boolean(forceRefresh))) : {};

      if (forceRefresh || now - fallbackQuotaCache.fetchedAt > 20000 || !fallbackQuotaCache.data) {
        const qRes = await callLsFallback('RetrieveUserQuotaSummary', { metadata: { ideName: 'antigravity', extensionName: 'antigravity', locale: 'en' } });
        const rawGroups = qRes && qRes.response && Array.isArray(qRes.response.groups) ? qRes.response.groups : [];
        if (rawGroups.length > 0) {
          const groups = rawGroups.map((g) => {
            const buckets = (g.buckets || []).map((b) => {
              const rem = typeof b.remainingFraction === 'number' ? Math.max(0, Math.min(1, b.remainingFraction)) : 0;
              const resetMs = b.resetTime ? Date.parse(b.resetTime) || 0 : 0;
              return {
                bucketId: b.bucketId || '',
                windowKind: b.window || 'other',
                windowLabel: b.window === '5h' ? '5h' : (b.window === 'weekly' ? '周' : (b.displayName || 'Quota')),
                remainingPct: Math.round(rem * 1000) / 10,
                usedPct: Math.round((1 - rem) * 1000) / 10,
                resetMs,
                resetAtIso: b.resetTime || '',
                resetAtMs: resetMs
              };
            });
            return {
              key: (g.displayName || '').toLowerCase().includes('claude') ? 'claude' : ((g.displayName || '').toLowerCase().includes('argon') ? 'argon' : 'gemini'),
              label: g.displayName || 'Quota',
              description: g.description || '',
              buckets
            };
          });
          fallbackQuotaCache = { data: { source: 'quota_summary', groups, fetchedAtMs: now }, fetchedAt: now };
        }
      }

      if (forceRefresh || now - fallbackPlanCache.fetchedAt > 120000 || !fallbackPlanCache.data) {
        const usRes = await callLsFallback('GetUserStatus', { metadata: { ideName: 'antigravity', extensionName: 'antigravity', locale: 'en' } });
        const us = usRes && usRes.userStatus;
        if (us) {
          fallbackPlanCache = {
            data: {
              planName: (us.planStatus && us.planStatus.planInfo && us.planStatus.planInfo.planName) || '',
              email: us.email || '',
              userName: us.name || ''
            },
            fetchedAt: now
          };
        }
      }

      let conv = null;
      if (convId) {
        const parsed = parseFallbackTranscript(convId);
        const traj = summaries[convId] || null;
        if (traj) {
          if (Number(traj.stepCount) > parsed.steps) parsed.steps = Number(traj.stepCount);
          const lsWaitKind = extractTrajectoryWaitKind(traj);
          if (lsWaitKind) {
            parsed.waitState = lsWaitKind;
            parsed.isThinking = false;
          } else if ((traj.status === 'CASCADE_RUN_STATUS_RUNNING' || traj.status === 'CASCADE_RUN_STATUS_BUSY') && !parsed.waitState) {
            parsed.isThinking = true;
          } else if (traj.status === 'CASCADE_RUN_STATUS_IDLE') {
            const idleGraceMs = traj.latestExecutorTerminationReason === 'EXECUTOR_TERMINATION_REASON_USER_CANCELED' ? 0 : 1500;
            if (!parsed.lastActMs || now >= parsed.lastActMs + idleGraceMs) {
              parsed.isThinking = false;
              parsed.waitState = '';
            }
          } else if (traj.status === 'CASCADE_RUN_STATUS_CANCELING' || traj.killed) {
            parsed.isThinking = false;
            parsed.waitState = '';
          }
        }
        const gmCached = fallbackMetaCache.get(convId);
        let gm = gmCached && (now - gmCached.ts < 3000) && gmCached.steps === parsed.steps ? gmCached.data : null;
        if (!gm) {
          const [gmRes, modelMap] = await Promise.all([
            callLsFallback('GetCascadeTrajectoryGeneratorMetadata', {
              cascadeId: convId,
              generatorMetadataOffset: 0,
              includeMessages: false
            }),
            getFallbackModelLabelMap(Boolean(forceRefresh))
          ]);
          const list = gmRes && Array.isArray(gmRes.generatorMetadata) ? gmRes.generatorMetadata : [];
          let maxContextTokens = 0;
          let estimatedTokensUsed = 0;
          let modelLabel = '';
          let modelEnum = '';
          let ttftMs = 0;
          let tokPerSec = 0;
          let fallbackSpd = 0;
          let tokenBreakdown = null;
          for (let i = list.length - 1; i >= 0; i--) {
            const item = list[i];
            const cm = item && item.chatModel;
            if (!cm) continue;
            if (!modelLabel) {
              const mEnum = (item.plannerConfig && item.plannerConfig.requestedModel && (item.plannerConfig.requestedModel.model || item.plannerConfig.requestedModel.alias)) || cm.model || '';
              const rawLbl = cm.modelDisplayName || (item.plannerConfig && item.plannerConfig.modelName) || cm.responseModel || '';
              if (!modelEnum && mEnum) modelEnum = String(mEnum);
              modelLabel = (mEnum && modelMap.get(String(mEnum))) || (rawLbl && modelMap.get(String(rawLbl).toLowerCase())) || rawLbl || mEnum || '';
            }
            const cwm = cm.chatStartMetadata && cm.chatStartMetadata.contextWindowMetadata;
            if (cwm) {
              if (!maxContextTokens && Number(cwm.maxContextTokens) > 0) maxContextTokens = Number(cwm.maxContextTokens);
              if (!estimatedTokensUsed && Number(cwm.estimatedTokensUsed) > 0) estimatedTokensUsed = Number(cwm.estimatedTokensUsed);
              if (!tokenBreakdown && cwm.tokenBreakdown && Array.isArray(cwm.tokenBreakdown.groups)) {
                tokenBreakdown = {
                  totalTokens: Number(cwm.tokenBreakdown.totalTokens) || estimatedTokensUsed,
                  groups: cwm.tokenBreakdown.groups.map((g) => ({
                    name: g.name || '',
                    type: g.type || '',
                    numTokens: Number(g.numTokens) || 0,
                    children: Array.isArray(g.children)
                      ? g.children.slice(0, 12).map((c) => ({ name: c.name || '', numTokens: Number(c.numTokens) || 0 }))
                      : []
                  }))
                };
              }
            }
            const sm = parseDurationMs(cm.streamingDuration);
            const ot = Number(cm.usage && (cm.usage.responseOutputTokens || cm.usage.outputTokens)) || 0;
            if (sm > 0 && ot > 0) {
              const spd = Math.round((ot / (sm / 1000)) * 10) / 10;
              if (spd <= 1500) {
                if (!tokPerSec && sm >= 450) tokPerSec = spd;
                else if (!fallbackSpd && sm >= 150) fallbackSpd = spd;
              }
            }
            if (!ttftMs) ttftMs = parseDurationMs(cm.timeToFirstToken);
            if (maxContextTokens > 0 && tokPerSec > 0 && modelLabel) break;
          }
          if (!tokPerSec && fallbackSpd) tokPerSec = fallbackSpd;
          gm = { maxContextTokens, estimatedTokensUsed, modelLabel, modelEnum, ttftMs, tokPerSec, tokenBreakdown };
          if (fallbackMetaCache.has(convId)) fallbackMetaCache.delete(convId);
          else if (fallbackMetaCache.size >= MAX_FALLBACK_META_CACHE) {
            const oldestKey = fallbackMetaCache.keys().next().value;
            if (oldestKey !== undefined) fallbackMetaCache.delete(oldestKey);
          }
          fallbackMetaCache.set(convId, { ts: now, steps: parsed.steps, data: gm });
        }

        const ctxTok = Math.max(parsed.contextTokens, gm.estimatedTokensUsed || 0);
        const modelHint = `${gm.modelLabel || ''} ${gm.modelEnum || ''}`.trim();
        const rawSrvMax = gm.maxContextTokens || 0;
        const ctxMax = (modelHint && /claude|anthropic|opus|sonnet|haiku/i.test(modelHint))
          ? rawSrvMax
          : ((modelHint && /gemini|google|argon/i.test(modelHint)) ? 512000 : rawSrvMax);
        const zeroConvPct = (parsed.steps === 0 && ctxTok === 0) ? 0 : null;
        conv = {
          id: convId,
          title: (traj && traj.summary) || (parsed.steps > 0 ? `对话 ${convId.slice(0, 8)}` : '新对话'),
          isThinking: parsed.isThinking,
          waitState: parsed.waitState || '',
          modelEnum: gm.modelEnum || '',
          modelLabel: gm.modelLabel || '',
          rounds: parsed.rounds,
          steps: parsed.steps,
          tokPerSec: gm.tokPerSec || parsed.tokPerSec || 0,
          ttftMs: gm.ttftMs || 0,
          totalTokens: parsed.totalTokens,
          inputTokens: parsed.inputTokens,
          cacheReadTokens: parsed.cacheReadTokens,
          outputTokens: parsed.outputTokens,
          cacheHitPct: parsed.cacheHitPct,
          contextTokens: ctxTok,
          contextMaxTokens: ctxMax,
          contextPct: ctxMax > 0 ? Math.min(100, Math.round((ctxTok / ctxMax) * 1000) / 10) : zeroConvPct,
          contextSource: ctxMax > 0 ? 'server' : 'observed',
          compactions: parsed.compactions,
          pollution: {
            id: parsed.compactions >= 10 ? 'polluted' : (parsed.compactions >= 6 ? 'heavy' : (parsed.compactions >= 3 ? 'warm' : 'fresh')),
            label: parsed.compactions >= 10 ? 'Polluted' : (parsed.compactions >= 6 ? 'Heavy' : (parsed.compactions >= 3 ? 'Warm' : 'Fresh'))
          },
          tokenBreakdown: gm.tokenBreakdown || null
        };
      }

      return {
        ok: true,
        ts: now,
        fallback: true,
        conv,
        quota: fallbackQuotaCache.data,
        plan: fallbackPlanCache.data || { planName: '' }
      };
    }

    function loadPluginVersion() {
      const manifest = readJsonSafe(PLUGIN_MANIFEST_PATH);
      const raw = manifest && typeof manifest.version === 'string' ? manifest.version.trim() : '';
      return raw || FALLBACK_PLUGIN_VERSION;
    }

    ipcMain.handle('geminitan-hud:get-boot', async () => {
      const prefs = loadPrefs();
      const assets = loadBootAssets(prefs);
      return {
        ok: true,
        pluginVersion: loadPluginVersion(),
        prefs,
        frames: assets.frames,
        sounds: assets.sounds,
        quotaDialogues: assets.quotaDialogues || null,
        thinkingDialogues: assets.thinkingDialogues || null,
        customAudio: assets.customAudio,
        sidecarInfo: findSidecarServerInfo()
      };
    });

    ipcMain.handle('geminitan-hud:save-prefs', async (_event, patch) => {
      const safePatch = patch && typeof patch === 'object' ? { ...patch } : {};
      delete safePatch.customAudioPath;
      return savePrefs(safePatch);
    });

    ipcMain.handle('geminitan-hud:pick-audio', async (event) => {
      try {
        const dialog = electron && electron.dialog;
        const BrowserWindow = electron && electron.BrowserWindow;
        if (!dialog) return { ok: false, error: 'Dialog unavailable' };
        const win = (BrowserWindow && event && event.sender) ? BrowserWindow.fromWebContents(event.sender) : null;
        const res = await dialog.showOpenDialog(win || undefined, {
          title: '选择 Gemini-tan 戳一戳音效文件',
          filters: [
            { name: '音频文件', extensions: ['wav', 'mp3', 'ogg', 'm4a', 'aac', 'flac', 'webm'] }
          ],
          properties: ['openFile']
        });
        if (!res || res.canceled || !Array.isArray(res.filePaths) || res.filePaths.length === 0) {
          return { ok: false, canceled: true };
        }
        const filePath = res.filePaths[0];
        const ext = path.extname(filePath).toLowerCase();
        const mime = AUDIO_MIME_MAP[ext];
        if (!mime) return { ok: false, error: '不支持的音频格式' };
        const b64 = readBase64Asset(filePath, 8 * 1024 * 1024);
        if (!b64) return { ok: false, error: '音频文件为空或超过 8MB 限制' };
        const prefs = savePrefs({ customAudioPath: filePath, soundSet: 'custom', soundEnabled: true });
        return {
          ok: true,
          prefs,
          customAudio: {
            path: filePath,
            name: path.basename(filePath),
            mime,
            b64
          }
        };
      } catch (err) {
        return { ok: false, error: err.message || '打开文件选择器失败' };
      }
    });

    ipcMain.handle('geminitan-hud:get-state', async (_event, convId, forceRefresh) => {
      const normalizedConvId = (typeof convId === 'string' && UUID_RE.test(convId.trim())) ? convId.trim().toLowerCase() : '';
      const info = findSidecarServerInfo();
      if (info && info.port) {
        const qs = new URLSearchParams();
        qs.set('convId', normalizedConvId);
        qs.set('strict', '1');
        if (forceRefresh) qs.set('refresh', '1');
        if (info.token) qs.set('token', info.token);
        const headers = info.token ? { 'X-Sidecar-Token': info.token } : {};
        const summaryPromise = httpJsonRequest({
          port: info.port,
          path: `/api/hud-summary?${qs.toString()}`,
          headers,
          timeoutMs: 1400
        });
        let quotaPromise = null;
        if (forceRefresh === 'turn-end') {
          const qQs = new URLSearchParams();
          qQs.set('refresh', '1');
          if (info.token) qQs.set('token', info.token);
          quotaPromise = httpJsonRequest({
            port: info.port,
            path: `/api/quota?${qQs.toString()}`,
            headers,
            timeoutMs: 2200
          });
        }
        const lsSummariesPromise = normalizedConvId
          ? fetchLsTrajectorySummaries(Boolean(forceRefresh))
          : Promise.resolve(null);
        const [res, qRes, lsSummaries] = await Promise.all([summaryPromise, quotaPromise, lsSummariesPromise]);
        if (res.ok && res.data) {
          if (qRes && qRes.ok && qRes.data && qRes.data.quota) {
            res.data.quota = qRes.data.quota;
          }
          if (!normalizedConvId) {
            res.data.conv = null;
          } else if (res.data.conv) {
            const traj = lsSummaries && lsSummaries[normalizedConvId];
            const lsWaitKind = extractTrajectoryWaitKind(traj);
            if (lsWaitKind) {
              res.data.conv.waitState = lsWaitKind;
              res.data.conv.isThinking = false;
            }
            if (typeof res.data.conv.tokPerSec === 'number' && res.data.conv.tokPerSec > 1500) {
              res.data.conv.tokPerSec = 0;
            }
          }
          return res.data;
        }
      }
      return getFallbackSummary(normalizedConvId, Boolean(forceRefresh));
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
    //   let source = 'none';
    //   let rawResponse = null;
    //   let sidecarRaw = null;
    //   const info = findSidecarServerInfo();
    //   if (info && info.port) {
    //     const qs = new URLSearchParams();
    //     if (info.token) qs.set('token', info.token);
    //     const headers = info.token ? { 'X-Sidecar-Token': info.token } : {};
    //     const sidecarRes = await httpJsonRequest({
    //       port: info.port,
    //       path: `/api/debug-user-status${qs.toString() ? `?${qs.toString()}` : ''}`,
    //       method: 'POST',
    //       headers,
    //       body: {},
    //       timeoutMs: 5500
    //     });
    //     sidecarRaw = (sidecarRes.ok && sidecarRes.data && sidecarRes.data.raw) || null;
    //     if (sidecarRaw && !sidecarRaw.error) {
    //       source = 'sidecar';
    //       rawResponse = sidecarRaw;
    //     }
    //   }
    //   if (!rawResponse) {
    //     const lsRes = await callLsFallback('GetUserStatus', {
    //       metadata: { ideName: 'antigravity', extensionName: 'antigravity', locale: 'en' }
    //     });
    //     if (lsRes) {
    //       source = 'fallback';
    //       rawResponse = lsRes;
    //     } else if (sidecarRaw) {
    //       source = 'sidecar_error';
    //       rawResponse = sidecarRaw;
    //     }
    //   }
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

    ipcMain.handle('geminitan-hud:get-breakdown', async (_event, convId) => {
      const normalizedConvId = typeof convId === 'string' ? convId.trim().toLowerCase() : '';
      if (!UUID_RE.test(normalizedConvId)) {
        return {
          id: '',
          currentTokens: 0,
          observedCeiling: 0,
          contextSource: 'none',
          compactCount: 0,
          rounds: 0,
          steps: 0,
          tokPerSec: 0,
          ttftMs: 0,
          cacheHitPct: null,
          totalInputTokens: 0,
          totalCacheReadTokens: 0,
          totalOutputTokens: 0,
          totalTokens: 0,
          serverTokenBreakdown: null,
          categories: [],
          activeSkills: [],
          heaviestSteps: [],
          topFiles: []
        };
      }
      const info = findSidecarServerInfo();
      if (info && info.port) {
        const qs = new URLSearchParams({ id: normalizedConvId });
        if (info.token) qs.set('token', info.token);
        const res = await httpJsonRequest({
          port: info.port,
          path: `/api/context-breakdown?${qs.toString()}`,
          headers: info.token ? { 'X-Sidecar-Token': info.token } : {},
          timeoutMs: 2500
        });
        if (res.ok && res.data) return res.data;
      }
      const fb = await getFallbackSummary(normalizedConvId, true);
      return {
        id: fb.conv ? fb.conv.id : convId,
        currentTokens: fb.conv ? fb.conv.contextTokens : 0,
        observedCeiling: fb.conv ? fb.conv.contextMaxTokens : 0,
        contextSource: fb.conv ? fb.conv.contextSource : 'server',
        compactCount: fb.conv ? fb.conv.compactions : 0,
        rounds: fb.conv ? fb.conv.rounds : 0,
        steps: fb.conv ? fb.conv.steps : 0,
        tokPerSec: fb.conv ? fb.conv.tokPerSec : 0,
        ttftMs: fb.conv ? fb.conv.ttftMs : 0,
        cacheHitPct: fb.conv ? fb.conv.cacheHitPct : null,
        totalInputTokens: fb.conv ? fb.conv.inputTokens : 0,
        totalCacheReadTokens: fb.conv ? fb.conv.cacheReadTokens : 0,
        totalOutputTokens: fb.conv ? fb.conv.outputTokens : 0,
        totalTokens: fb.conv ? fb.conv.totalTokens : 0,
        serverTokenBreakdown: fb.conv ? fb.conv.tokenBreakdown : null,
        categories: [],
        activeSkills: [],
        heaviestSteps: [],
        topFiles: []
      };
    });

    ipcMain.handle('geminitan-hud:list-conversations', async () => {
      const info = findSidecarServerInfo();
      if (info && info.port) {
        const qs = info.token ? `?token=${encodeURIComponent(info.token)}` : '';
        const res = await httpJsonRequest({
          port: info.port,
          path: `/api/status${qs}`,
          headers: info.token ? { 'X-Sidecar-Token': info.token } : {},
          timeoutMs: 1500
        });
        if (res.ok && res.data && Array.isArray(res.data.conversations)) {
          return res.data.conversations.slice(0, 12).map((c) => ({
            id: c.id,
            title: c.title || c.firstPrompt || c.id.slice(0, 8),
            rounds: c.rounds || c.promptCount || 0,
            steps: c.steps || 0,
            contextPct: c.contextRatio !== null ? Math.round(c.contextRatio * 1000) / 10 : null,
            totalTokens: c.totalTokens || 0,
            cacheHitPct: c.cacheHitPct
          }));
        }
      }
      return [];
    });
  } catch (err) {
    try { console.error('[agy-geminitan-hud] main bridge error:', err); } catch {}
  }
})();
// ===== AGY_GEMINITAN_HUD_END =====
