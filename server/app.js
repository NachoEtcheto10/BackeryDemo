import { randomUUID } from 'node:crypto';
import express from 'express';
import { LOYALTY_GOAL } from '../src/data/catalog.js';
import { DEFAULT_SITE_CONFIG } from '../src/data/siteDefaults.js';
import {
  SESSION_COOKIE_NAME,
  clearSessionCookie,
  hashPassword,
  parseCookies,
  runDummyPasswordCheck,
  sanitizeUser,
  setSessionCookie,
  signSessionToken,
  verifyGoogleCredential,
  verifyPassword,
  verifySessionToken
} from './authUtils.js';
import {
  DEFAULT_CLUB_SETTINGS,
  ensureDatabaseReady,
  getSql,
  isDatabaseConfigured,
  mapClubSettingsRow,
  mapOrderRow,
  mapProductRow
} from './db.js';
import {
  checkFormHoneypot,
  createRateLimiter,
  penalizeScannerIp,
  recordAuditEvent,
  sanitizeText,
  securityHeadersMiddleware,
  validateEmail,
  validateSafeImageUrl,
  verifySameOrigin
} from './security.js';

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use(securityHeadersMiddleware);
app.use(express.json({ limit: '4mb' }));
app.use(verifySameOrigin);

const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// Rate limiters persistentes en Neon PostgreSQL
const authRateLimit = createRateLimiter({ bucket: 'auth', max: 12, windowMs: 15 * 60 * 1000 });
const loginEmailRateLimit = createRateLimiter({
  bucket: 'login_email',
  max: 8,
  windowMs: 15 * 60 * 1000,
  keyByEmail: true
});
const orderRateLimit = createRateLimiter({ bucket: 'orders', max: 15, windowMs: 15 * 60 * 1000 });
const writeRateLimit = createRateLimiter({ bucket: 'writes', max: 60, windowMs: 5 * 60 * 1000 });

function getGoogleClientId() {
  return (process.env.GOOGLE_CLIENT_ID || process.env.VITE_GOOGLE_CLIENT_ID || '').trim();
}

async function requireDb(_req, res, next) {
  if (!isDatabaseConfigured()) {
    return res.status(503).json({
      error: 'Base de datos Neon no configurada.'
    });
  }
  await ensureDatabaseReady();
  return next();
}

const attachUser = asyncHandler(async (req, _res, next) => {
  req.user = null;
  if (!isDatabaseConfigured()) return next();

  const cookies = parseCookies(req.headers.cookie || '');
  const token = cookies[SESSION_COOKIE_NAME];
  const payload = verifySessionToken(token);
  if (!payload?.sub) return next();

  await ensureDatabaseReady();
  const sql = getSql();
  const rows = await sql`SELECT * FROM users WHERE id = ${payload.sub} LIMIT 1`;
  if (rows.length > 0) {
    req.user = sanitizeUser(rows[0]);
  }
  return next();
});

function requireAuth(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: 'Necesitás iniciar sesión para continuar.' });
  }
  return next();
}

function requireAdmin(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: 'Iniciá sesión como administrador.' });
  }
  if (req.user.role !== 'admin') {
    recordAuditEvent(req, {
      eventType: 'auth.forbidden',
      severity: 'warn',
      statusCode: 403,
      details: { reason: 'non_admin_access_attempt' }
    });
    return res.status(403).json({ error: 'Acceso exclusivo para administradores.' });
  }
  return next();
}

app.use(attachUser);

// =========================================================================
// HONEYPOT DECOY ENDPOINTS (trampas para escáneres automáticos / bots)
// =========================================================================
const HONEYPOT_ROUTES = [
  '/api/wp-login.php',
  '/api/xmlrpc.php',
  '/api/phpmyadmin',
  '/api/.env',
  '/api/config.json',
  '/api/admin/debug',
  '/api/v1/secrets'
];
app.all(
  HONEYPOT_ROUTES,
  asyncHandler(async (req, res) => {
    await recordAuditEvent(req, {
      eventType: 'security.honeypot.probe',
      severity: 'high',
      statusCode: 404,
      details: { probePath: req.path }
    });
    await penalizeScannerIp(req, 'auth');
    return res.status(404).json({ error: 'Recurso no encontrado.' });
  })
);

