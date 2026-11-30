import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Star, X, BadgeCheck } from "lucide-react";
import { getReviews } from "./orderApi";
import "./StoreReviews.css";

/*
  The store's ratings and comments, from customers who ordered (verified).
  Opened from "See reviews" in the store header:
    <ReviewsOverlay storeID storeName onClose />
  Prefix: srv-
*/

export const Stars = ({ value = 0, size = 14 }) => (
  <span className='srv-stars' aria-label={`${value} out of 5 stars`}>
    {[1, 2, 3, 4, 5].map((n) => (
      <Star key={n} size={size} className={n <= Math.round(value) ? "srv-starOn" : ""} />
    ))}
  </span>
);

const when = (d) => {
  if (!d) return "";
  const days = Math.floor((Date.now() - new Date(d)) / 864e5);
  if (days < 1) return "Today";
  if (days < 2) return "Yesterday";
  if (days < 30) return `${days} days ago`;
  return new Date(d).toLocaleDateString(undefined, { month: "short", year: "numeric" });
};

const Review = ({ r }) => (
  <li className='srv-review'>
    <div className='srv-reviewTop'>
      <span className='srv-avatar'>{r.name?.[0]?.toUpperCase()}</span>
      <div>
        <b>{r.name}</b>
        <small>
          <BadgeCheck size={12} /> Verified order · {when(r.at)}
        </small>
      </div>
      <Stars value={r.stars} size={13} />
    </div>
    {r.comment && <p>{r.comment}</p>}
    {r.bought?.length > 0 && <span className='srv-bought'>Bought: {r.bought.join(", ")}</span>}
  </li>
);

export function ReviewsOverlay({ storeID, storeName, onClose }) {
  const [data, setData] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState(0); // 0 = all stars

  useEffect(() => {
    let alive = true;
    setLoading(true);
    getReviews(storeID, page)
      .then((d) => {
        if (!alive) return;
        setData(d);
        setReviews((prev) => (page === 1 ? d.reviews : [...prev, ...d.reviews]));
      })
      .catch(() => {})
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [storeID, page]);

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const shown = filter ? reviews.filter((r) => r.stars === filter) : reviews;
  const max = data ? Math.max(1, ...Object.values(data.breakdown)) : 1;

  return createPortal(
    <div className='srv-overlay' onClick={onClose}>
      <div className='srv-sheet' onClick={(e) => e.stopPropagation()} role='dialog' aria-label='Reviews'>
        <div className='srv-head'>
          <div>
            <h2>Reviews</h2>
            {storeName && <p>{storeName}</p>}
          </div>
          <button type='button' className='srv-close' onClick={onClose} aria-label='Close'>
            <X size={18} />
          </button>
        </div>

        <div className='srv-body'>
          {data && data.count > 0 && (
            <div className='srv-breakdown'>
              <div className='srv-breakdownLeft'>
                <span className='srv-big'>{data.average?.toFixed(1)}</span>
                <Stars value={data.average} size={16} />
                <small>{data.count} ratings</small>
              </div>
              <div className='srv-bars'>
                {[5, 4, 3, 2, 1].map((n) => (
                  <button type='button' key={n} className={`srv-bar${filter === n ? " srv-bar--on" : ""}`} onClick={() => setFilter(filter === n ? 0 : n)}>
                    <span>{n}</span>
                    <Star size={11} className='srv-starOn' />
                    <i>
                      <em style={{ width: `${(data.breakdown[n] / max) * 100}%` }} />
                    </i>
                    <small>{data.breakdown[n]}</small>
                  </button>
                ))}
              </div>
            </div>
          )}

          {filter > 0 && (
            <button type='button' className='srv-filterTag' onClick={() => setFilter(0)}>
              Showing {filter}-star reviews <X size={12} />
            </button>
          )}

          {data && data.count === 0 && <p className='srv-empty'>No reviews yet. Customers can rate the store after their order is delivered.</p>}

          <ul className='srv-list'>
            {shown.map((r, i) => (
              <Review key={i} r={r} />
            ))}
          </ul>

          {loading && <p className='srv-empty'>Loading…</p>}
          {!loading && data?.hasMore && (
            <button type='button' className='srv-more' onClick={() => setPage((p) => p + 1)}>
              Show more reviews
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
