# Gradzilla Palooza

A Spill-inspired website for graduation and celebration events.

## Contact gate & database

On first visit, visitors must submit **first name, last name, phone, and email** before using the site. That data is stored in **MongoDB**. Once submitted, they won’t be asked again (stored in the browser via `localStorage`).

## Deploy on Netlify with MongoDB Atlas (free)

The site is set up to work on **Netlify** (e.g. [anandathegrad.netlify.app](https://anandathegrad.netlify.app/)). The contact form posts to a **Netlify serverless function**, which saves to **MongoDB Atlas** (free tier).

1. **Create a free MongoDB Atlas database**
   - Go to [cloud.mongodb.com](https://cloud.mongodb.com/) and sign up (or log in).
   - Create a **free M0 cluster** (e.g. on AWS, region of your choice).
   - Under **Database Access** → Add Database User (username + password).
   - Under **Network Access** → Add IP Address → **Allow Access from Anywhere** (`0.0.0.0/0`) so Netlify can connect.
   - In **Database** → **Connect** → **Connect your application** → copy the connection string (looks like `mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority`). Replace `<password>` with your DB user password. Optionally add a database name: `...mongodb.net/gradzilla-palooza?retryWrites=...`.

2. **Add the secret to Netlify**
   - In Netlify: your site → **Site configuration** (or **Site settings**) → **Environment variables**.
   - Add a variable: **Key** `MONGODB_URI`, **Value** your Atlas connection string. If your host offers it, mark this variable as **sensitive** or **secret** so it is masked in the UI and logs.
   - Save. Then trigger a **new deploy** (Deploys → Trigger deploy → Deploy site) so the function gets the new variable.

3. **Deploy the repo**
   - Push the latest code (including the `netlify/functions` folder and `netlify.toml`). Netlify will build and deploy; the `register` function will be available at `/.netlify/functions/register`.

After that, the contact gate on the live site will save submissions to your Atlas database. You can view contacts in Atlas under **Database** → **Browse Collections** → `gradzilla-palooza` → `contacts`.

## Run the site locally (with gate + MongoDB)

1. **MongoDB**  
   Install MongoDB locally or use [MongoDB Atlas](https://www.mongodb.com/cloud/atlas) and get a connection string.

2. **Server env**  
   In the `server` folder, copy `.env.example` to `.env` and set:
   - `PORT` — e.g. `3000`
   - `MONGODB_URI` — e.g. `mongodb://localhost:27017/gradzilla-palooza` or your Atlas URI

3. **Install and start**
   ```bash
   cd server
   npm install
   npm start
   ```
   The app serves the site and the API at `http://localhost:3000`. Open that URL in the browser. The contact form will appear until the user submits their info; after that they can use the site and won’t see the form again on that device.

## API

- **POST /api/register**  
  Body (JSON): `{ "firstName", "lastName", "phone", "email" }`  
  Saves the contact to MongoDB and returns `{ "ok": true }` on success.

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

If you only want to view the site without the gate or database, serve the folder and open the URL (the gate will try to POST and will show a network error until the API is available):

```bash
npx serve .
# or
python3 -m http.server 8000
```

For the full experience (contact form + MongoDB), use the Node server above.
