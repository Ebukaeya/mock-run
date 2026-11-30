import { useState, useMemo, useCallback, useEffect } from "react";
import {
  Phone,
  MessageCircle,
  MapPin,
  Search,
  ShoppingBag,
  Star,
  Plus,
  Minus,
  ImageOff,
  Clock,
  Bike,
  Users,
  Receipt,
  Heart,
  Share2,
  Info,
  RotateCcw,
  Banknote,
  ChevronRight,
  PauseCircle,
  PackageCheck,
  ArrowUpDown,
  Check,
} from "lucide-react";
import Loader from "./storelensSpiner/StorelenseSpinner";
import ProductDetailOverlay from "./ProductDetailOverlay";
import CartOverlay from "./CartOverlay";
import MediaViewerOverlay from "./MediaViewerOverlay";
import SearchOverlay from "./SearchOverlay";
import "./StoreCatalogue.css";
import Footer from "../component/Footer";
import { useParams, useNavigate } from "react-router-dom";
import { buildQuotationPdf } from "./quotationPdf";
import CheckoutOverlay from "./CheckoutOverlay";
import MyOrdersOverlay from "./MyOrdersOverlay";
import StoreInfoOverlay from "./StoreInfoOverlay";
import { ReviewsOverlay } from "./StoreReviews";
import StoreOffline from "./StoreOffline";
import {
  canDeliver,
  countVisit,
  isStoreOnline,
  deliveryFeeOf,
  productPath,
  shareProduct,
  getCheckoutInfo,
  getReviews,
  loadCart,
  loadMyOrders,
  loadSaved,
  loadViewed,
  onlinePriceOf,
  rememberOrder,
  rememberViewed,
  saveCart,
  toggleSaved,
  trackPath,
  mainPhoto,
  onPhotoError,
  hasOptions,
  lineIdOf,
} from "./orderApi";

let CURRENCY = "₦";

// Soft per-category tint for the fallback tile shown when a product has no
// photo yet. Falls back to a neutral slate tint for unrecognised categories.
const CATEGORY_THEMES = {
  Fruits: { bg: "#FDF1DC", fg: "#B9781A" },
  Vegetables: { bg: "#E3F5EC", fg: "#158A57" },
  Bakery: { bg: "#FBEAE0", fg: "#B85A2E" },
  Grains: { bg: "#F5EEDC", fg: "#8C6B22" },
  Pantry: { bg: "#EDF1F5", fg: "#4E5D70" },
  Drinks: { bg: "#E6F1FB", fg: "#1D6FD8" },
};
const DEFAULT_THEME = { bg: "#EEF2F6", fg: "#8A97A8" };

function getCategoryTheme(category) {
  return CATEGORY_THEMES[category] || DEFAULT_THEME;
}

function formatPrice(amount) {
  if (amount === null || amount === undefined) return "";
  return CURRENCY + Number(amount).toLocaleString("en-NG");
}

const SORTS = [
  { id: "popular", label: "Popular" },
  { id: "priceUp", label: "Price: low to high" },
  { id: "priceDown", label: "Price: high to low" },
  { id: "az", label: "Name: A to Z" },
];
const FILTERS = [
  { id: "sale", label: "On sale" },
  { id: "inStock", label: "In stock" },
  { id: "delivers", label: "Delivered" },
];

/* can be bought: base units, or any sub-unit in stock */
const inStock = (p) => Number(p.quantity || 0) > 0 || (p.hasSubUnits && (p.subUnits || []).some((s) => Number(s.quantityOfSubUnitInStock || 0) > 0));
/* "Only 3 left" when stock is at or under the product's stock limit (3 to 10) */
const lowStock = (p) => {
  const q = Number(p.quantity || 0);
  return q > 0 && q <= Math.max(3, Math.min(Number(p.stockLimit || 5), 10)) ? q : null;
};
/* % off the shop price */
const saleOff = (p) => {
  const full = Number(p.unitPrice || 0);
  const now = onlinePriceOf(p);
  return full > 0 && now < full ? Math.round(((full - now) / full) * 100) : 0;
};
const recent = (at) => at && Date.now() - new Date(at).getTime() < 7 * 864e5;

