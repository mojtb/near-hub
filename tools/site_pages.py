"""`make site`, step 4: give each page of the site an address of its own, and write site/sitemap.xml.

  .venv/bin/python -m tools.site_pages

The site is one page, site/index.html, whose scripts draw every view. Each subject, Sources and Library also has an
address of its own (nearhub.tech/intents/, nearhub.tech/sources/), and so does the live Chain page
(nearhub.tech/chain/), so a search engine can list it and a shared link
shows that page's title and description. Each address is a folder holding a copy of site/index.html with that page's
title, description, canonical address, share tags, structured data and summary for readers without scripts; the same
scripts then draw that page's view. A question is a place on its subject's page (nearhub.tech/supply/#burn).

Two pages are text, not views: the thesis (nearhub.tech/thesis/), written from site/thesis/index.md, the shorter text
tools/thesis.py writes with THESIS.md, and About (nearhub.tech/about/), written from tools/site_about.md. Their words
are in the page as it is served, so they read the same with or without scripts; the scripts add the site's header and
footer around them and leave the text as it is. On the thesis page each claim links to the question that charts it,
each warehouse table to its entry in the docs, and each subject page the text names to that page.

This writes those copies, puts the list of pages below into every page as #nh-pages (the scripts read it to change the
address and the window's title as the reader moves), and writes the sitemap. Run it after tools/site_stamp, which
stamps site/index.html first: the copies take its stamped scripts and its date. `make thesis` runs it again after
writing the thesis. It reads no warehouse and fetches nothing, and running it twice in a row changes nothing.
"""
from __future__ import annotations

import csv
import io
import json
import re
from dataclasses import asdict, dataclass
from functools import lru_cache
from pathlib import Path
from typing import Callable, Dict, List, Optional, Tuple

ROOT = Path(__file__).resolve().parents[1]
SITE = ROOT / "site"
PAGE = SITE / "index.html"
SITEMAP = SITE / "sitemap.xml"
SITE_URL = "https://nearhub.tech"
REPO_URL = "https://github.com/mojtb/near-hub"
BRAND = " | NEAR Hub"
MARK = "<!-- Written by tools/site_pages.py from site/index.html: change those, not this copy. -->"


@dataclass(frozen=True)
class Page:
    slug: str         # the page's folder; the home page has none
    key: str          # the page's name inside the scripts, as when every page was a #-address (s-intents, sources)
    name: str         # its name in the site's navigation and in a search result's breadcrumb
    title: str        # under about 60 characters, so a search result shows it whole
    description: str  # under about 160 characters, for the same reason
    kind: str = "view"  # "view": the scripts draw it; "text": its words are written here, from Markdown

    @property
    def url(self) -> str:
        return f"{SITE_URL}/{self.slug}/" if self.slug else f"{SITE_URL}/"

    @property
    def heading(self) -> str:
        return self.title[: -len(BRAND)] if self.title.endswith(BRAND) else self.title


