import { useCallback, useEffect, useState } from 'react';
import { useStore } from '../../context/StoreContext.jsx';

const SEVERITY_BADGES = {
  high: 'bg-rose-100 text-rose-900 border-rose-300',
  warn: 'bg-amber-100 text-amber-900 border-amber-300',
  info: 'bg-emerald-50 text-emerald-900 border-emerald-200'
};

export default function AdminSecurityTab() {
  const { fetchSecurityLogs } = useStore();
  const [logs, setLogs] = useState([]);
  const [severity, setSeverity] = useState('all');
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const list = await fetchSecurityLogs(severity);
      setLogs(list);
    } finally {
      setLoading(false);
    }
  }, [fetchSecurityLogs, severity]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-5">
      {/* Resumen de controles activos */}
      <div className="rounded-3xl border border-[#4A2511]/12 bg-white p-5 shadow-sm sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#B8761F]">
              Controles SOC 2 & ISO/IEC 20000
            </span>
            <h2 className="font-serif text-lg font-bold text-[#3B1E0E]">Estado de Seguridad & Auditoría</h2>
          </div>
          <button
            type="button"
            onClick={load}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF8EC] px-3.5 py-1.5 text-xs font-bold text-[#4A2511] hover:bg-[#FCEBCB]"
          >
            <i className="fa-solid fa-arrows-rotate"></i> Actualizar
          </button>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: 'Rate Limiting (Neon)', desc: 'Anti fuerza bruta y spam', icon: 'fa-solid fa-gauge-high' },
            { label: 'Honeypots activos', desc: 'Formularios + endpoints trampa', icon: 'fa-solid fa-bug-slash' },
            { label: 'CSP + HSTS + CSRF', desc: 'Cabeceras HTTP y origen', icon: 'fa-solid fa-shield-halved' },
            { label: 'Audit Trail inmutable', desc: 'IP hasheada + X-Request-Id', icon: 'fa-solid fa-clipboard-list' }
          ].map((ctl) => (
            <div
              key={ctl.label}
              className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-3.5 text-xs"
            >
              <div className="flex items-center gap-2 font-bold text-emerald-950">
                <i className={`${ctl.icon} text-emerald-700`}></i> {ctl.label}
              </div>
              <div className="mt-1 text-[11px] text-emerald-900/80">{ctl.desc}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Registro de eventos */}
      <div className="overflow-hidden rounded-3xl border border-[#4A2511]/12 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#4A2511]/10 bg-[#FFFDF9] p-4">
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'all', label: 'Todos los eventos' },
              { id: 'high', label: 'Alertas altas (Honeypot / CSRF)' },
              { id: 'warn', label: 'Advertencias (401 / 429)' },
              { id: 'info', label: 'Actividad normal' }
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setSeverity(f.id)}
                className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                  severity === f.id
                    ? 'bg-[#4A2511] text-white'
                    : 'bg-[#FFF8EC] text-[#5E3219] hover:bg-[#FCEBCB]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
          <span className="text-xs font-semibold text-[#76553C]">Últimos {logs.length} eventos</span>
        </div>

        <ul className="divide-y divide-[#4A2511]/10">
          {loading ? (
            <li className="p-8 text-center text-sm text-[#76553C]">Cargando auditoría...</li>
          ) : logs.length === 0 ? (
            <li className="p-8 text-center text-sm text-[#76553C]">Sin eventos registrados para este filtro.</li>
          ) : (
            logs.map((log) => (
              <li
                key={log.id}
                className="flex flex-col justify-between gap-2 px-4 py-3 text-xs sm:flex-row sm:items-center sm:px-5"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${
                        SEVERITY_BADGES[log.severity] || SEVERITY_BADGES.info
                      }`}
                    >
                      {log.severity}
                    </span>
                    <strong className="font-mono text-[#3B1E0E]">{log.eventType}</strong>
                    <span className="text-[#76553C]">
                      {log.method} {log.path} ({log.statusCode})
                    </span>
                  </div>
                  <div className="truncate text-[11px] text-[#76553C]">
                    {log.actorEmail ? `Actor: ${log.actorEmail} · ` : ''}
                    IP-Hash: <code>{log.ipHash}</code> · Ref: <code>{log.requestId?.slice(0, 8)}</code>
                  </div>
                </div>
                <span className="shrink-0 text-[11px] text-[#A08467]">
                  {new Date(log.createdAt).toLocaleString('es-AR')}
                </span>
              </li>
            ))
          )}
        </ul>
      </div>
    </div>
  );
}
