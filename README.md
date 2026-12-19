# Mipri Nature

Mipri Nature is a botanical e-commerce app with a React/Vite frontend and an Express/TypeScript/MongoDB backend. The frontend includes product collections, cart, wishlist, authentication, checkout, coupons, Razorpay payment handling, account settings, and order history.

## Requirements

- Node.js 20 or newer
- npm 9 or newer
- MongoDB locally or MongoDB Atlas
- MongoDB replica set support for order transactions (MongoDB Atlas works by default)

## First-time setup

From the repository root:

```powershell
npm install
cd backend
npm install
cd ..
Copy-Item .env.example .env
Copy-Item backend/.env.example backend/.env
```

The frontend `.env` should contain:

```env
VITE_API_URL=http://localhost:4000/api
```

At minimum, set these values in `backend/.env`:

```env
PORT=4000
NODE_ENV=development
MONGODB_URI=mongodb://127.0.0.1:27017/mipri-nature
JWT_ACCESS_SECRET=use-a-long-development-secret-at-least-32-characters
JWT_REFRESH_SECRET=use-a-different-long-development-secret-at-least-32-characters
FRONTEND_URL=http://localhost:5173
```

Never commit `.env` files. Optional Razorpay, Cloudinary, and SMTP variables are documented in `backend/.env.example`.

## Run the complete app locally

Start MongoDB first. Then open two terminals from the repository root.

Terminal 1 — backend:

```powershell
cd backend
npm run dev
```

The backend runs at `http://localhost:4000`.

Terminal 2 — frontend:

```powershell
npm run dev
```

Open `http://localhost:5173`.

Verify the backend:

```powershell
Invoke-RestMethod http://localhost:4000/api/health
```

The response should report `success: true` and a connected database.

## Seed development data

With MongoDB running and `backend/.env` configured:

```powershell
cd backend
npm run seed
```

The seed creates development categories and products. Run it only when you are comfortable updating the development database.

## Useful commands

Frontend, from the repository root:

```powershell
npm run dev       # Vite development server
npm run lint      # Oxlint
npm run build     # TypeScript check and production build
npm run preview   # Preview the production build
```

Backend, from `backend/`:

```powershell
npm run dev        # API with automatic reload
npm run typecheck  # TypeScript validation
npm run lint       # Oxlint
npm run build      # Compile to dist/
npm start          # Run compiled API
npm test           # Backend smoke tests
npm run seed       # Seed development data
```

## Main frontend routes

- `/` — Homepage
- `/collections/beauty` — Beauty and personal care
- `/collections/ingredients` — Natural ingredients
- `/products/:slug` — Product details
- `/search` — Product search
- `/cart` — Shopping cart and checkout entry
- `/wishlist` — Wishlist
- `/login`, `/register`, `/forgot-password` — Authentication
- `/account` — Profile and password settings
- `/orders` — Customer order history and cancellation
- `/admin` — Protected admin dashboard for inventory, orders, customers, coupons, media, and reviews
- `/about`, `/contact`, `/faq` — Information pages

## Payments, email, and uploads

Cash on delivery works with the minimum configuration. To enable Razorpay, add these to `backend/.env`:

```env
RAZORPAY_KEY_ID=
RAZORPAY_KEY_SECRET=
RAZORPAY_WEBHOOK_SECRET=
```

The frontend loads Razorpay Checkout only when the backend returns a configured key. Optional SMTP variables enable welcome and order-confirmation emails. Cloudinary variables enable the admin image-upload integration.

## Production checks

Run both build checks before deployment:

```powershell
npm run lint
npm run build
cd backend
npm run typecheck
npm run lint
npm run build
npm test
```

Deploy the compiled frontend `dist/` directory to a static host and run the backend with `npm start`. Set the production frontend URL in `FRONTEND_URL`, set the production frontend `VITE_API_URL`, use strong secrets, configure HTTPS, and use a managed MongoDB replica set.

For backend API details, see [backend/README.md](backend/README.md).
