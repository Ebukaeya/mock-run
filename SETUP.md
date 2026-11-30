# Marketplace online orders: full setup

Customers order and pay on a store's StoreLense marketplace page, then follow the order on a tracking page. They can report a problem within 48 hours of delivery, rate the store, and **ask for a return** if the store takes returns.

The store gets a full-screen alert and a push notification. Its **Online orders** page is where it prepares the order, adds a rider, ships it and marks it delivered.

**Delivering is the sale.** When the store marks an order delivered, the server updates the stock, the product history, the user dashboard, the sales records, the store's day and the customer, the same way an offline sale does. It does **not** create a transaction in the sales book and nothing is queued: the online order is the record. The changed products are sent back to the device that delivered it (and to the store's other devices over the socket) so the inventory there updates straight away.

**Returns.** The store decides if it takes returns and for how many days. The customer asks from the tracking page (which items, how many, why), the store approves or declines, then refunds once the items are back: all of it or part. The store can also record a return itself. Items go back in stock, or are recorded as damaged.

The customer gets an **email** with the full order when it reaches the store, then updates when it ships, is delivered, is cancelled, and at each step of a return.

The owner's **Payouts** page shows what's ready, on hold and coming, and what they owe in fees. They add a payout bank account (protected by their StoreLense password), withdraw, and pay owed fees there. Everything ready is also **paid out automatically every Tuesday** (the next working day if Tuesday is a public holiday).

**Fees on every order** come from your environment variables (1.5): by default the customer pays a **₦100 service fee**, and **₦50** is taken from what the store receives. Change them without a code change; each order keeps the fees it was placed with.

---

## 0. File checklist

All 70 files are in this package, in folders that match your projects. Replace any copies you have from earlier in our chat with these.

### Server (your API project), 16 files

