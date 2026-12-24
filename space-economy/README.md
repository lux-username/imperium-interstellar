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
| Read one history as a chronicle, with a table of the empires every 25 years | `node tools/chron.js marches 2 300` (scenario, seed, years) |

No build step and no dependencies. The page loads the same plain modules the tests run.

## Where things are

| Path | What it holds |
|---|---|
| `sim/data.js` | **Every number of the model.** Goods, lines of work, needs, rates. Nothing in it is a price. |
| `sim/map.js` | The dice-rolled worlds and what each planet can yield at most. |
| `sim/econ.js` | One world's economy for one fortnight: plans, work, bids, the market, production, births and deaths. |
| `sim/trade.js` | Each empire's merchant marine: legs between worlds, cargo, fuel, port hands, tolls, new ships, passage for migrants. |
| `sim/state.js` | Empires: their chests, ports and shipyards, colony expeditions, navies, wars, risings, abandonment, and fortune (plague, blight, strikes, booms, catastrophes). |
| `sim/galaxy.js` | Starting scenarios, the order of a fortnight, and the yearly record the page plays back. |
| `ui/app.js`, `index.html` | The chronicle page. It reads only the yearly record. |
| `tests/check.js` | The checks. |
| `tools/` | Diagnostics used while building: per-world traces, colony outcomes by kind of world (`fates.js`), money-drift and bad-number hunters. |

## The rules, in plain words

