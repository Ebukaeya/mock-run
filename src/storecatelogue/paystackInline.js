/*
  Paystack's inline checkout: an overlay on top of the app, no page change.
  Loads Paystack's script once (https://js.paystack.co/v2/inline.js), then
  opens a transaction the server already started (its access code).

    openPaystackInline(accessCode) → Promise<"success" | "cancelled">
      success     the customer paid (check it on the server before trusting it)
      cancelled   the overlay was closed without paying
    It rejects if the script can't load or Paystack reports an error; the
    caller can then fall back to Paystack's page (payUrl).
*/

const SCRIPT_URL = "https://js.paystack.co/v2/inline.js";
let loading = null;

const loadPaystack = () => {
  if (window.PaystackPop) return Promise.resolve(window.PaystackPop);
  if (loading) return loading;
  loading = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT_URL;
    script.async = true;
    script.onload = () => (window.PaystackPop ? resolve(window.PaystackPop) : reject(new Error("Paystack didn't load")));
    script.onerror = () => {
      loading = null; // allow another try
      script.remove();
      reject(new Error("Paystack couldn't load. Check your connection."));
    };
    document.body.appendChild(script);
  });
  return loading;
};

export const openPaystackInline = async (accessCode) => {
  if (!accessCode) throw new Error("No Paystack access code");
  const PaystackPop = await loadPaystack();
  return new Promise((resolve, reject) => {
    const popup = new PaystackPop();
    popup.resumeTransaction(accessCode, {
      onSuccess: () => resolve("success"),
      onCancel: () => resolve("cancelled"),
      onError: (error) => reject(new Error(error?.message || "Paystack couldn't open the payment")),
    });
  });
};
