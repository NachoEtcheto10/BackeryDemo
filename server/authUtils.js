import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { OAuth2Client } from 'google-auth-library';

export const SESSION_COOKIE_NAME = 'ambrosia_session';
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 días
const EPHEMERAL_RUNTIME_SECRET = randomBytes(32).toString('hex');

// Hash ficticio precalculado para igualar tiempos de respuesta cuando el correo no existe
const DUMMY_PASSWORD_HASH = (() => {
  const salt = randomBytes(16).toString('hex');
  const derived = scryptSync('timing-safe-dummy', salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
})();

function getAuthSecret() {
  const configured = process.env.AUTH_SECRET?.trim();
  if (configured) return configured;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('AUTH_SECRET es obligatoria en producción.');
  }
  return EPHEMERAL_RUNTIME_SECRET;
}

export function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const derived = scryptSync(String(password), salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(password, storedHash) {
  if (!storedHash || typeof storedHash !== 'string') return false;
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, originalHex] = parts;
  try {
    const derived = scryptSync(String(password), salt, 64);
    const original = Buffer.from(originalHex, 'hex');
    if (derived.length !== original.length) return false;
    return timingSafeEqual(derived, original);
  } catch {
    return false;
  }
}

export function runDummyPasswordCheck(password) {
  verifyPassword(password || 'dummy', DUMMY_PASSWORD_HASH);
}

export function signSessionToken(user) {
  const payload = {
    sub: user.id,
    role: user.role,
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = createHmac('sha256', getAuthSecret()).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token) {
  if (!token || typeof token !== 'string') return null;
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return null;
  const encoded = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  if (!encoded || !sig) return null;

  try {
    const expectedSig = createHmac('sha256', getAuthSecret()).update(encoded).digest('base64url');
    const sigBuf = Buffer.from(sig);
    const expectedBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expectedBuf.length || !timingSafeEqual(sigBuf, expectedBuf)) {
      return null;
    }

    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!payload?.sub || !payload?.exp || payload.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

export function parseCookies(cookieHeader = '') {
  const result = {};
  if (!cookieHeader) return result;
  cookieHeader.split(';').forEach((part) => {
    const idx = part.indexOf('=');
    if (idx === -1) return;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) result[key] = decodeURIComponent(val);
  });
  return result;
}

export function setSessionCookie(req, res, token) {
  const isSecure =
    process.env.NODE_ENV === 'production' ||
    req.headers['x-forwarded-proto'] === 'https';
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${SESSION_TTL_SECONDS}`
  ];
  if (isSecure) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function clearSessionCookie(req, res) {
  const isSecure =
    process.env.NODE_ENV === 'production' ||
    req.headers['x-forwarded-proto'] === 'https';
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0'
  ];
  if (isSecure) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

export async function verifyGoogleCredential(credential, clientId) {
  if (!credential) {
    throw new Error('Falta el token de Google.');
  }
  if (!clientId) {
    throw new Error('Falta configurar GOOGLE_CLIENT_ID en el servidor.');
  }
  const client = new OAuth2Client(clientId);
  const ticket = await client.verifyIdToken({
    idToken: credential,
    audience: clientId
  });
  const payload = ticket.getPayload();
  if (!payload || !payload.email) {
    throw new Error('No se pudo validar la cuenta de Google.');
  }
  if (payload.email_verified !== true) {
    throw new Error('Tu cuenta de Google debe tener el correo verificado.');
  }
  return {
    sub: payload.sub,
    email: payload.email.toLowerCase(),
    name: payload.name || payload.email.split('@')[0],
    picture: payload.picture || '',
    emailVerified: true
  };
}

export function sanitizeUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone || '',
    address: row.address || '',
    avatarUrl: row.avatar_url || '',
    role: row.role || 'customer',
    loyaltyStamps: Number(row.loyalty_stamps) || 0,
    loyaltyRedemptions: Number(row.loyalty_redemptions) || 0,
    createdAt: row.created_at
  };
}
