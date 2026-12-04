import { neon } from '@neondatabase/serverless';
import dotenv from 'dotenv';
import { PRODUCTS_DATA } from '../src/data/catalog.js';
import {
  DEFAULT_BOX_BUILDER,
  DEFAULT_INSTAGRAM_GALLERY,
  DEFAULT_TESTIMONIALS
} from '../src/data/siteDefaults.js';
import { hashPassword } from './authUtils.js';

dotenv.config({ path: '.env.local' });
dotenv.config();

let cachedSql = null;
let schemaReadyPromise = null;

export function isDatabaseConfigured() {
  return Boolean(process.env.DATABASE_URL && process.env.DATABASE_URL.trim());
}

export function getSql() {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) {
    const err = new Error('DATABASE_URL no está configurada en las variables de entorno (.env).');
    err.statusCode = 503;
    throw err;
  }
  if (!cachedSql) {
    cachedSql = neon(url);
  }
  return cachedSql;
}

export function getMigrationSql() {
  const directUrl = (process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL || '').trim();
  if (!directUrl) {
    return getSql();
  }
  return neon(directUrl);
}

export function mapProductRow(row) {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    basePrice: Number(row.base_price) || 0,
    servings: row.servings || '',
    badge: row.badge || null,
    badgeType: row.badge_type || 'gold',
    image: row.image,
    description: row.description || '',
    allergens: row.allergens || '',
    available: row.available !== false,
    variants: Array.isArray(row.variants) ? row.variants : []
  };
}

export function mapOrderRow(row) {
  return {
    id: row.id,
    userId: row.user_id || null,
    customerName: row.customer_name,
    customerEmail: row.customer_email || '',
    customerPhone: row.customer_phone || '',
    deliveryType: row.delivery_type || 'pickup',
    address: row.address || '',
    deliveryDate: row.delivery_date || '',
    deliveryTime: row.delivery_time || '',
    paymentMethod: row.payment_method || '',
    status: row.status || 'pendiente',
    notes: row.notes || '',
    total: Number(row.total) || 0,
    items: Array.isArray(row.items) ? row.items : [],
    createdAt: row.created_at
  };
}

export const DEFAULT_CLUB_SETTINGS = {
  reward8Title: 'Box x4 Cookies Clásicas o 15% OFF en tu torta favorita',
  reward8Description: 'Premio al completar los 8 sellos verificados en el Club Ambrosía.',
  reward8Image: '',
  midRewardEnabled: false,
  midRewardStamp: 4,
  midRewardTitle: '1 Cookie Clásica de regalo',
  midRewardImage: ''
};

export function mapClubSettingsRow(row) {
  if (!row) return DEFAULT_CLUB_SETTINGS;
  return {
    reward8Title: row.reward_8_title || DEFAULT_CLUB_SETTINGS.reward8Title,
    reward8Description: row.reward_8_description || '',
    reward8Image: row.reward_8_image || '',
    midRewardEnabled: Boolean(row.mid_reward_enabled),
    midRewardStamp: Number(row.mid_reward_stamp) || 4,
    midRewardTitle: row.mid_reward_title || DEFAULT_CLUB_SETTINGS.midRewardTitle,
    midRewardImage: row.mid_reward_image || ''
  };
}

