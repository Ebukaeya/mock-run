/*
  Online orders on the marketplace store page: API calls and what this
  device remembers (cart, the customer's details, their orders).
  Server: storeOnlineOrders/public (see server/SETUP.md).
*/

const API = () => `${process.env.REACT_APP_Back_end_api_root}/storeOnlineOrders/public`;

/* Where the store page lives in your router (used for "Back to the store"). Change if yours differs. */
export const storePath = (storeID) => `/stores/${storeID}`; // your store page route: /stores/:storeID
export const trackPath = (orderNumber, token) => `/order/${orderNumber}?t=${token}`;

/* Product pages: /product/amstel-malt-500ml-6996dbd443173b048606bdce (name, then the product ID).
   Only the ID at the end is used to find the product, so renaming a product never breaks old links. */
export const slugify = (name = "") =>
  String(name)
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80) || "product";
export const productPath = (product) => `/product/${slugify(product.name)}-${product._id}`;
export const productUrl = (product) => `${window.location.origin}${productPath(product)}`;
export const idFromProductSlug = (slug = "") => (/([a-f0-9]{24})$/i.exec(String(slug)) || [])[1] || null;

const request = async (path, { method = "GET", body } = {}) => {
  let res;
  try {
    res = await fetch(API() + path, {
      method,
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch (_) {
    const err = new Error("No internet connection. Check your network and try again.");
    err.offline = true;
    throw err;
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.message || "Something went wrong. Please try again.");
    err.status = res.status;
    err.field = data.field || null;
    err.problems = data.problems || [];
    throw err;
  }
  return data;
};

/* ───────── API ───────── */
export const getCheckoutInfo = (storeID) => request(`/stores/${storeID}/checkout`);
export const quoteOrder = (storeID, { fulfilment, items }) => request(`/stores/${storeID}/quote`, { method: "POST", body: { fulfilment, items } });
export const placeOrder = (storeID, body) => request(`/stores/${storeID}/orders`, { method: "POST", body });

const q = (token) => `?t=${encodeURIComponent(token || "")}`;
export const getOrder = (orderNumber, token) => request(`/orders/${orderNumber}${q(token)}`);
export const verifyOrderPayment = (orderNumber, token) => request(`/orders/${orderNumber}/verify${q(token)}`, { method: "POST", body: {} });
export const payAgain = (orderNumber, token, method) => request(`/orders/${orderNumber}/pay${q(token)}`, { method: "POST", body: { method } });
export const cancelOrder = (orderNumber, token, reason) => request(`/orders/${orderNumber}/cancel${q(token)}`, { method: "POST", body: { reason } });
export const confirmReceived = (orderNumber, token) => request(`/orders/${orderNumber}/received${q(token)}`, { method: "POST", body: {} });
export const reportProblem = (orderNumber, token, reason, details) =>
  request(`/orders/${orderNumber}/dispute${q(token)}`, { method: "POST", body: { reason, details } });
export const rateOrder = (orderNumber, token, stars, comment) =>
  request(`/orders/${orderNumber}/rate${q(token)}`, { method: "POST", body: { stars, comment } });
/* Returns: items [{ item (order line itemID), qty }] */
export const requestReturn = (orderNumber, token, { items, reason, details }) =>
  request(`/orders/${orderNumber}/returns${q(token)}`, { method: "POST", body: { items, reason, details } });
export const cancelReturn = (orderNumber, token, returnID) =>
  request(`/orders/${orderNumber}/returns/${returnID}/cancel${q(token)}`, { method: "POST", body: {} });

export const getReviews = (storeID, page = 1) => request(`/stores/${storeID}/reviews?page=${page}`);
export const getProduct = (productID) => request(`/products/${productID}`);
export const getProductPage = (productID) => request(`/products/${productID}/page`); // { product, store, related }

/* "3 hours", "45 minutes", "2 days" */
export const windowText = (minutes) => {
  const m = Math.max(1, Math.round(Number(minutes) || 0));
  if (m < 60) return `${m} minute${m === 1 ? "" : "s"}`;
  if (m < 2880) {
    const h = Math.round(m / 6) / 10;
    return `${h} hour${h === 1 ? "" : "s"}`;
  }
  const d = Math.round(m / 1440);
  return `${d} day${d === 1 ? "" : "s"}`;
};

/* "today, 4:30 PM" · "tomorrow, 9:00 AM" · "Tue 25 Nov, 2:00 PM" */
export const dueText = (date) => {
  if (!date) return "";
  const d = new Date(date);
  const now = new Date();
  const time = d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  const day = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((day(d) - day(now)) / 864e5);
  if (diff === 0) return `today, ${time}`;
  if (diff === 1) return `tomorrow, ${time}`;
  return `${d.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })}, ${time}`;
};

/* Product photos as shown online. Every Cloudinary photo is sent sized and compressed:
     f_auto,q_auto,c_limit,w_<width>   WebP/AVIF where the browser takes it, quality picked by
                                       Cloudinary so it looks the same, never made bigger
   widths: 200 small thumbnails · 600 cards, sheets, cart (default) · 1200 the product page's big photo.
   With product.removeBackground on, it's the app's "Online" preview link instead (noBgUrl:
   e_background_removal/f_webp,q_auto,w_600), always at 600 so Cloudinary processes each
   photo once and it's ready by the time customers see it. Full screen shows the original
   upload (originalPhotos). Videos, photos hosted elsewhere and StoreLense's default
   placeholder (no background removal) are handled safely; doing it twice changes nothing.
   The server does the same (onlinePhoto in onlineOrderConfig.js). */
const VIDEO_URL = /\.(mp4|webm|mov|m4v)(\?.*)?$/i;
const CLOUDINARY_PHOTO = /res\.cloudinary\.com\/[^/]+\/image\/upload\//;
const PLACEHOLDER_PHOTO = /download_bvjych/; // StoreLense's default "no photo yet" image
const TRANSFORMED = /\/image\/upload\/(e_background_removal\/[^/]+|f_auto,q_auto[^/]*)\//;
const noBg = (width) => `e_background_removal/f_webp,q_auto,w_${width}`;
const sized = (width) => `f_auto,q_auto,c_limit,w_${width}`;

export const onlinePhoto = (url, removeBackground, width = 600) => {
  if (typeof url !== "string" || VIDEO_URL.test(url) || !CLOUDINARY_PHOTO.test(url) || TRANSFORMED.test(url)) return url;
  const step = removeBackground && !PLACEHOLDER_PHOTO.test(url) ? noBg(600) : sized(width);
  return url.replace("/image/upload/", `/image/upload/${step}/`);
};
export const onlinePhotos = (product, width = 600) =>
  (Array.isArray(product?.productImage) ? product.productImage : []).map((u) => onlinePhoto(u, product?.removeBackground, width));
export const mainPhoto = (product, width = 600) => onlinePhotos(product, width).find((u) => typeof u === "string" && !VIDEO_URL.test(u)) || null;

/* the original upload behind a sized or background-removed link (full screen, fallback) */
export const originalPhoto = (url) => (typeof url === "string" ? url.replace(TRANSFORMED, "/image/upload/") : url);
export const originalPhotos = (product) => (Array.isArray(product?.productImage) ? product.productImage : []).map(originalPhoto);

/*
  <img onError={onPhotoError} />: if a sized or background-removed link fails, show the
  original upload straight away. Background removal answers 423 (Locked) the first time
  while Cloudinary processes the photo (a few seconds), so for those the clean photo is
  tried again after 4s, then 10s.
*/
export const onPhotoError = (event) => {
  const img = event.currentTarget;
  const failed = img.dataset.cleanSrc || img.getAttribute("src") || "";
  if (!TRANSFORMED.test(failed)) return;
  img.src = originalPhoto(failed);
  if (!failed.includes("e_background_removal")) return; // a sized photo: the original is fine
  const tries = Number(img.dataset.cleanTries || 0);
  img.dataset.cleanSrc = failed;
  if (tries >= 2) return; // still not ready: keep the original
  img.dataset.cleanTries = String(tries + 1);
  setTimeout(
    () => {
      if (!img.isConnected) return;
      const probe = new Image();
      probe.onload = () => img.isConnected && (img.src = failed);
      probe.onerror = () => img.isConnected && onPhotoError({ currentTarget: img });
      probe.src = failed;
    },
    tries === 0 ? 4000 : 10000,
  );
};

export const isVideo = (url = "") => /\.(mp4|webm|mov|m4v)(\?.*)?$/i.test(String(url));

/* One visit per store per device per day */
export const countVisit = (storeID) => {
  try {
    const key = `slm_visit_${storeID}`;
    const today = new Date().toDateString();
    if (localStorage.getItem(key) === today) return;
    localStorage.setItem(key, today);
  } catch (_) {
    /* storage blocked: still count */
  }
  fetch(`${API()}/stores/${storeID}/visit`, { method: "POST", keepalive: true }).catch(() => {});
};

/* ───────── This device ───────── */
const read = (key, fallback) => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (_) {
    return fallback;
  }
};
const write = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (_) {
    /* full or blocked: ignore */
  }
};