/**
 * StoreCatalogue
 *
 * Customer-facing storefront page for a single StoreLense store.
 * Browse (deals, popular, saved, recently viewed, categories, filters, sort),
 * add to the cart, check out and pay (CheckoutOverlay), then follow the order
 * on the tracking page (/order/:orderNumber), where returns are asked for.
 * The cart, saved items, recently viewed and orders stay on the device.
 * Each visit is counted once per day.
 */
export default function StoreCatalogue() {
  const [query, setQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("All");
  const [sort, setSort] = useState("popular");
  const [filters, setFilters] = useState([]);
  const [isSortOpen, setIsSortOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [isOrdersOpen, setIsOrdersOpen] = useState(false);
  const [isInfoOpen, setIsInfoOpen] = useState(false);
  const [checkoutInfo, setCheckoutInfo] = useState(null);
  const [mediaViewer, setMediaViewer] = useState(null);
  const [isReviewsOpen, setIsReviewsOpen] = useState(false);
  const [reviewSummary, setReviewSummary] = useState(null); // { average, count } from the reviews API
  const [isScrolled, setIsScrolled] = useState(false);
  const [products, setProducts] = useState([]);
  const [store, setStore] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [currency, setCurrency] = useState(CURRENCY);
  const [flash, setFlash] = useState("");

  const params = useParams();

  const storeID = params.storeID;
  const navigate = useNavigate();
  const [cart, setCart] = useState(() => (storeID ? loadCart(storeID) : []));
  const [saved, setSaved] = useState(() => (storeID ? loadSaved(storeID) : []));
  const [viewed, setViewed] = useState(() => (storeID ? loadViewed(storeID) : []));
  const myOrders = useMemo(() => (storeID ? loadMyOrders(storeID) : []), [storeID, isOrdersOpen]); // eslint-disable-line react-hooks/exhaustive-deps
  const latestOrder = myOrders.find((o) => recent(o.at));

  /* rating summary for the header (verified orders only) */
  useEffect(() => {
    if (!storeID) return undefined;
    let alive = true;
    getReviews(storeID)
      .then((d) => alive && setReviewSummary({ average: d.average, count: d.count }))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [storeID]);

  /* keep the cart on this device (it survives the trip to Paystack) */
  useEffect(() => {
    if (storeID) saveCart(storeID, cart);
  }, [storeID, cart]);

  /* coming back from a product page: ?cart=1 opens the cart, ?checkout=1 opens checkout */
  useEffect(() => {
    if (!store) return;
    const sp = new URLSearchParams(window.location.search);
    if (!sp.has("cart") && !sp.has("checkout")) return;
    if (sp.has("checkout") && cart.length) setIsCheckoutOpen(true);
    else setIsCartOpen(true);
    navigate(window.location.pathname, { replace: true });
  }, [store]); // eslint-disable-line react-hooks/exhaustive-deps

  /* short messages ("Saved", "Link copied") disappear on their own */
  useEffect(() => {
    if (!flash) return undefined;
    const id = setTimeout(() => setFlash(""), 2200);
    return () => clearTimeout(id);
  }, [flash]);

  if (!storeID) {
    alert("Invalid store. Please check the URL and try again.");
    navigate("/");
  }

  useEffect(() => {
    fetchStoreData();
    if (storeID) {
      // the visit is counted once the store is loaded, and only if it's online
      getCheckoutInfo(storeID)
        .then(setCheckoutInfo)
        .catch(() => setCheckoutInfo(null));
    }

    const handleScroll = () => setIsScrolled(window.scrollY > 6);
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const fetchStoreData = async () => {
    try {
      setIsLoading(true);
      const url = process.env.REACT_APP_Back_end_api_root + `/getStoreData/${storeID}`;
      const response = await fetch(url);
      const { store, storecollection } = await response.json();

      if (!store) {
        throw new Error("Store not found");
      }

      if (!store.phoneNumber) {
        store.phoneNumber = store.webstoreUser?.phoneNumber || "+2348159273522";
      }

      setStore(store);
      if (isStoreOnline(store)) countVisit(storeID);
      setProducts(storecollection.products || []);
      setCurrency(store.currency || CURRENCY);
      CURRENCY = store.currency || CURRENCY;
    } catch (error) {
      console.error("Failed to fetch store data:", error);
    } finally {
      setIsLoading(false);
    }
  };

  /* The quotation PDF is still there for customers who need one */
  const handleDownloadQuotation = () => {
    const { blob, filename } = buildQuotationPdf(store, cart, cartTotal);
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const openCheckout = () => {
    setIsCartOpen(false);
    setIsCheckoutOpen(true);
  };

  /* Items that changed since they were added: drop them or lower the amount */
  const fixCart = useCallback((problems) => {
    setCart((prev) =>
      prev
        .map((item) => {
          const p = problems.find((x) => String(x.productID) === String(item.product._id));
          if (!p) return item;
          const left = /Only (\d+) left/.exec(p.reason || "");
          if (left) return { ...item, qty: Math.max(1, Number(left[1])) };
          if (/Out of stock|no longer|no price|no longer sold/i.test(p.reason || "")) return null;
          return item;
        })
        .filter(Boolean),
    );
  }, []);

  const handlePlaced = ({ order, trackingToken, payUrl, paid }) => {
    rememberOrder({
      orderNumber: order.orderNumber,
      token: trackingToken,
      storeID,
      storeName: order.storeName,
      total: order.amounts.total,
      currency: order.currency,
      at: order.createdAt || new Date().toISOString(),
      items: cart.map((it) => ({
        productID: String(it.product._id),
        subUnitId: it.subUnit?.id || null,
        size: it.options?.size || null,
        color: it.options?.color || null,
        qty: it.qty,
      })), // for "Order again"
    });
    setCart([]);
    if (storeID) saveCart(storeID, []);
    if (paid) {
      navigate(`${trackPath(order.orderNumber, trackingToken)}&reference=inline`); // paid in Paystack's overlay: the page confirms it with Paystack
      return;
    }
    if (payUrl) {
      window.location.href = payUrl; // no overlay: Paystack's page, then back to the tracking page
      return;
    }
    navigate(trackPath(order.orderNumber, trackingToken));
  };

  const categories = useMemo(() => {
    const set = new Set(products.map((p) => p.productCategory).filter(Boolean));
    return ["All", ...Array.from(set)];
  }, [products]);

  const byId = useMemo(() => new Map(products.map((p) => [String(p._id), p])), [products]);
  const popularProducts = useMemo(() => [...products].sort((a, b) => (b.rating || 0) - (a.rating || 0)).slice(0, 8), [products]);
  const dealProducts = useMemo(
    () =>
      products
        .filter((p) => saleOff(p) > 0 && inStock(p))
        .sort((a, b) => saleOff(b) - saleOff(a))
        .slice(0, 10),
    [products],
  );
  const savedProducts = useMemo(() => saved.map((id) => byId.get(id)).filter(Boolean), [saved, byId]);
  const viewedProducts = useMemo(
    () =>
      viewed
        .map((id) => byId.get(id))
        .filter(Boolean)
        .slice(0, 10),
    [viewed, byId],
  );

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = products.filter((p) => {
      const matchesCategory = activeCategory === "All" || p.productCategory === activeCategory;
      const matchesQuery = !q || p.name?.toLowerCase().includes(q) || p.brand?.toLowerCase().includes(q);
      if (filters.includes("sale") && !saleOff(p)) return false;
      if (filters.includes("inStock") && !inStock(p)) return false;
      if (filters.includes("delivers") && !canDeliver(p)) return false;
      return matchesCategory && matchesQuery;
    });
    const sorters = {
      popular: (a, b) => Number(inStock(b)) - Number(inStock(a)) || (b.rating || 0) - (a.rating || 0),
      priceUp: (a, b) => onlinePriceOf(a) - onlinePriceOf(b),
      priceDown: (a, b) => onlinePriceOf(b) - onlinePriceOf(a),
      az: (a, b) => String(a.name).localeCompare(String(b.name)),
    };
    return list.sort(sorters[sort]);
  }, [products, activeCategory, query, filters, sort]);

  const cartCount = cart.reduce((sum, item) => sum + item.qty, 0);
  const cartTotal = cart.reduce((sum, item) => sum + item.qty * item.unitPrice, 0);
  const qtyInCart = (product) => cart.filter((it) => String(it.product._id) === String(product._id)).reduce((n, it) => n + it.qty, 0);

  /* options: { size, color } the customer picked (products sold in several sizes or colours) */
  const addToCart = useCallback((product, qty, subUnit, options = null) => {
    const unitPrice = onlinePriceOf(product, subUnit);
    const lineId = lineIdOf(product, subUnit, options);
    setCart((prev) => {
      const existing = prev.find((item) => item.lineId === lineId);
      if (existing) {
        return prev.map((item) => (item.lineId === lineId ? { ...item, qty: item.qty + qty } : item));
      }
      return [...prev, { lineId, product, subUnit: subUnit || null, options: options || null, qty, unitPrice }];
    });
  }, []);

  const updateCartQty = useCallback((lineId, qty) => {
    setCart((prev) => (qty <= 0 ? prev.filter((item) => item.lineId !== lineId) : prev.map((item) => (item.lineId === lineId ? { ...item, qty } : item))));
  }, []);

  /* the card's − / + work on the product's first line in the cart */
  const stepCard = (product, by) => {
    const line = cart.find((it) => String(it.product._id) === String(product._id));
    if (!line && by > 0 && hasOptions(product)) return openProduct(product); // size / colour to choose first
    if (!line && by > 0) return addToCart(product, 1, product.hasSubUnits ? product.subUnits?.[0] : null);
    if (line) updateCartQty(line.lineId, line.qty + by);
    return null;
  };

  /* "Order again" from Your orders: what's still sold goes back in the cart */
  const reorder = (entry) => {
    let added = 0;
    let missing = 0;
    (entry.items || []).forEach((line) => {
      const product = byId.get(String(line.productID));
      const subUnit = line.subUnitId ? (product?.subUnits || []).find((s) => String(s.id) === String(line.subUnitId)) : null;
      if (!product || !inStock(product) || (line.subUnitId && !subUnit)) {
        missing += 1;
        return;
      }
      const options = line.size || line.color ? { size: line.size || null, color: line.color || null } : null;
      addToCart(product, line.qty, subUnit, options);
      added += 1;
    });
    setIsOrdersOpen(false);
    if (added) setIsCartOpen(true);
    setFlash(added ? (missing ? `Added what's still available (${missing} sold out)` : "Added to your cart") : "Those items aren't available right now");
  };

  const flipSaved = (product) => {
    const next = toggleSaved(storeID, product._id);
    setSaved(next);
    setFlash(next.includes(String(product._id)) ? "Saved" : "Removed from saved");
  };

  const openProduct = (product) => {
    setSelectedProduct(product);
    setViewed(rememberViewed(storeID, product._id));
  };

  const toggleFilter = (id) => setFilters((f) => (f.includes(id) ? f.filter((x) => x !== id) : [...f, id]));

  const handleCall = () => {
    if (store.phoneNumber) window.location.href = `tel:${store.phoneNumber}`;
  };

  const handleMessage = () => {
    const phone = (store.phoneNumber || "").replace(/[^\d]/g, "");
    const text = encodeURIComponent(`Hi ${store.storeName}, I'd like to ask about your products.`);
    window.open(`https://wa.me/${phone}?text=${text}`, "_blank", "noopener,noreferrer");
  };

  const mapsUrl =
    store?.latitude && store?.longitude
      ? `https://www.google.com/maps/search/?api=1&query=${store.latitude},${store.longitude}`
      : store?.storeAddress
        ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(store.storeAddress)}`
        : null;

  const handleLocation = () => {
    if (mapsUrl) window.open(mapsUrl, "_blank", "noopener,noreferrer");
  };

  /* the phone's share sheet, or copy the link */
  const handleShare = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: store.storeName, text: `Shop ${store.storeName} on StoreLense`, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setFlash("Link copied");
    } catch (_) {
      /* closed the share sheet */
    }
  };

  if (isLoading || !store) {
    return (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          height: "100vh",
        }}
      >
        <Loader size={70} />
      </div>
    );
  }

  /* not published on the marketplace: only the store's details */
  if (!isStoreOnline(store)) {
    return (
      <div className='slso__page'>
        <StoreOffline store={store} onBrowse={() => navigate("/")} />
        <Footer />
      </div>
    );
  }

  const browsing = !query && activeCategory === "All" && !filters.length;
  const paused = checkoutInfo && checkoutInfo.acceptsOnlineOrders === false;
  const podOn = (checkoutInfo?.paymentMethods || []).some((m) => m.id === "payOnDelivery");
  const returns = checkoutInfo?.returns;
  const rating = reviewSummary?.count ? reviewSummary.average : store.averageRating;
  const anyOverlay =
    isCartOpen || isCheckoutOpen || isSearchOpen || isOrdersOpen || isInfoOpen || isReviewsOpen || selectedProduct || mediaViewer || isSortOpen;

  const cardProps = (product) => ({
    product,
    inCart: qtyInCart(product),
    saved: saved.includes(String(product._id)),
    onOpen: () => openProduct(product),
    onStep: (by) => stepCard(product, by),
    onSave: () => flipSaved(product),
  });

  return (
    <>
      <header className={`slc-header ${isScrolled ? "slc-header--stuck" : ""}`}>
        <button className='slc-icon-btn slc-icon-btn-cart' onClick={() => setIsCartOpen(true)} aria-label='Open cart'>
          <ShoppingBag size={19} />
          {cartCount > 0 && <span className='slc-cart-badge'>{cartCount}</span>}
        </button>

        <div className='slc-header-store'>
          <div className='slc-header-logo'>
            {store.storeImage ? <img src={store.storeImage} alt={store.storeName} loading='lazy' /> : <span>{store.storeName?.[0]}</span>}
          </div>

          <div className='slc-header-info'>
            <div className='slc-header-title-row'>
              <h1>{store.storeName}</h1>
              {store.category && <span className='slc-category-pill'>{store.category}</span>}
            </div>
            <div className='slc-meta-row'>
              {store.deliveryTime && (
                <span>
                  <Clock size={12} className='slc-meta-icon' /> {store.deliveryTime}
                </span>
              )}
              {store.deliveryFee != null && (
                <span>
                  <Bike size={12} className='slc-meta-icon' /> {formatPrice(store.deliveryFee)}
                </span>
              )}
              {store.numberOfFollowers != null && (
                <span className='slc-meta-followers'>
                  <Users size={12} className='slc-meta-icon' /> {store.numberOfFollowers.toLocaleString()}
                </span>
              )}
              {rating != null && (
                <button type='button' className='slc-rating' onClick={() => setIsReviewsOpen(true)}>
                  <Star size={12} className='slc-star-icon' /> {reviewSummary?.count ? reviewSummary.average.toFixed(1) : store.averageRating}
                  {reviewSummary?.count > 0 && <small>({reviewSummary.count})</small>}
                  <span className='slc-rating-link'>See reviews</span>
                </button>
              )}
            </div>
          </div>
        </div>

        <div className='slc-header-actions'>
          {myOrders.length > 0 && (
            <button className='slc-icon-btn' onClick={() => setIsOrdersOpen(true)} aria-label='Your orders'>
              <Receipt size={19} />
              {latestOrder && <i className='slc-dot' />}
            </button>
          )}
          <button className='slc-icon-btn' onClick={() => setIsSearchOpen(true)} aria-label='Search for items'>
            <Search size={19} />
          </button>
        </div>
      </header>
      <div className={`slc-page${cartCount > 0 ? " slc-page--cart" : ""}`}>
        <div className='slc-actions-row'>
          <button className='slc-action-btn' onClick={handleCall}>
            <Phone size={16} /> Call
          </button>
          <button className='slc-action-btn' onClick={handleMessage}>
            <MessageCircle size={16} /> Message
          </button>
          <button className='slc-action-btn' onClick={handleLocation}>
            <MapPin size={16} /> Location
          </button>
          <button className='slc-action-btn' onClick={handleShare}>
            <Share2 size={16} /> Share
          </button>
          <button className='slc-action-btn' onClick={() => setIsInfoOpen(true)}>
            <Info size={16} /> Info
          </button>
        </div>

        {/* What the store offers online */}
        {(returns?.allowed || podOn) && (
          <div className='slc-perks'>
            {returns?.allowed && (
              <span>
                <RotateCcw size={13} /> {returns.days}-day returns
              </span>
            )}
            {podOn && (
              <span>
                <Banknote size={13} /> Pay on delivery
              </span>
            )}
          </div>
        )}

        {paused && (
          <p className='slc-notice slc-notice--paused'>
            <PauseCircle size={17} />
            <span>
              <b>{store.storeName} isn't taking online orders right now.</b> You can still look around, save items or call the store.
            </span>
          </p>
        )}

        {latestOrder && (
          <button type='button' className='slc-notice slc-notice--order' onClick={() => navigate(trackPath(latestOrder.orderNumber, latestOrder.token))}>
            <PackageCheck size={17} />
            <span>
              <b>Your order {latestOrder.orderNumber}</b>
              Track it, report a problem or ask for a return
            </span>
            <ChevronRight size={17} />
          </button>
        )}

        {browsing && dealProducts.length > 0 && (
          <Shelf
            title='Deals'
            action={{
              label: "See all",
              onClick: () => {
                setFilters(["sale"]);
                document.querySelector(".slc-category-row")?.scrollIntoView({ behavior: "smooth", block: "start" });
              },
            }}
          >
            {dealProducts.map((product) => (
              <ProductCard key={product._id} compact {...cardProps(product)} />
            ))}
          </Shelf>
        )}

        {browsing && popularProducts.length > 0 && (
          <Shelf title='Popular Items'>
            {popularProducts.map((product) => (
              <ProductCard key={product._id} compact {...cardProps(product)} />
            ))}
          </Shelf>
        )}

        {browsing && savedProducts.length > 0 && (
          <Shelf title='Saved for you'>
            {savedProducts.map((product) => (
              <ProductCard key={product._id} compact {...cardProps(product)} />
            ))}
          </Shelf>
        )}

        {browsing && viewedProducts.length > 1 && (
          <Shelf title='You looked at'>
            {viewedProducts.map((product) => (
              <ProductCard key={product._id} compact {...cardProps(product)} />
            ))}
          </Shelf>
        )}

        <section className='slc-section'>
          <div className='slc-category-row'>
            {categories.map((cat) => (
              <button key={cat} className={`slc-chip ${activeCategory === cat ? "slc-chip--active" : ""}`} onClick={() => setActiveCategory(cat)}>
                {cat}
              </button>
            ))}
          </div>

          <div className='slc-filter-row'>
            <div className='slc-filters'>
              {FILTERS.map((f) => (
                <button key={f.id} type='button' className={`slc-filter ${filters.includes(f.id) ? "slc-filter--on" : ""}`} onClick={() => toggleFilter(f.id)}>
                  {filters.includes(f.id) && <Check size={12} />} {f.label}
                </button>
              ))}
            </div>
            <div className='slc-sort-wrap'>
              <button type='button' className='slc-sort' onClick={() => setIsSortOpen((v) => !v)} aria-haspopup='listbox' aria-expanded={isSortOpen}>
                <ArrowUpDown size={13} /> <span>{SORTS.find((s) => s.id === sort).label}</span>
              </button>
              {isSortOpen && (
                <>
                  <button type='button' className='slc-sort-shade' aria-label='Close' onClick={() => setIsSortOpen(false)} />
                  <ul className='slc-sort-menu' role='listbox'>
                    {SORTS.map((s) => (
                      <li key={s.id}>
                        <button
                          type='button'
                          role='option'
                          aria-selected={sort === s.id}
                          onClick={() => {
                            setSort(s.id);
                            setIsSortOpen(false);
                          }}
                        >
                          {s.label} {sort === s.id && <Check size={14} />}
                        </button>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          </div>

          <div className='slc-section-head'>
            <h2>{query ? "Search Results" : "All Products"}</h2>
            {(query || filters.length > 0) && (
              <button
                type='button'
                className='slc-clear'
                onClick={() => {
                  setQuery("");
                  setFilters([]);
                }}
              >
                Clear
              </button>
            )}
          </div>

          {filteredProducts.length === 0 ? (
            <div className='slc-empty'>No products match your search.</div>
          ) : (
            <div className='slc-grid'>
              {filteredProducts.map((product) => (
                <ProductCard key={product._id} {...cardProps(product)} />
              ))}
            </div>
          )}
        </section>

        {/* Once something's in the cart, it floats at the bottom: always one tap away */}
        {cartCount > 0 && !anyOverlay && (
          <button type='button' className='slc-cartbar' onClick={() => setIsCartOpen(true)}>
            <span className='slc-cartbar-count'>{cartCount}</span>
            <span>View cart</span>
            <b>{formatPrice(cartTotal)}</b>
          </button>
        )}

        {flash && (
          <div className='slc-flash' role='status'>
            {flash}
          </div>
        )}

        {selectedProduct && (
          <ProductDetailOverlay
            product={selectedProduct}
            onClose={() => setSelectedProduct(null)}
            onAddToCart={(qty, subUnit, options) => {
              addToCart(selectedProduct, qty, subUnit, options);
              setSelectedProduct(null);
              setIsCartOpen(true);
            }}
            onOpenMedia={(media, index) => setMediaViewer({ media, index })}
            currency={store.currency || CURRENCY}
            onShare={() => shareProduct(selectedProduct, store.storeName)}
            onOpenPage={() => navigate(productPath(selectedProduct))}
            deliveryFee={deliveryFeeOf([selectedProduct], checkoutInfo?.deliveryFee ?? store.deliveryFee ?? null)}
          />
        )}

        {isCartOpen && (
          <CartOverlay
            items={cart}
            total={cartTotal}
            storeName={store.storeName}
            onClose={() => setIsCartOpen(false)}
            onUpdateQty={updateCartQty}
            onCheckout={openCheckout}
            onDownloadQuotation={handleDownloadQuotation}
            currency={store.currency || CURRENCY}
            serviceFee={checkoutInfo?.serviceFee ?? null}
            deliveryFee={deliveryFeeOf(
              cart.map((it) => it.product),
              checkoutInfo?.deliveryFee ?? store.deliveryFee ?? null,
            )}
          />
        )}

        {isCheckoutOpen && (
          <CheckoutOverlay
            store={store}
            cart={cart}
            currency={store.currency || CURRENCY}
            info={checkoutInfo}
            onBack={() => {
              setIsCheckoutOpen(false);
              setIsCartOpen(true);
            }}
            onClose={() => setIsCheckoutOpen(false)}
            onCartProblems={fixCart}
            onPlaced={handlePlaced}
          />
        )}

        {isReviewsOpen && <ReviewsOverlay storeID={storeID} storeName={store.storeName} onClose={() => setIsReviewsOpen(false)} />}

        {isOrdersOpen && (
          <MyOrdersOverlay
            orders={myOrders}
            onClose={() => setIsOrdersOpen(false)}
            onOpen={(o) => navigate(trackPath(o.orderNumber, o.token))}
            onReorder={reorder}
          />
        )}

        {isInfoOpen && (
          <StoreInfoOverlay
            store={store}
            info={checkoutInfo}
            rating={rating}
            reviewCount={reviewSummary?.count || 0}
            mapsUrl={mapsUrl}
            onClose={() => setIsInfoOpen(false)}
            onReviews={() => {
              setIsInfoOpen(false);
              setIsReviewsOpen(true);
            }}
          />
        )}

        {isSearchOpen && (
          <SearchOverlay
            products={products}
            query={query}
            onQueryChange={setQuery}
            onClose={() => setIsSearchOpen(false)}
            onSelectProduct={(product) => {
              setIsSearchOpen(false);
              openProduct(product);
            }}
            onQuickAdd={(product) => {
              if (hasOptions(product)) {
                setIsSearchOpen(false);
                openProduct(product); // size / colour to choose first
                return;
              }
              addToCart(product, 1, product.hasSubUnits ? product.subUnits?.[0] : null);
            }}
            currency={store.currency || CURRENCY}
          />
        )}

        {mediaViewer && <MediaViewerOverlay media={mediaViewer.media} startIndex={mediaViewer.index} onClose={() => setMediaViewer(null)} />}
      </div>
      <Footer />
    </>
  );
}

/* A horizontal row of compact cards (Deals, Popular Items, Saved, You looked at) */
function Shelf({ title, action, children }) {
  return (
    <section className='slc-section'>
      <div className='slc-section-head'>
        <h2>{title}</h2>
        {action && (
          <button type='button' className='slc-clear' onClick={action.onClick}>
            {action.label}
          </button>
        )}
      </div>
      <div className='slc-popular-row-wrap'>
        <div className='slc-popular-row'>{children}</div>
      </div>
    </section>
  );
}

function ProductCard({ product, compact, inCart, saved, onOpen, onStep, onSave }) {
  const thumb = mainPhoto(product); // background removed when the product asks for it
  const price = onlinePriceOf(product);
  const available = inStock(product);
  const off = saleOff(product);
  const few = lowStock(product);
  const pickupOnly = !canDeliver(product);
  const theme = getCategoryTheme(product.productCategory);

  return (
    <div className={`slc-card ${compact ? "slc-card--compact" : ""}`} onClick={onOpen}>
      <div className='slc-card-media'>
        {thumb ? (
          <img src={thumb} alt={product.name} loading='lazy' onError={onPhotoError} />
        ) : (
          <div className='slc-card-media-fallback' style={{ background: theme.bg }}>
            <ImageOff size={22} color={theme.fg} />
          </div>
        )}
        {off > 0 ? <span className='slc-badge-sale'>−{off}%</span> : product.onSales && <span className='slc-badge-sale'>Sale</span>}
        <button
          type='button'
          className={`slc-heart ${saved ? "slc-heart--on" : ""}`}
          onClick={(e) => {
            e.stopPropagation();
            onSave();
          }}
          aria-label={saved ? `Remove ${product.name} from saved` : `Save ${product.name}`}
          aria-pressed={saved}
        >
          <Heart size={14} />
        </button>
        {available &&
          (inCart > 0 ? (
            <div className='slc-stepper' onClick={(e) => e.stopPropagation()} role='group' aria-label={`${inCart} in cart`}>
              <button type='button' onClick={() => onStep(-1)} aria-label={`One less ${product.name}`}>
                <Minus size={13} />
              </button>
              <b>{inCart}</b>
              <button type='button' onClick={() => onStep(1)} aria-label={`One more ${product.name}`}>
                <Plus size={13} />
              </button>
            </div>
          ) : (
            <button
              className='slc-add-btn'
              onClick={(e) => {
                e.stopPropagation();
                onStep(1);
              }}
              aria-label={`Add ${product.name} to cart`}
            >
              <Plus size={15} />
            </button>
          ))}
        {!available && <div className='slc-card-outofstock'>Out of stock</div>}
      </div>
      <div className='slc-card-price'>
        {formatPrice(price)}
        {off > 0 && <s>{formatPrice(product.unitPrice)}</s>}
      </div>
      <div className='slc-card-name'>{product.name}</div>
      {(few || pickupOnly) && (
        <div className='slc-card-tags'>
          {few && available && <span className='slc-tag slc-tag--few'>Only {few} left</span>}
          {pickupOnly && <span className='slc-tag'>Pickup only</span>}
        </div>
      )}
    </div>
  );
}
