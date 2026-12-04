"""The time horizon behind the break-even multiple: how long Intents volume would take to reach it.

HORIZON_SQL is read by `tools/thesis.py` for THESIS.md, on the settled day. It is arithmetic on measured figures and not a
forecast: the break-even multiples in `gold.fct_deflation_scenarios` (at the measured share of fees, today and at the end
of HSP-029's ramp), and the growth of Intents volume over the 30 days to the settled day against the same 30 days a year
earlier (`gold.fct_intents_daily`). The price, the fee rate and NEAR's share of fees are held as measured on that day.
The site's pages read the same arithmetic on the newest day instead (break_even_sql, horizon_sql, below), and the build
stops if that arithmetic, run on the settled day, does not give the warehouse's own answer.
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
# Every page of the site reads the newest day the data holds; THESIS.md and the README keep the settled day. New NEAR,
# gas burned, the price and what the revenue wallets received are final once a day has ended (no nightly snapshot has
# ever changed one after its first reading), so the 30-day dilution figures read the newest full day. The break-even
# multiples and the years to them rest on Intents fees, which can still be revised for a few nights: they read the
# newest day with fees, and a page marks them when that is past the settled day.

# The newest full day is the newest day that supply, the market and the chain all have. Supply comes from NearBlocks'
# block stats, while the market and chain tables run on dim_date, whose last day is the newest day of NEAR's Intents
# volume. When a source has not yet published the day before (the run that GitHub started at 02:05 UTC on 2026-12-04
# had supply for 2026-12-03 but no market or chain row), the site and THESIS.md stop at the day all three share instead
# of reading a day that is half there.
NEWEST_FULL_DAY = """(select least((select max(date_day) from gold.fct_supply_daily),
                       (select max(date_day) from gold.fct_market_daily),
                       (select max(date_day) from gold.fct_chain_daily)))"""


def newest_days(con) -> dict:
    """`dilution`: the newest full day with a 30-day dollar figure; `fees`: the newest day with fees, settled or not;
    `settled`: the newest day whose fees are final."""
    return dict(zip(("dilution", "fees", "settled"), con.execute(f"""
        select (select max(date_day) from gold.fct_net_dilution_daily where minted_30d_usd is not null
                  and date_day <= {NEWEST_FULL_DAY}),
               (select max(date_day) from gold.fct_intents_daily where volume_usd is not null and fees_usd is not null
                  and revenue_usd is not null and date_day <= {NEWEST_FULL_DAY}),
               (select max(date_day) from gold.fct_intents_daily where not is_fee_revenue_provisional)""").fetchone()))


# gold.fct_deflation_scenarios, worked out the same way for the 30 days to any day. The site prints these queries
# under its charts, so they are written to be read: the parts of the break-even arithmetic, then the select.
_BREAK_EVEN_PARTS = """supply as (
    select minted_30d_near / 30 as minted_near_per_day, burn_30d_near / 30 as burn_near_per_day,
           minted_30d_near * 365 / 30 / gross_inflation_rate as mean_supply_near
    from gold.fct_net_dilution_daily
    where date_day = date '{day}'
),
intents as (
    select avg(volume_usd) as volume_usd_per_day, sum(fees_usd) / sum(volume_usd) as fee_rate,
           sum(revenue_usd) / sum(fees_usd) as capture_rate
    from gold.fct_intents_daily
    where date_day > date '{day}' - 30 and date_day <= date '{day}'
),
price as (
    select price_usd from gold.fct_market_daily where date_day = date '{day}'
),
capture_cases as (
    select * from (values ('measured', cast(null as double)), ('at_50_pct', 0.5), ('at_70_pct', 0.7),
                          ('at_100_pct', 1.0)) t(capture_case, capture_rate)
),
grid as (
    select r.scenario_id, c.capture_case,
           coalesce(r.annual_issuance_rate * s.mean_supply_near / 365, s.minted_near_per_day) as issuance_near_per_day,
           s.burn_near_per_day, s.mean_supply_near, p.price_usd, i.fee_rate,
           coalesce(c.capture_rate, i.capture_rate) as capture_rate, i.volume_usd_per_day
    from supply s, registry.issuance_scenarios r, capture_cases c, intents i, price p
)"""
_BREAK_EVEN_SELECT = """select date '{day}' as as_of_date, scenario_id, capture_case, issuance_near_per_day, burn_near_per_day,
       price_usd, fee_rate, capture_rate, volume_usd_per_day,
       (issuance_near_per_day - burn_near_per_day) * price_usd / (fee_rate * capture_rate) as breakeven_volume_usd_per_day,
       (issuance_near_per_day - burn_near_per_day) * price_usd / (fee_rate * capture_rate) / volume_usd_per_day
           as breakeven_volume_multiple,
       (issuance_near_per_day - burn_near_per_day - volume_usd_per_day * fee_rate * capture_rate / price_usd) * 365
           / mean_supply_near as net_inflation_rate_at_current_volume
