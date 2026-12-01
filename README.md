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
- Product barcode scanning with a camera or connected scanner; the saved product price is added to the basket total
- Admin product management for saved selling prices, stock quantities in grams/kilograms, and barcode assignments
- Saved catalogue prices are shown until changed by an admin or vendor; they are not live market quotes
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

### Direct UPI QR checkout

The checkout displays the shop QR image at `public/upi-qr.jpg`. Replace that file with the shop's QR to change the payment destination. Customers scan it with a UPI app and enter the exact order total shown in checkout. The app records the order as awaiting verification after the customer reports payment; an admin must check the merchant account and confirm receipt in the admin payment review panel. Cash on Delivery remains available. Never treat a customer-submitted confirmation as proof that money was received.

## Account roles

Customers can register from the login screen. Admin and vendor accounts cannot be registered publicly. In non-production mode, local demo accounts are provisioned and shown when the Admin or Vendor role is selected:

| Role | Email | Password |
|---|---|---|
| Admin | `admin@smartbasket.demo` | `SmartBasketAdminDemo2026!` |
| Vendor | `vendor@smartbasket.demo` | `SmartBasketVendorDemo2026!` |

These shared demo credentials are for local testing only. Set `NODE_ENV=production` to disable demo accounts in production, or set `ENABLE_DEMO_ACCOUNTS=false`. Configure a real account in the local `.env` file using `ADMIN_EMAIL`, `ADMIN_PASSWORD`, optional `ADMIN_NAME`, `VENDOR_EMAIL`, `VENDOR_PASSWORD`, and optional `VENDOR_NAME`. A configured account replaces that role's demo account. Privileged passwords must be at least 12 characters. The server hashes passwords and issues role-bound sessions. Admins can update stock and prices, assign product barcodes, and verify UPI receipts; vendors can update product prices. Accounts are provisioned automatically when the server starts.

### Deploying on Render

For a Render Web Service, use `npm install` as the build command and `npm start` as the start command. In **Dashboard → your service → Environment**, set `NODE_ENV` to `production`, and set private `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `VENDOR_EMAIL`, and `VENDOR_PASSWORD` values (each privileged password must be at least 12 characters). Optional `ADMIN_NAME` and `VENDOR_NAME` values set the display names. Save the changes and redeploy. Production intentionally disables the local demo accounts; local demo credentials will not work on Render. Admin/vendor login accepts the configured email or the existing numeric account ID; email is recommended if the database is recreated. Never put real passwords in this repository or share them in chat.

Render's local service filesystem is not persistent across all service restarts/deploys. To retain products, accounts, orders, and prices, attach a persistent disk to the service (available on supported paid plans), mount it at `/var/data`, and set `DATABASE_PATH` to `/var/data/grocery.db`. Keep the service to one instance when using SQLite. Without persistent storage, the database may be recreated and old accounts/data will not be available; setting the privileged account environment variables lets the server recreate those role accounts at startup.

After redeploying, open the site in a fresh tab or refresh it once so the updated service worker clears cached frontend files. The comparison view uses saved SmartBasket prices; prices shown for other retailers are estimates, not live quotes.

```powershell
Copy-Item .env.example .env
notepad .env
npm start
```

The Admin and Vendor login buttons accept the displayed demo credentials when demo mode is enabled, or the exact email/password configured in `.env`. Public privileged account creation remains disabled. Admins can update product stock in grams or kilograms, set saved selling prices, assign unique product barcodes, and manage customer helpline tickets. Customers see the latest saved prices and stock on the storefront; open storefronts refresh every five seconds. Vendors can record expected deliveries, add received quantities to product stock, update selling prices, and use the cost-plus price estimator (unit cost plus target margin).

Customers can submit a support request from the Customer helpline section after logging in and track its status and the admin's reply there. Customers also get a once-per-day login popup for in-stock products expiring within three days, with a shortcut to each product. The vendor price estimate is calculated only from the cost and margin entered; it is not a live market price.

The storefront refreshes product data from the server every five seconds while open and immediately when the browser tab regains focus. It uses saved catalogue prices until an admin or vendor changes them; there is no daily price-expiry requirement. These prices are not verified live market quotes. The cost-plus estimator is only a suggested value. To use the barcode scanner, first assign each product's barcode in Admin tools; camera scanning requires a supported browser and HTTPS (or localhost), while a connected barcode reader can type into the barcode field. Customer order history lists the products bought and their recorded expiry dates; it highlights purchased items that expire in one or two days.

### Email OTP login

Customers, admins, and vendors can request a one-time login code from the login screen. For Gmail, open the local `.env` file, set `SMTP_USER` to your Gmail address, create a Google App Password under Google Account → Security → 2-Step Verification → App passwords, and put that app password in `SMTP_PASS` (remove any spaces). Set `SMTP_FROM` to the same Gmail address, or to a sender label using that address, such as `Smart Basket <you@gmail.com>`. Gmail's SMTP host, port, and TLS settings are prefilled in the local `.env` template. Restart the server after saving `.env`, then try Email me a login code again. Use your Google App Password, not your normal Gmail password. OTP login stays unavailable until valid SMTP credentials are configured; password login continues to work. Codes expire after 10 minutes, and requests are rate limited. Do not send SMTP credentials in chat or commit `.env`.

The marketplace comparison page shows saved SmartBasket prices only; other retailers are marked unavailable because their price feeds are not connected. Order tracking shows the store's current order status; live GPS tracking is not available.

## Accounts

Create a customer account with your own name, email address, and password from the login screen. Use those same credentials to log in on future visits. The local face detector checks for a visible face on the device; it does not perform identity matching, and password login remains required. Camera access requires HTTPS and browser permission.

## Notes

This project is designed as a working portfolio-quality grocery app prototype. It uses local SQLite storage and browser-based face authentication simulation so it works without paid cloud services.
