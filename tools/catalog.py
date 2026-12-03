"""Generate docs/DATA_CATALOG.md, docs/RECONCILIATION.md, data/gold/_catalog.json and the README's expected
results from the built warehouse.

Descriptions, grains and units come from warehouse/models/gold/_gold.yml, read through dbt's manifest, so
the catalog can never drift from the tables it describes. Run `make catalog` after `make warehouse`.
"""
from __future__ import annotations

import json
import os
from datetime import date
from pathlib import Path
from typing import Any, Dict, List

import duckdb

ROOT = Path(__file__).resolve().parents[1]
DOCS = ROOT / "docs"
AREAS = [
    ("Calendar and registry", ["dim_date", "dim_entity", "dim_token", "dim_event", "dim_block_day", "dim_protocol", "dim_source"]),
    ("Chain usage, supply and parameters", ["fct_chain_daily", "fct_supply_daily", "fct_circulating_supply_daily", "fct_protocol_config", "fct_contract_daily", "fct_receiver_sample_daily"]),
    ("NEAR's public BigQuery dataset", ["fct_bigquery_chain_daily", "fct_bigquery_receiver_daily", "fct_bigquery_contract_daily", "fct_bigquery_action_daily",
                                        "fct_bigquery_circulating_supply_daily", "fct_bigquery_signer_cohort_monthly",
                                        "fct_bigquery_signer_daily", "fct_bigquery_caller_daily", "fct_bigquery_staking_balance_daily"]),
    ("NEAR Intents and revenue", ["fct_intents_daily", "fct_intents_chain_daily", "fct_intents_asset_daily", "fct_intents_fee_channels",
                                  "fct_intents_dashboard_readings", "fct_dune_intents_asset_daily", "fct_dune_intents_chain_daily", "fct_dune_intents_swaps_daily",
                                  "fct_dune_intents_tvl_daily", "fct_dune_intents_tvl_asset_daily", "fct_intents_pool_chain_monthly", "fct_dune_dashboard_results",
                                  "fct_intents_1click_daily", "fct_intents_1click_channel_daily", "fct_intents_1click_pair_daily", "fct_intents_1click_route_daily", "fct_intents_1click_size_daily",
                                  "fct_intents_1click_fee_recipient_daily", "fct_revenue_capture", "fct_revenue_page_emissions", "fct_revenue_page_monthly"]),
    ("Wallets", ["fct_wallet_transfers", "fct_wallet_flows_daily", "fct_wallet_counterparties", "fct_revenue_inflows_daily", "fct_wallet_balance_daily", "fct_wallet_holdings", "fct_token_holders"]),
    ("Security and staking", ["fct_validator_epoch", "fct_validator_summary", "fct_chain_signatures_daily", "fct_mpc_state", "fct_mpc_participants", "fct_mpc_operators", "fct_lst_snapshot"]),
    ("Capital and DeFi", ["fct_protocol_tvl_daily", "fct_defi_tvl_daily", "fct_exchange_balance_daily", "fct_protocol_fees_snapshot", "fct_stablecoin_assets", "fct_yield_pools"]),
    ("Market and peers", ["fct_market_daily", "fct_token_prices", "fct_token_price_daily", "fct_peer_daily", "fct_peer_supply_readings", "fct_peer_app_fees_snapshot",
                          "fct_peer_chain_fees_snapshot", "fct_swap_services_daily", "fct_etf_nrr_daily", "fct_etf_nrr_chain_daily"]),
    ("Developers and governance", ["fct_dev_activity_weekly", "fct_repo_snapshot", "fct_catalog_projects", "fct_governance_threads", "fct_governance_proposals", "fct_governance_decisions",
                                   "fct_venear_snapshot"]),
    ("Thesis models", ["fct_thesis_scorecard", "fct_thesis_scorecard_daily", "dim_claim", "fct_net_dilution_daily", "fct_deflation_scenarios",
                       "fct_intents_unit_economics_monthly", "fct_intents_channel_economics_monthly", "fct_intents_concentration_monthly",
                       "fct_valuation_multiples_daily", "fct_usage_quality_daily", "fct_usage_lead_correlations",
                       "fct_etf_absorption_daily"]),
    ("Data quality", ["dq_reconciliation", "dq_freshness", "dq_revisions", "dq_ingest_runs", "dq_provenance", "dq_bigquery_tables", "dq_bigquery_reads"]),
]
DATE_COLUMNS = ("date_day", "snapshot_date", "week_start", "month_start", "event_date")


