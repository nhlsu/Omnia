# Omnia – Gift Registry

**SWE 363 Term Project · KFUPM · Milestone 6: Deployment**

**Live site:** https://omnia-c79k.onrender.com

Omnia is a gift registry web app. Registry owners create wishlists for occasions such as birthdays, graduations, weddings and Eid, add gifts (by pasting a product link or by hand) and share a link. Guests open the link to reserve a gift or join a group gift, and admins keep the platform safe.

The UI follows our Milestone 3 Figma wireframes:
https://www.figma.com/design/pVNYAJ6BCqrFEAcvEnO6Fl/Omnia-%E2%80%93-Milestone-3-Wireframes--Copy-

---

## Contents

1. [Tech stack](#tech-stack)
2. [Project structure](#project-structure)
3. [Getting started](#getting-started)
4. [Environment variables](#environment-variables)
5. [Demo data](#demo-data)
6. [API documentation](#api-documentation)
   - [Conventions](#conventions) · [Accounts](#accounts-api) · [Registry owner](#registry-owner-api) · [Guest](#guest-api) · [Admin](#admin-api)
7. [Testing](#testing)
8. [Security](#security)
9. [Screens and routes](#screens-and-routes)
10. [Deployment](#deployment) · [Known limitations](#known-limitations)
11. [Team](#team) · [AI use](#ai-use)

---

## Tech stack

**Front-end:** React 19 with Vite · React Router · plain CSS with shared theme variables (`src/styles/theme.css`) · lucide-react icons on the admin pages

**Back-end:**

| Package | Used for |
|---|---|
| Express 5 | Server, routes and middleware |
| Mongoose 9 | MongoDB models, validation and queries (MongoDB Atlas) |
| bcrypt | Password hashing |
| jsonwebtoken + cookie-parser | Login sessions: a signed JWT (24 hours) in an HttpOnly cookie |
| express-rate-limit | Limits on login, sign-up, password reset and guest actions |
| cheerio | Reading product name, price and image from store pages |
| nodemailer | Password reset and reservation emails |
| dotenv | Loading `backend/.env` |
| node:test, supertest, mongodb-memory-server | Automated tests on a temporary in-memory database |

---

## Project structure

```
Omnia/
├── src/                        Front-end (React)
│   ├── App.jsx                 All routes
│   ├── AppContext.jsx          Shared constants and the current user
│   ├── api/guestApi.js         Guest API calls
│   ├── services/               Shared API client, auth API and session, owner API calls
│   ├── components/             Shared, owner and guest components
│   └── pages/                  Account/, owner/, guest/, admin/
│
├── backend/                    Back-end (Express + MongoDB)
│   ├── src/
│   │   ├── server.js           Connects to MongoDB and starts the server
│   │   ├── app.js              Express app: middleware, routes, 404 and error handler
│   │   ├── models/             Mongoose schemas (User, Registry, Gift, Reservation, Contribution,
│   │   │                       Note, Report, SupportedStore, OccasionType)
│   │   ├── routes/             URL → controller, per section
│   │   ├── controllers/        Request handling, per section
│   │   ├── middleware/         requireAuth, requireOwner, csrfProtection, guest rate limits
│   │   ├── admin/              Admin queries, input checks and decisions
│   │   ├── validators/         Input checks for the owner and guest sections
│   │   ├── services/           Product link preview, email
│   │   └── utils/              Responses, passwords, JWT, cookies, gift status, helpers
│   ├── scripts/                setupLocal, seedAccounts (admin), seedOwner (demo wishlist)
│   ├── test/                   Automated tests (unit + integration)
│   └── api-tests/              Manual API tests: curl/ (accounts, owner, admin) and postman/ (guest)
│
└── vite.config.js              Forwards /api requests to the back-end in development
```

---

## Getting started

### Requirements

- **Node.js 22.12 or newer**
- A **MongoDB Atlas** cluster (or a local MongoDB), with a database user and your IP address in Atlas **Network Access**

### 1. Install

```bash
git clone https://github.com/nhlsu/Omnia.git
cd Omnia
npm install                  # front-end
npm --prefix backend install # back-end
```

### 2. Create `backend/.env`

```bash
npm --prefix backend run setup:local
```

This copies `backend/.env.example` to `backend/.env` and fills in a new random `SESSION_SECRET`. Then open `backend/.env` and set `MONGODB_URI` to your own Atlas connection string. See [Environment variables](#environment-variables). `backend/.env` is ignored by Git and must never be committed.

### 3. Run

Use two terminals:

```bash
# Terminal 1 – back-end (http://localhost:5000)
npm --prefix backend run dev

# Terminal 2 – front-end (http://localhost:5173)
npm run dev
```

Check the back-end at http://localhost:5000/api/health. It should return `{"server":"running","database":"connected"}`.

**On a Mac:** port 5000 is used by AirPlay. Set `PORT=5001` in `backend/.env`, start the front-end with `API_TARGET=http://localhost:5001 npm run dev`, and create a `.env.local` in the project root:

```
VITE_API_BASE_URL=/api
VITE_API_URL=http://localhost:5001
```

### Commands

| Command | What it does |
|---|---|
| `npm run dev` | Front-end development server |
| `npm run build` | Production build of the front-end into `dist/` |
| `npm run lint` | ESLint |
| `npm --prefix backend run dev` | Back-end, restarting on file changes |
| `npm --prefix backend start` | Back-end without restarting |
| `npm --prefix backend test` | Back-end tests |
| `npm --prefix backend run test:integration` | Back-end integration tests |
| `npm --prefix backend run setup:local` | Create `backend/.env` with a new secret |
| `npm --prefix backend run seed:accounts` | Create the admin account |
| `npm --prefix backend run seed:owner` | Create the demo wishlist |

---

## Environment variables

### Back-end (`backend/.env`)

Only the names are listed here. Every member keeps her own values; real values are never committed or shared.

| Variable | Required | Meaning |
|---|---|---|
| `NODE_ENV` | yes | `development` locally, `production` when deployed (turns on secure cookies and blocks test email mode) |
| `PORT` | no | Back-end port (default `5000`) |
| `MONGODB_URI` | yes | MongoDB connection string, database `omnia` |
| `SESSION_SECRET` | yes | Secret for signing login tokens, at least 32 characters (created by `setup:local`) |
| `CLIENT_ORIGIN` | yes | Front-end address, used for CORS, the CSRF origin check and links in emails (`http://localhost:5173` locally) |
| `COOKIE_SAME_SITE` | no | `lax` (default); `none` only for a cross-site HTTPS deployment |
| `TRUST_PROXY_HOPS` | no | `0` locally; the number of proxy hops on the hosting platform, so rate limits see each visitor's real address |
| `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` | for `seed:accounts` | The admin account to create (password: at least 12 characters, with a letter and a number) |
| `DEMO_OWNER_EMAIL` | for `seed:owner` | Email of an existing owner account that will own the demo wishlist |
| `EMAIL_MODE` | yes | `test` (emails are generated but not sent; not allowed in production) or `smtp` |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM` | for `smtp` | Email server settings (port 587 STARTTLS, 465 TLS) |

### Front-end (`.env.local`, optional)

| Variable | Meaning |
|---|---|
| `VITE_API_BASE_URL` | Base URL of the API for the account, owner and admin pages. Default in development: `http://localhost:5000/api`; in production: `/api` |
| `VITE_API_URL` | Back-end address for the guest pages. Default in development: `http://localhost:5000`; in production: the same website |

`VITE_` variables are visible in the browser, so they must never contain secrets.

---

## Demo data

1. **Admin account:** set `ADMIN_NAME`, `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `backend/.env`, then run `npm --prefix backend run seed:accounts`. Running it again does not change an existing admin.
2. **Owner account:** sign up at `/signup`. New accounts are always registry owners.
3. **Occasion types and stores:** log in as the admin and add them in **Settings** (for example Graduation, Wedding, Birthday, Baby Shower, Eid; stores such as `amazon.sa`, `noon.com`, `jarir.com`).
4. **Demo wishlist:** set `DEMO_OWNER_EMAIL` to the owner's email and run `npm --prefix backend run seed:owner`. It adds the published wishlist "Sara's Graduation" with 4 gifts (one is a group gift), and creates the Graduation occasion if it doesn't exist. It is safe to run again and never deletes anything.

Guest link for the demo wishlist: `http://localhost:5173/wishlist/aaaaaaaa-0000-4000-8000-000000000001`

Demo credentials for evaluation are shared with the instructor separately, never in this repository.

---

## API documentation

### Conventions

**Base URL:** `http://localhost:5000/api` (locally)

**Response format** (all section routes):

```json
{ "success": true, "data": { }, "message": "..." }
{ "success": false, "data": null, "message": "...", "errors": { "field": "what is wrong" } }
```

**Logging in:** `POST /api/auth/login` sets an HttpOnly cookie with a signed JWT (valid 24 hours). Logged-in requests send this cookie. Every request checks the account in the database, so a suspended or logged-out user is refused right away.

**CSRF protection:** `POST`, `PATCH` and `DELETE` requests to the account, owner and admin routes must send the header `X-Omnia-CSRF: 1`, and requests from a browser must come from `CLIENT_ORIGIN`. The front-end's `apiRequest` adds both automatically.

**IDs** are UUID strings. **Prices** are sent and returned in SAR; the database stores whole halalas.

**Status codes**

| Code | Meaning |
|---|---|
| 200 / 201 | Success / created |
| 400 | Invalid input (`errors` says which field) or invalid JSON |
| 401 | Not logged in, or the session ended |
| 403 | Logged in but not allowed (wrong role, suspended, missing CSRF header, not a contributor) |
| 404 | Not found, or not yours (hidden on purpose) |
| 409 | Conflict (for example: already reserved, more than what is left, email already used) |
| 413 | Request body over 100 KB |
| 423 | Account locked for 15 minutes after 5 wrong passwords |
| 429 | Too many requests (rate limit) |
| 500 | Server error (no internal details are returned) |

**Full test runs** with every request and real response are in [`backend/api-tests/`](backend/api-tests/): cURL transcripts for the [accounts](backend/api-tests/curl/Omnia_Accounts_API_curl.md), [owner](backend/api-tests/curl/Omnia_Owner_API_curl.md) and [admin](backend/api-tests/curl/Omnia_Admin_API_curl.md) APIs, and a [Postman collection](backend/api-tests/postman/Omnia_Guest_API.postman_collection.json) for the guest API.

`GET /api/health` returns `{ "server": "running", "database": "connected" }` (or `503` when the database is not connected).

---

### Accounts API

Section: Raghad Alyami (W1–W3b). Base path `/api/auth`.

| Method | Route | Body | Success | Limit |
|---|---|---|---|---|
| POST | `/register` | `name`, `email`, `password`, `confirmPassword` | 201, logged in as a new owner | 10 per 15 min |
| POST | `/login` | `email`, `password` | 200, sets the login cookie | 30 per 15 min |
| POST | `/logout` | — | 200, ends the session on the server | — |
| GET | `/me` | — | 200, the current user | login required |
| POST | `/forgot-password` | `email` | 200, the same answer whether or not the email exists | 5 per 15 min |
| POST | `/reset-password` | `token`, `password`, `confirmPassword` | 200; the link works once and expires after 30 minutes | 10 per 15 min |

Passwords need at least 8 characters with a letter and a number, and are hashed with bcrypt. After 5 wrong passwords the account is locked for 15 minutes (423). Logging out or resetting the password ends all existing sessions.

**Example: log in**

```bash
curl -c cookies.txt -H "Content-Type: application/json" -H "X-Omnia-CSRF: 1" \
  -d '{"email":"owner@example.com","password":"<password>"}' \
  http://localhost:5000/api/auth/login
```

```json
// 200 OK
{
  "success": true,
  "data": {
    "user": { "id": "2575818c-e9b1-48b8-a89f-53af516c259d", "name": "Noony", "email": "owner@example.com",
              "role": "owner", "status": "active", "createdAt": "2026-12-05T14:20:56.695Z" }
  },
  "message": "Login successful"
}
```

**Example: a request after logging out**

```json
// 401 Unauthorized
{ "success": false, "data": null, "message": "Session expired. Please log in again." }
```

---

### Registry owner API

Section: Nadiah Albinali (W4–W11, W26). All routes need a logged-in **owner** (403 for other roles).

| Method | Route | What it does | Success |
|---|---|---|---|
| GET | `/api/registries` | My wishlists, newest first, with `totalUnits` and `reservedUnits` | 200 |
| POST | `/api/registries` | Create a wishlist (saved as a draft) | 201 |
| GET | `/api/registries/:registryId` | One wishlist with its gifts, progress, occasion name, and who reserved or pledged | 200 |
| PATCH | `/api/registries/:registryId` | Edit details, change visibility, or publish | 200 |
| GET | `/api/registries/:registryId/share` | The share link (published wishlists only) | 200 |
| POST | `/api/registries/:registryId/gifts` | Add a gift | 201 |
| PATCH | `/api/registries/:registryId/gifts/:giftId` | Edit a gift | 200 |
| DELETE | `/api/registries/:registryId/gifts/:giftId` | Delete a gift with its reservations, pledges and notes | 200 |
| POST | `/api/products/preview` | Read name, price and image from a product link | 200 |
| GET | `/api/occasion-types` | Active occasion types for the Create form (any logged-in user) | 200 |

**Rules checked by the server**

- **Wishlist:** `name` 3–60 characters · `occasionTypeId` must be an **active** occasion type (needed to publish) · `date` YYYY-MM-DD, not in the past (optional) · `note` up to 200 characters · `visibility` is `public`, `linkOnly` (default) or `private` · `status` is `draft` or `published`.
- **Gift:** `name` 2–80 characters · `price` positive, at most 2 decimals (optional) · `quantity` whole number 1–20 (default 1) · `productUrl` and `imageUrl` must be http(s) links (optional) · a group gift (`isGroupGift: true`) needs a price.
- **Protecting guests (409):** quantity can't go below the units already reserved · a group gift's price can't go below what was pledged · group gifting can't be turned off once someone has pledged. These checks run inside the database update, so a reservation made at the same moment can't be overwritten.
- **Privacy:** an owner only sees her own wishlists (another owner's wishlist returns 404). Guests who chose to hide their name appear as `"A guest (anonymous)"`, and guest emails are never sent to the owner.
- **Product links:** only https links on the admin's **active** supported stores are read. The server reads JSON-LD, then Open Graph tags, then the name in the link; it follows at most 3 redirects, checks every redirect is still an allowed store, and gives up after 8 seconds. Otherwise the owner enters the details by hand.

**Example: create a wishlist**

```bash
curl -b cookies.txt -H "Content-Type: application/json" -H "X-Omnia-CSRF: 1" \
  -X POST http://localhost:5000/api/registries -d '{"name":"cURL Test List"}'
```

```json
// 201 Created
{
  "success": true,
  "data": {
    "ownerId": "2575818c-e9b1-48b8-a89f-53af516c259d", "name": "cURL Test List", "occasionTypeId": null,
    "date": null, "note": "", "visibility": "linkOnly", "status": "draft", "isHidden": false,
    "id": "5cd1e819-4799-4fc2-9f46-0584600f9e3a"
  },
  "message": "Registry created."
}
```

**Example: invalid input**

```json
// 400 Bad Request — POST /api/registries with {"name":"Hi"}
{ "success": false, "data": null, "message": "Please check the highlighted fields.",
  "errors": { "name": "Registry name must be 3–60 characters." } }

// 400 Bad Request — PATCH /api/registries/:id with {"status":"published"} and no occasion
{ "success": false, "data": null, "message": "Please check the highlighted fields.",
  "errors": { "occasionTypeId": "Pick an occasion type before publishing." } }

// 409 Conflict — GET /api/registries/:id/share on a draft
{ "success": false, "data": null, "message": "Publish your wishlist before sharing it." }
```

**Example: add a gift**

```bash
curl -b cookies.txt -H "Content-Type: application/json" -H "X-Omnia-CSRF: 1" \
  -X POST http://localhost:5000/api/registries/5cd1e819-4799-4fc2-9f46-0584600f9e3a/gifts \
  -d '{"name":"Lamp","price":120}'
```

```json
// 201 Created
{
  "success": true,
  "data": {
    "registryId": "5cd1e819-4799-4fc2-9f46-0584600f9e3a", "name": "Lamp", "quantity": 1,
    "reservedUnits": 0, "pledgedHalalas": 0, "notes": "", "imageUrl": null, "productUrl": null,
    "storeName": null, "isGroupGift": false, "id": "4ca13d9f-def9-4f69-bee2-b8b26e1e898c", "price": 120
  },
  "message": "Gift added."
}
```

**Example: preview a product link**

```bash
curl -b cookies.txt -H "Content-Type: application/json" -H "X-Omnia-CSRF: 1" \
  -X POST http://localhost:5000/api/products/preview \
  -d '{"productUrl":"https://www.amazon.sa/-/en/Marciano-Shoulder-Crossbody-Handbag-Leather/dp/B0BSQH344J"}'
```

```json
// 200 OK — supported store (here the name came from the link; the owner adds the price)
{ "success": true, "data": { "fetched": true, "name": "Marciano Shoulder Crossbody Handbag Leather",
  "imageUrl": null, "price": null, "productUrl": "https://www.amazon.sa/-/en/Marciano-Shoulder-Crossbody-Handbag-Leather/dp/B0BSQH344J" },
  "message": "Product details found." }

// 200 OK — store not supported: the owner enters the details by hand
{ "success": true, "data": { "fetched": false, "reason": "unsupported", "productUrl": "https://www.example.com/item" },
  "message": "We can't auto-fill from this store yet. Enter the details manually." }
```

---

### Guest API

Section: Shahad Alsaleh (W12–W19). Base path `/api/public`. No account needed.

| Method | Route | Body | Success | Limit |
|---|---|---|---|---|
| GET | `/registries/:registryId` | — | 200, the wishlist, occasion name, owner's first name and gifts with status | — |
| GET | `/gifts/:giftId` | — | 200, one gift | — |
| POST | `/gifts/:giftId/reservations` | `displayName`, `email`, `units`, `isAnonymous` | 201, with a 6-character code (also emailed) | 30 per 15 min |
| POST | `/registries/:registryId/reservations/lookup` | `code` | 200, the reservation | 10 per 15 min |
| POST | `/registries/:registryId/reservations/cancel` | `code` | 200, units given back | 10 per 15 min |
| GET | `/gifts/:giftId/contributions` | — | 200, contributors of a group gift | — |
| POST | `/gifts/:giftId/contributions` | `displayName`, `amount` (SAR), `isAnonymous` | 201, with a secret contributor token | 30 per 15 min |
| GET | `/gifts/:giftId/notes` | header `X-Contributor-Token` | 200, the notes (contributors only) | — |
| POST | `/gifts/:giftId/notes` | header `X-Contributor-Token`; `text` (up to 300) | 201 | 30 per 15 min |
| POST | `/registries/:registryId/reports` | `reason` (`inappropriate`, `spam`, `other`), `details` (up to 300), optional `giftId` | 201 (public wishlists only) | 30 per 15 min |

- A wishlist that is private, a draft, hidden by an admin, owned by a suspended account, or doesn't exist always returns the same 404 *"This wishlist isn't available."*, so nothing is revealed.
- Reservations and pledges are **atomic**: the availability check and the update happen in one database operation, so two guests can never take the same last unit or pledge more than the price.
- Pledges are at least SAR 50 (or whatever is left, if less) and at most what is left. A gift is either reserved or a group gift, never both.
- Guests never see emails, owner IDs or tokens. Only the hash of a contributor token is stored.

**Example: reserve a gift**

```bash
curl -H "Content-Type: application/json" \
  -X POST http://localhost:5000/api/public/gifts/<giftId>/reservations \
  -d '{"displayName":"Sara","email":"sara@example.com","units":1,"isAnonymous":false}'
```

```json
// 201 Created (response shape)
{
  "success": true,
  "message": "Gift reserved.",
  "data": {
    "reservation": { "id": "…", "code": "K7Q2MZ", "email": "sara@example.com", "units": 1 },
    "gift": { "id": "…", "name": "Coffee Mug Set", "price": 120, "status": "reserved", "...": "..." },
    "emailSent": true
  }
}

// 409 Conflict — someone took the last unit first
{ "success": false, "message": "Someone just reserved this gift." }
```

The full set of guest requests is in the [Postman collection](backend/api-tests/postman/Omnia_Guest_API.postman_collection.json).

---

### Admin API

Section: Elham Moafa (W20–W25). Base path `/api/admin`. All routes need a logged-in **admin**.

| Method | Route | Body / query | Success |
|---|---|---|---|
| GET | `/dashboard` | — | 200, counts of users, wishlists, gifts, open reports, active stores and occasion types, plus recent open reports |
| GET | `/users` | `?search=&page=1&limit=20` (limit ≤ 100) | 200, users with their wishlist count |
| GET | `/users/:id` | — | 200, details with wishlist and gift counts |
| PATCH | `/users/:id/status` | `status` (`active` / `suspended`), `reason` (required to suspend, up to 200) | 200; admins can't be suspended (403) |
| GET | `/reports` | `?filter=Open` or `Closed` | 200, newest first |
| GET | `/reports/:id` | — | 200, the report with the reported content |
| PATCH | `/reports/:id/decision` | `decision` (`resolved` / `dismissed`), `action` (`hide` a wishlist / `remove` a gift), `reason` | 200; 409 if already closed |
| PATCH | `/registries/:id/restore` | — | 200, un-hides a wishlist |
| GET / POST | `/stores` | POST: `name`, `domain` | 200 / 201; 409 for a duplicate |
| PATCH | `/stores/:id` | `name`, `domain`, `isActive` | 200 |
| GET / POST | `/occasion-types` | POST: `name` (2–30, unique) | 200 / 201; 409 for a duplicate |
| PATCH | `/occasion-types/:id` | `name`, `isActive` | 200 |

Removing a gift also removes its reservations, pledges and notes in one transaction. Turning a store off stops link previews for it immediately; turning an occasion type off hides it from new wishlists but keeps it on existing ones.

**Example: dashboard**

```json
// 200 OK — GET /api/admin/dashboard as an admin
{
  "success": true,
  "data": {
    "counts": { "users": 11, "wishlists": 7, "giftItems": 10, "openReports": 1, "activeStores": 2, "activeOccasionTypes": 5 },
    "recentReports": [ { "id": "[REDACTED]", "reportedContent": "[REDACTED]", "type": "Wishlist",
                         "reason": "other", "createdAt": "2026-12-05T15:44:05.703Z", "status": "Open" } ]
  }
}

// 401 Unauthorized — the same request without logging in
{ "success": false, "data": null, "message": "Login required" }
```

More admin requests and responses: [`Omnia_Admin_API_curl.md`](backend/api-tests/curl/Omnia_Admin_API_curl.md).

---

## Testing

**Automated tests**

```bash
npm --prefix backend test                    # unit and route tests (in-memory MongoDB)
npm --prefix backend run test:integration    # account and admin integration tests
node --test src/services/*.test.js           # front-end API client and session tests
```

The tests start a temporary in-memory MongoDB, so they never touch Atlas. They cover success and failure cases, permissions (401, 403, 404 for other owners' data), input limits, and concurrency: for example, two guests reserving the last unit at the same time, ten guests at once for three units, and two cancellations of the same reservation.

**Manual API tests**

Every endpoint was tested with cURL or Postman before connecting the front-end. The commands and real responses are in [`backend/api-tests/`](backend/api-tests/).

**End-to-end:** sign up → create a wishlist → add gifts → share → reserve and pledge as a guest → see it as the owner → report as a guest → review as the admin.

---

## Security

- Passwords hashed with **bcrypt**; login sessions are signed **JWTs (24 hours)** in an **HttpOnly** cookie (`Secure` in production)
- Account check on every request: suspended or logged-out users are refused right away
- **CSRF protection** with a custom header and an origin check
- Server-side **role and ownership checks** on every owner and admin route
- **Server-side validation** of all input, with a 100 KB request limit
- **Rate limits** and a 15-minute **account lock** after 5 wrong passwords
- **Atomic** reservations and pledges
- Product preview: https only, approved stores only, every redirect checked, 8-second timeout
- Minimal guest data: no emails or tokens are sent to owners or other guests
- Secrets only in `backend/.env`, which is ignored by Git

---

## Screens and routes

Screen numbers (W1–W26) match the Figma file.

| Section | Screen | Route |
|---|---|---|
| **Account** | W1 Sign up | `/signup` |
| | W2 Log in | `/login` |
| | W3 Forgot password | `/forgot-password` |
| | W3b Set new password | `/reset-password` |
| **Registry owner** | W4 / W4b Home (and first-visit empty state) | `/` |
| | W5 Create wishlist (step 1 of 3) | `/my-wishlists/new` |
| | W6 / W7 / W7b Add a gift: by link, auto-filled, manual (step 2 of 3) | `/my-wishlists/:registryId/gifts/new` |
| | W8 Wishlist, owner view | `/my-wishlists/:registryId` |
| | W9 / W9b Edit gift, remove confirmation | `/my-wishlists/:registryId/gifts/:giftId/edit` |
| | W10 Wishlist settings (visibility) | `/my-wishlists/:registryId/settings` |
| | W11 Share wishlist (step 3 of 3) | `/my-wishlists/:registryId/share` |
| | W26 Profile | `/profile` |
| **Guest** | W12 / W12b Wishlist, guest view (and unavailable state) | `/wishlist/:registryId` |
| | W13 Gift details, W14 reserve sheet, W19 report sheet | `/wishlist/:registryId/gift/:giftId` |
| | W15 Reservation confirmed | `/wishlist/:registryId/reserved` |
| | W16 Manage / cancel reservation | `/wishlist/:registryId/manage` |
| | W17 Group gift | `/wishlist/:registryId/gift/:giftId/group` |
| | W18 Group gift notes | `/wishlist/:registryId/gift/:giftId/notes` |
| **Admin** | W20–W25 Dashboard, users, reports, supported stores, occasion types | `/admin` |

---

## Deployment

The front-end and back-end run as one Render web service: Express serves the API under `/api` and the built React app (`dist/`) for every other path. The database is MongoDB Atlas.

| Setting | Value |
|---|---|
| Branch | `main` |
| Build command | `npm install --include=dev && npm run build && npm --prefix backend install --omit=dev` |
| Start command | `npm --prefix backend start` |
| Environment variables | `NODE_ENV`, `MONGODB_URI`, `SESSION_SECRET`, `CLIENT_ORIGIN`, `EMAIL_MODE`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM` |

Secret values are set only in Render's **Environment** page, never in the repository. Atlas **Network Access** allows Render's outbound IP ranges.

Health check: https://omnia-c79k.onrender.com/api/health

To publish a change: push to `main`, then in Render choose **Manual Deploy → Deploy latest commit**.

---

## Known limitations

- **Gift photos** are added as an image link. Uploading a photo from the device is planned.
- **Product previews:** some stores (for example Amazon) often hide price and image from servers. The owner then completes them on the form.
- **Emails** are generated but not sent in `EMAIL_MODE=test`; real sending needs SMTP settings.
- **Anonymous names:** a guest who hides her name is hidden on the owner's dashboard, but the group gift page shows contributor names to everyone with the wishlist link, so contributors can coordinate.
- **Free hosting:** the site runs on Render's free plan, which sleeps after about 15 minutes without visitors. The first visit after that can take up to a minute to load.

---

## Team

| Member | Section |
|---|---|
| Raghad Alyami | Accounts (W1–W3b) and the shared back-end foundation: server, authentication, CSRF, email, API client |
| Nadiah Albinali | Registry owner (W4–W11, W26): wishlists, gifts, product preview, owner pages |
| Shahad Alsaleh | Guest (W12–W19): reservations, group gifts, notes, reports, guest pages |
| Elham Moafa | Admin (W20–W25): dashboard, users, reports, stores, occasion types |

## AI use

This course follows **Level 3 "AI Collaboration"**. How each of us used AI is documented in [`AI_USAGE.md`](AI_USAGE.md).