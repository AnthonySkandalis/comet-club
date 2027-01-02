# Comet Club

A suite of daily games for you and your friends. Everyone gets the same ones, and one go at each.

The newest ones were invented for this club, and only work because friends play them together:

- **Bump in the Dark** (drawing, Battleship and pinball): draw a secret word today, and tomorrow your friends throw comets at it in the dark. Only the bits they hit light up. They say what it is in as few comets as they dare, and you get to see what they made of it.
- **The Sunday Machine**: on Sunday the week's drawings turn solid. Everybody builds a machine out of the same ones to bounce a comet home, then watches everybody else's.
- **All At Once** (curling and time travel): everybody slides two stones at one target. You play hours apart, but all the stones move in the same ten seconds, so tonight you can hit the stone a friend threw at breakfast. One stone is open, the other stays secret until midnight.

And the ones you can also play on your own:

- **As Advertised** (a roguelite, and the game from the fake ads, only this one exists): lead a crowd of survivors up a road full of zombies, pick the right gates, and build a crew of specialists out of the cards you get. Three worlds with a boss at the end of each, and after the first one you choose: the Docks or the funfair. Then fifteen threat levels. A run takes about half an hour and can be put away at any moment. What you build in the hideout stays, and you can practise there on any boss you've met. With friends there's more: a road of the day, the same for everybody, with a flag wherever one of you fell; a road of the week with odd rules, as often as you like; and a boss for the whole club, which takes all of you a few days.
- **Nine Lives** (a roguelike sudoku): every number is a cat, and robot vacuums take one step for every number you write. Get to an empty square before they do, or the cat that lives there runs away. One grid a day, a new trick for one of your cats after each, and everybody starts over on Monday with nine. In a club, a cat that runs away can turn up at a friend's door.
- **Comet Golf**: three holes a day. Slingshot your comet round the planets and into the black hole in as few strokes as you can.
- **Elbow Room**: a logic puzzle a day, against the clock. One comet in every row, column and colour, and no two may touch. Never needs a guess.
- **Star Words**: a word hunt a day. Trace neighbouring letters to find the words that fit the clue, until every letter is used.
- **Free play**: endless holes, puzzles and cats in three difficulties. Each has a code such as `HARD-MANGO`; the same code gives everyone the same one. In golf, a few words are secrets.
- **Leaderboards** for every code and every day, for your club or everyone.
- **Clubs**: send a link, compare results, and see the weekly table. Results stay hidden until you have played. Write down your recovery code, and you can always get back in, also when your phone has forgotten you.
- **The race**: when you finish your golf, watch everyone's run at the same time.
- **Hole builder**: make a hole, sink it to prove it can be done, then dare the club.
- **Notifications** for runaway cats, guesses at your drawings, moved stones, beaten scores, stolen records, nudges and streaks about to end.
- Works offline, and installs to the Home Screen on iPhone (iOS 16.4 or later for notifications).

## Going live

1. **Settings → General**: rename the repository (the name becomes part of the link), then make it public under Danger Zone. GitHub Pages is free for public repositories only.
2. **Settings → Pages**: set Source to **GitHub Actions**.
3. **Settings → Secrets and variables → Actions**: add two repository secrets.
   - `CLOUDFLARE_API_TOKEN`: in Cloudflare, My Profile → API Tokens → Create Token → *Edit Cloudflare Workers*.
   - `DATABASE_URL`: in Neon, create a project, press Connect and copy the connection string.
4. **Actions → Test and deploy → Run workflow**.

The workflow creates the tables, claims a `workers.dev` address if the account has none, deploys the Worker with its hourly schedule, and publishes the site pointed at it. Push keys are generated on first use and kept in the database. If the token can see more than one Cloudflare account, also add `CLOUDFLARE_ACCOUNT_ID`.

## How it fits together

