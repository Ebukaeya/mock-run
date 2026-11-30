import { createPortal } from "react-dom";
import { X, Plus, Minus, Trash2, ShoppingBag, ImageOff, Truck, ArrowRight, FileDown } from "lucide-react";
import { mainPhoto, onPhotoError, optionsLabel } from "./orderApi";
import "./CartOverlay.css";

const CATEGORY_THEMES = {
  Fruits: { bg: "#FDF1DC", fg: "#B9781A" },
  Vegetables: { bg: "#E3F5EC", fg: "#158A57" },
  Bakery: { bg: "#FBEAE0", fg: "#B85A2E" },
  Grains: { bg: "#F5EEDC", fg: "#8C6B22" },
  Pantry: { bg: "#EDF1F5", fg: "#4E5D70" },
  Drinks: { bg: "#E6F1FB", fg: "#1D6FD8" },
};
const DEFAULT_THEME = { bg: "#EEF2F6", fg: "#8A97A8" };
const getCategoryTheme = (category) => CATEGORY_THEMES[category] || DEFAULT_THEME;

/**
 * CartOverlay
 *
 * Slide-up cart, styled like a POS receipt. The customer adjusts quantities,
 * sees the fees, then goes to checkout. The quotation PDF is still a download.
 * Prices shown here are a guide; checkout gets the final ones from the server.
 *
 * Props:
 * - items: cart lines from StoreCatalogue (lineId, product, subUnit, qty, unitPrice)
 * - total: items total
 * - storeName
 * - onClose()
 * - onUpdateQty(lineId, newQty)   newQty <= 0 removes the line
 * - onCheckout()
 * - onDownloadQuotation()          optional
 * - currency
 * - serviceFee, deliveryFee        from getCheckoutInfo (null = not loaded yet)
 */
export default function CartOverlay({
  items,
  total,
  storeName,
  onClose,
  onUpdateQty,
  onCheckout,
  onDownloadQuotation,
  currency = "₦",
  serviceFee = null,
  deliveryFee = null,
}) {
  const formatPrice = (amount) => `${currency}${Number(amount || 0).toLocaleString("en-NG")}`;
  const count = items.reduce((n, item) => n + item.qty, 0);

  return createPortal(
    <div className='cto-overlay' onClick={onClose}>
      <div className='cto-sheet' onClick={(e) => e.stopPropagation()} role='dialog' aria-label='Your cart'>
        <div className='cto-handle' />
        <div className='cto-header'>
          <h2>Your cart {count > 0 && <span className='cto-count'>{count}</span>}</h2>
          <button className='cto-close' onClick={onClose} aria-label='Close cart'>
            <X size={18} />
          </button>
        </div>

        {items.length === 0 ? (
          <div className='cto-empty'>
            <ShoppingBag size={32} />
            <p>Your cart is empty</p>
            <span>Add items from {storeName} to order.</span>
          </div>
        ) : (
          <>
            <div className='cto-list'>
              {items.map((item) => {
                /* first photo, not a video */
                const thumb = mainPhoto(item.product, 200);
                const theme = getCategoryTheme(item.product.productCategory);
                return (
                  <div className='cto-row' key={item.lineId}>
                    <div className='cto-thumb'>
                      {thumb ? (
                        <img src={thumb} alt={item.product.name} loading='lazy' onError={onPhotoError} />
                      ) : (
                        <div className='cto-thumb-fallback' style={{ background: theme.bg }}>
                          <ImageOff size={16} color={theme.fg} />
                        </div>
                      )}
                    </div>
                    <div className='cto-info'>
                      <div className='cto-name'>
                        {item.product.name}
                        {item.subUnit ? ` · ${item.subUnit.name}` : ""}
                      </div>
                      {item.options && optionsLabel(item.options) && <div className='cto-options'>{optionsLabel(item.options)}</div>}
                      <div className='cto-unit-price'>{formatPrice(item.unitPrice)} each</div>
                      <div className='cto-stepper'>
                        <button onClick={() => onUpdateQty(item.lineId, item.qty - 1)} aria-label='Decrease quantity'>
                          <Minus size={12} />
                        </button>
                        <span>{item.qty}</span>
                        <button onClick={() => onUpdateQty(item.lineId, item.qty + 1)} aria-label='Increase quantity'>
                          <Plus size={12} />
                        </button>
                      </div>
                    </div>
                    <div className='cto-right'>
                      <div className='cto-line-total'>{formatPrice(item.unitPrice * item.qty)}</div>
                      <button className='cto-remove' onClick={() => onUpdateQty(item.lineId, 0)} aria-label='Remove item'>
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className='cto-tear' aria-hidden='true' />

            <div className='cto-summary'>
              <div className='cto-summary-row cto-summary-row--muted'>
                <span>Items</span>
                <span>{formatPrice(total)}</span>
              </div>
              {serviceFee != null && (
                <div className='cto-summary-row cto-summary-row--muted'>
                  <span>Service fee</span>
                  <span>{formatPrice(serviceFee)}</span>
                </div>
              )}
              {deliveryFee != null && deliveryFee > 0 && (
                <div className='cto-summary-row cto-summary-row--muted'>
                  <span>
                    <Truck size={13} /> Delivery
                  </span>
                  <span>{formatPrice(deliveryFee)}</span>
                </div>
              )}
              <div className='cto-summary-row cto-summary-row--total'>
                <span>Total</span>
                <span>{formatPrice(total + Number(serviceFee || 0) + Number(deliveryFee || 0))}</span>
              </div>
              {deliveryFee != null && deliveryFee > 0 && <p className='cto-summary-note'>No delivery fee if you pick it up from the store.</p>}
            </div>

            <button className='cto-send-btn' onClick={onCheckout}>
              Checkout <ArrowRight size={17} />
            </button>
            {onDownloadQuotation && (
              <button className='cto-quote-btn' onClick={onDownloadQuotation}>
                <FileDown size={15} /> Download a quotation (PDF)
              </button>
            )}
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
