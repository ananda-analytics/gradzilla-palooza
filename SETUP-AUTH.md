# Auth & admin setup

## 1. Set JWT_SECRET

**Backend (e.g. Render):**

- Open your backend service (Render dashboard or wherever the Node API runs).
- Go to **Environment** / **Environment variables**.
- Add:
  - **Key:** `JWT_SECRET`
  - **Value:** a long random string (e.g. 32+ characters). You can generate one with:
    - `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
- Save and redeploy the backend so the new variable is used.

**Local (server/.env):**

- In the repo, copy `server/.env.example` to `server/.env`.
- Set `JWT_SECRET` to the same value you use in production (or another for local only).

---

## 2. Run set-admin.js (grant admin to ananda@deepyaad.com)

You need a MongoDB connection string and the admin email. Run from the **project root** (the folder that contains `server/`), not from inside `server/`.

**Option A – use your production DB (e.g. Atlas):**

```bash
MONGODB_URI="mongodb+srv://USER:PASSWORD@cluster.xxxxx.mongodb.net/gradzilla-palooza" \
ADMIN_EMAIL=ananda@deepyaad.com \
node server/set-admin.js
```

Replace `USER`, `PASSWORD`, and the cluster host with your real Atlas (or other) URI.

**Option B – use local MongoDB:**

```bash
MONGODB_URI=mongodb://localhost:27017/gradzilla-palooza \
ADMIN_EMAIL=ananda@deepyaad.com \
node server/set-admin.js
```

**Option C – use server/.env:**

1. In `server/.env`, set:
   - `MONGODB_URI=...` (your DB URL)
   - `ADMIN_EMAIL=ananda@deepyaad.com`
2. From project root:

```bash
node server/set-admin.js
```

The script loads `server/.env` and uses `ADMIN_EMAIL` from there.

**Success:** You should see something like: `Admin set for: Ananda ... ananda@deepyaad.com`  
**Failure:** If you see “No contact found with email”, that email must already exist in the `contacts` collection (same email they used to register / that’s in the DB).

---

## 3. Netlify build and GRADZILLA_API_URL

**Build command:** In `netlify.toml`, the build is already:

```toml
[build]
  command = "node scripts/inject-api-url.js"
  publish = "."
```

So every Netlify build runs the inject script. `profile.html` is already in the list in `scripts/inject-api-url.js`, so it will get `{{GRADZILLA_API_URL}}` replaced.

**What you need to do:**

1. In **Netlify**: Site → **Site configuration** → **Environment variables**.
2. Add (or confirm):
   - **Key:** `GRADZILLA_API_URL`
   - **Value:** your backend URL, e.g. `https://your-app-name.onrender.com` (no trailing slash).
3. Trigger a new deploy (e.g. push a commit or “Trigger deploy” in Netlify).

After that deploy, the built site (including `profile.html`) will have the correct API URL and the Profile page will work.

---

## Summary

| Step | Where | What |
|------|--------|------|
| JWT_SECRET | Backend env (Render etc.) + optional `server/.env` | Long random string for signing tokens |
| Admin user | One-time: run `set-admin.js` from project root | `ADMIN_EMAIL=ananda@deepyaad.com` and your `MONGODB_URI` |
| Netlify | Env var `GRADZILLA_API_URL` | Backend base URL; build already runs inject script for all HTML (including profile) |
