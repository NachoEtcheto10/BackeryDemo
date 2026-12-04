import { useEffect, useState } from 'react';
import { useStore } from '../../context/StoreContext.jsx';

const FLAVOR_ICONS = [
  { label: 'Cookie', value: 'fa-solid fa-cookie' },
  { label: 'Chocolate', value: 'fa-solid fa-layer-group' },
  { label: 'Corazón', value: 'fa-solid fa-heart' },
  { label: 'Cuchara / DDL', value: 'fa-solid fa-spoon' },
  { label: 'Gota / Nutella', value: 'fa-solid fa-droplet' },
  { label: 'Oreo', value: 'fa-solid fa-circle-half-stroke' },
  { label: 'Pistacho / Hoja', value: 'fa-solid fa-seedling' },
  { label: 'Choc. Blanco', value: 'fa-regular fa-snowflake' },
  { label: 'Limón', value: 'fa-solid fa-lemon' },
  { label: 'Estrella', value: 'fa-solid fa-star' }
];

const EXTRA_ICONS = [
  { label: 'Solo cookies', value: 'fa-solid fa-cookie-bite' },
  { label: 'Queso / Chipá', value: 'fa-solid fa-cheese' },
  { label: 'Scones / Pan', value: 'fa-solid fa-bread-slice' },
  { label: 'Café / Bebida', value: 'fa-solid fa-mug-hot' },
  { label: 'Regalo', value: 'fa-solid fa-gift' }
];