# In the order of the site's navigation. Names are the subjects' names in site/shared/app.js (SUBJECTS).
PAGES: Tuple[Page, ...] = (
    Page("", "overview", "NEAR Hub",
         "NEAR Hub: NEAR Protocol Investment Case & On-Chain Analytics",
         "An independent investment case for NEAR Protocol, tested claim by claim against public data each night: "
         "Intents volume, revenue vs issuance, staking, the ETF."),
    Page("chain", "chain", "Chain, live",
         "NEAR Live: Price, Blocks, Intents Swaps, Staking | NEAR Hub",
         "NEAR Protocol as it happens: the price with every trade, each new block, NEAR Intents swaps by the minute, "
         "staking, supply, governance and the ETF."),
    Page("thesis", "thesis", "The thesis",
         "The Long Case for NEAR: What the Data Says | NEAR Hub",
         "The full argument for and against NEAR, claim by claim, with the verdict and the arithmetic, rewritten each "
         "night from the warehouse.", kind="text"),
    Page("intents", "s-intents", "NEAR Intents",
         "NEAR Intents: Volume, Fees and Revenue to NEAR | NEAR Hub",
         "Cross-chain swaps settled through NEAR Intents: where the volume goes, who pays the fees and how much "
         "reaches NEAR's wallets, updated nightly."),
    Page("revenue", "s-revenue", "Revenue",
         "NEAR Revenue, Checked Against Its Wallets | NEAR Hub",
         "What reaches NEAR's revenue wallets from Intents fees, checked against on-chain transfers, and what it "
         "would take to pay for the NEAR the chain creates."),
    Page("supply", "s-supply", "Supply and issuance",
         "NEAR Inflation, Issuance and Supply | NEAR Hub",
         "How much new NEAR is created each year, who is paid it, what is burned or comes back, and where the supply "
         "sits: the 1.6% cut, staking yield, unlocks."),
    Page("governance", "s-governance", "Governance",
         "NEAR Governance: House of Stake and the 1.6% Cut | NEAR Hub",
         "Who sets NEAR's monetary policy: House of Stake proposals, veNEAR voting power, and when the voted cut of "
         "issuance to 1.6% could reach the chain."),
    Page("etf", "s-etf", "Bitwise NEAR ETF",
         "Bitwise NEAR ETF (NRR): Flows and Holdings | NEAR Hub",
         "NRR, the Bitwise fund that holds NEAR for US investors: inflows, holders' returns, staking yield, and "
         "whether the chain agrees with the fund."),
    Page("market", "s-market", "Market and peers",
         "NEAR Price and Valuation vs Peer Chains | NEAR Hub",
         "NEAR's price beside six other chains, the multiple the market pays on its application fees, and how much "
         "of its ranking is NEAR Intents."),
    Page("capital", "s-capital", "Capital and DeFi",
         "NEAR TVL and DeFi, Counted Once | NEAR Hub",
         "How much value rests on NEAR counted once, how much of it is NEAR itself, stablecoins, liquid staking, "
         "and the capital held in NEAR Intents."),
    Page("usage", "s-usage", "Network usage",
         "NEAR Active Accounts and Transactions | NEAR Hub",
         "Daily signers and transactions on NEAR Protocol with batch streams and relayers separated: which "
         "contracts are used, who returns, Chain Signatures."),
    Page("security", "s-security", "Security",
         "NEAR Validators and Stake Concentration | NEAR Hub",
         "Who could halt NEAR or sign for Chain Signatures: validator stake concentration, the block record, who "
         "owns the stake, and whether it stays."),
    Page("developers", "s-builders", "Developers",
         "NEAR Core Developer Activity vs Other Chains | NEAR Hub",
         "Weekly authors on NEAR's core client beside six other chains, and whether new contract code reaches the "
         "chain. A weak signal, shown with its limits."),
    Page("checks", "s-quality", "Checks and limits",
         "NEAR Data Checks: Where the Sources Disagree | NEAR Hub",
         "Comparisons between public NEAR data sources (NEAR's own pages, Dune, DefiLlama, BigQuery, NearBlocks): "
         "where they agree, where they differ and why."),
    Page("sources", "sources", "Sources",
         "NEAR Data Sources Map | NEAR Hub",
         "Every source behind the NEAR Hub charts, from NEAR's BigQuery dataset to Dune and DefiLlama, and which "
         "tables and questions each one feeds."),
    Page("library", "library", "Library",
         "All NEAR Hub Questions, Charts and SQL | NEAR Hub",
         "Search every question NEAR Hub answers about NEAR Protocol, with its chart, its reading and the SQL query "
         "behind it."),
    Page("about", "about", "About",
         "About NEAR Hub and The Long Case | NEAR Hub",
         "Who writes NEAR Hub, how its claims about NEAR are chosen and tested, where the data comes from, how often "
         "it updates, and how to reach the author.", kind="text"),
)
HOME = PAGES[0]


def attr(text: str) -> str:
    """Text for an HTML attribute or element. An apostrophe stays as it is."""
    return text.replace("&", "&amp;").replace('"', "&quot;").replace("<", "&lt;").replace(">", "&gt;")


