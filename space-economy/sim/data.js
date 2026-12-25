// Every number of the model lives in this file. Nothing here is a price: prices come out of the markets.
// Units: goods in tons, people in persons, time in fortnights (one jump and one week in port), money in credits of a fixed stock.

export const TPY = 26;            // fortnights per year
export const DT = 1 / TPY;

// ---------- goods ----------
// cargo: can travel in a hold. Services and port handling are used where they are made. Hulls fly themselves.
export const GOODS = [
  { id: "FOOD", name: "Staple food", cargo: 1 },
  { id: "FIB", name: "Fibres and timber", cargo: 1 },
  { id: "SPI", name: "Spices and spirits", cargo: 1 },
  { id: "ORE", name: "Common ores", cargo: 1 },
  { id: "RAR", name: "Rare metals", cargo: 1 },
  { id: "RAD", name: "Radioactives", cargo: 1 },
  { id: "CRY", name: "Crystals and gems", cargo: 1 },
  { id: "PET", name: "Petrochemicals", cargo: 1 },
  { id: "WAT", name: "Water", cargo: 1 },
  { id: "HVY", name: "Metals and heavy goods", cargo: 1 },
  { id: "MAC", name: "Machinery and vehicles", cargo: 1 },
  { id: "ELE", name: "Electronics", cargo: 1 },
  { id: "BAS", name: "Basic manufactures", cargo: 1 },
  { id: "MED", name: "Medicine", cargo: 1 },
  { id: "LS", name: "Life-support supplies", cargo: 1 },
  { id: "ARM", name: "Arms", cargo: 1 },
  { id: "FUL", name: "Ship fuel", cargo: 1 },
  { id: "HUL", name: "Ship hulls", cargo: 0 },
  { id: "SVC", name: "Services", cargo: 0 },
  { id: "PRT", name: "Port handling", cargo: 0 },
];
export const G = GOODS.length;
export const gi = {}; GOODS.forEach((g, i) => (gi[g.id] = i));

