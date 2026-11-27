# Smart Basket Grocery Delivery System

A full-stack grocery shopping platform with a polished storefront, AI-powered suggestions, user/vendor/admin authentication, basket management, order history, and payment flows.

## Features

- Unlimited cart support
- Admin, Vendor, and User login roles
- On-device face-presence check using the browser camera; password login is still required
- Smart grocery recommendations by budget and shopping intent
- Product comparison between groceries
- Expiry alert tracking
- Automatically hides expired products from customer listings and recommendations
- Varied expiry dates for seeded products, shown on product cards and in selection/cart notices
- Locally hosted fruit photos selected to match product names, with image credits and licenses documented in [FRUIT-IMAGE-SOURCES.md](./public/images/FRUIT-IMAGE-SOURCES.md)
- Drag products onto the cart to add them, with an expiry-date notice
- Purchased-item history with reminders when an item is due to expire in one or two days
- Product prices and stock refresh across open storefronts every five seconds
- Saved catalogue prices are shown until changed by a vendor; they are not live market quotes
- 360° product viewer
- Installable mobile PWA with an offline app shell
- Order history and admin summary dashboard
- Direct UPI QR checkout and Cash on Delivery
- Local SQLite database for persistent product, order, and user data
- 300 seeded products across nine grocery categories, in addition to the original sample products
- Customer Food List featuring five dishes on the main view and a paginated catalog of 240 distinct Indian dishes across 29 regions, with cuisine filters, ingredient shopping links, and serving-scaled shop-pack quantities/prices for 1–8 servings
- Private SmartBasket suggestion form with a customer history view and an admin feedback inbox
- Locally cached food photography for the recipe catalog, available offline after the app shell is installed

## Stack

- Frontend: HTML, CSS, JavaScript
- Backend: Node.js + Express
- Database: SQLite
- AI layer: lightweight recommendation engine using shopping intent + budget matching

## Run locally

From the project folder:

```bash
npm install
node server.js
```

Then open:

```text
http://localhost:3000
```

### Install on a phone

Tap **Get the app** on the website for device-specific install instructions. Mobile installation requires an HTTPS website address; a local address such as `http://192.168.x.x:3000` is only for testing and cannot install the app. On Android, use the install prompt or Chrome's **Install app** option. On iPhone/iPad, open the HTTPS site in Safari, tap **Share**, then **Add to Home Screen**. This creates an installable web app, not an APK download. The app shell can open offline, but product, account, checkout, and order data still require a network connection.

### Direct UPI QR setup

Copy `.env.example` to `.env`, then set the shop's real UPI ID (`UPI_VPA`). The optional display name (`UPI_PAYEE_NAME`) defaults to SmartBasket when left blank. UPI checkout stays disabled until a valid merchant ID is configured; do not use a customer's ID or a placeholder. The app generates a QR locally for Google Pay, PhonePe, Paytm, and other UPI apps; it does not send payment details to a gateway. Direct UPI transfers cannot be verified automatically. Submitted UPI orders remain `Awaiting payment verification` until an admin checks the merchant account and confirms receipt in the admin payment review panel. Cash on Delivery remains available.

In PowerShell, create the local configuration file with:

```powershell
Copy-Item .env.example .env
notepad .env
npm start
```

Replace all example values before using the app. `.env` is ignored by Git; never share it or commit private account information. Never treat a customer-submitted confirmation as proof that money was received.

## Account roles

Customers can register from the login screen. Admin and vendor accounts cannot be registered publicly. In non-production mode, local demo accounts are provisioned and shown when the Admin or Vendor role is selected:

| Role | Email | Password |
|---|---|---|
| Admin | `admin@smartbasket.demo` | `SmartBasketAdminDemo2026!` |
| Vendor | `vendor@smartbasket.demo` | `SmartBasketVendorDemo2026!` |

These shared demo credentials are for local testing only. Set `NODE_ENV=production` to disable demo accounts in production, or set `ENABLE_DEMO_ACCOUNTS=false`. Configure a real account in the local `.env` file using `ADMIN_EMAIL`, `ADMIN_PASSWORD`, optional `ADMIN_NAME`, `VENDOR_EMAIL`, `VENDOR_PASSWORD`, and optional `VENDOR_NAME`. A configured account replaces that role's demo account. Privileged passwords must be at least 12 characters. The server hashes passwords and issues role-bound sessions. Admins can update stock and verify UPI receipts; vendors can update product prices. Accounts are provisioned automatically when the server starts.

```powershell
Copy-Item .env.example .env
notepad .env
npm start
```

The Admin and Vendor login buttons accept the displayed demo credentials when demo mode is enabled, or the exact email/password configured in `.env`. Public privileged account creation remains disabled. Admins can update product stock and manage customer helpline tickets by changing their status and sending a reply. Vendors can record expected deliveries, add received quantities to product stock, update selling prices, and use the cost-plus price estimator (unit cost plus target margin).

Customers can submit a support request from the Customer helpline section after logging in and track its status and the admin's reply there. Customers also get a once-per-day login popup for in-stock products expiring within three days, with a shortcut to each product. The vendor price estimate is calculated only from the cost and margin entered; it is not a live market price.

The storefront refreshes product data from the server every five seconds while open and immediately when the browser tab regains focus. It uses saved catalogue prices until a vendor chooses to change them; there is no daily price-expiry requirement. These prices are not verified live market quotes. The cost-plus estimator is only a suggested value. Customer order history lists the products bought and their recorded expiry dates; it highlights purchased items that expire in one or two days.

### Email OTP login

Customers, admins, and vendors can request a one-time login code from the login screen. For Gmail, open the local `.env` file, set `SMTP_USER` to your Gmail address, create a Google App Password under Google Account → Security → 2-Step Verification → App passwords, and put that app password in `SMTP_PASS` (remove any spaces). Set `SMTP_FROM` to the same Gmail address, or to a sender label using that address, such as `Smart Basket <you@gmail.com>`. Gmail's SMTP host, port, and TLS settings are prefilled in the local `.env` template. Restart the server after saving `.env`, then try Email me a login code again. Use your Google App Password, not your normal Gmail password. OTP login stays unavailable until valid SMTP credentials are configured; password login continues to work. Codes expire after 10 minutes, and requests are rate limited. Do not send SMTP credentials in chat or commit `.env`.

The marketplace comparison page shows saved SmartBasket prices only; other retailers are marked unavailable because their price feeds are not connected. Order tracking shows the store's current order status; live GPS tracking is not available.

## Accounts

Create a customer account with your own name, email address, and password from the login screen. Use those same credentials to log in on future visits. The local face detector checks for a visible face on the device; it does not perform identity matching, and password login remains required. Camera access requires HTTPS and browser permission.

## Notes

This project is designed as a working portfolio-quality grocery app prototype. It uses local SQLite storage and browser-based face authentication simulation so it works without paid cloud services.
