<!--
Copyright (c) 2026 Julian W. Landaw
SPDX-License-Identifier: MIT
-->

# Physio

Physio is a static educational website for physiology and pharmacology. Its `docs/` directory contains the published site, interactive respiratory and pharmacokinetic simulations, supporting teaching material, visual assets, parameter data, and local copies of browser libraries.

The project is intended for teaching and exploration. It is not clinical decision-support software and does not provide patient-specific treatment or dosing advice.

## Run locally

Serve the site with Python 3 from the repository root.

```bash
python3 -m http.server 8000 --directory docs
```

Start at [Physio home](http://localhost:8000/) or open a simulator directly.

| Simulator                                                                                                   | First experiment                                        |
| ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| [Mechanical ventilation](http://localhost:8000/Respiratory/ventilator_simulator.html)                       | Compare expiratory time at I:E 2:1 and 1:2.             |
| [Three-compartment PK](http://localhost:8000/Pharmacology/threecompartmentmodel.html)                       | Compare plasma and effect-site peaks after a bolus.     |
| [Context-sensitive decrement](http://localhost:8000/Pharmacology/csht_three_compartment_web_simulator.html) | Follow the 50% line as infusion duration increases.     |
| [Inhalational anesthesia](http://localhost:8000/Pharmacology/inhalational_anesthesia.html)                  | Inspect signed gas exchange after vaporizer switch-off. |

Use fictional examples only. Ventilator links include settings and model weight. Draft recovery can store a valid regimen in the browser. Drug parameters, ranges and TCI examples are illustrative and remain unverified.

## Repository map

- `docs/` contains the static pages, local scripts, styles, teaching materials and archives.
- [Models and teaching material](guides/models.md) describes the equations, assumptions, [parameter audit](guides/models.md#parameter-audit) and file layout.
- [Development and testing](guides/development.md) covers the scripts, browser suites, PDF builds, dependencies and release archive.

## Check or package a checkout

Use Node.js 22, Python 3.10 or later, and Chromium or Chrome.

```bash
npm ci
npm run test:engines
npm run check
npm run package
```

The quick engine suite also runs within `npm run check`. Packaging creates `dist/physio.zip` using [the publication list](scripts/site-files.txt). The original reference archives stay in the checkout.

## Clinical and scientific limitations

All simulations are educational visualizations. They do not replace prescribing information, local policy, validated clinical dosing tools, clinician judgment, or patient-specific assessment. Drug-preset parameters and therapeutic ranges can have population- and context-specific limitations. Verify the relevant source material before relying on a model for teaching, research, or clinical discussion.

## License and copyright

Copyright © 2026 Julian W. Landaw. Original project code is available under the [MIT License](LICENSE).

Original maintained source files use short SPDX headers:

```text
Copyright (c) 2026 Julian W. Landaw
SPDX-License-Identifier: MIT
```

Third-party libraries, themes, fonts, reference PDFs, and other external material retain their own notices and licenses. The MIT license does not remove those obligations.
