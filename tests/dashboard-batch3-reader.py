"""Isolated browser regression for Dashboard copy, diagnosis and visual fixes."""

import importlib.util
import json
import mimetypes
import os
from pathlib import Path
from urllib.parse import parse_qs, urlparse

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("snapshot_fixture", ROOT / "tests/snapshot-report-reader.py")
fixture = importlib.util.module_from_spec(spec)
spec.loader.exec_module(fixture)
B, U = fixture.B, fixture.U
ORIGIN = "https://dashboard-fixture.test"
EXCERPT = "[Highlight start]AI OverviewAI Mode[Highlight end] compare options,including deadlines.Learn more at https://example.test/a?x=2&y=3."
CLEAN_EXCERPT = "AI Overview AI Mode compare options, including deadlines. Learn more at https://example.test/a?x=2&y=3."
VIEWPORTS = [(w, 900) for w in range(1440, 359, -10)] + [(1280, 670)]
CATALOG = {
    f"runs{runs}": {"units": runs, "price_usd": price, "available": True}
    for runs, price in [(500, 10), (1500, 27), (3000, 49), (6000, 89)]
}


def workspace(browser, tree, theme, *, orders=None, audit_only=False, member_count=1, tiny_logo=False):
    docs, _, _ = fixture.fixture("normal")
    latest = docs[-1]
    for answer in latest["answers"]:
        if answer["answer_text"]:
            answer["answer_text"] = EXCERPT
    rec = latest["recommendation"]
    rec["counts"] = {"answers_total": 246, "classified": 246, "recommended": 5,
                     "mentioned_only": 31, "not_mentioned": 210, "mentioned_total_k": 36}
    brand = {
        "id": B, "name": fixture.BRAND, "domain": "sunseekertech.com",
        "category_key": "generic", "audit_only": audit_only,
        "competitors": ["Mammotion"], "competitor_domains": {"Mammotion": "mammotion.com"},
    }
    standard = ["chatgpt", "perplexity", "gemini", "aio", "bing_aimode"]
    engine_config = {"brand_id": B, "standard_engines": standard, "available_standard_engines": standard,
                     "extended_engines": [], "can_enable_extended": True,
                     "available_extended_engines": [{"engine": "claude", "configured": True}]}
    member = {"user_id": U, "name": "Fixture Owner", "role": "owner"}
    members = [member] + [
        {"user_id": fixture.base.pid(i), "name": f"Fixture Member {i}", "role": "viewer"}
        for i in range(1, member_count)
    ]
    page = browser.new_page(viewport={"width": 1440, "height": 900}, service_workers="block")
    page.set_default_timeout(8000)
    if theme == "light":
        page.add_init_script("localStorage.setItem('citmark-theme','light')")
    errors, traffic, writes = [], [], []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("console", lambda message: errors.append(message.text) if message.type == "error" else None)
    page.on("response", lambda res: traffic.append((res.url, res.status)))

    def serve(route):
        req = route.request
        url = urlparse(req.url)
        path = url.path
        if req.method != "GET":
            writes.append((req.method, path))
            return route.fulfill(status=405, json={})
        if url.hostname in ("www.google.com", brand["domain"]):
            size = 16 if tiny_logo else 128
            # Playwright adds a permissive header when one is absent. An unrelated
            # allowed origin verifies this image is displayable without CORS.
            return route.fulfill(content_type="image/svg+xml",
                                 headers={"access-control-allow-origin": "https://unrelated.test"},
                                 body=f'<svg xmlns="http://www.w3.org/2000/svg" width="{size}" height="{size}"><rect width="{size}" height="{size}" rx="4" fill="#326747"/></svg>')
        if url.hostname != "dashboard-fixture.test":
            return route.fulfill(body="")
        if path.startswith("/dashboard/"):
            return route.fulfill(path=tree / "dashboard/index.html", content_type="text/html")
        file = tree / path.lstrip("/")
        if file.is_file():
            kind = "text/javascript" if file.suffix == ".mjs" else mimetypes.guess_type(file.name)[0]
            return route.fulfill(path=file, content_type=kind or "application/octet-stream")
        reads = {
            "/auth/me": {"user_id": U, "team_id": U, "brand_id": B, "role": "owner",
                         "tier": "none" if audit_only else "team", "verified": True,
                         "guide_seen": True, "subscription_status": "none" if audit_only else "active"},
            "/brands": {"brands": [brand]},
            f"/brands/{B}/engines": engine_config,
            f"/brands/{B}/cadence": {"brand_id": B, "mode": "manual", "day_of_week": "monday", "time_utc": "09:00"},
            "/snapshots/history": {"runs": [] if audit_only else [d["run"] for d in reversed(docs)]},
            "/snapshots/history/diff": {"questions": []},
            "/billing/view": {"source": "live", "current_tier": "team", "points": {"standard_runs_remaining": 12000}},
            "/billing/points": {"lots": [], "standard_runs_remaining": 12000, "packs": CATALOG},
            "/billing/invoices": {"invoices": []},
            f"/teams/{U}/members": {"members": members},
            "/diagnosis/orders": {"orders": orders or []},
        }
        if path in reads:
            return route.fulfill(json=reads[path])
        if path == "/diagnosis/report":
            requested = parse_qs(url.query).get("order_id", [None])[0]
            if requested and any(o["order_id"] == requested and o["status"] == "delivered" for o in orders or []):
                data = {"brand_id": B, "view": "delivered",
                        "report": {"brand": brand["name"], "domain": brand["domain"]}}
                return route.fulfill(json=data)
            return route.fulfill(status=404, json={"detail": "order_not_found"})
        if path.startswith("/snapshots/history/"):
            return route.fulfill(json=next(d for d in docs if d["run"]["run_id"] == path.split("/")[-1]))
        return route.fulfill(json={})

    page.route("**/*", serve)
    return page, latest["run"]["run_id"], errors, traffic, writes