// Salud y configuración pública
app.get(
  '/api/health',
  asyncHandler(async (_req, res) => {
    const dbConfigured = isDatabaseConfigured();
    let dbOk = false;
    if (dbConfigured) {
      await ensureDatabaseReady();
      const sql = getSql();
      await sql`SELECT 1`;
      dbOk = true;
    }
    res.json({
      ok: dbOk,
      dbConfigured,
      googleConfigured: Boolean(getGoogleClientId())
    });
  })
);

app.get('/api/auth/config', (_req, res) => {
  res.json({
    dbConfigured: isDatabaseConfigured(),
    googleClientId: getGoogleClientId()
  });
});

app.get('/api/auth/me', (req, res) => {
  res.json({ user: req.user || null });
});

// Registro con email y contraseña
app.post(
  '/api/auth/register',
  asyncHandler(authRateLimit),
  checkFormHoneypot,
  asyncHandler(requireDb),
  asyncHandler(async (req, res) => {
    const { name, email, phone = '', address = '', password } = req.body || {};
    const cleanName = sanitizeText(name, 120);
    const cleanEmail = validateEmail(email);
    const cleanPhone = sanitizeText(phone, 40);
    const cleanAddress = sanitizeText(address, 240);

    if (!cleanName || !cleanEmail || !password) {
      return res.status(400).json({ error: 'Completá nombre, un correo válido y contraseña.' });
    }
    if (String(password).length < 6 || String(password).length > 128) {
      return res.status(400).json({ error: 'La contraseña debe tener entre 6 y 128 caracteres.' });
    }

    const sql = getSql();
    const existing = await sql`SELECT id FROM users WHERE email = ${cleanEmail} LIMIT 1`;
    if (existing.length > 0) {
      return res.status(409).json({ error: 'Ya existe una cuenta registrada con ese correo.' });
    }

    const id = `usr-${randomUUID().slice(0, 12)}`;
    const rows = await sql`
      INSERT INTO users (
        id, name, email, phone, address, password_hash, role, loyalty_stamps
      ) VALUES (
        ${id}, ${cleanName}, ${cleanEmail}, ${cleanPhone}, ${cleanAddress},
        ${hashPassword(password)}, 'customer', 0
      )
      RETURNING *
    `;

    const user = sanitizeUser(rows[0]);
    const token = signSessionToken(user);
    setSessionCookie(req, res, token);
    await recordAuditEvent(req, {
      eventType: 'auth.register.success',
      severity: 'info',
      actorUserId: user.id,
      actorEmail: user.email,
      statusCode: 201
    });
    return res.status(201).json({ user });
  })
);

// Login con email y contraseña (protegido contra enumeración por timing + rate limiting)
app.post(
  '/api/auth/login',
  asyncHandler(authRateLimit),
  asyncHandler(loginEmailRateLimit),
  checkFormHoneypot,
  asyncHandler(requireDb),
  asyncHandler(async (req, res) => {
    const { email, password } = req.body || {};
    const cleanEmail = validateEmail(email);
    if (!cleanEmail || !password || String(password).length > 128) {
      return res.status(400).json({ error: 'Ingresá un correo válido y tu contraseña.' });
    }

    const sql = getSql();
    const rows = await sql`SELECT * FROM users WHERE email = ${cleanEmail} LIMIT 1`;
    if (rows.length === 0) {
      runDummyPasswordCheck(password);
      await recordAuditEvent(req, {
        eventType: 'auth.login.failed',
        severity: 'warn',
        actorEmail: cleanEmail,
        statusCode: 401,
        details: { reason: 'invalid_credentials' }
      });
      return res.status(401).json({ error: 'Correo o contraseña incorrectos.' });
    }

    const dbUser = rows[0];
    if (!dbUser.password_hash) {
      runDummyPasswordCheck(password);
      return res.status(401).json({
        error: 'Esta cuenta se registró con Google. Iniciá sesión usando el botón de Google.'
      });
    }
    if (!verifyPassword(password, dbUser.password_hash)) {
      await recordAuditEvent(req, {
        eventType: 'auth.login.failed',
        severity: 'warn',
        actorUserId: dbUser.id,
        actorEmail: cleanEmail,
        statusCode: 401,
        details: { reason: 'wrong_password' }
      });
      return res.status(401).json({ error: 'Correo o contraseña incorrectos.' });
    }

    const user = sanitizeUser(dbUser);
    const token = signSessionToken(user);
    setSessionCookie(req, res, token);
    await recordAuditEvent(req, {
      eventType: 'auth.login.success',
      severity: 'info',
      actorUserId: user.id,
      actorEmail: user.email,
      statusCode: 200,
      details: { role: user.role }
    });
    return res.json({ user });
  })
);

