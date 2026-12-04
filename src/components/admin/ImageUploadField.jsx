import { useRef, useState } from 'react';

function compressImageFile(file, maxDimension = 1000, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          if (width >= height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => reject(new Error('No se pudo procesar la imagen seleccionada.'));
      img.src = reader.result;
    };
    reader.onerror = () => reject(new Error('No se pudo leer el archivo seleccionado.'));
    reader.readAsDataURL(file);
  });
}

export default function ImageUploadField({
  value = '',
  onChange,
  label = 'Foto',
  optional = false,
  helperText = 'Seleccioná una imagen desde tu celular o computadora.',
  compact = false
}) {
  const inputRef = useRef(null);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Elegí un archivo de imagen válido (JPG, PNG, WebP).');
      return;
    }
    setError('');
    setProcessing(true);
    try {
      const dataUrl = await compressImageFile(file);
      onChange(dataUrl);
    } catch (err) {
      setError(err.message || 'No se pudo cargar la imagen.');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div>
      {label && (
        <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-[#5E3219]">
          {label} {optional ? <span className="font-normal normal-case text-[#A08467]">(opcional)</span> : null}
        </label>
      )}

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
      />

      <div
        className={`flex flex-wrap items-center gap-3 rounded-2xl border border-dashed border-[#4A2511]/25 bg-[#FFFDF9] ${
          compact ? 'p-3' : 'p-3.5'
        }`}
      >
        {value ? (
          <img
            src={value}
            alt="Vista previa"
            className={`${compact ? 'h-14 w-14' : 'h-20 w-20'} shrink-0 rounded-xl border border-[#4A2511]/15 object-cover`}
          />
        ) : (
          <div
            className={`${
              compact ? 'h-14 w-14' : 'h-20 w-20'
            } flex shrink-0 items-center justify-center rounded-xl border border-[#4A2511]/12 bg-[#FFF8EC] text-[#B8761F]`}
          >
            <i className="fa-regular fa-image text-xl"></i>
          </div>
        )}

        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={processing}
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#4A2511] px-3.5 py-1.5 text-xs font-bold text-[#FFF8EC] transition hover:bg-[#2E160A] disabled:opacity-60"
            >
              <i className="fa-solid fa-upload"></i>
              {processing ? 'Procesando...' : value ? 'Cambiar foto' : 'Elegir foto del dispositivo'}
            </button>

            {value && (
              <button
                type="button"
                onClick={() => onChange('')}
                className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-50"
              >
                <i className="fa-solid fa-trash-can"></i> Quitar
              </button>
            )}
          </div>
          <p className="text-[11px] text-[#76553C]">{helperText}</p>
          {error && <p className="text-[11px] font-semibold text-rose-700">{error}</p>}
        </div>
      </div>
    </div>
  );
}
