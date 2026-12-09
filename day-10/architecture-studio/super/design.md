# An accounting program: Row <N> · aseelbenyounis, <teammate>, <teammate>, <teammate>

Five parts. Short answers. The diagram carries the design.

**The design in one line:** the program and the books live on an external SSD the accountant carries. He plugs it into the shop's computer, runs one start file, and the program opens in the browser at `localhost`. No internet, no installation, nothing left on the shop computer.

## 1. Questions

| We asked | The client answered | What it changed |
|---|---|---|
| Can you plug your own disk into the shop computers, and do the owners let you? Have you seen viruses on them? | <answer> | The whole design depends on a yes. Viruses decide how strict the backups must be. |
| If the disk were lost or broke tomorrow, what would you be most afraid to lose, and how many days of work could you afford to redo? | <answer> | Decides how often we back up: every visit, or at home once a week. |
| Do the shop owners want a copy of their own books (Excel), or do you only tell them the numbers? | <answer> | Yes: an Excel export per shop. No: exports stay on his disk. |

**Assumptions:**

- Every shop has one computer (Windows, macOS or Ubuntu) with a browser, and he may plug in a USB disk.
- Shops send nothing. He types the total of each receipt from the shop's paper book.
- He has a laptop at home.

**Decided by us:**

- The database on the disk is the only source of truth. Excel is a report made from it on demand, never edited and fed back.
- A mistake is fixed by a reversing entry. Nothing is deleted.

## 2. Diagram

```mermaid
flowchart LR
    A["Accountant"]
    P["Shop's paper book"]

    subgraph SHOP["Shop computer: Windows / macOS / Ubuntu"]
        BR["Browser<br/>http://127.0.0.1:8080"]
        subgraph DISK["Accountant's external SSD, exFAT"]
            ST["Start file<br/>.bat / .command / .sh"]
            APP["Program: one file per system<br/>local web server + screens"]
            DB[("SQLite database<br/>all 25 shops, 5 years")]
            SN["Snapshots folder"]
            XL["Exports folder<br/>Excel files"]
        end
    end

    subgraph HOME["Accountant's home"]
        LT["Home laptop"]
        D2["Second SSD"]
        GD["Google Drive"]
    end

    A -->|"reads entries from"| P
    A -->|"double-clicks"| ST
    ST -->|"starts, listens on 127.0.0.1 only"| APP
    BR -->|"HTTP on localhost, no internet"| APP
    APP -->|"reads and writes"| DB
    APP -->|"copies on close"| SN
    APP -->|"generates on demand"| XL
    DB -->|"backup command, USB, at home"| LT
    DB -->|"backup command, USB, weekly"| D2
    LT -->|"encrypted upload, when online"| GD
```

**A visit:**

1. He plugs in the disk and double-clicks the start file, and the browser opens.
2. He enters his password and picks the shop.
3. He types the entries: sale, purchase, payment in or payment out.
4. He sees who owes the shop and whom it owes, or any month of the last 5 years.
5. He clicks **Close**. The program saves, writes a snapshot and stops, and the disk is safe to remove.

**What it gives him:**

- Month end for all 25 shops in one click, instead of two days by hand.
- The program is written in Go, so each system gets one file with no dependencies. SQLite and the Excel writer are built in.
- Size: 25 shops × 300 entries × 12 months × 5 years ≈ 450,000 entries, a few tens of MB. A new shop is a new row.

**Excel export:**

| Sheet | Columns |
|---|---|
| Entries | Date, Shop, Type, Customer or supplier, Amount (LYD), Receipt no., Note |
| Customer balances | Customer, Total sales, Total paid in, Balance |
| Supplier balances | Supplier, Total purchases, Total paid out, Balance |
| Month summary | Shop, Receivables, Payables, Entries |

## 3. Parts and cost

| Part | Runs on, and why | Build (LYD) | Per month (LYD) | Price source |
|---|---|---:|---:|---|
| Shop computers | Their own browser. Nothing is installed. | 0 | 0 | Already owned |
| Home laptop | Holds a backup copy. | 0 | 0 | Already owned |
| External SSD × 2 | One he carries, one at home. SSD survives being dropped. exFAT works on Windows, macOS and Ubuntu. | <price> | 0 | <shop name or link> |
| Google Drive | Off-site encrypted backup. Free up to 15 GB, no bank card needed. | 0 | 0 | [Google One](https://one.google.com/about/plans) |
| Go, SQLite | Free, open-source tools. | 0 | 0 | [go.dev](https://go.dev/), [sqlite.org](https://www.sqlite.org/) |
| **Total** | | **<price>** | **0** | |

**Against the client's range:** inside. Setup is two disks, far under 500–1,500 LYD. Monthly cost is 0, against a cap of 100. Development is quoted separately.

**Risks and what we do:**

| Risk | What we do |
|---|---|
| Disk lost or stolen | Program password, encrypted backups, and a second SSD at home: at most one week lost. |
| Pulled out while saving (exFAT has no journal) | A **Close** button and a snapshot after every visit. |
| Viruses on shop computers | The program runs only its own files. Damaged disk → restore from home. |
| macOS blocks unsigned programs | A one-time "Allow" on each of the 4 Macs, or an Apple Developer signature (about $99 a year). |
| Ubuntu may not run programs from a USB disk | `start-linux.sh` copies the program to a temporary folder and runs it there. |

## 4. What our agent got wrong

Our agent's first design was a web app on a cloud server (Contabo VPS), with a portable 4G router so he would always have internet. It cost about 77 LYD a month and needed an international bank card to pay Contabo. It also stopped working whenever the connection dropped. We changed it to a program that runs from his own disk at `localhost`: no internet, no card, and 0 LYD a month.

The agent also told us the Contabo plan was too big for our data. We checked the pricing page: it was already the smallest Cloud VPS plan.

## 5. The other quote

<team name / PR>: <its worst flaw>, and what it would cost the client: <LYD or days of work>.

## Twist

<what breaks, and the fix>
