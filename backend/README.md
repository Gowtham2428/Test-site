# Mipri Nature Backend

Backend foundation for the Mipri Nature botanical e-commerce application.

## Current work completed

- Express + TypeScript backend foundation.
- MongoDB/Mongoose connection handling.
- Environment validation with Zod.
- Helmet security headers.
- CORS configuration for the frontend.
- Global and authentication rate limiting.
- Centralized 404 and error handling.
- Graceful server shutdown.
- Health endpoint.
- User model with roles, addresses and account status.
- Registration, login, logout and current-user authentication.
- bcrypt password hashing.
- Short-lived JWT access tokens stored in HttpOnly cookies, with 7-day refresh tokens and a `POST /api/auth/refresh` endpoint for silent session renewal.
- Product and category models.
- Product search, pagination, filtering and sorting APIs.
- Persistent authenticated carts with stock validation.
- Persistent authenticated wishlists.
- Server-side order totals and stock deduction.
- Customer order history and cancellation.
- Protected admin order listing and status management.
- Razorpay test-mode order creation, signature verification and idempotent webhook handling.
- Cloudinary configuration and validated in-memory image upload middleware for future admin uploads.
- Protected admin product, category, customer, coupon and image-upload endpoints.
- Optional Nodemailer welcome and order-confirmation notifications.
- Verified-purchase review submission, moderation and public approved-review listing.
- Profile updates, password changes, forgot-password and reset-password flows.

The frontend API client is available and authentication screens are connected when `VITE_API_URL` is configured. Cart and wishlist remain local-first with background API synchronization; the catalog still uses the curated local product model until catalog hydration is completed.

A complete admin console is served by the frontend under `/admin/*` (React Router), backed by these protected APIs:

- Dashboard with visitor, sales, product and inventory KPIs, charts and recent activity.
- Product management (create, edit, duplicate, delete, activate/deactivate, stock, image upload).
- Categories with validated create/edit/delete operations (deletion is blocked while products are assigned), inventory adjustments with required reasons, optional notes, confirmation in the admin UI, and stock movement history, plus offers and coupons.
- Orders with a validated status lifecycle, cancellation and refunds.
- Customers with order history and protected admin accounts.
- Review moderation that keeps product ratings in sync.
- Analytics, profit calculations and CSV report exports.
- Store settings and an audit log.

## Phase status

Substantially completed:

- Project inspection and stack selection.
- Express/TypeScript backend foundation.
- Authentication and user account APIs.
- Product and category APIs.
- Cart and wishlist APIs.
- Orders and inventory handling.
- Razorpay and Cloudinary infrastructure.
- Admin, email and review APIs.
- Admin console (frontend) and its supporting admin APIs.
- First-party analytics, offers, store settings, audit logging and CSV reports.
- Backend integration tests for authentication, authorization, product CRUD and validation, stock changes, order status changes, review moderation, coupons and settings.

Partially completed:

- Frontend integration: API client, authentication, account, checkout, cart/wishlist sync, coupon-aware order creation, customer order history, and the protected admin console are connected; product/catalog hydration remains. Razorpay browser verification is present but intentionally deferred until credentials are added.
- Deployment readiness: seed data, tests and documentation are present; production deployment checks remain.

Remaining work includes catalog hydration from the API, shipment/delivery email transitions and deployment verification.

## Requirements

- Node.js 20 or newer.
- MongoDB Atlas or a local MongoDB instance.
- MongoDB transactions require a replica set. MongoDB Atlas supports this by default.

## Quick start (frontend + backend)

The app is two processes: the Vite frontend (repo root) and the Express backend (`backend/`).

### 1. Install dependencies

From the repository root:

```powershell
npm install
cd backend
npm install
cd ..
```

### 2. Create environment files

```powershell
Copy-Item .env.example .env
Copy-Item backend\.env.example backend\.env
```

The frontend `.env` needs the API URL:

```env
VITE_API_URL=http://localhost:4000/api
```

