#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');
const { execFileSync, spawn } = require('node:child_process');

const REPO_ROOT = __dirname;
const PLUGIN_ID = 'agy-geminitan-hud';
const GEMINI_CONFIG_DIR = process.env.ANTIGRAVITY_CONFIG_DIR
  ? path.resolve(process.env.ANTIGRAVITY_CONFIG_DIR)
  : path.join(os.homedir(), '.gemini', 'config');
const APP_DATA_DIR = process.env.ANTIGRAVITY_EXECUTABLE_DATA_DIR
  ? path.resolve(process.env.ANTIGRAVITY_EXECUTABLE_DATA_DIR)
  : path.join(os.homedir(), '.gemini', 'antigravity');

const PLUGIN_DEST_DIR = path.join(GEMINI_CONFIG_DIR, 'plugins', PLUGIN_ID);
const ASSETS_DEST_DIR = path.join(PLUGIN_DEST_DIR, 'assets');
const DOCS_DEST_DIR = path.join(PLUGIN_DEST_DIR, 'docs');
const DAEMON_DIR = path.join(APP_DATA_DIR, 'daemon');

const HUD_BEGIN = '// ===== AGY_GEMINITAN_HUD_BEGIN =====';
const HUD_END = '// ===== AGY_GEMINITAN_HUD_END =====';
const FRAME_KEYS = ['idle', 'think_light', 'think_deep', 'ask', 'poke', 'easter', 'done_light', 'done_deep'];
const MAX_FRAMES_PER_STATE = 5;
const FRAME_IMAGE_RE = /\.(webp|png|jpe?g)$/i;
const ASAR_BLOCK_SIZE = 4 * 1024 * 1024;

function listStateFrameFiles(dir) {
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
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));
}

function isDirectory(p) {
  if (!p) return false;
  try {
    return fs.statSync(p).isDirectory();
  } catch {
    return false;
  }
}

function hasUnpackedAppDir(resourcesDir) {
  return Boolean(resourcesDir && isDirectory(path.join(resourcesDir, 'app')));
}

function formatUnpackedAppError(resourcesDir) {
  return `Unsupported unpacked directory detected at ${path.join(resourcesDir, 'app')} (Electron loads resources/app instead of app.asar). Restore standard app.asar mode before installing.`;
}

function resolveAntigravityResourcesDir(explicitDir) {
  if (explicitDir) {
    const resolved = path.resolve(explicitDir);
    return isDirectory(resolved) ? resolved : '';
  }
  const candidates = [];
  if (process.platform === 'win32') {
    const localApp = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
    candidates.push(
      path.join(localApp, 'Programs', 'antigravity', 'resources'),
      path.join(localApp, 'Programs', 'Antigravity', 'resources')
    );
  } else if (process.platform === 'linux') {
    candidates.push(
      '/opt/Antigravity/resources',
      '/usr/share/antigravity/resources',
      path.join(os.homedir(), '.local', 'share', 'antigravity', 'resources')
    );
  }
  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, 'app.asar')) || hasUnpackedAppDir(dir)) return dir;
  }
  for (const dir of candidates) {
    if (isDirectory(dir)) return dir;
  }
  return '';
}

function isAntigravityRunning() {
  if (process.platform !== 'win32') return false;
  try {
    const out = execFileSync(
      'powershell.exe',
      ['-NoProfile', '-Command', "(Get-Process -Name 'Antigravity' -ErrorAction SilentlyContinue).Count"],
      { encoding: 'utf8', timeout: 4000 }
    ).trim();
    return parseInt(out, 10) > 0;
  } catch {
    return false;
  }
}

function killAntigravityWindows() {
  if (process.platform !== 'win32') return;
  try {
    execFileSync('taskkill.exe', ['/f', '/im', 'Antigravity.exe', '/t'], { stdio: 'ignore', timeout: 6000 });
  } catch {}
}

function relaunchAntigravityWindows(resourcesDir) {
  if (process.platform !== 'win32' || !resourcesDir) return;
  const exe = path.join(path.dirname(resourcesDir), 'Antigravity.exe');
  if (!fs.existsSync(exe)) return;
  try {
    const child = spawn(exe, [], { detached: true, stdio: 'ignore', windowsHide: false });
    child.unref();
  } catch {}
}