def _cell(value: Any) -> str:
    return str(value if value is not None else "").replace("|", "\\|").replace("\n", " ")


def _table_facts(con: duckdb.DuckDBPyConnection, table: str, columns: List[str]) -> Dict[str, Any]:
    rows = con.execute(f'select count(*) from gold."{table}"').fetchone()[0]
    facts: Dict[str, Any] = {"rows": rows, "first": None, "last": None}
    for column in DATE_COLUMNS:
        if column in columns:
            first, last = con.execute(f'select min("{column}"), max("{column}") from gold."{table}"').fetchone()
            facts.update(first=str(first) if first else None, last=str(last) if last else None)
            break
    return facts


def build_catalog(con: duckdb.DuckDBPyConnection) -> List[Dict[str, Any]]:
    manifest = json.loads((ROOT / "warehouse" / "target" / "manifest.json").read_text())
    nodes = {n["name"]: n for n in manifest["nodes"].values() if n["resource_type"] == "model" and n["schema"] == "gold"}
    types = {}
    for table, column, data_type in con.execute("select table_name, column_name, data_type from information_schema.columns where table_schema = 'gold' order by ordinal_position").fetchall():
        types.setdefault(table, []).append((column, data_type))
    uncatalogued = set(types) - {t for _, tables in AREAS for t in tables}
    if uncatalogued:
        raise SystemExit(f"Gold tables missing from AREAS in tools/catalog.py: {sorted(uncatalogued)}")
    catalog = []
    for area, tables in AREAS:
        for table in tables:
            node = nodes[table]
            meta = node.get("meta") or node.get("config", {}).get("meta", {})
            columns = []
            for column, data_type in types[table]:
                doc = node["columns"].get(column, {})
                unit = (doc.get("meta") or doc.get("config", {}).get("meta", {})).get("unit", "")
                columns.append({"name": column, "type": data_type, "unit": unit, "description": doc.get("description", "")})
            facts = _table_facts(con, table, [c["name"] for c in columns])
            catalog.append({"area": area, "table": table, "description": node.get("description", ""), "grain": meta.get("grain", ""),
                            "sources": meta.get("sources", ""), "path": f"data/gold/{table}.parquet", "columns": columns, **facts})
    return catalog


def write_catalog(catalog: List[Dict[str, Any]]) -> None:
    lines = ["# Data catalog", "",
             "Generated by `make catalog`. Do not edit by hand: descriptions live in `warehouse/models/gold/_gold.yml`.", "",
             f"{len(catalog)} gold tables and {sum(len(t['columns']) for t in catalog)} columns. Every table is in `data/gold/` as Parquet.", ""]
    for area, _ in AREAS:
        lines += [f"## {area}", "", "| Table | Rows | Dates | Grain |", "|---|---|---|---|"]
        for t in [t for t in catalog if t["area"] == area]:
            dates = f"{t['first']} to {t['last']}" if t["first"] else ""
            lines.append(f"| [`{t['table']}`](#{t['table']}) | {t['rows']:,} | {dates} | {_cell(t['grain'])} |")
        lines.append("")
    for t in catalog:
        lines += [f"### {t['table']}", "", t["description"], "", f"- **Grain:** {t['grain']}", f"- **Sources:** {t['sources']}", f"- **File:** `{t['path']}`", "",
                  "| Column | Type | Unit | Description |", "|---|---|---|---|"]
        lines += [f"| `{c['name']}` | {c['type']} | {_cell(c['unit'])} | {_cell(c['description'])} |" for c in t["columns"]]
        lines.append("")
    (DOCS / "DATA_CATALOG.md").write_text("\n".join(lines))


