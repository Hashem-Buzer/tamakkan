# An accounting program: row ? · husamfathi, nourldin, Musab, Ibrahim

Five parts. Short answers. The diagram carries the design.

## 1. Questions

| We asked | The client answered | What it changed |
|---|---|---|
| Where does the program run: on his own laptop, or on each shop's computer? | One desktop app on his laptop. Nothing is installed on shop computers. He types the new entries by hand. | No server, no Windows/Mac/Linux builds. One Windows app and one database file that travel with him. |
| What happens to the old Excel files? | The program reads the old 5 years from Excel. New entries come from paper receipts, typed by hand. | An Excel import for old data only, with a preview and an approval for each shop. Two separate tables: old (read-only) and new (editable). |
| Which currencies do the books use? | Libyan dinar only. | No exchange-rate field and no conversion logic. All amounts are LYD. |

Assumptions we did not check with the client (each one is a risk):

- He owns or can use a Windows laptop (we assumed Windows).
- Shop internet is not needed to work. It is only needed when the backup uploads, and the upload can wait.
- He is not responsible for data safety, but he still loses his books if his laptop dies, so we add backups.
- Receipt photos are optional. He may skip them.
- Every shop is a separate set of books, and a customer or supplier belongs to one shop only.
- Wrong entries will happen. Typing by hand from paper is where errors come from, so entries must be editable.

## 2. Diagram

Every part and every link, labelled with how they connect.

```mermaid
flowchart LR
  P[Paper receipts] -- typed by hand --> APP
  X[Old Excel files, 5 years] -- import with preview, approved per shop --> APP
  IMG[Receipt photo, optional] -- attached to an entry --> APP
  subgraph LAP[Accountant's laptop: Windows]
    APP[Desktop app: Electron] -- reads and writes, local file --> DB[(SQLite database file)]
    APP -- saves photos as files --> FILES[Photo folder]
  end
  APP -- on close: db.backup copy --> SSD1[External SSD 1: with him]
  APP -- on close: db.backup copy --> SSD2[External SSD 2: kept at home]
  APP -- nightly upload over HTTPS, needs internet --> B2[Backblaze B2 cloud backup]
  SHOP[Shop computers: Windows, Mac, Ubuntu] -. not used, nothing installed .- APP
```

Tables in the database:

| Table | Holds | Notes |
|---|---|---|
| `shops` | Name, created date | He adds and deletes shops in the app. Deleting asks for confirmation and keeps a backup copy first. |
| `parties` | Customers and suppliers of a shop | Needed to answer "who owes whom". |
| `legacy_invoices` | Old rows from Excel, in the Excel column order | Read-only after the shop's import is approved. Linked to the `import_batches` row it came from. |
| `import_batches` | One import per shop: file name, date, rows read, rows rejected, approved yes/no | Rejected rows are listed in a report and are not inserted. |
| `entries` | New entries from paper receipts: shop, date, kind (sale, purchase, payment in, payment out), party, total in LYD, receipt number, optional photo path, note | Editable. A delete only marks the row as voided. |
| `entry_history` | Old values of every edit, with the time | Answers "what did this entry say before I fixed it?" |
| `custom_fields` | Extra columns the accountant adds to a shop's table (name, type) | This makes the table dynamic. |
| `custom_values` | The values he fills in for each entry and each extra column | One row per (entry, column). |

Screens that come from the brief:

- **Who owes and whom it owes, right now:** per shop, receivables = sales minus payments in; payables = purchases minus payments out. Both tables (legacy and new) are counted.
- **Any month, last 5 years:** pick a shop and a month; the list merges `legacy_invoices` and `entries`.

## 3. Parts and cost

Prices converted at the Central Bank of Libya official rate for 8 December 2026: USD sell 6.5145 LYD ([cbl.gov.ly](https://cbl.gov.ly/en/)).

| Part | Runs on, and why | Build (LYD) | Per month (LYD) | Price source |
|---|---|---|---|---|
| Desktop app (Electron) + packaging with Electron Forge | His laptop. One app that goes where he goes. | 0 (development quoted separately) | 0 | [Electron packaging guide](https://www.electronjs.org/docs/latest/tutorial/application-distribution): Forge is the recommended tool. We did not find a licence fee. |
| SQLite database (better-sqlite3) | A file on his laptop. 25 shops × up to 300 entries a month stays small. | 0 | 0 | [better-sqlite3 docs](https://github.com/wiselibs/better-sqlite3/blob/master/docs/api.md): `db.backup()` copies the file while the app runs. No fee found. |
| External SSD 1, Samsung T7 Touch 500 GB (backup, with him) | USB drive. Copy on every app close. | 684 ($104.99) | 0 | [Samsung US store](https://www.samsung.com/us/memory-storage/portable-ssd/portable-ssd-t7-touch-usb-3-2-500gb-black-sku-mu-pc500k-ww/) |
| External SSD 2, same model (backup, kept at home) | Protects against losing the laptop and SSD 1 together. He swaps them weekly. | 684 ($104.99) | 0 | Same page as SSD 1 |
| Cloud backup, Backblaze B2 | Off-site copy. About 100 GB to leave room for optional photos. The first 10 GB are free, so about 90 GB is billed at $6.95/TB. | 0 | about 4 ($0.63) | [Backblaze B2 pricing](https://www.backblaze.com/cloud-storage/pricing): "$6.95 / TB / mo", "First 10GB storage is always free", "Free egress up to 3x storage" |
| **Total** | | **1,368** | **about 4** | |

Against the client's range (500 to 1,500 LYD setup and up to 100 LYD a month): inside on both. The team's own target was about 2,000 LYD setup and 100 LYD a month, so we are under it and did not pad the number.

What the unspent budget could still buy, if the client wants it:

- **Windows code signing.** Without it, Windows may show an "unknown publisher" warning when he installs the app. Microsoft's Artifact Signing page showed no price when we checked ("$-"), so it is not in the total.
- **More cloud storage**, if he attaches many photos.

Price risks:

- The official rate is 6.5145, but the street rate was far higher earlier in 2026. If the client pays foreign services at the street rate, the 1,368 setup rises by roughly 40%.
- Backblaze needs an international payment method. We have not checked how a Libyan client pays. This is the largest open risk for the cloud backup.

## 4. What our agent got wrong

One thing the agent proposed or claimed that we checked and changed:

The agent's first search for the dollar rate returned two different figures (about 6.47 and about 8.5 LYD per USD). Some snapshots of the central bank pages were older than others. We did not use either. We opened the central bank page itself and used the rate dated 8 December 2026 (6.5145). It also found no price for code signing, and we left it out of the total instead of guessing.

(Team: replace this with a mistake from your own agent session if you have a better one.)

## 5. The other quote

The other quote is a cloud web app that he opens in a browser on each shop's computer.

Its worst flaw: it does not work without internet, and the brief says he works in back rooms on computers he has never seen. One bad connection and he cannot enter the week's receipts. He would also type his login on 25 different shop computers, which risks leaving his session or his data on a shop's machine.

What it would cost the client: lost visit time every time the connection fails, plus a hosting fee every month in foreign currency. We did not price a host, so we do not give a number.

## Twist

Added after the twist: what breaks, and the fix.