function stripHudMarkers(text) {
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`(?:\\r?\\n)?${esc(HUD_BEGIN)}[\\s\\S]*?${esc(HUD_END)}(?:\\r?\\n)?`, 'g');
  return String(text || '')
    .replace(re, (m, offset, str) => (offset > 0 && offset + m.length < str.length ? '\n' : ''))
    .trimEnd();
}

function isPidAlive(pid) {
  const n = Number(pid);
  if (!Number.isFinite(n) || n <= 0) return false;
  try {
    process.kill(n, 0);
    return true;
  } catch (err) {
    return Boolean(err && err.code === 'EPERM');
  }
}

function probeHubDaemon() {
  if (!fs.existsSync(DAEMON_DIR)) {
    return {
      status: 'warn',
      detail: `Daemon dir not initialized yet (${DAEMON_DIR}); start Antigravity to verify live RPC.`
    };
  }
  try {
    const files = fs.readdirSync(DAEMON_DIR)
      .filter((n) => n.startsWith('hub_') && n.endsWith('.json'))
      .map((n) => {
        const fp = path.join(DAEMON_DIR, n);
        try {
          return { name: n, fp, mtimeMs: fs.statSync(fp).mtimeMs };
        } catch {
          return null;
        }
      })
      .filter(Boolean)
      .sort((a, b) => b.mtimeMs - a.mtimeMs);

    for (const f of files) {
      try {
        const info = JSON.parse(fs.readFileSync(f.fp, 'utf8'));
        const port = info && (info.httpPort || info.httpsPort);
        if (info && info.csrfToken && port && isPidAlive(info.pid)) {
          return {
            status: 'pass',
            detail: `Live hub daemon active (${f.name}, PID ${info.pid}, port ${port})`
          };
        }
      } catch {}
    }
    return {
      status: 'warn',
      detail: files.length > 0
        ? `Found ${files.length} hub_*.json file(s), none currently alive (Antigravity may be closed).`
        : `No hub_*.json files in ${DAEMON_DIR} (Antigravity may be closed).`
    };
  } catch (err) {
    return {
      status: 'warn',
      detail: `Could not inspect ${DAEMON_DIR}: ${(err && err.message) || 'read error'}`
    };
  }
}

function installHudAssets() {
  fs.mkdirSync(PLUGIN_DEST_DIR, { recursive: true });
  fs.mkdirSync(ASSETS_DEST_DIR, { recursive: true });

  fs.copyFileSync(path.join(REPO_ROOT, 'plugin.json'), path.join(PLUGIN_DEST_DIR, 'plugin.json'));
  if (fs.existsSync(path.join(REPO_ROOT, 'README.md'))) {
    fs.copyFileSync(path.join(REPO_ROOT, 'README.md'), path.join(PLUGIN_DEST_DIR, 'README.md'));
  }

  const docsSrcDir = path.join(REPO_ROOT, 'docs');
  fs.rmSync(DOCS_DEST_DIR, { recursive: true, force: true });
  if (fs.existsSync(docsSrcDir)) {
    fs.cpSync(docsSrcDir, DOCS_DEST_DIR, { recursive: true, force: true });
  }

  const logoSrc = path.join(REPO_ROOT, 'assets', 'logo.png');
  if (fs.existsSync(logoSrc)) fs.copyFileSync(logoSrc, path.join(ASSETS_DEST_DIR, 'logo.png'));

  const dialoguesSrcDir = path.join(REPO_ROOT, 'assets', 'dialogues');
  const dialoguesDestDir = path.join(ASSETS_DEST_DIR, 'dialogues');
  fs.rmSync(dialoguesDestDir, { recursive: true, force: true });
  fs.mkdirSync(dialoguesDestDir, { recursive: true });
  if (fs.existsSync(dialoguesSrcDir)) {
    for (const f of fs.readdirSync(dialoguesSrcDir)) {
      if (!f.toLowerCase().endsWith('.json')) continue;
      const srcFile = path.join(dialoguesSrcDir, f);
      if (fs.statSync(srcFile).isFile()) {
        fs.copyFileSync(srcFile, path.join(dialoguesDestDir, f));
      }
    }
  }

  const framesSrcDir = path.join(REPO_ROOT, 'assets', 'frames');
  const framesDestDir = path.join(ASSETS_DEST_DIR, 'frames');
  fs.rmSync(framesDestDir, { recursive: true, force: true });
  fs.mkdirSync(framesDestDir, { recursive: true });
  const frameCounts = {};
  for (const stateKey of FRAME_KEYS) {
    const srcStateDir = path.join(framesSrcDir, stateKey);
    const destStateDir = path.join(framesDestDir, stateKey);
    fs.mkdirSync(destStateDir, { recursive: true });
    const files = listStateFrameFiles(srcStateDir).slice(0, MAX_FRAMES_PER_STATE);
    for (const f of files) {
      fs.copyFileSync(path.join(srcStateDir, f), path.join(destStateDir, f));
    }
    frameCounts[stateKey] = files.length;
  }

  // Clean up legacy external sound & dialogue assets on upgrade
  fs.rmSync(path.join(ASSETS_DEST_DIR, 'sounds'), { recursive: true, force: true });
  fs.rmSync(path.join(ASSETS_DEST_DIR, 'quota_dialogues.json'), { force: true });
  fs.rmSync(path.join(ASSETS_DEST_DIR, 'thinking_dialogues.json'), { force: true });

  return { pluginDir: PLUGIN_DEST_DIR, frameCounts };
}

