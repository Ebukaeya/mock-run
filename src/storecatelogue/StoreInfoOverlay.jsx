import { useEffect } from "react";
import { createPortal } from "react-dom";
import { X, MapPin, Phone, Clock, Bike, Store as StoreIcon, CreditCard, RotateCcw, ShieldCheck, Star, ChevronRight } from "lucide-react";
import "./StoreInfoOverlay.css";

/*
  About the store: where it is, delivery and pickup, how to pay, returns,
  the StoreLense service fee. Prefix: slsi__
    store, info (getCheckoutInfo), rating, reviewCount, mapsUrl, onClose(), onReviews()
*/
export default function StoreInfoOverlay({ store, info, rating, reviewCount = 0, mapsUrl, onClose, onReviews }) {
  const currency = info?.currency || store.currency || "₦";
  const fmt = (n) => `${currency}${Number(n || 0).toLocaleString("en-NG", { maximumFractionDigits: 2 })}`;
  const fee = info?.deliveryFee ?? store.deliveryFee;
  const returns = info?.returns;

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [onClose]);

  return createPortal(
    <div className='slsi__back' onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className='slsi__sheet' role='dialog' aria-label={`About ${store.storeName}`}>
        <span className='slsi__handle' />
        <header className='slsi__head'>
          <span className='slsi__logo'>{store.storeImage ? <img src={store.storeImage} alt='' /> : store.storeName?.[0]}</span>
          <div>
            <h2>{store.storeName}</h2>
            {store.category && <p>{store.category}</p>}
          </div>
          <button type='button' className='slsi__close' onClick={onClose} aria-label='Close'>
            <X size={18} />
          </button>
        </header>

        <div className='slsi__body'>
          {rating != null && (
            <button type='button' className='slsi__row slsi__row--link' onClick={onReviews}>
              <Star size={18} className='slsi__star' />
              <span>
                <b>
                  {Number(rating).toFixed(1)} out of 5
                </b>
                <small>{reviewCount ? `From ${reviewCount} verified order${reviewCount === 1 ? "" : "s"}` : "No reviews yet"}</small>
              </span>
              <ChevronRight size={17} />
            </button>
          )}

          {(info?.storeAddress || store.storeAddress) && (
            <div className='slsi__row'>
              <MapPin size={18} />
              <span>
                <b>{info?.storeAddress || store.storeAddress}</b>
                {mapsUrl && (
                  <a href={mapsUrl} target='_blank' rel='noopener noreferrer'>
                    Get directions
                  </a>
                )}
              </span>
            </div>
          )}

          {store.phoneNumber && (
            <div className='slsi__row'>
              <Phone size={18} />
              <span>
                <b>{store.phoneNumber}</b>
                <a href={`tel:${store.phoneNumber}`}>Call the store</a>
              </span>
            </div>
          )}

          <h3>Getting your order</h3>
          <div className='slsi__row'>
            <Bike size={18} />
            <span>
              <b>Delivery{fee != null ? `: ${Number(fee) > 0 ? fmt(fee) : "free"}` : ""}</b>
              <small>{info?.deliveryTime || store.deliveryTime ? `Usually ${info?.deliveryTime || store.deliveryTime}` : "The store tells you when it's on the way"}</small>
            </span>
          </div>
          <div className='slsi__row'>
            <StoreIcon size={18} />
            <span>
              <b>Pickup from the store</b>
              <small>{info?.pickupTime ? `Ready in about ${info.pickupTime}` : "You're told when it's ready"}</small>
            </span>
          </div>
          <div className='slsi__row'>
            <Clock size={18} />
            <span>
              <b>Follow it live</b>
              <small>Every order has a tracking page, and you're sent updates by email.</small>
            </span>
          </div>

          {info?.paymentMethods?.length > 0 && (
            <>
              <h3>Paying</h3>
              <div className='slsi__row'>
                <CreditCard size={18} />
                <span>
                  <b>{info.paymentMethods.map((m) => m.label).join(" · ")}</b>
                  <small>Online payments are held by StoreLense until your order is delivered.</small>
                </span>
              </div>
            </>
          )}

          <h3>Returns</h3>
          <div className='slsi__row'>
            <RotateCcw size={18} />
            <span>
              {returns?.allowed ? (
                <>
                  <b>Returns within {returns.days} days of delivery</b>
                  <small>Ask from your order's tracking page. The store checks the items, then refunds you.</small>
                  {returns.policy && <q className='slsi__policy'>{returns.policy}</q>}
                </>
              ) : (
                <>
                  <b>No online returns</b>
                  <small>If something's wrong, report it within 48 hours of delivery from your tracking page.</small>
                </>
              )}
            </span>
          </div>

          {info?.serviceFee != null && (
            <div className='slsi__fee'>
              <ShieldCheck size={18} />
              <span>
                <b>StoreLense service fee: {fmt(info.serviceFee)} per order</b>
                <small>{info.serviceFeeNote || "Helps keep the marketplace running: secure payments, order tracking and support."}</small>
              </span>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
