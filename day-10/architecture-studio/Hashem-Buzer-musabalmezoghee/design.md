# An accounting program: Row 1 · Hashem-Buzer, musabalmezoghee

Five parts. Short answers. The diagram carries the design.

## 1. Questions

| We asked | The client answered | What it changed |
|---|---|---|
| When you sit at a shop's computer, is the internet always working? What did you do the last time it or the power went out? | Most shops have no internet; only 2 or 3 are connected. | He carries a pocket 4G router (USB modem for desktops without Wi-Fi), so every shop PC is online during his visit; offline queue is only a fallback. |
| What stops you from bringing your home laptop to each shop and working on it? | Fear of the data being stolen or leaked. | Browser web app, nothing installed, nothing left on the shop PC after logout; the books live only on the server. |
| After you leave a shop, who uses that computer? Should the grocery owner ever see the pharmacy's numbers, or his own? | Each shop should see its own data only. | Read-only owner logins limited to their own shop_id (API + PostgreSQL row-level security); only the accountant enters data. |

### Assumptions we made

- Money is in LYD only.
- The screens are in Arabic, right-to-left.
- Receipts are on paper and he types them in himself: one pile per shop per visit, entered at the shop.
- Each receipt carries a total and usually a receipt number.
- Cash sales have no named customer.
- He pays the bills (hosting, domain, data bundle) in LYD; no service that bills in a foreign currency.
- He needs a month-end report across all 25 shops (today it takes him two days).
- Every shop is inside 4G coverage of the operator we pick (to check on his first round of visits).
- Owners get read-only access to their own shop (to confirm with the client; it can be switched off).

### Added in class

- **Live balances while entering:** when he picks a customer or supplier, the entry screen shows that party's balance ("Ali owes 120", "we owe the rice supplier 500"). After each saved entry, the balance updates at once. A side panel lists, for the open shop, who owes the shop and whom the shop owes, largest first.
- Balances are always computed from the entries (sum per party), never typed or stored as a formula, so a balance can't silently go wrong as in Excel. In the rare offline case, the screen shows the cached balance plus the entries not yet sent.

## 2. Diagram

Every part and every link, labelled with how they connect.

```mermaid
flowchart LR
  subgraph Visit["What the accountant brings to each shop"]
    MIFI["Pocket 4G Wi-Fi router<br/>(Libyana Net+ Huawei MiFi, battery;<br/>his own Wi-Fi + admin passwords, on only during his visit)"]
    USB["USB 4G modem<br/>(driver-free, for a shop desktop with no Wi-Fi)"]
    USBX["Encrypted USB stick<br/>(pending-entries export, fallback only)"]
  end

  subgraph Client["Accountant's browser on the shop computer (no install)"]
    SHOP["Shop computer<br/>(Windows / Mac / Ubuntu, any modern browser)"]
    PWA["Web app (PWA)<br/>(Arabic RTL, fast keyboard entry, batch per visit,<br/>live balances panel: who owes the shop / whom it owes)"]
    IDB[("Fallback queue (encrypted to server public key, device-made IDs)<br/>+ balances cache (in-memory key)<br/>wiped at logout once empty")]
  end

  HOME["Home laptop, trusted device (passkey)<br/>(only place for all shops, month-end report, full export)"]
  OWNER["Shop owner's phone or PC browser<br/>(read-only, own shop_id only)"]
  MOB["Libyana 4G mobile network<br/>(Net+ data SIM)"]
  OMOB["Owner's own mobile data or internet"]
  DNS["DNS for the .com.ly domain<br/>(Libyan Spider)"]

  subgraph VPS["Libyan Spider Linux VPS, Opiliones Native, Tripoli (Ubuntu)"]
    CADDY["Caddy<br/>(TLS certificates, reverse proxy)"]
    API["Node.js API<br/>(JWT auth + 2FA, roles: accountant / owner,<br/>shop-PC session = one shop + server idle timeout,<br/>idempotent inserts, stamps entered_at, reports)"]
    PG[("PostgreSQL<br/>(single source of truth, append-only entries,<br/>balances = SUM per party, FORCE row-level security by shop_id)")]
  end

  BAK[("External USB backup drive<br/>(kept at his home)")]
  XLS["Monthly CSV / Excel export<br/>(downloaded on his home laptop only)"]

  SHOP -- "joins his Wi-Fi (WPA2, metered, auto-connect off)" --> MIFI
  SHOP -- "plugged in (USB)" --> USB
  MIFI -- "4G data" --> MOB
  USB -- "4G data" --> MOB
  MOB -- "internet (carries the PC's traffic, router stores nothing)" --> CADDY
  SHOP -- "opens app in browser" --> PWA
  PWA -- "DNS lookup of the .com.ly name" --> DNS
  DNS -- "returns VPS IPv4 (A record)" --> PWA
  CADDY -- "serves app files + service worker (HTTPS)" --> PWA
  PWA -- "each entry sent on save: HTTPS + HttpOnly Secure SameSite JWT cookie" --> CADDY
  PWA -- "only if the link drops: save to encrypted queue (IndexedDB API)" --> IDB
  IDB -- "queued entries retried when link returns (HTTPS)" --> CADDY
  CADDY -- "shop balances snapshot on shop open (HTTPS JSON)" --> IDB
  IDB -- "if leaving with unsent entries: PIN-run export (file encrypted to server key)" --> USBX
  USBX -- "imported at the next shop or at home (HTTPS)" --> CADDY
  OWNER -- "connects" --> OMOB
  OMOB -- "HTTPS, owner login (read-only)" --> CADDY
  HOME -- "opens app in browser, passkey sign-in (HTTPS)" --> CADDY
  CADDY -- "reverse proxy over localhost HTTP" --> API
  API -- "SQL over local socket as non-owner role, SET LOCAL shop_id + RLS" --> PG
  PG -- "nightly encrypted pg_dump (key kept off the VPS), downloaded at each home sign-in (HTTPS)" --> HOME
  HOME -- "monthly copy of the encrypted dump (USB)" --> BAK
  API -- "monthly report + CSV/Excel download (HTTPS)" --> XLS
```