/* Cart per store (survives the trip to Paystack and back) */
export const loadCart = (storeID) => read(`slm_cart_${storeID}`, []);
export const saveCart = (storeID, cart) => write(`slm_cart_${storeID}`, cart);

/* The customer's details, filled in for next time */
export const loadCustomer = () => read("slm_customer", { name: "", phone: "", email: "", address: "", landmark: "" });
export const saveCustomer = (c) => write("slm_customer", c);

/* Orders placed on this device: [{ orderNumber, token, storeID, storeName, total, currency, at, items: [{ productID, subUnitId, qty }] }] */
export const loadMyOrders = (storeID = null) => {
  const all = read("slm_orders", []);
  return storeID ? all.filter((o) => String(o.storeID) === String(storeID)) : all;
};
export const rememberOrder = (entry) => {
  const list = read("slm_orders", []);
  const before = list.find((o) => o.orderNumber === entry.orderNumber);
  const all = list.filter((o) => o.orderNumber !== entry.orderNumber);
  write("slm_orders", [{ ...before, ...entry, items: entry.items || before?.items || [] }, ...all].slice(0, 30));
};

/* Saved items (heart) and recently viewed, per store: product IDs, newest first */
export const loadSaved = (storeID) => read(`slm_saved_${storeID}`, []);
export const toggleSaved = (storeID, productID) => {
  const id = String(productID);
  const list = loadSaved(storeID);
  const next = list.includes(id) ? list.filter((x) => x !== id) : [id, ...list].slice(0, 100);
  write(`slm_saved_${storeID}`, next);
  return next;
};
export const loadViewed = (storeID) => read(`slm_viewed_${storeID}`, []);
export const rememberViewed = (storeID, productID) => {
  const id = String(productID);
  const next = [id, ...loadViewed(storeID).filter((x) => x !== id)].slice(0, 12);
  write(`slm_viewed_${storeID}`, next);
  return next;
};