// Login Social con Google ID Token
app.post(
  '/api/auth/google',
  asyncHandler(authRateLimit),
  asyncHandler(requireDb),
  asyncHandler(async (req, res) => {
    const { credential } = req.body || {};
    const googleUser = await verifyGoogleCredential(credential, getGoogleClientId());

    const sql = getSql();
    let rows = await sql`
      SELECT * FROM users
      WHERE google_sub = ${googleUser.sub} OR email = ${googleUser.email}
      LIMIT 1
    `;

    if (rows.length === 0) {
      const id = `usr-${randomUUID().slice(0, 12)}`;
      rows = await sql`
        INSERT INTO users (
          id, name, email, google_sub, avatar_url, role, loyalty_stamps
        ) VALUES (
          ${id}, ${sanitizeText(googleUser.name, 120)}, ${googleUser.email},
          ${googleUser.sub}, ${sanitizeText(googleUser.picture, 500)}, 'customer', 0
        )
        RETURNING *
      `;
    } else {
      const existing = rows[0];
      rows = await sql`
        UPDATE users
        SET google_sub = COALESCE(google_sub, ${googleUser.sub}),
            avatar_url = CASE WHEN avatar_url = '' THEN ${sanitizeText(googleUser.picture, 500)} ELSE avatar_url END,
            updated_at = NOW()
        WHERE id = ${existing.id}
        RETURNING *
      `;
    }

    const user = sanitizeUser(rows[0]);
    const token = signSessionToken(user);
    setSessionCookie(req, res, token);
    await recordAuditEvent(req, {
      eventType: 'auth.google.success',
      severity: 'info',
      actorUserId: user.id,
      actorEmail: user.email,
      statusCode: 200
    });
    return res.json({ user });
  })
);

app.post(
  '/api/auth/logout',
  asyncHandler(async (req, res) => {
    if (req.user) {
      await recordAuditEvent(req, {
        eventType: 'auth.logout',
        severity: 'info',
        statusCode: 200
      });
    }
    clearSessionCookie(req, res);
    res.json({ ok: true });
  })
);

app.patch(
  '/api/auth/profile',
  asyncHandler(writeRateLimit),
  asyncHandler(requireDb),
  requireAuth,
  asyncHandler(async (req, res) => {
    const { name, phone = '', address = '' } = req.body || {};
    const cleanName = sanitizeText(name, 120);
    if (!cleanName) {
      return res.status(400).json({ error: 'El nombre es obligatorio.' });
    }

    const sql = getSql();
    const rows = await sql`
      UPDATE users
      SET name = ${cleanName},
          phone = ${sanitizeText(phone, 40)},
          address = ${sanitizeText(address, 240)},
          updated_at = NOW()
      WHERE id = ${req.user.id}
      RETURNING *
    `;
    return res.json({ user: sanitizeUser(rows[0]) });
  })
);

// Productos (Carta)
app.get(
  '/api/products',
  asyncHandler(requireDb),
  asyncHandler(async (_req, res) => {
    const sql = getSql();
    const rows = await sql`SELECT * FROM products ORDER BY sort_order ASC, created_at DESC`;
    res.json({ products: rows.map(mapProductRow) });
  })
);