At each shop he turns on his pocket router (or plugs in the USB modem), logs in, and every entry goes straight to the one PostgreSQL database in Tripoli. When he logs out, the browser cache is wiped, so nothing stays on the shop PC. The router carries the shop PC's traffic but stores no books: if it is lost, he blocks the SIM and nothing leaks. It is his device, on only during his visit, with his own Wi-Fi and admin passwords (the default admin password under the battery cover is changed); it is not the shop's internet. On each shop PC his network is set as metered (macOS: Low Data Mode) with "connect automatically" off, so big updates pause and the PC does not rejoin on its own. Shop owners read their own shop from any browser, on their own data. Every night the server makes an encrypted database dump; his home laptop downloads the newest one whenever he signs in at home, and once a month he copies it to an external USB drive kept at home. So the books are never only at Libyan Spider, and everything is paid in LYD.

Fallback rules (no coverage or a power cut mid-visit):
- **Queue:** entries are encrypted to the server's public key, so neither the shop PC nor a thief can read them; they are sent when the link returns. A banner shows "N entries not yet sent". Logout refuses to wipe while entries are unsent, until they are sent or exported.
- **Export:** if he must leave with entries unsent, he exports them to his encrypted USB and imports them at the next shop or at home. Only the accountant can run it, with his own export PIN; the file is encrypted to the server's public key, so only the server can read it.
- **Balances:** that shop's last-synced balances are cached under a non-extractable WebCrypto key held only in memory, marked "as of <time>"; the cache is lost when the browser closes or the power goes. His PIN only unlocks the app, not the data.
- **Sessions:** a login on a shop PC is limited to the one shop he opened, with a short idle timeout enforced on the server. All shops, the month-end report and the full export work only on his registered home laptop (passkey).
- **Dates:** the server stamps entered_at (device time kept beside it). receipt_date warns if in the future or more than 60 days old.

## 3. Parts and cost

