# Kawaaoki · Product Catalogue, volume 02

Jace Reid’s static portfolio brings together 18 zero-dependency products across six categories. Search the collection, open a working example or its gallery, compare delivery terms and prepare a short project brief. The site uses HTML, CSS, classic JavaScript, local artwork and system fonts. It runs directly from disk and on a static host. No install, build, remote asset or account is required to browse it.

## Preview locally

Open `index.html` directly, or run this command in the directory containing it.

```sh
python3 -m http.server 8000
```

Open `/` on the local server at port 8000. Use `/?theme=light`, `/?theme=dark` or `/?project=prism&theme=light` for repeatable entry views. A theme query takes priority on load, followed by the saved choice in `kawaaoki-theme` and then the system setting. Press `/` to search and Escape to close the active sheet or menu or clear filters. Use the arrow keys in the gallery. Category controls scroll sideways on narrow screens.

The estimate stays on the page. “Use this scope” prepares a summary in the footer. A clipboard restriction can require manual copying. File storage and clipboard support depend on browser settings. Only the studio link in the footer points outside the site.

## Deploy to GitHub Pages

1. Publish the **contents** of `site/`, including the hidden `.nojekyll` file. Place `index.html` at the publishing root. For a project site use the project repository. For a user site use the repository named for the user’s Pages domain.
2. In repository Settings, open Pages and select deployment from a branch. Select the branch and root directory containing these files, then save.
3. Visit the published root or the project subpath and open a product. Asset and demo references are relative. There is no package build, framework configuration or variable setup.

## File map

| Path | Purpose |
| --- | --- |
| `index.html`, `styles.css`, `app.js` | Page, themes, responsive layout, controls, dialog and calculator |
| `projects.json`, `data.js` | Human-edited catalogue and its generated browser copy |
| `assets/ridges.png` | Original two-color landscape illustration with transparency |
| `assets/covers/`, `assets/shots/` | Source covers and product screenshots |
| `demos/<id>/index.html` | Local preview entry for each product |
| `scripts/inventory.mjs`, `scripts/source.mjs` | Fixed edition, file maps and source document reader |
| `scripts/build-catalog.mjs` | Source comparison, file copy and data generation |
| `scripts/validate-catalog.mjs`, `scripts/audit.mjs` | Standalone content, file and text checks |
| `tests/catalog.test.mjs` | Independent catalogue tests using Node’s test runner |
| `scripts/verify-browser.mjs`, `screenshots/` | Chromium verification and four viewport captures |
| `verify.sh`, `.nojekyll` | Local verification entry and static publishing marker |

## Products

All prices are USD. The package order is Basic, Standard, Premium. The lower ladder includes four developer tools and two data products. Glyph follows the higher ladder.

| ID | Source folder | Category | Tests | Tiers |
| --- | --- | --- | ---: | --- |
| prism | fiverr-demo-color-system | Design & Media | 71 | $15 / $40 / $90 |
| cronloom | fiverr-demo-cronloom | Developer Tools | 65 | $15 / $35 / $75 |
| tidemark | fiverr-demo-data-cleaner | Data & Ops | 52 | $15 / $40 / $90 |
| diffvault | fiverr-demo-diffvault | Developer Tools | 65 | $15 / $35 / $75 |
| cairn | fiverr-demo-expense-ledger | Finance & Business | 71 | $15 / $40 / $90 |
| cadence | fiverr-demo-habit-tracker | Productivity | 63 | $15 / $40 / $90 |
| invoice | fiverr-demo-invoice-studio | Finance & Business | 58 | $15 / $40 / $90 |
| trellis | fiverr-demo-kanban-lite | Productivity | 71 | $15 / $40 / $90 |
| logprism | fiverr-demo-logprism | Data & Ops | 60 | $15 / $35 / $75 |
| markdown | fiverr-demo-markdown-deck | Design & Media | 61 | $15 / $40 / $90 |
| marklens | fiverr-demo-marklens | Data & Ops | 65 | $15 / $35 / $75 |
| drift | fiverr-demo-pomodoro-mixer | Productivity | 75 | $15 / $40 / $90 |
| cardmint | fiverr-demo-qr-card-studio | Design & Media | 77 | $15 / $40 / $90 |
| ratecraft | fiverr-demo-ratecraft | Developer Tools | 60 | $15 / $35 / $75 |
| glyph | fiverr-demo-regex-workbench | Developer Tools | 75 | $15 / $40 / $90 |
| folio | fiverr-demo-resume-studio | Landing & Portfolio | 70 | $15 / $40 / $90 |
| rillway | fiverr-demo-saas-landing | Landing & Portfolio | 30 | $15 / $40 / $90 |
| schemaforge | fiverr-demo-schemaforge | Developer Tools | 61 | $15 / $35 / $75 |

