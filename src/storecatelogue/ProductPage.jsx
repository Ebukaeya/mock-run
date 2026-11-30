import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Share2,
  ShoppingBag,
  Heart,
  Minus,
  Plus,
  Play,
  ImageOff,
  Truck,
  Store as StoreIcon,
  Clock,
  RotateCcw,
  ShieldCheck,
  Phone,
  MessageCircle,
  Star,
  ChevronRight,
  ChevronLeft,
  PackageX,
  Check,
} from "lucide-react";
import Loader from "./storelensSpiner/StorelenseSpinner";
import MediaViewerOverlay from "./MediaViewerOverlay";
import Footer from "../component/Footer";
import StoreOffline from "./StoreOffline";
import {
  addToStoredCart,
  canDeliver,
  countVisit,
  getProductPage,
  idFromProductSlug,
  isVideo,
  loadCart,
  loadSaved,
  money,
  onlinePriceOf,
  productPath,
  rememberViewed,
  shareProduct,
  storePath,
  toggleSaved,
  mainPhoto,
  onlinePhotos,
  onPhotoError,
  originalPhotos,
  plainText,
  productOptions,
} from "./orderApi";
import OptionPicker, { missingOption, showOptionPicker } from "./OptionPicker";
import RichText from "./RichText";
import "./ProductPage.css";

/*
  Product page: storelense.com/product/<name>-<productID>
  Route:  <Route path='/product/:slug' element={<ProductPage />} />

  Every product has its own link (Share, or copy it from the store page). The page
  shows the photos and video, price, stock, sizes (sub-units), the delivery fee for
  this item (its own, or the store's), pickup, payment, returns, the store, and more
  from the store. "Add to cart" uses the same cart as the store page; "Buy now" adds
  it and opens checkout on the store page. Prefix: slpp__
*/

const CATEGORY_THEMES = {
  Fruits: { bg: "#FDF1DC", fg: "#B9781A" },
  Vegetables: { bg: "#E3F5EC", fg: "#158A57" },
  Bakery: { bg: "#FBEAE0", fg: "#B85A2E" },
  Grains: { bg: "#F5EEDC", fg: "#8C6B22" },
  Pantry: { bg: "#EDF1F5", fg: "#4E5D70" },
  Drinks: { bg: "#E6F1FB", fg: "#1D6FD8" },
};
const themeOf = (category) => CATEGORY_THEMES[category] || { bg: "#EEF2F6", fg: "#8A97A8" };

const stockOf = (product, subUnit) => (subUnit ? Number(subUnit.quantityOfSubUnitInStock || 0) : Number(product.quantity || 0));
const lowStockAt = (product) => Math.max(3, Math.min(Number(product.stockLimit || 5), 10));

