# 9 Wings Standalone KDS

Independent kitchen display system owned by Arkan. No Muse login. Dolton first, Posen second store included.

## Features
- Store login: Dolton / Posen separate data. Password or staff PIN.
- BOARD cook, PREP packing, READY cashier — independent bump per screen. Board bump stays on Prep. Prep bump goes Ready. Ready bump handed out.
- Top totals count BOARD only. Prep totals count PREP only.
- Every fries counts: standalone, combo, special +Fries, Seasoned/Cheese/Loaded modifiers, quantity multiplied, no double count name+modifier.
- Drink chip: specific drink, or DRINK: CUSTOMER CHOICE for combos.
- Modifier banners: all flats/drums, fried/cooked hard, no sauce, sauce side/inside, extra/light sauce.
- Side-by-side tickets, demo mode. Ticket items and modifiers are grouped in order: Main/Combo, Sauces, Appetizers/Sides/Fries, Dips, Drinks, Desserts.
- Clover Orders API sync every 20 seconds when connected. Token encrypted AES-256-GCM server-side, never shown in browser/API.

## Run locally
```bash
cp .env.example .env
# edit passwords/secrets, then:
set -a; source .env; set +a
npm start
# open http://localhost:3000
```
Default demo passwords if env not set: Dolton `dolton123`, Posen `posen123`, PIN `1234`. **Change before real use.**

## Env vars (required in production)
- `PORT` — host provides usually.
- `SESSION_SECRET` — long random.
- `ENCRYPTION_KEY` — long random 32+ chars. Changing it makes saved Clover tokens unreadable; re-enter token after change.
- `DOLTON_PASSWORD`, `POSEN_PASSWORD`
- `DOLTON_PIN`, `POSEN_PIN`
- `DATA_FILE` — persistent disk path, e.g. `/data/data.json` on Render/Railway volume, `./data.json` on VPS.

Passwords/PINs are scrypt-hashed in data file on first seed. To change later: use `/api/password` with current password, or delete data file and reseed with new env (loses tickets/token).

## Deploy Render / Railway
1. Create account in Arkan's name, new Web Service from this folder/repo.
2. Build command: none. Start command: `npm start`.
3. Add env vars above.
4. Add persistent disk/volume mounted, set `DATA_FILE` inside it. Without persistent disk, tickets/token reset on redeploy.
5. Deploy, open URL on iPad Safari/Chrome, Add to Home Screen, landscape, charger, screen timeout Never.
6. Custom domain optional later.

## Deploy VPS
```bash
# Node 18+, copy folder, set env in systemd/pm2, reverse proxy HTTPS (Caddy/Nginx)
npm start
```
Use HTTPS in production so login cookie/token entry are encrypted in transit.

## Dolton setup
1. Login Dolton.
2. Clover Dashboard → Settings → View all settings → Business Operations → API tokens → create `9 Wings KDS`, **Orders Read only**. Merchant Dolton `6JTF5YK07MMA1`.
3. In KDS tap Clover Settings, enter Merchant ID + token. Token paste only in KDS settings, never chat/email.
4. Tap Sync Clover, place test order: all flats, fried hard, seasoned fries, drink. Verify BOARD/PREP/READY separate bump.
5. Keep printer/current KDS backup until one full day passes.

## Add Posen
Login Posen store, repeat Clover Settings with Posen merchant ID/token when Posen Clover account exists. Data/tickets/totals separate.

## Backup
Back up `DATA_FILE` daily (contains hashed passwords, encrypted token, tickets). Restore by stopping app, replacing file, starting app with same `ENCRYPTION_KEY`.

## Security notes
- Rotate any token ever pasted in chat; create fresh Orders Read token.
- Staff PIN is convenience only; owner password for settings/password changes.
- Put each screen device on its screen: kitchen BOARD, packing PREP, cashier READY. Same login can open all three.

## Sell / multi-tenant roadmap
Current: 2-store owned system. To sell: Postgres database, tenant signup/billing (Stripe), per-tenant admin, Clover OAuth/app marketplace approval, audit logs, uptime monitoring, support terms, privacy policy. Do not sell copies with Dolton/Posen defaults/secrets.

READY screen: simple list only — source beside prominent guest/customer name (fallback order number, then Guest), READY/NOT READY, handed-out bump. No items/tickets.
