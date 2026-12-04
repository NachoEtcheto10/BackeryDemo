import { motion } from 'motion/react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import AdminBoxBuilderTab from '../components/admin/AdminBoxBuilderTab.jsx';
import AdminInstagramTab from '../components/admin/AdminInstagramTab.jsx';
import AdminProductModal from '../components/admin/AdminProductModal.jsx';
import AdminSecurityTab from '../components/admin/AdminSecurityTab.jsx';
import AdminTestimonialsTab from '../components/admin/AdminTestimonialsTab.jsx';
import ImageUploadField from '../components/admin/ImageUploadField.jsx';
import { EASE_OUT_EXPO } from '../components/MotionPrimitives.jsx';
import { useStore } from '../context/StoreContext.jsx';
import { CATEGORY_OPTIONS } from '../data/adminSeed.js';
import { CATEGORY_LABELS, DEFAULT_PRODUCT_IMG, LOYALTY_GOAL, formatCurrency } from '../data/catalog.js';

function AdminGate() {
  const { authConfig, loginUser } = useStore();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    const res = await loginUser({ email, password, _hp: honeypot });
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    if (res.user.role !== 'admin') {
      setError('Esta cuenta no tiene permisos de administrador.');
    }
  };

  return (
    <section className="py-10 sm:py-16">
      <div className="container max-w-md">
        {!authConfig.dbConfigured && (
          <div className="mb-4 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-950">
            Falta configurar <code>DATABASE_URL</code> de Neon en el entorno.
          </div>
        )}

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: EASE_OUT_EXPO }}
          className="overflow-hidden rounded-3xl border border-[#4A2511]/12 bg-white shadow-[0_18px_45px_rgba(74,37,17,0.1)]"
        >
          <div className="bg-gradient-to-r from-[#2E160A] to-[#4A2511] p-6 text-center text-[#FFF8EC]">
            <div className="mx-auto mb-2.5 flex h-11 w-11 items-center justify-center rounded-2xl bg-[#F9C77A]/20 text-lg text-[#F9C77A]">
              <i className="fa-solid fa-shield-halved"></i>
            </div>
            <h1 className="font-serif text-xl font-bold text-white">Panel Admin</h1>
            <p className="mt-1 text-xs text-[#FCEBCB]/80">Iniciá sesión con tu cuenta administradora</p>
          </div>

          <div className="space-y-4 p-6">
            {error && (
              <div className="rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-800">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3">
              <input
                type="text"
                name="website"
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
                tabIndex={-1}
                autoComplete="off"
                aria-hidden="true"
                className="pointer-events-none absolute -left-[9999px] h-0 w-0 opacity-0"
              />
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-[#5E3219]">
                  Correo
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@correo.com"
                  className="w-full rounded-xl border border-[#4A2511]/20 bg-[#FFFDF9] px-3.5 py-2.5 text-sm text-[#3B1E0E] outline-none focus:border-[#B8761F]"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-[#5E3219]">
                  Contraseña
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-[#4A2511]/20 bg-[#FFFDF9] px-3.5 py-2.5 text-sm text-[#3B1E0E] outline-none focus:border-[#B8761F]"
                  required
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="btn btn-primary w-full justify-center py-2.5 text-sm disabled:opacity-60"
              >
                {submitting ? 'Verificando...' : 'Ingresar'}
              </button>
            </form>

            <div className="border-t border-[#4A2511]/10 pt-3 text-center">
              <Link to="/" className="text-xs font-semibold text-[#76553C] hover:underline">
                Volver a la tienda
              </Link>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}

export default function AdminPage() {
  const {
    currentUser,
    products,
    clubSettings,
    addProduct,
    updateProduct,
    toggleProductAvailability,
    deleteProduct,
    fetchAdminCustomers,
    updateCustomerStamps,
    updateClubSettings,
    logoutUser
  } = useStore();

  const [activeTab, setActiveTab] = useState('productos');
  const [productCatFilter, setProductCatFilter] = useState('all');
  const [productQuery, setProductQuery] = useState('');

  const [customers, setCustomers] = useState([]);
  const [customersLoading, setCustomersLoading] = useState(false);
  const [customerQuery, setCustomerQuery] = useState('');
  const [customerFilter, setCustomerFilter] = useState('all');
  const [stampNote, setStampNote] = useState('');
  const [busyCustomerId, setBusyCustomerId] = useState('');

  // Configuración de premios del Club Ambrosía
  const [reward8Title, setReward8Title] = useState(clubSettings.reward8Title || '');
  const [reward8Image, setReward8Image] = useState(clubSettings.reward8Image || '');
  const [midRewardEnabled, setMidRewardEnabled] = useState(Boolean(clubSettings.midRewardEnabled));
  const [midRewardTitle, setMidRewardTitle] = useState(clubSettings.midRewardTitle || '');
  const [midRewardImage, setMidRewardImage] = useState(clubSettings.midRewardImage || '');
  const [savingClubCfg, setSavingClubCfg] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);

  const isAdmin = currentUser?.role === 'admin';

  useEffect(() => {
    setReward8Title(clubSettings.reward8Title || '');
    setReward8Image(clubSettings.reward8Image || '');
    setMidRewardEnabled(Boolean(clubSettings.midRewardEnabled));
    setMidRewardTitle(clubSettings.midRewardTitle || '');
    setMidRewardImage(clubSettings.midRewardImage || '');
  }, [clubSettings]);

  const loadCustomers = useCallback(async () => {
    if (!isAdmin) return;
    setCustomersLoading(true);
    try {
      const list = await fetchAdminCustomers({ q: customerQuery, filter: customerFilter });
      setCustomers(list);
    } finally {
      setCustomersLoading(false);
    }
  }, [customerFilter, customerQuery, fetchAdminCustomers, isAdmin]);

  useEffect(() => {
    if (!isAdmin || activeTab !== 'clientes') return undefined;
    const timer = setTimeout(() => {
      loadCustomers();
    }, 200);
    return () => clearTimeout(timer);
  }, [activeTab, isAdmin, loadCustomers]);

  const filteredProducts = useMemo(() => {
    const q = productQuery.trim().toLowerCase();
    return products.filter((p) => {
      const matchesCat = productCatFilter === 'all' || p.category === productCatFilter;
      const matchesQuery = !q || p.name.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [productCatFilter, productQuery, products]);

  if (!isAdmin) {
    return <AdminGate />;
  }

  const openCreateModal = () => {
    setEditingProduct(null);
    setModalOpen(true);
  };

  const openEditModal = (product) => {
    setEditingProduct(product);
    setModalOpen(true);
  };

  const handleSaveProduct = async (data) => {
    if (editingProduct) {
      await updateProduct(editingProduct.id, data);
    } else {
      await addProduct(data);
    }
  };

  const handleStampAction = async (userId, action) => {
    setBusyCustomerId(userId);
    const res = await updateCustomerStamps(userId, action, stampNote);
    if (res.ok && res.customer) {
      setCustomers((prev) =>
        prev.map((c) => (c.id === userId ? { ...c, ...res.customer } : c))
      );
    }
    setBusyCustomerId('');
  };

  const handleSaveClubSettings = async (e) => {
    e.preventDefault();
    setSavingClubCfg(true);
    await updateClubSettings({
      reward8Title,
      reward8Description: clubSettings.reward8Description || '',
      reward8Image,
      midRewardEnabled,
      midRewardTitle,
      midRewardImage
    });
    setSavingClubCfg(false);
  };

  return (
    <section className="py-6 sm:py-10">
      <div className="container max-w-4xl">
        {/* Cabecera simple */}
        <div className="mb-5 flex flex-col justify-between gap-4 rounded-3xl border border-[#4A2511]/12 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:p-6">
          <div>
            <h1 className="font-serif text-2xl font-bold text-[#3B1E0E]">Panel Admin</h1>
            <p className="text-xs text-[#76553C] sm:text-sm">
              Administrá la carta de productos, los premios y los sellos del Club Ambrosía.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={openCreateModal} className="btn btn-primary btn-sm">
              <i className="fa-solid fa-plus"></i> Añadir producto
            </button>
            <Link
              to="/carta"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#4A2511]/20 bg-[#FFF8EC] px-3.5 py-2 text-xs font-bold text-[#4A2511] transition hover:bg-[#FCEBCB]"
            >
              <i className="fa-solid fa-store"></i> Ver Carta
            </Link>
            <button
              type="button"
              onClick={logoutUser}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#4A2511]/15 px-3.5 py-2 text-xs font-semibold text-[#76553C] transition hover:bg-[#FFF8EC]"
            >
              <i className="fa-solid fa-right-from-bracket"></i> Salir
            </button>
          </div>
        </div>

        {/* Pestañas con scroll horizontal invisible en mobile */}
        <div className="categories-scroll-wrapper !mx-0 mb-5 !w-full !px-0">
          {[
            { id: 'productos', label: `Productos (${products.length})`, icon: 'fa-solid fa-cookie-bite' },
            { id: 'clientes', label: 'Clientes & Club', icon: 'fa-solid fa-users' },
            { id: 'box', label: 'Armá tu Box', icon: 'fa-solid fa-gift' },
            { id: 'resenas', label: 'Reseñas', icon: 'fa-solid fa-star' },
            { id: 'instagram', label: 'Galería IG', icon: 'fa-brands fa-instagram' },
            { id: 'seguridad', label: 'Seguridad', icon: 'fa-solid fa-shield-halved' }
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-xs font-bold transition sm:text-sm ${
                activeTab === tab.id
                  ? 'bg-[#4A2511] text-[#FFF8EC] shadow-sm'
                  : 'border border-[#4A2511]/15 bg-white text-[#5E3219] hover:bg-[#FFF8EC]'
              }`}
            >
              <i className={tab.icon}></i> {tab.label}
            </button>
          ))}
        </div>

        {/* LISTA DE PRODUCTOS */}
        {activeTab === 'productos' && (
          <div className="overflow-hidden rounded-3xl border border-[#4A2511]/12 bg-white shadow-sm">
            <div className="flex flex-col justify-between gap-3 border-b border-[#4A2511]/10 bg-[#FFFDF9] p-4 sm:flex-row sm:items-center">
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setProductCatFilter('all')}
                  className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                    productCatFilter === 'all'
                      ? 'bg-[#4A2511] text-white'
                      : 'bg-[#FFF8EC] text-[#5E3219] hover:bg-[#FCEBCB]'
                  }`}
                >
                  Todas
                </button>
                {CATEGORY_OPTIONS.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setProductCatFilter(cat.id)}
                    className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                      productCatFilter === cat.id
                        ? 'bg-[#4A2511] text-white'
                        : 'bg-[#FFF8EC] text-[#5E3219] hover:bg-[#FCEBCB]'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>

              <div className="relative w-full sm:w-56">
                <i className="fa-solid fa-magnifying-glass pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-xs text-[#A08467]"></i>
                <input
                  type="search"
                  value={productQuery}
                  onChange={(e) => setProductQuery(e.target.value)}
                  placeholder="Buscar producto..."
                  className="w-full rounded-full border border-[#4A2511]/20 bg-white py-1.5 pl-9 pr-3.5 text-xs text-[#3B1E0E] outline-none focus:border-[#B8761F]"
                />
              </div>
            </div>

            <ul className="divide-y divide-[#4A2511]/10">
              {filteredProducts.map((product) => {
                const isAvailable = product.available !== false;
                return (
                  <li
                    key={product.id}
                    className={`flex flex-wrap items-center justify-between gap-3 px-4 py-3 transition hover:bg-[#FFFDF8] sm:px-5 ${
                      !isAvailable ? 'bg-rose-50/35 opacity-75' : ''
                    }`}
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <img
                        src={product.image || DEFAULT_PRODUCT_IMG}
                        alt={product.name}
                        className="h-12 w-12 shrink-0 rounded-xl border border-[#4A2511]/10 object-cover"
                      />
                      <div className="min-w-0">
                        <div className="truncate font-serif text-sm font-bold text-[#3B1E0E] sm:text-base">
                          {product.name}
                        </div>
                        <div className="flex items-center gap-2 text-xs text-[#76553C]">
                          <span>{CATEGORY_LABELS[product.category] || product.category}</span>
                          <span>·</span>
                          <strong className="text-[#4A2511]">{formatCurrency(product.basePrice)}</strong>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => toggleProductAvailability(product.id)}
                        className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                          isAvailable
                            ? 'bg-emerald-100 text-emerald-900 hover:bg-emerald-200'
                            : 'bg-rose-100 text-rose-800 hover:bg-rose-200'
                        }`}
                      >
                        {isAvailable ? 'Disponible' : 'Sin stock'}
                      </button>

                      <button
                        type="button"
                        onClick={() => openEditModal(product)}
                        aria-label={`Editar ${product.name}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#4A2511]/15 bg-white text-xs text-[#4A2511] transition hover:bg-[#FFF8EC]"
                      >
                        <i className="fa-solid fa-pen"></i>
                      </button>

                      <button
                        type="button"
                        onClick={() => deleteProduct(product.id)}
                        aria-label={`Borrar ${product.name}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rose-200 bg-white text-xs text-rose-700 transition hover:bg-rose-50"
                      >
                        <i className="fa-solid fa-trash-can"></i>
                      </button>
                    </div>
                  </li>
                );
              })}

              {filteredProducts.length === 0 && (
                <li className="p-8 text-center text-sm text-[#76553C]">
                  No se encontraron productos con ese filtro.
                </li>
              )}
            </ul>
          </div>
        )}

        {/* CLIENTES, PREMIOS & SELLOS DEL CLUB */}
        {activeTab === 'clientes' && (
          <div className="space-y-5">
            {/* Configuración de Premios del Club */}
            <form
              onSubmit={handleSaveClubSettings}
              className="rounded-3xl border border-[#B8761F]/25 bg-white p-5 shadow-sm sm:p-6"
            >
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#B8761F]">
                    Club Ambrosía
                  </span>
                  <h2 className="font-serif text-lg font-bold text-[#3B1E0E]">
                    Configurar Premios de la Tarjeta
                  </h2>
                </div>
                <button
                  type="submit"
                  disabled={savingClubCfg}
                  className="btn btn-primary btn-sm disabled:opacity-60"
                >
                  <i className="fa-solid fa-floppy-disk"></i>{' '}
                  {savingClubCfg ? 'Guardando...' : 'Guardar premios'}
                </button>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-[#5E3219]">
                    Premio al completar las 8 compras *
                  </label>
                  <input
                    type="text"
                    value={reward8Title}
                    onChange={(e) => setReward8Title(e.target.value)}
                    placeholder="Ej: Box x4 Cookies Clásicas o 15% OFF en tu torta favorita"
                    className="w-full rounded-xl border border-[#4A2511]/20 bg-[#FFFDF9] px-3.5 py-2.5 text-sm text-[#3B1E0E] outline-none focus:border-[#B8761F]"
                    required
                  />
                </div>

                <div className="sm:col-span-2">
                  <ImageUploadField
                    label="Foto del premio (8ª compra)"
                    optional
                    compact
                    value={reward8Image}
                    onChange={setReward8Image}
                    helperText="Opcional: se muestra en la sección Club Ambrosía."
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-[#4A2511]/12 bg-[#FFF8EC]/70 px-4 py-3">
                    <div>
                      <span className="block text-sm font-bold text-[#3B1E0E]">
                        Recompensa intermedia en la 4ta compra
                      </span>
                      <span className="text-xs text-[#76553C]">
                        Opcional: activala para premiar al cliente cuando llegue al sello #4.
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={midRewardEnabled}
                      onChange={(e) => setMidRewardEnabled(e.target.checked)}
                      className="h-5 w-5 accent-[#4A2511]"
                    />
                  </label>
                </div>

                {midRewardEnabled && (
                  <>
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-[#5E3219]">
                        Qué se gana en la 4ta compra *
                      </label>
                      <input
                        type="text"
                        value={midRewardTitle}
                        onChange={(e) => setMidRewardTitle(e.target.value)}
                        placeholder="Ej: 1 Cookie Clásica sin cargo o Café de cortesía"
                        className="w-full rounded-xl border border-[#4A2511]/20 bg-[#FFFDF9] px-3.5 py-2.5 text-sm text-[#3B1E0E] outline-none focus:border-[#B8761F]"
                        required
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <ImageUploadField
                        label="Foto del premio intermedio (4ª compra)"
                        optional
                        compact
                        value={midRewardImage}
                        onChange={setMidRewardImage}
                        helperText="Opcional: foto ilustrativa del premio intermedio."
                      />
                    </div>
                  </>
                )}
              </div>
            </form>

            {/* Listado y buscador de clientes */}
            <div className="overflow-hidden rounded-3xl border border-[#4A2511]/12 bg-white shadow-sm">
              <div className="space-y-3 border-b border-[#4A2511]/10 bg-[#FFFDF9] p-4 sm:p-5">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                  <div className="relative flex-1">
                    <i className="fa-solid fa-magnifying-glass pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-xs text-[#A08467]"></i>
                    <input
                      type="search"
                      value={customerQuery}
                      onChange={(e) => setCustomerQuery(e.target.value)}
                      placeholder="Buscar cliente por nombre, correo o teléfono..."
                      className="w-full rounded-full border border-[#4A2511]/20 bg-white py-2 pl-9 pr-4 text-xs text-[#3B1E0E] outline-none focus:border-[#B8761F] sm:text-sm"
                    />
                  </div>
                  <input
                    type="text"
                    value={stampNote}
                    onChange={(e) => setStampNote(e.target.value)}
                    placeholder="Nota opcional (ej: Pago verificado)"
                    className="w-full rounded-full border border-[#4A2511]/20 bg-white px-4 py-2 text-xs text-[#3B1E0E] outline-none focus:border-[#B8761F] sm:w-64"
                  />
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {[
                    { id: 'all', label: 'Todos' },
                    { id: 'near_reward', label: 'Con sellos (1-7)' },
                    ...(clubSettings.midRewardEnabled ? [{ id: 'mid_ready', label: '4ª compra (4+)' }] : []),
                    { id: 'reward_ready', label: 'Premio listo (8/8)' },
                    { id: 'no_stamps', label: 'Sin sellos (0)' }
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setCustomerFilter(f.id)}
                      className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                        customerFilter === f.id
                          ? 'bg-[#4A2511] text-white'
                          : 'bg-[#FFF8EC] text-[#5E3219] hover:bg-[#FCEBCB]'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              <ul className="divide-y divide-[#4A2511]/10">
                {customersLoading ? (
                  <li className="p-8 text-center text-sm text-[#76553C]">Buscando clientes en Neon...</li>
                ) : customers.length === 0 ? (
                  <li className="p-8 text-center text-sm text-[#76553C]">
                    No hay clientes registrados que coincidan con la búsqueda.
                  </li>
                ) : (
                  customers.map((customer) => {
                    const stamps = Number(customer.loyaltyStamps) || 0;
                    const readyMid = clubSettings.midRewardEnabled && stamps >= 4 && stamps < LOYALTY_GOAL;
                    const readyToRedeem = stamps >= LOYALTY_GOAL;
                    const isBusy = busyCustomerId === customer.id;
                    return (
                      <li
                        key={customer.id}
                        className="flex flex-col justify-between gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:px-5"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="truncate font-serif text-base font-bold text-[#3B1E0E]">
                              {customer.name}
                            </span>
                            {readyToRedeem && (
                              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-900">
                                Premio 8/8 listo
                              </span>
                            )}
                            {readyMid && (
                              <span className="rounded-full bg-orange-100 px-2 py-0.5 text-[10px] font-bold uppercase text-orange-900">
                                4ª compra disponible
                              </span>
                            )}
                          </div>
                          <div className="truncate text-xs text-[#76553C]">
                            {customer.email} {customer.phone ? `· ${customer.phone}` : ''}
                          </div>
                          <div className="mt-0.5 text-[11px] font-medium text-[#A08467]">
                            {customer.loyaltyRedemptions || 0} premio(s) canjeados
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <div className="flex items-center gap-1.5 rounded-full border border-[#B8761F]/25 bg-[#FFF8EC] px-2.5 py-1">
                            <button
                              type="button"
                              disabled={isBusy || stamps <= 0}
                              onClick={() => handleStampAction(customer.id, 'remove')}
                              aria-label="Restar sello"
                              className="flex h-7 w-7 items-center justify-center rounded-full bg-white text-xs font-bold text-[#4A2511] shadow-sm disabled:opacity-40"
                            >
                              -1
                            </button>
                            <span className="min-w-[60px] text-center text-xs font-bold text-[#3B1E0E]">
                              {stamps}/{LOYALTY_GOAL} sellos
                            </span>
                            <button
                              type="button"
                              disabled={isBusy || stamps >= LOYALTY_GOAL}
                              onClick={() => handleStampAction(customer.id, 'add')}
                              aria-label="Sumar sello"
                              className="rounded-full bg-[#4A2511] px-2.5 py-1 text-xs font-bold text-white shadow-sm transition hover:bg-[#2E160A] disabled:opacity-40"
                            >
                              +1 Sello
                            </button>
                          </div>

                          {readyMid && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleStampAction(customer.id, 'redeem_mid')}
                              className="rounded-full bg-[#B8761F] px-3 py-1.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#9A6015] disabled:opacity-50"
                              title={`Entregar premio de 4ta compra: ${clubSettings.midRewardTitle}`}
                            >
                              <i className="fa-solid fa-star mr-1"></i> Entregar 4ª
                            </button>
                          )}

                          {readyToRedeem && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleStampAction(customer.id, 'redeem')}
                              className="rounded-full bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-50"
                            >
                              <i className="fa-solid fa-gift mr-1"></i> Canjear 8/8
                            </button>
                          )}
                        </div>
                      </li>
                    );
                  })
                )}
              </ul>
            </div>
          </div>
        )}

        {/* ARMÁ TU BOX */}
        {activeTab === 'box' && <AdminBoxBuilderTab />}

        {/* RESEÑAS */}
        {activeTab === 'resenas' && <AdminTestimonialsTab />}

        {/* GALERÍA INSTAGRAM */}
        {activeTab === 'instagram' && <AdminInstagramTab />}

        {/* SEGURIDAD & AUDITORÍA */}
        {activeTab === 'seguridad' && <AdminSecurityTab />}
      </div>

      <AdminProductModal
        isOpen={modalOpen}
        initialProduct={editingProduct}
        onClose={() => setModalOpen(false)}
        onSave={handleSaveProduct}
      />
    </section>
  );
}
