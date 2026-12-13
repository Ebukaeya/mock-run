import React, { useEffect } from "react";
import ReactDOM from "react-dom";
import "./VerificationSuccessModal.css";

/*
  Shown when sign-up finishes (website /sign-up). Class prefix: vsm-
    "Log in to StoreLense" opens the app's sign-in page.
*/

const APP_SIGN_IN = "https://www.app.storelense.com/sign-in";

export function VerificationSuccessModal({ isOpen, onClose }) {
  // no page scroll while it's open
  useEffect(() => {
    document.body.style.overflow = isOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const onProceed = () => {
    window.location.href = APP_SIGN_IN;
  };

  return ReactDOM.createPortal(
    <div className='vsm-backdrop' onClick={onClose}>
      <div className='vsm-container' onClick={(e) => e.stopPropagation()} role='dialog' aria-modal='true' aria-labelledby='vsm-title'>
        <span className='vsm-icon' aria-hidden='true'>
          <svg width='30' height='30' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='3' strokeLinecap='round' strokeLinejoin='round'>
            <path d='M5 12.5l4.5 4.5L19 7.5' />
          </svg>
        </span>

        <h2 id='vsm-title' className='vsm-title'>
          Your account is ready
        </h2>
        <p className='vsm-message'>
          Your phone number is confirmed. Log in to{" "}
          <b className='vsm-brand'>
            Store<span>Lense</span>
          </b>{" "}
          to set up your first store.
        </p>

        <ul className='vsm-next'>
          <li>
            <span>1</span> Log in with the email and password you just used
          </li>
          <li>
            <span>2</span> Create your store and add your products
          </li>
          <li>
            <span>3</span> Start selling
          </li>
        </ul>

        <button className='vsm-btn vsm-btn-confirm' onClick={onProceed}>
          Log in to StoreLense
        </button>
        <button className='vsm-btn vsm-btn-cancel' onClick={onClose}>
          Not now
        </button>
      </div>
    </div>,
    document.body,
  );
}
