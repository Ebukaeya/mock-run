import { useEffect, useId, useState } from "react";
import { Check, Clock, CreditCard, Package, Truck, Store, CircleCheck, XCircle, AlertTriangle } from "lucide-react";
import "./StatusRing.css";

/*
  The order's progress as an animated circle track (tracking page).
  Prefix: sosr__
    steps   [{ key, label, at, done }]  from stepsOf(order)
    status  the order's status (cancelled / dispute / query mute the track)
    pickup  true for pickup orders
  The fill draws round to where the order is and keeps flowing; the head
  of the fill glows while the order is moving, and the next step pulses.
  Beside it (under it on phones): the status, what's next, and each step
  with its time.
*/

const SIZE = 150;
const STROKE = 12;
const R = (SIZE - STROKE) / 2 - 4;
const C = 2 * Math.PI * R;
const MID = SIZE / 2;
const ICONS = { placed: Clock, paid: CreditCard, preparing: Package, shipped: Truck, delivered: CircleCheck };

/* "12:01 PM" today, "Yesterday 12:01 PM", else "23 Nov 12:01 PM" */
const timeOf = (date) => {
  if (!date) return "";
  const d = new Date(date);
  const time = d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  const day = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((day(new Date()) - day(d)) / 864e5);
  if (diff === 0) return time;
  if (diff === 1) return `Yesterday ${time}`;
  return `${d.toLocaleDateString("en-GB", { day: "numeric", month: "short" })} ${time}`;
};

export default function StatusRing({ steps, status, pickup = false }) {
  const uid = useId().replace(/:/g, "");
  const done = steps.filter((s) => s.done).length;
  const total = steps.length;
  const branch = ["cancelled", "dispute", "query"].includes(status);
  const complete = done === total && !branch;
  const nextIndex = branch ? -1 : steps.findIndex((s) => !s.done);
  const next = steps[nextIndex];
  const latest = steps[done - 1];

  /* start empty, then fill to where the order is (and again when it moves on) */
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const id = requestAnimationFrame(() => setShown(done / total));
    return () => cancelAnimationFrame(id);
  }, [done, total]);

  const tone = status === "cancelled" ? "bad" : branch ? "warn" : complete ? "ok" : "live";
  const nowKey = latest?.key || "placed";
  const CenterIcon = status === "cancelled" ? XCircle : branch ? AlertTriangle : complete ? CircleCheck : nowKey === "shipped" && pickup ? Store : ICONS[nowKey] || Clock;

  const title = status === "cancelled" ? "Cancelled" : status === "dispute" ? "Problem reported" : status === "query" ? "Under review" : latest?.label || "Order placed";
  const sub = branch ? "Paused while it's sorted" : complete ? (/^\d/.test(timeOf(latest?.at)) ? `Today, ${timeOf(latest?.at)}` : timeOf(latest?.at)) : next ? `Next: ${next.label}` : "";

  /* a step's spot on the ring: the end of its share of the circle, from the top */
  const spot = (i) => {
    const a = ((i + 1) / total) * 2 * Math.PI - Math.PI / 2;
    return { x: MID + R * Math.cos(a), y: MID + R * Math.sin(a) };
  };
  const arc = { cx: MID, cy: MID, r: R, strokeWidth: STROKE, fill: "none" };

  return (
    <div className={`sosr sosr--${tone}`}>
      <div className='sosr__ring' role='img' aria-label={`${title}. ${done} of ${total} steps done.${next && !branch ? ` Next: ${next.label}.` : ""}`}>
        <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`}>
          <defs>
            <linearGradient id={`g${uid}`} x1='0' y1='0' x2='1' y2='1'>
              <stop offset='0%' stopColor='#7fd3de' />
              <stop offset='55%' stopColor='#37b4c5' />
              <stop offset='100%' stopColor='#23838f' />
            </linearGradient>
            {/* the filled part of the ring, used to keep the flow inside it */}
            <mask id={`m${uid}`}>
              <circle {...arc} className='sosr__fill' stroke='#ffffff' strokeDasharray={C} strokeDashoffset={C * (1 - shown)} transform={`rotate(-90 ${MID} ${MID})`} />
            </mask>
          </defs>

          <circle {...arc} className='sosr__track' />
          <circle {...arc} className='sosr__fill sosr__arc' stroke={`url(#g${uid})`} strokeDasharray={C} strokeDashoffset={C * (1 - shown)} transform={`rotate(-90 ${MID} ${MID})`} />
          {/* light moving along the fill, so it looks like it's flowing */}
          <g mask={`url(#m${uid})`}>
            <circle {...arc} strokeWidth={4} className='sosr__flow' strokeDasharray="16 48" />
          </g>

          {/* the head of the fill, glowing while the order moves */}
          {tone === "live" && done > 0 && (
            <g className='sosr__head' style={{ transform: `rotate(${shown * 360}deg)` }}>
              <circle cx={MID} cy={MID - R} r={STROKE / 2 + 5} className='sosr__headGlow' />
              <circle cx={MID} cy={MID - R} r={STROKE / 2 - 1.5} className='sosr__headDot' />
            </g>
          )}

          {steps.map((s, i) => {
            if (i === total - 1 && !complete && i !== nextIndex) return null; // the last mark sits at the start of the ring
            const { x, y } = spot(i);
            const now = i === nextIndex;
            return (
              <g key={s.key} className={`sosr__mark${s.done ? " sosr__mark--done" : ""}${now ? " sosr__mark--now" : ""}`}>
                <circle className='sosr__dot' cx={x} cy={y} r={now ? 5 : 3.2} />
              </g>
            );
          })}
        </svg>

        <div className='sosr__center'>
          <span className='sosr__icon'>
            <CenterIcon size={22} strokeWidth={2.2} />
          </span>
          <span className='sosr__count'>
            {done} of {total}
          </span>
        </div>
      </div>

      <div className='sosr__side'>
        <span className='sosr__eyebrow'>Order status</span>
        <h3 className='sosr__title'>{title}</h3>
        {sub && <p className='sosr__sub'>{sub}</p>}
        <ol className='sosr__list'>
          {steps.map((s, i) => (
            <li key={s.key} className={`sosr__step${s.done ? " sosr__step--done" : ""}${i === nextIndex ? " sosr__step--now" : ""}`}>
              <i>{s.done ? <Check size={10} strokeWidth={3.5} /> : null}</i>
              <span className='sosr__label'>{s.label}</span>
              <span className='sosr__time'>{s.done && s.at ? timeOf(s.at) : i === nextIndex ? "Next" : ""}</span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
