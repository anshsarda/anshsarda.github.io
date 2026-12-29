# anshsarda.github.io

My website. It is a Jekyll site that GitHub Pages builds from `main`.

## Changing the words

| To change | Edit |
| --- | --- |
| an entry in musings | add a file to `_musings/<topic>/` |
| the path page | `_data/path.yml` |
| papers, other | `_data/papers.yml`, `_data/other.yml` |
| the topics, the pages at the bottom | `_data/topics.yml` (plus a file in `musings/` and a line in `_config.yml`), `_data/nav.yml` |
| the home page | `index.md` |

An entry starts like this. Its place in the lists, search and the feed all
follow from it.

```
---
title: What it is called
date: 2026-12-22
---

The entry, in Markdown.
```

Musings can also be written on the site itself. See
[`worker/`](worker/README.md#publishing-musings) for the setup.

## Running it

```sh
bundle install
bundle exec jekyll serve    # http://localhost:4000
```

Styles are written in `src/styles` and compiled into `assets/css/main.css`, which
is committed because GitHub Pages doesn't build it. After changing one:

```sh
npm install
npm run css          # or npm run css:watch
```

`npm test` checks the moon, the outfit rules, the weather and the pixelized clothes.

## What is where

- `assets/js/new-musing.js` is the hidden window for writing a musing, and `musing-file.js` makes the file.
- `assets/js/sky.js` draws the background, the stars and the change between night and day.
- `assets/js/sky-weather.js` and `daylight.js` make the sky on the outfits page match Lower Haight: its weather, and whether the sun is up.
- `assets/js/moon.js` works out tonight's moon.
- `assets/js/site.js` runs the moon button, search, copying, and stars left by clicking the sky.
- `assets/js/name.js` and `life.js` each belong to one page: home and cool/life.
- `assets/js/tarot.js` is the tarot page. `tarot-art.js` draws the cards and `tarot-cards.js` holds what they mean.
- `assets/js/outfits.js` is the outfits tab. `outfit-picker.js` chooses the clothes, `weather.js` reads the sky,
  `upright.js` helps turn the photos the right way up, `pixelize.js` redraws them and `retouch.js` changes them by hand. Its private half is in [`worker/`](worker/README.md).

The pixel font is [Departure Mono](https://departuremono.com) by Helena Zhang, under
the license beside it in `assets/fonts`.
