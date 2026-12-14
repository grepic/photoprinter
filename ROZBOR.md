# SnapPrint Pro — read-only analysis

Repo: `grepic/photoprinter`, branch `claude/snapprint-pro-app-bNvzD` (3 commits, last 2025-12-21, `94888f8`). Clone analysed at `/home/claude/photoprinter`. Analysis date 2026-12-14.

Method: every source file, config, Dockerfile and doc was read. The original Claude Code session (`session_012eHsDmbWZhXSAfivoAvfw9`) was read back to its first message. Nothing was installed or run: the repo has no `node_modules` and no lockfile, and the Docker daemon is not running in this environment. So everything below is **static analysis**. Where a finding depends on outside API behaviour (Printify, Stripe, Expo), it says so; check those against the current vendor docs before relying on them.

**Bottom line:** the repo is a well-structured **skeleton**, not a working product. The docs say "100% functional / production-ready / ~30 minutes to production" (`FINAL_CHECKLIST.md`, `IMPROVEMENTS_SUMMARY.md:243`). That is not true. As committed, the API server **does not compile**, `docker compose up` **cannot start the API**, the mobile app **never uploads the photo**, a new user **cannot add a shipping address**, and the worker **never calls Printify** (order submission is simulated). No physical print can be ordered end to end.

---

## 1. Original prompt (verbatim) and later asks

### 1.1 First user message (2025-12-21 06:52 UTC), verbatim

```
PRO Prompt (EN) – No Firebase, Own Server

Create a production-ready “Pro” version of a mobile app called SnapPrint (working name) that lets users capture or upload a photo, apply Snapchat-like filters and themed overlays, and order the result as physical printed products (photo prints, posters, canvas, and a calendar). The user selects an address and pays in-app. After payment, the backend submits the order to a print-on-demand provider (prefer Printify), and the app shows real-time order status updates.

1) Architecture

Build a monorepo with:

/apps/mobile — React Native (Expo) + TypeScript

/apps/admin — optional web admin (Next.js) for catalog, templates, orders (include if feasible)

/server — Node.js (NestJS or Fastify) + TypeScript API server

/worker — background jobs (BullMQ + Redis) or integrated worker inside /server

/shared — shared types, validation schemas, provider interfaces

/infra — Docker compose, nginx, env examples, scripts, migrations


Run everything on a single VPS (or scalable later) using Docker Compose:

api (Node)

db (PostgreSQL)

redis (queues/caching)

nginx (reverse proxy)

optional minio (S3-compatible storage) if you don’t want AWS S3


2) Mobile App Requirements (Expo RN)

Auth flow: sign up/login

Home: “Create new” + gallery of previous designs/orders

Capture/import photo

Editor:

Filters: brightness, contrast, saturation, warmth, vignette, blur

Presets: Vintage, B&W, Cinematic, Warm, Cool

Overlays/templates categories: Christmas, Valentine, Travel, Baby, Birthday

Stickers + text overlay (fonts, color, rotation, shadow)

Crop/rotate with aspect presets (4x6, 5x7, 8x10, square)


Product builder:

Select product type: print/poster/canvas/calendar

Select variant: size, paper type (if supported)

Quantity


Address entry + validation

Checkout:

Stripe payment sheet using Stripe React Native SDK


Order detail:

Show provider status timeline

Show tracking number when shipped


Settings:

Light/dark mode toggle



3) Backend (Own Server)

Use Node.js TypeScript with one of:

NestJS (preferred for structure) OR Fastify (performance). Implement:

REST API (and optionally WebSocket for live order updates)

Authentication with JWT (access + refresh) and secure password hashing

Database: PostgreSQL with Prisma migrations

Image storage:

S3 (AWS) OR MinIO self-hosted

Store original + preview + print-ready assets

Use signed URLs for uploads from mobile


Background jobs:

BullMQ + Redis for:

image rendering pipeline

calendar PDF generation

provider order submission

status polling/sync

email notifications (optional)




4) Data Model (Postgres via Prisma)

Include tables:

User (id, email, passwordHash, name, avatarUrl, createdAt)

Address (id, userId, recipientName, line1, line2, city, state, zip, country, phone, isDefault)

Design (id, userId, editorStateJson, sourceImageKey, finalImageKey, previewKey, createdAt)

Template (id, name, category, overlayAssetKey, isActive)

ProductCatalogItem (id, provider, providerProductId, title, type, isActive)

ProductVariant (id, catalogItemId, providerVariantId, title, size, priceCents, metadataJson, isActive)

Order (id, userId, designId, productVariantId, quantity, status, provider, providerOrderId, shippingSnapshotJson, subtotalCents, shippingCents, taxCents, totalCents, currency, createdAt, updatedAt)

Payment (id, orderId, stripePaymentIntentId, status, amountCents, currency, createdAt)

OrderEvent (id, orderId, type, payloadJson, createdAt) for status timeline/audit


5) Print Provider Integration (Printify first)

Implement a provider abstraction:

IPrintProvider interface:

listCatalog()

getShippingRates(address, items)

createOrder(orderPayload)

getOrderStatus(providerOrderId)


PrintifyProvider implementation:

Use Printify API token only server-side

Map internal product variants to Printify IDs

After payment success, create Printify order

Persist providerOrderId and status


Add stubs for Printful/Gelato (phase-ready)


6) Payments (Stripe)

Server endpoint: POST /payments/create-intent

creates PaymentIntent for order total

returns client secret for mobile


Webhook endpoint: POST /webhooks/stripe

verify signature

on payment_intent.succeeded:

mark payment as succeeded

enqueue job submitProviderOrder


handle failures/cancellations/refunds


Pricing:

store price per variant, shipping estimate logic

compute total server-side (never trust client totals)



7) Calendar “Pro” Pipeline

Implement a calendar generator:

User selects 12 photos (or 1 repeated), a theme, month/year start, captions

Backend job:

downloads/reads selected images

renders a print-ready PDF or print-ready page images

creates a final file for provider ingestion


Tools/libraries on server:

Use a robust renderer like sharp + pdf-lib OR puppeteer HTML-to-PDF templates


Store final calendar file in S3/MinIO and attach to order line item


8) Real-Time Status Updates

Support one of:

WebSocket channel orders:{userId} broadcasting OrderEvent updates, OR

Polling endpoint GET /orders/:id with timeline events Also implement a scheduled job to sync provider statuses:

Runs every 15–60 minutes

Updates Order.status, tracking numbers, etc.


9) Security & Compliance

Validate all inputs with zod/class-validator

Rate limit auth + payment endpoints

Use CSRF-safe refresh token strategy

Keep secrets in env, never in client

Store address snapshots per order (immutable record)

Logging with correlation IDs per order


10) Deliverables

Generate the complete monorepo with:

1. Mobile app (Expo RN) with all screens and flows implemented end-to-end


2. Backend server with auth, storage, Stripe, provider integration, calendar rendering, order lifecycle


3. Worker/queue setup + scheduled sync jobs


4. Docker Compose + nginx reverse proxy


5. README with:

local dev setup

env var setup (.env.example)

Stripe webhook setup

Printify token setup

database migrations

run commands



6. Provide seeded demo catalog + overlay templates and a script to import Printify catalog subset.



Output Format Requirements

Provide actual code (not pseudo-code).

No TODOs for core flows: at minimum implement end-to-end ordering for:

one standard print product (e.g., 4x6 photo print)

and the calendar pipeline (at least MVP level).


Use TypeScript everywhere.

Make the system runnable with docker compose up plus expo start.


Now generate the full codebase.
```

