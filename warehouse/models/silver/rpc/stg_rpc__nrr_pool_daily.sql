-- The wallets Bitwise lists for its NEAR ETF (NRR), inside their staking pool, per UTC day. Each balance is read from the
-- pool contract at the first block of the next day, so it closes the day. Other delegators are kept only as a total.
-- Recent days are read again each night, so the newest snapshot of a day is the one to use. A file is named after the first
-- day it holds, so two runs on one date can leave two files with the same day in them, and only one of the two counts.
with files as ({{ bronze_files('rpc__nrr_pool_daily') }}),

days as (
    select snapshot_date, file_key, {{ explode('doc') }} as d from files
),

wallets as (
    select snapshot_date, file_key, d, {{ explode("d->'wallets'") }} as w from days
)

select
    snapshot_date,
    cast(d->>'closes_day' as date) as date_day,
    cast(d->>'height' as bigint) as block_height,
    cast(d->>'delegators' as bigint) as delegators,
    {{ yocto_to_near("d->>'other_delegators_yocto'") }} as other_delegators_near,
    w->>'account_id' as account_id,
    {{ yocto_to_near("w->>'staked'") }} as staked_near,
    {{ yocto_to_near("w->>'unstaked'") }} as unstaked_near,
    dense_rank() over (partition by d->>'closes_day' order by snapshot_date desc, file_key desc) = 1 as is_latest
from wallets
