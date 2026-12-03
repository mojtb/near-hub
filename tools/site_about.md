# About NEAR Hub

NEAR Hub tests an investment case for NEAR Protocol claim by claim, against public data anyone can rebuild. The case, The Long Case, is that the fees NEAR's revenue wallets receive and the gas burned will come to match the new NEAR the chain creates. [The thesis](thesis/) sets out where it stands.

## Who writes it

NEAR Hub is written by Mo_DeFi ([@Mo_DeFi](https://x.com/Mo_DeFi) on X, [mojtb](https://github.com/mojtb) on GitHub) and built with Claude Code. It began as an entry in the Investment Thesis track of NEAR HACKATHON 2026. It is independent: not affiliated with the NEAR Foundation, Bitwise, Dune, DefiLlama or any other source it reads.

## How the claims are chosen

Each claim sits on the chain the case argues (Intents grows, NEAR keeps more of its fees, the revenue reaches the token, supply growth slows, and the price paid) or names a risk to it. Each can hold and can fail, no measurement is scored twice, and a claim about Intents reads three complete months together, so that one month does not decide it. Every claim has a measurement and a bar, and the reason for each bar is written beside it in [THESIS.md](https://github.com/mojtb/near-hub/blob/main/THESIS.md#how-each-claim-is-measured). The claims file is timestamped, so a later change to a bar would show.

## Where the data comes from

Every figure comes from a public source: NEAR's BigQuery dataset, NearBlocks, FastNear, NEAR RPC, DefiLlama, Coin Metrics, NEAR's revenue page and its dashboard on Dune, the NEAR Intents Explorer and the Bitwise fund's pages. Each response is saved with its address, the day it was read and its hash. [Sources](sources/) shows what each source gives, and [Checks and limits](checks/) where two sources differ.

A few figures are read by hand: the fund's flows as news reports give them, NEAR's published supply figures, the upgrades that changed a rate, and NEAR's dashboard on Dune, which has no free API. Figures from NEAR's revenue page and its dashboard are NEAR's reports about itself, and the pages that use them say so.

## How often it updates

Every night a GitHub Action takes a snapshot and rebuilds the warehouse, this site and the thesis, which go live only if their checks pass. The footer of each page gives the day its data runs through. The newest days of fee and revenue data are provisional, so the case reads them only to the last settled day. The pages read the newest day all the same and say which of their figures use those fees, except the Market page's multiples, which wait for the settled day.

## Check it yourself

The code, the SQL and the saved data are on [GitHub](https://github.com/mojtb/near-hub): `make setup`, `make warehouse` and `make verify` rebuild the warehouse and run every check, and each chart on this site shows its query. The code is under the MIT licence; the data stays under each source's terms, listed in the [data notice](https://github.com/mojtb/near-hub/blob/main/DATA_NOTICE.md).

## Not investment advice

This is one author's reading of public data, not investment advice. The author may hold NEAR, and the hackathon pays its prizes in NEAR. The thesis sets out [the limits of the test](thesis/#limits).

## Contact

[@Mo_DeFi](https://x.com/Mo_DeFi) on X, mo.defi on Discord, or an [issue on GitHub](https://github.com/mojtb/near-hub/issues).