function computeIntegrity(buf) {
  const hash = crypto.createHash('sha256').update(buf).digest('hex');
  const blocks = [];
  if (buf.length === 0) {
    blocks.push(crypto.createHash('sha256').update(Buffer.alloc(0)).digest('hex'));
  } else {
    for (let i = 0; i < buf.length; i += ASAR_BLOCK_SIZE) {
      blocks.push(crypto.createHash('sha256').update(buf.subarray(i, i + ASAR_BLOCK_SIZE)).digest('hex'));
    }
  }
  return {
    algorithm: 'SHA256',
    hash,
    blockSize: ASAR_BLOCK_SIZE,
    blocks
  };
}

function readAsarLayout(archivePath) {
  const data = fs.readFileSync(archivePath);
  if (data.length < 16 || data.readUInt32LE(0) !== 4) throw new Error('Invalid ASAR header');
  const headerSize = data.readUInt32LE(4);
  const jsonSize = data.readUInt32LE(12);
  if (headerSize < 8 || jsonSize > headerSize - 8 || 8 + headerSize > data.length) {
    throw new Error('Truncated ASAR header');
  }
  const header = JSON.parse(data.subarray(16, 16 + jsonSize).toString('utf8'));
  const files = new Map();

  function visit(node, prefix, inheritedUnpacked) {
    if (!node.files || typeof node.files !== 'object') throw new Error('Invalid ASAR directory');
    for (const [name, entry] of Object.entries(node.files)) {
      if (!name || name === '.' || name === '..' || /[\\/]/.test(name)) {
        throw new Error('Unsafe ASAR path');
      }
      const relative = prefix ? `${prefix}/${name}` : name;
      const unpacked = Boolean(inheritedUnpacked || entry.unpacked);
      if (entry.files) {
        visit(entry, relative, unpacked);
      } else if (entry.link !== undefined) {
        files.set(relative, { link: entry.link, unpacked });
      } else {
        if (!Number.isSafeInteger(entry.size) || entry.size < 0) {
          throw new Error(`Invalid ASAR file size: ${relative}`);
        }
        let body;
        if (!unpacked) {
          const offset = Number(entry.offset);
          if (
            !/^\d+$/.test(String(entry.offset)) ||
            !Number.isSafeInteger(offset) ||
            offset + entry.size > data.length - 8 - headerSize
          ) {
            throw new Error(`Invalid ASAR file offset: ${relative}`);
          }
          body = data.subarray(8 + headerSize + offset, 8 + headerSize + offset + entry.size);
        }
        files.set(relative, { size: entry.size, unpacked, body });
      }
    }
  }

  visit(header, '', false);
  return { files };
}

