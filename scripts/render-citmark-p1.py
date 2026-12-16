"""Build the English product, comparison, and benchmark pages. Use --check in CI."""
import argparse
import hashlib
import json
import re
from html import escape
from pathlib import Path
from urllib.parse import urlencode

from citmark_public import ENGINES, REASONS, actions, cards, heading, section, title_html

ROOT = Path(__file__).resolve().parents[1]


def stamp(asset):
    """Content stamp for a repo asset (?v=<md5[:10]>), the same scheme as
    scripts/stamp-assets.mjs. Computed at render time so generated pages can
    never ship a bare or stale asset URL."""
    return hashlib.md5((ROOT / asset).read_bytes()).hexdigest()[:10]
BOARD = "/ai-visibility-leaderboard/cross-border-consumer-brands/"
QUESTIONS = BOARD + "open-questions/"
REVIEWED = "2026-12-12"
PRODUCT_LINKS = [
    ("/product/monitoring/", "Visibility monitoring"),
    ("/product/win-citations/", "Win citations"),
    ("/product/fix-a-bad-mention/", "Fix a bad mention"),
    ("/product/ai-readiness/", "AI readiness"),
]

def link(href, label):
    return f'<a href="{escape(href)}">{escape(label)}</a>'


def format_metrics(values):
    items = "".join(
        f'<div class="cm-card cm-benchmark-stat"><dt class="cm-eyebrow">{escape(label)}</dt>'
        f'<dd><strong class="cm-data-number">{escape(value)}</strong><span class="cm-note">{escape(detail)}</span></dd></div>\n'
        for label, value, detail in values
    )
    return f'<dl class="cm-grid-three cm-card-grid cm-p1-metrics">\n{items}</dl>'


def table(columns, rows, label, *, stacked=False, marker=""):
    cells = "".join(f'<th role="columnheader" scope="col">{escape(name)}</th>' for name in columns)
    body = []
    for row in rows:
        column = 0
        values = []
        for cell in row:
            value, span = (cell["html"], cell["span"]) if isinstance(cell, dict) else (cell, 1)
            colspan = f' colspan="{span}"' if span > 1 else ""
            values.append(f'<td role="cell"{colspan} data-label="{escape(columns[column])}">{value}</td>')
            column += span
        if column != len(columns):
            raise ValueError(f"Wrong number of columns in {label}")
        body.append('<tr role="row">' + "".join(values) + "</tr>")
    classes = " cm-p1-table-stacks" if stacked else ""
    return (
        f'<div class="cm-card cm-p1-table"><table role="table" aria-label="{escape(label)}" class="{classes.strip()}"{marker}>'
        f'<thead role="rowgroup"><tr role="row">{cells}</tr></thead><tbody role="rowgroup">\n' + "\n".join(body) + "\n</tbody></table></div>"
    )


def layout(route, kind, label, title, deck, metadata, detail, *, intro="", hero_note="", benchmark=False):
    canonical = "https://citmark.com" + route
    seo_title = escape(metadata["title"])
    description = escape(metadata["description"])
    hero = (
        '<section class="cm-hero" aria-labelledby="page-title">\n'
        f'<p class="cm-eyebrow">{escape(label)}</p><h1 id="page-title">{title_html(title)}</h1>\n'
        f'<p class="cm-hero-deck">{escape(deck)}</p>{actions()}{hero_note}\n</section>'
    )
    end_title = ("See what AI says about", "your brand.") if benchmark else ("Find the next fix", "for your brand.")
    end_note = "See who gets named, what gets cited, and what to change first."
    editorial = kind in {"product", "compare"}
    reasons = editorial_rows("Why teams choose CitMark", REASONS) if kind == "product" else cards("Why teams choose CitMark", REASONS)
    if kind == "compare":
        end_title = ("Start with", "your own baseline.")
        end_note = "Get 225 runs for $29. Apply the full $29 once toward Growth within 30 days."
        reasons = ""
    endcap = section(
        f'<div><h2 class="cm-section-title">{title_html(end_title)}</h2>'
        f'<p class="cm-note">{end_note}</p></div>' + actions(),
        "cm-p1-endcap cm-editorial-endcap" if editorial else "cm-card cm-p1-endcap",
    )
    editorial_css = f'  <link rel="stylesheet" href="/assets/citmark-editorial.css?v={stamp("assets/citmark-editorial.css")}">\n' if editorial else ""
    return f"""<!doctype html>
<html lang="en" data-cm-page="{kind}" data-cm-theme="light">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{seo_title}</title>
  <meta name="description" content="{description}">
  <link rel="canonical" href="{canonical}">
  <meta property="og:type" content="website">
  <meta property="og:title" content="{seo_title}">
  <meta property="og:description" content="{description}">
  <meta property="og:url" content="{canonical}">
  <meta property="og:image" content="https://citmark.com/og.jpg">
  <link rel="stylesheet" href="/assets/fonts/fonts-v2.css?v={stamp("assets/fonts/fonts-v2.css")}">
  <link rel="stylesheet" href="/assets/citmark-design.css?v={stamp("assets/citmark-design.css")}">
  <link rel="stylesheet" href="/assets/citmark-components.css?v={stamp("assets/citmark-components.css")}">
  <link rel="stylesheet" href="/assets/citmark-public.css?v={stamp("assets/citmark-public.css")}">
  <link rel="stylesheet" href="/assets/citmark-p1.css?v={stamp("assets/citmark-p1.css")}">
{editorial_css}  <script src="/assets/citmark-theme.js?v={stamp("assets/citmark-theme.js")}"></script>
  <script type="module" src="/assets/citmark-public.js?v={stamp("assets/citmark-public.js")}"></script>
  <script type="module" src="/assets/citmark-p1.js?v={stamp("assets/citmark-p1.js")}"></script>
</head>
<body>
  <!-- Generated by scripts/render-citmark-p1.py -->
  <main class="cm-shell cm-p1" id="main">
{hero}
{intro}
{reasons}
{detail}
{endcap}
  </main>
</body>
</html>
"""


