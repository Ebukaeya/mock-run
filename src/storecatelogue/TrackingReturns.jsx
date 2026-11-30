import { useEffect, useState } from "react";
import { RotateCcw, Minus, Plus, X, Clock3, CircleCheck, Ban, Package } from "lucide-react";
import "./TrackingReturns.css";

/*
  Returns on the customer's tracking page. Prefix: sotr__
    order (public view), busy, fmt, onRequest({ items, reason, details }), onCancel(returnID)
  The store approves, then refunds once the items are back.
*/

const REASONS = ["Damaged or spoilt", "Wrong item", "Expired", "Not as described", "Changed my mind", "Something else"];
const STATUS = {
  requested: { label: "Waiting for the store", tone: "amber", Icon: Clock3 },
  approved: { label: "Approved: return the items", tone: "blue", Icon: CircleCheck },
  refunded: { label: "Done", tone: "green", Icon: CircleCheck },
  rejected: { label: "Declined", tone: "grey", Icon: Ban },
  cancelled: { label: "Cancelled", tone: "grey", Icon: Ban },
};
const when = (d) => (d ? new Date(d).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "");

const refundText = (r, fmt) => {
  if (r.status !== "refunded") return null;
  if (!r.refundAmount) return "Returned. No money back on this one.";
  if (r.refundMethod === "paystack") {
    if (r.refundStatus === "processed") return `${fmt(r.refundAmount)} refunded to the account you paid with.`;
    if (r.refundStatus === "failed") return `${fmt(r.refundAmount)} refund: StoreLense is sending it and will contact you.`;
    return `${fmt(r.refundAmount)} is on its way back to the account you paid with (usually 3–5 working days).`;
  }
  return `${fmt(r.refundAmount)} given back ${r.refundMethod === "cash" ? "in cash" : r.refundMethod === "transfer" ? "by transfer" : r.refundMethod === "pos" ? "by POS" : ""}.`;
};

