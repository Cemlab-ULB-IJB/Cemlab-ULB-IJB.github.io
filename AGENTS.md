# CEMLab Agent Guidelines

The site is built with [Astro](https://astro.build/). Design decisions follow [DESIGN.md](DESIGN.md).

## Architecture

- `content/` page text (Markdown): `_index.md` (home), `people.md`, `publications.md`, `contact.md`, `research/` (introduction and three directions)
- `data/` lists (YAML): `people.yml`, `publications.yml`, `projects.yml`, `resources.yml`, `affiliations.yml`; the fields are defined in `astro/src/content.config.ts`
- `assets/` the logos; `static/` favicons and social preview, served at the site root
- `astro/` the code: `src/pages/` (a profile per person in `people/[id].astro`, linked from People and the direction pages, not indexed), `src/layouts/Base.astro` (head, menu, footer), `src/components/`, `src/styles/site.css`, `src/scripts/` (scene player, theme, reduced motion), `src/ascii/` (drawings)
- Redirects from earlier addresses: `astro/astro.config.mjs`
- `.github/workflows/deploy.yml` tests and builds pull requests to `main`, and publishes `main` to GitHub Pages

## Where to edit

- **A person:** one entry in `data/people.yml`. `position` is singular ("PhD student"). People has a section for each position, in this order and with these exact words: `Principal Investigator` (larger, with the `bio`), `Postdoctoral researcher`, `PhD student`, any other position under its own words, `Technical staff`; by name within each, each name linking to `/people/<id>/`; `photo` names a picture in `assets/images/people`, cropped to a square (a drawn silhouette, `src/ascii/silhouette.ts`, stands in without one); `research` lists them on those direction pages. The site's enquiry address is the `email` of `panagiotis-karras`.
- **A publication:** one entry in `data/publications.yml`. `research` shows it on those direction pages.
- **A project:** `data/projects.yml`. **Software or a resource:** `data/resources.yml` (shown on Publications).
- **Text:** `content/`. Research questions are the `- ` lines of a direction's file; the home page reads them from there (`src/pages/index.astro` picks which).
- **Menu and footer links:** `astro/src/layouts/Base.astro`.
- **A direction's logo:** two files in `assets/images`, named by `logo:` in the direction's front matter: `<name>.svg` for light and `<name>-dark.svg` for dark, 648 units high with the C filling the height. Without `logo:` the title is text.
- **A new research direction** also needs a drawing in `SCENE_OF` (`astro/src/directions.ts`).

## Content conventions

- One canonical source per information type (people, publications, resources, affiliations); research pages filter by slug
- Core pages (People, Publications) are always shown and never left blank; the site is a work in progress, not a finished product
- Clearly labelled placeholders are allowed where real content is pending; remove each one as soon as real content replaces it
- Placeholders must be obviously generic and verifiable as such: never a plausible fake name, title, journal, DOI or date
- Do not invent publications, identifiers, contact details, positions or active projects
- Research pages keep their exact slugs: `cancer-cell-plasticity`, `cancer-ecosystems`, `systemic-immunity`
- Metastatic progression is an overarching objective; Computational Cancer Biology is a cross-cutting approach

## Checks

In `astro/` (Node 24):

```sh
npm ci
npm test              # drawings and player
npm run build         # type check, then astro/dist
npx prettier --check .
```

Look at changed pages at 1440, 1280, 768 and 390 px, dark and light, also with reduced motion and without JavaScript. Do not deploy until visual review is complete: a push to `main` publishes.

## The previous site

The Hugo site is on branch `old-hugo-site` (commit `49c1161`). It has its own workflow and needs the Blowfish submodule (`git clone --recurse-submodules -b old-hugo-site`). To publish it again, open a pull request to `main` from a branch made like this: `git switch -c restore-hugo origin/main && git rm -rqf . && git checkout origin/old-hugo-site -- . && git commit -m "Restore the Hugo site"`.
