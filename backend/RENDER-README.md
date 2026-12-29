# Deploy the backend to Render

This service deploys the Express API in `backend/` as a Render Web Service.

## 1. Create the service

In Render, choose **New → Web Service**, connect the repository, and set:

- **Root Directory:** `backend`
- **Runtime:** `Node`
- **Build Command:** `npm ci && npm run build`
- **Start Command:** `npm start`
- **Health Check Path:** `/api/health`

The service must use Node 20 or newer.

## 2. Configure environment variables

Add these values in Render’s Environment tab. Keep secrets in Render only; do not commit them to the repository.

```text
NODE_ENV=production
MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>/<database>?retryWrites=true&w=majority
JWT_ACCESS_SECRET=<at-least-32-random-characters>
JWT_REFRESH_SECRET=<a-different-at-least-32-random-characters>
FRONTEND_URL=https://<your-frontend-domain>
```

Optional integrations can also be configured from `backend/.env.example`:

```text
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
RAZORPAY_KEY_ID=
RAZORPAY_KEY_SECRET=
RAZORPAY_WEBHOOK_SECRET=
SMTP_HOST=
SMTP_PORT=587
SMTP_USER=
SMTP_PASS=
EMAIL_FROM=
```

`FRONTEND_URL` must be the exact browser origin used by the storefront, including `https://` and without a trailing path. The API uses it for credentialed CORS requests.

## 3. Configure MongoDB Atlas

Allow Render to reach the Atlas cluster by adding `0.0.0.0/0` to the Atlas Network Access list, or use a restricted egress setup if your Render plan and network policy support it. Create a database user with only the permissions required by this application.

## 4. Verify the deployment

After the first deploy, check:

```text
https://<your-render-service>.onrender.com/api/health
```

For Vercel, deploy the root `vercel.json` and set `VITE_API_URL=/api`. The rewrite points to `https://test-site-62tj.onrender.com`. Check that destination before deploying to a different service. Sign in again on the storefront so the browser stores the session on the storefront domain. Verify that GET `/api/auth/me` returns 200 with the expected role before opening `/admin`.

For Brevo on Render, set `SMTP_HOST=smtp-relay.brevo.com`, `SMTP_PORT=2525`, `SMTP_USER` to your Brevo SMTP login, `SMTP_PASS` to the SMTP key, and `EMAIL_FROM` to a verified sender. On Render the mailer also maps Brevo ports 25, 465 and 587 to 2525 with STARTTLS.

For a same-site deployment without a proxy, configure the frontend’s `VITE_API_URL` as:

```text
https://<your-render-service>.onrender.com/api
```

Rebuild the frontend after changing `VITE_API_URL`; Vite embeds that value at build time.

## Admin access

Register an account through the application, then promote it from a secure shell or one-off Render job using:

```bash
npm run promote-admin -- admin@example.com
```

Do not expose database credentials or JWT secrets in frontend environment variables. Store settings, SMTP credentials, Cloudinary secrets, and payment secrets only in the backend service environment.
