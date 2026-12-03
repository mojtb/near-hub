"""Tests for the manual Dune reading and the start of the nightly job. They need no network and no warehouse."""
from __future__ import annotations

import base64
import gzip
import json
from pathlib import Path

import pytest

from tools.bring_in_nightly import drop_up_to
from tools.record_dune_reading import CREDIT, ENDPOINT, collect, record, widget_key

REPO = Path(__file__).resolve().parents[1]
PRIVATE = "do-not-keep"
PARAMETERS = [{"type": "enum", "key": "symbol", "values": ["ALL"], "enumFromResults": {"queryId": 5358748}},
              {"type": "enum", "key": "blockchain", "values": ["ALL"], "isMultiselect": True}]
COLUMNS = ["date_at", "symbol", "volume_usd"]
ASKED = {"execution_id": "E1", "query_id": 5175131, "parameters": PARAMETERS, "output_columns": COLUMNS, "ts": 1793573780302, "s": PRIVATE}


def _succeeded(rows=2, total=None, generated="2026-11-01T20:56:23Z") -> dict:
    data = [{"date_at": "2026-10-31", "symbol": f"S{i}", "volume_usd": 1.5} for i in range(rows)]
    return {"execution_queued": None, "execution_running": None, "execution_failed": None,
            "execution_succeeded": {"execution_id": "E1", "generated_at": generated, "columns": COLUMNS, "data": data,
                                    "total_row_count": rows if total is None else total}}


def _entry(asked=ASKED, response=None, url=ENDPOINT, status=200) -> dict:
    body = json.dumps(_succeeded() if response is None else response)
    return {"request": {"url": url, "method": "POST", "headers": [{"name": "cookie", "value": PRIVATE}], "postData": {"text": json.dumps(asked)}},
            "response": {"status": status, "headers": [{"name": "set-cookie", "value": PRIVATE}], "content": {"text": body}}}


def _har(*entries) -> dict:
    return {"log": {"entries": list(entries)}}


def _record(tmp_path, *entries, snapshot="2026-11-01", pin="2026-11-01"):
    (tmp_path / "PINNED").write_text(pin + "\n")
    har = tmp_path / "reading.har"
    har.write_text(json.dumps(_har(*entries)))
    record(str(har), snapshot, "read by hand", root=tmp_path / "bronze", pinned=tmp_path / "PINNED")
    return tmp_path / "bronze"


def test_reading_keeps_the_response_exactly_and_nothing_private(tmp_path):
    entry = _entry()
    bronze = _record(tmp_path, entry)
    saved = list((bronze / "dune_public" / "query_results" / "dt=2026-11-01").glob("*.json.gz"))
    assert len(saved) == 1
    assert gzip.decompress(saved[0].read_bytes()) == entry["response"]["content"]["text"].encode()
    manifest = (bronze / "_manifest" / "dt=2026-11-01.jsonl").read_text()
    assert PRIVATE not in manifest and str(ASKED["ts"]) not in manifest
    line = json.loads(manifest)
    assert CREDIT in line["note"] and "not through the API" in line["note"]
    assert line["params"]["query_id"] == 5175131 and line["rows"] == 2
    assert {"key": "symbol", "values": ["ALL"]} in line["params"]["parameters"]


def test_reading_reads_a_base64_response(tmp_path):
    entry = _entry()
    raw = entry["response"]["content"]["text"].encode()
    entry["response"]["content"] = {"text": base64.b64encode(raw).decode(), "encoding": "base64"}
    widgets, _ = collect(_har(entry))
    assert [w["raw"] for w in widgets.values()] == [raw]


def test_reading_keeps_the_last_finished_response_per_widget():
    widgets, _ = collect(_har(_entry(response=_succeeded(rows=1)), _entry(response=_succeeded(rows=3))))
    assert [w["rows"] for w in widgets.values()] == [3]


def test_reading_never_lets_a_shorter_later_response_replace_a_fuller_one():
    widgets, _ = collect(_har(_entry(response=_succeeded(rows=3)), _entry(response=_succeeded(rows=1, total=3))))
    assert [w["rows"] for w in widgets.values()] == [3]


