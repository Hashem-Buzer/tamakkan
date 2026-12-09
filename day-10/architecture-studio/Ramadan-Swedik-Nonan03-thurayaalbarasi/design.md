# An accounting program: Row 3 · Ramadan-Swedik, Nonan03, thurayaalbarasi

Five parts. Short answers. The diagram carries the design.

## 1. Questions

| We asked | The client answered | What it changed |
|---|---|---|
| Can you go online in a shop's back room? Does the internet or power cut? | Sometimes there is internet, sometimes not. He works offline; it can sync later | Internet cannot be relied on, so the program works fully offline from the USB. No server, no website. The books are a local file; the cloud copy is made from the home laptop |
| What does the shop owner let you do on his computer? | He brings his own USB stick | The program and the books travel on the USB. Nothing is installed on shop computers |
| If your bag were stolen or a computer died, what would you lose? Who must never see the books? | Only he may open it; backup must be simple | Password plus an encrypted books file. Backup is plain file copies, no sync server |

## 2. Diagram

Every part and every link, labelled with how they connect.

```mermaid
flowchart LR
  subgraph SHOP["Shop: works with or without internet, never uses it"]
    ACC["Accountant with paper receipts"]
    WIN["Windows 10/11 PC"]
    MAC["Mac"]
    UBU["Ubuntu PC"]
  end

  subgraph USB["Main USB stick, 128 GB, exFAT, USB-A + USB-C"]
    EXE["Windows build .exe"]
    MACAPP["Mac app"]
    APPIMG["Linux AppImage"]
    BOOKS["Encrypted books file, all 25 shops"]
    DATED["Numbered dated copies of the books file"]
  end

  subgraph HOME["Home"]
    LAP["Home laptop"]
    SPARE["Spare USB stick"]
  end

  subgraph CLOUD["Cloud"]
    DRIVE["Google Drive folder, free 15 GB"]
  end

  ACC -- "password, picks shop, types receipt totals and the entry date, offline" --> WIN
  ACC -- "password, picks shop, types receipt totals and the entry date, offline" --> MAC
  ACC -- "password, picks shop, types receipt totals and the entry date, offline" --> UBU

  WIN -- "USB-A plug, runs the .exe from the stick, no warning because it was not downloaded" --> EXE
  MAC -- "USB-C plug, runs the Mac app from the stick, first time on each Mac: Open Anyway" --> MACAPP
  UBU -- "USB-A plug, runs the AppImage; if blocked, copies it to the home folder and runs it there" --> APPIMG

  EXE -- "reads and writes" --> BOOKS
  MACAPP -- "reads and writes" --> BOOKS
  APPIMG -- "reads and writes" --> BOOKS
  BOOKS -- "on closing, writes a new file then swaps it in, keeps a numbered dated copy" --> DATED

  BOOKS -- "copies encrypted books file when plugged in at home" --> LAP
  LAP -- "once a week: scans the stick, copies clean builds back" --> USB
  LAP -- "Drive app uploads the folder over home internet" --> DRIVE
  LAP -- "once a week: last week's books file plus the 3 builds; if the main stick is lost, he works from this" --> SPARE
```

### His week, and the fixes

| Step | What could break | Fix (design, not code) |
|---|---|---|
| Sunday, grocery, Windows | SmartScreen warns about an unsigned program | Windows only warns about files downloaded from the internet. The program is copied onto the stick at home, so it usually opens with no warning: no extra step. If a warning ever appears: "More info", then "Run anyway" |
| Monday, pharmacy, Mac | macOS refuses the unsigned app | The first time on each Mac: System Settings → Privacy & Security → Open Anyway. After that it opens. Check whether macOS asks again when the app runs from a USB stick |
| Phone shop, Ubuntu | Ubuntu may not run a program straight from the stick: exFAT has no "executable" flag, and recent Ubuntu may lack FUSE for AppImages | Not sure; test on the shop's Ubuntu version. Fallback: copy the AppImage to the home folder, mark it executable, run it, delete it after the visit |
| Any shop | The stick must open on all three systems | Format the stick exFAT. Windows, macOS and recent Ubuntu read and write it. Check on Ubuntu before the first visit |
| Any shop | The computer has a virus | The books file is encrypted, so a virus cannot read it from the stick. The risk is to the builds and the password. Fix: at home, scan the stick and copy clean builds from the laptop every week |
| Any shop | The PC clock or date is wrong | He chooses the entry date in the program; it is never taken from the PC clock. Dated copies get a counter (copy 1, 2, 3…) so a wrong clock cannot overwrite the newest one |
| Any shop | He pulls the stick out while saving | The program writes a new file, then swaps it in. The old file stays until the new one is complete, plus the dated copies |
| Any shop with internet | Tempting to upload to Drive from the shop PC | No: that means a Google login on someone else's PC and installing the Drive app. Upload only from the home laptop |
| Month-end, home | Main stick lost or dead | The thief cannot open the encrypted file. He loses the entries made since the last copy to the laptop. He takes the spare stick, copies the newest books file from the laptop (or Drive) onto it, and works on. He re-enters the lost receipts at the next visits |