def script_json(value: object) -> str:
    """JSON for inside a <script> element: a "</" in it would end the element early."""
    return json.dumps(value, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")


def put(doc: str, pattern: str, value: str, what: str) -> str:
    """Set the one place `pattern` (a prefix group, the old value, a suffix group) matches."""
    new, found = re.subn(pattern, lambda m: m.group(1) + value + m.group(2), doc, flags=re.S)
    if found != 1:
        raise SystemExit(f"site/index.html should have {what} exactly once, found {found}")
    return new


def with_head(doc: str, page: Page) -> str:
    """The page's title, description, canonical address and share tags."""
    title, description = attr(page.title), attr(page.description)
    doc = put(doc, r"(<title>)[^<]*(</title>)", title, "a <title>")
    doc = put(doc, r'(<meta name="description" content=")[^"]*(">)', description, "a description")
    doc = put(doc, r'(<link rel="canonical" href=")[^"]*(">)', page.url, "a canonical link")
    doc = put(doc, r'(<meta property="og:url" content=")[^"]*(">)', page.url, "og:url")
    for tag in ("og:title", "og:description"):
        doc = put(doc, rf'(<meta property="{tag}" content=")[^"]*(">)', title if tag.endswith("title") else description, tag)
    for tag in ("twitter:title", "twitter:description"):
        doc = put(doc, rf'(<meta name="{tag}" content=")[^"]*(">)', title if tag.endswith("title") else description, tag)
    pages = [asdict(p) for p in PAGES]
    return put(doc, r'(<!-- pages:start -->).*?(<!-- pages:end -->)',
               f'<script type="application/json" id="nh-pages">{script_json(pages)}</script>', "the pages markers")


LD = r'(<script type="application/ld\+json">)(.*?)(</script>)'


def home_ld(doc: str) -> Tuple[dict, str]:
    """The home page's structured data, and the date it was last changed (tools/site_stamp writes it from the pin)."""
    found = re.findall(LD, doc, re.S)
    if len(found) != 1:
        raise SystemExit(f"site/index.html should have one JSON-LD script, found {len(found)}")
    ld = json.loads(found[0][1])
    webpage = next(node for node in ld["@graph"] if node["@type"] == "WebPage")
    return ld, webpage["dateModified"]


def page_ld(page: Page, modified: str) -> dict:
    """A page under the home page: what it is, which site it belongs to, and its place in the site."""
    return {"@context": "https://schema.org", "@graph": [
        {"@type": "WebPage", "@id": f"{page.url}#webpage", "url": page.url, "name": page.heading,
         "description": page.description, "inLanguage": "en", "dateModified": modified,
         "isPartOf": {"@type": "WebSite", "@id": f"{SITE_URL}/#website", "name": "NEAR Hub", "url": f"{SITE_URL}/"},
         "breadcrumb": {"@id": f"{page.url}#breadcrumb"},
         "about": {"@type": "Thing", "name": "NEAR Protocol", "sameAs": "https://near.org/"}},
        {"@type": "BreadcrumbList", "@id": f"{page.url}#breadcrumb", "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": HOME.name, "item": HOME.url},
            {"@type": "ListItem", "position": 2, "name": page.name, "item": page.url}]},
    ]}


def with_ld(doc: str, ld: dict) -> str:
    return re.sub(LD, lambda m: m.group(1) + script_json(ld) + m.group(3), doc, count=1, flags=re.S)


def fallback(page: Page) -> str:
    """What a reader without scripts, or a crawler that runs none, finds on the page: what it covers, and every page.
    Links are written from the site's top folder, like the rest of site/index.html, and moved with it."""
    items = "".join(
        f'<li><a href="{p.slug + "/" if p.slug else "./"}">'
        f'{"The Long Case: NEAR, tested claim by claim" if p is HOME else attr(p.name)}</a>: {attr(p.description)}</li>'
        for p in PAGES if p is not page
    )
    return (
        '<article class="seo-fallback">'
        f"<h1>{attr(page.heading)}</h1>"
        f"<p>{attr(page.description)}</p>"
        "<p>The charts on this page are drawn by JavaScript. Every figure comes from an open warehouse rebuilt each "
        "night from public data, and each question shows its SQL.</p>"
        "<section><h2>The other pages of NEAR Hub</h2>"
        f"<ul>{items}</ul>"
        "</section>"
        "<section><h2>Open data warehouse and methodology</h2><ul>"
        '<li><a href="docs/">NEAR Hub Docs: a guide to every warehouse table and field</a></li>'
        '<li><a href="https://github.com/mojtb/near-hub">Source code, SQL queries, and thesis methodology on GitHub</a></li>'
        "</ul></section>"
        "</article>"
    )


