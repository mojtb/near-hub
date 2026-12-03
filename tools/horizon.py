"""The time horizon behind the break-even multiple: how long Intents volume would take to reach it.

One query, read by `tools/thesis.py` and exported by `tools/site_data.py`, so THESIS.md and the dashboard print the same
years from the same rows. It is arithmetic on measured figures and not a forecast: the break-even multiples in
`gold.fct_deflation_scenarios` (at the measured share of fees, today and at the end of HSP-029's ramp), and the growth of
Intents volume over the 30 days to the settled day against the same 30 days a year earlier (`gold.fct_intents_daily`).
The price, the fee rate and NEAR's share of fees are held as measured on the settled day.
"""
from __future__ import annotations

import math

HORIZON_SQL = """-- Years for Intents volume to reach the break-even multiple, at the growth measured over the last year and at
-- three round rates. The price, the fee rate and NEAR's share of fees are held as measured on the settled day, so
-- this is arithmetic and not a forecast.
with breakeven as (
    select scenario_id, as_of_date, breakeven_volume_multiple
    from gold.fct_deflation_scenarios
    where capture_case = 'measured'
),
settled as (
    select max(as_of_date) as settled_day from breakeven
),
volume as (
    select
        sum(volume_usd) filter (where date_day > settled_day - 30 and date_day <= settled_day) as volume_30d_usd,
        sum(volume_usd) filter (where date_day > settled_day - 395 and date_day <= settled_day - 365) as volume_30d_year_earlier_usd
    from gold.fct_intents_daily, settled
),
pace as (
    select 1 as pace_order, 'measured' as pace, volume_30d_usd / volume_30d_year_earlier_usd - 1 as growth_a_year from volume
    union all select 2, 'plus_25_pct', 0.25
    union all select 3, 'plus_50_pct', 0.50
    union all select 4, 'plus_100_pct', 1.00
)
select
    pace.pace,
    pace.growth_a_year,
    breakeven.scenario_id,
    breakeven.breakeven_volume_multiple,
    case
        when breakeven.breakeven_volume_multiple <= 1 then 0
        when pace.growth_a_year > 0 then ln(breakeven.breakeven_volume_multiple) / ln(1 + pace.growth_a_year)
    end as years_to_breakeven,
    volume.volume_30d_usd,
    volume.volume_30d_year_earlier_usd,
    settled.settled_day as as_of_date
from pace
cross join breakeven
cross join volume
cross join settled
order by pace.pace_order, breakeven.scenario_id;
"""


def years_to(multiple: float, growth_a_year: float) -> float | None:
    """Years of compound growth for a volume to become `multiple` times itself. None when it is not growing."""
    if multiple <= 1:
        return 0.0
    if growth_a_year <= 0:
        return None
    return math.log(multiple) / math.log(1 + growth_a_year)


def horizon(con) -> list[dict]:
    """The rows of HORIZON_SQL: one for each pace and scenario (`current`, `hsp029_end_state`).

    `years_to_breakeven` is None when the pace is not above zero, which a caller has to say in words.
    """
    cur = con.execute(HORIZON_SQL.rstrip().rstrip(";"))
    names = [d[0] for d in cur.description]
    return [dict(zip(names, row)) for row in cur.fetchall()]


def recent_change(con) -> float | None:
    """Intents volume over the newest 30 days against the 30 before, as the home page's verdict reads it.

    None when the earlier 30 days hold no volume. It reads to the newest day of volume, not the settled day, because
    volume is not provisional the way fees are.
    """
    row = con.execute("""
        with newest as (select max(date_day) as d from gold.fct_intents_daily)
        select sum(volume_usd) filter (where date_day > d - 30)
               / nullif(sum(volume_usd) filter (where date_day > d - 60 and date_day <= d - 30), 0) - 1
        from gold.fct_intents_daily, newest""").fetchone()
    return row[0] if row else None


def offset_before(con, day=None) -> float | None:
    """The share of new NEAR received or burned over the 30 days that ended 30 days before `day`, by default the settled day."""
    end = (f"date '{day}'" if day else
           "(select max(date_day) from gold.fct_intents_daily where not is_fee_revenue_provisional)")
    row = con.execute(f"""
        select offset_share from gold.fct_net_dilution_daily where date_day = {end} - 30""").fetchone()
    return row[0] if row else None


# ---- The newest day ---------------------------------------------------------------------------------------------------
# The home page's hero, the case under it, the site's thesis page and the page's summary for search engines read the
# newest day the data holds instead of the settled day; THESIS.md and the README keep the settled day. New NEAR, gas
# burned, the price and what the revenue wallets received are final once a day has ended, so the 30-day dilution
# figures read the newest full day. The break-even multiples and the years to them rest on Intents fees, which can still
# be revised for a few nights: they read the newest day with fees, and a reader is told when that is past the settled day.

def newest_days(con) -> dict:
    """`dilution`: the newest full day with a 30-day dollar figure; `fees`: the newest day with fees, settled or not;
    `settled`: the newest day whose fees are final."""
    return dict(zip(("dilution", "fees", "settled"), con.execute("""
        select (select max(date_day) from gold.fct_net_dilution_daily where minted_30d_usd is not null
                  and date_day <= (select max(date_day) from gold.fct_supply_daily)),
               (select max(date_day) from gold.fct_intents_daily where volume_usd is not null and fees_usd is not null
                  and revenue_usd is not null and date_day <= (select max(date_day) from gold.fct_supply_daily)),
               (select max(date_day) from gold.fct_intents_daily where not is_fee_revenue_provisional)""").fetchone()))


