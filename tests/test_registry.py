import csv
import io
import copy
import json
from pathlib import Path
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
from registry_validation import validate_registry
from generate_presets import generated_files

DATA = json.loads((ROOT / 'docs/Pharmacology/drug_registry.json').read_text())


class RegistryTests(unittest.TestCase):
    def test_live(self):
        validate_registry(DATA)

    def test_audit_coverage(self):
        audit = generated_files()["docs/Pharmacology/parameter_audit.csv"]
        rows = list(csv.DictReader(io.StringIO(audit)))
        for drug in DATA["drugs"]:
            fields = [row["field"] for row in rows if row["drug"] == drug["id"]]
            expected = ["pk." + k for k in drug["pk"]]
            expected.extend(f"ranges[{i}]" for i in range(len(drug["ranges"])))
            if drug["tci"]:
                expected.extend(["tci.target", "tci.maxRate"])
            self.assertCountEqual(fields, expected)

    def test_rejects_invalid_data(self):
        for fields, value in [
            (("pk", "Cl"), -1), (("pk", "Vd1"), 0), (("pk", "Vd2"), 0),
            (("pk", "Q3"), float("inf")), (("pk", "ke0"), float("nan")),
            (("example", "bolus"), True), (("units", "conc"), "g/L"),
            (("units", "bolus"), "mg/hr"), (("units", "infusion"), "µg/kg"),
            (("ranges", 0, "low"), 20), (("ranges", 0, "unit"), "mg/kg"),
            (("tci", "targetType"), "other"), (("tci", "maxRate"), 0),
            (("tci", "target"), -1), (("provenance", "references", 0, "href"), "missing.pdf"),
            (("provenance", "references", 0, "href"), "https:///missing"),
            (("id",), DATA["drugs"][1]["id"]),
            (("provenance", "modelId"), DATA["drugs"][1]["provenance"]["modelId"]),
        ]:
            with self.subTest(fields=fields, value=value):
                data = copy.deepcopy(DATA)
                item = data["drugs"][0]
                for key in fields[:-1]:
                    item = item[key]
                item[fields[-1]] = value
                with self.assertRaises(ValueError):
                    validate_registry(data)

    def test_effect_site_requires_rate(self):
        data = copy.deepcopy(DATA)
        drug = data["drugs"][0]
        drug["tci"]["targetType"] = "ce"
        drug["pk"]["ke0"] = 0
        with self.assertRaises(ValueError):
            validate_registry(data)


if __name__ == '__main__':
    unittest.main()
