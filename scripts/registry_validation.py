"""Validate the complete authoring document before writing any generated files."""
import math
import re
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1] / "docs" / "Pharmacology"
MASS = ("mg", "µg", "ng")
CONCENTRATIONS = {f"{m}/mL" for m in MASS}
BOLUSES = {m + suffix for m in MASS for suffix in ("", "/kg")}
UNITS = {"conc": CONCENTRATIONS, "bolus": BOLUSES,
         "infusion": {f"{b}/{t}" for b in BOLUSES for t in ("min", "hr")}}
PARAMETERS = ("Vd1", "Vd2", "Vd3", "Cl", "Q2", "Q3", "ke0")


def require(condition, field):
    if not condition:
        raise ValueError(f"Invalid or missing {field}")


def strings(obj, fields, path):
    require(isinstance(obj, dict), path)
    for key in fields:
        value = obj.get(key)
        require(isinstance(value, str) and value.strip() and len(value) <= 2000,
                f"{path}.{key}")


def number(obj, field, path, positive=False):
    value = obj.get(field)
    require(type(value) in (int, float) and math.isfinite(value) and
            (value > 0 if positive else value >= 0), f"{path}.{field}")
    return value


def validate_reference(ref, path):
    strings(ref, ("title", "href", "role"), path)
    url = urlsplit(ref["href"])
    if url.scheme or url.netloc:
        require(url.scheme == "https" and url.hostname and not url.username, path)
    else:
        require(ref["href"] in ("drug_registry.json", "druginfo.txt", "parameter_audit.csv")
                and (ROOT / url.path).is_file(), path)


def validate_registry(registry):
    drugs = registry.get("drugs")
    require(isinstance(drugs, list) and drugs, "drugs")
    ids, models = set(), set()
    for i, drug in enumerate(drugs):
        strings(drug, ("id", "label", "group", "note"), f"drugs[{i}]")
        name = drug["id"]
        require(re.fullmatch(r"[a-z][a-z0-9_-]*", name) and name not in ids, f"{name}.id")
        ids.add(name)
        prov = drug.get("provenance")
        strings(prov, ("modelId", "modelName", "populationAssumptions", "reviewStatus", "notes"), name)
        require(prov["modelId"] not in models, f"{name}.modelId")
        models.add(prov["modelId"])
        refs = prov.get("references")
        require(isinstance(refs, list) and 1 <= len(refs) <= 20, f"{name}.references")
        for ref in refs:
            validate_reference(ref, f"{name}.references")
        units = drug.get("units")
        strings(units, UNITS, name)
        for field, choices in UNITS.items():
            require(units[field] in choices, f"{name}.units.{field}")
        pk = drug.get("pk")
        require(isinstance(pk, dict) and set(pk) == set(PARAMETERS), f"{name}.pk")
        for field in PARAMETERS:
            number(pk, field, name, positive=field in ("Vd1", "Cl"))
        for region in ("2", "3"):
            v, q = pk["Vd" + region], pk["Q" + region]
            require((v > 0) == (q > 0), f"{name}.Q{region}/Vd{region}")
            require(math.isfinite(q / pk["Vd1"]) and (not v or math.isfinite(q / v)),
                    f"{name}.k{region}")
        require(math.isfinite(pk["Cl"] / pk["Vd1"]), f"{name}.k10")
        ex = drug.get("example")
        require(isinstance(ex, dict), f"{name}.example")
        for field in ex:
            require(field in ("bolus", "infusion", "bolusMinutes", "infusionMinutes", "finalMinutes"),
                    f"{name}.example.{field}")
            value = number(ex, field, name, positive=field == "finalMinutes")
            require(field != "finalMinutes" or value <= 1440, f"{name}.finalMinutes")
        tci = drug.get("tci")
        if tci is not None:
            strings(tci, ("targetType", "note"), name)
            require(tci["targetType"] in ("cp", "ce") and
                    (tci["targetType"] != "ce" or pk["ke0"] > 0), f"{name}.targetType")
            for field in ("target", "maxRate"):
                number(tci, field, name, positive=True)
        require(isinstance(drug.get("ranges"), list), f"{name}.ranges")
        for band in drug["ranges"]:
            strings(band, ("label", "color", "unit"), name)
            require(band["unit"] in CONCENTRATIONS and re.fullmatch(r"#[\da-fA-F]{6}", band["color"]),
                    f"{name}.range units or color")
            require(number(band, "low", name) < number(band, "high", name), f"{name}.range order")