| Part | Runs on, and why | Build (LYD) | Per month (LYD) | Price source |
|---|---|---|---|---|
| Web app (PWA) with fallback queue | The browser on each shop computer (Windows, Mac, Ubuntu). Nothing to install. Served from the VPS below. | 0 | 0 | Served from the VPS |
| Pocket 4G Wi-Fi router: Libyana Net+ modem (Huawei MiFi, 3000 mAh battery) | Gives any shop PC internet for his visit. Battery-powered, so it works through a power cut. 100 LYD when bought with the Net+ 5GB package; the data SIM is free with a package. | 100 | 0 | https://libyana.ly/en/net-plus/ |
| USB 4G modem (for shop desktops with no Wi-Fi) | Plugs into a desktop that cannot join Wi-Fi. Needs its own data SIM or a SIM swap from the router (<TODO: confirm with Libyana>). We plan to swap the one SIM (no extra cost); a second Net+ data SIM needs its own bundle (+10 LYD per 30 days, Libyana Net+ page). Choose a driver-free (plug-and-play, HiLink type) model and test it on one Windows and one Ubuntu desktop on the first round. Libyana, Almadar and LTT publish no modem price, so we priced the Huawei E3372h-320 (HiLink, unlocked) at Ubuy Libya: 405 LYD, before shipping and customs. | 405 | 0 | https://www.ubuy.com.ly/en/productde/IEBZI9G20-huawei-unlocks-e3372h-320-lte-4g-150-mbit-s-usb-mobile-broadband-dongle-white |
| USB stick for the fallback export: Kingston DataTraveler Exodia 64 GB | The export file is already encrypted to the server's public key, so a normal stick is enough; a hardware-encrypted IronKey (535 LYD, same site) is not needed. 405 + 112 + 112 stays inside the setup range. | 112 | 0 | https://www.ubuy.com.ly/en/product/4JFE4HBVO-kingston-64gb-datatraveler-exodia-usb-flash-drive-usb-3-2-gen-1-protective-cap-opens-in-a-new-window-or-tab |
| Home backup drive: a second Kingston DataTraveler Exodia 64 GB | Holds the monthly copy of the encrypted dump, kept at his home. 60 monthly dumps × ~135 MB ≈ 8 GB in year 5, well under 64 GB. A 1 TB WD Elements disk is 1,152 LYD on the same site: not needed. | 112 | 0 | https://www.ubuy.com.ly/en/product/4JFE4HBVO-kingston-64gb-datatraveler-exodia-usb-flash-drive-usb-3-2-gen-1-protective-cap-opens-in-a-new-window-or-tab |
| Data bundle: Libyana Net+ 5GB | Estimate: ~160 visits a month (25 shops, 1 to 2 a week) × ~3 MB (app, API calls, balance snapshots; entries ~2 KB each) ≈ 0.5 GB. His Wi-Fi is set as a metered connection on each shop PC (Windows then pauses big updates), and he watches the router's data counter. Cheapest fitting bundle (Almadar from 20, LTT from 15 LYD). Page names it 5GB but shows 10GB; we plan for 5 GB. 10 LYD per 30 days (about 12 renewals a year). | 0 | 10 (rounded; about 10.14) | https://libyana.ly/en/net-plus/ |
| Libyan Spider Linux VPS, Opiliones Native: Caddy + Node.js API + PostgreSQL | 1 vCPU / 2 GB / 20 GB SSD, Ubuntu, Tripoli; cheapest plan, plenty for ~450k rows and read-only owner logins; local, bills in LYD. 160 LYD/quarter ÷ 3 = 53.33. | 0 | 53.33 | https://libyanspider.com/virtual-private-servers/ |
| Domain (.com.ly) | Registered yearly at 15 LYD and renewed each year: he needs a working address, not a short brand. If the budget allows, .ly at 40 LYD/year (3.33 LYD/month) also fits under 100. Renewal: 15 ÷ 12 = 1.25 LYD/month. | 15 | 1.25 (from year 2) | https://libyanspider.com/domains/ly-domains/ |
| Monthly CSV / Excel export | Built into the app. Downloaded only on his home laptop (and kept with the home backup); the full-books export is blocked on shop PCs. | 0 | 0 | Part of the app |
| Live balances on the entry screen | Built into the app and API. SUM of a party's entries with an index on (shop_id, party_id): fast at ~450k rows, so no extra server or service. | 0 | 0 | Part of the app |
| Shop owner read-only logins | Built into the API: an owner role tied to one shop_id, plus PostgreSQL row-level security. The API connects as a non-owner role, tables use FORCE ROW LEVEL SECURITY, and shop_id is set with SET LOCAL inside each transaction. Owners use their own phone or PC and their own data. | 0 | 0 | Part of the app |
| Month-end report (all 25 shops) | Built into the API. Reports by receipt_date, shows each shop's last-sync time and pending flag, and a "month closed" mark per shop so late entries are visible. | 0 | 0 | Part of the app |
| Shop-PC sessions and trusted home laptop | Built into the API: a shop-PC login sees only the shop he opened, with a server-side idle timeout. His home laptop is registered with a passkey and is the only device with all shops, the month-end report and the full export. | 0 | 0 | Part of the app |
| Shop computers, home laptop | Already exist. | 0 | 0 | Existing equipment |
| Development | Quoted separately, as the brief says. | Not included | Not included | Brief |
| **Total** | | **744 (before shipping and customs on the three USB items)** | **63.33 in year 1; 64.58 from year 2 (about 63.5 / 64.7 with 30-day renewals)** | |