def from_folder(doc: str) -> str:
    """A page one folder down: its links to the site's files climb out of the folder first (shared/app.js becomes
    ../shared/app.js, ./ becomes ../). Full addresses, addresses from the top (/) and #-links are left alone."""
    def move(m: re.Match) -> str:
        value = m.group(2)
        if re.match(r"(?:[a-z][a-z0-9+.-]*:|/|#)", value, re.I):
            return m.group(0)
        return f'{m.group(1)}../{value[2:] if value.startswith("./") else value}"'
    return re.sub(r'(\s(?:href|src)=")([^"]*)"', move, doc)


# ---- The pages of text: the thesis and About -----------------------------------------------------------------------

THESIS = SITE / "thesis" / "index.md"  # written by tools/thesis.py with THESIS.md
ABOUT = ROOT / "tools" / "site_about.md"
CLAIMS = ROOT / "registry" / "claims.csv"
APP = SITE / "shared" / "app.js"
CATALOG = SITE / "shared" / "catalog.js"
TEXT_HUE = "#1fb58a"         # META_HUE in site/shared/app.js: the colour of the pages that are not subjects
THESIS_FIRST = "2026-11-13"  # the day THESIS.md was first published, the article's datePublished
THESIS_LEDE = ("The verdict, the sums behind it and the evidence for and against, rewritten each night from the "
               "warehouse. Each claim links to its chart.")
# An id the scripts would read as one of the site's pages (s-supply, sources), or as a question written as questions
# were before (a-burn), which a heading must not take; nor may it take a question's own id (burn)
ROUTE_LIKE = re.compile(r"(?:[sa]-|(?:overview|sources|library|chain|studio|studio-edit)$)")
QUESTION = re.compile(r"\{id:'([a-z0-9-]+)',(?:isNew:true,)?subject:'([a-z]+)'")
# A code span or a link, which the steps that add links leave alone
CODE_OR_LINK = re.compile(r"(`[^`]*`|\[[^\]]*\]\([^)\s]*\))")


def inline(text: str) -> str:
    """One line of Markdown as HTML, in the forms the thesis uses: `code`, [a link](to), **bold** and _italic_. An
    underscore inside a word (fct_peer_daily) is a letter, not the start of italics."""
    codes: List[str] = []

    def code(m: re.Match) -> str:
        codes.append(f"<code>{attr(m.group(1))}</code>")
        return f"\x00{len(codes) - 1}\x00"

    html = attr(re.sub(r"`([^`]+)`", code, text))
    html = re.sub(r"\[([^\]]+)\]\(([^)\s]+)\)", r'<a href="\2">\1</a>', html)
    html = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", html)
    html = re.sub(r"(?<![\w*])_(?=\S)(.+?)(?<=\S)_(?!\w)", r"<em>\1</em>", html)
    return re.sub(r"\x00(\d+)\x00", lambda m: codes[int(m.group(1))], html)