| File                                                              | Put it in                                                                                                                   |
| ----------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `server/models/storeOnlineOrderSchema.js`                         | `app/models/schemas/storeSchemas/` (updated: returns, `sale`, `amounts.refunded`, `returnUntil`)                            |
| `server/models/storePayoutSchemas.js`                             | `app/models/schemas/storeSchemas/`                                                                                          |
| `server/routes/storeOnlineOrders/onlineSaleEffects.js`            | `app/routes/storeOnlineOrders/` **new**: what delivering and returning do to stock, records, the dashboard and the customer |
| `server/routes/storeOnlineOrders/onlineDashboard.js`              | `app/routes/storeOnlineOrders/` **new**: the user dashboard for online sales and returns                                    |
| `server/routes/storeOnlineOrders/onlineReturns.js`                | `app/routes/storeOnlineOrders/` **new**: return rules, refunds                                                              |
| `server/routes/storeOnlineOrders/onlineOrderConfig.js`            | `app/routes/storeOnlineOrders/` (updated: fees from env, returns in the customer's view)                                    |
| `server/routes/storeOnlineOrders/onlineOrderService.js`           | `app/routes/storeOnlineOrders/` (updated: the socket event carries changed products)                                        |
| `server/routes/storeOnlineOrders/onlineOrderEmails.js`            | `app/routes/storeOnlineOrders/` (updated: uses your `sendEmail`, return emails)                                             |
| `server/routes/storeOnlineOrders/storeOnlineOrderPublicRouter.js` | `app/routes/storeOnlineOrders/` (updated: return requests, store info at checkout)                                          |
| `server/routes/storeOnlineOrders/storeOnlineOrderRouter.js`       | `app/routes/storeOnlineOrders/` (updated: delivery is the sale, returns, settings)                                          |
| `server/routes/storeOnlineOrders/storeOnlineOrderAdminRouter.js`  | `app/routes/storeOnlineOrders/` (updated: a StoreLense refund undoes the sale)                                              |
| `server/routes/storeOnlineOrders/paystack.js`                     | `app/routes/storeOnlineOrders/` (updated: part refunds)                                                                     |
| `server/routes/storeOnlineOrders/payoutService.js`                | `app/routes/storeOnlineOrders/` (updated: payout held while a return is open)                                               |
| `server/routes/storeOnlineOrders/storePayoutRouter.js`            | `app/routes/storeOnlineOrders/`                                                                                             |
| `server/routes/storeOnlineOrders/storePayoutAdminRouter.js`       | `app/routes/storeOnlineOrders/`                                                                                             |
| `server/routes/storeOnlineOrders/ownerPassword.js`                | `app/routes/storeOnlineOrders/`                                                                                             |

### Marketplace website (`storecatelogue/`), 25 files

| File                                                           |                                                                                        |
| -------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `StoreCatalogue.jsx` / `.css`                                  | your store page, same look, with the new features added (see section 4)                |
| `StoreInfoOverlay.jsx` / `.css`                                | **new**: about the store: address, delivery, pickup, payment, returns, the service fee |
| `TrackingReturns.jsx` / `.css`                                 | **new**: returns on the tracking page                                                  |
| `OrderTracking.jsx` / `.css`                                   | updated: returns, refunded amount, the progress as a circle track                      |
| `StatusRing.jsx` / `.css`                                      | **new**: the animated circle track on the tracking page                                |
| `CheckoutOverlay.jsx` / `.css`                                 | updated: what the service fee is for, the store's return window                        |
| `MyOrdersOverlay.jsx`                                          | updated: "Order again"                                                                 |
| `CartOverlay.jsx` / `.css`                                     | updated: styles for "Order again"                                                      |
| `orderApi.js`                                                  | updated: returns, saved items, recently viewed                                         |
| `ProductDetailOverlay.jsx`, `SearchOverlay.jsx`                | unchanged from the last package                                                        |
| `StoreReviews.jsx` / `.css`, `ProductPeekOverlay.jsx` / `.css` | unchanged from the last package                                                        |

| `ProductDetailOverlay.css`, `SearchOverlay.css` | yours, unchanged except the primary colour (below) |
| `quotationPdf.js` | yours, unchanged |

The whole store page, cart, checkout, tracking page and their sheets use one primary colour, the store page's teal `#37B4C5` (blue `#1D6FD8` is no longer used there): `#2A9FB0` on hover, `#23838F` for text on light-teal backgrounds, `#E9F6F8` / `#F2FAFB` for light-teal fills, `#BFE5EA` / `#A6DBE2` for borders and disabled buttons. The store app keeps the StoreLense blue. Keep your own `MediaViewerOverlay.jsx` / `.css`, `storelensSpiner/` and `../component/Footer`. They haven't changed.

The demo `store` and `products` arrays that used to be exported from `StoreCatalogue.jsx` are gone. If anything imported them, point it at your own sample data. The cart button sits in the header (on phones, on the right next to search). Once something is in the cart, the **View cart** bar floats at the bottom, on every screen size.

### Store app (`src/screens/stores/onlineOrders/`), 28 files

| File                                                                                                                                                                                                      |                                                                              |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `OnlineOrdersPage.jsx` / `.css`                                                                                                                                                                           | the page (updated: **Settings** button, puts changed stock on the device)    |
| `OnlineOrderDrawer.jsx` / `.css`                                                                                                                                                                          | one order (updated: delivering is the sale, returns, stock problems)         |
| `OrderReturns.jsx` / `.css`                                                                                                                                                                               | **new**: returns in the drawer: approve, decline, refund, record a return    |
| `OnlineStoreSettingsSheet.jsx` / `.css`                                                                                                                                                                   | **new**: selling online: orders on/off, pay on delivery, returns, delivery   |
| `applyProductsToDevice.js`                                                                                                                                                                                | **new**: writes the changed stock into the device's IndexedDB                |
| `onlineOrdersApi.js`                                                                                                                                                                                      | API calls (updated)                                                          |
| `OnlineOrderAlerts.jsx` / `.css`, `OrderItemPeek.jsx` / `.css`, `onlineOrdersConfig.js`                                                                                                                   | unchanged                                                                    |
| `PayFeesSheet.jsx`, `paystackInline.js` (**new**)                                                                                                                                                         | paying fees opens Paystack as an overlay in the app (inline), not a new page |
| `OnlinePayoutsPage.jsx` / `.css`, `PayoutAccountSheet.jsx` / `.css`, `WithdrawSheet.jsx` / `.css`, `PayFeesSheet.css`, `PayoutDetailSheet.jsx` / `.css`, `OrderPayoutSheet.jsx` / `.css`, `payoutsApi.js` | the Payouts page and its sheets                                              |

**Delete `recordOnlineSale.js`** from your app. Delivered orders no longer go into the sales book.

`preview/OnlineOrdersPreview.html` runs the whole flow in a browser with a pretend server. "Customer: a delivered order" opens an order with a return request.

---

## 1. Server

### 1.1 Copy the files

Put the 16 server files where the table says. You need `bcryptjs` if you don't have it (`npm i bcryptjs`). If your sign-in uses `bcrypt`, change the import in `ownerPassword.js` instead.

**`nodemailer` is no longer used.** Emails go through your own `sendEmail` (1.9), so you can remove it if nothing else uses it.

**Delivering and returns use MongoDB transactions** (`mongoose.startSession()` + `withTransaction`), the same as your offline transaction router. Atlas and any replica set support them.

### 1.2 Check the import paths

Each file has a `// TODO` at the top where it imports something of yours. They follow your transaction router and product router, so they're usually right. Check them anyway:

| File                                                           | Imports                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| -------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `onlineSaleEffects.js`                                         | `productModel`, `storesModel` from `mainStoreSchema.js` (**the model behind `/getStoreData/:storeID`**), `customerModel` (`customersSchema.js`), `employeeModel`, `salesRecordModel`, `adminOfficeMainModel`, `webStoreUserModels` (default export), `updateProductHistory` / `updateDashboardOnNewCustomer` / `createSalesRecord` from `tools/storeToolsAndFunctions.js`, `recordProductHistory` (default export of `routes/storeUtils/updateProductHistory.js`), `sendPushNotification` |
| `onlineDashboard.js`                                           | **the user dashboard model** that `updateUserDashboardForOfflineSales` updates (the one with `storesDailyDashboard`). Written as `dashboardModel` from `models/schemas/dashboardSchema.js`; point it at yours                                                                                                                                                                                                                                                                             |
| `onlineOrderEmails.js`                                         | `sendEmail` from `tools/emailServices.js`                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `onlineOrderService.js`                                        | `ioInstance` from `server.js`, `sendPushToUser`, the order model                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `storeOnlineOrderPublicRouter.js`, `storeOnlineOrderRouter.js` | `productModel`, `storesModel` (`mainStoreSchema.js`), the order model                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `storeOnlineOrderAdminRouter.js`                               | the order model                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `payoutService.js`, `storePayoutAdminRouter.js`                | `sendPushToUser`, the order model, `storePayoutSchemas.js`                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `ownerPassword.js`                                             | your owner (webstoreUser) model and its hashed `password` field                                                                                                                                                                                                                                                                                                                                                                                                                           |

### 1.3 Mount the routers

In `server.js`, put the public and admin routers **before** the store router. Otherwise `/storeOnlineOrders/:orderID` catches `/public/...` and `/admin/...`.

```js
import rateLimit from "express-rate-limit";
import storeOnlineOrderPublicRouter from "./app/routes/storeOnlineOrders/storeOnlineOrderPublicRouter.js";
import storeOnlineOrderRouter from "./app/routes/storeOnlineOrders/storeOnlineOrderRouter.js";
import storeOnlineOrderAdminRouter from "./app/routes/storeOnlineOrders/storeOnlineOrderAdminRouter.js";
import { startOnlineOrderJobs } from "./app/routes/storeOnlineOrders/onlineOrderService.js";

// customers: no login, rate limited
app.use("/storeOnlineOrders/public", rateLimit({ windowMs: 60_000, max: 60 }), storeOnlineOrderPublicRouter);
// StoreLense staff only
app.use("/storeOnlineOrders/admin", yourBackOfficeAuth, storeOnlineOrderAdminRouter);
// the store app (req.user = the store owner), same auth as your other store routes
app.use("/storeOnlineOrders", yourAuth, storeOnlineOrderRouter);

startOnlineOrderJobs(); // runs every 10 minutes, see 1.7
```

And for payouts, also **before** any other `/storePayouts` route:

```js
import storePayoutRouter from "./app/routes/storeOnlineOrders/storePayoutRouter.js";
import storePayoutAdminRouter from "./app/routes/storeOnlineOrders/storePayoutAdminRouter.js";

app.use("/storePayouts/admin", yourBackOfficeAuth, storePayoutAdminRouter); // StoreLense staff only
app.use("/storePayouts", yourAuth, storePayoutRouter); // the store owner
```

If you don't have `express-rate-limit`, install it with `npm i express-rate-limit`.

None of these routes ever return **400** or **401**, because the app treats them as an expired token. They use 422 for bad input, 403 for a wrong password, 404 for not found, 409 for "not allowed now" and 429 for locked.

### 1.4 Paystack

The routes use your existing `PAYSTACK_SECRET_KEY`. In your **existing** Paystack webhook, after the signature check, add:

```js
import { handleStoreOrderPaystackEvent } from "./app/routes/storeOnlineOrders/onlineOrderService.js";
import { handlePayoutPaystackEvent } from "./app/routes/storeOnlineOrders/payoutService.js";

if (event.data?.metadata?.kind === "storeOnlineOrder") {
  await handleStoreOrderPaystackEvent(event);
  return res.sendStatus(200);
}
// payouts (transfer.success / failed / reversed) and fee payments
if (await handlePayoutPaystackEvent(event)) return res.sendStatus(200);
```

How the money moves:

- **Pay online** opens Paystack with card, USSD and bank. **Bank transfer** opens it with bank transfer only.
- Both land in **StoreLense's** Paystack account. The store only sees the order once Paystack confirms the payment.
- If the amount paid doesn't match, the order goes to **Under review** (status `query`).
- Cancelling a paid order refunds it in full. A **return** refunds part or all of it through Paystack (`amount` in kobo).

### 1.5 Environment

```
PAYSTACK_SECRET_KEY=sk_live_…
STOREFRONT_URL=https://storelense.com          # marketplace pages; Paystack returns customers to STOREFRONT_URL/order/SL-XXXXXX?t=…
STORE_APP_URL=https://app.storelense.com       # optional: store app; falls back to FRONTEND_URL. After paying fees, Paystack returns owners to <it>/more/payouts?feeRef=…

SERVICE_FEE_CUSTOMER=100                       # ₦ the customer pays StoreLense on every order
SERVICE_FEE_STORE=50                           # ₦ taken from what the store receives
SERVICE_FEE_GHS=1,0.5                          # other currencies: customer,store (also KES, ZAR, USD, GBP, EUR)

PAYOUT_MODE=manual                             # manual (default): StoreLense pays withdrawals by hand · paystack: sent automatically
EMAIL_TIMEZONE=Africa/Lagos                    # times shown in emails
PAYOUT_HOLIDAYS=2027-03-10,2027-03-11          # optional: extra public holidays that move the Tuesday payout
PAYOUT_TZ_OFFSET=1                             # optional: hours from UTC for the payout day (Lagos = 1)
```

**Changing the service fee:** change `SERVICE_FEE_CUSTOMER` / `SERVICE_FEE_STORE` and restart. New orders use the new amounts straight away: at checkout, in the cart, in the store info sheet, on the Payouts page. Orders already placed keep the fees they were placed with, so payouts and owed fees never change after the fact. Update your terms when you change it. Without the variables, the defaults in `DEFAULT_FEES` (`onlineOrderConfig.js`) apply.

The SMTP settings (`SMTP_HOST`, `SMTP_USER`…) are **no longer used**; remove them.

### 1.6 Add fields to your store schema

The routes read these existing store fields: `storeName`, `storeImage`, `currency`, `deliveryFee`, `deliveryTime`, `phoneNumber`, `storeAddress`, `webstoreUser`, `averageRating`, `currentSalesToday`, `currentProfitToday`, `targetSales`, `targetProfit`, `onlineCustomers`, `lastSynced`.

Add these new ones:

```js
onlineVisitors: { type: Number, default: 0 },
lastOnlineVisitAt: { type: Date, default: null },
ratingCount: { type: Number, default: 0 },
acceptsOnlineOrders: { type: Boolean, default: true },   // false pauses ordering
acceptsPayOnDelivery: { type: Boolean, default: true },
pickupTime: { type: String, default: null },             // e.g. "30 minutes"
acceptsReturns: { type: Boolean, default: false },       // customers can ask for returns online
returnWindowDays: { type: Number, default: 7 },          // 1 to 90 days after delivery
returnPolicy: { type: String, default: "" },             // shown to customers (up to 600 characters)
```

The owner sets all of these from **Online orders → Settings** in the app (section 5).

Product fields read when an order is delivered or returned: `quantity`, `subUnits` (`id`, `conversionFactor`, `quantityOfSubUnitInStock`, `costPrice`), `costPrice`, `soldAmountToday`, `soldAmountAllTime`, `totalWorth`, `history`, `allSalesOnline`, `damagedAmount`, `reasonForDamage`, `stockLimit`. No new product fields are needed.

### 1.7 Background jobs (`startOnlineOrderJobs`)

Every 10 minutes, the server:

1. Sends **one** "Order due soon" push near the deadline, or "Order is late" once it passes.
2. **Completes** delivered orders 48 hours after delivery if nobody reported a problem. Orders paid online become `available` to withdraw, unless a return is open (then they wait for it).
3. **Cancels** online-payment orders still unpaid after 2 hours.
4. **Checks with Paystack** any Paystack payout still "on its way" after 30 minutes.
5. **The weekly payout** on the payout day (1.11).

If you run more than one server instance, call `startOnlineOrderJobs()` on **one** only.

### 1.8 Delivery deadline

Each order stores `deliveryWindowMinutes` and `deliverBy`.

- **The window:** delivery uses the store's `deliveryTime`, taking the higher number ("1–3 hours" → 3 hours). Pickup uses `pickupTime`. Defaults: 24 hours for delivery, 2 hours for pickup, never more than 14 days.
- **When the clock starts:** on payment for card and transfer, and when the order is placed for pay on delivery.
- It shows at checkout, on the tracking page, and in the store's alert, cards and drawer (blue, amber when due soon, red when late).

### 1.9 Emails (your `sendEmail`)

All emails go through your function:

```js
import { sendEmail } from "../../../tools/emailServices.js";
sendEmail(to, subject, text, html);
```

`sendMail` in `onlineOrderEmails.js` wraps it: it skips customers who gave no email, and logs (never throws) if sending fails, so an email problem can't break an order.

| When                        | Customer email                                                                                                                                                                              |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The order reaches the store | **Order confirmation**: every item, delivery, service fee and total, how it was paid, the address or pickup, "Expected by …", a **Track your order** button, the store's phone and WhatsApp |
| Shipped                     | "On the way" with the rider, or "Ready for pickup"                                                                                                                                          |
| Delivered                   | 48 hours to report a problem; they can rate the store; **until when they can return items** if the store takes returns                                                                      |
| Cancelled                   | With the reason, and the refund if they paid online                                                                                                                                         |
| Under review                | "We're checking your order"                                                                                                                                                                 |
| **Return requested**        | What they asked to return and what happens next                                                                                                                                             |
| **Return approved**         | Bring or send the items back, with the store's note                                                                                                                                         |
| **Return declined**         | The store's reason                                                                                                                                                                          |
| **Return refunded**         | How much, and how (back to their card/account, or cash/transfer/POS)                                                                                                                        |

The owner gets: **a return request** (what and why, with a link to the app), payout account added or changed, payout sent or failed, and fees paid.

`customerEmailFor(order, type, extra)` builds an email without sending it, handy for checking one.

### 1.10 Payouts and fees

Each order has a `payout.status`:

| Status       | Means                                                                                           |
| ------------ | ----------------------------------------------------------------------------------------------- |
| `notDue`     | Paid online, not delivered yet ("Coming")                                                       |
| `held`       | Delivered and inside the 48 hours, disputed / under review, or **a return is open** ("On hold") |
| `available`  | Ready to withdraw                                                                               |
| `processing` | In a payout on its way                                                                          |
| `paid`       | Paid out                                                                                        |
| `collected`  | Pay on delivery: the store already has the money                                                |

What the store gets from an online order is `amounts.storeReceives`: items plus delivery fee, minus the store fee, **minus any refunds for returns**.

**Fees on pay-on-delivery orders.** The store collects the whole amount, including the customer's service fee, so on delivery the order records `fee.owed` (service fee + store fee) as `owed`. They come off the next payout, or the owner pays them on the Payouts page. Pay on delivery pauses when fees owed reach ₦5,000 or any fee is 14 days old (`PAYOUT_RULES` / `FEE_OVERDUE_DAYS` in `payoutService.js`).

**A refund after the order was paid out** (a return completed after the payout went) is owed back the same way: `fee.owed` goes up by the refund, with `fee.reason` saying which return. It comes off the next payout.

The payout account, withdrawing and the password rules are as before: one account per owner, the name comes from the bank, saving needs the sign-in password, changes wait 24 hours, 5 wrong passwords lock for 15 minutes.

### 1.11 Weekly payouts (every Tuesday)

From **10:00 Lagos time every Tuesday** (the next working day if it's a public holiday), everything ready is paid out for each owner with a payout account, after owed fees, from ₦1,000. Once per owner per payout day. Owners can turn it off on the Payouts page and can still withdraw any day. Change the day or time with `PAYOUT_WEEKDAY` and `PAYOUT_HOUR` in `payoutService.js`.

### 1.12 Delivering is the sale

`POST /storeOnlineOrders/:orderID/deliver` runs **inside one MongoDB transaction** (all or nothing):

| What            | How (the same rules as your offline sale)                                                                                                                                                                                                                                           |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Stock**       | `quantity` goes down. Sub-units follow `processSubUnitSale`: they open base units when the sub-unit stock runs out (`ceil((qty − inStock) / conversionFactor)`)                                                                                                                     |
| **Product**     | `soldAmountToday`, `soldAmountAllTime`, `totalWorth`, the embedded `history` ("Sold 3 Pcs of … online (order SL-…)"), and `allSalesOnline` (one entry per day)                                                                                                                      |
| **Store's day** | `currentSalesToday` and `currentProfitToday` (profit = qty × (price − cost price))                                                                                                                                                                                                  |
| **Customer**    | Found by the owner and phone number (any format: `0803…`, `+234803…`). New customers are created with `purchaseChannel: "online"` and `userType: "notOnPlatform"`, and added to the store's `onlineCustomers`. Returning customers get `lastPurchaseDate` and `totalPurchaseAmount` |
| **Employee**    | `totalsSalesMade` (employee app)                                                                                                                                                                                                                                                    |
| **Order**       | `sale: { applied, at, total, profit, customer, customerID, newCustomer, handledBy }`, and `returnUntil` if the store takes returns                                                                                                                                                  |

If any product is missing or short of stock, **nothing changes** and the route returns **409** with `problems: ["Only 2 Bag of Rice in stock (the order has 3)", …]`. The app shows these so the store can restock or cancel.

**After it commits** (each part on its own, like your offline post-processing; a failure is logged and never undoes the sale):

- the user dashboard via `updateUserDashboardForOnlineSales`: total sales, orders, stock value, cash, profit, the **online** sales bucket (`sales.<hour>[0].online`, `sales.total[0].online`), and the sales/profit target effects;
- `updateDashboardOnNewCustomer` for a new customer;
- `recordProductHistory(…, "sold", …, newSalesRecord = true)` per product;
- `createSalesRecord` per item with `purchaseMode: "online"`, `status: "paid"`, `transactionID` = the order number;
- low-stock alerts, the admin dashboard, sales and profit target pushes.

The amount counted is **items + delivery fee**; the StoreLense service fee isn't the store's money.

The route returns `{ order, products }`. `products` are the changed products (`_id, name, quantity, subUnits, soldAmountToday, soldAmountAllTime, totalWorth, storeID`); the app writes them into the device (section 5). The socket event `storeOnlineOrder` carries them too, so the store's other devices update.

Delivering is **idempotent**: an order whose `sale.applied` is set is never counted twice.

### 1.13 Returns and refunds

The owner turns returns on in **Settings** and picks the window (3, 7, 14, 30 days or any number from 1 to 90) and writes the policy customers see.

**The customer asks** (tracking page, `POST /public/orders/:orderNumber/returns`): items and quantities, a reason, details. Allowed while the order is delivered, the window is open and something is left to return. The store gets a push, a socket update and an email; an online-paid order's payout is **held** while the return is open.

**The store answers** in the order drawer:

- **Approve** (optional note): the customer is told to bring or send the items.
- **Decline** (reason): the customer is told why; the payout hold is released.
- **Items are back: refund** (approved or not yet): choose **back in stock** or **damaged**, the refund amount (the full value is filled in; lower it for a part refund), and for pay on delivery **how the money went back** (cash, transfer, POS).

**The store records a return itself** ("Record a return"): picks the items and reason, then the same choices. Works whether or not the store takes returns online.

When a return is completed, inside one transaction:

| What        | How                                                                                                                                                             |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Stock       | **Back in stock:** `quantity` (or the sub-unit's stock) goes back up. **Damaged:** `damagedAmount` goes up with a `reasonForDamage` entry; stock stays as it is |
| Product     | `soldAmountAllTime` (and `soldAmountToday` if it was sold today) go down, the `allSalesOnline` entry for that day, the `history`                                |
| Store's day | If the order was delivered today, `currentSalesToday` / `currentProfitToday` go down (like your offline returns)                                                |
| Customer    | `totalPurchaseAmount` goes down                                                                                                                                 |
| Order       | `items[].returnedQty`, `amounts.refunded`, and `amounts.storeReceives` (or `fee.owed` if it was already paid out)                                               |

After it commits: the user's `salesChart` (that month's `onlineSales` for the store, by the items' share of the refund) and `productsSoldInAllStores` (`quantitySold`) go down, taking back what `createSalesRecord` added on delivery; `updateUserDashboardForOnlineReturn` (takes the refund off the online sales of the day it was delivered, adds to `totalReturns`, stock value back for restocked items), `recordProductHistory(…, "returned", …)`, and the sales record is marked `returned` (whole line) or its quantity and total reduced (part).

**The money:**

- **Paid online:** refunded through Paystack after the commit (`refundStatus` `pending`, then `processed`). If Paystack refuses, the return is still done, `refundStatus` is `failed`, and the order history says StoreLense will send it.
- **Pay on delivery:** the store gives it back itself and records how.
- **The most** a return can refund is the items' value (plus the delivery fee if everything comes back and the store ticks it), and never more than what's left of what the customer paid. **The service fee isn't refunded.**

**StoreLense refunds a delivered order** (dispute → `resolve` with `outcome: "refund"`): the whole sale is undone the same way, as a return `by: "storelense"` (stock back unless you send `restock: false`), and the customer is refunded in full.

### 1.14 Changes to the order schema

`storeOnlineOrderSchema.js` gains:

- `items[].returnedQty` and `items[].baseUnitsTaken`;
- `sale` (what delivering did);
- `returns[]` (number, by, items, reason, status, refund amount, method and status, restocked, dates);
- `returnUntil`, `amounts.refunded`, `fee.reason`.

Orders already saved keep working. Orders delivered **before** this update have no `sale.applied`: they were counted through the sales book, so returns aren't offered on them and the drawer shows "In your sales book" (`saleRecorded`). The `/sale` route is gone.

---

## 2. API reference

### Public: `/storeOnlineOrders/public` (no login)

| Method | Path                                               | What it does                                                                                                                                                             |
| ------ | -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| POST   | `/stores/:storeID/visit`                           | Counts a visit (once per device per day)                                                                                                                                 |
| GET    | `/stores/:storeID/checkout`                        | `{ currency, serviceFee, serviceFeeNote, deliveryFee, acceptsOnlineOrders, paymentMethods, returns: { allowed, days, policy }, deliveryTime, pickupTime, storeAddress }` |
| POST   | `/stores/:storeID/quote`                           | `{ fulfilment, items }` → server prices, problems, `deliveryWindowMinutes`                                                                                               |
| POST   | `/stores/:storeID/orders`                          | Places the order → `{ order, trackingToken, payUrl }`                                                                                                                    |
| GET    | `/stores/:storeID/reviews?page=`                   | Reviews from delivered orders                                                                                                                                            |
| GET    | `/products/:productID`                             | Public item details (never the cost price)                                                                                                                               |
| GET    | `/orders/:orderNumber?t=`                          | The order for the tracking page. Items carry `itemID`, `returnedQty`, `returnable`; plus `returns`, `returnUntil`, `amounts.refunded`, `can.return`                      |
| POST   | `/orders/:orderNumber/verify?t=`                   | Checks the payment with Paystack                                                                                                                                         |
| POST   | `/orders/:orderNumber/pay?t=`                      | Pay again → new `payUrl`                                                                                                                                                 |
| POST   | `/orders/:orderNumber/cancel?t=`                   | `{ reason }`, only before preparing starts                                                                                                                               |
| POST   | `/orders/:orderNumber/received?t=`                 | "I got everything" → complete                                                                                                                                            |
| POST   | `/orders/:orderNumber/dispute?t=`                  | `{ reason, details }`, within 48 h of delivery                                                                                                                           |
| POST   | `/orders/:orderNumber/rate?t=`                     | `{ stars, comment }`                                                                                                                                                     |
| POST   | `/orders/:orderNumber/returns?t=`                  | **new** `{ items: [{ item, qty }], reason, details }`                                                                                                                    |
| POST   | `/orders/:orderNumber/returns/:returnID/cancel?t=` | **new** while the store hasn't answered                                                                                                                                  |

### Store: `/storeOnlineOrders` (owner and employee apps, logged in)

| Method | Path                                   | What it does                                                                                                                                                 |
| ------ | -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| GET    | `/?tab=&storeID=&q=&from=&to=&page=`   | `{ orders, counts, stores, page, pages }`                                                                                                                    |
| GET    | `/settings/:storeID`                   | **new** `{ settings }`                                                                                                                                       |
| POST   | `/settings/:storeID`                   | **new** `{ acceptsOnlineOrders, acceptsPayOnDelivery, acceptsReturns, returnWindowDays, returnPolicy, deliveryTime, pickupTime, deliveryFee }` (any of them) |
| GET    | `/:orderID`                            | One order                                                                                                                                                    |
| POST   | `/:orderID/prepare`                    | Start preparing                                                                                                                                              |
| POST   | `/:orderID/rider`                      | `{ name, phone, company? }`                                                                                                                                  |
| POST   | `/:orderID/ship`                       | Shipped, or "Ready for pickup"                                                                                                                               |
| POST   | `/:orderID/deliver`                    | `{ collectedAs }` for pay on delivery → `{ order, products }`. **The sale** (1.12). 409 + `problems` if stock doesn't match                                  |
| POST   | `/:orderID/cancel`                     | `{ reason }`; refunds online payments                                                                                                                        |
| POST   | `/:orderID/returns`                    | **new** the store records a return: `{ items, reason, restock, refundAmount?, includeDelivery?, refundMethod?, note? }` → `{ order, products }`              |
| POST   | `/:orderID/returns/:returnID/approve`  | **new** `{ note? }`                                                                                                                                          |
| POST   | `/:orderID/returns/:returnID/reject`   | **new** `{ reason }`                                                                                                                                         |
| POST   | `/:orderID/returns/:returnID/complete` | **new** `{ restock, refundAmount?, includeDelivery?, refundMethod?, note? }` → `{ order, products }`                                                         |

Every POST also takes `{ employee }` (employee app) for the order history. `refundAmount` left out = the full amount allowed.

### StoreLense staff: `/storeOnlineOrders/admin`

| Method | Path                | What it does                                                                                                                |
| ------ | ------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| GET    | `/issues`           | Disputed and under-review orders                                                                                            |
| POST   | `/:orderID/query`   | Puts an order under review                                                                                                  |
| POST   | `/:orderID/resolve` | `{ outcome: "release" \| "refund", note, restock? }`. A refund of a delivered order undoes the sale → `{ order, products }` |

### Payouts: `/storePayouts` and `/storePayouts/admin`

Unchanged: summary, orders, history, banks, account lookup, account, weekly on/off, withdraw, pay fees; staff mark payouts paid or failed.

---

## 3. How an order moves

| Status                 | Who               | What happens                                                                                                                                     |
| ---------------------- | ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `pending`              | customer          | Placed. Online payments reach the store only after Paystack confirms. Store alerted                                                              |
| `pending` + preparing  | store             | Start preparing. The customer can no longer cancel                                                                                               |
|                        | store             | Add the rider                                                                                                                                    |
| `shipped`              | store             | Mark shipped, or "Ready for pickup"                                                                                                              |
| `delivered`            | store             | Mark delivered (pay on delivery: how they paid). **Stock, records, dashboard and customer update.** The 48 hours start; the return window starts |
| `delivered` + complete | customer or timer | "I got everything", or 48 hours with no problem → payout `available`                                                                             |
| return                 | customer or store | Requested → approved / declined → refunded (part or all). Payout held while open                                                                 |
| `dispute`              | customer          | Problem reported within the 48 hours → payout on hold                                                                                            |
| `query`                | StoreLense        | Under review                                                                                                                                     |
| `cancelled`            | anyone            | Needs a reason. Paid orders are refunded; a delivered one has its sale undone                                                                    |

---

## 4. Marketplace website (`storecatelogue/`)

1. Copy the files from the checklist into `storecatelogue/`.
2. The tracking route next to the store route in `App.js` (if you haven't already):

   ```jsx
   import OrderTracking from "./storecatelogue/OrderTracking";
   <Route path='/order/:orderNumber' element={<OrderTracking />} />;
   ```

3. The store page is at `/stores/:storeID` (`storePath` in `orderApi.js`); if you ever move it, change `storePath` to match.

**The store page** keeps its look (`slc-` classes). Added:

- **Actions:** Share (the phone's share sheet, or copies the link) and **Info** next to Call, Message and Location. Info opens the store info sheet: address, phone, delivery and pickup, payment methods, the return policy, and what the service fee is for. On phones the five buttons show the icon above the label.
- **What the store offers:** "7-day returns" and "Pay on delivery" under the buttons, when the store offers them.
- **Banners:** one when the store has paused ordering, and one for the customer's latest order ("Track it, report a problem or ask for a return"). A green dot on the orders button when there's a recent order.
- **Rows:** **Deals** (biggest discount first; "See all" filters the products), Popular Items, **Saved for you** and **You looked at**.
- **Filters and sort** under the categories: On sale, In stock, Delivered; Popular, price both ways, A to Z. "Clear" resets them.
- **Cards:** the discount ("−7%") and the old price, **Only 3 left**, **Pickup only**, a heart to save it, and the + turns into a − 1 + counter once it's in the cart.
- **The View cart bar** at the bottom ("2 · View cart · ₦70,000") once something is in the cart, on every screen size.
- **Your orders → Order again** puts what's still sold back in the cart.

Saved items, recently viewed and orders stay on the customer's device (localStorage, per store).

**Checkout** explains the service fee under its line (from `serviceFeeNote`) and says the store's return window.

**Tracking page → Returns** (when the store takes returns and the window is open):

- **Return items:** pick items and quantities (up to what's left), a reason, details. It shows the items' value and that the service fee isn't refunded.
- Each return shows its status (waiting for the store, approved: bring the items, declined with the reason, done with how much was refunded and how), and the customer can cancel a request the store hasn't answered.
- Returned items show "2 returned", and the totals show "Refunded for returns".

**Tracking page → progress** is an animated circle track (`StatusRing`): the teal fill draws round to where the order is, then keeps flowing (light streams along it), and a glowing head marks where it's got to while the order is moving. Small marks show each step on the ring; the next one is dashed. In the middle: an icon for where the order is now and "3 of 4". Next to it (under it on phones): "Order status", the status in large type, "Next: Delivered" (or the delivery time once done), and every step with its time ("9:12 AM", "Yesterday 12:06 PM", "23 Nov 12:06 PM") joined by a line. Cancelled, disputed and under-review orders turn the track grey and stop the flow. Nothing moves for people who've turned on reduced motion.

---

## 5. Store app (`src/screens/stores/onlineOrders/`)

1. Copy the files from the checklist into the folder, and **delete `recordOnlineSale.js`**.
2. **The device's stock:** check the import in `applyProductsToDevice.js`:

   ```js
   import { getAllData, saveData } from "../../../tools/indexdb";
   ```

   After a delivery or return, it reads the store's data with `getAllData(storeName)`, updates `quantity`, `subUnits`, `soldAmountToday`, `soldAmountAllTime` and `totalWorth` of the changed products in `storeProductCollection`, and saves it with `saveData(storeName, data)`. `storeName` is the order's store name, the key your app saves each store under. If your key is different (the store ID, say), change the first argument where `applyProductsToDevice` is called in `OnlineOrderDrawer.jsx` and `OnlineOrdersPage.jsx`. It never throws: if it can't update, your next sync does.

3. **The page and the alert:** as before.

   ```jsx
   <OnlineOrderAlerts socket={socket} onView={(order) => openOnlineOrders(order._id)} />
   <OnlineOrdersPage socket={socket} openOrderID={orderIdFromAlertOrPush} onOpenPayouts={() => navigate("/more/payouts")} />
   ```

   `soldBy` is no longer used (nothing goes into the sales book); the employee is still recorded with every step, and on the sale (`sale.handledBy`).

**In the drawer:**

- **Mark delivered** → "Delivered. Stock and records updated". The money card shows "Sold …: stock, sales records, dashboard and customer updated", and "… added to your customers" for a new customer.
- If the stock doesn't cover the order, a banner lists what's short and nothing changes.
- **Returns:** each return with who asked, what, why and its status. **Approve**, **Items are back: refund**, **Decline**. "Record a return" for items brought back to the shop.
- The refund sheet: back in stock or damaged; the amount (full value filled in, "Full ₦…" to reset); refund the delivery fee too (when everything comes back); for pay on delivery, Cash / Transfer / POS; a note for the customer. Online payments go back through Paystack.
- Items show "2 returned"; the money shows "Refunded for returns".

**Settings** (owner app only; it's hidden in the employee app): take online orders on/off, pay on delivery, **returns on/off with the number of days and the policy**, the delivery fee, delivery time and pickup time. Customers see changes straight away. Pass `canEditSettings={false}` to hide it anywhere else.

---

## 6. Test it

Use the Paystack **test** key first.

1. Turn returns on in **Online orders → Settings** (7 days, a short policy). The store page should show "7-day returns", and Info should show the policy.
2. Order from the store page and pay with a Paystack test card. The order confirmation email should arrive.
3. In the store app: Start preparing → add a rider → Mark shipped → **Mark delivered**. Check:
   - the products' stock went down in Inventory **on this device without a sync**, and on a second device logged in;
   - the dashboard's online sales, the sales records (`purchaseMode: "online"`, transaction ID = the order number), the product history, and the customer (new, online);
   - **no** new transaction in the sales book.
4. Set a product's stock lower than an order needs, then try to deliver it: the drawer should list the problem and nothing should change.
5. On the tracking page, **Return items**: pick one item, a reason. The store gets a push and an email; the payout shows "on hold".
6. In the drawer: **Approve**, then **Items are back: refund** with a lower amount (a part refund). Check the Paystack refund for that amount, the stock back, `totalReturns` on the dashboard, the customer's email, and "Refunded for returns" on both sides.
7. **Record a return** on a pay-on-delivery order as **Damaged**, refunded by **Cash**: stock stays, `damagedAmount` goes up.
8. Complete a return on an order that was already paid out: the Payouts page should show the refund as owed.
9. Change `SERVICE_FEE_CUSTOMER` to 150 and restart: new checkouts show ₦150; older orders keep ₦100.
10. The rest as before: disputes, ratings, payouts, weekly payout, fees.

The preview (`OnlineOrdersPreview.html`) runs all of this with a pretend server. "Customer: a delivered order" opens one with a return request; under **Store: online orders**, the Delivered tab has the same order with **Approve** and **Items are back: refund**. Under **Store: payouts** the password is `storelense`.

## 7. If something doesn't work

| Problem                                                                    | Fix                                                                                                                                                                                  |
| -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| The store app logs out on an order action                                  | Something returned 400 or 401. These routes don't, so check a proxy or other middleware                                                                                              |
| `/storeOnlineOrders/public/...` asks for login                             | Mount the public router **before** the store router (1.3)                                                                                                                            |
| Deliver fails with "Transaction numbers are only allowed on a replica set" | Your MongoDB isn't a replica set. Atlas is; for a local server, start it as a one-node replica set                                                                                   |
| Deliver says the stock doesn't match                                       | It's right: restock in Inventory (or cancel), then deliver again. Nothing was changed                                                                                                |
| Stock on the device doesn't change after delivering                        | Check the `indexdb` import and the `storeName` key in `applyProductsToDevice.js` (section 5, step 2)                                                                                 |
| Dashboard doesn't change after delivering                                  | Check the dashboard model import in `onlineDashboard.js`; the server log says `ONLINE SALE SL-…: dashboard failed` with the reason. Like offline sales, today's dashboard must exist |
| No customer created                                                        | Check the `customerModel` import; the log says `ONLINE SALE … failed` if anything after the commit fails                                                                             |
| Return refund shows "failed"                                               | Paystack refused it (often a balance or a too-old transaction). Send it from the Paystack dashboard; the return is already done                                                      |
| Customers can't ask for a return                                           | Returns are off, the window has closed, or the order was delivered before this update (no `sale.applied`)                                                                            |
| No emails                                                                  | Check `sendEmail` in `tools/emailServices.js` and the import in `onlineOrderEmails.js`; the log says `email failed` with the reason                                                  |
| The service fee didn't change                                              | Restart the server after changing `SERVICE_FEE_*`; check the variable names (1.5)                                                                                                    |
| "That password isn't right" with the right password                        | Point `ownerPassword.js` at your user model and password field (1.2)                                                                                                                 |

## 8. Paying fees: Paystack inline

When an owner pays their fees (Payouts → **Pay now**), Paystack opens as an overlay on top of the app; the owner never leaves it.

- `POST /storePayouts/fees/pay` starts the payment on the server (amount, reference and metadata are set there, never by the app) and returns `{ reference, accessCode, payUrl }`.
- `paystackInline.js` loads Paystack's script once (`https://js.paystack.co/v2/inline.js`) and opens the overlay with `accessCode` (`PaystackPop.resumeTransaction`). No public key is needed in the app.
- **Paid:** the overlay closes, the app asks the server (`/fees/verify`), and on "paid" the sheet closes with "Fees paid", and the balances refresh.
- **Closed without paying:** the overlay closes and the sheet stays open with "Payment cancelled. Nothing was charged." For a bank transfer: "If you've sent the transfer, it shows as paid once Paystack confirms it" (the webhook finishes it).
- **If the overlay can't load** (no connection to Paystack, a blocker), it falls back to Paystack's page, which returns the owner to `/more/payouts?feeRef=…`.
- If your app sets a Content Security Policy, allow `https://js.paystack.co` (script) and `https://checkout.paystack.com` (frame).

## 9. Store-page visitors and the online conversion rate

Each visit to a store's marketplace page (once per device per day) now does two things:

- **The store:** `onlineVisitors` +1 and `lastOnlineVisitAt` (the all-time count).
- **Today's dashboard** (`updateUserDashboardForOnlineVisit` in `onlineDashboard.js`): the store's `onlineVisitors` goes up by 1 in that 2-hour slot (`0`, `2` … `22`) and in `total`, the same slots as `profit` and `sales`.

Delivering an online order also adds 1 to the day's **`onlineOrders`**. Both then refresh **`onlineConversionRate`** = online orders ÷ visitors × 100, rounded to one decimal, 0 to 100 (0 when nobody visited). It's separate from `conversionRate`, which the sales and profit targets still move.

Add the two new numbers to the store dashboard template (where you create a store, and where each new day's dashboard is made) so they start at 0:

```js
onlineOrders: 0,
onlineConversionRate: 0,
```

The updates treat a missing field as 0, so older days work without it. Like your other dashboard updates, a visit is only recorded if today's dashboard exists; if it doesn't, the server logs `online visit: dashboard not updated` and the store's own count still goes up.

## 10. Customer profile: online orders

Online customers (`purchaseChannel: "online"`) now show their online orders in the customer profile instead of in-store transactions.

- Server: `GET /storeOnlineOrders/customer/:customerID` → `{ orders, summary: { count, spent, refunded, open, cancelled } }`. It matches orders by the customer they were recorded against at delivery (`sale.customerID` / `sale.customer`) and by phone number, so orders that haven't been delivered yet show too. Newest first, up to 100. 404 if the customer isn't one of yours.
- `onlineSaleEffects.js` now exports `phoneVariants`, which the route uses.
- Store app: `getCustomerOnlineOrders(customerID)` in `onlineOrdersApi.js`; `CustomerOnlineOrders.jsx/.css` (`cdoo__`) in the customers folder; `CustomerdetailsOverlay.jsx` picks orders or transactions from `purchaseChannel`. Tapping an order opens it on `/online-orders?order=…`.

## 11. Product pages and product delivery fees

Every product has its own page: `storelense.com/product/<name>-<productID>`, e.g. `/product/amstel-malt-500ml-6996dbd443173b048606bdce`. Only the 24-character ID at the end finds the product, so renaming a product never breaks old links (the page tidies the address to the new name).

- **Route** in the marketplace `App.js`, next to the store route:

  ```jsx
  import ProductPage from "./storecatelogue/ProductPage";
  <Route path='/product/:slug' element={<ProductPage />} />;
  ```

- **Server:** `GET /storeOnlineOrders/public/products/:productID/page` → `{ product, store, related }`. The product has the same fields the store page uses (so it goes straight into the same cart), never the cost price. `related` is up to 8 in-stock products from the store, same category first.
- **The page:** photos and video (swipe, thumbnails, full screen), price and sale, stock ("Only 3 left"), sizes (sub-units), quantity, Add to cart, Buy now (adds it and opens checkout on the store page), save, share, delivery fee for this item, pickup, payment, returns, the description, the store (call, WhatsApp, visit), and more from the store. On phones the price and Add to cart stay at the bottom. It counts a store visit and adds the product to "You looked at".
- **The store page** opens the cart with `?cart=1` and checkout with `?checkout=1` (used when coming back from a product page). The product sheet has **Share** and **Full product page**.
- **Link previews:** the page sets the title, description and `og:` tags in the browser. WhatsApp and Facebook read these from the HTML before any JavaScript runs, so for rich previews of product links, have your server (or a prerender service) fill them in for `/product/*` URLs.

**Product delivery fees.** A product with its own `deliveryFee` (more than 0) uses it instead of the store's; every other product uses the store's. An order is one delivery, so it pays the highest fee among its items. Store ₦1,500, Amstel ₦800: Amstel alone pays ₦800; Amstel with rice pays ₦1,500; a ₦5,000 freezer with anything pays ₦5,000. Pickup is always free. The checkout quote, the cart estimate, the product sheet and the product page all use this rule (`deliveryFeeFor` on the server, `deliveryFeeOf` in `orderApi.js`).

Add the field to your product schema if it isn't there, and to your product form in the store app:

```js
deliveryFee: { type: Number, default: null }, // this product's own delivery fee; empty or 0 = use the store's
```

## 12. Pay at pickup, and stores that are offline

**Pickup orders paid when collected** (pickup + the pay-on-delivery method):

- **Customer:** at checkout, with Pickup chosen, the option reads **Pay at pickup**, "Cash, POS or transfer when you collect it". The tracking page says "Pay at pickup", then "Paid at pickup". (The pickup email already said "Pay when you collect it".)
- **Store app:**
  - the order card shows a **Pays at pickup** tag and "Not paid · customer pays at pickup";
  - the new-order alert shows "Not paid · pays ₦… at pickup";
  - the drawer opens with an amber **Not paid yet · the customer pays ₦… at pickup** banner (take cash, POS or transfer when they come; stock only changes when it's marked collected) with a **Cancel this order** button;
  - the next-step text says the same, and Mark collected asks how they paid.
- **Cancelling** a pickup order offers **Customer didn't come to collect it** first, and says there's nothing to refund when nothing was paid. Pending and ready-for-pickup orders can be cancelled; the customer is told the reason.
- Helpers in `onlineOrdersConfig.js`: `paysAtPickup`, `unpaidAtPickup`, `payLabel`, `cancelReasonsFor`.

**Stores not published on the marketplace.** Your store field `isPublishedOnline` (`{ type: Boolean, default: false }`) controls it: only `true` is published; `false` or missing is offline.

- The store page and links to its products show only the store's details (`StoreOffline.jsx`): name, logo, category, rating, "Offline on StoreLense", address, phone, Call, WhatsApp and Directions. No products, no cart, and no visit is counted.
- The server refuses quotes and orders (409, `offline: true`), the checkout info returns `published: false` with no ways to pay, the product page route returns `{ offline: true, product: null, store, related: [] }`, and the product peek returns 404.
- Your `/getStoreData/:storeID` route must return `isPublishedOnline` (the store page reads it). The rule lives in `isStorePublished` (`onlineOrderConfig.js`) and `isStoreOnline` (`orderApi.js`).

## 13. Photos with the background removed

Products with `removeBackground: true` (the "Remove photo background online" switch) show their photos on the marketplace with the background removed and a white background, everywhere: store page cards, the product sheet, the product page (gallery, thumbnails, more from the store, link preview image; the product-page route sends the original photos with `removeBackground`, and the page cleans them at the size it shows), search, the cart, the order item peek, and the order lines (so emails, tracking and the store's order drawer show the clean photo too).

- It's done in the Cloudinary link, exactly like the app's "Online" preview (`noBgUrl`): `…/image/upload/e_background_removal/f_webp,q_auto,w_600/…`, a see-through WebP on the white card. Every place uses the same 600px link as the app's preview, so a photo is processed once (when the owner turns the switch on) and is ready by the time customers see it. The stored photo never changes, and the store app keeps showing the originals.
- Only Cloudinary photos are changed; videos and photos hosted elsewhere stay as they are. Applying it twice changes nothing.
- Helpers: `onlinePhoto`, `onlinePhotos`, `mainPhoto` in `orderApi.js`; `onlinePhoto`, `onlinePhotos` in `onlineOrderConfig.js`.
- Cloudinary's background removal is an add-on on your Cloudinary account. The first time a photo is requested Cloudinary answers 423 (Locked) for a few seconds while it processes; the page shows the original photo meanwhile and swaps in the clean one when it's ready (`onPhotoError`). StoreLense's default placeholder image is never sent for removal. If you change `noBgUrl` in the app, change `noBg` in both files to match.

## 14. Faster photos on the marketplace

Every Cloudinary product photo on the marketplace is now sent sized and compressed: `f_auto,q_auto,c_limit,w_<width>`. Browsers get WebP or AVIF where they support it, Cloudinary picks a quality that looks the same, and small photos are never made bigger.

| Where                                                                                                                       | Width                   |
| --------------------------------------------------------------------------------------------------------------------------- | ----------------------- |
| Cart and search thumbnails, product page thumbnails                                                                         | 200px                   |
| Store page cards, the product sheet, "More from" tiles, item peek, order lines (emails, tracking, the store's order screen) | 600px                   |
| The product page's big photo and link preview                                                                               | 1200px                  |
| Full screen (tap a photo)                                                                                                   | **the original upload** |

Products with **Remove photo background** on use the app's Online link (`e_background_removal/f_webp,q_auto,w_600`) everywhere instead, so each photo is processed once. If a sized link ever fails, the original shows (`onPhotoError`). Photos hosted outside Cloudinary and videos are left as they are. The product page and item peek routes send the original photos with `removeBackground`, and the page builds the right size.

## 15. Finding orders, and the pickup code

**Search finds any order.** Typing in the orders page search now looks through **every tab and every date**, not just the tab you're on. (Before, searching SL-MCAUV2 on the New tab showed "No new orders" if that order was already Preparing, Ready or Delivered.) A blue bar says "N orders match … across all tabs and dates", with **Clear**; the tabs and date filters fade while you search. One box finds:

- the order number in any case, with or without the dash or spaces (`SL-MCAUV2`, `slmcauv2`, `sl mcauv2`);
- the customer's name;
- their phone however it was typed (`08031234567` finds `+234 803 123 4567`);
- the 4-digit pickup code;
- a scanned pickup QR (exactly that order, and it opens).

The rule lives in `orderSearchFilter` (`onlineOrderConfig.js`). The list response adds `searching` and `total`.

**Pickup code.** Every new pickup order gets a 4-digit code. The customer has it; the store doesn't, so an order is only handed over to whoever has the customer's link or email.

- **Customer:** the tracking page shows the code in big digits with a QR (`PickupCodeCard.jsx`, tap to show it full screen and white for scanning). It's also in the order email and the "ready for pickup" email. It disappears once the order is collected or cancelled.
- **Store app:** **Mark collected** asks for the code. Type it, or tap **Scan QR** to use the camera (`PickupScanner.jsx`). For pay at pickup, the same window asks how they paid. **Scan pickup QR** next to the search finds and opens the order straight from the customer's phone.
- **Wrong codes:** each wrong code says how many tries are left. After 5 wrong codes, only the owner can hand it over.
- **No code (phone died, etc.):** "Customer can't find their code?" lets the **owner** hand it over with a reason, after checking the name and phone shown. The reason goes on the order's timeline ("Handed over without the pickup code: …") and in `pickupCheck`. Employees see that only the owner can do this (409).
- **Older orders** placed before this change have no code and are collected as before.
- **Server:**
  - the schema adds `pickupCode`, `pickupTries` and `pickupCheck`;
  - `storeView` removes the code and adds `hasPickupCode`, `pickupLocked` and `pickupTriesLeft`;
  - `publicView` sends `pickupCode` only while the order can be collected;
  - deliver takes `{ collectedAs, pickupCode }` or `{ collectedAs, override: { reason } }`. A wrong code returns 422 with `field: "pickupCode"` and `triesLeft`. Locked or employee override returns 409. It never returns 400 or 401.
- **Install** in the web app: `npm i qrcode jsqr`. `qrcode` draws the customer's QR; `jsqr` reads it on cameras where the browser has no built-in QR reader (Safari, Windows Chrome). The camera needs HTTPS, which the app already uses.
- `deliverOrder(id, how, employee)` in `onlineOrdersApi.js` now takes an object (`{ collectedAs, pickupCode, override }`) instead of `collectedAs`. The drawer is the only caller.
