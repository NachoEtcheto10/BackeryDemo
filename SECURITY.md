# Seguridad y Controles de Cumplimiento (SOC 2 & ISO/IEC 20000 / 27001)

Este documento describe los controles técnicos de seguridad, disponibilidad, integridad de procesamiento y trazabilidad implementados en **Ambrosía Bakery** (React + Vite + Express/Vercel Serverless + Neon PostgreSQL).

> **Nota sobre certificaciones**: Los controles técnicos en código preparan la aplicación para alinearse con los criterios de **SOC 2 Trust Services Criteria** e **ISO/IEC 20000-1 / ISO 27001**. Una certificación formal requiere además políticas organizacionales, acuerdos de nivel de servicio (SLA), gestión formal de respaldos/incidentes y auditoría externa independiente.

---

## Matriz de Controles Implementados

| Dominio | Criterio SOC 2 / ISO | Implementación Técnica |
|---|---|---|
| **Control de Acceso y Autenticación** | SOC 2 CC6.1, CC6.2 / ISO 27001 A.9 | Contraseñas hasheadas con `scrypt` + salt aleatorio de 16 bytes y comparación `timingSafeEqual`; comprobación ficticia en correos inexistentes (anti-enumeración por timing); cookies `HttpOnly`, `SameSite=Lax`, `Secure` en HTTPS firmadas con HMAC-SHA256; verificación oficial de tokens de Google exigiendo `email_verified === true`; RBAC (`customer` vs `admin`). |
| **Protección contra Fuerza Bruta y Abuso** | SOC 2 CC6.6 / ISO 20000 Disponibilidad | Rate limiting distribuido persistido en Neon PostgreSQL (`rate_limits`) con cabeceras estándar `X-RateLimit-Limit`, `X-RateLimit-Remaining` y `Retry-After` en auth (`12/15m` por IP y `8/15m` por correo), checkout (`15/15m`) y escrituras (`60/5m`). |
| **Detección Anti-Bot (Honeypots)** | SOC 2 CC6.6, CC7.2 | Campos trampa invisibles (`_hp`) en login, registro, admin login y checkout; endpoints trampa (`/api/wp-login.php`, `/api/phpmyadmin`, `/api/.env`, `/api/config.json`, `/api/admin/debug`, `/api/xmlrpc.php`) que registran eventos de severidad `high` y aplican penalización automática a la IP escáner. |
| **Seguridad en Navegador y Transporte** | SOC 2 CC6.7 | `vercel.json` + middleware Express aplican `Strict-Transport-Security` (HSTS 2 años), `Content-Security-Policy` restrictiva, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy: same-origin-allow-popups`, eliminación de `X-Powered-By` y `Cache-Control: no-store` en endpoints sensibles. |
| **Protección CSRF e Integridad de Datos** | SOC 2 CC6.1, PI1 | Verificación de cabecera `Origin` contra `Host` (`ALLOWED_ORIGINS` opcional) en métodos mutantes (`POST/PATCH/PUT/DELETE`); consultas SQL 100% parametrizadas con Neon tagged templates; validación estricta de emails, longitudes máximas y whitelist de imágenes (`validateSafeImageUrl` bloqueando `javascript:`, HTML y SVG XSS). |
| **Auditoría, Monitoreo y Privacidad** | SOC 2 CC7.2, C1, P1 / ISO 20000 Incident & Change | Tabla inmutable `security_audit_logs` en Neon con correlación `X-Request-Id`, registro de logins/fallos/trampas/cambios de admin, exclusión estricta de secretos/contraseñas en logs, IPs anonimizadas con HMAC (`ip_hash`), mensajes 500 genéricos sin stack traces al cliente, y visor en vivo en `/admin → Seguridad`. |
| **Gestión de Secretos y Dependencias** | SOC 2 CC6.1, CC8.1 | Cero credenciales, claves o correos hardcodeados en el repositorio; `.env` y `.env.local` excluidos en `.gitignore`; `AUTH_SECRET` obligatoria en `NODE_ENV=production`; `npm audit --omit=dev` con 0 vulnerabilidades. |

---

## Checklist antes de pasar a Producción (Vercel)

1. Configurar en **Vercel → Settings → Environment Variables**:
   - `DATABASE_URL` (pooled Neon)
   - `DATABASE_URL_UNPOOLED` (direct Neon para DDL/migraciones)
   - `AUTH_SECRET` (clave aleatoria fuerte de al menos 32 bytes)
   - `GOOGLE_CLIENT_ID` (con tu dominio final autorizado en Google Cloud Console)
   - `ADMIN_SEED_EMAIL` y `ADMIN_SEED_PASSWORD` (una vez creado el admin inicial, podés rotar la clave o quitarlas si no necesitás resembrar)
2. Revisar periódicamente la pestaña **Seguridad** dentro de `/admin` para detectar intentos fallidos o escaneos bloqueados.
3. Mantener habilitado el backup / Point-in-Time Restore (PITR) de Neon en la rama `production`.