export const newClientOrderID = () =>
  typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

/* Price shown on the page: online price, else the sale price when on sale, else the shop price (same rule as the server) */
export const onlinePriceOf = (product, subUnit = null) => {
  if (subUnit) return Number(subUnit.sellingPrice || 0);
  if (product.onlinePrice != null && Number(product.onlinePrice) > 0) return Number(product.onlinePrice);
  if (product.onSales && Number(product.discountPrice) > 0) return Number(product.discountPrice);
  return Number(product.unitPrice || 0);
};

/* Delivery fee (same rule as the server): a product's own fee (more than 0) replaces the
   store's; every other product uses the store's. One delivery per order, so the order
   pays the highest. null when nothing is known yet (no store fee, no own fees). */
export const ownDeliveryFee = (product) => {
  const fee = Number(product?.deliveryFee);
  return Number.isFinite(fee) && fee > 0 ? fee : null;
};
export const itemDeliveryFee = (product, storeFee) => ownDeliveryFee(product) ?? (storeFee != null ? Number(storeFee) || 0 : null);
export const deliveryFeeOf = (products, storeFee) => {
  const fees = (products || []).map((p) => itemDeliveryFee(p, storeFee)).filter((f) => f != null);
  if (!fees.length) return storeFee != null ? Number(storeFee) || 0 : null;
  return Math.max(...fees);
};

/* Cart on this device, for pages outside the store page (the product page): same lines as the store page */
/* ───────── Sizes and colours ─────────
   From the product form: selectedSizes (["S","M"]) and selectedColors (["black","navy"]).
   The customer picks one of each; the server checks them (priceLines). */