function patchAsarArchive(sourceAsarPath, destAsarPath, modifierMap) {
  const data = fs.readFileSync(sourceAsarPath);
  if (data.length < 16 || data.readUInt32LE(0) !== 4) {
    throw new Error('Invalid ASAR header');
  }
  const headerSize = data.readUInt32LE(4);
  const jsonSize = data.readUInt32LE(12);
  if (headerSize < 8 || jsonSize > headerSize - 8 || 8 + headerSize > data.length) {
    throw new Error('Truncated ASAR header');
  }
  const payloadStart = 8 + headerSize;
  const header = JSON.parse(data.subarray(16, 16 + jsonSize).toString('utf8'));

  const bodyChunks = [];
  let currentOffset = 0;
  const modifiedFiles = new Map();

  function processNode(node, prefix, inheritedUnpacked) {
    if (!node.files || typeof node.files !== 'object') {
      throw new Error('Invalid ASAR directory');
    }
    for (const [name, entry] of Object.entries(node.files)) {
      if (!name || name === '.' || name === '..' || /[\\/]/.test(name)) {
        throw new Error('Unsafe ASAR path');
      }
      const relPath = prefix ? `${prefix}/${name}` : name;
      const unpacked = Boolean(inheritedUnpacked || entry.unpacked);
      if (entry.files) {
        processNode(entry, relPath, unpacked);
      } else if (entry.link !== undefined) {
        continue;
      } else {
        if (!Number.isSafeInteger(entry.size) || entry.size < 0) {
          throw new Error(`Invalid ASAR file size: ${relPath}`);
        }
        if (unpacked) continue;
        const origOffset = Number(entry.offset);
        if (
          !/^\d+$/.test(String(entry.offset)) ||
          !Number.isSafeInteger(origOffset) ||
          origOffset + entry.size > data.length - payloadStart
        ) {
          throw new Error(`Invalid ASAR file offset: ${relPath}`);
        }
        let fileBuf = data.subarray(payloadStart + origOffset, payloadStart + origOffset + entry.size);
        if (modifierMap.has(relPath)) {
          const origText = fileBuf.toString('utf8');
          const newText = modifierMap.get(relPath)(origText);
          fileBuf = Buffer.from(newText, 'utf8');
          entry.size = fileBuf.length;
          entry.integrity = computeIntegrity(fileBuf);
          modifiedFiles.set(relPath, fileBuf);
        }
        entry.offset = String(currentOffset);
        bodyChunks.push(fileBuf);
        currentOffset += fileBuf.length;
      }
    }
  }

  processNode(header, '', false);

  const newJsonBuf = Buffer.from(JSON.stringify(header), 'utf8');
  const newJsonSize = newJsonBuf.length;
  const alignedJsonSize = Math.ceil(newJsonSize / 4) * 4;
  const newHeaderSize2 = 4 + alignedJsonSize;
  const newHeaderSize = 4 + newHeaderSize2;

  const headerPre = Buffer.alloc(16 + alignedJsonSize);
  headerPre.writeUInt32LE(4, 0);
  headerPre.writeUInt32LE(newHeaderSize, 4);
  headerPre.writeUInt32LE(newHeaderSize2, 8);
  headerPre.writeUInt32LE(newJsonSize, 12);
  newJsonBuf.copy(headerPre, 16);

  const outBuf = Buffer.concat([headerPre, ...bodyChunks]);
  fs.writeFileSync(destAsarPath, outBuf);
  return modifiedFiles;
}

function validateAsarCandidate(sourcePath, candidatePath, allowedFiles, requiredMarkers = []) {
  const before = readAsarLayout(sourcePath);
  const after = readAsarLayout(candidatePath);
  const allowed = new Set(allowedFiles);
  if (before.files.size !== after.files.size) throw new Error('ASAR file list changed');
  for (const [name, original] of before.files) {
    const candidate = after.files.get(name);
    if (!candidate || original.unpacked !== candidate.unpacked || original.link !== candidate.link) {
      throw new Error(`ASAR layout changed: ${name}`);
    }
    if (original.link !== undefined || original.unpacked) continue;
    if (candidate.body.length !== candidate.size || original.body.length !== original.size) {
      throw new Error(`ASAR file truncated: ${name}`);
    }
    if (!allowed.has(name) && !original.body.equals(candidate.body)) {
      throw new Error(`Unexpected file change: ${name}`);
    }
  }
  for (const { file, marker } of requiredMarkers) {
    const entry = after.files.get(file);
    if (!entry || !entry.body || !entry.body.includes(Buffer.from(marker, 'utf8'))) {
      throw new Error(`Missing required marker in ${file}`);
    }
  }
}

