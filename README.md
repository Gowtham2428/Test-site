# Mipri Nature

Premium botanical e-commerce frontend for skincare, personal-care products, herbal ingredients, and DIY beauty supplies.

Built with React, Vite, TypeScript, React Router, Framer Motion, Lucide React, and Sonner.

## Requirements

- Node.js 18 or newer
- npm 9 or newer

## Install and run locally

From the project directory:

```bash
npm install
npm run dev
```

Open the local URL shown in the terminal, usually:

```text
http://localhost:5173
```

## Available commands

```bash
# Start the Vite development server
npm run dev

# Check the project with Oxlint
npm run lint

# Create a production build
npm run build

# Preview the production build locally
npm run preview
```

## Main routes

- `/` — Homepage
- `/collections/beauty` — Beauty & Personal Care
- `/collections/ingredients` — Natural Ingredients
- `/products/:slug` — Product details
- `/search` — Product search
- `/cart` — Shopping cart
- `/wishlist` — Wishlist
- `/login` — Login interface
- `/register` — Registration interface
- `/forgot-password` — Password reset interface
- `/about` — Brand story
- `/contact` — Contact page
- `/faq` — Frequently asked questions

## Project notes

- This is a frontend-only demonstration.
- Product data is stored in `src/App.tsx` as typed mock data.
- Cart and wishlist state persist in browser `localStorage`.
- Authentication and checkout are UI demonstrations only; no backend or payment gateway is connected.
- Product imagery currently uses remote Unsplash image URLs.

## Production build

Run:

```bash
npm run build
```

The optimized files are generated in the `dist` directory.
