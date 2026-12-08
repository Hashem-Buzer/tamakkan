# Architecture studio: an accounting program

**The client says:** "I am an accountant in Misrata. I keep the books for 25 shops: sales, purchases, what customers owe them, what they owe suppliers. I visit each shop once or twice a week and work on the computer the shop has. Today it is Excel files and it is a mess. I want a real accounting program that goes with me wherever I work. Only I use it. It must work on any of their computers, whatever system they run. I don't need it on my phone."

| | |
|---|---|
| Environment | Shop computers: 19 run Windows 10 or 11, 4 are Macs, 2 run Ubuntu Linux. The accountant also has a laptop at home |
| Users | One accountant |
| Shops | One program holds the books of all 25 shops. He picks a shop and works on it |
| How entries get in | He types every entry by hand, from the shop's paper receipts, during his visit. No shop has a cash register or system that sends anything |
| Data | About 25 shops, 40 to 300 entries each per month. Books are kept for 5 years |
| What the client expects to pay | About 500 to 1,500 LYD to set up (devices and services; development is quoted separately) and up to 100 LYD a month. Outside the range is fine if you show what it buys |

## A week of his work

"On Sunday I go to the grocery on Tripoli Street. The owner gives me a pile of receipts from the week, and I sit at the computer in the back room and enter them, one by one. Then I check who still owes the shop money. On Monday it is the pharmacy, then the phone shop, then the bakery. Every shop is a new computer, and I never know what I will find on it."

## What "keeping the books" means

Every money event in a shop is one **entry**. A shop's books are just its entries, in order.

| Kind of entry | Example | What changes |
|---|---|---|
| Sale | The grocery sells 120 LYD of goods to Ali, who pays later | Ali owes the grocery 120 |
| Payment in | Ali pays 50 | Ali now owes 70 |
| Purchase | The grocery buys 900 LYD of rice from a supplier, on credit | The grocery owes the supplier 900 |
| Payment out | The grocery pays the supplier 400 | The grocery now owes 500 |

The two numbers the accountant lives on:

- **What customers owe the shop** (accountants call it *receivables*).
- **What the shop owes its suppliers** (*payables*).

## Why Excel is a mess today

"Each shop has its own Excel file, sometimes two or three because I saved a copy and forgot which one is right. A formula breaks and a balance is wrong for months before I see it. To know what Ali owes, I scroll through a year of rows. At the end of the month I spend two full days adding up 25 shops by hand."

## What he wants the program to do

1. Pick a shop.
2. Enter a sale, purchase, payment in or payment out in a few seconds.
3. See, for that shop, who owes it and whom it owes, right now.
4. See any month of any shop, for the last 5 years.

## What he does not want

"Keep it to the books. The shops have their own ways for the rest."

| Not in this program | Why |
|---|---|
| Inventory: stock counts, what is on the shelf | The shop owners count their own stock |
| Invoices with items and prices per line | He enters the total of each receipt, not what was in it |
| Payroll, salaries, staff | Not his job for these shops |
| Tax returns | He does them separately, once a year |
| Moving the old Excel files in | The program starts from the first month he uses it. The old files stay as they are |

## What you are designing

Not the screens. The **architecture**: what parts the program has, where each part runs, where the books are kept, how the program reaches each shop computer, and what it all costs. A design that works on paper but not in this accountant's real week is a wrong design, however modern it is.

## Your three questions

The client answers only what you ask, so spend your 3 questions on his real life, not on technology. A good question has an answer that would change your diagram. Examples from the 360 Space client you met on Day 8:

| Weak question | Why it is weak | Stronger question |
|---|---|---|
| "Do you want React or Vue?" | The client does not know, and it changes nothing they care about | "What happens at reception when two people want the same desk?" |
| "Do you want a login page?" | Clients say yes to anything that sounds safe | "Who should never see a subscriber's bookings?" |

Before you ask, write down what you are assuming. Each assumption you never checked is a risk in your design.

Your team is your row: 4 desks, 2 laptops, one Claude chat per laptop. You may ask the client 3 questions as a team. The client answers only what you ask.

## Prices

Choose and price everything yourself from the provider's public price page, and show where each price came from.

## Submit

A pull request with `day-10/architecture-studio/<your-usernames>/design.md`, using `template.md` in this folder.
