"""Run formatting, generated-data, link, and headless browser checks."""

import argparse
import functools
import http.server
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import threading
from collections import Counter
from html.parser import HTMLParser
from urllib.parse import unquote, urlsplit
from urllib.request import urlopen
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]


class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids, self.links, self.lines = [], [], []
        self.status = None
        self.collect = False

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if "id" in attrs:
            self.ids.append(attrs["id"])
        self.links.extend(attrs[k] for k in ("src", "href") if attrs.get(k))
        if tag == "body":
            self.status = attrs.get("data-result")
        if tag == "pre" and attrs.get("id") == "results":
            self.collect = True

    def handle_endtag(self, tag):
        if tag == "pre":
            self.collect = False

    def handle_data(self, data):
        if self.collect:
            self.lines.append(data)


def check_links(root=ROOT / "docs"):
    pages = {}
    for path in root.rglob("*.html"):
        page = Page()
        page.feed(path.read_text())
        pages[path.resolve()] = page
    errors = []
    for path, page in pages.items():
        errors.extend(
            f"{path}: duplicate ID {name}"
            for name, count in Counter(page.ids).items()
            if count > 1
        )
        for link in page.links:
            url = urlsplit(link)
            if url.scheme or url.netloc:
                continue
            if url.path:
                decoded = unquote(url.path)
                target = (
                    root / decoded.lstrip("/")
                    if decoded.startswith("/")
                    else path.parent / decoded
                ).resolve()
            else:
                target = path
            if not target.exists():
                errors.append(f"{path}: missing {link}")
            elif (
                url.fragment
                and target in pages
                and unquote(url.fragment) not in pages[target].ids
            ):
                errors.append(f"{path}: missing anchor {link}")
    if errors:
        raise RuntimeError("\n".join(errors))
    print("PASS local links, anchors, and IDs")


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def check_distribution():
    from package_site import package

    with tempfile.TemporaryDirectory(prefix="physio-site-") as work:
        output = Path(work) / "physio.zip"
        package(output)
        destination = Path(work) / "site"
        with ZipFile(output) as archive:
            archive.extractall(destination)
        check_links(destination)
        for file in (ROOT / "docs").rglob("*.html"):
            if not (destination / file.relative_to(ROOT / "docs")).is_file():
                raise RuntimeError(f"Page missing in distribution: {file}")
        for path in ("assets/js", "assets/css"):
            for file in (ROOT / "docs" / path).iterdir():
                if file.is_file() and not (destination / path / file.name).is_file():
                    raise RuntimeError(f"Asset missing in distribution: {file}")

    handler = functools.partial(QuietHandler, directory=str(ROOT / "docs"))
    with http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            base = f"http://127.0.0.1:{server.server_port}/"
            for path in ("", "Pharmacology/threecompartmentmodel.html",
                         "Pharmacology/csht_three_compartment_web_simulator.html",
                         "Pharmacology/inhalational_anesthesia.html",
                         "Respiratory/ventilator_simulator.html"):
                with urlopen(base + path, timeout=5) as response:
                    page = Page()
                    page.feed(response.read().decode())
                if not page.ids:
                    raise RuntimeError(f"Empty page at {path}")
        finally:
            server.shutdown()
    print("PASS site ZIP and docs-root HTTP smoke test")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--chrome", help="Chromium or Chrome executable")
    parser.add_argument("--suite", action="append", help="Suite name without .browser.html (repeatable)")
    args = parser.parse_args()
    os.chdir(ROOT)
    sys.path.insert(0, str(ROOT / "scripts"))
    subprocess.run([sys.executable, "scripts/generate_presets.py", "--check"], check=True)
    prettier = shutil.which("prettier")
    if not prettier:
        local = ROOT / "node_modules/.bin/prettier"
        prettier = str(local) if local.exists() else None
    if not prettier:
        raise RuntimeError("Install the formatter first: npm ci")
    patterns = [
        "README.md", "guides/*.md", "tests/*.mjs", "package*.json", ".prettierrc.json", ".github/workflows/*.yml",
        "docs/**/*.html", "docs/assets/css/*.css", "docs/assets/js/*.js",
        "docs/Pharmacology/drug_registry.json", "tests/*.html", "tests/*.js",
    ]
    subprocess.run([prettier, "--check", *patterns], check=True)
    check_links()
    check_distribution()
    browser = args.chrome or next(
        (path for name in ("chromium", "google-chrome", "google-chrome-stable")
         if (path := shutil.which(name))),
        None,
    )
    if not browser:
        raise RuntimeError("Install Chromium or Google Chrome to run the browser checks.")
    handler = functools.partial(QuietHandler, directory=str(ROOT))
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        suites = (
            "threecompartmentmodel.browser.html?long=1", "csht.browser.html",
            "site.browser.html", "recovery.browser.html",
            "editing.browser.html",
            "results.browser.html",
            "ventilation.browser.html",
            "ventilation_features.browser.html",
            "ventilation_events.browser.html",
            "ventilation_patient.browser.html",
        )
        if args.suite:
            unknown = set(args.suite) - {suite.split(".")[0] for suite in suites}
            if unknown:
                parser.error(f"Unknown suite(s): {sorted(unknown)}")
            suites = [s for s in suites if s.split(".")[0] in args.suite]
        failures = []
        for suite in suites:
            with tempfile.TemporaryDirectory(prefix="physio-browser-") as profile:
                command = [
                    browser, "--headless", "--no-sandbox", "--disable-gpu",
                    "--disable-dev-shm-usage", "--disable-breakpad",
                    "--disable-crash-reporter", f"--user-data-dir={profile}",
                    "--virtual-time-budget=30000", "--dump-dom",
                    f"http://127.0.0.1:{server.server_port}/tests/{suite}",
                ]
                result = subprocess.run(
                    command, capture_output=True, text=True, timeout=90
                )
                page = Page()
                page.feed(result.stdout)
                report = "".join(page.lines)
                if result.returncode or page.status != "passed":
                    failures.append(suite)
                    print(f"FAIL {suite}: {page.status}\n{report[-650:]}\n{result.stderr[-600:]}", flush=True)
                    continue
                count = sum(line.startswith("PASS ") for line in report.splitlines())
                print(f"PASS {suite}: {count} checks")
        if failures:
            raise RuntimeError(f"Failed suites: {failures}")
    finally:
        server.shutdown()
        server.server_close()


if __name__ == "__main__":
    try:
        main()
    except (RuntimeError, OSError, subprocess.SubprocessError) as error:
        print(error, file=sys.stderr)
        sys.exit(1)
