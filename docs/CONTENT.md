# Editing content

All content lives in [`src/data.js`](../src/data.js). Run `npm run check` after any change: it fails if a rule below is broken, and CI runs it on every push.

## Starting XI (`squad`)

Exactly eleven players with unique shirt numbers. Each needs:

| Field | Rule |
|---|---|
| `no`, `pos`, `posName`, `at` | Shirt number, position, position name and home spot on the pitch (x, z in metres) |
| `title`, `repo`, `live` | Name, GitHub URL and optional live demo |
| `commits`, `event` | Commit count and where it was built |
| `tagline` | 55–68 characters |
| `about` | 180–200 characters |
| `points` | Three highlights, 52–70 characters each |
| `stack` | Technology tags |
| `captain` | `true` on exactly one featured project, which also takes `subtitle`, `numbers` and `deep` |

The length ranges keep every card the same shape; the shirt numbers follow a 4-3-3 and the tour visits them in array order, from keeper to striker.

## Bench (`bench`)

Each entry has `title`, `tagline` (76–88 characters), `stack` and an optional `repo` (with `linkLabel` for a non-GitHub link).

## Project documents

`PROJECT_DOCS` maps every squad and bench title to a PDF in `public/project-docs/`. The check fails if a project has no mapping or the file is missing.

## Themes and search words

Every project needs one theme from `THEMES` in `themeOf`; the scouting desk filters by it. `searchWords` adds terms people look for that the card does not spell out.

## Match tickets (`passes`)

Each ticket has an `id`, `gate`, `name`, `line` and a `plan` of `[route, label]` stops. The check fails if a stop is not a real route.

## Club news (`news`)

Newest first, each with a `date` (YYYY-MM-DD), `title`, `text` and `href`. Adding a newer date brings the unread dot back for returning visitors.

## Trophy room (`wins`)

Newest first. Each win has an `id`, `kind` (Hackathon or Ideathon), `place` (1 to 3), `result`, `title`, `host`, `when`, `text`, `alt` and `focus` (which part of the photo the thumbnail keeps), plus optional `prize`, `built`, and either `project` (a title in this portfolio) or `code` (a link). Put the photo in `public/wins/` as `<id>.webp` (up to 1600 px) and `<id>-small.webp` (up to 720 px wide). Blur ID cards and anything else private first.

## Adding a project

1. Add the entry to `squad` or `bench` with the fields above.
2. Add its PDF to `public/project-docs/` and to `PROJECT_DOCS`, and its theme to `themeOf`.
3. Run `npm run check`, then `npm run dev` to see the card.

## Everything else

`profile`, `education`, `honours`, `roles`, `interests` and `skills` feed the About, Honours and Skills panels. The résumé is `public/resume/Swayam_Panchal_Resume.pdf`.