- **Money.** A fixed stock of credits. Every payment moves money from one holder to another; nothing mints or burns it. The tests check this to fifteen decimal places.
- **Markets.** Each good on each world is sold once a fortnight, in one auction. Sellers name the least they will take: a maker or a port, what the goods or the handling cost it; a merchant, what the next load would cost landed, marked down a tenth a fortnight while it stands unsold, but never below what the good has usually fetched on that world. A merchant marine keeps each line it runs at a size that follows the margin: a line that loses is cut by up to three tenths a fortnight, and one that pays is enlarged by up to three tenths of itself or of the gap to what the money seen spent at the far end would buy at cost, whichever is more. It orders that much less half of what it still has standing unsold at the far end: a full warehouse puts off an order, it does not end the line. Buyers put money down, and a firm buying materials or machines also names the most they are worth to it and drops out above that. The price is where the money of the buyers still willing just buys what the sellers still willing part with. Unsold goods stay in the warehouse. There are no floors, ceilings, quotas or reference prices. A maker puts a quarter of its warehouse on sale each fortnight (an invented number), and more in proportion as the price stands above the usual, so stocks soften a shortage before the price runs away.
- **Work.** Every line of work posts a wage. Unfilled places push it up: each fortnight a line closes up to a tenth of the gap between its wage and what a hand earns it, the whole tenth when every place stands empty, so the work that is worth most bids most; idle hands push it down. A line that wants hands posts no less than the going wage of its world, if it can earn it. What a hand earns is reckoned at the lower of what the good usually fetches and what it fetches now, so pay does not chase a price that has already fallen. A works that earns well over its wage is manned past its places, by extra shifts: a hand on an extra shift makes half what a regular hand makes, and there is room for as many again (both invented numbers). So a works that is coining money wants hands, and wages follow the money instead of waiting for new plant. Where there is free farmland, people without a wage live as peasants on their own plots, so a wage has to beat a plot; where there is none they are unemployed. Each fortnight three in a hundred of a line's hands look at the places posted elsewhere, more of them the bigger the rise on offer, and the best-paying places fill first. The same limit holds for the unemployed and for peasants: three in a hundred can train into a new job in a fortnight, however many places are posted.
- **Building.** Owners enlarge a line only when it has actually been paying more than they ask, and pay no more for a workplace's machines and heavy goods than the workplace will earn back. A firm reckons the materials in its store at what it paid for them. A works with materials in store offers the going price for more; one that cannot run its next fortnight offers more, up to nine tenths of what the material is worth to it, and where nothing is on sale the price talked of is what such works were offering. Plant money that finds no plant worth its price goes back to the owners.
- **People.** Families grow when comforts are met, die when needs are not, and some leave when life is poor, if a ship has room.
- **Who rules.** There are two kinds of government. A **world government** owns the ground: it taxes what its world's firms pay out and spends it at home, and does nothing else. An **empire** owns the stars: the ports, the shipyards, the merchant ships and the warships of every world under it. Worlds rule themselves; all their trade goes through the empire.
- **The empire's chest.** An empire lays no tax on the ground. Its chest is filled by the toll on every cargo landed at its ports (3% of the cargo's value from its own ships, double from foreign ones), by what its merchant marine clears, and by what its ports and shipyards clear. Each fortnight it spends a tenth of the chest: on expeditions, on more merchant ships while they pay, and on warships; what is left goes to the court of its capital world, which spends it there. So the money comes back into circulation at the capital.
- **Trade.** One merchant marine per empire, crewed at the capital, jumps of up to three parsecs. It runs a line between every two of its ports within three jumps of each other, by way of the ports between, where the ships refuel, and to foreign ports in reach unless the two empires are at war. Each jump takes a fortnight: a cargo, a migrant or a colony expedition is that long on the way. The marine still trades for profit: it buys where goods are cheap, carries them, and sells where they are dear, as long as the difference pays for crew, fuel, port hands, the toll and the ships themselves. It pays no more for a new ship than a ship is worth by what its ships have earned or, with nearly all its ships at work, by the margins on offer, and it orders only at its own empire's yards. Ships lying idle are not replaced. What it does not need goes to the chest.
- **Merchant ships are whole ships** of 100,000 tons, and a ship works one run at a time. Each fortnight the marine hands its ships out to the runs where a ship earns most, until it has no more ships; the runs left over wait. Every full shipload waiting on a run wants a ship. A run too thin to fill a ship every fortnight is called at when a shipload has collected, or sooner if what is waiting clears the ship's cost for the fortnight (her keep, her crew, her fuel); cargo waits up to half a year, and after that the line withers. A ship goes only where there is fuel for her in the run's tanks. A marine short of ships cannot keep lines bigger than its ships carry, so the trade of an empire is limited by the number of its ships, and a new ship is a whole ship ordered and paid for at the yard: tonnage on the slips carries nothing until the ship is finished. Ships wear out one at a time.
- **Freight is reckoned for the round trip.** A ship goes out and comes back. Where more cargo goes one way than the other, a ton the heavy way is charged up to the whole voyage and a ton the light way next to nothing: goods a colony sends home travel almost free in ships that would come back empty.
- **Shipyards** are the empire's own works and sell nothing at market. The merchant marine and the navy pay for ships ahead; the money lies in the yard's order book. The yard draws on it for wages, materials and slips, takes on as many hands as the orders pay for, offers more than the going wage when it cannot fill its places, and builds more slips when the orders want more than it has. It makes no profit: a ship costs what she cost to build. The ships come off the slips to whoever ordered them, in proportion to what each has lately paid in. The yard still competes for hands and for steel in the ordinary markets, so ships are dearer when those are. The marine orders no ship that would cost more to build than a ship is worth to it by what its ships earn.
- **Ports** are the empire's own works too. A port charges every ship that calls what the handling costs it, and no more. A line takes the port's hands only where that is less than working the cargo with the ship's own boats would cost; where the hands are too few, every ship gets the same share and its boats do the rest. The port takes on hands for the tonnage that wants handling, and the chest finds its working money and enlarges it when more cargo wants handling than it can work. (Both are an exception Lukas made to the rule against owning plant on another world.)
- **A ship is reckoned at what she cost or at what a yard would build her for now, whichever is less.** Before this, a fleet bought dear charged its lines for the money sunk in it, every line then showed a loss, and the whole fleet was laid up for decades.
- **Colonies.** The empire, not the world, plants colonies. Where one of its worlds has unemployed people to spare (twice the smallest expedition), it buys the outfit in that world's market, takes its own merchant ships for the voyage, and pays the marine what those ships cost. Every line goes out with half a year of its wages and of its materials. The waterworks is sized to what the settlers will drink, and no world is settled without the water for the smallest settlement. The expedition is no bigger than the ships can carry or than the market for its staple can take. An expedition that cannot sail within fifteen years is given up. The chest pays a fifth of a ship's cost on the colony run for 50 years, which with whatever the colony's own trade clears brings a ship there every few fortnights whether the cargo pays or not. Because the whole merchant fleet stands behind every expedition, a young colony can be the staging post for the next one.
- **What an empire is about.** Once a year an empire reads its situation and is in one of three moods. *Threatened*: it is at war, or a neighbour within reach has nearly the fleet to blockade it. A blockade takes half again the defender's strength, so an empire feels safe with four fifths of its strongest neighbour's battle fleet (one capital ship at the least); short of that it arms. *Growing*: it is not threatened and there is still something to grow into at home: more of its merchant ships are at work than five years ago, or it is planting colonies. It keeps the navy that makes it safe and no more. *Hungry*: it is not threatened and for five years nothing has grown. It picks the neighbour that offers most worlds for the fleet it would take to beat, builds a fleet to blockade it, and when it has that fleet (half again the defender's strength, and corvettes to close a port) it goes to war, as likely as not in any one year. An attacker that takes nothing leaves that neighbour alone for sixty years after the truce. The mood also decides whose ships the yards build first: warships when threatened, hungry or at war, merchant ships when growing; the favoured side has three quarters of the yards' work while both have orders in. Everything else the chest does follows as before: merchant ships while they pay, colonies while there are people to send and worlds to plant, the ports what their traffic wants, and the rest to the court of the capital.
- **Navies and war.** A navy is a few capital ships, each with a name, and some corvettes. A capital ship takes as much yard work as 1.2 billion tons of merchant ship, a corvette a tenth of that. In battle a capital ship is a match for twenty corvettes, twice what she cost, so battle fleets are built of capital ships. Corvettes are the navy's stations: they close ports in a blockade, and they are what keeps an empire's own worlds from seizing the ships that lie in their ports. An empire starts with one capital ship and four corvettes; an old and rich one with rivals has about two to six capital ships and five to twenty corvettes. The navy's money, after arms and crews, goes into the yard's order book. It builds corvettes until it has the stations it wants, then capital ships; a ship is commissioned whole when the work in her is done, and broken up after forty years. An empire mans only the ships its navy money can pay crews for, corvettes first; the rest are laid up and do not fight. Short of the fleet it wants (below), counting the ships it has on order, an empire shifts spending to the navy, up to a quarter of its spending in peace; with a quarter more than it wants, away. In war it spends half. Empires are either neutral or at war. While it lasts the fleets meet every fortnight, and each side loses ships in proportion to the other's strength, one ship at a time; the peace names the capital ships lost and counts the corvettes. Ports are taken one at a time by blockade: it takes four corvettes to close a port properly, fewer bite more slowly, and a blockaded world yields when its people have lost enough of their living, so a world that needs nothing from the stars never yields. A taken world keeps its own government and changes whose ships call. If a capital falls, the court moves to the largest world left; an empire ends when it has none.
- **Risings.** A world declares itself free only when it can expect to get away with it: when the merchant ships lying in its ports, half of them armed, would be a match for the corvettes the empire can put off it (it takes as much armed merchant tonnage as the yard work in a corvette to match one; the battle fleet cannot be in every port; half the corvettes count, while there is a war on). The armed merchantmen become the rebels' corvettes, or when the world buys so little from the stars that a blockade would cost it nothing. Its daughter worlds go with it and it keeps those ships. The empire sails to take it back unless it is the weaker or already at war.
- **Fortune.** Plague, failed harvests, catastrophes, generations of large families, and new strikes of ore. A plague kills between a tenth and six tenths of a world over one to three years (a fifth on average); a catastrophe wrecks between a tenth and half of its works and kills half that share of its people within the year. These strengths are invented, set beside the great plagues of history, which took a quarter to a half.
- **Scenarios** change only where things start: which home worlds, how crowded, how many merchant ships (20 to 60), one capital ship and four corvettes, half of the home government's money in the empire's chest, and one young colony of 200 thousand beside each home world. The rules are the same in all five.

## Numbers

Every number lives in `sim/data.js` with a one-line comment, and nowhere else. Two more sit with the scenarios in `sim/galaxy.js`: credits per head at the start (2000) and tons of farm produce a person takes a year when counting what land feeds (0.5).

Numbers Lukas set or accepted: home worlds start up to 1.5 times as crowded as their land feeds; a size 8, water 7 garden feeds about 10 billion; the colony ship subsidy lasts 50 years; foreign ships pay double the toll; a merchant ship is 100,000 tons. **Every other number in `data.js` is invented** and open to challenge.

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

## How the histories come out

Thirty 300-year histories (five scenarios, six seeds), on the present build. All thirty stay sound: no broken number, money conserved to twelve decimal places or better, no overdraft. With whole ships, cargo runs at a third to a half of what the build before carried as loose tonnage (a tenth of a billion to twenty-two billion tons a year in a history, where it was three to forty-six), fewer colonies pass a million people, and more are abandoned: a thin run now waits for a ship.

| Scenario | Worlds settled at year 300 | Over a million people | Cargo, bn tons a year | Empires at the end | Colonies planted | Abandoned | Wars | Ports taken | Risings | Capital ships commissioned |
|---|---|---|---|---|---|---|---|---|---|---|
| The crowded throne | 58 | 17 | 2.3 | 5.5 | 426 | 87 | 8 | 9 | 27 | 77 |
| Three crowns | 70 | 42 | 9.3 | 9.2 | 405 | 18 | 32 | 55 | 37 | 246 |
| Twin worlds | 60 | 28 | 6.0 | 5.7 | 404 | 65 | 19 | 22 | 30 | 99 |
| Rim and hub | 61 | 26 | 4.0 | 9.0 | 396 | 52 | 22 | 44 | 44 | 167 |
| The marches | 67 | 32 | 7.4 | 9.3 | 422 | 45 | 20 | 50 | 45 | 180 |

The first four columns are averages for one history; the rest are totals over six histories. The quadrant has about 78 worlds.

What a history typically reads like: a century of colonisation, in which nearly every world worth having is planted and the empire's merchant fleet grows from a few dozen ships to thousands; then politics. Rival empires take each other's ports a few at a time and make peace. Large provinces rise, taking their daughter worlds with them; some are put down within a few years and some are not. By year 300 there are usually two or three great empires and a handful of free worlds or small leagues that trade little and live off their own ground.

## What is known to be weak

- **The toll is a fixed 3%, the same for every empire.** Letting each empire move its own toll year by year toward whatever brought in more was tried and failed: tolls crept up to 70 to 90%, trade stopped, and the empire could not find its way back down. A treasury that understood its own trade would not do that, so the rule was taken out rather than patched. The toll is now a starting number, not a decision anyone makes.
- **Battles are still dice and arithmetic.** Wars now start because an empire is hungry and has the fleet, but who wins is strength, readiness and attrition. There are no treaties and no alliances, and an empire reads only its neighbours' fleets in commission, not what they have on the slips or what mood they are in.
- **Two equal neighbours can stay hungry at each other for a century,** both spending the peace limit on fleets neither can make big enough: a cold war. It reads plausibly, but it is long.
- **Growth is read only from merchant ships at work and colonies planted.** An empire whose trade grows in value with the same ships counts as not growing. Port building is not a choice the empire makes: ports take on hands as traffic asks.
- **Small breakaway states are threatened nearly all their lives** and can rarely afford a capital ship.
- **Empires fragment a good deal:** about six risings a history, and on average seven flags at the end where one to three began, most of them single worlds. A free world with almost no ships cannot be blockaded into yielding if it feeds itself, so small self-sufficient worlds, once out, tend to stay out. Whether that is too many is a judgement not yet made.
- **A rebel world keeps a share of the merchant marine's money** as well as its ships, in proportion to the ships in its ports. With few ships to spend it on, that money passes to the rebel court and is spent at home: a windfall for a few decades.
- **Merchant ships are counted, not followed.** A fleet is so many ships of one size; no ship has a name or a place. A ship is given to a run for a fortnight at a time and is free anywhere in the empire the next, so there is no cost to moving ships about, and a long run ties a ship up through its smaller cargo per fortnight and not through her absence. At 100,000 tons a ship, home worlds start with 20 to 60 ships and a mature empire has ten to thirty thousand. If that is more ships than you meant, the size of a ship is one number.
- **Idle ships cost only their crews.** A marine that has overbuilt in a boom keeps its ships until they wear out; a quarter to a half of a big fleet can lie idle for decades.
- **The crews of a whole merchant fleet are hired at the capital.**
- **One merchant marine per empire has no competitor inside the empire.** It still only carries what pays, but nothing stops it sitting on a profitable line.
- **World governments want nothing.** They tax and spend at home. Nothing they do affects whether their world stays loyal.
- Every home world fills up until families stop growing, which the rules put at seven tenths of ordinary comforts met (an invented number). After 300 years most home worlds hold 22 to 27 billion. Wages and prices both fall to a fraction of where they began, because the money stock is fixed while the people multiply.
- Deaths are faster than the number Lukas gave: a world with no food or air at all empties in about a year, against his "one in ten per five years at most". Left as it is because airless people living for decades without air would be unbelievable; his to overrule.
- **Not measured again on this build:** how hard a colony's first ten years are, how much prices move from one fortnight to the next, how full the merchant fleets run, and what share of income owners take. The figures for the build before empires (colonies in real want about a seventh of their second year; food moving 1% a fortnight on home worlds and a sixth at colonies; fleets eight to nine tenths full) may no longer hold.

### Invented numbers that came in with empires

| Number | Value |
|---|---|
| Toll on cargo landed | 3% (foreign ships double: Lukas) |
| How freight is shared between the two directions of a run | by the square of the tonnage each way, never less than a tenth nor more than twice the even share |
| How long cargo waits for a ship before the business is lost | half a year; the line then shrinks a tenth a fortnight |
| How fast a marine short of ships cuts back the lines it cannot carry | by up to a fifth a fortnight |
| Share of a ship's cost the chest pays on a colony run | a fifth (20,000 tons' worth, as before ships were whole) |
| Fuel kept on a run with paying cargo waiting and no ship yet given | a little over one ship's worth |
| Share of the home government's money that starts in the empire's chest | half |
| Warships an empire starts with | one capital ship and four corvettes |
| Yard work in a capital ship | as much as 1.2 billion tons of merchant ship (think of a four-million-ton ship, each ton taking 300 times the work of a ton of freighter; a real aircraft carrier costs about 300 times a bulk carrier, ton for ton) |
| A corvette | a tenth of a capital ship in yard work, crew and stores |
| A capital ship in battle | a match for twenty corvettes |
| Corvettes it takes to close a port | four |
| Hands aboard a capital ship and in her train | 200 thousand |
| Arms and stores a capital ship uses | 200 thousand tons a year in peace, ten times that fighting |
| Share of spending on the navy | starts at a tenth; moves a fifth a year; never over a quarter in peace; a half in war; can fall to nothing |
| Battle fleet that makes an empire feel safe | four fifths of its strongest neighbour's, one capital ship at the least |
| Battle fleet a hungry empire builds | 1.6 times its chosen neighbour's, counting that neighbour's corvettes on station |
| Years without growth before an empire turns hungry | five; growth is a twentieth more merchant ships at work than five years before, or a colony planted or fitting out |
| Chance a year that a hungry empire with the fleet goes to war | a half |
| How long a failed attacker leaves that neighbour alone | sixty years after the truce |
| Share of the yards' work for the side the mood favours | three quarters |
| What an empire fears from its own worlds | a quarter of its merchant tonnage (half in port, half of those armed), counted in corvettes |
| An attacker must be stronger by | half again |
| A blockaded world that has lost half its living yields within about | a year |
| A world can ignore a blockade if it buys from the stars less than | a twentieth of its wage bill |
| A navy away at a war counts against a rising at | half |
| Unemployed a world needs before an expedition is fitted out there | twice the smallest expedition |
| Share of spending an empire will put into merchant ships in a fortnight | three tenths at most |

