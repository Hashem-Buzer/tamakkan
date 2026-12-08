# An accounting program: Team A · daniaelsalmi-blip, israa-tareq, nardineElhasia, alaac0de

Five parts. Short answers. The diagram carries the design.

## 1. Questions

| We asked | The client answered | What it changed |
|---|---|---|
| When you sit at a shop computer, can you get online at all? | No. There is no internet at the shops. | No cloud, no server, no web app. The program and the books travel with him on a portable SSD and run fully offline. |
| If you lost everything you typed in one week, what would happen? | Changes must be backed up after every shop visit. | A nightly backup at home is not enough. "Finish & eject" copies the shop's books to a separate backup USB stick before he leaves each shop. |
| Who else uses the shop computers, and what would happen if one shop owner saw another shop's books? | Only he carries the SSD, so nobody else reaches another shop's books. Switching shops must ask for the password again. | No user accounts and no server login. One password, asked again on every shop switch. The books are encrypted on the drive, so a lost or copied drive is unreadable. |

## 2. Diagram

Every part and every link, labelled with how they connect.

```mermaid
%%{init: {"flowchart": {"wrappingWidth": 260, "nodeSpacing": 40, "rankSpacing": 55}, "themeVariables": {"fontSize": "15px", "fontFamily": "Segoe UI, Arial"}}}%%
flowchart TB
  subgraph SHOP["🏪 At each of the 25 shops · no internet"]
    ACC(["👤 Accountant"])
    SC["Shop computer<br/>19 Windows · 4 Mac · 2 Ubuntu<br/>nothing installed"]
  end

  subgraph CARRY["🎒 Carried by the accountant"]
    AD["USB-C ↔ USB-A adapter<br/>for older ports"]
    subgraph SSD["Main portable SSD · Samsung T7 500 GB · encrypted · exFAT"]
      APP["Accounting program<br/>one launcher per OS"]
      DB[("Books of 25 shops<br/>one encrypted file per shop")]
      SNAP[("Snapshots")]
    end
    BK[("Backup USB stick · 64 GB metal<br/>encrypted · dated copies<br/>kept apart from the SSD")]
  end

  subgraph HOME["🏠 At home"]
    HL["Home laptop<br/>month-end reports"]
  end

  subgraph REL["🔏 Before each release"]
    SIGN["Code signing<br/>Apple Developer Program · Mac<br/>Azure Artifact Signing · Windows"]
  end

  ACC -- "types receipt totals<br/>password on every shop switch" --> SC
  SC -- "USB port" --> AD
  AD -- "USB-C: runs the launcher for its OS" --> APP
  APP -- "reads / writes entries" --> DB
  DB -- "automatic snapshot<br/>when a shop is opened" --> SNAP
  APP == "USB: 'Finish & eject'<br/>copies the shop's file<br/>after every visit" ==> BK
  HL -- "USB: runs the program<br/>from the SSD" --> APP
  SIGN -. "signature added<br/>to the launchers" .-> APP

  classDef person fill:#FFF4D6,stroke:#C98A00,stroke-width:2px,color:#3D2B00
  classDef shop fill:#E8F1FF,stroke:#2F6FD6,stroke-width:1.5px,color:#0B2A5B
  classDef prog fill:#2F6FD6,stroke:#1B4A99,stroke-width:2px,color:#FFFFFF
  classDef data fill:#E6F6EC,stroke:#2E8B57,stroke-width:1.5px,color:#123D25
  classDef backup fill:#FDECEA,stroke:#C0392B,stroke-width:2px,color:#5A1A13
  classDef extra fill:#F3F3F3,stroke:#888888,stroke-width:1px,color:#222222

  class ACC person
  class SC,HL shop
  class APP prog
  class DB,SNAP data
  class BK backup
  class AD,SIGN extra

  style SHOP fill:#F7FAFF,stroke:#2F6FD6,stroke-dasharray:5 4
  style CARRY fill:#FFFDF5,stroke:#C98A00,stroke-width:2px
  style SSD fill:#EEF4FF,stroke:#1B4A99,stroke-width:2px
  style HOME fill:#F7FAFF,stroke:#2F6FD6,stroke-dasharray:5 4
  style REL fill:#FAFAFA,stroke:#888888,stroke-dasharray:5 4
```

![Architecture diagram](architecture.png)

- **One true copy:** the main SSD is the only place he types. The backup USB and the snapshots can only be restored, never edited.
- **The books are entries:** sale, payment in, purchase, payment out. Balances (who owes the shop, whom the shop owes) are calculated from the entries, never typed. Mistakes are fixed with a correcting entry and nothing is deleted.
- **Nothing stays on the shop computer:** the program installs nothing, needs no admin password, and keeps every working file on the SSD.
- **Size:** 25 shops × 300 entries × 12 months × 5 years = 450,000 entries at most, which is well under 1 GB. The smallest drives are big enough.

## 3. Parts and cost

<!-- Person B: fill prices from public price pages, convert to LYD at a cited rate. -->

