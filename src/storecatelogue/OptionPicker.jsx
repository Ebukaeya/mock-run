import { Check } from "lucide-react";
import { colorHexOf, productOptions } from "./orderApi";
import "./OptionPicker.css";

/*
  Size and colour for a product that comes in several (selectedSizes / selectedColors).
    product   the product
    value     { size, color }
    onChange  (next) => void
    missing   true after a tap on Add / Buy with something not chosen: shows "Choose a size"
  Prefix: slop__
*/
const capFirst = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
const light = (hex) => {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return false;
  const n = parseInt(m[1], 16);
  return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) > 200;
};

/* bring the picker into view (Add / Buy tapped from a sticky bar, the picker scrolled away) */
export const showOptionPicker = () => {
  if (typeof document === "undefined") return;
  setTimeout(() => {
    const el = document.querySelector(".slop__group--need") || document.querySelector(".slop");
    if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
  }, 0);
};

export const missingOption = (product, value) => {
  const o = productOptions(product);
  if (o.sizes.length && !value?.size) return "size";
  if (o.colors.length && !value?.color) return "colour";
  return null;
};

export default function OptionPicker({ product, value = {}, onChange, missing = false }) {
  const { sizes, colors } = productOptions(product);
  if (!sizes.length && !colors.length) return null;
  const need = missing ? missingOption(product, value) : null;

  return (
    <div className='slop'>
      {sizes.length > 0 && (
        <div className={`slop__group${need === "size" ? " slop__group--need" : ""}`}>
          <p className='slop__label'>
            Size{value.size ? <b>{value.size}</b> : <em>{need === "size" ? "Choose a size" : "Choose one"}</em>}
          </p>
          <div className='slop__sizes' role='radiogroup' aria-label='Size'>
            {sizes.map((s) => (
              <button
                key={s}
                type='button'
                role='radio'
                aria-checked={value.size === s}
                className={`slop__size${value.size === s ? " slop__size--on" : ""}`}
                onClick={() => onChange({ ...value, size: s })}
              >
                {s}
              </button>
            ))}
          </div>
        </div>
      )}
      {colors.length > 0 && (
        <div className={`slop__group${need === "colour" ? " slop__group--need" : ""}`}>
          <p className='slop__label'>
            Colour{value.color ? <b>{capFirst(value.color)}</b> : <em>{need === "colour" ? "Choose a colour" : "Choose one"}</em>}
          </p>
          <div className='slop__colors' role='radiogroup' aria-label='Colour'>
            {colors.map((c) => {
              const hex = colorHexOf(c);
              const on = value.color === c;
              return (
                <button
                  key={c}
                  type='button'
                  role='radio'
                  aria-checked={on}
                  aria-label={capFirst(c)}
                  title={capFirst(c)}
                  className={`slop__color${on ? " slop__color--on" : ""}`}
                  onClick={() => onChange({ ...value, color: c })}
                >
                  <span className={`slop__swatch${light(hex) ? " slop__swatch--light" : ""}`} style={{ background: hex }}>
                    {on && <Check size={14} strokeWidth={3} color={light(hex) ? "#0f2a47" : "#ffffff"} />}
                  </span>
                  <small>{capFirst(c)}</small>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
