export const DEFAULT_BOX_BUILDER = {
  sizes: [
    {
      id: 'box4',
      name: 'Box x4 Cookies',
      shortLabel: 'x4',
      units: 4,
      maxFlavors: 2,
      ringClass: 'ring-16',
      badge: '',
      clasicasPrice: 11000,
      rellenasPrice: 13500
    },
    {
      id: 'box6',
      name: 'Box x6 Cookies',
      shortLabel: 'x6',
      units: 6,
      maxFlavors: 3,
      ringClass: 'ring-22',
      badge: 'Más Elegida',
      clasicasPrice: 15500,
      rellenasPrice: 19500
    },
    {
      id: 'box12',
      name: 'Box x12 Cookies',
      shortLabel: 'x12',
      units: 12,
      maxFlavors: 4,
      ringClass: 'ring-26',
      badge: '',
      clasicasPrice: 29000,
      rellenasPrice: 37000
    }
  ],
  extras: [
    {
      id: 'extra-none',
      value: 'Sin extra',
      label: 'Solo cookies',
      desc: 'Sin agregados',
      icon: 'fa-solid fa-cookie-bite',
      price: 0
    },
    {
      id: 'extra-chipa',
      value: 'Chipá 1/4 kg',
      label: '+ Chipá',
      desc: '1/4 kg · +$4.800',
      icon: 'fa-solid fa-cheese',
      price: 4800
    },
    {
      id: 'extra-scones',
      value: 'Scones x6',
      label: '+ Scones',
      desc: 'x6 de queso · +$3.800',
      icon: 'fa-solid fa-bread-slice',
      price: 3800
    }
  ],
  flavors: [
    { id: 'flav-chips', name: 'Chips de chocolate', icon: 'fa-solid fa-cookie' },
    { id: 'flav-triple', name: 'Triple chocolate', icon: 'fa-solid fa-layer-group' },
    { id: 'flav-redvelvet', name: 'Red velvet', icon: 'fa-solid fa-heart' },
    { id: 'flav-ddl', name: 'Dulce de leche', icon: 'fa-solid fa-spoon' },
    { id: 'flav-nutella', name: 'Nutella', icon: 'fa-solid fa-droplet' },
    { id: 'flav-oreo', name: 'Oreo', icon: 'fa-solid fa-circle-half-stroke' },
    { id: 'flav-pistacho', name: 'Pistacho', icon: 'fa-solid fa-seedling' },
    { id: 'flav-blanco', name: 'Chocolate blanco', icon: 'fa-regular fa-snowflake' },
    { id: 'flav-limon', name: 'Limón', icon: 'fa-solid fa-lemon' }
  ]
};

export const DEFAULT_TESTIMONIALS = [
  {
    id: 'test-1',
    initials: 'MF',
    name: 'Milagros F.',
    meta: 'Cookies rellenas · Pedido WhatsApp',
    text: '«Las cookies rellenas de Nutella son una locura, las calentás unos segundos y se derriten. Ya no puedo pasar una semana sin pedir.»',
    rating: 5,
    highlight: false,
    visible: true
  },
  {
    id: 'test-2',
    initials: 'JP',
    name: 'Julieta P.',
    meta: 'Box Desayuno · Regalo de cumpleaños',
    text: '«Le mandé la box de desayuno a mi mamá para su cumple y quedó encantada. Llegó súper linda, con la tarjeta y todo fresquito. ¡Gracias Ambrosía!»',
    rating: 5,
    highlight: true,
    visible: true
  },
  {
    id: 'test-3',
    initials: 'NR',
    name: 'Nicolás R.',
    meta: 'Chipá & Cookies · Retiro en el local',
    text: '«El chipá es el mejor de Concepción, no exagero. Ideal para el mate de la tarde. Y las cookies clásicas, un must.»',
    rating: 5,
    highlight: false,
    visible: true
  }
];

export const DEFAULT_INSTAGRAM_GALLERY = [
  {
    id: 'ig-1',
    image: '/assets/images/real_mostrador.png',
    alt: 'Mostrador de cookies artesanales en Ambrosía Bakery'
  },
  {
    id: 'ig-2',
    image: '/assets/images/real_cookies_kinder.png',
    alt: 'Cookies con Kinder recién salidas del horno en Ambrosía'
  },
  {
    id: 'ig-3',
    image: '/assets/images/real_cookie_limon.png',
    alt: 'Cookie artesanal con crema de limón Ambrosía'
  },
  {
    id: 'ig-4',
    image: '/assets/images/real_boxes_local.png',
    alt: 'Cajas de cookies y bocados artesanales listas en el local'
  },
  {
    id: 'ig-5',
    image: '/assets/images/real_box_x6.png',
    alt: 'Box x6 cookies surtidas de red velvet, arándanos y limón'
  },
  {
    id: 'ig-6',
    image: '/assets/images/real_cookie_frutos.png',
    alt: 'Cookie artesanal con frutos rojos y chocolate en Ambrosía'
  }
];

export const DEFAULT_SITE_CONFIG = {
  boxBuilder: DEFAULT_BOX_BUILDER,
  testimonials: DEFAULT_TESTIMONIALS,
  instagramGallery: DEFAULT_INSTAGRAM_GALLERY
};
