import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { PRODUCTS_DATA } from '../data/catalog.js';
import { DEFAULT_SITE_CONFIG } from '../data/siteDefaults.js';
import { apiFetch } from '../lib/api.js';

const CART_STORAGE_KEY = 'ambrosia_cart';
const GUEST_FAVS_STORAGE_KEY = 'ambrosia_guest_favorites';

const DEFAULT_CLUB_SETTINGS = {
  reward8Title: 'Box x4 Cookies Clásicas o 15% OFF en tu torta favorita',
  reward8Description: 'Premio al completar los 8 sellos verificados en el Club Ambrosía.',
  reward8Image: '',
  midRewardEnabled: false,
  midRewardStamp: 4,
  midRewardTitle: '1 Cookie Clásica de regalo',
  midRewardImage: ''
};

const StoreContext = createContext(null);

function readStoredArray(key) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function StoreProvider({ children }) {
  const [cart, setCart] = useState(() => readStoredArray(CART_STORAGE_KEY));
  const [products, setProducts] = useState(PRODUCTS_DATA);
  const [productsLoaded, setProductsLoaded] = useState(false);

  const [currentUser, setCurrentUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [authConfig, setAuthConfig] = useState({ dbConfigured: true, googleClientId: '' });

  const [favoriteIds, setFavoriteIds] = useState(() => readStoredArray(GUEST_FAVS_STORAGE_KEY));
  const [loyaltyEvents, setLoyaltyEvents] = useState([]);
  const [clubSettings, setClubSettings] = useState(DEFAULT_CLUB_SETTINGS);
  const [siteConfig, setSiteConfig] = useState(DEFAULT_SITE_CONFIG);

  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [quickViewProduct, setQuickViewProduct] = useState(null);
  const [successOrder, setSuccessOrder] = useState(null);
  const [toasts, setToasts] = useState([]);

  const cartTriggerRef = useRef(null);

  const loyaltyStamps = currentUser ? Number(currentUser.loyaltyStamps) || 0 : 0;

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      /* sin espacio en storage */
    }
  }, [cart]);

  useEffect(() => {
    if (currentUser) return;
    try {
      localStorage.setItem(GUEST_FAVS_STORAGE_KEY, JSON.stringify(favoriteIds));
    } catch {
      /* sin espacio en storage */
    }
  }, [currentUser, favoriteIds]);

  // Bloqueo de scroll cuando hay algún modal o drawer abierto
  useEffect(() => {
    const anyOverlayOpen =
      isCartOpen || isMobileNavOpen || isCheckoutOpen || Boolean(quickViewProduct) || Boolean(successOrder);
    document.body.style.overflow = anyOverlayOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [isCartOpen, isMobileNavOpen, isCheckoutOpen, quickViewProduct, successOrder]);

  // Tecla Escape cierra modales/drawers
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setIsCartOpen(false);
        setIsMobileNavOpen(false);
        setIsCheckoutOpen(false);
        setQuickViewProduct(null);
        setSuccessOrder(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const showToast = useCallback((message, iconClass = 'fa-solid fa-check') => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev, { id, message, iconClass }]);
    setTimeout(() => {
      setToasts((prev) => prev.map((t) => (t.id === id ? { ...t, hiding: true } : t)));
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 300);
    }, 3200);
  }, []);

  const refreshProducts = useCallback(async () => {
    try {
      const data = await apiFetch('/api/products');
      if (Array.isArray(data.products)) {
        setProducts(data.products);
      }
      setProductsLoaded(true);
    } catch {
      setProductsLoaded(true);
    }
  }, []);

  const refreshClubSettings = useCallback(async () => {
    try {
      const data = await apiFetch('/api/loyalty/settings');
      if (data.settings) {
        setClubSettings(data.settings);
      }
    } catch {
      /* fallback defaults */
    }
  }, []);

  const refreshSiteConfig = useCallback(async () => {
    try {
      const data = await apiFetch('/api/site-config');
      if (data.config) {
        setSiteConfig(data.config);
      }
    } catch {
      /* fallback defaults */
    }
  }, []);

  const refreshUserContext = useCallback(async () => {
    try {
      const [favData, loyaltyData] = await Promise.all([
        apiFetch('/api/favorites').catch(() => ({ favoriteIds: [] })),
        apiFetch('/api/loyalty/me').catch(() => ({ events: [] }))
      ]);
      if (Array.isArray(favData.favoriteIds)) {
        setFavoriteIds(favData.favoriteIds);
      }
      setLoyaltyEvents(Array.isArray(loyaltyData.events) ? loyaltyData.events : []);
    } catch {
      /* noop */
    }
  }, []);

  const bootstrapSession = useCallback(async () => {
    try {
      const [cfg, me] = await Promise.all([
        apiFetch('/api/auth/config').catch(() => ({ dbConfigured: false, googleClientId: '' })),
        apiFetch('/api/auth/me').catch(() => ({ user: null }))
      ]);
      setAuthConfig(cfg);
      setCurrentUser(me.user || null);
      if (me.user) {
        await refreshUserContext();
      }
    } finally {
      setAuthReady(true);
    }
  }, [refreshUserContext]);

  useEffect(() => {
    bootstrapSession();
    refreshProducts();
    refreshClubSettings();
    refreshSiteConfig();
  }, [bootstrapSession, refreshClubSettings, refreshProducts, refreshSiteConfig]);

  const flyToCart = useCallback((sourceEl, imageSrc) => {
    const target = cartTriggerRef.current;
    if (!sourceEl || !target || !imageSrc) return;

    const from = sourceEl.getBoundingClientRect();
    const to = target.getBoundingClientRect();
    const size = Math.min(Math.max(from.width * 0.4, 64), 120);
    const dx = to.left + to.width / 2 - (from.left + from.width / 2);
    const dy = to.top + to.height / 2 - (from.top + from.height / 2);

    const flyer = document.createElement('div');
    flyer.className = 'fly-to-cart';
    flyer.style.width = `${size}px`;
    flyer.style.height = `${size}px`;
    flyer.style.left = `${from.left + (from.width - size) / 2}px`;
    flyer.style.top = `${from.top + (from.height - size) / 2}px`;

    const img = document.createElement('img');
    img.src = imageSrc;
    flyer.appendChild(img);
    document.body.appendChild(flyer);

    const duration = 760;
    const flight = img.animate(
      [
        { transform: 'translate(0, 0) scale(1)', opacity: 1 },
        { transform: `translate(${dx * 0.45}px, ${dy * 0.35 - 50}px) scale(0.75)`, opacity: 0.95, offset: 0.45 },
        { transform: `translate(${dx}px, ${dy}px) scale(0.22)`, opacity: 0.35 }
      ],
      { duration, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' }
    );
    flight.onfinish = () => flyer.remove();
  }, []);

  const addToCart = useCallback(
    (productId, variantIndex = 0, quantity = 1, sourceEl = null, imageSrcOverride = null) => {
      const product = products.find((p) => p.id === productId);
      if (!product) return false;
      if (product.available === false) {
        showToast(`${product.name} se encuentra actualmente sin stock.`, 'fa-solid fa-ban');
        return false;
      }

      const variant = product.variants?.[variantIndex] || { name: 'Estándar', price: product.basePrice };
      const cartItemId = `${product.id}-${variant.name.replace(/\s+/g, '_')}`;

      setCart((prev) => {
        const idx = prev.findIndex((item) => item.cartItemId === cartItemId);
        if (idx > -1) {
          return prev.map((item, i) => (i === idx ? { ...item, quantity: item.quantity + quantity } : item));
        }
        return [
          ...prev,
          {
            cartItemId,
            id: product.id,
            name: product.name,
            variantName: variant.name,
            price: variant.price,
            image: product.image,
            quantity
          }
        ];
      });

      if (sourceEl) {
        flyToCart(sourceEl, imageSrcOverride || product.image);
      }
      showToast(`¡Agregaste ${product.name} a tu canasta!`, 'fa-solid fa-basket-shopping');
      return true;
    },
    [flyToCart, products, showToast]
  );

  const addCustomItemToCart = useCallback(
    (customItem, sourceEl = null) => {
      setCart((prev) => [...prev, customItem]);
      if (sourceEl) {
        flyToCart(sourceEl, customItem.image);
      }
      showToast('¡Tu box personalizada se agregó a la canasta!', 'fa-solid fa-basket-shopping');
    },
    [flyToCart, showToast]
  );

  const updateItemQuantity = useCallback((cartItemId, delta) => {
    setCart((prev) =>
      prev
        .map((item) => (item.cartItemId === cartItemId ? { ...item, quantity: item.quantity + delta } : item))
        .filter((item) => item.quantity > 0)
    );
  }, []);

  const removeFromCart = useCallback(
    (cartItemId) => {
      setCart((prev) => prev.filter((item) => item.cartItemId !== cartItemId));
      showToast('Producto eliminado de la canasta.', 'fa-solid fa-trash-can');
    },
    [showToast]
  );

  const clearCart = useCallback(() => setCart([]), []);

  // Favoritos (Neon si hay sesión iniciada; localStorage si es visitante)
  const toggleFavorite = useCallback(
    async (productId) => {
      const product = products.find((p) => p.id === productId);
      const label = product?.name || 'Producto';

      if (currentUser) {
        try {
          const data = await apiFetch(`/api/favorites/${encodeURIComponent(productId)}`, {
            method: 'POST'
          });
          setFavoriteIds(Array.isArray(data.favoriteIds) ? data.favoriteIds : []);
          showToast(
            data.favorited ? `${label} guardado en tus favoritos.` : `${label} quitado de tus favoritos.`,
            data.favorited ? 'fa-solid fa-heart' : 'fa-regular fa-heart'
          );
          return data.favorited;
        } catch (err) {
          showToast(err.message, 'fa-solid fa-triangle-exclamation');
          return false;
        }
      }

      let nextAdded = false;
      setFavoriteIds((prev) => {
        const exists = prev.includes(productId);
        nextAdded = !exists;
        return exists ? prev.filter((id) => id !== productId) : [productId, ...prev];
      });
      showToast(
        nextAdded
          ? `${label} guardado en favoritos. Iniciá sesión para conservarlo en tu perfil.`
          : `${label} quitado de favoritos.`,
        nextAdded ? 'fa-solid fa-heart' : 'fa-regular fa-heart'
      );
      return nextAdded;
    },
    [currentUser, products, showToast]
  );

  const favoriteProducts = useMemo(
    () => products.filter((p) => favoriteIds.includes(p.id)),
    [favoriteIds, products]
  );

  // Auth real contra backend Neon
  const registerUser = useCallback(
    async ({ name, email, phone, address = '', password, _hp = '' }) => {
      try {
        const data = await apiFetch('/api/auth/register', {
          method: 'POST',
          body: { name, email, phone, address, password, _hp }
        });
        setCurrentUser(data.user);
        await refreshUserContext();
        showToast(`¡Bienvenido/a a Ambrosía, ${data.user.name.split(' ')[0]}!`, 'fa-solid fa-sparkles');
        return { ok: true, user: data.user };
      } catch (err) {
        return { ok: false, error: err.message };
      }
    },
    [refreshUserContext, showToast]
  );

  const loginUser = useCallback(
    async ({ email, password, _hp = '' }) => {
      try {
        const data = await apiFetch('/api/auth/login', {
          method: 'POST',
          body: { email, password, _hp }
        });
        setCurrentUser(data.user);
        await refreshUserContext();
        showToast(`¡Hola de nuevo, ${data.user.name.split(' ')[0]}!`, 'fa-solid fa-user-check');
        return { ok: true, user: data.user };
      } catch (err) {
        return { ok: false, error: err.message };
      }
    },
    [refreshUserContext, showToast]
  );

  const loginWithGoogle = useCallback(
    async (credential) => {
      try {
        const data = await apiFetch('/api/auth/google', {
          method: 'POST',
          body: { credential }
        });
        setCurrentUser(data.user);
        await refreshUserContext();
        showToast(`Ingresaste con Google como ${data.user.name.split(' ')[0]}.`, 'fa-brands fa-google');
        return { ok: true, user: data.user };
      } catch (err) {
        showToast(err.message, 'fa-solid fa-triangle-exclamation');
        return { ok: false, error: err.message };
      }
    },
    [refreshUserContext, showToast]
  );

  const updateProfile = useCallback(
    async (patch) => {
      try {
        const data = await apiFetch('/api/auth/profile', {
          method: 'PATCH',
          body: patch
        });
        setCurrentUser(data.user);
        showToast('Tus datos de perfil fueron guardados.', 'fa-solid fa-check');
        return { ok: true, user: data.user };
      } catch (err) {
        showToast(err.message, 'fa-solid fa-triangle-exclamation');
        return { ok: false, error: err.message };
      }
    },
    [showToast]
  );

  const logoutUser = useCallback(async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      /* noop */
    }
    setCurrentUser(null);
    setLoyaltyEvents([]);
    setFavoriteIds(readStoredArray(GUEST_FAVS_STORAGE_KEY));
    showToast('Cerraste tu sesión correctamente.', 'fa-solid fa-right-from-bracket');
  }, [showToast]);

  // Productos Admin (Neon)
  const addProduct = useCallback(
    async (productInput) => {
      try {
        const data = await apiFetch('/api/products', {
          method: 'POST',
          body: productInput
        });
        setProducts((prev) => [data.product, ...prev]);
        showToast(`Producto "${data.product.name}" agregado a la carta.`, 'fa-solid fa-plus');
        return { ok: true, product: data.product };
      } catch (err) {
        showToast(err.message, 'fa-solid fa-triangle-exclamation');
        return { ok: false, error: err.message };
      }
    },
    [showToast]
  );

  const updateProduct = useCallback(
    async (id, patch) => {
      try {
        const data = await apiFetch(`/api/products/${encodeURIComponent(id)}`, {
          method: 'PATCH',
          body: patch
        });
        setProducts((prev) => prev.map((p) => (p.id === id ? data.product : p)));
        showToast('Producto actualizado correctamente.', 'fa-solid fa-pen-to-square');
        return { ok: true, product: data.product };
      } catch (err) {
        showToast(err.message, 'fa-solid fa-triangle-exclamation');
        return { ok: false, error: err.message };
      }
    },
    [showToast]
  );

  const toggleProductAvailability = useCallback(
    async (id) => {
      const target = products.find((p) => p.id === id);
      if (!target) return;
      const nextAvailable = target.available === false;
      try {
        const data = await apiFetch(`/api/products/${encodeURIComponent(id)}`, {
          method: 'PATCH',
          body: { available: nextAvailable }
        });
        setProducts((prev) => prev.map((p) => (p.id === id ? data.product : p)));
        showToast(
          `${data.product.name}: ${nextAvailable ? 'Disponible en carta' : 'Marcado sin stock'}.`,
          nextAvailable ? 'fa-solid fa-circle-check' : 'fa-solid fa-eye-slash'
        );
      } catch (err) {
        showToast(err.message, 'fa-solid fa-triangle-exclamation');
      }
    },
    [products, showToast]
  );

  const deleteProduct = useCallback(
    async (id) => {
      try {
        await apiFetch(`/api/products/${encodeURIComponent(id)}`, { method: 'DELETE' });
        setProducts((prev) => prev.filter((p) => p.id !== id));
        setFavoriteIds((prev) => prev.filter((favId) => favId !== id));
        showToast('Producto eliminado de la carta.', 'fa-solid fa-trash-can');
      } catch (err) {
        showToast(err.message, 'fa-solid fa-triangle-exclamation');
      }
    },
    [showToast]
  );

  // Checkout -> guarda la orden en Neon
  const createOrderFromCheckout = useCallback(async (orderInput) => {
    const data = await apiFetch('/api/orders', {
      method: 'POST',
      body: orderInput
    });
    return data.order;
  }, []);

  // Admin: búsqueda/filtro de clientes & sellos del Club Ambrosía + configuración de premios
  const fetchAdminCustomers = useCallback(async ({ q = '', filter = 'all' } = {}) => {
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (filter) params.set('filter', filter);
    const data = await apiFetch(`/api/admin/customers?${params.toString()}`);
    return data.customers || [];
  }, []);

  const updateCustomerStamps = useCallback(
    async (userId, action = 'add', note = '') => {
      try {
        const data = await apiFetch(`/api/admin/customers/${encodeURIComponent(userId)}/stamps`, {
          method: 'POST',
          body: { action, note }
        });
        const msg =
          action === 'redeem'
            ? `Premio final canjeado para ${data.customer.name}. Tarjeta reiniciada a 0/8.`
            : action === 'redeem_mid'
              ? `Premio de 4ta compra registrado para ${data.customer.name}.`
              : action === 'remove'
                ? `Se quitó 1 sello a ${data.customer.name} (${data.customer.loyaltyStamps}/8).`
                : `¡Sello acreditado a ${data.customer.name}! (${data.customer.loyaltyStamps}/8)`;
        showToast(msg, 'fa-solid fa-award');
        return { ok: true, customer: data.customer };
      } catch (err) {
        showToast(err.message, 'fa-solid fa-triangle-exclamation');
        return { ok: false, error: err.message };
      }
    },
    [showToast]
  );

  const updateClubSettings = useCallback(
    async (patch) => {
      try {
        const data = await apiFetch('/api/admin/loyalty-settings', {
          method: 'PATCH',
          body: patch
        });
        if (data.settings) {
          setClubSettings(data.settings);
        }
        showToast('Premios del Club Ambrosía actualizados.', 'fa-solid fa-award');
        return { ok: true, settings: data.settings };
      } catch (err) {
        showToast(err.message, 'fa-solid fa-triangle-exclamation');
        return { ok: false, error: err.message };
      }
    },
    [showToast]
  );

  const updateSiteConfig = useCallback(
    async (key, value) => {
      try {
        await apiFetch(`/api/admin/site-config/${encodeURIComponent(key)}`, {
          method: 'PATCH',
          body: { value }
        });
        const propMap = {
          box_builder: 'boxBuilder',
          testimonials: 'testimonials',
          instagram_gallery: 'instagramGallery'
        };
        const targetProp = propMap[key];
        if (targetProp) {
          setSiteConfig((prev) => ({ ...prev, [targetProp]: value }));
        }
        showToast('Cambios guardados y publicados en la tienda.', 'fa-solid fa-check');
        return { ok: true };
      } catch (err) {
        showToast(err.message, 'fa-solid fa-triangle-exclamation');
        return { ok: false, error: err.message };
      }
    },
    [showToast]
  );

  const fetchSecurityLogs = useCallback(async (severity = 'all') => {
    const params = new URLSearchParams();
    if (severity) params.set('severity', severity);
    const data = await apiFetch(`/api/admin/security-logs?${params.toString()}`);
    return data.logs || [];
  }, []);

  const totals = useMemo(() => {
    const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
    return { subtotal, total: subtotal, totalItems };
  }, [cart]);

  const value = {
    cart,
    totals,
    products,
    productsLoaded,
    currentUser,
    authReady,
    authConfig,
    favoriteIds,
    favoriteProducts,
    loyaltyStamps,
    loyaltyEvents,
    clubSettings,
    siteConfig,
    isCartOpen,
    setIsCartOpen,
    isMobileNavOpen,
    setIsMobileNavOpen,
    isCheckoutOpen,
    setIsCheckoutOpen,
    quickViewProduct,
    setQuickViewProduct,
    successOrder,
    setSuccessOrder,
    toasts,
    cartTriggerRef,
    showToast,
    addToCart,
    addCustomItemToCart,
    updateItemQuantity,
    removeFromCart,
    clearCart,
    toggleFavorite,
    refreshProducts,
    refreshClubSettings,
    refreshSiteConfig,
    refreshUserContext,
    registerUser,
    loginUser,
    loginWithGoogle,
    updateProfile,
    logoutUser,
    addProduct,
    updateProduct,
    toggleProductAvailability,
    deleteProduct,
    createOrderFromCheckout,
    fetchAdminCustomers,
    updateCustomerStamps,
    updateClubSettings,
    updateSiteConfig,
    fetchSecurityLogs
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