def test_reading_keeps_every_page_of_a_table(tmp_path):
    def page(offset):
        return _entry(asked={**ASKED, "parameters": [], "output_columns": None, "pagination": {"limit": 2, "offset": offset}},
                      response=_succeeded(rows=2, total=4))
    widgets, _ = collect(_har(page(0), page(2)))
    first, second = sorted(widgets)
    assert first == widget_key(5175131, [], COLUMNS) and second == widget_key(5175131, [], COLUMNS, 2)
    assert "__offset-2__cols-" in second and "offset" not in first
    assert widgets[second]["params"]["row_offset"] == 2 and "row_offset" not in widgets[first]["params"]


def test_reading_skips_other_requests_and_unfinished_results():
    running = {"execution_queued": None, "execution_running": {"execution_id": "E1"}, "execution_succeeded": None}
    widgets, unfinished = collect(_har(_entry(url="https://dune.com/public/other"), _entry(response=running), _entry(status=429), _entry()))
    assert len(widgets) == 1 and unfinished == 2


def test_widgets_stay_apart_by_filter_and_by_columns():
    base = widget_key(5175131, PARAMETERS, COLUMNS)
    assert base.startswith("5175131__blockchain-ALL__symbol-ALL__cols-")
    assert widget_key(5175131, list(reversed(PARAMETERS)), COLUMNS) == base
    assert widget_key(5175131, [{"key": "blockchain", "values": ["near"]}, PARAMETERS[0]], COLUMNS) != base
    assert widget_key(5175131, PARAMETERS, COLUMNS[:2]) != base
    assert widget_key(5175131, [], COLUMNS).startswith("5175131__cols-")
    assert len(widget_key(5175131, [{"key": "symbol", "values": ["X" * 40] * 30}], COLUMNS)) < 140


def test_reading_says_when_a_widget_returned_only_part_of_its_rows(tmp_path):
    bronze = _record(tmp_path, _entry(response=_succeeded(rows=2, total=10)))
    line = json.loads((bronze / "_manifest" / "dt=2026-11-01.jsonl").read_text())
    assert "partial, 2 of 10 rows" in line["note"]


def test_reading_refuses_a_date_after_the_pin(tmp_path):
    with pytest.raises(SystemExit, match="after main's pin"):
        _record(tmp_path, _entry(), snapshot="2026-11-02", pin="2026-11-01")


def test_reading_refuses_a_file_with_nothing_finished(tmp_path):
    with pytest.raises(SystemExit, match="No finished widget"):
        _record(tmp_path, _entry(status=403))


def test_asset_table_reads_the_widget_this_tool_names():
    sql = (REPO / "warehouse" / "models" / "gold" / "intents" / "fct_dune_intents_asset_daily.sql").read_text()
    assert f"'{widget_key(5175131, PARAMETERS, COLUMNS)}'" in sql


def test_nightly_start_drops_only_what_main_is_the_record_for(tmp_path):
    earlier = ["rpc/block_day/dt=2026-11-01/a.json.gz", "_manifest/dt=2026-11-01.jsonl", "_runs/dt=2026-10-28.json"]
    later = ["rpc/block_day/dt=2026-11-02/a.json.gz", "_manifest/dt=2026-11-02.jsonl", "_runs/dt=2026-11-02.json"]
    for relative in earlier + later:
        path = tmp_path / relative
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text("x")
    assert drop_up_to(tmp_path, "2026-11-01") == 3
    assert not any((tmp_path / relative).exists() for relative in earlier)
    assert all((tmp_path / relative).exists() for relative in later)


def test_years_to_breakeven_is_compound_growth_and_none_when_volume_is_not_growing():
    from tools.horizon import years_to

    assert years_to(4.0, 1.0) == pytest.approx(2.0)
    assert years_to(0.9, 0.5) == 0.0
    assert years_to(3.0, 0.0) is None
    assert years_to(3.0, -0.1) is None