app.post(
  '/api/products',
  asyncHandler(writeRateLimit),
  asyncHandler(requireDb),
  requireAdmin,
  asyncHandler(async (req, res) => {
    const body = req.body || {};
    const cleanName = sanitizeText(body.name, 140);
    if (!cleanName) {
      return res.status(400).json({ error: 'El nombre del producto es obligatorio.' });
    }
    const safeImg = validateSafeImageUrl(body.image || '/assets/images/hero_cookies.jpg');
    if (safeImg === null) {
      return res.status(400).json({ error: 'Formato de imagen no permitido.' });
    }

    const slug = cleanName
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    const id = `${slug || 'producto'}-${Date.now().toString(36)}`;
    const basePrice = Math.max(0, Math.min(10_000_000, Math.round(Number(body.basePrice) || 0)));
    const servings = sanitizeText(body.servings || 'Unidad', 80);
    const variants =
      Array.isArray(body.variants) && body.variants.length > 0
        ? body.variants.slice(0, 10).map((v) => ({
            name: sanitizeText(v.name || 'Unidad', 80),
            price: Math.max(0, Math.min(10_000_000, Math.round(Number(v.price) || 0)))
          }))
        : [{ name: servings, price: basePrice }];

    const sql = getSql();
    const rows = await sql`
      INSERT INTO products (
        id, name, category, base_price, servings, badge, badge_type,
        image, description, allergens, available, variants, sort_order
      ) VALUES (
        ${id},
        ${cleanName},
        ${sanitizeText(body.category || 'cookies', 40)},
        ${basePrice},
        ${servings},
        ${body.badge ? sanitizeText(body.badge, 50) : null},
        ${sanitizeText(body.badgeType || 'gold', 20)},
        ${safeImg || '/assets/images/hero_cookies.jpg'},
        ${sanitizeText(body.description || '', 1000)},
        ${sanitizeText(body.allergens || '', 500)},
        ${body.available !== false},
        ${JSON.stringify(variants)}::jsonb,
        -1
      )
      RETURNING *
    `;

    await recordAuditEvent(req, {
      eventType: 'admin.product.create',
      severity: 'info',
      statusCode: 201,
      details: { productId: id, name: cleanName }
    });
    return res.status(201).json({ product: mapProductRow(rows[0]) });
  })
);

app.patch(
  '/api/products/:id',
  asyncHandler(writeRateLimit),
  asyncHandler(requireDb),
  requireAdmin,
  asyncHandler(async (req, res) => {
    const id = sanitizeText(req.params.id, 120);
    const body = req.body || {};
    const sql = getSql();
    const existingRows = await sql`SELECT * FROM products WHERE id = ${id} LIMIT 1`;
    if (existingRows.length === 0) {
      return res.status(404).json({ error: 'Producto no encontrado.' });
    }

    let safeImg = existingRows[0].image;
    if (body.image !== undefined) {
      const checked = validateSafeImageUrl(body.image);
      if (checked === null) {
        return res.status(400).json({ error: 'Formato de imagen no permitido.' });
      }
      safeImg = checked || '/assets/images/hero_cookies.jpg';
    }

    const current = mapProductRow(existingRows[0]);
    const nextBasePrice =
      body.basePrice !== undefined
        ? Math.max(0, Math.min(10_000_000, Math.round(Number(body.basePrice) || 0)))
        : current.basePrice;
    const nextVariants = Array.isArray(body.variants)
      ? body.variants.slice(0, 10).map((v) => ({
          name: sanitizeText(v.name || 'Unidad', 80),
          price: Math.max(0, Math.min(10_000_000, Math.round(Number(v.price) || 0)))
        }))
      : current.variants;

    const rows = await sql`
      UPDATE products
      SET name = ${body.name !== undefined ? sanitizeText(body.name, 140) : current.name},
          category = ${body.category !== undefined ? sanitizeText(body.category, 40) : current.category},
          base_price = ${nextBasePrice},
          servings = ${body.servings !== undefined ? sanitizeText(body.servings, 80) : current.servings},
          badge = ${body.badge !== undefined ? (body.badge ? sanitizeText(body.badge, 50) : null) : current.badge},
          badge_type = ${body.badgeType !== undefined ? sanitizeText(body.badgeType, 20) : current.badgeType},
          image = ${safeImg},
          description = ${body.description !== undefined ? sanitizeText(body.description, 1000) : current.description},
          allergens = ${body.allergens !== undefined ? sanitizeText(body.allergens, 500) : current.allergens},
          available = ${body.available !== undefined ? Boolean(body.available) : current.available},
          variants = ${JSON.stringify(nextVariants)}::jsonb,
          updated_at = NOW()
      WHERE id = ${id}
      RETURNING *
    `;

    await recordAuditEvent(req, {
      eventType: 'admin.product.update',
      severity: 'info',
      statusCode: 200,
      details: { productId: id }
    });
    return res.json({ product: mapProductRow(rows[0]) });
  })
);

