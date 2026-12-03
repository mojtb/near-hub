"""`make thesis`: write THESIS.md from the warehouse's claim scorecard.

  .venv/bin/python -m tools.thesis
Run after `make warehouse`. The warehouse is opened read-only. Every figure in THESIS.md is read from the warehouse
here (gold tables, and silver for the one line about nightly reads), so the file holds no typed number: to change a claim or its bar, edit registry/claims.csv; to change the
wording, edit this module. Running it twice in a row writes the same file.

It also writes site/thesis/index.md, the text of the site's thesis page (nearhub.tech/thesis/, which tools/site_pages.py
writes from it): the same case, shorter, without the sections for readers of the repository. THESIS.md reads the settled
day; the page reads the newest day, as the home page does, and says when its multiples rest on fees still open to revision.
"""
from __future__ import annotations

import csv
import hashlib
import json
import re
import sys
from datetime import date
from pathlib import Path

import duckdb

from tools.horizon import offset_before, rating, recent_change
from tools.horizon import break_even_on, horizon, horizon_on, newest_days

ROOT = Path(__file__).resolve().parents[1]
WAREHOUSE = ROOT / "data" / "warehouse.duckdb"
OUT = ROOT / "THESIS.md"

if not WAREHOUSE.exists():
    sys.exit("data/warehouse.duckdb is missing: run `make warehouse` first")
con = duckdb.connect(str(WAREHOUSE), read_only=True)
con.execute("set threads = 1")


def rows(sql: str) -> list[dict]:
    cur = con.execute(sql)
    names = [d[0] for d in cur.description]
    return [dict(zip(names, r)) for r in cur.fetchall()]


def one(sql: str) -> dict:
    return rows(sql)[0]


def trim(text: str) -> str:
    """12.0% reads 12%, and 2.0x reads 2x."""
    return re.sub(r"\.0+(?=\D|$)", "", text)


def usd(v: float, digits: int = 2) -> str:
    for size, unit in ((1e9, "B"), (1e6, "M"), (1e3, "K")):
        if abs(v) >= size:
            return f"${v / size:.{digits}f}{unit}"
    return f"${v:.0f}"


def near(v: float) -> str:
    return f"{v / 1e6:.2f}M NEAR" if abs(v) >= 1e6 else f"{v:,.0f} NEAR"


def pct(v: float, digits: int = 1) -> str:
    return f"{v * 100:.{digits}f}%"


def day(d: date) -> str:
    return f"{d.day} {d:%b %Y}"


def figure(v, unit: str, bar: bool = False) -> str:
    """A claim's value in its own unit. A bar is written shorter: no sign on a share, no spare zeros."""
    if v is None:
        return "–"
    a = abs(v)
    if unit == "share":
        return trim(pct(v)) if bar else pct(v, 3 if a < 0.001 else 1)
    if unit == "rate":
        if bar:
            return ("−" if v < 0 else "") + trim(pct(a))
        return ("+" if v >= 0 else "−") + pct(a, 2 if a < 0.1 else 1)
    if unit == "share points":
        return trim(f"{v * 100:.1f}") + " points" if bar else ("+" if v >= 0 else "−") + f"{a * 100:.1f} points"
    if unit == "multiple":
        return trim(f"{v:.1f}") + "×" if bar else ("−" if round(v, 2) < 0 else "") + f"{a:.2f}×"
    if unit == "USD":
        return usd(v, 0 if bar else 2)
    if unit == "correlation":
        return f"{a:.2f}" if bar else ("+" if v >= 0 else "−") + f"{a:.2f}"
    return f"{v:,.0f}"


def cell(text: str) -> str:
    return str(text).replace("|", "\\|").replace("\n", " ")