| Part | Where |
| --- | --- |
| Game, no build step or framework | `web/` on GitHub Pages |
| API, push notifications, reminders | `worker/` on Cloudflare Workers |
| Players, clubs, rounds, built holes | `db/schema.sql` on Neon Postgres |
| Golf physics, shared by all of them | `web/js/engine.js` |
| Elbow Room rules, solver and generator, also shared | `web/js/room-engine.js` |
| Star Words rules and generator, also shared | `web/js/word-engine.js`, themes in `word-themes.js` |
| Bump in the Dark: comets, words and drawings, also shared | `web/js/bump-engine.js`, words in `bump-words.js` |
| The Sunday Machine's bench, also shared | `web/js/machine-engine.js` |
| All At Once: tables, stones and points, also shared | `web/js/once-engine.js` |
| Nine Lives: cats, vacuums, tricks and the week, also shared | `web/js/nine-engine.js`, grids for free play made by `nine-make.js` |
| As Advertised: what everything does, the fight, the run, what you keep and what there is this week | `web/js/horde/`: `data.js`, `fight.js` and its neighbours, `run.js`, `save.js`, `week.js` (shared with the Worker) |
| As Advertised: what it looks and sounds like, made in code | `web/js/horde/`: `scene.js` on top of `gl.js`, models in `models.js` and `trinkets.js`, `audio.js` |
| As Advertised: somebody to play it when you're balancing | `scripts/horde-bot.mjs` |
| A year of grids for Nine Lives | `web/nines.json`, made by `scripts/generate-nines.mjs` |
| Drawings by Halley, the house comet, for quiet days | `worker/src/doodles.json`, made by `scripts/generate-doodles.mjs` |

The physics uses only arithmetic that gives identical results on every device. A score is therefore just a list of shots: the Worker replays them to work out the score itself, and the race view replays them to show you what happened. Changing the engine or `web/levels.json` changes what old shots do, so treat both as frozen once people are playing. `web/js/generate.js` follows the same rule, because changing it changes every free play code people have shared. So do `room-engine.js`, `word-engine.js`, `word-themes.js`, `nine-engine.js` and `nine-make.js`, and the banks `web/rooms.json`, `web/words.json` and `web/nines.json`: only ever append to those. The three engines behind the club games are frozen in the same way, and so are the word list in `bump-words.js` and the list of tables in `once-engine.js`, which can't even grow: every day is dealt from the whole list. To add to them, start a second list that takes over from some day on. The tests hold on to what past days looked like, and fail if any of this changes.

In the timed games the Worker checks the answer, but the time comes from the player's phone, so it is taken on trust. As Advertised is too long to play back, so there the Worker only checks that a result could have happened.

As Advertised keeps two kinds of things on your devices: a run in progress, which stays on the device where you started it, and everything that outlives a run, which all of your devices send to the Worker. Every device counts its own tins and points, and the highest level of everything wins, so saves can be merged in any order and as often as you like (`merge` in `web/js/horde/save.js`). A fight is a simulation in steps of a sixtieth of a second with its own dice, which knows nothing about pictures: the same seed and the same steering give the same fight.

The free Workers plan allows about 10 ms of computing per request, and a Worker that has just woken up runs slowly. So All At Once keeps everybody's current points in the database, one throw updates them for the whole table, and nothing has to be simulated just to look. Nothing is ever generated there either: the weekly grids of Nine Lives are made ahead of time, and those for free play on the phone, which sends them along with the result.

## Adding a game

A game against the clock only needs to draw its board and check its answer. `web/js/timed.js` provides the pages, clock, hints, saving, sharing and leaderboards; `web/js/words.js` is a complete example. Then add it to `timed`, `GAMES` and `FREE` in `web/js/main.js`, `TIMED` in `web/js/store.js`, `web/js/make.js` for its codes, and `TIMED` and the suite query in `worker/src/app.js`. Times go in the `plays` table under the game's name, which already feeds streaks, reminders and the weekly table. Add new files to the list in `web/sw.js`, or they won't work offline.

## Adding to As Advertised

Everything there is to find in it is a table in `web/js/horde/data.js`. Before you add to one:

- Give it `since: '2027-05-01'`, or whichever day it should start. Until then it stays off the road of the day, so nobody gets a different road from the friend who went first. The road and the boss of a week go by their Monday. A code has what there was on `EDITION` in `rules.js`: move that day on, and every code people have shared becomes a different road. On your own it counts at once.
- An id is letters and digits, 22 at most, and it stays: saves and the Worker know things by it. Names and texts can change whenever you like.
- Somebody will be in the middle of a run when it goes live. So a new field in a run or a fight needs something to fall back on, and `VERSION` in `run.js` stays what it is, because raising it throws away every run in progress.
- Right after a release, a phone can have the old `ui.js`, `store.js` and `main.js` in memory and the new `horde/` beside them. Don't use anything in `horde/` that you've only just added to those.
- Changing a number changes today's road for whoever hasn't taken it yet. Around midnight is the best time to go live.
- Let the bots in `scripts/horde-bot.mjs` play a few hundred runs, and see what the change did to how many of them they win.

## Working on it

```sh
npm install
DATABASE_URL=postgres://user:pass@localhost/comet npm run dev        # everything, on http://localhost:8080
TEST_DATABASE_URL=postgres://user:pass@localhost/scratch npm test    # wipes that database
```
