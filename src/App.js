import logo from "./logo.svg";
import "./App.css";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";

import { useLayoutEffect, useEffect } from "react";
import PosSetup from "./component/PosSetup/PosSetup.jsx";
import Services from "./component/Services.jsx";
import Contact from "./component/Contact.jsx";
import SignUp from "./component/GettingStarted/SignUp.jsx";
import Demo from "./component/demo/Demo.jsx";
import SplashScreen from "./component/splashDisplay/SplashDisplay.jsx";
import MainSplashScreen from "./component/splashDisplay/SplashDisplay.jsx";
import PortalSelection from "./component/ChoosePortal/ChoosePortal.jsx";
import HardwareCheckoutPage from "./component/checkoutPage/CheckOutPage.jsx";
import BookOrder from "./bookedQuotation/BookedQuaution.jsx";
import ResetPassword from "./forgotPassword/ForgotPassword.jsx";
import StorelensePrivacyPolicy from "./component/dataAndPolicy/StorelensePolicy.jsx";
import TermsOfService from "./component/dataAndPolicy/TermsOfService.jsx";
import AccountDeletion from "./component/dataAndPolicy/AccountDeletion";
import RetailStores from "./solutionsPages/Retailstores.jsx";
import Analytics from "./solutionsPages/Analytics.jsx";
import InventoryManagement from "./solutionsPages/InventoryManagement.jsx";
import ECommerce from "./solutionsPages/ECommerce.jsx";
import WarehouseIntegration from "./solutionsPages/WarehouseIntegration.jsx";
import StoreCatalogue from "./storecatelogue/StoreCatalogue.jsx";
import VenueStorefront from "./restaurantCatalogue/client/VenueStorefront.jsx";
import TrackOrder from "./restaurantCatalogue/client/TrackOrder.jsx";
import HomePage from "./home/HomePage.jsx";
import HospitalityPage from "./hospitality/HospitalityPage.jsx";
import "./styles/backNav.css";
import SeoManager from "./site/SeoManager.jsx";
import OrderTracking from "./storecatelogue/OrderTracking.jsx";
import ProductPage from "./storecatelogue/ProductPage.jsx";
import SubscriptionPay from "./liveSub/SubscriptionPay";

function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return null;
}

function App() {
  useLayoutEffect(() => {
    updateViewportHeight();
    window.addEventListener("resize", updateViewportHeight);

    return () => window.removeEventListener("resize", updateViewportHeight);
  }, []);

  const updateViewportHeight = () => {
    let vh = window.innerHeight;
    document.documentElement.style.setProperty("--vh", `${vh}px`);
  };
  /* 
<div className='get-started-header'>
          {step === "signup" ? (
            <h1 className='get-started-title'>
              Get Started with{" "}
              <b style={{ color: "#rgb(17 114 255)" }}>
                {" "}
                Store<span style={{ color: "#2B9FB3" }}>Lense</span>
              </b>
            </h1>
          ) : (
            <h1 className='get-started-title'>Verify Your Phone Number</h1>
          )}
          <p className='get-started-subtitle'>{step === "signup" ? "Create your account to continue" : "We will send you a confirmation code"}</p>
        </div> */
  return (
    <BrowserRouter>
      <ScrollToTop />
      <SeoManager />
      <Routes>
        <Route path='/' element={<HomePage />} />
        <Route path='/hospitality' element={<HospitalityPage />} />
        <Route path='/pos-setup' element={<PosSetup />} />
        <Route path='/data-policy' element={<StorelensePrivacyPolicy />} />
        <Route path='/terms' element={<TermsOfService />} />
        <Route path='/services' element={<Services />} />
        <Route path='/verify_email/' element={<ResetPassword />} />
        <Route path='/delete-account' element={<AccountDeletion />} />
        {/* Add more routes as needed */}
        <Route path='/contact' element={<Contact />} />
        <Route path='/sign-up/' element={<SignUp />} />
        <Route path='/demo' element={<Demo />} />
        <Route path='/demo/spashScreen/display' element={<MainSplashScreen />} />
        <Route path='/solutions/retail-stores' element={<RetailStores />} />
        <Route path='/solutions/analytics' element={<Analytics />} />
        <Route path='/solutions/inventory-management' element={<InventoryManagement />} />
        <Route path='/solutions/ecommerce' element={<ECommerce />} />
        <Route path='/solutions/warehouse-integration' element={<WarehouseIntegration />} />
        <Route path='/portals' element={<PortalSelection />} />
        <Route path='/live/sub/:code' element={<SubscriptionPay />} />
        <Route path='/bookedOrders/' element={<BookOrder />} />
        <Route path='/stores/:storeID' element={<StoreCatalogue />} />
        <Route path='/check-out/' element={<HardwareCheckoutPage />} />
        <Route path='/product/:slug' element={<ProductPage />} />
        {/* hospitality: venue ordering pages */}
        <Route path='/restaurant/:venueId' element={<VenueStorefront venueType='restaurant' />} />
        <Route path='/bar/:venueId' element={<VenueStorefront venueType='bar' />} />
        <Route path='/cafe/:venueId' element={<VenueStorefront venueType='cafe' />} />
        <Route path='/track' element={<TrackOrder />} /> //hospitality: venue ordering pages
        <Route path='/track/:trackingCode' element={<TrackOrder />} /> //hospitality: venue ordering pages
        <Route path='/order/:orderNumber' element={<OrderTracking />} />
        <Route path='*' element={<div> 404 Not Found</div>} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
