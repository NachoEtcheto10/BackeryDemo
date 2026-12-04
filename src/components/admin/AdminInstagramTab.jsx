import { useEffect, useState } from 'react';
import { useStore } from '../../context/StoreContext.jsx';
import ImageUploadField from './ImageUploadField.jsx';

export default function AdminInstagramTab() {
  const { siteConfig, updateSiteConfig } = useStore();
  const [photos, setPhotos] = useState([]);
  const [saving, setSaving] = useState(false);

  const [newImage, setNewImage] = useState('');
  const [newAlt, setNewAlt] = useState('');

  useEffect(() => {
    setPhotos(Array.isArray(siteConfig.instagramGallery) ? siteConfig.instagramGallery : []);
  }, [siteConfig.instagramGallery]);

  const persist = async (nextPhotos) => {
    setPhotos(nextPhotos);
    setSaving(true);
    await updateSiteConfig('instagram_gallery', nextPhotos);
    setSaving(false);
  };

  const handleAddPhoto = async (e) => {
    e.preventDefault();
    if (!newImage) return;
    const next = [
      ...photos,
      {
        id: `ig-${Date.now().toString(36)}`,
        image: newImage,
        alt: newAlt.trim() || 'Ambrosía Bakery'
      }
    ];
    setNewImage('');
    setNewAlt('');
    await persist(next);
  };

  const movePhoto = (index, delta) => {
    const target = index + delta;
    if (target < 0 || target >= photos.length) return;
    const next = [...photos];
    [next[index], next[target]] = [next[target], next[index]];
    persist(next);
  };

  const updateAlt = (id, alt) => {
    setPhotos((prev) => prev.map((p) => (p.id === id ? { ...p, alt } : p)));
  };

  const saveAllEdits = () => persist(photos);

  const removePhoto = (id) => {
    const next = photos.filter((p) => p.id !== id);
    persist(next);
  };

  return (
    <div className="space-y-5">
      {/* Subir nueva foto a la galería IG */}
      <form
        onSubmit={handleAddPhoto}
        className="rounded-3xl border border-[#B8761F]/25 bg-white p-5 shadow-sm sm:p-6"
      >
        <div className="mb-4 flex items-center justify-between gap-2">
          <div>
            <h2 className="font-serif text-lg font-bold text-[#3B1E0E]">Galería de Instagram</h2>
            <p className="text-xs text-[#76553C]">
              Subí fotos desde tu celular o compu, editá los epígrafes o elegí el orden del carrusel.
            </p>
          </div>
          {saving && <span className="text-xs font-semibold text-[#B8761F]">Guardando...</span>}
        </div>

        <div className="space-y-3">
          <ImageUploadField
            label="Nueva foto para el carrusel"
            value={newImage}
            onChange={setNewImage}
            helperText="Se recomienda foto vertical o cuadrada de tus productos."
          />

          <div className="flex flex-col gap-2.5 sm:flex-row">
            <input
              type="text"
              value={newAlt}
              onChange={(e) => setNewAlt(e.target.value)}
              placeholder="Texto / descripción corta debajo de la foto..."
              className="flex-1 rounded-full border border-[#4A2511]/20 bg-[#FFFDF9] px-4 py-2 text-sm text-[#3B1E0E] outline-none focus:border-[#B8761F]"
            />
            <button
              type="submit"
              disabled={!newImage || saving}
              className="btn btn-primary btn-sm disabled:opacity-50"
            >
              <i className="fa-solid fa-plus"></i> Agregar a la galería
            </button>
          </div>
        </div>
      </form>

      {/* Fotos actuales */}
      <div className="overflow-hidden rounded-3xl border border-[#4A2511]/12 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-[#4A2511]/10 bg-[#FFFDF9] px-5 py-3">
          <span className="text-xs font-bold text-[#5E3219]">{photos.length} foto(s) en el carrusel</span>
          <button
            type="button"
            disabled={saving}
            onClick={saveAllEdits}
            className="rounded-full bg-[#4A2511] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#2E160A]"
          >
            <i className="fa-solid fa-floppy-disk mr-1"></i> Guardar textos
          </button>
        </div>

        <ul className="divide-y divide-[#4A2511]/10">
          {photos.map((photo, idx) => (
            <li key={photo.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:px-5">
              <img
                src={photo.image}
                alt={photo.alt}
                className="h-16 w-16 shrink-0 rounded-xl border border-[#4A2511]/12 object-cover"
              />
              <div className="min-w-0 flex-1">
                <input
                  type="text"
                  value={photo.alt}
                  onChange={(e) => updateAlt(photo.id, e.target.value)}
                  className="w-full rounded-xl border border-[#4A2511]/15 bg-[#FFFDF9] px-3 py-2 text-xs text-[#3B1E0E] outline-none focus:border-[#B8761F] sm:text-sm"
                />
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => movePhoto(idx, -1)}
                  aria-label="Subir posición"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#4A2511]/15 bg-white text-xs text-[#4A2511] hover:bg-[#FFF8EC] disabled:opacity-35"
                >
                  <i className="fa-solid fa-arrow-up"></i>
                </button>
                <button
                  type="button"
                  disabled={idx === photos.length - 1}
                  onClick={() => movePhoto(idx, 1)}
                  aria-label="Bajar posición"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#4A2511]/15 bg-white text-xs text-[#4A2511] hover:bg-[#FFF8EC] disabled:opacity-35"
                >
                  <i className="fa-solid fa-arrow-down"></i>
                </button>
                <button
                  type="button"
                  onClick={() => removePhoto(photo.id)}
                  aria-label="Eliminar foto"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rose-200 bg-white text-xs text-rose-700 hover:bg-rose-50"
                >
                  <i className="fa-solid fa-trash-can"></i>
                </button>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