app.delete(
  '/api/products/:id',
  asyncHandler(writeRateLimit),
  asyncHandler(requireDb),
  requireAdmin,
  asyncHandler(async (req, res) => {
    const id = sanitizeText(req.params.id, 120);
    const sql = getSql();
    const rows = await sql`DELETE FROM products WHERE id = ${id} RETURNING id`;
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Producto no encontrado.' });
    }
    await recordAuditEvent(req, {
      eventType: 'admin.product.delete',
      severity: 'warn',
      statusCode: 200,
      details: { productId: id }
    });
    return res.json({ ok: true, id });
  })
);

// Pedidos (Checkout)
app.post(
  '/api/orders',
  asyncHandler(orderRateLimit),
  checkFormHoneypot,
  asyncHandler(requireDb),
  asyncHandler(async (req, res) => {
    const body = req.body || {};
    const customerName = sanitizeText(body.customerName, 120);
    const customerPhone = sanitizeText(body.customerPhone, 40);
    const items = Array.isArray(body.items) ? body.items.slice(0, 50) : [];

    if (!customerName || !customerPhone || items.length === 0) {
      return res.status(400).json({ error: 'Faltan datos del cliente o productos en el pedido.' });
    }

    const sanitizedItems = items.map((item) => ({
      name: sanitizeText(item.name, 140),
      variantName: sanitizeText(item.variantName || '', 120),
      quantity: Math.max(1, Math.min(100, Math.round(Number(item.quantity) || 1))),
      price: Math.max(0, Math.min(10_000_000, Math.round(Number(item.price) || 0)))
    }));

    const total = sanitizedItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const orderCode =
      sanitizeText(String(body.orderCode || '').replace('#', ''), 24) ||
      `AMB-${Math.floor(1000 + Math.random() * 9000)}`;

    const sql = getSql();
    const rows = await sql`
      INSERT INTO orders (
        id, user_id, customer_name, customer_email, customer_phone,
        delivery_type, address, delivery_date, delivery_time,
        payment_method, status, notes, total, items
      ) VALUES (
        ${orderCode},
        ${req.user?.id || null},
        ${customerName},
        ${sanitizeText(body.customerEmail || req.user?.email || '', 254).toLowerCase()},
        ${customerPhone},
        ${body.deliveryType === 'shipping' ? 'shipping' : 'pickup'},
        ${sanitizeText(body.address || '', 240)},
        ${sanitizeText(body.deliveryDate || '', 40)},
        ${sanitizeText(body.deliveryTime || '', 80)},
        ${sanitizeText(body.paymentMethod || 'Transferencia Bancaria', 60)},
        'pendiente',
        ${sanitizeText(body.notes || '', 500)},
        ${Math.round(total)},
        ${JSON.stringify(sanitizedItems)}::jsonb
      )
      RETURNING *
    `;

    return res.status(201).json({ order: mapOrderRow(rows[0]) });
  })
);

// Favoritos del usuario autenticado
app.get(
  '/api/favorites',
  asyncHandler(requireDb),
  requireAuth,
  asyncHandler(async (req, res) => {
    const sql = getSql();
    const rows = await sql`
      SELECT product_id FROM user_favorites
      WHERE user_id = ${req.user.id}
      ORDER BY created_at DESC
    `;
    return res.json({ favoriteIds: rows.map((r) => r.product_id) });
  })
);

app.post(
  '/api/favorites/:productId',
  asyncHandler(writeRateLimit),
  asyncHandler(requireDb),
  requireAuth,
  asyncHandler(async (req, res) => {
    const productId = sanitizeText(req.params.productId, 120);
    const sql = getSql();

    const productRows = await sql`SELECT id FROM products WHERE id = ${productId} LIMIT 1`;
    if (productRows.length === 0) {
      return res.status(404).json({ error: 'Producto no encontrado.' });
    }

    const existing = await sql`
      SELECT product_id FROM user_favorites
      WHERE user_id = ${req.user.id} AND product_id = ${productId}
      LIMIT 1
    `;

    let favorited = false;
    if (existing.length > 0) {
      await sql`
        DELETE FROM user_favorites
        WHERE user_id = ${req.user.id} AND product_id = ${productId}
      `;
    } else {
      await sql`
        INSERT INTO user_favorites (user_id, product_id)
        VALUES (${req.user.id}, ${productId})
        ON CONFLICT DO NOTHING
      `;
      favorited = true;
    }

    const updated = await sql`
      SELECT product_id FROM user_favorites
      WHERE user_id = ${req.user.id}
      ORDER BY created_at DESC
    `;
    return res.json({
      favorited,
      favoriteIds: updated.map((r) => r.product_id)
    });
  })
);