| Part | Runs on, and why | Build (LYD) | Per month (LYD) | Price source |
|---|---|---|---|---|
| Main portable SSD | Holds the program and the books. An SSD survives being carried daily. exFAT works on Windows, Mac and Ubuntu. | 1,150 | 0 | [Samsung T7 500 GB, $99.99](https://www.samsung.com/us/computing/memory-storage/portable-solid-state-drives/portable-ssd-t7-usb-3-2-500gb--blue--mu-pc500h-am) |
| Backup USB stick | Takes a copy after every visit (client answer 2). Small and cheap; the data is under 1 GB. | 287 | 0 | [SanDisk Ultra Luxe 64 GB, all-metal, $24.95](https://www.adorama.com/sandisk-ultra-luxe-usb-3-1-flash-drive/p/idscz74064g) |
| Apple Developer Program | Signs the Mac launcher so the 4 Macs will open it | 0 | 95 | [Apple, $99/year](https://developer.apple.com/support/enrollment/) |
| Windows code-signing certificate | Required: Smart App Control on Windows 11 blocks unsigned apps that have no reputation, and allows no per-app exception (see Part 4). Covers the 19 Windows PCs. | 0 | 115 | [Azure Artifact Signing, Basic, $9.99/month](https://azure.microsoft.com/en-us/pricing/details/artifact-signing/) |
| USB-C ↔ USB-A adapter | Some shop computers only have older USB ports | 149 | 0 | [Anker USB-C adapter 2-pack, $12.99](https://www.target.com/p/anker-usb-c-adapter-2-pack-usb-c-to-usb-adapter/-/A-1010877581) |
| Program development | Quoted separately (per the brief) | — | — | — |
| **Total** | | **1,586** | **210** | [1 USD ≈ 11.5 LYD, parallel market, 8 Dec 2026](https://www.libyaakhbar.com/business-news/2934982.html) |

Against the client's range: **outside, and here's what it buys.**

| | Over by | What it buys |
|---|---|---|
| Build: 1,586 LYD | 86 LYD | A metal backup stick instead of plastic. It rides on his keys every day, and it holds his only copy of a week's work if the SSD is lost. A plastic stick (1,448 LYD total) would bring the build inside the range |
| Per month: 210 LYD | 110 LYD | **The program opening at 23 of his 25 shops.** Without signing, Smart App Control blocks it on the Windows 11 PCs and macOS blocks it on the 4 Macs. The only other way is asking each shop owner to switch off their computer's protection, which we will not do. Nothing else in the monthly cost: no server, no hosting, no cloud |

What the client gets back: today he spends **2 full days every month** adding up 25 shops by hand, and finds broken formulas months late. With the program, balances and month-end totals are instant, and every entry is safe twice (SSD + backup stick) after every visit. 110 LYD a month buys back those 2 days, so the extra pays for itself.

**Size check:** 25 shops × 300 entries × 12 months × 5 years = 450,000 entries at most, under 1 GB. The smallest SSD (500 GB) and a 64 GB stick are far more than enough, so there is no reason to pay for bigger drives.

**Does it fit his real week?**
- *Backup after each visit takes seconds:* one shop's file is a few MB at most (one shop's 5 years ≈ 18,000 entries). Copying it to a USB 3 stick takes about a second. "Finish & eject" does it for him, so he never has to remember.
- *Carrying 2 small devices is realistic:* the SSD (8.5 × 5.7 cm, 58 g) and the stick (4 × 1.5 cm) both fit on his keychain or in one small pouch with the adapter. He carries them apart, the SSD in his bag and the stick on his keys, so one loss never takes both.

## 4. What our agent got wrong

**The claim:** the agent said Windows SmartScreen was the risk on the shop PCs, and that a Windows code-signing certificate was *optional*.

**What we checked:**
- SmartScreen's warning depends on the "Mark of the Web", a hidden tag stored in an NTFS alternate data stream. exFAT and FAT32 drives cannot store it, so a launcher run from our exFAT drive would not trigger SmartScreen ([textslashplain.com](https://textslashplain.com/2016/04/04/downloads-and-the-mark-of-the-web/), [nhimg.org](https://nhimg.org/mark-of-the-web-guide)).
- The real blocker is **Smart App Control** on Windows 11. When Microsoft's cloud can't vouch for an app, it checks the signature and blocks unsigned apps. **There is no per-app exception**: the only fixes are signing the app or turning the protection off on the shop owner's PC ([Microsoft Support: Smart App Control FAQ](https://support.microsoft.com/en-us/topic/what-is-smart-app-control-285ea03d-fa88-4d56-882e-6698afdb7003)).

**What we changed:** the Windows code-signing certificate moved from *optional* to *required* in Part 3. We also test the launcher on Windows 10 and 11 with Defender on before go-live.

## 5. The other quote

Its worst flaw, and what it would cost the client:

<!-- Waiting for the other quote from the instructor. -->

## Twist

Added after the twist: what breaks, and the fix.
