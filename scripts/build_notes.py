"""Build the teaching PDFs in isolation and check the authors and worked example."""
import argparse
from pathlib import Path
import shutil
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[1] / "docs" / "Pharmacology"
CHECKS = {
    "inhalational_anesthesia": ("Dale", "Brown", "Connor", "3555939", "29931573", "1.005%", "0.202%"),
    "target_controlled_infusion": ("Bidkar", "Vandemoortele", "39391641", "35566617"),
}


def check_pdf(path, expected):
    if shutil.which("pdftotext"):
        text = subprocess.check_output(["pdftotext", str(path), "-"], text=True)
    else:
        import pymupdf
        with pymupdf.open(path) as doc:
            text = "".join(page.get_text() for page in doc)
    missing = [token for token in expected if token not in text]
    if missing or "[?]" in text:
        raise ValueError(f"{path}: missing {missing} or unresolved references")
    print(f"PASS {path.name} text")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Check committed PDFs without building")
    args = parser.parse_args()
    with tempfile.TemporaryDirectory() as output:
        for name, tokens in CHECKS.items():
            if not args.check:
                for _ in range(2):
                    subprocess.run(["pdflatex", "-halt-on-error", "-interaction=nonstopmode",
                                    "-output-directory", output, name + ".tex"], cwd=ROOT, check=True)
            check_pdf((ROOT if args.check else Path(output)) / (name + ".pdf"), tokens)
        if not args.check:
            for name in CHECKS:
                shutil.copyfile(Path(output) / (name + ".pdf"), ROOT / (name + ".pdf"))


if __name__ == "__main__":
    main()
