import React, { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import VerificationCode from "./verification/VerifyPhoneNumber";
import "./signUp.css";
import countries from "./Countries";
import BtnSpinner from "../ui/spinners/BtnSpinner";
import { VerificationSuccessModal } from "../ui/alert/VerificationSuccessModal";
import { useGoogleReCaptcha } from "react-google-recaptcha-v3";

/*
  Website sign-up (/sign-up). Same flow as the app:
    1. Name, email, password → POST /signUp/check (nothing is created)
    2. Phone number → POST /signUp/sendCode (WhatsApp first, SMS if WhatsApp can't deliver)
    3. The 6-digit code → POST /signUp with everything; the account is created only now
  Agent links (?agentEmail=…&client=…) are sent with the account as before.
*/

const API = process.env.REACT_APP_Back_end_api_root;

/* POST JSON → the answer, or throws an Error with the server's message (err.field, err.wait) */
const post = async (path, body) => {
  let res;
  try {
    res = await fetch(`${API}${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  } catch {
    throw new Error("No connection. Check your internet and try again.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.message || "Something went wrong. Please try again."), { field: data.field, wait: data.wait, status: res.status });
  return data;
};

const digits = (v) => String(v || "").replace(/\D/g, "");
const removeLeadingZero = (raw) => (raw.startsWith("0") ? raw.slice(1) : raw);

const SignUp = () => {
  const { executeRecaptcha } = useGoogleReCaptcha();
  const navigate = useNavigate();
  const [step, setStep] = useState("signup"); // signup → phone → verification
  const [formData, setFormData] = useState({ fullName: "", email: "", password: "", phone: "" });
  const [errors, setErrors] = useState({});
  const [selectedCountry, setSelectedCountry] = useState(countries.find((c) => c.code === "NG") || countries[0]);
  const [showCountryDropdown, setShowCountryDropdown] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(null); // { channel: "whatsapp" | "sms", sentTo }
  const [modalOpen, setModalOpen] = useState(false);

  const [searchParams] = useSearchParams();
  const agentEmail = searchParams.get("agentEmail");
  const clientId = searchParams.get("client");

  // the visitor's country (falls back to Nigeria)
  useEffect(() => {
    fetch("https://ipapi.co/json/")
      .then((r) => r.json())
      .then((data) => {
        const userCountry = countries.find((country) => country.code === data.country_code);
        if (userCountry) setSelectedCountry(userCountry);
      })
      .catch(() => {});

    const handleClickOutside = (event) => {
      if (!event.target.closest(".country-selector")) {
        setShowCountryDropdown(false);
        setSearchQuery("");
      }
    };
    document.addEventListener("mousedown", handleClickOutside);

    const handleError = (e) => {
      if (e.message === "ResizeObserver loop completed with undelivered notifications." || e.message === "ResizeObserver loop limit exceeded") {
        e.stopImmediatePropagation();
      }
    };
    window.addEventListener("error", handleError);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("error", handleError);
    };
  }, []);

  const recaptcha = async (action) => {
    if (!executeRecaptcha) throw new Error("Please wait a moment and try again.");
    let token = null;
    try {
      token = await executeRecaptcha(action);
    } catch {
      token = null;
    }
    if (!token) throw new Error("We couldn't check you're not a robot. Refresh the page and try again.");
    return token;
  };

  const validateEmail = (email) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const regexForPublicEmail = /^[a-zA-Z0-9._%+-]+@(gmail\.com|yahoo\.com|yahoo\.co\.uk|outlook\.com|hotmail\.com|icloud\.com|live\.com)$/;
    return emailRegex.test(email) && regexForPublicEmail.test(email);
  };

  const handleInputChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field] || errors.general) setErrors((prev) => ({ ...prev, [field]: "", general: "" }));
  };

  const account = () => ({
    fullName: formData.fullName
      .trim()
      .split(" ")
      .map((name) => name.charAt(0).toUpperCase() + name.slice(1))
      .join(" "),
    email: formData.email.trim().toLowerCase(),
    password: formData.password,
    responsibleAgentEmail: agentEmail || null,
    clientID: clientId || null,
  });

  const phoneNumber = () => `+${digits(selectedCountry.dialCode)}${removeLeadingZero(digits(formData.phone))}`;

  /* Step 1: check the details. Nothing is created yet. */
  const handleSignupSubmit = async () => {
    const newErrors = {};
    if (!formData.fullName.trim()) newErrors.fullName = "Full name is required";
    if (!formData.email.trim()) newErrors.email = "Email is required";
    else if (!validateEmail(formData.email.trim().toLowerCase())) newErrors.email = "Please enter a valid email address";
    if (!formData.password) newErrors.password = "Password is required";
    else if (formData.password.length < 6) newErrors.password = "Password must be at least 6 characters";
    setErrors(newErrors);
    if (Object.keys(newErrors).length) return;

    setLoading(true);
    try {
      await post("/signUp/check", { ...account(), reCaptchaToken: await recaptcha("signup") });
      setStep("phone");
    } catch (error) {
      setErrors(error.field ? { [error.field]: error.message } : { general: error.message });
    } finally {
      setLoading(false);
    }
  };

  /* Step 2: send the code (WhatsApp first; channel "sms" when they ask for SMS) */
  const sendCode = async (channel = "whatsapp") => {
    const result = await post("/signUp/sendCode", { phoneNumber: phoneNumber(), channel, reCaptchaToken: await recaptcha("signup_code") });
    setSent(result);
    return result;
  };

  const handlePhoneSubmit = async () => {
    if (digits(formData.phone).length < 7) {
      setErrors({ phone: "Enter your phone number" });
      return;
    }
    setLoading(true);
    try {
      await sendCode("whatsapp");
      setStep("verification");
    } catch (error) {
      setErrors({ phone: error.message });
    } finally {
      setLoading(false);
    }
  };

  /* Step 3: the code is right → the account is created */
  const handleVerify = async (code) => {
    try {
      const data = await post("/signUp", { ...account(), phoneNumber: phoneNumber(), phoneCode: code, reCaptchaToken: await recaptcha("signup") });
      localStorage.setItem("refreshToken", data.refreshToken);
      localStorage.setItem("accessToken", data.accessToken);
      setModalOpen(true);
    } catch (error) {
      // a problem with the name, email or password: back to step 1 to fix it
      if (error.field && !["phoneCode", "phoneNumber"].includes(error.field)) {
        setErrors({ [error.field]: error.message });
        setStep("signup");
        return;
      }
      throw error;
    }
  };

  const handleBack = () => {
    if (step === "verification") setStep("phone");
    else if (step === "phone") setStep("signup");
    else navigate("/");
  };

  const handleCountrySelect = (country) => {
    setSelectedCountry(country);
    setShowCountryDropdown(false);
    setSearchQuery("");
  };

  const toggleCountryDropdown = () => {
    setShowCountryDropdown(!showCountryDropdown);
    if (!showCountryDropdown) setSearchQuery("");
  };

  const filteredCountries = countries.filter(
    (country) => country.name.toLowerCase().includes(searchQuery.toLowerCase()) || country.dialCode.includes(searchQuery),
  );

  if (step === "verification") {
    return (
      <>
        <VerificationCode sentTo={sent?.sentTo || phoneNumber()} channel={sent?.channel || "whatsapp"} onVerify={handleVerify} onBack={handleBack} onResend={sendCode} />
        <VerificationSuccessModal isOpen={modalOpen} onClose={() => setModalOpen(false)} />
      </>
    );
  }

  return (
    <div className='get-started-container'>
      <button className='back-button' onClick={handleBack} aria-label='Back'>
        ←
      </button>

      <div className='get-started-header'>
        <span className='get-started-step'>Step {step === "signup" ? 1 : 2} of 2</span>
        <h1 className='get-started-title'>{step === "signup" ? "Get Started" : "Verify your phone"}</h1>
        <p className='get-started-subtitle'>{step === "signup" ? "Create your account to continue" : "We'll send a 6-digit code to your WhatsApp"}</p>
      </div>

      <div className='get-started-form'>
        {step === "signup" ? (
          <>
            <div>
              <input type='text' className='form-input' placeholder='Full Name' autoComplete='name' value={formData.fullName} onChange={(e) => handleInputChange("fullName", e.target.value)} />
              {errors.fullName && <div className='error-message'>{errors.fullName}</div>}
            </div>

            <div>
              <input
                name='email'
                type='email'
                className='form-input'
                placeholder='Enter your email'
                autoComplete='email'
                value={formData.email}
                onChange={(e) => handleInputChange("email", e.target.value)}
              />
              {errors.email && <div className='error-message'>{errors.email}</div>}
            </div>

            <div>
              <input
                type='password'
                className='form-input'
                placeholder='Password (min 6 characters)'
                autoComplete='new-password'
                value={formData.password}
                onChange={(e) => handleInputChange("password", e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSignupSubmit()}
              />
              {errors.password && <div className='error-message'>{errors.password}</div>}
            </div>

            {errors.general && <div className='error-message error-message--box'>{errors.general}</div>}

            <button disabled={loading} className='continue-button' onClick={handleSignupSubmit}>
              {loading ? <BtnSpinner size={20} strokeWidth={3} color='#fff' /> : "Continue"}
            </button>
          </>
        ) : (
          <>
            <div className='phone-input-container'>
              <div className='country-selector'>
                <div className='country-code' onClick={toggleCountryDropdown}>
                  <span className='country-flag'>{selectedCountry.flag}</span>
                  <span>{selectedCountry.dialCode}</span>
                  <span className={`dropdown-arrow ${showCountryDropdown ? "rotate" : ""}`}>▼</span>
                </div>
                {showCountryDropdown && (
                  <div className='country-dropdown'>
                    <div className='search-container'>
                      <input type='text' className='search-input' placeholder='Search' value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
                      <span className='search-icon'>🔍</span>
                    </div>
                    {filteredCountries.map((country) => (
                      <div key={country.code} className='country-option' onClick={() => handleCountrySelect(country)}>
                        <span className='country-flag'>{country.flag}</span>
                        <span className='country-name'>{country.name}</span>
                        <span className='dial-code'>{country.dialCode}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <input
                type='tel'
                className='phone-input'
                placeholder='0803 123 4567'
                autoComplete='tel-national'
                value={formData.phone}
                onChange={(e) => handleInputChange("phone", e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handlePhoneSubmit()}
              />
            </div>
            {errors.phone && <div className='error-message'>{errors.phone}</div>}

            <button className='continue-button' onClick={handlePhoneSubmit} disabled={!formData.phone.trim() || loading}>
              {loading ? <BtnSpinner size={20} strokeWidth={3} color='#fff' /> : "Send code"}
            </button>
          </>
        )}
      </div>
    </div>
  );
};

export default SignUp;