def related(items, label="Keep exploring"):
    links = "".join(f"<li>{link(href, name)}</li>" for href, name in items)
    return section(heading(label) + f'<ul class="cm-p1-links">{links}</ul>')


def faq(questions):
    disclosures = "".join(
        f'<details class="cm-disclosure"><summary>{escape(question)}'
        '<span class="disclosure-icon" aria-hidden="true"></span></summary>'
        f'<div><p>{escape(answer)}</p></div></details>\n'
        for question, answer in questions
    )
    return section(heading("Common questions") + disclosures, "cm-editorial-faq")


def editorial_rows(title, entries):
    items = "".join(
        f'<li class="cm-editorial-row"><span class="cm-editorial-label" aria-hidden="true">{index:02}</span>'
        f'<h3>{escape(name)}</h3><p class="cm-note">{escape(body)}</p></li>'
        for index, (name, body) in enumerate(entries, 1)
    )
    return section(heading(title) + f'<ol class="cm-editorial-rows">{items}</ol>')


def product_intro(data):
    example = data["example"]
    observation = "".join(
        f'<div><dt>{escape(label)}</dt><dd>{escape(value)}</dd></div>'
        for label, value in example["rows"]
    )
    return section(
        '<div><p class="cm-eyebrow">In practice</p>'
        + heading(data["section"])
        + f'<p class="cm-note">{escape(example["lead"])}</p></div>'
        + '<figure class="cm-editorial-figure">'
        + f'<figcaption class="cm-eyebrow">{escape(example["caption"])}</figcaption>'
        + f'<dl>{observation}</dl><p class="cm-note">{escape(example["note"])}</p></figure>',
        "cm-editorial-split cm-product-example",
    ) + editorial_rows("How it works", data["cards"])


def products(records):
    for slug, data in records.items():
        route = f"/product/{slug}/" if slug else "/product/"
        title = data["title"]
        description = data["description"]
        metadata = {"title": f'{data["label"]} — CitMark', "description": description}
        intro = product_intro(data)
        links = [(href, label) for href, label in PRODUCT_LINKS if href != route]
        links += [("/sample-report/", "Open the sample report"), ("/pricing/", "See plans and exact prices")]
        yield route, layout(route, "product", data["label"], title, description, metadata, faq(data["faqs"]) + related(links), intro=intro)


def comparison_summary(vendor, context):
    rows = [
        ("Start with $29", "Get a 225-run baseline. Apply the full $29 once toward Growth within 30 days."),
        ("Five engines. No engine fees.", "All five standard engines come with every CitMark plan."),
        ("Publish a rewrite. Re-test it.", "Growth delivers English copy ready to publish and re-runs the same buyer questions to measure what changed."),
    ]
    topics = ("Entry", "Coverage", "Follow-through")
    other = "".join(
        f'<li><span class="cm-eyebrow">{topic}</span><p>{escape(note)}</p></li>'
        for topic, note in zip(topics, context)
    )
    citmark = "".join(
        f'<li><span class="cm-eyebrow">{topic}</span><h4>{escape(title)}</h4><p>{escape(benefit)}</p></li>'
        for topic, (title, benefit) in zip(topics, rows)
    )
    return (
        '<section class="cm-p1-section cm-compare-bottom-line" aria-labelledby="bottom-line" data-reveal>'
        '<p class="cm-eyebrow">Bottom line</p><h2 class="cm-section-title" id="bottom-line">What happens after the first measurement?</h2>'
        '<div class="cm-editorial-split cm-compare-workflow">'
        f'<article class="cm-compare-other"><h3>{escape(vendor)}</h3><ul>{other}</ul></article>'
        f'<article class="cm-compare-citmark"><h3>CitMark</h3><ul>{citmark}</ul></article>'
        '</div></section>'
    )


