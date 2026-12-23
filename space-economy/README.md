# Space economy

A simulator of a believable classic space-trade economy in one quadrant (16 × 20 hexes, about a quarter of them holding a world). It shares this repository with Imperium Interstellar but is a separate project: nothing here imports from the game, and the game's session rituals (`STATUS.md`, journal, `/end-session`) do not cover it.

The world profiles are rolled with the book's dice. Everything underneath is rebuilt from markets, wages, money and ships.

## Run it

| To do this | Run this (from `space-economy/`) |
|---|---|
| Open the chronicle page | `npm start`, then open `http://localhost:8765` |
| Run the checks | `npm test` |
| Survey all scenarios over 300 years, three seeds | `npm run survey` |
| How the home worlds fare | `node tools/homes.js 300 1,2` (years, seeds) |
| What became of each colony, by kind of world | `node tools/fates.js crowns 1 300` (scenario, seed, years) |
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
| `tools/` | Diagnostics used while building: per-world traces, colony outcomes by kind of world (`fates.js`), money-drift and bad-number hunters. |

## The rules, in plain words

- **Money.** A fixed stock of credits. Every payment moves money from one holder to another; nothing mints or burns it. The tests check this to fifteen decimal places.
- **Markets.** Each good on each world is sold once a fortnight, in one auction. Sellers name the least they will take: a maker or a port, what the goods or the handling cost it; a merchant, what the next load would cost landed, marked down a tenth a fortnight while it stands unsold, but never below what the good has usually fetched on that world. A house keeps each line it runs at a size that follows the margin: a line that loses is cut by up to three tenths a fortnight, and one that pays is enlarged by up to three tenths of itself or of the gap to what the money seen spent at the far end would buy at cost, whichever is more. It orders that much less half of what it still has standing unsold at the far end: a full warehouse puts off an order, it does not end the line. Buyers put money down, and a firm buying materials or machines also names the most they are worth to it and drops out above that. The price is where the money of the buyers still willing just buys what the sellers still willing part with. Unsold goods stay in the warehouse. There are no floors, ceilings, quotas or reference prices. A maker puts a quarter of its warehouse on sale each fortnight (an invented number), and more in proportion as the price stands above the usual, so stocks soften a shortage before the price runs away.
- **Work.** Every line of work posts a wage. Unfilled places push it up: each fortnight a line closes up to a tenth of the gap between its wage and what a hand earns it, the whole tenth when every place stands empty, so the work that is worth most bids most; idle hands push it down. A line that wants hands posts no less than the going wage of its world, if it can earn it. What a hand earns is reckoned at the lower of what the good usually fetches and what it fetches now, so pay does not chase a price that has already fallen. A works that earns well over its wage is manned past its places, by extra shifts: a hand on an extra shift makes half what a regular hand makes, and there is room for as many again (both invented numbers). So a works that is coining money wants hands, and wages follow the money instead of waiting for new plant. Where there is free farmland, people without a wage live off a plot, so a wage has to beat a plot. Each fortnight three in a hundred of a line's hands look at the places posted elsewhere, more of them the bigger the rise on offer, and the best-paying places fill first.
- **Building.** Owners enlarge a line only when it has actually been paying more than they ask, and pay no more for a workplace's machines and heavy goods than the workplace will earn back. A firm reckons the materials in its store at what it paid for them. A works with materials in store offers the going price for more; one that cannot run its next fortnight offers more, up to nine tenths of what the material is worth to it, and where nothing is on sale the price talked of is what such works were offering. Plant money that finds no plant worth its price goes back to the owners.
- **People.** Families grow when comforts are met, die when needs are not, and some leave when life is poor, if a ship has room.
- **Trade.** One merchant house per settled world, jumps of up to three parsecs. A house also runs lines up to three jumps out, by way of ports between where the ships refuel. Each jump takes a fortnight: a cargo, a migrant or a colony expedition is that long on the way, and a hull on a three-jump run carries a third as much in the year. (The three-jump limit is an invented number: houses look no further.) A house buys where goods are cheap, carries them, and sells where they are dear, as long as the difference pays for crew, fuel, port hands and the ships themselves. It pays no more for a new hull than a hull is worth by what its ships have earned or, with the holds full, by the margins on offer. Its ship fund is laid out over half a year, and the orders are spread over the yards it knows, leaning to the cheaper by usual price (a yard a tenth dearer gets about a third fewer; both invented numbers). Ships the state keeps on a colony run sail anyway, so they fill up with whatever pays.
- **States.** A crowded home world buys a colony's outfit at market, charters hulls, and plants a settlement. Every line goes out with half a year of its wages and of its materials. The waterworks is sized to what the settlers will drink, and no state settles a world without the water for the smallest settlement. The expedition is no bigger than the ships can carry or than the mother world's market for its staple can take (a quarter of what the mother buys in a year). The settlers land as the hands of the works they brought, with half a year's wages from the state; where air must be made, the works is sized for all of them and lands with two months of air in its tanks. An expedition that cannot sail within fifteen years is given up. It pays for a ship on the colony run for 50 years and takes half the colony's port and customs income for good. Capitals keep a navy; neighbours of similar strength sometimes go to war, with battles, blockades, conquest or a treaty and a truce. A state plants within a jump of home, or within a jump of a port already under its flag that its ships can reach. Any settled world with the money, the ships and the workless to spare may send an expedition; there is no size a world must reach first.
- **Fortune.** Plague, failed harvests, catastrophes, generations of large families, and new strikes of ore. A plague kills between a tenth and six tenths of a world over one to three years (a fifth on average); a catastrophe wrecks between a tenth and half of its works and kills half that share of its people within the year. These strengths are invented, set beside the great plagues of history, which took a quarter to a half.
- **Scenarios** change only where things start: which home worlds, how crowded, how many ships, and one young colony of 200 thousand beside each home world. The rules are the same in all five.