WORDS = {">=": "at least", "<=": "at most"}
COUNT = ["none", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"]
order = {r["claim_id"]: i for i, r in enumerate(csv.DictReader((ROOT / "registry" / "claims.csv").open()))}
claims = sorted(rows("""
    select s.claim_id, s.side, c.pillar, c.reading, s.claim, s.value, s.comparison, s.threshold, c.unit, s.status, s.as_of_date,
           c.test, c.why_this_threshold as why
    from gold.fct_thesis_scorecard s join gold.dim_claim c using (claim_id)"""), key=lambda r: order[r["claim_id"]])
for c in claims:
    # not_testable and not_settled are both open: the data puts the claim on neither side
    c["stands"] = "open" if c["status"] not in ("holds", "fails") else "for" if (c["side"] == "bull") == (c["status"] == "holds") else "against"
tally = {k: sum(1 for c in claims if c["stands"] == k) for k in ("for", "against", "open")}
tested = tally["for"] + tally["against"]
# The same count by what a claim reads: where NEAR stands against a fixed bar, and which way it is moving
READS = {"state": "Where NEAR stands", "direction": "Which way it is moving"}
by_reading = {k: [c for c in claims if c["reading"] == k and c["stands"] != "open"] for k in READS}
two_ways = (
    f"Read by what they test, the two halves differ: of the {len(by_reading['state'])} claims that test where NEAR stands "
    f"today, {sum(1 for c in by_reading['state'] if c['stands'] == 'for')} support the case, and of the "
    f"{len(by_reading['direction'])} that test which way it is moving, "
    f"{sum(1 for c in by_reading['direction'] if c['stands'] == 'for')} do. "
) if by_reading["state"] and by_reading["direction"] else ""

settled = one("select max(date_day) as d from gold.fct_intents_daily where not is_fee_revenue_provisional")["d"]
last_day = one("select max(date_day) as d from gold.fct_supply_daily")["d"]
pinned = (ROOT / "data" / "PINNED").read_text().strip()
dilution = one(f"select * from gold.fct_net_dilution_daily where date_day = date '{settled}'")
# The share of new NEAR has two parts, and only the burned part leaves supply: the revenue wallets hold what they
# receive. So total supply grows by what is minted less what is burned, and net_inflation_rate is the growth of the
# NEAR outside the wallets. The parts are printed in points so that they add up to the share as printed.
# The site's thesis page works the same out on the newest day, so these are functions of a day's dilution row.


def shares(d: dict) -> tuple:
    """received_share, burned_share, supply_growth, share_points and received_points of one fct_net_dilution_daily row"""
    received, burned = d["revenue_inflow_30d_near"] / d["minted_30d_near"], d["burn_30d_near"] / d["minted_30d_near"]
    return received, burned, d["gross_inflation_rate"] * (1 - burned), round(d["offset_share"] * 1000) / 10, round(received * 1000) / 10


def on_received(d: dict) -> tuple:
    """The break-even multiple on the NEAR the wallets received at each day's price (NEAR created less burned, over NEAR
    received) and the average price they received it at; both None when they received nothing"""
    if not d["revenue_inflow_30d_near"]:
        return None, None
    return ((d["minted_30d_near"] - d["burn_30d_near"]) / d["revenue_inflow_30d_near"],
            d["revenue_inflow_30d_usd"] / d["revenue_inflow_30d_near"])


received_share, burned_share, supply_growth, share_points, received_points = shares(dilution)
scenario = {r["scenario_id"]: r for r in rows("select * from gold.fct_deflation_scenarios where capture_case = 'measured'")}
ramp = next(r for r in csv.DictReader((ROOT / "registry" / "issuance_scenarios.csv").open()) if r["scenario_id"] == "hsp029_end_state")
CUT = trim(pct(float(ramp["annual_issuance_rate"])))
CUT_WHEN = (f"once the voted cut of issuance to {CUT} is in force" if ramp["status"] == "passed_vote_not_in_force"
            else f"at the end of HSP-029's ramp to {CUT}")
# Every scenario row, for the table under "How far away", and the years to break even at each pace (tools/horizon.py,
# which the dashboard reads too, so both print the same years)
scenarios = {(r["scenario_id"], r["capture_case"]): r for r in rows("select * from gold.fct_deflation_scenarios")}
paces = horizon(con)
pace_now = {r["scenario_id"]: r for r in paces if r["pace"] == "measured"}
growth = pace_now["current"]["growth_a_year"]
# The break-even multiple on the NEAR the wallets received over the 30 days, at each day's price: NEAR created less
# burned, over NEAR received. The Supply page computes the same (BILL.mult in site/index.html), so the two agree.
received_multiple, received_price = on_received(dilution)
month = one("""select month_start, confidential_volume_share, capture_rate from gold.fct_intents_unit_economics_monthly
               where is_month_complete order by month_start desc limit 1""")
# NEAR's own monthly revenue series beside what the Intents contract paid its revenue wallets, counted on the day it
# arrived (native USDC at one dollar, NEAR at the transfer's value): the measure of revenue_reaches_the_wallets
USDC_ON_NEAR = "nep141:17208628f84f5d6ad33f0da3bbbeb27ffcb398eac501a31bd6ad2011e36133a1"
series = one(f"""
    select (select sum(revenue_usd) from gold.fct_revenue_page_monthly) as booked,
           sum(case when asset_id = '{USDC_ON_NEAR}' then amount_token else amount_usd end) as received
    from gold.fct_wallet_transfers
    where account_id in (select distinct account_id from gold.fct_revenue_inflows_daily)
      and direction = 'in' and counterparty_id = 'intents.near'
      and asset_id in ('native:near', 'nep141:wrap.near', '{USDC_ON_NEAR}')""")
# NEAR's multiple over the median peer's on the newest settled day, on app fees and on the part applications keep
premium = {r["basis"]: r["ratio"] for r in rows("""
    select basis, max(multiple) filter (where chain_id = 'near') / median(multiple) filter (where chain_id <> 'near') as ratio
    from gold.fct_valuation_multiples_daily
    where basis in ('app_fees', 'app_revenue')
      and date_day = (select max(date_day) from gold.fct_valuation_multiples_daily where not is_provisional)
    group by 1""")}
wallets = one("""select value_a, value_b, diff_pct, status from gold.dq_reconciliation
                 where check_id = 'intents_revenue_all_time_defillama_vs_wallets'""")
recon = one("""select count(*) filter (where status = 'agree' and independence = 'independent') as independent_agree,
                      count(*) filter (where status = 'agree' and independence <> 'independent') as shared_agree,
                      count(*) filter (where status = 'differs') as differs
               from gold.dq_reconciliation""")
catalog = {t["table"]: t for t in json.loads((ROOT / "data" / "gold" / "_catalog.json").read_text())}
claim_notes = [s.strip() for s in re.split(r"(?<=[a-z])\.\s", catalog["dim_claim"]["description"])]
bars_note = next((s for s in claim_notes if "thresholds were written" in s), None)
set_note = next((s for s in claim_notes if "was cut from" in s), None)
added_note = next((s for s in claim_notes if "one claim was added" in s), None)
moved_note = next((s for s in claim_notes if "On 2026-11-14" in s), None)
by_id = {c["claim_id"]: c for c in claims}

# Where a claim's row says less than it seems to. Each figure is read here, so none is typed.
etf = one("""
    with f as (select * from gold.fct_etf_absorption_daily)
    select arg_max(cumulative_flow_near, date_day) as held_near,
           max(cumulative_flow_near) as peak_near,
           arg_max(date_day, cumulative_flow_near) as peak_day,
           (select arg_max(cumulative_flow_near, date_day) from f
            where date_day <= date_trunc('week', (select min(date_day) from f)) + interval 6 day) as first_week_near,
           arg_max(flow_to_issuance_30d_ratio, date_day) as ratio_30d,
           arg_max(cumulative_flow_to_issuance_ratio, date_day) as ratio_all
    from f""")
# The offsets claim reads the newest full day, not the settled day: issuance, burn and receipts are final once a day ends
offsets_day = one("select as_of_date as d from gold.fct_thesis_scorecard where claim_id = 'offsets_are_rising'")["d"]
offset_range = one(f"""select min(offset_share) as low, max(offset_share) as high from gold.fct_net_dilution_daily
                       where date_day > date '{offsets_day}' - 270 and date_day <= date '{offsets_day}'""")
zec_month = one("""
    select sum(amount_in_usd) filter (where origin_symbol = 'ZEC' or destination_symbol = 'ZEC') / sum(amount_in_usd) as v,
           max(date_day) as d
    from gold.fct_intents_1click_pair_daily
    where is_in_daily_run and cast(date_trunc('month', date_day) as date)
          = (select max(month_start) from gold.fct_intents_channel_economics_monthly where is_month_complete)""")
zec = by_id["zcash_is_on_a_fifth_of_volume"]
# The result nearest its bar among the claims whose bar is not zero, as a share of that bar, and the smallest of the
# changes whose bar is any rise or any fall. They are not on one scale: a change has no bar to be a share of.
def turned(c: dict) -> tuple[int, int]:
    """The tally if this one result turned."""
    step = -1 if c["stands"] == "for" else 1
    return tally["for"] + step, tally["against"] - step


scored = [c for c in claims if c["stands"] != "open"]
nearest = min((c for c in scored if c["threshold"]),
              key=lambda c: (abs(c["value"] - c["threshold"]) / abs(c["threshold"]), c["claim_id"]), default=None)
least = min((c for c in scored if not c["threshold"]), key=lambda c: (abs(c["value"]), c["claim_id"]), default=None)
near_line = "- " + " ".join(filter(None, [
    (f"Measured as a share of its bar, the result nearest its bar is \"{nearest['claim']}\": "
     f"{figure(nearest['value'], nearest['unit'])} against a bar of {WORDS[nearest['comparison']]} "
     f"{figure(nearest['threshold'], nearest['unit'], True)}. It counts {nearest['stands']} the case; if that one result "
     f"reversed, the count would be {turned(nearest)[0]} for and {turned(nearest)[1]} against.") if nearest else "",
    (f"The claims whose bar is any rise or any fall measure a change between two periods, which has no bar to be a share "
     f"of, so they are not on that scale. The smallest of those changes is \"{least['claim']}\", "
     f"{figure(least['value'], least['unit'])}; if it reversed, the count would be {turned(least)[0]} for and "
     f"{turned(least)[1]} against.") if least else ""]))
# The fee-growth claim: each side's growth over the scorecard's two quarters, and how the claim would have scored on
# every nightly read of DefiLlama's fees since the newer quarter closed. Silver keeps each read; gold keeps the newest.
fee = by_id["near_fees_outgrew_the_median_peer"]
QUARTERS = f"""date_day > date '{fee['as_of_date']}' - interval 6 month and date_day <= date '{fee['as_of_date']}'"""
NEWER = f"""date_day > date '{fee['as_of_date']}' - interval 3 month"""
fee_sides = rows(f"""
    select p.chain_id, sum(fees_usd) filter (where {NEWER}) / sum(fees_usd) filter (where not ({NEWER})) - 1 as change
    from gold.fct_peer_daily p where {QUARTERS} group by 1 order by change desc""")
fee_near = next(r for r in fee_sides if r["chain_id"] == "near")
fee_peer = next(r for r in fee_sides if r["chain_id"] != "near")
fee_reads = one(f"""
    with per_read as (
        select f.snapshot_date, p.chain_id,
               sum(f.value_usd) filter (where {NEWER}) / sum(f.value_usd) filter (where not ({NEWER})) - 1 as change
        from silver.stg_defillama__chain_fees f join registry.peers p using (llama_chain)
        where f.data_type = 'dailyFees' and {QUARTERS} and f.snapshot_date > date '{fee['as_of_date']}'
        group by 1, 2
    ), gaps as (
        select snapshot_date,
               max(change) filter (where chain_id = 'near') - max(change) filter (where chain_id <> 'near') as gap,
               max(change) filter (where chain_id = 'near') - median(change) filter (where chain_id <> 'near') as median_gap
        from per_read group by 1
    )
    select count(*) as reads, count(*) filter (where gap >= {fee['threshold']}) as held, min(gap) as low, max(gap) as high,
           count(*) filter (where median_gap >= {fee['threshold']}) as median_held, min(median_gap) as median_low,
           max(median_gap) as median_high
    from gaps""")
FEE_MOVED = date(2026, 11, 14)  # the day the claim was pointed at the median peer (registry/claims.csv says why)
thin = [
    f"- The ETF claim is read over the last 30 days, {figure(etf['ratio_30d'], 'multiple')} what the chain issued. Since its first trading day "
    f"the fund has taken in {etf['ratio_all']:.2f}×, but that figure leans on its start: {pct(etf['first_week_near'] / etf['held_near'], 0)} "
    f"of the NEAR arrived in its first week, and it has handed back {near(etf['peak_near'] - etf['held_near'])} since its peak on "
    f"{day(etf['peak_day'])}.",
    f"- The share of new NEAR received by the wallets or burned is up on the 90 days before, but it has not climbed steadily: over the 270 days to {day(offsets_day)} "
    f"the 30-day share moved between {pct(offset_range['low'])} and {pct(offset_range['high'])}.",
    *([near_line] if nearest or least else []),
    f"- The fee-growth claim has read the median peer since {day(FEE_MOVED)}. Against the fastest peer, as it read before, the "
    f"result rested on two nearly equal numbers: NEAR's application fees grew {pct(fee_near['change'], 2)} and "
    f"{fee_peer['chain_id'].capitalize()}'s {pct(fee_peer['change'], 2)}, the last three complete months against the three before. "
    f"DefiLlama restates these series after the fact. Scored on each of the {fee_reads['reads']} nightly reads taken since that "
    f"quarter closed, the earlier form held on {fee_reads['held']} and failed on {fee_reads['reads'] - fee_reads['held']}, with the gap "
    f"between {figure(fee_reads['low'], fee['unit'])} and {figure(fee_reads['high'], fee['unit'])}; the present form "
    + (f"held on all {fee_reads['reads']}" if fee_reads['median_held'] == fee_reads['reads'] else
       f"held on {fee_reads['median_held']} and failed on {fee_reads['reads'] - fee_reads['median_held']}")
    + f", with the gap between {figure(fee_reads['median_low'], fee['unit'])} and {figure(fee_reads['median_high'], fee['unit'])} "
    "(`silver.stg_defillama__chain_fees` keeps every read).",
    f"- Zcash is near its bar too: {figure(zec['value'], zec['unit'])} of 1Click volume over three months against a bar of "
    f"{figure(zec['threshold'], zec['unit'], True)}, and {pct(zec_month['v'])} in {zec_month['d']:%B %Y} alone.",
]


# The working hypothesis in the track's sample prompt, on weeks cut on Mondays: the largest link with each leader one
# or two weeks ahead of usage, the same-week links, and how far the one figure outside the band of chance moves when
# the weeks are cut on other weekdays.
USAGE_NAMES = {"transactions": "transactions", "other_transactions": "transactions outside the known apps",
               "signers": "distinct signers", "gas_paid": "gas paid"}
# The day NearBlocks switches /v1 off, and with it its count of distinct signers: dated by its notice, typed once here
# and read by the hypothesis section and by What to watch.
V1_ENDS = date(2026, 11, 22)
LEADER_NAMES = {"intents_volume": "Intents volume", "near_price": "the NEAR price"}


def corr(v: float) -> str:
    """A correlation to two places; one that rounds to zero carries no sign."""
    return f"{abs(v):.2f}" if abs(v) < 0.005 else ("+" if v >= 0 else "−") + f"{abs(v):.2f}"


lead = {r["leader"]: r for r in rows("""
    select leader, max(correlation) as best, arg_max(usage_measure, correlation) as measure,
           arg_max(lead_weeks, correlation) as lead_weeks, max(weeks) as weeks, max(chance_bound) as bound,
           min(first_week) as first_week, max(last_week) as last_week
    from gold.fct_usage_lead_correlations
    where week_shift_days = 0 and lead_weeks in (1, 2) group by 1""")}
same = {(r["leader"], r["usage_measure"]): r["correlation"] for r in rows("""
    select leader, usage_measure, correlation from gold.fct_usage_lead_correlations
    where week_shift_days = 0 and lead_weeks = 0""")}
outside = [r for r in rows("""
    select leader, usage_measure, lead_weeks, correlation, chance_bound from gold.fct_usage_lead_correlations
    where week_shift_days = 0 and lead_weeks in (1, 2) and abs(correlation) > chance_bound
    order by abs(correlation) desc""")]
cuts = [one(f"""
    select min(correlation) as low, max(correlation) as high,
           count(*) filter (where abs(correlation) > chance_bound) as cuts_outside, count(*) as cuts
    from gold.fct_usage_lead_correlations
    where leader = '{r['leader']}' and usage_measure = '{r['usage_measure']}' and lead_weeks = {r['lead_weeks']}""") for r in outside]
# NEAR's public BigQuery dataset, the source the sample prompt names: how it compares with NearBlocks, and who the day's
# function calls came from on the newest day read.
bq = {r["check_id"]: r for r in rows("""
    select check_id, cast(value_a as bigint) as a, cast(value_b as bigint) as b from gold.dq_reconciliation
    where check_id in ('chain_txns_days_equal_bigquery_vs_nearblocks', 'chain_signers_days_equal_bigquery_vs_nearblocks')""")}
bq_top = one("""
    select date_day, contract_id, signers, signer_share from gold.fct_bigquery_contract_daily
    where date_day = (select max(date_day) from gold.fct_bigquery_contract_daily) and rank_by_signers = 1""")
bq_intents = one(f"""
    select signers from gold.fct_bigquery_contract_daily where contract_id = 'intents.near' and date_day = date '{bq_top["date_day"]}'""")
bq_span = one("select min(date_day) as first_day, cast(count(distinct date_day) / 7 as integer) as weeks from gold.fct_bigquery_contract_daily")

signers_now = one("""
    select avg(distinct_signers) filter (where date_day > e.d - 30) as now,
           0.9 * avg(distinct_signers) filter (where date_day <= e.d - 180 and date_day > e.d - 210) as bar
    from gold.fct_chain_daily, (select max(date_day) as d from gold.fct_chain_daily where distinct_signers is not null) e""")


# The signer count follows one game: over the newest 30 days read from BigQuery and the 30 days ending 180 days
# earlier, the accounts that signed any transaction, those that called the contract most accounts call (bq_top), and
# the accounts that did not call it. A median, because a day of account deletions lifts the count for that day alone.
game = one(f"""
    with d as (
        select c.date_day, c.signers as everyone, g.signers as game,
               c.date_day > e.d - 30 as newest, c.date_day <= e.d - 180 and c.date_day > e.d - 210 as before
        from gold.fct_bigquery_chain_daily c
        join gold.fct_bigquery_contract_daily g on g.date_day = c.date_day and g.contract_id = '{bq_top["contract_id"]}'
        cross join (select max(date_day) as d from gold.fct_bigquery_contract_daily) e
    )
    select sum(game) filter (where newest) / sum(everyone) filter (where newest) as share,
           avg(game) filter (where newest) as game_now, avg(game) filter (where before) as game_before,
           median(everyone - game) filter (where newest) as outside_now,
           median(everyone - game) filter (where before) as outside_before,
           count(*) filter (where newest) as days_now, count(*) filter (where before) as days_before
    from d""")
game_line = (
    f" That count follows one game: over the same 30 days {pct(game['share'], 0)} of the accounts that signed called "
    f"`{bq_top['contract_id']}`, and its signers went from {game['game_before']:,.0f} a day to {game['game_now']:,.0f} in six "
    f"months. Outside it, a median of {game['outside_now']:,.0f} accounts a day signed, against {game['outside_before']:,.0f} "
    "(`gold.fct_bigquery_contract_daily`)."
) if game["days_now"] == 30 and game["days_before"] == 30 else ""


def weeks_to_see(r: float) -> int:
    """The fewest weekly changes with which a correlation of r is more than chance alone gives."""
    n = 5
    while True:
        df = n - 2
        t = 1.96 + 2.4 / df
        if t / (df + t * t) ** 0.5 <= r:
            return n
        n += 1


vol, px = lead["intents_volume"], lead["near_price"]
hypothesis = [
    "## The sample prompt's hypothesis",
    "",
    "The sample prompt for this track gives a working hypothesis to test: \"cross-chain volume through NEAR Intents is a "
    "better leading indicator of real network usage than token price\". "
    + (f"It is on the scorecard as `intents_volume_leads_usage`, and it {by_id['intents_volume_leads_usage']['status']}. "
       if by_id["intents_volume_leads_usage"]["stands"] != "open" else
       "The warehouse tests it and finds no lead. A link this weak cannot be told from chance on so few weeks, so the "
       "hypothesis is listed with the claims the data cannot settle yet, and it is counted neither for the case nor against it. ")
    + f"The test reads {vol['weeks']} weekly changes, from the week of {day(vol['first_week'])} to the week of "
    f"{day(vol['last_week'])} (`gold.fct_usage_lead_correlations`).",
    "",
    f"- One or two weeks ahead, the largest link between Intents volume and any of four usage measures is {corr(vol['best'])} "
    f"({USAGE_NAMES[vol['measure']]}), and the token price's is {corr(px['best'])} ({USAGE_NAMES[px['measure']]}). With "
    f"{vol['weeks']} weeks, chance alone gives up to ±{vol['bound']:.2f}.",
    *[f"- {LEADER_NAMES[r['leader']][0].upper() + LEADER_NAMES[r['leader']][1:]} {r['lead_weeks']} week{'s' if r['lead_weeks'] > 1 else ''} "
      f"ahead of {USAGE_NAMES[r['usage_measure']]} is outside that band on weeks cut on Mondays. Cut on each of the seven "
      f"weekdays it reads between {corr(c['low'])} and {corr(c['high'])}, and it is outside the band on "
      f"{COUNT[c['cuts_outside']]} of the {COUNT[c['cuts']]}." for r, c in zip(outside, cuts)],
    f"- In the same week both move with transactions ({corr(same[('intents_volume', 'transactions')])} for volume and "
    f"{corr(same[('near_price', 'transactions')])} for the price) and neither with signers "
    f"({corr(same[('intents_volume', 'signers')])} and {corr(same[('near_price', 'signers')])}).",
    f"- What would change this reading: a lead above the band once more weeks exist ({weeks_to_see(0.2)} weeks are needed "
    "to tell a correlation of 0.20 from chance), or a test on signers by application. The warehouse holds that count from "
    f"{day(bq_span['first_day'])} (`gold.fct_bigquery_contract_daily`), {bq_span['weeks']} weeks so far, too few to test.",
    f"- On the other usage claim: {signers_now['now']:,.0f} accounts a day signed a transaction over the newest 30 days. "
    f"The claim that signers are falling stops holding above {signers_now['bar']:,.0f} a day.{game_line}",
    "",
    "What these sources cannot compute, so it is not on the site: daily active people (both account counts follow one game "
    "and one wallet app); who stands behind the HOT, Sweat and Kai-Ching accounts, which are named from their account ids "
    f"alone; and new accounts once NearBlocks switches /v1 off on {day(V1_ENDS)}.",
    "",
    "The prompt names the NEAR BigQuery public dataset, and the warehouse queries it (the SQL is in `ingest/sql/bigquery/`). "
    f"The transaction and signer counts on the site are NearBlocks', and BigQuery checks them day for day: over the {bq['chain_txns_days_equal_bigquery_vs_nearblocks']['b']} "
    f"days read, the two count the same transactions on {bq['chain_txns_days_equal_bigquery_vs_nearblocks']['a']} and the same "
    f"distinct signers on {bq['chain_signers_days_equal_bigquery_vs_nearblocks']['a']}. BigQuery also counts what no other "
    "source here does, charted on the Usage, Developers, Security and Capital pages: accounts by contract, accounts that "
    "come back, who signs the day's transactions, deploys, blocks since launch and the owners of stake. Of accounts by "
    f"contract: on {day(bq_top['date_day'])}, {pct(bq_top['signer_share'])} of the accounts that "
    f"signed a function call called `{bq_top['contract_id']}`, and {bq_intents['signers']:,.0f} called `intents.near` "
    "(`gold.fct_bigquery_contract_daily`).",
    "",
]


def reason(c: dict) -> str:
    """Why the data cannot settle a claim, as dim_claim.test words it."""
    text = re.sub(r"^Not (testable|settled):\s*", "", c["test"]).rstrip(".")
    return text[:1].upper() + text[1:]


def table(side_rows: list[dict]) -> list[str]:
    out = ["| Claim | It tests | Result | Measured | Bar | As of |", "|---|---|---|---|---|---|"]
    for c in side_rows:
        result = f"{'Bull' if c['side'] == 'bull' else 'Bear'} claim {c['status']}"
        out.append(f"| {cell(c['claim'])} | {READS.get(c['reading'], '–')} | {result} | **{figure(c['value'], c['unit'])}** | "
                   f"{WORDS[c['comparison']]} {figure(c['threshold'], c['unit'], True)} | {day(c['as_of_date'])} |")
    return out


watch = [c for c in claims if c["pillar"] == "watch"]
watch_failing = sum(1 for c in watch if c["status"] == "fails")
watch_line = (f"All {COUNT[len(watch)]} hold today." if not watch_failing else
              f"{COUNT[watch_failing].capitalize()} of the {COUNT[len(watch)]} {'does' if watch_failing == 1 else 'do'} not hold today.")
ramp_line = ("HSP-029, which would set the ramp to 1.6%, has passed its vote and is not yet in force: by its own text "
             "validators must adopt it first, so 1.6% is a scenario and not a schedule."
             if ramp["status"] == "passed_vote_not_in_force" else f"The 1.6% rate is HSP-029's end state; its status in the registry is `{ramp['status']}`.")


def signed(v: float, digits: int = 0) -> str:
    return ("+" if v >= 0 else "−") + pct(abs(v), digits)


def years(y) -> str:
    """A cell of the horizon table: None when volume is not growing, 0 when today's volume is already enough."""
    return "never at this pace" if y is None else "already enough" if y == 0 else f"{y:.1f}"


# The verdict: where the case stands on the settled day, and how far away the break-even is at the measured pace. It
# reads the offset, the two break-even multiples and the years from the data, so each state has its own wording.
m_now, m_cut = scenario["current"]["breakeven_volume_multiple"], scenario["hsp029_end_state"]["breakeven_volume_multiple"]
y_now, y_cut = pace_now["current"]["years_to_breakeven"], pace_now["hsp029_end_state"]["years_to_breakeven"]
price_day = scenario["current"]["as_of_date"]
NEEDS = "The long case needs the fees NEAR's revenue wallets receive and the gas burned to match the new NEAR the chain creates."
# What cuts against the measured pace and the measured share: the newest 30 days of volume against the 30 before, which
# the home page's verdict also says, and the share of new NEAR offset over the 30 days before these (tools/horizon.py).
vol_recent, share_before = recent_change(con), offset_before(con)


def pace_words(growth: float | None, recent: float | None, y_now: float | None, y_cut: float | None) -> str:
    """The verdict's sentence on the pace: the growth of volume over a year, the newest 30 days against the 30 before,
    and the years to break even at that growth"""
    if growth is None or growth <= 0:
        return (f" Volume {'fell ' + pct(-growth, 0) if growth and growth < 0 else 'did not grow'} over the last year, "
                "so at this pace the gap does not close.")
    clause = ("" if recent is None else
              f", {'though' if recent < 0 else 'and'} its newest 30 days are {pct(abs(recent), 0)} "
              f"{'below' if recent < 0 else 'above'} the 30 before")
    return (f" Volume grew {pct(growth, 0)} over the last year{clause}; at that pace, with the price and NEAR's share of "
            f"fees unchanged, that is about {y_now:.1f} years away" + (f", or {y_cut:.1f} after the cut." if y_cut else "."))


recent_clause = ("" if vol_recent is None or not growth or growth <= 0 else
                 f", {'though' if vol_recent < 0 else 'and'} its newest 30 days are {pct(abs(vol_recent), 0)} "
                 f"{'below' if vol_recent < 0 else 'above'} the 30 before")
before_clause = ("" if share_before is None else
                 f", {'down from' if share_before > dilution['offset_share'] else 'up from'} {pct(share_before)} over the "
                 "30 days before those")
# The price both multiples are counted at, and where it sits among the closes of its 30 days
closes = one(f"""select min(price_usd) as low, avg(price_usd) as mean from gold.fct_market_daily
                 where date_day > date '{price_day}' - 30 and date_day <= date '{price_day}'""")
price_now = scenario["current"]["price_usd"]
price_basis = (f" Both multiples are counted at NEAR's close of ${price_now:.2f} on {day(price_day)}, "
               + ("the lowest close of those 30 days" if closes["low"] is not None and price_now <= closes["low"] * 1.0001
                  else f"against an average close of ${closes['mean']:.2f} over those 30 days")
               + (f"; on the NEAR the wallets received at each day's price the first is {received_multiple:.1f}×."
                  if received_multiple else "."))
# The author's rating, printed only in the state it was written for (tools/horizon.py)
direction_for = sum(1 for c in by_reading["direction"] if c["stands"] == "for")
rated = rating(dilution["offset_share"], m_now, direction_for, len(by_reading["direction"]))
why_rated = (f"**Why {rated}.** The test that decides the case, whether revenue and burn match the new NEAR, fails, so the "
             f"evidence does not support buying on the case today. {direction_for} of the {len(by_reading['direction'])} "
             "tests of which way NEAR is moving support it, so the evidence does not support selling either. This is the "
             "author's reading of the scorecard, and it is not investment advice." if rated else "")
if dilution["offset_share"] >= 1:
    verdict = (f"**The gap has closed.** {NEEDS} Over the 30 days to {day(settled)} they came to {pct(dilution['offset_share'])} "
               "of it, so they match it. Whether that lasts turns on the price, the fee rate and NEAR's share of fees, which "
               "this file does not forecast.")
else:
    if m_now <= 1:
        match = (f"At NEAR's close on {day(price_day)}, today's Intents volume would already be enough to match it: the "
                 f"break-even multiple is {m_now:.1f}×.")
        pace_line = ""
    else:
        match = (f"To match it, Intents volume has to be {m_now:.1f}× today's, " +
                 (f"or {m_cut:.1f}× {CUT_WHEN}." if m_cut > 1 else f"and {CUT_WHEN}, today's volume would be enough ({m_cut:.1f}×).")
                 + price_basis)
        pace_line = pace_words(growth, vol_recent, y_now, y_cut)
    verdict = (f"**Not yet.{f' The rating is {rated}.' if rated else ''}** {NEEDS} Over the 30 days to {day(settled)} they offset "
               f"{pct(dilution['offset_share'])} of it{before_clause}. "
               f"{match}{pace_line} That is arithmetic, not a forecast: [How far away](#how-far-away) sets out the sums.")
# The three revenue wallets by name (registry/entities.csv), so that "received" has an address
revenue_wallets = [f"`{w['account_id']}` ({w['role']})" for w in rows(
    "select account_id, role from gold.dim_entity where entity = 'NEAR revenue wallets' order by account_id")]
wallets_line = (
    f"The revenue wallets are the {COUNT[len(revenue_wallets)]} accounts revenue.near.org names: "
    f"{', '.join(revenue_wallets[:-1])} and {revenue_wallets[-1]}. The data here records what enters and leaves them. It does "
    "not record who can sign for them, or any rule for what the NEAR they hold is used for, so received means held in "
    "those accounts, not returned to holders."
) if len(revenue_wallets) > 1 else ""
# NEAR that already existed and reached other accounts: what treasury.near paid out over the last 365 days
treasury = one(f"""
    select sum(-amount_token) as paid, count(*) as transfers, min(date_day) as first_day, max(date_day) as last_day
    from gold.fct_wallet_transfers
    where account_id = 'treasury.near' and direction = 'out' and asset_id = 'native:near'
      and date_day > date '{last_day}' - 365 and date_day <= date '{last_day}'""")
created_year = one(f"""
    select sum(minted_near) as minted, last(total_supply_near order by date_day) as supply
    from gold.fct_supply_daily where date_day > date '{last_day}' - 365 and date_day <= date '{last_day}'""")
treasury_line = (
    "- The sums in this file set revenue against new NEAR only. NEAR that already existed can reach the market too: "
    f"`treasury.near` paid out {near(treasury['paid'])} in {treasury['transfers']} transfers between "
    f"{day(treasury['first_day'])} and {day(treasury['last_day'])}, {pct(treasury['paid'] / created_year['supply'])} of "
    f"supply, beside the {near(created_year['minted'])} created over the 365 days to {day(last_day)}. That NEAR was counted "
    f"as new when it was created, so it is not in the {pct(dilution['offset_share'])}; the Supply page charts the payouts."
) if treasury["paid"] and treasury["paid"] >= 1e6 else None
# The first objection of anyone who knows NEAR: new NEAR goes to stakers, so who is diluted?


def staking_words(d: dict) -> str:
    real = d["real_staking_yield_rate"]
    return (f"New NEAR is paid mostly to stakers: {pct(d['staked_share'], 0)} of supply is staked and earns "
            f"{pct(d['nominal_staking_yield_rate'])} a year, {signed(real, 1).lstrip('+')} after dilution, so " +
            ("the dilution falls on NEAR that is not staked." if real > 0 else
             "even a staker is diluted, and NEAR that is not staked more so.")
            if d["nominal_staking_yield_rate"] is not None and d["staked_share"] is not None else "")


staking = staking_words(dilution)

# How far away: the years at each pace, and every scenario row
PACE_NAMES = {"measured": "as measured"}


def horizon_table(paces: list[dict]) -> list[str]:
    return [
        f"| {signed(r['growth_a_year'])}{', ' + PACE_NAMES[r['pace']] if r['pace'] in PACE_NAMES else ''}"
        f"{' (doubling)' if r['growth_a_year'] == 1 else ''} | {years(r['years_to_breakeven'])} | "
        f"{years(next(q for q in paces if q['pace'] == r['pace'] and q['scenario_id'] == 'hsp029_end_state')['years_to_breakeven'])} |"
        for r in paces if r["scenario_id"] == "current"]


horizon_rows = horizon_table(paces)
CASES = ["measured", "at_50_pct", "at_70_pct", "at_100_pct"]
scenario_rows = [
    f"| {pct(scenarios[('current', k)]['capture_rate']) + ', as measured' if k == 'measured' else trim(pct(scenarios[('current', k)]['capture_rate']))} | "
    f"{scenarios[('current', k)]['breakeven_volume_multiple']:.2f}× | {scenarios[('hsp029_end_state', k)]['breakeven_volume_multiple']:.2f}× | "
    f"{signed(scenarios[('current', k)]['net_inflation_rate_at_current_volume'], 2)} | "
    f"{signed(scenarios[('hsp029_end_state', k)]['net_inflation_rate_at_current_volume'], 2)} |" for k in CASES]
grown = pace_now["current"]
growth_words = ("did not change" if not growth else f"grew {pct(growth, 0)}" if growth > 0 else f"fell {pct(-growth, 0)}")
at_close = signed(scenarios[("current", "measured")]["net_inflation_rate_at_current_volume"], 2).lstrip("+")
# What the price already assumes. A year of new NEAR is worth the issuance rate times NEAR's market value, so what
# reaches the token in a year (gas burned plus what the revenue wallets received: the holder_revenue basis, which the
# Market page prints as "what reaches the token") matches issuance when the market value is one over the rate times
# that amount. The table's multiple is the market value over that amount on the settled day; times the rate, it is how
# many times today's amount is needed at today's price. No price is derived from it.
token_multiple = (rows(f"""select multiple from gold.fct_valuation_multiples_daily
                           where chain_id = 'near' and basis = 'holder_revenue' and date_day = date '{settled}'""")
                  or [{"multiple": None}])[0]["multiple"]
rate_now, rate_cut = dilution["gross_inflation_rate"], float(ramp["annual_issuance_rate"])
price_line = None
if token_multiple and rate_now:
    need = token_multiple * rate_now
    price_line = (
        "A year of new NEAR is worth the issuance rate times NEAR's market value, so what reaches the token in a year (the "
        "fees the revenue wallets receive plus the gas burned) matches issuance when the market value is about "
        f"{1 / rate_now:.0f}× that amount at today's rate" +
        (f", or about {1 / rate_cut:.0f}× at {CUT}" if abs(1 / rate_now - 1 / rate_cut) >= 1 else "") +
        f". On {day(settled)} it was {token_multiple:.0f}×. " +
        (f"At today's price, then, what reaches the token has to be about {need:.0f}× what it is" if need >= 3 else
         f"At today's price, then, what reaches the token has to be {need:.1f}× what it is" if need > 1 else
         "At today's price, then, what reaches the token already matches issuance") +
        # The break-even multiple takes the burn off issuance and grows Intents revenue alone, so the two differ a
        # little (4.95 and 5.24 on 9 Nov 2026); they are tied only while they stay within a fifth of each other.
        (f": the {m_now:.1f}× above, counted another way." if need > 1 and m_now > 1 and abs(need / m_now - 1) <= 0.2
         else "."))
how_far = [
    "## How far away",
    "",
    f"Intents volume over the 30 days to {day(grown['as_of_date'])} was {usd(grown['volume_30d_usd'])}, against "
    f"{usd(grown['volume_30d_year_earlier_usd'])} over the same 30 days a year before, so it {growth_words} in a year.",
    "",
    f"Years until Intents volume reaches the break-even multiple, {m_now:.1f}× today and {m_cut:.1f}× after the cut to "
    f"{CUT}, if it grows at the measured pace or at a round one (`tools/horizon.py`):",
    "",
    f"| Growth of Intents volume a year | Years to break even, issuance as now | Years after the cut to {CUT} |",
    "|---|---|---|",
    *horizon_rows,
    "",
    "The multiple itself turns on NEAR's share of fees. These are the eight rows of `gold.fct_deflation_scenarios`, at the "
    f"share measured over the 30 days and at three higher ones, for issuance as now ({pct(dilution['gross_inflation_rate'], 2)} "
    f"of supply a year) and at {CUT}: the break-even multiple, and how fast the NEAR outside the wallets would grow a year "
    "at today's volume.",
    "",
    f"| NEAR's share of fees | Multiple, issuance as now | Multiple, at {CUT} | Growth at today's volume, issuance as now | "
    f"Growth, at {CUT} |",
    "|---|---|---|---|---|",
    *scenario_rows,
    "",
    *([f"The growth columns count the NEAR the wallets would receive at the close of ${scenario['current']['price_usd']:.2f} on "
       f"{day(price_day)}, so the measured row's {at_close} differs from the {pct(dilution['net_inflation_rate'], 2)} in "
       "The claim, which counts the NEAR they received at each day's price.", ""]
      if at_close != pct(dilution["net_inflation_rate"], 2) else []),
    *([price_line, ""] if price_line else []),
    f"All of this is arithmetic with the price, the fee rate and NEAR's share of fees held as measured on {day(price_day)}, "
    "and not a forecast. Issuance is paid in NEAR, so its value in dollars rises with the price, while revenue is charged "
    "in dollars and does not: a higher price moves the break-even further away, and a lower one brings it closer.",
    "",
]

# The two Limits that the count leans on: how the unlock result counts lockups that never switched transfers on, and
# the results near their bars that count for the case today, with the count if they all reversed.
unlocks = by_id["unlocks_are_behind"]
strict = one("""select transfers_never_enabled_near as never, date_day,
                       1 - circulating_share_of_total + transfers_never_enabled_near
                           / (circulating_supply_near / circulating_share_of_total) as share
                from gold.fct_circulating_supply_daily order by date_day desc limit 1""")
over_bar = strict["share"] > unlocks["threshold"] if unlocks["comparison"] == "<=" else strict["share"] < unlocks["threshold"]
unlock_line = (f"- The unlock result rests on a definition. Lockups whose owners never switched transfers on held "
               f"{near(strict['never'])} on {day(strict['date_day'])}, and they count as unlocked, as in NEAR Explorer. "
               f"Counted as locked, the share still locked would be {figure(strict['share'], unlocks['unit'])}, "
               + (f"over the bar of {WORDS[unlocks['comparison']]} {figure(unlocks['threshold'], unlocks['unit'], True)}, and "
                  f"the claim would {'fail' if unlocks['status'] == 'holds' else 'hold'}." if over_bar else
                  f"still inside the bar of {WORDS[unlocks['comparison']]} {figure(unlocks['threshold'], unlocks['unit'], True)}."))
NEAR_BAR = {"zcash_is_on_a_fifth_of_volume": "Zcash's share of 1Click volume",
            "unlocks_are_behind": "the share of supply still locked"}
leaning = [by_id[k] for k in NEAR_BAR if by_id[k]["stands"] == "for"]
ALL = {1: "It counts", 2: "Both count", 3: "All three count"}
IF_ALL = {1: "if it reversed", 2: "if both reversed", 3: "if all three reversed"}
named = [f"{NEAR_BAR[c['claim_id']]} ({figure(c['value'], c['unit'])} against a bar of {WORDS[c['comparison']]} "
         f"{figure(c['threshold'], c['unit'], True)})" for c in leaning]
lean_line = (f"- The count leans on results that sit close to their bars or on a definition: "
             f"{', '.join(named[:-1]) + ' and ' + named[-1] if len(named) > 1 else named[0]}. {ALL[len(leaning)]} for the "
             f"case today; {IF_ALL[len(leaning)]}, the count would be {tally['for'] - len(leaning)} for and "
             f"{tally['against'] + len(leaning)} against.") if leaning else None
# What follows from the revenue tripwire when it trips
revenue_check = by_id["revenue_reaches_the_wallets"]
revenue_tripped = (
    "Because the revenue check fails, the revenue figures in this file are what NEAR's revenue wallets received on chain" +
    (f" (DefiLlama's count of the wallets, which their transfers confirm within {wallets['diff_pct']:.2f}%)"
     if wallets["status"] == "agree" else "") +
    f", not what NEAR reports. The wallets received {figure(revenue_check['value'], revenue_check['unit'])} less than NEAR's "
    "own monthly series says, and that series stays unexplained until a cause for the gap is published."
) if revenue_check["status"] == "fails" else None

# The tests on complete months: the claims whose as_of_date is the last day of the newest complete month. They all move
# to a new window when the month after it closes.
months = one("""select cast(max(month_start) + interval 1 month - interval 1 day as date) as this_end,
                       cast(max(month_start) + interval 2 month - interval 1 day as date) as next_end
                from gold.fct_intents_unit_economics_monthly where is_month_complete""")
complete = [c for c in claims if c["as_of_date"] == months["this_end"]]
three = all("three complete months" in c["test"] for c in complete)
span, stretch = ("three complete months", "quarter") if three else ("complete months", "stretch of months")

# What to watch: the events in gold.dim_event that are scheduled, the day NearBlocks ends its signer count, the day the
# tests on complete months next move, and HSP-029's cut, which has no date. Dated lines in date order, undated last.
sweat = one("""select max(date_day) as d, sum(sweat_relayer_txns) / sum(txns_ex_batch_streams) as share
               from gold.fct_usage_quality_daily
               where date_day > (select max(date_day) from gold.fct_usage_quality_daily) - 30""")


def event_line(e: dict) -> str:
    """What a scheduled event is and why it matters for the case. An event this module has no words for prints its own
    title and detail."""
    if "HSP-029" in e["title"] and "timelock" in e["title"].lower():
        return (f"{e['title']}. That does not start the cut to {CUT}, which validators must still adopt, and until the cut "
                f"is in force the break-even multiple is the {m_now:.1f}× for issuance as now, not the {m_cut:.1f}× at the "
                "end of its ramp.")
    if re.search(r"Sweat Wallet due to end", e["title"], re.I):
        return (f"Sweat Wallet is due to end in its present form. Its relayer carried {pct(sweat['share'])} of the "
                f"transactions outside the batch streams over the 30 days to {day(sweat['d'])}, so another break in the "
                "transaction counts is likely, and it is one reason the usage claim reads signers and not transactions.")
    return f"{e['title']}. {e['detail'].rstrip('.')}."


events = rows("select event_date, title, detail from gold.dim_event where status = 'scheduled' order by event_date")
signers_bq = bq["chain_signers_days_equal_bigquery_vs_nearblocks"]
# fct_chain_daily falls back to NearBlocks /v3 on days /v1 does not hold, so the line says BigQuery can carry the count,
# not that it does.
v1_line = ("NearBlocks switches /v1 off and with it its count of distinct signers, the measure behind the claim that "
           "signers are falling. NEAR's public BigQuery dataset, which counted the same distinct signers "
           + (f"on every one of the {signers_bq['b']} days both sources hold" if signers_bq["a"] == signers_bq["b"] else
              f"on {signers_bq['a']} of the {signers_bq['b']} days both sources hold")
           + ", can carry the count on.")
complete_for = sum(1 for c in complete if c["stands"] == "for")
months_line = (f"{months['next_end']:%B %Y} closes. The {len(complete)} claims that read complete months"
               + (f", {complete_for} of them counting for the case today," if complete_for else "")
               + f" then read the {'three months' if three else 'months'} to {day(months['next_end'])} in place of those "
               f"to {day(months['this_end'])}.")
# HSP-029's cut has no date. The precedent is every other voted change with an in_force_date: how long it took from the
# end of its vote to coming into force. HSP-029's ramp_months and grace_days are printed in the words of its own text,
# which fct_governance_decisions.evidence quotes.
decisions = rows("""select hsp, title, voting_end_date, in_force_date, in_force_date - voting_end_date as days,
                           ramp_months, grace_days
                    from gold.fct_governance_decisions order by in_force_date""")
cut_vote = next((d for d in decisions if d["hsp"] == "HSP-029"), None)
precedents = [d for d in decisions if d["in_force_date"] is not None and d["hsp"] != "HSP-029"]
cut_line = None
if cut_vote and cut_vote["in_force_date"] is None:
    shape = ([f"puts a grace period of {cut_vote['grace_days']} days before the first basis point comes off"]
             if cut_vote["grace_days"] else []) + \
            ([f"lowers the cap in a straight line over {cut_vote['ramp_months']} months"] if cut_vote["ramp_months"] else [])
    if len(precedents) == 1:
        prior = precedents[0]
        before = (f"the one precedent here, the proposal \"{prior['title']}\", came into force on "
                  f"{day(prior['in_force_date'])}, {prior['days']} days after its vote ended on {day(prior['voting_end_date'])}")
    elif precedents:
        before = (f"the {len(precedents)} voted changes here that came into force did so between "
                  f"{min(d['days'] for d in precedents)} and {max(d['days'] for d in precedents)} days after their votes ended")
    else:
        before = ""
    rest = "; ".join(([f"its text {' and then '.join(shape)}"] if shape else []) + ([before] if before else []))
    cut_line = f"HSP-029's cut to {CUT} comes into force." + (f" {rest[0].upper()}{rest[1:]}." if rest else "")
watch_rows = sorted(
    [(e["event_date"], event_line(e)) for e in events]
    + ([(V1_ENDS, v1_line)] if V1_ENDS > last_day else [])
    + ([(months["next_end"], months_line)] if complete else [])
    + ([(None, cut_line)] if cut_line else []),
    key=lambda r: (r[0] is None, r[0] or date.min))
watch_section = ["## What to watch", "", "What is due next, in date order, and what each means for the case.", "",
                 *[f"- **{day(d) if d else 'No date set'}.** {text}" for d, text in watch_rows], ""] if watch_rows else []

# Results that count for the case and read the same months: the tests on complete months among those for the case. A
# claim measures NEAR Intents when its test names a table whose name holds "intents" (fct_intents_*,
# fct_dune_intents_*) or the contract intents.near. The rule reads the test text, so a claim on NEAR's fees in fct_peer_daily does not count, though
# most of those fees are charged on Intents. Fewer than three sharing a window prints nothing.
shared = [c for c in complete if c["stands"] == "for"]
shared_intents = [c for c in shared if re.search(r"\bfct_\w*intents\w*|\bintents\.near\b", c["test"])]
shared_line = (
    f"- {'Most' if 2 * len(shared) > tally['for'] else 'Several'} results that count for the case read the same months: "
    f"{len(shared)} of the {tally['for']} read the {span} to {day(months['this_end'])}" +
    (f", and {len(shared_intents)} of them measure NEAR Intents. A strong or weak {stretch} for Intents would move those "
     f"{len(shared_intents)} together, so they are fewer independent pieces of evidence than their number suggests."
     if len(shared_intents) >= 2 else
     f". A strong or weak {stretch} would move them together, so they are fewer independent pieces of evidence than their "
     "number suggests.")
) if len(shared) >= 3 else None
# NEAR's reported Intents volume against the chain's public record of its contract, over the two quarters the claims
# on Intents read: transactions sent to intents.near (BigQuery) and the volume NEAR reports, each as a change from the
# three months before. Printed only when BigQuery holds those months whole, which the claim on its share tells.
share_claim = by_id.get("intents_share_of_transactions_is_rising")
chain_check = one(f"""
    select (select sum(txns) filter (where date_day > date '{months['this_end']}' - interval 3 month)
                 / sum(txns) filter (where date_day <= date '{months['this_end']}' - interval 3 month) - 1
            from gold.fct_bigquery_receiver_daily
            where receiver_account_id = 'intents.near'
              and date_day > date '{months['this_end']}' - interval 6 month and date_day <= date '{months['this_end']}') as txns,
           (select sum(volume_usd) filter (where last_day(month_start) > date '{months['this_end']}' - interval 3 month)
                 / sum(volume_usd) filter (where last_day(month_start) <= date '{months['this_end']}' - interval 3 month) - 1
            from gold.fct_intents_unit_economics_monthly
            where is_month_complete and last_day(month_start) > date '{months['this_end']}' - interval 6 month
              and last_day(month_start) <= date '{months['this_end']}') as volume""")
chain_line = (
    f" The chain's public record moves with that volume: over the three months to {day(months['this_end'])}, against the "
    f"three before, transactions sent to `intents.near` changed by {signed(chain_check['txns'], 1)} "
    f"(`gold.fct_bigquery_receiver_daily`) and the volume NEAR reports by {signed(chain_check['volume'], 1)}. That checks "
    "the direction of the series, not its dollars."
) if share_claim and share_claim["as_of_date"] == months["this_end"] and chain_check["txns"] is not None else ""
# The claims file carries an OpenTimestamps proof. A proof holds the SHA-256 of the file it was made for, right after
# its header, so this module can tell whether it is a proof of the claims file as it stands. It says which, so this
# file never presents a proof of an earlier state as a proof of this one.
OTS_HEADER = b"\x00OpenTimestamps\x00\x00Proof\x00\xbf\x89\xe2\xe8\x84\xe8\x92\x94"
proof_file, claims_file = ROOT / "registry" / "claims.csv.ots", ROOT / "registry" / "claims.csv"
ots_line = ""
if proof_file.exists():
    proof = proof_file.read_bytes()
    stamped = (proof[len(OTS_HEADER) + 2:len(OTS_HEADER) + 34]
               if proof.startswith(OTS_HEADER) and proof[len(OTS_HEADER) + 1:len(OTS_HEADER) + 2] == b"\x08" else None)
    if stamped == hashlib.sha256(claims_file.read_bytes()).digest():
        # The tag submission-2026-11-14 was set on the repository before the claims changed later that day (the
        # note printed above says what changed; the offsets claim's row says what changed on 2026-12-03), so it
        # marks the earlier claims, and the proof covers these.
        ots_line = (" The claims file as it stands is timestamped (`registry/claims.csv.ots`, an OpenTimestamps proof). The "
                    "tag `submission-2026-11-14` marks the repository before that day's change to the claims, so every change "
                    "since can be read with `git diff submission-2026-11-14 -- registry/claims.csv`, and a later change to a bar "
                    "can be seen against the proof.")
    else:
        ots_line = (" `registry/claims.csv.ots` is an OpenTimestamps proof of the claims file as it stood before the last "
                    "change to it, so that change can be seen; the file as it stands now has not been stamped.")

md: list[str] = [
    "# The long case for NEAR, and what the data says about it",
    "",
    f"_Written by `make thesis` from the warehouse pinned at {pinned}: data through {day(last_day)}, fees and revenue settled "
    f"through {day(settled)}. Every figure is read from the warehouse, so none is typed. To change a claim or its bar, edit "
    "`registry/claims.csv`; to change the wording, edit `tools/thesis.py`._",
    "",
    "The same scorecard, with a chart and the query behind every claim, is on the dashboard at "
    "[nearhub.tech](https://nearhub.tech).",
    "",
    "## The verdict",
    "",
    verdict,
    "",
    *([why_rated, ""] if why_rated else []),
    *([staking, ""] if staking else []),
    "## The claim",
    "",
    f"Over the 30 days to {day(settled)}, NEAR created {near(dilution['minted_30d_near'])}, which is "
    f"{pct(dilution['gross_inflation_rate'], 2)} of supply a year. Gas burned and the NEAR its revenue wallets received "
    f"came to {pct(dilution['offset_share'])} of that: {received_points:.1f}% received and held by the wallets, "
    f"{share_points - received_points:.1f}% burned. **The long case is that this gap closes:** NEAR Intents keeps "
    "growing, NEAR keeps a larger share of the fees charged on it, and issuance falls to 1.6% a year.",
    "",
    *([wallets_line, ""] if wallets_line else []),
    f"On today's numbers the gap has {'closed' if dilution['offset_share'] >= 1 else 'not closed'}. Only the burned part leaves supply, so total supply grows "
    f"{pct(supply_growth, 2)} a year, and the NEAR outside the revenue wallets grows {pct(dilution['net_inflation_rate'], 2)}. "
    f"At the fee rate and the share of fees measured over those 30 days, and at NEAR's close of "
    f"${scenario['current']['price_usd']:.2f} on {day(price_day)}, Intents volume would have to be "
    f"{scenario['current']['breakeven_volume_multiple']:.1f}× what it is for the wallets to receive as much NEAR as is "
    f"created net of burn, or {scenario['hsp029_end_state']['breakeven_volume_multiple']:.1f}× once issuance is {CUT}. " +
    (f"Counted on the NEAR the wallets actually received over the 30 days, at each day's price (${received_price:.2f} a NEAR "
     f"on average), the multiple today is {received_multiple:.1f}× (NEAR created less burned, over NEAR received): NEAR "
     f"closed {'below' if received_price > scenario['current']['price_usd'] else 'above'} that average, so at the close the "
     f"same fees bring in {'more' if received_price > scenario['current']['price_usd'] else 'less'} NEAR. "
     if received_multiple is not None else "") + ramp_line,
    "",
    f"The verdict above is where the case stands on today's data, not a forecast of where it goes. The warehouse holds {tested} claims the data can settle: the "
    "links the case rests on, in order, and the risks to it, each with a measurement and a bar. "
    f"**{tally['for']} support the long case and {tally['against']} count against it**. {two_ways}The count is not a vote: the claims do "
    "not weigh the same, and the one that decides the case, how far revenue is from covering issuance, is among those "
    f"{by_id['a_doubling_of_volume_reaches_deflation_after_the_cut']['stands']}. "
    f"{COUNT[tally['open']].capitalize()} more claims cannot be settled yet and are listed apart.",
    "",
    *how_far,
    "## Evidence for",
    "",
    "These results support the long case: a bull claim that holds, or a bear claim that fails.",
    "",
    *table([c for c in claims if c["stands"] == "for"]),
    "",
    "## Evidence against",
    "",
    "These results count against it: a bull claim that fails, or a bear claim that holds.",
    "",
    *table([c for c in claims if c["stands"] == "against"]),
    "",
    "## What the data cannot settle yet",
    "",
    *[f"- **{c['claim']}.** {reason(c)}." for c in claims if c["stands"] == "open"],
    "",
    "## What would change my mind",
    "",
    f"{COUNT[len(watch)].capitalize()} claims are kept as tripwires. The case weakens when one of them stops holding. {watch_line}",
    "",
    *[f"- **{c['claim']}.** Measured {figure(c['value'], c['unit'])} against a bar of {WORDS[c['comparison']]} "
      f"{figure(c['threshold'], c['unit'], True)}, on {day(c['as_of_date'])}: it {c['status']}." for c in watch],
    "",
    *([revenue_tripped, ""] if revenue_tripped else []),
    f"Beyond those, two figures decide the case. The share of new NEAR received by the wallets or burned, "
    f"{pct(dilution['offset_share'])} now, has to reach 100%. At 100% the NEAR outside the wallets stops growing; total supply "
    f"stops growing only if what the wallets hold is burned. The break-even multiple, "
    f"{scenario['current']['breakeven_volume_multiple']:.1f}× now, has to reach 1×.",
    "",
    *watch_section,
    *hypothesis,
    "## Limits",
    "",
    *([f"- {set_note}."] if set_note else []),
    *([f"- {added_note}."] if added_note else []),
    *([f"- {moved_note}."] if moved_note else []),
    *([f"- {bars_note}.{ots_line}"] if bars_note else []),
    *thin,
    *([treasury_line] if treasury_line else []),
    unlock_line,
    *([lean_line] if lean_line else []),
    *([shared_line] if shared_line else []),
    f"- Intents volume and fees are NEAR's own published series.{chain_line} What its revenue wallets received is checked against the "
    f"chain: DefiLlama's all-time figure is {usd(wallets['value_a'])} and the same sum rebuilt from wallet transfers, valued as DefiLlama "
    f"values it at each day's close, is {usd(wallets['value_b'])}, {wallets['diff_pct']:.2f}% apart, so the two {wallets['status']}. DefiLlama takes its figure "
    f"from NEAR's own count of the same wallets, so this confirms the count and nothing more. NEAR's own monthly revenue series "
    f"says {usd(series['booked'])}; valued on the day each payment arrived, the wallets received {usd(series['received'])}, "
    f"{pct(1 - series['received'] / series['booked'])} less, and no cause has been published.",
    f"- Market caps are not on one supply rule: NEAR's counts nearly all of its supply, and each peer's counts what its project "
    f"reports as circulating. Most of what DefiLlama counts as a chain's app fees is passed on to others. So the valuation "
    f"result leans on its basis: NEAR is {premium['app_fees']:.2f} times the median peer on app fees and "
    f"{premium['app_revenue']:.2f} times on the part of fees that applications keep.",
    f"- {pct(month['confidential_volume_share'], 0)} of Intents volume in {month['month_start']:%B %Y} settled confidentially. "
    "NEAR's own dashboard still gives that volume by chain and by asset, and no public record shows which account swapped "
    "what. That share is rising, so less of Intents can be checked from outside.",
    f"- Across the warehouse, {recon['independent_agree']} comparisons between independent sources agree, {recon['shared_agree']} "
    f"agree but share an upstream, and {recon['differs']} differ. Each difference is explained in `docs/RECONCILIATION.md`.",
    "- This is an entry in the NEAR HACKATHON Investment Thesis track, and prizes are paid in NEAR, so the author could gain "
    "exposure to the asset analysed here. It is an independent project, not affiliated with the NEAR Foundation, and it is "
    "not investment advice.",
    "",
    "## Check it yourself",
    "",
    "1. Run `make setup`, `make warehouse` and `make verify`. See every check pass.",
    "2. Run `make query SQL=\"select claim_id, side, value, comparison, threshold, status from gold.fct_thesis_scorecard\"`. "
    "See the rows behind the tables above.",
    "3. Run `make thesis`. See this file written again with the same figures.",
    "4. Run `make site` and open `site/index.html`. Its front page shows the same scorecard, and each claim links to its chart and query.",
    "",
    "The query behind each claim is a select named by its `claim_id` in `warehouse/models/gold/thesis/fct_thesis_scorecard.sql`.",
    "",
    "## How each claim is measured",
    "",
    "| Claim id | Side | Pillar | It tests | What is measured | Why this bar |",
    "|---|---|---|---|---|---|",
    *[f"| `{c['claim_id']}` | {c['side']} | {c['pillar']} | {READS.get(c['reading'], '–').lower()} | {cell(c['test'])} | "
      f"{cell(c['why'] or '–')} |" for c in claims],
    "",
]

OUT.write_text("\n".join(md))
print(f"wrote THESIS.md: {len(claims)} claims, {tally['for']} for, {tally['against']} against, {tally['open']} not settled, "
      f"settled through {settled}")


# ---- The site's thesis page ------------------------------------------------------------------------------------------
# nearhub.tech/thesis/ tells the same case from the same figures, shorter: each point is made once, and the sections for
# readers of the repository (the sample prompt's hypothesis, Check it yourself, How each claim is measured) and the
# history of the claim set stay in THESIS.md. tools/site_pages.py makes this text the page.
PAGE = ROOT / "site" / "thesis" / "index.md"
# The page reads the newest day, as the home page does (tools/horizon), where THESIS.md reads the settled day: the
# 30-day figures to the newest full day, and the multiples and years to the newest day with fees, which a sentence
# marks when that is past the settled day. The claims, which are tests, keep their own days.
NEWEST = newest_days(con)


def page() -> list[str]:
    """The thesis page's Markdown. Its opening line gives the days the data runs through, which the page prints under its
    title; the page shows the sections from The verdict on."""
    # The figures THESIS.md reads on the settled day, on the newest day instead
    upto = NEWEST["dilution"]
    dilution = one(f"select * from gold.fct_net_dilution_daily where date_day = date '{upto}'")
    received_share, burned_share, supply_growth, share_points, received_points = shares(dilution)
    received_multiple, received_price = on_received(dilution)
    scenarios = break_even_on(con, NEWEST["fees"])
    scenario = {sid: r for (sid, case), r in scenarios.items() if case == "measured"}
    m_now, m_cut = scenario["current"]["breakeven_volume_multiple"], scenario["hsp029_end_state"]["breakeven_volume_multiple"]
    price_day, price_now = scenario["current"]["as_of_date"], scenario["current"]["price_usd"]
    paces = horizon_on(con, NEWEST["fees"])
    pace_now = {r["scenario_id"]: r for r in paces if r["pace"] == "measured"}
    grown = pace_now["current"]
    pace_line = ("" if m_now <= 1 else pace_words(grown["growth_a_year"], vol_recent, pace_now["current"]["years_to_breakeven"],
                                                  pace_now["hsp029_end_state"]["years_to_breakeven"]))
    horizon_rows = horizon_table(paces)
    share_before = offset_before(con, upto)
    rated = rating(dilution["offset_share"], m_now, direction_for, len(by_reading["direction"]))
    staking = staking_words(dilution)
    soft = (f" The multiples and years use fees from after {day(settled)}, which can still be revised."
            if NEWEST["fees"] > settled else "")
    two_ways = (
        f"Of the {len(by_reading['state'])} that test where NEAR stands today, "
        f"{sum(1 for c in by_reading['state'] if c['stands'] == 'for')} support it; of the {len(by_reading['direction'])} "
        f"that test which way it is moving, {sum(1 for c in by_reading['direction'] if c['stands'] == 'for')} do. "
    ) if by_reading["state"] and by_reading["direction"] else ""
    ramp_line = (f"HSP-029, which sets that cut, has passed its vote but is not in force: validators must adopt it first, "
                 f"so {CUT} is a scenario, not a schedule." if ramp["status"] == "passed_vote_not_in_force" else
                 f"The {CUT} rate is HSP-029's end state; its status in the registry is `{ramp['status']}`.")
    watch_line = (f"All {COUNT[len(watch)]} hold today." if not watch_failing else
                  f"{COUNT[watch_failing].capitalize()} {'does' if watch_failing == 1 else 'do'} not hold today.")

    # The verdict, with the price both multiples are counted at said once, under How far away
    if dilution["offset_share"] >= 1:
        verdict = (f"**The gap has closed.** {NEEDS} Over the 30 days to {day(upto)} they came to "
                   f"{pct(dilution['offset_share'])} of it, so they match it. Whether that lasts turns on the price, the fee "
                   "rate and NEAR's share of fees, which are not forecast here.")
    else:
        if m_now <= 1:
            match = (f"At NEAR's close on {day(price_day)}, today's Intents volume would already be enough to match it: the "
                     f"break-even multiple is {m_now:.1f}×.")
        else:
            match = (f"To match it, Intents volume has to be {m_now:.1f}× today's, " +
                     (f"or {m_cut:.1f}× {CUT_WHEN}." if m_cut > 1 else
                      f"and {CUT_WHEN}, today's volume would be enough ({m_cut:.1f}×)."))
        before = ("" if share_before is None else
                  f", {'down from' if share_before > dilution['offset_share'] else 'up from'} {pct(share_before)} in the 30 "
                  "days before")
        verdict = (f"**Not yet.{f' The rating is {rated}.' if rated else ''}** {NEEDS} Over the 30 days to {day(upto)} "
                   f"they offset {pct(dilution['offset_share'])} of it{before}. {match}{pace_line} That is arithmetic, not a "
                   f"forecast: [How far away](#how-far-away) sets out the sums.{soft}")
    why = (f"**Why {rated}.** The test that decides the case, whether revenue and burn match the new NEAR, fails, so the "
           f"evidence does not support buying on the case today. {direction_for} of the {len(by_reading['direction'])} tests "
           "of which way NEAR is moving support it, so it does not support selling either. This is the author's reading of "
           "the scorecard, not investment advice." if rated else "")
    wallets_line = (
        f"The revenue wallets are the {COUNT[len(revenue_wallets)]} accounts revenue.near.org names: "
        f"{', '.join(revenue_wallets[:-1])} and {revenue_wallets[-1]}. Received means held in those accounts, not returned "
        "to holders: the data records no rule for what that NEAR is used for."
    ) if len(revenue_wallets) > 1 else ""

    price_basis = (f"The multiples hold the price, the fee rate and NEAR's share of fees as measured, at NEAR's close of "
                   f"${price_now:.2f} on {day(price_day)}."
                   + (f" At the prices the wallets received over the 30 days, ${received_price:.2f} a NEAR on average, "
                      f"today's multiple is {received_multiple:.1f}×." if received_multiple and received_price else ""))
    how_far = [
        "## How far away",
        "",
        f"Intents volume over the 30 days to {day(grown['as_of_date'])} was {usd(grown['volume_30d_usd'])}, against "
        f"{usd(grown['volume_30d_year_earlier_usd'])} a year earlier. The years to break even at that pace, and at round "
        "ones:",
        "",
        f"| Growth of Intents volume a year | Years to break even, issuance as now | Years after the cut to {CUT} |",
        "|---|---|---|",
        *horizon_rows,
        "",
        "The break-even multiple turns on NEAR's share of the fees charged on Intents:",
        "",
        f"| NEAR's share of fees | Multiple, issuance as now | Multiple, at {CUT} |",
        "|---|---|---|",
        *[f"| {pct(scenarios[('current', k)]['capture_rate']) + ', as measured' if k == 'measured' else trim(pct(scenarios[('current', k)]['capture_rate']))} | "
          f"{scenarios[('current', k)]['breakeven_volume_multiple']:.2f}× | "
          f"{scenarios[('hsp029_end_state', k)]['breakeven_volume_multiple']:.2f}× |" for k in CASES],
        "",
        f"{price_basis} Issuance is paid in NEAR and revenue is charged in dollars, so a higher price moves the break-even "
        f"further away and a lower one brings it closer.{soft}",
        "",
    ]

    def reason(c: dict) -> str:
        """Why the data cannot settle a claim: the first sentence of dim_claim.test, without the tables and files it
        names. THESIS.md gives the whole test."""
        text = re.sub(r"^Not (testable|settled):\s*", "", c["test"])
        text = re.split(r"(?<=[a-z0-9)])\.\s", text, maxsplit=1)[0].rstrip(".")
        text = re.sub(r"\s*\((?:registry/|gold\.|silver\.|fct_|dim_|stg_)[^)]*\)", "", text)
        return text[:1].upper() + text[1:]

    tripped = ("So revenue here is what the wallets received on chain, not what NEAR reports, until a cause for the gap is "
               "published." if revenue_check["status"] == "fails" else "")

    # What to watch: only what is still ahead of the data, whatever the registry calls an event dated on or before it
    def event(e: dict) -> str:
        if "HSP-029" in e["title"] and "timelock" in e["title"].lower():
            return f"{e['title']}. That does not start the cut to {CUT}: validators must still adopt it."
        if re.search(r"Sweat Wallet due to end", e["title"], re.I):
            return (f"Sweat Wallet is due to end in its present form. Its relayer carried {pct(sweat['share'])} of the "
                    f"transactions outside the batch streams over the 30 days to {day(sweat['d'])}, so another break in "
                    "the transaction counts is likely.")
        return f"{e['title']}. {e['detail'].rstrip('.')}."

    v1 = ("NearBlocks switches /v1 off, and with it the signer count behind the usage claim. NEAR's public BigQuery "
          "dataset, which counts the same signers "
          + (f"on every one of the {signers_bq['b']} days both hold" if signers_bq["a"] == signers_bq["b"] else
             f"on {signers_bq['a']} of the {signers_bq['b']} days both hold")
          + ", can carry it on.")
    moving = (f"the {len(complete)} claims that read complete months"
              + (f", {complete_for} of them for the case today," if complete_for else "")
              + f" move to the {'three months' if three else 'months'} to {day(months['next_end'])}.")
    # A month counts once every day of it has final fees, so for a few days after it ends the claims still read the
    # months before it: the move is still ahead, though its month is past
    month_row = ((months["next_end"], day(months["next_end"]), f"{months['next_end']:%B %Y} closes, and {moving}")
                 if months["next_end"] > last_day else
                 (last_day, f"When {months['next_end']:%B}'s fees are final", moving[:1].upper() + moving[1:]))
    cut = None
    if cut_vote and cut_vote["in_force_date"] is None:
        steps = ([f"after a grace period of {cut_vote['grace_days']} days"] if cut_vote["grace_days"] else []) + \
                ([f"the cap falls in a straight line over {cut_vote['ramp_months']} months"] if cut_vote["ramp_months"] else [])
        took = (f"The one other voted change here took {precedents[0]['days']} days from the end of its vote to come into "
                "force." if len(precedents) == 1 else
                f"The {len(precedents)} other voted changes here took between {min(d['days'] for d in precedents)} and "
                f"{max(d['days'] for d in precedents)} days from the end of their votes to come into force."
                if precedents else "")
        cut = (f"HSP-029's cut to {CUT} comes into force" + (f": {', '.join(steps)}." if steps else ".")
               + (f" {took}" if took else ""))
    ahead = sorted(
        [(e["event_date"], day(e["event_date"]), event(e)) for e in events if e["event_date"] > last_day]
        + ([(V1_ENDS, day(V1_ENDS), v1)] if V1_ENDS > last_day else [])
        + ([month_row] if complete else [])
        + ([(None, "No date set", cut)] if cut else []),
        key=lambda r: (r[0] is None, r[0] or date.min))

    # Limits: what the results lean on, each said once
    nearest_line = "- " + " ".join(filter(None, [
        (f"The result nearest its bar is \"{nearest['claim']}\": {figure(nearest['value'], nearest['unit'])} against a bar "
         f"of {WORDS[nearest['comparison']]} {figure(nearest['threshold'], nearest['unit'], True)}; reversed, the count "
         f"would be {turned(nearest)[0]} for and {turned(nearest)[1]} against.") if nearest else "",
        (f"Of the claims that read any rise or fall, the smallest change is \"{least['claim']}\", "
         f"{figure(least['value'], least['unit'])}; reversed, the count would be {turned(least)[0]} for and "
         f"{turned(least)[1]} against.") if least else ""]))

    def leans(c: dict) -> str:
        """Why a result for the case is a close call: its value, its bar, and the reading that would turn it."""
        bar = f"{WORDS[c['comparison']]} {figure(c['threshold'], c['unit'], True)}"
        if c["claim_id"] == "zcash_is_on_a_fifth_of_volume":
            return (f"Zcash is on one side of {figure(c['value'], c['unit'])} of 1Click volume against a bar of {bar}, and "
                    f"of {pct(zec_month['v'])} in {zec_month['d']:%B %Y} alone.")
        return (f"The share of supply still locked, {figure(c['value'], c['unit'])}, counts the {near(strict['never'])} in "
                "lockups whose owners never switched transfers on as unlocked, as NEAR Explorer does"
                + (f"; counted as locked it would be {figure(strict['share'], c['unit'])}, over the bar of {bar}."
                   if over_bar else "."))

    close_calls = {1: "One result for the case sits close to its bar or rests on a definition.",
                   2: "Two results for the case sit close to their bars or rest on a definition."}
    shared_months = (
        f"- {len(shared)} of the {tally['for']} results for the case read the same {span}, to {day(months['this_end'])}" +
        (f", and {len(shared_intents)} of them measure NEAR Intents, so one strong or weak {stretch} for Intents would "
         f"move those {len(shared_intents)} together: they are fewer independent pieces of evidence than their number "
         "suggests." if len(shared_intents) >= 2 else
         f", so one strong or weak {stretch} would move them together: they are fewer independent pieces of evidence "
         "than their number suggests.")
    ) if len(shared) >= 3 else ""
    chain = (
        f" The chain's record checks their direction, not their dollars: over the three months to "
        f"{day(months['this_end'])}, against the three before, transactions sent to `intents.near` changed by "
        f"{signed(chain_check['txns'], 1)} and the volume NEAR reports by {signed(chain_check['volume'], 1)}."
    ) if share_claim and share_claim["as_of_date"] == months["this_end"] and chain_check["txns"] is not None else ""
    stamp = ""
    if proof_file.exists():
        stamp = (" The claims file is timestamped with an OpenTimestamps proof, so a later change to a bar would show."
                 if stamped == hashlib.sha256(claims_file.read_bytes()).digest() else ots_line)
    # The bars note without the column it ends on, which THESIS.md's table of how each claim is measured shows
    bars = re.sub(r";\s*why_this_threshold\b.*$", "", bars_note) if bars_note else ""
    limits = [
        *([f"- {bars}.{stamp}"] if bars else []),
        f"- The ETF claim reads the last 30 days, {figure(etf['ratio_30d'], 'multiple')} what the chain issued. Since its "
        f"first trading day the fund has taken in {etf['ratio_all']:.2f}×, but "
        f"{pct(etf['first_week_near'] / etf['held_near'], 0)} of the NEAR it holds arrived in its first week, and it has "
        f"handed back {near(etf['peak_near'] - etf['held_near'])} since its peak on {day(etf['peak_day'])}.",
        f"- The share of new NEAR received by the wallets or burned is up on the 90 days before, but not steadily: over the "
        f"270 days to {day(offsets_day)} the 30-day share moved between {pct(offset_range['low'])} and "
        f"{pct(offset_range['high'])}.",
        *([nearest_line] if nearest or least else []),
        *([f"- {close_calls[len(leaning)]} {' '.join(leans(c) for c in leaning)} {IF_ALL[len(leaning)].capitalize()}, "
           f"the count would be {tally['for'] - len(leaning)} for and {tally['against'] + len(leaning)} against."]
          if leaning else []),
        *([f"- The sums set revenue against new NEAR only, but NEAR that already existed reaches the market too: "
           f"`treasury.near` paid out {near(treasury['paid'])} in {treasury['transfers']} transfers between "
           f"{day(treasury['first_day'])} and {day(treasury['last_day'])}, "
           f"{pct(treasury['paid'] / created_year['supply'])} of supply, beside the {near(created_year['minted'])} "
           f"created over the 365 days to {day(last_day)}. The Supply page charts the payouts."]
          if treasury["paid"] and treasury["paid"] >= 1e6 else []),
        *([shared_months] if shared_months else []),
        f"- Intents volume and fees are NEAR's own published series.{chain} Revenue rebuilt from the wallets' transfers, "
        f"{usd(wallets['value_b'])} all time, is "
        + (f"within {wallets['diff_pct']:.2f}% of" if wallets["status"] == "agree" else f"{wallets['diff_pct']:.2f}% from")
        + f" DefiLlama's {usd(wallets['value_a'])}, but DefiLlama counts the same wallets, so this confirms the count and "
        "nothing more.",
        f"- Market caps are not on one supply rule: NEAR's counts nearly all of its supply, each peer's what its project "
        f"reports as circulating. Most of what DefiLlama counts as app fees is passed on to others, so the valuation result "
        f"leans on its basis: NEAR is {premium['app_fees']:.2f}× the median peer on app fees and "
        f"{premium['app_revenue']:.2f}× on the fees applications keep.",
        f"- {pct(month['confidential_volume_share'], 0)} of Intents volume in {month['month_start']:%B %Y} settled "
        "confidentially, and that share is rising, so less of Intents can be checked from outside.",
        f"- Across the warehouse, {recon['independent_agree']} comparisons between independent sources agree, "
        f"{recon['shared_agree']} agree but share an upstream, and {recon['differs']} differ; the Checks page gives the "
        "reason for each difference.",
        "- This is an entry in the NEAR HACKATHON Investment Thesis track, whose prizes are paid in NEAR, so the author "
        "could gain exposure to the asset analysed here. It is independent of the NEAR Foundation and not investment "
        "advice.",
    ]

    return [
        "# The long case for NEAR, and what the data says about it",
        "",
        f"_The text of the site's thesis page, nearhub.tech/thesis/, written by `make thesis` with THESIS.md from the "
        f"warehouse pinned at {pinned}: data through {day(last_day)}, fees and revenue settled through {day(settled)}. "
        "THESIS.md gives the whole case and how each claim is measured._",
        "",
        "## The verdict",
        "",
        verdict,
        "",
        *([why, ""] if why else []),
        "## The claim",
        "",
        f"Over the 30 days to {day(upto)}, NEAR created {near(dilution['minted_30d_near'])}, which is "
        f"{pct(dilution['gross_inflation_rate'], 2)} of supply a year. Gas burned and the NEAR its revenue wallets "
        f"received came to {pct(dilution['offset_share'])} of that: {received_points:.1f}% received and held by the "
        f"wallets, {share_points - received_points:.1f}% burned. **The long case is that this gap closes:** NEAR Intents "
        f"keeps growing, NEAR keeps a larger share of the fees charged on it, and issuance falls to {CUT} a year. "
        f"{ramp_line}",
        "",
        *([wallets_line, ""] if wallets_line else []),
        f"Only the burned part leaves supply, so total supply grows {pct(supply_growth, 2)} a year and the NEAR outside "
        f"the revenue wallets {pct(dilution['net_inflation_rate'], 2)}." + (f" {staking}" if staking else ""),
        "",
        f"The warehouse holds {tested} claims the data can settle, each with a measurement and a bar: "
        f"**{tally['for']} support the long case and {tally['against']} count against it**. {two_ways}The count is not a "
        "vote: the claims do not weigh the same, and the one that decides the case, how far revenue is from covering "
        f"issuance, is among those {by_id['a_doubling_of_volume_reaches_deflation_after_the_cut']['stands']}. "
        f"{COUNT[tally['open']].capitalize()} more cannot be settled yet.",
        "",
        *how_far,
        "## Evidence for",
        "",
        "These results support the long case: a bull claim that holds, or a bear claim that fails.",
        "",
        *table([c for c in claims if c["stands"] == "for"]),
        "",
        "## Evidence against",
        "",
        "These results count against it: a bull claim that fails, or a bear claim that holds.",
        "",
        *table([c for c in claims if c["stands"] == "against"]),
        "",
        "## What the data cannot settle yet",
        "",
        *[f"- **{c['claim']}.** {reason(c)}." for c in claims if c["stands"] == "open"],
        "",
        "## What would change my mind",
        "",
        f"{COUNT[len(watch)].capitalize()} claims are kept as tripwires: the case weakens when one stops holding. "
        f"{watch_line}",
        "",
        *[f"- **{c['claim']}.** It {c['status']}: {figure(c['value'], c['unit'])} against a bar of "
          f"{WORDS[c['comparison']]} {figure(c['threshold'], c['unit'], True)}."
          + (f" {tripped}" if tripped and c["claim_id"] == "revenue_reaches_the_wallets" else "") for c in watch],
        "",
        f"Beyond those, two figures decide the case: the share of new NEAR the wallets receive or burn, "
        f"{pct(dilution['offset_share'])} now, has to reach 100%, and the break-even multiple, "
        f"{scenario['current']['breakeven_volume_multiple']:.1f}× now, has to reach 1×.",
        "",
        *(["## What to watch", "", *[f"- **{when}.** {text}" for _, when, text in ahead], ""] if ahead else []),
        "## Limits",
        "",
        *limits,
        "",
    ]


PAGE.parent.mkdir(parents=True, exist_ok=True)
PAGE.write_text("\n".join(page()))
print("wrote site/thesis/index.md, the text of the site's thesis page")