def comparison_matrix(records, *, overview=False):
    rows = [
        ("Entry price", "$29 one-time Deep Diagnosis. Growth $99/mo or Quarterly ($249 / 90 days).",
         [f'{record["plan"]}: {record["price"]}.' for record in records]),
        ("Engine coverage", ENGINES + ". Included at no extra charge.", [record["engines"] for record in records]),
        ("Copy to publish", "Publish-ready English rewrites with Growth.", [record["rewrite"] for record in records]),
        ("Post-publish re-test", "Growth re-runs the same questions and compares mentions and citations with the baseline.",
         [record["retest"] for record in records]),
    ]
    values = [
        [f'<strong>{escape(label)}</strong>',
         f'<span class="cm-compare-check" aria-hidden="true">✓</span> {escape(citmark)}',
         *[escape(value) for value in vendors]]
        for label, citmark, vendors in rows
    ]
    modifier = ' cm-compare-matrix-overview' if overview else ''
    return section(heading("Price, coverage, and delivery") + table(
        ["What to compare", "CitMark", *[record["name"] for record in records]],
        values, "AI visibility tool comparison", stacked=True,
    ), "cm-compare-matrix" + modifier)


def comparisons(records):
    route = "/compare/"
    title = ["Find the gap.", "Fix it and measure again."]
    description = "Start with a $29 AI visibility baseline across five engines. Compare how CitMark and four other tools help you turn findings into changes."
    metadata = {"title": "Compare AI visibility tools — CitMark", "description": description}
    links = [(f"/compare/{slug}/", f'CitMark vs {record["name"]}') for slug, record in records.items()]
    links.extend([("/sample-report/", "See a sample diagnosis"), ("/pricing/", "See CitMark plans")])
    yield route, layout(route, "compare", "Tool comparison", title, description, metadata,
                        comparison_matrix(list(records.values()), overview=True) + related(links, "Explore the comparisons"),
                        intro=comparison_summary("Other tools", [
                            "Compared plans are subscription-based.",
                            "Other plans vary by engine or credit limits.",
                            "Dedicated re-tests vary by provider.",
                        ]))

    for slug, record in records.items():
        route = f"/compare/{slug}/"
        name = record["name"]
        description = f"See how CitMark’s $29 baseline, five included engines, and Growth rewrite and re-test compare with {name}."
        metadata = {"title": f"CitMark vs {name} — Pricing, engines and workflow", "description": description}
        links = link(record["source"], f"{name} official pricing")
        for url, label in record["supporting_sources"]:
            links += " · " + link(url, label)
        comparison = comparison_matrix([record]) + (
            f'<p class="cm-note cm-source-date cm-compare-sources">Checked {REVIEWED}. Plan units differ. {links}</p>'
        )
        next_links = [("/compare/", "See all comparisons"), ("/sample-report/", "Open the sample report"), ("/pricing/", "See CitMark plans")]
        yield route, layout(route, "compare", "Tool comparison", ["CitMark vs", name], description, metadata,
                            comparison + related(next_links),
                            intro=comparison_summary(name, record["bottom_line"]))


def render_study_sections(data, search=False):
    output = []
    for item in data["sections"]:
        content = item["content"]
        section_title = re.search(r"<h2[^>]*>(.*?)</h2>", content).group(1)

        def insert_table(match):
            index = int(match[1])
            record = data["tables"][index]
            first_board = search and index == 0
            search_box = (
                '<div class="cm-board-search" data-board-search hidden>'
                '<label for="brand-search">Find a brand</label>'
                '<input id="brand-search" type="search" placeholder="Brand, domain, or category" autocomplete="off">'
                '<p class="cm-note" id="brand-search-status" role="status"></p></div>'
            ) if first_board else ""
            return search_box + table(record["columns"], record["rows"], section_title,
                                      stacked=len(record["columns"]) >= 5, marker=' id="brand-board"' if first_board else "")

        content = re.sub(r"\{\{TABLE(\d+)\}\}", insert_table, content)
        if "cm-category-card" in content:
            lead, category_cards = content.split('<div class="cm-card cm-category-card">', 1)
            content = lead + '<div class="cm-grid-three cm-card-grid"><div class="cm-card cm-category-card">' + category_cards + "</div>"
        output.append(section(content, "cm-p1-study", item["id"]))
    return "\n".join(output)


