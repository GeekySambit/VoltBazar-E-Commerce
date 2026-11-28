# VoltBazaar

A complete electronics store built with MongoDB, Express, React and Node.js. Prices are in Indian rupees.
One Node server delivers both the website and the API, so you host a single app plus a database.

## What is included

**Shoppers:** home page, categories, search, filters and sorting, product pages with specifications and reviews,
wishlist, cart, coupons, saved addresses, checkout with cash on delivery or Razorpay, order tracking,
cancellation, account settings and password reset.

**Admin (`/admin`):** sales dashboard, order fulfilment and tracking, refunds record, product management with
photo upload, stock, coupons and customer roles.

**Starter data:** products in nine categories and two coupons (`WELCOME10`, `BIG2000`), added automatically
when the database is empty.

## Go live (Render and MongoDB Atlas)

You need free accounts on GitHub, MongoDB Atlas and Render.

### 1. Create the database

1. In [MongoDB Atlas](https://www.mongodb.com/atlas), create a free cluster. Choose a region near India.
2. Under **Database Access**, add a database user with a strong password.
3. Under **Network Access**, allow `0.0.0.0/0`. Render's addresses change, so the password protects the database.
4. Choose **Connect > Drivers** and copy the connection string. Put your password in it and add the
   database name before the `?`:
   `mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/voltbazaar?retryWrites=true&w=majority`

If the password has characters such as `@ : / #`, URL-encode them or use letters and numbers only.

### 2. Upload the code to GitHub

Unzip the project, create a new **private** repository and upload the contents of the `voltbazaar` folder, so
that `package.json` and `render.yaml` are at the top level. Using Git:

```bash
cd voltbazaar
git init
git add .
git commit -m "First version"
git branch -M main
git remote add origin https://github.com/YOUR-NAME/YOUR-REPO.git
git push -u origin main
```

`.gitignore` keeps `.env` and `node_modules` out of the repository.

### 3. Deploy on Render

1. In [Render](https://render.com), choose **New > Blueprint** and select your repository.
2. Enter the values Render asks for: `MONGODB_URI`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` (8 characters or more)
   and your store email, phone and address.
3. Deploy. When it finishes, open the address Render shows.
4. Log in with your admin email and password, then open **Admin panel** from the account menu.

To set it up by hand instead, create a **Web Service** with build command `npm run build`, start command
`npm start`, health check path `/api/health`, and add the settings from `.env.example`.

Free Render services sleep when idle, so the first visit afterwards is slow. Use a paid plan for a real shop,
and check the current limits of both providers.

## Other ways to host

### A server with Docker (VPS)

```bash
cp .env.example .env      # set JWT_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD, APP_URL and store details
docker compose up -d --build
```

The store runs on port 5000. Put Nginx or Caddy in front of it for your domain and HTTPS, and have it send the
`X-Forwarded-For` and `X-Forwarded-Proto` headers. Do not expose the MongoDB port. Back up the database
regularly:

```bash
docker compose exec -T mongo mongodump --db voltbazaar --archive --gzip > backup.gz
```

### Any Node.js host

Use Node.js 22.22 or newer (24 recommended). Set the environment variables, then run `npm run build` and
`npm start`. If there is more than one proxy in front of the app, set `TRUST_PROXY` to that number.

## Run it on your computer

Install Node.js and MongoDB (or use an Atlas connection string).

```bash
cp .env.example .env      # change NODE_ENV to development and fill in the admin values
npm run install-all
npm run dev:server        # terminal 1, API on port 5000
npm run dev:client        # terminal 2, open http://localhost:5173
```

## Settings

All settings are environment variables. `.env.example` explains each one.

| Setting | Needed | Purpose |
| --- | --- | --- |
| `MONGODB_URI` | Yes | Database connection |
| `JWT_SECRET` | Yes | Signs logins, at least 32 characters |
| `NODE_ENV` | Yes | `production` on a live site |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | First start | Creates the first admin |
| `APP_URL` | Outside Render | Public address used in emails. Set it to your own domain on Render too, if you add one |
| `STORE_NAME`, `STORE_EMAIL`, `STORE_PHONE`, `STORE_ADDRESS`, `STORE_GSTIN` | Recommended | Shown on the site |
| `FREE_SHIPPING_ABOVE`, `SHIPPING_FEE`, `COD_LIMIT`, `GST_RATE` | Optional | Pricing rules |
| `RAZORPAY_*` | Optional | Online payments |
| `SMTP_URL`, `MAIL_FROM` | Optional | Email |

There is no default admin password. The admin is created only when no admin exists, and an existing customer
account is never promoted automatically. After the first login you can remove `ADMIN_PASSWORD` from the
settings.

## Online payments (Razorpay)

Cash on delivery works without any setup. To accept UPI, cards and net banking:

1. Create a [Razorpay](https://razorpay.com) account. Start in **Test Mode**.
2. Generate API keys and set `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`.
3. In the Razorpay dashboard, turn on **automatic capture** of payments.
4. Add a webhook with the URL `https://YOUR-SITE/api/payments/razorpay`, the events `payment.captured` and
   `order.paid`, and a secret of your choice. Set the same secret as `RAZORPAY_WEBHOOK_SECRET`.
5. Restart the app and place a test order.
6. After Razorpay approves your business (KYC), replace the test keys with live keys and add a live webhook.

Unpaid online orders are cancelled after 30 minutes and their stock returns. If money arrives for a cancelled
order, it appears under **Refund due**. Send refunds from the Razorpay dashboard, then mark the order as
refunded in the admin panel.

## Email (optional)

Set `SMTP_URL` and `MAIL_FROM` using any SMTP provider. This enables password reset and order emails. Some
free hosting plans, including Render's free web services, block the usual SMTP ports. Use a paid plan or a
provider that offers an allowed port.

## Before you take real orders

- **Check every price, MRP, specification and stock count.** The starter catalogue was prepared in November
  2026. Some selling prices were checked against news reports; many others, and most MRPs, are estimates.
  Prices change often. The stock numbers are made up.
- **Add real product photos** in the admin panel. The drawings are original placeholders. Use only photos you
  have the right to use.
- **Sell only what you can supply.** Remove products you do not stock.
- **Replace the policy pages** (`client/src/pages/Info.jsx`) with your real shipping, return, privacy and terms
  text, and set your real store details.
- **Meet your legal duties** such as GST registration and invoicing. The printed order summary is not a GST tax
  invoice.
- Delivery partner integration is not included. Enter courier and tracking details by hand.

## Changing the catalogue

Use **Admin > Products** for day-to-day changes. The starter list is in `server/src/seed/catalogue.js`. On
each start, products are seeded only when the database has none. `npm run seed` adds any starter products that
are missing and leaves your edits alone.

`npm run seed -- --reset-catalogue` **deletes all products and reviews** and loads the starter list again.

## Tests

The API tests need a MongoDB server and **erase the test database** named in `TEST_MONGODB_URI`
(default `mongodb://127.0.0.1:27017/voltbazaar_test`). Never point it at real data.

```bash
npm run install-all
npm test
```

## Folder guide

```
client/    React app (Vite). Pages in src/pages, styles in src/styles.css
server/    Express API. Routes, models and starter data in src
Dockerfile, docker-compose.yml, render.yaml    Hosting files
```

## Common problems

| Problem | Fix |
| --- | --- |
| `Startup failed` mentioning the server selection or authentication | Check `MONGODB_URI`, the database password and Atlas Network Access |
| `JWT_SECRET must be set` | Add a secret of 32 or more characters |
| No admin account | Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` (email not already registered), then restart |
| "Pay online" is missing | Add both Razorpay keys and restart |
| Changes to coupons not visible | Reload the page |