def blocks(md: str) -> List[Tuple[str, object]]:
    """Markdown as a list of blocks: ("h1"/"h2"/"h3", text), ("p", text), ("ul"/"ol", [items]), ("table", [rows]).
    A paragraph may run over several lines; a list item continues on lines indented by two spaces."""
    lines, out, i = md.splitlines(), [], 0
    starts = re.compile(r"(?:#{1,3} |\||- |\d+\. )")
    while i < len(lines):
        line = lines[i].rstrip()
        if not line.strip():
            i += 1
        elif m := re.match(r"(#{1,3}) (.+)", line):
            out.append((f"h{len(m.group(1))}", m.group(2).strip()))
            i += 1
        elif line.startswith("|"):
            j = i
            while j < len(lines) and lines[j].startswith("|"):
                j += 1
            out.append(("table", lines[i:j]))
            i = j
        elif m := re.match(r"- |\d+\. ", line):
            kind, marker, items = ("ul", r"- ", []) if m.group(0) == "- " else ("ol", r"\d+\. ", [])
            while i < len(lines) and (re.match(marker, lines[i]) or (items and re.match(r"  \S", lines[i]))):
                if re.match(marker, lines[i]):
                    items.append(re.sub(marker, "", lines[i], count=1).strip())
                else:
                    items[-1] += " " + lines[i].strip()
                i += 1
            out.append((kind, items))
        else:
            j = i + 1
            while j < len(lines) and lines[j].strip() and not starts.match(lines[j]):
                j += 1
            out.append(("p", " ".join(part.strip() for part in lines[i:j])))
            i = j
    return out


def table_cells(row: str) -> List[str]:
    inner = row.strip()
    if not (inner.startswith("|") and inner.endswith("|")):
        raise SystemExit(f"a table row should start and end with |: {row!r}")
    return [cell.strip().replace("\\|", "|") for cell in re.split(r"(?<!\\)\|", inner[1:-1])]


def table(rows: List[str]) -> str:
    """A Markdown table as HTML. A column whose every value is short (a figure, a date) does not wrap. Each cell
    carries its column's name, which a phone shows beside the value when the rows stack."""
    head = table_cells(rows[0])
    body = [table_cells(row) for row in rows[2:]]
    if len(rows) < 3 or not re.fullmatch(r"\|(?:\s*:?-+:?\s*\|)+", rows[1].strip()) or any(len(r) != len(head) for r in body):
        raise SystemExit(f"a table should have a head, a rule and rows of the same width: {rows[0]!r}")
    plain = lambda cell: re.sub(r"\[([^\]]*)\]\([^)]*\)|[*`]", lambda m: m.group(1) or "", cell)
    nowrap = [' class="nw"' if all(len(plain(r[k])) <= 18 for r in body) else "" for k in range(len(head))]
    names = [f' data-th="{attr(plain(cell))}"' for cell in head]
    th = "".join(f'<th scope="col">{inline(cell)}</th>' for cell in head)
    tr = "".join("<tr>" + "".join(f"<td{nowrap[k]}{names[k]}>{inline(cell)}</td>" for k, cell in enumerate(row))
                 + "</tr>" for row in body)
    return f'<div class="sp-tbl"><table><thead><tr>{th}</tr></thead><tbody>{tr}</tbody></table></div>'


def render(parts: List[Tuple[str, object]]) -> str:
    html = []
    for kind, value in parts:
        if kind == "p":
            html.append(f"<p>{inline(value)}</p>")
        elif kind in ("ul", "ol"):
            html.append(f"<{kind}>" + "".join(f"<li>{inline(item)}</li>" for item in value) + f"</{kind}>")
        elif kind == "table":
            html.append(table(value))
        elif kind == "h3":
            html.append(f"<h3>{inline(value)}</h3>")
        else:
            raise SystemExit(f"a page of text has a {kind} where a section's body should be")
    return "".join(html)


def heading_id(text: str, taken: set) -> str:
    """The id GitHub gives a heading, so a link the thesis writes for GitHub (#how-far-away) works here too."""
    base = re.sub(r"[^\w\- ]", "", text.lower()).strip().replace(" ", "-")
    if ROUTE_LIKE.match(base):
        raise SystemExit(f"the heading {text!r} would get the id {base!r}, which the site's scripts read as a page")
    if base.split("--")[0] in question_ids():
        raise SystemExit(f"the heading {text!r} would get the id {base!r}, which the site's scripts read as a question")
    hid, n = base, 0
    while hid in taken:
        n += 1
        hid = f"{base}-{n}"
    taken.add(hid)
    return hid


def outside_code_and_links(md: str, change: Callable[[str], str]) -> str:
    """Apply `change` to the Markdown outside its code spans and links."""
    return "".join(part if CODE_OR_LINK.fullmatch(part) else change(part) for part in CODE_OR_LINK.split(md))