function buildPatchedAsar(resourcesDir, stripOnly = false) {
  const asarPath = path.join(resourcesDir, 'app.asar');
  const stagedPath = path.join(resourcesDir, 'app.asar.geminitan-staged');

  if (!fs.existsSync(asarPath)) {
    return { ok: false, error: `app.asar not found in ${resourcesDir}` };
  }

  const mainBridge = fs.readFileSync(path.join(REPO_ROOT, 'hud', 'main_bridge.js'), 'utf8').trim();
  const preloadHud = fs.readFileSync(path.join(REPO_ROOT, 'hud', 'preload_hud.js'), 'utf8').trim();

  const buildDir = fs.mkdtempSync(path.join(resourcesDir, '.geminitan-hud-build-'));
  try {
    const sourceCopy = path.join(buildDir, 'source.asar');
    fs.copyFileSync(asarPath, sourceCopy);
    const candidatePath = path.join(buildDir, 'candidate.asar');

    const modifierMap = new Map([
      [
        'dist/main.js',
        (orig) => {
          const cleaned = stripHudMarkers(orig);
          return stripOnly ? cleaned + '\n' : cleaned + '\n\n' + mainBridge + '\n';
        }
      ],
      [
        'dist/preload.js',
        (orig) => {
          const cleaned = stripHudMarkers(orig);
          return stripOnly ? cleaned + '\n' : cleaned + '\n\n' + preloadHud + '\n';
        }
      ]
    ]);

    const modified = patchAsarArchive(sourceCopy, candidatePath, modifierMap);
    if (!modified.has('dist/main.js') || !modified.has('dist/preload.js')) {
      throw new Error('app.asar is missing dist/main.js or dist/preload.js');
    }

    const requiredMarkers = stripOnly
      ? []
      : [
          { file: 'dist/main.js', marker: HUD_BEGIN },
          { file: 'dist/preload.js', marker: HUD_BEGIN }
        ];
    validateAsarCandidate(sourceCopy, candidatePath, ['dist/main.js', 'dist/preload.js'], requiredMarkers);

    for (const [relPath, buf] of modified.entries()) {
      const checkPath = path.join(buildDir, path.basename(relPath));
      fs.writeFileSync(checkPath, buf);
      execFileSync(process.execPath, ['--check', checkPath], { stdio: 'pipe' });
    }

    fs.copyFileSync(candidatePath, stagedPath);
    return { ok: true, asarPath, stagedPath };
  } finally {
    try {
      fs.rmSync(buildDir, { recursive: true, force: true });
    } catch {}
  }
}

function sleepSync(ms) {
  if (ms <= 0) return;
  try {
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
  } catch {
    const end = Date.now() + ms;
    while (Date.now() < end) {}
  }
}

function trySwapStagedAsar(asarPath, stagedPath, allowKill) {
  if (!fs.existsSync(stagedPath)) return { applied: false, reason: 'No staged asar' };
  const didKill = Boolean(allowKill && isAntigravityRunning());
  if (didKill) {
    killAntigravityWindows();
    sleepSync(200);
  }
  const tmpPrev = `${asarPath}.prev.${Date.now()}`;
  const maxAttempts = allowKill ? 20 : 1;
  const retryDelayMs = 150;
  let lastErr = null;
  try {
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        // On Windows, if Antigravity.exe or a teardown child/AV scanner holds app.asar, open/copy throws EBUSY/EPERM.
        const fd = fs.openSync(asarPath, 'r+');
        fs.closeSync(fd);
        fs.copyFileSync(asarPath, tmpPrev);
        fs.copyFileSync(stagedPath, asarPath);
        fs.rmSync(stagedPath, { force: true });
        return { applied: true };
      } catch (err) {
        lastErr = err;
        try {
          if (fs.existsSync(tmpPrev)) {
            fs.copyFileSync(tmpPrev, asarPath);
            fs.rmSync(tmpPrev, { force: true });
          }
        } catch {}
        const retryable = err && (err.code === 'EBUSY' || err.code === 'EPERM' || err.code === 'EACCES');
        if (attempt < maxAttempts && retryable) {
          sleepSync(retryDelayMs);
          continue;
        }
        break;
      }
    }
  } finally {
    try {
      if (fs.existsSync(tmpPrev)) fs.rmSync(tmpPrev, { force: true });
    } catch {}
  }
  return { applied: false, reason: (lastErr && (lastErr.code || lastErr.message)) || 'Swap failed', locked: true };
}

