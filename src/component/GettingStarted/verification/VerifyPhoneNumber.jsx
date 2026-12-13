import React, { useState, useRef, useEffect } from "react";
import "./VerifyPhonenumber.css";

/*
  6-digit code (website sign-up, step 3). The code is checked by the server.
    sentTo     "+234 803 ••• 4567"
    channel    "whatsapp" | "sms" (where the code went)
    onVerify(code)     → resolves when the account is created; throws Error with a message
    onResend(channel)  → sends a new code ("sms" for "Send by SMS instead")
    onBack()
*/

const LENGTH = 6;
const WAIT = 60;

const VerificationCode = ({ sentTo, channel = "whatsapp", onVerify, onBack, onResend }) => {
  const [code, setCode] = useState(Array(LENGTH).fill(""));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);
  const [countdown, setCountdown] = useState(WAIT);
  const inputRefs = useRef([]);

  useEffect(() => {
    inputRefs.current[0]?.focus();
  }, []);

  useEffect(() => {
    if (countdown <= 0) return undefined;
    const timer = setTimeout(() => setCountdown((n) => n - 1), 1000);
    return () => clearTimeout(timer);
  }, [countdown]);

  const verify = async (value) => {
    if (value.length !== LENGTH || busy) return;
    setBusy(true);
    setError("");
    try {
      await onVerify(value);
    } catch (err) {
      setError(err.message || "That code isn't right.");
      setCode(Array(LENGTH).fill(""));
      inputRefs.current[0]?.focus();
    } finally {
      setBusy(false);
    }
  };

  const fill = (startIndex, text) => {
    const next = [...code];
    let i = startIndex;
    for (const ch of text.replace(/\D/g, "")) {
      if (i >= LENGTH) break;
      next[i++] = ch;
    }
    setCode(next);
    setError("");
    inputRefs.current[Math.min(i, LENGTH - 1)]?.focus();
    if (next.every((d) => d !== "")) verify(next.join(""));
  };

  const handleChange = (index, value) => {
    if (!/^\d*$/.test(value)) return;
    if (value.length > 1) return fill(index, value); // autofill / paste into one box
    const next = [...code];
    next[index] = value;
    setCode(next);
    setError("");
    if (value && index < LENGTH - 1) inputRefs.current[index + 1]?.focus();
    if (next.every((d) => d !== "")) verify(next.join(""));
  };

  const handleKeyDown = (index, e) => {
    if (e.key === "Backspace" && !code[index] && index > 0) inputRefs.current[index - 1]?.focus();
  };

  const handlePaste = (e) => {
    e.preventDefault();
    fill(0, e.clipboardData.getData("text"));
  };

  const resend = async (how) => {
    if (countdown > 0 || resending) return;
    setResending(true);
    setError("");
    try {
      await onResend(how);
      setCountdown(WAIT);
      setCode(Array(LENGTH).fill(""));
      inputRefs.current[0]?.focus();
    } catch (err) {
      setError(err.message || "Couldn't send a new code. Please try again.");
      if (err.wait) setCountdown(err.wait);
    } finally {
      setResending(false);
    }
  };

  const onWhatsApp = channel === "whatsapp";

  return (
    <div className='verification-container'>
      <div className='verification-header'>
        <span className='verification-step'>Step 2 of 2</span>
        <h1 className='verification-title'>Enter verification code</h1>
        <div className={`verification-channel${onWhatsApp ? " verification-channel--wa" : ""}`}>
          <span className='verification-channel-icon' aria-hidden='true'>
            {onWhatsApp ? "✆" : "✉"}
          </span>
          <span>
            <b>{onWhatsApp ? "Check your WhatsApp" : "Check your SMS"}</b>
            <small>
              We sent a code {onWhatsApp ? "on WhatsApp" : "by SMS"} to {sentTo}
            </small>
          </span>
        </div>
      </div>

      <div className='verification-form'>
        <div className='code-inputs'>
          {code.map((digit, index) => (
            <input
              key={index}
              ref={(el) => (inputRefs.current[index] = el)}
              type='text'
              className='code-input'
              value={digit}
              onChange={(e) => handleChange(index, e.target.value)}
              onKeyDown={(e) => handleKeyDown(index, e)}
              onPaste={handlePaste}
              maxLength={index === 0 ? LENGTH : 1}
              inputMode='numeric'
              autoComplete={index === 0 ? "one-time-code" : "off"}
              aria-label={`Digit ${index + 1}`}
              disabled={busy}
            />
          ))}
        </div>

        {error && <div className='error-message'>{error}</div>}

        <button className='verify-button' onClick={() => verify(code.join(""))} disabled={code.some((d) => d === "") || busy}>
          {busy ? "Creating your account…" : "Create account"}
        </button>

        <div className='resend-section'>
          {countdown > 0 ? (
            <p className='resend-text'>You can ask for a new code in {countdown}s</p>
          ) : (
            <p className='resend-text'>
              Didn't get it?{" "}
              {onWhatsApp && (
                <>
                  <button className='resend-button' onClick={() => resend("sms")} disabled={resending}>
                    Send by SMS instead
                  </button>
                  {" · "}
                </>
              )}
              <button className='resend-button' onClick={() => resend(channel)} disabled={resending}>
                {resending ? "Sending…" : "Send again"}
              </button>
            </p>
          )}
        </div>

        <button className='back-link' onClick={onBack} disabled={busy}>
          ← Change phone number
        </button>
      </div>
    </div>
  );
};

export default VerificationCode;
