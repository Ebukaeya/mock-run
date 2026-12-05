import { useCallback, useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { Landmark, CreditCard, ShieldCheck, CheckCircle2, Clock, AlertCircle, Loader2, RefreshCw, ArrowRight } from "lucide-react";
import Footer from "../component/Footer";
import logo from "./storelense-logo.png";
import "./SubscriptionPay.css";

/*
  www.storelense.com/live/sub/:code
  A subscription payment link sent from the admin back office. The customer sees
  the plan and price, pays through Paystack (bank transfer by default, or card,
  Apple Pay, USSD…) and their account is switched on automatically.

  Paystack checkout opens as an overlay on this page (InlineJS). When it closes
  after paying, the page asks the server to confirm the payment, and keeps
  checking for a few minutes (bank transfers can take a moment to arrive).
  If Paystack's script can't load, it falls back to Paystack's own page,
  which sends the customer back here with ?reference=….
*/

const API = (process.env.REACT_APP_Back_end_api_root || "https://server-webstore-meta-517bb403c511.herokuapp.com").replace(/\/$/, "");
const APP_URL = "https://app.storelense.com";

const PLAN_POINTS = {
  basic: ["1 store or venue", "250 products", "Sales point, receipts and stock", "Daily sales reports"],
  super: ["2 stores, 2 venues, 3 warehouses", "1,500 products", "Staff accounts and permissions", "Profit and stock reports"],
  premium: ["5 stores, 4 venues, 6 warehouses", "11,200 products", "Everything in Super", "Priority support"],
  enterprise: ["Unlimited stores and venues", "30,000 products", "Everything in Premium", "Dedicated support"],
};

const naira = (v) => `₦${Number(v || 0).toLocaleString("en-NG", { maximumFractionDigits: 2 })}`;
/* Paystack InlineJS v2, loaded once from Paystack's CDN (no npm package needed) */
let paystackScript = null;
function loadPaystack() {
  if (window.PaystackPop) return Promise.resolve(window.PaystackPop);
  if (!paystackScript) {
    paystackScript = new Promise((resolve, reject) => {
      const el = document.createElement("script");
      el.src = "https://js.paystack.co/v2/inline.js";
      el.async = true;
      el.onload = () => (window.PaystackPop ? resolve(window.PaystackPop) : reject(new Error("Paystack didn't load")));
      el.onerror = () => {
        paystackScript = null;
        el.remove();
        reject(new Error("Paystack didn't load"));
      };
      document.body.appendChild(el);
    });
  }
  return paystackScript;
}

const longDate = (d) => (d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) : "");

async function api(path, options = {}) {
  const res = await fetch(`${API}/public/subscription-offers${path}`, {
    ...options,
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.message || "Something went wrong. Please try again."), { status: res.status });
  return data;
}

function Wordmark() {
  return (
    <a className='slsub__brand' href='https://www.storelense.com'>
      <img className='slsub__brand-logo' src={logo} alt='' width='34' height='34' />
      <span>
        <span className='slsub__brand-store'>Store</span>
        <span className='slsub__brand-lense'>Lense</span>
      </span>
    </a>
  );
}

