# Kawaaoki Portfolio Showcase

Jace Reid · Kawaaoki presents twelve finished products in a static, searchable catalogue. Open a working preview, browse the original screens and compare Starter ($15), Standard ($40) and Custom ($90) options for each product. The site uses system type, local images and plain HTML, CSS and JavaScript. It works offline with no framework, installation or build.

## Preview locally

Double-click `index.html` in this folder. For a local server, run the following command from the directory containing `fiverr-portfolio/` and open `/fiverr-portfolio/` on port 8000.

```sh
python3 -m http.server 8000
```

Press `/` to search, use arrow keys in the gallery and press Escape to close a preview. Try `index.html?theme=dark` or `index.html?theme=light&project=prism`. A URL theme takes precedence on arrival. Use the header switch to save your preference when browser storage is available.

## Deploy to GitHub Pages

1. Copy the **contents** of this folder, including `.nojekyll`, to the root of your publishing branch. Keep `index.html`, `assets/` and `demos/` together.
2. For a project site, use a repository with your chosen project name. For a user site, use the repository named after your GitHub username followed by `.github.io`.
3. In **Settings → Pages**, choose **Deploy from a branch**, select the branch and **/(root)**, then save.
4. Open the published page, try a project and follow its live demo link. All local paths are relative, so the same files work at either location.

No build command or environment variables are needed. The only outgoing catalogue link is the contact placeholder `https://kawaaoki.cv`. Replace it before sharing if you use another address.

## File guide

| Path | Contents |
| --- | --- |
| `index.html` | Masthead, cover, project slots, reusable card, reader and footer |
| `styles.css` | Light and dark palettes, typography, print-inspired cover and responsive layout |
| `data.js` | Classic script defining `window.KAWAAOKI` with brand, categories, tiers, process, faqs and projects |
| `app.js` | Filters, sorting, gallery, keyboard controls and copy action |
| `assets/covers/`, `assets/shots/` | 12 original covers and 28 additional screenshots |
| `demos/` | Standalone runtime files with a common `<id>/index.html` entry |
| `tests/portfolio.test.mjs` | Inventory, asset, source and byte checks |
| `scripts/verify-browser.mjs`, `verify.sh` | Offline Chromium checks and combined verification |
| `screenshots/` | Desktop light, dark and detail views at 1440 × 900 and mobile at 390 × 844 |

## Recorded product checks

These are the results recorded in the original project guides. The portfolio verifier checks the catalogue and preview bundle separately.

| ID | Product | Passed |
| --- | --- | ---: |
| prism | Prism · Color System Studio | 71 |
| tidemark | Tidemark · Local Data Cleaner | 52 |
| cairn | Cairn · Expense Ledger | 71 |
| cadence | Cadence · Habit Tracker | 63 |
| invoice | Invoice & Quote Studio | 58 |
| trellis | Trellis · Kanban Lite | 71 |
| markdown | Markdown Deck Studio | 61 |
| drift | Drift · Pomodoro Mixer | 75 |
| cardmint | Cardmint · QR Card Studio | 77 |
| glyph | Glyph · Regex Workbench | 75 |
| folio | Folio · Resume Studio | 70 |
| rillway | Rillway · SaaS Landing | 30 |
| **Total** | **12 products** | **774** |

Tidemark opens its generated quality report. Markdown Deck Studio opens a generated presentation with a separate [report](demos/markdown/report.html). These two previews ship without their command-line generators. Rillway simulates an inbox and prepares an email draft locally. It does not submit leads. Nine bundled browser apps use restricted DOM construction in place of their original string insertion routines. The gallery PNGs are unchanged.

## Verification

From this folder, run the first command for the Node.js 22 suite or the second for the full check with Chromium installed.

```sh
node --test tests/*.test.mjs
bash verify.sh
```

The full check runs the suite, exercises the page from disk, opens the samples and refreshes all four PNGs. Chromium uses a disposable profile under this folder with sandboxing disabled for this local check. Use the script only with trusted files.

## Customize

Edit project descriptions, notes, tiers and questions in `data.js`. Keep each ID aligned with its article in `index.html`, its gallery files and its demo folder. Update visible pricing in the opening copy if you change the offer. Change the palette in the two theme blocks in `styles.css`. Update the contact address in `index.html`, `data.js` and the link check together.

Catalogue by Jace Reid · Kawaaoki, 2026. All demos are fictional samples. Client work uses the buyer’s own approved content.

## Live site

https://ahcheng91.github.io/kawaaoki-portfolio/

## License

MIT License. Copyright (c) 2026 Jace Reid · Kawaaoki. Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions: The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software. THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