## Catalogue pipeline

`projects.json` holds the editorial copy, tags, gallery captions, recorded counts, package terms and preview paths. Edit it in two-space JSON. Keep the inventory in step with an intentional change of edition. Never edit `data.js` by hand. Only maintainers with the separate read-only source library need this command.

```sh
node scripts/build-catalog.mjs --source /data/home/kawaaoki-portfolio-v2/source/fiverr-templates
```

The builder compares all 18 folder names, matches each published product name to the README heading before the descriptor, checks the verification section and reads the gig terms from the listing or embedded README copy. It compares prices, exact scope lines, turnaround and revision counts. It copies and compares 142 files byte for byte, including 18 covers, 51 additional shots and 73 demo files. It recalculates totals, formats the JSON and writes a single assignment to `window.KAWAAOKI`. The page reads that object without loading JSON over the network.

Sixteen previews are interactive browser products. Tidemark shows the generated quality report. Markdown Deck Studio shows the generated presentation and includes a companion `demos/markdown/report.html`. The catalogue contains preview runtimes only. The complete Cardmint library includes four modules referenced from the page plus its CSV helper. Delivery scope depends on the tier, even when the preview shows the full tool.

`validate-catalog.mjs` needs only the shipped site. It checks the inventory and prices, counts, paths, PNG structure, links, rendering operations and full text tree. `verify-browser.mjs` launches Chromium over a debugging pipe, uses an ephemeral loopback port and deletes its temporary browser profile on exit. It verifies preview content on the local server, where the frames share the parent origin. A separate disk visit verifies the cards and covers.

### Estimator formula

1. Choose a product or category. Start with one page. Each extra page and each selected add-on counts as one scope unit.
2. With zero or one unit, use Basic and Standard as the lower and upper anchors. At two or more units, use Standard and Premium. For a category use the minimum lower and maximum upper price among its products.
3. Multiply both anchors by `1 + 0.15 × extra pages + 0.10 × add-ons`. Apply the pace factor of 0.90 for Relaxed, 1.00 for Standard or 1.35 for Rush.
4. Apply the Basic price floor and round each endpoint to the nearest USD. For example, CronLoom with two screens and standard delivery yields $17 – $40. The breakdown shows the anchors and both factors.

These multipliers are planning assumptions for a custom brief. A larger scope or a faster pace can exceed the listed packages. Reference estimate only — final quote after a short brief.

## Recorded checks

These counts come from the source READMEs. They describe prior product test runs. The separate catalogue suite below checks this edition.

| Category | Products | Recorded automated checks |
| --- | ---: | ---: |
| Developer Tools | 5 | 326 |
| Design & Media | 3 | 209 |
| Data & Ops | 3 | 177 |
| Finance & Business | 2 | 129 |
| Productivity | 3 | 209 |
| Landing & Portfolio | 2 | 100 |
| **Total** | **18** | **1,150** |

## Verification

Run in this directory using Node 22 and Chromium. The Bash wrapper executes the first three checks in order, without running the source builder. It needs no installation or external connection.

```sh
node --test tests/*.test.mjs
node scripts/validate-catalog.mjs
node scripts/verify-browser.mjs
./verify.sh
```

| Check | Result |
| --- | --- |
| Node | 13 passed, 0 failed |
| Catalogue | 18 projects, 0 issues and 0 text hits |
| Desktop | 18 covers, Developer Tools 5, cron 1, empty 0, reset 18, all four sorts and theme switching |
| Preview | All 18 frames loaded with title and body text, gallery and deep link checked |
| Scope | Five ranges, summary and FAQ checked |
| Mobile | Touch menu, one-column grid and full-height dialog, layout checks down to 320 px |
| Disk | 18 cards and covers |
| Browser audit | 0 non-local requests, 0 console or runtime errors |

The latest viewport PNGs are `desktop-home.png`, `desktop-grid.png` and `preview-modal.png` at 1440×900 and `mobile-home.png` at 390×844 in `screenshots/`. The phone is an emulated Chromium viewport at device scale 1. Native device behavior, other browser engines and a live Pages deployment have not been tested.
