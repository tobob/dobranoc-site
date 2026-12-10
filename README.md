# Dobranoc, zwierzątka — teaser site

The teaser page of **Dobranoc, zwierzątka** (Goodnight, little animals), a calm bedtime ritual app for children aged 2–6
from [Pastelki](https://pastelki.club). The app is **in development**; this site says so and gives no release date.

Live: https://tobob.github.io/dobranoc-site/ (Polish, default) · https://tobob.github.io/dobranoc-site/en/ (English)

| | Polish | English |
|---|---|---|
| Teaser | `/` | `/en/` |
| Privacy policy (the app, then this site; the App Store privacy URL) | `/privacy/` | `/en/privacy/` |

## How it works

- Plain static HTML, CSS and JS, no framework, no build dependencies. No cookies, analytics, tracking or forms.
- The sky behind the page (`assets/sky.js`) is a WebGL port of the app's goodnight sky
  ([tobob/dobranoc](https://github.com/tobob/dobranoc) `src/feel/Cosmos.tsx`): domain-warped fbm nebulae, the Milky Way
  and an aurora are rendered once per window size into small textures; each frame only drifts them and adds stars and
  the odd falling star. Scrolling moves the evening from dusk to deep night.
  `prefers-reduced-motion` gives a still sky; without WebGL a CSS gradient stays.
- Colours are the Pastelki brand tokens and their mixes only.

## Run and edit

```bash
node tools/build.mjs          # regenerates index.html, en/, privacy/, favicon.svg from the texts in tools/build.mjs
python3 -m http.server 8000   # then open http://localhost:8000/
```

Edit the texts in `tools/build.mjs`, not the generated HTML. Screenshots in `assets/img/` come from the app's
`docs/screenshots` (status bar cropped).

## License

[MIT](LICENSE). The drawings (Pan Sowa, the sleepy moon) come from the Pastelki library and are MIT too. The Nunito
font in `assets/fonts/` is under the SIL Open Font License 1.1 ([OFL.txt](assets/fonts/OFL.txt)).