const COLOR_HEX = {
  black: "#111827",
  white: "#ffffff",
  grey: "#9ca3af",
  gray: "#9ca3af",
  silver: "#c0c4cc",
  red: "#dc2626",
  crimson: "#b91c3c",
  maroon: "#7f1d1d",
  pink: "#f472b6",
  fuchsia: "#d946ef",
  magenta: "#c026d3",
  purple: "#7e22ce",
  violet: "#8b5cf6",
  lavender: "#c4b5fd",
  orchid: "#da70d6",
  plum: "#8e4585",
  indigo: "#4338ca",
  navy: "#1e3a8a",
  blue: "#2563eb",
  azure: "#38bdf8",
  cyan: "#06b6d4",
  aqua: "#22d3ee",
  teal: "#0f766e",
  green: "#16a34a",
  mint: "#86efac",
  lime: "#84cc16",
  olive: "#6b7a1e",
  yellow: "#facc15",
  gold: "#d4a017",
  orange: "#f97316",
  coral: "#fb7185",
  salmon: "#fa8072",
  brown: "#7c4a2d",
  tan: "#d2b48c",
  khaki: "#c3b091",
  beige: "#e8dcc4",
};
export const colorHexOf = (name = "") => COLOR_HEX[String(name).toLowerCase()] || (/^#[0-9a-f]{3,8}$/i.test(name) ? name : "#d5deea");
const uniq = (list) => [...new Set(list)];
export const productOptions = (product) => ({
  sizes:
    product?.sizeApplicability !== false && Array.isArray(product?.selectedSizes)
      ? uniq(product.selectedSizes.map((x) => String(x?.code || x?.name || x).trim()).filter(Boolean))
      : [],
  colors:
    product?.colorApplicability !== false && Array.isArray(product?.selectedColors)
      ? uniq(product.selectedColors.map((x) => String(x?.name || x).trim()).filter(Boolean))
      : [],
});
export const hasOptions = (product) => {
  const o = productOptions(product);
  return o.sizes.length > 0 || o.colors.length > 0;
};
const capFirst = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
/* "Size M · Black" */
export const optionsLabel = (o) => [o?.size && `Size ${o.size}`, o?.color && capFirst(o.color)].filter(Boolean).join(" · ");
/* one cart line per product + unit + size + colour */
export const lineIdOf = (product, subUnit = null, options = null) =>
  [String(product._id), subUnit?.id, options?.size && `s:${options.size}`, options?.color && `c:${options.color}`].filter(Boolean).join("-");

/* A description saved by the product editor (HTML) as plain text: link previews, short lines */
export const plainText = (html = "") =>
  String(html)
    .replace(/<\/(p|li|h\d)>/gi, " ")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim();

export const addToStoredCart = (storeID, product, qty, subUnit = null, options = null) => {
  const lineId = lineIdOf(product, subUnit, options);
  const cart = loadCart(storeID);
  const existing = cart.find((it) => it.lineId === lineId);
  const next = existing
    ? cart.map((it) => (it.lineId === lineId ? { ...it, qty: it.qty + qty } : it))
    : [...cart, { lineId, product, subUnit: subUnit || null, options: options || null, qty, unitPrice: onlinePriceOf(product, subUnit) }];
  saveCart(storeID, next);
  return next;
};

/* Share a product: the phone's share sheet, else copy the link → "shared" | "copied" | null */
export const shareProduct = async (product, storeName = "") => {
  const url = productUrl(product);
  try {
    if (navigator.share) {
      await navigator.share({ title: product.name, text: storeName ? `${product.name} at ${storeName} on StoreLense` : product.name, url });
      return "shared";
    }
    await navigator.clipboard.writeText(url);
    return "copied";
  } catch (_) {
    return null; // closed the share sheet, or the clipboard is blocked
  }
};

/* Is the store published on the StoreLense marketplace? (store.isPublishedOnline, default false).
   Only true counts as published, the same rule as the server (isStorePublished). */
export const isStoreOnline = (store) => Boolean(store) && [true, "true", 1, "1"].includes(store.isPublishedOnline);

export const canDeliver = (product) => product.canBeDelivered !== false && product.onlineSettings?.deliveryScope !== "pickupOnly";

export const money = (currency, amount) => `${currency || "₦"}${Number(amount || 0).toLocaleString("en-NG", { maximumFractionDigits: 2 })}`;