export default function AdminBoxBuilderTab() {
  const { siteConfig, updateSiteConfig } = useStore();
  const [sizes, setSizes] = useState([]);
  const [extras, setExtras] = useState([]);
  const [flavors, setFlavors] = useState([]);
  const [saving, setSaving] = useState(false);

  // Inputs rápidos para añadir
  const [newFlavorName, setNewFlavorName] = useState('');
  const [newFlavorIcon, setNewFlavorIcon] = useState(FLAVOR_ICONS[0].value);

  useEffect(() => {
    const cfg = siteConfig.boxBuilder || {};
    setSizes(Array.isArray(cfg.sizes) ? cfg.sizes : []);
    setExtras(Array.isArray(cfg.extras) ? cfg.extras : []);
    setFlavors(Array.isArray(cfg.flavors) ? cfg.flavors : []);
  }, [siteConfig.boxBuilder]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    await updateSiteConfig('box_builder', {
      sizes: sizes.map((s) => ({
        ...s,
        units: Math.max(1, Number(s.units) || 1),
        maxFlavors: Math.max(1, Number(s.maxFlavors) || 1),
        clasicasPrice: Math.max(0, Number(s.clasicasPrice) || 0),
        rellenasPrice: Math.max(0, Number(s.rellenasPrice) || 0)
      })),
      extras: extras.map((ex) => ({
        ...ex,
        price: Math.max(0, Number(ex.price) || 0)
      })),
      flavors: flavors.filter((f) => f.name.trim())
    });
    setSaving(false);
  };

  const addSize = () => {
    const id = `box-${Date.now().toString(36)}`;
    setSizes((prev) => [
      ...prev,
      {
        id,
        name: 'Nueva Box',
        shortLabel: 'x8',
        units: 8,
        maxFlavors: 3,
        ringClass: 'ring-22',
        badge: '',
        clasicasPrice: 0,
        rellenasPrice: 0
      }
    ]);
  };

  const updateSize = (id, field, val) => {
    setSizes((prev) => prev.map((s) => (s.id === id ? { ...s, [field]: val } : s)));
  };

  const removeSize = (id) => {
    setSizes((prev) => prev.filter((s) => s.id !== id));
  };

  const addExtra = () => {
    const id = `extra-${Date.now().toString(36)}`;
    setExtras((prev) => [
      ...prev,
      {
        id,
        value: 'Nuevo extra',
        label: '+ Extra',
        desc: 'Descripción corta',
        icon: EXTRA_ICONS[1].value,
        price: 0
      }
    ]);
  };

  const updateExtra = (id, field, val) => {
    setExtras((prev) => prev.map((ex) => (ex.id === id ? { ...ex, [field]: val } : ex)));
  };

  const removeExtra = (id) => {
    setExtras((prev) => prev.filter((ex) => ex.id !== id));
  };

  const addFlavor = () => {
    const clean = newFlavorName.trim();
    if (!clean) return;
    setFlavors((prev) => [...prev, { id: `flav-${Date.now().toString(36)}`, name: clean, icon: newFlavorIcon }]);
    setNewFlavorName('');
  };

  const removeFlavor = (id) => {
    setFlavors((prev) => prev.filter((f) => f.id !== id));
  };

  return (
    <form onSubmit={handleSave} className="space-y-5">
      {/* Barra superior guardar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-[#B8761F]/25 bg-white p-4 shadow-sm sm:p-5">
        <div>
          <h2 className="font-serif text-lg font-bold text-[#3B1E0E]">Configuración de "Armá tu Box"</h2>
          <p className="text-xs text-[#76553C]">
            Editá los tamaños, precios, extras y sabores disponibles en el armador de la web.
          </p>
        </div>
        <button type="submit" disabled={saving} className="btn btn-primary btn-sm disabled:opacity-60">
          <i className="fa-solid fa-floppy-disk"></i> {saving ? 'Guardando...' : 'Guardar Armá tu Box'}
        </button>
      </div>

      {/* 1. Tamaños de Box */}
      <div className="rounded-3xl border border-[#4A2511]/12 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center justify-between gap-2">
          <h3 className="font-serif text-base font-bold text-[#3B1E0E]">1. Tamaños y Precios de Box</h3>
          <button
            type="button"
            onClick={addSize}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF8EC] px-3 py-1.5 text-xs font-bold text-[#4A2511] hover:bg-[#FCEBCB]"
          >
            <i className="fa-solid fa-plus"></i> Agregar tamaño
          </button>
        </div>

        <div className="space-y-3">
          {sizes.map((s) => (
            <div
              key={s.id}
              className="grid gap-2.5 rounded-2xl border border-[#4A2511]/12 bg-[#FFFDF9] p-3.5 sm:grid-cols-6"
            >
              <div className="sm:col-span-2">
                <label className="mb-1 block text-[10px] font-bold uppercase text-[#76553C]">Nombre</label>
                <input
                  type="text"
                  value={s.name}
                  onChange={(e) => updateSize(s.id, 'name', e.target.value)}
                  className="w-full rounded-lg border border-[#4A2511]/20 bg-white px-2.5 py-1.5 text-xs text-[#3B1E0E]"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-[10px] font-bold uppercase text-[#76553C]">Etiqueta</label>
                <input
                  type="text"
                  value={s.shortLabel}
                  onChange={(e) => updateSize(s.id, 'shortLabel', e.target.value)}
                  placeholder="x6"
                  className="w-full rounded-lg border border-[#4A2511]/20 bg-white px-2.5 py-1.5 text-xs text-[#3B1E0E]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[10px] font-bold uppercase text-[#76553C]">Unidades</label>
                <input
                  type="number"
                  min="1"
                  value={s.units}
                  onChange={(e) => updateSize(s.id, 'units', e.target.value)}
                  className="w-full rounded-lg border border-[#4A2511]/20 bg-white px-2.5 py-1.5 text-xs text-[#3B1E0E]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[10px] font-bold uppercase text-[#76553C]">Máx. sabores</label>
                <input
                  type="number"
                  min="1"
                  value={s.maxFlavors}
                  onChange={(e) => updateSize(s.id, 'maxFlavors', e.target.value)}
                  className="w-full rounded-lg border border-[#4A2511]/20 bg-white px-2.5 py-1.5 text-xs text-[#3B1E0E]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[10px] font-bold uppercase text-[#76553C]">Badge (opc.)</label>
                <input
                  type="text"
                  value={s.badge || ''}
                  onChange={(e) => updateSize(s.id, 'badge', e.target.value)}
                  placeholder="Más Elegida"
                  className="w-full rounded-lg border border-[#4A2511]/20 bg-white px-2.5 py-1.5 text-xs text-[#3B1E0E]"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-[10px] font-bold uppercase text-[#76553C]">
                  Precio Clásicas (ARS)
                </label>
                <input
                  type="number"
                  min="0"
                  step="100"
                  value={s.clasicasPrice}
                  onChange={(e) => updateSize(s.id, 'clasicasPrice', e.target.value)}
                  className="w-full rounded-lg border border-[#4A2511]/20 bg-white px-2.5 py-1.5 text-xs text-[#3B1E0E]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-[10px] font-bold uppercase text-[#76553C]">
                  Precio Rellenas (ARS)
                </label>
                <input
                  type="number"
                  min="0"
                  step="100"
                  value={s.rellenasPrice}
                  onChange={(e) => updateSize(s.id, 'rellenasPrice', e.target.value)}
                  className="w-full rounded-lg border border-[#4A2511]/20 bg-white px-2.5 py-1.5 text-xs text-[#3B1E0E]"
                />
              </div>
              <div className="flex items-end justify-end sm:col-span-2">
                <button
                  type="button"
                  disabled={sizes.length <= 1}
                  onClick={() => removeSize(s.id)}
                  className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-40"
                >
                  <i className="fa-solid fa-trash-can"></i> Borrar
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 2. Extras / Agregados */}
      <div className="rounded-3xl border border-[#4A2511]/12 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center justify-between gap-2">
          <h3 className="font-serif text-base font-bold text-[#3B1E0E]">2. Extras / Agregados (Paso 2)</h3>
          <button
            type="button"
            onClick={addExtra}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF8EC] px-3 py-1.5 text-xs font-bold text-[#4A2511] hover:bg-[#FCEBCB]"
          >
            <i className="fa-solid fa-plus"></i> Agregar extra
          </button>
        </div>

        <div className="space-y-2.5">
          {extras.map((ex) => (
            <div
              key={ex.id}
              className="grid gap-2.5 rounded-2xl border border-[#4A2511]/12 bg-[#FFFDF9] p-3 sm:grid-cols-12"
            >
              <div className="sm:col-span-3">
                <label className="mb-1 block text-[10px] font-bold uppercase text-[#76553C]">Título botón</label>
                <input
                  type="text"
                  value={ex.label}
                  onChange={(e) => {
                    updateExtra(ex.id, 'label', e.target.value);
                    updateExtra(ex.id, 'value', e.target.value);
                  }}
                  className="w-full rounded-lg border border-[#4A2511]/20 bg-white px-2.5 py-1.5 text-xs text-[#3B1E0E]"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="mb-1 block text-[10px] font-bold uppercase text-[#76553C]">Subtítulo</label>
                <input
                  type="text"
                  value={ex.desc}
                  onChange={(e) => updateExtra(ex.id, 'desc', e.target.value)}
                  className="w-full rounded-lg border border-[#4A2511]/20 bg-white px-2.5 py-1.5 text-xs text-[#3B1E0E]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-[10px] font-bold uppercase text-[#76553C]">Precio (ARS)</label>
                <input
                  type="number"
                  min="0"
                  step="100"
                  value={ex.price}
                  onChange={(e) => updateExtra(ex.id, 'price', e.target.value)}
                  className="w-full rounded-lg border border-[#4A2511]/20 bg-white px-2.5 py-1.5 text-xs text-[#3B1E0E]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-[10px] font-bold uppercase text-[#76553C]">Ícono</label>
                <select
                  value={ex.icon}
                  onChange={(e) => updateExtra(ex.id, 'icon', e.target.value)}
                  className="w-full rounded-lg border border-[#4A2511]/20 bg-white px-2 py-1.5 text-xs text-[#3B1E0E]"
                >
                  {EXTRA_ICONS.map((ic) => (
                    <option key={ic.value} value={ic.value}>
                      {ic.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-end justify-end sm:col-span-2">
                <button
                  type="button"
                  disabled={extras.length <= 1}
                  onClick={() => removeExtra(ex.id)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rose-200 bg-white text-xs text-rose-700 hover:bg-rose-50 disabled:opacity-40"
                >
                  <i className="fa-solid fa-trash-can"></i>
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 3. Sabores */}
      <div className="rounded-3xl border border-[#4A2511]/12 bg-white p-5 shadow-sm">
        <h3 className="mb-3 font-serif text-base font-bold text-[#3B1E0E]">3. Sabores de Cookies (Paso 3)</h3>

        <div className="mb-4 flex flex-wrap gap-2">
          <input
            type="text"
            value={newFlavorName}
            onChange={(e) => setNewFlavorName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addFlavor();
              }
            }}
            placeholder="Agregar sabor nuevo (ej: Kinder, Frambuesa)..."
            className="flex-1 rounded-full border border-[#4A2511]/20 bg-[#FFFDF9] px-4 py-2 text-xs text-[#3B1E0E] outline-none focus:border-[#B8761F]"
          />
          <select
            value={newFlavorIcon}
            onChange={(e) => setNewFlavorIcon(e.target.value)}
            className="rounded-full border border-[#4A2511]/20 bg-[#FFFDF9] px-3 py-2 text-xs text-[#3B1E0E]"
          >
            {FLAVOR_ICONS.map((ic) => (
              <option key={ic.value} value={ic.value}>
                {ic.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={addFlavor}
            className="rounded-full bg-[#4A2511] px-4 py-2 text-xs font-bold text-white hover:bg-[#2E160A]"
          >
            <i className="fa-solid fa-plus mr-1"></i> Sumar sabor
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {flavors.map((flav) => (
            <div
              key={flav.id}
              className="inline-flex items-center gap-2 rounded-full border border-[#4A2511]/15 bg-[#FFF8EC] px-3.5 py-1.5 text-xs font-semibold text-[#3B1E0E]"
            >
              <i className={`${flav.icon} text-[#B8761F]`}></i>
              <span>{flav.name}</span>
              <button
                type="button"
                onClick={() => removeFlavor(flav.id)}
                aria-label={`Quitar ${flav.name}`}
                className="ml-1 text-rose-700 hover:text-rose-900"
              >
                <i className="fa-solid fa-xmark"></i>
              </button>
            </div>
          ))}
        </div>
      </div>
    </form>
  );
}
