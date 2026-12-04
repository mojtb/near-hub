"""`make site`, step 3: tie the page to the files it loads and stamp crawl metadata.

  .venv/bin/python -m tools.site_stamp
site/index.html loads five scripts and two stylesheets from site/shared/. Each link carries `?v=` and the first eight
characters of that file's SHA-256, so a browser or a host never pairs a cached old file with a new page. The page
changes only when a file it loads changed, so running this twice in a row changes nothing. It also writes the data's
date into the footer's "Data through", updates JSON-LD dateModified from data/PINNED, and fills the <noscript> summary
inside <main> from the warehouse so non-JS crawlers read the same live thesis without altering the visible site.
tools/site_pages (step 4) then copies the stamped page to each page's own address and writes site/sitemap.xml.
"""
from __future__ import annotations

import hashlib
import html as html_lib
import re
import sys
from datetime import date
from pathlib import Path
from typing import List, Tuple

import duckdb

from tools.catalog import verdict
from tools.horizon import NEWEST_FULL_DAY
from tools.site_pages import PAGES

ROOT = Path(__file__).resolve().parents[1]
PAGE = ROOT / "site" / "index.html"
WAREHOUSE = ROOT / "data" / "warehouse.duckdb"
PINNED = ROOT / "data" / "PINNED"
# Each file the page loads from site/shared/, with the attribute that names it
FILES = (("src", "catalog.js"), ("src", "data.js"), ("src", "charts.js"), ("src", "viz.js"), ("src", "app.js"),
         ("src", "share.js"), ("href", "app.css"), ("href", "app-tail.css"))

SUBJECT_SUMMARIES: Tuple[Tuple[str, str], ...] = (
    ("NEAR Intents", "Cross-chain swaps settled through NEAR: where the volume goes, who pays for it, and how much reaches NEAR's wallets."),
    ("Revenue", "What reaches NEAR's wallets from those fees, checked against wallet transfers, and what it would take to pay for issuance."),
    ("Supply and issuance", "How much new NEAR appears each year, who is paid it, what comes back, and where the supply sits."),
    ("Governance", "House of Stake proposals, veNEAR voting participation, and protocol parameter votes such as HSP-029."),
    ("Bitwise NEAR ETF", "Bitwise NEAR ETF (NRR) inflows, share counts on chain vs reported, and issuance absorption."),
    ("Market and peers", "NEAR price performance beside peer chains, application-fee valuation multiples, and concentration."),
    ("Capital and DeFi", "Total value locked on NEAR counted once, native vs external capital, and stablecoin supply."),
    ("Network usage", "Distinct signers, transactions, relayed accounts, and application concentration across NEAR Protocol."),
    ("Security", "Validator stake concentration, Nakamoto coefficient, and Chain Signatures MPC operator set."),
    ("Developers", "Weekly core client authors, repository activity, and ecosystem project catalog."),
    ("Checks and limits", "Source-to-source reconciliations: where public NEAR datasets agree, where they diverge, and why."),
)


def _fmt_usd_compact(value: float) -> str:
    if value >= 1e9:
        return f"${value / 1e9:.2f}B"
    if value >= 1e6:
        return f"${value / 1e6:.2f}M"
    if value >= 1e3:
        return f"${value / 1e3:.1f}K"
    return f"${value:,.0f}"


def _md_bold_to_html(text: str) -> str:
    escaped = html_lib.escape(text)
    return re.sub(r"\*\*([^*]+)\*\*", r"<strong>\1</strong>", escaped)


