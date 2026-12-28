# Spray 💸

**Make it rain at the owambe, from anywhere in the world.**

▶️ **[Watch the demo video (3:38)](https://youtu.be/x8OXWBJRDv8)**

At Nigerian and West African celebrations, guests "spray" cash on the celebrants as they dance. Spray brings that onto Stellar. Guests tap or swipe on their phone, and dollar notes rain down on the venue's big screen with their name and flag. The money settles to the celebrant in about 5 seconds, in **USDC or XLM**: the host chooses when creating the celebration. Family abroad can join the same party through the livestream.

- No app to install. Guests sign in with Face ID or a fingerprint (passkey smart wallets).
- No seed phrase and no network fees for guests. A relayer sponsors the fees.
- No popup per tap. A guest approves a **budget** once ("I'm bringing $50 tonight"). Each tap after that is signed by a session key in the browser, and the Spray contract checks it on chain.

## Live on Stellar testnet

| | |
|---|---|
| App | **https://spray-steel.vercel.app** |
| Demo video | https://youtu.be/x8OXWBJRDv8 |
| Spray contract | [`CBETXWGT4LWBDEO4WXDLR6IBKVLQRZ74625453XNAO7TQBLWNKKLLGNZ`](https://stellar.expert/explorer/testnet/contract/CBETXWGT4LWBDEO4WXDLR6IBKVLQRZ74625453XNAO7TQBLWNKKLLGNZ) |
| XLM (native SAC, testnet) | [`CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC`](https://stellar.expert/explorer/testnet/contract/CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC) |
| USDC (testnet SAC) | [`CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA`](https://stellar.expert/explorer/testnet/contract/CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA) |
| Passkey wallet wasm hash | `97ce047884106b1c6c3bb40b8973cc48db1c4dad95c9e20462bf2c701daa764e` |

To try it, open [`/new`](https://spray-steel.vercel.app/new) to host a celebration. Then open the guest link (or scan the QR) on a phone, and open `/e/<id>/screen` on a laptop or TV as the big screen. On testnet, the guest page has a faucet button that gives you $50 of test USDC (or 500 test XLM at an XLM celebration), and an **Add money** button that tops up through a Stellar anchor.

## Who it's for

- **Celebrants and hosts** at Nigerian and West African weddings, birthdays, naming ceremonies and burials. They want every note that's sprayed, a real total at the end of the night, and no risk of breaking the law against spraying naira.
- **Guests at the venue.** They want the fun of spraying without carrying bundles of cash.
- **Family abroad** (London, Houston, Toronto and beyond) who watch the livestream and today can't spray at all.

## User flow, step by step

Every screenshot below is from the live testnet app at https://spray-steel.vercel.app.

### 1. Landing page

The host taps **Host a celebration**. **Watch a live party** opens a party that's already running, so you can see the big screen without setting anything up.

<img src="docs/screens/01-landing.png" alt="Spray landing page" width="900">

### 2. The host opens a celebration (`/new`)

The host enters the event name ("Tolu & Dayo's Wedding"), what's being celebrated, and the currency guests will spray in: **Dollars (USDC)**, with $1, $5, $10 and $20 notes, or **Lumens (XLM)**, with 10, 50, 100 and 200 XLM notes. A YouTube livestream link is optional. They then type their name and country and tap **Create wallet & open celebration**. One Face ID or fingerprint creates their passkey smart wallet, and the celebration is opened on chain with `Spray.open`. There's no seed phrase and no XLM to buy.

<img src="docs/screens/02-create.png" alt="Open your celebration form" width="760">

### 3. The host gets a QR code, an invite link and the big screen

The host dashboard shows a **QR code** for guests at the venue and an **invite link** (with Copy, Send on WhatsApp and Share) for family abroad. **Open big screen** opens the projector view.

<img src="docs/screens/03-host-qr.png" alt="Host dashboard with QR code and invite link" width="620">

### 4. A guest joins with Face ID (`/e/<id>`)

The guest scans the QR code, types the name to show on the big screen and picks where they're spraying from. One Face ID creates their own wallet. Nothing to install.

### 5. The guest picks a bundle

"How much are you bringing tonight?" The guest picks $10, $20, $50 or $100 and confirms **once** with Face ID. That one signature calls `Spray.start_session`: it approves an allowance capped at that amount and registers a browser session key that can only spray to **this** celebration's host, for up to 12 hours. On testnet, the **get $50 test dollars** link funds the wallet in one tap, and **add money** tops it up through a Stellar anchor (step 8).

### 6. Tap or swipe to spray

The guest swipes a note up, or taps it. There's no popup and no Face ID per note. Each tap is signed by the session key and settles on chain through `Spray.spray_signed` in about 5 seconds. The page shows what's left in the bundle and links to the **last transaction on Stellar**. If a note is bigger than what's left in the bundle, the page says "Not enough left in your bundle". The contract would refuse it anyway, because the allowance caps it.

| 4. Join | 5. Bundle | 6. Spray |
|---|---|---|
| <img src="docs/screens/04-join.png" alt="Guest join screen" width="260"> | <img src="docs/screens/05-bundle.png" alt="Choose a bundle" width="260"> | <img src="docs/screens/06-spray.png" alt="Spraying notes" width="260"> |

### 7. The big screen rains notes (`/e/<id>/screen`)

On the projector, every spray falls as a note with the guest's name and flag. Big sprays set off hype banners ("Owo ti de!", "Na you biko!", "Spray am!") and confetti. The running total, a live feed and the **Top sprayers** board, led by the *Odogwu of the night*, update straight from Soroban events. The QR code stays on screen so more guests can join.

<img src="docs/screens/07-big-screen.jpg" alt="Big screen with notes raining, total and leaderboard" width="900">

### 8. Add money from a bank, through a Stellar anchor

A guest without USDC, like Cousin Ada in the US, taps **add money**, enters an amount in USD and taps **Add 10 USD with Face ID**:

1. Spray signs in to the anchor with the guest's passkey wallet (**SEP-45**, one Face ID).
2. The anchor's own deposit page opens (**SEP-24**), and the guest pays there.
3. The anchor sends USDC to the guest's smart wallet. The page follows the anchor's status and shows **$9.00 added to your wallet** (10 USD minus the anchor's $1 fee), with links to the payment on Stellar and the anchor's receipt.

On testnet this is SDF's test anchor, which simulates the bank payment (1 to 10 USD each time). The USDC that lands in the wallet is real testnet USDC.

| Add money | Anchor's deposit page | Money added |
|---|---|---|
| <img src="docs/screens/08-add-money.png" alt="Add money panel" width="260"> | <img src="docs/screens/09-anchor-deposit.png" alt="Anchor SEP-24 deposit page" width="260"> | <img src="docs/screens/10-money-added.png" alt="$9.00 added to your wallet" width="260"> |

### 9. The celebrant cashes out to their bank

Every note lands in the host's wallet as it's sprayed, minus the 1% Spray fee. From the host dashboard, **Cash out to bank** uses the same anchor flow in reverse. The host signs in with SEP-45 and enters bank details on the anchor's page (SEP-24 withdraw). They then see **You send / Partner fee / To your bank** and confirm with Face ID. The wallet pays the anchor, and the dashboard shows **paid to your bank**. The host can also **Withdraw** to any Stellar address.

| Anchor's bank form | Confirm | Paid |
|---|---|---|
| <img src="docs/screens/11-anchor-bank-form.png" alt="Anchor bank details form" width="260"> | <img src="docs/screens/12-cash-out-confirm.png" alt="Cash out confirmation" width="360"> | <img src="docs/screens/13-cash-out-done.png" alt="Paid to your bank" width="360"> |

## How it works

```
 Guest phone                       Relayer (/api/send)          Soroban
 ───────────                       ───────────────────          ───────
 1. Face ID → passkey wallet ───▶  allowlisted, fee-paid ───▶  wallet contract (secp256r1)
 2. "Bring $50" (Face ID once) ─▶                         ───▶  Spray.start_session
                                                               approve(budget) to Spray,
                                                               store ed25519 session key
 3. Tap / swipe ($1 $5 $10 $20)
    signed by the session key  ─▶                         ───▶  Spray.spray_signed
                                                               verify sig + nonce,
                                                               transfer_from → host (+1% fee)
                                                               emit `sprayed` event
 Big screen / host dashboard  ◀──────── getEvents (RPC) ────────────────┘
```

### The contract (`contracts/spray`)

- `open(host, token, title, kind, stream_url)` creates a celebration. `close` and `set_stream` are host-only.
- `spray(guest, id, note, count, name, origin)` is a direct spray, authorised by the guest's wallet.
- `start_session(guest, id, key, budget, expires_at, name, origin)`: the guest approves `budget` USDC to the Spray contract (expiry 24h at most) and registers an ed25519 session public key for **one event**.
- `spray_signed(guest, note, count, signature)` checks the signature over `sha256(xdr(contract, guest, nonce, note, count))`, increments the nonce and moves the funds with `transfer_from`. The funds can only go to **that event's host** (plus the protocol fee).
- `end_session` sets the allowance back to zero.
- Each celebration has one token, chosen by the host: USDC (notes of $1, $5, $10 and $20) or XLM (notes of 10, 50, 100 and 200 XLM). Up to 200 notes per call. Events are `sprayed`, `event_opened`, `event_closed` and `session_started`.

### Security model

The session key is a hot key held in the browser, so the contract limits what it can do:

- **It can only spray.** It is not a signer on the guest's wallet. It cannot transfer USDC directly or call anything else.
- **It can only pay one celebration's host.** The destination comes from the stored session, not from the caller.
- **The guest's budget caps it.** It works through a token allowance, so it can never move more than the guest approved.
- **It expires.** The session and the allowance both expire after 24 hours at most, and `end_session` revokes them at once.
- **Replayed signatures are rejected** because of the nonce. A signature for a different amount, guest or contract also fails.

All of the above is covered by unit tests (`cargo test`). They include replay, wrong key, tampered amount, going over budget, a thief opening a fake event to redirect a session, expiry and revocation.

The relayer (`web/src/app/api/send`) only sponsors transactions that create a wallet from the known wasm hash, call the Spray contract, or make a USDC or XLM `transfer` from a smart wallet. It refuses fee bumps, transactions with more than one operation, and oversized XDR.

### Add money and cash out (Stellar anchors)

Money gets in and out through Stellar anchors, the network's bank and card on/off ramps. Both directions use the same passkey sign-in.

**Add money (guests).** A guest taps **Add money**, signs in to the anchor with Face ID (SEP-45), and pays on the anchor's own page (SEP-24 deposit) in their own currency. The anchor sends USDC or XLM straight to the guest's passkey smart wallet, and the page follows the anchor's status until it shows **added to your wallet**. On mainnet, this is how family abroad would pay in pounds or dollars and spray the same notes. `node scripts/ui-addmoney.mjs <baseUrl> <eventId> <outDir>` runs it end to end in Chrome.

**Cash out to bank (hosts).** The host dashboard has **Cash out to bank**:

1. **SEP-45** (web auth for contract accounts): the host's passkey smart wallet signs the anchor's login challenge. That's one Face ID, with no G account.
2. **SEP-24**: the anchor's own page opens in a popup and collects bank details.
3. **Payment**: the wallet sends USDC or XLM to the anchor. The anchor's memo rides in a muxed (`M…`) address, which Stellar asset contracts accept since Protocol 23, so a smart wallet can pay it. Fees are sponsored by the relayer as usual.
4. The dashboard follows the anchor's status until it shows **paid to your bank**.

On testnet this uses SDF's reference anchor (`testanchor.stellar.org`). It simulates the bank side in USD, with 1 to 10 per deposit or withdrawal. On mainnet the same flow points at a licensed anchor for naira, cedi or pounds. `node scripts/ui-cashout.mjs <baseUrl> <outDir> [XLM]` runs it end to end in Chrome.

## Why Stellar

- **Passkeys verified on chain** (secp256r1) give guests a wallet with one Face ID tap.
- **Fee sponsorship** means guests never need XLM.
- **USDC with 5-second finality** means the celebrant really has the money before the song ends.
- **Soroban events** stream every spray straight to the big screen, with no backend database.
- **Cheap transactions** make $1 notes possible.

## How to run

The quickest way to try it is the live app: **https://spray-steel.vercel.app** (testnet). Open `/new`, then the guest link on a phone, then `/e/<id>/screen` on a laptop.

To run it yourself:

Prerequisites: Rust plus the `wasm32v1-none` target, the [Stellar CLI](https://developers.stellar.org/docs/tools/cli), and Node 20 or later.

```bash
# Contract
cargo test
stellar contract build
stellar contract deploy --wasm target/wasm32v1-none/release/spray.wasm \
  --source <key> --network testnet \
  -- --admin <G...> --fee_to <G...> --fee_bps 100

# Web app
cd web
npm install
cp .env.example .env.local   # then fill it in (see below)
npm run dev -- -p 3217
```

`web/.env.local`:

| Variable | What it is |
|---|---|
| `NEXT_PUBLIC_NETWORK` | `testnet` |
| `NEXT_PUBLIC_RPC_URL` | e.g. `https://soroban-testnet.stellar.org` |
| `NEXT_PUBLIC_NETWORK_PASSPHRASE` | `Test SDF Network ; September 2015` |
| `NEXT_PUBLIC_SPRAY_ID` | Spray contract id |
| `NEXT_PUBLIC_USDC_ID` | USDC SAC id |
| `NEXT_PUBLIC_WALLET_WASM_HASH` | passkey-kit wallet wasm hash |
| `NEXT_PUBLIC_SIM_SOURCE` | any funded G account, used only to simulate reads |
| `NEXT_PUBLIC_DEMO_EVENT` | event id shown in the landing page's live ticker |
| `RELAYER_BASE_URL`, `RELAYER_API_KEY` | OpenZeppelin Channels relayer ([testnet key](https://channels.openzeppelin.com/testnet/gen)) |
| `TREASURY_SECRET` | testnet-only faucet account holding test USDC and XLM |

### Test scripts (`web/scripts`)

- `node scripts/e2e.mjs` runs the full flow against testnet: host wallet, open, guest wallet, faucet, session, sprays, replay and over-budget rejection, and relay allowlist rejection.
- `node scripts/party.mjs <eventId> [guests] [minutes]` simulates a party of guests from different countries spraying at once.
- `node scripts/ui-guest.mjs` and `node scripts/ui-host.mjs` drive the real UI in Chrome with a virtual WebAuthn authenticator.
- `node scripts/ui-addmoney.mjs <baseUrl> <eventId> <outDir>` and `node scripts/ui-cashout.mjs <baseUrl> <outDir> [XLM]` drive Add money and Cash out against SDF's test anchor.

## Repo layout

```
contracts/spray/     Soroban contract + tests
web/src/app/         Next.js pages: landing, /new, /dashboard (my celebrations), /e/[id] (guest), /host, /screen, API routes
web/src/lib/         chain reads + event paging, passkey wallet + session signing
web/scripts/         e2e, party simulator, browser UI tests
```

## License

MIT