def test_site_seo_files_and_valid_head_structure():
    import re
    import xml.etree.ElementTree as ET

    from tools.site_pages import PAGES

    site = REPO / "site"
    robots = (site / "robots.txt").read_text()
    assert "Sitemap: https://nearhub.tech/sitemap.xml" in robots

    pin = (REPO / "data" / "PINNED").read_text().strip()
    root = ET.fromstring((site / "sitemap.xml").read_text())
    ns = {"s": "http://www.sitemaps.org/schemas/sitemap/0.9"}
    locs = [el.text for el in root.findall("s:url/s:loc", ns)]
    lastmods = [el.text for el in root.findall("s:url/s:lastmod", ns)]
    assert locs == [p.url for p in PAGES] + ["https://nearhub.tech/docs/"]
    assert lastmods == [pin] * len(locs)

    pages = [(f"{p.slug}/index.html" if p.slug else "index.html", p.url, p.kind) for p in PAGES]
    for rel, canonical, kind in pages + [("docs/index.html", "https://nearhub.tech/docs/", "view")]:
        doc = (site / rel).read_text()
        head = re.search(r"<head>(.*?)</head>", doc, re.S).group(1)
        body = re.search(r"<body>(.*?)</body>", doc, re.S).group(1)
        assert "<title>" in head and "<title>" not in body
        assert f'<link rel="canonical" href="{canonical}">' in head
        assert '<meta name="robots" content="max-image-preview:large">' in head
        assert "claude:viewport-fit-sides" not in doc
        ld_matches = re.findall(r'<script type="application/ld\+json">(.*?)</script>', head, re.S)
        assert len(ld_matches) == 1
        ld = json.loads(ld_matches[0])
        assert ld["@context"] == "https://schema.org"
        # A page of text has its words in the page, so it needs no summary for readers without scripts
        assert ("<noscript>" in body) == (kind != "text") and "<h1>" in body, rel
        if rel == "index.html":
            assert 'href="docs/"' in body



def test_each_page_has_its_own_address_title_and_description():
    """Every page at its own address says what it is: a title and description of its own, a canonical address and share
    tags that agree, structured data naming its place in the site, and links that work from its folder."""
    import re

    from tools.site_pages import PAGES

    site = REPO / "site"
    assert len({p.slug for p in PAGES}) == len({p.key for p in PAGES}) == len({p.title for p in PAGES}) == len(PAGES)
    for page in PAGES:
        assert len(page.title) <= 60 and 50 <= len(page.description) <= 160, page.slug
        doc = (site / (f"{page.slug}/index.html" if page.slug else "index.html")).read_text()
        head = re.search(r"<head>(.*?)</head>", doc, re.S).group(1)
        meta = dict(re.findall(r'<meta (?:name|property)="([^"]+)" content="([^"]*)">', head))
        title = page.title.replace("&", "&amp;")
        description = page.description.replace("&", "&amp;")
        assert re.search(r"<title>(.*?)</title>", head).group(1) == title
        assert meta["description"] == meta["og:description"] == meta["twitter:description"] == description
        assert meta["og:title"] == meta["twitter:title"] == title
        assert meta["og:url"] == page.url
        listed = json.loads(re.search(r'<script type="application/json" id="nh-pages">(.*?)</script>', head, re.S).group(1))
        assert [(p["slug"], p["key"], p["title"], p["description"]) for p in listed] == \
            [(p.slug, p.key, p.title, p.description) for p in PAGES]
        graph = json.loads(re.search(r'<script type="application/ld\+json">(.*?)</script>', head, re.S).group(1))["@graph"]
        webpage = next(node for node in graph if node["@type"] in ("WebPage", "AboutPage"))
        assert webpage["url"] == page.url and webpage["description"] == page.description
        if not page.slug:
            assert '<html lang="en">' in doc
            continue
        assert f'<html lang="en" data-page="{page.key}" data-root="../">' in doc
        crumbs = next(node for node in graph if node["@type"] == "BreadcrumbList")["itemListElement"]
        assert [c["item"] for c in crumbs] == ["https://nearhub.tech/", page.url]
        # One folder down, every link to the site's own files climbs out of the folder first
        for value in re.findall(r'\s(?:href|src)="([^"]*)"', doc):
            assert re.match(r"(?:https?:|//|/|#|mailto:|\.\./)", value), (page.slug, value)


def test_site_pages_are_what_the_build_writes():
    """The copies at each address, the home page's head and the sitemap are written from site/index.html; a change
    to that page or to the list of pages shows here until `make site` is run."""
    from tools import site_pages

    home, pages, sitemap = site_pages.build(site_pages.PAGE.read_text())
    assert home == site_pages.PAGE.read_text()
    assert sitemap == site_pages.SITEMAP.read_text()
    for page, text in pages:
        assert text == (site_pages.SITE / page.slug / "index.html").read_text(), page.slug
    assert site_pages.build(home)[0] == home