### 1.2 Later user messages in that session (all short, all in Czech)

| Time (UTC) | Message | Meaning |
|---|---|---|
| 07:13 | "Co by to chtelo vylepsit nebo dokoncit? Na produkci a k testu?" | What needs improving or finishing for production and testing? |
| 07:20 | "Zacni se vsim" | Start on all of it. |
| 08:13 | "je tm všechno vytvořené? dokončené?" | Is everything there created? Finished? |

None of these changed the requirements. They asked for completion and production readiness. In reply, the session added commits 2 and 3 (logging, Sentry filter, email templates, cache, rate-limit guard, health checks, offline store, improved calendar, nginx prod, docs). Almost all of these were **never wired in** (see 3.4). The session ended by declaring the work "95% done, ~30 min to production" (`FINAL_CHECKLIST.md`).

### 1.3 Prompt requirements vs reality (summary)

| Prompt requirement | Status |
|---|---|
| Monorepo layout, Docker Compose, nginx, Prisma schema with all tables | Present (schema matches the prompt) |
| `docker compose up` + `expo start` runnable | **No** (see C1–C8) |
| Auth (JWT access + refresh, bcrypt) | Present, with bugs (no input validation, refresh rotation weak, no client-side refresh) |
| Photo capture/import | Present (image picker) |
| Upload to S3/MinIO via signed URL | Server endpoints exist; **mobile never uploads** |
| Filters (6) + presets (5) | Sliders/preset buttons exist; **no live preview**; Slider import crashes |
| Overlays/templates, stickers, text, crop/rotate with aspect presets | **Missing** in the app; server renders none of them |
| Product builder: type, variant, quantity | Variant pick only; quantity hard-coded to 1 |
| Address entry + validation | **Missing in the app** (server API exists) |
| Stripe Payment Sheet | Present |
| Order detail: status timeline, tracking number | Timeline list present; tracking never shown; tracking never populated |
| Settings: light/dark toggle | **Missing** |
| Home: gallery of previous designs/orders | **Missing** (only a "My Orders" button) |
| Image rendering pipeline (worker) | Code exists; **never enqueued**; applies only brightness/saturation/blur |
| Calendar pipeline | Code exists; **never enqueued**, never attached to the Printify order; no calendar UI in the app |
| Provider submission after payment | **Simulated**; Printify never called (`worker/src/processors/orders.processor.ts:38-50`) |
| Scheduled status sync (15–60 min) | **Missing** (stub, never scheduled) |
| WebSocket or polling | No WebSocket; the app loads the order once and does not poll |
| Rate limiting on auth/payment | **Not active** (Throttler module registered, guard never applied) |
| Correlation IDs per order | Missing |
| Printful/Gelato stubs | Missing (only comments) |
| Printify catalog import script | Missing |
| Seeded demo catalog + overlay templates | Seed exists with **fake Printify IDs**; template PNGs do not exist |
| Admin (catalog, templates, orders) | One read-only page that calls a user endpoint without auth, so it gets 401 |

---

## 2. What it is

- **`server/`**: NestJS 10 + Prisma 5 (PostgreSQL). It has modules for auth, users, addresses, images (S3/MinIO via aws-sdk v2), designs, templates, products, orders, payments (Stripe), webhooks, queue (BullMQ producer), health, providers (PrintifyProvider), plus unused extras (logger, cache, email, Sentry filter, user rate-limit guard). It has 2 unit specs and 1 e2e spec.
- **`worker/`**: a plain Node BullMQ consumer with three queues (`orders`, `images`, `calendar`). It uses sharp and pdf-lib.
- **`apps/mobile/`**: Expo SDK 50, expo-router, zustand, Stripe RN SDK. There are 9 screens: index, login, signup, home, editor, products, checkout, orders, order/[id].
- **`apps/admin/`**: Next.js 14 with one client-side dashboard page.
- **`packages/shared/`**: TS types, zod schemas, constants (presets, status labels) and provider interfaces. It must be built to `dist/` before anything can import it.
- **`infra/`**: dev and prod nginx configs, setup/MinIO/asset scripts. Root `docker-compose.yml` (db, redis, minio, api, worker, nginx) and `docker-compose.prod.yml`.
- **Docs**: README, API, DEPLOYMENT, QUICKSTART, FINAL_CHECKLIST, IMPROVEMENTS_SUMMARY, CONTRIBUTING, CHANGELOG. Most of them overstate what is done.

