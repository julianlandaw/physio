# Development and tests

- Use the page-specific HTML, CSS, and JavaScript for interface/model work.
- Keep solver or parameter changes separate from presentation-only changes when possible.
- Preserve vendor files and third-party license notices.
- Preserve source PDFs and generated artifacts unless the task explicitly calls for changing them.
- Open affected pages in a browser after changes; run `git diff --check` to catch whitespace errors.
- Formatting follows `.prettierrc.json`; `.prettierignore` excludes vendor libraries and reference material. Use Prettier 3 to format maintained HTML, CSS, JavaScript, tests, and this guide.
- Browser checks are in `tests/threecompartmentmodel.browser.html` (add `?long=1` for full TCI import, paging, and file round-trips) and `tests/csht.browser.html` (responsive charts and calculation checks). Serve the repository root to open these test pages; each reports PASS/FAIL results.
- `tests/site.browser.html` checks mobile navigation, theme persistence, both interactive lessons, the homepage handoff to CSHT, both legacy ventilator redirects and the inhalational chart controls.
- `tests/recovery.browser.html` checks timed targets, exact TCI replay, file compatibility, and local recovery across reloads, including invalid edits and unavailable storage.
- `tests/editing.browser.html` checks shared validation, timeline editing, offscreen error navigation, Undo/Redo, history limits, and recovery at the current history position. It also runs `tests/engine.worker.js` to verify analytical solutions and TCI replay with no document or application UI loaded.
- `tests/results.browser.html` checks cache reuse, chart-only updates, cursor values, results CSV data and metadata, TCI status, physical replay comparison, and provenance round-trips. Standalone engine checks also verify cumulative dose and sampling around bolus discontinuities.
- `tests/ventilation.browser.html` checks the unified interface, validation, mode switching without navigation, target retention, shared-URL restoration, baselines, chart-only updates, presets, and mobile layout. Its standalone worker checks analytical phase solutions, boundary handling, volume conservation, pressure measurements, short time constants, partial breaths, and air trapping.
- `tests/ventilation_features.browser.html` checks I:E defaults, ratio parsing, timing entry, playback, loop inspection, annotations, aligned comparisons and continued CO₂ starts. The ventilation worker also audits CO₂ mass balance, washout, production changes, zero/tiny dead space, high-flow steps and sensor continuity.
- `tests/ventilation_patient.browser.html` checks adult/child preview and application, validation, mode switching, mL/kg, shared links, sized acute references, presets, Reset and mobile layout. Its independent worker checks age interpolation, size scaling, an analytical PC fit, idempotence, opt-out behavior, fixed Ti and gas conservation across child-sized events.
- `tests/ventilation_events.browser.html` checks event controls in both modes, all added clinical references and sources, immediate onset/recovery, playback history, validation, mode switching, shared URLs and mobile layout. Its independent worker checks analytical pressure-limited delivery, event-boundary continuity, regional/common obstruction, reduced pulmonary delivery, metabolic/absorbed/inspired CO₂ sources, compliance changes, zero severity, CO₂ mass balance and sampling convergence.

Install Node.js 22 or later, Python 3, and Chromium or Google Chrome. From the repository root, run:

```bash
npm ci
npm run check
```

This runs registry mutation tests, numerical fixtures, distribution checks, formatting, generated presets, local links and anchors, duplicate IDs, and all ten browser suites, including the full-length TCI tests. It serves the repository temporarily on localhost and uses a separate browser profile for each suite. `npm run format` formats maintained source files. GitHub Actions runs the same checks for pushes and pull requests using `.github/workflows/checks.yml`.

The simulator uses classic script modules so it also works when opened directly from disk. Numerical tests can load Math.js, the unit module, and the engine independently; UI modules access their shared declarations after application initialization. Keep numerical functions independent of form fields and pass units and patient weight explicitly. Run the browser suites through HTTP because the test harnesses use fetch and workers.

## Focused checks

```bash
npm run test:engines
python3 tests/test_registry.py
python3 tests/browser_checks.py --chrome /path/to/chromium --suite results --suite site
python3 scripts/generate_presets.py --check
git diff --check
```

`tests/engines.mjs` runs the classic worker fixtures in isolated Node workers. `tests/models.worker.js` checks inhalational balance, bounds, switch timing and convergence. It compares every preset's derived constants and both half-time implementations after 1, 60 and 300 minutes. Each case starts empty with constant infusion and no bolus. Agreement measures internal consistency only.

