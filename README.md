# Gradzilla Palooza

A Spill-inspired website for graduation and celebration events.

## Contact gate & database

On first visit, visitors must submit **first name, last name, phone, and email** before using the site. The **frontend** (gate) sends that data to a **Node.js backend**; the backend saves to **MongoDB**. Once submitted, they won’t be asked again (stored in the browser via `localStorage`).

**Flow:** Browser (gate.js) → `POST /api/register` → Node.js (Express) → MongoDB.

## Run locally (frontend + Node backend + MongoDB)

1. **MongoDB**  
   Install [MongoDB](https://www.mongodb.com/try/download/community) locally or use [MongoDB Atlas](https://www.mongodb.com/cloud/atlas) and get a connection string.

2. **Backend env**  
   In the `server` folder, copy `.env.example` to `.env` and set:
   - `PORT` — e.g. `3000`
   - `MONGODB_URI` — e.g. `mongodb://localhost:27017/gradzilla-palooza` or your Atlas URI (replace `<password>` and add `/gradzilla-palooza` to the path if using Atlas).

3. **Start the Node server**
   ```bash
   cd server
   npm install
   npm start
   ```
   The server serves the static site and the API at **http://localhost:3000**. Open that URL in the browser. The contact gate posts to `/api/register` on the same origin; submissions are saved to MongoDB.

## Deploy: Netlify (frontend) + Render (backend)

This setup runs the **frontend on Netlify** and the **Node backend on Render**, so you don’t need to open MongoDB to the whole internet (0.0.0.0/0).

### 1. Deploy the backend on Render

1. Go to [render.com](https://render.com) and sign in (or create an account).
2. **New** → **Web Service**.
3. Connect your repo (e.g. GitHub `gradzilla-palooza`).
4. Set:
   - **Name:** e.g. `gradzilla-api`
   - **Root Directory:** `server`
   - **Runtime:** Node
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
5. **Environment** → Add variable:
   - **Key:** `MONGODB_URI`  
   - **Value:** your MongoDB Atlas connection string (e.g. `mongodb+srv://user:pass@cluster.mongodb.net/gradzilla-palooza?retryWrites=true&w=majority`).
6. Create Web Service. Note the service URL (e.g. `https://gradzilla-api.onrender.com`).

In **MongoDB Atlas** → **Network Access**, add the IP(s) Render uses for your region, or use a [Render static outbound IP](https://render.com/docs/static-outbound-ip-addresses) if you need a fixed allowlist.

### 2. Deploy the frontend on Netlify

1. Go to [Netlify](https://app.netlify.com) and connect the same repo.
2. **Site configuration** → **Environment variables** → **Add variable** (or **Add a variable** → **Add single variable**):
   - **Key:** `GRADZILLA_API_URL`  
   - **Value:** your Render backend URL with no trailing slash (e.g. `https://gradzilla-api.onrender.com`).
3. **Build settings** (or **Build & deploy**):
   - **Build command:** `node scripts/inject-api-url.js` (already set in `netlify.toml`).
   - **Publish directory:** `.`
4. Trigger a **Deploy** (or push to the connected branch).

Each deploy runs the script and injects `GRADZILLA_API_URL` into the HTML so the contact gate posts to your Render API. The gate will send submissions to `https://your-app.onrender.com/api/register`.

### Other setups

- **Same origin:** Deploy only the Node app (e.g. on Render) and serve the whole repo from it (the server serves the static site from the parent directory). Don’t set `GRADZILLA_API_URL`; the gate will use `/api/register` on the same host.
- **Different hosts:** Same as Netlify + Render: set `GRADZILLA_API_URL` (via the inject script and Netlify env, or manually in the HTML) to your backend URL. Ensure the backend has CORS enabled (it does) and that Atlas allows your backend’s IPs.

## API (Node backend)

- **POST /api/register**  
  Body (JSON): `{ "firstName", "lastName", "phone", "email" }`  
  Saves the contact to MongoDB and returns `{ "ok": true }` on success. Returns 400 if a field is missing; 500 on DB error. Duplicate email (if you add a unique index) is treated as success so the gate still closes.

## Navigation (dropdowns)

- **Trips** — Gradweek in Boston, Grad Trip to Zanzibar
- **Parties** — 24th Birthday Party, Grad Party in NY, Grad Party in Jamaica, Inauguration in NYC
- **Logistics** — Grad Photoshoot, Birthday Photoshoot, Party Coordination, Trip Coordination, NEU Requirements

## Pages

- **Home** — `index.html`
- **Trips:** `gradweek-boston.html`, `grad-trip-zanzibar.html`
- **Parties:** `birthday-party.html`, `ny-grad-party.html`, `ja-grad-party.html`, `inauguration.html`
- **Logistics:** `logistics.html`, `grad-photoshoot.html`, `birthday-photoshoot.html`, `party-coordination.html`, `trip-coordination.html`, `neu-requirements.html`

## Run without backend (static only)

If you serve only the static files (e.g. `npx serve .` or `python3 -m http.server 8000`), the gate will still appear but submissions will fail with a network error because there is no `/api/register` backend. For the full flow (contact gate → Node → MongoDB), run the Node server from the `server` folder as above.
