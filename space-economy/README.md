# Space economy

A simulator of a believable classic space-trade economy in one quadrant (16 × 20 hexes, about a quarter of them holding a world). It shares this repository with Imperium Interstellar but is a separate project: nothing here imports from the game, and the game's session rituals (`STATUS.md`, journal, `/end-session`) do not cover it.

The world profiles are rolled with the book's dice. Everything underneath is rebuilt from markets, wages, money and ships.

## Run it

| To do this | Run this (from `space-economy/`) |
|---|---|
| Open the chronicle page | `npm start`, then open `http://localhost:8765` |
| Run the checks | `npm test` |
| Survey all scenarios over 300 years, three seeds | `npm run survey` |
| Watch one scenario in the terminal | `node tools/run.js crowns 1 200 20` (scenario, seed, years, print every N years) |

No build step and no dependencies. The page loads the same plain modules the tests run.

## Where things are

| Path | What it holds |
|---|---|
| `sim/data.js` | **Every number of the model.** Goods, lines of work, needs, rates. Nothing in it is a price. |
| `sim/map.js` | The dice-rolled worlds and what each planet can yield at most. |
| `sim/econ.js` | One world's economy for one fortnight: plans, work, bids, the market, production, births and deaths. |
| `sim/trade.js` | Merchant houses, legs between worlds, fuel, ports, hulls, passage for migrants. |
| `sim/state.js` | States: colony expeditions, tribute, navies, wars, abandonment, and fortune (plague, blight, strikes, booms, catastrophes). |
| `sim/galaxy.js` | Starting scenarios, the order of a fortnight, and the yearly record the page plays back. |
| `ui/app.js`, `index.html` | The chronicle page. It reads only the yearly record. |
| `tests/check.js` | The checks. |
| `tools/` | Diagnostics used while building: per-world traces, money-drift and bad-number hunters. |

## The rules, in plain words

- **Money.** A fixed stock of credits. Every payment moves money from one holder to another; nothing mints or burns it. The tests check this to fifteen decimal places.
- **Markets.** Each good on each world is sold once a fortnight. Buyers put money down. A maker will not sell below what the goods cost it to make; a merchant will not sell below what the next load would cost landed. The price is where the money put down just buys what sellers will part with. Unsold goods stay in the warehouse. There are no floors, ceilings, quotas or reference prices.
- **Work.** Every line of work posts a wage. Unfilled places push it up, as far as the work earns; idle hands push it down. Where there is free farmland, people without a wage live off a plot, so a wage has to beat a plot.
- **Building.** Owners enlarge a line only when it has actually been paying more than they ask, and pay for the machines and heavy goods at market.
- **People.** Families grow when comforts are met, die when needs are not, and some leave when life is poor, if a ship has room.
- **Trade.** One merchant house per settled world, single jumps of up to three parsecs. A house buys where goods are cheap, carries them, and sells where they are dear, as long as the difference pays for crew, fuel, port hands and the ships themselves. It pays no more for a new hull than its ships have shown a hull to be worth.
- **States.** A crowded home world buys a colony's outfit at market, charters hulls, and plants a settlement. It pays for a ship on the colony run for 50 years and takes half the colony's port and customs income for good. Capitals keep a navy; neighbours of similar strength sometimes go to war, with battles, blockades, conquest or a treaty and a truce.
- **Fortune.** Plague, failed harvests, catastrophes, generations of large families, and new strikes of ore.
- **Scenarios** change only where things start. The rules are the same in all four.

## Numbers

Every number lives in `sim/data.js` with a one-line comment, and nowhere else. Two more sit with the scenarios in `sim/galaxy.js`: credits per head at the start (2000) and tons of farm produce a person takes a year when counting what land feeds (0.5).

Numbers Lukas set or accepted: home worlds start up to 1.5 times as crowded as their land feeds; a size 8, water 7 garden feeds about 10 billion; the colony ship subsidy lasts 50 years; a colony sends half its port and customs take to its mother; foreign ships pay double duty at a colony. **Every other number in `data.js` is invented** and open to challenge.

## What is known to be weak

Many colonies fail and are abandoned (some histories stay quiet for centuries); port work flickers at small colonies; fleets and yards boom and bust; wars are tested only by running them, not by any check of who should win.