## Numbers

Every number lives in `sim/data.js` with a one-line comment, and nowhere else. Two more sit with the scenarios in `sim/galaxy.js`: credits per head at the start (2000) and tons of farm produce a person takes a year when counting what land feeds (0.5).

Numbers Lukas set or accepted: home worlds start up to 1.5 times as crowded as their land feeds; a size 8, water 7 garden feeds about 10 billion; the colony ship subsidy lasts 50 years; a colony sends half its port and customs take to its mother; foreign ships pay double duty at a colony. **Every other number in `data.js` is invented** and open to challenge.

### Output per worker, against the world we know

Tons a worker makes in a year. All ten lines were checked against published figures in December 2026. Where a source gives man-hours, barrels or vehicles, the conversion to tons a worker-year is ours (1,800 to 2,000 hours a year, 0.136 tons a barrel, a ton and a half a vehicle).

| Line of work | Here | Comparison | Checked |
|---|---|---|---|
| Smelters and mills | 500 | steelworks: about 200 to 900 tons of crude steel an employee (Australia 618 in 1995; Britain about 914 in 2007; China about 220 in 2015) | yes |
| Ore mines | 4,000 | open-pit iron ore about 2 tons a man-hour in the 1930s, some 4,000 a year; modern pits are well above that | yes |
| Shipyards | 20 | a new yard needs 100 to 150 man-hours a compensated gross ton, about 12 to 18 tons a worker-year; the best yards approach 10 man-hours, about 180 | yes |
| Port | 6,000 | seaports average about 62,000 to 65,000 tons an employee (UN port scorecard, 2015 to 2020). Ours is a tenth of that on purpose: the cargo is also lifted to and from orbit | yes |
| Farms | 60 | large American grain farms need about 2 hours of labour an acre and cereals yield about 8 tons a hectare there, some thousands of tons a worker-year; the world's cereal yield averages 3.4 tons a hectare and a smallholder works a hectare or two, a few tons. Ours sits between | yes |
| Hydroponics | 15 | Dutch greenhouse tomatoes reached 20 kg a man-hour by 1968, some 36 tons a worker-year; ours grows staple food, not tomatoes | yes |
| Wells and refineries | 800 | the largest national oil company produces about 146 barrels a day an employee, some 7,000 tons a year, the top of the range; ours is a ninth of that | yes |
| Waterworks | 80,000 | London's water company supplies 2.6 billion litres a day with about 9,000 staff: about 105,000 tons an employee | yes |
| Machine works | 25 | car makers turn out 7 to 15 vehicles an employee across a whole national industry, and 60 to 165 at a single assembly plant: roughly 10 to 250 tons | yes |
| Water a person uses | 20 a year | 50 litres a day (18 tons a year) is the basic-needs benchmark; rich countries use 115 to 340 litres a day (42 to 124 tons) | yes |

Rare metals, radioactives, crystals, spices, medicine and electronics are small-tonnage, high-labour goods by design (1.5 to 15 tons a worker), so that they are worth carrying between stars.

Sources for the checked lines: Reserve Bank of Australia conference paper on steel productivity (1995); an S&P Global note on Chinese steel employment (2016); United States Minerals Yearbooks of the 1930s; a maritime-strategy textbook chapter on shipyard productivity; the United Nations port performance scorecard newsletters for 2020 and 2021; an International Society for Horticultural Science article on Dutch greenhouse labour; European car-plant productivity surveys; national and European Environment Agency household water statistics; university farm-management labour standards and world cereal yield statistics; a national oil company's annual and sustainability reports for 2023; a water company's sustainability report.

