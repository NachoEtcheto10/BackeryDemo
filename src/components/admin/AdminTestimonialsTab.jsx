import { useEffect, useState } from 'react';
import { useStore } from '../../context/StoreContext.jsx';

function buildInitials(name = '') {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() || '')
      .join('') || 'AB'
  );
}

export default function AdminTestimonialsTab() {
  const { siteConfig, updateSiteConfig } = useStore();
  const [items, setItems] = useState([]);
  const [saving, setSaving] = useState(false);

  const [newName, setNewName] = useState('');
  const [newMeta, setNewMeta] = useState('');
  const [newText, setNewText] = useState('');
  const [newRating, setNewRating] = useState(5);

  useEffect(() => {
    setItems(Array.isArray(siteConfig.testimonials) ? siteConfig.testimonials : []);
  }, [siteConfig.testimonials]);

  const persist = async (nextItems) => {
    setItems(nextItems);
    setSaving(true);
    await updateSiteConfig('testimonials', nextItems);
    setSaving(false);
  };

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!newName.trim() || !newText.trim()) return;
    const cleanText = newText.trim();
    const formattedText = cleanText.startsWith('«') ? cleanText : `«${cleanText}»`;
    const next = [
      {
        id: `test-${Date.now().toString(36)}`,
        name: newName.trim(),
        initials: buildInitials(newName),
        meta: newMeta.trim() || 'Cliente Ambrosía',
        text: formattedText,
        rating: Number(newRating) || 5,
        highlight: false,
        visible: true
      },
      ...items
    ];
    setNewName('');
    setNewMeta('');
    setNewText('');
    setNewRating(5);
    await persist(next);
  };

  const toggleVisible = (id) => {
    const next = items.map((it) => (it.id === id ? { ...it, visible: it.visible === false } : it));
    persist(next);
  };

  const toggleHighlight = (id) => {
    const next = items.map((it) => (it.id === id ? { ...it, highlight: !it.highlight } : it));
    persist(next);
  };

  const removeItem = (id) => {
    const next = items.filter((it) => it.id !== id);
    persist(next);
  };

  return (
    <div className="space-y-5">
      {/* Agregar reseña */}
      <form
        onSubmit={handleAdd}
        className="rounded-3xl border border-[#B8761F]/25 bg-white p-5 shadow-sm sm:p-6"
      >
        <div className="mb-4 flex items-center justify-between gap-2">
          <div>
            <h2 className="font-serif text-lg font-bold text-[#3B1E0E]">Reseñas de Clientes</h2>
            <p className="text-xs text-[#76553C]">
              Agregá nuevas reseñas y elegí cuáles mostrar o destacar en la página principal.
            </p>
          </div>
          {saving && <span className="text-xs font-semibold text-[#B8761F]">Guardando...</span>}
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-bold uppercase text-[#5E3219]">Nombre *</label>
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Ej: Sofía G."
              className="w-full rounded-xl border border-[#4A2511]/20 bg-[#FFFDF9] px-3 py-2 text-sm text-[#3B1E0E]"
              required
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold uppercase text-[#5E3219]">Producto / Canal</label>
            <input
              type="text"
              value={newMeta}
              onChange={(e) => setNewMeta(e.target.value)}
              placeholder="Ej: Cookies rellenas · WhatsApp"
              className="w-full rounded-xl border border-[#4A2511]/20 bg-[#FFFDF9] px-3 py-2 text-sm text-[#3B1E0E]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold uppercase text-[#5E3219]">Estrellas</label>
            <select
              value={newRating}
              onChange={(e) => setNewRating(Number(e.target.value))}
              className="w-full rounded-xl border border-[#4A2511]/20 bg-[#FFFDF9] px-3 py-2 text-sm text-[#3B1E0E]"
            >
              {[5, 4, 3].map((r) => (
                <option key={r} value={r}>
                  {r} estrellas
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-3">
            <label className="mb-1 block text-xs font-bold uppercase text-[#5E3219]">Comentario *</label>
            <textarea
              rows={2}
              value={newText}
              onChange={(e) => setNewText(e.target.value)}
              placeholder="Escribí el mensaje de la reseña..."
              className="w-full rounded-xl border border-[#4A2511]/20 bg-[#FFFDF9] px-3 py-2 text-sm text-[#3B1E0E]"
              required
            />
          </div>
        </div>

        <div className="mt-3 flex justify-end">
          <button type="submit" disabled={saving} className="btn btn-primary btn-sm">
            <i className="fa-solid fa-plus"></i> Agregar reseña
          </button>
        </div>
      </form>

      {/* Lista de reseñas */}
      <div className="overflow-hidden rounded-3xl border border-[#4A2511]/12 bg-white shadow-sm">
        <ul className="divide-y divide-[#4A2511]/10">
          {items.map((item) => {
            const isVisible = item.visible !== false;
            return (
              <li
                key={item.id}
                className={`flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center sm:px-5 ${
                  !isVisible ? 'bg-stone-50 opacity-65' : ''
                }`}
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-serif text-base font-bold text-[#3B1E0E]">{item.name}</span>
                    <span className="text-xs text-[#76553C]">· {item.meta}</span>
                    <span className="text-xs text-amber-500">
                      {'★'.repeat(Math.max(1, Math.min(5, Number(item.rating) || 5)))}
                    </span>
                  </div>
                  <p className="text-xs text-[#5E3219] sm:text-sm">{item.text}</p>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => toggleVisible(item.id)}
                    className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                      isVisible
                        ? 'bg-emerald-100 text-emerald-900 hover:bg-emerald-200'
                        : 'bg-stone-200 text-stone-700 hover:bg-stone-300'
                    }`}
                  >
                    {isVisible ? 'Visible en Home' : 'Oculta'}
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleHighlight(item.id)}
                    className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                      item.highlight
                        ? 'bg-amber-100 text-amber-900'
                        : 'border border-[#4A2511]/15 bg-white text-[#76553C]'
                    }`}
                    title="Resaltar esta reseña"
                  >
                    <i className="fa-solid fa-star mr-1"></i>
                    {item.highlight ? 'Destacada' : 'Destacar'}
                  </button>
                  <button
                    type="button"
                    onClick={() => removeItem(item.id)}
                    aria-label={`Borrar reseña de ${item.name}`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rose-200 bg-white text-xs text-rose-700 hover:bg-rose-50"
                  >
                    <i className="fa-solid fa-trash-can"></i>
                  </button>
                </div>
              </li>
            );
          })}
          {items.length === 0 && (
            <li className="p-8 text-center text-sm text-[#76553C]">No hay reseñas cargadas todavía.</li>
          )}
        </ul>
      </div>
    </div>
  );
}