def test_every_subject_on_the_dashboard_has_a_page():
    """The subjects the scripts draw (SUBJECTS in site/shared/app.js) and the pages with an address agree, name for name."""
    import re

    from tools.site_pages import PAGES

    app = (REPO / "site" / "shared" / "app.js").read_text()
    block = app[app.index("const SUBJECTS=["):app.index("\n];", app.index("const SUBJECTS=["))]
    subjects = re.findall(r"\{id:'([a-z]+)',short:'[^']*',name:'([^']*)'", block)
    assert len(subjects) == block.count("{id:'") > 0
    assert [(f"s-{sid}", name) for sid, name in subjects] == [(p.key, p.name) for p in PAGES if p.key.startswith("s-")]


def test_a_question_is_named_by_its_id_alone():
    """A question's address is its id on its subject's page (nearhub.tech/supply/#burn), with a chart's after two
    dashes, so no question takes an id the scripts read as something else: a page, an element the site writes, or a
    place in a page of text. Each link names a page or a question, and none a question as it was written before
    (#a-burn), a form the scripts still read."""
    import re

    from tools import site_pages

    site = REPO / "site"
    app = (site / "shared" / "app.js").read_text()
    ids = set(site_pages.question_ids())
    assert len(ids) > 70
    assert not ids & ({p.key for p in site_pages.PAGES} | {p.slug for p in site_pages.PAGES})
    written, prefixes = set(), {"a-", "s-"}
    for path in (site / "index.html", site / "thesis" / "index.html", site / "about" / "index.html",
                 *(site / "shared").glob("*.js")):
        text = path.read_text()
        written |= set(re.findall(r'\bid="([\w-]+)"', text))
        prefixes |= set(re.findall(r'\bid="([a-z]+-)\$\{', text))
    assert not ids & written
    assert not [i for i in ids if "--" in i or i.startswith(tuple(prefixes))]
    for to in re.findall(r'href="#([^"$]*)"', app) + re.findall(r"\bto:'([^']*)'", app):
        assert to.split("--")[0] in ids or re.fullmatch(r"s-[a-z]+|overview|sources|library", to), to
    for path in (site / "shared" / "app.js", site / "index.html", site / "thesis" / "index.html"):
        assert not re.search(r"""(?:href="[^"]*#|to:')a-""", path.read_text()), path


def _page_text(doc: str) -> str:
    """The words a reader sees in a page's <main>, with the spaces evened out."""
    import html
    import re

    main = re.search(r'<main id="main">(.*?)</main>', doc, re.S).group(1)
    words = re.sub(r"<[^>]+>", " ", re.sub(r"</?(?:a|strong|em|code)\b[^>]*>", "", main))
    return re.sub(r"\s+", " ", html.unescape(words))


