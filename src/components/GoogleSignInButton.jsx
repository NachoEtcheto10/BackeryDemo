import { useEffect, useRef, useState } from 'react';
import { useStore } from '../context/StoreContext.jsx';

let gsiScriptPromise = null;

function loadGoogleIdentityScript() {
  if (window.google?.accounts?.id) return Promise.resolve();
  if (gsiScriptPromise) return gsiScriptPromise;

  gsiScriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('No se pudo cargar Google Identity Services.'));
    document.head.appendChild(script);
  });

  return gsiScriptPromise;
}

export default function GoogleSignInButton({ onSuccess }) {
  const { authConfig, loginWithGoogle, showToast } = useStore();
  const containerRef = useRef(null);
  const [gsiReady, setGsiReady] = useState(false);
  const [busy, setBusy] = useState(false);

  const clientId = authConfig?.googleClientId || import.meta.env.VITE_GOOGLE_CLIENT_ID || '';

  useEffect(() => {
    if (!clientId) return undefined;
    let active = true;

    loadGoogleIdentityScript()
      .then(() => {
        if (!active || !window.google?.accounts?.id || !containerRef.current) return;
        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: async (response) => {
            if (!response?.credential) return;
            setBusy(true);
            const res = await loginWithGoogle(response.credential);
            setBusy(false);
            if (res.ok && onSuccess) onSuccess(res.user);
          }
        });
        containerRef.current.innerHTML = '';
        window.google.accounts.id.renderButton(containerRef.current, {
          theme: 'outline',
          size: 'large',
          shape: 'pill',
          text: 'continue_with',
          locale: 'es',
          width: Math.min(containerRef.current.offsetWidth || 320, 360)
        });
        setGsiReady(true);
      })
      .catch(() => {
        if (active) setGsiReady(false);
      });

    return () => {
      active = false;
    };
  }, [clientId, loginWithGoogle, onSuccess]);

  if (clientId) {
    return (
      <div className="space-y-1">
        <div ref={containerRef} className="flex min-h-[44px] w-full items-center justify-center" />
        {(!gsiReady || busy) && (
          <p className="text-center text-[11px] text-[#76553C]">
            {busy ? 'Validando cuenta con Google...' : 'Cargando acceso con Google...'}
          </p>
        )}
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() =>
        showToast(
          'Configurá GOOGLE_CLIENT_ID en .env (y en Vercel) para habilitar el acceso con Google.',
          'fa-brands fa-google'
        )
      }
      className="flex w-full items-center justify-center gap-2.5 rounded-full border border-[#4A2511]/20 bg-white px-4 py-2.5 text-xs font-bold text-[#3B1E0E] shadow-sm transition hover:bg-[#FFF8EC] sm:text-sm"
    >
      <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
        <path
          fill="#4285F4"
          d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
        />
        <path
          fill="#34A853"
          d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
        />
        <path
          fill="#FBBC05"
          d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
        />
        <path
          fill="#EA4335"
          d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
        />
      </svg>
      Continuar con Google
    </button>
  );
}