Edit `docs/Pharmacology/drug_registry.json` for presets, run `python3 scripts/generate_presets.py` and review all generated changes. Give commits a short subject naming the model and the expected change in output. For numerical changes include a scenario, prior and new values, units, and the regression test. Keep historical sources and third-party notices intact.

## Teaching notes

Install pdfLaTeX with the base and recommended LaTeX packages, and either Poppler's `pdftotext` or Python's PyMuPDF. The pharmacology sources share `docs/Pharmacology/references.tex`, keyed by PMID or label ID. Keep this file alongside both sources. Build twice for cross-references using the script below. It validates author names, identifiers and washout values before replacing either PDF.

```bash
python3 scripts/build_notes.py
python3 scripts/build_notes.py --check
```

The second command only reads the committed PDFs. The respiratory discussion is a separate source document. Compile `docs/PhysiologyDiscussion/Physiology.tex` with pdfLaTeX. Run both notebook cells with NumPy and Matplotlib and save the figures after changing the model. Pressure includes PEEP and volume is measured above equilibrium at PEEP.

## Browser dependencies

[SHA-256 checksums](../scripts/browser-dependencies.sha256) cover the browser files independently of the formatter lockfile. The published JavaScript runs offline. These are the upstream locations for the checked-in copies.

| Component                                 | Upstream and local files                                                                                                                     | Notices                                                             |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| Math.js 15.3.0                            | [npm package](https://www.npmjs.com/package/mathjs/v/15.3.0), `lib/browser/math.js` copied to `docs/assets/js/math.js`                       | `mathjs.LICENSE.txt` and `math.js.LICENSE.txt` alongside the bundle |
| Plotly.js Basic 4.3.1                     | [npm package](https://www.npmjs.com/package/plotly.js-basic-dist-min/v/4.3.1), `plotly-basic.min.js` copied to `docs/assets/js/plotly.js`    | `plotly.js.LICENSE.txt` and the embedded MIT notice                 |
| IBM Plex Sans 5.3.1                       | `@fontsource-variable/ibm-plex-sans`, Latin variable weight, upright                                                                         | SIL OFL 1.1 in `docs/assets/fonts/ibm-plex-sans-LICENSE.txt`        |
| Source Serif 4 5.3.2                      | `@fontsource-variable/source-serif-4`, Latin variable weight, upright and italic                                                             | SIL OFL 1.1 in `docs/assets/fonts/source-serif-4-LICENSE.txt`       |
| Archived Steller                          | [DevCRUD](https://devcrud.com/), locally pruned 2019 theme in `assets/css/steller.css`, upstream SCSS under `assets/scss`                    | Original header retained                                            |
| Archived jQuery 3.4.1 and Bootstrap 4.3.1 | [jQuery](https://code.jquery.com/jquery-3.4.1.js) and [Bootstrap](https://github.com/twbs/bootstrap/releases/tag/v4.3.1) in `assets/vendors` | Embedded notices retained in the archive                            |

The homepage and lessons use `site.css` and `navigation.js`. All seven pages share the fonts, colors and focus styles in `design.css`. `theme.js` reads the light or dark preference from `physio.theme` when local storage is available. It sends `physio:theme` to refresh canvas and Plotly colors. The SVG plots use CSS variables. The Steller and Bootstrap source files remain in the repository for reference.

The three-compartment and inhalational simulators use scatter traces supported by Plotly Basic. To upgrade, obtain a pinned upstream release, compare its notices, replace the bundle and license files together, and record new hashes. From `docs/` use `sha256sum -c ../scripts/browser-dependencies.sha256` to verify. Run the numerical and browser suites, including log axes, chart resizing, keyboard inspection, printing and direct-disk fallback. Check JavaScript transfer sizes separately from archive size.

## Distribution

`npm run package` builds `dist/physio.zip`. The ZIP has `index.html` at its root and includes the project license. The [manifest](../scripts/site-files.txt) lists paths relative to `docs/`. Add new pages, downloadable files, worker dependencies and styles there. CI checks local links including PDFs in the checkout and extracted ZIP, exercises the four entry points with `docs/` as the HTTP root, and attaches the ZIP to the workflow run.

The archive excludes `Pharmacology/DrugModels/` (roughly 103 MiB), `Pharmacology/CoPilotHelp/`, the three spiral-wave media files (roughly 26 MiB), historical vendor scripts and SCSS. These remain at their original paths in the repository. Direct publication of the entire `docs/` tree still includes them. Use the ZIP for a smaller distribution. Check old externally distributed reference URLs before changing a live deployment.
