# Call Sheet

A release tracker for a film and music studio. It opens on one question: **what
goes out next, and what is still missing?**

**[Open the live app](https://call-sheet-one-nu.vercel.app)** ·
[live board](https://call-sheet-one-nu.vercel.app/live) ·
[second design](https://call-sheet-charcoal.vercel.app)

![Home screen: the next release as a poster beside the schedule](docs/screenshots/home-poster.jpg)

![The same app on a phone: home, live board and the dark design](docs/screenshots/phones.jpg)

## What you can do

- **See what is next.** The next dated release takes a full poster, with days
  left and what is still missing.
- **Browse the schedule.** Upcoming and released work, filtered by film or song,
  by status, or by text. Filters stay in the address bar.
- **Move work along.** Idea, in production, in post, scheduled, released. Every
  change can be undone.
- **Check readiness.** Date, cover, player, credits and links.
- **Add and edit releases.** They are saved in your browser.
- **Share a release.** Each has a page with a player or trailer, credits, links,
  a calendar file and a link to send.
- **Watch it live.** `/live` refreshes itself, and outside tools can push status,
  progress and view counts.

## Design choices

- **Rows, not cards.** The schedule reads like a call sheet.
- **One poster, one ground colour, one display face.** The next release gets all
  the attention; everything else stays quiet.
- **Original artwork.** The record, film reel and cassette were modelled and
  rendered in Blender for this project, using Blender MCP.
- **Honest content.** Sample data says it is sample data. Nothing is dressed up
  as a real client, quote or statistic.
- **A layout for phones,** not a shrunk desktop: the poster stacks, filters wrap
  and the editor fills the screen.

| Poster (default) | Charcoal |
|---|---|
| ![Poster design](docs/screenshots/home-poster.jpg) | ![Charcoal design](docs/screenshots/home-charcoal.jpg) |

| Release page | Live board |
|---|---|
| ![Release page with trailer](docs/screenshots/release.jpg) | ![Live board with progress bars](docs/screenshots/live.jpg) |

## Run it

Needs Node 22.12 or newer.

```bash
git clone https://github.com/Gurpreet-pixel-hue/call-sheet.git
cd call-sheet
npm ci
npm run dev                          # http://localhost:3000
NEXT_PUBLIC_DESIGN=b npm run dev     # the charcoal design
npm test
npm run build && npm start
```

No keys or accounts are needed.

## Endpoints

| Call | Does |
|---|---|
| `GET /api/releases` | All releases |
| `GET /api/releases/{id}` | One release |
| `PATCH /api/releases/{id}` | Change `status`, `progress` or `views` |

`status` is `idea`, `production`, `post`, `scheduled` or `released`. `progress`
is a whole number from 0 to 100. `views` is a whole number, 0 or more.

```bash
curl -X PATCH http://localhost:3000/api/releases/night-bus \
  -H "Content-Type: application/json" \
  -d '{"status":"scheduled","progress":90}'
```

`npm run demo-tool -- <url>` plays the part of an outside tool and moves the demo
releases forward.

## How it is put together

```
src/lib/            plain logic: readiness, ordering, merging, safe parsing, share links, calendar
src/lib/server/     the demo store behind the endpoints
src/app/            pages and route handlers
src/components/     screens
tests/              unit tests for the logic and the endpoints
blender/            scripts that model and render the artwork
```

The browser merges the server's feed with your local changes, and the newer copy
wins, so a slow server never rolls a change back.

## Limits, on purpose

- **Demo storage.** Updates sent to the endpoints live in server memory. They
  reset on restart and may not be shared between server copies. Replace
  `src/lib/server/store.ts` with a database to keep them.
- **Your own releases** stay in your browser. A share link carries the release
  inside it, after the `#`, so it is never sent to the server.
- **Write access.** Set `CALLSHEET_API_TOKEN` and writes require
  `Authorization: Bearer <token>`. Without it, anyone can change the status,
  progress and views of the demo releases, and nothing else.

## Tested

Unit tests cover the logic and endpoints. The live sites were checked in a
browser on desktop, and on emulated iPhone SE, iPhone 13, iPad, Pixel 7 and a
320px screen.

## Next

A database so a team shares one sheet, a real link to a video or music platform,
cover uploads, and reminders before a release date.

## Sample data and artwork

Release titles and view counts are invented. *Big Buck Bunny* is a real open film
by the Blender Foundation ([CC BY 3.0](https://peach.blender.org/)), included to
show the player.

To rebuild the artwork (Blender 5, plus Pillow for cropping):

```bash
blender --background --python blender/render.py
python3 blender/crop.py
```

## Built with

Next.js, React, TypeScript, plain CSS, Vitest, Blender and Blender MCP.