// ---------- lines of work ----------
// prod: tons a worker makes in a year at full efficiency.  inp: tons of each input per ton made.
// kit: tons of machinery and heavy goods that make one workplace.  nat: the planetary limit the line draws on.
// scale: workers at which the line reaches full efficiency (below that, efficiency = (workers/scale)^SCALE_EXP).
export const SECT = [
  { id: "FARM", name: "Farms", out: "FOOD", prod: 60, inp: { PET: 0.03, MAC: 0.004 }, kit: [5, 100], nat: "land" },
  { id: "HYD", name: "Hydroponics", out: "FOOD", prod: 15, inp: { WAT: 10, MAC: 0.01, ELE: 0.002, PET: 0.02 }, kit: [20, 400], scale: 1e4 },
  { id: "FIBR", name: "Forestry and fibre", out: "FIB", prod: 30, inp: { MAC: 0.003 }, kit: [4, 60], nat: "fibre" },
  { id: "SPIC", name: "Spice and spirit estates", out: "SPI", prod: 4, inp: { BAS: 0.05 }, kit: [1, 30], nat: "spice" },
  { id: "MINE", name: "Ore mines", out: "ORE", prod: 4000, inp: { MAC: 0.0002, PET: 0.004 }, kit: [25, 150], nat: "ore" },
  { id: "RARE", name: "Rare-metal mines", out: "RAR", prod: 15, inp: { MAC: 0.02, PET: 0.2 }, kit: [25, 150], nat: "rare" },
  { id: "RADM", name: "Radioactives mines", out: "RAD", prod: 3, inp: { MAC: 0.1, PET: 0.5 }, kit: [25, 150], nat: "rad" },
  { id: "CRYM", name: "Crystal workings", out: "CRY", prod: 2, inp: { MAC: 0.1 }, kit: [10, 80], nat: "cry" },
  { id: "PETR", name: "Wells and refineries", out: "PET", prod: 800, inp: { MAC: 0.0008 }, kit: [20, 300], nat: "pet" },
  { id: "WATR", name: "Waterworks", out: "WAT", prod: 80000, inp: { MAC: 0.000004 }, kit: [8, 200], nat: "water" },
  { id: "HEAV", name: "Smelters and mills", out: "HVY", prod: 500, inp: { ORE: 1.8, PET: 0.08 }, kit: [50, 800], scale: 1e6 },
  { id: "MACH", name: "Machine works", out: "MAC", prod: 25, inp: { HVY: 1.1, ELE: 0.03, PET: 0.1 }, kit: [20, 300], scale: 1e6 },
  { id: "ELEC", name: "Electronics plants", out: "ELE", prod: 5, inp: { RAR: 0.05, CRY: 0.002, PET: 0.4, HVY: 0.2 }, kit: [25, 250], scale: 3e6 },
  { id: "BASM", name: "Workshops", out: "BAS", prod: 25, inp: { FIB: 0.3, PET: 0.3, HVY: 0.15 }, kit: [8, 150], scale: 1e5 },
  { id: "MEDI", name: "Pharmaceutical plants", out: "MED", prod: 1.5, inp: { PET: 1, ELE: 0.1, SPI: 0.3 }, kit: [12, 200], scale: 1e6 },
  { id: "LIFE", name: "Life-support works", out: "LS", prod: 20, inp: { MAC: 0.3, ELE: 0.05, PET: 0.4, RAD: 0.001 }, kit: [10, 150], scale: 1e4 },
  { id: "ARMS", name: "Arsenals", out: "ARM", prod: 8, inp: { HVY: 1, ELE: 0.1, MAC: 0.2, RAD: 0.002 }, kit: [20, 300], scale: 1e5 },
  { id: "FUEL", name: "Fuel plants", out: "FUL", prod: 2000, inp: { WAT: 9, MAC: 0.0002 }, kit: [15, 250], scale: 100 },
  { id: "YARD", name: "Shipyards", out: "HUL", prod: 20, inp: { HVY: 2, MAC: 0.8, ELE: 0.15, RAR: 0.03, RAD: 0.005 }, kit: [40, 900], scale: 1e5 },
  { id: "SERV", name: "Services", out: "SVC", prod: 1, inp: { BAS: 0.05, ELE: 0.003 }, kit: [2, 150] },
  { id: "PORT", name: "Port", out: "PRT", prod: 6000, inp: { MAC: 0.0002 }, kit: [15, 900], scale: 1e4 },
  { id: "CREW", name: "Ship crews", out: null, prod: 0, inp: {}, kit: [0, 0] },
];
export const NS = SECT.length;
// How big the worlds of this quadrant are beside the ones the rules were first written for: what a planet yields, and with it how many it feeds, how big its works grow
// and how much its empire can build, all shrink together. Ships do not shrink, so a smaller economy is one with fewer of them.
export const WORLD = 0.001;
SECT.forEach(s => { if (s.scale) s.scale = Math.max(1, s.scale * WORLD); });
// Share of worlds with a deposit of each of the scarce goods (of living worlds, for spice). (invented)
export const RICH = { rare: 0.1, rad: 0.07, cry: 0.07, spice: 0.15 };
export const SMALL = Math.max(1, 100 * WORLD);   // a works is never reckoned less efficient than one of this many hands
export const TRICKLE = 1e-3 * WORLD;              // tons a fortnight below which a trade line is dropped
// How many hands one works of a line employs where the line has no efficient size of its own: an industry on a world stands for as many like works as its hands make up,
// and it is the works next door that holds a price down. (invented)
const FIRM = { FARM: 10, FIBR: 10, SPIC: 10, SERV: 10, WATR: 100, MINE: 1000, RARE: 1000, RADM: 1000, CRYM: 1000, PETR: 1000 };
SECT.forEach(s => { s.firm = s.scale || FIRM[s.id] || 1; });
export const KEEP = 0.2;           // what a year in the warehouse costs a seller, as a share of the goods' worth, on top of the return its money could earn (invented)
export const LEARN = 0.2;          // how fast a seller's reckoning of what its goods will fetch follows what the market shows it
export const SALES_AVG = 1 / 26;   // a seller judges how fast its stock moves by its sales over about a year
export const si = {}; SECT.forEach((s, i) => (si[s.id] = i));
SECT.forEach(s => { s.o = s.out ? gi[s.out] : -1; s.ins = Object.entries(s.inp).map(([k, v]) => [gi[k], v]); });
export const SCALE_EXP = 0.15;
export const DEPREC = 0.05;        // share of workplaces worn out per year

