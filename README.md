# Comet Club

A suite of daily games for you and your friends. Everyone gets the same ones, and one go at each.

- **Comet Golf**: three holes a day. Slingshot your comet round the planets and into the black hole in as few strokes as you can.
- **Elbow Room**: a logic puzzle a day, against the clock. One comet in every row, column and colour, and no two may touch. Never needs a guess.
- **Star Words**: a word hunt a day. Trace neighbouring letters to find the words that fit the clue, until every letter is used.
- **Free play**: endless holes and puzzles in three difficulties. Each has a code such as `HARD-ANTHONY`; the same code gives everyone the same one. In golf, a few words are secrets.
- **Leaderboards** for every code and every day, for your club or everyone.
- **Clubs**: send a link, compare results, and see the weekly table. Results stay hidden until you have played.
- **The race**: when you finish your golf, watch everyone's run at the same time.
- **Hole builder**: make a hole, sink it to prove it can be done, then dare the club.
- **Notifications** for new courses, beaten scores, stolen records, nudges and streaks about to end.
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

The physics uses only arithmetic that gives identical results on every device. A score is therefore just a list of shots: the Worker replays them to work out the score itself, and the race view replays them to show you what happened. Changing the engine or `web/levels.json` changes what old shots do, so treat both as frozen once people are playing. `web/js/generate.js` follows the same rule, because changing it changes every free play code people have shared. So do `room-engine.js`, `word-engine.js` and `word-themes.js`, and the banks `web/rooms.json` and `web/words.json`: only ever append to those.

In the timed games the Worker checks the answer, but the time comes from the player's phone, so it is taken on trust.

## Adding a game

A game against the clock only needs to draw its board and check its answer. `web/js/timed.js` provides the pages, clock, hints, saving, sharing and leaderboards; `web/js/words.js` is a complete example. Then add it to `timed`, `GAMES` and `FREE` in `web/js/main.js`, `TIMED` in `web/js/store.js`, `web/js/make.js` for its codes, and `TIMED` and the suite query in `worker/src/app.js`. Times go in the `plays` table under the game's name, which already feeds streaks, reminders and the weekly table. Add new files to the list in `web/sw.js`, or they won't work offline.

## Working on it

```sh
npm install
DATABASE_URL=postgres://user:pass@localhost/comet npm run dev        # everything, on http://localhost:8080
TEST_DATABASE_URL=postgres://user:pass@localhost/scratch npm test    # wipes that database
```