@lru_cache(maxsize=1)
def question_ids() -> Dict[str, str]:
    """Each question in site/shared/app.js by its id, which is its address on its subject's page, and its subject."""
    return dict(QUESTION.findall(APP.read_text()))


def claim_places(app_js: str, claims_csv: str) -> Dict[str, Tuple[str, str]]:
    """Each claim's id, its words, and the place on the site that charts it, written from the site's top folder
    (supply/#unlocks): CLAIM_AT in site/shared/app.js names the question, and the question's subject its page."""
    found = re.search(r"const CLAIM_AT=\{([^}]*)\}", app_js)
    if not found:
        raise SystemExit("site/shared/app.js should define CLAIM_AT, the question that charts each claim")
    at = dict(re.findall(r"(\w+):'([a-z0-9-]+)'", found.group(1)))
    subject_of = dict(QUESTION.findall(app_js))
    slug_of = {p.key: p.slug for p in PAGES}
    words = {row["claim_id"]: row["claim"] for row in csv.DictReader(io.StringIO(claims_csv))}
    places = {}
    for claim_id, target in at.items():
        key = f"s-{subject_of[target]}" if target in subject_of else target
        if claim_id not in words or key not in slug_of:
            raise SystemExit(f"CLAIM_AT in site/shared/app.js sends {claim_id} to {target}, which is not a claim and a page")
        places[claim_id] = (words[claim_id], f"{slug_of[key]}/" + (f"#{target}" if target in subject_of else ""))
    return places


def with_claim_links(md: str, places: Dict[str, Tuple[str, str]]) -> str:
    """Each claim, where the thesis names it (a table's first cell, a bold lead, a quotation), links to the question
    that charts it."""
    for words, to in sorted(places.values(), key=lambda place: -len(place[0])):
        for old, new in ((f"| {words} |", f"| [{words}]({to}) |"), (f"**{words}.**", f"**[{words}]({to}).**"),
                         (f'"{words}"', f'"[{words}]({to})"')):
            md = md.replace(old, new)
    return md


def with_page_links(md: str) -> str:
    """A subject page the text names ("the Supply page", "the Usage and Capital pages") links to that page."""
    names = {("ETF" if p.slug == "etf" else p.slug.capitalize()): p.slug for p in PAGES if p.key.startswith("s-")}
    alt = "|".join(sorted(names, key=len, reverse=True))
    each = lambda text: re.sub(rf"\b({alt})\b", lambda m: f"[{m.group(1)}]({names[m.group(1)]}/)", text)

    def change(text: str) -> str:
        text = re.sub(rf"\b([Tt]he) ({alt}) page\b", lambda m: f"[{m.group(1)} {m.group(2)} page]({names[m.group(2)]}/)", text)
        return re.sub(rf"\b((?:{alt})(?:, (?:{alt}))* and (?:{alt})) pages\b", lambda m: f"{each(m.group(1))} pages", text)
    return outside_code_and_links(md, change)


def with_table_links(md: str, tables: set) -> str:
    """A warehouse table the text names (`gold.fct_peer_daily`, or fct_peer_daily in brackets) links to its entry in
    the docs, whose address for a table is its name with hyphens (docs/#fct-peer-daily)."""
    to = lambda name: f"docs/#{name.replace('_', '-')}"
    md = re.sub(r"(?<!\[)`((?:gold|silver)\.([a-z0-9_]+))`",
                lambda m: f"[`{m.group(1)}`]({to(m.group(2))})" if m.group(2) in tables else m.group(0), md)
    return outside_code_and_links(md, lambda text: re.sub(
        r"(?<![\w./-])((?:fct|stg|dim|dq|int)_[a-z0-9_]+)(?!\w)",
        lambda m: f"[{m.group(1)}]({to(m.group(1))})" if m.group(1) in tables else m.group(0), text))


