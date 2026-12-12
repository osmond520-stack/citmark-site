"""HTML components shared by the static CitMark page builders."""
from html import escape

ENGINES = "ChatGPT, Gemini, Google AI Overviews (AIO) & AI Mode, Perplexity, and DeepSeek"
REASONS = [
    ("Start with $29", "Measure 225 runs first. Apply the full $29 as a one-time Growth credit within 30 days."),
    ("Five engines included", ENGINES + ". They come standard with no separate engine fee."),
    ("Publish, then verify", "Growth delivers publishable English rewrites. After you publish, re-test the same buyer questions and compare mentions and citations."),
]


def title_html(parts):
    plain, emphasis = parts
    return (escape(plain) + " " if plain else "") + f"<em>{escape(emphasis)}</em>"


def actions():
    return (
        '<div class="cm-p1-actions"><a class="button button-ink" href="/diagnosis/">'
        '$29 Deep Diagnosis <span aria-hidden="true">↗</span></a>'
        '<a class="cm-p1-free" href="/free-snapshot/">Free snapshot '
        '<span aria-hidden="true">→</span></a></div>'
    )


def heading(title):
    return f'<h2 class="cm-section-title">{escape(title)}</h2>'


def section(content, classes="", ident=""):
    attrs = f' id="{escape(ident)}"' if ident else ""
    return f'<section class="cm-p1-section {classes}"{attrs} data-reveal>\n{content}\n</section>'


def cards(title, entries, classes="cm-grid-three"):
    items = "".join(
        f'<article class="cm-card cm-p1-text-card"><h3>{escape(name)}</h3><p class="cm-note">{escape(body)}</p></article>\n'
        for name, body in entries
    )
    return section(heading(title) + f'<div class="{classes} cm-card-grid">\n{items}</div>')