Size: about 10,200 lines over 145 files.

---

## 3. What actually works (once the build blockers in section 4 are fixed)

These parts are reasonably written and would work, or nearly work, after the compile and infra fixes:

- **Prisma schema** (`server/prisma/schema.prisma`) matches the prompt's data model, plus sensible extras (`trackingNumber`, `trackingUrl`, `calendarDataJson`, `refreshToken`, indexes).
- **Auth service**: signup and login with bcrypt (cost 10), separate access and refresh secrets, logout clears the stored refresh hash (`server/src/auth/auth.service.ts`).
- **Ownership checks** on addresses, designs and orders (`findFirst where {id, userId}`).
- **Server-side pricing**: the total is computed on the server from DB variant price + shipping + tax. The client total is never trusted (`server/src/orders/orders.service.ts:69-130`). An address snapshot is stored per order (immutable JSON).
- **Stripe PaymentIntent creation** with `automatic_payment_methods`, and metadata linking it to the order (`server/src/payments/payments.service.ts`).
- **Stripe webhook signature verification**: a raw body is registered for `/api/webhooks/stripe` before Nest's JSON parser (`server/src/main.ts:15`), and `constructEvent` is used. The approach is correct.
- **Storage service**: upload, presigned PUT/GET, delete, exists, with MinIO path-style support (`server/src/storage/storage.service.ts`).
- **Upload endpoint**: re-encodes to JPEG and makes a preview (blocked by the sharp import bug H1).
- **Worker plumbing**: BullMQ workers with an ioredis connection and `maxRetriesPerRequest: null`, plus graceful shutdown.
- **Improved calendar renderer** (`worker/src/processors/calendar-improved.processor.ts`): draws a real month grid with themes. It is not used.
- **Mobile**: login and signup screens, tokens in SecureStore, Stripe Payment Sheet flow, orders list, and order detail with an event list.
- **Health endpoints** (`/api/health`, `/ready`, `/live`).

Realistic end state after fixing only the build blockers: a user can sign up, pick a photo, pick a variant, and (if an address was created through the API by hand) pay with a Stripe **test** card. The order then moves to "Processing" and stays there forever. Nothing reaches Printify, and the server never receives the photo.

---

## 4. What is missing or broken

Severity: **critical** = blocks build, start, or the core order flow; **high** = core feature wrong or unsafe; **medium** = real bug or gap; **low** = polish.

### 4.1 Build and startup blockers

**C1. Server dependency `@nestjs/bullmq` is not in `server/package.json`. Critical.**
`server/src/queue/queue.module.ts:2` and `queue.service.ts:2` import it. TypeScript and the module resolution fail, so `nest build` / `nest start` fails.

**C2. `@sentry/node` is imported but not a dependency. Critical.**
`server/src/common/filters/sentry-exception.filter.ts:3`. The filter is never used, but `tsconfig` includes `src/**/*`, so compilation fails. Either delete the file or add the dependency.

**C3. Stripe `apiVersion` does not match the installed SDK. Critical (type error).**
`server/src/payments/payments.service.ts:18` and `server/src/webhooks/webhooks.service.ts:18` set `'2024-12-18.acacia'`, but `package.json` pins `stripe ^14.10.0`, whose typings accept only `'2023-10-16'`. This is a TS compile error. Fix: upgrade `stripe` to a version that matches that API version, or use the SDK's default.

**C4. `import * as sharp from 'sharp'` with `esModuleInterop: true`. Critical for upload.**
`server/src/images/images.service.ts:3`, `server/src/images/image-validation.service.ts:2`. A namespace import of a callable `export =` module cannot be called: TS reports an error, and at runtime `sharp(...)` is "not a function". Use `import sharp from 'sharp'`, as the worker already does.

**C5. `Express.Multer.File` is used without `@types/multer`. High.**
`server/src/images/images.controller.ts:22`, `images.service.ts:9`. Type error.

**C6. Auth DTOs are TypeScript interfaces, so there is no validation at all. High.**
`server/src/auth/auth.controller.ts:12,17` use `SignupRequest` / `LoginRequest` (interfaces in `packages/shared/src/types.ts`). `ValidationPipe` skips non-class types, and the zod `signupSchema` is never called. Invalid emails and short passwords are accepted. A missing password makes bcrypt throw, giving a 500. The e2e tests that expect 400 (`server/test/auth.e2e-spec.ts`) would fail.

**C7. `docker compose up` cannot start the API. Critical.** Four independent causes, each sufficient:
- `server/Dockerfile:9` runs `npm install` with only `server/package.json` copied. `"@snapprint/shared": "*"` is not on the public npm registry, so install fails with E404. If someone published a package under that name, it would install a stranger's code: a supply-chain risk. The worker Dockerfile has the same problem.
- `docker-compose.yml:73` sets `JWT_ACCESS_SECRET=dev-secret-change-in-production`, which is **31 characters**. `server/src/config/env.validation.ts` requires ≥32 and calls `process.exit(1)`.
- Env validation also requires `STRIPE_SECRET_KEY` (`sk_…`), `STRIPE_WEBHOOK_SECRET` (`whsec_…`), `PRINTIFY_API_TOKEN` and `PRINTIFY_SHOP_ID`. Compose passes `${…}` from the host, which is empty unless a root `.env` exists, so the API exits again.
- The MinIO healthcheck uses `curl` (`docker-compose.yml:50`). Current `minio/minio:latest` images no longer ship curl (verify for the pinned tag), so the healthcheck never passes and `api` / `worker` (which wait on `service_healthy`) never start.