def break_even_on(con, day) -> dict:
    """gold.fct_deflation_scenarios for the 30 days to any day, worked out the way that table does, keyed by
    (scenario_id, capture_case). On the settled day it must equal the table, which `check_break_even` tests."""
    end = f"date '{day}'"
    cur = con.execute(f"""
        with s as (select minted_30d_near / 30 as minted, burn_30d_near / 30 as burn,
                          minted_30d_near * 365 / 30 / gross_inflation_rate as supply
                   from gold.fct_net_dilution_daily where date_day = {end}),
             i as (select avg(volume_usd) as vol, sum(fees_usd) / sum(volume_usd) as fee_rate,
                          sum(revenue_usd) / sum(fees_usd) as capture
                   from gold.fct_intents_daily where date_day > {end} - 30 and date_day <= {end}),
             p as (select price_usd from gold.fct_market_daily where date_day = {end}),
             c as (select * from (values ('measured', cast(null as double)), ('at_50_pct', 0.5), ('at_70_pct', 0.7),
                                         ('at_100_pct', 1.0)) t(capture_case, capture_rate)),
             g as (select r.scenario_id, c.capture_case, coalesce(r.annual_issuance_rate * s.supply / 365, s.minted) as iss,
                          s.burn, s.supply, p.price_usd, i.fee_rate, coalesce(c.capture_rate, i.capture) as capture_rate, i.vol
                   from registry.issuance_scenarios r, s, i, p, c)
        select {end} as as_of_date, scenario_id, capture_case, price_usd, fee_rate, capture_rate, vol as volume_usd_per_day,
               (iss - burn) * price_usd / (fee_rate * capture_rate) / vol as breakeven_volume_multiple,
               (iss - burn - vol * fee_rate * capture_rate / price_usd) * 365 / supply as net_inflation_rate_at_current_volume
        from g order by scenario_id, capture_case""")
    names = [d[0] for d in cur.description]
    return {(r["scenario_id"], r["capture_case"]): r for r in (dict(zip(names, row)) for row in cur.fetchall())}


def check_break_even(con) -> None:
    """Stop if break_even_on, on the settled day, differs from gold.fct_deflation_scenarios."""
    settled = newest_days(con)["settled"]
    mine = break_even_on(con, settled)
    for scenario_id, case, multiple in con.execute(
            "select scenario_id, capture_case, breakeven_volume_multiple from gold.fct_deflation_scenarios").fetchall():
        got = mine[(scenario_id, case)]["breakeven_volume_multiple"]
        if abs(got / multiple - 1) > 1e-9:
            raise SystemExit(f"Break-even for {scenario_id}, {case} on {settled}: {got} worked out here, "
                             f"{multiple} in gold.fct_deflation_scenarios")


def growth_on(con, day) -> dict:
    """Intents volume over the 30 days to `day` against the same 30 days a year earlier, as HORIZON_SQL measures it on
    the settled day: volume_30d_usd, volume_30d_year_earlier_usd and growth_a_year."""
    a, b = con.execute(f"""
        select sum(volume_usd) filter (where date_day > date '{day}' - 30 and date_day <= date '{day}'),
               sum(volume_usd) filter (where date_day > date '{day}' - 395 and date_day <= date '{day}' - 365)
        from gold.fct_intents_daily""").fetchone()
    return {"as_of_date": day, "volume_30d_usd": a, "volume_30d_year_earlier_usd": b,
            "growth_a_year": a / b - 1 if a is not None and b else None}


def horizon_on(con, day) -> list[dict]:
    """The rows of HORIZON_SQL for the 30 days to any day: each pace and scenario, at the measured share of fees."""
    grown, scen = growth_on(con, day), break_even_on(con, day)
    paces = [("measured", grown["growth_a_year"]), ("plus_25_pct", 0.25), ("plus_50_pct", 0.50), ("plus_100_pct", 1.00)]
    out = []
    for pace, rate in paces:
        for scenario_id in sorted({k[0] for k in scen}):
            multiple = scen[(scenario_id, "measured")]["breakeven_volume_multiple"]
            out.append({"pace": pace, "growth_a_year": rate, "scenario_id": scenario_id, "breakeven_volume_multiple": multiple,
                        "years_to_breakeven": None if rate is None else years_to(multiple, rate),
                        "volume_30d_usd": grown["volume_30d_usd"],
                        "volume_30d_year_earlier_usd": grown["volume_30d_year_earlier_usd"], "as_of_date": day})
    return out


def rating(offset_share: float, multiple_now: float, direction_for: int, direction_tests: int) -> str | None:
    """The author's rating, printed only in the state it was written for.

    Hold: the gap has not closed, so the evidence does not support buying on the case, and most tests of which way
    NEAR is moving support it, so it does not support selling. In any other state no rating is printed, because the
    author has not written one for it.
    """
    if offset_share < 1 and multiple_now > 1 and direction_tests and direction_for * 2 > direction_tests:
        return "Hold"
    return None
