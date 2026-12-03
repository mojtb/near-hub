/* ============================================================================================
   THE CHAIN PAGE (chain/). NEAR's latest figures, section by section, under its price. Eight cards: on the left how
   the chain runs (network, staking), on the right the money that moves through it (Intents, supply and revenue), then
   four smaller sections (DeFi and stablecoins, Chain Signatures, governance, the ETF). In each card the figures above
   the line are live, from the chain's own public feeds and the market as it happens; the line under them is the
   warehouse's latest for that section, with its dates. The page's link is the pill beside the logo.

   This file and shared/chain.css are fetched the first time the page is opened (chainLoad in shared/app.js), so the
   other pages do not carry them. The code adds V.chain, which app.js's router draws for the address chain/.

   The live figures come from NEAR Hub's live feed, a small service on NEAR Hub's server that reads them without pause
   and keeps the last minutes of them, so the page opens full; it is the only reader however many people watch. The
   site's own server passes /api/chain/ to it. The page asks it once for everything, then holds one stream open for
   each new figure, and lets the stream go while the tab is hidden, paused or left alone:
   - GET /api/chain/now: everything the page shows, with the last minutes of history (each minute's ten biggest swaps
     among them), and `seq`, the number of the last event it holds.
   - GET /api/chain/live?after=<seq>: Server-Sent Events after that number, then each new one as it happens (b blocks,
     t trades, k the 24-hour summary, s swaps, g signature requests, v views, x exchanges, p a ping every 15 s), or
     `reset` when the feed no longer holds what came after it; the page then asks for everything again.
   - GET /api/chain/klines?r=1d|7d|30d|1y: the chart's candles for one range.
   What the feed reads:
   - FastNear: every new block's totals (every 2 s while someone watches); the transfers of the Intents pool every
     10 s (paired into swaps); the Chain Signatures contract's transactions every 10 s; the tokens the Intents contract
     holds every 2 min; and the chain's own views through its RPC, every 2 to 30 min: the epoch, the validators,
     NEAR's wallets, the ETF's pool, liquid staking, stablecoin supplies, wrapped NEAR, veNEAR, votes, the signers.
   - Binance: NEAR's price (NEAR/USDT), streamed with every trade, and the candles and volume of its chart.
   - Nine exchanges: the 24-hour figures of their NEAR spot markets, once a minute.
   - 1Click: the token list, for the swaps' names and the pool's prices.
   ============================================================================================ */
const CHN={HUE:'#00ec97',PPS:10,GAS:1000,ETF:'bitwise_2.poolv1.near',
  RANGES:[{k:'1d',t:'24H',name:'24 hours',g:300,span:864e5},{k:'7d',t:'7D',name:'7 days',g:3600,span:6048e5},{k:'30d',t:'30D',name:'30 days',g:21600,span:2592e6},{k:'1y',t:'1Y',name:'a year',g:86400,span:31536e6}]};
/* NEAR Hub's live feed. The server that serves the site passes /api/chain/ to it. Opened on this machine
   (localhost), the page reads a feed given as ?api=http://localhost:8960/api/chain, or else NEAR Hub's own, which
   answers pages on this machine. */
const CHN_API=(()=>{if(location.protocol!=='file:'&&!/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname))return'/api/chain';
  const q=new URLSearchParams(location.search).get('api');
  return q&&/^http:\/\/(localhost|127\.0\.0\.1)(:\d{1,5})?\/[\w\/-]*$/.test(q)?q.replace(/\/$/,''):'https://nearhub.tech/api/chain'})();
/* A call that has not answered in twelve seconds is given up, so a stuck one cannot hold up the calls after it */
const chnWait=()=>AbortSignal.timeout?AbortSignal.timeout(12000):undefined;
const chnGet=u=>fetch(u,{cache:'no-store',signal:chnWait()}).then(r=>r.ok?r.json():Promise.reject(r.status));
const chnAge=ms=>{const s=Math.max(0,Math.round(ms/1000));return s<60?`${s} s`:s<3600?`${Math.floor(s/60)} min`:`${Math.floor(s/3600)} h`};
const chnUsd=v=>v==null||!isFinite(v)?'–':v<1e5?'$'+fmt.int(Math.round(v)):fmt.usd(v,1);
const chnAmt=v=>v==null||!isFinite(v)?'–':v>=1e6?fmt.compact(v,2):v>=1e3?fmt.int(Math.round(v)):v>=1?String(+v.toFixed(2)):v>0?String(+v.toPrecision(3)):'0';
const chnPx=v=>v==null||!isFinite(v)?'–':'$'+v.toFixed(v<1?5:v<10?4:v<100?3:2);
const chnPct=(v,d)=>{if(v==null||!isFinite(v))return'–';const a=Math.abs(v)*100;return`${v>=0?'+':'−'}${a.toFixed(d!=null?d:a>=100?0:a>=10?1:2)}%`};
const CHN_TRI='<svg width="9" height="9" viewBox="0 0 10 10" aria-hidden="true"><path d="M5 1.5 9 8.5H1Z" fill="currentColor"/></svg>';
const chnPool=a=>String(a||'').replace(/\.(poolv1|pool)\.near$|\.near$/,'');

/* A token as a round mark: its symbol on its own colour. The chain it lives on is named beside it. */
const CHN_TK={BTC:'#f7931a',WBTC:'#f09242',ETH:'#627eea',WETH:'#627eea',USDC:'#2775ca',USDT:'#26a17b',SOL:'#8c5cf5',NEAR:'#00b386',WNEAR:'#00b386',ZEC:'#e0a41c',XRP:'#3d4852',DOGE:'#b59a2e',TRX:'#d9283a',BNB:'#d9a514',DAI:'#e8a71d',LTC:'#5f6f8f',ADA:'#2a5ad1',SUI:'#4a9df0',TON:'#1f8fd6',XLM:'#5b6b7f',SHIB:'#e2632a',AVAX:'#e84142',POL:'#7b3fe4',BCH:'#4cc947'};
const chnTk=a=>{const s=String(a.sym||'?').toUpperCase(),c=CHN_TK[s]||`hsl(${[...s].reduce((h,ch)=>(h*31+ch.charCodeAt(0))%360,7)} 40% 44%)`;
  return`<span class="chn-tk" style="--tk:${c}" aria-hidden="true"><span>${esc(s.length>4?s.slice(0,3):s)}</span></span>`};

/* A note that follows the pointer inside its box, made like the site's chart notes (its ECharts tooltips): 20 px to the
   right of and below the pointer, or to its left, or above it, where the box has no room; kept inside the box, gliding
   as the pointer moves. It goes first in its box, so the card's rule for its last parts (the line at its foot and the
   part above it) still finds them. */
const chnTipIn=box=>{const el=document.createElement('div');el.className='chn-ctip';el.setAttribute('aria-hidden','true');box.prepend(el);
  return{show(e,html){el.innerHTML=html;const c=box.getBoundingClientRect(),w=el.offsetWidth,h=el.offsetHeight,cw=box.clientWidth,ch=box.clientHeight,px=e.clientX-c.left,py=e.clientY-c.top;
      let x=px+20+w+2>cw?px-w-20:px+20,y=py+20+h>ch?py-h-20:py+20;x=Math.round(Math.max(0,Math.min(x,cw-w)));y=Math.round(Math.max(0,Math.min(y,ch-h)));
      const first=!el.classList.contains('on');if(first)el.style.transition='none';el.style.transform=`translate3d(${x}px,${y}px,0)`;if(first){void el.offsetWidth;el.style.transition='';el.classList.add('on')}},
    hide(){el.classList.remove('on')}}};

/* NEAR's spot markets on the exchanges the live feed reads, from each one's public 24-hour figures: `b`
   is the NEAR traded, `q` what was paid for it in the market's quote currency. The tile names these until the
   feed's own list arrives. Markets priced in CHN_USD count what was paid; the rest count their NEAR at its average
   dollar price in those. */
const CHN_CXN=[['binance','Binance'],['coinbase','Coinbase'],['gate','Gate'],['okx','OKX'],['upbit','Upbit'],['kraken','Kraken'],['bitget','Bitget'],['bithumb','Bithumb'],['cryptocom','Crypto.com']];   // the tile's first rows, until the feed's own list arrives
const CHN_USD=new Set(['USD','USDT','USDC','FDUSD']);

