import { MapPin, Phone, MessageCircle, Star, ChevronRight, Store as StoreIcon } from "lucide-react";
import "./StoreOffline.css";

/*
  A store that isn't published on the StoreLense marketplace: only its details,
  no products, no cart. Used by the store page and by product links to its products.
    store        the store (getStoreData, or the product page's store)
    productName  optional: the product link the customer opened
    onBrowse     optional: () => void, go to the StoreLense home page
  Prefix: slso__
*/
export default function StoreOffline({ store, productName = null, onBrowse }) {
  const phone = String(store.phoneNumber || store.webstoreUser?.phoneNumber || "").replace(/[^\d+]/g, "");
  const whatsapp = phone.replace(/^\+/, "").replace(/^0/, "234");
  const hasPin = store.latitude != null && store.longitude != null;
  const mapsUrl = hasPin
    ? `https://www.google.com/maps/search/?api=1&query=${store.latitude},${store.longitude}`
    : store.storeAddress
      ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(store.storeAddress)}`
      : null;
  const rating = Number(store.averageRating || 0);

  return (
    <main className='slso'>
      <section className='slso__card'>
        <span className='slso__logo'>{store.storeImage ? <img src={store.storeImage} alt='' /> : store.storeName?.[0] || <StoreIcon size={26} />}</span>
        <h1 className='slso__name'>{store.storeName}</h1>
        {(store.category || rating > 0) && (
          <p className='slso__meta'>
            {store.category && <span>{store.category}</span>}
            {rating > 0 && (
              <span className='slso__rating'>
                <Star size={13} fill='#f5a524' color='#f5a524' /> {rating.toFixed(1)}
                {store.ratingCount ? ` (${store.ratingCount})` : ""}
              </span>
            )}
          </p>
        )}

        <div className='slso__status'>
          <span className='slso__dot' />
          Offline on StoreLense
        </div>

        <p className='slso__lead'>
          {productName ? (
            <>
              <b>{productName}</b> can't be ordered online right now.{" "}
            </>
          ) : null}
          This store isn't taking orders on the StoreLense marketplace at the moment. You can still visit or contact the store.
        </p>

        <ul className='slso__facts'>
          {store.storeAddress && (
            <li>
              <span className='slso__icon'>
                <MapPin size={17} />
              </span>
              <div>
                <b>Address</b>
                <span>{store.storeAddress}</span>
              </div>
            </li>
          )}
          {phone && (
            <li>
              <span className='slso__icon'>
                <Phone size={17} />
              </span>
              <div>
                <b>Phone</b>
                <span>{store.phoneNumber || phone}</span>
              </div>
            </li>
          )}
        </ul>

        <div className='slso__actions'>
          {phone && (
            <a className='slso__btn slso__btn--primary' href={`tel:${phone}`}>
              <Phone size={16} /> Call the store
            </a>
          )}
          {phone && (
            <a className='slso__btn' href={`https://wa.me/${whatsapp}`} target='_blank' rel='noreferrer'>
              <MessageCircle size={16} /> WhatsApp
            </a>
          )}
          {mapsUrl && (
            <a className='slso__btn' href={mapsUrl} target='_blank' rel='noreferrer'>
              <MapPin size={16} /> Directions
            </a>
          )}
        </div>

        {onBrowse && (
          <button type='button' className='slso__browse' onClick={onBrowse}>
            Visit the StoreLense home page <ChevronRight size={15} />
          </button>
        )}
      </section>
    </main>
  );
}