export async function ensureDatabaseReady() {
  if (!isDatabaseConfigured()) return false;
  if (schemaReadyPromise) return schemaReadyPromise;

  schemaReadyPromise = (async () => {
    const sql = getMigrationSql();

    await sql`
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        phone TEXT NOT NULL DEFAULT '',
        address TEXT NOT NULL DEFAULT '',
        password_hash TEXT,
        google_sub TEXT UNIQUE,
        avatar_url TEXT NOT NULL DEFAULT '',
        role TEXT NOT NULL DEFAULT 'customer',
        loyalty_stamps INTEGER NOT NULL DEFAULT 0,
        loyalty_redemptions INTEGER NOT NULL DEFAULT 0,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS products (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        category TEXT NOT NULL,
        base_price INTEGER NOT NULL,
        servings TEXT NOT NULL DEFAULT '',
        badge TEXT,
        badge_type TEXT NOT NULL DEFAULT 'gold',
        image TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        allergens TEXT NOT NULL DEFAULT '',
        available BOOLEAN NOT NULL DEFAULT TRUE,
        variants JSONB NOT NULL DEFAULT '[]'::jsonb,
        sort_order INTEGER NOT NULL DEFAULT 0,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS orders (
        id TEXT PRIMARY KEY,
        user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
        customer_name TEXT NOT NULL,
        customer_email TEXT NOT NULL DEFAULT '',
        customer_phone TEXT NOT NULL DEFAULT '',
        delivery_type TEXT NOT NULL DEFAULT 'pickup',
        address TEXT NOT NULL DEFAULT '',
        delivery_date TEXT NOT NULL DEFAULT '',
        delivery_time TEXT NOT NULL DEFAULT '',
        payment_method TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'pendiente',
        notes TEXT NOT NULL DEFAULT '',
        total INTEGER NOT NULL,
        items JSONB NOT NULL DEFAULT '[]'::jsonb,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS loyalty_events (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        admin_id TEXT REFERENCES users(id) ON DELETE SET NULL,
        delta INTEGER NOT NULL,
        stamps_after INTEGER NOT NULL,
        action TEXT NOT NULL,
        note TEXT NOT NULL DEFAULT '',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS club_settings (
        id TEXT PRIMARY KEY,
        reward_8_title TEXT NOT NULL,
        reward_8_description TEXT NOT NULL DEFAULT '',
        reward_8_image TEXT NOT NULL DEFAULT '',
        mid_reward_enabled BOOLEAN NOT NULL DEFAULT FALSE,
        mid_reward_stamp INTEGER NOT NULL DEFAULT 4,
        mid_reward_title TEXT NOT NULL DEFAULT '',
        mid_reward_image TEXT NOT NULL DEFAULT '',
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;

    await sql`ALTER TABLE club_settings ADD COLUMN IF NOT EXISTS reward_8_image TEXT NOT NULL DEFAULT ''`;
    await sql`ALTER TABLE club_settings ADD COLUMN IF NOT EXISTS mid_reward_image TEXT NOT NULL DEFAULT ''`;

    await sql`
      CREATE TABLE IF NOT EXISTS site_settings (
        key TEXT PRIMARY KEY,
        value JSONB NOT NULL,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS user_favorites (
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        PRIMARY KEY (user_id, product_id)
      )
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS rate_limits (
        key TEXT PRIMARY KEY,
        hits INTEGER NOT NULL DEFAULT 1,
        reset_at TIMESTAMPTZ NOT NULL
      )
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS security_audit_logs (
        id TEXT PRIMARY KEY,
        event_type TEXT NOT NULL,
        severity TEXT NOT NULL DEFAULT 'info',
        actor_user_id TEXT,
        actor_email TEXT,
        ip_hash TEXT,
        user_agent TEXT NOT NULL DEFAULT '',
        path TEXT NOT NULL DEFAULT '',
        method TEXT NOT NULL DEFAULT '',
        status_code INTEGER NOT NULL DEFAULT 200,
        request_id TEXT,
        details JSONB NOT NULL DEFAULT '{}'::jsonb,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;

    await sql`CREATE INDEX IF NOT EXISTS idx_orders_user_id ON orders(user_id)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_loyalty_events_user_id ON loyalty_events(user_id)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_user_favorites_user_id ON user_favorites(user_id)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_rate_limits_reset_at ON rate_limits(reset_at)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_security_audit_created_at ON security_audit_logs(created_at DESC)`;

    await sql`
      INSERT INTO club_settings (
        id, reward_8_title, reward_8_description, reward_8_image,
        mid_reward_enabled, mid_reward_stamp, mid_reward_title, mid_reward_image
      ) VALUES (
        'default',
        ${DEFAULT_CLUB_SETTINGS.reward8Title},
        ${DEFAULT_CLUB_SETTINGS.reward8Description},
        ${DEFAULT_CLUB_SETTINGS.reward8Image},
        ${DEFAULT_CLUB_SETTINGS.midRewardEnabled},
        ${DEFAULT_CLUB_SETTINGS.midRewardStamp},
        ${DEFAULT_CLUB_SETTINGS.midRewardTitle},
        ${DEFAULT_CLUB_SETTINGS.midRewardImage}
      )
      ON CONFLICT (id) DO NOTHING
    `;

    await sql`
      INSERT INTO site_settings (key, value)
      VALUES
        ('box_builder', ${JSON.stringify(DEFAULT_BOX_BUILDER)}::jsonb),
        ('testimonials', ${JSON.stringify(DEFAULT_TESTIMONIALS)}::jsonb),
        ('instagram_gallery', ${JSON.stringify(DEFAULT_INSTAGRAM_GALLERY)}::jsonb)
      ON CONFLICT (key) DO NOTHING
    `;

    // Seed inicial de productos si la tabla está vacía
    const [{ count }] = await sql`SELECT COUNT(*)::int AS count FROM products`;
    if (count === 0) {
      for (let i = 0; i < PRODUCTS_DATA.length; i += 1) {
        const p = PRODUCTS_DATA[i];
        await sql`
          INSERT INTO products (
            id, name, category, base_price, servings, badge, badge_type,
            image, description, allergens, available, variants, sort_order
          ) VALUES (
            ${p.id},
            ${p.name},
            ${p.category},
            ${p.basePrice},
            ${p.servings || ''},
            ${p.badge || null},
            ${p.badgeType || 'gold'},
            ${p.image},
            ${p.description || ''},
            ${p.allergens || ''},
            ${p.available !== false},
            ${JSON.stringify(p.variants || [])}::jsonb,
            ${i}
          )
          ON CONFLICT (id) DO NOTHING
        `;
      }
    }

    // Seed opcional del usuario Administrador solo si ambas variables están configuradas en el entorno
    const adminEmail = (process.env.ADMIN_SEED_EMAIL || '').trim().toLowerCase();
    const adminPassword = (process.env.ADMIN_SEED_PASSWORD || '').trim();
    if (adminEmail && adminPassword) {
      const existingAdmin = await sql`SELECT id FROM users WHERE email = ${adminEmail} LIMIT 1`;
      if (existingAdmin.length === 0) {
        await sql`
          INSERT INTO users (
            id, name, email, phone, address, password_hash, role, loyalty_stamps
          ) VALUES (
            'usr-admin-seed',
            'Administración Ambrosía',
            ${adminEmail},
            '',
            'Bv. Ricardo Balbín 2067, Concepción del Uruguay',
            ${hashPassword(adminPassword)},
            'admin',
            0
          )
          ON CONFLICT (email) DO NOTHING
        `;
      }
    }

    return true;
  })().catch((err) => {
    schemaReadyPromise = null;
    throw err;
  });

  return schemaReadyPromise;
}
