import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Clock,
  Package,
  Truck,
  Store,
  CircleCheck,
  AlertTriangle,
  ShieldAlert,
  XCircle,
  Phone,
  MessageCircle,
  Copy,
  Star,
  CreditCard,
  MapPin,
  ChevronDown,
  RefreshCw,
  X,
  Bike,
  ChevronRight,
  Timer,
} from "lucide-react";
import Loader from "./storelensSpiner/StorelenseSpinner";
import Footer from "../component/Footer";
import ProductPeekOverlay from "./ProductPeekOverlay";
import {
  cancelOrder,
  cancelReturn,
  confirmReceived,
  dueText,
  getOrder,
  money,
  optionsLabel,
  payAgain,
  rateOrder,
  rememberOrder,
  reportProblem,
  requestReturn,
  storePath,
  verifyOrderPayment,
} from "./orderApi";
import TrackingReturns from "./TrackingReturns";
import StatusRing from "./StatusRing";
import PickupCodeCard from "./PickupCodeCard";
import { openPaystackInline } from "./paystackInline";
import "./OrderTracking.css";

/*
  The customer's order page: /order/:orderNumber?t=<trackingToken>
  Paystack sends the customer back here with ?reference=…; the page then asks
  the server to check the payment. Refreshes itself while the order is open.
  Prefix: sot-
*/

const DISPUTE_REASONS = ["Item missing", "Wrong item", "Damaged or spoilt", "Not delivered", "Not as described", "Something else"];
const CANCEL_REASONS = ["Ordered by mistake", "Taking too long", "Found it elsewhere", "Want to change my order", "Something else"];
const LIVE_STATUSES = ["pending", "shipped", "dispute", "query"];

const when = (d) => (d ? new Date(d).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "");
const timeLeft = (until, now) => {
  const ms = new Date(until) - now;
  if (ms <= 0) return null;
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  if (h >= 48) return `${Math.floor(h / 24)}d ${h % 24}h`;
  return h > 0 ? `${h}h ${m}m` : `${m} min`;
};

/* What the big card at the top says */
const heroOf = (o) => {
  const pickup = o.fulfilment === "pickup";
  if (o.status === "cancelled")
    return {
      tone: "bad",
      Icon: XCircle,
      title: "Order cancelled",
      text: !o.cancel?.reason
        ? "This order was cancelled."
        : o.cancel.by === "store"
          ? `The store said: ${o.cancel.reason}`
          : o.cancel.by === "customer"
            ? `You cancelled it: ${o.cancel.reason}`
            : o.cancel.reason,
    };
  if (o.status === "dispute")
    return {
      tone: "warn",
      Icon: AlertTriangle,
      title: "Problem reported",
      text: "StoreLense is looking into it and will contact you. The store won't be paid until it's sorted.",
    };
  if (o.status === "query")
    return { tone: "warn", Icon: ShieldAlert, title: "Under review", text: "StoreLense is checking this order. We'll contact you if we need anything." };
  if (o.awaitingPayment)
    return {
      tone: "warn",
      Icon: CreditCard,
      title: o.payment.status === "failed" ? "Payment didn't go through" : "Waiting for your payment",
      text: "The store gets your order once it's paid.",
    };
  if (o.status === "delivered" && o.completedAt)
    return {
      tone: "ok",
      Icon: CircleCheck,
      title: "Order complete",
      text: `${pickup ? "Collected" : "Delivered"} ${when(o.deliveredAt)}. Thank you for your order.`,
    };
  if (o.status === "delivered")
    return { tone: "ok", Icon: CircleCheck, title: pickup ? "Collected" : "Delivered", text: `${when(o.deliveredAt)}. Check everything is right.` };
  if (o.status === "shipped")
    return pickup
      ? { tone: "blue", Icon: Store, title: "Ready for pickup", text: "Collect it from the store." }
      : { tone: "blue", Icon: Truck, title: "On the way", text: o.rider ? `${o.rider.name} is bringing your order.` : "Your order has left the store." };
  if (o.preparingAt) return { tone: "blue", Icon: Package, title: "Being prepared", text: `${o.storeName} is getting your order ready.` };
  return { tone: "blue", Icon: Clock, title: "Order placed", text: `Waiting for ${o.storeName} to start on it.` };
};