function checkAsarStatus(resourcesDir) {
  const out = {
    resourcesDir: resourcesDir || '',
    asarExists: false,
    unpackedAppDirExists: false,
    hudMainPatched: false,
    hudPreloadPatched: false,
    stagedReady: false
  };
  if (!resourcesDir) return out;
  const asarPath = path.join(resourcesDir, 'app.asar');
  const stagedPath = path.join(resourcesDir, 'app.asar.geminitan-staged');
  out.unpackedAppDirExists = hasUnpackedAppDir(resourcesDir);
  out.stagedReady = fs.existsSync(stagedPath);
  if (!fs.existsSync(asarPath)) return out;
  out.asarExists = true;
  try {
    const layout = readAsarLayout(asarPath);
    const mainFile = layout.files.get('dist/main.js');
    const preloadFile = layout.files.get('dist/preload.js');
    if (mainFile && mainFile.body) {
      out.hudMainPatched = mainFile.body.includes(Buffer.from(HUD_BEGIN, 'utf8'));
    }
    if (preloadFile && preloadFile.body) {
      out.hudPreloadPatched = preloadFile.body.includes(Buffer.from(HUD_BEGIN, 'utf8'));
    }
  } catch {}
  return out;
}

function inspectInstalledAssets() {
  const pluginOk = fs.existsSync(path.join(PLUGIN_DEST_DIR, 'plugin.json'));
  const frameCounts = {};
  let allFrameDirsExist = true;
  for (const stateKey of FRAME_KEYS) {
    const stateDir = path.join(ASSETS_DEST_DIR, 'frames', stateKey);
    if (!fs.existsSync(stateDir)) allFrameDirsExist = false;
    frameCounts[stateKey] = listStateFrameFiles(stateDir).slice(0, MAX_FRAMES_PER_STATE).length;
  }
  const dialoguesDir = path.join(ASSETS_DEST_DIR, 'dialogues');
  const requiredDialogues = ['routing.json', 'idle_general.json', 'busy_thinking.json', 'busy_ask.json', 'turn_done.json'];
  const dialoguesOk = requiredDialogues.every((f) => fs.existsSync(path.join(dialoguesDir, f)));
  const assetsOk =
    fs.existsSync(path.join(ASSETS_DEST_DIR, 'logo.png')) &&
    dialoguesOk &&
    allFrameDirsExist &&
    frameCounts.idle > 0;
  return { pluginOk, assetsOk, frameCounts };
}

function checkStatus(resourcesDir) {
  const { pluginOk, assetsOk, frameCounts } = inspectInstalledAssets();
  const asarStatus = checkAsarStatus(resourcesDir);
  const asarOk = Boolean(!asarStatus.unpackedAppDirExists && asarStatus.hudMainPatched && asarStatus.hudPreloadPatched);

  const report = {
    platform: process.platform,
    configDir: GEMINI_CONFIG_DIR,
    pluginInstalled: pluginOk,
    assetsInstalled: assetsOk,
    frameCounts,
    asarStatus
  };
  console.log(JSON.stringify(report, null, 2));
  if (!pluginOk || !assetsOk || !asarOk) process.exitCode = 1;
}

