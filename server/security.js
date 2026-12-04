import { createHmac, randomBytes, randomUUID } from 'node:crypto';
import { ensureDatabaseReady, getSql, isDatabaseConfigured } from './db.js';

const EPHEMERAL_IP_KEY = randomBytes(32).toString('hex');
const memoryRateMap = new Map();

export function getClientIp(req) {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  const realIp = req.headers['x-real-ip'];
  if (typeof realIp === 'string' && realIp.trim()) {
    return realIp.trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

export function hashIp(ip) {
  const key = process.env.AUTH_SECRET?.trim() || EPHEMERAL_IP_KEY;
  return createHmac('sha256', key).update(String(ip || 'unknown')).digest('hex').slice(0, 24);
}

export function sanitizeText(value, maxLen = 255) {
  return String(value ?? '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLen);
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export function validateEmail(email) {
  const clean = sanitizeText(email, 254).toLowerCase();
  return EMAIL_RE.test(clean) ? clean : '';
}

export function validateSafeImageUrl(value) {
  const clean = String(value ?? '').trim();
  if (!clean) return '';
  if (clean.startsWith('/assets/')) return clean.slice(0, 300);
  if (/^https:\/\/[^\s"'<>]+$/i.test(clean)) return clean.slice(0, 600);
  if (/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(clean) && clean.length <= 2_500_000) {
    return clean;
  }
  return null; // Rechaza javascript:, data:text/html, svg+xml, etc.
}

export function securityHeadersMiddleware(req, res, next) {
  const requestId = req.headers['x-request-id'] || randomUUID();
  req.requestId = String(requestId);
  res.setHeader('X-Request-Id', req.requestId);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-DNS-Prefetch-Control', 'off');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');

  const isHttps =
    process.env.NODE_ENV === 'production' || req.headers['x-forwarded-proto'] === 'https';
  if (isHttps) {
    res.setHeader('Strict-Transport-Security', 'max-age=63072000; includeSubDomains; preload');
  }

  const sensitivePath =
    req.path.startsWith('/api/auth/') ||
    req.path.startsWith('/api/admin/') ||
    req.path.startsWith('/api/favorites') ||
    req.path === '/api/loyalty/me';

  if (sensitivePath) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.setHeader('Pragma', 'no-cache');
  }

  return next();
}

export function verifySameOrigin(req, res, next) {
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    return next();
  }

  const origin = req.headers.origin;
  if (!origin) {
    return next(); // Peticiones server-to-server o del mismo origen sin header Origin
  }

  const host = req.headers['x-forwarded-host'] || req.headers.host;
  if (!host) return next();

  try {
    const originUrl = new URL(origin);
    const allowedOrigins = (process.env.ALLOWED_ORIGINS || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    if (originUrl.host === host || allowedOrigins.includes(originUrl.origin)) {
      return next();
    }
  } catch {
    /* origin malformado */
  }

  recordAuditEvent(req, {
    eventType: 'security.csrf.blocked',
    severity: 'high',
    statusCode: 403,
    details: { origin: String(origin).slice(0, 120) }
  });

  return res.status(403).json({
    error: 'Solicitud bloqueada por política de origen (CSRF).',
    requestId: req.requestId
  });
}

function scrubSensitiveDetails(obj) {
  if (!obj || typeof obj !== 'object') return {};
  const blocked = new Set(['password', 'password_hash', 'token', 'credential', 'cookie', 'secret']);
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    if (blocked.has(k.toLowerCase())) continue;
    if (typeof v === 'string') {
      out[k] = v.slice(0, 240);
    } else if (typeof v === 'number' || typeof v === 'boolean' || v === null) {
      out[k] = v;
    }
  }
  return out;
}

export async function recordAuditEvent(
  req,
  {
    eventType,
    severity = 'info',
    actorUserId = null,
    actorEmail = null,
    statusCode = 200,
    details = {}
  }
) {
  try {
    if (!isDatabaseConfigured()) return;
    await ensureDatabaseReady();
    const sql = getSql();
    const id = `aud-${randomUUID().slice(0, 12)}`;
    const ipHash = hashIp(getClientIp(req));
    const userAgent = sanitizeText(req.headers['user-agent'] || '', 180);
    const cleanDetails = scrubSensitiveDetails(details);

    await sql`
      INSERT INTO security_audit_logs (
        id, event_type, severity, actor_user_id, actor_email,
        ip_hash, user_agent, path, method, status_code, request_id, details
      ) VALUES (
        ${id},
        ${sanitizeText(eventType, 80)},
        ${sanitizeText(severity, 16)},
        ${actorUserId || req.user?.id || null},
        ${actorEmail || req.user?.email || null},
        ${ipHash},
        ${userAgent},
        ${sanitizeText(req.path || '', 160)},
        ${sanitizeText(req.method || '', 12)},
        ${Number(statusCode) || 200},
        ${req.requestId || null},
        ${JSON.stringify(cleanDetails)}::jsonb
      )
    `;
  } catch (err) {
    console.error('[Audit Log Error]', err.message);
  }
}

async function incrementRateKey(key, windowMs) {
  const now = Date.now();
  const resetAtIso = new Date(now + windowMs).toISOString();

  if (isDatabaseConfigured()) {
    try {
      await ensureDatabaseReady();
      const sql = getSql();
      const rows = await sql`
        INSERT INTO rate_limits (key, hits, reset_at)
        VALUES (${key}, 1, ${resetAtIso}::timestamptz)
        ON CONFLICT (key) DO UPDATE SET
          hits = CASE
            WHEN rate_limits.reset_at <= NOW() THEN 1
            ELSE rate_limits.hits + 1
          END,
          reset_at = CASE
            WHEN rate_limits.reset_at <= NOW() THEN ${resetAtIso}::timestamptz
            ELSE rate_limits.reset_at
          END
        RETURNING hits, reset_at
      `;
      const row = rows[0];
      return {
        hits: Number(row.hits) || 1,
        resetAtMs: new Date(row.reset_at).getTime()
      };
    } catch {
      /* fallback en memoria */
    }
  }

  const current = memoryRateMap.get(key);
  if (!current || current.resetAtMs <= now) {
    const next = { hits: 1, resetAtMs: now + windowMs };
    memoryRateMap.set(key, next);
    return next;
  }
  current.hits += 1;
  return current;
}

export async function penalizeScannerIp(req, bucket = 'honeypot', penaltyMs = 30 * 60 * 1000) {
  const ipHash = hashIp(getClientIp(req));
  const key = `rl:${bucket}:${ipHash}`;
  const resetAtIso = new Date(Date.now() + penaltyMs).toISOString();
  if (isDatabaseConfigured()) {
    try {
      await ensureDatabaseReady();
      const sql = getSql();
      await sql`
        INSERT INTO rate_limits (key, hits, reset_at)
        VALUES (${key}, 999, ${resetAtIso}::timestamptz)
        ON CONFLICT (key) DO UPDATE SET hits = 999, reset_at = ${resetAtIso}::timestamptz
      `;
    } catch {
      /* noop */
    }
  }
  memoryRateMap.set(key, { hits: 999, resetAtMs: Date.now() + penaltyMs });
}

export function createRateLimiter({ bucket, max = 20, windowMs = 15 * 60 * 1000, keyByEmail = false }) {
  return async (req, res, next) => {
    const ipHash = hashIp(getClientIp(req));
    const emailPart =
      keyByEmail && req.body?.email ? `:${sanitizeText(req.body.email, 120).toLowerCase()}` : '';
    const key = `rl:${bucket}:${ipHash}${emailPart}`;

    const { hits, resetAtMs } = await incrementRateKey(key, windowMs);
    const remaining = Math.max(0, max - hits);
    const retryAfterSec = Math.max(1, Math.ceil((resetAtMs - Date.now()) / 1000));

    res.setHeader('X-RateLimit-Limit', String(max));
    res.setHeader('X-RateLimit-Remaining', String(remaining));
    res.setHeader('X-RateLimit-Reset', String(Math.ceil(resetAtMs / 1000)));

    if (hits > max) {
      res.setHeader('Retry-After', String(retryAfterSec));
      recordAuditEvent(req, {
        eventType: 'security.ratelimit.exceeded',
        severity: 'warn',
        statusCode: 429,
        details: { bucket, hits, max }
      });
      return res.status(429).json({
        error: `Demasiados intentos. Esperá ${retryAfterSec} segundos e intentá nuevamente.`,
        retryAfter: retryAfterSec,
        requestId: req.requestId
      });
    }

    return next();
  };
}

export function checkFormHoneypot(req, res, next) {
  const body = req.body || {};
  const trapValue = body._hp || body.website || body.companyUrl || '';
  if (typeof trapValue === 'string' && trapValue.trim().length > 0) {
    recordAuditEvent(req, {
      eventType: 'security.honeypot.form_trap',
      severity: 'high',
      statusCode: 400,
      details: { trapLength: trapValue.trim().length }
    });
    penalizeScannerIp(req, 'auth');
    return res.status(400).json({
      error: 'Solicitud rechazada por validación anti-bot.',
      requestId: req.requestId
    });
  }
  return next();
}
