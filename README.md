# AllinaX

Marketing website, owner dashboard, customer portal and the server behind them.

| Folder | What it is |
|---|---|
| `site/` | Marketing website and the account pages (sign in, sign up, codes, reset). Account pages are built by `tools/auth.py`, blog pages by `tools/blog.py` |
| `app/` | Owner dashboard and customer portal. See `app/README.md` |
| `server/` | Accounts, saved data, database tables, emails, tests |
| `api/` | The single Vercel function; it hands every `/api/*` request to `server/handler.mjs` |

## Run everything on this computer

```bash
npm install
npm run dev
```

Open http://localhost:5175. Emails the app would send, including sign-in codes, show at http://localhost:5175/dev/mail. Data is kept in `.data/`, which is never uploaded. The older `site` and `app` previews (5173, 5174) have no server: they show sample data only.

`npm test` starts a throwaway database and checks accounts, saved data and privacy between businesses.

## How it works

- **Accounts** (`server/auth.mjs`, Better Auth): email and password, a 6-digit email code at sign-up and on each new device (then trusted for 30 days), reset by code, limits on wrong tries.
- **Saved data** (`server/handler.mjs`, `app/js/sync.js`): each dashboard area is one versioned document per business. The dashboard still reads and writes `localStorage`; `sync.js` mirrors it to the account, queues changes made offline, and combines changes from two devices. A user can only reach the business they belong to: the server works that out from the session, never from the request.
- **Not stored on the server yet**: the customer portal, and separate tables for bookings, customers and money (needed for the public booking page, reports and many staff working at once).

## Going live

The live build (`vercel.json`) also updates the database tables. Settings needed are listed in `.env.example`. Until the database and the email settings (or `SIGN_IN_CODES=off`) are in place, the API answers "not switched on" and the dashboard stays a sample.