def text_page(page: Page, parts: List[Tuple[str, object]], lede: str, asof: str = "", note: str = "") -> str:
    """A page of text as it goes inside <main>: the title over its lede and the date of its data, then its sections
    beside a list of them. The blocks before the first section are the caller's: they become the lede. Links are
    written from the site's top folder, like the rest of site/index.html, and moved with it."""
    if not parts or parts[0][0] != "h1" or sum(kind == "h1" for kind, _ in parts) != 1:
        raise SystemExit(f"the Markdown for {page.slug}/ should have one # title, at its top")
    sections: List[Tuple[str, str, list]] = []
    taken: set = set()
    for kind, value in parts[1:]:
        if kind == "h2":
            sections.append((value, heading_id(value, taken), []))
        elif sections:
            sections[-1][2].append((kind, value))
    toc = "".join(f'<li><a href="#{sid}">{inline(name)}</a></li>' for name, sid, _ in sections)
    body = "".join(f'<section class="sp-sec" data-sec="{sid}" aria-labelledby="{sid}"><h2 id="{sid}">{inline(name)}</h2>'
                   f"{render(rest)}</section>" for name, sid, rest in sections)
    return (
        f'<article class="sp" id="nh-static" data-page="{page.key}" style="--hue:{TEXT_HUE}">'
        '<header class="night s-night sp-hero"><div class="wrap s-hero">'
        '<nav class="s-top" aria-label="Page"><a class="crumb" href="./">Overview</a></nav>'
        f'<div class="s-head mt-head"><div><h1>{inline(parts[0][1])}</h1><p>{lede}</p>'
        + (f'<p class="s-asof">{asof}</p>' if asof else "")
        + "</div></div></div></header>"
        '<div class="sheet"><div class="wrap sp-wrap">'
        f'<nav class="sp-toc" aria-labelledby="sp-toc-h"><h2 id="sp-toc-h">On this page</h2><ol>{toc}</ol></nav>'
        f'<div class="sp-text">{body}{note}</div>'
        "</div></div></article>"
    )


def thesis_page(page: Page, md: str, places: Dict[str, Tuple[str, str]], tables: set) -> Tuple[str, str]:
    """The thesis page from site/thesis/index.md, and its title. Its opening line gives the days the data runs through,
    which become the line under the title."""
    dates = re.search(r"data through (\d{1,2} \w{3} \d{4}), fees and revenue settled through (\d{1,2} \w{3} \d{4})", md)
    if not dates:
        raise SystemExit("site/thesis/index.md should open by giving the days its data and its fees run through "
                         "(tools/thesis.py)")
    asof = f"Data through {dates.group(1)}. Fees and revenue are final to {dates.group(2)}."
    parts = blocks(with_table_links(with_page_links(with_claim_links(md, places)), tables))
    note = ('<p class="sp-note">How each claim is measured, and how to rebuild every figure, is set out in '
            f'<a href="{REPO_URL}/blob/main/THESIS.md#how-each-claim-is-measured">THESIS.md</a> in the repository.</p>')
    return text_page(page, parts, attr(THESIS_LEDE), asof, note), parts[0][1]


def about_page(page: Page, md: str) -> str:
    """About from tools/site_about.md: its one paragraph before the first section is the lede."""
    parts = blocks(md)
    lede = [value for kind, value in parts[1:next(k for k, (kind, _) in enumerate(parts) if kind == "h2")]]
    if len(lede) != 1:
        raise SystemExit("tools/site_about.md should have one paragraph between its title and its first section")
    return text_page(page, parts, inline(lede[0]))


def text_ld(page: Page, modified: str, author: dict, headline: str = "") -> dict:
    """The structured data of a page of text: the thesis is an article by its author; About is about its author."""
    ld = page_ld(page, modified)
    webpage = ld["@graph"][0]
    if page.slug == "about":
        webpage["@type"] = "AboutPage"
        webpage["mainEntity"] = author
    if page.slug == "thesis":
        ld["@graph"].insert(0, {
            "@type": "Article", "@id": f"{page.url}#article", "headline": headline, "description": page.description,
            "inLanguage": "en", "datePublished": THESIS_FIRST, "dateModified": modified, "author": author,
            "image": f"{SITE_URL}/share-card.png", "mainEntityOfPage": {"@id": f"{page.url}#webpage"},
            "isPartOf": {"@id": f"{SITE_URL}/#website"}, "about": webpage["about"]})
    return ld


