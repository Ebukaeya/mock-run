import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import QRCode from "qrcode";
import { Maximize2, ShieldCheck, X } from "lucide-react";
import "./PickupCodeCard.css";

/*
  The customer's pickup code on their tracking page: 4 big digits plus a QR the
  store scans at the counter. Only shown for pickup orders that can still be collected
  (the server sends order.pickupCode only then).
    order  publicView order: { orderNumber, pickupCode, status, storeName }
  Prefix: slpc__
*/
export default function PickupCodeCard({ order }) {
  const [qr, setQr] = useState("");
  const [big, setBig] = useState(false);
  const text = `SLPICKUP:${order.orderNumber}:${order.pickupCode}`;
  const ready = order.status === "shipped";

  useEffect(() => {
    let live = true;
    QRCode.toDataURL(text, { width: 480, margin: 1, errorCorrectionLevel: "M", color: { dark: "#0f2a47", light: "#ffffff" } })
      .then((url) => live && setQr(url))
      .catch(() => live && setQr(""));
    return () => {
      live = false;
    };
  }, [text]);

  useEffect(() => {
    if (!big) return undefined;
    const onKey = (e) => e.key === "Escape" && setBig(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [big]);

  const digits = String(order.pickupCode).split("");

  return (
    <section className={`slpc${ready ? " slpc--ready" : ""}`}>
      <div className='slpc__text'>
        <b className='slpc__label'>{ready ? "Show this at the counter" : "Your pickup code"}</b>
        <div className='slpc__digits' aria-label={`Pickup code ${digits.join(" ")}`}>
          {digits.map((d, i) => (
            <span key={i}>{d}</span>
          ))}
        </div>
        <p className='slpc__note'>
          <ShieldCheck size={14} />
          {ready
            ? `${order.storeName} checks this code before handing over your order. Only share it with whoever is collecting for you.`
            : "You'll need this when you collect. Only share it with whoever is collecting for you."}
        </p>
      </div>
      {qr && (
        <button type='button' className='slpc__qr' onClick={() => setBig(true)} aria-label='Show the QR bigger'>
          <img src={qr} alt='' />
          <span>
            <Maximize2 size={12} /> Tap to enlarge
          </span>
        </button>
      )}

      {big &&
        createPortal(
          <div className='slpc__full' role='dialog' aria-label='Pickup QR' onClick={() => setBig(false)}>
            <button type='button' className='slpc__close' onClick={() => setBig(false)} aria-label='Close'>
              <X size={20} />
            </button>
            <img src={qr} alt={`Pickup QR for order ${order.orderNumber}`} />
            <div className='slpc__fullDigits'>{digits.join(" ")}</div>
            <p>
              Order {order.orderNumber} · {order.storeName}
            </p>
          </div>,
          document.body,
        )}
    </section>
  );
}
