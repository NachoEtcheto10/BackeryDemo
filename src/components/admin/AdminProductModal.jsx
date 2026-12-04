import { motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { CATEGORY_OPTIONS } from '../../data/adminSeed.js';
import { DEFAULT_PRODUCT_IMG } from '../../data/catalog.js';
import ImageUploadField from './ImageUploadField.jsx';

export default function AdminProductModal({ isOpen, initialProduct, onClose, onSave }) {
  const [name, setName] = useState('');
  const [category, setCategory] = useState('');
  const [basePrice, setBasePrice] = useState('');
  const [servings, setServings] = useState('');
  const [badge, setBadge] = useState('');
  const [image, setImage] = useState('');
  const [description, setDescription] = useState('');
  const [available, setAvailable] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (initialProduct) {
      setName(initialProduct.name || '');
      setCategory(initialProduct.category || '');
      setBasePrice(initialProduct.basePrice !== undefined ? String(initialProduct.basePrice) : '');
      setServings(initialProduct.servings || '');
      setBadge(initialProduct.badge || '');
      setImage(initialProduct.image || '');
      setDescription(initialProduct.description || '');
      setAvailable(initialProduct.available !== false);
    } else {
      // Todo en blanco al crear un producto nuevo
      setName('');
      setCategory('');
      setBasePrice('');
      setServings('');
      setBadge('');
      setImage('');
      setDescription('');
      setAvailable(true);
    }
  }, [initialProduct, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim() || !category) return;
    setSaving(true);
    const numericPrice = Math.max(0, Number(basePrice) || 0);
    const updatedVariants = initialProduct?.variants?.length
      ? initialProduct.variants.map((v, idx) => (idx === 0 ? { ...v, price: numericPrice } : v))
      : [{ name: servings.trim() || 'Unidad', price: numericPrice }];

    try {
      await onSave({
        name: name.trim(),
        category,
        basePrice: numericPrice,
        servings: servings.trim(),
        badge: badge.trim() || null,
        badgeType: badge.trim() ? initialProduct?.badgeType || 'gold' : 'gold',
        image: image.trim() || DEFAULT_PRODUCT_IMG,
        description: description.trim(),
        allergens: initialProduct?.allergens || '',
        available,
        variants: updatedVariants
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[1200] flex items-center justify-center bg-[#2E160A]/60 p-4 backdrop-blur-sm"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-[#4A2511]/15 bg-white p-5 shadow-2xl sm:p-7"
      >
        <div className="mb-5 flex items-center justify-between border-b border-[#4A2511]/10 pb-3.5">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#B8761F]">
              Catálogo Ambrosía
            </span>
            <h3 className="font-serif text-xl font-bold text-[#3B1E0E]">
              {initialProduct ? 'Editar producto' : 'Agregar nuevo producto'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar modal"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-[#FFF8EC] text-[#4A2511] transition hover:bg-[#FCEBCB]"
          >
            <i className="fa-solid fa-xmark"></i>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-3.5 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-[#5E3219]">
                Nombre del producto *
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Nombre del producto"
                className="w-full rounded-xl border border-[#4A2511]/20 bg-[#FFFDF9] px-3.5 py-2.5 text-sm text-[#3B1E0E] outline-none focus:border-[#B8761F]"
                required
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-[#5E3219]">
                Categoría *
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl border border-[#4A2511]/20 bg-[#FFFDF9] px-3.5 py-2.5 text-sm text-[#3B1E0E] outline-none focus:border-[#B8761F]"
                required
              >
                <option value="" disabled>
                  Elegir categoría...
                </option>
                {CATEGORY_OPTIONS.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-[#5E3219]">
                Precio (ARS) *
              </label>
              <input
                type="number"
                min="0"
                step="50"
                value={basePrice}
                onChange={(e) => setBasePrice(e.target.value)}
                placeholder="0"
                className="w-full rounded-xl border border-[#4A2511]/20 bg-[#FFFDF9] px-3.5 py-2.5 text-sm text-[#3B1E0E] outline-none focus:border-[#B8761F]"
                required
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-[#5E3219]">
                Presentación / Porciones
              </label>
              <input
                type="text"
                value={servings}
                onChange={(e) => setServings(e.target.value)}
                placeholder="Ej: Unidad XL · 120 g"
                className="w-full rounded-xl border border-[#4A2511]/20 bg-[#FFFDF9] px-3.5 py-2.5 text-sm text-[#3B1E0E] outline-none focus:border-[#B8761F]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-[#5E3219]">
                Etiqueta destacada
              </label>
              <input
                type="text"
                value={badge}
                onChange={(e) => setBadge(e.target.value)}
                placeholder="Opcional (ej: Nueva, Más Pedida)"
                className="w-full rounded-xl border border-[#4A2511]/20 bg-[#FFFDF9] px-3.5 py-2.5 text-sm text-[#3B1E0E] outline-none focus:border-[#B8761F]"
              />
            </div>
          </div>

          <ImageUploadField
            label="Foto del producto"
            value={image}
            onChange={setImage}
            helperText="Elegí una foto desde la galería o archivos de tu dispositivo."
          />

          <div>
            <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-[#5E3219]">
              Descripción
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Descripción breve del producto..."
              className="w-full rounded-xl border border-[#4A2511]/20 bg-[#FFFDF9] px-3.5 py-2.5 text-sm text-[#3B1E0E] outline-none focus:border-[#B8761F]"
            />
          </div>

          <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-[#4A2511]/12 bg-[#FFF8EC]/70 px-4 py-3">
            <div>
              <span className="block text-sm font-bold text-[#3B1E0E]">Disponible en la Carta</span>
              <span className="text-xs text-[#76553C]">
                Si lo desactivás, los clientes verán el producto como Sin Stock.
              </span>
            </div>
            <input
              type="checkbox"
              checked={available}
              onChange={(e) => setAvailable(e.target.checked)}
              className="h-5 w-5 accent-[#4A2511]"
            />
          </label>

          <div className="flex flex-wrap justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full border border-[#4A2511]/20 bg-white px-5 py-2.5 text-xs font-bold text-[#4A2511] transition hover:bg-[#FFF8EC]"
            >
              Cancelar
            </button>
            <button type="submit" disabled={saving} className="btn btn-primary btn-sm px-6 disabled:opacity-60">
              <i className="fa-solid fa-check"></i>{' '}
              {saving ? 'Guardando...' : initialProduct ? 'Guardar cambios' : 'Crear producto'}
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}