**C8. No database migrations exist, and `migrations/` is git-ignored. Critical.**
`server/prisma/.gitignore:2` ignores `migrations/`. `infra/scripts/setup.sh:47` runs `prisma migrate deploy`, which does nothing without migration files, so the DB has no tables and the seed fails. Compose never runs migrations either. Remove that ignore line and commit an initial migration.

**C9. Prod Docker builds cannot succeed. High.**
`server/Dockerfile.prod:10,14` and `worker/Dockerfile.prod:11,15` use `npm ci`, but there is **no lockfile** anywhere in the repo. `--only=production` also drops `@nestjs/cli` / `typescript`, which `npm run build` needs. `@snapprint/shared` is never linked into `node_modules` either.

**C10. Server `.env` location. Medium.**
The README says to put `.env` at the repo root, but `ConfigModule.forRoot()` and the Prisma CLI read `.env` from the working directory (`server/`). Running `cd server && npm run dev` finds no env and exits.

**C11. Tests cannot run. High (for the "tests pass" claim).**
`server/package.json` has no `test` / `test:e2e` scripts and no jest config. It is missing `jest`, `ts-jest`, `@types/jest`, `@nestjs/testing`, `supertest` and `@types/supertest`. Also, `server/src/orders/orders.service.spec.ts:110-112` calls `Test.createTestingModule({}).get(...)`; the builder has no `.get`, so the test throws. The e2e test needs a live DB, Redis and a full env.

**C12. Mobile: missing dependencies. Medium now, critical once these files are used.**
`@react-native-async-storage/async-storage` (`src/store/offline.ts:3`) and `@react-native-community/netinfo` (`src/hooks/useNetworkStatus.ts:2`) appear only in a stray `apps/mobile/package.json.patch`. Metro resolves imports only for files that are reached; these two files are currently unused, so this bites only once they are wired in. Fix both together.

**C13. Mobile editor imports `Slider` from `react-native`. Critical.**
`apps/mobile/app/editor.tsx:9`. `Slider` was removed from React Native years ago; in RN 0.73 it is `undefined`, so opening the "Filters" tab crashes with "Element type is invalid". Use `@react-native-community/slider`.

**C14. Mobile `app.config.js` exports a plain object. High (verify).**
`apps/mobile/app.config.js` exports `{ expo: { extra } }`. When dynamic config exports an object rather than a function `({config}) => ({...config, ...})`, Expo does not merge `app.json`. So name, slug, icon, plugins (camera / image-picker permissions) and scheme are likely lost. Rewrite it as a function.

**C15. Mobile PNG assets are missing. High for builds.**
`app.json` references `assets/icon.png`, `splash.png`, `adaptive-icon.png` and `favicon.png`, but only `.png.txt` placeholders and two SVGs exist. `expo start` may warn; EAS builds fail. `infra/scripts/generate-assets.sh` needs ImageMagick.

**C16. Mobile cannot reach the API from a phone. Medium.**
The default `API_URL` is `http://localhost:3000/api` (`app.config.js`, `src/config/api.ts`). On a device, localhost is the phone itself. It must be the LAN IP or a tunnel.

