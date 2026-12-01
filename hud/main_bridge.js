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

    async function callLsRpc(method, bodyObj, timeoutMs = 3000) {
      const hub = discoverLiveHubDaemon();
      if (!hub) return null;
      const headers = {
        'Content-Type': 'application/json',
        'Connect-Protocol-Version': '1',
        'x-codeium-csrf-token': hub.csrfToken
      };
      const reqPath = `/exa.language_server_pb.LanguageServerService/${method}`;
      let triedPort = false;
      let allTransportFailed = true;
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
        if (res.ok) return res.data;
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
        if (res.ok) return res.data;
        if (res.status !== 0) allTransportFailed = false;
      }
      if (triedPort && allTransportFailed) {
        cachedHub = { info: null, checkedAt: 0 };
      }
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
        return { models: [], defaultModelEnum: '', modelQuotas: [] };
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
      const modelQuotas = [];

      for (const cfg of rawConfigs) {
        if (!cfg || cfg.disabled) continue;
        const label = typeof cfg.label === 'string' ? cfg.label.trim() : '';
        const isAlias = Boolean(cfg.modelOrAlias && !cfg.modelOrAlias.model && cfg.modelOrAlias.alias);
        const modelEnum =
          (cfg.modelOrAlias && (cfg.modelOrAlias.model || cfg.modelOrAlias.alias)) || '';
        if (!label || !modelEnum || modelEnum === 'MODEL_UNSPECIFIED') continue;
        if (seenEnums.has(modelEnum)) continue;
        seenEnums.add(modelEnum);

        const qi = cfg.quotaInfo;
        if (qi && typeof qi === 'object' && (qi.remainingFraction !== undefined || qi.resetTime)) {
          modelQuotas.push({
            label,
            modelId: typeof cfg.modelId === 'string' ? cfg.modelId : '',
            provider: typeof cfg.provider === 'string' ? cfg.provider : '',
            // proto3 JSON omits a zero remainingFraction on this non-oneof field, so a quotaInfo
            // that only carries resetTime means the window is exhausted.
            remainingFraction: qi.remainingFraction !== undefined ? Number(qi.remainingFraction) : 0,
            resetTime: typeof qi.resetTime === 'string' ? qi.resetTime : ''
          });
        }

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

      return { models, defaultModelEnum, modelQuotas };
    }

    let cachedModelsCatalog = { models: [], defaultModelEnum: '', fetchedAtMs: 0 };
    let cachedModelQuotas = [];
    let modelsFetchPromise = null;

    function lookupModelLabel(modelEnum) {
      if (!modelEnum) return '';
      const found = cachedModelsCatalog.models.find((m) => m.modelEnum === modelEnum);
      return found ? found.label : '';
    }

    function lookupModelByAny(val) {
      const clean = (typeof val === 'string' ? val : '').trim();
      if (!clean) return null;
      const lower = clean.toLowerCase();
      const exact = cachedModelsCatalog.models.find(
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
      return cachedModelsCatalog.models.find((m) => m.slug === slug) || null;
    }

    function getModelsCatalog(force = false) {
      const now = Date.now();
      if (
        !force &&
        cachedModelsCatalog.models.length > 0 &&
        now - cachedModelsCatalog.fetchedAtMs < 60000
      ) {
        return Promise.resolve(cachedModelsCatalog);
      }
      if (modelsFetchPromise) {
        return modelsFetchPromise;
      }
      if (!force && now - cachedModelsCatalog.fetchedAtMs < 5000) {
        return Promise.resolve(cachedModelsCatalog);
      }
      modelsFetchPromise = (async () => {
        try {
          const res = await callLsRpc('GetCascadeModelConfigData', {}, 4000);
          if (res !== null) {
            const parsed = parseCascadeModelConfigs(res);
            if (parsed.models.length > 0) {
              cachedModelQuotas = parsed.modelQuotas;
              cachedModelsCatalog = {
                models: parsed.models,
                defaultModelEnum: parsed.defaultModelEnum,
                fetchedAtMs: Date.now()
              };
            } else {
              cachedModelsCatalog.fetchedAtMs = Date.now();
            }
          }
        } catch {} finally {
          modelsFetchPromise = null;
        }
        return cachedModelsCatalog;
      })();
      return modelsFetchPromise;
    }

    const QUOTA_FAMILY_RULES = [
      { key: 'gemini', label: 'Google Gemini', re: /gemini|google/i, excludeRe: /argon/i },
      { key: 'claude', label: 'Anthropic Claude', re: /claude|anthropic|opus|sonnet|haiku/i },
      { key: 'argon', label: 'Gemini 4 Argon', re: /argon/i },
      { key: 'openai', label: 'OpenAI', re: /openai|\bgpt|codex/i }
    ];

    const QUOTA_WINDOW_ORDER = { '5h': 0, daily: 1, weekly: 2, monthly: 3, other: 4 };
    const QUOTA_WINDOW_LABELS = { '5h': '5-hour', daily: 'Daily', weekly: 'Weekly', monthly: 'Monthly' };
    const QUOTA_DURATION_UNIT_SECONDS = { s: 1, m: 60, h: 3600, d: 86400, w: 604800 };

    function classifyQuotaFamilies(...texts) {
      const joined = texts.filter((t) => typeof t === 'string' && t).join(' ');
      if (!joined) return [];
      return QUOTA_FAMILY_RULES.filter((r) => r.re.test(joined) && (!r.excludeRe || !r.excludeRe.test(joined)));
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

    function buildQuotaFromModelConfigs(modelQuotas) {
      const groupMap = new Map();
      for (const mq of Array.isArray(modelQuotas) ? modelQuotas : []) {
        const familyRule = classifyQuotaFamily(mq.label, mq.modelId, mq.provider);
        const key = familyRule ? familyRule.key : 'general';
        const existing = groupMap.get(key);
        const prevBucket = existing && existing.buckets[0];
        if (prevBucket && prevBucket.remainingPct !== null && prevBucket.remainingPct <= mq.remainingFraction * 100) {
          continue;
        }
        const bucket = normalizeQuotaBucket({
          displayName: mq.label,
          remainingFraction: mq.remainingFraction,
          resetTime: mq.resetTime
        });
        if (!bucket) continue;
        bucket.windowKind = 'other';
        bucket.windowLabel = 'Current window';
        if (existing) {
          existing.buckets = [bucket];
        } else {
          addQuotaBucketToGroup(groupMap, familyRule, '', bucket);
        }
      }
      return { source: 'model_config', description: '', groups: finalizeQuotaGroups(groupMap) };
    }

    let cachedQuota = null;
    let quotaFetchedAtMs = 0;
    let quotaFetchPromise = null;
    let quotaFetchIsForceRemote = false;

    function refreshQuotaSummary({ maxAgeMs = 20000, forceRemote = false } = {}) {
      if (quotaFetchPromise) return quotaFetchPromise;
      const now = Date.now();
      if (cachedQuota && now - quotaFetchedAtMs < maxAgeMs) {
        return Promise.resolve(cachedQuota);
      }
      if (!cachedQuota && !forceRemote && quotaFetchedAtMs > 0 && now - quotaFetchedAtMs < Math.min(maxAgeMs, 4000)) {
        return Promise.resolve(cachedQuota);
      }
      quotaFetchIsForceRemote = Boolean(forceRemote);
      quotaFetchPromise = (async () => {
        let succeeded = false;
        try {
          const res = await callLsRpc(
            'RetrieveUserQuotaSummary',
            forceRemote ? { forceRefresh: true } : {},
            5000
          );
          if (res !== null) {
            succeeded = true;
            const summary = parseUserQuotaSummary(res);
            if (summary && summary.groups.length > 0) {
              cachedQuota = { ...summary, fetchedAtMs: Date.now() };
            } else {
              if (cachedModelQuotas.length === 0) {
                await getModelsCatalog(false);
              }
              const fallback = buildQuotaFromModelConfigs(cachedModelQuotas);
              if (fallback.groups.length > 0) {
                cachedQuota = { ...fallback, fetchedAtMs: Date.now() };
              } else if (summary) {
                cachedQuota = null;
              }
            }
          }
        } catch {} finally {
          quotaFetchedAtMs = succeeded ? Date.now() : (cachedQuota ? cachedQuota.fetchedAtMs : 0);
          quotaFetchPromise = null;
          quotaFetchIsForceRemote = false;
        }
        return cachedQuota;
      })();
      return quotaFetchPromise;
    }

    let cachedPlan = null;
    let planFetchedAtMs = 0;
    let planFetchPromise = null;

    function refreshUserPlan(maxAgeMs = 120000) {
      if (planFetchPromise) return planFetchPromise;
      const now = Date.now();
      const effectiveMaxAge = cachedPlan ? maxAgeMs : Math.min(maxAgeMs, 5000);
      if (planFetchedAtMs > 0 && now - planFetchedAtMs < effectiveMaxAge) {
        return Promise.resolve(cachedPlan);
      }
      planFetchPromise = (async () => {
        let succeeded = false;
        try {
          const res = await callLsRpc('GetUserStatus', {
            metadata: { ideName: 'antigravity', extensionName: 'antigravity', locale: 'en' }
          }, 5000);
          if (res !== null) {
            succeeded = true;
            const us = res.userStatus;
            if (us) {
              cachedPlan = {
                planName: (us.planStatus && us.planStatus.planInfo && us.planStatus.planInfo.planName) || '',
                email: us.email || '',
                userName: us.name || ''
              };
            }
          }
        } catch {} finally {
          if (succeeded) {
            planFetchedAtMs = Date.now();
          } else if (!cachedPlan) {
            planFetchedAtMs = 0;
          }
          planFetchPromise = null;
        }
        return cachedPlan;
      })();
      return planFetchPromise;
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

    let cachedLsSummaries = { summaries: null, fetchedAt: 0 };
    const genMetaCache = new Map();
    const MAX_GEN_META_CACHE = 64;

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
      const trajRes = await callLsRpc('GetAllCascadeTrajectories', { excludeSubtrajectories: true }, 2500);
      if (trajRes && trajRes.trajectorySummaries && typeof trajRes.trajectorySummaries === 'object') {
        cachedLsSummaries = { summaries: trajRes.trajectorySummaries, fetchedAt: now };
        return cachedLsSummaries.summaries;
      }
      return cachedLsSummaries.summaries || {};
    }

    async function buildHudState(reqConvId, forceRefresh) {
      const convId = (reqConvId && UUID_RE.test(String(reqConvId).trim())) ? String(reqConvId).trim().toLowerCase() : '';
      const isTurnEnd = forceRefresh === 'turn-end';
      const isForced = Boolean(forceRefresh);

      const summariesPromise = convId
        ? fetchLsTrajectorySummaries(isForced)
        : Promise.resolve({});

      let quotaWaitPromise;
      if (isTurnEnd) {
        quotaWaitPromise = (async () => {
          if (quotaFetchPromise && !quotaFetchIsForceRemote) {
            await quotaFetchPromise;
          }
          return refreshQuotaSummary({ maxAgeMs: 0, forceRemote: true });
        })();
      } else if (isForced) {
        quotaWaitPromise = raceTimeout(refreshQuotaSummary({ maxAgeMs: 4000, forceRemote: true }), 1500);
      } else if (!cachedQuota) {
        quotaWaitPromise = raceTimeout(refreshQuotaSummary({ maxAgeMs: 20000, forceRemote: false }), 1500);
      } else {
        void refreshQuotaSummary({ maxAgeMs: 20000, forceRemote: false });
        quotaWaitPromise = Promise.resolve(cachedQuota);
      }

      let planWaitPromise;
      if (!cachedPlan) {
        planWaitPromise = raceTimeout(refreshUserPlan(120000), 1500);
      } else {
        void refreshUserPlan(120000);
        planWaitPromise = Promise.resolve(cachedPlan);
      }

      const [summaries] = await Promise.all([summariesPromise, quotaWaitPromise, planWaitPromise]);

      let conv = null;
      if (convId) {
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
            const idleGraceMs = traj.latestExecutorTerminationReason === 'EXECUTOR_TERMINATION_REASON_USER_CANCELED' ? 0 : 1500;
            if (!parsed.lastActMs || now >= parsed.lastActMs + idleGraceMs) {
              parsed.isThinking = false;
              parsed.waitState = '';
            }
          }
        }

        const gmCached = genMetaCache.get(convId);
        let gm = (
          gmCached &&
          !isTurnEnd &&
          (now - gmCached.ts < 3000) &&
          gmCached.steps === parsed.steps &&
          gmCached.isThinking === parsed.isThinking
        )
          ? gmCached.data
          : null;

        if (!gm) {
          const [gmRes] = await Promise.all([
            callLsRpc('GetCascadeTrajectoryGeneratorMetadata', {
              cascadeId: convId,
              generatorMetadataOffset: 0,
              includeMessages: false
            }, 3000),
            getModelsCatalog(false)
          ]);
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
            if (genMetaCache.has(convId)) genMetaCache.delete(convId);
            else if (genMetaCache.size >= MAX_GEN_META_CACHE) {
              const oldestKey = genMetaCache.keys().next().value;
              if (oldestKey !== undefined) genMetaCache.delete(oldestKey);
            }
            genMetaCache.set(convId, { ts: Date.now(), steps: parsed.steps, isThinking: parsed.isThinking, data: gm });
          }
        }

        const ctxTok = parsed.postCompactPending
          ? parsed.contextTokens
          : Math.max(parsed.contextTokens, gm.estimatedTokensUsed || 0);
        const modelHint = `${gm.modelLabel || ''} ${gm.modelEnum || ''}`.trim();
        const rawSrvMax = gm.maxContextTokens || 0;
        const ctxMax = (modelHint && /claude|anthropic|opus|sonnet|haiku/i.test(modelHint))
          ? rawSrvMax
          : ((modelHint && /gemini|google|argon/i.test(modelHint)) ? 512000 : rawSrvMax);
        const zeroConvPct = (parsed.steps === 0 && ctxTok === 0) ? 0 : null;
        const rawSpd = gm.tokPerSec || parsed.tokPerSec || 0;
        const finalTokPerSec = rawSpd > 0 && rawSpd <= 1500 ? rawSpd : 0;
        const contextSource = rawSrvMax > 0 ? 'server' : ((parsed.steps === 0 && ctxTok === 0) ? 'none' : 'observed');

        conv = {
          id: convId,
          isThinking: parsed.isThinking,
          waitState: parsed.waitState || '',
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
        ok: true,
        ts: Date.now(),
        conv,
        quota: cachedQuota,
        plan: cachedPlan || { planName: '', email: '', userName: '' }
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
        customAudio: assets.customAudio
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
      return buildHudState(normalizedConvId, forceRefresh);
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