### Rules that are judgement calls rather than markets

| Rule | Why it is there |
|---|---|
| Sellers' reserve prices (cost for makers, landed cost for merchants) | Nobody sells for less than it cost while they can wait |
| Unsold landed cargo marked down 10% a fortnight, but never below what the good has usually fetched on that world; goods with no reserve and no bid talked down 3% a fortnight | Sellers who find no buyer ask less next time |
| A settlement of fewer than 20 people, more than a year old, is struck off and its money goes to its empire's chest | Bookkeeping: below that it is not an economy |
| An empire weighs a site where a settlement died at a quarter | Empires remember |
| Colony expeditions sized to a quarter of the mother's yearly market for the staple | No empire digs more than it can sell |
| A merchant marine bids no more to have a ton handled in port than its own boats would cost it instead (worked by its own boats a ship turns round three tenths of a cargo, so the limit is two and a third times the cost of carrying the ton), and no more for fuel than the rest of the run costs | A buyer's own limit, now reckoned from the alternative rather than guessed. Every bidder for port hands still has much the same limit, so a crowded port shares its hands out evenly instead of to the cargo that would pay most. Tried three times with each run or each cargo bidding what it can bear: more colonies founded, three times as many abandoned, colony food prices moving twice as much a fortnight |
| A works whose goods on offer reach three times what sells stops taking hands | Makers do not pile up stock without end; the threshold is a guess |
| A works buys no materials while they cost more than its product is talked at | Nobody buys stuff to make a loss; but the product's talked price is often the works' own asking |
| Owners enlarge a paying line by at most a fifth of its plant or of its market a year; a merchant marine lays out at most half its purse on cargo in a fortnight | Building takes time and nobody stakes everything; both sizes are guesses |
