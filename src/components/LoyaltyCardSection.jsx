import { motion } from 'motion/react';
import { Link } from 'react-router-dom';
import { useStore } from '../context/StoreContext.jsx';
import { LOYALTY_GOAL, whatsappUrl } from '../data/catalog.js';
import { Reveal } from './MotionPrimitives.jsx';

export default function LoyaltyCardSection() {
  const { currentUser, authReady, loyaltyStamps, loyaltyEvents, clubSettings } = useStore();
  const hasAccount = Boolean(currentUser);
  const displayedStamps = hasAccount ? loyaltyStamps : 0;
  const completed = hasAccount && displayedStamps >= LOYALTY_GOAL;
  const midUnlocked =
    hasAccount &&
    clubSettings.midRewardEnabled &&
    displayedStamps >= (clubSettings.midRewardStamp || 4) &&
    !completed;
  const remaining = Math.max(0, LOYALTY_GOAL - displayedStamps);
  const percent = Math.round((displayedStamps / LOYALTY_GOAL) * 100);

  const reward8Title = clubSettings.reward8Title || 'Box x4 Cookies Clásicas o 15% OFF en tu torta favorita';
  const reward8Image = clubSettings.reward8Image || '';
  const midRewardEnabled = Boolean(clubSettings.midRewardEnabled);
  const midRewardStamp = Number(clubSettings.midRewardStamp) || 4;
  const midRewardTitle = clubSettings.midRewardTitle || '1 Cookie Clásica de regalo';
  const midRewardImage = clubSettings.midRewardImage || '';

  const handleClaim = () => {
    if (!currentUser) return;
    let msg;
    if (completed) {
      const clubCode = `CLUB-${currentUser.id.slice(-4).toUpperCase()}`;
      msg = `*CANJE CLUB AMBROSÍA* 🍪✨\n\n¡Hola! Soy *${currentUser.name}* (${currentUser.email}) y completé los *${LOYALTY_GOAL}/${LOYALTY_GOAL} sellos* de mi Tarjeta del Club Ambrosía.\n• Código de socio: #${clubCode}\n• Premio: ${reward8Title}.\n\nQuisiera coordinar para canjearlo en mi próximo pedido. ¡Muchas gracias!`;
    } else if (midUnlocked) {
      msg = `*PREMIO INTERMEDIO CLUB AMBROSÍA* 🌟\n\n¡Hola! Soy *${currentUser.name}* (${currentUser.email}) y alcancé los *${displayedStamps}/${LOYALTY_GOAL} sellos*.\n• Recompensa 4ta compra: ${midRewardTitle}.\n\nQuisiera coordinarlo para mi próximo pedido. ¡Muchas gracias!`;
    } else {
      msg = `¡Hola! 🍪 Soy *${currentUser.name}* (${currentUser.email}). Tengo *${displayedStamps}/${LOYALTY_GOAL} sellos* en mi Tarjeta del Club Ambrosía y quería consultar por mi tarjeta.`;
    }
    window.open(whatsappUrl(msg), '_blank', 'noopener');
  };

  return (
    <section className="loyalty-section" id="fidelidad">
      <div className="container loyalty-layout">
        <Reveal className="loyalty-info-col" x={-18} y={12}>
          <span className="section-subtitle">
            <i className="fa-solid fa-award"></i> Club Ambrosía
          </span>
          <h2 className="section-title">Tu Tarjeta de Fidelidad Personal</h2>
          <p className="loyalty-lead">
            Cada compra verificada suma una cookie en tu tarjeta. Al completar los{' '}
            <strong>{LOYALTY_GOAL} sellos</strong>, te ganás: <strong>{reward8Title}</strong>.
            {midRewardEnabled && (
              <>
                {' '}
                Además, en tu <strong>{midRewardStamp}ª compra</strong> desbloqueás:{' '}
                <strong>{midRewardTitle}</strong>.
              </>
            )}
          </p>

          <ul className="loyalty-perks-list">
            <li>
              <i className="fa-solid fa-circle-check"></i> Exclusiva para clientes con cuenta en Ambrosía Bakery.
            </li>
            <li>
              <i className="fa-solid fa-circle-check"></i> Premio al completar {LOYALTY_GOAL} sellos: {reward8Title}.
            </li>
            {midRewardEnabled && (
              <li>
                <i className="fa-solid fa-star"></i> Recompensa intermedia (sello #{midRewardStamp}): {midRewardTitle}.
              </li>
            )}
            <li>
              <i className="fa-solid fa-circle-check"></i> Nuestro equipo acredita tu sello en tu usuario al confirmar tu pago.
            </li>
          </ul>

          {(reward8Image || (midRewardEnabled && midRewardImage)) && (
            <div className="mb-5 grid gap-3 sm:grid-cols-2">
              {reward8Image && (
                <div className="flex items-center gap-3 rounded-2xl border border-[#B8761F]/25 bg-white/90 p-2.5 shadow-sm">
                  <img
                    src={reward8Image}
                    alt={reward8Title}
                    className="h-16 w-16 shrink-0 rounded-xl object-cover"
                  />
                  <div className="min-w-0">
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-[#B8761F]">
                      Premio 8ª compra
                    </span>
                    <strong className="line-clamp-2 text-xs text-[#3B1E0E]">{reward8Title}</strong>
                  </div>
                </div>
              )}
              {midRewardEnabled && midRewardImage && (
                <div className="flex items-center gap-3 rounded-2xl border border-[#B8761F]/25 bg-white/90 p-2.5 shadow-sm">
                  <img
                    src={midRewardImage}
                    alt={midRewardTitle}
                    className="h-16 w-16 shrink-0 rounded-xl object-cover"
                  />
                  <div className="min-w-0">
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-[#B8761F]">
                      Premio {midRewardStamp}ª compra
                    </span>
                    <strong className="line-clamp-2 text-xs text-[#3B1E0E]">{midRewardTitle}</strong>
                  </div>
                </div>
              )}
            </div>
          )}

          {!authReady ? (
            <p className="text-sm text-[#76553C]">Verificando tu sesión...</p>
          ) : !hasAccount ? (
            <div className="loyalty-actions-row">
              <Link to="/registro" className="btn btn-primary">
                <i className="fa-solid fa-user-plus"></i> Crear tu cuenta gratis
              </Link>
              <Link to="/ingresar" className="btn btn-secondary">
                <i className="fa-solid fa-right-to-bracket"></i> Iniciar sesión
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#B8761F]/35 bg-[#FFFDF8] px-4 py-2 text-xs font-bold text-[#4A2511]">
                <i className="fa-solid fa-user-check text-[#B8761F]"></i>
                Tarjeta activa de {currentUser.name} · {currentUser.loyaltyRedemptions || 0} premio(s) canjeados
              </div>

              {loyaltyEvents.length > 0 && (
                <div className="rounded-2xl border border-[#4A2511]/12 bg-white/80 p-4">
                  <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-[#76553C]">
                    Últimos movimientos en tu tarjeta
                  </h3>
                  <ul className="space-y-1.5 text-xs text-[#4A2511]">
                    {loyaltyEvents.slice(0, 4).map((ev) => (
                      <li key={ev.id} className="flex items-center justify-between gap-2">
                        <span>
                          <i
                            className={`mr-1.5 ${
                              ev.action === 'reward_redeemed' || ev.action === 'mid_reward_redeemed'
                                ? 'fa-solid fa-gift text-[#B8761F]'
                                : ev.delta > 0
                                  ? 'fa-solid fa-circle-plus text-emerald-600'
                                  : 'fa-solid fa-circle-minus text-rose-600'
                            }`}
                          ></i>
                          {ev.note || (ev.delta > 0 ? 'Sello acreditado' : 'Ajuste')}
                        </span>
                        <span className="shrink-0 font-bold text-[#76553C]">
                          {ev.stampsAfter}/{LOYALTY_GOAL}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </Reveal>

        <Reveal className="loyalty-card-col" x={18} y={16} delay={0.08}>
          <motion.div
            animate={completed ? { scale: [1, 1.02, 1] } : undefined}
            transition={{ duration: 0.6 }}
            className={`loyalty-card-shell relative overflow-hidden ${completed ? 'is-completed' : ''}`}
          >
            {!hasAccount && authReady && (
              <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#2E160A]/82 p-6 text-center text-[#FFF8EC] backdrop-blur-[3px]">
                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F9C77A]/20 text-xl text-[#F9C77A]">
                  <i className="fa-solid fa-lock"></i>
                </div>
                <h3 className="font-serif text-xl font-bold text-white">Exclusivo para socios</h3>
                <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-[#FCEBCB]/85 sm:text-sm">
                  Creá tu cuenta o iniciá sesión (también con Google) para activar tu Tarjeta Club Ambrosía y empezar a sumar sellos reales.
                </p>
                <div className="mt-4 flex flex-wrap justify-center gap-2.5">
                  <Link
                    to="/registro"
                    className="rounded-full bg-[#F9C77A] px-4 py-2 text-xs font-bold text-[#2E160A] transition hover:bg-[#FADCA6]"
                  >
                    Crear cuenta
                  </Link>
                  <Link
                    to="/ingresar"
                    className="rounded-full border border-white/30 bg-white/10 px-4 py-2 text-xs font-bold text-white transition hover:bg-white/20"
                  >
                    Ingresar
                  </Link>
                </div>
              </div>
            )}

            <div className="loyalty-card-top">
              <div className="loyalty-brand-row">
                <img
                  src="/assets/images/logo.svg"
                  alt="Ambrosía"
                  width="38"
                  height="38"
                  className="loyalty-card-logo"
                />
                <div>
                  <span className="loyalty-card-kicker">CLUB AMBROSÍA</span>
                  <strong className="loyalty-card-name">
                    {hasAccount ? currentUser.name : 'Pasaporte Cookie'}
                  </strong>
                </div>
              </div>
              <motion.span
                key={displayedStamps}
                initial={{ scale: 0.8 }}
                animate={{ scale: 1 }}
                className="loyalty-count-badge"
              >
                {displayedStamps} / {LOYALTY_GOAL} sellos
              </motion.span>
            </div>

            <div className="loyalty-stamps-grid" role="list" aria-label="Sellos de fidelidad Ambrosía">
              {Array.from({ length: LOYALTY_GOAL }, (_, idx) => {
                const isFilled = idx < displayedStamps;
                const isMidSlot = midRewardEnabled && idx === midRewardStamp - 1;
                const isRewardSlot = idx === LOYALTY_GOAL - 1;
                return (
                  <div
                    key={idx}
                    role="listitem"
                    className={`loyalty-stamp-btn cursor-default ${isFilled ? 'is-filled' : ''} ${
                      isRewardSlot || isMidSlot ? 'is-reward-slot' : ''
                    }`}
                    aria-label={
                      isRewardSlot
                        ? `Sello ${LOYALTY_GOAL} - Premio final`
                        : isMidSlot
                          ? `Sello ${midRewardStamp} - Premio intermedio`
                          : `Sello ${idx + 1}`
                    }
                  >
                    <i
                      className={
                        isRewardSlot
                          ? 'fa-solid fa-gift'
                          : isMidSlot
                            ? 'fa-solid fa-star'
                            : 'fa-solid fa-cookie-bite'
                      }
                    ></i>
                    <span>{isRewardSlot ? 'PREMIO' : isMidSlot ? '4ª ★' : idx + 1}</span>
                  </div>
                );
              })}
            </div>

            <div className="loyalty-progress-wrap">
              <div className="loyalty-progress-track">
                <motion.div
                  className="loyalty-progress-fill"
                  initial={false}
                  animate={{ width: `${percent}%` }}
                  transition={{ type: 'spring', stiffness: 180, damping: 24 }}
                />
              </div>
              <p className="loyalty-status-text">
                {completed ? (
                  <>
                    <strong>¡Tarjeta completa!</strong> Desbloqueaste: <strong>{reward8Title}</strong>.
                  </>
                ) : midUnlocked ? (
                  <>
                    <strong>¡Alcanzaste el sello #{midRewardStamp}!</strong> Ya tenés disponible tu premio intermedio:{' '}
                    <strong>{midRewardTitle}</strong> (y seguís sumando para el gran premio).
                  </>
                ) : displayedStamps === 0 ? (
                  'Realizá tu próxima compra y pedí tu sello verificado al abonar.'
                ) : (
                  <>
                    Te {remaining === 1 ? 'falta' : 'faltan'}{' '}
                    <strong>
                      {remaining} {remaining === 1 ? 'sello' : 'sellos'}
                    </strong>{' '}
                    para llevarte: <strong>{reward8Title}</strong>.
                  </>
                )}
              </p>
            </div>

            {hasAccount && (
              <motion.button
                type="button"
                whileHover={{ y: -2, scale: 1.02 }}
                whileTap={{ scale: 0.97 }}
                className={`btn btn-whatsapp-full loyalty-claim-btn ${completed || midUnlocked ? 'is-ready' : ''}`}
                onClick={handleClaim}
              >
                <i className="fa-brands fa-whatsapp"></i>{' '}
                {completed
                  ? '¡Canjear Premio por WhatsApp!'
                  : midUnlocked
                    ? '¡Canjear Premio 4ª Compra por WhatsApp!'
                    : 'Consultar mi Club por WhatsApp'}
              </motion.button>
            )}
          </motion.div>
        </Reveal>
      </div>
    </section>
  );
}