// ---------- households ----------
export const PART = 0.5;           // workers per person
// tons (or service-years) per person per year
export const NEED = { FOOD: 0.4, WAT: 20, BAS: 0.05 };              // plus life support by atmosphere, below
export const LS_NEED = [0, 0.03, 0.3];                             // breathable, tainted or thin, hostile
export const COMFORT = { FOOD: 0.15, BAS: 0.4, ELE: 0.02, MED: 0.004, SVC: 0.08, HVY: 0.2, PET: 0.2 };
export const LUXURY = { SVC: 0.3, SPI: 0.14, CRY: 0.05, ELE: 0.15, BAS: 0.2, MED: 0.08, FOOD: 0.08 }; // shares of what is left
export const SPEND = 0.25;         // share of its money a household spends in a fortnight when not pressed
export const OWN_SHARE = 0.02;     // owners' households as a share of the first people of a world
export const SAVE = 0.3;           // share of owners' spending that goes into new plant when plant pays
export const RHO = 0.05;           // yearly return owners want before they build
export const SUBS_LAND = 4;        // a plot takes this many times the land a farm needs per ton
export const TAX = 0.02;           // income tax
export const DUTY = 0.03;          // the toll every empire takes on the value of cargo landed at its ports, unless the scenario gives it another
export const STATE_SPEND = 0.1;    // share of its treasury a state spends per fortnight

// ---------- people ----------
export const GROW_MAX = 0.02;      // yearly natural increase at full quality of life (none at one half)
export const LEAVE_NEED = 0.01;    // yearly share leaving when needs are wholly unmet (Lukas: 5% per five years)
export const LEAVE_COMF = 0.002;   // yearly share leaving when only comforts are wholly unmet
export const DIE_BASE = 0.02;      // yearly deaths scale: rate = DIE_BASE * s / (1 - s + DIE_BASE), s = unmet share of needs

// ---------- work ----------
export const QUIT = 0.03;          // share of people who can train into new work per fortnight: of a line's hands (times the rise on offer), of the unemployed and of the peasants
export const WAGE_STEP = 0.05;     // the most a works with hands changes its posted pay in a fortnight, up or down (Lukas: 5%, or maybe even 10%)
export const WAGE_ADJ = 0.1;       // how fast posted pay moves with unfilled places or idle hands
export const LAYOFF = 0.15;        // share of unwanted hands let go per fortnight
export const HIRE = 0.3;           // share of wanted places a line opens per fortnight
export const DEAR = 2;             // a household goes without a comfort or luxury rather than pay more than this many times what it usually costs there (invented)
export const EXPECT = 0.05;        // how fast the price a firm plans on follows the market
export const PANTRY = 0.2;         // how fast a household's want or plenty shows (it lives from its pantry meanwhile)
export const SHELF = 2;            // fortnights of its own sales a works likes to bring to market (invented)
export const STOCK_TICKS = 4;      // fortnights of materials a plant tries to hold
export const PLANT_SPREAD = 1;     // plants differ: half run when a hand brings in just the wage, all when it brings in (1 + this) times the wage
export const SHIFT = 0.5;          // what a hand on an extra shift makes, as a share of a regular hand
export const WORK_CAP = 2;         // fortnights of costs a firm keeps as working money

// ---------- ships and trade ----------
export const PAYLOAD = [0, 0.6, 0.45, 0.3];  // share of a hull left for cargo on a leg of 1, 2, 3 parsecs (the rest is drive and tankage)
export const REACH = 3;            // parsecs: the longest single jump a trader makes
export const JUMPS = 3;            // a marine runs lines between ports no further apart than this many jumps, refuelling at the ports between (its lines home to the capital run as far as its flag does)
export const YARD_LEAN = 4;        // how hard ship orders lean to the yard that builds cheaper: one a tenth dearer gets about a third fewer (invented)
export const FUEL_PER_JUMP = 0.1;  // of hull tons, per parsec jumped
export const CREW_PER_TON = 0.02;  // one hand per 50 tons
export const SHIP_LIFE = 40;       // years
export const FLOW_ADJ = 0.3;       // how fast merchants scale a cargo up or down with its margin, or close the gap to what the far market shows it would take
export const LIGHTER = 0.3;        // share of cargo a ship's own boats can work where no port hands are to be hired
export const BERTH = 0.5;          // hold tons per migrant
export const HOUSE_SEED = 0.002;   // share of the chest that will back a first ship where an empire has none