**C17. Unused or incompatible mobile dependencies. Low/medium.**
`@shopify/react-native-skia ^1.0.0` (unused; v1 targets newer RN than Expo 50's 0.73 and may break native builds), `@react-navigation/stack` (unused; expo-router is used). There is no `metro.config.js` for the monorepo, so importing `@snapprint/shared` from a workspace may need `watchFolders` config, and `shared` must be built first.

### 4.2 Broken core order flow (signup → upload → edit → product → pay → Printify → status → tracking)

**F1. The photo is never uploaded. Critical.**
`apps/mobile/app/home.tsx:39,75` store the **local `file://` URI** as `sourceImageKey`. `checkout.tsx:61` sends that local path to `POST /designs`. No mobile code calls `/images/upload` or `/images/upload-url`. The server never has the image, so nothing can be rendered or printed. The server also accepts any string as `sourceImageKey` without checking that the key exists or belongs to the user.

**F2. No address entry in the app. Critical.**
`checkout.tsx:114` shows "No addresses found. Please add one." but there is no screen or form to add one. A new user cannot check out.

**F3. The editor does nothing visible. High.**
Sliders and presets change state, but the preview `<Image>` shows the original photo unchanged (`editor.tsx:32`). Skia is installed but unused. Overlays/templates, stickers, text, crop/rotate and aspect presets are all missing from the UI.

**F4. The print-ready image is never produced. Critical.**
`QueueService.addRenderImageJob` is never called (grep: no callers). `ImagesService.processDesignImage` is never called. Even if it ran, the renderer (`worker/src/processors/images.processor.ts`) applies only brightness, saturation and blur. It ignores contrast, warmth, vignette, presets, overlays, stickers, text and rotation. It never resizes to the product's print DPI (for example, 4×6 at 300 dpi = 1200×1800 px), and it reads the crop before the image is in the right space. `design.finalImageKey` therefore stays `null`.

**F5. Provider submission is simulated. Critical.**
`worker/src/processors/orders.processor.ts:38-50`: "In a real implementation, you would… For now, simulate provider submission". It sets `submitted_to_provider`, then `provider_processing`, and returns. `PrintifyProvider.createOrder` is never called by anything. `providerOrderId` is never set.

**F6. Status sync is a stub and never scheduled. High.**
`orders.processor.ts:75` is a stub. No repeatable or cron job exists (grep `repeat`/`cron`: none). `addSyncOrderStatusJob` has no callers. There are no Printify webhooks. Orders never progress past "Processing", and `trackingNumber` / `trackingUrl` are never written.

**F7. The app has no real-time status and shows no tracking. Medium.**
`app/order/[id].tsx` loads once, with no polling or refresh, no WebSocket, and never renders `trackingNumber` / `trackingUrl`.

**F8. The calendar pipeline is not connected. Critical (a prompt MVP requirement).**
- There is no mobile UI to pick 12 photos, theme, start month or captions. `checkout.tsx` never sends `calendarData`.
- `addGenerateCalendarJob` is never called.
- `worker/src/index.ts:6,53` uses the **basic** `CalendarProcessor`, which draws only the static text "S M T W T F S" with no dates (`calendar.processor.ts:110`). The better `ImprovedCalendarProcessor` is dead code.
- The PDF is US Letter at 72 pt with photos resized to 500–512 px, so about 72 dpi: not print quality.
- Standard PDF fonts (Helvetica, WinAnsi) throw on characters outside Latin-1, for example Czech "č, ř, ě" in captions.
- The generated PDF is only logged as an OrderEvent. It is never attached to the Printify order. Printify calendar products take one image per placeholder (cover plus each month), not a single PDF (verify per blueprint).
- `calendarData.photos` are arbitrary S3 keys from the client with no ownership check (see S5).

**F9. Quantity is hard-coded to 1. Medium.** `checkout.tsx:68`. There is no quantity picker and no shipping/total preview before payment; `/orders/shipping-estimate` is never called from the app.

**F10. A payment creates a new order every time. Medium.**
`POST /payments/create-intent` always creates a new Order + PaymentIntent (`payments.service.ts`). Retries or back-navigation leave orphan `pending_payment` orders, and there is no cleanup or expiry. There is no idempotency key.

**F11. The mobile app has no token refresh. High.**
The access token expires after 15 min (`JWT_ACCESS_EXPIRY`). `src/services/api.ts` has an empty 401 handler and never calls `/auth/refresh`. After 15 minutes every call fails until the user logs in again. `loadUser` failing on app start makes the user look logged out.

**F12. Missing screens from the prompt. Medium.** Settings with light/dark toggle, home gallery of previous designs/orders, address management, and design re-open. The offline store and network hook exist but are unused.

### 4.3 Printify integration correctness

These are based on Printify API v1 as publicly documented. Re-check each one against the current docs before coding.

**P1. The catalog listing will crash. High.**
`printify.provider.ts:37` calls `.map` on the response of `GET /shops/{id}/products.json`. That endpoint returns a paginated object (`{current_page, data:[…]}`), not an array. It is also the wrong endpoint for building a catalog of printable products; use `GET /catalog/blueprints.json`, `/catalog/blueprints/{id}/print_providers.json` and `/catalog/blueprints/{id}/print_providers/{pp}/variants.json`.

**P2. Shipping cost is parsed wrong. High.**
`printify.provider.ts:86` reads `shipping.standard?.cost`. The shipping endpoint returns integer cents directly (for example `{"standard": 1000, "express": …}`), so `.cost` is `undefined` and shipping becomes **$0** whenever the call succeeds. When it fails, it silently falls back to $5.95, so the customer is charged an invented amount. The line items also lack `blueprint_id` / `print_provider_id` (or `product_id`), which the endpoint needs.

**P3. The order payload is invalid. Critical.**
`printify.provider.ts:103-117`:
- `print_provider_id: 99` is hard-coded ("Generic print provider ID": no such thing).
- `blueprint_id` is missing, but it is required for on-the-fly line items.
- `external_id` is `order_${Date.now()}` instead of the internal order id, so retries create duplicates and cannot be reconciled.
- The email is hard-coded to `customer@snapprint.com`.
- `region` is sent as free text (Printify expects the state/region code for the US and others).
- The image URL must be **publicly reachable by Printify**. MinIO at `http://localhost:9000` is not.

**P4. Orders are never sent to production. Critical.**
After `POST /orders.json`, Printify keeps the order on hold until `POST /shops/{shop}/orders/{id}/send_to_production.json` is called, unless the shop is set to auto-approve. The code never calls it.

**P5. Tracking fields are wrong. High.**
`printify.provider.ts:133,152` read `shipments[0].tracking_number` / `tracking_url`. Printify shipments use `carrier`, `number`, `url` and `delivered_at`. Tracking would always be empty.

**P6. Status mapping is missing. Medium.**
Printify statuses (for example `pending`, `on-hold`, `sending-to-production`, `in-production`, `fulfilled`, `partially-fulfilled`, `canceled`, `has-issues`) are not mapped to the internal `OrderStatus` enum.

**P7. Seed IDs are fake. Critical for real orders.**
`server/prisma/seed.ts:68` and others use `providerVariantId: '12345'…'12354'` and invented `providerProductId`s, with no blueprint or print-provider ids. The schema has nowhere to store `blueprintId` / `printProviderId` except `metadataJson`. The prompt also asked for a "script to import Printify catalog subset", which does not exist.

**P8. No Printify webhooks, no User-Agent, no rate-limit or retry handling. Medium.**
There is no `POST /webhooks/printify` (topics like `order:updated`, `order:shipment:created`). The BullMQ jobs have no `attempts` / `backoff`.

**P9. No Printful/Gelato stubs. Low.** The prompt asked for them; only comments exist.

**P10. Product availability needs checking. Decision.** Check that Printify actually offers a **4×6 photo print** at all. Its catalog is poster- and canvas-heavy; small photo prints may need another provider such as Prodigi or Gelato.

### 4.4 Stripe correctness

**S-1. Webhooks are not idempotent. High.**
Stripe delivers events at least once. A repeated `payment_intent.succeeded` runs `handlePaymentSuccess` again and enqueues `submit-to-provider` again (`webhooks.service.ts:41-47`). Once submission is real, that means **duplicate Printify orders** (and duplicate cost). Store processed `event.id`s, or check `payment.status === 'succeeded'` before acting, and use the order id as Printify `external_id` and as the BullMQ `jobId`.

**S-2. Failures, cancellations and refunds are not handled. Medium.**
`payment_intent.canceled`, `charge.refunded` and `charge.dispute.created` are ignored. There is no refund path when the Printify submission fails after payment. The prompt asked to "handle failures/cancellations/refunds".

**S-3. A bad signature returns 500 instead of 400. Low.** `webhooks.service.ts:34` throws a plain `Error`. Stripe keeps retrying.

**S-4. The raw body works, but is fragile. Low.**
The `express.raw` route is registered before Nest's parser (`main.ts:15`), so it is correct now. `NestFactory.create(AppModule, { rawBody: true })` with `req.rawBody` is the supported way.

**S-5. The README webhook command misses the `/api` prefix. Low.** `README.md:149` forwards to `localhost:3000/webhooks/stripe`; it should be `/api/webhooks/stripe`.

**S-6. Tax and currency are hard-coded. High (compliance).**
Tax is a flat 8% on everything (`orders.service.ts:60`) and currency is always USD (`orders.service.ts:121`). For EU/CZ customers this is wrong: VAT rules, OSS, and prices with VAT included. Use Stripe Tax or a deliberate tax policy. This is an owner decision.

### 4.5 Security

- **S1. Rate limiting is not active. High.** `ThrottlerModule.forRoot` is registered (`app.module.ts:32`), but `ThrottlerGuard` is never applied (no `APP_GUARD`, no `@UseGuards`). `UserRateLimitGuard` is unused. Login and payment endpoints are unthrottled, despite the docs claiming "Rate limiting (IP + per-user)".
- **S2. Refresh-token rotation is weak. Medium.** Refresh tokens are bcrypt-hashed (`users.service.ts:28`). bcrypt only uses the first 72 bytes, and two JWTs for the same user share the same first 72 bytes (header plus the start of `{"sub":"<uuid>"…`). So **any** unexpired older refresh token for that user still matches, and rotation does not revoke old tokens. Store a SHA-256 hash or a `jti`. Also, the refresh token is sent as a bearer token from a mobile client (no cookies), so CSRF is not an issue; the "CSRF-safe" requirement is moot for mobile but relevant for admin.
- **S3. Validation errors become 500s. Medium.** `.parse()` throws `ZodError` (for example `designs.controller.ts:23`, `orders.controller.ts:14`, `payments.controller.ts:14`, `addresses.controller.ts:23`), which Nest turns into 500 instead of 400. Use a zod pipe.
- **S4. Unvalidated PATCH bodies. Medium.** `addresses.controller.ts:43`, `designs.controller.ts` (update) and `users.controller.ts` (`PATCH /users/me`) pass raw `dto` straight to Prisma. Mass assignment is possible: for example `userId` on an address, or an arbitrary `avatarUrl`.
- **S5. Insecure object references through S3 keys. Medium.** `sourceImageKey` and `calendarData.photos` are free strings. The worker would read any key in the bucket (`calendar.processor.ts:72`, `images.processor.ts:42`), including another user's photos. Enforce the `images/{userId}/` prefix on the server.
- **S6. Admin has no authentication or roles. High (if deployed).** There is no role field on `User` and no admin endpoints. `apps/admin/app/page.tsx:23` calls the user endpoint `/orders` without a token, so it just gets 401. Once fixed, it needs real admin auth.
- **S7. CORS allows any origin with credentials. Low/medium.** `origin: FRONTEND_URL || '*'` with `credentials: true` (`main.ts:9`). The prod nginx also adds `Access-Control-Allow-Origin *`.
- **S8. The whole bucket is public. Medium.** `init-minio.sh` sets `anonymous set download` on the entire bucket, so all originals are public if a key leaks. Use presigned GETs, or a separate public prefix only for print files sent to Printify.
- **S9. The Sentry filter would leak secrets. Low (unused).** It would send full request headers (`Authorization`) and bodies (passwords) to Sentry.
- **S10. Weak secrets in committed files. Low.** Dev secrets and `ADMIN_PASSWORD=admin123` are in `.env.example` / compose. That is fine for dev, as long as prod uses `.env`.

### 4.6 Dead code and claims that are not wired in (medium; misleading docs)

`EmailService` (never called; production send is a TODO, `email.service.ts`), `CacheService`, `AppLogger`/`LoggingInterceptor` (never registered), `SentryExceptionFilter`, `UserRateLimitGuard`, `ImageValidationService` (never used in upload), `ImprovedCalendarProcessor`, the mobile `offline` store and `useNetworkStatus`, and `StorageService.getPublicUrl` / `getDownloadUrl`. The design gallery and preview URLs are never served: there is no endpoint that turns `previewKey` into a URL.

### 4.7 Other bugs (low/medium)

- `templates.controller.ts:15`: `findByCategory` uses `@Query('category')` on a `:category` route, so it always gets undefined. Low.
- `seed.ts:44` and the product upserts look up by ids that are never set on create. A second seed run creates duplicate templates and fails on the `@@unique([provider, providerProductId])` constraint. Medium.
- The overlay template assets (`templates/*.png`) referenced by the seed do not exist anywhere. Medium.
- `docker-compose.prod.yml` has no MinIO and no admin service. It assumes AWS S3 but gives no guidance for that. Medium.
- Prisma on `node:18-alpine` usually needs `apk add openssl` and the right `binaryTargets`; bcrypt on alpine may need build tools. Node 18 is end-of-life. Low/medium.
- `HealthService`, `CacheService` and `UserRateLimitGuard` each open their own Redis connection, and BullMQ another; the Redis URL is parsed by hand (`queue.module.ts`, breaks with passwords or TLS). Low.

---

## 5. What needs the owner (accounts, keys, decisions, money)

1. **Printify account**: API token (Personal Access Token) and shop id (a "Manual / API" shop). Add a **payment method / balance in Printify**, because Printify charges the merchant per order. Decide on shop auto-approval versus calling `send_to_production`.
2. **Product decisions**: which Printify blueprints and print providers to use for print, poster, canvas and calendar; check that a 4×6 photo print exists at all; retail prices and margin; which countries to ship to.
3. **Stripe account**: test keys now, live keys plus business verification later; webhook endpoint secret (`whsec_…`) for the deployed URL; whether to use Stripe Tax; Apple Pay / Google Pay merchant setup if wanted.
4. **Tax/VAT and currency policy** (EU/CZ VAT, prices with VAT included, OSS registration?). Also terms, privacy policy and refund policy for app stores and Stripe.
5. **Storage**: AWS S3 (or another S3) bucket and keys for production, or keep MinIO on the VPS. Either way, the print files must be on a **public HTTPS URL** Printify can fetch.
6. **Server and domain**: a VPS, a domain plus DNS, TLS certificates (certbot), and email sending (SendGrid, SES or Postmark key, plus a verified sender domain) if confirmation emails are wanted.
7. **Mobile release**: Expo account plus EAS; Apple Developer account ($99/yr) and Google Play account ($25 one-time); bundle id `com.snapprint.pro` (check it is free); real app icon and splash.
8. **Overlay/template artwork and fonts** for Christmas, Valentine, Travel, Baby and Birthday (licensed PNGs) and stickers.
9. **Optional**: a Sentry DSN.

---

## 6. Step-by-step plan to finish

Size: **S** ≈ under half a day, **M** ≈ 1–2 days, **L** ≈ 3+ days of focused work.

### Phase A: make it build and run locally (no external keys needed)
1. **S**: Add the missing server dependencies (`@nestjs/bullmq`, `@types/multer`, `zod` as a direct dependency). Delete the unused Sentry filter, or add `@sentry/node`. Fix `import sharp from 'sharp'`. Align `stripe` version and `apiVersion`.
2. **S**: Add a jest setup (`jest`, `ts-jest`, `@types/jest`, `@nestjs/testing`, `supertest`, `@types/supertest`, `test` / `test:e2e` scripts, jest config). Fix `orders.service.spec.ts:110-112` to use `module.get`.
3. **S**: Run `npm install` at the root to create and **commit `package-lock.json`**. Make `packages/shared` build first (root `postinstall` or `prepare`). Alternatively, point `main` at `src` for dev via ts-node paths.
4. **S**: Remove `migrations/` from `server/prisma/.gitignore`. Create and commit the initial migration (`prisma migrate dev --name init`). Make seeding idempotent (set explicit ids on create).
5. **M**: Rewrite the Dockerfiles as monorepo builds: use the root as context, copy all workspace `package.json` files plus the lockfile, run `npm ci`, build shared, run `prisma generate` with `binaryTargets`, build the app, and use a slim runtime image on Node 20/22. In compose:
   - use a ≥32-character dev JWT secret;
   - use test placeholders that pass validation, or make Stripe/Printify **optional in development** (log a warning, use a mock provider);
   - replace the MinIO curl healthcheck with `mc ready local` (or drop the condition);
   - add a `minio-init` one-shot service that creates the bucket;
   - add a `migrate` one-shot service (`prisma migrate deploy && seed`);
   - optionally add an `admin` service.
6. **S**: Load env consistently (`ConfigModule.forRoot({ envFilePath: ['../.env', '.env'] })`), document it, and fix the README webhook path.
7. **S** (mobile): add `@react-native-community/slider`, async-storage and netinfo (via `npx expo install`); remove skia and react-navigation/stack; turn `app.config.js` into a function that merges `app.json`; generate real PNG assets; add a monorepo `metro.config.js`; set `API_URL` from env to the LAN IP or a tunnel.

### Phase B: make the order flow actually work (needs Stripe test keys; Printify can be mocked)
8. **M**: Mobile **upload**: after picking a photo, call `POST /images/upload-url` and PUT the file to the presigned URL (or multipart `POST /images/upload`). Store the returned **key** in `editorState.sourceImageKey`. On the server, validate that the key is under `images/{userId}/` and exists; run `ImageValidationService` on multipart uploads.
9. **M**: Mobile **address** screen (form + list + default) calling `/addresses`, using the shared zod schema with an ISO-2 country picker. Add a quantity picker. Show a total from `/orders/shipping-estimate` before payment.
10. **M**: Server validation: a zod validation pipe (400 on errors) for all bodies, including signup/login and every PATCH. Apply `ThrottlerGuard` globally with stricter limits on `/auth/*` and `/payments/*`. Fix CORS.
11. **S**: Token refresh in the mobile axios interceptor (queue concurrent 401s, call `/auth/refresh`, retry). Fix refresh-token storage (SHA-256 or `jti`).
12. **M**: Stripe hardening: idempotent webhook handling (processed events table, or a status check); deterministic `jobId = orderId`; handle `payment_intent.canceled` and `charge.refunded`; return 400 on a bad signature; use `rawBody: true`. Reuse the pending order/intent instead of creating a new one on every tap.
13. **M**: Render pipeline: enqueue `render-design` when the design is created (or on payment). Implement all filters in sharp (contrast via `linear`, warmth via `tint`/`recomb`, vignette via a composited radial gradient), presets, rotation and crop in source pixel space, and overlays/text/stickers via `composite` with SVG text and fonts. Output at product DPI (≥300 dpi for the variant size). Payment success should wait for the render (job flow) before submission.

### Phase C: real Printify fulfilment (needs the Printify token, shop and balance)
14. **M**: Write `scripts/import-printify-catalog.ts`. It pulls the chosen blueprints, print providers and variants (with print-area placeholders and sizes) and upserts `ProductCatalogItem` / `ProductVariant`. Add `blueprintId` and `printProviderId` columns (migration), or store them in metadata. Replace the fake seed IDs.
15. **M**: Fix `PrintifyProvider`:
    - shipping response parsing (cents);
    - line items with `blueprint_id` + `print_provider_id` + `variant_id`;
    - `external_id = order.id`;
    - the real customer email;
    - an ISO region;
    - images uploaded through `POST /uploads/images.json` (or a public HTTPS URL);
    - then `send_to_production`;
    - tracking from `shipments[].number` / `url` / `carrier`;
    - a status map;
    - a User-Agent header;
    - retries with backoff.

    Fail loudly instead of a silent $5.95 fallback (or cache the last known rates).
16. **M**: Worker `submitToProvider`: really call the provider. The worker cannot inject the Nest service, so move the provider into `packages/shared` or a small `packages/providers`. Persist `providerOrderId`, write events, and on permanent failure flag the order and alert (optionally auto-refund).
17. **M**: Status sync:
    - a BullMQ repeatable job every 30 min that syncs all open orders;
    - plus `POST /api/webhooks/printify` (register the webhook through the API; verify the signature if supported);
    - write `trackingNumber` / `trackingUrl`;
    - send emails on `shipped` and `delivered` (needs an email provider key).
18. **S**: Mobile order detail: poll every 30–60 s while the order is open (or add a WebSocket gateway), show tracking with a link, pull-to-refresh.

### Phase D: calendar MVP
19. **L**:
    - Mobile calendar builder: pick 12 photos (or 1 repeated), theme, start month/year, captions; upload each photo; send `calendarData`.
    - Server: validate photo keys belong to the user.
    - Worker: switch to `ImprovedCalendarProcessor`, render **per-placeholder images at print resolution** matching the Printify calendar blueprint (not a 72-dpi PDF; keep the PDF as a preview), embed a Unicode TTF font through `@pdf-lib/fontkit` for Czech characters, store the keys, and attach them to the Printify line item (one image per print area).
    - Enqueue it after payment and before submission.

### Phase E: remaining prompt features and polish
20. **L**: Editor: live preview with Skia (filters through color matrices), overlay/template picker from `/templates` (needs real assets uploaded to the bucket and served via signed URLs), stickers, text (font, color, rotation, shadow), crop/rotate with aspect presets. Save editorState in the same coordinate system the renderer uses.
21. **M**: Home gallery of designs/orders (an endpoint that returns signed preview URLs), and a Settings screen with a light/dark toggle (persisted).
22. **M**: Admin: `role` on User, an admin guard, admin endpoints (all orders, catalog CRUD, templates upload, retry submission, refund), and an admin login page. Add the admin app to compose.
23. **S**: Correlation IDs (a request-id middleware plus the order id in logs). Wire `AppLogger`, or drop the dead code. Delete unused files, or wire them in.
24. **S**: Printful/Gelato stub classes implementing `IPrintProvider`.
25. **M**: Production: Node 20/22 images; `docker-compose.prod.yml` with S3 or MinIO behind HTTPS; nginx with the real domain; backups; Stripe live webhook; EAS build profiles (`eas.json` is missing); store listings.
26. **S**: Rewrite `FINAL_CHECKLIST.md` / `IMPROVEMENTS_SUMMARY.md` to reflect the real state.

Rough total: about 3–5 weeks of focused work for one developer to reach a real, testable 4×6-print + calendar order with Printify. Phase A alone is about 2–3 days.

---

## 7. What can be verified here without the owner's keys

- **Compile and type-check** (after Phase A steps 1–3): `npm ci && npm run build` for shared, server, worker and admin, plus `npx tsc --noEmit` in `apps/mobile`. This needs network access to the npm registry, which this analysis deliberately did not use.
- **Unit tests** (after step 2): auth and orders services with mocks; add tests for pricing, the Printify payload builder (pure function: given an order, check the JSON), Printify response parsing (fixtures), status mapping, webhook idempotency (a fake Stripe event signed with a test secret through `stripe.webhooks.generateTestHeaderString`), and the calendar date grid.
- **Local stack**: Postgres + Redis + MinIO through Docker. The `docker` CLI exists here, but the **daemon is not running** (`/var/run/docker.sock` is missing), so compose cannot be tested in this environment. Without Docker, a local Postgres/Redis install or a CI runner (GitHub Actions with service containers) works.
- **E2E without real keys**: run the API with a `MockPrintProvider` (env switch). Use Stripe in test mode only if test keys are available; otherwise stub `PaymentsService` and post synthetic webhook events signed with a dummy `whsec_` secret. This covers signup → upload → design → create-intent → webhook → render → submit (mock) → sync → tracking.
- **Rendering quality**: run the render and calendar processors against sample images and inspect the output files (resolution, filters, Czech captions).
- **Mobile**: `npx expo export` / Metro bundling catches missing modules (C12, C13); the UI needs Expo Go or a simulator.

What **cannot** be verified without the owner: real Printify order creation, shipping prices and calendar placeholders (needs token, shop and balance); real Stripe payments and webhooks to a public URL (needs keys plus a deployed HTTPS endpoint or the `stripe listen` CLI with the owner's login); app store builds (Expo/EAS, Apple, Google accounts); email delivery.
