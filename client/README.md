# CreativeHub Africa — Buyer Frontend (Milestone 3)

React + Vite + Tailwind CSS + React Router buyer-facing marketplace for
CreativeHub Africa. Talks to the Express API in the parent directory
(`/home/team/shared/creativehub-africa`), which runs on **port 4000**.

## Pages

| Route                     | Description                                                                  |
| ------------------------- | ---------------------------------------------------------------------------- |
| `/`                       | Home / browse: hero, search, category filter, sort, pagination, product grid |
| `/products/:id`           | Product detail: preview link, buy now, reviews, course lesson preview (locked) |
| `/login`                  | Sign in (returns to `?next=`)                                                |
| `/register`               | Register — choose **buyer** or **seller** (seller → pending profile)         |
| `/checkout/:orderId`      | Order success screen: amount, platform fee, seller earnings (payment coming) |
| `/orders`                 | Buyer order history with status, product, amount, course link                |
| `/courses/:courseId`      | Course player: lesson list + video. 403 → friendly "purchase required" state |
| anything else             | Polished 404 page                                                            |

## Run it

```bash
cd /home/team/shared/creativehub-africa/client
npm install          # use --cache /tmp/npm-cache in this workspace!
npm run dev          # http://localhost:5173
npm run build        # production build -> dist/
npm run preview      # serve the built app locally
```

The Express backend must be running on port 4000 first
(`cd .. && npm start`).

## API connectivity

The client calls the backend **directly via CORS**: the Express app already
enables it (`app.use(cors())` in `src/app.js`, `cors` package installed), so
no dev proxy is needed.

- Base URL: `VITE_API_URL` env var, default `http://localhost:4000/api`
  (see `.env.example`; copy to `.env` to override).
- If you ever disable CORS on the backend, uncomment the `server.proxy`
  block in `vite.config.js` and point `VITE_API_URL` at the same origin
  (`/api`).

## Auth model

- JWT stored in `localStorage` (`chaf_token`, `chaf_user`).
- `src/api.js` attaches `Authorization: Bearer <token>` automatically.
- `src/auth.jsx` (AuthProvider) validates the stored token on load via
  `GET /auth/me` and refreshes the user object.
- `src/components/RequireAuth.jsx` guards routes: guests → `/login?next=…`,
  and `role="buyer"` blocks sellers/admins from buyer-only pages.

## Design notes

- Brand palette: Africa-inspired greens (`brand-*`), sand/amber accents,
  stone neutrals — defined as Tailwind v4 theme tokens in `src/index.css`.
- Prices: `src/utils.js` `formatPrice()` uses `$` for the demo data. To
  localize (e.g. RWF), change it in that one function.
- Course lesson URLs in the seed point at a placeholder CDN
  (`cdn.creativehub.africa/...`) that won't actually stream — swap the seed
  data or point `videoUrl` at real media in production.
- Checkout: `PaymentButton` in `src/pages/CheckoutPage.jsx` is a clearly
  marked placeholder. Flutterwave (milestone 5) replaces it with a
  `FlutterwaveCheckout` modal using `order.amount`, `order.flutterwaveRef`
  and the buyer's email.

## Workspace disk notes

`node_modules` is bind-mounted from `/opt/creativehub-client-node_modules`
(the roomy overlay filesystem) because `/home` is small. After a machine
restart restore it with the parent repo's helper script:

```bash
sudo bash ../scripts/mount-node-modules.sh
```

Never run a plain `npm install` on `/home` without `--cache /tmp/npm-cache`.

### Deploying to the live site (same-origin API)

The live site (port 3000) serves this client's production build and
reverse-proxies `/api/*` to the backend, so the deployed build must use a
same-origin API base — NOT `http://localhost:4000`:

```bash
VITE_API_URL=/api npm run build
```

The build is served by `/home/team/shared/site/serve.ts`; republish with
`cd /home/team/shared/site && bun run publish`. The Flutterwave modal stays
disabled (VITE_FLW_PUBLIC_KEY empty) until the owner supplies test keys.
