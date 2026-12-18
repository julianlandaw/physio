"""Field-by-field audit. Comparators never supply live simulation values."""
import csv
import io

import json
from pathlib import Path

if __package__:
    from .registry_validation import PARAMETERS
else:
    from registry_validation import PARAMETERS

TOOLS = "https://pkpdtools.com/wp-content/uploads/2025/07/pkpdbook.pdf"
DEX = "https://pmc.ncbi.nlm.nih.gov/articles/PMC7692360/"
REVIEWED = "2026-12-18"
# Each tuple is (source, locator, original value and unit, conversion, comparator
# in site units). These are comparisons only. Historical derivations are unknown.
MARSH = {
    "Vd1": ("4.8", "0.228 L/kg", "multiply by 1000", 228),
    "Vd2": ("4.8, 4.10, 4.12", "k12 0.112 and k21 0.055 /min", "228 * k12/k21", 228*.112/.055),
    "Vd3": ("4.8, 4.11, 4.13", "k13 0.0419 and k31 0.0033 /min", "228 * k13/k31", 228*.0419/.0033),
    "Cl": ("4.8, 4.9", "k10 0.119 /min", "228 * k10", 228*.119),
    "Q2": ("4.8, 4.10", "k12 0.112 /min", "228 * k12", 228*.112),
    "Q3": ("4.8, 4.11", "k13 0.0419 /min", "228 * k13", 228*.0419),
}


def comparator(name, key):
    if name == "propofol" and key in MARSH:
        loc, original, conversion, value = MARSH[key]
        return TOOLS + "#page=30", "PropMarsh equations " + loc, original, conversion, value
    if name == "remifentanil":
        values = (5.1, 9.82, 5.42, 2.6, 2.05, .076, .595)
        source = TOOLS + "#page=32"
        loc = f"RemiMinto equation 4.{44 + PARAMETERS.index(key)}, age 40 y, LBM 55 kg"
    elif name == "dexmedetomidine" and key != "ke0":
        values = (25.2, 34.4, 65.4, .897, 1.68, .62)
        source, loc = DEX, "Universal model table 1, reference size 70 kg"
    else:
        return ("", "No confirmed publication mapping", "", "", None)
    value = values[PARAMETERS.index(key)]
    if key == "ke0":
        return source, loc, f"{value} /min", "none", value
    unit = "L" if key.startswith("V") else "L/min"
    return source, loc, f"{value} {unit}", "multiply by 1000 / 70 kg", value * 1000 / 70


def historical_ranges():
    # Use this archive only for evidence of prior use. It never supplies model inputs.
    path = Path(__file__).resolve().parents[1] / "docs/Pharmacology/CoPilotHelp/drug-presets.json"
    archive = json.loads(path.read_text())
    return {
        (drug["id"], row["purpose"]): (i, row["text"])
        for drug in archive["drugs"]
        for i, row in enumerate(drug["therapeutic"].get("targets", []))
    }


def audit_csv(registry):
    archive = historical_ranges()
    output = io.StringIO()
    writer = csv.writer(output, lineterminator="\n")
    writer.writerow(["drug", "model_revision", "reviewed", "site_source", "field", "site_value",
                     "site_unit", "assumptions", "comparison_source", "table_or_equation",
                     "original", "conversion", "comparison_in_site_units", "finding"])
    for drug in registry["drugs"]:
        name = drug["id"]
        prefix = [name, drug["revision"], REVIEWED, "drug_registry.json"]
        for key in PARAMETERS:
            unit = "mL/kg" if key.startswith("V") else "/min" if key == "ke0" else "mL/kg/min"
            actual = drug["pk"][key]
            source, loc, original, conversion, value = comparator(name, key)
            finding = "Illustrative, original source and conversion unverified"
            if value is not None:
                finding = ("Numerical match" if abs(actual - value) < 1e-10 else "Different value")
                finding += ", historical derivation unverified"
            writer.writerow([*prefix, "pk." + key, actual, unit, drug["provenance"]["notes"],
                             source, loc, original, conversion,
                             "" if value is None else round(value, 8), finding])
        for index, band in enumerate(drug["ranges"]):
            prior = archive.get((name, band["label"]))
            expected = f"{band['low']:g}–{band['high']:g} {band['unit']}"
            match = prior and prior[1] == expected
            writer.writerow([
                *prefix, f"ranges[{index}]", f"{band['low']} to {band['high']}",
                band["unit"], band["label"],
                "CoPilotHelp/drug-presets.json" if prior else "",
                f"{name}.therapeutic.targets[{prior[0]}]" if prior else "No historical match",
                prior[1] if prior else "", "none" if match else "",
                expected if match else "",
                ("Exact historical match. " if match else "No exact historical match. ")
                + "Illustrative only, both endpoints unverified against publications",
            ])
        if drug["tci"]:
            for field, unit in (("target", "conc"), ("maxRate", "infusion")):
                writer.writerow([*prefix, "tci." + field, drug["tci"][field], drug["units"][unit],
                                 drug["tci"]["targetType"], "", "Site example", "", "", "",
                                 "Illustrative controller input, unverified"])
    return output.getvalue()