## What is known to be weak

- About one colony in fifty fails and is abandoned (31 of 1,513 across thirty 300-year histories; it was 15 of 1,517 before people took as long on the way as cargo does, and the failures bunch in a few war-torn histories, so how much of the difference is luck is not known). A colony's hard year is its second, once the stores and money it landed with are spent: about a seventh of its fortnights then are spent in real want (living standard under a quarter), about 8% through year five, 4% by year ten. Airless colonies have it harder (nearly a fifth of the second year, a tenth through year six); worlds with air are down to 1% by year ten. It was over a third of all fortnights in the first ten years at the start. What is left is mostly air or food running short for a season, more often at the far end of a three-jump run.
- Every home world fills up until families stop growing, which the rules put at seven tenths of ordinary comforts met (an invented number). After 300 years home worlds hold 10 to 25 billion, meet about seven tenths of their comforts (measured again on the present build), and nobody is out of work. Owners still take the larger part: on the one home world measured, what is paid out to owners is 2.4 times the wage bill. Wages and prices both fall to a fraction of where they began, because the money stock is fixed while the people multiply.
- Prices are calm on home worlds (a typical fortnight moves food 1%, manufactures 2%, machinery 5%) and lively at colonies, where a typical fortnight moves food, manufactures and machinery by a sixth, and by a quarter on the smallest, because cargoes land in lumps. On the smallest colonies a price doubles or halves in about one fortnight in twenty.
- Trade moves 4 to 6% from one year to the next (it was 11 to 21%). Merchant fleets run eight to nine tenths full. Hull prices on home worlds were the jumpiest thing in the model (doubling or halving in one fortnight in five, because every house ordered at whichever yard was cheapest the fortnight before); with orders spread over yards it is one fortnight in eleven, and a typical fortnight moves a hull's price 18%. A plant fund is laid out over half a year (an invented number). The frontier stays open for about a century: roughly three colonies in four are planted in the first fifty years and most of the rest in the next fifty, out to three jumps from the home worlds; after that states find little left in reach worth the voyage. By year 300 about two thirds of the quadrant's worlds are settled (53 of 78 in a typical history), 36 of them over a million people.
- Deaths are faster than the number Lukas gave: a world with no food or air at all empties in about a year, against his "one in ten per five years at most". Left as it is because airless people living for decades without air would be unbelievable; his to overrule.
- Wars break out by chance, more often the more worlds two states hold within two jumps of each other and the stronger the attacker. A daughter world of fifty million or more may throw off the tribute and found a state of its own, the likelier the nearer it is to its mother's size; a conquered home world usually does so within a few years. Over 300 years 26 of thirty histories had at least one war and 27 a revolt: about eight wars a history in Three crowns and The marches, fewer than one in the others, where they follow a colony's revolt. Wars are tested only by running them, not by any check of who should win.

### Rules that are judgement calls rather than markets

| Rule | Why it is there |
|---|---|
| Sellers' reserve prices (cost for makers, landed cost for merchants) | Nobody sells for less than it cost while they can wait |
| Unsold landed cargo marked down 10% a fortnight, but never below what the good has usually fetched on that world; goods with no reserve and no bid talked down 3% a fortnight | Sellers who find no buyer ask less next time |
| A settlement of fewer than 20 people, more than a year old, is struck off and its money goes to the capital | Bookkeeping: below that it is not an economy |
| A state weighs a site where a settlement died at a quarter | States remember |
| Colony expeditions sized to a quarter of the mother's yearly market for the staple | No state digs more than it can sell |
| A merchant house bids no more to have a ton handled in port than its own boats would cost it instead (worked by its own boats a ship turns round three tenths of a cargo, so the limit is two and a third times the cost of carrying the ton), and no more for fuel than the rest of the run costs | A buyer's own limit, now reckoned from the alternative rather than guessed. Every bidder for port hands still has much the same limit, so a crowded port shares its hands out evenly instead of to the cargo that would pay most. Tried three times with each run or each cargo bidding what it can bear: more colonies founded, three times as many abandoned, colony food prices moving twice as much a fortnight |
| A works whose goods on offer reach three times what sells stops taking hands | Makers do not pile up stock without end; the threshold is a guess |
| A works buys no materials while they cost more than its product is talked at | Nobody buys stuff to make a loss; but the product's talked price is often the works' own asking |
| Owners enlarge a paying line by at most a fifth of its plant or of its market a year; a house lays out at most half its purse on cargo in a fortnight | Building takes time and nobody stakes everything; both sizes are guesses |
