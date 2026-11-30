import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X, Play, Package, Maximize2, Truck } from "lucide-react";
import MediaViewerOverlay from "./MediaViewerOverlay";
import { getProduct, isVideo, money, onlinePhotos, onPhotoError, optionsLabel, originalPhoto } from "./orderApi";
import RichText from "./RichText";
import "./ProductPeekOverlay.css";

/*
  Full details of an item in an order (tracking page). Shows what the
  order saved straight away, then fills in the live product details.
  Tap a photo or video to see it fullscreen.
    <ProductPeekOverlay item={orderItem} currency onClose />
  Prefix: spk-
*/
export default function ProductPeekOverlay({ item, currency, onClose }) {
  const [product, setProduct] = useState(null);
  const [gone, setGone] = useState(false);
  const [index, setIndex] = useState(0);
  const [viewer, setViewer] = useState(null);
  const railRef = useRef(null);

  useEffect(() => {
    let alive = true;
    if (!item.productID) return undefined;
    getProduct(item.productID)
      .then((d) => alive && setProduct(d.product))
      .catch((e) => alive && e.status === 404 && setGone(true));
    return () => {
      alive = false;
    };
  }, [item.productID]);

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && !viewer && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, viewer]);

  const media = [...(product?.productImage?.length ? onlinePhotos(product) : item.image ? [item.image] : []), ...(product?.productVideo ? [product.productVideo] : [])];
  const fullMedia = media.map((m) => (typeof m === "string" ? originalPhoto(m) : m)); // full screen: the original upload

  const onScroll = () => {
    const el = railRef.current;
    if (el) setIndex(Math.round(el.scrollLeft / el.clientWidth));
  };

  const fmt = (n) => money(currency, n);

  return createPortal(
    <>
      <div className='spk-overlay' onClick={onClose}>
        <div className='spk-sheet' role='dialog' aria-label={item.name} onClick={(e) => e.stopPropagation()}>
          <button type='button' className='spk-close' onClick={onClose} aria-label='Close'>
            <X size={18} />
          </button>

          <div className='spk-media'>
            {media.length === 0 ? (
              <div className='spk-noMedia'>
                <Package size={30} />
              </div>
            ) : (
              <div className='spk-rail' ref={railRef} onScroll={onScroll}>
                {media.map((url, i) => (
                  <button type='button' key={url + i} className='spk-slide' onClick={() => setViewer(i)} aria-label='See fullscreen'>
                    {isVideo(url) ? (
                      <>
                        <video src={url} muted playsInline preload='metadata' />
                        <span className='spk-play'>
                          <Play size={22} />
                        </span>
                      </>
                    ) : (
                      <img src={url} alt={item.name} onError={onPhotoError} />
                    )}
                    <span className='spk-expand'>
                      <Maximize2 size={14} />
                    </span>
                  </button>
                ))}
              </div>
            )}
            {media.length > 1 && (
              <div className='spk-dots'>
                {media.map((_, i) => (
                  <i key={i} className={i === index ? "spk-dotOn" : ""} />
                ))}
              </div>
            )}
          </div>

          <div className='spk-body'>
            {(product?.brand || product?.category) && <span className='spk-eyebrow'>{[product.brand, product.category].filter(Boolean).join(" · ")}</span>}
            <h2>{item.name}</h2>

            <div className='spk-ordered'>
              <span>You ordered</span>
              <b>
                {item.qty} × {fmt(item.unitPrice)}
                {item.subUnitName ? ` · ${item.subUnitName}` : item.unit ? ` · ${item.unit}` : ""}
                {(item.size || item.color) && ` · ${optionsLabel(item)}`}
              </b>
              <strong>{fmt(item.lineTotal)}</strong>
            </div>

            {product && (
              <>
                <div className='spk-tags'>
                  <span className={product.inStock ? "spk-tag spk-tag--ok" : "spk-tag spk-tag--bad"}>{product.inStock ? "In stock" : "Out of stock"}</span>
                  {product.onSales && <span className='spk-tag spk-tag--sale'>On sale</span>}
                  {product.price > 0 && <span className='spk-tag'>Now {fmt(product.price)}</span>}
                  {product.canBeDelivered && product.deliveryTime && (
                    <span className='spk-tag'>
                      <Truck size={12} /> {product.deliveryTime}
                    </span>
                  )}
                </div>
                {product.productDescription || product.description ? (
                  <RichText className='spk-desc' html={product.productDescription || product.description} collapsedHeight={140} />
                ) : <p className='spk-desc spk-muted'>The store hasn't added a description.</p>}
                {product.subUnits?.length > 0 && (
                  <div className='spk-sizes'>
                    <b>Sizes</b>
                    {product.subUnits.map((u) => (
                      <span key={u.id}>
                        {u.name} · {fmt(u.price)}
                        {!u.inStock ? " · out" : ""}
                      </span>
                    ))}
                  </div>
                )}
              </>
            )}
            {!product && !gone && item.productID && <p className='spk-desc spk-muted'>Loading details…</p>}
            {gone && <p className='spk-desc spk-muted'>The store no longer sells this item. Your order isn't affected.</p>}
          </div>
        </div>
      </div>
      {viewer != null && <MediaViewerOverlay media={fullMedia} startIndex={viewer} onClose={() => setViewer(null)} />}
    </>,
    document.body,
  );
}
