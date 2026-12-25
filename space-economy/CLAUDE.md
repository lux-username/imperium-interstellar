# Space economy: how to judge it

Read this before judging any result, audit or survey of this simulator. (This project only shares a repository with the game; the game's CLAUDE.md rituals do not cover it.)

## Lukas's mantra

**Failure, death and hardship do not mean something has gone wrong with the model. The model failing to reflect what would actually happen means something has gone wrong.**

- A colony that fails, a famine, a war lost, a town that suffocates when its ship does not come: these are history. Report them as outcomes, not as bad news.
- The fault to look for is behaviour no real person, firm or state would show: settlers laid off the day they land, people dying beside a full store, a seller who will not sell, an empire repeating the same miscalculation a hundred times.
- The standard is that a history should read like an actual history. It is not to be made kinder, busier or more interesting.

## The test to apply to every finding

Before calling anything a problem, ask: **would this actually happen?**

1. If yes, however harsh, it is not a fault. Say so and move on.
2. If no, name the actor who is behaving unbelievably and what they would really do. That is the thing to fix.
3. If it cannot be told from what was measured, say that and measure it. Do not guess in either direction.

A known habit to resist: taking a high failure rate, a small colony or an unpleasant condition as evidence of a bug. Sort findings into "not a fault", "fails the test" and "cannot tell yet" before reporting them.

## Procedures, not patches (Lukas, the second mantra)

**Realistic behaviour comes from giving each actor the procedure a real one would use, not from rules that push it away from one mistake.**

- A patch says "when this bad thing happens, do that instead". A procedure says what the actor knows, what it wants, and how it decides; the right behaviour then falls out in cases nobody listed.
- Start every decision from the party's goal. A seller wants the most money it can get; a buyer wants the thing for as little as it can pay; both want the deal whenever some price leaves each better off than walking away.
- Each party has a walk-away point set by its best alternative, reckoned from what it actually knows (its own books and experience). Cost is not a walk-away point for goods already in hand; cost belongs to the separate decision whether to make or bring more.
- An industry on a world stands for a number of like sellers, taken from its size; a customer who can go next door is what holds a price down.
- Prefer simple and general. Before adding a rule, ask whether it is something a participant would actually do, or a nudge toward an outcome. If it is a nudge, do not add it.

## Reporting to Lukas

He does not read code: words and tables, no diffs. Say what is invented, what is unverified, and what was checked. His working rules and the things he has ruled out are in README.md.
