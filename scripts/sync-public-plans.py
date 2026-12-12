"""Materialize shared plan cards and the comparison table in static HTML."""
import argparse
import re
from pathlib import Path
from textwrap import dedent

ROOT = Path(__file__).resolve().parents[1]
TEMPLATE = (ROOT / "_templates/citmark-plans.html").read_text().rstrip()


def region(name):
    return re.compile(rf"^([ ]*)<!-- BEGIN {name} -->\n(.*?)^\1<!-- END {name} -->", re.M | re.S)


def fill_region(source, name, content, parser, page):
    def render(match):
        indent = match.group(1)
        lines = [indent + line if line else "" for line in content.splitlines()]
        return "\n".join([indent + f"<!-- BEGIN {name} -->", *lines, indent + f"<!-- END {name} -->"])

    result, count = region(name).subn(render, source)
    if count != 1:
        parser.error(f"{page}: expected one {name} block")
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Check generated markup without writing.")
    args = parser.parse_args()
    disclosure = region("comparison disclosure").search(TEMPLATE)
    table = region("comparison table").search(TEMPLATE)
    if not disclosure or not table:
        parser.error("the plans template must contain a comparison disclosure and table")

    home_plans = re.sub(r"^[ ]*<!-- (?:BEGIN|END) comparison (?:disclosure|table) -->\n", "", TEMPLATE, flags=re.M)
    full_page_plans = (TEMPLATE[:disclosure.start()].rstrip() + "\n" + TEMPLATE[disclosure.end():].lstrip())
    home_plans = home_plans.replace("{{snapshot_step}}", '<p class="home-pricing-step">Step 1 · Start with a $29 baseline</p>')
    home_plans = home_plans.replace("{{growth_description}}", '<span class="home-pricing-step">Step 2 · Ongoing growth subscription</span>')
    full_page_plans = full_page_plans.replace("{{snapshot_step}}", "")
    full_page_plans = full_page_plans.replace("{{growth_description}}", "Improve the pages buyers find.")
    pages = {
        "preview/homepage/index.html": [
            ("shared pricing", home_plans.replace("{{team_access_href}}", "/contact/")),
        ],
        "pricing/index.html": [
            ("shared pricing", full_page_plans.replace("{{team_access_href}}", "mailto:support@citmark.com?subject=CitMark%20Team%20access")),
            ("shared comparison", dedent(table.group(2)).rstrip()),
        ],
    }
    for page, components in pages.items():
        path = ROOT / page
        source = result = path.read_text()
        for name, content in components:
            result = fill_region(result, name, content, parser, page)
        if result != source:
            if args.check:
                parser.error(f"{page}: run scripts/sync-public-plans.py")
            path.write_text(result)


if __name__ == "__main__":
    main()