export default function TrackingReturns({ order: o, busy, fmt, onRequest, onCancel }) {
  const [open, setOpen] = useState(false);
  const returns = [...(o.returns || [])].reverse();
  if (!o.can?.return && !returns.length) return null;

  return (
    <section className='sot-card sotr'>
      <div className='sotr__head'>
        <b className='sot-cardTitle'>Returns</b>
        {o.returnUntil && o.can?.return && <span className='sotr__until'>Until {when(o.returnUntil)}</span>}
      </div>

      {o.can?.return && !returns.length && <p className='sot-cardText'>Something not right? You can send items back to {o.storeName} and get a refund once they've checked them.</p>}

      {returns.length > 0 && (
        <ul className='sotr__list'>
          {returns.map((r) => {
            const st = STATUS[r.status] || STATUS.requested;
            const money = refundText(r, fmt);
            return (
              <li key={r._id} className={`sotr__item sotr__item--${st.tone}`}>
                <div className='sotr__itemTop'>
                  <b>Return {r.number}</b>
                  <span className={`sotr__chip sotr__chip--${st.tone}`}>
                    <st.Icon size={12} /> {st.label}
                  </span>
                </div>
                <p className='sotr__what'>{r.items.map((x) => `${x.qty}× ${x.name}`).join(", ")}</p>
                <p className='sotr__small'>
                  {r.reason}
                  {r.details ? ` · “${r.details}”` : ""}
                </p>
                {r.status === "approved" && <p className='sotr__next'>{r.note ? `The store says: “${r.note}”` : `Take or send the items back to ${o.storeName}. You'll be refunded once they have them.`}</p>}
                {r.status === "rejected" && r.rejectReason && <p className='sotr__next sotr__next--grey'>The store said: “{r.rejectReason}”</p>}
                {money && <p className='sotr__next sotr__next--green'>{money}</p>}
                <small className='sotr__date'>{when(r.refundedAt || r.decidedAt || r.at)}</small>
                {r.status === "requested" && r.by === "customer" && (
                  <button type='button' className='sotr__cancel' disabled={!!busy} onClick={() => onCancel(r._id)}>
                    {busy === `cancelReturn-${r._id}` ? "Cancelling…" : "Cancel this request"}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {o.can?.return && (
        <button type='button' className='sot-btn sot-btn--block sotr__start' onClick={() => setOpen(true)} disabled={!!busy}>
          <RotateCcw size={16} /> {returns.length ? "Return something else" : "Return items"}
        </button>
      )}

      {open && <ReturnSheet order={o} busy={busy === "return"} fmt={fmt} onClose={() => setOpen(false)} onSubmit={async (body) => (await onRequest(body)) && setOpen(false)} />}
    </section>
  );
}

function ReturnSheet({ order: o, busy, fmt, onClose, onSubmit }) {
  const lines = o.items.filter((it) => it.returnable > 0);
  const [qty, setQty] = useState(() => Object.fromEntries(lines.map((it) => [it.itemID, lines.length === 1 ? it.returnable : 0])));
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const picked = lines.filter((it) => qty[it.itemID] > 0);
  const value = picked.reduce((s, it) => s + qty[it.itemID] * it.unitPrice, 0);
  const step = (it, by) => setQty((q) => ({ ...q, [it.itemID]: Math.max(0, Math.min(it.returnable, (q[it.itemID] || 0) + by)) }));
  const ready = picked.length && reason && (reason !== "Something else" || details.trim());

  return (
    <div className='sot-overlay' onClick={onClose}>
      <div className='sot-sheet' onClick={(e) => e.stopPropagation()} role='dialog' aria-label='Return items'>
        <div className='sot-sheetHead'>
          <h2>Return items</h2>
          <button type='button' className='sot-back' onClick={onClose} aria-label='Close'>
            <X size={17} />
          </button>
        </div>
        <p className='sot-cardText'>Choose what you're sending back. {o.storeName} checks your request, then refunds you once they have the items.</p>

        <ul className='sotr__pick'>
          {lines.map((it) => (
            <li key={it.itemID} className={qty[it.itemID] ? "sotr__pick--on" : ""}>
              <span className='sotr__thumb'>{it.image ? <img src={it.image} alt='' /> : <Package size={16} />}</span>
              <span className='sotr__pickName'>
                {it.name}
                <small>
                  {(it.size || it.color) && `${[it.size && `Size ${it.size}`, it.color].filter(Boolean).join(" · ")} · `}
                  {fmt(it.unitPrice)} each · up to {it.returnable}
                </small>
              </span>
              <span className='sotr__qty'>
                <button type='button' onClick={() => step(it, -1)} disabled={!qty[it.itemID]} aria-label={`Fewer ${it.name}`}>
                  <Minus size={14} />
                </button>
                <b>{qty[it.itemID] || 0}</b>
                <button type='button' onClick={() => step(it, 1)} disabled={(qty[it.itemID] || 0) >= it.returnable} aria-label={`More ${it.name}`}>
                  <Plus size={14} />
                </button>
              </span>
            </li>
          ))}
        </ul>

        <p className='sot-label'>Why are you returning them?</p>
        <div className='sot-chips'>
          {REASONS.map((r) => (
            <button key={r} type='button' className={`sot-chip${reason === r ? " sot-chip--on" : ""}`} onClick={() => setReason(r)}>
              {r}
            </button>
          ))}
        </div>
        <label className='sot-label'>
          {reason === "Something else" ? "Tell the store what's wrong" : "Anything to add? (optional)"}
          <textarea className='sot-textarea' rows={3} value={details} onChange={(e) => setDetails(e.target.value)} maxLength={1000} placeholder='e.g. The seal was broken when it arrived' />
        </label>

        {value > 0 && (
          <p className='sotr__value'>
            Items worth <b>{fmt(value)}</b>. The store confirms the refund when the items are back. The {fmt(o.amounts.serviceFee)} service fee isn't refunded.
          </p>
        )}

        <button
          type='button'
          className='sot-btn sot-btn--primary sot-btn--block'
          disabled={!ready || busy}
          onClick={() => onSubmit({ items: picked.map((it) => ({ item: it.itemID, qty: qty[it.itemID] })), reason, details: details.trim() })}
        >
          {busy ? <span className='sot-spin' /> : "Send return request"}
        </button>
      </div>
    </div>
  );
}