// Configuración pública de premios del Club Ambrosía
app.get(
  '/api/loyalty/settings',
  asyncHandler(async (_req, res) => {
    if (!isDatabaseConfigured()) {
      return res.json({ settings: DEFAULT_CLUB_SETTINGS });
    }
    await ensureDatabaseReady();
    const sql = getSql();
    const rows = await sql`SELECT * FROM club_settings WHERE id = 'default' LIMIT 1`;
    return res.json({ settings: mapClubSettingsRow(rows[0]) });
  })
);

app.patch(
  '/api/admin/loyalty-settings',
  asyncHandler(writeRateLimit),
  asyncHandler(requireDb),
  requireAdmin,
  asyncHandler(async (req, res) => {
    const body = req.body || {};
    const reward8Title = sanitizeText(body.reward8Title, 180);
    const reward8Description = sanitizeText(body.reward8Description, 400);
    const reward8Image = validateSafeImageUrl(body.reward8Image || '');
    const midRewardEnabled = Boolean(body.midRewardEnabled);
    const midRewardTitle = sanitizeText(body.midRewardTitle, 180);
    const midRewardImage = validateSafeImageUrl(body.midRewardImage || '');

    if (!reward8Title) {
      return res.status(400).json({ error: 'Indicá cuál es el premio al completar las 8 compras.' });
    }
    if (midRewardEnabled && !midRewardTitle) {
      return res.status(400).json({ error: 'Indicá el premio intermedio de la 4ta compra o desactivalo.' });
    }
    if (reward8Image === null || midRewardImage === null) {
      return res.status(400).json({ error: 'Formato de imagen de premio no permitido.' });
    }

    const sql = getSql();
    const rows = await sql`
      INSERT INTO club_settings (
        id, reward_8_title, reward_8_description, reward_8_image,
        mid_reward_enabled, mid_reward_stamp, mid_reward_title, mid_reward_image, updated_at
      ) VALUES (
        'default', ${reward8Title}, ${reward8Description}, ${reward8Image},
        ${midRewardEnabled}, 4, ${midRewardTitle}, ${midRewardImage}, NOW()
      )
      ON CONFLICT (id) DO UPDATE SET
        reward_8_title = EXCLUDED.reward_8_title,
        reward_8_description = EXCLUDED.reward_8_description,
        reward_8_image = EXCLUDED.reward_8_image,
        mid_reward_enabled = EXCLUDED.mid_reward_enabled,
        mid_reward_title = EXCLUDED.mid_reward_title,
        mid_reward_image = EXCLUDED.mid_reward_image,
        updated_at = NOW()
      RETURNING *
    `;

    await recordAuditEvent(req, {
      eventType: 'admin.loyalty.settings_update',
      severity: 'info',
      statusCode: 200,
      details: { midRewardEnabled }
    });
    return res.json({ settings: mapClubSettingsRow(rows[0]) });
  })
);

// Configuración editable del sitio: Armá tu Box, Reseñas y Galería Instagram
app.get(
  '/api/site-config',
  asyncHandler(async (_req, res) => {
    if (!isDatabaseConfigured()) {
      return res.json({ config: DEFAULT_SITE_CONFIG });
    }
    await ensureDatabaseReady();
    const sql = getSql();
    const rows = await sql`SELECT key, value FROM site_settings`;
    const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));
    return res.json({
      config: {
        boxBuilder: map.box_builder || DEFAULT_SITE_CONFIG.boxBuilder,
        testimonials: Array.isArray(map.testimonials) ? map.testimonials : DEFAULT_SITE_CONFIG.testimonials,
        instagramGallery: Array.isArray(map.instagram_gallery)
          ? map.instagram_gallery
          : DEFAULT_SITE_CONFIG.instagramGallery
      }
    });
  })
);