def _number(value: Any) -> str:
    if value is None:
        return ""
    return f"{value:,.4f}" if abs(value) < 100 else f"{value:,.0f}"


def write_reconciliation(con: duckdb.DuckDBPyConnection) -> None:
    rows = con.execute("""
        select check_id, metric, subject, source_a, value_a, source_b, value_b, diff_pct, tolerance_pct, independence, status, explanation
        from gold.dq_reconciliation order by case status when 'differs' then 0 when 'not_available' then 1 else 2 end, check_id, subject""").fetchall()
    as_of = con.execute("select max(as_of) from gold.dq_freshness").fetchone()[0]
    counts: Dict[str, int] = {}
    for r in rows:
        counts[r[10]] = counts.get(r[10], 0) + 1
    independent = sum(1 for r in rows if r[9] == "independent" and r[10] == "agree")
    lines = ["# Reconciliation report", "", f"Generated by `make catalog` from `gold.dq_reconciliation`, using data through {as_of}.", "",
             f"{len(rows)} comparisons: {counts.get('agree', 0)} agree, {counts.get('differs', 0)} differ, {counts.get('not_available', 0)} not available. "
             f"{independent} of the agreements are between independent sources. The others share an upstream, usually NEAR's Dune uploads, so they prove less.", "",
             "| Status | Check | Subject | Source A | Value A | Source B | Value B | Gap % | Tolerance % | Independence |", "|---|---|---|---|---|---|---|---|---|---|"]
    for r in rows:
        gap = f"{r[7]:.3f}" if r[7] is not None else ""
        lines.append(f"| {r[10]} | `{r[0]}` | {_cell(r[2])} | {_cell(r[3])} | {_number(r[4])} | {_cell(r[5])} | {_number(r[6])} | {gap} | {r[8]:g} | {r[9]} |")
    explained = [r for r in rows if r[10] == "differs"]
    lines += ["", "## Why the gaps exist", ""]
    lines += [f"- **`{r[0]}`**: {r[11] or 'not explained yet'}" for r in explained] or ["No gaps beyond tolerance."]
    (DOCS / "RECONCILIATION.md").write_text("\n".join(lines) + "\n")


def expected_results(con: duckdb.DuckDBPyConnection) -> str:
    """The README block that `make verify` holds to the warehouse. Each line is a question with its answer."""
    one = lambda sql: con.execute(sql).fetchone()
    tables, columns = one("select count(distinct table_name), count(*) from information_schema.columns where table_schema = 'gold'")
    as_of, last_day = one("select max(as_of), mode(latest_data_day) from gold.dq_freshness")
    dune_day = one("select max(snapshot_date) - 1 from gold.fct_intents_dashboard_readings")[0]
    agree, differ = one("select count(*) filter (where status = 'agree'), count(*) filter (where status = 'differs') from gold.dq_reconciliation")
    minted, config = one("select value_a, value_b from gold.dq_reconciliation where check_id = 'issuance_rate_30d_minted_vs_config'")
    llama, wallets = one("select value_a, value_b from gold.dq_reconciliation where check_id = 'intents_revenue_all_time_defillama_vs_wallets'")
    nb, dune = one("select value_a, value_b from gold.dq_reconciliation where check_id = 'intents_volume_all_time_nearblocks_vs_dune_public'")
    participants, threshold = one("select participants, threshold from gold.fct_mpc_state order by snapshot_date desc limit 1")
    channel, share, channel_read = one("select referral, share_of_listed_fees, snapshot_date from gold.fct_intents_fee_channels order by snapshot_date desc, channel_rank limit 1")
    chain_shares, fund_shares = one("select value_a, value_b from gold.dq_reconciliation where check_id = 'etf_nrr_shares_chain_vs_fund'")
    circulating, circulating_share = one("select circulating_supply_near, circulating_share_of_total from gold.fct_circulating_supply_daily order by date_day desc limit 1")
    live_chain, live_nearblocks = one("select value_a, value_b from gold.dq_reconciliation where check_id = 'circulating_supply_last_live_day_chain_vs_nearblocks'")
    lines = [
        f"- Data through: **{last_day}**, the last full UTC day before the pinned snapshot of {as_of}; `dq_freshness` lists any source that ends earlier",
        f"- Gold tables and columns: **{tables}** and **{columns}**",
        f"- Reconciliation: **{agree}** comparisons agree, **{differ}** differ, each with a written explanation",
        f"- Issuance over the last 30 days, from supply change plus burn: **{minted * 100:.2f}%** a year, against **{config * 100:.2f}%** in the protocol config",
        f"- Circulating supply, built from NEAR's lockup contracts: **{circulating / 1e6:,.2f}M** NEAR, **{circulating_share * 100:.2f}%** of total supply; on 2025-08-26, the last day NearBlocks computed its own, **{live_chain / 1e6:,.2f}M** against **{live_nearblocks / 1e6:,.2f}M**",
        f"- Captured Intents revenue, all time: **${llama / 1e6:.2f}M** per DefiLlama, **${wallets / 1e6:.2f}M** rebuilt from wallet transfers",
        f"- Public Intents volume, all time through {dune_day}, the last full day of the latest Dune reading: **${nb / 1e9:.2f}B** per NearBlocks, **${dune / 1e9:.2f}B** per NEAR's dashboard on Dune",
        f"- Chain Signatures: **{participants}** MPC participants with a threshold of **{threshold}**",
        f"- Largest Intents fee channel, per NEAR's dashboard on Dune as read on {channel_read}: **{channel}**, with **{share * 100:.0f}%** of listed fees",
        f"- Bitwise NEAR ETF shares outstanding: **{fund_shares:,.0f}** per the fund, **{chain_shares:,.0f}** counted on chain in whole baskets",
    ]
    return "\n".join(lines)


