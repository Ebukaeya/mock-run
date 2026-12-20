import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Gift, X } from "lucide-react";
import { promo } from "../site/siteConfig";
import "../styles/promoBar.css";

/*
  Offer bar above the site nav (Christmas hardware discount).
  Text and dates: `promo` in site/siteConfig.js. It hides itself after promo.endsAt,
  and stays closed for the rest of the visit once someone closes it.
  While it shows, <body> gets .slw-hasPromo so pages move down by its height.
  Class prefix: slw-promo
*/

const closedKey = () => `slw-promo-closed:${promo?.id || "offer"}`;

const isLive = () => {
  if (!promo?.active) return false;
  const end = promo.endsAt ? new Date(promo.endsAt).getTime() : NaN;
  return Number.isNaN(end) || Date.now() < end;
};

const wasClosed = () => {
  try {
    return sessionStorage.getItem(closedKey()) === "1";
  } catch {
    return false;
  }
};

export default function PromoBar() {
  const [show, setShow] = useState(() => isLive() && !wasClosed());

  useEffect(() => {
    document.body.classList.toggle("slw-hasPromo", show);
    return () => document.body.classList.remove("slw-hasPromo");
  }, [show]);

  if (!show) return null;

  const close = () => {
    try {
      sessionStorage.setItem(closedKey(), "1");
    } catch {
      /* private mode: it just comes back on the next page load */
    }
    setShow(false);
  };

  const headline = promo.discount || "Special prices";
  const isInternal = String(promo.href || "").startsWith("/");
  const Cta = isInternal ? Link : "a";
  const ctaProps = isInternal ? { to: promo.href } : { href: promo.href, target: "_blank", rel: "noopener noreferrer" };

  return (
    <div className='slw-promo' role='region' aria-label={promo.label}>
      <div className='slw-promo__inner'>
        <span className='slw-promo__badge'>
          <Gift size={14} strokeWidth={2.5} /> {promo.label}
        </span>

        <p className='slw-promo__text'>
          <span className='slw-promo__long'>
            <b>{headline}</b> {promo.text}
          </span>
          <span className='slw-promo__short'>
            <Gift size={14} strokeWidth={2.5} /> <b>{promo.shortText}</b>
          </span>
        </p>

        <Cta className='slw-promo__cta' {...ctaProps}>
          <span className='slw-promo__ctaLong'>{promo.cta}</span>
          <span className='slw-promo__ctaShort'>Shop</span> <ArrowRight size={15} strokeWidth={2.5} />
        </Cta>
      </div>

      <button type='button' className='slw-promo__close' onClick={close} aria-label='Close the offer'>
        <X size={16} strokeWidth={2.5} />
      </button>
    </div>
  );
}