def subpage(home: str, page: Page, modified: str, ld: Optional[dict] = None, text: str = "") -> str:
    doc = with_head(home, page)
    doc = with_ld(doc, ld or page_ld(page, modified))
    if page.kind == "text":
        doc = put(doc, r'(<main id="main")[^>]*>.*?(</main>)', ">" + text, "a <main> element")
    else:
        doc = put(doc, r"(<!-- seo:start -->).*?(<!-- seo:end -->)", fallback(page), "the <noscript> summary markers")
    doc = from_folder(doc)
    doc = put(doc, r'(<html lang="en")(>)', f' data-page="{page.key}" data-root="../"', '<html lang="en">')
    if "<head>\n" not in doc:
        raise SystemExit("site/index.html should open its head with <head> on a line of its own")
    return doc.replace("<head>\n", f"<head>\n{MARK}\n", 1)


def sitemap(modified: str) -> str:
    urls = [p.url for p in PAGES] + [f"{SITE_URL}/docs/"]
    entries = "\n".join(f"  <url>\n    <loc>{u}</loc>\n    <lastmod>{modified}</lastmod>\n  </url>" for u in urls)
    return ('<?xml version="1.0" encoding="UTF-8"?>\n'
            '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
            f"{entries}\n</urlset>\n")


def write(path: Path, text: str) -> bool:
    if path.exists() and path.read_text() == text:
        return False
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text)
    return True


def build(home_text: str) -> Tuple[str, List[Tuple[Page, str]], str]:
    """The home page with its head and page list set, each other page, and the sitemap: all from site/index.html,
    with the pages of text from site/thesis/index.md and tools/site_about.md."""
    home = with_head(home_text, HOME)
    ld, modified = home_ld(home)
    webpage = next(node for node in ld["@graph"] if node["@type"] == "WebPage")
    webpage["name"], webpage["description"] = HOME.title, HOME.description
    home = with_ld(home, ld)
    author = next(node["author"] for node in ld["@graph"] if "author" in node)
    catalog = CATALOG.read_text()
    tables = set(json.loads(catalog[catalog.index("{"):catalog.rindex("}") + 1])["tables"])

    def text_of(page: Page) -> Tuple[str, dict]:
        if page.slug == "thesis":
            if not THESIS.exists():
                raise SystemExit("site/thesis/index.md is missing: `make thesis` writes it")
            text, headline = thesis_page(page, THESIS.read_text(), claim_places(APP.read_text(), CLAIMS.read_text()), tables)
            return text, text_ld(page, modified, author, headline)
        if page.slug == "about":
            return about_page(page, ABOUT.read_text()), text_ld(page, modified, author)
        raise SystemExit(f"{page.slug}/ is a page of text, and tools/site_pages.py does not say where its words come from")

    pages = []
    for page in PAGES[1:]:
        if page.kind == "text":
            text, data = text_of(page)
            pages.append((page, subpage(home, page, modified, data, text)))
        else:
            pages.append((page, subpage(home, page, modified)))
    return home, pages, sitemap(modified)


def main() -> None:
    home, pages, site_map = build(PAGE.read_text())
    changed = [name for name, path, text in [("index.html", PAGE, home), ("sitemap.xml", SITEMAP, site_map)]
               + [(f"{p.slug}/index.html", SITE / p.slug / "index.html", text) for p, text in pages]
               if write(path, text)]
    # A folder this wrote for a page that is no longer in PAGES goes
    slugs = {p.slug for p in PAGES}
    for old in sorted(SITE.glob("*/index.html")):
        if old.parent.name not in slugs and MARK in old.read_text():
            old.unlink()
            if not any(old.parent.iterdir()):
                old.parent.rmdir()
            changed.append(f"removed {old.parent.name}/index.html")
    print(f"{len(PAGES)} pages, each at its own address, and site/sitemap.xml"
          + (f" ({', '.join(changed)})" if changed else " (unchanged)"))


if __name__ == "__main__":
    main()