app.patch(
  '/api/admin/site-config/:key',
  asyncHandler(writeRateLimit),
  asyncHandler(requireDb),
  requireAdmin,
  asyncHandler(async (req, res) => {
    const key = sanitizeText(req.params.key, 40);
    const allowed = ['box_builder', 'testimonials', 'instagram_gallery'];
    if (!allowed.includes(key)) {
      return res.status(400).json({ error: 'Clave de configuración inválida.' });
    }
    const value = req.body?.value;
    if (value === undefined || value === null) {
      return res.status(400).json({ error: 'Falta el contenido a guardar.' });
    }

    if (key === 'instagram_gallery' && Array.isArray(value)) {
      for (const item of value) {
        if (validateSafeImageUrl(item?.image || '') === null) {
          return res.status(400).json({ error: 'Una de las imágenes de la galería tiene un formato no permitido.' });
        }
      }
    }

    const sql = getSql();
    await sql`
      INSERT INTO site_settings (key, value, updated_at)
      VALUES (${key}, ${JSON.stringify(value)}::jsonb, NOW())
      ON CONFLICT (key) DO UPDATE SET
        value = EXCLUDED.value,
        updated_at = NOW()
    `;
    await recordAuditEvent(req, {
      eventType: 'admin.site_config.update',
      severity: 'info',
      statusCode: 200,
      details: { key }
    });
    return res.json({ ok: true, key, value });
  })
);

// Club Ambrosía del usuario autenticado
app.get(
  '/api/loyalty/me',
  asyncHandler(requireDb),
  requireAuth,
  asyncHandler(async (req, res) => {
    const sql = getSql();
    const events = await sql`
      SELECT id, delta, stamps_after, action, note, created_at
      FROM loyalty_events
      WHERE user_id = ${req.user.id}
      ORDER BY created_at DESC
      LIMIT 25
    `;
    return res.json({
      loyaltyStamps: req.user.loyaltyStamps,
      loyaltyRedemptions: req.user.loyaltyRedemptions,
      events: events.map((ev) => ({
        id: ev.id,
        delta: Number(ev.delta),
        stampsAfter: Number(ev.stamps_after),
        action: ev.action,
        note: ev.note || '',
        createdAt: ev.created_at
      }))
    });
  })
);

// Admin: gestión y búsqueda/filtro de clientes + sellos del Club Ambrosía
app.get(
  '/api/admin/customers',
  asyncHandler(requireDb),
  requireAdmin,
  asyncHandler(async (req, res) => {
    const q = sanitizeText(req.query.q || '', 120);
    const filter = sanitizeText(req.query.filter || 'all', 30);
    const pattern = `%${q}%`;

    const sql = getSql();
    const rows = await sql`
      SELECT u.*
      FROM users u
      WHERE u.role <> 'admin'
        AND (
          ${q === ''}
          OR u.name ILIKE ${pattern}
          OR u.email ILIKE ${pattern}
          OR u.phone ILIKE ${pattern}
        )
        AND (
          ${filter === 'all'}
          OR (${filter === 'reward_ready'} AND u.loyalty_stamps >= ${LOYALTY_GOAL})
          OR (${filter === 'mid_ready'} AND u.loyalty_stamps >= 4 AND u.loyalty_stamps < ${LOYALTY_GOAL})
          OR (${filter === 'near_reward'} AND u.loyalty_stamps > 0 AND u.loyalty_stamps < ${LOYALTY_GOAL})
          OR (${filter === 'no_stamps'} AND u.loyalty_stamps = 0)
        )
      ORDER BY u.loyalty_stamps DESC, u.created_at DESC
    `;

    return res.json({ customers: rows.map((row) => sanitizeUser(row)) });
  })
);

