#!/usr/bin/env python3
"""Audit canonical / sitemap / noindex / OG metadata of the static site.

Stdlib only. Run from anywhere:  python3 scripts/check-seo-meta.py
Serves the repo over a local HTTP server to check that every sitemap URL
returns 200 and to report how /index.html behaves. Exit code 1 on any FAIL.
"""
import http.server
import re
import socketserver
import sys
import threading
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ORIGIN = "https://citmark.com"

# Pages that must carry noindex (auth / account / preview / transactional / non-public).
NOINDEX_REQUIRED = {
    "404.html", "activate/index.html", "claim/index.html", "dashboard/index.html",
    "dashboard-t7-flip-20261101.html", "dashboard-t7-flip-preview-20261101.html",
    "diagnosis/index.html", "guide/index.html", "guide/1803/index.html",
    "guide/1903/index.html", "homepage-samplecard-rhythm-v1-20261113.html",
    "login/index.html", "reset-password/index.html", "success/index.html",
}


REQUIRED_IN_SITEMAP = {"ai-visibility-monitoring/index.html"}


def head_of(text):
    head = text.split("</head>")[0]
    head = re.sub(r"<style.*?</style>", "", head, flags=re.S | re.I)
    return re.sub(r"<script.*?</script>", "", head, flags=re.S | re.I)


def tag_attr(head, tag_re, attr):
    for m in re.finditer(tag_re, head, re.I | re.S):
        a = re.search(attr + r'\s*=\s*"([^"]*)"', m.group(0), re.I)
        if a:
            return a.group(1)
    return None


def meta(head, key, val):
    for m in re.finditer(r"<meta\b[^>]*>", head, re.I | re.S):
        t = m.group(0)
        if re.search(key + r'\s*=\s*"' + re.escape(val) + '"', t, re.I):
            c = re.search(r'content\s*=\s*"([^"]*)"', t, re.I)
            return c.group(1) if c else ""
    return None


def canonical(head):
    for m in re.finditer(r"<link\b[^>]*>", head, re.I | re.S):
        t = m.group(0)
        if re.search(r'rel\s*=\s*"canonical"', t, re.I):
            h = re.search(r'href\s*=\s*"([^"]*)"', t, re.I)
            return h.group(1) if h else ""
    return None


def url_of(rel):
    if rel == "index.html":
        return ORIGIN + "/"
    if rel.endswith("/index.html"):
        return ORIGIN + "/" + rel[: -len("index.html")]
    return ORIGIN + "/" + rel


def main():
    sitemap = set(re.findall(r"<loc>([^<]+)</loc>", (ROOT / "sitemap.xml").read_text()))
    pages = {}
    for p in sorted(ROOT.rglob("*.html")):
        rel = p.relative_to(ROOT).as_posix()
        if rel.startswith(("_templates/", "assets/", "node_modules/")):
            continue
        pages[rel] = head_of(p.read_text(encoding="utf-8"))

    fails, rows, warns = [], [], []
    for rel, head in pages.items():
        url = url_of(rel)
        can = canonical(head)
        robots = (meta(head, "name", "robots") or "").lower()
        noindex = "noindex" in robots
        insm = url in sitemap
        problems = []
        if noindex and rel not in NOINDEX_REQUIRED:
            problems.append("unexpected noindex")
        if rel in NOINDEX_REQUIRED and not noindex:
            problems.append("missing noindex")
        if noindex and insm:
            problems.append("noindex page listed in sitemap")
        if not noindex or rel in ("diagnosis/index.html", "login/index.html"):
            if rel not in NOINDEX_REQUIRED or rel in ("diagnosis/index.html", "login/index.html"):
                if can is None:
                    problems.append("canonical missing")
                elif can != url:
                    problems.append(f"canonical {can} != self {url}")
        if not noindex and can == url and not insm and rel in REQUIRED_IN_SITEMAP:
            problems.append("not in sitemap")
        if not noindex and can == url and not insm and rel not in REQUIRED_IN_SITEMAP:
            warns.append(rel)
        if insm and can != url:
            problems.append("sitemap URL canonical mismatch")
        if not noindex:
            if not meta(head, "name", "description"):
                problems.append("description missing")
            for k in ("og:title", "og:description", "og:image"):
                if not meta(head, "property", k):
                    problems.append(f"{k} missing")
        rows.append((rel, can or "-", "noindex" if noindex else "index", "Y" if insm else "-", problems))
        fails += [f"{rel}: {x}" for x in problems]

    for loc in sorted(sitemap):
        rel = loc[len(ORIGIN) + 1:]
        f = "index.html" if rel == "" else rel + "index.html"
        if f not in pages:
            fails.append(f"sitemap URL {loc} has no matching file")

    class Q(http.server.SimpleHTTPRequestHandler):
        def __init__(self, *a, **k):
            super().__init__(*a, directory=str(ROOT), **k)

        def log_message(self, *a):
            pass

    class NoRedirect(urllib.request.HTTPRedirectHandler):
        def redirect_request(self, *a, **k):
            return None

    socketserver.TCPServer.allow_reuse_address = True
    srv = socketserver.TCPServer(("127.0.0.1", 0), Q)
    port = srv.server_address[1]
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    opener = urllib.request.build_opener(NoRedirect)

    def status(path):
        try:
            return opener.open(f"http://127.0.0.1:{port}{path}").status
        except urllib.error.HTTPError as e:
            return e.code

    bad = 0
    for loc in sorted(sitemap):
        s = status(loc[len(ORIGIN):])
        if s != 200:
            bad += 1
            fails.append(f"sitemap URL {loc} -> HTTP {s}")
    idx = status("/index.html")
    srv.shutdown()

    print(f"{'file':72} {'canonical':40} robots   sitemap")
    for rel, can, rb, sm, pr in rows:
        short = can.replace(ORIGIN, "") or "/"
        print(f"{rel:72} {short:40} {rb:8} {sm:3} {'FAIL: ' + '; '.join(pr) if pr else 'ok'}")
    print(f"\nsitemap URLs: {len(sitemap)}, non-200: {bad}")
    print(f"GET /index.html -> {idx} (expected 301 -> / from the host; a static file server cannot do this)")
    print("\nindexable, self-canonical, but not in sitemap (info only): " + ", ".join(warns))
    print(f"\n{len(fails)} failure(s)")
    for f in fails:
        print(" -", f)
    sys.exit(1 if fails else 0)


if __name__ == "__main__":
    main()