/* The progress steps */
const stepsOf = (o) => {
  const at = (status) => o.timeline.find((t) => t.status === status)?.at;
  const pickup = o.fulfilment === "pickup";
  const steps = [{ key: "placed", label: "Order placed", at: o.createdAt, done: true }];
  if (o.payment.method !== "payOnDelivery")
    steps.push({
      key: "paid",
      label: "Paid",
      at: o.payment.paidAt,
      done: o.payment.status === "paid" || o.payment.status === "refunded" || o.payment.status === "refundPending",
    });
  steps.push({
    key: "preparing",
    label: "Preparing",
    at: o.preparingAt,
    done: Boolean(o.preparingAt) || ["shipped", "delivered"].includes(o.status) || Boolean(o.shippedAt),
  });
  steps.push({ key: "shipped", label: pickup ? "Ready for pickup" : "On the way", at: o.shippedAt, done: Boolean(o.shippedAt) });
  steps.push({ key: "delivered", label: pickup ? "Collected" : "Delivered", at: o.deliveredAt || at("delivered"), done: Boolean(o.deliveredAt) });
  return steps;
};

const paidText = (o) => {
  const p = o.payment;
  if (p.method === "payOnDelivery") {
    if (o.fulfilment === "pickup") return p.status === "collected" ? "Paid at pickup" : "Pay at pickup (cash, POS or transfer)";
    return p.status === "collected" ? "Paid on delivery" : "Pay on delivery (cash or POS)";
  }
  if (p.status === "paid") return `Paid online${p.channel === "bank_transfer" ? " by bank transfer" : ""}`;
  if (p.status === "refunded") return "Refunded";
  if (p.status === "refundPending") return "Refund on the way";
  return "Not paid yet";
};