/* set a <meta> tag for link previews and search (the page is rendered in the browser) */
const setMeta = (attr, key, content) => {
  if (!content) return;
  let el = document.head.querySelector(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute("content", content);
};

export default function ProductPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const productID = idFromProductSlug(slug);

  const [data, setData] = useState(null); // { product, store, related }
  const [error, setError] = useState(null);
  const [active, setActive] = useState(0);
  const [qty, setQty] = useState(1);
  const [subUnit, setSubUnit] = useState(null);
  const [options, setOptions] = useState({ size: null, color: null });
  const [askOptions, setAskOptions] = useState(false);
  const [viewer, setViewer] = useState(null);
  const [cartCount, setCartCount] = useState(0);
  const [saved, setSaved] = useState(false);
  const [flash, setFlash] = useState(null); // { text, action? }
  const touchX = useRef(null);

  /* load */
  useEffect(() => {
    let alive = true;
    setData(null);
    setError(null);
    setActive(0);
    setQty(1);
    setOptions({ size: null, color: null });
    setAskOptions(false);
    window.scrollTo(0, 0);
    if (!productID) {
      setError({ status: 404, message: "This link doesn't point to a product." });
      return undefined;
    }
    getProductPage(productID)
      .then((d) => {
        if (!alive) return;
        setData(d);
        if (d.offline || !d.product) return; // store not published: only its details
        setSubUnit(d.product.hasSubUnits ? d.product.subUnits?.[0] || null : null);
        // keep the link tidy if the product was renamed
        const canonical = productPath(d.product);
        if (window.location.pathname !== canonical) navigate(canonical + window.location.search, { replace: true });
      })
      .catch((e) => alive && setError({ status: e.status, message: e.message }));
    return () => {
      alive = false;
    };
  }, [productID]); // eslint-disable-line react-hooks/exhaustive-deps

  const product = data?.product;
  const store = data?.store;
  const currency = store?.currency || "₦";
  const fmt = (n) => money(currency, n);

  /* the store's cart, saved items, recently viewed, the visit */
  useEffect(() => {
    if (!product || !store) return;
    setCartCount(loadCart(store._id).reduce((n, it) => n + it.qty, 0));
    setSaved(loadSaved(store._id).includes(String(product._id)));
    rememberViewed(store._id, product._id);
    countVisit(store._id);
  }, [product, store]);

  /* title and link previews */
  useEffect(() => {
    if (!product || !store) return undefined;
    const before = document.title;
    const price = fmt(onlinePriceOf(product));
    const description = (plainText(product.productDescription) || `${product.name} for ${price} at ${store.storeName}. Order online on StoreLense.`).slice(0, 160);
    document.title = `${product.name} · ${price} · ${store.storeName} | StoreLense`;
    setMeta("name", "description", description);
    setMeta("property", "og:title", `${product.name} · ${price}`);
    setMeta("property", "og:description", description);
    setMeta("property", "og:image", mainPhoto(product, 1200));
    setMeta("property", "og:url", window.location.href);
    setMeta("property", "og:type", "product");
    return () => {
      document.title = before;
    };
  }, [product, store]); // eslint-disable-line react-hooks/exhaustive-deps

  /* short messages disappear on their own */
  useEffect(() => {
    if (!flash) return undefined;
    const id = setTimeout(() => setFlash(null), 3200);
    return () => clearTimeout(id);
  }, [flash]);

  /* the big photos (1200px), small thumbnails (200px) and the originals for full screen, in the same order */
  const { media, thumbs, originals } = useMemo(() => {
    if (!product) return { media: [], thumbs: [], originals: [] };
    const video = product.productVideo?.url && !(product.productImage || []).includes(product.productVideo.url) ? [product.productVideo.url] : [];
    return {
      media: [...onlinePhotos(product, 1200), ...video],
      thumbs: [...onlinePhotos(product, 200), ...video],
      originals: [...originalPhotos(product), ...video],
    };
  }, [product]);

  if (error) {
    return (
      <div className='slpp'>
        <div className='slpp__state'>
          <PackageX size={40} />
          <h1>{error.status === 404 ? "Product not found" : "Couldn't load this product"}</h1>
          <p>{error.status === 404 ? "It may have been removed from the store, or the link is incomplete." : error.message}</p>
          <button type='button' className='slpp__btn slpp__btn--primary' onClick={() => (error.status === 404 ? navigate("/") : window.location.reload())}>
            {error.status === 404 ? "Go to StoreLense" : "Try again"}
          </button>
        </div>
      </div>
    );
  }

  /* the store isn't published on the marketplace: only its details */
  if (data?.offline && store) {
    return (
      <div className='slso__page'>
        <StoreOffline store={store} onBrowse={() => navigate("/")} />
        <Footer />
      </div>
    );
  }

  if (!product || !store) {
    return (
      <div className='slpp slpp__loading'>
        <Loader size={64} />
      </div>
    );
  }

  const price = onlinePriceOf(product, subUnit);
  const fullPrice = subUnit ? null : Number(product.unitPrice || 0);
  const off = fullPrice && fullPrice > price ? Math.round(((fullPrice - price) / fullPrice) * 100) : 0;
  const stock = stockOf(product, subUnit);
  const inStock = stock > 0;
  const low = inStock && !subUnit && stock <= lowStockAt(product) ? stock : null;
  const delivers = canDeliver(product);
  const deliveryFee = product.deliveryFeeToPay ?? (store.deliveryFee != null ? Number(store.deliveryFee) : null);
  const ownFee = product.deliveryFee != null;
  const ordering = store.acceptsOnlineOrders;
  const description = product.productDescription || "";
  const unitLabel = subUnit ? subUnit.name : product.unit;
  const phone = String(store.phoneNumber || "").replace(/[^\d+]/g, "");
  const whatsapp = phone.replace(/^\+/, "").replace(/^0/, "234");

  const add = (then) => {
    if (!inStock || !ordering) return;
    if (missingOption(product, options)) {
      setAskOptions(true); // the picker says what's still to choose
      showOptionPicker();
      return;
    }
    const chosen = options.size || options.color ? { size: options.size || null, color: options.color || null } : null;
    const next = addToStoredCart(store._id, product, qty, subUnit, chosen);
    setCartCount(next.reduce((n, it) => n + it.qty, 0));
    if (then === "checkout") {
      navigate(`${storePath(store._id)}?checkout=1`);
      return;
    }
    setFlash({ text: `Added ${qty} to your cart`, action: { label: "View cart", go: () => navigate(`${storePath(store._id)}?cart=1`) } });
    setQty(1);
  };

  const onShare = async () => {
    const result = await shareProduct(product, store.storeName);
    if (result === "copied") setFlash({ text: "Link copied" });
  };

  const onSave = () => {
    const list = toggleSaved(store._id, product._id);
    const now = list.includes(String(product._id));
    setSaved(now);
    setFlash({ text: now ? "Saved to this store's list" : "Removed from saved" });
  };

  const step = (by) => setQty((q) => Math.max(1, Math.min(inStock ? stock : 1, q + by)));

  const onTouchStart = (e) => {
    touchX.current = e.touches[0].clientX;
  };
  const onTouchEnd = (e) => {
    if (touchX.current == null) return;
    const dx = e.changedTouches[0].clientX - touchX.current;
    if (Math.abs(dx) > 40) setActive((i) => Math.max(0, Math.min(media.length - 1, i + (dx < 0 ? 1 : -1))));
    touchX.current = null;
  };

  return (
    <div className='slpp'>
      {/* top bar */}
      <header className='slpp__bar'>
        <button type='button' className='slpp__icon' onClick={() => (window.history.length > 1 ? navigate(-1) : navigate(storePath(store._id)))} aria-label='Back'>
          <ArrowLeft size={19} />
        </button>
        <button type='button' className='slpp__storeLink' onClick={() => navigate(storePath(store._id))}>
          <span className='slpp__storeLogo'>{store.storeImage ? <img src={store.storeImage} alt='' /> : store.storeName?.[0]}</span>
          <span className='slpp__storeName'>{store.storeName}</span>
          <ChevronRight size={15} />
        </button>
        <div className='slpp__barActions'>
          <button type='button' className='slpp__icon' onClick={onShare} aria-label='Share this product'>
            <Share2 size={18} />
          </button>
          <button type='button' className='slpp__icon' onClick={() => navigate(`${storePath(store._id)}?cart=1`)} aria-label={`Cart, ${cartCount} items`}>
            <ShoppingBag size={18} />
            {cartCount > 0 && <span className='slpp__count'>{cartCount}</span>}
          </button>
        </div>
      </header>

      <main className='slpp__main'>
        <nav className='slpp__crumbs' aria-label='Breadcrumb'>
          <button type='button' onClick={() => navigate(storePath(store._id))}>
            {store.storeName}
          </button>
          {product.productCategory && (
            <>
              <ChevronRight size={12} />
              <span>{product.productCategory}</span>
            </>
          )}
          <ChevronRight size={12} />
          <span className='slpp__crumbNow'>{product.name}</span>
        </nav>

        <div className='slpp__top'>
          {/* gallery */}
          <section className='slpp__gallery' aria-label='Photos'>
            <div className='slpp__stage' onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
              {media.length ? (
                <div className='slpp__track' style={{ transform: `translateX(-${active * 100}%)` }}>
                  {media.map((url, i) => (
                    <button type='button' key={url + i} className='slpp__slide' onClick={() => setViewer({ media: originals, index: i })} aria-label='View full screen'>
                      {isVideo(url) ? (
                        <>
                          <video src={url} poster={product.productVideo?.posterUrl || undefined} muted playsInline preload='metadata' />
                          <span className='slpp__play'>
                            <Play size={22} fill='#ffffff' />
                          </span>
                        </>
                      ) : (
                        <img src={url} alt={i === 0 ? product.name : ""} loading={i === 0 ? "eager" : "lazy"} onError={onPhotoError} />
                      )}
                    </button>
                  ))}
                </div>
              ) : (
                <div className='slpp__noPhoto' style={{ background: themeOf(product.productCategory).bg }}>
                  <ImageOff size={40} color={themeOf(product.productCategory).fg} />
                </div>
              )}
              {off > 0 && <span className='slpp__offTag'>−{off}%</span>}
              {media.length > 1 && (
                <>
                  <button type='button' className='slpp__nav slpp__nav--prev' onClick={() => setActive((i) => Math.max(0, i - 1))} disabled={active === 0} aria-label='Previous photo'>
                    <ChevronLeft size={18} />
                  </button>
                  <button
                    type='button'
                    className='slpp__nav slpp__nav--next'
                    onClick={() => setActive((i) => Math.min(media.length - 1, i + 1))}
                    disabled={active === media.length - 1}
                    aria-label='Next photo'
                  >
                    <ChevronRight size={18} />
                  </button>
                  <div className='slpp__dots'>
                    {media.map((_, i) => (
                      <span key={i} className={`slpp__dot${i === active ? " slpp__dot--on" : ""}`} />
                    ))}
                  </div>
                </>
              )}
            </div>
            {media.length > 1 && (
              <div className='slpp__thumbs'>
                {thumbs.map((url, i) => (
                  <button type='button' key={url + i} className={`slpp__thumb${i === active ? " slpp__thumb--on" : ""}`} onClick={() => setActive(i)} aria-label={`Photo ${i + 1}`}>
                    {isVideo(url) ? (
                      <span className='slpp__thumbVideo'>
                        <Play size={14} fill='#0f2a47' />
                      </span>
                    ) : (
                      <img src={url} alt='' loading='lazy' onError={onPhotoError} />
                    )}
                  </button>
                ))}
              </div>
            )}
          </section>

          {/* buy box */}
          <section className='slpp__info'>
            <div className='slpp__tags'>
              {product.productCategory && <span className='slpp__tag'>{product.productCategory}</span>}
              {product.brand && <span className='slpp__tag slpp__tag--brand'>{product.brand}</span>}
            </div>
            <h1 className='slpp__name'>{product.name}</h1>
            <div className='slpp__meta'>
              {unitLabel && <span>Per {unitLabel}</span>}
              {product.sold > 0 && <span>{product.sold.toLocaleString()} sold</span>}
              {store.averageRating > 0 && (
                <span className='slpp__rating'>
                  <Star size={13} fill='#f5a524' color='#f5a524' /> {Number(store.averageRating).toFixed(1)} store rating
                </span>
              )}
            </div>

            <div className='slpp__priceRow'>
              <span className='slpp__price'>{fmt(price)}</span>
              {off > 0 && <span className='slpp__was'>{fmt(fullPrice)}</span>}
              {off > 0 && <span className='slpp__save'>Save {fmt(fullPrice - price)}</span>}
            </div>

            <div className={`slpp__stock${inStock ? (low ? " slpp__stock--low" : " slpp__stock--in") : " slpp__stock--out"}`}>
              <span className='slpp__stockDot' />
              {!inStock ? "Out of stock" : low ? `Only ${low} left` : "In stock"}
            </div>

            {product.hasSubUnits && product.subUnits?.length > 0 && (
              <div className='slpp__group'>
                <span className='slpp__label'>{productOptions(product).sizes.length ? "Pack" : "Size"}</span>
                <div className='slpp__chips'>
                  {product.subUnits.map((su) => (
                    <button
                      type='button'
                      key={su.id}
                      className={`slpp__chip${subUnit?.id === su.id ? " slpp__chip--on" : ""}${Number(su.quantityOfSubUnitInStock) > 0 ? "" : " slpp__chip--out"}`}
                      onClick={() => {
                        setSubUnit(su);
                        setQty(1);
                      }}
                    >
                      {su.name}
                      <small>{fmt(su.sellingPrice)}</small>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <OptionPicker product={product} value={options} onChange={setOptions} missing={askOptions} />

            {!ordering && <p className='slpp__paused'>{store.storeName} isn't taking online orders right now. You can still call or message the store.</p>}

            <div className='slpp__buy'>
              <div className='slpp__stepper' aria-label='Quantity'>
                <button type='button' onClick={() => step(-1)} disabled={qty <= 1} aria-label='One less'>
                  <Minus size={16} />
                </button>
                <span>{qty}</span>
                <button type='button' onClick={() => step(1)} disabled={!inStock || qty >= stock} aria-label='One more'>
                  <Plus size={16} />
                </button>
              </div>
              <button type='button' className='slpp__btn slpp__btn--secondary slpp__btn--grow' onClick={() => add()} disabled={!inStock || !ordering}>
                {inStock ? `Add to cart · ${fmt(price * qty)}` : "Out of stock"}
              </button>
              <button type='button' className={`slpp__iconBtn${saved ? " slpp__iconBtn--on" : ""}`} onClick={onSave} aria-label={saved ? "Remove from saved" : "Save"}>
                <Heart size={19} fill={saved ? "#e2482f" : "none"} />
              </button>
            </div>
            {inStock && ordering && (
              <button type='button' className='slpp__btn slpp__btn--primary slpp__btn--block' onClick={() => add("checkout")}>
                Buy now
              </button>
            )}

            {/* delivery, pickup, payment, returns */}
            <ul className='slpp__facts'>
              <li>
                <span className='slpp__factIcon'>
                  <Truck size={17} />
                </span>
                <div>
                  {delivers ? (
                    <>
                      <b>Delivery{deliveryFee != null ? ` · ${deliveryFee > 0 ? fmt(deliveryFee) : "Free"}` : ""}</b>
                      <span>
                        {ownFee ? "This item's own delivery fee. " : ""}
                        {product.deliveryTime ? `Arrives in ${product.deliveryTime} day${Number(product.deliveryTime) === 1 ? "" : "s"}` : store.deliveryTime ? `Usually ${store.deliveryTime}` : "To your address"}
                      </span>
                      <span className='slpp__factNote'>One delivery fee per order: the highest among the items in your cart.</span>
                    </>
                  ) : (
                    <>
                      <b>Pickup only</b>
                      <span>This item isn't delivered. Collect it from the store.</span>
                    </>
                  )}
                </div>
              </li>
              {product.onlineSettings?.pickupAvailable !== false && (
                <li>
                  <span className='slpp__factIcon'>
                    <StoreIcon size={17} />
                  </span>
                  <div>
                    <b>Free pickup</b>
                    <span>
                      {store.storeAddress || "From the store"}
                      {store.pickupTime ? ` · ready in ${store.pickupTime}` : ""}
                    </span>
                  </div>
                </li>
              )}
              <li>
                <span className='slpp__factIcon'>
                  <ShieldCheck size={17} />
                </span>
                <div>
                  <b>Pay securely</b>
                  <span>Card, transfer or USSD through Paystack, or pay on delivery where the store offers it. Track your order every step.</span>
                </div>
              </li>
              {store.acceptsReturns && (
                <li>
                  <span className='slpp__factIcon'>
                    <RotateCcw size={17} />
                  </span>
                  <div>
                    <b>{store.returnWindowDays}-day returns</b>
                    <span>Ask for a return from your order page after delivery.</span>
                  </div>
                </li>
              )}
            </ul>
          </section>
        </div>

        {/* details */}
        <div className='slpp__lower'>
          <section className='slpp__card'>
            <h2>About this item</h2>
            {description ? (
              <RichText className='slpp__desc' html={description} collapsedHeight={220} />
            ) : (
              <p className='slpp__muted'>The store hasn't added a description yet.</p>
            )}
            <dl className='slpp__specs'>
              {product.brand && (
                <>
                  <dt>Brand</dt>
                  <dd>{product.brand}</dd>
                </>
              )}
              {product.productCategory && (
                <>
                  <dt>Category</dt>
                  <dd>{product.productCategory}</dd>
                </>
              )}
              {product.unit && (
                <>
                  <dt>Sold per</dt>
                  <dd>{product.unit}</dd>
                </>
              )}
              {product.hasSubUnits && product.subUnits?.length > 0 && (
                <>
                  <dt>Also sold as</dt>
                  <dd>{product.subUnits.map((s) => s.name).join(", ")}</dd>
                </>
              )}
            </dl>
          </section>

          <section className='slpp__card slpp__storeCard'>
            <div className='slpp__storeHead'>
              <span className='slpp__storeLogo slpp__storeLogo--lg'>{store.storeImage ? <img src={store.storeImage} alt='' /> : store.storeName?.[0]}</span>
              <div>
                <span className='slpp__soldBy'>Sold by</span>
                <h2>{store.storeName}</h2>
                <span className='slpp__muted'>
                  {[store.category, store.averageRating > 0 && `★ ${Number(store.averageRating).toFixed(1)} (${store.ratingCount})`].filter(Boolean).join(" · ")}
                </span>
              </div>
            </div>
            {store.storeAddress && <p className='slpp__muted slpp__addr'>{store.storeAddress}</p>}
            <div className='slpp__storeBtns'>
              {phone && (
                <a className='slpp__btn slpp__btn--ghost' href={`tel:${phone}`}>
                  <Phone size={15} /> Call
                </a>
              )}
              {phone && (
                <a className='slpp__btn slpp__btn--ghost' href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(`Hi, I'm asking about ${product.name}: ${window.location.href}`)}`} target='_blank' rel='noreferrer'>
                  <MessageCircle size={15} /> WhatsApp
                </a>
              )}
              <button type='button' className='slpp__btn slpp__btn--outline' onClick={() => navigate(storePath(store._id))}>
                Visit store <ChevronRight size={15} />
              </button>
            </div>
            {store.deliveryTime && (
              <p className='slpp__muted slpp__storeLine'>
                <Clock size={13} /> Delivers in {store.deliveryTime}
              </p>
            )}
          </section>
        </div>

        {data.related.length > 0 && (
          <section className='slpp__related'>
            <div className='slpp__relatedHead'>
              <h2>More from {store.storeName}</h2>
              <button type='button' onClick={() => navigate(storePath(store._id))}>
                See all <ChevronRight size={14} />
              </button>
            </div>
            <div className='slpp__grid'>
              {data.related.map((p) => {
                const pPrice = onlinePriceOf(p);
                const pOff = Number(p.unitPrice) > pPrice ? Math.round(((p.unitPrice - pPrice) / p.unitPrice) * 100) : 0;
                const img = mainPhoto(p);
                return (
                  <button type='button' key={p._id} className='slpp__tile' onClick={() => navigate(productPath(p))}>
                    <span className='slpp__tileMedia' style={img ? undefined : { background: themeOf(p.productCategory).bg }}>
                      {img ? <img src={img} alt='' loading='lazy' onError={onPhotoError} /> : <ImageOff size={22} color={themeOf(p.productCategory).fg} />}
                      {pOff > 0 && <span className='slpp__tileOff'>−{pOff}%</span>}
                    </span>
                    <span className='slpp__tileName'>{p.name}</span>
                    <span className='slpp__tilePrice'>
                      {fmt(pPrice)}
                      {pOff > 0 && <s>{fmt(p.unitPrice)}</s>}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        )}
      </main>

      {/* phone: price and the button stay at the bottom */}
      <div className='slpp__sticky'>
        <div className='slpp__stickyPrice'>
          <b>{fmt(price * qty)}</b>
          <span>
            {qty} × {unitLabel || "item"}
          </span>
        </div>
        {inStock && ordering ? (
          <>
            <button type='button' className='slpp__btn slpp__btn--secondary' onClick={() => add()}>
              Add to cart
            </button>
            <button type='button' className='slpp__btn slpp__btn--primary' onClick={() => add("checkout")}>
              Buy now
            </button>
          </>
        ) : (
          <button type='button' className='slpp__btn slpp__btn--primary' disabled>
            {inStock ? "Not taking orders" : "Out of stock"}
          </button>
        )}
      </div>

      {flash && (
        <div className='slpp__flash' role='status'>
          <Check size={16} />
          <span>{flash.text}</span>
          {flash.action && (
            <button type='button' onClick={flash.action.go}>
              {flash.action.label}
            </button>
          )}
        </div>
      )}

      {viewer && <MediaViewerOverlay media={viewer.media} startIndex={viewer.index} onClose={() => setViewer(null)} />}

      <Footer />
    </div>
  );
}
