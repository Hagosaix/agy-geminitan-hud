'use strict';

const crypto = require('node:crypto');
const { AgyCockpitServer } = require('./server.cjs');

const CORS_HEADER_RE = /^access-control-allow-/i;
const LOOPBACK_HOST_SET = new Set(['127.0.0.1', 'localhost', '[::1]']);
const DOTLESS_AUTHORITY_RE = /^[a-z0-9_-]+(:\d+)?$/i;
const TRUSTED_SCHEME_ORIGIN_RE = /^(plugin|vscode-webview):\/\/[a-z0-9._-]+(:\d+)?$/i;
const LOOPBACK_HTTP_ORIGIN_RE = /^http:\/\/(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$/i;

function splitHostPort(rawHost) {
  const h = String(rawHost || '').trim().toLowerCase();
  if (!h) return { hostname: '', portStr: '' };
  if (h.startsWith('[')) {
    const closeIdx = h.indexOf(']');
    if (closeIdx === -1) return { hostname: h, portStr: '' };
    const hostname = h.slice(0, closeIdx + 1);
    const rest = h.slice(closeIdx + 1);
    const portStr = rest.startsWith(':') ? rest.slice(1) : '';
    return { hostname, portStr };
  }
  const colonIdx = h.lastIndexOf(':');
  if (colonIdx !== -1 && /^\d+$/.test(h.slice(colonIdx + 1))) {
    return { hostname: h.slice(0, colonIdx), portStr: h.slice(colonIdx + 1) };
  }
  return { hostname: h, portStr: '' };
}

function isAllowedHostHeader(hostHeader) {
  // Empty Host (internal HTTP/1.0 proxy) or loopback on ANY local port
  // (Antigravity's Language Server reverse-proxies `http://localhost:<lsProxyPort>`
  // to `http://127.0.0.1:<sidecarWebPort>` while preserving `Host: localhost:<lsProxyPort>`),
  // or dotless `plugin://<authority>` hostnames. Blocks all dotted DNS-rebinding domains.
  if (!hostHeader || typeof hostHeader !== 'string') return true;
  const trimmed = hostHeader.trim().toLowerCase();
  if (!trimmed) return true;
  const { hostname, portStr } = splitHostPort(trimmed);
  if (LOOPBACK_HOST_SET.has(hostname) || hostname.endsWith('.localhost')) {
    return !portStr || /^\d+$/.test(portStr);
  }
  return DOTLESS_AUTHORITY_RE.test(trimmed);
}

function isAllowedOrigin(originHeader) {
  if (!originHeader || typeof originHeader !== 'string') return true;
  const o = originHeader.trim();
  if (!o) return true;
  return TRUSTED_SCHEME_ORIGIN_RE.test(o) || LOOPBACK_HTTP_ORIGIN_RE.test(o);
}

function resolveTrustedCorsOrigin(originHeader, selfPort) {
  if (!originHeader || typeof originHeader !== 'string') return '';
  const o = originHeader.trim();
  if (!o) return '';
  if (TRUSTED_SCHEME_ORIGIN_RE.test(o)) return o;
  const lower = o.toLowerCase();
  if (
    selfPort > 0 &&
    (lower === `http://127.0.0.1:${selfPort}` ||
      lower === `http://localhost:${selfPort}` ||
      lower === `http://[::1]:${selfPort}`)
  ) {
    return o;
  }
  return '';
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
    const port = Number(this.port) || 0;
    const rawOrigin = typeof req.headers.origin === 'string' ? req.headers.origin.trim() : '';
    const originAllowed = isAllowedOrigin(rawOrigin);
    const trustedCorsOrigin = resolveTrustedCorsOrigin(rawOrigin, port);

    const origSetHeader = res.setHeader.bind(res);
    res.setHeader = function (name, value) {
      if (typeof name === 'string' && CORS_HEADER_RE.test(name)) {
        if (!trustedCorsOrigin) return res;
        if (name.toLowerCase() === 'access-control-allow-origin') {
          origSetHeader('Vary', 'Origin');
          return origSetHeader(name, trustedCorsOrigin);
        }
      }
      return origSetHeader(name, value);
    };
    origSetHeader('X-Content-Type-Options', 'nosniff');

    if (!isAllowedHostHeader(req.headers.host)) {
      writeJsonError(res, 403, { ok: false, error: 'Forbidden host' });
      return;
    }

    if (!originAllowed) {
      writeJsonError(res, 403, { ok: false, error: 'Forbidden cross-origin request' });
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
