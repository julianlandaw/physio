"""Create a static site ZIP from a reviewed list, preserving the source tree."""
import hashlib
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

SCRIPTS = Path(__file__).resolve().parent
ROOT = SCRIPTS.parent
DOCS = ROOT / "docs"


def verify_dependencies():
    for line in (SCRIPTS / "browser-dependencies.sha256").read_text().splitlines():
        digest, file = line.split("  ", 1)
        if hashlib.sha256((DOCS / file).read_bytes()).hexdigest() != digest:
            raise ValueError(f"Browser dependency checksum mismatch: {file}")
    print("PASS browser dependency checksums")


def package(output):
    verify_dependencies()
    files = (SCRIPTS / "site-files.txt").read_text().splitlines()
    if len(files) != len(set(files)):
        raise ValueError("Duplicate path in site manifest")
    for file in files:
        path = DOCS / file
        if not path.is_file() or not path.resolve().is_relative_to(DOCS):
            raise ValueError(f"Invalid site file: {file}")
    with ZipFile(output, "w", ZIP_DEFLATED) as archive:
        archive.write(ROOT / "LICENSE", "LICENSE")
        for file in files:
            archive.write(DOCS / file, file)
    print(f"Packaged {len(files)} site files and LICENSE ({output.stat().st_size:,} bytes)")


if __name__ == "__main__":
    dest = ROOT / "dist"
    dest.mkdir(exist_ok=True)
    package(dest / "physio.zip")