from grid"""


def break_even_sql(day, where: str = "") -> str:
    """The query behind break_even_on: every column of gold.fct_deflation_scenarios, for the 30 days to `day`. `where`
    narrows the rows, as in "scenario_id = 'current' and capture_case = 'measured'"."""
    return (f"-- The Intents volume at which NEAR's wallets would receive as much NEAR as is created net of burn, by\n"
            f"-- issuance rate and share of fees, over the 30 days to {day}, worked out as gold.fct_deflation_scenarios\n"
            f"-- works it out on the settled day\n"
            f"with {_BREAK_EVEN_PARTS.format(day=day)}\n{_BREAK_EVEN_SELECT.format(day=day)}"
            f"{chr(10) + 'where ' + where if where else ''}\norder by scenario_id, capture_case;")


def break_even_on(con, day) -> dict:
    """gold.fct_deflation_scenarios for the 30 days to any day, keyed by (scenario_id, capture_case). On the settled
    day it must equal the table, which `check_break_even` tests."""
    cur = con.execute(break_even_sql(day).rstrip(";"))
    names = [d[0] for d in cur.description]
    return {(r["scenario_id"], r["capture_case"]): r for r in (dict(zip(names, row)) for row in cur.fetchall())}


def horizon_sql(day) -> str:
    """HORIZON_SQL for the 30 days to any day: the break-even multiple worked out for that day, at the measured share of
    fees, and the growth of Intents volume over those 30 days against the same 30 days a year earlier."""
    return (f"-- Years for Intents volume to reach the break-even multiple, at the growth measured over the last year and at\n"
            f"-- three round rates, over the 30 days to {day}. The price, the fee rate and NEAR's share of fees are held as\n"
            f"-- measured, so this is arithmetic and not a forecast.\n"
            f"with {_BREAK_EVEN_PARTS.format(day=day)},\n"
            f"breakeven as (\n    " + _BREAK_EVEN_SELECT.format(day=day).replace("\n", "\n    ")
            + f"\n    where capture_case = 'measured'\n),\n"
            f"volume as (\n"
            f"    select sum(volume_usd) filter (where date_day > date '{day}' - 30 and date_day <= date '{day}') as volume_30d_usd,\n"
            f"           sum(volume_usd) filter (where date_day > date '{day}' - 395 and date_day <= date '{day}' - 365)\n"
            f"               as volume_30d_year_earlier_usd\n"
            f"    from gold.fct_intents_daily\n"
            f"),\n"
            f"pace as (\n"
            f"    select 1 as pace_order, 'measured' as pace, volume_30d_usd / volume_30d_year_earlier_usd - 1 as growth_a_year from volume\n"
            f"    union all select 2, 'plus_25_pct', 0.25\n"
            f"    union all select 3, 'plus_50_pct', 0.50\n"
            f"    union all select 4, 'plus_100_pct', 1.00\n"
            f")\n"
            f"select pace.pace, pace.growth_a_year, breakeven.scenario_id, breakeven.breakeven_volume_multiple,\n"
            f"       case when breakeven.breakeven_volume_multiple <= 1 then 0\n"
            f"            when pace.growth_a_year > 0 then ln(breakeven.breakeven_volume_multiple) / ln(1 + pace.growth_a_year)\n"
            f"       end as years_to_breakeven,\n"
            f"       volume.volume_30d_usd, volume.volume_30d_year_earlier_usd, breakeven.as_of_date\n"
            f"from pace cross join breakeven cross join volume\n"
            f"order by pace.pace_order, breakeven.scenario_id;")


def horizon_on(con, day) -> list[dict]:
    """The rows of HORIZON_SQL for the 30 days to any day: each pace and scenario, at the measured share of fees."""
    cur = con.execute(horizon_sql(day).rstrip(";"))
    names = [d[0] for d in cur.description]
    return [dict(zip(names, row)) for row in cur.fetchall()]


def check_break_even(con) -> None:
    """Stop if the newest-day arithmetic, run on the settled day, differs from the warehouse: every column of
    gold.fct_deflation_scenarios against break_even_on, and HORIZON_SQL's rows against horizon_on."""
    settled = newest_days(con)["settled"]
    mine = break_even_on(con, settled)
    cur = con.execute("select * from gold.fct_deflation_scenarios")
    names = [d[0] for d in cur.description]
    for row in (dict(zip(names, r)) for r in cur.fetchall()):
        got = mine[(row["scenario_id"], row["capture_case"])]
        for k, v in row.items():
            if isinstance(v, float) and abs(got[k] - v) > 1e-9 * max(1.0, abs(v)):
                raise SystemExit(f"Break-even {k} for {row['scenario_id']}, {row['capture_case']} on {settled}: "
                                 f"{got[k]} worked out here, {v} in gold.fct_deflation_scenarios")
    ours = {(r["pace"], r["scenario_id"]): r for r in horizon_on(con, settled)}
    for row in horizon(con):
        got = ours[(row["pace"], row["scenario_id"])]
        for k in ("growth_a_year", "breakeven_volume_multiple", "years_to_breakeven"):
            a, b = got[k], row[k]
            if (a is None) != (b is None) or (a is not None and abs(a - b) > 1e-9 * max(1.0, abs(b))):
                raise SystemExit(f"Years to break even, {k} for {row['pace']}, {row['scenario_id']} on {settled}: "
                                 f"{a} worked out here, {b} from HORIZON_SQL")


def growth_on(con, day) -> dict:
    """Intents volume over the 30 days to `day` against the same 30 days a year earlier, as HORIZON_SQL measures it on
    the settled day: volume_30d_usd, volume_30d_year_earlier_usd and growth_a_year."""
    a, b = con.execute(f"""
        select sum(volume_usd) filter (where date_day > date '{day}' - 30 and date_day <= date '{day}'),
               sum(volume_usd) filter (where date_day > date '{day}' - 395 and date_day <= date '{day}' - 365)
        from gold.fct_intents_daily""").fetchone()
    return {"as_of_date": day, "volume_30d_usd": a, "volume_30d_year_earlier_usd": b,
            "growth_a_year": a / b - 1 if a is not None and b else None}


def rating(offset_share: float, multiple_now: float, direction_for: int, direction_tests: int) -> str | None:
    """The author's rating, printed only in the state it was written for.

    Hold: the gap has not closed, so the evidence does not support buying on the case, and most tests of which way
    NEAR is moving support it, so it does not support selling. In any other state no rating is printed, because the
    author has not written one for it.
    """
    if offset_share < 1 and multiple_now > 1 and direction_tests and direction_for * 2 > direction_tests:
        return "Hold"
    return None