## 3. Parts and cost

Every price is from a store in Libya, in Libyan dinars, so no dollar conversion is needed.

| Part | Runs on, and why | Build (LYD) | Per month (LYD) | Price source |
|---|---|---|---|---|
| Accounting program (3 builds: Windows `.exe`, Mac app, Linux AppImage) | Runs straight from the USB on whatever shop computer he sits at, so nothing is installed and any of the 3 systems works | 0 (development quoted separately) | 0 | — |
| Books file (one encrypted database, all 25 shops) | On the USB next to the program. 25 shops × 300 entries × 12 months × 5 years = 450,000 entries at most, under about 100 MB | 0 | 0 | — |
| Main USB stick: 4-in-1 OTG flash drive, 128 GB | Goes with him to every shop. It has several plugs, including USB-A and USB-C, so it fits older Windows PCs and newer Macs with no adapter. 128 GB is many times what the books and the 3 builds need | 260 | 0 | Libya Shop: https://www.libyashoping.store/products/4-in-1-otg-flash-drive |
| Spare USB stick: same model | Stays at home with last week's copy, so a lost or dead stick costs him at most one week | 260 | 0 | same page |
| Shop computers: 19 Windows, 4 Mac, 2 Ubuntu | Each shop's own computer; he only plugs in the stick and runs the build for that system | 0 | 0 | the shops' own |
| Home laptop (he already owns it) | Where he plugs in the USB at home; the program copies the books file onto it | 0 | 0 | already owned |
| Cloud backup folder: Google Drive free plan, 15 GB | Receives a copy of the encrypted books file from the home laptop, so a house fire or a stolen laptop doesn't lose 5 years of books | 0 | 0 | free, nothing to buy: https://one.google.com/about/plans |
| **Total** | | **520** | **0** | |

The stick's brand is not named on the store page. That is acceptable here because the books never live only on it:
there is always a copy on the spare stick, the home laptop and the cloud folder.

Not bought: a developer certificate to sign the Mac build. The 4 Macs open the unsigned app once each through
System Settings → Privacy & Security → Open Anyway, which costs nothing.

**Against the client's range:** inside. Setup is 520 LYD (range 500–1,500) and the monthly cost is 0 LYD (limit 100).

## 4. What our agent got wrong

One thing the agent proposed or claimed that we checked and changed:

The agent said Windows would show a warning ("Windows protected your PC") every time he opens our program from the USB stick. We checked Microsoft's help page: Windows only warns about files downloaded from the internet. Our program is copied onto the stick at home, so it usually opens with no warning. We changed the plan: no extra step on Windows computers.

## 5. The other quote

No other quote was handed to us, so we judged the one this client would most likely get from another vendor:
**a web app on a cloud server, opened in the browser on each shop computer.** We priced it from a Libyan provider.

| Part | Build (LYD) | Per month (LYD) | Price source |
|---|---|---|---|
| Linux VPS in Tripoli, "Opiliones Native" (1 vCPU, 2 GB RAM, 20 GB SSD), 160 LYD a quarter | 0 | 53.33 | Libyan Spider: https://libyanspider.com/virtual-private-servers/ |
| `.ly` domain, 40 LYD (we assume yearly; the page does not say) | 40 | 3.33 | Libyan Spider: https://libyanspider.com/domains/ly-domains/ |
| **Total** | **40** | **56.67** | |

On paper it looks fine: inside the budget, and "works on any computer with a browser."

**Its worst flaw:** it only works when the shop has internet. The client told us he works offline and that the connection
or power can cut while he sits in the back room. With this quote, a cut means he cannot open the books at all:
the pile of receipts waits, and the visit is wasted. He visits each shop once or twice a week, so one lost visit
means a shop's books stay a week behind, and the month-end totals he wants are wrong until he returns.

**What it would cost the client:** 56.67 LYD every month for a server our design does not need.
Over the 5 years he keeps the books, that is 20 quarters × 160 + 5 years × 40 = **3,400 LYD**, compared to 0 a month in our
design. On top of that come the visits lost to every outage, which no amount of money fixes.

A second flaw: he would log in through the browser on 25 computers he doesn't control. One saved password on one
shop's computer lets that shop's owner open the books of all 25 shops.

## Twist

Added after the twist: what breaks, and the fix.

Not yet announced. When it is, we add what breaks and the fix here, on this same pull request.