The backend `.env` needs at least the values in [Environment variables](#environment-variables) below.

### 3. Start MongoDB

Use a local MongoDB server or an Atlas cluster. The default URI is `mongodb://127.0.0.1:27017/mipri-nature`.

### 4. (Optional) seed sample catalog data

```powershell
cd backend
npm run seed
cd ..
```

### 5. Run both servers (two terminals)

Terminal 1 - backend:

```powershell
cd backend
npm run dev
```

Terminal 2 - frontend:

```powershell
npm run dev
```

Open the storefront at `http://localhost:5173` and the admin console at `http://localhost:5173/admin`.

## Environment variables

### Backend (`backend/.env`)

| Variable | Required | Purpose |
| --- | --- | --- |
| `PORT` | no (default `4000`) | API port. |
| `NODE_ENV` | no (default `development`) | `development`, `test` or `production`. |
| `MONGODB_URI` | **yes** | MongoDB connection string. |
| `JWT_ACCESS_SECRET` | **yes** (min 32 chars) | Signs the 15-minute access token. |
| `JWT_REFRESH_SECRET` | **yes** (min 32 chars) | Signs the 7-day refresh token. |
| `FRONTEND_URL` | **yes** | Allowed CORS origin, e.g. `http://localhost:5173`. |
| `FRONTEND_URLS` | no | Optional comma-separated additional CORS origins. |
| `CLOUDINARY_CLOUD_NAME` | no | Enables product image uploads. |
| `CLOUDINARY_API_KEY` | no | Cloudinary key. |
| `CLOUDINARY_API_SECRET` | no | Cloudinary secret. |
| `RAZORPAY_KEY_ID` | no | Enables online payments. |
| `RAZORPAY_KEY_SECRET` | no | Razorpay secret. |
| `RAZORPAY_WEBHOOK_SECRET` | no | Verifies Razorpay webhooks. |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` / `EMAIL_FROM` | no | Sends welcome and order emails. |

Never commit `.env` files. Secrets are read only on the server and are never sent to the browser.

### Frontend (`.env` at the repo root)

| Variable | Required | Purpose |
| --- | --- | --- |
| `VITE_API_URL` | **yes** | Backend base URL, e.g. `http://localhost:4000/api`. The frontend also normalizes a host-only value by adding `/api`, but configure the full `/api` URL in Vercel. |

## Admin login and access

There is no separate admin registration page. Admins use the normal authentication flow, but their database user must have `role: "admin"` and `accountStatus: "active"`.

### Create an admin account

1. Start MongoDB and the backend.
2. Register a normal account from the frontend at `/register`, or call the API:

```powershell
$body = @{ name = 'Mipri Admin'; email = 'admin@example.com'; password = 'admin@123' } | ConvertTo-Json
Invoke-RestMethod http://localhost:4000/api/auth/register -Method Post -ContentType 'application/json' -Body $body
```

3. Promote that account from the `backend` directory with the included command:

```powershell
npm run promote-admin -- admin@example.com
```

This sets `role` to `admin` and `accountStatus` to `active`. With `mongosh` installed, the equivalent command is:

```powershell
mongosh 'mongodb://127.0.0.1:27017/mipri-nature' --eval "db.users.updateOne({email:'admin@example.com'},{$set:{role:'admin',accountStatus:'active'}})"
```

For MongoDB Atlas, use the Atlas connection string or Atlas Data Explorer and update the same `users` document. Never expose database credentials in frontend code.

### Sign in as admin

1. Open the frontend at `http://localhost:5173/login`.
2. Sign in using the promoted account credentials.
3. Visit `http://localhost:5173/admin`. Unauthenticated visitors are redirected to `/login?next=/admin/...` and returned to the requested page after sign-in.
4. The backend stores the access and refresh tokens in HttpOnly cookies. Keep cookies enabled and use the same frontend origin configured by `FRONTEND_URL`.
5. Admin-only requests can now be made with the authenticated browser session. The API rejects unauthenticated users with `401` and non-admin users with `403`.

Sessions persist across reloads: the short-lived access token is renewed automatically from the refresh cookie (`POST /api/auth/refresh`) when it expires. Use the sidebar "Log out" button to clear both cookies.

Admin-only endpoint groups include:

- `/api/admin/dashboard/*` (overview, sales, traffic, top-products, recent-activity)
- `/api/admin/products`
- `/api/admin/inventory`
- `/api/admin/offers`
- `/api/admin/coupons`
- `/api/admin/categories`
- `/api/admin/customers`
- `/api/admin/orders`
- `/api/admin/analytics/profit`
- `/api/admin/reports/:type`
- `/api/admin/audit-logs`
- `/api/admin/settings`
- `/api/admin/uploads/images`
- `/api/reviews/admin`

To verify the session, call `GET /api/auth/me` after login and confirm the response contains `role: "admin"`. Use a separate admin account, a strong password, and HTTPS in production. Do not promote users by accepting a role value from a public registration form.

## Verification steps

### Backend

```powershell
cd backend
npm run typecheck
npm run lint
npm run build
npm test
```

`npm test` runs the integration suite (auth, authorization, product CRUD/validation, stock changes, order status, review moderation, coupons, settings) against a local MongoDB and needs `MONGODB_URI` reachable.

### Frontend

From the repository root:

```powershell
npm run lint
npm run build
```

### Manual smoke test

1. Start MongoDB, the backend and the frontend.
2. Confirm `http://localhost:4000/api/health` returns `success: true` with `database: "connected"`.
3. Sign in as an admin and open `http://localhost:5173/admin`.
4. Walk the flow: dashboard -> create product -> edit product -> adjust stock -> create offer -> inspect customer -> moderate review -> update order -> log out.

## Build and start (backend)

```powershell
npm run typecheck
npm run build
npm start
```

## API endpoints

### Authentication

- `POST /api/auth/register`
- `POST /api/auth/login`
- `POST /api/auth/logout`
- `POST /api/auth/refresh`
- `GET /api/auth/me`
- `POST /api/auth/forgot-password`
- `POST /api/auth/reset-password`
- `PUT /api/auth/profile`
- `POST /api/auth/change-password`

### Products and categories

- `GET /api/products`
- `GET /api/products/:slug`
- `GET /api/products/featured`
- `GET /api/products/bestsellers`
- `GET /api/products/new-arrivals`
- `GET /api/categories`

Product listing query parameters include `page`, `limit`, `search`, `category`, `subcategory`, `productType`, `minPrice`, `maxPrice`, `minRating`, `inStock` and `sort`.

### Cart

All cart endpoints require authentication:

- `GET /api/cart`
- `POST /api/cart/add`
- `PUT /api/cart/update/:productId`
- `DELETE /api/cart/remove/:productId`
- `DELETE /api/cart/clear`

### Wishlist

All wishlist endpoints require authentication:

- `GET /api/wishlist`
- `POST /api/wishlist/add`
- `DELETE /api/wishlist/remove/:productId`

### Orders

Customer endpoints require authentication:

- `POST /api/orders`
- `GET /api/orders/my-orders`
- `GET /api/orders/:orderId`
- `POST /api/orders/:orderId/cancel`

Admin endpoints require an authenticated user with the `admin` role:

- `GET /api/admin/orders`
- `GET /api/admin/orders/:orderId`
- `PUT /api/admin/orders/:orderId/status`

### Payments

- `POST /api/payments/create-order`
- `POST /api/payments/verify`
- `POST /api/payments/webhook`

The payment routes use Razorpay test-mode credentials from `.env`. Webhook signatures are verified using the raw request body, and duplicate webhook event IDs are ignored.

### Admin management

Admin routes require the authenticated user to have the `admin` role:

Dashboard:

- `GET /api/admin/dashboard/overview`
- `GET /api/admin/dashboard/sales`
- `GET /api/admin/dashboard/traffic`
- `GET /api/admin/dashboard/top-products`
- `GET /api/admin/dashboard/recent-activity`

Products:

- `GET|POST /api/admin/products`
- `GET|PUT|DELETE /api/admin/products/:productId`
- `POST /api/admin/products/:productId/duplicate`
- `PATCH /api/admin/products/:productId/stock`

Inventory:

- `GET /api/admin/inventory`
- `PATCH /api/admin/inventory/:productId`
- `GET /api/admin/inventory/movements`

Offers and coupons:

- `GET|POST /api/admin/offers`
- `GET|PUT|DELETE /api/admin/offers/:offerId`
- `PATCH /api/admin/offers/:offerId/status`
- `GET|POST /api/admin/coupons`
- `PUT|DELETE /api/admin/coupons/:couponId`
- `PATCH /api/admin/coupons/:couponId/status`

Categories, customers, orders:

- `GET|POST /api/admin/categories`
- `PUT|DELETE /api/admin/categories/:categoryId`
- `GET /api/admin/customers`
- `GET /api/admin/customers/:userId`
- `PATCH /api/admin/customers/:userId/status`
- `GET /api/admin/orders`
- `GET /api/admin/orders/:orderId`
- `PUT /api/admin/orders/:orderId/status`
- `POST /api/admin/orders/:orderId/refund`

Analytics, reports, audit and settings:

- `GET /api/admin/analytics/profit`
- `GET /api/admin/reports/:type` (sales, orders, products, inventory, customers, profit)
- `GET /api/admin/audit-logs`
- `GET|PUT /api/admin/settings`
- `POST /api/admin/uploads/images`

Public settings:

- `GET /api/settings/public` (no secrets)

### Reviews

- `GET /api/reviews/product/:productId`
- `POST /api/reviews/product/:productId`
- `GET /api/reviews/admin` (all reviews, optional `?status=pending|published`)
- `GET /api/reviews/admin/pending`
- `PATCH /api/reviews/admin/:reviewId` (approve / hide)
- `DELETE /api/reviews/admin/:reviewId`

## Response format

Successful responses use this shape:

```json
{
  "success": true,
  "message": "Products retrieved successfully",
  "data": [],
  "pagination": {
    "page": 1,
    "limit": 12,
    "total": 24,
    "totalPages": 2
  }
}
```

Errors use this shape:

```json
{
  "success": false,
  "message": "Authentication required"
}
```

## Development catalogue seed

From the `backend` directory:

```powershell
npm run seed
```

The seed is development-only and upserts the 10 categories plus the 24-product catalogue. Ratings and review counts are initialized as demonstration data, not real customer reviews.

## Project layout

- `backend/src/app.ts` - Express app with all routers and middleware.
- `backend/src/routes/` - Route definitions per feature.
- `backend/src/controllers/` - Request handlers.
- `backend/src/services/` - Business logic (auth, analytics, offers, reports, settings, audit).
- `backend/src/models/` - Mongoose models.
- `backend/src/middleware/` - Auth, admin guard, validation, uploads, error handling.
- `backend/tests/` - Integration tests (`auth`, `admin-products-orders`, `admin-reviews-settings`, `health`).
- `src/` (repo root) - Vite/React storefront and the `/admin` console (`src/admin/`).
- `src/lib/api.ts` - Typed frontend API client.
- `src/lib/analytics.ts` - First-party visitor tracking.