async function runDoctor(args, resourcesDir) {
  const { pluginOk, assetsOk } = inspectInstalledAssets();
  const asarStatus = checkAsarStatus(resourcesDir);
  const daemonProbe = probeHubDaemon();

  const contracts = [
    {
      id: 'geminitan_plugin_files',
      title: 'AGY Gemini-tan HUD Manifest & Assets Sync',
      status: pluginOk && assetsOk ? 'pass' : 'fail',
      detail: `Plugin dir: ${PLUGIN_DEST_DIR} (manifest: ${pluginOk}, assets: ${assetsOk})`
    },
    {
      id: 'geminitan_window_hud_patch',
      title: 'In-Window Widget & Static Stats Bar ASAR Bridge',
      status: asarStatus.unpackedAppDirExists
        ? 'fail'
        : (asarStatus.hudMainPatched && asarStatus.hudPreloadPatched
            ? 'pass'
            : (asarStatus.stagedReady ? 'warn' : 'fail')),
      detail: asarStatus.unpackedAppDirExists
        ? formatUnpackedAppError(resourcesDir)
        : (asarStatus.hudMainPatched && asarStatus.hudPreloadPatched
            ? 'Patched inside app.asar'
            : (asarStatus.stagedReady
                ? 'Candidate ASAR staged; run install.bat while Antigravity is closed to apply.'
                : (asarStatus.asarExists
                    ? 'ASAR bridge not installed yet.'
                    : (resourcesDir ? `Antigravity App 2.0 app.asar not found in ${resourcesDir}.` : 'Antigravity App 2.0 app.asar not found (IDE 1.x / CLI not supported).'))))
    },
    {
      id: 'geminitan_ls_daemon_discovery',
      title: 'Local Language Server Hub Daemon Discovery',
      status: daemonProbe.status,
      detail: daemonProbe.detail
    }
  ];

  const failCount = contracts.filter((c) => c.status === 'fail').length;
  const warnCount = contracts.filter((c) => c.status === 'warn').length;
  const passCount = contracts.filter((c) => c.status === 'pass').length;
  if (args.includes('--json')) {
    console.log(JSON.stringify({
      status: failCount ? 'fail' : (warnCount ? 'warn' : 'ok'),
      summary: { passCount, warnCount, failCount },
      contracts
    }, null, 2));
  } else {
    console.log(`[agy-geminitan-hud doctor] ${passCount} passed, ${warnCount} warnings, ${failCount} failed`);
    for (const c of contracts) {
      const tag = c.status === 'pass' ? '[PASS]' : (c.status === 'warn' ? '[WARN]' : '[FAIL]');
      console.log(`${tag} ${c.id}: ${c.title} -> ${c.detail}`);
    }
  }
  if (failCount > 0) process.exitCode = 1;
}

