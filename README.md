# Comet Club

Daily gravity golf with your friends. Everyone gets the same three holes and one run at them. Slingshot your comet round the planets and into the black hole in as few strokes as you can.

- **One course a day**, with a new colourway for each weekday and 400 days of holes in the bank.
- **Free play**: endless generated holes in three difficulties. Each has a code such as `HARD-ANTHONY`; the same code gives everyone the same hole. A few words are secrets.
- **Leaderboards** for every code, every daily round and every daily hole, for your club or everyone.
- **Clubs**: send a link, compare scores, and see the weekly table. Scores stay hidden until you have played.
- **The race**: when you finish, watch everyone's run at the same time.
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

The workflow creates the tables, claims a `workers.dev` address if the account has none, deploys the Worker with its 10-minute schedule, and publishes the site pointed at it. Push keys are generated on first use and kept in the database. If the token can see more than one Cloudflare account, also add `CLOUDFLARE_ACCOUNT_ID`.

## How it fits together

| Part | Where |
| --- | --- |
| Game, no build step or framework | `web/` on GitHub Pages |
| API, push notifications, reminders | `worker/` on Cloudflare Workers |
| Players, clubs, rounds, built holes | `db/schema.sql` on Neon Postgres |
| Physics, shared by all of them | `web/js/engine.js` |

The physics uses only arithmetic that gives identical results on every device. A score is therefore just a list of shots: the Worker replays them to work out the score itself, and the race view replays them to show you what happened. Changing the engine or `web/levels.json` changes what old shots do, so treat both as frozen once people are playing. `web/js/generate.js` follows the same rule, because changing it changes every free play code people have shared.

## Working on it

```sh
npm install
DATABASE_URL=postgres://user:pass@localhost/comet npm run dev        # everything, on http://localhost:8080
TEST_DATABASE_URL=postgres://user:pass@localhost/scratch npm test    # wipes that database
```
