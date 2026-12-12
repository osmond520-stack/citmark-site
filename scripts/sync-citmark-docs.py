"""Refresh shared conversion markup in the public documentation pages."""
import argparse
from pathlib import Path
import re

from citmark_public import REASONS, actions, cards, section, title_html

ROOT = Path(__file__).resolve().parents[1]
PAGES = (
    "guides", "guides/what-is-geo", "guides/geo-vs-seo",
    "guides/best-ai-visibility-tools", "guides/check-if-chatgpt-mentions-your-brand",
    "guides/check-if-chatgpt-recommends-your-brand", "tools", "faq",
    "about", "methodology", "security", "help",
)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    title = title_html(("Get a baseline for", "your own brand."))
    slots = {
        "actions": actions(),
        "reasons": cards("Why teams choose CitMark", REASONS),
        "endcap": section(
            f'<div><h2 class="cm-section-title">{title}</h2>'
            '<p class="cm-note">See who gets named, what gets cited, and what to fix first.</p></div>' + actions(),
            "cm-card cm-p1-endcap",
        ),
    }
    for route in PAGES:
        path = ROOT / route / "index.html"
        source = result = path.read_text()
        for name, content in slots.items():
            pattern = re.compile(rf"(<!-- BEGIN public {name} -->)\n.*?\n(<!-- END public {name} -->)", re.S)
            result, count = pattern.subn(lambda match: f"{match[1]}\n{content}\n{match[2]}", result)
            if count != 1:
                parser.error(f"{path}: expected one public {name} block")
        if args.check and result != source:
            parser.error(f"{path}: run scripts/sync-citmark-docs.py")
        if result != source:
            path.write_text(result)


if __name__ == "__main__":
    main()