async function main() {
  const args = process.argv.slice(2);
  const idxDir = args.indexOf('--install-dir');
  const explicitDir = idxDir !== -1 ? args[idxDir + 1] : '';
  const resourcesDir = resolveAntigravityResourcesDir(explicitDir);

  if (args.includes('--check')) {
    checkStatus(resourcesDir);
    return;
  }

  if (args.includes('--doctor')) {
    await runDoctor(args, resourcesDir);
    return;
  }

  if (args.includes('--uninstall')) {
    if (fs.existsSync(PLUGIN_DEST_DIR)) {
      fs.rmSync(PLUGIN_DEST_DIR, { recursive: true, force: true });
    }
    if (hasUnpackedAppDir(resourcesDir)) {
      console.warn(`[agy-geminitan-hud] Note: unpacked directory ${path.join(resourcesDir, 'app')} exists and is unmanaged by this plugin.`);
    }
    if (resourcesDir && fs.existsSync(path.join(resourcesDir, 'app.asar'))) {
      const res = buildPatchedAsar(resourcesDir, true);
      if (!res.ok) {
        console.error('[agy-geminitan-hud] Uninstall ASAR build failed:', res.error);
        process.exitCode = 1;
        return;
      }
      const allowKill = args.includes('--kill');
      const swap = trySwapStagedAsar(res.asarPath, res.stagedPath, allowKill);
      console.log('[agy-geminitan-hud] Uninstall ASAR swap:', swap);
      if (!swap.applied) {
        try { fs.rmSync(res.stagedPath, { force: true }); } catch {}
        console.error('[agy-geminitan-hud] Could not update app.asar (close Antigravity or check write permissions and retry).');
        process.exitCode = 1;
        return;
      }
      try {
        fs.rmSync(path.join(resourcesDir, 'app.asar.geminitan.bak'), { force: true });
      } catch {}
      if (args.includes('--relaunch')) relaunchAntigravityWindows(resourcesDir);
    }
    console.log('[agy-geminitan-hud] Uninstalled cleanly.');
    return;
  }

  if (args.includes('--apply-staged')) {
    if (!resourcesDir) {
      console.error('[agy-geminitan-hud] Antigravity App 2.0 resources directory not found (IDE 1.x / CLI not supported). Pass --install-dir <path/to/resources>.');
      process.exitCode = 1;
      return;
    }
    if (hasUnpackedAppDir(resourcesDir)) {
      console.error('[agy-geminitan-hud]', formatUnpackedAppError(resourcesDir));
      process.exitCode = 1;
      return;
    }
    const asarPath = path.join(resourcesDir, 'app.asar');
    if (!fs.existsSync(asarPath)) {
      console.error(`[agy-geminitan-hud] Antigravity App 2.0 app.asar not found in ${resourcesDir}. Ensure you are targeting Antigravity App 2.0 (not IDE 1.x / CLI) with standard app.asar packaging.`);
      process.exitCode = 1;
      return;
    }
    const stagedPath = path.join(resourcesDir, 'app.asar.geminitan-staged');
    if (!fs.existsSync(stagedPath)) {
      const built = buildPatchedAsar(resourcesDir, false);
      if (!built.ok) {
        console.error('[agy-geminitan-hud] Failed to build candidate ASAR:', built.error);
        process.exitCode = 1;
        return;
      }
    }
    const swap = trySwapStagedAsar(asarPath, stagedPath, args.includes('--kill'));
    console.log('[agy-geminitan-hud] Apply staged ASAR:', swap);
    if (!swap.applied) process.exitCode = 1;
    else if (args.includes('--relaunch')) relaunchAntigravityWindows(resourcesDir);
    return;
  }

  // Default install:
  if (!resourcesDir) {
    console.error('[agy-geminitan-hud] Antigravity App 2.0 resources directory not found (IDE 1.x / CLI not supported). Pass --install-dir <path/to/resources>.');
    process.exitCode = 1;
    return;
  }
  if (hasUnpackedAppDir(resourcesDir)) {
    console.error('[agy-geminitan-hud]', formatUnpackedAppError(resourcesDir));
    process.exitCode = 1;
    return;
  }
  if (!fs.existsSync(path.join(resourcesDir, 'app.asar'))) {
    console.error(`[agy-geminitan-hud] Antigravity App 2.0 app.asar not found in ${resourcesDir}. Ensure you are targeting Antigravity App 2.0 (not IDE 1.x / CLI) with standard app.asar packaging.`);
    process.exitCode = 1;
    return;
  }

  const assetRes = installHudAssets();
  console.log('[agy-geminitan-hud] Plugin manifest & HUD assets synced:', assetRes.pluginDir);
  console.log('  Frame counts (max 5/state):', JSON.stringify(assetRes.frameCounts));

  const built = buildPatchedAsar(resourcesDir, false);
  if (!built.ok) {
    console.error('[agy-geminitan-hud] Failed to build patched ASAR:', built.error);
    process.exitCode = 1;
    return;
  }
  const allowKill = args.includes('--kill');
  const swap = trySwapStagedAsar(built.asarPath, built.stagedPath, allowKill);
  if (swap.applied) {
    console.log('[agy-geminitan-hud] Window HUD ASAR bridge applied!');
    try {
      fs.rmSync(path.join(resourcesDir, 'app.asar.geminitan.bak'), { force: true });
    } catch {}
    if (args.includes('--relaunch')) relaunchAntigravityWindows(resourcesDir);
  } else if (allowKill) {
    console.error('[agy-geminitan-hud] Failed to apply ASAR bridge after stopping Antigravity:', swap.reason);
    console.error('  Staged candidate retained at:', built.stagedPath);
    process.exitCode = 1;
  } else {
    console.log('[agy-geminitan-hud] Antigravity is running; ASAR bridge validated & staged at:');
    console.log('  ', built.stagedPath);
    console.log('  Close Antigravity and run `install.bat` (or `node setup.cjs --apply-staged --kill --relaunch`) to activate AGY Gemini-tan HUD.');
  }
}

main().catch((err) => {
  console.error('[agy-geminitan-hud] Setup failed:', err);
  process.exit(1);
});
