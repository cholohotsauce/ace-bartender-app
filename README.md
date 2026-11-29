# The Ace · Drinks

The Ace's cocktail specs, built for the moment you forget half a recipe mid-shift. Type a few letters and the full spec is already on screen. Used behind the bar at The Ace on Roncesvalles, Toronto.

**Live:** https://drinks.acecashout.com (the old github.io link forwards there)

<p>
  <img src="docs/screenshots/search.jpg" alt="Typing “neg” shows the Negroni recipe as the top match" width="220" />
  &nbsp;
  <img src="docs/screenshots/drink.jpg" alt="Negroni recipe with its ratio glass" width="220" />
  &nbsp;
  <img src="docs/screenshots/ingredient.jpg" alt="Searching “aperol” finds every drink that uses it" width="220" />
  &nbsp;
  <img src="docs/screenshots/all-drinks.jpg" alt="All drinks A to Z with spirit filters" width="220" />
</p>

## What makes it fast

- **Zero taps to a spec.** The best match opens its full recipe right in the results, so most lookups end after typing.
- **Search at the bottom**, in thumb reach, sitting on top of the keyboard. Enter opens the top match.
- **Forgiving search.** Typos (“negorni”), bar nicknames (“OF”, “marg”, “EMT”), ingredients (“chartreuse”) and mixes of both (“aperol lemon”) all work. Results say which ingredient matched.
- **Spec first.** On a drink, the amounts come right after the name, in a fixed column you can read at arm's length.
- **Swipe sideways** to the next drink in the list, swipe down to close. Arrow keys and Escape work on a keyboard.
- **Works offline** once it has loaded, and keeps the screen awake while a recipe is open.

## Every drink gets a face

Each drink gets a colour from its most colourful ingredient (Campari red, Aperol orange, Chartreuse green) and a **ratio glass**: the glass from its glassware, filled with a band per ingredient sized by the pour. Equal parts look equal, and a sour looks like a sour. All of it is worked out from the recipe text in [`lib/spec.ts`](lib/spec.ts), so a new drink gets its art for free.

## The menu editor

Archie and Asa keep the menu up to date at [`/edit`](https://drinks.acecashout.com/edit), on a phone behind the bar or a laptop. Each signs in with their own PIN. The form shows the drink card exactly as staff will see it while they type, and saving puts the change in the app within seconds.

Every save is kept as a version, so the history shows who changed what ("Asa changed ingredients, garnish") and any older version can be restored with one tap. Drinks that come off the menu are hidden, not deleted, so they can come back. If two people edit the same drink at once, the second save is stopped instead of quietly overwriting the first.

<p>
  <img src="docs/screenshots/editor-phone.jpg" width="260" alt="Editing the Negroni on a phone, with a live preview and the history">
  <img src="docs/screenshots/editor-desktop.jpg" width="520" alt="Adding a new drink on a laptop">
</p>

### How the backend works

- **Database:** Postgres on [Neon](https://neon.tech), connected through the Vercel Marketplace. [`lib/schema.ts`](lib/schema.ts) has three tables: `drinks` (the live menu), `drink_versions` (every version of every drink) and `login_attempts` (to slow down PIN guessing). The app creates them on first use and copies in today's menu.
- **Server Actions:** the forms call functions in [`app/edit/actions.ts`](app/edit/actions.ts) that run on the server. Each one checks the editor's sign-in first, validates the input with [`lib/drink-form.ts`](lib/drink-form.ts), and writes inside a transaction so a drink and its history entry are saved together or not at all.
- **Sessions:** a signed, HTTP-only cookie remembers who is signed in for 30 days ([`lib/auth.ts`](lib/auth.ts)). PINs live in an environment variable, never in the database or the code. Five wrong PINs lock that address out for 15 minutes.
- **Two people editing at once:** each drink has a `version` number. A save only goes through if the version is still the one the editor opened (optimistic concurrency).
- **Caching:** the public page is still built ahead of time, so it opens instantly and works offline. Saving calls `revalidatePath("/")`, which tells Next.js to rebuild the page with the new menu. If the database is ever unreachable, the app falls back to the menu bundled in `lib/cocktails.ts`.

## Tech

[Next.js](https://nextjs.org) 16 (App Router) · React 19 · TypeScript · plain CSS. The same stack as [The Ace Cash-Out](https://acecashout.com), deployed separately.

```
app/DrinksApp.tsx         screens: search, favorites, all drinks, and the dock
app/edit/                 the menu editor: sign-in, list, drink form, history, server actions
app/components/           drink sheet, ratio glass, icons, service worker
app/hooks.ts              favorites/recents storage, keyboard offset, wake lock
lib/cocktails.ts          the original menu, used to fill the database and as an offline fallback
lib/menu.ts               reading and saving drinks, versions, restore
lib/db.ts, lib/schema.ts  Postgres connection and tables
lib/auth.ts               PIN sign-in and sessions
lib/drink-form.ts         tidying and checking what's typed into the editor
lib/spec.ts               recipe text → amounts, method, glass, colour, ratio bands
lib/search.ts             ranking, typos, nicknames, ingredient matching
public/sw.js              service worker that keeps the app opening offline
```

## Run it

```
npm install
npm run dev        # http://localhost:3000
npm test           # search, recipe parsing and editor form tests
npm run lint && npm run typecheck && npm run build
```

Without a database the app runs on the bundled menu and the editor is switched off. To run the editor locally, copy `.env.example` to `.env.local` (or run `vercel env pull .env.local`) and fill in `DATABASE_URL` and `EDITOR_PINS`. `npm run db:migrate` creates the tables by hand, though the app also does it on its own.