Payment notes:
- Libyan Spider (VPS and domain): paid online with Libyan e-payment, in LYD.
- Data SIM bought in person at a Libyana service center with an ID; where to buy the Net+ router <TODO: confirm with Libyana>; bundle renewed every 30 days with *555#.
- The three USB items are priced in LYD at Ubuy Libya, which imports them (5 to 10+ business days); its pages say shipping and customs are added at checkout. We buy only if it takes a Libyan payment in LYD; otherwise a local computer shop in Misrata, which may also be cheaper.
- Libyan Spider's own Acronis backup has no published price, so we did not use it.

Against the client's range: setup is inside it (744 LYD against 500 to 1,500 LYD, plus shipping and customs on the USB items) because the shop computers already exist and the services are cheap. The monthly cost is inside it (64.58 LYD/month against a 100 LYD ceiling). If data use is high, Net+ 25 GB at 30 LYD keeps it under 100 (53.33 + 30 + 1.25 = 84.58); a second data SIM for the USB modem adds 10. A bigger VPS plan if owner logins add load: Opiliones+ Native (2 vCPU) at 170 LYD/quarter ÷ 3 = 56.67 LYD/month (same Libyan Spider VPS page), still under 100 with the 5 GB bundle.

## 4. What our agent got wrong

One thing the agent proposed or claimed that we checked and changed:

- **The agent said:** Libyan Spider shared hosting (Rodan, 27 LYD/month) could probably run our Node.js API, cheaper than a VPS.
- **We checked:** The shared-hosting page (https://libyanspider.com/shared-hosting/) does not say clearly which plans support Node.js (its tick marks are unclear) and does not mention PostgreSQL at all.
- **We changed:** We chose the Libyan Spider Linux VPS, Opiliones Native, 160 LYD per quarter (https://libyanspider.com/virtual-private-servers/). It runs Ubuntu with root access, so we install Node.js and PostgreSQL ourselves. Because it is a standard stack, a database dump moves to any other host.

## 5. The other quote

Its worst flaw, and what it would cost the client:

Our team worked on one laptop with one Claude chat, so there was no second quote to compare.

<TODO: if the instructor gives another team's quote, name its worst flaw and its cost here>

## Twist

Added after the twist: what breaks, and the fix.

<TODO: twist, when the instructor announces it. Describe what breaks and the fix, and update the diagram and costs if they change.>

Prepared before the twist:

| Twist | What breaks | Fix |
|---|---|---|
| Internet down for a week (at a shop, or across the city) | Nothing at shops with no internet: he brings his own 4G. If the mobile network is down too, entries cannot reach the server | Encrypted fallback queue, sent when the link returns. If he must leave, PIN-protected encrypted USB export of pending entries (accountant only), imported at the next shop or at home |
| Router lost or stolen | His internet for the next visits | The router stores no books, so nothing leaks. Block the SIM at Libyana, buy a new router, set new Wi-Fi and admin passwords |
| No mobile coverage at a shop | Live sending at that shop | Move the router to a window or the shop door. Otherwise, encrypted fallback queue on that PC; before leaving, he exports pending entries to his encrypted USB and imports them at the next shop or at home |
| Power cut in the middle of a pile | The shop PC, and the entry he was typing | The router runs on battery. Each saved entry is already on the server (or in the queue, encrypted to the server key, so a queue left behind is unreadable); the device-made ID means a re-send never duplicates. The batch count and total show what was saved |
| His laptop or a shop PC is compromised | His login session | Short-lived JWT in a secure cookie, 2FA, shop-PC session limited to one shop with a server idle timeout, cache wiped at logout, "log out everywhere" on the server |
| Libyan Spider outage or data loss | Access to the books | Restore the newest encrypted dump from his home laptop or the USB drive (key kept off the VPS) to a new VPS or another host |
| He hires a second accountant | "Only I use it" | Every entry already stores user_id and roles exist. Add an accountant user, assign shops, keep an audit log |
| A shop PC is too old to run the app | Using that shop's computer | Browser app, nothing to install. If the browser is too old, the owner updates it; until then he takes that shop's receipt pile and enters it at the next shop or at home (not his laptop: the client fears it being stolen) |
| Libyan Spider raises its prices | The monthly cost | Standard stack (Node.js + PostgreSQL): the database dump moves to another host in a day |
| He wants it on his phone after all | Screen layout | Make the web app responsive; owners already use it on phones, so no new parts |
