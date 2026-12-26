-- Two runs on one date can both read the same day of the ETF's pool. If both readings counted, the pool's balance for that
-- day would double, so a wallet may appear once a day among the rows in use.
select date_day, account_id, count(*) as readings
from {{ ref('stg_rpc__nrr_pool_daily') }}
where is_latest
group by date_day, account_id
having count(*) > 1