app.post(
  '/api/admin/customers/:id/stamps',
  asyncHandler(writeRateLimit),
  asyncHandler(requireDb),
  requireAdmin,
  asyncHandler(async (req, res) => {
    const id = sanitizeText(req.params.id, 120);
    const { action = 'add', note = '' } = req.body || {};

    const sql = getSql();
    const rows = await sql`SELECT * FROM users WHERE id = ${id} LIMIT 1`;
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Cliente no encontrado.' });
    }

    const target = rows[0];
    const currentStamps = Number(target.loyalty_stamps) || 0;
    const currentRedemptions = Number(target.loyalty_redemptions) || 0;

    let nextStamps = currentStamps;
    let nextRedemptions = currentRedemptions;
    let delta = 0;
    let eventAction = 'stamp_added';
    let defaultNote = 'Pago verificado por administración';

    if (action === 'add') {
      if (currentStamps >= LOYALTY_GOAL) {
        return res.status(400).json({
          error: 'El cliente ya completó los 8 sellos. Canjeá el premio antes de sumar nuevos sellos.'
        });
      }
      nextStamps = currentStamps + 1;
      delta = 1;
      eventAction = 'stamp_added';
    } else if (action === 'remove') {
      if (currentStamps <= 0) {
        return res.status(400).json({ error: 'El cliente ya tiene 0 sellos.' });
      }
      nextStamps = currentStamps - 1;
      delta = -1;
      eventAction = 'stamp_removed';
      defaultNote = 'Ajuste manual de sello';
    } else if (action === 'redeem_mid') {
      const settingsRows = await sql`SELECT * FROM club_settings WHERE id = 'default' LIMIT 1`;
      const clubCfg = mapClubSettingsRow(settingsRows[0]);
      if (!clubCfg.midRewardEnabled) {
        return res.status(400).json({ error: 'La recompensa intermedia (4ta compra) no está habilitada.' });
      }
      if (currentStamps < 4) {
        return res.status(400).json({ error: 'El cliente necesita al menos 4 sellos para este premio.' });
      }
      delta = 0;
      eventAction = 'mid_reward_redeemed';
      defaultNote = `Premio 4ta compra entregado: ${clubCfg.midRewardTitle}`;
    } else if (action === 'redeem') {
      if (currentStamps < LOYALTY_GOAL) {
        return res.status(400).json({
          error: `Se requieren ${LOYALTY_GOAL} sellos completos para canjear el premio.`
        });
      }
      nextStamps = 0;
      nextRedemptions = currentRedemptions + 1;
      delta = -LOYALTY_GOAL;
      eventAction = 'reward_redeemed';
      defaultNote = 'Premio Club Ambrosía canjeado (8/8)';
    } else {
      return res.status(400).json({ error: 'Acción inválida.' });
    }

    const updatedRows = await sql`
      UPDATE users
      SET loyalty_stamps = ${nextStamps},
          loyalty_redemptions = ${nextRedemptions},
          updated_at = NOW()
      WHERE id = ${id}
      RETURNING *
    `;

    const eventId = `loy-${randomUUID().slice(0, 12)}`;
    await sql`
      INSERT INTO loyalty_events (
        id, user_id, admin_id, delta, stamps_after, action, note
      ) VALUES (
        ${eventId},
        ${id},
        ${req.user.id},
        ${delta},
        ${nextStamps},
        ${eventAction},
        ${sanitizeText(note, 200) || defaultNote}
      )
    `;

    await recordAuditEvent(req, {
      eventType: 'admin.loyalty.stamp',
      severity: 'info',
      statusCode: 200,
      details: { targetUserId: id, action: eventAction, stampsAfter: nextStamps }
    });

    return res.json({ customer: sanitizeUser(updatedRows[0]) });
  })
);

// Admin: Registro de auditoría y monitoreo de seguridad (SOC 2 / ISO 20000)
app.get(
  '/api/admin/security-logs',
  asyncHandler(requireDb),
  requireAdmin,
  asyncHandler(async (req, res) => {
    const severity = sanitizeText(req.query.severity || 'all', 20);
    const sql = getSql();
    const rows = await sql`
      SELECT id, event_type, severity, actor_email, ip_hash, path, method, status_code, request_id, details, created_at
      FROM security_audit_logs
      WHERE ${severity === 'all'} OR severity = ${severity}
      ORDER BY created_at DESC
      LIMIT 60
    `;
    return res.json({
      logs: rows.map((r) => ({
        id: r.id,
        eventType: r.event_type,
        severity: r.severity,
        actorEmail: r.actor_email || '',
        ipHash: r.ip_hash || '',
        path: r.path || '',
        method: r.method || '',
        statusCode: Number(r.status_code) || 200,
        requestId: r.request_id || '',
        details: r.details || {},
        createdAt: r.created_at
      }))
    });
  })
);

// Manejador seguro de errores (sin filtrar detalles internos de BD ni stack traces al cliente)
app.use((err, req, res, _next) => {
  console.error(`[API Error][${req.requestId || 'no-id'}]`, err);
  const status = err.statusCode && err.statusCode >= 400 && err.statusCode < 600 ? err.statusCode : 500;
  const safeMessage =
    status < 500 ? err.message || 'Solicitud inválida.' : 'Error interno en el servidor. Intentá nuevamente.';
  res.status(status).json({
    error: safeMessage,
    requestId: req.requestId
  });
});

export default app;