V.chain=function(){
  tmSubject=null;main.style.setProperty('--hue',CHN.HUE);
  const $i=id=>document.getElementById(id),D=LC.daily,VD=LC.validatorsDaily,calm=LCC.reduce(),t0=Date.now();
  let alive=true,EPOCH=43200,INFL=.025,NSH=10;
  /* What NEAR's revenue wallets receive in an epoch: the warehouse's last 30 settled days, spread over an epoch's length */
  const REV=DN&&DN.revenue_inflow_30d_near?DN.revenue_inflow_30d_near/30*.3:null;
  /* History from the warehouse, for the market's row: the highest daily close, and the close a year before today */
  let ath=0,athD=null;D.price.forEach((p,i)=>{if(p!=null&&p>ath){ath=p;athD=D.d[i]}});
  const yDay=new Date(Date.now()-365*864e5).toISOString().slice(0,10);let yAgo=null;for(let i=D.d.length-1;i>=0;i--)if(D.d[i]<=yDay&&D.price[i]!=null){yAgo=D.price[i];break}
  const athLab=new Date(athD+'T00:00:00Z').toLocaleDateString('en-GB',{month:'short',year:'numeric',timeZone:'UTC'});
  /* What a live figure is set beside: the warehouse's 30-day average, or its reading 30 days before its newest day */
  const tps30=LC.chain30&&LC.chain30.txns?LC.chain30.txns/30/86400:null;
  let stkI=VD.staked.length-31;while(stkI>0&&VD.staked[stkI]==null)stkI--;const stk30=stkI>=0?VD.staked[stkI]:null,stk30d=stkI>=0?VD.d[stkI]:null;
  /* A card's parts: its lead figures, its live rows, and under a line the warehouse's latest for that section */
  const GO='<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
  const kpi=(id,label,cls='',ctx='')=>`<div class="chn-kpi${cls?' '+cls:''}"><b id="chn-${id}">–</b><span>${label}</span>${ctx?`<small>${ctx}</small>`:''}</div>`;
  const row=(id,label)=>`<div><dt>${label}</dt><dd id="chn-${id}">–</dd></div>`;
  const bar=(id,label)=>`<div class="chn-br"><dt>${label}</dt><dd id="chn-${id}">–</dd><i class="chn-pg" aria-hidden="true"><b id="chn-${id}-b"></b></i></div>`;
  const fk=(sid,i)=>{const k=subj(sid).kp[i];return k?`<span>${k[0]} <b>${k[1]}</b></span>`:''};
  const fv=sid=>`<span>${subj(sid).lab} <b>${subj(sid).val}</b></span>`;
  const sec=(key,name,links,body,foot)=>`<section class="chn-sec" data-s="${key}" style="--sh:${subj(links[0]).hue}" aria-label="${name}"><div class="chn-sh"><h2><i aria-hidden="true"></i>${name}</h2><span class="chn-go">${links.map(id=>`<a href="#s-${id}" aria-label="Open ${subj(id).name}">${subj(id).short}${GO}</a>`).join('')}</span></div>${body}${foot?`<p class="chn-ft"><i aria-hidden="true"></i>${foot}</p>`:''}</section>`;
  const PAUSE='<svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><rect x="2" y="1.5" width="3" height="9" rx="1" fill="currentColor"/><rect x="7" y="1.5" width="3" height="9" rx="1" fill="currentColor"/></svg>',PLAY='<svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M3 1.6v8.8L10.4 6Z" fill="currentColor"/></svg>';
  main.innerHTML=`<section class="night s-night chn"><div class="wrap chn-in">
   <div class="chn-hero">
    <div class="chn-lead"><h1>The chain, live</h1><p>NEAR's latest figures, section by section, read from the chain and the market as they happen. NEAR Hub keeps the last few minutes, so the page opens with them.</p>
     <div class="chn-quote"><div class="chn-pair"><img src="${SITE_ROOT}shared/logos/near.png" alt="" width="22" height="22"><b>NEAR</b><span id="chn-px-m"></span></div>
      <div class="chn-price off" id="chn-px" role="img" aria-label="NEAR price"></div>
      <div class="chn-chg" id="chn-chg"></div>
      <div class="chn-range"><span class="chn-r-end"><small>24-hour low</small><b id="chn-lo">–</b></span><span class="chn-rng" id="chn-rng" aria-hidden="true"><i></i><u></u><b></b></span><span class="chn-r-end hi"><small>24-hour high</small><b id="chn-hi">–</b></span></div>
      <dl class="chn-mkt"><div><dt>Market cap</dt><dd id="chn-mc">–</dd></div><div><dt>Over a year</dt><dd id="chn-yr">–</dd></div><div><dt>From the ${athLab} high</dt><dd id="chn-ath">–</dd></div></dl></div></div>
    <div class="chn-side">
     <div class="chn-state" id="chn-st" data-st="wait"><i aria-hidden="true"></i><b id="chn-st-b">Connecting</b><span class="chn-st-age" id="chn-st-s"></span><button class="chn-pause" id="chn-pause" type="button" aria-pressed="false" aria-label="Pause everything that moves" title="Pause">${PAUSE}</button>${VZ.sources(['live_fastnear','live_binance','live_1click'])}</div>
     <figure class="chn-card chn-chart"><div class="chn-ctop"><div class="chn-read" id="chn-read"></div><div class="chn-seg" role="tablist" aria-label="Chart range">${CHN.RANGES.map((r,i)=>`<button type="button" role="tab" aria-selected="${i===0}" tabindex="${i===0?0:-1}" data-r="${r.k}">${r.t}</button>`).join('')}</div></div><div class="chn-plot" id="chn-plot"></div></figure></div></div>
   <section class="chn-cx" id="chn-cx" aria-labelledby="chn-cx-t">
    <div class="chn-cx-fig"><h2 id="chn-cx-t">Traded on exchanges, last 24 hours</h2><b class="chn-cx-v" id="chn-cx-v">–</b>
     <p class="chn-cx-n" id="chn-cx-n">NEAR's spot markets at ${CHN_CXN.length} exchanges</p><p class="chn-cx-s"><i aria-hidden="true"></i><span id="chn-cx-s">Reading the exchanges</span><span id="chn-cx-age"></span></p></div>
    <ol class="chn-cx-l" id="chn-cx-l" aria-label="By exchange, the largest first"></ol></section>
   <div class="chn-gh"><h2>Section by section</h2><p class="chn-leg"><span class="chn-l"><i aria-hidden="true"></i>Live, as you watch</span><span class="chn-w"><i aria-hidden="true"></i>Under the line, the warehouse's latest, through ${dm(LC.asOf)}</span></p></div>
   <div class="chn-secs">
    ${sec('net','Network',['usage','builders'],`<div class="chn-kpis k3">${kpi('tps','Transactions a second','big',tps30?`30-day average ${tps30.toFixed(1)}`:'')}${kpi('bt','Block time','','built for 0.6 s')}${kpi('fin','Final in about','','two blocks')}</div>
      <div class="chn-cv chn-pulse" id="chn-pulse"><canvas aria-hidden="true"></canvas></div><p class="chn-cap" id="chn-cap">Waiting for the first block.</p>
      <dl class="chn-rows">${row('use','Capacity in use')}${row('miss','Chunks missed, last minute')}${bar('ep','Epoch')}${row('pv','Protocol version')}${row('gp','Gas price, a Tgas')}</dl>`,
      `${fk('usage',0)}${fv('usage')}${fk('usage',1)}`)}
    ${sec('int','NEAR Intents',['intents'],`<div class="chn-kpis k3">${kpi('ipm','Swapped, last full minute','big')}${kpi('swn','Swaps, last full minute')}${kpi('pool','Held in NEAR Intents')}</div>
      <div class="chn-mins"><div class="chn-mb" id="chn-mb" role="button" tabindex="0" aria-haspopup="dialog" aria-label="Dollars swapped a minute. Open the last full minute's biggest swaps">${'<b class="pad"><i></i></b>'.repeat(10)}</div><p><span id="chn-mb-l">Dollars swapped a minute</span><span>now</span></p></div>
      <ol class="chn-led" id="chn-led" role="log" aria-live="off" aria-label="Latest swaps of $5 or more, filled from its pool"><li class="chn-empty">Waiting for the next swap.</li></ol>`,
      `${fk('intents',0)}${fk('intents',1)}${fk('intents',2)}`)}
    ${sec('stk','Staking and security',['security'],`<div class="chn-kpis k3">${kpi('sk-s','NEAR staked','big')}${kpi('sk-h','Of the supply','',stk30!=null?`${fmt.pct(stk30,1)} on ${dm(stk30d)}`:'')}${kpi('sk-y','Staking pays, a year','',"before the pool's fee")}</div>
      <div class="chn-sb" id="chn-sb" aria-hidden="true"></div><p class="chn-who"><i aria-hidden="true"></i><span>Newest block by</span><b id="chn-who">–</b><span class="chn-third">the line marks a third of the stake</span></p>
      <dl class="chn-rows">${row('sk-p','Pools seated')}${row('sk-3','Pools holding a third of the stake')}${row('lst','In liquid staking tokens')}${row('sk-k','Left out last epoch')}</dl>`,
      `${fk('security',1)}`)}
    ${sec('sup','Supply and revenue',['supply','revenue'],`<div class="chn-supt"><div class="chn-kpi big"><b class="chn-fig" id="chn-su-f">–</b><span>Total supply, after the newest block</span></div><dl class="chn-rows chn-mini">${row('inf','Issuance, a year')}<div><dt id="chn-cut-l">Voted, not yet in force</dt><dd id="chn-cut">1.6%</dd></div>${row('mint','Next mint in')}</dl></div>
      <div class="chn-bars"><div><span>Created when this epoch began</span><b id="chn-v-m">–</b><i class="mint" id="chn-b-m"></i></div><div><span>Received by NEAR's wallets in a usual epoch</span><b id="chn-v-r">–</b><i class="rev" id="chn-b-r"></i></div><div><span>Burned this epoch so far</span><b id="chn-v-b">–</b><i class="burn" id="chn-b-b"></i></div></div>
      <dl class="chn-rows chn-c2">${row('wl-r',"NEAR's three revenue wallets")}${row('wl-u','Dollars held beside it')}${row('wl-t','treasury.near')}${row('tre','treasury.near is paid, an epoch')}</dl>`,
      `${fk('revenue',0)}${fk('revenue',1)}${fk('supply',1)}`)}
    ${sec('cap','DeFi and stablecoins',['capital'],`<div class="chn-kpis k2">${kpi('usdc','USDC on NEAR','big')}${kpi('usdt','USDT in circulation')}</div>
      <div class="chn-split" aria-hidden="true"><i id="chn-ws-a"></i><i id="chn-ws-b"></i></div>
      <dl class="chn-rows">${row('wn','Wrapped NEAR')}${row('wi','Of it, inside NEAR Intents')}</dl>`,
      `${fv('capital')}${fk('capital',0)}`)}
    ${sec('sig','Chain Signatures',['builders'],`<div class="chn-kpis k1">${kpi('sg-r','Signatures asked a minute','big')}</div>
      <div class="chn-cv chn-dots" id="chn-dots"><canvas aria-hidden="true"></canvas></div><p class="chn-cap"><span>Each mark a request, the last three minutes</span></p>
      <dl class="chn-rows">${row('sg-n','Nodes that sign together')}${row('sg-k','Needed for a signature')}${row('sg-t','Transactions since launch')}</dl>`,
      `${fk('builders',1)}`)}
    ${sec('gov','Governance',['governance'],`<div class="chn-kpis k2">${kpi('ve','veNEAR','big')}${kpi('va','Accounts holding it')}</div>
      <div class="chn-vote"><span id="chn-vote-s">Latest decision</span><b id="chn-vote-t">–</b><i class="chn-vb" aria-hidden="true"><i class="y" id="chn-vote-y"></i><i class="n" id="chn-vote-n"></i></i><small id="chn-vote-d"></small></div>
      <dl class="chn-rows">${row('vo','Votes open now')}</dl>`,
      `${fk('governance',0)}${fv('governance')}`)}
    ${sec('etf','Bitwise NEAR ETF',['etf'],`<div class="chn-kpis k1">${kpi('sk-e','NEAR staked in its pool','big')}</div>
      <dl class="chn-rows">${row('etf-h','Of the supply')}${bar('sk-b','Its blocks this epoch')}</dl>`,
      `${fk('etf',0)}${fk('etf',1)}`)}
   </div></div></section>`;

  /* ---- What is known now ---- */
  const S={blocks:[],byH:new Map(),signs:[],epoch:{},paused:false,idle:false,skew:0,lastAt:0,st:'wait',queue:[],seen:0,total:null,etf:null,act:Date.now()};
  const stopped=()=>document.hidden||S.paused||S.idle||!alive;
  /* A figure is written only when it changes; a slow one lights for a moment when it does */
  const setV=(id,txt,quiet)=>{const el=$i('chn-'+id);if(!el||el.textContent===txt)return;const first=el.textContent==='–';el.textContent=txt;if(first||quiet||calm)return;el.classList.add('tick');clearTimeout(el._k);el._k=setTimeout(()=>el.classList.remove('tick'),900)};
  const setW=(id,pct)=>{const el=$i('chn-'+id+'-b');if(el)el.style.width=`${Math.max(0,Math.min(100,pct)).toFixed(1)}%`};
  const state=(st,txt,sub)=>{S.st=st;const el=$i('chn-st');if(!el)return;el.dataset.st=st;$i('chn-st-b').textContent=txt;$i('chn-st-s').textContent=sub||''};
  const newest=()=>S.blocks[S.blocks.length-1];
  const span=s=>s>=3600?`${Math.floor(s/3600)} h ${Math.round(s%3600/60)} min`:`${Math.max(1,Math.round(s/60))} min`;

  /* ---- Two live strips drawn on canvas: blocks (a bar a block, as tall as its receipts, drifting left at one speed,
     in the card's colour and fading as it ages: the newest full, the oldest at a third; a block with a missed chunk in
     the warning colour, the one pointed at a shade deeper, or lighter at night) and signature requests (a mark each, at
     its own time over the last three minutes). Now is a dot at each strip's right edge, on its line, in the strip's
     colour: while the page is live it sends out a ring every 2 s, like the page's state light (none when motion is
     reduced); while the page is paused or left alone it is grey. ---- */
  const CV=[...main.querySelectorAll('.chn-cv')].map(el=>({el,cv:el.querySelector('canvas'),W:0,H:0,ctx:null})),PU=CV[0],DO=CV[1],NOW=11;let col={},hover=null,raf=0,lastDraw=0;
  const paint=()=>{const cs=getComputedStyle(PU.el),v=n=>cs.getPropertyValue(n).trim();col={bar:v('--sh')||'#7f62e0',hot:v('--chn-bar-hot')||v('--sh')||'#7f62e0',line:v('--night-line'),mute:v('--night-mute'),down:v('--down'),sig:v('--c-sig')}};
  const size=()=>CV.forEach(c=>{const dpr=Math.min(2,devicePixelRatio||1);c.W=c.el.clientWidth;c.H=c.el.clientHeight;c.cv.width=Math.round(c.W*dpr);c.cv.height=Math.round(c.H*dpr);c.ctx=c.cv.getContext('2d');c.ctx.setTransform(dpr,0,0,dpr,0,0)});
  const clock=()=>(S.paused||S.idle?S.frozen:Date.now())-S.skew,bx=(t,now)=>PU.W-NOW-(now-t)/1000*CHN.PPS;
  const nowDot=(ctx,W,mid,c)=>{const x=W-NOW,y=mid+.5,live=!stopped();ctx.fillStyle=live?c:col.mute;
    if(live&&!calm){const q=Math.min(1,performance.now()%2000/1600);ctx.globalAlpha=.5*(1-q);ctx.beginPath();ctx.arc(x,y,3*(1+2.4*(1-(1-q)**3)),0,6.283);ctx.fill()}
    ctx.globalAlpha=1;ctx.beginPath();ctx.arc(x,y,3,0,6.283);ctx.fill()};
  const drawPulse=()=>{const {ctx,W,H}=PU;if(!ctx)return;const now=clock(),mid=H/2;ctx.clearRect(0,0,W,H);ctx.fillStyle=col.line;ctx.fillRect(0,mid,W,1);
    for(let k=S.blocks.length-1;k>=0;k--){const b=S.blocks[k],x=bx(b.t,now);if(x<-4)break;if(x>W)continue;const hot=hover===b,h=Math.min(H-2,3+H/30*3.1*Math.sqrt(b.rc||0));
      ctx.fillStyle=b.missed>0?col.down:hot?col.hot:col.bar;ctx.globalAlpha=b.missed>0||hot?1:.34+.66*Math.min(1,Math.max(0,x/W))**1.15;ctx.beginPath();ctx.roundRect(x-1.6,mid-h/2,3.2,h,1.6);ctx.fill()}
    nowDot(ctx,W,mid,col.bar)};
  const SIGWIN=180000;
  const drawDots=()=>{if(!DO)return;const {ctx,W,H}=DO;if(!ctx)return;const now=clock(),mid=H/2;ctx.clearRect(0,0,W,H);ctx.fillStyle=col.line;ctx.fillRect(0,mid,W,1);ctx.fillStyle=col.sig;
    for(let k=S.signs.length-1;k>=0;k--){const s=S.signs[k],x=W-NOW-(now-s.t)/SIGWIN*(W-NOW-4);if(x<3)break;if(x>W)continue;ctx.globalAlpha=.9;ctx.beginPath();ctx.arc(x,mid+s.j,2.6,0,6.283);ctx.fill()}
    nowDot(ctx,W,mid,col.sig)};
  const draw=()=>{drawPulse();drawDots()};
  const frame=t=>{raf=requestAnimationFrame(frame);if(document.hidden||(calm&&t-lastDraw<5000)||(!calm&&t-lastDraw<33))return;lastDraw=t;draw()};
  const pick=e=>{const x=e.clientX-PU.el.getBoundingClientRect().left,now=clock();let best=null,bd=6;for(let k=S.blocks.length-1;k>=0;k--){const b=S.blocks[k],px=bx(b.t,now),d=Math.abs(px-x);if(d<bd){bd=d;best=b}if(px<x-8)break}
    hover=best;if(!best){VZ.hideTip();return}
    VZ.showTip(e,`<b>${esc(chnPool(best.by))}</b> made this block ${chnAge(Date.now()-S.skew-best.t)} ago<br>${best.tx} ${best.tx===1?'transaction':'transactions'}, ${best.rc} receipts<br>${(best.gas/(CHN.GAS*(best.chunks||10))*100).toFixed(2)}% of capacity${best.missed>0?`<br>${best.missed} of its chunks missed`:''}`);if(stopped()||calm)draw()};
  PU.el.addEventListener('pointermove',pick);PU.el.addEventListener('pointerleave',()=>{hover=null;VZ.hideTip();if(stopped()||calm)draw()});

  /* ---- NEAR Intents: dollars a minute as bars, each with its figure, and the latest swaps, one a row. The two swap
     figures above the bars are the last full minute's, the bar that is lit; a minute after it is still filling. A
     minute not read in full (the page was paused, or the feed did not answer, for longer than its pages reach back)
     is a gap in `holes`: it gets no bar and no figure, and the minutes before it keep theirs. ---- */
  const led=$i('chn-led'),mb=$i('chn-mb'),mins=new Map(),holes=new Set(),NMB=10,NBIG=10;let rows=0,held=false,lastIn=0,minFirst=null,mbKs=[],mbDone=-Infinity,mbFull=-Infinity;
  /* Each minute keeps its ten biggest swaps, largest first, for its dialog (below). `seen` says they are its biggest: the
     feed sent them with the minute, or the minute began after the page opened, so each of its swaps came by the stream. */
  const keepBig=(m,s)=>{m.big.push(s);m.big.sort((x,y)=>y.usd-x.usd);if(m.big.length>NBIG)m.big.length=NBIG};
  const addMin=s=>{const k=Math.floor(s.t/60000);if(minFirst==null||k<minFirst)return;const m=mins.get(k)||{usd:0,n:0,top:0,big:[],seen:true};m.usd+=s.usd;m.n++;m.top=Math.max(m.top,s.usd);keepBig(m,s);mins.set(k,m)};
  const hm=k=>new Date(k*60000).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'}),usdS=v=>v<999.5?'$'+Math.round(v):fmt.usd(v,1);
  /* a bar's figure sits on top of it: level while the figures fit side by side, turned up the bar when they would touch */
  const fitMb=()=>{mb.classList.remove('turn');const sp=[...mb.querySelectorAll('span')],slot=mb.firstElementChild?mb.firstElementChild.offsetWidth:0;if(!sp.length||!slot)return;
    const w=d3.max(sp,s=>s.offsetWidth),turn=w>slot;mb.classList.toggle('turn',turn);mb.style.setProperty('--lab',`${Math.ceil(turn?w:sp[0].offsetHeight)+6}px`)};
  /* Pointing at a bar, or anywhere in its column, tells its minute in a note made like the site's chart notes (its
     ECharts tooltips): the same colours, head and rows, the column shaded, the note kept inside the card, 20 px to
     the right of and below the pointer, or to its left, or above it, where there is no room, gliding as the pointer
     moves, gone on a scroll. It keeps one width and the same five lines for every bar, so it does not jump about; the
     last says that a click opens the minute's swaps (below). A touch screen has no note: a tap opens them at once. */
  const mtip=chnTipIn(mb.closest('.chn-sec'));
  /* a swap's two marks, what was paid for what and between which chains, and its dollars, with `tail` under them: the
     list of latest swaps and a minute's dialog show them alike */
  const swBody=(s,tail='')=>`<span class="chn-two">${chnTk(s.a)}${chnTk(s.b)}</span><span class="chn-am"><b>${chnAmt(s.a.amt)} ${esc(s.a.sym)} <i aria-hidden="true">→</i><span class="sx-vh"> for </span> ${chnAmt(s.b.amt)} ${esc(s.b.sym)}</b><small>${esc([s.a.chainName,s.b.chainName].filter(Boolean).join(' to '))}</small></span><span class="chn-usd">${chnUsd(s.usd)}${tail}</span>`;
  const hms=t=>new Date(t).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit',second:'2-digit'});
  let tipEv=null;
  const tipHide=()=>{tipEv=null;mtip.hide();[...mb.children].forEach(c=>c.classList.remove('hov'))};
  /* the bar under the pointer: its place among the bars and its minute, or nothing over an empty place */
  const mbAt=e=>{const n=mb.children.length,r=mb.getBoundingClientRect();if(!n||!r.width)return null;const i=Math.max(0,Math.min(n-1,Math.floor((e.clientX-r.left)/r.width*n))),k=mbKs[i-(n-mbKs.length)];return k==null?null:{i,k}};
  const mbTip=e=>{const at=mbAt(e);if(!at){tipHide();return}const {i,k}=at;[...mb.children].forEach((c,j)=>c.classList.toggle('hov',j===i));
    const m=mins.get(k)||{usd:0,n:0,top:0},gap=holes.has(k),v=x=>gap||(k>mbDone&&!m.n)?'–':x,st=gap?', not read in full':k===mbFull?', last full minute':k>mbDone?', still filling':'';
    const row=(dot,name,val)=>`<div class="lcc-tip-row"><i${dot?'':' class="nil"'}></i><span>${name}</span><b>${val}</b></div>`;
    mtip.show(e,`<div class="lcc-tip-head">${hm(k)} to ${hm(k+1)}${st}</div>${row(1,'Swapped',v(chnUsd(m.usd)))}${row(0,'Swaps',v(fmt.int(m.n)))}${row(0,'Largest swap',v(m.n?chnUsd(m.top):'–'))}<p class="chn-hint">Click for its biggest swaps</p>`);
    tipEv={clientX:e.clientX,clientY:e.clientY}};
  mb.addEventListener('pointermove',e=>{if(e.pointerType!=='touch')mbTip(e)});
  mb.addEventListener('pointerleave',tipHide);addEventListener('scroll',tipHide,{passive:true});
  /* A click on a bar opens its minute in a dialog made like the site's share sheet, a native <dialog> over the dimmed
     page that Esc or a click outside it closes: the minute's dollars, swaps and largest swap, then its ten biggest
     swaps, largest first, in the rows of the list of latest swaps, each with its time under its dollars and a link to
     its transaction (every swap, when there were ten or fewer). A minute whose swaps did not all reach the page gives
     its totals alone. The arrows beside its title, or the keyboard's, step to the minute before or after, among the
     bars; the minute still filling takes each new swap as it comes. The bars take the keyboard too: Enter opens the
     last full minute. The dialog sits in the Intents card, so it has the card's colours. */
  const I_PREV=svg('<path d="m14.5 6-6 6 6 6"/>',18),I_NEXT=svg('<path d="m9.5 6 6 6-6 6"/>',18),I_SHUT=svg('<path d="M6 6l12 12M18 6 6 18"/>',18);
  const dlg=document.createElement('dialog');dlg.className='chn-dlg';dlg.setAttribute('aria-labelledby','chn-dlg-t');
  dlg.innerHTML=`<div class="chn-dh"><div class="chn-dt"><b id="chn-dlg-t" aria-live="polite"></b><small id="chn-dlg-s"></small></div><div class="chn-dnav">`
    +`<button type="button" data-go="-1" aria-label="The minute before" title="The minute before (←)">${I_PREV}</button><button type="button" data-go="1" aria-label="The minute after" title="The minute after (→)">${I_NEXT}</button>`
    +`<button type="button" class="chn-dx" data-go="0" aria-label="Close" autofocus>${I_SHUT}</button></div></div><div class="chn-db" id="chn-dlg-b"></div>`;
  mb.closest('.chn-sec').prepend(dlg);
  let dlgK=null,dlgSig='',downOn=null;
  const kpiD=(val,label,cls='')=>`<div class="chn-kpi${cls?' '+cls:''}"><b>${val}</b><span>${label}</span></div>`;
  const dlgDraw=force=>{const k=dlgK;if(k==null)return;const prev=mbKs.filter(x=>x<k).pop(),next=mbKs.find(x=>x>k);
    dlg.querySelector('[data-go="-1"]').setAttribute('aria-disabled',prev==null);dlg.querySelector('[data-go="1"]').setAttribute('aria-disabled',next==null);
    /* a minute that has left the bars keeps what it showed */
    if(!force&&!mbKs.includes(k))return;
    const m=mins.get(k)||{usd:0,n:0,top:0,big:[],seen:false},gap=holes.has(k),filling=!gap&&k>mbDone,ago=mbKs[mbKs.length-1]-k-1;
    const sig=[k,m.n,m.usd,gap,filling,k===mbFull,m.seen,ago].join('|');if(!force&&sig===dlgSig)return;dlgSig=sig;
    $i('chn-dlg-t').innerHTML=`<i aria-hidden="true"></i>Swaps from ${hm(k)} to ${hm(k+1)}`;
    $i('chn-dlg-s').textContent=`NEAR Intents, ${gap?'a minute not read in full':k===mbFull?'the last full minute':filling?'the minute still filling':`ended ${ago} ${ago===1?'minute':'minutes'} ago`}`;
    const v=x=>gap||(filling&&!m.n)?'–':x,big=!gap&&m.seen&&m.big&&m.big.length?m.big:null;
    const head=big?(m.n>big.length?`The ${big.length===10?'ten':big.length} biggest of ${fmt.int(m.n)}`:big.length>1?`All ${big.length}, the biggest first`:'The one swap')+(filling?', so far':''):'';
    const note=gap?'Part of this minute was not read, so its swaps are not listed.':!m.n?(filling?'No swaps yet in this minute.':'No swaps in this minute.'):'Only this minute’s totals and its largest swap reached the page, not each swap.';
    /* a row that has the focus keeps it when the list is drawn again */
    const ae=document.activeElement,fi=ae&&ae.closest&&ae.closest('.chn-dl')?[...dlg.querySelectorAll('.chn-dl a')].indexOf(ae):-1;
    $i('chn-dlg-b').innerHTML=`<div class="chn-kpis k3">${kpiD(v(chnUsd(m.usd)),'Swapped','big')}${kpiD(v(fmt.int(m.n)),'Swaps')}${kpiD(v(m.n?chnUsd(m.top):'–'),'Largest swap')}</div>`
      +(big?`<p class="chn-dsub">${head}</p><ol class="chn-dl">${big.map(s=>`<li><a class="chn-sw" href="https://nearblocks.io/txns/${encodeURIComponent(s.tx)}" target="_blank" rel="noopener">${swBody(s,`<small>${hms(s.t)}</small>`)}</a></li>`).join('')}</ol>`:`<p class="chn-dnote">${note}</p>`);
    if(fi>=0){const a=dlg.querySelectorAll('.chn-dl a')[fi];if(a)a.focus({preventScroll:true})}};
  const openMin=k=>{if(k==null)return;tipHide();dlgK=k;dlgDraw(true);if(!dlg.open){dlg.showModal();$i('chn-dlg-b').scrollTop=0}};
  const goMin=d=>{if(dlgK==null)return;const k=d<0?mbKs.filter(x=>x<dlgK).pop():mbKs.find(x=>x>dlgK);if(k!=null){dlgK=k;dlgDraw(true)}};
  const newestFull=()=>mbFull>-Infinity?mbFull:mbKs[mbKs.length-1];
  /* a click with no pointer behind it (detail 0: the keyboard or a screen reader) opens the last full minute */
  mb.addEventListener('click',e=>{if(!e.detail){openMin(newestFull());return}const at=mbAt(e);if(at)openMin(at.k)});
  mb.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openMin(newestFull())}});
  dlg.addEventListener('pointerdown',e=>{downOn=e.target});
  dlg.addEventListener('click',e=>{if(e.target===dlg){if(downOn===dlg)dlg.close();return}const b=e.target.closest('button[data-go]');if(!b)return;const d=+b.dataset.go;if(d)goMin(d);else dlg.close()});
  dlg.addEventListener('close',()=>{dlgK=null;dlgSig=''});
  const dlgKey=e=>{if(dlg.open&&(e.key==='ArrowLeft'||e.key==='ArrowRight')){e.preventDefault();goMin(e.key==='ArrowLeft'?-1:1)}};
  document.addEventListener('keydown',dlgKey);cleanup.push(()=>{document.removeEventListener('keydown',dlgKey);if(dlg.open)dlg.close()});
  const minutes=()=>{if(minFirst==null)return;const cur=Math.floor(clock()/60000),from=Math.max(minFirst,cur-NMB+1),ks=[];for(let k=from;k<=cur;k++)ks.push(k);
    for(const k of mins.keys())if(k<cur-NMB)mins.delete(k);for(const k of holes)if(k<cur-NMB)holes.delete(k);
    /* the last minute read to its end (a transfer from after it has been read), and the newest of those read in full */
    const done=S.swapEnd?Math.floor(S.swapEnd/60000)-1:-Infinity;let full=-Infinity;for(let k=Math.min(done,cur);k>=from;k--)if(!holes.has(k)){full=k;break}
    const mx=d3.max(ks,k=>holes.has(k)?0:(mins.get(k)||{}).usd||0)||1;mbKs=ks;mbDone=done;mbFull=full;
    mb.innerHTML='<b class="pad"><i></i></b>'.repeat(Math.max(0,NMB-ks.length))+ks.map(k=>{const m=mins.get(k)||{usd:0},gap=holes.has(k),cl=gap?'gap':[k===full?'full':k>done?'now':'',m.usd?'':'zero'].filter(Boolean).join(' ');
      return`<b class="${cl}" style="--f:${gap?0:(m.usd/mx).toFixed(4)}"><i></i>${!gap&&(m.usd||k<=done)?`<span>${usdS(m.usd)}</span>`:''}</b>`}).join('');
    fitMb();$i('chn-mb-l').textContent=`Dollars swapped a minute, since ${hm(ks[0])}`;
    const m=full>-Infinity?mins.get(full)||{usd:0,n:0}:null;setV('ipm',m?chnUsd(m.usd):'–',!m);setV('swn',m?fmt.int(m.n):'–',!m);
    /* a note or a dialog that is open follows the new bars */
    if(tipEv)mbTip(tipEv);if(dlg.open)dlgDraw()};
  const swRow=(s,anim)=>`<li><a class="chn-sw${anim?' in':''}" href="https://nearblocks.io/txns/${encodeURIComponent(s.tx)}" target="_blank" rel="noopener">${swBody(s)}<span class="chn-age" data-t="${s.t}">${chnAge(Date.now()-S.skew-s.t)}</span></a></li>`;
  const LEDN=()=>innerWidth<=720?4:5;
  const show=(s,anim)=>{if(!rows)led.innerHTML='';led.insertAdjacentHTML('afterbegin',swRow(s,anim));rows++;while(led.children.length>LEDN())led.lastElementChild.remove()};
  const pump=()=>{if(held||!S.queue.length)return;const t=performance.now();if(t-lastIn<900)return;lastIn=t;show(S.queue.shift(),!calm)};
  led.addEventListener('pointerenter',()=>{held=true});led.addEventListener('pointerleave',()=>{held=false});

  /* ---- Staking: the stake as one bar, the largest pools as its parts; the pool that made the newest block lights up.
     The server sends the 22 largest pools, how many there are, and how many of the largest hold a third. ---- */
  const sb=$i('chn-sb');let segs=new Map(),restEl=null;
  const stake=v=>{const top=(v.top||[]).map(([id,s])=>({id:String(id),stake:+s})),rest=Math.max(0,v.total-d3.sum(top,d=>d.stake));
    sb.innerHTML=top.map(d=>`<i data-a="${esc(d.id)}" class="${d.id===CHN.ETF?'etf':''}" style="--s:${d.stake}" title="${esc(chnPool(d.id))}: ${fmt.compact(d.stake,1)} NEAR, ${fmt.pct(d.stake/v.total,1)}"></i>`).join('')+`<i class="rest" style="--s:${rest}" title="The other ${v.n-top.length} pools: ${fmt.pct(rest/v.total,0)}"></i><u></u>`;
    segs=new Map([...sb.querySelectorAll('i[data-a]')].map(el=>[el.dataset.a,el]));restEl=sb.querySelector('.rest');
    setV('sk-s',fmt.compact(v.total,1));setV('sk-p',fmt.int(v.n));setV('sk-3',String(v.third));if(v.kicked!=null)setV('sk-k',`${v.kicked} ${v.kicked===1?'pool':'pools'}`);
    if(v.etfBlocks){setV('sk-b',`${fmt.int(v.etfBlocks[0])} of ${fmt.int(v.etfBlocks[1])}`);setW('sk-b',100*v.etfBlocks[0]/v.etfBlocks[1])}};
  const glow=by=>{const el=segs.get(by)||restEl;if(el){el.classList.add('lit');setTimeout(()=>el.classList.remove('lit'),160)}$i('chn-who').textContent=chnPool(by)};
  const yieldNow=()=>{const b=newest();if(!b||!(b.supply>0))return;if(S.total){setV('sk-h',fmt.pct(S.total/b.supply,1));setV('sk-y',fmt.pct(INFL*.9*b.supply/S.total,2))}if(S.etf!=null)setV('etf-h',fmt.pct(S.etf/b.supply,2));setV('inf',fmt.pct(INFL,1));const cl=$i('chn-cut-l');if(cl)cl.textContent=INFL>=.0249?'Voted, not yet in force':INFL>.0161?'Falling to, under the voted ramp':'Voted rate, reached'};

  /* ---- The epoch and the supply ---- */
  const ring=()=>{const e=S.epoch,b=newest();if(!e.start||!b)return;const done=Math.max(0,Math.min(EPOCH,b.h-e.start+1)),p=done/EPOCH;
    /* the pace of this epoch once it is well under way, else the pace of the last minute */
    const pace=e.t0&&done>2000?(b.t-e.t0)/1000/done:(S.bt||.6),left=(EPOCH-done)*pace;
    const t=$i('chn-ep').previousElementSibling;if(t&&e.height)t.textContent=`Epoch ${fmt.int(e.height)}`;setV('ep',`${(p*100).toFixed(1)}%, ${span(left)} left`,true);setW('ep',100*p);setV('mint',span(left),true)};
    /* at a new epoch the server reads its first block, its mint and its validators again and sends them */
  const supply=()=>{const b=newest(),e=S.epoch;if(!b||b.supply==null)return;const [a,c]=b.supply.toFixed(3).split('.');
    $i('chn-su-f').innerHTML=`${fmt.int(+a)}<i>.${c}</i><small>NEAR</small>`;
    const burn=e.supply0!=null?Math.max(0,e.supply0-b.supply):null,mx=Math.max(e.mint||0,REV||0,burn||0)||1,w=v=>`${(100*v/mx).toFixed(2)}%`;
    if(e.mint!=null){setV('v-m',fmt.int(Math.round(e.mint)));$i('chn-b-m').style.setProperty('--w',w(e.mint));setV('tre',`${fmt.int(Math.round(e.mint/10))} NEAR`)}
    if(REV){setV('v-r',fmt.int(Math.round(REV)));$i('chn-b-r').style.setProperty('--w',w(REV))}
    if(burn!=null){setV('v-b',burn<100?burn.toFixed(1):fmt.int(Math.round(burn)),true);$i('chn-b-b').style.setProperty('--w',w(burn))}};

  /* ---- A block arrives ---- */
  const put=b=>{if(S.byH.has(b.h))return;S.byH.set(b.h,b);const n=S.blocks.length;if(!n||S.blocks[n-1].h<b.h)S.blocks.push(b);else{S.blocks.push(b);S.blocks.sort((x,y)=>x.h-y.h)}
    if(S.blocks.length>420)S.blocks.splice(0,120).forEach(x=>S.byH.delete(x.h))};
  /* Twice a second: the figures that move with the blocks */
  let lastMin=0;
  const tick=()=>{const now=Date.now();
    if(!S.idle&&!S.paused&&now-S.act>3e5){S.idle=true;S.frozen=now;state('paused','Paused','to save data; move the pointer to go on')}
    if(stopped()){unlink();return}link();pump();if(performance.now()-lastDraw>400){lastDraw=performance.now();draw()}
    main.querySelectorAll('.chn-age[data-t]').forEach(el=>{el.textContent=chnAge(now-S.skew-+el.dataset.t)});cxAge(now);
    if(now-lastMin>5000){lastMin=now;minutes()}
    const B=S.blocks,n=B.length,b=B[n-1];if(!b){if(now-t0>12000)state('off','No blocks yet',linkFails?"NEAR Hub's live feed is not answering":'waiting for the live feed');return}
    /* how old the newest block is, by the server's clock: late past 12 s, stalled past 30 s */
    const age=now-S.skew-b.t;if(age>30000)state('off','Stalled',`no new block for ${chnAge(age)}`);else if(age>12000)state('late','Late',`${chnAge(age)} behind`);else state('live','Live',`newest block ${chnAge(age)} ago`);
    const a=B.slice(-100),sp=(b.t-a[0].t)/1000;
    if(a.length>5&&sp>0){S.bt=sp/(a.length-1);setV('bt',`${S.bt.toFixed(2)} s`,true);setV('fin',`${(2*S.bt).toFixed(1)} s`,true);setV('tps',(d3.sum(a.slice(1),x=>x.tx)/sp).toFixed(1),true);
      const c=d3.sum(a,x=>x.gas)/(d3.sum(a,x=>x.chunks)*CHN.GAS);setV('use',`${(c*100).toFixed(c<.1?1:0)}% of ${NSH} shards`,true);
      const m=B.filter(x=>x.t>b.t-60000),due=m.length*NSH,missed=d3.sum(m,x=>x.missed);if(m.length>20)setV('miss',`${fmt.int(missed)} of ${fmt.int(due)}`,true)}
    $i('chn-cap').innerHTML=`Newest block by <b>${esc(chnPool(b.by))}</b>: ${b.tx} ${b.tx===1?'transaction':'transactions'}, ${b.rc} receipts`;
    if(b.gp)setV('gp',`${+(b.gp/1e12).toFixed(6)} NEAR`);
    ring();supply();yieldNow();mcap()};

  /* ============ THE FEED ============ */
  const timers=[];
  /* ---- NEAR's price as it trades: a digit that changes slides out as its successor slides in, in the trade's direction ---- */
  const P={p:null,t:0,open:null,hi:null,lo:null},pxEl=$i('chn-px'),host=$i('chn-plot'),read=$i('chn-read');let pxChars=[];
  const odo=(v,dir)=>{const s=chnPx(v).slice(1);pxEl.setAttribute('aria-label',`NEAR price ${chnPx(v)}`);
    if(s.length!==pxChars.length){pxEl.innerHTML='<span class="cur" aria-hidden="true">$</span>'+[...s].map(ch=>/\d/.test(ch)?`<span class="od" aria-hidden="true"><span class="od-c">${ch}</span></span>`:`<span class="od-x" aria-hidden="true">${ch}</span>`).join('');pxChars=[...s];return}
    [...s].forEach((ch,i)=>{if(ch===pxChars[i])return;const el=pxEl.children[i+1];if(!el||!el.classList.contains('od'))return;
      const way=dir||(+ch>+pxChars[i]?'up':'down');el.querySelectorAll('.od-c.out').forEach(x=>x.remove());
      const old=el.querySelector('.od-c'),nu=document.createElement('span');nu.className='od-c';nu.textContent=ch;
      if(calm||!old)el.replaceChildren(nu);else{old.classList.remove('in','up','down');old.classList.add('out',way);nu.classList.add('in',way);el.append(nu);setTimeout(()=>old.remove(),460)}
      if(!dir)return;clearTimeout(el._t);el.classList.remove('up','down');el.classList.add(dir);el._t=setTimeout(()=>el.classList.remove('up','down'),950)});
    pxChars=[...s]};
  const mcap=()=>{const b=newest();if(P.p==null)return;if(b&&b.supply>0)setV('mc',fmt.usd(P.p*b.supply,2),true);if(yAgo)setV('yr',chnPct(P.p/yAgo-1),true);setV('ath',chnPct(P.p/ath-1,1),true)};
  const quote=prev=>{const p=P.p;if(p==null)return;odo(p,prev==null||p===prev?null:p>prev?'up':'down');pxEl.classList.remove('off');
    const ch=$i('chn-chg');if(P.open){const c=p/P.open-1;ch.dataset.dir=c>0?'up':c<0?'down':'flat';ch.innerHTML=`<b>${CHN_TRI}${chnPct(c,2)}</b><span><b>${p>=P.open?'+':'−'}$${Math.abs(p-P.open).toFixed(4)}</b> in 24 hours</span>`}
    if(P.hi!=null&&P.lo!=null){const lo=Math.min(P.lo,p),hi=Math.max(P.hi,p),k=v=>(hi>lo?Math.max(0,Math.min(1,(v-lo)/(hi-lo))):.5)*100+'%',r=$i('chn-rng');r.style.setProperty('--at',k(p));if(P.open)r.style.setProperty('--open',k(P.open));$i('chn-lo').textContent=chnPx(lo);$i('chn-hi').textContent=chnPx(hi)}
    mcap()};
  /* The chart: Binance's candles for the range (NEAR/USDT), and the live price moving its last point */
  const chart=(()=>{let R=CHN.RANGES[0],want=R,D=[],seq=0,W=0,H=0,x=null,y=null,E=null,hov=null,failed=false,VH=0;const M={t:12,r:64,b:22,l:2};host.classList.add('loading');
    /* how long one step of the range is, for the volume in the reading */
    const stepName=()=>({300:'in 5 min',3600:'in the hour',21600:'in 6 hours',86400:'that day'})[R.g]||'';
    const fx=(t,long)=>{const d=new Date(t),o=(a)=>d.toLocaleString('en-GB',a);
      if(R.k==='1d')return long?o({weekday:'short',hour:'2-digit',minute:'2-digit'}):o({hour:'2-digit',minute:'2-digit'});
      if(R.k==='7d')return long?o({weekday:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}):o({weekday:'short',day:'numeric'});
      if(R.k==='30d')return long?o({day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}):o({day:'numeric',month:'short'});
      return long?o({day:'numeric',month:'short',year:'numeric'}):d.getMonth()===0?String(d.getFullYear()):o({month:'short'})};
    const paintRead=()=>{if(!D.length){read.textContent='';return}const c=D[D.length-1].c/D[0].o-1;read.innerHTML=`Over ${R.name} <span class="${c>=0?'up':'down'}">${chnPct(c)}</span> from ${chnPx(D[0].o)}`};
    /* Faint volume bars along the foot: dollars traded in NEAR/USDT on Binance in each step of the range, scaled to the largest */
    const bw=()=>Math.max(1,(W-M.r-M.l)/Math.max(1,D.length-1)*.66);
    const vbar=(d,mx)=>{const w=bw(),h=mx>0?Math.max(d.v>0?1:0,(d.v||0)/mx*VH):0,x0=Math.max(M.l,Math.min(W-M.r-w,x(d.t)-w/2));return{x:x0,y:H-M.b-h,w,h}};
    const paintVol=()=>{const mx=d3.max(D,d=>d.v||0);E.vol.setAttribute('d',D.map(d=>{const b=vbar(d,mx);return b.h?`M${b.x.toFixed(1)} ${b.y.toFixed(1)}h${b.w.toFixed(1)}V${H-M.b}h${(-b.w).toFixed(1)}Z`:''}).join(''));return mx};
    const paint=()=>{if(!E)return;const o=D[0].o,last=D[D.length-1];paintVol();
      E.ln.setAttribute('d',d3.line(d=>x(d.t),d=>y(d.c)).curve(d3.curveMonotoneX)(D));
      E.ar.setAttribute('d',d3.area(d=>x(d.t),y(o),d=>y(d.c)).curve(d3.curveMonotoneX)(D));
      const by=y(o),k1=Math.max(0,Math.min(1,by/H)),k2=Math.max(0,Math.min(1,(by-M.t)/(H-M.b-M.t)));
      E.s1.forEach(s=>s.setAttribute('offset',k1));E.s2.forEach(s=>s.setAttribute('offset',k2));
      E.base.setAttribute('y1',by);E.base.setAttribute('y2',by);
      const hx=x(last.t),hy=y(last.c);host.style.setProperty('--c',`var(--${last.c>=o?'up':'down'})`);
      [E.head,E.pulse].forEach(c=>{c.setAttribute('cx',hx);c.setAttribute('cy',hy)});
      E.lastl.setAttribute('x1',hx);E.lastl.setAttribute('x2',W-M.r);E.lastl.setAttribute('y1',hy);E.lastl.setAttribute('y2',hy);
      /* Two tags stand in the axis column: the price, lit, and the range's open, dashed like its line. Axis labels
         under either step aside, and the open's tag gives way when the price sits on it. */
      E.tag.textContent=chnPx(last.c);E.tag.style.top=hy+'px';
      E.opent.textContent=chnPx(o);E.opent.style.top=by+'px';E.opent.hidden=Math.abs(by-hy)<22;
      E.ylab.forEach(t=>{const ty=+t.getAttribute('y');t.style.opacity=Math.abs(ty-hy)<15||(!E.opent.hidden&&Math.abs(ty-by)<15)?0:''});
      if(hov==null)paintRead()};
    const onMove=e=>{if(!D.length)return;const mx=e.clientX-host.getBoundingClientRect().left,i=d3.bisector(d=>d.t).center(D,+x.invert(mx)),d=D[i],o=D[0].o;hov=i;
      E.hv.setAttribute('visibility','visible');E.hvl.setAttribute('x1',x(d.t));E.hvl.setAttribute('x2',x(d.t));E.hvc.setAttribute('cx',x(d.t));E.hvc.setAttribute('cy',y(d.c));
      const b=vbar(d,d3.max(D,z=>z.v||0));['x','y','width','height'].forEach((k,j)=>E.hvb.setAttribute(k,[b.x,b.y,b.w,b.h][j]));
      read.innerHTML=`${fx(d.t,true)} <b>${chnPx(d.c)}</b> <span class="${d.c>=o?'up':'down'}">${chnPct(d.c/o-1)}</span>${d.v>0?` <span class="chn-rv">${chnUsd(d.v)} on Binance ${stepName()}</span>`:''}`};
    const onLeave=()=>{hov=null;if(E)E.hv.setAttribute('visibility','hidden');paintRead()};
    const draw=()=>{W=host.clientWidth;H=host.clientHeight||236;
      if(!D.length){host.innerHTML=failed?`<p class="chn-cempty">The chart could not be read just now.${P.p!=null?' The price above still updates.':''}</p>`:'';E=null;paintRead();return}
      const o=D[0].o;x=d3.scaleTime([D[0].t,D[D.length-1].t],[M.l,W-M.r]);
      const lo=Math.min(o,d3.min(D,d=>d.c)),hi=Math.max(o,d3.max(D,d=>d.c)),pad=(hi-lo)*.14||hi*.01,ph=H-M.b-M.t;VH=Math.round(Math.max(14,Math.min(40,ph*.18)));
      const f=Math.min(.5,(VH+6)/ph),padB=f*(hi-lo+pad)/(1-f);y=d3.scaleLinear([lo-padB,hi+pad],[H-M.b,M.t]);
      const yt0=y.ticks(H<210?3:4),st=yt0.length>1?yt0[1]-yt0[0]:.01,yt=yt0.filter(v=>y(v)<H-M.b-VH-4),dg=Math.max(2,Math.min(4,Math.ceil(-Math.log10(st)-1e-9)));
      const xt=x.ticks(W<380?3:W<560?4:6).filter(t=>x(t)>24&&x(t)<W-M.r-20);
      host.innerHTML=`<svg class="chn-svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true"><defs>
        <linearGradient id="chn-ln" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="0" y2="${H}"><stop class="u" offset="0"/><stop class="u s1" offset=".5"/><stop class="d s1" offset=".5"/><stop class="d" offset="1"/></linearGradient>
        <linearGradient id="chn-ar" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${M.t}" y2="${H-M.b}"><stop class="u" offset="0" stop-opacity=".3"/><stop class="u s2" offset=".5" stop-opacity="0"/><stop class="d s2" offset=".5" stop-opacity="0"/><stop class="d" offset="1" stop-opacity=".26"/></linearGradient></defs>
        <g class="grid">${yt.map(v=>`<line x1="${M.l}" x2="${W-M.r}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}"/><text x="${W-M.r+10}" y="${y(v).toFixed(1)}" dy=".32em">$${v.toFixed(dg)}</text>`).join('')}</g>
        <g class="xt">${xt.map(t=>`<text x="${x(t).toFixed(1)}" y="${H-5}" text-anchor="middle">${fx(+t)}</text>`).join('')}</g>
        <path class="vol"/><line class="base" x1="${M.l}" x2="${W-M.r}"/><path class="ar" fill="url(#chn-ar)"/><path class="ln"/>
        <line class="lastl"/><circle class="pulse" r="4"/><circle class="head" r="4"/>
        <g class="hv" visibility="hidden"><rect class="vb"/><line y1="${M.t}" y2="${H-M.b}"/><circle r="4"/></g>
        <rect class="hit" x="${M.l}" y="0" width="${Math.max(0,W-M.r-M.l)}" height="${H}" fill="transparent"/></svg><span class="chn-opent" title="The range's open"></span><span class="chn-tag"></span>`;
      const q=s=>host.querySelector(s);
      E={vol:q('.vol'),hvb:q('.hv .vb'),ln:q('.ln'),ar:q('.ar'),base:q('.base'),lastl:q('.lastl'),head:q('.head'),pulse:q('.pulse'),hv:q('.hv'),hvl:q('.hv line'),hvc:q('.hv circle'),tag:q('.chn-tag'),opent:q('.chn-opent'),
        ylab:[...host.querySelectorAll('.grid text')],s1:[...host.querySelectorAll('.s1')],s2:[...host.querySelectorAll('.s2')]};
      const hit=q('.hit');hit.addEventListener('pointermove',onMove);hit.addEventListener('pointerleave',onLeave);
      if(hov!=null&&hov>=D.length)hov=null;
      paint()};
    /* A trade moves the last point; a trade in a new step of the range adds one and lets the oldest go */
    const merge=(p,t,usd)=>{if(!D.length)return false;const g=R.g*1000,b=Math.floor(t/g)*g,last=D[D.length-1],add=usd>0?usd:0;
      if(b<=last.t){last.c=p;last.v=(last.v||0)+add;return false}
      D.push({t:b,o:last.c,c:p,v:add});const from=b-R.span;while(D.length>2&&D[0].t<from)D.shift();return true};
    const tick=(p,t,usd)=>{if(!D.length||!y)return;const grew=merge(p,t,usd),[a,b]=y.domain();if(grew||p<a||p>b)draw();else paint()};
    /* Binance's candles for a range, as the server keeps them: [open time, open, close, USDT traded], the newest still
       filling. The range in use changes when its candles arrive, so the steps on screen are always named by their own
       range. The 24-hour range comes with the server's first answer; another is asked for when it is picked. */
    const use=(r,rows)=>{const now=Date.now();R=r;D=(rows||[]).filter(Array.isArray).map(k=>({t:+k[0],o:+k[1],c:+k[2],v:+k[3]||0})).filter(d=>d.t>=now-r.span&&d.c>0);
      failed=!D.length;hov=null;if(P.p!=null)merge(P.p,P.t||now);draw()};
    /* candles that could not be read are asked for again 15 s later, while the same range is picked */
    const load=r=>{const my=++seq;want=r;host.classList.add('loading');
      chnGet(`${CHN_API}/klines?r=${r.k}`).then(j=>{if(my===seq)use(r,j.rows)},()=>{if(my!==seq)return;R=r;D=[];failed=true;draw();timers.push(setTimeout(()=>{if(alive&&my===seq)load(want)},15000))}).finally(()=>{if(my===seq)host.classList.remove('loading')})};
    /* the server's first answer, and each fresh one after a pause: the 24-hour candles as they stand, or the range in use asked for again */
    const fresh=rows=>{if(want.k==='1d'&&Array.isArray(rows)&&rows.length){++seq;host.classList.remove('loading');use(want,rows)}else load(want)};
    const ro=new ResizeObserver(()=>{if(Math.abs(host.clientWidth-W)>1||Math.abs(host.clientHeight-H)>1)draw()});ro.observe(host);
    return{load,fresh,tick,stop:()=>ro.disconnect()}})();
  const seg=main.querySelector('.chn-seg');
  const pickR=(b,focus)=>{seg.querySelectorAll('button').forEach(x=>{const on=x===b;x.setAttribute('aria-selected',on);x.tabIndex=on?0:-1});if(focus)b.focus();chart.load(CHN.RANGES.find(r=>r.k===b.dataset.r))};
  seg.addEventListener('click',e=>{const b=e.target.closest('button[data-r]');if(b&&b.getAttribute('aria-selected')!=='true')pickR(b)});
  seg.addEventListener('keydown',e=>{const bs=[...seg.querySelectorAll('button')],i=bs.indexOf(document.activeElement),to={ArrowRight:i+1,ArrowLeft:i-1,Home:0,End:bs.length-1}[e.key];if(to==null||i<0)return;e.preventDefault();pickR(bs[(to+bs.length)%bs.length],true)});
  /* NEAR's price, as the server passes it on: each trade on Binance's NEAR/USDT, a quarter of a second at a time (the
     price shows the last, the chart's newest bar adds them all), and the 24-hour summary; Binance's 24-hour figures
     every ten seconds while its stream is down; the warehouse's last close, dimmed and named, while there is no price. */
  const pxMode=m=>{$i('chn-px-m').textContent={live:'price on Binance, as it trades',poll:'price on Binance, read every 10 seconds',off:`the close of ${dm(LC.asOf)}, from the warehouse`,wait:'price'}[m]};
  const pxTake=(price,time,usd)=>{const p=+price;if(!isFinite(p)||p<=0)return;const prev=P.p;P.p=p;P.t=typeof time==='number'?time:time?Date.parse(time):Date.now();quote(prev);chart.tick(p,P.t,+usd||0)};
  const onTrade=d=>pxTake(d.p,+d.t,d.usd);
  const onTicker=d=>{if(d.o!=null){P.open=+d.o;P.hi=+d.h;P.lo=+d.l}if(d.src)pxMode(d.src==='poll'?'poll':'live')};

  /* ---- What the server sends ---- */
  /* Blocks: [height, time, producer, supply after it, transactions, receipts, gas burnt (Tgas), gas price, chunks
     included]. The stake bar lights for each new block in turn. */
  const fromArr=a=>({h:+a[0],t:+a[1],by:String(a[2]),supply:+a[3],tx:+a[4],rc:+a[5],gas:+a[6],gp:+a[7],chunks:+a[8],missed:Math.max(0,NSH-a[8])});
  const onBlocks=(rows,first)=>{const got=(rows||[]).filter(Array.isArray).map(fromArr);if(!got.length)return;S.lastAt=Date.now();got.forEach(put);S.seen++;
    (first?got.slice(-1):got.slice(-8)).forEach((b,i)=>setTimeout(()=>{if(alive)glow(b.by)},i*140))};
  /* The chain's views, each as the server last read it. NEAR's wallets show what they gained while the page was open. */
  let w0=null;
  const vn=v=>v>=1000?fmt.compact(v,2):v>=1?fmt.int(Math.round(v)):v>0?'under 1':'none';
  const VW={
    config:c=>{if(c.epochLength)EPOCH=c.epochLength;if(c.infl)INFL=c.infl;if(c.nsh)NSH=c.nsh;yieldNow()},
    epoch:e=>{setV('pv',`${e.pv}${e.node?`, node ${e.node}`:''}`);S.epoch={...S.epoch,start:e.start,t0:e.t0,supply0:e.supply0,mint:e.mint};ring();supply()},
    vals:v=>{S.total=v.total;S.epoch={...S.epoch,height:v.height};stake(v);yieldNow();ring()},
    etf:v=>{S.etf=+v;setV('sk-e',fmt.compact(S.etf,2));yieldNow()},
    wallets:v=>{if(!w0)w0={r:v.r,t:v.t};const up=(id,x,x0)=>{const el=$i('chn-'+id);if(el)el.innerHTML=`${fmt.int(Math.round(x))} NEAR${x-x0>=1?` <small class="chn-up" title="Gained while this page was open">+${fmt.int(Math.round(x-x0))}</small>`:''}`};
      up('wl-r',v.r,w0.r);up('wl-t',v.t,w0.t);if(v.u!=null)setV('wl-u',`${fmt.int(Math.round(v.u))} USDC`)},
    mpc:v=>{setV('sg-n',fmt.int(v.n));setV('sg-k',`${v.k} of them`)},
    lst:v=>setV('lst',`${fmt.compact(+v,1)} NEAR`),
    stables:v=>{setV('usdc',fmt.usd(v.usdc,1));setV('usdt',fmt.usd(v.usdt,1));setV('wn',`${fmt.compact(v.wn,1)} NEAR`);setV('wi',fmt.pct(v.wi/v.wn,1));
      const A=$i('chn-ws-a'),B=$i('chn-ws-b');A.style.flexGrow=v.wi;B.style.flexGrow=Math.max(0,v.wn-v.wi);A.title=`Inside NEAR Intents: ${fmt.compact(v.wi,1)} wrapped NEAR`;B.title=`Elsewhere: ${fmt.compact(v.wn-v.wi,1)} wrapped NEAR`},
    gov:v=>{setV('ve',fmt.compact(v.ve,2));setV('va',fmt.int(v.va));setV('vo',v.open?String(v.open):'None')},
    /* the vote now open, or else the newest decision: its name (the warehouse's short one where it has it), how it went, and the voting power on each side */
    govLatest:p=>{const W=(((LC.more||{}).governance||{}).votes||[]).find(v=>v.proposal_id===p.id),name=W&&W.short_name?W.short_name:p.title;
      const word={Succeeded:'Passed',Timelock:'Passed, in its timelock',Executed:'Passed and carried out',Defeated:'Defeated',Voting:'Voting now'}[p.status]||p.status;
      const end=p.end?`, ends ${new Date(p.end).toLocaleDateString('en-GB',{day:'numeric',month:'short'})}`:'';
      $i('chn-vote-s').textContent=p.open?'Open vote':'Latest decision';const t=$i('chn-vote-t');t.textContent=`${W&&W.hsp?W.hsp+', ':''}${name}`;t.title=p.title||'';
      const tot=p.yes+p.no||1;$i('chn-vote-y').style.flexGrow=p.yes/tot;$i('chn-vote-n').style.flexGrow=p.no/tot;
      $i('chn-vote-d').textContent=`${word}${end}: ${vn(p.yes)} veNEAR for, ${vn(p.no)} against${p.voters!=null?`, ${p.voters} voters`:''}`},
    pool:v=>setV('pool',fmt.usd(+v,1))};
  const onView=d=>{const f=VW[d&&d.k];if(f&&d.v!=null)f(d.v)};
  /* Chain Signatures: each request's time (a mark each over the last three minutes), and the rate and count beside them */
  const onSigns=(d,all)=>{if(all)S.signs=[];(d.t||[]).forEach(t=>S.signs.push({t:+t,j:((S.signs.length%5)-2)*2.4}));S.signs.sort((a,b)=>a.t-b.t);
    const cut=clock()-SIGWIN-30000;let k=0;while(k<S.signs.length&&S.signs[k].t<cut)k++;if(k)S.signs.splice(0,k);
    if(d.rate!=null)setV('sg-r',d.rate<10?(+d.rate).toFixed(1):String(Math.round(d.rate)),true);if(d.count!=null)setV('sg-t',fmt.compact(d.count,2),true)};
  /* Swaps, paired by the server from the Intents pool's transfers. Its answer brings the last minutes' bars, their gaps
     and the latest swaps; each new swap then counts in its minute, and those of $5 or more join the list one at a time.
     A swap is known by its transaction and what was paid out, so none is listed twice across a pause. */
  const swIds=new Set(),swNew=s=>{const k=`${s.tx}|${s.b&&s.b.sym}|${s.b&&s.b.amt}`;if(swIds.has(k))return false;swIds.add(k);if(swIds.size>400)swIds.delete(swIds.values().next().value);return true};
  const seedSw=w=>{mins.clear();holes.clear();(w.mins||[]).forEach(([k,usd,n,top])=>mins.set(+k,{usd:+usd,n:+n,top:+top,big:[],seen:false}));
    (w.best||[]).forEach(([k,l])=>{const m=mins.get(+k);if(m&&Array.isArray(l)){m.big=l.slice(0,NBIG);m.seen=true}});(w.holes||[]).forEach(k=>holes.add(+k));
    minFirst=w.first;S.swapEnd=w.end;const fresh=(w.list||[]).filter(s=>s.usd>=5&&swNew(s));
    if(!rows)fresh.slice(-LEDN()).forEach(s=>show(s,false));else fresh.slice(-5).forEach(s=>S.queue.push(s));minutes()};
  const onSwaps=d=>{if(minFirst==null&&d.first!=null)minFirst=d.first;(d.holes||[]).forEach(k=>holes.add(+k));if(d.end)S.swapEnd=Math.max(S.swapEnd||0,d.end);const out=d.list||[];out.forEach(addMin);
    out.filter(s=>s.usd>=5&&swNew(s)).forEach(s=>S.queue.push(s));if(S.queue.length>12)S.queue.splice(0,S.queue.length-12);minutes()};

  /* ---- NEAR traded on exchanges: each exchange's public 24-hour figures for its NEAR spot markets, which the server
     reads once a minute. A market priced in dollars, USDT, USDC or FDUSD counts what was paid in it; one priced in anything else (won, lira, yen, euro, bitcoin...) counts its NEAR at NEAR's average price
     over the same 24 hours in those dollar markets. An exchange that has not answered for six minutes is left out of
     the total, and the line under the figure says so. ---- */
  const CXS=new Map(),cxL=$i('chn-cx-l'),cxBox=$i('chn-cx'),cxTip=chnTipIn(cxBox);let cxAt=0,cxEx=[],cxTot=0,cxEv=null,CXN=CHN_CXN;
  const cxName=k=>(CXN.find(x=>x[0]===k)||[k,k])[1];
  const cxRows=()=>{cxL.innerHTML=CXN.map(([k,n])=>`<li data-x="${k}"><span class="n">${esc(n)}</span><i aria-hidden="true"><b></b></i><span class="v">–</span><span class="p"></span></li>`).join('')};
  const cxAge=now=>{if(!cxAt)return;const a=(now||Date.now())-cxAt;$i('chn-cx-age').textContent=a<5000?', read just now':`, read ${chnAge(a)} ago`;cxBox.dataset.st=a<18e4?'live':'late'};
  const cxRow=(dot,k,v)=>`<div class="lcc-tip-row"><i${dot?'':' class="nil"'}></i><span>${k}</span><b>${v}</b></div>`;
  const cxShow=e=>{const t=document.elementFromPoint(e.clientX,e.clientY),li=t&&t.closest('li[data-x]');if(!li||!cxL.contains(li)){cxHide();return}
    cxL.querySelectorAll('li.hov').forEach(l=>{if(l!==li)l.classList.remove('hov')});li.classList.add('hov');
    const x=cxEx.find(z=>z.k===li.dataset.x),top=x&&x.ms[0],d=v=>x?v():'–';
    cxTip.show(e,`<div class="lcc-tip-head">${esc(cxName(li.dataset.x))}, ${x?'last 24 hours':'not answering'}</div>${cxRow(1,'Traded',d(()=>chnUsd(x.usd)))}${cxRow(0,'NEAR traded',d(()=>fmt.compact(x.near,1)))}${cxRow(0,'Of the total',d(()=>fmt.pct(x.usd/cxTot,1)))}${cxRow(0,'Most priced in',d(()=>`${top.quote}, ${fmt.pct(top.usd/x.usd,0)}`))}${cxRow(0,'Markets read',d(()=>fmt.int(x.ms.length)))}`);
    cxEv={clientX:e.clientX,clientY:e.clientY}};
  const cxHide=()=>{cxEv=null;cxTip.hide();cxL.querySelectorAll('li.hov').forEach(l=>l.classList.remove('hov'))};
  cxL.addEventListener('pointermove',cxShow);cxL.addEventListener('pointerdown',cxShow);
  cxL.addEventListener('pointerleave',e=>{if(e.pointerType!=='touch')cxHide()});addEventListener('scroll',cxHide,{passive:true});
  const cxPaint=()=>{const now=Date.now(),fresh=CXN.map(x=>x[0]).filter(k=>{const r=CXS.get(k);return r&&now-r.t<36e4});
    let qs=0,bs=0;fresh.forEach(k=>CXS.get(k).mk.forEach(m=>{if(CHN_USD.has(m.quote)&&m.q!=null&&m.b>0){qs+=m.q;bs+=m.b}}));
    const avg=bs>0?qs/bs:P.p;if(!avg)return;
    cxEx=fresh.map(k=>{const r=CXS.get(k),ms=r.mk.map(m=>({...m,usd:CHN_USD.has(m.quote)&&m.q!=null?m.q:m.b*avg})).filter(m=>m.usd>0).sort((a,b)=>b.usd-a.usd);
      return{k,ms,usd:d3.sum(ms,m=>m.usd),near:d3.sum(ms,m=>m.b)}}).filter(x=>x.usd>0).sort((a,b)=>b.usd-a.usd);
    if(!cxEx.length)return;
    const tot=cxTot=d3.sum(cxEx,x=>x.usd),near=d3.sum(cxEx,x=>x.near),mx=cxEx[0].usd,sup=(newest()||{}).supply||LC.latest.supply,n=cxEx.length,all=CXN.length;
    setV('cx-v',fmt.usd(tot,1));$i('chn-cx-n').textContent=`${fmt.compact(near,1)} NEAR changed hands, ${fmt.pct(near/sup,1)} of the supply`;
    $i('chn-cx-s').textContent=`Spot markets at ${n<all?`${n} of ${all}`:all} exchanges`;
    /* the rows follow the ranking; one that changes place glides to it */
    const lis=[...cxL.children],was=new Map(lis.map(li=>[li,li.getBoundingClientRect()]));
    [...cxEx.map(x=>x.k),...CXN.map(x=>x[0]).filter(k=>!cxEx.some(x=>x.k===k))].forEach(k=>{const li=cxL.querySelector(`li[data-x="${k}"]`);if(!li)return;const x=cxEx.find(z=>z.k===k),vs=li.querySelector('.v'),v=x?fmt.usd(x.usd,1):'–';
      cxL.append(li);li.classList.toggle('off',!x);li.querySelector('.p').textContent=x?fmt.pct(x.usd/tot,1):'';li.querySelector('b').style.width=x?`${Math.max(.8,100*x.usd/mx).toFixed(2)}%`:'0';
      if(vs.textContent!==v){const first=vs.textContent==='–';vs.textContent=v;if(!first&&!calm){li.classList.add('tick');clearTimeout(li._k);li._k=setTimeout(()=>li.classList.remove('tick'),900)}}});
    if(!calm)lis.forEach(li=>{const a=was.get(li),b=li.getBoundingClientRect(),dx=a.left-b.left,dy=a.top-b.top;if(Math.abs(dx)<1&&Math.abs(dy)<1)return;
      li.style.transition='none';li.style.transform=`translate(${dx}px,${dy}px)`;void li.offsetWidth;li.style.transition='';li.style.transform=''});
    cxAt=now;cxAge(now);if(cxEv)cxShow(cxEv)};
  /* Each exchange's answer is shown as it comes, so the slowest does not hold up the rest. The server's answer says which
     exchanges it reads (none: the tile is left out) and how old each one's figures are. */
  let cxPend=0;const cxQ=()=>{if(!cxPend)cxPend=setTimeout(()=>{cxPend=0;if(alive)cxPaint()},150)};
  const cxSeed=cx=>{const list=(cx.list||[]).filter(x=>Array.isArray(x)&&/^[a-z0-9]{1,20}$/.test(x[0])).map(x=>[x[0],String(x[1])]);
    if(list.join()!==CXN.join()){CXN=list;cxRows()}cxBox.hidden=!CXN.length;
    CXS.clear();Object.entries(cx.data||{}).forEach(([k,v])=>{if(CXN.some(x=>x[0]===k)&&v&&Array.isArray(v.mk))CXS.set(k,{mk:v.mk,t:Date.now()-(+v.age||0)})});cxPaint()};
  const onCex=d=>{if(!d||!CXN.some(x=>x[0]===d.k)||!Array.isArray(d.mk))return;CXS.set(d.k,{mk:d.mk,t:Date.now()-(+d.age||0)});cxQ()};

  /* ---- The link to NEAR Hub's server: everything at once, then one stream of what changes. The stream is let go while
     the tab is hidden, paused or left alone, and opened again after a fresh answer, so the page is whole again the
     moment it is back. A stream silent for 35 s (the server sends a sign of life every 15 s), or a server that does not
     answer, is tried again, waiting longer after each failure. ---- */
  let es=null,linking=false,lastMsg=0,linkFails=0,linkAt=0;
  const H={b:d=>onBlocks(d,false),t:onTrade,k:onTicker,s:onSwaps,g:d=>onSigns(d,false),v:onView,x:onCex,p:()=>{}};
  const unlink=()=>{if(es){es.close();es=null}};
  const apply=j=>{const v=j.views||{},first=['config','epoch','vals'];first.forEach(k=>onView({k,v:v[k]}));Object.keys(v).forEach(k=>{if(!first.includes(k))onView({k,v:v[k]})});
    if(j.blocks)onBlocks(j.blocks,true);
    if(j.price){onTicker(j.price);if(j.price.p!=null)pxTake(j.price.p,+j.price.t||Date.now(),0)}
    chart.fresh(j.klines&&j.klines['1d']);
    if(j.swaps)seedSw(j.swaps);if(j.signs)onSigns(j.signs,true);if(j.cx)cxSeed(j.cx)};
  const link=async()=>{if(linking||!alive||stopped()||Date.now()<linkAt)return;if(es){if(Date.now()-lastMsg<35000)return;unlink()}linking=true;
    try{const t1=Date.now(),j=await chnGet(CHN_API+'/now'),t2=Date.now();if(!alive||stopped()||es)return;
      /* the reader's clock against the server's, which keeps true time; a gap under a second is let be */
      const off=t2-(j.now+(t2-t1)/2);S.skew=Math.abs(off)>1000?off:0;apply(j);linkFails=0;lastMsg=Date.now();
      const src=es=new EventSource(`${CHN_API}/live?after=${j.seq}`);
      Object.entries(H).forEach(([ev,f])=>src.addEventListener(ev,e=>{if(src!==es)return;lastMsg=Date.now();let d;try{d=JSON.parse(e.data)}catch(x){return}try{f(d)}catch(x){console.warn('chain feed',ev,x)}}));
      src.addEventListener('reset',()=>{if(src===es){unlink();linkAt=0}});
      src.onerror=()=>{if(src===es&&src.readyState===2){es=null;linkFails++;linkAt=Date.now()+Math.min(60000,2000*2**linkFails)}}}
    catch(e){linkFails++;linkAt=Date.now()+Math.min(60000,2000*2**linkFails);console.warn('chain feed',e)}
    finally{linking=false}};

  /* ---- Start, pause, resize, leaving ---- */
  const pb=$i('chn-pause');pb.addEventListener('click',()=>{S.paused=!S.paused;S.frozen=Date.now();pb.setAttribute('aria-pressed',S.paused);pb.innerHTML=S.paused?PLAY:PAUSE;pb.title=S.paused?'Go on':'Pause';if(S.paused){unlink();state('paused','Paused','')}else{S.act=Date.now();tick()}});
  const woke=()=>{S.act=Date.now();if(S.idle){S.idle=false;tick()}};['pointermove','keydown','scroll','touchstart'].forEach(ev=>addEventListener(ev,woke,{passive:true}));
  const vis=()=>{if(document.hidden)unlink();else tick()};document.addEventListener('visibilitychange',vis);
  paint();size();const ro=new ResizeObserver(()=>{if(CV.some(c=>Math.abs(c.el.clientWidth-c.W)>1||Math.abs(c.el.clientHeight-c.H)>1)){size();draw()}});CV.forEach(c=>ro.observe(c.el));const mro=new ResizeObserver(()=>fitMb());mro.observe(mb);
  raf=requestAnimationFrame(frame);const beat=setInterval(tick,500);
  const later=(ms,f)=>timers.push(setTimeout(()=>{if(alive)f()},ms));
  cxRows();odo(LC.latest.price,null);pxMode('wait');later(10000,()=>{if(P.p==null)pxMode('off')});link();
  cleanup.push(()=>{alive=false;unlink();cancelAnimationFrame(raf);clearInterval(beat);timers.forEach(clearTimeout);chart.stop();document.removeEventListener('visibilitychange',vis);ro.disconnect();mro.disconnect();['pointermove','keydown','scroll','touchstart'].forEach(ev=>removeEventListener(ev,woke));removeEventListener('scroll',tipHide);removeEventListener('scroll',cxHide);VZ.hideTip()});
};