def load(page, route, marker):
    page.goto(ORIGIN + "/dashboard/" + route)
    page.wait_for_selector("#view[data-ready=true]")
    if marker == ".aa-rec":
        page.get_by_text("Answer breakdown · all measured engines", exact=True).click()
    page.wait_for_selector(marker)
    page.evaluate("document.fonts.ready")


def scan(page, switcher=False):
    for width, height in VIEWPORTS:
        page.set_viewport_size({"width": width, "height": height})
        result = page.evaluate(r"""switcher => {
          if (switcher) {
            document.querySelector(".v-pop:popover-open")?.hidePopover();
            document.querySelector("#brandBtn").click();
          }
          const main = document.querySelector('main');
          const panel = document.querySelector('.v-pop:popover-open');
          const rect = panel?.getBoundingClientRect();
          const fields = [...document.querySelectorAll('.pack-save, .fusion-aio-label, .sr-quote, .reading-history-facts')];
          const cjk = /\p{Unified_Ideograph}|\p{Script=Hiragana}|\p{Script=Katakana}|\p{Script=Hangul}/u;
          return {
            root: document.documentElement.scrollWidth - innerWidth,
            main: main.scrollWidth - main.clientWidth,
            clipped: fields.filter(el => el.clientWidth && el.scrollWidth > el.clientWidth + 1).map(el => el.className),
            popover: rect && (rect.left < 0 || rect.right > innerWidth + 1),
            cjk: cjk.test(document.body.innerText),
          };
        }""", switcher)
        assert result["root"] <= 1 and result["main"] <= 1 and not result["clipped"] \
            and not result["popover"] and not result["cjk"], (page.url, width, height, result)


def relative_rate(colors):
    def luminance(color):
        channels = [int(x) / 255 for x in color[4:-1].split(",")]
        linear = [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in channels]
        return sum(weight * value for weight, value in zip((.2126, .7152, .0722), linear))
    low, high = sorted(map(luminance, colors))
    return (high + .05) / (low + .05)


def capture(page, selector, out, theme, label):
    if out is None:
        return
    for w, h in [(1440, 900), (390, 844)]:
        page.set_viewport_size({"width": w, "height": h})
        selector.screenshot(path=out / f"{theme}-{w}-{label}.png")


