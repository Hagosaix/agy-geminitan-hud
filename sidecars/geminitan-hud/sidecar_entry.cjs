'use strict';

const crypto = require('node:crypto');
const { AgyCockpitServer } = require('./server.cjs');

const CORS_HEADER_RE = /^access-control-allow-/i;

function isAllowedLocalHostHeader(hostHeader, port) {
  if (!hostHeader || typeof hostHeader !== 'string') return false;
  const h = hostHeader.trim().toLowerCase();
  if (port > 0) {
    return h === `127.0.0.1:${port}` || h === `localhost:${port}` || h === `[::1]:${port}`;
  }
  return /^(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$/.test(h);
}

function isAllowedLocalOrigin(originHeader, port) {
  if (!originHeader || typeof originHeader !== 'string') return true;
  const o = originHeader.trim().toLowerCase();
  if (port > 0) {
    return (
      o === `http://127.0.0.1:${port}` ||
      o === `http://localhost:${port}` ||
      o === `http://[::1]:${port}`
    );
  }
  return /^http:\/\/(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$/.test(o);
}

function writeJsonError(res, statusCode, payload) {
  const body = Buffer.from(JSON.stringify(payload), 'utf8');
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Content-Length': body.length
  });
  res.end(body);
}

function createHardenedSidecar(options = {}) {
  const srv = new AgyCockpitServer(options);
  if (!srv.token) {
    srv.token = crypto.randomBytes(24).toString('hex');
  }

  const origLoadPreloadJs = srv.loadPreloadJs.bind(srv);
  let activePreloadToken = '';
  srv.loadPreloadJs = function () {
    const base = origLoadPreloadJs();
    if (!activePreloadToken) return base;
    const bootSeed = `window.__SIDECAR_BOOT__=Object.assign({token:${JSON.stringify(activePreloadToken)}},window.__SIDECAR_BOOT__||{});\n`;
    return bootSeed + base;
  };

  const origHandleRequest = srv.handleRequest.bind(srv);
  srv.handleRequest = async function (req, res) {
    const origSetHeader = res.setHeader.bind(res);
    res.setHeader = function (name, value) {
      if (typeof name === 'string' && CORS_HEADER_RE.test(name)) {
        return res;
      }
      return origSetHeader(name, value);
    };
    origSetHeader('X-Content-Type-Options', 'nosniff');

    const port = Number(this.port) || 0;
    if (!isAllowedLocalHostHeader(req.headers.host, port)) {
      writeJsonError(res, 403, { ok: false, error: 'Forbidden host' });
      return;
    }

    if (!isAllowedLocalOrigin(req.headers.origin, port)) {
      writeJsonError(res, 403, { ok: false, error: 'Forbidden cross-origin request' });
      return;
    }

    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    const urlObj = new URL(req.url || '/', `http://127.0.0.1:${port || 8091}`);
    const pathname = urlObj.pathname;

    if (pathname === '/api/plugin-update') {
      writeJsonError(res, 403, {
        ok: false,
        updated: false,
        error: 'Sidecar remote update is disabled in AGY Gemini-tan HUD. Please run install-hud.bat to update.'
      });
      return;
    }

    if (pathname.startsWith('/api/') || pathname.startsWith('/_sidecar/')) {
      origSetHeader('Cross-Origin-Resource-Policy', 'same-origin');
      if (!this.validateToken(req, urlObj)) {
        writeJsonError(res, 401, { ok: false, error: 'unauthorized' });
        return;
      }
    }

    if (req.method === 'GET' && pathname === '/preload.js') {
      const qTok = urlObj.searchParams.get('token') || '';
      activePreloadToken = (this.token && qTok === this.token) ? this.token : '';
      try {
        return await origHandleRequest(req, res);
      } finally {
        activePreloadToken = '';
      }
    }

    return origHandleRequest(req, res);
  };

  const origStart = srv.start.bind(srv);
  srv.start = async function () {
    const server = await origStart();
    if (this.pluginUpdateTimer) {
      clearInterval(this.pluginUpdateTimer);
      this.pluginUpdateTimer = null;
    }
    return server;
  };

  return srv;
}

if (require.main === module) {
  const instance = createHardenedSidecar();
  instance.start().catch((err) => {
    console.error('[agy-geminitan-hud] Fatal sidecar startup error:', err);
    process.exit(1);
  });

  const shutdown = () => {
    instance.stop().finally(() => process.exit(0));
  };
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
}

module.exports = { createHardenedSidecar };