def build_noscript_summary(con: duckdb.DuckDBPyConnection) -> str:
    """Build deterministic semantic HTML inside <noscript> matching the live dashboard's thesis."""
    # The verdict on the newest day, as the home page's case reads it; the README keeps the settled day
    v_html = _md_bold_to_html(verdict(con, newest=True))
    # The hero's own day: the newest full day, as tools/site_data picks it, since these figures are final once it ends
    d_day, minted_usd, rev_usd, offset_share = con.execute(f"""
        select date_day, minted_30d_usd, revenue_inflow_30d_usd, offset_share
        from gold.fct_net_dilution_daily
        where date_day = (select max(date_day) from gold.fct_net_dilution_daily
                          where minted_30d_usd is not null
                            and date_day <= {NEWEST_FULL_DAY})
    """).fetchone()
    tables_n, cols_n = con.execute(
        "select count(distinct table_name), count(*) from information_schema.columns where table_schema = 'gold'"
    ).fetchone()
    claims = con.execute(
        "select claim_id, side, status, claim from gold.fct_thesis_scorecard order by claim_id"
    ).fetchall()
    for_claims: List[str] = []
    against_claims: List[str] = []
    open_claims: List[str] = []
    for _, side, status, claim in claims:
        if status in ("holds", "fails"):
            if (side == "bull") == (status == "holds"):
                prefix = "Holds" if side == "bull" else "Risk did not hold"
                for_claims.append(f"{prefix}: {claim}")
            else:
                prefix = "Does not hold" if side == "bull" else "Risk holds"
                against_claims.append(f"{prefix}: {claim}")
        else:
            open_claims.append(claim)

    closed = rev_usd >= minted_usd
    headline = (
        f"NEAR Protocol created {_fmt_usd_compact(minted_usd)} of new tokens in 30 days. "
        f"Its revenue wallets received {_fmt_usd_compact(rev_usd)}"
        f"{', more than that' if closed else ''}."
    )
    li = lambda items: "".join(f"<li>{html_lib.escape(item)}</li>" for item in items)
    folder = {p.name: p.slug for p in PAGES}
    subjects_html = "".join(
        f'<li><a href="{folder[name]}/"><strong>{html_lib.escape(name)}</strong></a>: {html_lib.escape(desc)}</li>'
        for name, desc in SUBJECT_SUMMARIES
    )
    return (
        '<article class="seo-fallback">'
        f"<h1>{html_lib.escape(headline)}</h1>"
        f"<p><strong>NEAR Hub — The Long Case:</strong> An independent investment case for NEAR Protocol, "
        f"tested claim by claim against public on-chain, protocol, wallet, and market data through {d_day.isoformat()} "
        f"({offset_share * 100:.1f}% of 30-day issuance offset by revenue wallets and gas burn).</p>"
        f"<p>{v_html}</p>"
        "<section>"
        "<h2>The case, tested claim by claim</h2>"
        f"<h3>Supports the long case ({len(for_claims)})</h3>"
        f"<ul>{li(for_claims)}</ul>"
        f"<h3>Counts against the long case ({len(against_claims)})</h3>"
        f"<ul>{li(against_claims)}</ul>"
        f"<h3>Not yet settled ({len(open_claims)})</h3>"
        f"<ul>{li(open_claims)}</ul>"
        "</section>"
        "<section>"
        "<h2>Subjects covered</h2>"
        f"<ul>{subjects_html}</ul>"
        "</section>"
        "<section>"
        "<h2>Open data warehouse and methodology</h2>"
        f"<p>Every chart and scorecard test is built from an open DuckDB and Parquet warehouse "
        f"({tables_n} gold tables and {cols_n} documented columns) that anyone can rebuild from committed raw data.</p>"
        '<ul>'
        '<li><a href="thesis/">The thesis: the verdict, the arithmetic and the evidence for and against</a></li>'
        f'<li><a href="docs/">NEAR Hub Docs: guide to all {tables_n} warehouse tables and {cols_n} fields</a></li>'
        '<li><a href="https://github.com/mojtb/near-hub">Source code, SQL queries, and thesis methodology on GitHub</a></li>'
        '<li><a href="about/">About NEAR Hub: who writes it, how the claims are tested, how to reach the author</a></li>'
        "</ul>"
        "</section>"
        "</article>"
    )


def main() -> None:
    page_text = PAGE.read_text()
    updated = page_text
    for attr, name in FILES:
        path = ROOT / "site" / "shared" / name
        if not path.exists():
            sys.exit(f"{path.relative_to(ROOT)} is missing: run `make site` from the start")
        tag = hashlib.sha256(path.read_bytes()).hexdigest()[:8]
        updated, found = re.subn(rf'({attr}="shared/{re.escape(name)})(?:\?v=[^"]*)?"', rf'\1?v={tag}"', updated)
        if found != 1:
            sys.exit(f"site/index.html should load shared/{name} exactly once, found {found}")

    # The footer's "Data through" is in the page itself, so it is right while the scripts are still loading (they set it again)
    as_of = re.search(r'"asOf":"(\d{4}-\d{2}-\d{2})"', (ROOT / "site" / "shared" / "data.js").read_text()[:400])
    as_of_iso = as_of.group(1) if as_of else None
    if as_of_iso:
        d = date.fromisoformat(as_of_iso)
        updated = re.sub(r"(<b data-asof>)[^<]*(</b>)", rf"\g<1>{d.day} {d:%b %Y}\g<2>", updated)

    pin_date = PINNED.read_text().strip() if PINNED.exists() else (as_of_iso or "")
    if pin_date:
        updated = re.sub(r'("dateModified"\s*:\s*")\d{4}-\d{2}-\d{2}(")', rf"\g<1>{pin_date}\g<2>", updated)

    if "<!-- seo:start -->" in updated and "<!-- seo:end -->" in updated and WAREHOUSE.exists():
        con = duckdb.connect(str(WAREHOUSE), read_only=True)
        con.execute("set threads = 1")
        try:
            seo_body = build_noscript_summary(con)
        finally:
            con.close()
        before, rest = updated.split("<!-- seo:start -->", 1)
        _, after = rest.split("<!-- seo:end -->", 1)
        updated = f"{before}<!-- seo:start -->{seo_body}<!-- seo:end -->{after}"

    if updated != page_text:
        PAGE.write_text(updated)
    print(f"site/index.html loads the {len(FILES)} files in site/shared/ by their hashes")


if __name__ == "__main__":
    main()