def closest_call(con: duckdb.DuckDBPyConnection) -> Dict[str, Any]:
    """The tested claim nearest its bar. The gap is a share of the bar; where the bar is zero the claim measures a
    change between two periods, so the measured value is the gap. `if_reversed` is the tally with that result turned."""
    cur = con.execute("""
        select s.claim_id, s.claim, s.side, s.status, s.value, s.threshold,
               case when s.threshold = 0 then abs(s.value) else abs(s.value - s.threshold) / abs(s.threshold) end as gap,
               count(*) filter (where (s.side = 'bull') = (s.status = 'holds')) over () as stands_for,
               count(*) filter (where (s.side = 'bull') <> (s.status = 'holds')) over () as stands_against
        from gold.fct_thesis_scorecard s
        where s.status in ('holds', 'fails')
        order by gap, s.claim_id limit 1""")
    row = dict(zip([d[0] for d in cur.description], cur.fetchone()))
    turn = -1 if (row["side"] == "bull") == (row["status"] == "holds") else 1
    row["if_reversed"] = (row["stands_for"] + turn, row["stands_against"] - turn)
    return row


def verdict(con: duckdb.DuckDBPyConnection, newest: bool = False) -> str:
    """The README's headline result, so the first thing a reader sees cannot drift from the scorecard.

    The README reads the settled day. With `newest`, the figures are the newest day's, as the site's home page reads
    them (tools/horizon.newest_days), for the page's summary for search engines; the multiples and years then say when
    they rest on fees that can still be revised."""
    one = lambda sql: con.execute(sql).fetchone()
    # A claim for the case supports it when it holds; a claim naming a risk supports it when it fails.
    # A claim the data cannot settle (not_testable, not_settled) is on neither side.
    stands = """count(*) filter (where (side = 'bull') = (status = 'holds') and status in ('holds', 'fails'))"""
    against = """count(*) filter (where (side = 'bull') <> (status = 'holds') and status in ('holds', 'fails'))"""
    no_test = "count(*) filter (where status not in ('holds', 'fails'))"
    f, a, n, day = one(f"select {stands}, {against}, {no_test}, max(as_of_date) from gold.fct_thesis_scorecard")
    # The same count by what a claim reads (dim_claim.reading): where NEAR stands, and which way it is moving.
    kinds = {r[0]: r[1:] for r in con.execute(f"""
        select c.reading, {stands}, count(*)
        from gold.fct_thesis_scorecard s join (select claim_id, reading from gold.dim_claim) c using (claim_id)
        where s.status in ('holds', 'fails') group by 1""").fetchall()}
    two_ways = (f" Of the {kinds['state'][1]} that test where NEAR stands today, **{kinds['state'][0]}** support it; of the "
                f"{kinds['direction'][1]} that test which way it is moving, **{kinds['direction'][0]}** do."
                if {"state", "direction"} <= set(kinds) else "")
    # The 30 days to the newest day whose fees have settled, which is the window THESIS.md reads; with `newest`, the 30
    # days to the newest full day, which the home page reads
    from tools.horizon import horizon, horizon_on, newest_days, offset_before, rating, recent_change
    days = newest_days(con)
    upto = days["dilution"] if newest else days["settled"]
    off = one(f"select offset_share, date_day from gold.fct_net_dilution_daily where date_day = date '{upto}'")
    # Said only while the count hangs on it: a result within a hundredth of its bar can turn on a source's revision.
    close = closest_call(con)
    by = (f"{close['status']} by {abs(close['value']) * 100:.2f} points" if close["threshold"] == 0
          else f"is {close['gap'] * 100:.1f}% from its bar")
    thin = (f" The closest result, \"{close['claim']}\", {by}; reversed, the count would be "
            f"**{close['if_reversed'][0]}** and **{close['if_reversed'][1]}**.") if close["gap"] < 0.01 else ""
    # The verdict leads, worded as THESIS.md words it: the offset, the break-even multiples today and after the cut, and
    # the years at the measured growth of volume (tools/horizon.py), each with its wording when it turns.
    pace = {r["scenario_id"]: r for r in (horizon_on(con, days["fees"]) if newest else horizon(con)) if r["pace"] == "measured"}
    soft = (f" The multiples and years use fees from after {days['settled']}, which can still be revised."
            if newest and pace["current"]["as_of_date"] > days["settled"] else "")
    m_now, m_cut = pace["current"]["breakeven_volume_multiple"], pace["hsp029_end_state"]["breakeven_volume_multiple"]
    growth, price_day = pace["current"]["growth_a_year"], pace["current"]["as_of_date"]
    rate, status = one("select annual_issuance_rate, status from registry.issuance_scenarios where scenario_id = 'hsp029_end_state'")
    cut = f"{rate * 100:.1f}".rstrip("0").rstrip(".") + "%"
    when = f"once the voted cut of issuance to {cut} is in force" if status == "passed_vote_not_in_force" else f"at the end of HSP-029's ramp to {cut}"
    # What cuts against the measured share and the measured pace, as THESIS.md's verdict words them: the share over the
    # 30 days before these, and the newest 30 days of volume against the 30 before.
    before, recent = offset_before(con, upto if newest else None), recent_change(con)
    offset = (f"Over the 30 days to {off[1]}, the fees NEAR's revenue wallets received and the gas burned "
              f"{'came to' if off[0] >= 1 else 'offset'} **{off[0] * 100:.1f}%** of the new NEAR the chain created"
              + ("" if before is None else
                 f", {'down from' if before > off[0] else 'up from'} **{before * 100:.1f}%** over the 30 days before those"))
    # The author's rating, printed only in the state it was written for (tools/horizon.py)
    rated = rating(off[0], m_now, *kinds["direction"]) if "direction" in kinds else None
    why = (f" The rating is {rated} because the test that decides the case fails, so the evidence does not support buying "
           "on it, and most tests of which way NEAR is moving support it, so the evidence does not support selling either; "
           "it is the author's reading, not investment advice.") if rated else ""
    if off[0] >= 1:
        lead = f"**The gap has closed.** {offset}, so they match it."
    elif m_now <= 1:
        lead = (f"**Not yet.** {offset}; at NEAR's close on {price_day}, today's Intents volume would already be enough to "
                f"match it (**{m_now:.1f}×**). That is arithmetic, not a forecast.{soft}")
    else:
        lead = (f"**Not yet.{f' The rating is {rated}.' if rated else ''}** {offset}; to match it, Intents volume has to be "
                f"**{m_now:.1f}×** today's, " +
                (f"or **{m_cut:.1f}×** {when}." if m_cut > 1 else f"and {when}, today's volume would be enough (**{m_cut:.1f}×**)."))
        if growth is None or growth <= 0:
            lead += (f" Volume {'fell **' + f'{-growth * 100:.0f}%' + '**' if growth and growth < 0 else 'did not grow'} over "
                     f"the last year, so at this pace the gap does not close. That is arithmetic, not a forecast.{soft}")
        else:
            years_cut = pace["hsp029_end_state"]["years_to_breakeven"]
            though = ("" if recent is None else
                      f", {'though' if recent < 0 else 'and'} its newest 30 days are **{abs(recent) * 100:.0f}%** "
                      f"{'below' if recent < 0 else 'above'} the 30 before")
            lead += (f" Volume grew **{growth * 100:.0f}%** over the last year{though}; at that pace, with the price and NEAR's share of "
                     f"fees unchanged, that is about **{pace['current']['years_to_breakeven']:.1f} years** away"
                     + (f", or **{years_cut:.1f}** after the cut" if years_cut else "") + f": arithmetic, not a forecast.{soft}")
    return (f"{lead} At the snapshot of {day}, of {f + a} claims the data can test, "
            f"**{f}** support the long case and **{a}** count against it; **{n}** more cannot be settled "
            f"yet.{two_ways}{why}{thin}")


