import { useEffect, useRef, useState } from 'react';
import { useStore } from '../context/StoreContext.jsx';
import { CATEGORY_LABELS, formatCurrency } from '../data/catalog.js';

export default function QuickViewModal() {
  const { quickViewProduct, setQuickViewProduct, addToCart, favoriteIds, toggleFavorite } = useStore();
  const [variantIndex, setVariantIndex] = useState(0);
  const imgRef = useRef(null);

  useEffect(() => {
    setVariantIndex(0);
  }, [quickViewProduct]);

  if (!quickViewProduct) {
    return <div className="modal-overlay" aria-hidden="true" />;
  }

  const variants = quickViewProduct.variants || [{ name: 'Estándar', price: quickViewProduct.basePrice }];
  const selectedVariant = variants[variantIndex] || variants[0];

  const handleAdd = () => {
    const added = addToCart(quickViewProduct.id, variantIndex, 1, imgRef.current, quickViewProduct.image);
    if (added) setQuickViewProduct(null);
  };

  return (
    <div
      className="modal-overlay open"
      aria-hidden="false"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) setQuickViewProduct(null);
      }}
    >
      <div className="modal-dialog quick-view-dialog">
        <button
          type="button"
          className="modal-close-btn"
          aria-label="Cerrar ventana"
          onClick={() => setQuickViewProduct(null)}
        >
          <i className="fa-solid fa-xmark"></i>
        </button>

        <div className="quick-view-content">
          <div className="quick-view-grid">
            <div>
              <img
                ref={imgRef}
                src={quickViewProduct.image}
                alt={quickViewProduct.name}
                className="qv-image"
              />
            </div>

            <div className="qv-details">
              <span className="qv-category">
                {CATEGORY_LABELS[quickViewProduct.category] || quickViewProduct.category} · {quickViewProduct.servings}
              </span>
              <h3 className="qv-title">{quickViewProduct.name}</h3>
              <div className="qv-price">{formatCurrency(selectedVariant.price)}</div>
              <p className="qv-desc">{quickViewProduct.description}</p>

              <div className="qv-allergens">
                <strong>
                  <i className="fa-solid fa-wheat-awn-circle-exclamation"></i> Información de alérgenos:
                </strong>
                <p>{quickViewProduct.allergens}</p>
              </div>

              {variants.length > 1 && (
                <>
                  <div className="qv-variants-label">Elegí la presentación:</div>
                  <div className="qv-variants-options">
                    {variants.map((v, idx) => (
                      <button
                        key={v.name}
                        type="button"
                        className={`qv-variant-pill ${idx === variantIndex ? 'active' : ''}`}
                        onClick={() => setVariantIndex(idx)}
                      >
                        {v.name}
                      </button>
                    ))}
                  </div>
                </>
              )}

              <div style={{ marginTop: 'auto', paddingTop: '1rem' }} className="flex gap-2.5">
                {quickViewProduct.available !== false ? (
                  <button type="button" className="btn btn-primary flex-1 justify-center" onClick={handleAdd}>
                    <i className="fa-solid fa-basket-shopping"></i> Agregar a la Canasta
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn btn-secondary flex-1 justify-center"
                    disabled
                    style={{ opacity: 0.65, cursor: 'not-allowed' }}
                  >
                    <i className="fa-solid fa-ban"></i> Sin Stock Disponible
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => toggleFavorite(quickViewProduct.id)}
                  aria-label="Alternar favorito"
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border transition ${
                    favoriteIds.includes(quickViewProduct.id)
                      ? 'border-rose-500 bg-rose-500 text-white'
                      : 'border-[#4A2511]/20 bg-[#FFF8EC] text-[#4A2511] hover:border-rose-400 hover:text-rose-500'
                  }`}
                  title={favoriteIds.includes(quickViewProduct.id) ? 'Quitar de favoritos' : 'Guardar en favoritos'}
                >
                  <i className={favoriteIds.includes(quickViewProduct.id) ? 'fa-solid fa-heart' : 'fa-regular fa-heart'}></i>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