def check_views(browser, tree, theme, baseline, out):
    page, run, errors, traffic, writes = workspace(browser, tree, theme)
    surfaces = [
        ("overview", "", '[data-ov-standard-engine="aio"]', "Appearance rate:"),
        ("history", "history", ".reading-history-record", "valid standard-engine answers"),
        ("rivals", "competitors", ".reading-rivals", "mention judgment for every valid standard-engine answer"),
        ("answers", "questions", ".aa-rec", "all returned answers in this snapshot"),
        ("report", "?snapshot_report=" + run, ".sr-quote", CLEAN_EXCERPT),
        ("engines", "engines", "#brandEngines", "Brand default"),
        ("plan", "plan", ".pack-amount-row", "Save $11"),
        ("team", "team", "#part-team", "1 member ·"),
    ]

    for label, route, marker, expected in surfaces:
        page.set_viewport_size({"width": 1440, "height": 900})
        load(page, route, marker)
        loc = page.locator(marker).first
        if not baseline:
            text = loc.inner_text()
            assert expected in text, (label, theme, text)
            if label == "overview":
                assert "Google AI Mode" in text and "AI Overviews" in text and "Mention rate:" in text
            if label == "report":
                assert "[Highlight" not in text and "AI OverviewAI Mode" not in text
            if label == "engines":
                assert "0 selected by default" in text.lower() and "Per-snapshot selection" in text
                page.locator("#runBtn").click()
                assert "Per-snapshot selection" in page.locator("dialog[open] #enginesTitle").inner_text()
                page.keyboard.press("Escape")
            if label == "plan":
                assert page.locator(".pack-stop").count() == 4
            scan(page)
        if label == "plan":
            colors = page.locator(".pack-save").evaluate("el=>{const s=getComputedStyle(el);return [s.color,s.backgroundColor]}")
            ratio = relative_rate(colors)
            if not baseline:
                assert ratio >= (9 if theme == "dark" else 4.5), (theme, ratio)
        capture(page, loc, out, theme, label)

    for w, h in [(1440, 900), (390, 844)]:
        page.set_viewport_size({"width": w, "height": h})
        load(page, "", '.edov')
        page.locator("#brandBtn").wait_for()
        if not baseline:
            page.wait_for_function("document.querySelector('#brandBtn img')?.naturalWidth === 128")
        pop = page.locator('.v-pop[data-anchor="brandBtn"]')
        page.locator("#brandBtn").evaluate("""el => {
          el.click();
          for (const anim of document.querySelector('.v-pop').getAnimations()) {
            anim.pause();
            anim.currentTime = 80;
          }
        }""")
        outset = pop.evaluate("""el=>{const s=getComputedStyle(el);return [s.opacity,s.backgroundColor]}""")
        if not baseline and theme == "dark":
            assert outset[0] == "1" and outset[1].startswith("rgb("), outset
        if out:
            page.screenshot(path=out / f"{theme}-{w}-switcher.png")
        if not baseline and w == 1440:
            scan(page, switcher=True)
        page.keyboard.press("Escape")
        pop.wait_for(state="hidden")

    probe = [(url, status) for url, status in traffic if urlparse(url).path == "/diagnosis/report"]
    print(json.dumps({"theme": theme, "baseline": baseline, "viewport_cases": 0 if baseline else len(VIEWPORTS),
                      "surface_count": len(surfaces) + 1, "pack_badge_contrast": round(ratio, 2),
                      "console_errors": len(errors), "diagnosis_report_404": sum(status == 404 for _, status in probe),
                      "errors_sample": errors[:3]}, ensure_ascii=False), flush=True)
    assert not writes, writes
    if not baseline:
        assert not errors and not probe, (theme, errors, probe)
        assert not any(urlparse(url).path == "/favicon.ico" and urlparse(url).hostname == "sunseekertech.com"
                       for url, _ in traffic)
    page.close()


def check_diagnosis(browser, tree):
    for status in ("none", "paid", "delivered", "refunded", "other-brand"):
        order_id = fixture.base.pid(64)
        orders = [] if status == "none" else [{"brand_id": U if status == "other-brand" else B,
                   "order_id": order_id, "status": "delivered" if status == "other-brand" else status}]
        page, _, errors, traffic, writes = workspace(browser, tree, "dark", orders=orders, audit_only=True)
        load(page, "", "#view")
        for target in ("questions", "competitors", "overview"):
            page.locator(f'#dock [data-go="{target}"]').click()
            page.wait_for_selector("#view[data-ready=true]")
        paths = [urlparse(url) for url, _ in traffic]
        assert sum(url.path == "/diagnosis/orders" for url in paths) == 1
        reports = [(parse_qs(urlparse(url).query), code) for url, code in traffic
                   if urlparse(url).path == "/diagnosis/report"]
        assert reports == ([({"order_id": [order_id]}, 200)] if status == "delivered" else []), (status, reports)
        if status == "delivered":
            assert page.get_by_role("link", name="Open diagnosis report").count() == 1
        assert not errors and not writes, (status, errors, writes)
        page.close()
    page, _, errors, traffic, _ = workspace(browser, tree, "dark", member_count=2, tiny_logo=True)
    load(page, "team", "#part-team")
    assert "2 members ·" in page.locator("#part-team").inner_text()
    page.wait_for_function("!document.querySelector('#brandBtn img')")
    assert not errors and all(urlparse(url).hostname != "sunseekertech.com" for url, _ in traffic)
    page.close()
    print(json.dumps({"diagnosis_cases": 5, "unexpected_reports": 0, "diagnosis_report_404": 0,
                      "console_errors": 0, "plural_members": True, "tiny_logo_initial": True}), flush=True)


if __name__ == "__main__":
    mode = os.environ.get("CITMARK_BATCH3_BASELINE")
    tree = Path(mode) if mode else ROOT
    dest = os.environ.get("CITMARK_QA_OUTPUT")
    out = Path(dest) if dest else None
    if out:
        out.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=os.environ.get("CHROMIUM"))
        for color in ("light", "dark"):
            check_views(browser, tree, color, bool(mode), out)
        if not mode:
            check_diagnosis(browser, tree)
        browser.close()
