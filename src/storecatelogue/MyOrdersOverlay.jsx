import { createPortal } from "react-dom";
import { X, Receipt, ChevronRight, RotateCw } from "lucide-react";
import { money } from "./orderApi";
import "./CartOverlay.css"; // shares the cart sheet styles (cto-)

/*
  Orders placed on this device for this store (kept in localStorage by
  orderApi.rememberOrder). Tapping one opens its tracking page.

  Props:
    orders     [{ orderNumber, token, storeID, storeName, total, currency, at, items? }]
    onOpen(order)
    onReorder(order)  puts what's still sold back in the cart (orders saved with items)
    onClose()
*/
export default function MyOrdersOverlay({ orders, onOpen, onReorder = null, onClose }) {
  return createPortal(
    <div className='cto-overlay' onClick={onClose}>
      <div className='cto-sheet' onClick={(e) => e.stopPropagation()} role='dialog' aria-label='Your orders'>
        <div className='cto-handle' />
        <div className='cto-header'>
          <h2>Your orders</h2>
          <button className='cto-close' onClick={onClose} aria-label='Close'>
            <X size={18} />
          </button>
        </div>

        {orders.length === 0 ? (
          <div className='cto-empty'>
            <Receipt size={32} />
            <p>No orders yet</p>
            <span>Orders you place on this phone show here.</span>
          </div>
        ) : (
          <ul className='cto-orders'>
            {orders.map((order) => (
              <li key={order.orderNumber}>
                <button type='button' onClick={() => onOpen(order)}>
                  <span className='cto-ordersIcon'>
                    <Receipt size={17} />
                  </span>
                  <span className='cto-ordersText'>
                    <b>Order {order.orderNumber}</b>
                    <small>
                      {order.at ? new Date(order.at).toLocaleDateString(undefined, { day: "numeric", month: "short" }) : ""} · {money(order.currency, order.total)}
                    </small>
                  </span>
                  <ChevronRight size={18} />
                </button>
                {onReorder && order.items?.length > 0 && (
                  <button type='button' className='cto-reorder' onClick={() => onReorder(order)}>
                    <RotateCw size={14} /> Order again
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>,
    document.body,
  );
}
