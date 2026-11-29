# The Ace · Drinks

The Ace's cocktail specs, built for the moment you forget half a recipe mid-shift. Type a few letters and the full spec is already on screen. Used behind the bar at The Ace on Roncesvalles, Toronto.

**Live:** https://cholohotsauce.github.io/ace-bartender-app/ (moving to drinks.acecashout.com)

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

## Tech

[Next.js](https://nextjs.org) 16 (App Router) · React 19 · TypeScript · plain CSS. The same stack as [The Ace Cash-Out](https://acecashout.com), deployed separately.

```
app/DrinksApp.tsx         screens: search, favorites, all drinks, and the dock
app/components/           drink sheet, ratio glass, icons, service worker
app/hooks.ts              favorites/recents storage, keyboard offset, wake lock
lib/cocktails.ts          the menu
lib/spec.ts               recipe text → amounts, method, glass, colour, ratio bands
lib/search.ts             ranking, typos, nicknames, ingredient matching
public/sw.js              service worker that keeps the app opening offline
```

## Run it

```
npm install
npm run dev        # http://localhost:3000
npm test           # search and recipe parsing tests
npm run lint && npm run typecheck && npm run build
```

To add or change a drink, edit `lib/cocktails.ts`. A recipe editor with sign-in is planned so this won't need code.