export default function SubscriptionPay() {
  const { code } = useParams();
  const [reference, setReference] = useState(() => new URLSearchParams(window.location.search).get("reference"));

  const [offer, setOffer] = useState(null);
  const [error, setError] = useState(null);
  const [paying, setPaying] = useState(null); // "transfer" | "other"
  const [payError, setPayError] = useState("");
  const [checking, setChecking] = useState(Boolean(reference));
  const timer = useRef(null);

  const load = useCallback(
    async (withReference) => {
      try {
        const q = withReference && reference ? `?reference=${encodeURIComponent(reference)}` : "";
        const { offer: o } = await api(`/${encodeURIComponent(code)}${q}`);
        setOffer(o);
        setError(null);
        return o;
      } catch (e) {
        setError(e);
        return null;
      }
    },
    [code, reference],
  );

  /* first load; when coming back from Paystack, keep checking until it's paid
     (every 4s for 2 minutes, then every 15s while the page stays open) */
  useEffect(() => {
    let stopped = false;
    let count = 0;
    const tick = async () => {
      const o = await load(true);
      if (stopped) return;
      count += 1;
      if (o?.state === "paid" || !reference || (o && o.state !== "open")) {
        setChecking(false);
        return;
      }
      if (count >= 30) setChecking(false);
      timer.current = setTimeout(tick, count < 30 ? 4000 : 15000);
    };
    tick();
    return () => {
      stopped = true;
      clearTimeout(timer.current);
    };
  }, [load, reference]);

  /* load Paystack's script early so the overlay opens straight away */
  useEffect(() => {
    if (offer?.state === "open") loadPaystack().catch(() => {});
  }, [offer?.state]);

  const pay = async (method) => {
    setPaying(method);
    setPayError("");
    try {
      const Paystack = await loadPaystack().catch(() => null);
      const {
        accessCode,
        authorizationUrl,
        reference: ref,
      } = await api(`/${encodeURIComponent(code)}/pay`, {
        method: "POST",
        body: JSON.stringify({ method, inline: Boolean(Paystack) }),
      });
      if (!Paystack) {
        window.location.assign(authorizationUrl); // fallback: Paystack's own page
        return;
      }
      let done = false;
      const closed = () => {
        if (done) return;
        done = true;
        setPaying(null);
      };
      new Paystack().resumeTransaction(accessCode, {
        onSuccess: (tx) => {
          done = true;
          setPaying(null);
          setChecking(true);
          setReference(tx?.reference || ref); // starts "Confirming your payment…"
          window.scrollTo({ top: 0, behavior: "smooth" });
        },
        onCancel: closed, // customer closed the overlay without paying
        onClose: closed,
        onError: (e) => {
          closed();
          setPayError(e?.message || "The payment window couldn't open. Please try again.");
        },
      });
    } catch (e) {
      setPayError(e.message);
      setPaying(null);
      if (e.status === 409 || e.status === 410) load(false);
    }
  };

  /* ── states ── */

  if (!offer && !error) {
    return (
      <Shell>
        <div className='slsub__card slsub__card--loading' aria-busy='true'>
          <div className='slsub__sk slsub__sk--title' />
          <div className='slsub__sk slsub__sk--line' />
          <div className='slsub__sk slsub__sk--price' />
          <div className='slsub__sk slsub__sk--btn' />
        </div>
      </Shell>
    );
  }

  if (error && !offer) {
    return (
      <Shell>
        <div className='slsub__card slsub__card--center'>
          <AlertCircle className='slsub__state-icon slsub__state-icon--muted' size={40} />
          <h1 className='slsub__title'>{error.status === 404 ? "This link doesn't exist" : "We couldn't open this link"}</h1>
          <p className='slsub__text'>{error.status === 404 ? "Check that you opened the whole link from your email or WhatsApp message." : error.message}</p>
          {error.status !== 404 && (
            <button type='button' className='slsub__btn slsub__btn--ghost' onClick={() => load(false)}>
              <RefreshCw size={16} /> Try again
            </button>
          )}
        </div>
      </Shell>
    );
  }

  if (offer.state === "paid") {
    return (
      <Shell>
        <div className='slsub__card slsub__card--center'>
          <CheckCircle2 className='slsub__state-icon slsub__state-icon--ok' size={48} />
          <h1 className='slsub__title'>You're all set, {offer.firstName}</h1>
          <p className='slsub__text'>
            Your <strong>{offer.plan}</strong> plan is active
            {offer.subscriptionEndDate ? (
              <>
                {" "}
                until <strong>{longDate(offer.subscriptionEndDate)}</strong>
              </>
            ) : (
              ""
            )}
            . We've emailed your receipt.
          </p>
          {offer.state === "paid" && !offer.activated && (
            <p className='slsub__hint'>We're switching your account on. If it isn't on within a few minutes, message us and we'll sort it out.</p>
          )}
          <a className='slsub__btn slsub__btn--primary' href={APP_URL}>
            Open StoreLense <ArrowRight size={17} />
          </a>
        </div>
      </Shell>
    );
  }

  if (offer.state === "expired" || offer.state === "cancelled") {
    return (
      <Shell>
        <div className='slsub__card slsub__card--center'>
          <Clock className='slsub__state-icon slsub__state-icon--muted' size={40} />
          <h1 className='slsub__title'>{offer.state === "expired" ? "This link has expired" : "This link is no longer active"}</h1>
          <p className='slsub__text'>
            {offer.state === "expired" ? `It was valid until ${longDate(offer.expiresAt)}.` : "It was cancelled."} Contact StoreLense and we'll send you a new
            one.
          </p>
        </div>
      </Shell>
    );
  }

  /* open */
  const discounted = offer.amount < offer.basePrice;
  const saved = offer.basePrice - offer.amount;
  const percent = offer.discount?.type === "percent" ? offer.discount.value : discounted ? Math.round((saved / offer.basePrice) * 100) : 0;
  const points = PLAN_POINTS[offer.planId] || [];

  return (
    <Shell>
      {reference && (
        <div className={`slsub__notice${checking ? "" : " slsub__notice--wait"}`} role='status'>
          {checking ? <Loader2 size={18} className='slsub__spin' /> : <Clock size={18} />}
          <div>
            <strong>{checking ? "Confirming your payment…" : "We haven't received your payment yet"}</strong>
            <span>
              {checking
                ? "This usually takes a few seconds."
                : "A bank transfer can take a few minutes. This page keeps checking, and your account switches on by itself as soon as it arrives. If you didn't finish paying, use the buttons below."}
            </span>
          </div>
          {!checking && (
            <button type='button' className='slsub__notice-btn' onClick={() => load(true)} aria-label='Check again'>
              <RefreshCw size={16} />
            </button>
          )}
        </div>
      )}

      <div className='slsub__card'>
        <div className='slsub__eyebrow'>{discounted ? "Special offer" : "Renew your plan"}</div>
        <h1 className='slsub__title'>Hi {offer.firstName}, renew StoreLense</h1>
        {offer.note && <p className='slsub__note'>{offer.note}</p>}

        <div className='slsub__plan'>
          <div>
            <div className='slsub__plan-name'>{offer.plan}</div>
            <div className='slsub__plan-period'>{offer.durationLabel}</div>
          </div>
          {discounted && <span className='slsub__save'>{percent ? `${percent}% off` : `${naira(saved)} off`}</span>}
        </div>

        <div className='slsub__price'>
          {discounted && <span className='slsub__price-was'>{naira(offer.basePrice)}</span>}
          <span className='slsub__price-now'>{naira(offer.amount)}</span>
        </div>
        <p className='slsub__exact'>
          <ShieldCheck size={15} /> You pay exactly {naira(offer.amount)}. No extra fees.
        </p>

        {points.length > 0 && (
          <ul className='slsub__points'>
            {points.map((p) => (
              <li key={p}>
                <CheckCircle2 size={15} />
                {p}
              </li>
            ))}
          </ul>
        )}

        <button type='button' className='slsub__btn slsub__btn--primary' disabled={Boolean(paying) || checking} onClick={() => pay("transfer")}>
          {paying === "transfer" ? <Loader2 size={18} className='slsub__spin' /> : <Landmark size={18} />}
          Pay by bank transfer
        </button>
        <button type='button' className='slsub__btn slsub__btn--ghost' disabled={Boolean(paying) || checking} onClick={() => pay("other")}>
          {paying === "other" ? <Loader2 size={18} className='slsub__spin' /> : <CreditCard size={18} />}
          Card, Apple Pay or USSD
        </button>
        {payError && <p className='slsub__error'>{payError}</p>}

        <p className='slsub__fine'>
          Secure payment by Paystack. With bank transfer, you'll get an account number to send {naira(offer.amount)} to from your bank app. Your account
          switches on as soon as it arrives.
        </p>
        <p className='slsub__fine'>This offer is valid until {longDate(offer.expiresAt)}.</p>
      </div>
    </Shell>
  );
}

function Shell({ children }) {
  return (
    <div className='slsub'>
      <header className='slsub__header'>
        <Wordmark />
      </header>
      <main className='slsub__main'>{children}</main>
      <Footer />
    </div>
  );
}
