# Testing

## Automated

- `npm run check` validates `src/data.js`: eleven starters with unique numbers, required fields, description lengths a project document and theme for every project, four steps and a result for every move, real routes behind every ticket stop and news item, and news dates in order.
- `npm run build` must succeed with no errors; CI runs both on every push.

## In the browser

Changes to the 3D scene were verified in headless Chrome over the DevTools protocol at 1440×900 and device pixel ratio 2:

- Each route is loaded and its frame rate and worst frame are measured over three seconds with `requestAnimationFrame`.
- Uncaught exceptions and console errors are collected for the whole run.
- Screenshots of each view are checked, including the captain shot, the goal, the shootout, rain, day and night.

The flows covered: the stadium overview, every player card, passing between players, the goal, the bench, the résumé, the press box and a penalty kick. The scouting desk, tickets and highlights were also checked at 1440, 390 and 360 pixels wide: search results, shortlist after a reload, pausing and leaving the highlights, finishing a route, Esc inside a dialog, and shared links opening without the ticket question.
