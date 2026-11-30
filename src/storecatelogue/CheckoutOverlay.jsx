import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X, ArrowLeft, Truck, Store, CreditCard, Landmark, Banknote, Check, AlertTriangle, Lock, Timer, ShieldCheck } from "lucide-react";
import { canDeliver, loadCustomer, money, newClientOrderID, placeOrder, quoteOrder, saveCustomer, windowText, deliveryFeeOf, optionsLabel } from "./orderApi";
import { openPaystackInline } from "./paystackInline";
import "./CheckoutOverlay.css";

/*
  Checkout: delivery or pickup, the customer's details, how to pay, then the
  order is placed. Online payments open Paystack's overlay on top of the page;
  closing it brings the customer back here with the order kept, and Pay opens
  it again. If the overlay can't load, Paystack's own page is used instead. Prices and fees always come from the server (quote).
  Prefix: sco-

  Props:
    store       store document (storeName, storeAddress, _id)
    cart        cart lines from StoreCatalogue
    currency
    info        { serviceFee, serviceFeeNote, deliveryFee, paymentMethods, acceptsOnlineOrders, returns } from getCheckoutInfo
    onBack()    back to the cart
    onClose()
    onCartProblems(problems)   items that changed (out of stock, fewer left…)
    onPlaced({ order, trackingToken, payUrl, paid })   paid: true after the overlay took the payment
*/

const PAY_ICONS = { card: CreditCard, transfer: Landmark, payOnDelivery: Banknote };

const TERMS_URL = "https://www.storelense.com/terms";
const PRIVACY_URL = "https://www.storelense.com/data-policy";

const linesOf = (cart) =>
  cart.map((it) => ({
    productID: it.product._id,
    subUnitId: it.subUnit?.id || null,
    size: it.options?.size || null,
    color: it.options?.color || null,
    qty: it.qty,
  }));