export default function OrderTracking() {
  /* links from WhatsApp sent while the template's button had "{{1}}" typed into its URL: /order/{{1}}SL-24QJHY */
  const orderNumber = String(useParams().orderNumber || "")
    .replace(/^(%7B%7B|\{\{)\d+(%7D%7D|\}\})/i, "")
    .trim();
  const navigate = useNavigate();
  const location = useLocation();
  const params = useMemo(() => new URLSearchParams(location.search), []); // eslint-disable-line react-hooks/exhaustive-deps
  const token = params.get("t");
  const reference = params.get("reference") || params.get("trxref");

  const [order, setOrder] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(""); // which action is running
  const [notice, setNotice] = useState("");
  const [sheet, setSheet] = useState(null); // dispute | cancel
  const [now, setNow] = useState(() => new Date());
  const [showHistory, setShowHistory] = useState(false);
  const [peek, setPeek] = useState(null); // order item being looked at

  const load = useCallback(
    async (first = false) => {
      try {
        const { order: o } = first && reference ? await verifyOrderPayment(orderNumber, token) : await getOrder(orderNumber, token);
        setOrder(o);
        setError("");
        rememberOrder({
          orderNumber: o.orderNumber,
          token,
          storeID: o.storeID,
          storeName: o.storeName,
          total: o.amounts.total,
          currency: o.currency,
          at: o.createdAt,
          items: o.items.map((it) => ({
            productID: String(it.productID),
            subUnitId: it.subUnitId || null,
            size: it.size || null,
            color: it.color || null,
            qty: it.qty,
          })),
        });
      } catch (e) {
        if (first) setError(e.message);
      } finally {
        if (first) setLoading(false);
      }
    },
    [orderNumber, token, reference],
  );

  /* first load; drop Paystack's ?reference from the address so a refresh doesn't verify again */
  useEffect(() => {
    load(true);
    if (reference) navigate(`${location.pathname}?t=${token}`, { replace: true });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  /* keep it fresh while something can still change */
  useEffect(() => {
    if (!order) return undefined;
    const openReturn = (order.returns || []).some(
      (r) => ["requested", "approved"].includes(r.status) || (r.status === "refunded" && r.refundStatus === "pending"),
    );
    const live = LIVE_STATUSES.includes(order.status) || order.awaitingPayment || (order.status === "delivered" && !order.completedAt) || openReturn;
    if (!live) return undefined;
    const id = setInterval(() => load(false), 20000);
    return () => clearInterval(id);
  }, [order, load]);

  /* countdowns */
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(id);
  }, []);

  const run = async (name, fn, done) => {
    setBusy(name);
    setNotice("");
    try {
      const res = await fn();
      if (res?.payUrl) {
        /* Paystack's overlay on this page; its own page if the overlay can't open */
        let result;
        try {
          result = res.accessCode ? await openPaystackInline(res.accessCode) : null;
        } catch (_) {
          result = null;
        }
        if (result === null) {
          window.location.href = res.payUrl;
          return;
        }
        if (result === "success") {
          const { order: checked } = await verifyOrderPayment(res.order?.orderNumber || orderNumber, token);
          setOrder(checked);
          setNotice("Payment received. Thank you!");
        }
        setSheet(null);
        return true; // closed without paying: nothing changes
      }
      if (res?.order) setOrder(res.order);
      if (done) setNotice(done);
      setSheet(null);
      return true;
    } catch (e) {
      setNotice(e.message);
      return false;
    } finally {
      setBusy("");
    }
  };

  if (loading)
    return (
      <div className='sot-loading'>
        <Loader size={70} />
      </div>
    );

  if (error || !order) {
    return (
      <div className='sot-page'>
        <div className='sot-missing'>
          <Package size={34} />
          <h1>We couldn't find this order</h1>
          <p>{error || "Check the link you were sent, or open it from the store page."}</p>
          <button type='button' className='sot-btn' onClick={() => navigate("/")}>
            Go to StoreLense
          </button>
        </div>
      </div>
    );
  }

  const o = order;
  const fmt = (n) => money(o.currency, n);
  const hero = heroOf(o);
  const steps = stepsOf(o);
  const left = o.disputeUntil ? timeLeft(o.disputeUntil, now) : null;
  const phoneDigits = String(o.storePhone || "").replace(/[^\d]/g, "");
  const late = o.deliverBy && new Date(o.deliverBy) < now;

  return (
    <>
      <div className='sot-page'>
        <header className='sot-top'>
          <button type='button' className='sot-back' onClick={() => navigate(storePath(o.storeID))} aria-label={`Back to ${o.storeName}`}>
            <ArrowLeft size={18} />
          </button>
          <div className='sot-store'>
            <span className='sot-logo'>{o.storeImage ? <img src={o.storeImage} alt='' /> : o.storeName?.[0]}</span>
            <div>
              <b>{o.storeName}</b>
              <button
                type='button'
                className='sot-number'
                onClick={() => navigator.clipboard?.writeText(o.orderNumber).then(() => setNotice("Order number copied"))}
                title='Copy order number'
              >
                Order {o.orderNumber} <Copy size={12} />
              </button>
            </div>
          </div>
          <button type='button' className='sot-back' onClick={() => load(false)} aria-label='Refresh'>
            <RefreshCw size={17} />
          </button>
        </header>

        {notice && (
          <p className='sot-notice' role='status'>
            {notice}
            <button type='button' onClick={() => setNotice("")} aria-label='Dismiss'>
              <X size={14} />
            </button>
          </p>
        )}

        {/* Status */}
        <section className={`sot-hero sot-hero--${hero.tone}`}>
          <span className='sot-heroIcon'>
            <hero.Icon size={26} />
          </span>
          <div>
            <h1>{hero.title}</h1>
            <p>{hero.text}</p>
            <small>Placed {when(o.createdAt)}</small>
          </div>
        </section>

        {/* Pickup: the code (and QR) the store checks at the counter */}
        {o.pickupCode && <PickupCodeCard order={o} />}

        {/* When to expect it (open orders) */}
        {o.deliverBy && !o.awaitingPayment && ["pending", "shipped"].includes(o.status) && (
          <section className={`sot-eta${late ? " sot-eta--late" : ""}`}>
            <Timer size={18} />
            <div>
              <b>{late ? "Running late" : `${o.fulfilment === "pickup" ? "Ready by" : "Expected by"} ${dueText(o.deliverBy)}`}</b>
              <small>
                {late
                  ? `It was due ${dueText(o.deliverBy)}. The store has been reminded; you can call them below.`
                  : `${timeLeft(o.deliverBy, now)} to go · the store's promised time`}
              </small>
            </div>
          </section>
        )}

        {/* Payment still to do */}
        {o.can.pay && (
          <section className='sot-card sot-card--warn'>
            <div className='sot-payRow'>
              <div>
                <b>{fmt(o.amounts.total)} to pay</b>
                <small>Pay now so {o.storeName} can start on your order.</small>
              </div>
            </div>
            <div className='sot-actions'>
              <button
                type='button'
                className='sot-btn sot-btn--primary'
                disabled={!!busy}
                onClick={() => run("pay", () => payAgain(o.orderNumber, token, "card"))}
              >
                {busy === "pay" ? <span className='sot-spin' /> : "Pay with card"}
              </button>
              <button type='button' className='sot-btn' disabled={!!busy} onClick={() => run("payT", () => payAgain(o.orderNumber, token, "transfer"))}>
                {busy === "payT" ? <span className='sot-spin sot-spin--dark' /> : "Pay by bank transfer"}
              </button>
            </div>
          </section>
        )}

        {/* Progress */}
        {!o.awaitingPayment && (
          <section className='sot-card'>
            <StatusRing steps={steps} status={o.status} pickup={o.fulfilment === "pickup"} />

            {o.rider && o.fulfilment === "delivery" && ["shipped", "pending"].includes(o.status) && (
              <div className='sot-rider'>
                <span className='sot-riderIcon'>
                  <Bike size={18} />
                </span>
                <div>
                  <b>{o.rider.name}</b>
                  <small>{o.rider.company ? `${o.rider.company} · ` : ""}Your rider</small>
                </div>
                <a className='sot-iconLink' href={`tel:${o.rider.phone}`} aria-label='Call the rider'>
                  <Phone size={17} />
                </a>
              </div>
            )}
          </section>
        )}

        {/* The 48 hours after delivery */}
        {o.can.dispute && (
          <section className='sot-card sot-card--blue'>
            <b className='sot-cardTitle'>Is everything right?</b>
            <p className='sot-cardText'>
              You have <b>{left || "a little time"}</b> left to report a problem. After that, the order is complete and the store is paid.
            </p>
            <div className='sot-actions'>
              <button
                type='button'
                className='sot-btn sot-btn--primary'
                disabled={!!busy}
                onClick={() => run("ok", () => confirmReceived(o.orderNumber, token), "Thanks! The order is complete.")}
              >
                {busy === "ok" ? <span className='sot-spin' /> : "Yes, I got everything"}
              </button>
              <button type='button' className='sot-btn' disabled={!!busy} onClick={() => setSheet("dispute")}>
                Report a problem
              </button>
            </div>
          </section>
        )}

        {/* Dispute details */}
        {o.dispute && (
          <section className='sot-card'>
            <b className='sot-cardTitle'>The problem you reported</b>
            <p className='sot-cardText'>
              <b>{o.dispute.reason}</b>
              {o.dispute.details ? ` · ${o.dispute.details}` : ""}
            </p>
            {o.dispute.resolution && (
              <p className='sot-cardText'>{o.dispute.resolution === "refunded" ? "Resolved: you were refunded." : "Resolved: the order stands."}</p>
            )}
          </section>
        )}

        {/* Refund */}
        {o.status === "cancelled" && ["refunded", "refundPending"].includes(o.payment.status) && (
          <section className='sot-card'>
            <b className='sot-cardTitle'>{o.payment.status === "refunded" ? "Refunded" : "Refund on the way"}</b>
            <p className='sot-cardText'>{fmt(o.amounts.total)} goes back to the account that paid, usually within 3–5 working days.</p>
          </section>
        )}

        {/* Rating */}
        {(o.can.rate || o.rating) && (
          <RateCard
            order={o}
            busy={busy}
            onRate={(stars, comment) => run("rate", () => rateOrder(o.orderNumber, token, stars, comment), "Thanks for rating the store")}
          />
        )}

        {/* Returns */}
        <TrackingReturns
          order={o}
          busy={busy}
          fmt={fmt}
          onRequest={(body) =>
            run("return", () => requestReturn(o.orderNumber, token, body), "Return request sent. The store has been told, and we've emailed you a copy.")
          }
          onCancel={(returnID) => run(`cancelReturn-${returnID}`, () => cancelReturn(o.orderNumber, token, returnID), "Return request cancelled")}
        />

        {/* Items (tap one for its details) */}
        <section className='sot-card'>
          <b className='sot-cardTitle'>Your order</b>
          <ul className='sot-items'>
            {o.items.map((it, i) => (
              <li key={i}>
                <button type='button' className='sot-itemBtn' onClick={() => setPeek(it)} aria-label={`See details of ${it.name}`}>
                  <span className='sot-thumb'>{it.image ? <img src={it.image} alt='' loading='lazy' /> : <Package size={16} />}</span>
                  <span className='sot-itemName'>
                    {it.name}
                    <small>
                      {it.qty} × {fmt(it.unitPrice)}
                      {it.subUnitName ? ` · ${it.subUnitName}` : it.unit ? ` · ${it.unit}` : ""}
                      {(it.size || it.color) && ` · ${optionsLabel(it)}`}
                      {it.returnedQty > 0 && <span className='sot-returned'> · {it.returnedQty} returned</span>}
                    </small>
                  </span>
                  <b>{fmt(it.lineTotal)}</b>
                  <ChevronRight size={16} className='sot-itemChev' />
                </button>
              </li>
            ))}
          </ul>
          <div className='sot-sum'>
            <div>
              <span>Items</span>
              <span>{fmt(o.amounts.subtotal)}</span>
            </div>
            {o.fulfilment === "delivery" && (
              <div>
                <span>Delivery</span>
                <span>{fmt(o.amounts.deliveryFee)}</span>
              </div>
            )}
            <div>
              <span>Service fee</span>
              <span>{fmt(o.amounts.serviceFee)}</span>
            </div>
            <div className='sot-sumTotal'>
              <span>Total</span>
              <span>{fmt(o.amounts.total)}</span>
            </div>
            {o.amounts.refunded > 0 && (
              <div className='sot-sumRefund'>
                <span>Refunded for returns</span>
                <span>−{fmt(o.amounts.refunded)}</span>
              </div>
            )}
            <p className='sot-paidBy'>{paidText(o)}</p>
          </div>
        </section>

        {/* Delivery / pickup */}
        <section className='sot-card'>
          <b className='sot-cardTitle'>{o.fulfilment === "pickup" ? "Pickup" : "Delivery"}</b>
          {o.fulfilment === "delivery" ? (
            <p className='sot-where'>
              <MapPin size={16} />
              <span>
                {o.delivery?.address}
                {o.delivery?.landmark && <small>{o.delivery.landmark}</small>}
                {o.delivery?.instructions && <small>“{o.delivery.instructions}”</small>}
              </span>
            </p>
          ) : (
            <p className='sot-where'>
              <Store size={16} />
              <span>Collect it from {o.storeName}. Bring your order number.</span>
            </p>
          )}
          <p className='sot-where'>
            <Phone size={16} />
            <span>
              {o.customer.name} · {o.customer.phone}
            </span>
          </p>
          {phoneDigits && (
            <div className='sot-actions'>
              <a className='sot-btn' href={`tel:${o.storePhone}`}>
                <Phone size={16} /> Call the store
              </a>
              <a
                className='sot-btn'
                href={`https://wa.me/${phoneDigits}?text=${encodeURIComponent(`Hi ${o.storeName}, about my order ${o.orderNumber}`)}`}
                target='_blank'
                rel='noopener noreferrer'
              >
                <MessageCircle size={16} /> WhatsApp
              </a>
            </div>
          )}
        </section>

        {/* History */}
        <section className='sot-card'>
          <button type='button' className='sot-historyToggle' onClick={() => setShowHistory((v) => !v)} aria-expanded={showHistory}>
            <b>Order history</b>
            <ChevronDown size={18} className={showHistory ? "sot-flip" : ""} />
          </button>
          {showHistory && (
            <ul className='sot-history'>
              {[...o.timeline].reverse().map((t, i) => (
                <li key={i}>
                  <i />
                  <div>
                    <b>{t.label}</b>
                    {t.note && <span>{t.note}</span>}
                    <small>{when(t.at)}</small>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {o.can.cancel && !o.awaitingPayment && (
          <button type='button' className='sot-cancelLink' onClick={() => setSheet("cancel")}>
            Cancel this order
          </button>
        )}
        {o.can.cancel && o.awaitingPayment && (
          <button
            type='button'
            className='sot-cancelLink'
            onClick={() => run("cancel", () => cancelOrder(o.orderNumber, token, "Didn't pay"), "Order cancelled")}
          >
            I don't want this order any more
          </button>
        )}
      </div>

      {peek && <ProductPeekOverlay item={peek} currency={o.currency} onClose={() => setPeek(null)} />}

      {sheet === "dispute" && (
        <ReasonSheet
          title='Report a problem'
          text='Tell us what went wrong. StoreLense will look into it, and the store is only paid once it’s sorted.'
          options={DISPUTE_REASONS}
          detailsLabel='What happened?'
          confirm='Send report'
          busy={busy === "dispute"}
          onClose={() => setSheet(null)}
          onConfirm={(reason, details) =>
            run("dispute", () => reportProblem(o.orderNumber, token, reason, details), "Report sent. StoreLense will contact you.")
          }
        />
      )}
      {sheet === "cancel" && (
        <ReasonSheet
          title='Cancel this order?'
          text={o.payment.status === "paid" ? `${fmt(o.amounts.total)} will be refunded to the account that paid.` : "The store will be told."}
          options={CANCEL_REASONS}
          confirm='Cancel order'
          danger
          busy={busy === "cancel"}
          onClose={() => setSheet(null)}
          onConfirm={(reason) => run("cancel", () => cancelOrder(o.orderNumber, token, reason), "Order cancelled")}
        />
      )}
      <Footer />
    </>
  );
}

/* Rate the store after delivery, or show the rating given */
function RateCard({ order, busy, onRate }) {
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState("");

  if (order.rating) {
    return (
      <section className='sot-card'>
        <b className='sot-cardTitle'>Your rating</b>
        <div className='sot-stars sot-stars--static'>
          {[1, 2, 3, 4, 5].map((n) => (
            <Star key={n} size={22} className={n <= order.rating.stars ? "sot-starOn" : ""} />
          ))}
        </div>
        {order.rating.comment && <p className='sot-cardText'>“{order.rating.comment}”</p>}
      </section>
    );
  }

  return (
    <section className='sot-card'>
      <b className='sot-cardTitle'>Rate {order.storeName}</b>
      <div className='sot-stars' role='radiogroup' aria-label='Rating'>
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type='button' role='radio' aria-checked={stars === n} aria-label={`${n} star${n === 1 ? "" : "s"}`} onClick={() => setStars(n)}>
            <Star size={30} className={n <= stars ? "sot-starOn" : ""} />
          </button>
        ))}
      </div>
      {stars > 0 && (
        <>
          <textarea
            className='sot-textarea'
            rows={2}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder='Anything to add? (optional)'
            maxLength={500}
          />
          <button type='button' className='sot-btn sot-btn--primary sot-btn--block' disabled={!!busy} onClick={() => onRate(stars, comment.trim())}>
            {busy === "rate" ? <span className='sot-spin' /> : "Send rating"}
          </button>
        </>
      )}
    </section>
  );
}

/* Bottom sheet with reasons (report a problem / cancel) */
function ReasonSheet({ title, text, options, detailsLabel, confirm, danger, busy, onClose, onConfirm }) {
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className='sot-overlay' onClick={onClose}>
      <div className='sot-sheet' onClick={(e) => e.stopPropagation()} role='dialog' aria-label={title}>
        <div className='sot-sheetHead'>
          <h2>{title}</h2>
          <button type='button' className='sot-back' onClick={onClose} aria-label='Close'>
            <X size={17} />
          </button>
        </div>
        <p className='sot-cardText'>{text}</p>
        <div className='sot-chips'>
          {options.map((opt) => (
            <button key={opt} type='button' className={`sot-chip${reason === opt ? " sot-chip--on" : ""}`} onClick={() => setReason(opt)}>
              {opt}
            </button>
          ))}
        </div>
        {detailsLabel && (
          <label className='sot-label'>
            {detailsLabel}
            <textarea
              className='sot-textarea'
              rows={3}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              maxLength={1000}
              placeholder='The more detail, the faster we can help'
            />
          </label>
        )}
        <button
          type='button'
          className={`sot-btn sot-btn--block ${danger ? "sot-btn--danger" : "sot-btn--primary"}`}
          disabled={!reason || busy}
          onClick={() => onConfirm(reason, details.trim())}
        >
          {busy ? <span className='sot-spin' /> : confirm}
        </button>
      </div>
    </div>
  );
}