def _md_text(text: str) -> str:
    """A line of Markdown as plain words: a link is its label, and bold, code and escapes are dropped."""
    import re

    text = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", text).replace("**", "").replace("`", "").replace("\\|", "|")
    return re.sub(r"\s+", " ", re.sub(r"^(?:- |\d+\. )", "", text)).strip()


def test_thesis_page_is_its_text_with_the_claims_linked():
    """nearhub.tech/thesis/ is site/thesis/index.md, the shorter text tools/thesis.py writes with THESIS.md: every section
    under the id GitHub gives it, every sentence and table cell, and each claim linked to the question that charts it.
    THESIS.md's sections for readers of the repository are not on it, and the two give the same count. Its structured
    data names it an article by the site's author."""
    import re

    from tools import site_pages

    md = site_pages.THESIS.read_text()
    thesis = (REPO / "THESIS.md").read_text()
    doc = (REPO / "site" / "thesis" / "index.html").read_text()
    text = _page_text(doc)
    body = md[md.index("\n## "):]
    headings = re.findall(r"^## (.+)$", md, re.M)
    ids = re.findall(r'<h2 id="(?!sp-toc-h)([^"]+)">', doc)
    assert ids == [site_pages.heading_id(h, set()) for h in headings] and "how-far-away" in ids
    left = [site_pages.heading_id(h, set()) for h in re.findall(r"^## (.+)$", thesis, re.M)]
    assert {"check-it-yourself", "how-each-claim-is-measured"} <= set(left) - set(ids)
    # Written from the same figures, the page and THESIS.md give the count in the same words
    count = re.search(r"\*\*\d+ support the long case and \d+ count against it\*\*", md)
    assert count and count.group(0) in thesis
    assert f'href="{site_pages.REPO_URL}/blob/main/THESIS.md#how-each-claim-is-measured"' in doc
    assert "[How far away](#how-far-away)" in md  # the text's own link to a section, which these ids keep working
    for line in body.splitlines():
        if not line.strip() or re.fullmatch(r"\|[-| :]+\|", line.strip()):
            continue
        if line.startswith("|"):
            for cell in site_pages.table_cells(line):
                assert _md_text(cell) in text, cell
        else:
            assert _md_text(line.lstrip("# ")) in text, line[:80]
    assert "Data through" in text

    places = site_pages.claim_places((REPO / "site" / "shared" / "app.js").read_text(),
                                     (REPO / "registry" / "claims.csv").read_text())
    assert places
    for claim_id, (words, to) in places.items():
        # Where the thesis states the claim: in the tables of evidence, or in the claims the data cannot settle
        assert f'<a href="../{to}">{site_pages.attr(words)}</a>' in doc, claim_id

    graph = json.loads(re.search(r'<script type="application/ld\+json">(.*?)</script>', doc, re.S).group(1))["@graph"]
    article = next(node for node in graph if node["@type"] == "Article")
    assert article["headline"] == re.search(r"^# (.+)$", md, re.M).group(1) == re.search(r"^# (.+)$", thesis, re.M).group(1)
    assert article["dateModified"] == (REPO / "data" / "PINNED").read_text().strip()
    assert article["datePublished"] <= article["dateModified"] and article["author"]["name"] == "Mo_DeFi"


def test_about_page_is_written_from_its_markdown():
    """nearhub.tech/about/ is tools/site_about.md: every section and sentence, with an AboutPage naming the author."""
    import re

    from tools import site_pages

    md = (REPO / "tools" / "site_about.md").read_text()
    doc = (REPO / "site" / "about" / "index.html").read_text()
    text = _page_text(doc)
    assert re.findall(r'<h2 id="(?!sp-toc-h)([^"]+)">', doc) == [site_pages.heading_id(h, set()) for h in re.findall(r"^## (.+)$", md, re.M)]
    for line in md.splitlines():
        if line.strip():
            assert _md_text(line.lstrip("# ")) in text, line[:80]
    graph = json.loads(re.search(r'<script type="application/ld\+json">(.*?)</script>', doc, re.S).group(1))["@graph"]
    about = next(node for node in graph if node["@type"] == "AboutPage")
    assert about["mainEntity"]["name"] == "Mo_DeFi" and "https://x.com/Mo_DeFi" in about["mainEntity"]["sameAs"]
    assert 'href="https://x.com/Mo_DeFi"' in doc


def test_markdown_for_the_pages_of_text():
    """The Markdown the pages of text are written from: an underscore inside a word stays a letter, a pipe in a table
    cell stays in its cell, a heading never takes an id the site's scripts read as a page or a question, and links are
    added only where THESIS.md names a claim, a table or a subject page."""
    import pytest

    from tools import site_pages

    assert site_pages.inline("see fct_peer_daily and _this_") == "see fct_peer_daily and <em>this</em>"
    assert site_pages.inline("**[a](x/)**, `b_c` & \"d\"") == '<strong><a href="x/">a</a></strong>, <code>b_c</code> &amp; &quot;d&quot;'
    assert site_pages.table_cells(r"| a \| b | c |") == ["a | b", "c"]
    assert site_pages.heading_id("The sample prompt's hypothesis", set()) == "the-sample-prompts-hypothesis"
    with pytest.raises(SystemExit):
        site_pages.heading_id("A note", set())  # a- in front is how a question was written before
    with pytest.raises(SystemExit):
        site_pages.heading_id("Burn", set())  # burn is a question's id, its address on the Supply page
    assert site_pages.with_page_links("charted on the Usage and Capital pages; the Supply page") == \
        "charted on the [Usage](usage/) and [Capital](capital/) pages; [the Supply page](supply/)"
    assert site_pages.with_table_links("(fct_peer_daily, `gold.fct_peer_daily`, fct_nope)", {"fct_peer_daily"}) == \
        "([fct_peer_daily](docs/#fct-peer-daily), [`gold.fct_peer_daily`](docs/#fct-peer-daily), fct_nope)"