export default function CheckoutOverlay({ store, cart, currency = "₦", info, onBack, onClose, onCartProblems, onPlaced }) {
  const saved = useMemo(loadCustomer, []);
  const deliverable = cart.every((it) => canDeliver(it.product));
  const [fulfilment, setFulfilment] = useState(deliverable ? "delivery" : "pickup");
  const [form, setForm] = useState({
    name: saved.name || "",
    phone: saved.phone || "",
    email: saved.email || "",
    address: saved.address || "",
    landmark: saved.landmark || "",
    instructions: "",
    note: "",
  });
  const [method, setMethod] = useState(info?.paymentMethods?.[0]?.id || "");
  const [quote, setQuote] = useState(null);
  const [quoting, setQuoting] = useState(true);
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState("");
  const [fieldError, setFieldError] = useState({});
  const [showNote, setShowNote] = useState(false);
  const clientOrderID = useRef(newClientOrderID());
  const [unpaid, setUnpaid] = useState(null); // placed, Paystack closed without paying: Pay opens it again
  const fmt = (n) => money(currency, n);
  /* before the server's quote: each item's own delivery fee, else the store's (the server has the final say) */
  const estimatedFee = deliveryFeeOf(
    cart.map((it) => it.product),
    info?.deliveryFee ?? store.deliveryFee ?? null,
  );

  /* the server's prices, fees and stock check */
  useEffect(() => {
    let alive = true;
    setQuoting(true);
    quoteOrder(store._id, { fulfilment, items: linesOf(cart) })
      .then((q) => alive && (setQuote(q), setError("")))
      .catch((e) => alive && setError(e.message))
      .finally(() => alive && setQuoting(false));
    return () => {
      alive = false;
    };
  }, [store._id, fulfilment, cart]);

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && !placing && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, placing]);

  const set = (k) => (e) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    setFieldError((fe) => ({ ...fe, [k]: null }));
  };

  const problems = quote?.problems || [];
  const amounts = quote?.amounts;
  const methods = info?.paymentMethods || [];
  const online = method === "card" || method === "transfer";

  const validate = () => {
    const fe = {};
    if (!form.name.trim()) fe.name = "Add your name";
    if (!/^\+?[0-9][0-9 ()-]{6,19}$/.test(form.phone.trim())) fe.phone = "Add a phone number the store can call";
    if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) fe.email = "Check your email address";
    if (fulfilment === "delivery" && !form.address.trim()) fe.address = "Where should it be delivered?";
    if (!method) fe.payment = "Choose how you'll pay";
    setFieldError(fe);
    return Object.keys(fe).length === 0;
  };

  /* Paystack's overlay for an order already placed */
  const pay = async (res) => {
    setPlacing(true);
    setError("");
    try {
      const result = await openPaystackInline(res.accessCode);
      if (result === "success") {
        onPlaced({ ...res, paid: true });
        return;
      }
      setUnpaid(res); // closed without paying
      setPlacing(false);
    } catch (_) {
      window.location.href = res.payUrl; // the overlay couldn't open: Paystack's page
    }
  };

  const submit = async (e) => {
    e?.preventDefault();
    if (unpaid) return pay(unpaid);
    if (placing || quoting || problems.length) return;
    if (!validate()) return;
    setPlacing(true);
    setError("");
    saveCustomer({ name: form.name.trim(), phone: form.phone.trim(), email: form.email.trim(), address: form.address.trim(), landmark: form.landmark.trim() });
    try {
      const res = await placeOrder(store._id, {
        clientOrderID: clientOrderID.current,
        customer: { name: form.name.trim(), phone: form.phone.trim(), email: form.email.trim() || null },
        fulfilment,
        delivery:
          fulfilment === "delivery"
            ? { address: form.address.trim(), landmark: form.landmark.trim() || null, instructions: form.instructions.trim() || null }
            : null,
        note: form.note.trim() || null,
        items: linesOf(cart),
        payment: { method },
      });
      if (res.payUrl && res.accessCode) return pay(res);
      onPlaced(res);
    } catch (err) {
      setPlacing(false);
      if (err.problems?.length) {
        setQuote((q) => ({ ...q, problems: err.problems }));
        onCartProblems?.(err.problems);
      }
      if (err.field) setFieldError((fe) => ({ ...fe, [err.field]: err.message }));
      setError(err.message);
    }
  };

  const nameOf = (p) => {
    const name = p.name || cart.find((it) => String(it.product._id) === String(p.productID))?.product.name || "An item";
    const opts = optionsLabel({ size: p.size, color: p.color });
    return opts ? `${name} (${opts})` : name;
  };

  return createPortal(
    <div className='sco-overlay' onClick={() => !placing && onClose()}>
      <form className='sco-sheet' onClick={(e) => e.stopPropagation()} onSubmit={submit} role='dialog' aria-label='Checkout' noValidate>
        <div className='sco-handle' />
        <div className='sco-header'>
          <button type='button' className='sco-icon' onClick={onBack} aria-label='Back to cart' disabled={placing}>
            <ArrowLeft size={18} />
          </button>
          <h2>Checkout</h2>
          <button type='button' className='sco-icon' onClick={onClose} aria-label='Close' disabled={placing}>
            <X size={18} />
          </button>
        </div>

        <div className='sco-body'>
          {/* Delivery or pickup */}
          <section className='sco-section'>
            <h3>How do you want it?</h3>
            <div className='sco-seg'>
              <button
                type='button'
                className={`sco-segBtn${fulfilment === "delivery" ? " sco-segBtn--on" : ""}`}
                onClick={() => setFulfilment("delivery")}
                disabled={!deliverable}
              >
                <Truck size={18} />
                <span>
                  <b>Delivery</b>
                  <small>
                    {!deliverable
                      ? "Not for every item"
                      : amounts && fulfilment === "delivery"
                        ? fmt(amounts.deliveryFee)
                        : estimatedFee != null
                          ? fmt(estimatedFee)
                          : "To your address"}
                  </small>
                </span>
              </button>
              <button type='button' className={`sco-segBtn${fulfilment === "pickup" ? " sco-segBtn--on" : ""}`} onClick={() => setFulfilment("pickup")}>
                <Store size={18} />
                <span>
                  <b>Pickup</b>
                  <small>Free, from the store</small>
                </span>
              </button>
            </div>
            {quote?.deliveryWindowMinutes > 0 && (
              <p className='sco-promise'>
                <Timer size={14} />
                {fulfilment === "pickup" ? "Ready for pickup within " : "Delivered within "}
                <b>{windowText(quote.deliveryWindowMinutes)}</b>
                {method === "payOnDelivery" ? " of ordering" : " of payment"}
              </p>
            )}
            {!deliverable && <p className='sco-hint'>Some items in your cart can only be picked up from the store.</p>}
            {fulfilment === "pickup" && store.storeAddress && (
              <p className='sco-hint'>Collect it at {store.storeAddress}. The store tells you when it's ready.</p>
            )}
          </section>

          {/* Details */}
          <section className='sco-section'>
            <h3>Your details</h3>
            <Field label='Full name' error={fieldError.name}>
              <input value={form.name} onChange={set("name")} autoComplete='name' placeholder='e.g. Ada Obi' />
            </Field>
            <div className='sco-two'>
              <Field label='Phone number' error={fieldError.phone}>
                <input value={form.phone} onChange={set("phone")} autoComplete='tel' inputMode='tel' placeholder='0803 123 4567' />
              </Field>
              <Field label='Email' optional error={fieldError.email}>
                <input value={form.email} onChange={set("email")} autoComplete='email' inputMode='email' placeholder='We’ll email your order details' />
              </Field>
            </div>
            {fulfilment === "delivery" && (
              <>
                <Field label='Delivery address' error={fieldError.address}>
                  <textarea
                    value={form.address}
                    onChange={set("address")}
                    autoComplete='street-address'
                    rows={2}
                    placeholder='House number, street, area, city'
                  />
                </Field>
                <div className='sco-two'>
                  <Field label='Landmark' optional>
                    <input value={form.landmark} onChange={set("landmark")} placeholder='e.g. Opposite First Bank' />
                  </Field>
                  <Field label='Instructions for the rider' optional>
                    <input value={form.instructions} onChange={set("instructions")} placeholder='e.g. Call when you arrive' />
                  </Field>
                </div>
              </>
            )}
            {!showNote ? (
              <button type='button' className='sco-link' onClick={() => setShowNote(true)}>
                + Add a note for the store
              </button>
            ) : (
              <Field label='Note for the store' optional>
                <textarea value={form.note} onChange={set("note")} rows={2} placeholder='Anything the store should know' />
              </Field>
            )}
          </section>

          {/* Payment */}
          <section className='sco-section'>
            <h3>Pay with</h3>
            {methods.length === 0 && <p className='sco-hint'>This store isn't taking online orders right now.</p>}
            <div className='sco-pay' role='radiogroup' aria-label='Payment method'>
              {methods.map((m) => {
                const Icon = PAY_ICONS[m.id] || CreditCard;
                return (
                  <button
                    type='button'
                    key={m.id}
                    role='radio'
                    aria-checked={method === m.id}
                    className={`sco-payOpt${method === m.id ? " sco-payOpt--on" : ""}`}
                    onClick={() => (setMethod(m.id), setFieldError((fe) => ({ ...fe, payment: null })))}
                  >
                    <span className='sco-payIcon'>
                      <Icon size={18} />
                    </span>
                    <span className='sco-payText'>
                      <b>{m.id === "payOnDelivery" && fulfilment === "pickup" ? "Pay at pickup" : m.label}</b>
                      <small>{m.id === "payOnDelivery" && fulfilment === "pickup" ? "Cash, POS or transfer when you collect it" : m.hint}</small>
                    </span>
                    <i className='sco-radio'>{method === m.id && <Check size={12} strokeWidth={3} />}</i>
                  </button>
                );
              })}
            </div>
            {fieldError.payment && <span className='sco-err'>{fieldError.payment}</span>}
            {online && (
              <p className='sco-secure'>
                <Lock size={13} /> Paid securely with Paystack. StoreLense holds the money until your order is delivered.
              </p>
            )}
          </section>

          {/* Changes to the cart */}
          {problems.length > 0 && (
            <div className='sco-problems'>
              <AlertTriangle size={17} />
              <div>
                <b>Some items changed</b>
                <ul>
                  {problems.map((p, i) => (
                    <li key={`${p.productID}-${i}`}>
                      {nameOf(p)}: {p.reason}
                    </li>
                  ))}
                </ul>
                <button type='button' className='sco-link' onClick={onBack}>
                  Update your cart
                </button>
              </div>
            </div>
          )}

          {/* Summary */}
          <section className='sco-summary'>
            <Row label={`Items (${cart.reduce((n, it) => n + it.qty, 0)})`} value={amounts ? fmt(amounts.subtotal) : "…"} />
            {fulfilment === "delivery" && <Row label='Delivery' value={amounts ? fmt(amounts.deliveryFee) : "…"} />}
            <Row
              label='Service fee'
              value={amounts ? fmt(amounts.serviceFee) : "…"}
              hint={info?.serviceFeeNote || "StoreLense marketplace fee: secure payments, tracking and support"}
            />
            <div className='sco-total'>
              <span>Total</span>
              <b>{amounts ? fmt(amounts.total) : "…"}</b>
            </div>
          </section>

          {unpaid && (
            <p className='sco-unpaid' role='status'>
              <Lock size={15} />
              <span>
                Payment not finished. Order <b>{unpaid.order?.orderNumber}</b> is saved; tap <b>Pay</b> to finish paying. Changes made here now won't apply to
                it: to change it, close checkout and order again.
              </span>
            </p>
          )}

          {error && !problems.length && (
            <p className='sco-error' role='alert'>
              <AlertTriangle size={15} /> {error}
            </p>
          )}
        </div>

        <div className='sco-foot'>
          <button type='submit' className='sco-place' disabled={placing || (!unpaid && (quoting || !amounts || problems.length > 0 || !methods.length))}>
            {placing ? (
              <span className='sco-spin' aria-label='Placing order' />
            ) : unpaid ? (
              `Pay ${fmt(unpaid.order?.amounts?.total ?? amounts?.total ?? 0)}` /* the saved order's own total */
            ) : online ? (
              `Pay ${amounts ? fmt(amounts.total) : ""}`
            ) : (
              `Place order · ${amounts ? fmt(amounts.total) : ""}`
            )}
          </button>
          <p className='sco-agree'>
            <ShieldCheck size={14} />
            <span>
              Secure checkout. By placing this order you agree to StoreLense's{" "}
              <a href={TERMS_URL} target='_blank' rel='noopener noreferrer'>
                Terms of Service
              </a>{" "}
              and{" "}
              <a href={PRIVACY_URL} target='_blank' rel='noopener noreferrer'>
                Privacy Policy
              </a>
              .
            </span>
          </p>
          <p className='sco-terms'>
            You can report a problem within 48 hours of delivery.
            {info?.returns?.allowed ? ` ${store.storeName} takes returns within ${info.returns.days} days of delivery.` : ""} The service fee isn't refundable
            once the order is delivered.
          </p>
        </div>
      </form>
    </div>,
    document.body,
  );
}

function Field({ label, optional, error, children }) {
  return (
    <label className={`sco-field${error ? " sco-field--bad" : ""}`}>
      <span className='sco-label'>
        {label} {optional && <em>optional</em>}
      </span>
      {children}
      {error && <span className='sco-err'>{error}</span>}
    </label>
  );
}

function Row({ label, value, hint }) {
  return (
    <div className='sco-row'>
      <span>
        {label}
        {hint && <small>{hint}</small>}
      </span>
      <b>{value}</b>
    </div>
  );
}
