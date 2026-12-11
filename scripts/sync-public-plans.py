"""Materialize shared pricing markup in the static HTML pages."""
import argparse
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
COMPONENT = (ROOT / "_templates/citmark-plans.html").read_text().rstrip()
MARKERS = re.compile(r"^([ ]*)<!-- BEGIN shared pricing -->\n.*?^\1<!-- END shared pricing -->", re.M | re.S)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Check generated markup without writing.")
    args = parser.parse_args()
    for page in ("preview/homepage/index.html", "pricing/index.html"):
        path = ROOT / page
        source = path.read_text()

        def render(match):
            indent = match.group(1)
            lines = [indent + line if line else "" for line in COMPONENT.splitlines()]
            return "\n".join([indent + "<!-- BEGIN shared pricing -->", *lines, indent + "<!-- END shared pricing -->"])

        result, count = MARKERS.subn(render, source)
        if count != 1:
            parser.error(f"{page}: expected one shared pricing block")
        if args.check and result != source:
            parser.error(f"{page}: run scripts/sync-public-plans.py")
        if not args.check and result != source:
            path.write_text(result)


if __name__ == "__main__":
    main()