def source_table(con: duckdb.DuckDBPyConnection) -> str:
    """The data notice's table of sources, generated from registry/sources.csv so the notice cannot drift from it."""
    rows = con.execute("""
        select source, provides, terms_summary, terms_url
        from gold.dim_source
        where provides is not null and lower(provides) not like 'not used%'
        order by source""").fetchall()
    cell = lambda v: (v or "").replace("|", "\\|").replace("\n", " ").strip()
    lines = ["| Source | What it gives this project | Its terms, as read when it was added | Terms page |", "|---|---|---|---|"]
    for source, provides, terms, url in rows:
        link = f"[{cell(url).split('//')[-1].split('/')[0]}]({cell(url)})" if url else "none found"
        lines.append(f"| `{cell(source)}` | {cell(provides)} | {cell(terms)} | {link} |")
    return "\n".join(lines)


def _splice(path: Path, name: str, body: str) -> None:
    """Replace what sits between <!-- name:start --> and <!-- name:end --> in a file that is otherwise written by hand."""
    text = path.read_text()
    start, end = f"<!-- {name}:start -->", f"<!-- {name}:end -->"
    before, rest = text.split(start, 1)
    _, after = rest.split(end, 1)
    path.write_text(f"{before}{start}\n{body}\n{end}{after}")


def write_readme_results(con: duckdb.DuckDBPyConnection) -> None:
    _splice(ROOT / "README.md", "verdict", verdict(con))
    _splice(ROOT / "README.md", "expected", expected_results(con))


def write_data_notice(con: duckdb.DuckDBPyConnection) -> None:
    _splice(ROOT / "DATA_NOTICE.md", "sources", source_table(con))


def main() -> None:
    os.chdir(ROOT)
    DOCS.mkdir(exist_ok=True)
    con = duckdb.connect("data/warehouse.duckdb", read_only=True)
    catalog = build_catalog(con)
    write_catalog(catalog)
    write_reconciliation(con)
    write_readme_results(con)
    write_data_notice(con)
    (ROOT / "data" / "gold" / "_catalog.json").write_text(json.dumps(catalog, indent=1) + "\n")
    print(f"Wrote docs/DATA_CATALOG.md, docs/RECONCILIATION.md, DATA_NOTICE.md's source table "
          f"and data/gold/_catalog.json ({len(catalog)} tables)")


if __name__ == "__main__":
    main()
