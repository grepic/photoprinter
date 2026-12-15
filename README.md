# SnapPrint Pro

A phone app for printing your photos: take or pick a photo, edit it (filters,
frames, stickers, text, crop), choose a print, poster, canvas or wall calendar,
pay, and the order goes to [Printify](https://printify.com) for printing and
shipping. The customer follows the order until it arrives.

| Part | What it is |
| --- | --- |
| `apps/mobile` | Expo (React Native) app for customers |
| `apps/admin` | Next.js admin panel: revenue, orders, retry failed orders |
| `server` | NestJS API with Postgres (Prisma) |
| `worker` | BullMQ jobs: renders print files, sends orders to Printify, follows their status |
| `packages/core` | Server-only code shared by API and worker: rendering, storage, Printify |
| `packages/shared` | Types and validation shared with the app |

## How the app starts

- The app opens straight into the camera (`app/camera.tsx`). The first launch shows a
  four-step tour (`app/welcome.tsx`); Settings can switch the start to the home screen.
- No account is needed to take, pick or edit a photo. The app starts a **guest session**
  (`POST /api/auth/guest`): a user with `role: "guest"` and no email or password.
- An account is asked for only when the customer orders, because payment and the
  delivery address need one. `AccountGuard` answers `403 ACCOUNT_REQUIRED` to guests on
  orders, payments and addresses, and the app shows a "create an account" card there.
- `signup` and `login` take `guestRefreshToken`. Signing up turns the guest into the new
  account in place; signing in moves the guest's designs to the existing account and
  deletes the guest. Photos uploaded as a guest keep working (`formerGuestIds`).
- The account screen (`app/account.tsx`) lists orders on the way with their status,
  orders already sent, and saved designs.
- The worker's sync job deletes guests untouched for 45 days.
- The camera uses `expo-camera`; where there is none (a desktop browser), the screen
  offers the photo library instead.

## Formats, fun frames and collages

- **Formats:** besides the print shapes, the editor offers Story 9:16 and Post 4:5. These keep
  their shape on any photo (a story stays portrait for a landscape photo).
- **Fun frames** (`frameStyle`): Instant, Film, Camcorder, Story, Neon, Sparkle, Comic,
  Scrapbook and Gold. They are SVG drawn at the exact output size
  (`packages/shared/src/creative.ts`), so they look right on a story, a square or a print.
- **Collages** (`layout`): two to four photos as stacked, side by side, one big and two
  small, three columns, a grid or a photo booth strip, with spacing, background colour and
  rounded corners. The collage is built straight at the print size; each photo gets its own
  low-resolution warning. Every photo must belong to the user, and the first one is the
  design's `sourceImageKey`.
- The design brief for a redesign is in `docs/DESIGN-PROMPT.md`.

## How an order flows

1. The app uploads the photo (`POST /api/images/upload`); the API stores the original and a preview.
2. The editor saves a design. Positions are fractions of the picture (0..1), so the
   server renders the same result at any print size. `POST /api/designs/preview`
   shows the server's own rendering before buying.
3. `POST /api/orders/quote` prices the product, shipping (from Printify) and tax.
4. `POST /api/payments/create-intent` creates the order and a Stripe PaymentIntent.
   Repeating the call reuses the same order and payment, so a double tap never charges twice.
5. Stripe's webhook marks the order paid and queues it.
6. The worker renders a 300 dpi file for each print area, uploads it, and creates the
   Printify order with the order id as `external_id` (a retry finds the existing order
   instead of creating a second one).
7. Printify's webhook and a periodic check move the order to in production, shipped
   (with tracking) and delivered.

By default Printify orders wait **On hold** in your Printify account until you approve
them there (`PRINTIFY_SEND_TO_PRODUCTION=false`). Set it to `true` once you trust the flow.

## Run it locally (no accounts needed)

With the default `.env` everything is local: test payments instead of Stripe, a
simulated print provider that "ships" after a minute, and files on disk.

Needs Node 20+ and Postgres 16 and Redis 7 running (or Docker, below).

```bash
cp .env.example .env              # set JWT_ACCESS_SECRET and JWT_REFRESH_SECRET (openssl rand -hex 32)
npm install
npm run prisma:generate
npm run prisma:deploy             # creates the tables
ADMIN_EMAIL=you@example.com ADMIN_PASSWORD='a long password' npm run seed
npm run build:shared && npm run build:core
npm run dev                       # API on :3000 and the worker
npm run dev:admin                 # admin panel on :3001
npm run mobile                    # Expo; set EXPO_PUBLIC_API_URL to your computer's LAN address for a real phone
```

Or everything in Docker:

```bash
cp .env.example .env              # set the two JWT secrets
docker compose up -d --build
docker compose run --rm api npm run seed
```

Check it: `curl http://localhost:3000/api/health`.

Uploaded photos and print files go to `.storage/` at the repo root (shared by the API and
the worker) unless `LOCAL_STORAGE_DIR` or S3 is set.

### Clickable demo without a server

`apps/mobile` can build a browser-only demo that answers every API call from recorded
data (`demo/fixtures.json`), so anyone can click through the tour, camera, editor,
creating an account at checkout, address, payment and tracking:

```bash
cd apps/mobile
EXPO_PUBLIC_DEMO=1 npx expo export --platform web --output-dir dist-demo
# to re-record the data from a running API in mock mode:
node scripts/make-demo-fixtures.mjs
```

Normal builds do not include any of the demo code.

## Tests

```bash
npm test          # unit tests: rendering, Printify client, storage, pricing, statuses, config
npm run test:e2e  # on the local database: guest to account, collages and frames, and a whole order up to shipped
```

## Going live

1. **Stripe:** set `STRIPE_SECRET_KEY`, `STRIPE_PUBLISHABLE_KEY` and add a webhook to
   `https://<api>/api/webhooks/stripe` for `payment_intent.succeeded`,
   `payment_intent.processing`, `payment_intent.payment_failed`,
   `payment_intent.canceled` and `charge.refunded`; put its secret in `STRIPE_WEBHOOK_SECRET`.
2. **Storage:** Printify downloads print files over HTTPS, so use S3, R2 or MinIO
   behind HTTPS (`STORAGE_PROVIDER=s3` and the `AWS_*` / `S3_*` settings).
3. **Printify:** set `PRINT_PROVIDER=printify`, `PRINTIFY_API_TOKEN`, `PRINTIFY_SHOP_ID`.
   Choose products: `npm run printify:import -w @snapprint/server -- --search canvas`
   lists blueprints and print providers; copy
   `server/prisma/printify-products.example.json` to `printify-products.json`, fill in
   your products and retail prices, then run `npm run printify:import -w @snapprint/server`.
   Optionally register a webhook to `https://<api>/api/webhooks/printify` with a secret
   in `PRINTIFY_WEBHOOK_SECRET` (orders are also checked every 30 minutes).
4. **Before real customers:** place one order and check it in Printify while it is on hold,
   especially the calendar (13 pages: cover + 12 months).
5. `NODE_ENV=production` refuses to start with test payments, the simulated provider or
   weak secrets.

The API image runs pending migrations on start. Build with
`docker build --target api .` and `docker build --target worker .`.

## API

All under `/api`. Signed-in routes take `Authorization: Bearer <access token>`.

| Route | |
| --- | --- |
| `GET /config` | Payment mode, Stripe publishable key, currency |
| `POST /auth/signup`, `/auth/login`, `/auth/refresh`, `/auth/logout` | Accounts; refresh tokens rotate on every use |
| `GET/PATCH /users/me` | Profile |
| `GET/POST/PATCH/DELETE /addresses` | Shipping addresses |
| `POST /images/upload` | Photo upload (multipart `file`, JPEG/PNG/WebP, up to 25 MB) |
| `GET /templates`, `/templates?category=sticker` | Frames and stickers |
| `GET /products`, `/products/:id` | Catalog with variants and prices |
| `POST /designs/preview` | Server rendering of an unsaved design |
| `GET/POST/PATCH/DELETE /designs` | Saved designs |
| `POST /orders/quote` | Price, shipping and tax |
| `GET /orders`, `/orders/:id`, `POST /orders/:id/cancel` | Orders with their history |
| `POST /payments/create-intent` | Starts payment; `POST /payments/mock-confirm` in test mode |
| `POST /webhooks/stripe`, `/webhooks/printify` | Signed webhooks |
| `GET /admin/stats`, `/admin/orders`, `POST /admin/orders/:id/retry` | Admin only |
| `GET /health` | Database and Redis check |

## Not done yet

- Emails (order confirmation, shipped).
- HEIC photos straight from an iPhone camera roll are refused; the app asks the phone for JPEG.
- Refunds are made in the Stripe dashboard; the app follows them through the webhook.