// ---------- states ----------
export const OUTFIT_WAIT = 20;     // years before an empire sends a second working party to the same world (invented)
export const SITE_SHY = 60;        // years before anyone plants again a world where a settlement died (invented)
export const COLONY_MIN = 200;    // smallest expedition
export const COLONY_MAX = 2000;  // largest expedition
export const COLONY_HOLD = 0.3;    // share of a crowded state's spending put by for the next expedition
export const SUBSIDY_YEARS = 50;   // the mother state pays for a ship on the colony run this long (Lukas)
export const SUBSIDY_HULL = 20000; // hull tons the subsidy pays for on the colony run: a ship is sent whenever it has paid for a voyage
export const SHIP = 2e4;           // tons in a merchant ship (Lukas). A ship is one ship: she sails one voyage at a time, on one run
export const FOREIGN_DUTY = 2;     // foreign ships pay this many times the toll (Lukas)
export const DEFENCE = 0.1;        // share of an empire's spending that goes to warships in peace to begin with; each then moves its own between a tenth of this and the war share
export const DEFENCE_WAR = 0.5;    // and in war
export const DEFENCE_PEACE = 0.25;  // the most it spends in an arms race while there is peace (invented)
export const WARSHIP = 3e6;         // yard work in a capital ship, in tons of merchant ship: thirty merchant ships (invented: a ten-thousand-ton ship, each ton of it taking 300 times the work of a ton of freighter)
export const WARSHIP_CREW = 5e2;    // hands aboard a capital ship and in her train (invented)
export const WARSHIP_ARMS = 5e2;    // tons of arms and stores a capital ship uses a year in peace (ten times that fighting) (invented)
export const CORVETTE = 10;         // corvettes to a capital ship, in yard work, crew and stores (invented)
export const LINE = 20;             // corvettes a capital ship is a match for in battle: twice what she cost, which is why battle fleets are built of capital ships (invented)
export const STATION = 4;           // corvettes it takes to close a port: with fewer a blockade bites more slowly, with none not at all (invented)
export const SHIP_NAMES = ["Resolute", "Vigilant", "Dauntless", "Implacable", "Steadfast", "Sovereign", "Tempest", "Meridian", "Constant", "Defiance", "Harbinger", "Radiant", "Unbowed", "Lodestar",
  "Tireless", "Ardent", "Bulwark", "Corona", "Daybreak", "Equinox", "Fearless", "Guardian", "Horizon", "Intrepid", "Justice", "Kestrel", "Leviathan", "Monarch", "Nightfall", "Oathkeeper", "Paragon",
  "Reckoning", "Sentinel", "Thunder", "Unity", "Valiant", "Warden", "Zenith", "Aurora", "Bastion", "Concordance", "Diligent", "Endurance", "Firebrand", "Gallant", "Herald", "Ironside", "Jubilant",
  "Longwatch", "Majestic", "Northwind", "Obdurate", "Perseverance", "Redoubt", "Solstice", "Triumph", "Undaunted", "Vanguard", "Wayfarer", "Zealous"];
export const HUNGER_YEARS = 5;     // years with nothing left to grow into at home before an empire looks to its neighbours' ports (invented)
export const HUNGER_WAR = 0.5;     // chance a year that a hungry empire with the fleet for it goes to war (invented: courts take time to decide)
export const YARD_FIRST = 0.75;    // share of a yard's work that goes to whoever the empire's mood favours, navy or merchant marine, while both have orders in (invented)
export const BATTLE_LOSS = 0.04;   // share of the enemy's fighting strength each side sinks per fortnight of battle
export const SIEGE_RATE = 2;         // a blockaded world that has lost half its living standard yields within about a year (invented)

// ---------- fortune ----------
export const EVENT_RATE = { plague: 1 / 250, blight: 1 / 150, strike: 1 / 300, boom: 1 / 200, quake: 1 / 400 };  // per settled world per year

export const BUILD = 0.2;          // owners enlarge a paying line by at most this share of its plant a year
export const BIRTH_COMF = 0.7;     // families stop growing when fewer than this share of their comforts are met
export const LAND_PULL = 0.5;      // how much free land for the taking counts with those choosing where to go, against a whole good life (1)
export const REVOLT = 0.3;          // yearly chance that a world as large as its capital, and able to get away with it, declares itself free; less in proportion as it is smaller
export const AUTARKY = 0.05;        // a world that buys less than this share of its wage bill from the stars has nothing to fear from a blockade (invented)
export const TRUCE_YEARS = 20;     // peace holds at least this long after a war