def benchmarks(data):
    board_intro = section(
        format_metrics([("Tracked brands", "82", "33 surfaced in the non-price answers"),
                        ("Non-price answers", "132", "44 buyer questions × three engines"),
                        ("Citations returned", "287", "251 unique URLs across the full run")]) +
        '<p class="cm-note">Baseline dated 2026-11-24 · ChatGPT, Perplexity, and Gemini. '
        f'{link(QUESTIONS, "See the questions no tracked brand owns")} · {link("#method", "Read the method")}</p>'
    )
    deck = "See which cross-border consumer brands ChatGPT, Perplexity, and Gemini named or cited in the 24 November 2026 benchmark."
    yield BOARD, layout(BOARD, "leaderboard", "Cross-border consumer brands", ["Which brands", "does AI name?"], deck,
                        data["board"], render_study_sections(data["board"], search=True) + related(
                            [(QUESTIONS, "Questions no brand owns yet"), ("/claim-brand/", "Claim this page"), ("/methodology/", "Methodology")]),
                        intro=board_intro, benchmark=True)

    questions_intro = section(
        format_metrics([("Open questions", "13", "Zero tracked brands named by any engine"),
                        ("Non-price questions", "44", "Six price-intent questions reported separately"),
                        ("Brands tracked", "82", "Appendix brands are counted separately")]) +
        '<p class="cm-note">Only questions with zero tracked-brand mentions across all three engines qualify. '
        'The full distribution below includes the other questions as well.</p>'
    )
    deck = "A closer look at the buyer questions where none of the tracked cross-border consumer brands appeared in the benchmark answers."
    yield QUESTIONS, layout(QUESTIONS, "leaderboard", "Open buyer questions", ["Questions no tracked", "brand owns yet."], deck,
                            data["questions"], render_study_sections(data["questions"]) + related(
                                [(BOARD, "Back to the full leaderboard"), ("/claim-brand/", "Claim this page")]),
                            intro=questions_intro, benchmark=True)

    for slug, record in data["brands"].items():
        name = record["name"]
        route = BOARD + slug + "/"
        query = urlencode({"brand": slug, "name": name, "domain": record["domain"]})
        deck = f'See where {name} appeared in the 24 November 2026 baseline, which engines cited its domain, and how those results were measured.'
        metrics = format_metrics([
            ("Overall mention rate", record["rate"], record["interval"]),
            ("Answers measured", record["history"]["rows"][-1][-1], "44 non-price buyer questions × three engines"),
            ("Run date", record["history"]["rows"][-1][1], "Baseline for later runs"),
        ])
        summary = section(metrics + '<p class="cm-note">' + escape(record["domain"]) + " · " + link("#method-note", "How this was measured") + "</p>")
        content = ""
        for name_of_table, key in [("By engine", "engines"), ("Run history", "history")]:
            tab = record[key]
            block = table(tab["columns"], tab["rows"], name_of_table)
            if key == "history":
                block += '<p class="cm-note cm-source-date">The first run is the baseline for comparisons with future measurements.</p>'
            content += section(heading(name_of_table) + block)
        method = "".join(f'<p class="cm-note">{escape(note)}</p>' for note in data["brand_method"])
        content += section(heading("How this was measured") + method, "cm-card cm-p1-method", "method-note")
        content += related([(BOARD, "Back to the full leaderboard"), (QUESTIONS, "Questions no brand owns yet"),
                            ("/claim-brand/?" + query, "Claim this brand page")])
        yield route, layout(route, "leaderboard", record["category"] + " · AI visibility", ["AI visibility for", name],
                            deck, record, content, intro=summary, benchmark=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Report drift without writing.")
    args = parser.parse_args()
    data = json.loads((ROOT / "data/citmark-p1-pages.json").read_text())
    study = json.loads((ROOT / "data/citmark-p1-benchmarks.json").read_text())
    pages = dict([*products(data["products"]), *comparisons(data["competitors"]), *benchmarks(study)])
    if len(pages) != 46:
        parser.error(f"expected 46 canonical pages, found {len(pages)}")
    pages["/open-questions/"] = f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Open buyer questions — CitMark</title>
<link rel="canonical" href="https://citmark.com{QUESTIONS}">
<meta http-equiv="refresh" content="0; url={QUESTIONS}">
</head>
<body><p>{link(QUESTIONS, "Open buyer questions")}</p></body>
</html>
"""
    for route, html in pages.items():
        path = ROOT / route.strip("/") / "index.html"
        if args.check:
            if not path.is_file() or path.read_text() != html:
                parser.error(f"{route}: run scripts/render-citmark-p1.py")
        else:
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(html)
    print("46 canonical pages and one short link")


if __name__ == "__main__":
    main()
