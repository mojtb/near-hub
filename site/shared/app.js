const {fmt,model,baseline,timeChart,spark,miniBars,ring,hbars}=LCC;
const $=s=>document.querySelector(s);
const W=LC.weekly,IW=LC.intentsWeekly,D=LC.daily,R=LC.reconCounts;
const m0=model(),m16=model({rate:.016});
/* The thesis models: the claim scorecard, the 30-day dilution figures on the newest full day, the break-even
   scenarios on the newest day with fees and Intents revenue by month */
const TH=LC.thesis,DN=TH.dilutionNow;
/* The home page's hero and the case under it read the same days, from LC.hero. Among their figures, those worked out
   from Intents fees read days that can still be revised once they run past the settled day, and are marked. */
const HERO=LC.hero,heroSoft=d=>d>HERO.settled,heroSoftNote=()=>`Figures with a dashed underline use fees from after ${dm(HERO.settled)}, which can still be revised.`;
/* The same mark on every other page: a figure worked out from fees after the settled day carries SOFT, a word joiner
   in front of it, and softMark (by figHtml, below) draws it with the dashed underline */
const SOFT='\u2060',FEE_SOFT=LC.windows.feesTo>LC.windows.fees,softIf=(on,v)=>on?SOFT+v:v;
/* The issuance rate HSP-029 would ramp to, as the proposal states it: every page prints it from here */
const CAP16=fmt.pct(LC.more.governance.cap.target,1);
const scen=(s,c)=>TH.scenarios.find(r=>r.scenario_id===s&&r.capture_case===c);
const ueDone=TH.unitEconomics.filter(u=>u.complete),ueNow=ueDone[ueDone.length-1];
const monthName=m=>new Date(m+'T00:00:00Z').toLocaleDateString('en-GB',{month:'long',timeZone:'UTC'});
/* Series from the thesis tables that the Intents, Revenue and Supply pages draw */
const MS=TH.marketShare,MIX=TH.oneclickMix,CC=TH.channelCounts,DL=TH.dilution;
const monthShort=m=>new Date(m+'T00:00:00Z').toLocaleDateString('en-GB',{month:'short',year:'2-digit',timeZone:'UTC'});
const lastOf=a=>a[a.length-1];
/* Intents against the market: the last complete month, and the same month a year before */
const msN=MS.m.length-1,msY=msN-12,msFall=1-MS.peers[msN]/MS.peers[msY];
/* The scorecard's own test: the last three complete months against the three before them */
const msSum=(a,i)=>a[i]+a[i-1]+a[i-2],msWord=v=>v>=0?'grew':'fell',upDown=v=>`${v>=0?'up':'down'} ${fmt.pct(Math.abs(v),0)}`;
const msQ={i:msSum(MS.intents,msN)/msSum(MS.intents,msN-3)-1,p:msSum(MS.peers,msN)/msSum(MS.peers,msN-3)-1,after:msSum(MS.intents,msN)/msSum(MS.peers,msN),before:msSum(MS.intents,msN-3)/msSum(MS.peers,msN-3)};
/* The year starts in the month Intents took off, so it is also read from the month after */
const sgnPct=v=>`${v>=0?'+':'−'}${fmt.pct(Math.abs(v),0)}`;
/* All-route swaps and volume by full month, as far as the dashboard's swap count runs: the last full month, the same
   month a year before, and the month with the most swaps. NearBlocks counts public swaps only, so it cannot say this. */
const usdInt=v=>'$'+fmt.int(v);
const SWM=(()=>{const D=LC.intentsDaily,A=D.swaps_all||[],by=new Map();
  D.d.forEach((d,i)=>{if(A[i]==null)return;const m=d.slice(0,8)+'01',r=by.get(m)||{m,n:0,swaps:0,vol:0};r.n++;r.swaps+=A[i];r.vol+=D.vol[i]||0;by.set(m,r)});
  const full=[...by.values()].filter(r=>r.swaps>0&&r.n===new Date(Date.UTC(+r.m.slice(0,4),+r.m.slice(5,7),0)).getUTCDate()).map(r=>({...r,avg:r.vol/r.swaps}));
  const now=full[full.length-1]||{},ago=full.find(r=>r.m===`${+String(now.m).slice(0,4)-1}${String(now.m).slice(4)}`)||null,peak=full.reduce((a,b)=>b.swaps>a.swaps?b:a,full[0]||{});
  return{full,now,ago,peak,through:D.d[A.reduce((k,v,i)=>v!=null?i:k,0)]}})();
/* The quarters as pairs of bars: Intents volume, the six chains' DEX volume, and the first over the second */
const MSQ=(()=>{const then={m0:MS.m[msN-5],m1:MS.m[msN-3],i:msSum(MS.intents,msN-3),p:msSum(MS.peers,msN-3),s:msQ.before},now={m0:MS.m[msN-2],m1:MS.m[msN],i:msSum(MS.intents,msN),p:msSum(MS.peers,msN),s:msQ.after};
  const lab=q=>new Date(q.m0+'T00:00:00Z').toLocaleDateString('en-GB',{month:'short',timeZone:'UTC'})+' to '+new Date(q.m1+'T00:00:00Z').toLocaleDateString('en-GB',{month:'short',timeZone:'UTC'});
  return{then,now,lab,sets:[['Intents volume','i',sgnPct(msQ.i),'--chart-2',v=>fmt.usd(v)],["Six chains' DEX volume",'p',sgnPct(msQ.p),'--chart-3',v=>fmt.usd(v)],["Intents' share",'s',`${fmt.pct(msQ.before,2)} to ${fmt.pct(msQ.after,2)}`,'#00a874',v=>fmt.pct(v,2)]]}})();
const msI1=MS.intents[msN]/MS.intents[msY+1]-1,msP1=MS.peers[msN]/MS.peers[msY+1]-1;
const msYearNote=`Over a year the share went from ${fmt.pct(MS.ratio[msY],2)} to ${fmt.pct(MS.ratio[msN],1)}, while the six chains' DEX volume ${msFall>=0?'fell':'rose'} ${fmt.pct(Math.abs(msFall),0)}. Measured from ${fmt.month(MS.m[msY+1])} instead, a month later, Intents volume is ${upDown(msI1)} and the six chains' ${upDown(msP1)}${msP1<0&&-msP1>msI1?', so over that stretch the share rose mostly because the market shrank':''}.`;
/* What moved revenue between the last three complete months and the three before them, split on the volume that
   carries the fees. Revenue is 1Click's volume x the fee charged on it x all fees over 1Click's x the share of fees
   NEAR keeps, so its log change is the sum of four, and each factor takes that share of the dollar change. The third
   factor is a residual between two sources: the fees on NEAR's page that the Explorer's tally of 1Click does not show. */
const QR=(()=>{const tot=(d,m)=>(TH.concentration.find(r=>r.dimension===d&&r.m===m&&r.complete)||{}).total;
  const ms=ueDone.filter(u=>u.rev>0&&u.fees>0&&tot('channel_volume',u.m)>0&&tot('channel_fees',u.m)>0);
  const sum=a=>{const s={m0:a[0].m,m1:a[a.length-1].m,rev:d3.sum(a,u=>u.rev),fees:d3.sum(a,u=>u.fees),all:d3.sum(a,u=>u.vol),vol:d3.sum(a,u=>tot('channel_volume',u.m)),oc:d3.sum(a,u=>tot('channel_fees',u.m))};return{...s,rate:s.oc/s.vol,other:s.fees/s.oc,share:s.rev/s.fees}};
  const now=sum(ms.slice(-3)),then=sum(ms.slice(-6,-3)),span=now.rev-then.rev,log=Math.log(now.rev/then.rev)||1;
  const words={vol:[v=>`${v>=0?'more':'less'} volume through 1Click`,v=>`${v>=0?'More':'Less'} 1Click\nvolume`,'1Click\nvolume'],
    rate:[v=>`a ${v>=0?'higher':'lower'} fee rate on 1Click`,v=>`${v>=0?'Higher':'Lower'} 1Click\nfee rate`,'1Click\nfee rate'],
    other:[v=>`${v>=0?'more':'fewer'} fees the Explorer does not show`,()=>'Other fees\n(a residual)','Other\nfees'],
    share:[v=>`NEAR's ${v>=0?'larger':'smaller'} share of fees`,v=>`NEAR's ${v>=0?'larger':'smaller'}\nshare of fees`,"NEAR's\nshare"]};
  const parts=Object.keys(words).map(k=>{const v=span*Math.log(now[k]/then[k])/log;return{k,v,name:words[k][0](v),lab:words[k][1](v),short:words[k][2]}});
  return{now,then,span,parts,top:parts.slice().sort((a,b)=>Math.abs(b.v)-Math.abs(a.v))[0],allG:now.all/then.all-1,ocG:now.vol/then.vol-1,sharePart:Math.log(now.share/then.share)/log}})();
/* How much of the change in revenue came from NEAR's share of fees, in words that follow the data: the share's part is
   its log change over revenue's. Above the whole, or against the change, the sentence says so and prints no percentage. */
const qrWord=(()=>{const up=QR.span>=0,p=QR.sharePart,rise=up?'rise':'fall',big=QR.now.share>=QR.then.share?'larger':'smaller';
  return{up,f:p>=1?`that ${big} share more than accounts for revenue's ${rise}`:p>0?`${fmt.pct(p,0)} of revenue's ${rise} came from that ${big} share`:`revenue ${up?'rose':'fell'} all the same`,
    read:p>=1?`NEAR's share of fees accounts for more than the whole change; volume and the fees charged on it pulled the other way.`:p>0?`${fmt.pct(p,0)} of the change came from NEAR's share of fees and the rest from volume and the fees charged on it.`:`NEAR's share of fees pulled the other way; the change came from volume and the fees charged on it.`}})();
const monShort=m=>new Date(m+'T00:00:00Z').toLocaleDateString('en-GB',{month:'short',timeZone:'UTC'});
const qName=s=>`${monthName(s.m0)} to ${monthName(s.m1)}`,qShort=s=>`${monShort(s.m0)} to ${monShort(s.m1)}`,qTwo=s=>`${monShort(s.m0)} to\n${monShort(s.m1)}`;
const signedUsd=v=>(v>=0?'+':'−')+fmt.usd(Math.abs(v));
const keptM=ueDone.filter(u=>u.rev>0),keptBps=keptM.map(u=>u.fee_rate*1e4);
const ueCur=lastOf(TH.unitEconomics),ueHalf=ueDone[ueDone.length-7];
/* 1Click app fees by channel and month: the eight channels that charged the most, and the rest as one */
const CH=(()=>{const R=TH.channelMonths,months=[...new Set(R.map(r=>r.m))].sort().filter(m=>m>='2025-10-01');
  const fee=(ref,m)=>(R.find(r=>r.m===m&&r.referral===ref)||{}).fees||0,total=m=>d3.sum(R.filter(r=>r.m===m),r=>r.fees);
  const refs=d3.rollups(R.filter(r=>r.referral!=='other'),v=>d3.sum(v,r=>r.fees),r=>r.referral).sort((a,b)=>b[1]-a[1]).map(r=>r[0]).concat('other');
  return{months,refs,fee,total,top:refs[0],last:lastOf(months),yearAgo:months[months.length-13],share:(ref,m)=>fee(ref,m)/total(m)}})();
const chName=r=>({other:'All other partners','(none)':'No partner named',lifi:'LI.FI'})[r]||VZ.channelName(r);
const CH_HUES=['#3f6fe8','#00a874','#d97f2e','#7f62e0','#e0a02a','#d9658f','#0f9a8a','#5f7a8a','#a8b0ad'];
const chCover=(TH.concentration.find(r=>r.dimension==='channel_volume'&&r.m===TH.oneclickMonth)||{}).covered;
/* Fees per dollar on the volume that came through 1Click and on the rest, in the scorecard's month */
const ccRow=d=>TH.concentration.find(r=>r.dimension===d&&r.m===TH.oneclickMonth)||{};
const ocRates=(()=>{const v=ccRow('channel_volume').total,f=ccRow('channel_fees').total;return v>0&&f>0&&TH.oneclickMonth===ueNow.m&&ueNow.vol>v?{oc:f/v*1e4,rest:(ueNow.fees-f)/(ueNow.vol-v)*1e4}:null})();
/* 1Click against all routes in each full month: its share of volume and of fees, and the fee per $10,000 on its
   volume and on the rest. 1Click's fees are tallied by the Explorer and the total by NEAR's page, so its share of
   fees can read above the whole; the chart caps it at 100% and the reading says how often and by how much. */
const PAY=(()=>{const tot=(d,m)=>(TH.concentration.find(r=>r.dimension===d&&r.m===m&&r.complete)||{}).total;
  const rows=ueDone.filter(u=>u.m>=CH.months[0]&&u.fees>0&&tot('channel_volume',u.m)>0&&tot('channel_fees',u.m)>0&&u.vol>tot('channel_volume',u.m))
    .map(u=>{const v=tot('channel_volume',u.m),f=tot('channel_fees',u.m);return{m:u.m,vol:v/u.vol,raw:f/u.fees,oc:f/v*1e4,rest:(u.fees-f)/(u.vol-v)*1e4}});
  const over=rows.filter(r=>r.raw>1);
  return{m:rows.map(r=>r.m),vol:rows.map(r=>r.vol),fee:rows.map(r=>Math.min(1,r.raw)),oc:rows.map(r=>r.oc),rest:rows.map(r=>Math.max(0,r.rest)),over:over.length,overMax:over.length?d3.max(over,r=>r.raw)-1:0}})();
const paySql=cols=>`with oneclick as (\n  select month_start, sum(volume_usd) as oneclick_usd, sum(app_fee_usd) as oneclick_fees_usd\n  from gold.fct_intents_channel_economics_monthly\n  where is_month_complete\n  group by 1\n)\nselect u.month_start,\n${cols}\nfrom gold.fct_intents_unit_economics_monthly u\njoin oneclick o using (month_start)\nwhere u.is_month_complete and u.month_start >= date '${PAY.m[0]}'\norder by 1;`;
/* What each 1Click channel carried and charged in the scorecard's month. Channels with under 1% of the month's
   volume are one row. A channel keeps the colour it has in the chart by month. */
const CP=(()=>{const rows=(TH.channelPrices||[]).filter(r=>r.vol>0).map(r=>({...r,bps:r.fees/r.vol*1e4})),vol=d3.sum(rows,r=>r.vol),fees=d3.sum(rows,r=>r.fees);
  const top=rows.filter(r=>r.referral!=='other').sort((a,b)=>b.fees-a.fees)[0]||{};
  return{rows,top:{...top,volShare:top.vol/vol},restBps:(fees-top.fees)/(vol-top.vol)*1e4,small:(rows.find(r=>r.referral==='other')||{}).channels||0}})();
const chLabel=r=>{const n=chName(r);return n===r&&/^[a-z0-9]+$/.test(r)?({trustwallet:'Trust Wallet'})[r]||r[0].toUpperCase()+r.slice(1):n};
const cpSize=d3.scaleSqrt().domain([0,d3.max(CP.rows,r=>r.fees)||1]).range([12,58]);
const cpHue=r=>r==='other'?'#a8b0ad':CH.refs.indexOf(r)>=0?CH_HUES[CH.refs.indexOf(r)%CH_HUES.length]:'#5f7a8a';
const per10k=v=>`$${v<10?v.toFixed(2):v.toFixed(0)}`;
const ccFrom=Math.max(0,CC.m.indexOf(CH.months[0]));
/* Partners by month without the row for swaps that name no partner, as the scorecard counts them */
const ccNone=m=>TH.channelMonths.find(r=>r.referral==='(none)'&&r.m===m)||{},ccPaying=CC.m.map((m,i)=>CC.paying_10k[i]-(ccNone(m).fees>=1e4?1:0)),ccNamed=CC.m.map((m,i)=>CC.channels[i]-(ccNone(m).referral?1:0)),ccMore=lastOf(ccPaying)>ccPaying[ccFrom],ccTopFell=Math.round(CH.share(CH.top,CH.last)*100)<Math.round(CH.share(CH.top,CH.months[0])*100);
/* What 1Click volume depends on: the month's volume by chain and asset, and three shares month by month */
const STABLES="'USDT', 'USDC', 'DAI', 'USDT0', 'USDT0(DEPRECATED)', 'USDCx', 'xDAI', 'USDG', 'USD1', 'USDf', 'FRAX', 'EURe'";
const mixFrom=Math.max(0,MIX.vol.findIndex(v=>v>=5e8));
const sidesTree=()=>{const S=TH.oneclickSides,total=d3.sum(S,r=>r.vol),by=d3.rollups(S,v=>d3.sum(v,r=>r.vol),r=>r.chain).sort((a,b)=>b[1]-a[1]);
  const main=by.filter(([,v])=>v/total>.012).map(([c])=>c),rest=S.filter(r=>!main.includes(r.chain));
  const kids=main.map(c=>{const rows=S.filter(r=>r.chain===c),big=rows.filter(r=>r.vol/total>.008),small=d3.sum(rows.filter(r=>r.vol/total<=.008),r=>r.vol);return{name:VZ.nameOf(c),hue:c==='btc'?'#0f9a8a':VZ.hueOf(c),children:[...big.map(r=>({name:r.symbol,value:r.vol})),...(small?[{name:'Other',value:small}]:[])]}});
  if(rest.length)kids.push({name:`${new Set(rest.map(r=>r.chain)).size} more chains`,hue:VZ.HUE.other,children:[{name:'Other chains',value:d3.sum(rest,r=>r.vol)}]});
  return{name:'1Click volume',children:kids}};
const sideLead=d3.rollups(TH.oneclickSides,v=>d3.sum(v,r=>r.vol),r=>r.chain).sort((a,b)=>b[1]-a[1])[0];
/* 1Click volume from the chain a swap starts on to the chain it ends on, in the scorecard's month. A chain keeps one
   colour at both ends; Bitcoin and Zcash take the colours they have in the chart by month. */
const COR_HUE={eth:'#4f7fe8',tron:'#e5604f',btc:'#0f9a8a',zec:'#e0a02a',sol:'#8a70e0',near:'#00b37a',other:'#8b918f'};
const corName=c=>c==='other'?'Other chains':VZ.nameOf(c),corHue=c=>COR_HUE[c]||VZ.hueOf(c);
const COR=(()=>{const rows=TH.oneclickCorridors||[],tot=d3.sum(rows,r=>r.vol),pairs=new Map(),size=c=>d3.sum(rows.filter(r=>r.o===c||r.d===c),r=>r.vol);
  rows.forEach(r=>{if(r.o===r.d||r.o==='other'||r.d==='other')return;const k=[r.o,r.d].sort().join('|'),p=pairs.get(k)||{vol:0,max:0};p.vol+=r.vol;if(r.vol>p.max){p.max=r.vol;p.a=r.o;p.b=r.d}pairs.set(k,p)});
  const order=cs=>[...new Set(cs)].sort((x,y)=>(x==='other')-(y==='other')||size(y)-size(x)||(x<y?-1:1));
  return{rows,tot,top:[...pairs.values()].sort((x,y)=>y.vol-x.vol).slice(0,2).map(p=>({name:`${corName(p.a)} and ${corName(p.b)}`,part:p.vol/tot})),from:order(rows.map(r=>r.o)),to:order(rows.map(r=>r.d))}})();
/* Weeks from the start of 2026 for the public and confidential split; days with a staking yield; days since revenue first reached a wallet */
const confFrom=Math.max(0,IW.d.findIndex(d=>d>='2026-01-05')),yFrom=Math.max(0,DL.nominal_yield.findIndex(v=>v!=null)),offFrom=Math.max(0,DL.d.findIndex(d=>d>='2025-09-22'));
const y16=DN.nominal_staking_yield_rate*.016/DN.gross_inflation_rate;
const scenRows=TH.scenarios.slice().sort((a,b)=>a.scenario_id.localeCompare(b.scenario_id)||a.capture_rate-b.capture_rate);
/* Market multiples on each idea of income, the usage test, validators by day and the ETF against issuance */
const mult=(chain,basis)=>TH.multiples.latest.find(r=>r.chain_id===chain&&r.basis===basis)||{};
const multRows=basis=>TH.multiples.latest.filter(r=>r.basis===basis&&r.multiple).sort((a,b)=>b.multiple-a.multiple);
const SCV=id=>(TH.scorecard.find(c=>c.claim_id===id)||{}).value;
const worthView=(basis,marks,xLabel,word)=>el=>{const rows=multRows(basis),tvl=c=>(LC.peers.find(p=>p.chain_id===c)||{}).tvl||0,z=d3.scaleSqrt().domain(d3.extent(rows,r=>tvl(r.chain_id))).range([20,86]);
  return VZ.bubbles(el,{points:rows.map(r=>{const x=r.basis_30d_usd*365/30,y=r.market_cap_usd;return{name:VZ.nameOf(r.chain_id),x,y,size:z(tvl(r.chain_id)),color:VZ.hueOf(r.chain_id),on:r.chain_id==='near',pos:r.chain_id==='near'?'left':r.chain_id==='avalanche'?'right':'top',tip:`<div class="lcc-tip-head">${VZ.nameOf(r.chain_id)}</div><div class="lcc-tip-row"><span>${xLabel}</span><b>${fmt.usd(x)}</b></div><div class="lcc-tip-row"><span>Market cap</span><b>${fmt.usd(y)}</b></div><div class="lcc-tip-row"><span>Multiple</span><b>${r.multiple.toFixed(r.multiple<100?1:0)}×</b></div><div class="lcc-tip-row"><span>TVL</span><b>${fmt.usd(tvl(r.chain_id))}</b></div>`}}),lines:marks.map((q,k)=>({ratio:q,label:k?`${fmt.int(q)}×`:`${fmt.int(q)}× ${word}`})),xLabel,yLabel:'Market cap',height:480})};
const worthSql=basis=>`select chain_id,\n       basis_30d_usd * 365 / 30 as income_a_year_usd,\n       multiple,\n       multiple * basis_30d_usd * 365 / 30 as market_cap_usd\nfrom gold.fct_valuation_multiples_daily\nwhere date_day = date '${TH.multiples.asOf}' and basis = '${basis}'\n  and multiple is not null\norder by multiple desc;`;
const worthRows=basis=>()=>({cols:['chain_id','income_a_year_usd','multiple','market_cap_usd'],rows:multRows(basis).map(r=>[r.chain_id,r.basis_30d_usd*365/30,r.multiple,r.market_cap_usd])});
const VD=LC.validatorsDaily,EA=TH.etfAbsorption;
const r2=v=>v==null?'–':(v<0&&Math.abs(v)>=.005?'−':'')+Math.abs(v).toFixed(2);
/* The largest correlation that chance alone gives, 19 times in 20, between two unrelated series of n pairs (the
   two-sided 5% bound for Pearson's r; 1.96 + 2.4/df stands in for Student's t and is within 0.01 of it from df 10) */
const rBound=n=>{const df=n-2;if(!(df>0))return 1;const t=1.96+2.4/df;return t/Math.sqrt(df+t*t)};
const idx=a=>a.map(v=>v==null?null:v/a[0]*100);
const vdN=VD.d.length-1,vdPeak=d3.maxIndex(VD.validators),vd60=Math.max(0,vdN-60);
/* Six more questions: swap sizes, the revenue wallets, locked NEAR, Chain Signatures, liquid staking and freshness */
const MO=LC.more,SZ=MO.sizeMonth,SZM=MO.sizeMonths,WH=MO.walletHeld,LK=MO.locked,SG=MO.signerWeeks,LSM=MO.lstMonths,FR=MO.freshness;
/* All-route volume by asset group, as NEAR's dashboard splits it: by day, and as shares of each full month. Other
   assets are what the five named groups leave. */
const AG=MO.assetGroupsDaily,AG_SETS=[['stables','Stablecoins','#3f6fe8'],['btc','Bitcoin','#0f9a8a'],['zec','Zcash','#e0a02a'],['eth','Ether','#d9658f'],['near','NEAR','#00b37a'],['other','Other assets','#8b918f']];
const agOther=i=>Math.max(0,(AG.vol[i]||0)-(AG.stables[i]||0)-(AG.btc[i]||0)-(AG.zec[i]||0)-(AG.eth[i]||0)-(AG.near[i]||0));
const agPart=k=>ix=>{let n=0,v=0;for(const i of ix){n+=k==='other'?agOther(i):AG[k][i]||0;v+=AG.vol[i]||0}return v?n/v:null};
const AGM=(()=>{const by=new Map();AG.d.forEach((d,i)=>{const m=d.slice(0,8)+'01';if(!by.has(m))by.set(m,[]);by.get(m).push(i)});
  const full=[...by.entries()].filter(([m,ix])=>ix.length===new Date(Date.UTC(+m.slice(0,4),+m.slice(5,7),0)).getUTCDate()).map(([m,ix])=>({m,...Object.fromEntries(AG_SETS.map(([k])=>[k,agPart(k)(ix)]))}));
  const now=full[full.length-1]||{},ago=full.find(r=>r.m===`${+String(now.m).slice(0,4)-1}${String(now.m).slice(4)}`)||null;
  return{full,now,ago,through:AG.d[AG.d.length-1]}})();
const agRead=`Volume on every route, confidential included, split by asset as NEAR's dashboard does. Each dollar of a swap is counted once, so these shares cannot be set beside the 1Click tabs, which count an asset whenever it is on either side. Stablecoins are USDT, USDC and ten smaller ones; Bitcoin includes Bitcoin bridged to NEAR, and wrapped Bitcoin on other chains is in other assets.`;
const agSql=(period,where)=>`select ${period},\n       sum(volume_usd) filter (where symbol in (${STABLES})) / sum(volume_usd) as stablecoins,\n       sum(volume_usd) filter (where symbol = 'BTC') / sum(volume_usd) as bitcoin,\n       sum(volume_usd) filter (where symbol = 'ZEC') / sum(volume_usd) as zcash,\n       sum(volume_usd) filter (where symbol in ('ETH', 'WETH')) / sum(volume_usd) as ether,\n       sum(volume_usd) filter (where symbol in ('NEAR', 'wNEAR')) / sum(volume_usd) as near\nfrom gold.fct_dune_intents_asset_daily${where?`\nwhere ${where}`:''}\ngroup by 1\norder by 1;`;
const SCC=id=>TH.scorecard.concat(TH.open||[]).find(c=>c.claim_id===id)||{},whyNot=c=>String(c.test||'').replace(/^Not (testable|settled):\s*/,'').replace(/\.$/,'').replace(/^./,m=>m.toUpperCase());
const BANDS=[['under_100','Under $100','#b9c1bd'],['100_to_1k','$100 to $1,000','#a9c0f5'],['1k_to_10k','$1,000 to $10,000','#7f9fee'],['10k_to_100k','$10,000 to $100,000','#3f6fe8'],['100k_and_over','$100,000 and over','#1f3f9e']];
const szOf=(b,k)=>(SZ.find(r=>r.band===b)||{})[k]||0,szBig=k=>(szOf('10k_to_100k',k)+szOf('100k_and_over',k))/d3.sum(SZ,r=>r[k]);
const szFrom=Math.max(0,SZM.m.indexOf(MIX.m[mixFrom]));
const WALLETS=[['buybacks.multisignature.near','Buyback wallet','#00a874'],['fefundsadmin.sputnik-dao.near','Front-end fund','#3f6fe8'],['1csfundsadmin.sputnik-dao.near','1Click fund','#7f62e0']];
const whNow=d3.sum(Object.values(WH.accounts),v=>lastOf(v)||0);
const unlockEvent=LC.events.find(e=>/Genesis allocations finish/i.test(e.title));
const LST_HUES={stNEAR:'#3f6fe8',LiNEAR:'#00a874',rNEAR:'#d97f2e'},lstTokens=Object.keys(LSM.tokens).sort((a,b)=>(lastOf(LSM.tokens[b])||0)-(lastOf(LSM.tokens[a])||0));
const lstTotal=LSM.m.map((m,k)=>d3.sum(lstTokens,t=>LSM.tokens[t][k]||0)),lstPeak=d3.maxIndex(lstTotal),lstNow=d3.sum(MO.lstNow,r=>r.staked),lstN=LSM.m.length-1;
const frStale=FR.filter(r=>r.is_stale).length,frOk=FR.filter(r=>r.days_behind!=null&&r.days_behind<=1).length,frShown=FR.slice(0,12);
/* A reading can lack the all-routes tile for a metric. All routes are the public and the confidential ones together, so the total is then their sum. */
const scope=(s,m)=>{const at=k=>LC.scopes.find(r=>r.scope===k&&r.metric===m),r=at(s),p=at('public'),c=at('confidential');return r?r.value_usd:s==='all'&&p&&c?p.value_usd+c.value_usd:null};
const wk=d=>'Week of '+fmt.date(d);
const flows=(x,a)=>({x:x.slice(0,-1),v:a.slice(0,-1)});
const peers=LC.peers.map(p=>({...p,revY:p.revenue_30d*365/30,feesY:p.fees_30d*365/30}));
const nearP=peers.find(p=>p.chain_id==='near');
const keepNow=LC.intents30.rev/LC.intents30.fees,keepAll=LC.intentsAll.rev/LC.intentsAll.fees;
const hsp=LC.gov.find(g=>g.proposal_id===29);
const realProposals=LC.gov.filter(g=>g.voters>0&&!/test/i.test(g.title));
/* Cut-off days come from the data. Most series run to the last full day. Intents fees are final some days earlier,
   on the settled day (LC.windows.fees): a figure that reads fees after it can still be revised, so it is marked (SOFT).
   N30 is the window of the 30-day figures that are final once a day has ended, FN30 that of the fee figures, and F30,
   the settled window, that of the Market page's multiples. The Intents mix uses the window of the last Dune reading. */
const dm=d=>new Date(d+'T00:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',timeZone:'UTC'});
const since=d=>new Date(Date.parse(d+'T00:00:00Z')-30*864e5).toISOString().slice(0,10);
const sqlWin=d=>`date_day > date '${since(d)}' and date_day <= date '${d}'`;
const F30=`the 30 days to ${dm(LC.windows.fees)}`,U30=`the 30 days to ${dm(LC.windows.dune)}`,N30=`the 30 days to ${dm(DN.date_day)}`,FN30=`the 30 days to ${dm(LC.windows.feesTo)}`;
/* What can still be checked from outside: the public count's share of the dashboard's last week, and the wallets' gap to reported revenue */
const pubWeek=scope('public','volume_7d')/scope('all','volume_7d'),walletGap=+((LC.recon.find(r=>r.check_id==='intents_revenue_all_time_defillama_vs_wallets')||{}).diff_pct)/100;
const outsideNote=`NEAR's dashboard still splits confidential volume by chain and asset; who swapped and along which route can no longer be seen from outside. The table below lists what can still be checked.`;
/* The day settlement turned confidential: the first day more than four-fifths of volume was. Then the fee per
   $10,000 over the days from it to the newest day with fees, and over the 30 days before it. Fees after the settled
   day come from LC.soft, and the figure that reads them is marked (`fig`). */
const SW=(()=>{const D=LC.intentsDaily,S=(LC.soft||{}).fees||{d:[]},last=LC.windows.feesTo,part=i=>D.vol[i]>0&&D.pub[i]!=null?1-Math.min(D.pub[i],D.vol[i])/D.vol[i]:null;
  const fee=D.d.map((d,i)=>{const k=S.d.indexOf(d);return D.fees[i]!=null?D.fees[i]:k<0?null:S.fee[k]});
  const at=D.d.findIndex((d,i)=>part(i)>=0.8),end=D.d.filter(d=>d<=last).length;if(at<0||at>=end)return null;
  const rate=(a,b)=>{let f=0,v=0;for(let i=a;i<b;i++)if(fee[i]!=null){f+=fee[i];v+=D.vol[i]||0}return v?f/v*1e4:null};
  const after=rate(at,end),before=rate(Math.max(0,at-30),at),through=D.d[end-1];
  return{day:D.d[at],after,before,n:end-at,held:after>=0.9*before,through,fig:softIf(through>LC.windows.fees,`$${after.toFixed(2)}`)}})();
/* The last 120 settled days of fees and volume, for the fee per $10,000 across that day */
const FE=(()=>{const D=LC.intentsDaily,to=D.d.filter(d=>d<=LC.windows.fees).length,from=Math.max(D.pub.findIndex(v=>v!=null),to-120,0);
  return{d:D.d.slice(from,to),fee:D.fees.slice(from,to),vol:D.vol.slice(from,to)}})();
const fePer=ix=>{let f=0,v=0;for(const i of ix)if(FE.fee[i]!=null){f+=FE.fee[i];v+=FE.vol[i]||0}return v?f/v*1e4:null};
const feMarks=SW?[{d:SW.day,label:'Over 80% confidential'}]:[];
/* What an outsider can still count: the month in progress and the month before it */
const OUT=LC.outside||[],oNow=OUT[OUT.length-1]||{},oPrev=OUT[OUT.length-2]||{};
const outsideRows=()=>{const sum=chk('intents_volume_30d_dune_assets_vs_tile'),ago=`in ${monthName(oPrev.m)}`,now=`in ${monthName(oNow.m)} so far`;return[
  ['Revenue','holds','On chain',`Wallet receipts are within ${fmt.pct(walletGap,1)} of DefiLlama's count of the same wallets.${CHECK.open?` Since ${monthName(CHECK.from)} the wallets received ${fmt.pct(1-CHECK.paid/CHECK.booked,1)} less than NEAR's own revenue series books (see <a href="#wallet-check">Revenue</a>).`:''}`],
  ['Volume, all routes','risk',"NEAR's own figure",`Its page and its dashboard share one source. NearBlocks' count of public routes covered ${fmt.pct(pubWeek,0)} of the seven days to ${dm(LC.windows.dune)}.`],
  ['Volume by chain and asset','risk',"NEAR's dashboard only",`It splits all routes, confidential included${sum.status==='agree'?`, and on the reading of ${dm(LC.windows.duneRead)} its assets added up to its all-route total`:''}.`],
  ['Swaps','pending','Public routes only',`NearBlocks counted ${fmt.compact(oNow.swaps)} a day ${now}, against ${fmt.compact(oPrev.swaps)} ${ago}.`],
  ...(oNow.chain_txns!=null&&oPrev.chain_txns!=null?[['Transactions','holds','On chain',`The public chain counted ${fmt.compact(oNow.chain_txns)} transactions a day sent to the Intents contract ${now}, against ${fmt.compact(oPrev.chain_txns)} ${ago}. ${oNow.chain_txns>=oPrev.chain_txns?'This count did not fall with the switch; it':'It'} measures activity, not dollars.`]]:[]),
  ['Users','pending','1Click only',`The Explorer counted ${fmt.compact(oNow.senders)} senders a day ${now}, against ${fmt.compact(oPrev.senders)} ${ago}. NearBlocks' accounts went from ${fmt.compact(oPrev.accounts)} a day to ${fmt.compact(oNow.accounts)}.`]]};
const chk=id=>LC.recon.find(r=>r.check_id===id)||{};
/* Value held in Intents, as NEAR's dashboard reports it: public and confidential balances by day, and from 2026 the
   wrapped NEAR among them in dollars and in NEAR at the day's price, beside the NEAR in the Bitwise fund's wallets. */
const TV=MO.intentsTvlDaily,TVA=MO.intentsTvlAssets||[],tvName=s=>({wNEAR:'NEAR',ZEC:'Zcash',BTC:'Bitcoin',WBTC:'wrapped Bitcoin',ETH:'Ether'})[s]||s;
const CAP=(()=>{const n=TV.d.length-1,tot=i=>(TV.pub[i]||0)+(TV.conf[i]||0),day=TV.d[n],yr=TV.d.indexOf(`${+day.slice(0,4)-1}${day.slice(4)}`);
  const lastAt=a=>a.reduce((k,v,i)=>v!=null?i:k,-1),nf=Math.max(0,TV.near.findIndex(v=>v!=null)),nn=Math.max(0,lastAt(TV.near)),ef=TV.etf.findIndex(v=>v!=null),en=lastAt(TV.etf);
  let peak=nf;for(let i=nf;i<=nn;i++)if(TV.near[i]>TV.near[peak])peak=i;
  const wn=chk('intents_wnear_dune_tvl_vs_holdings'),pub=chk('intents_public_tvl_dune_vs_defillama'),pool=chk('intents_pool_dune_total_vs_chain');
  let both=0,above=0;TV.d.forEach((_,i)=>{if(TV.near[i]!=null&&TV.etf[i]!=null){both++;if(TV.near[i]>TV.etf[i])above++}});
  /* DefiLlama's row for NEAR Intents over the public part, by month: the run of newest months whose median sits inside the
     check's limit, and the range of the months before it. Before that run the row is no second source for the pool. */
  const rowHist=(()=>{const M=(MO.intentsRowMonthly||[]).filter(r=>r.n>=7&&r.part!=null),tol=(pub.tolerance_pct||0)/100;let k=M.length;
    while(k>0&&Math.abs(M[k-1].part-1)<=tol)k--;const old=M.slice(0,k);
    return old.length&&k<M.length&&tol?{lo:d3.min(old,r=>r.part),hi:d3.max(old,r=>r.part),until:lastOf(old).m,from:M[k].m,tol}:null})();
  return{day,now:tot(n),conf:TV.conf[n]/tot(n),confFrom:TV.d[Math.max(0,TV.conf.findIndex(v=>v>0))],ago:yr<0?null:tot(yr),
    nf,first:{day:TV.d[nf],part:TV.near_usd[nf]/tot(nf),near:TV.near[nf]},near:TV.near[nn],nearDay:TV.d[nn],nearPart:TV.near_usd[nn]/tot(nn),peak:{day:TV.d[peak],near:TV.near[peak]},
    etf:en<0?null:TV.etf[en],etfDay:en<0?null:TV.d[en],etfFrom:ef<0?null:TV.d[ef],both,above,top:!!TVA[0]&&TVA[0].symbol==='wNEAR',
    wnGap:wn.status==='agree'?wn.diff_pct/100:null,pubGap:pub.status==='agree'?pub.diff_pct/100:null,rowHist,
    pool:pool.value_a>0&&pool.value_b>0?{dash:pool.value_a,chain:pool.value_b,gap:pool.diff_pct/100,tol:pool.tolerance_pct/100,ok:pool.status!=='differs'}:null}})();
const capRead=`The dollar value of every balance held in Intents, public and confidential, as NEAR's dashboard reports it by day. ${CAP.pool?`${CAP.pool.ok?'The total is checked on chain':'The total does not agree with the chain'}: the intents.near contract held ${fmt.usd(CAP.pool.chain)} against the dashboard's ${fmt.usd(CAP.pool.dash)}, ${fmt.pct(CAP.pool.gap,1)} apart${CAP.pool.ok?'':`, beyond the ${fmt.pct(CAP.pool.tol,0)} allowed`}. The split into public and confidential is NEAR's own figure.`:`The total and its split into public and confidential are NEAR's own figures.`} What the pool holds, its main tokens read from the chain at each month end, and how it compares with NEAR's DeFi are on <a href="#intents-pool">Capital</a>.`;
const capSql=(period,where)=>`select ${period},\n       last(tvl_usd order by date_day) filter (where scope = 'public') as public_usd,\n       last(tvl_usd order by date_day) filter (where scope = 'confidential') as confidential_usd\nfrom gold.fct_dune_intents_tvl_daily${where?`\nwhere ${where}`:''}\ngroup by 1\norder by 1;`;
/* What would change the page's reading: six tests, the figure each stands at and its bar. Four are scorecard claims
   and keep the scorecard's bars. Two are measured here: 1Click's volume over three months against the three before,
   and the fee across the switch to confidential routes. Close means within 15% of the bar. */
const SCR=id=>TH.scorecard.find(c=>c.claim_id===id)||{};
const OCQ=(()=>{const D=MO.oneclickDaily,by=new Map();D.d.forEach((d,i)=>{const m=d.slice(0,8)+'01',r=by.get(m)||{m,n:0,vol:0};r.n++;r.vol+=D.vol[i]||0;by.set(m,r)});
  const days=m=>new Date(Date.UTC(+m.slice(0,4),+m.slice(5,7),0)).getUTCDate(),full=[...by.values()].filter(r=>r.n===days(r.m)),now=full.slice(-3),then=full.slice(-6,-3),sum=a=>d3.sum(a,r=>r.vol);
  if(then.length<3)return null;
  const top=now.reduce((a,b)=>b.vol>a.vol?b:a);
  return{now:sum(now),then:sum(then),chg:sum(now)/sum(then)-1,top,last:now[2],carried:top.vol-sum(then)/3>0.5*(sum(now)-sum(then)),from:then[0].m,mid:now[0].m,to:`${now[2].m.slice(0,8)}${String(days(now[2].m)).padStart(2,'0')}`}})();
const TRIP=(()=>{const N=['none','one','two','three','four','five','six'],near=(v,bar)=>Math.abs(v-bar)<=0.15*Math.abs(bar),rows=[];
  const vol=SCR('volume_stayed_above_2bn_a_month'),one=SCR('fees_depend_on_one_partner'),zec=SCR('zcash_is_on_a_fifth_of_volume'),low=ueDone.slice(-3).reduce((a,b)=>b.vol<a.vol?b:a);
  if(vol.value!=null)rows.push({id:'volume_stayed_above_2bn_a_month',what:'Volume on all routes',to:'intents-volume',st:vol.value<vol.threshold?'crossed':near(vol.value,vol.threshold)?'close':'holds',fig:fmt.usd(vol.value,2),
    text:`The lowest of the last three complete months, ${monthName(low.m)}. A month under ${fmt.usd(vol.threshold,0)}, the scorecard's bar, would end the growth reading.`});
  if(QR.now&&QR.then)rows.push({id:'capture_is_rising',what:"NEAR's share of fees",to:'revenue-drivers',st:QR.now.share<QR.then.share?'crossed':near(QR.now.share,QR.then.share)?'close':'holds',fig:fmt.pct(QR.now.share,1),
    text:`What NEAR's wallets received of all fees over the last three complete months, against ${fmt.pct(QR.then.share,1)} over the three before. Falling back under that would mean a shrinking part of what Intents charges reaches the wallets.`});
  if(one.value!=null){const st=one.value>=one.threshold?'against':near(one.value,one.threshold)?'close':'holds';rows.push({id:'fees_depend_on_one_partner',what:"One partner's share of 1Click's fees",to:'who-pays',st,fig:fmt.pct(one.value,1),
    text:`${chName(CH.top)}'s share of 1Click's app fees over the last three complete months. More than ${one.threshold===0.5?'half':fmt.pct(one.threshold,0)} counts as dependence on one partner${st==='against'?', so this already stands against the case. If that partner moved its flow, most of the fees would go with it':''}.`})}
  if(SW)rows.push({id:'fee_per_10k_since_the_switch',what:'The fee since confidential routes took over',to:'how-confidential',st:!SW.held?'crossed':SW.n<30?'early':'holds',fig:SW.fig,
    text:`Fee per $10,000 swapped over the ${SW.n} days from ${fmt.date(SW.day)}, against $${SW.before.toFixed(2)} over the 30 days before. Under nine-tenths of the earlier figure would mean confidential volume pays less${SW.n<30?`; ${SW.n} days are too few to settle it`:''}.`});
  if(OCQ)rows.push({id:'oneclick_volume_three_months_on_three',what:'The volume that pays, through 1Click',to:'which-volume-pays',st:OCQ.chg<=0?'crossed':near(OCQ.now,OCQ.then)?'close':'holds',fig:`${OCQ.chg>=0?'+':'−'}${fmt.pct(Math.abs(OCQ.chg),1)}`,
    text:`1Click volume over the last three complete months against the three before.${OCQ.chg>0&&OCQ.carried?` ${monthName(OCQ.top.m)} made most of the rise, at ${fmt.usd(OCQ.top.vol,2)}${OCQ.top!==OCQ.last?`; ${monthName(OCQ.last.m)} was ${fmt.usd(OCQ.last.vol,2)}`:''}.`:''} A fall here would cut fees even if total volume grew, because 1Click is where most fees are charged.`});
  if(zec.value!=null)rows.push({id:'zcash_is_on_a_fifth_of_volume',what:"Zcash's part of 1Click volume",to:'where-swaps-go',st:zec.value>=zec.threshold?'against':near(zec.value,zec.threshold)?'close':'holds',fig:fmt.pct(zec.value,1),
    text:`Share of 1Click volume with Zcash on one side over the last three complete months. ${zec.threshold===0.2?'A fifth':fmt.pct(zec.threshold,0)} is the scorecard's bar for leaning on one privacy coin. Counted once per dollar on all routes, Zcash was ${fmt.pct(AGM.now.zec,1)} of ${monthName(AGM.now.m)}'s volume.`});
  const c={holds:0,close:0,early:0,against:0,crossed:0};rows.forEach(r=>c[r.st]++);const bad=c.against+c.crossed,parts=[];
  if(c.close)parts.push(`${N[c.close]} ${c.close===1?'is':'are'} close to ${c.close===1?'its':'their'} bar`);
  if(c.early&&SW)parts.push(`${N[c.early]} ${c.early===1?'has':'have'} ${SW.n} days of data`);
  if(bad)parts.push(`${N[bad]} ${bad===1?'stands':'stand'} against the case`);
  const list=parts.length>1?`${parts.slice(0,-1).join(', ')} and ${parts[parts.length-1]}`:parts[0]||'',head=N[c.holds][0].toUpperCase()+N[c.holds].slice(1);
  return{rows,c,f:`${head} of ${N[rows.length]} tests ${c.holds===1?'holds':'hold'} with room${list?`; ${list}`:''}`,
    STAMP:{holds:['holds','Holds'],close:['notyet','Close'],early:['pending','Early'],against:['risk','Against'],crossed:['risk','Crossed']}}})();
const tripRead=`Each row is something this page's reading rests on, the figure it stands at today and what would change it. Four are claims from the scorecard and keep its bars; two are measured here: 1Click's volume over three months against the three before, and the fee since confidential routes took over. A row is close when its figure is within 15% of its bar, and early when fewer than 30 days stand behind it.`;
const tripQuery=`-- Four tests are scorecard claims and keep its bars; two are measured here\nselect claim_id as test, value, threshold as bar\nfrom gold.fct_thesis_scorecard\nwhere claim_id in ('volume_stayed_above_2bn_a_month', 'capture_is_rising',\n                   'fees_depend_on_one_partner', 'zcash_is_on_a_fifth_of_volume')${OCQ?`\nunion all\nselect 'oneclick_volume_three_months_on_three',\n       sum(volume_usd) filter (where date_day >= date '${OCQ.mid}') / sum(volume_usd) filter (where date_day < date '${OCQ.mid}') - 1,\n       0\nfrom gold.fct_intents_1click_daily\nwhere date_day between date '${OCQ.from}' and date '${OCQ.to}'`:''}${SW?`\nunion all\nselect 'fee_per_10k_since_the_switch',\n       10000 * sum(fees_usd) filter (where date_day >= date '${SW.day}') / sum(volume_usd) filter (where date_day >= date '${SW.day}'),\n       9000 * sum(fees_usd) filter (where date_day < date '${SW.day}') / sum(volume_usd) filter (where date_day < date '${SW.day}')\nfrom gold.fct_intents_daily\nwhere date_day >= date '${SW.day}' - interval 30 day\n  and date_day <= date '${SW.through}'`:''}\norder by 1;`;
const tripView=el=>{el.innerHTML=`<div class="tw"><table class="t chk trip"><thead><tr><th>What the reading rests on</th><th>Today</th><th>What would change it</th></tr></thead><tbody>${TRIP.rows.map(r=>`<tr><td><a href="#${r.to}">${r.what}</a></td><td><b class="fig">${r.fig}</b><span class="stamp ${TRIP.STAMP[r.st][0]}">${TRIP.STAMP[r.st][1]}</span></td><td>${r.text}</td></tr>`).join('')}</tbody></table></div>`};
const numWord=n=>['no','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve'][n]||String(n);
const lastMonth=(()=>{const e=new Date(LC.asOf+'T00:00:00Z'),next=new Date(+e+864e5),end=next.getUTCDate()===1?e:new Date(Date.UTC(e.getUTCFullYear(),e.getUTCMonth(),0));return{start:end.toISOString().slice(0,8)+'01',end:end.toISOString().slice(0,10),name:end.toLocaleDateString('en-GB',{month:'long',timeZone:'UTC'})}})();
const hspPassed=!!hsp&&['Timelock','Executed','Succeeded'].includes(hsp.status);
const rebate=LC.events.find(e=>/rebate removed/i.test(e.title));
/* ============================================================================================
   THE DEVELOPERS PAGE'S FIGURES. Every number its findings, cards, gauges and readings print is
   worked out here from LC.developers, so they agree with each other and with the charts. An
   author is a GitHub account with a commit on a repository's main branch in a week, counted per
   repository and with bots not removed, so authors are never added across repositories. "Now" is
   the newest half of the weeks held (26 of 52) and "before" is the half before it.
   ============================================================================================ */
const DEVS=(()=>{
  const V=LC.developers,C=V.core,n=C.d.length,half=Math.floor(n/2),HUE='#c9932a',HUE2='#4f7fe8';
  const one=v=>v.toFixed(1),whole=v=>String(Math.round(v)),tw=v=>Number.isInteger(v)?String(v):v.toFixed(1),pct=v=>fmt.pct(Math.abs(v),0);
  const cap=s=>s.charAt(0).toUpperCase()+s.slice(1),list=a=>a.length<2?a.join(''):`${a.slice(0,-1).join(', ')} and ${a[a.length-1]}`;
  const ord=k=>{const v=k%100,s=['th','st','nd','rd'];return k+(s[(v-20)%10]||s[v]||s[0])},PLACE=['','first','second','third','fourth','fifth','sixth','seventh','eighth'];
  const halves=a=>{const now=a.slice(-half),was=a.slice(-2*half,-half);return{now:d3.mean(now),before:d3.mean(was),typNow:d3.median(now),typBefore:d3.median(was)}};
  const core=halves(C.core),mpc=halves(C.mpc);core.chg=core.now/core.before-1;mpc.chg=mpc.now/mpc.before-1;
  const level=Math.abs(core.chg)<V.noise,typical=h=>h.typNow===h.typBefore?`${tw(h.typNow)} in a typical week in both`:`${tw(h.typNow)} in a typical week, ${tw(h.typBefore)} before`;
  const D={V,C,half,HUE,HUE2,one,whole,core,mpc,level,typical,f:{},ans:{},read:{},sql:{},spec:{},view:{},key:{}};
  /* ---- Question 1: the core client and the Chain Signatures node ---- */
  D.f.core=`About ${numWord(Math.round(core.now))} authors a week commit to NEAR's core client, ${level?'level with':core.chg<0?'fewer than in':'more than in'} the half-year before (${one(core.now)} against ${one(core.before)}).`;
  D.ans.core=[one(core.now),'authors a week on the core client'];
  D.read.core=marked=>`The core client had ${one(core.now)} authors a week over the newest ${half} weeks and ${one(core.before)} over the ${half} before. Chance alone moves such a gap by about ${fmt.pct(V.noise,0)}, so this is ${level?'level':'more than chance'}. The Chain Signatures node ${one(mpc.now)===one(mpc.before)?`held at ${one(mpc.now)}`:`went from ${one(mpc.before)} to ${one(mpc.now)}`}. ${marked?`The marks are the ${numWord(V.versions.length)} protocol versions that reached mainnet in the year.`:`${cap(numWord(V.versions.length))} protocol versions reached mainnet in the year.`} Who signs for Chain Signatures is on the <a href="#s-security">Security</a> page, and how much it is used on the <a href="#s-usage">Usage</a> page.`;
  D.sql.core=x=>`-- Authors with a commit each week on NEAR's core client and on the Chain Signatures node, by full week (weeks start on Sunday)\nselect week_start,\n       max(authors_default_branch) filter (where repo = 'near/nearcore') as core_client_authors,\n       max(authors_default_branch) filter (where repo = 'near/mpc') as chain_signatures_authors\nfrom gold.fct_dev_activity_weekly\nwhere repo in ('near/nearcore', 'near/mpc')\n  and week_start between date '${x[0]}' and date '${x[x.length-1]}'\ngroup by 1\norder by 1;`;
  D.marks=(()=>{const out=[],lastX=C.d[n-1];V.versions.forEach(v=>{const prev=out[out.length-1];if(prev&&Date.parse(v.day)-Date.parse(prev.day)<=7*864e5)prev.to=v.version;else out.push({day:v.day,from:v.version,to:v.version})});
    return out.filter(m=>m.day>=C.d[0]).map(m=>({d:m.day>lastX?lastX:m.day,label:m.from===m.to?`v${m.from}`:`v${m.from}–${m.to}`}))})();
  D.spec.core=()=>({type:'line',x:C.d,series:[{name:'Core client',values:C.core,color:HUE},{name:'Chain Signatures node',values:C.mpc,color:HUE2}],marks:D.marks,yFmt:v=>String(Math.round(v)),tipFmt:v=>`${v} author${v===1?'':'s'}`,tipDate:wk,height:320});
  D.rows={};
  /* ---- Question 2: the core client beside six other chains'. One repository for each chain, so levels are soft;
     a direction is printed only where it holds on all three ways of cutting the year, and no rank is printed ---- */
  const NAME={solana:'Solana (Agave)',sui:'Sui',ethereum:'Ethereum (go-ethereum)',aptos:'Aptos',near:'NEAR (nearcore)',avalanche:'Avalanche',ton:'TON'},POSS={solana:"Solana's",sui:"Sui's",ethereum:"Ethereum's",aptos:"Aptos's",near:"NEAR's",avalanche:"Avalanche's",ton:"TON's"};
  const nameOf=c=>NAME[c]||cap(c),poss=c=>POSS[c]||`${cap(c)}'s`;
  const P=V.peers,me=P.find(q=>q.chain==='near'),others=P.filter(q=>q.chain!=='near'),cuts=q=>[q.change,q.change_13,q.change_first];
  const lost=others.filter(q=>q.change<=-0.2).sort((a,b)=>a.change-b.change),gained=others.filter(q=>q.change>=0.1).sort((a,b)=>b.change-a.change);
  const always=others.filter(q=>Math.max(...cuts(q))<=-1/6),mixed=others.filter(q=>Math.min(...cuts(q))<0&&Math.max(...cuts(q))>0),nearMove=Math.max(...cuts(me).map(Math.abs));
  const ranks=['a52','now','a13','a4'].map(k=>1+P.filter(q=>q[k]>me[k]).length),rLo=Math.min(...ranks),rHi=Math.max(...ranks);
  D.peers={P,me,others,lost,gained,always,mixed,ranks};
  D.f.peers=`${lost.length?cap(numWord(lost.length)):'None'} of ${numWord(others.length)} other chains' core clients lost a fifth or more of their weekly authors in a year; NEAR's ${level?'held level at':me.change<0?`lost ${pct(me.change)}, to`:`gained ${pct(me.change)}, to`} ${one(me.now)}.`;
  D.ans.peers=[`${lost.length} of ${others.length}`,"other chains' core clients lost a fifth or more of their authors"];
  D.key.peers=`NEAR's at ${one(me.now)} authors a week`;D.key.peersTable=`${lost.length} of ${others.length} lost a fifth or more`;
  D.read.peers=`Authors a week on each chain's main node software over the newest ${half} weeks. ${always.length?`${list(always.map(q=>poss(q.chain)))} lost a sixth or more of ${always.length>1?'their':'its'} authors however the year is cut`:'No other client lost a sixth of its authors however the year is cut'}${mixed.length?`, ${list(mixed.map(q=>poss(q.chain)))} rose or fell with the cut`:''}, and NEAR's moved by ${fmt.pct(nearMove,0)} at most. Levels do not compare cleanly: some repositories hold more than the node and some chains have other clients. ${rLo===rHi?`NEAR's place among the ${numWord(P.length)} is ${PLACE[rLo]} on every span`:`So no rank is printed: NEAR's place among the ${numWord(P.length)} moves between ${PLACE[rLo]} and ${PLACE[rHi]}`}.`;
  D.read.peersTable=`Authors a week over the newest ${half} weeks and over the ${half} before, with the change between them. For NEAR's client, chance alone moves such a change by about ${fmt.pct(V.noise,0)}; the same test was not run for the others.`;
  D.sql.peers=`-- Authors a week on each chain's main node software: the newest ${half} full weeks against the ${half} before\nselect ecosystem as chain, repo,\n       round(avg(authors_default_branch) filter (where week_start >= date '${C.d[n-half]}'), 1) as authors_a_week,\n       round(avg(authors_default_branch) filter (where week_start <  date '${C.d[n-half]}'), 1) as authors_a_week_before,\n       round(100 * (avg(authors_default_branch) filter (where week_start >= date '${C.d[n-half]}')\n                  / avg(authors_default_branch) filter (where week_start <  date '${C.d[n-half]}') - 1)) as change_pct\nfrom gold.fct_dev_activity_weekly\nwhere repo_group = 'protocol'\n  and week_start between date '${C.d[0]}' and date '${V.last}'\ngroup by 1, 2\norder by 3 desc;`;
  D.rows.peers=()=>({cols:['chain','repo','authors_a_week','authors_a_week_before','change_pct'],rows:P.map(q=>[q.chain,q.repo,+q.now.toFixed(1),+q.before.toFixed(1),Math.sign(q.change)*Math.round(Math.abs(100*q.change))])});
  D.view.peers=el=>{hbars(el,P.map(q=>({label:nameOf(q.chain),value:+q.now.toFixed(1)})),{fmtV:one,color:HUE,labelWidth:190,emphasis:nameOf('near')});el.classList.add('rk-stack')};
  D.view.peersTable=el=>{el.innerHTML=`<div class="tw"><table class="t"><thead><tr><th>Chain and repository</th><th class="num">${half} weeks before</th><th class="num">Newest ${half} weeks</th><th class="num">Change</th></tr></thead><tbody>${P.map(q=>`<tr><td>${q.chain==='near'?`<b>${nameOf(q.chain)}</b>`:nameOf(q.chain)}<br><small>${q.repo}</small></td><td class="num">${one(q.before)}</td><td class="num"><b class="fig">${one(q.now)}</b></td><td class="num">${fmt.signedPct(q.change,0)}</td></tr>`).join('')}</tbody></table></div>`};
  /* ---- Question 4: contracts deployed on chain. NearBlocks' count, which it does not document. The periods it is
     set against are fixed days held in the exporter, and are named here by their own dates ---- */
  const Dp=V.deploys,ch=V.chain,rec=V.record,daysIn=(a,b)=>Math.round((Date.parse(b)-Date.parse(a))/864e5)+1;
  const summerText=`in the ${daysIn(V.summer[0],V.summer[1])} days to ${dm(V.summer[1])}`,baseText=`from ${fmt.month(V.base[0])} to ${fmt.month(V.base[1])}`,stayed=ch.last30>2*ch.base;
  D.chain={Dp,ch,sub:`${one(ch.summer)} ${summerText}; ${one(ch.base)} ${baseText}`,marks:[{d:V.step,label:'Step'},...(rebate?[{d:rebate.event_date,label:'Rebate ends'}]:[])]};
  D.sql.chainNb='select date_day, new_contracts_v3 as contracts_deployed\nfrom gold.fct_chain_daily\nwhere new_contracts_v3 is not null order by 1;';
  D.f.chain=`Contracts deployed on NEAR ran at ${whole(ch.last30)} a day over the last 30 days, against ${one(ch.summer)} ${summerText}.`;
  D.ans.chain=[whole(ch.last30),'contracts deployed a day, last 30 days'];
  D.read.chain=`NearBlocks' count of contracts deployed, which it does not document. It rose in the week of ${dm(V.step)}${stayed?' and stayed up':' and has since fallen back'}${ch.accounts_after<=1.1*ch.accounts_before?'; new accounts did not':''}. ${cap(baseText)} it ran at ${one(ch.base)} a day. ${ch.code_per_contract>=0.95?'Nearly every deployment is different code, so this is not one program copied, but one tool making fresh builds would look the same. ':''}On NearBlocks' older counts ${monthName(rec.month)} was ${rec.rank_code===1?'the highest':`the ${ord(rec.rank_code)} highest`} of ${rec.months} months for distinct code and the ${ord(rec.rank_new)} for new contracts.`;
  D.spec.chain=()=>({type:'bar',x:Dp.d,series:[{name:'Contracts deployed',values:Dp.n,color:HUE}],yFmt:v=>fmt.compact(v,0),tipFmt:v=>fmt.int(v),height:320});
  /* The same question from NEAR's public BigQuery dataset, when the warehouse holds it: each deploy, the accounts
     given code and the accounts that signed for it, so the count is documented and says how many accounts are
     behind it. An account that takes up code already on chain copies one program and is counted apart.
     NearBlocks' count then becomes the second chart, kept for its longer history. */
  const BD=(LC.more.bigquery||{}).deploys,bf=BD&&BD.facts,bq=bf&&bf.days_now===30&&bf.days_first===30&&bf.deploys_first>0?bf:null;
  if(bq){const Bc=BD.cols,rose=bq.signers_now>=2*bq.signers_first&&bq.signers_now>=5,ks=Object.keys(Bc);
    D.chain.bq={sql:BD.sql,cols:Bc,facts:bq};
    D.read.chainNb=D.read.chain;D.key.chainNb=`${whole(ch.last30)} a day over the last 30 days, ${one(ch.summer)} ${summerText}`;
    D.f.chain=`Code was deployed ${whole(bq.deploys_now)} times a day over the last 30 days, by ${whole(bq.signers_now)} accounts a day; in the 30 days from ${dm(bq.first_day)} it was ${one(bq.deploys_first)} times, by ${one(bq.signers_first)}.`;
    D.ans.chain=[whole(bq.deploys_now),`deploys a day over the last 30 days, signed by ${whole(bq.signers_now)} accounts a day`];
    D.key.chain=`${whole(bq.deploys_now)} deploys a day, signed by ${whole(bq.signers_now)} accounts`;
    D.read.chain=`Deploys a day, the accounts that signed one and the accounts that took up code already on chain; the week and month views average them. Over the last 30 days ${whole(bq.deploys_now)} deploys a day put code on ${whole(bq.given_now)} accounts and were signed by ${whole(bq.signers_now)}; in the 30 days from ${dm(bq.first_day)} it was ${one(bq.deploys_first)}, ${one(bq.given_first)} and ${one(bq.signers_first)}. ${rose?'So the rise is not one account at work, though a launchpad whose users sign for themselves would look the same.':'Few accounts are behind them.'}${bq.shared_now>=1?` Another ${whole(bq.shared_now)} accounts a day took up code already on chain, against ${whole(bq.shared_first)}: those copy one program and are not counted as deploys.`:''}`;
    D.spec.chainBq=()=>({type:'line',x:Bc.date_day,series:[{name:'Deploys',values:Bc.deploys,color:HUE},{name:'Accounts that signed a deploy',values:Bc.accounts_signing,color:HUE2},{name:'Accounts that took up code already on chain',values:Bc.accounts_taking_shared_code,color:'#8b918f'}],yFmt:v=>fmt.compact(v,0),tipFmt:v=>fmt.int(v),height:320});
    D.rows.chainBq=()=>({cols:ks,rows:Bc.date_day.map((d,i)=>ks.map(k=>Bc[k][i]))});}
  /* ---- The header, the home tile and the closing note: each names only what the page now shows ---- */
  D.blurb=`Who works on NEAR's core software, how that compares with ${numWord(others.length)} other chains, and whether new code is reaching the chain. These are counts of GitHub accounts and of contracts, not revenue: a weak signal, so no claim rests on this page. An author is a GitHub account with a commit that week.`;
  D.tile=`${level?'Level with':core.chg<0?`${pct(core.chg)} fewer than in`:`${pct(core.chg)} more than in`} the half-year before; ${numWord(lost.length)} of ${numWord(others.length)} other chains' core clients lost a fifth or more.`;
  D.kp=[['Core client, authors a week',one(core.now)],['Chain Signatures, authors a week',one(mpc.now)],bq?['Deploys a day',whole(bq.deploys_now)]:['Contracts deployed a day',whole(ch.last30)]];
  D.limits=[
   "This page does not count NEAR's developers. The standard count is Electric Capital's, which counts each developer once across an ecosystem; it is not in the data here.",
   "It tracks NEAR's core client and the Chain Signatures node, and one repository for each other chain, so it compares node software, not ecosystems.",
   'An author is an account in one repository in one week. Bots are not removed, and a person in two repositories counts twice.',
   "The code behind NEAR Intents' swap service is not in a tracked repository.",
   bq?'The accounts that sign deploys are counted here and not named, so who they are cannot be told.':'Who deploys the contracts counted on chain is not recorded here.',
  ];
  return D;
})();
const walletChk=chk('intents_revenue_all_time_defillama_vs_wallets'),walletAll=walletChk.value_b,pageAll=chk('intents_revenue_all_time_defillama_vs_page_monthly').value_b;
const circShare=LC.latest.circulating/LC.latest.supply,capBasis=`NEAR's market cap counts ${fmt.pct(circShare,1)} of supply, because it treats the Foundation's liquid NEAR as circulating, while the other chains use their own reported supply. So multiples of market cap are not like for like.`;
document.querySelectorAll('[data-asof]').forEach(e=>{e.textContent=fmt.date(LC.asOf)});
/* The 30 days to the newest full day on one ruler, each day at its own price: what NEAR's wallets received, every fee
   charged on Intents, and what the NEAR minted cost, as it was and at 1.6% a year. The multiples are the NEAR minted
   less the NEAR burned over the NEAR the wallets received; `be` is the price at which the same dollars would buy it all. */
const BILL=(()=>{const k16=.016/DN.gross_inflation_rate,need=DN.minted_30d_near-DN.burn_30d_near,need16=DN.minted_30d_near*k16-DN.burn_30d_near,rec=DN.revenue_inflow_30d_usd,recN=DN.revenue_inflow_30d_near;
  return{rec,fees:LC.intents30.fees,iss:DN.minted_30d_usd,iss16:DN.minted_30d_usd*k16,mult:need/recN,mult16:need16/recN,avg:DN.minted_30d_usd/DN.minted_30d_near,close:scen('current','measured').price_usd,model:scen('current','measured').breakeven_volume_multiple,model16:scen('hsp029_end_state','measured').breakeven_volume_multiple,be:rec/need,be16:rec/need16}})();
/* The share of new NEAR on the newest full day. `R` and `B` are its two parts in points, printed so that they add
   up to the headline as shown. `peak` is its highest reading since the last NEAR bought with USDC left the 30-day
   window, with the change in the dollars received between that day and now. `q` and `qBefore` are the scorecard's
   measure: the mean of three 30-day readings, the newest 90 days and the 90 before. `total` is how fast total supply
   grows, since only the burned part leaves it. `cut` is the first day on the chart when the NEAR minted fell to under 60% of its usual. */
const SHARE=(()=>{const T=Math.round(DN.offset_share*1000)/10,R=Math.round(DN.revenue_inflow_30d_near/DN.minted_30d_near*1000)/10,n=DL.d.length-1,
  lastBuy=lastOf(LC.more.walletEvents.filter(e=>e.event==='bought_with_usdc').map(e=>e.d).sort())||DL.d[offFrom],
  from=new Date(+new Date(lastBuy+'T00:00:00Z')+30*864e5).toISOString().slice(0,10);
  let pk=n;DL.d.forEach((d,i)=>{if(d>=from&&DL.offs[i]>DL.offs[pk])pk=i});
  const mean3=i=>d3.mean([0,30,60],k=>DL.offs[i-k]),total=DN.gross_inflation_rate*(1-DN.burn_30d_near/DN.minted_30d_near),
    cut=(()=>{const D=LC.daily;for(let i=Math.max(30,D.d.findIndex(d=>d>=DL.d[offFrom]));i<D.d.length;i++){const usual=d3.median(D.minted.slice(i-30,i));if(D.minted[i]!=null&&usual&&D.minted[i]<.6*usual)return D.d[i]}return null})();
  return{R,B:Math.round((T-R)*10)/10,lastBuy,peak:DL.offs[pk],peakDay:DL.d[pk],dUsd:DL.revenue_usd[n]/DL.revenue_usd[pk]-1,q:mean3(n),qBefore:mean3(n-90),total,cut,
    marks:[...(cut&&cut>=DL.d[offFrom]?[{d:cut,label:'Issuance halved'}]:[]),{d:lastBuy,label:'Last USDC swapped for NEAR'}],
    read:`Each bar is a 30-day reading: the NEAR the wallets received and the NEAR burned as gas, as shares of the NEAR created in those 30 days. Over the last 90 days the share was ${fmt.pct(mean3(n),1)}, against ${fmt.pct(mean3(n-90),1)} over the 90 before, the scorecard's test. It falls when NEAR's price rises, because fees are earned in dollars. Until ${monthName(lastBuy.slice(0,8)+'01')} ${lastBuy.slice(0,4)} fees arrived as USDC and were swapped for NEAR in lumps, so those bars run early or late. What is left after both is on <a href="#burn">Supply</a>.`}})();
/* NEAR's own monthly revenue series, from revenue.near.org, against what the Intents contract paid the wallets, counted
   on arrival. `from` is the first month of the unbroken run, up to now, in which the series is more than 5% above the
   receipts; `booked`, `paid` and `gap` cover that run. `before` is how far apart the two were between the first full
   month of payments and the month before the run. `lines` covers the months, from the first full one, in which the
   1Click fee lines naming the wallets stayed within 3% of what the wallets received. `qi` is NEAR's own year-to-date
   rate for quote improvement times the year's settled fees. */
const CHECK=(()=>{const P=LC.more.pageMonthly,R=LC.more.receivedDaily,F=LC.more.feeLinesDaily,ID=LC.intentsDaily,
    byMonth=X=>{const m=new Map();X.d.forEach((d,i)=>{const k=d.slice(0,8)+'01';m.set(k,(m.get(k)||0)+d3.sum(Object.values(X.by),v=>v[i]||0))});return m},
    recM=byMonth(R),feeM=byMonth(F),months=P.m,page=P.usd,got=months.map(m=>recM.get(m)||0),sum=(a,i,j)=>d3.sum(a.slice(i,j));
  let k=months.length;while(k>0&&got[k-1]>0&&page[k-1]/got[k-1]-1>.05)k--;
  const first=months.findIndex(m=>m>R.d[0]);let j=first;while(j<months.length&&feeM.get(months[j])&&Math.abs(feeM.get(months[j])/got[j]-1)<=.03)j++;
  const ratios=months.slice(first,j).map((m,i)=>feeM.get(m)/got[first+i]),open=k<months.length,booked=sum(page,k),paid=sum(got,k),
    year=LC.asOf.slice(0,4),cap=(w,mech)=>d3.sum(LC.capture.filter(c=>c.time_window===w&&(!mech||c.mechanism===mech)),c=>c.capture_rate),
    qi=cap('ytd','quote_improvement')*d3.sum(ID.d,(d,i)=>d.slice(0,4)===year?ID.fees[i]||0:0),
    table=Math.max(.01,d3.max(LC.recon.filter(r=>r.check_id==='intents_revenue_near_page_wallets_vs_transfers'),r=>+r.diff_pct)||0);
  return{months,run:{page:months.map((_,i)=>sum(page,0,i+1)),got:months.map((_,i)=>sum(got,0,i+1))},open,from:months[k],booked,paid,gap:booked-paid,
    before:Math.abs(sum(page,first,k)-sum(got,first,k))/sum(page,first,k),first:months[first],last:months[k-1],all:1-d3.sum(got)/d3.sum(page),
    lines:ratios.length?{lo:d3.min(ratios),hi:d3.max(ratios),to:months[j-1],fee:d3.sum(months.slice(first,j),m=>feeM.get(m)),got:sum(got,first,j)}:null,capAll:cap('all_time'),qi,table}})();
/* What the revenue wallets hold on the newest day and how it came to be there: its value at that day's price, the
   average price it was received at, its share of supply and of a day's minting, the NEAR bought with USDC, the NEAR
   moved between the wallets and the NEAR sent out. `whole` is true when the balance equals what came in less what was
   sent out, so nothing is staked or lent. `daily` is the first day of the unbroken run of days on which NEAR arrived. */
const HELD=(()=>{const W=LC.more.walletDaily,N=LC.more.inflowNearDaily,E=LC.more.walletEvents,D=LC.daily,n=W.d.length-1,
    day=W.d.map((_,i)=>d3.sum(Object.values(W.by),v=>v[i]||0)),now=day[n],px=lastOf(D.price.filter(v=>v!=null)),
    of=k=>E.filter(e=>e.event===k),near=a=>d3.sum(a,e=>e.near),bought=of('bought_with_usdc'),out=of('sent_out'),moved=of('moved_between_wallets'),
    got=d3.sum(N.near),gone=SCV('revenue_wallets_keep_their_near'),whole=Math.abs(now-(got-near(out)))/now<.001,
    daily=(()=>{let i=N.d.length-1;while(i>0&&N.near[i-1]>0&&new Date(N.d[i])-new Date(N.d[i-1])===864e5)i--;return N.d[i]})(),
    none=`none is burned${whole?' or staked':''}`;
  return{d:W.d,day,date:W.d[n],now,gone,whole,none,daily,marks:[...(bought.length?[{d:bought[0].d,label:'First USDC swapped for NEAR'},{d:lastOf(bought).d,label:'Last USDC swapped for NEAR'}]:[]),...out.map(e=>({d:e.d,label:`${fmt.compact(e.near,0)} sent out`}))],
    read:`The three revenue wallets hold ${fmt.compact(now,2)} NEAR (${fmt.usd(now*px)} on ${dm(W.d[n])}), as much as the chain creates in ${Math.round(now/(DN.minted_30d_near/30))} days. ${fmt.pct(gone,1)} of what they received has left; ${none}. Because the NEAR is held and not burned, it still counts in supply and could be sold; the scorecard counts against the case if more than ${fmt.pct(SCC('revenue_wallets_keep_their_near').threshold,0)} leaves. Since ${monthName(daily)} ${daily.slice(0,4)} the fees arrive as NEAR, so no purchase can be seen.`}})();
/* What reaches the token: dollars the Intents contract paid NEAR's wallets, counted on the day they arrived, beside
   the gas burned at each day's price. `months` are the complete months (the first holds the days from the first
   payment); `q` and `qBefore` are the newest three complete months of receipts and the three before; `d30` is the 30
   days to the newest full day. */
const REACH=(()=>{const R=LC.more.receivedDaily,D=LC.daily,at=new Map(D.d.map((d,i)=>[d,i])),rec=R.d.map((_,i)=>d3.sum(Object.values(R.by),v=>v[i]||0)),
    burn=R.d.map(d=>{const i=at.get(d);return i==null||D.burn[i]==null||D.price[i]==null?0:D.burn[i]*D.price[i]}),
    roll=v=>{const m=new Map();R.d.forEach((d,i)=>{const k=d.slice(0,8)+'01';if(k<=lastMonth.start)m.set(k,(m.get(k)||0)+v[i])});return m},
    recM=roll(rec),burnM=roll(burn),months=[...recM.keys()].sort(),n=months.length,sum3=i=>d3.sum(months.slice(i-3,i),m=>recM.get(m)),last=months[n-1],
    to=DN.date_day,from=new Date(+new Date(to+'T00:00:00Z')-29*864e5).toISOString().slice(0,10),d30=d3.sum(R.d,(d,i)=>d>=from&&d<=to?rec[i]:0),
    q=sum3(n),qBefore=sum3(n-3),paid=rec.filter(v=>v>0).length;
  return{d:R.d,rec,burn,months,recM,lastRec:recM.get(last),lastBurn:burnM.get(last),share:recM.get(last)/(recM.get(last)+burnM.get(last)),q,qBefore,d30,
    read:`Each bar is what the Intents contract paid NEAR's three revenue wallets, in dollars on the day it arrived, with the gas burned that day on top. The last three full months brought ${fmt.usd(q,2)}, ${q>=qBefore?`${(q/qBefore).toFixed(1)} times`:`${fmt.pct(1-q/qBefore,0)} less than`} the three before, and ${N30} brought ${fmt.usd(d30,2)}. Gas burned was ${fmt.pct(burnM.get(last)/(recM.get(last)+burnM.get(last)),0)} of what reached the token in ${lastMonth.name}${recM.get(last)>4*burnM.get(last)?', so nearly all of it depends on one product':''}. What share of all fees the wallets receive is on <a href="#revenue-drivers">Intents</a>.`}})();
const monthRev=REACH.months.map(m=>[m,REACH.recM.get(m)]);
/* Month by month from the first full month of payments: what each wallet received, the 1Click fee lines naming it,
   and the part of the receipts a fee line matches (never more than the wallet received). `allNear` is the first full
   month in which NEAR arrived on every day, so all of the revenue came as NEAR. `part` is a wallet's share of the last
   complete month's money with no fee line, and `own` how much of that wallet's receipts its own fee lines cover. */
const LINES=(()=>{const R=LC.more.receivedDaily,F=LC.more.feeLinesDaily,W=Object.keys(R.by),key=d=>d.slice(0,8)+'01',
    roll=(X,w)=>{const m=new Map();X.d.forEach((d,i)=>m.set(key(d),(m.get(key(d))||0)+((X.by[w]||[])[i]||0)));return m},
    got=Object.fromEntries(W.map(w=>[w,roll(R,w)])),fee=Object.fromEntries(W.map(w=>[w,roll(F,w)])),months=[...new Set(R.d.map(key))].sort().filter(m=>m>R.d[0]),
    hit=(w,m)=>Math.min(fee[w].get(m)||0,got[w].get(m)||0),miss=(w,m)=>Math.max((got[w].get(m)||0)-(fee[w].get(m)||0),0),
    matched=months.map(m=>d3.sum(W,w=>hit(w,m))),unmatched=months.map(m=>d3.sum(W,w=>miss(w,m))),i=months.indexOf(lastMonth.start),
    fees=new Map(TH.unitEconomics.map(u=>[u.m,u.fees])),allNear=months.find(m=>m>HELD.daily),j=months.indexOf(allNear),at=k=>({hit:matched[k]/fees.get(months[k]),miss:unmatched[k]/fees.get(months[k])});
  return{months,matched,unmatched,i,j,allNear,share:matched[i]/(matched[i]+unmatched[i]),then:j>=0&&j<i?at(j):null,now:at(i),
    part:w=>miss(w,lastMonth.start)/unmatched[i],own:w=>(fee[w].get(lastMonth.start)||0)/(got[w].get(lastMonth.start)||1)}})();
/* Why a record month paid for less: by month from the first in which all revenue arrived as NEAR, the dollars the
   wallets received, NEAR's average price and the NEAR received, each set to 100 in that first month. `paidFor` is a
   month's dollars over what that month's minting cost at each day's price; `twin` is the earlier month, at least three
   back, whose share is nearest the last month's, kept only when the two are within a point and the dollars differ by
   more than twice. */
const IDX=(()=>{const N=LC.more.inflowNearDaily,D=LC.daily,key=d=>d.slice(0,8)+'01',roll=(d,v)=>{const m=new Map();d.forEach((x,i)=>{if(v[i]!=null)m.set(key(x),(m.get(key(x))||0)+v[i])});return m},
    near=roll(N.d,N.near),cost=roll(D.d,D.d.map((_,i)=>D.minted[i]!=null&&D.price[i]!=null?D.minted[i]*D.price[i]:null)),pxSum=roll(D.d,D.price),pxN=roll(D.d,D.price.map(v=>v==null?null:1)),
    months=REACH.months.filter(m=>m>=LINES.allNear),usd=months.map(m=>REACH.recM.get(m)),nr=months.map(m=>near.get(m)),pr=months.map(m=>pxSum.get(m)/pxN.get(m)),
    ix=a=>a.map(v=>v/a[0]*100),n=months.length-1,last=months[n],paidFor=m=>REACH.recM.get(m)/cost.get(m),
    twin=REACH.months.slice(0,-3).filter(m=>m>REACH.d[0]).map(m=>({m,gap:Math.abs(paidFor(m)-paidFor(last))})).sort((a,b)=>a.gap-b.gap)[0],
    pair=twin&&twin.gap<.01&&REACH.recM.get(last)/REACH.recM.get(twin.m)>2?twin.m:null,chg=a=>a[n]/a[n-1]-1;
  return{months,usd:ix(usd),near:ix(nr),price:ix(pr),n,last,px:m=>pxSum.get(m)/pxN.get(m),record:REACH.recM.get(last)>=d3.max(REACH.months,m=>REACH.recM.get(m)),
    read:`Three measures, each set to 100 in ${fmt.month(months[0])}, the first full month when all revenue arrived as NEAR: dollars received, NEAR's average price and NEAR received. From ${monthName(months[n-1])} to ${monthName(last)} the dollars went ${upDown(chg(usd))}, the price ${upDown(chg(pr))} and the NEAR received ${upDown(chg(nr))}. At a higher price the same dollars are fewer NEAR.${pair?` ${monthName(last)}'s dollars were ${(REACH.recM.get(last)/REACH.recM.get(pair)).toFixed(1)} times ${monthName(pair)}'s, yet each was about the same share of what that month's new NEAR cost: ${fmt.pct(paidFor(last),1)} and ${fmt.pct(paidFor(pair),1)}.`:''}`}})();
/* The checks of the revenue figure, side by side: what is compared, the two figures, how far apart, and what it shows */
const CHECKS=(()=>{const tbl=LC.recon.filter(r=>r.check_id==='intents_revenue_near_page_wallets_vs_transfers');
  return[{id:'transfers_against_defillama',what:"Transfers into the wallets against DefiLlama's revenue",a:walletAll,b:walletChk.value_a,figs:`${fmt.usd(walletAll,2)} against ${fmt.usd(walletChk.value_a,2)}`,apart:`${(+walletChk.diff_pct).toFixed(1)}%`,ok:walletChk.status==='agree',note:"Confirms the count and nothing more: DefiLlama takes its figure from NEAR's own query of the same wallets."},
    {id:'wallet_table_against_transfers',what:"The wallet table on NEAR's revenue page against the transfers",a:d3.sum(tbl,r=>r.value_a),b:d3.sum(tbl,r=>r.value_b),figs:`${fmt.compact(d3.sum(tbl,r=>r.value_a),2)} NEAR against ${fmt.compact(d3.sum(tbl,r=>r.value_b),2)} NEAR`,apart:`${CHECK.table.toFixed(2)}%`,ok:tbl.every(r=>r.status==='agree'),note:"Two sources, NEAR's revenue page and the chain. The figure is the widest gap for any one wallet."},
    ...(CHECK.lines?[{id:'fee_lines_against_receipts',what:`1Click fees that name the wallets against what they received, ${fmt.month(CHECK.first)} to ${fmt.month(CHECK.lines.to)}`,a:CHECK.lines.fee,b:CHECK.lines.got,figs:`${fmt.usd(CHECK.lines.fee,2)} against ${fmt.usd(CHECK.lines.got,2)}`,apart:fmt.pct(Math.abs(1-CHECK.lines.fee/CHECK.lines.got),1),ok:true,note:`Two sources, the Explorer and the chain. Month by month those fees were ${fmt.pct(CHECK.lines.lo,0)} to ${fmt.pct(CHECK.lines.hi,0)} of the receipts.`}]:[]),
    ...(CHECK.open?[{id:'near_series_against_receipts',what:`The revenue NEAR reports against what the wallets received, since ${monthName(CHECK.from)} ${CHECK.from.slice(0,4)}`,a:CHECK.booked,b:CHECK.paid,figs:`${fmt.usd(CHECK.booked,2)} against ${fmt.usd(CHECK.paid,2)}`,apart:fmt.pct(1-CHECK.paid/CHECK.booked,1),ok:false,note:"Two sources, NEAR's revenue page and the chain. No cause has been published."}]:[])]})();
const checksView=el=>{el.innerHTML=`<div class="tw"><table class="t chk trip"><thead><tr><th>What is compared</th><th>Apart</th><th>The two figures, and what the check shows</th></tr></thead><tbody>${CHECKS.map(r=>`<tr><td>${r.what}</td><td><b class="fig">${r.apart}</b><span class="stamp ${r.ok?'holds':'risk'}">${r.ok?'Agree':'Differ'}</span></td><td>${r.figs}. ${r.note}</td></tr>`).join('')}</tbody></table></div>`};
/* What this page's reading rests on: each test, the figure it stands at today and what would change it. One row is
   a scorecard claim with its bar, two are measured here against the scorecard's bars, and two have no bar and are
   only watched. The break-even test is Supply's, so it is not repeated here. */
const RTRIP=(()=>{const N=['none','one','two','three','four','five','six'],near=(v,bar)=>Math.abs(v-bar)<=0.15*Math.abs(bar),rows=[],
    keep=SCR('revenue_wallets_keep_their_near'),bar=SCC('revenue_reaches_the_wallets').threshold||.1,all=Math.abs(CHECK.all);
  rows.push({id:'near_series_against_receipts',what:"The revenue NEAR reports against what its wallets received",to:'wallet-check',st:all>bar?'against':near(all,bar)?'close':'holds',fig:fmt.pct(all,1),
    text:`How far the revenue on NEAR's revenue page stands from what its wallets received, all time${CHECK.open?`; since ${monthName(CHECK.from)} it is ${fmt.pct(1-CHECK.paid/CHECK.booked,1)}`:''}. More than ${fmt.pct(bar,0)} apart, the scorecard's bar, counts against the case${all>bar?', so this already does':''}.`});
  if(keep.value!=null)rows.push({id:'revenue_wallets_keep_their_near',what:'NEAR sent out of the wallets',to:'wallet-use',st:keep.value>keep.threshold?'crossed':near(keep.value,keep.threshold)?'close':'holds',fig:fmt.pct(keep.value,1),
    text:`Share of the NEAR the wallets received that has left them. More than ${fmt.pct(keep.threshold,0)}, the scorecard's bar, would mean the revenue does not stay beside the token.`});
  rows.push({id:'share_of_new_near_90_days',what:'New NEAR received or burned, last 90 days',to:'issuance-share',st:SHARE.q<SHARE.qBefore?'crossed':near(SHARE.q,SHARE.qBefore)?'close':'holds',fig:fmt.pct(SHARE.q,1),
    text:`The share over the last 90 days, against ${fmt.pct(SHARE.qBefore,1)} over the 90 before. Falling under that would mean revenue is losing ground to issuance.`});
  rows.push({id:'receipts_with_a_fee_line',what:'Receipts matched to a 1Click fee',to:'revenue-sources',st:'watch',fig:fmt.pct(LINES.share,0),
    text:`Share of ${lastMonth.name}'s receipts that match a 1Click fee naming the wallets${CHECK.lines?`; it was ${fmt.pct(CHECK.lines.lo,0)} to ${fmt.pct(CHECK.lines.hi,0)} until ${fmt.month(CHECK.lines.to)}`:''}. It shows how much of the revenue can still be traced to a fee.`});
  if(ueCur&&!ueCur.complete&&ueCur.capture!=null)rows.push({id:'share_of_fees_month_so_far',what:"NEAR's share of fees, month so far",to:'revenue-drivers',st:'watch',fig:fmt.pct(ueCur.capture,1),
    text:`${monthName(ueCur.m)} so far, on ${ueCur.n_days} settled days, against ${fmt.pct(ueNow.capture,1)} in ${monthName(ueNow.m)}. A lasting fall would lower every figure on this page.`});
  const c={holds:0,close:0,against:0,crossed:0,watch:0};rows.forEach(r=>c[r.st]++);const bad=c.against+c.crossed,barred=rows.length-c.watch,ok=c.holds+c.close,parts=[],cap=s=>s[0].toUpperCase()+s.slice(1);
  if(c.close)parts.push(`${N[c.close]} of them ${c.close===1?'is':'are'} close to ${c.close===1?'its':'their'} bar`);
  if(bad)parts.push(`${N[bad]} already ${bad===1?'stands':'stand'} against the case`);
  if(c.watch)parts.push(`${N[c.watch]} more ${c.watch===1?'is':'are'} watched without a bar`);
  const D=DN.date_day,M=lastMonth.start;
  return{rows,ok,barred,bad,words:N,f:`${cap(N[ok])} of the ${N[barred]} tests under this page ${ok===1?'holds':'hold'}${parts.length?`; ${parts.length>1?`${parts.slice(0,-1).join(', ')} and ${parts[parts.length-1]}`:parts[0]}`:''}`,STAMP:{...TRIP.STAMP,watch:['pending','Watched']},
    read:`Each row is something this page's reading rests on, the figure it stands at today and what would change it. ${cap(N[barred])} ${barred===1?'is a claim from the scorecard, with its bar':'are claims from the scorecard, with its bars'}; the others have no bar and are only watched. A row is marked close when its figure is within 15% of its bar. Each name links to the question that shows it. The volume needed for revenue to match issuance is tested on <a href="#net-issuance">Supply</a>.`,
    sql:`-- Three tests are scorecard claims: one is read from the scorecard and two are worked out again from their tables.
-- ${ueCur&&!ueCur.complete?'The last two have':'The last has'} no bar
with paid as (
  select date_day, account_id, sum(case when asset_id = 'nep141:17208628f84f5d6ad33f0da3bbbeb27ffcb398eac501a31bd6ad2011e36133a1' then amount_token else amount_usd end) as usd
  from gold.fct_wallet_transfers
  where account_id in (select distinct account_id from gold.fct_revenue_inflows_daily)
    and direction = 'in' and counterparty_id = 'intents.near'
    and asset_id in ('native:near', 'nep141:wrap.near', 'nep141:17208628f84f5d6ad33f0da3bbbeb27ffcb398eac501a31bd6ad2011e36133a1')
    and date_day <= date '${LC.asOf}'
  group by 1, 2
), lines as (
  select recipient as account_id, sum(fee_usd) as usd
  from gold.fct_intents_1click_fee_recipient_daily
  where is_in_daily_run and date_trunc('month', date_day) = date '${M}'
  group by 1
), month_paid as (
  select account_id, sum(usd) as usd from paid where date_trunc('month', date_day) = date '${M}' group by 1
)
select claim_id as test, value, threshold as bar
from gold.fct_thesis_scorecard
where claim_id = 'revenue_wallets_keep_their_near'
union all
select 'near_series_against_receipts',
       1 - (select sum(usd) from paid) / (select sum(revenue_usd) from gold.fct_revenue_page_monthly), ${bar}
union all
select 'share_of_new_near_90_days',
       avg(offset_share) filter (where date_day in (date '${D}', date '${D}' - 30, date '${D}' - 60)),
       avg(offset_share) filter (where date_day in (date '${D}' - 90, date '${D}' - 120, date '${D}' - 150))
from gold.fct_net_dilution_daily
union all
select 'receipts_with_a_fee_line', sum(least(coalesce(l.usd, 0), p.usd)) / sum(p.usd), null
from month_paid p left join lines l on l.account_id = p.account_id${ueCur&&!ueCur.complete?`
union all
select 'share_of_fees_month_so_far', sum(revenue_usd) / sum(fees_usd), null
from gold.fct_intents_daily
where not is_fee_revenue_provisional and date_trunc('month', date_day) = date '${ueCur.m}'`:''}
order by 1;`}})();
const weeks=IW.d.map((d,i)=>({d,x:IW.vol[i],y:IW.rev[i],size:IW.fees[i]||1}));
const bpsOf=p=>p.y/p.x*1e4;
const bpsNow=d3.median(weeks.slice(-6).map(bpsOf)),bpsSummer=d3.median(weeks.filter(p=>p.d>='2026-06-01'&&p.d<'2026-09-01').map(bpsOf));
/* Each week as a bubble on diagonals of one take rate; a tab of the question on what NEAR keeps */
const takeView=el=>{el.innerHTML=legend([['linear-gradient(90deg,var(--chart-mark),#00b37a)','Older to recent','grad'],['#00b37a','Last six weeks'],])+'<div></div>';const six=weeks.slice(-6).map(p=>p.d);return VZ.diagonalScatter(el.lastChild,{points:weeks.filter(p=>p.x>0&&p.y>=5000).map(p=>({...p,kind:six.includes(p.d)?2:p.d>='2026-02-23'?1:0,tip:`<div class="lcc-tip-head">Week of ${fmt.date(p.d)}</div><div class="lcc-tip-row"><span>Volume</span><b>${fmt.usd(p.x)}</b></div><div class="lcc-tip-row"><span>Revenue</span><b>${fmt.usd(p.y)}</b></div><div class="lcc-tip-row"><span>Revenue per $10,000</span><b>$${bpsOf(p).toFixed(2)}</b></div>`})),lines:[{ratio:1e-4,label:'$1 per $10,000'},{ratio:2.5e-4,label:'$2.50'},{ratio:5e-4,label:'$5'},{ratio:1e-3,label:'$10'}],xLabel:'Volume in the week',yLabel:'Revenue in the week',height:440})};
const issuedVal=LCC.issuanceValue();
/* A chart view keeps its spec, so the Studio can show the rows behind it */
const chart=(spec)=>Object.assign((el)=>timeChart(el,spec()),{spec});
/* ONE CHART, THREE STEPS. A chart over time can be read by day, by week or by month. Its days come from the
   warehouse, and each series says how its days roll up: a flow is summed, a rate is averaged, a level takes its
   newest reading, and a share is worked out again from the period's own sums. Every view runs to the newest day.
   The week or month still in progress is drawn and marked: a total for it is a lighter bar or a dashed stretch. */
const STEP_NAME={day:'Day',week:'Week',month:'Month'};
const periodStart={week:d=>{const t=Date.parse(d+'T00:00:00Z');return new Date(t-((new Date(t).getUTCDay()+6)%7)*864e5).toISOString().slice(0,10)},month:d=>d.slice(0,8)+'01'};
const periodEnd={day:p=>p,week:p=>new Date(Date.parse(p+'T00:00:00Z')+6*864e5).toISOString().slice(0,10),month:p=>{const t=new Date(p+'T00:00:00Z');return new Date(Date.UTC(t.getUTCFullYear(),t.getUTCMonth()+1,0)).toISOString().slice(0,10)}};
const ROLL={sum:(v,ix)=>{let s=0,n=0;for(const i of ix)if(v[i]!=null){s+=v[i];n++}return n?s:null},mean:(v,ix)=>{let s=0,n=0;for(const i of ix)if(v[i]!=null){s+=v[i];n++}return n?s/n:null},last:(v,ix)=>{for(let k=ix.length-1;k>=0;k--)if(v[ix[k]]!=null)return v[ix[k]];return null}};
/* partial is for levels, which read true on any day, so nothing is marked. head keeps a first period the data only
   partly covers. end is the last day the data covers. open says the last period is unfinished, and a series is
   open when its value there is a total so far: a sum, or its own function marked flow. */
function rollUp(d,series,g,{partial=false,head=false,end}={}){
  const bare=s=>{const{values,how,of,flow,...rest}=s;return rest},through=end||d[d.length-1];
  if(g==='day')return{x:d,through,open:false,series:series.map(s=>({...bare(s),values:s.of?d.map((_,i)=>s.of([i])):s.values}))};
  const groups=[];let cur=null;
  d.forEach((x,i)=>{const p=periodStart[g](x);if(!cur||cur.p!==p){cur={p,ix:[]};groups.push(cur)}cur.ix.push(i)});
  const first=d[0],keep=groups.filter((q,k)=>(head||partial)&&!k||q.p>=first);
  const open=!partial&&keep.length>0&&periodEnd[g](keep[keep.length-1].p)>through,total=s=>s.flow||(!s.of&&(s.how||'sum')==='sum');
  return{x:keep.map(q=>q.p),through,open,series:series.map(s=>({...bare(s),open:open&&total(s),values:keep.map(q=>s.of?s.of(q.ix):ROLL[s.how||'sum'](s.values,q.ix))}))};
}
const stepTip=g=>g==='week'?wk:g==='month'?fmt.month:fmt.date;
/* A view with the step control above it. A step that would leave under six points is not offered. */
const grained=(build,{steps=['day','week','month'],start='week'}={})=>{
  let ok=null;
  const usable=()=>ok||(ok=steps.filter(g=>g===start||build(g).x.length>=6));
  const specOf=g=>{const s=build(g);return{zoom:false,marks:[],log:false,open:false,through:null,settled:null,...s,softDays:g==='day',tipDate:s.tipDate||stepTip(g)}};
  /* Two things a view can need said: its last period is unfinished, and its newest days can still be revised */
  const noteOf=(s,g)=>{const soFar=!s.open?'':`${s.series.some(z=>z.open)?(s.type==='bar'||s.type==='stack'?'The lighter bar':'The dashed stretch'):'The last point'} is the ${g} so far, to ${dm(s.through)}.`,late=s.settled&&s.through&&s.through>s.settled;
    const soft=!late?'':g==='day'?`${s.type==='bar'||s.type==='stack'?'The lighter bars are':'The dashed stretch is'} the days after ${dm(s.settled)}, whose figures can still be revised.`:`Figures after ${dm(s.settled)} can still be revised.`;
    return[soFar,soft].filter(Boolean).join(' ')};
  const now=()=>usable().includes(view.step)?view.step:start;
  const view=el=>{
    const list=usable();let g=now();
    const top=document.createElement('div'),note=document.createElement('p'),host=document.createElement('div');top.className='gtop';note.className='gnote';el.append(top,note,host);
    let cur=specOf(g);const say=()=>{note.textContent=noteOf(cur,g);note.hidden=!note.textContent};say();
    const h=timeChart(host,cur),legend=host.querySelector('.lcc-legend');
    if(legend)top.append(legend);
    if(list.length>1){
      const bar=document.createElement('div');bar.className='gseg';bar.setAttribute('role','group');bar.setAttribute('aria-label','Time step');
      bar.innerHTML='<span class="gseg-glide" aria-hidden="true"></span>'+list.map(k=>`<button type="button" aria-pressed="${k===g}" data-g="${k}">${STEP_NAME[k]}</button>`).join('');
      /* The buttons stay in place and the card under the chosen one moves, measured again whenever the switch changes size */
      const slide=()=>{const b=bar.querySelector('[aria-pressed="true"]'),gl=bar.firstChild;if(!b||!b.offsetWidth)return;gl.style.width=b.offsetWidth+'px';gl.style.transform=`translateX(${b.offsetLeft}px)`;if(!bar.classList.contains('ready'))requestAnimationFrame(()=>requestAnimationFrame(()=>bar.classList.add('ready')))};
      const paint=()=>{bar.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.g===g));slide()};
      top.append(bar);paint();new ResizeObserver(slide).observe(bar);
      bar.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||b.dataset.g===g)return;g=view.step=b.dataset.g;paint();cur=specOf(g);h.update(cur);say();if(view.onStep)view.onStep(g,el)});
    }else top.hidden=!legend||legend.hidden;
    return{update:s=>{cur=s||specOf(g);h.update(cur);say()},redraw:()=>h.redraw(),destroy(){h.destroy();el.innerHTML=''}};
  };
  view.spec=()=>specOf(now());view.steps=usable;view.start=start;
  return view;
};
/* THE HORIZON. Years for Intents volume to reach the break-even multiple at the growth measured over the last year and
   at three round rates, today and after the cut: the rows of tools/horizon.py on the newest day with fees (THESIS.md
   prints them on the settled day), marked while that day runs past the settled day. A view of Supply's break-even
   question reads it. `key` and `read` are worked out when first read,
   after the governance figures exist. Null when the rows are missing, and then neither shows. */
const HZ=(()=>{const h=LC.more.horizon;if(!h||!h.rows||!h.rows.length)return null;
  const at=(p,s)=>h.rows.find(r=>r.pace===p&&r.scenario_id===s),m0=at('measured','current'),m1=at('measured','hsp029_end_state');if(!m0||m0.growth_a_year==null)return null;
  const g=m0.growth_a_year,PACE=['measured','plus_25_pct','plus_50_pct','plus_100_pct'],hs=m0.as_of_date>LC.windows.fees,x=r=>softIf(hs,r.breakeven_volume_multiple.toFixed(1)+'×');
  const yrs=r=>!r?'–':r.breakeven_volume_multiple<=1?'Already':r.years_to_breakeven==null?'Not reached':softIf(hs,r.years_to_breakeven.toFixed(1));
  const pace=r=>r.pace==='measured'?`${r.growth_a_year<0?'−':''}${fmt.pct(Math.abs(r.growth_a_year),0)}, as measured`:fmt.pct(r.growth_a_year,0);
  return{sql:h.sql,rows:h.rows,at,growth:g,m0,m1,
    get key(){return m0.breakeven_volume_multiple<=1?"Today's volume already breaks even":g<=0?'Volume is not growing, so at the measured pace it does not break even'
      :`About ${yrs(m0)} years at the measured ${fmt.pct(g,0)} a year${!m1?'':m1.breakeven_volume_multiple<=1?', at once after the cut':`, ${yrs(m1)} after the cut`}`},
    get read(){return `Years for Intents volume to grow to the break-even multiple, ${x(m0)} today's${m1?`, or ${x(m1)} after the cut to ${fmt.pct(GOV.capEnd,1)}, ${GOV.cutLive?'whose ramp has begun':'voted and not in force'}`:''}, at the growth measured over the last year (the 30 days to ${dm(m0.as_of_date)} against the same 30 days a year earlier) and at three round rates. The price, the fee rate and NEAR's share of fees are held as measured, so this is arithmetic, not a forecast.`},
    exact:()=>({cols:Object.keys(h.rows[0]),rows:h.rows.map(r=>Object.values(r))}),
    view:el=>{el.innerHTML=`<div class="tw"><table class="t"><thead><tr><th>Growth a year</th><th class="num">Years today</th><th class="num">Years at ${fmt.pct(GOV.capEnd,1)}</th></tr></thead><tbody>${PACE.map(p=>{const a=at(p,'current'),b=at(p,'hsp029_end_state'),r=a||b;return r?`<tr><td>${pace(r)}</td><td class="num">${yrs(a)}</td><td class="num">${yrs(b)}</td></tr>`:''}).join('')}</tbody></table></div>`}}})();
/* ============================================================================================
   THE SUPPLY PAGE'S FIGURES. Every number its headlines, cards, gauges and readings print is worked
   out here from the exported series, so they agree with each other and with the charts. The 30-day
   figures read the newest full day (`set`) and the break-even figures the newest day with fees
   (`sDay`), marked while it runs past the settled day; levels and 12-month figures read `day`.
   ============================================================================================ */
const SUP=(()=>{
  const D=LC.daily,n=D.d.length-1,M=LC.more,day=D.d[n],set=DN.date_day,sN=D.d.indexOf(set),yr=day.slice(0,4);
  const sum=(a,i,j)=>{let s=0;for(let k=Math.max(0,i);k<=j;k++)s+=a[k]||0;return s},mean=(a,i,j)=>sum(a,i,j)/(j-Math.max(0,i)+1);
  const addDays=(d,k)=>new Date(Date.parse(d+'T00:00:00Z')+k*864e5).toISOString().slice(0,10),monthAfter=d=>{const t=new Date(d+'T00:00:00Z');return new Date(Date.UTC(t.getUTCFullYear(),t.getUTCMonth()+1,1)).toISOString().slice(0,10)};
  const ev=re=>LC.events.find(e=>re.test(e.title)),dayLong=d=>new Date(d+'T00:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'long',timeZone:'UTC'}),p1=v=>Math.round(v*1000)/10;
  const WORD=['no','one','two','three','four','five','six','seven','eight','nine'],word=k=>WORD[k]||String(k),cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
  /* Figures on a waterfall: NEAR with as many digits as its size needs, and points of supply a year */
  const nearFmt=(v,d)=>fmt.compact(v,d==null?(Math.abs(v)>=1e6?2:1):d),ptsFmt=(v,d)=>d===0?+(v*100).toFixed(2)+'%':fmt.pct(v,2);

  /* NEW NEAR. Free to move, by NEAR Explorer's rule: total supply less what lockup schedules and the two Foundation
     lockup accounts still hold. A year's new NEAR is that figure less its value 365 days earlier, and it splits into
     NEAR minted less NEAR burned (the change in total supply) and NEAR unlocked (the fall in what is locked). */
  const circ=D.d.map((_,i)=>D.supply[i]!=null&&D.locked[i]!=null?D.supply[i]-D.locked[i]:null),c0=circ.findIndex(v=>v!=null);
  const year=i=>({all:circ[i]-circ[i-365],minted:D.supply[i]-D.supply[i-365],unlocked:D.locked[i-365]-D.locked[i],rate:(circ[i]-circ[i-365])/circ[i-365]});
  const now=year(n),ago=year(n-365),g1x=D.d.slice(c0+365),g1y=g1x.map((_,k)=>circ[c0+365+k]-circ[c0+k]);
  const dMint=D.d.map((_,i)=>i&&D.supply[i-1]!=null&&D.supply[i]!=null?D.supply[i]-D.supply[i-1]:null),dUnl=D.d.map((_,i)=>i&&D.locked[i-1]!=null&&D.locked[i]!=null?D.locked[i-1]-D.locked[i]:null);
  /* Lockups were still being created in the first weeks, which reads as NEAR being locked. The bars start in the month after the last such day. */
  let made=c0;D.d.forEach((d,i)=>{if(i<c0+120&&dUnl[i]!=null&&dUnl[i]<-1e6)made=i});
  const barsFrom=monthAfter(D.d[made]),b0=D.d.findIndex(d=>d>=barsFrom);
  /* The NEAR minted in each full month since January of last year, for the page's small chart */
  const mFrom=`${+yr-1}-01-01`,months=d3.rollups(D.d.map((d,i)=>[d,D.minted[i]||0]).filter(q=>q[0]>=mFrom&&periodEnd.month(q[0].slice(0,8)+'01')<=day),v=>d3.sum(v,q=>q[1]),q=>q[0].slice(0,8)+'01');

  /* THE CUT. Its day is the event's in dim_event; the last window before it ends the day before. `lev` splits the fall in the
     yearly rate of new NEAR after burn and buybacks into the part from the cut and the part from burn and buybacks. */
  const BC=M.beforeCut,cutDay=BC?BC.cut_day:null,ISS=M.issuanceDaily;
  const lev=!BC?null:(()=>{const a=BC.net_inflation_rate,aGross=BC.gross_inflation_rate,cut=aGross-DN.gross_inflation_rate,off=(DN.gross_inflation_rate-DN.net_inflation_rate)-(aGross-a);return{from:BC.date_day,a,aGross,cut,off,b:DN.net_inflation_rate,part:cut/(a-DN.net_inflation_rate)}})();
  const supSet=D.supply[sN],inNear=lev?{cut:lev.cut*supSet,next:(DN.gross_inflation_rate-.016)*supSet,wallets:DN.revenue_inflow_30d_near*365/30,burn:DN.burn_30d_near*365/30}:null;
  const cutMark=cutDay?[{d:cutDay,label:'Issuance halved'}]:[],unlockMark=unlockEvent?[{d:unlockEvent.event_date,label:'Genesis unlocks end'}]:[],hspMark=hsp&&hspPassed&&hsp.voting_end_date?[{d:hsp.voting_end_date,label:'HSP-029 passes'}]:[];

  /* WHAT COMES BACK. The 30 days to `set`: the gas fee and its burned part, what the wallets received, and
     the treasury's part, each against the NEAR minted. Then the wallets' share of minted NEAR by month this year. */
  const gas30=sum(D.gas,sN-29,sN),gasPart=gas30/DN.minted_30d_near,burnPart=DN.burn_30d_near/DN.minted_30d_near,recvPart=DN.revenue_inflow_30d_near/DN.minted_30d_near,trs30=sum(D.treasury,sN-29,sN),grew=DN.minted_30d_near-DN.burn_30d_near;
  const IN=M.inflowNearDaily,inAt=new Map(IN.d.map((d,i)=>[d,IN.near[i]||0])),flows=D.d.map((d,i)=>({d,m:D.minted[i]||0,r:inAt.get(d)||0})),part=v=>d3.sum(v,q=>q.r)/d3.sum(v,q=>q.m),span=(a,b)=>part(flows.filter(q=>q.d>=a&&q.d<=b));
  const bm=d3.rollups(flows.filter(q=>q.d.slice(0,4)===yr&&periodEnd.month(q.d.slice(0,8)+'01')<=day),part,q=>q.d.slice(0,8)+'01'),bLo=d3.least(bm,q=>q[1]),bHi=d3.greatest(bm,q=>q[1]),bLast=bm.length?lastOf(bm)[0]:null;
  const half1=bLast&&bLast>=`${yr}-06-01`?span(`${yr}-01-01`,`${yr}-06-30`):null,half2=bLast&&bLast>=`${yr}-08-01`?span(`${yr}-07-01`,periodEnd.month(bLast)):null;
  const streams=ev(/Kai-Ching/i),sI=streams?D.d.indexOf(streams.event_date):-1,fall=sI>=30&&sI+29<=n?1-mean(D.burn,sI,sI+29)/mean(D.burn,sI-30,sI-1):null;
  const rI=rebate?D.d.indexOf(rebate.event_date):-1,reb=rI>=30&&rI<n?{before:mean(D.burn,rI-30,rI-1),after:mean(D.burn,rI+1,n),sure:sum(D.burn,rI-30,rI-1)/sum(D.gas,rI-30,rI-1)}:null;
  const burnMarks=[...(streams?[{d:streams.event_date,label:'Scripted streams stop'}]:[]),...(rebate?[{d:rebate.event_date,label:'Rebate ends'}]:[])];
  /* NEAR added to supply for each NEAR the wallets bought, at the prices they paid, and its range since the NEAR began to arrive every day */
  const times=BILL.mult,times16=BILL.mult16,paidAt=DN.revenue_inflow_30d_usd/DN.revenue_inflow_30d_near,rFrom=addDays(SHARE.lastBuy,30),rv=DL.d.map((d,i)=>d>=rFrom&&DL.recv[i]>0?(1-DL.burnt[i])/DL.recv[i]:null).filter(v=>v!=null),rng={from:rFrom,lo:d3.min(rv),hi:d3.max(rv)};

  /* THE TREASURY. What it holds by day, every payout of 1M NEAR or more, and its share of the NEAR minted in each year. */
  const TR=M.treasuryDaily,pk=d3.maxIndex(TR.held),outs=M.treasuryOut.filter(r=>r.near>=1e6),paid=d3.sum(outs,r=>r.near),payDays=[...new Set(outs.map(r=>r.d))],lastPay=lastOf(payDays)||day;
  const byYear=d3.rollups(D.d.map((d,i)=>({y:d.slice(0,4),t:D.treasury[i],m:D.minted[i]})).filter(q=>q.t!=null&&q.m>0),v=>d3.sum(v,q=>q.t)/d3.sum(v,q=>q.m),q=>q.y).map(q=>q[1]);
  const tre={first:TR.d[0],peak:TR.held[pk],peakDay:TR.d[pk],outs,paid,payDays,lastPay,left:TR.held[TR.d.indexOf(lastPay)],now:lastOf(TR.held),ofSupply:paid/D.supply[D.d.indexOf(lastPay)],ofYear:paid/sum(D.minted,n-364,n),overHeld:paid/HELD.now,lo:d3.min(byYear),hi:d3.max(byYear),share30:trs30/DN.minted_30d_near,
    earlier:d3.sum(M.treasuryOut.filter(r=>r.d<payDays[0]),r=>r.near),when:payDays.length?`${payDays.map(dayLong).join(' and ')} ${lastPay.slice(0,4)}`:'',receivers:new Set(outs.map(r=>r.receiver)).size,named:outs.filter(r=>/\.multisignature\.near$/.test(r.receiver)).length,
    marks:LC.events.filter(e=>/treasury\.near pays out/i.test(e.title)).map(e=>({d:e.event_date,label:`${fmt.compact(d3.sum(outs.filter(r=>r.d===e.event_date),r=>r.near),1)} paid out`}))};
  const paidFrom=D.minted.findIndex(v=>v>0);

  /* STAKING. Three yearly rates on `set`, the two tokens' share of stake, and stake by month in three parts. */
  const Y=M.yieldDaily,yN=Y.d.length-1,SF=M.stakingFacts,liq=Y.liquid[yN],both=Y.d[Y.tokens.findIndex(v=>v===2)],liqFrom=Y.d[Y.liquid.findIndex(v=>v!=null)];
  const st={liq,before:DN.nominal_staking_yield_rate,iss:DN.gross_inflation_rate,ahead:p1(liq)-p1(DN.gross_inflation_rate),loss:SHARE.total/(1+SHARE.total),before16:y16,liq16:liq*.016/DN.gross_inflation_rate,year:SF.year_growth,part:SF.share_of_stake,still:SF.linear_still_days,etf:SF.etf_rate,both,liqFrom};
  const SM=M.stakeMonths,smAll=SM.m.map((_,i)=>(SM.etf[i]||0)+(SM.cnear[i]||0)+(SM.other[i]||0)),smFull=periodEnd.month(lastOf(SM.m))<=day,smN=SM.m.length-(smFull?1:2),cnI=SM.cnear.findIndex(v=>v>0),pools=M.supplyMap.cnear_pools;
  const stk={m:SM.m[smN],now:smAll[smN],ago:smAll[smN-12],agoM:SM.m[smN-12],cnFrom:cnI<0?null:SM.m[cnI],paidYear:sum(D.minted,n-364,n)-sum(D.treasury,n-364,n),full:smFull};

  /* LOCKED, AND WHERE THE SUPPLY SITS. The parts do not overlap, and the unlabelled rest makes them add up to total supply. */
  const lk=D.locked[n],lk2=D.locked[n-730],never=D.never[n]||0,neverFrom=D.d[D.never.findIndex(v=>v!=null)],bar=SCC('unlocks_are_behind').threshold,lkFrom=D.locked.findIndex(v=>v!=null);
  /* Staked is the newest complete epoch's count, the one figure the site prints for it (LC.validators) */
  const P=M.supplyMap,F=M.foundationReading,VAL=LC.validators,staked=VAL.total_stake_near,rest=P.supply-staked-P.exchanges-P.intents-P.bridges-P.rhea-P.revenue-P.treasury,STAKE='#5f7a8a',WNEAR='#3f6fe8';
  const map=[['Not labelled by any public source',rest,'#8b918f'],['Staked: everything else',staked-P.lst-P.etf-P.cnear,STAKE],['Exchange wallets, at most',P.exchanges,'#d97f2e'],[`Staked: ${word(lstTokens.length)} liquid staking tokens`,P.lst,STAKE],[`Staked: ${word(pools)} pools named cnear`,P.cnear,STAKE],['Inside NEAR Intents (wNEAR)',P.intents,WNEAR],['Staked: Bitwise ETF',P.etf,STAKE],['Bridged to other chains (wNEAR)',P.bridges,WNEAR],['Rhea pools and lending (wNEAR)',P.rhea,WNEAR],['Revenue wallets',P.revenue,'#00a874'],['treasury.near',P.treasury,'#00a874']].map(([label,value,color])=>({label,value,color})).sort((a,b)=>b.value-a.value);

  const s16=scen('hsp029_end_state','measured').breakeven_volume_multiple,s0=scen('current','measured').breakeven_volume_multiple,sDay=scen('current','measured').as_of_date,sShare=scen('current','measured').capture_rate,sSoft=sDay>LC.windows.fees,x0=softIf(sSoft,s0.toFixed(1)),x16=softIf(sSoft,s16.toFixed(1)),hspLine=hspPassed?'has passed its vote and has no start date':'is still at a vote';
  return{day,set,now,ago,g1x,g1y,months,dMint,dUnl,b0,barsFrom,ISS,lev,cutMark,unlockMark,hspMark,burnMarks,trs30,grew,gas30,tre,TR,paidFrom,Y,st,SM,stk,lk,lk2,never,neverFrom,lkFrom,P,map,rest,times,times16,
   f:{
    curve:`${fmt.compact(now.all,1)} NEAR was created or unlocked in the 12 months to ${dm(day)}, against ${fmt.compact(ago.all,1)} the year before${now.all<ago.all?': lockups ran out and issuance was halved':''}`,
    treasury:`Stakers are paid ${fmt.pct(1-tre.share30,0)} of new NEAR and treasury.near the rest. In ${lastPay.slice(0,4)} the treasury paid out ${fmt.compact(paid,1)} NEAR${tre.left<1e3?`, all it had received since ${tre.first.slice(0,4)}`:''}`,
    stake:`Staking pays ${fmt.pct(st.before,1)} a year before the pool's fee and issuance adds ${fmt.pct(st.iss,1)} to supply: ${liq>st.iss?'stakers gain share, NEAR that is not staked loses it':'after fees, stakers no longer gain share'}`,
    burn:`Of ${fmt.compact(DN.minted_30d_near,2)} NEAR created in the 30 days to ${dm(set)}, gas burned ${fmt.compact(DN.burn_30d_near,0)} and NEAR's revenue wallets received ${fmt.compact(DN.revenue_inflow_30d_near,0)}. That NEAR is held, not burned, so supply still grew ${fmt.pct(SHARE.total,2)} a year`,
    match:`At the ${dm(sDay)} price the wallets would receive as much NEAR as is created at ${x0} times today's Intents volume, or ${x16} times at ${CAP16}.${lev?` The ${cutDay.slice(0,4)} cut did ${fmt.pct(lev.part,0)} of the slowdown so far`:''}`,
    locked:`${fmt.compact(lk,1)} NEAR is still locked, against ${fmt.compact(lk2,1)} two years ago. ${fmt.pct(VAL.staking_ratio,0)} of supply is staked, and ${fmt.pct(rest/P.supply,0)} is in accounts no public source labels`},
   ans:{
    curve:[fmt.compact(now.all,1),`NEAR created or unlocked in the 12 months to ${dm(day)}; ${fmt.compact(ago.all,1)} in the 12 months before`],
    treasury:[fmt.compact(paid,1),`NEAR paid out by treasury.near on ${tre.when}, ${fmt.pct(tre.ofSupply,1)} of supply`],
    stake:[fmt.pct(liq,1),`a year: what liquid staking paid (stNEAR and rNEAR, 90 days to ${dm(set)}); ${fmt.pct(st.before,1)} before the pool's fee`],
    burn:[fmt.signedPct(DN.net_inflation_rate),`a year: new NEAR left outside the revenue wallets, 30 days to ${dm(set)}; supply itself grew ${fmt.pct(SHARE.total,2)}`],
    match:[`${x0}×`,`today's Intents volume for the wallets to receive as much NEAR as is created, at the ${dm(sDay)} price; ${x16}× at ${CAP16}`],
    locked:[fmt.compact(lk,1),`NEAR still locked by a schedule, ${fmt.pct(lk/D.supply[n],2)} of supply; ${fmt.compact(lk2,1)} two years ago`]},
   key:{
    newNear:`${fmt.compact(now.all,1)} in 12 months, ${fmt.compact(ago.all,1)} the year before`,
    rate:`${fmt.pct(lastOf(ISS.gross),2)} a year${lev?`, ${fmt.pct(lev.aGross,2)} before the cut`:''}`,
    balance:`${fmt.compact(tre.peak,1)} on ${dm(tre.peakDay)}, ${fmt.int(tre.left)} on ${dm(lastPay)}`,
    receivers:`${fmt.compact(paid,2)} NEAR to ${word(tre.receivers)} accounts`,
    split:`${fmt.pct(tre.share30,1)} to treasury.near`,
    yield:`${fmt.pct(st.before,1)} before fees, ${fmt.pct(liq,1)} paid, ${fmt.pct(st.iss,1)} issuance`,
    stake:`${fmt.compact(staked,1)} staked in the newest epoch, ${fmt.pct(VAL.staking_ratio,0)} of supply`,
    went:`${fmt.compact(grew,2)} added to supply, ${fmt.compact(DN.net_issuance_30d_near,2)} left outside the wallets`,
    burnWeeks:`${fmt.pct(burnPart,1)} of new NEAR burned, at least`,
    levers:lev?`${fmt.pct(lev.part,0)} of the fall came from the cut`:'',
    model:`${softIf(sSoft,fmt.signedPct(model().netRate))} at the ${dm(sDay)} close`,
    scenarios:`${x0}× today, ${x16}× at ${CAP16}`,
    locked:`${fmt.compact(lk,1)} locked, ${fmt.compact(never,1)} never moved`,
    map:`${fmt.pct(rest/P.supply,0)} not labelled`},
   read:{
    newNear:`Each bar is the NEAR that became free to move: NEAR created less NEAR burned, plus NEAR released from lockups. In the 12 months to ${dm(day)} that was ${fmt.compact(now.all,1)}, ${fmt.pct(now.rate,1)} of what circulated a year before; in the 12 months before it was ${fmt.compact(ago.all,1)}. It counts NEAR free to move, not NEAR sold.${paid?` The treasury's payouts of ${lastPay.slice(0,4)} are not added, because that NEAR was counted when it was created (see <a href="#treasury-share">who is paid the new NEAR</a>).`:''}`,
    rate:`NEAR created over the trailing 30 days, as a yearly rate on total supply.${lev?` It was ${fmt.pct(lev.aGross,2)} over the 30 days to ${fmt.date(lev.from)} and is ${fmt.pct(lastOf(ISS.gross),2)} now: the cap was halved to ${fmt.pct(LC.config.max_inflation_rate,1)} a year.`:''} The dashed line is ${CAP16}, the rate HSP-029 would ramp to over 24 months; it ${hspLine} (see <a href="#vote-to-chain">Governance</a>). Supply grows a little slower than issuance, ${fmt.pct(SHARE.total,2)} a year, because gas is burned.`,
    balance:`NEAR held by treasury.near at the end of each day. It is paid ${fmt.pct(tre.share30,0)} of every epoch's new NEAR${payDays.length?`, and before ${fmt.date(payDays[0])} ${tre.earlier?`${tre.earlier<paid/100?'only ':''}${fmt.int(tre.earlier)} NEAR had`:'no NEAR had'} ever left it. It held ${fmt.compact(tre.peak,2)} NEAR on ${dm(tre.peakDay)}, then paid out ${fmt.compact(paid,2)} on ${tre.when}: ${fmt.pct(tre.ofSupply,1)} of supply, and ${tre.overHeld.toFixed(1)} times what the revenue wallets hold. It was left with ${fmt.int(tre.left)} NEAR and`:'. It'} holds ${fmt.compact(tre.now,2)} on ${dm(day)}.`,
    receivers:`Every day on which treasury.near sent 1M NEAR or more to one account. ${tre.named?`${cap(word(tre.named))} of the receivers are accounts under multisignature.near, the name one of the revenue wallets also sits under${tre.receivers-tre.named===1?', and the other is an account with no name':''}. `:''}The data here does not show who controls them, where the NEAR went next, or whether any of it was staked or sold. No House of Stake proposal covers these payouts (see <a href="#proposals">Governance</a>).`,
    split:`The NEAR created in each period by who was paid it: validators and those who delegate to them, and treasury.near. Over the 30 days to ${dm(set)} stakers were paid ${fmt.compact(DN.minted_30d_near-trs30,2)} NEAR and the treasury ${fmt.compact(trs30,0)}, ${fmt.pct(tre.share30,1)}.`,
    yield:`Staking pays ${fmt.pct(st.before,1)} a year before the pool's fee; holders of stNEAR and rNEAR received ${fmt.pct(liq,1)} after fees; issuance adds ${fmt.pct(st.iss,1)} to supply. A staker gains ${st.ahead>0?`${st.ahead.toFixed(1)} to ${(p1(st.before)-p1(st.iss)).toFixed(1)}`:`up to ${(p1(st.before)-p1(st.iss)).toFixed(1)}`} points a year on the supply, depending on the pool's fee, and NEAR that is not staked loses ${fmt.pct(st.loss,1)} of its share. At ${CAP16} issuance the first two rates would be about ${fmt.pct(st.before16,1)} and ${fmt.pct(st.liq16,1)}. Whether the stake stayed when pay was halved is on <a href="#stake-stays">Security</a>.`,
    stake:`Each bar is the mean of a month's daily stake, in three parts: the Bitwise fund's wallets, read on chain; the ${word(pools)} pools named cnear${stk.cnFrom?`, which first appear in ${fmt.month(stk.cnFrom)}`:''}; and everything else. Who runs the cnear pools is not known. The newest epoch counts ${fmt.compact(staked,1)} NEAR staked, ${fmt.pct(VAL.staking_ratio,0)} of supply. Whether the stake stayed when pay was halved is on <a href="#stake-stays">Security</a>.${stk.full?'':' The last bar is a part month.'}`,
    went:`The 30 days to ${dm(set)}. Only burn leaves supply: of ${fmt.compact(DN.minted_30d_near,2)} NEAR created, ${fmt.compact(DN.burn_30d_near,1)} was burned as gas, so supply grew by ${fmt.compact(grew,2)}, ${fmt.pct(SHARE.total,2)} a year. The revenue wallets received ${fmt.compact(DN.revenue_inflow_30d_near,1)} NEAR and hold it, which leaves ${fmt.compact(DN.net_issuance_30d_near,2)} of new NEAR outside them, ${fmt.pct(DN.net_inflation_rate,2)} a year. How that share has moved is on <a href="#issuance-share">Revenue</a>.`,
    burnWeeks:`Gas paid in each period: the NEAR that certainly burned, and the rest of the fee. Over the 30 days to ${dm(set)} the burned part was ${fmt.pct(burnPart,1)} of the NEAR created.${fall!=null?` Burn fell ${fmt.pct(fall,0)} when two batch streams stopped on ${fmt.date(streams.event_date)}.`:''}${reb?` It went from ${fmt.int(reb.before)} NEAR a day over the 30 days before the rebate ended to ${fmt.int(reb.after)} a day since: before, at least ${fmt.pct(reb.sure,0)} of each fee burned, and now all of it does.`:''}`,
    levers:lev?`New NEAR a year, after burn and what the wallets receive, fell from ${fmt.pct(lev.a,2)} before the ${monthName(cutDay)} ${cutDay.slice(0,4)} cut to ${fmt.pct(lev.b,2)} now; the cut did ${(lev.cut*100).toFixed(2)} of the ${((lev.a-lev.b)*100).toFixed(2)} points. The cut to ${CAP16} would remove ${fmt.compact(inNear.next,1)} NEAR a year more; it is ${hspPassed?'voted, with no start date':'still at a vote'}. The multiple moves with NEAR's price: at each day's price over these 30 days it was ${times.toFixed(1)}×, not ${x0}×. The NEAR received is held, not burned, so total supply still grows.`:'',
    model:`Every input opens at its measured value for the 30 days to ${dm(set)}, with revenue turned into NEAR at the ${dm(sDay)} close, ${fmt.usd(baseline.price,2)}. The figure is NEAR created, less NEAR burned and NEAR the wallets would receive, as a yearly rate: ${softIf(sSoft,fmt.signedPct(model().netRate))} at today's volume, and zero at ${softIf(sSoft,m0.breakEven.toFixed(1))} times it. At zero the NEAR outside the wallets stops growing; supply still grows, because only burn leaves it.`,
    scenarios:`Each bar is the Intents volume at which the wallets would receive as much NEAR as is created net of burn, as a multiple of the last 30 days' volume. All are priced at the ${dm(sDay)} close, ${fmt.usd(baseline.price,2)}: ${x0}× today and ${x16}× at ${CAP16}, with the ${softIf(sSoft,fmt.pct(sShare,1))} of fees the wallets received over those 30 days. The scorecard's bar is ${SCC('a_doubling_of_volume_reaches_deflation_after_the_cut').threshold}× at ${CAP16}${SCR('a_doubling_of_volume_reaches_deflation_after_the_cut').status==='fails'?', so this counts against the case':', and this is inside it'}. At 1× or under, today's volume would be enough.`,
    locked:`NEAR still locked at the end of each day: what the lockup contracts' schedules still hold, read on chain, plus two Foundation lockup accounts. It was ${fmt.compact(lk2,1)} two years ago and is ${fmt.compact(lk,1)} on ${dm(day)}, ${fmt.pct(lk/D.supply[n],2)} of supply, ${lk/D.supply[n]<=bar?'under':'over'} the scorecard's bar of ${fmt.pct(bar,0)}.${never?` The second line is NEAR in lockups whose owners never switched transfers on: ${fmt.compact(never,2)}, unchanged since ${fmt.date(neverFrom)}. NEAR's rule for circulating supply counts it as unlocked; counted as locked, the share would be ${fmt.pct((lk+never)/D.supply[n],2)}${(lk+never)/D.supply[n]>bar?', over the bar':''}.`:''} Unlocked is not the same as sold.`,
    map:`The ${fmt.compact(P.supply,2)} NEAR of supply on ${dm(day)}, in parts that add up to the total. Staked is the newest epoch's count, ${fmt.compact(staked,1)}, ${fmt.pct(VAL.staking_ratio,0)} of supply. Exchange wallets are an upper bound: every asset in labelled exchange wallets on NEAR, at NEAR's price. The row with no label holds ordinary holders, stake in pools outside the validator set${never?`, the ${fmt.compact(never,1)} NEAR in lockups never switched on`:''} and the Foundation, whose last published holding is ${fmt.compact(F.near,0)} NEAR, on ${fmt.date(F.d)}. Nothing newer is public, so how much of supply is free to trade is not known.`},
   view:{
    went:el=>VZ.waterfall(el,[{label:'Created',value:DN.minted_30d_near,total:true,tip:`NEAR created in the 30 days to ${dm(set)}`},{label:'Burned\nas gas',short:'Burned',value:-DN.burn_30d_near,tip:'Burned as gas, at least'},{label:'Supply\ngrew by',short:'Supply\ngrew',value:grew,total:true,tip:'What total supply grew by'},{label:'Received\nand held',short:'Held',value:-DN.revenue_inflow_30d_near,tip:"Received by NEAR's revenue wallets, and held"},{label:'Left outside\nthe wallets',short:'Left',value:DN.net_issuance_30d_near,total:true,tip:'New NEAR outside the revenue wallets'}],{height:330,fmtV:nearFmt,up:'#d9584a',down:'#00a874'}),
    levers:el=>VZ.waterfall(el,[{label:`30 days to\n${fmt.date(lev.from)}`,short:fmt.month(lev.from),value:lev.a,total:true,tip:`New NEAR a year after burn and what the wallets receive, 30 days to ${fmt.date(lev.from)}`},{label:'Issuance\nhalved',short:'The cut',value:-lev.cut,tip:'Issuance halved'},{label:'Burn and\nreceipts',short:'Burn and\nreceipts',value:-lev.off,tip:'Burn and what the wallets receive took more'},{label:`30 days to\n${fmt.date(set)}`,short:fmt.month(set),value:lev.b,total:true,tip:`New NEAR a year after burn and what the wallets receive, 30 days to ${fmt.date(set)}`}],{height:330,fmtV:ptsFmt,up:'#d9584a',down:'#00a874'}),
    receivers:el=>{const short=a=>a.length>40?`${a.slice(0,8)}…${a.slice(-4)}`:a;el.innerHTML=`<div class="tw"><table class="t"><thead><tr><th>Receiver</th><th class="num">NEAR</th></tr></thead><tbody>${outs.map(r=>`<tr><td><span title="${r.receiver}" style="overflow-wrap:anywhere">${short(r.receiver)}</span><br><span style="font-size:13px;color:var(--mute)">${fmt.date(r.d)}, ${r.transfers} ${r.transfers===1?'transfer':'transfers'}</span></td><td class="num">${fmt.int(r.near)}</td></tr>`).join('')}<tr><td><b>In all</b>, ${d3.sum(outs,r=>r.transfers)} transfers</td><td class="num"><b>${fmt.int(paid)}</b></td></tr></tbody></table></div>`},
    stake:chart(()=>({type:'stack',x:SM.m,series:[{name:'Everything else',values:SM.other,color:STAKE},{name:`${cap(word(pools))} pools named cnear`,values:SM.cnear,color:'#d97f2e'},{name:'Bitwise ETF',values:SM.etf,color:VZ.ETF_HUE}],yFmt:v=>fmt.compact(v,0),tipFmt:v=>fmt.compact(v,1)+' NEAR',tipDate:fmt.month,height:320})),
    map:el=>{hbars(el,map,{fmtV:v=>`${fmt.compact(v,1)} · ${fmt.pct(v/P.supply,1)}`,labelWidth:250});el.classList.add('rk-stack')}}};
})();
/* ============================================================================================
   THE USAGE PAGE'S FIGURES. Every number its headline, cards, gauges and readings print is worked
   out here from the exported series (LC.usage and LC.daily), so they agree with each other and
   with the charts. "Now" is the 30 days to the newest day, "six months earlier" the 30 days that
   ended 180 days before it (the scorecard's windows) and "a year earlier" the 30 days that ended
   365 days before it. Signers are fct_chain_daily.distinct_signers: accounts that signed, without
   those that only signed their own deletion. Chart marks take their days from gold.dim_event.
   ============================================================================================ */
const USE=(()=>{
  const U=LC.usage,X=U.days,n=X.d.length-1,D=LC.daily,dn=D.d.length-1,B=U.brk,UD=LC.more.usageDaily,un=UD.d.length-1,SW=LC.more.signerWeeks;
  const mean=(a,i0,i1)=>{let s=0,k=0;for(let i=Math.max(0,i0);i<=i1;i++)if(a[i]!=null){s+=a[i];k++}return k?s/k:null};
  const now=a=>mean(a,n-29,n),half=a=>mean(a,n-209,n-180),first=a=>mean(a,0,29);
  const roll=(y,k)=>{let s=0;return y.map((v,i)=>{s+=v||0;if(i>=k)s-=y[i-k]||0;return i>=k-1?s/k:null})};
  const longDay=d=>new Date(d+'T00:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
  const monthYear=d=>new Date(d+'T00:00:00Z').toLocaleDateString('en-GB',{month:'long',year:'numeric',timeZone:'UTC'});
  const spanWords=([a,b])=>a.slice(0,7)===b.slice(0,7)?`${+a.slice(8)} to ${+b.slice(8)} ${monthName(a)}`:`${dm(a)} to ${dm(b)}`;
  const cm=v=>fmt.compact(v,Math.abs(v)>=1e6?2:1);
  const daysIn=([a,b])=>Math.round((Date.parse(b)-Date.parse(a))/864e5)+1,Cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
  const ev=re=>LC.events.find(e=>re.test(e.title))||{};
  const evHot=ev(/Callers of HOT/i),evSweat=ev(/Sweat Wallet due to end/i),evGone=ev(/Kai-Ching deletes/i);
  const mark=(d,label)=>d?[{d,label:`${dm(d)}: ${label}`}]:[];
  const marks={streams:mark(B.day,'streams stop'),relay:mark(B.relay_day,'relay.tg stops'),hot:mark(evHot.event_date,"HOT's callers step up")};

  /* Transactions a day in five layers: now, six months earlier, and in the first 30 days the layers exist */
  const pick=f=>({clean:f(X.clean),hot:f(X.hot),sweat:f(X.sweat),intents:f(X.intents),other:f(X.other)});
  const T=pick(now),T6=pick(half),T0={...pick(first),from:X.d[0]};
  const apps=(T.hot+T.sweat)/T.clean,apps6=(T6.hot+T6.sweat)/T6.clean,cleanYear=mean(UD.ex_batch,un-394,un-365);
  const byMonth=new Map();X.d.forEach((d,i)=>{const m=d.slice(0,8)+'01';(byMonth.get(m)||byMonth.set(m,[]).get(m)).push(i)});
  const fullMonths=[...byMonth.entries()].filter(([m,ix])=>ix.length===new Date(Date.UTC(+m.slice(0,4),+m.slice(5,7),0)).getUTCDate()).map(([m,ix])=>({m,other:d3.mean(ix,i=>X.other[i])}));
  const restLo=fullMonths.reduce((a,b)=>b.other<a.other?b:a),restHi=fullMonths.reduce((a,b)=>b.other>a.other?b:a);

  /* Accounts. The base is the three quarters before the consumer programs arrived; the peak is the highest full quarter. */
  const sigRoll=roll(D.signers,30),sig=sigRoll[dn],sigYear=mean(D.signers,dn-394,dn-365);
  const Q=new Map();D.d.forEach((d,i)=>{const v=D.signers[i];if(v==null)return;const q=d.slice(0,4)+'-'+(Math.floor((+d.slice(5,7)-1)/3)+1),o=Q.get(q)||Q.set(q,{q,s:0,k:0}).get(q);o.s+=v;o.k++});
  const quarters=[...Q.values()].map(o=>({q:o.q,v:o.s/o.k,k:o.k})),BASE=['2022-4','2023-1','2023-2'],base=quarters.filter(o=>BASE.includes(o.q));
  const baseLo=d3.min(base,o=>o.v),baseHi=d3.max(base,o=>o.v),peak=quarters.filter(o=>o.k>=85).reduce((a,b)=>b.v>a.v?b:a);
  /* True while the 30-day average is no higher than the base's highest quarter, with 5% of room */
  const atBase=base.length===BASE.length&&sig<=baseHi*1.05;
  const qName=q=>`the ${['first','second','third','fourth'][+q.slice(5)-1]} quarter of ${q.slice(0,4)}`;
  const active=now(X.active),hotCallers=now(X.hot_callers),hotPart=hotCallers/active,kHot=X.d.indexOf(evHot.event_date);
  const step=kHot>0&&kHot<n?{callers:X.hot_callers[kHot+1]-X.hot_callers[kHot-1],signers:X.signers[kHot+1]-X.signers[kHot-1],from:X.d[kHot-1],to:X.d[kHot+1]}:null;
  /* On a day when signers outnumber the accounts that called HOT's game, at least the difference did not call it.
     Read by full week since relay.tg stopped; the week with the widest gap is quoted. */
  const gap=(()=>{const w=new Map();X.d.forEach((d,i)=>{if(d<B.relay_day||X.signers[i]==null||X.hot_callers[i]==null)return;const p=periodStart.week(d);(w.get(p)||w.set(p,[]).get(p)).push(Math.max(0,X.signers[i]-X.hot_callers[i]))});
    const full=[...w.entries()].filter(([,v])=>v.length===7).map(([week,v])=>({week,v:d3.mean(v)}));return full.length?full.reduce((a,b)=>b.v>a.v?b:a):null})();

  /* The break of 2 April 2026 */
  const fall=B.txns_on/B.txns_before-1,fromStreams=(B.batch_before-B.batch_on)/(B.txns_before-B.txns_on),kB=D.d.indexOf(B.day);
  const txBefore=mean(D.txns,kB-30,kB-1),txAfter=mean(D.txns,kB,kB+29),still=Math.abs(B.signers_on/B.signers_before-1)<.03;

  /* Intents on NEAR: its own transactions, the swaps NEAR's dashboard counts on every route, and its callers */
  const IN={share:T.intents/T.clean,share6:T6.intents/T6.clean,swaps:now(X.swaps),swaps6:half(X.swaps),callers:now(X.intents_callers),callers6:half(X.intents_callers)};
  IN.per=T.intents/IN.swaps;IN.per6=T6.intents/IN.swaps6;IN.through=X.d[d3.max(X.swaps.map((v,i)=>v==null?-1:i))];

  /* The hypothesis: each leader's largest link with usage one or two weeks ahead, on weeks cut on Mondays */
  const L=U.lags,lag=(leader,m,k)=>L.find(r=>r.leader===leader&&r.usage_measure===m&&r.lead_weeks===k)||{};
  const LEADERS=[['intents_volume','Intents volume'],['near_price','NEAR price']],MEASURES=[['transactions','Transactions'],['other_transactions','The rest'],['signers','Signers'],['gas_paid','Gas paid']];
  const mName=m=>MEASURES.find(x=>x[0]===m)[1].toLowerCase(),lName=l=>l==='intents_volume'?'volume':'price';
  const best=leader=>L.filter(r=>r.leader===leader&&(r.lead_weeks===1||r.lead_weeks===2)).reduce((a,b)=>b.r>a.r?b:a);
  const vBest=best('intents_volume'),pBest=best('near_price'),bound=vBest.bound,weeks=vBest.weeks,volLeads=vBest.r>bound,priceLeads=pBest.r>pBest.bound;
  const same=(l,m)=>lag(l,m,0).r,both=(m,test)=>test(same('intents_volume',m))&&test(same('near_price',m));
  const L4=L.filter(r=>r.lead_weeks===4),l4Top=d3.max(L4,r=>r.r),l4Out=L4.filter(r=>Math.abs(r.r)>r.bound);
  const weeksToSee=r=>{let k=5;while(rBound(k)>r)k++;return k};
  const lagsSql=`-- Does Intents volume lead network usage, and better than the token price? Each row is the correlation of\n-- week-on-week log changes, the leader in the same week or one or two weeks ahead of usage, on weeks cut on\n-- Mondays. Transactions leave out the two batch streams and Sweat's relayer; other_transactions also leave out\n-- HOT's game and Intents' own transactions; signers leave out deletion days.\nselect leader, usage_measure, lead_weeks, correlation, weeks, chance_bound\nfrom gold.fct_usage_lead_correlations\nwhere week_shift_days = 0 and lead_weeks <= 2\norder by leader, usage_measure, lead_weeks;`;

  /* Chain Signatures: the last full week, the same week a year earlier and the peak week */
  const sN=SW.d.length-1,sPk=d3.maxIndex(SW.txns),sY=SW.d.indexOf(new Date(Date.parse(SW.d[sN]+'T00:00:00Z')-364*864e5).toISOString().slice(0,10));
  const CS={tx:SW.txns[sN],callers:SW.signers[sN],peakTx:SW.txns[sPk],peakCallers:SW.signers[sPk],peakWeek:SW.d[sPk],yearTx:sY<0?null:SW.txns[sY],yearCallers:sY<0?null:SW.signers[sY]};
  CS.per=CS.tx/CS.callers;CS.perPeak=CS.peakTx/CS.peakCallers;CS.perYear=CS.yearTx?CS.yearTx/CS.yearCallers:null;CS.times=CS.yearTx?CS.tx/CS.yearTx:null;

  /* Contracts, from exact per-account counts, and families of receivers, from the block sample */
  const CT=U.contracts,APPS=['Sweat Economy','HOT','NEAR Intents'],ct=id=>CT.find(r=>r.account_id===id)||{};
  const WHAT={'sweat-relayer.near':"Sweat's relayer",'game.hot.tg':"HOT's game",'intents.near':'the Intents contract','wrap.near':'wrap.near, the wrapped NEAR token','v2.ref-finance.near':"Rhea's exchange",'dclv2.ref-labs.near':"Rhea's concentrated pools"};
  const what=r=>WHAT[r.account_id]||`${r.account_id}${r.entity&&r.entity!=='Unlabelled'?` (${r.entity})`:''}`;
  const owner=r=>r.account_id==='0here.tg'?'HOT, by its name':r.entity==='Unlabelled'?'No label':r.entity;
  const outside=CT.find(r=>!APPS.includes(r.entity)&&r.account_id!=='0here.tg');
  const FAM=U.families,FAM_SETS=[['Everything else','#8b918f'],['Chain Signatures','#7f62e0'],['Bridges','#0f9a8a'],['DeFi and tokens','#00a874'],['NEAR Intents','#3f6fe8'],['Implicit accounts','#eaa5bf'],['Sweat','#d9658f'],['HOT players','#f0c56c'],['HOT contracts','#e0a02a'],['Kai-Ching','#b9c1bd']];
  const famMonths=[...new Set(FAM.filter(r=>r.period==='month').map(r=>r.period_start))].sort();
  const famAt=(m,f)=>FAM.find(r=>r.period==='month'&&r.period_start===m&&r.family===f)||{},fam30=f=>FAM.find(r=>r.period==='30 days'&&r.family===f)||{};
  const HOT_ALL='HOT, contracts and players',famShort=f=>f===HOT_ALL?'HOT':f==='NEAR Intents'?'Intents':f;
  const famTop=FAM.filter(r=>r.period==='30 days'&&!['HOT contracts','HOT players','Everything else'].includes(r.family)).sort((a,b)=>b.share-a.share).slice(0,4);
  const famTied=famTop.slice(1).every((r,i)=>r.share+r.plus_minus>=famTop[i].share-famTop[i].plus_minus);
  const kcShares=famMonths.filter(m=>m<B.day.slice(0,8)+'01').map(m=>famAt(m,'Kai-Ching').share).filter(v=>v!=null);
  const famNow=lastOf(famMonths),famPartial=famNow&&byMonth.has(famNow)&&!fullMonths.some(r=>r.m===famNow);

  /* The price's link is firm only when it stays above chance on every weekday the weeks can start on. The bar is what
     chance alone gives; vSeen is volume's largest link as it is printed, and the weeks needed to see a link that size. */
  const priceFirm=priceLeads&&pBest.low>pBest.bound,bar=SCR('intents_volume_leads_usage').threshold||bound,vSeen=+vBest.r.toFixed(2);
  const contractsSql=U.contractsSql.replace('The busiest contracts the warehouse tracks','The busiest contracts tracked here');
  const f={
    stripes:`On ${longDay(B.day)} NEAR's transactions fell ${fmt.pct(-fall,0)} in a day. ${fmt.pct(fromStreams,1)} of the fall was two automated jobs ending${still?', not users leaving':''}: the accounts signing transactions went from ${fmt.compact(B.signers_before)} to ${fmt.compact(B.signers_on)}`,
    clean:`Outside the two batch streams NEAR runs ${fmt.compact(T.clean)} transactions a day, against ${cm(cleanYear)} a year earlier; HOT's game and Sweat's relayer are ${fmt.pct(apps,1)} of them`,
    who:`Sweat's relayer touches ${fmt.pct(ct('sweat-relayer.near').share_of_all_txns,1)} of NEAR's transactions, HOT's game ${fmt.pct(ct('game.hot.tg').share_of_all_txns,1)} and the Intents contract ${fmt.pct(ct('intents.near').share_of_all_txns,1)}`,
    accounts:`${fmt.compact(active)} accounts a day are active and ${fmt.compact(sig)} sign for themselves${atBase?', the level of late 2022 to mid-2023':''}; HOT's game has ${fmt.compact(hotCallers)} callers a day`,
    lead:volLeads?`Yes. Over ${weeks} weeks Intents volume leads usage beyond what chance alone can produce${priceLeads?", and so does NEAR's price":"; NEAR's price does not"}`:`No. Over ${weeks} weeks ${priceFirm?"Intents volume does not lead usage beyond what chance alone can produce; NEAR's price does":"neither Intents volume nor NEAR's price leads usage beyond what chance alone can produce"}`,
    sigs:`Chain Signatures handles ${fmt.compact(CS.tx)} transactions a day from ${fmt.int(CS.callers)} accounts${CS.times?`: ${CS.times.toFixed(1)} times a year earlier and`:','} ${fmt.pct(1-CS.tx/CS.peakTx,0)} below its peak week in ${monthYear(CS.peakWeek)}`};
  const ans={
    stripes:[fmt.pct(fromStreams,1),'of the fall was two batch streams'],
    clean:[fmt.compact(T.clean),`transactions a day without the two batch streams, ${cm(cleanYear)} a year earlier`],
    who:[fmt.pct(CT[0].share_of_all_txns,1),`of transactions touch ${what(CT[0])}, the busiest account`],
    accounts:[fmt.compact(sig),`accounts a day sign a transaction, ${fmt.compact(sigYear)} a year earlier`],
    lead:[r2(vBest.r),`volume's largest link with usage one or two weeks later; chance alone gives up to ±${bound.toFixed(2)}`],
    sigs:[fmt.compact(CS.tx),CS.times?`transactions a day, ${CS.times.toFixed(1)} times a year earlier`:'transactions a day']};
  const key={
    days:`${fmt.pct(-fall,0)} fall on ${fmt.date(B.day)}`,
    txns:`${cm(txBefore)} a day before, ${cm(txAfter)} after`,
    table:`${CT.length} contracts above ${fmt.compact(U.contractFloor,0)} transactions a day`,
    families:famTop.map(r=>`${famShort(r.family)} ${fmt.pct(r.share,0)}`).join(', '),
    lines:`${fmt.compact(active)} active, ${fmt.compact(sig)} sign`,
    long:`${cm(peak.v)} a day in ${qName(peak.q)}, ${fmt.compact(sig)} now`,
    lags:`Volume ${r2(vBest.r)} and price ${r2(pBest.r)} at most, one or two weeks ahead`,
    footprint:`Intents is ${fmt.pct(IN.share,1)} of NEAR's transactions, ${fmt.pct(IN.share6,1)} six months ago`,
    sigTx:`${fmt.compact(CS.tx)} a day, ${fmt.compact(CS.peakTx)} in the peak week`,
    sigCallers:`${fmt.int(CS.callers)} a day${CS.yearCallers?`, ${fmt.int(CS.yearCallers)} a year earlier`:''}`};
  const read={
    days:`Each stripe is a day, and stronger colour means more transactions. The sharp change on ${fmt.date(B.day)} is two automated jobs ending, the two batch streams of this page: Kai&#8209;Ching's fixed daily batch to ${fmt.compact(B.reach,1)} accounts and Sweat's ${B.migration_days}-day key migration, which ran from ${spanWords([B.migration_from,B.migration_to])}.`,
    txns:`All transactions a day; the week and month views average them. Outside the two streams, active accounts were ${fmt.compact(B.accounts_before)} a day before (${spanWords(B.before)}) and ${fmt.compact(B.accounts_after)} in the ${numWord(daysIn(B.after))} days after. relay.tg, by its name a relayer for HOT's game, then stopped on ${dm(B.relay_day)}, and they fell to ${fmt.compact(B.accounts_later)} (${spanWords(B.later)}).`,
    clean:`Transactions a day in five layers that add up to all transactions. Outside the batch streams HOT's game is ${fmt.pct(T.hot/T.clean,1)} of the count, Sweat's relayer ${fmt.pct(T.sweat/T.clean,1)} and Intents ${fmt.pct(IN.share,1)}. Everything else was ${fmt.compact(T0.other)} a day in ${monthYear(T0.from)} and is ${fmt.compact(T.other)} now.${evSweat.event_date?` Sweat Wallet is due to end in its present form on ${longDay(evSweat.event_date)}.`:''} All of it pays about ${fmt.usd(U.gas.gas_usd)} a day in gas, against ${fmt.usd(U.gas.fees_usd)} a day of fees charged on Intents (see <a href="#what-reaches">Revenue</a>).`,
    table:`Exact counts over the 30 days to ${dm(LC.asOf)}. A transaction that touches two of these contracts counts under both, so the rows do not add up.${outside?` The largest contract outside the three apps is ${what(outside)}, at ${fmt.pct(outside.share_of_all_txns,1)}.`:''} Callers are the distinct accounts calling a contract each day; an account with three or fewer is a relayer, an oracle or a bot. Owners are named from account names and public labels, and are not confirmed.`,
    families:`Each bar splits a month's transactions by who they are for, from a sample of blocks in which each transaction counts once${famPartial?`; the last bar is ${monthName(famNow)} so far`:''}. Over the 30 days to ${dm(LC.asOf)}: ${famTop.map(r=>`${famShort(r.family)} ${fmt.pct(r.share,1)}${r.family===HOT_ALL?` (its contracts ${fmt.pct(fam30('HOT contracts').share,1)}, its players' own accounts ${fmt.pct(fam30('HOT players').share,1)})`:''}`).join(', ')}, each good to between ±${(d3.min(famTop,r=>r.plus_minus)*100).toFixed(1)} and ±${(d3.max(famTop,r=>r.plus_minus)*100).toFixed(1)} points${famTied?', so the sample cannot rank neighbours in that list':''}.`,
    lines:`Accounts a day on a log scale. Signers leave out accounts that only signed their own deletion.${step?` From ${dm(step.from)} to ${dm(step.to)} HOT's callers rose by ${fmt.compact(step.callers)} and signers by ${fmt.compact(step.signers)}: the signer count follows that game.`:''}${gap?` In the week of ${dm(gap.week)}, the widest gap since ${monthName(B.relay_day)}, at least ${fmt.compact(gap.v)} signers a day did not call it.`:''}`,
    long:`Distinct signers a day since ${fmt.month(D.d[Math.max(0,D.signers.findIndex(v=>v!=null))])}, on a log scale. They stood at ${fmt.compact(baseLo)} to ${fmt.compact(baseHi)} a day from late 2022 to mid-2023, before the consumer programs took them to ${cm(peak.v)} in ${qName(peak.q)}; the 30-day average is now ${fmt.compact(sig)}. NearBlocks has announced the end of this count for 22 November 2026. ${(r=>r&&r.status==='agree'&&r.value_a===r.value_b)(LC.recon.find(r=>r.check_id==='chain_signers_days_equal_bigquery_vs_nearblocks'))?`From then the line continues from NEAR's public BigQuery dataset, whose count of signers equals this one on every day both hold.`:'From then the line continues as active accounts less the accounts a relayer signed for, which has stayed within a few percent of it.'}`,
    lags:`A common claim is that volume through NEAR Intents leads network usage better than the token price does. Each number is the correlation of weekly changes over ${weeks} weeks, from −1 to +1. In the same week ${both('transactions',v=>v>bound)?`both move with transactions (${r2(same('intents_volume','transactions'))} and ${r2(same('near_price','transactions'))})`:`volume's link with transactions is ${r2(same('intents_volume','transactions'))} and the price's ${r2(same('near_price','transactions'))}`}. One or two weeks ahead, volume's largest link is ${r2(vBest.r)} and the price's ${r2(pBest.r)}${priceLeads&&!priceFirm?', which depends on the weekday the weeks start':''}. Chance alone gives up to ${bar.toFixed(2)} on so few weeks, and a link under that cannot be told from it, so this stays among the <a href="#untestable">claims the data cannot settle</a>.${!volLeads&&vSeen>=.05?` About ${weeksToSee(vSeen)} weeks would be needed to see a link of ${vSeen.toFixed(2)}.`:''}`,
    footprint:`Transactions a day that touch intents.near, beside the swaps a day that NEAR's dashboard counts on every route. Intents is ${fmt.pct(IN.share,1)} of NEAR's transactions outside the batch streams, ${IN.share>IN.share6?'up from':'against'} ${fmt.pct(IN.share6,1)} six months ago, on ${IN.swaps<IN.swaps6?'fewer':'more'} swaps (${fmt.compact(IN.swaps)} a day against ${fmt.compact(IN.swaps6)}). About ${fmt.int(IN.callers)} NEAR accounts a day call the contract, because its users sign on other chains.${IN.through<X.d[n]?` The swap count stops at ${dm(IN.through)}, the dashboard's last reading.`:''} More on the <a href="#s-intents">Intents</a> page.`,
    sigTx:`Transactions a day to the signer contract; the week and month views average them.${CS.times?` The last full week ran ${CS.times.toFixed(1)} times the same week a year earlier, and ${fmt.pct(1-CS.tx/CS.peakTx,0)} below the peak week, which began on ${fmt.date(CS.peakWeek)}, when ${fmt.int(CS.peakCallers)} accounts sent ${fmt.compact(CS.peakTx)} a day.`:''} The marks are the days the contract began to support one more signature scheme. Who holds its keys is on the <a href="#mpc">Security</a> page.`,
    sigCallers:`Distinct accounts that asked the contract for a signature each day; the week and month views average them. Each caller sends about ${fmt.int(CS.per)} transactions a day${CS.perYear?`, ${Math.abs(CS.per/CS.perYear-1)<.1?'as':'against'} a year ago (${fmt.int(CS.perYear)})`:''}; in the peak week it was ${fmt.int(CS.perPeak)}. The data here does not show who the callers are.`};
  const view={
    table:el=>{const max=d3.max(CT,r=>r.share_of_all_txns),short=a=>a.length>40?`${a.slice(0,6)}…${a.slice(-4)}`:a;
      el.innerHTML=`<div class="tw"><table class="t ct"><thead><tr><th>Contract</th><th class="num">Transactions a day</th><th class="num ct-wide">Six months earlier</th><th class="meter-h ct-share">Share of all transactions</th><th class="num ct-wide">Callers a day</th></tr></thead><tbody>${CT.map(r=>`<tr><td><span title="${r.account_id}">${short(r.account_id)}</span><small>${owner(r)} · ${r.kind}</small></td><td class="num">${fmt.int(r.txns_a_day)}</td><td class="num ct-wide">${r.txns_a_day_six_months_earlier==null?'–':fmt.int(r.txns_a_day_six_months_earlier)}</td><td class="meter-c ct-share">${miniMeter(r.share_of_all_txns/max,'#7f62e0')}<b>${fmt.pct(r.share_of_all_txns,1)}</b></td><td class="num ct-wide">${fmt.int(r.callers_a_day)}</td></tr>`).join('')}</tbody></table></div>`},
    families:chart(()=>({type:'stack',x:famMonths,series:FAM_SETS.map(([name,color])=>({name,values:famMonths.map(m=>famAt(m,name).share||0),color})),yDomain:[0,1],yStep:.25,yFmt:v=>fmt.pct(v,0),tipFmt:v=>fmt.pct(v,1),tipDate:fmt.month,height:360})),
    lags:el=>{
      /* One value: where its bar starts and how wide it is on a track from -1 to +1, how wide the band of chance is
         for its number of weeks, and whether the value leaves that band */
      const cell=r=>{const v=r.r;if(v==null)return '<td class="num">–</td>';const out=Math.abs(v)>r.bound;
        return `<td><span class="cv${out?' out':''}" style="--l:${(v<0?50+Math.max(-1,v)*50:50).toFixed(1)}%;--w:${(Math.min(1,Math.abs(v))*50).toFixed(1)}%;--b:${(r.bound*50).toFixed(1)}%"${out?'':' title="No more than chance alone gives with this many weeks"'}><i aria-hidden="true"></i><b>${r2(v)}</b></span></td>`};
      const scale='<span class="corr-sc" aria-hidden="true"><span>−1</span><span>0</span><span>+1</span></span>';
      const sample=(l,w,b,out)=>`<span class="cv${out?' out':''}" style="--l:${l}%;--w:${w}%;--b:${b}%" aria-hidden="true"><i></i></span>`;
      const legendKey=`<div class="corr-key"><p>Each number is a <b>correlation coefficient</b>: how closely two weekly changes move together. It runs from −1 to +1 and is not a percentage. Transactions leave out the two batch streams and Sweat's relayer; the rest also leaves out HOT's game and Intents' own transactions.</p><ul><li>${sample(50,50,0,true)}<b>+1</b> they rise and fall together</li><li>${sample(50,0,0,false)}<b>0</b> no link</li><li>${sample(0,50,0,true)}<b>−1</b> one rises as the other falls</li><li>${sample(50,0,19,false)}darker band: no more than chance alone gives</li></ul></div>`;
      el.innerHTML=`${legendKey}<div class="tw"><table class="t corr"><thead><tr><th scope="col">Weekly change in</th>${[0,1,2].map(k=>`<th class="num" scope="col"><span class="corr-h"><span class="corr-l">${k?`${k} week${k>1?'s':''} ahead`:'Same week'}</span>${scale}</span></th>`).join('')}</tr></thead><tbody>${LEADERS.map(([id,name])=>`<tr class="corr-g"><th colspan="4" scope="colgroup">${name} against<small>${weeks} weeks, in which chance alone gives up to ±${bound.toFixed(2)}</small></th></tr>`+MEASURES.map(([m,label])=>`<tr><th scope="row">${label}</th>${[0,1,2].map(k=>cell(lag(id,m,k))).join('')}</tr>`).join('')).join('')}</tbody></table></div>`}};
  const appsDown=T.hot<T6.hot&&T.sweat<T6.sweat;
  /* What the whole page cannot tell: printed once, in the box at the foot of the tab */
  const limits=['How many people use NEAR. A signer and an active account are accounts, and one person can hold many.',
   'Who is behind an account. HOT, Sweat and Kai-Ching are named from their account names, and other owners from public labels.',
   (LC.more.bigquery||{}).days&&LC.more.bigquery.days.cols.date_day.length?`Which application a signer used before ${fmt.date(LC.more.bigquery.days.cols.date_day[0])}. Signers by contract start that day, and cover each day's largest contracts only.`:'Which application a signer used. The data here counts signers for the whole chain and callers for single contracts.',
   (LC.more.bigquery||{}).sigCallers?'How many signatures each caller of Chain Signatures asked for. Calls are counted by who made them, and one request can take several.':'Who asks Chain Signatures for signatures.',
   'Deletion days once NearBlocks ends its signer count, announced for 22 November 2026: accounts that only signed their own deletion can then no longer be taken out.'];
  return{U,X,B,T,T6,apps,apps6,cm,cleanYear,sig,sigYear,sigRoll,active,atBase,appsDown,CS,L,FAM,CT,marks,f,ans,key,read,view,lagsSql,contractsSql,limits,lead:{r:vBest.r,bar,weeks,volLeads},monthYear,
    q:{stripes:`What happened to NEAR's transactions on ${longDay(B.day)}?`},
    blurb:`NEAR's transaction and account counts were mostly two batch streams and two consumer apps. The streams stopped in ${monthYear(B.day)}${appsDown?", HOT's game and Sweat's relayer carry fewer transactions than six months ago":''}${atBase?`${appsDown?',':''} and signers are back at the level of late 2022 to mid-2023`:''}.`,
    tile:`Each stripe is a day of transactions; two batch streams ended on ${fmt.date(B.day)}.${atBase?' Signers are back at the level of late 2022 to mid-2023.':''}`};
})();
const legend=(items)=>`<div class="legend">${items.map(([c,t,cls])=>`<span><i class="${cls||''}" style="background:${c}"></i>${t}</span>`).join('')}</div>`;

/* Small visuals for the subject tiles */
function miniTree(el,tree,height=136){
  /* Measured inside the padding. A preview shows the shape by group; the subject page has the detail. */
  el.innerHTML=`<div style="position:relative;height:${height}px"></div>`;
  const box=el.firstChild,w=box.clientWidth;if(!w)return;
  const groups=tree.children.map(g=>({name:g.name,hue:g.hue,dashed:g.children.some(c=>c.dashed),value:d3.sum(g.children,c=>c.value||0)})).sort((a,b)=>b.value-a.value);
  const top=groups.slice(0,5),rest=d3.sum(groups.slice(5),g=>g.value);
  if(rest)top.push({name:'Other',hue:VZ.HUE.other,value:rest});
  const total=d3.sum(top,g=>g.value);
  const root=d3.hierarchy({children:top}).sum(d=>d.value||0).sort((a,b)=>b.value-a.value);
  d3.treemap().tile(d3.treemapSquarify.ratio(1.25)).size([w,height]).paddingInner(3).round(true)(root);
  box.innerHTML=root.leaves().map(l=>{
    const d=l.data,bw=l.x1-l.x0,bh=l.y1-l.y0,share=fmt.pct(d.value/total,0);
    /* No box is left without a name. One too small for it at full size takes it smaller, then upright, then cut
       short with an ellipsis; the full name and share are in the box's title either way. */
    const fitsName=bw>=d.name.length*6.6+16&&bh>=24,fitsShare=fitsName&&bh>=42,small=!fitsName&&bw>=d.name.length*5.9+10&&bh>=19;
    const upright=!fitsName&&!small&&bw>=20&&bh>=d.name.length*6.8+14,cut=!fitsName&&!small&&!upright&&bw>=26&&bh>=19;
    const fill=d.dashed?`background:repeating-linear-gradient(135deg,transparent 0 6px,${VZ.wash(d.hue,10)} 6px 7px);border:1px dashed ${VZ.wash(d.hue,50)}`:`background:linear-gradient(155deg,${VZ.wash(d.hue,44)},${VZ.wash(d.hue,20)})`;
    return `<div style="position:absolute;left:${l.x0}px;top:${l.y0}px;width:${bw}px;height:${bh}px;border-radius:${Math.min(7,Math.min(bw,bh)/2)}px;${fill};padding:${fitsName?'6px 8px':small||cut?'4px 5px':'0'};overflow:hidden;line-height:1.2" title="${d.name} ${share}">${fitsName?`<div style="font-size:12.5px;font-weight:500;white-space:nowrap">${d.name}</div>`:small||cut?`<div style="font-size:11px;font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${d.name}</div>`:upright?`<div style="writing-mode:vertical-rl;font-size:12px;font-weight:500;white-space:nowrap;padding:7px 0;width:100%;display:flex;align-items:center">${d.name}</div>`:''}${fitsShare?`<div style="font-size:12px;color:var(--mute)">${share}</div>`:''}</div>`;
  }).join('');
}
function miniStripes(el,vals,height=64){
  const w=el.clientWidth||300;const dpr=Math.min(2,devicePixelRatio||1);
  el.innerHTML=`<canvas width="${w*dpr}" height="${height*dpr}" style="display:block;width:100%;height:${height}px;border-radius:0 0 ${15}px ${15}px" aria-hidden="true"></canvas>`;
  const c=el.firstChild.getContext('2d');c.setTransform(dpr,0,0,dpr,0,0);
  const top=d3.quantile([...vals].filter(v=>v>0).sort(d3.ascending),.99);
  const s=d3.scaleLinear().domain([0,top]).range([0,1]).clamp(true),ramp=VZ.stripeRamp(el);
  const cw=w/vals.length;vals.forEach((v,i)=>{c.fillStyle=ramp(s(v||0));c.fillRect(i*cw,0,cw+.5,height)});
}

/* ============================================================================================
   THE CAPITAL PAGE'S FIGURES. Every number its tile, gauges, cards and readings print is worked out
   here from the exported series (LC.more.capital), so they agree with each other and with the charts.
   "NEAR's DeFi" is DefiLlama's TVL for the NEAR chain: lending, DEXs and restaking. On a fault day
   its reading of Rhea Lend halved and later came back (gold.fct_defi_tvl_daily.is_fault); those days
   are left empty, and a level "now" or "a year earlier" is the median of the clean days in the week
   to that day.
   ============================================================================================ */
const CPL=(()=>{
  const K=MO.capital,F=K.defi,n=F.d.length-1,day=F.d[n],yr=day.slice(0,4);
  const andList=a=>a.length>1?`${a.slice(0,-1).join(', ')} and ${a[a.length-1]}`:a.join('');
  const less=p=>`${fmt.pct(Math.abs(p),0)} ${p>0?'more':'less'} than`,addDays=(d,k)=>new Date(Date.parse(d+'T00:00:00Z')+k*864e5).toISOString().slice(0,10);
  const f={},ans={},key={},read={},view={};

  /* NEAR'S DEFI, IN NEAR AND IN DOLLARS */
  const nearClean=F.near.map((v,i)=>F.fault[i]?null:v),usdClean=F.usd.map((v,i)=>F.fault[i]?null:v);
  const med=(a,i,j)=>d3.median(a.slice(Math.max(0,i),j+1).filter(v=>v!=null));
  const now=med(nearClean,n-6,n),ago=med(nearClean,n-371,n-365),chg=now/ago-1,usdNow=lastOf(usdClean.filter(v=>v!=null));
  const faultsIn=y=>F.d.filter((d,i)=>F.fault[i]&&d.slice(0,4)===String(y)).length,fNow=faultsIn(yr),fPrev=faultsIn(+yr-1);
  /* NEAR's price inside the week a year earlier: why no dollar change over the year is printed */
  const P=LC.daily,p0=P.d.indexOf(F.d[n-371]),wkPrices=p0<0?[]:P.price.slice(p0,p0+7).filter(v=>v!=null),wkMove=wkPrices.length?d3.max(wkPrices)/d3.min(wkPrices)-1:null;
  /* NEAR in liquid staking on the DeFi figure's days; its daily readings begin in 2025 */
  const L=MO.lstDaily,lstAt=new Map(L.d.map((d,i)=>[d,d3.sum(Object.values(L.by),v=>v[i]||0)])),lst=F.d.map(d=>lstAt.has(d)?lstAt.get(d):null);
  /* What the figure is made of, on the day the counted-once figures are for */
  const prot=s=>(K.protocols.find(p=>p.slug===s)||{}).tvl||0,rhea=(prot('rhea-lend')+prot('rhea-dex'))/K.leftOut.defi_usd,lendLst=d3.sum(K.twice,r=>r.in_lend_usd)/prot('rhea-lend');
  f.history=`Counted in NEAR, the value in NEAR's lending markets and exchanges is ${less(chg)} a year ago. In dollars it follows NEAR's price`;
  ans.history=[fmt.compact(now,1),`NEAR in lending markets and exchanges, ${less(chg)} a year earlier`];
  key.inNear=`${fmt.compact(now,1)} NEAR, ${fmt.compact(ago,1)} a year earlier`;
  key.inDollars=`${fmt.usd(usdNow)}; it moves ${K.slope.slope.toFixed(2)}% for each 1% in NEAR's price`;
  read.inNear=`DefiLlama's value of NEAR's lending markets and exchanges, counted in NEAR so that the price plays no part: ${fmt.compact(now,1)} NEAR now against ${fmt.compact(ago,1)} a year earlier, ${fmt.pct(Math.abs(chg),0)} ${chg>0?'more':'less'}. Rhea is ${fmt.pct(rhea,1)} of it, and ${fmt.pct(lendLst,0)} of what Rhea Lend holds is staking tokens${lendLst>.5?', which is why this line moves with liquid staking':''}.${F.fault.some(Boolean)?" Days when DefiLlama's reading of Rhea Lend halved and came back are left out as faults.":''}`;
  read.inDollars=`The same figure in dollars, with the same days left empty. It follows NEAR's price: across ${K.slope.weeks} weekly changes it moved ${K.slope.slope.toFixed(2)}% for each 1% move in the price, because ${fmt.pct(d3.sum(K.made,r=>r.staked_usd+r.wnear_usd)/d3.sum(K.made,r=>r.usd),0)} of what Rhea holds is NEAR or staked NEAR. So a rise in dollars is not money arriving, and no change over the year is printed here.`;

  /* THE INTENTS POOL. Public and confidential balances together, from NEAR's dashboard; from 2026 also by asset group.
     `since` is the first day of the unbroken run, up to the newest day, on which the pool was above NEAR's DeFi; a
     fault day of the DeFi figure does not break the run. */
  const Q=K.pool,m=Q.d.length-1,poolDay=Q.d[m],pool=Q.total[m],defiAt=new Map(F.d.map((d,i)=>[d,usdClean[i]])),poolDefi=Q.d.map(d=>defiAt.has(d)?defiAt.get(d):null);
  let run=m+1;for(let i=m;i>=0;i--){if(Q.total[i]==null||poolDefi[i]==null)continue;if(Q.total[i]>poolDefi[i])run=i;else break}
  const since=run<=m?Q.d[run]:null,defiThen=lastOf(poolDefi.filter(v=>v!=null)),yrI=Q.d.indexOf(addDays(poolDay,-365)),poolAgo=yrI<0?null:Q.total[yrI],pk=d3.maxIndex(Q.total);
  const af=Q.near.findIndex(v=>v!=null),parts=['near','dollars','bitcoin','zcash','other'],assets=d3.sum(parts,k=>Q[k][m]||0),part=k=>Q[k][m]/assets,noValue=Q.d.filter((d,i)=>Q.total[i]==null);
  const dollarList=K.sql.dollars.replace(/[()']/g,'').split(', '),C=K.chain,gap=C.on_chain/C.dashboard-1,wnChain=chk('intents_wnear_dune_tvl_vs_holdings').value_b,poolChk=chk('intents_pool_dune_total_vs_chain');
  f.pool=`NEAR Intents holds ${fmt.usd(pool)}${since?`, more than all of NEAR's DeFi on every day since ${dm(since)}`:''}; ${fmt.pct(part('near'),0)} of it is NEAR`;
  ans.pool=[fmt.usd(pool),`held in NEAR Intents on ${dm(poolDay)}, against ${fmt.usd(defiThen)} in NEAR's lending markets and exchanges`];
  key.poolDefi=`${fmt.usd(pool)} in the pool, ${fmt.usd(defiThen)} in NEAR's DeFi`;
  key.poolAssets=`${fmt.pct(part('near'),0)} NEAR, ${fmt.pct(part('dollars'),0)} stablecoins, ${fmt.pct(part('zcash'),0)} Zcash, ${fmt.pct(part('bitcoin'),0)} bitcoin`;
  key.poolChain=`${fmt.usd(C.on_chain)} on chain, ${fmt.pct(Math.abs(gap),1)} ${gap<0?'under':'over'} the dashboard`;
  read.poolDefi=`The value held in NEAR Intents, public and confidential balances together, as NEAR's dashboard reports it by day, beside DefiLlama's TVL for the NEAR chain, which leaves the pool out. The pool held ${fmt.usd(pool)} on ${dm(poolDay)}${poolAgo?`, ${(pool/poolAgo).toFixed(1)} times what it held a year earlier`:''}${since?`, and it has been above the DeFi figure on every day since ${fmt.date(since)}`:''}. It was highest on ${fmt.date(Q.d[pk])}, at ${fmt.usd(Q.total[pk])}. ${fmt.pct(K.poolDay.conf/K.poolDay.total,0)} of the pool is in confidential balances (see <a href="#intents-capital">Intents</a>).`;
  read.poolAssets=`The same pool by asset group, from ${fmt.date(Q.d[af])}, when the dashboard first splits it. On ${dm(poolDay)} NEAR was ${fmt.pct(part('near'),1)} of it, stablecoins ${fmt.pct(part('dollars'),1)}, Zcash ${fmt.pct(part('zcash'),1)}, bitcoin ${fmt.pct(part('bitcoin'),1)} and everything else ${fmt.pct(part('other'),1)}.${wnChain?` Read on chain, the contract holds ${fmt.compact(wnChain,1)} wrapped NEAR.`:''} The dashboard gives one split for public and confidential balances together, so what the confidential part holds cannot be seen.`;
  read.poolChain=`The contract intents.near holds the tokens behind every balance in Intents, public or confidential, and anyone can read it. On ${dm(C.read_day)} the ${C.priced} tokens that have a price here came to ${fmt.usd(C.on_chain)}, ${fmt.pct(Math.abs(gap),1)} ${gap<0?'under':'over'} the dashboard's ${fmt.usd(C.dashboard)} for ${dm(C.dashboard_day)}; ${C.unpriced} more have no price. ${poolChk.status==='differs'?`That is beyond the ${fmt.pct(poolChk.tolerance_pct/100,0)} this site allows, so the pool's size is not confirmed on chain`:"So the pool's size does not rest on NEAR's word; its split into public and confidential balances does"}. The next tab reads the pool's main tokens from the chain at each month end.`;
  view.poolChain=el=>{const row=(a,b,c)=>`<tr><td>${a}</td><td class="num"><b class="fig">${b}</b></td><td>${c}</td></tr>`;el.innerHTML=`<div class="tw"><table class="t chk"><thead><tr><th>What is counted</th><th class="num">Value</th><th>Who says so</th></tr></thead><tbody>${row(`Held in NEAR Intents, ${dm(C.dashboard_day)}`,fmt.usd(C.dashboard),"NEAR's dashboard on Dune")}${row('in public balances',fmt.usd(K.poolDay.pub),"NEAR's dashboard; DefiLlama counts this part too")}${row('in confidential balances',fmt.usd(K.poolDay.conf),"NEAR's dashboard alone")}${row(`Tokens held by intents.near, read on ${dm(C.read_day)}`,fmt.usd(C.on_chain),`The chain, for the ${C.priced} tokens that have a price here`)}${row('Apart',fmt.pct(Math.abs(gap),1),`${C.unpriced} tokens held there have no price`)}</tbody></table></div>`};

  /* VALUE ON NEAR, COUNTED ONCE, on the newest day every source has (K.day). DefiLlama's protocols added up, less the
     staking tokens that sit in Rhea and are counted under liquid staking too (each token's share held in Rhea's
     contracts, read on chain, times DefiLlama's TVL for that token), with the whole Intents pool in place of
     DefiLlama's row for its public part, and the bridge rows set apart. */
  const PR=K.protocols,listed=d3.sum(PR,p=>p.tvl),inLend=d3.sum(K.twice,r=>r.in_lend_usd),inDex=d3.sum(K.twice,r=>r.in_dex_usd),twice=inLend+inDex,intRow=prot('near-intents');
  const bridges=PR.filter(p=>/Bridge/.test(p.category)&&p.slug!=='near-intents'),escrow=d3.sum(bridges,p=>p.tvl),once=listed-twice-intRow+K.poolDay.total-escrow;
  const staked=PR.filter(p=>p.category==='Liquid Staking'),stakedUsd=d3.sum(staked,p=>p.tvl),rheaOwn=prot('rhea-lend')+prot('rhea-dex')-twice;
  const others=PR.filter(p=>p.category!=='Liquid Staking'&&!/Bridge/.test(p.category)&&!['rhea-lend','rhea-dex'].includes(p.slug)),otherUsd=d3.sum(others,p=>p.tvl);
  const iK=Q.d.indexOf(K.day),poolPart=K.poolDay.total/once,tk=t=>(K.twice.find(r=>r.token===t)||{}).part_in_rhea,LO=K.leftOut,bridgeHeld=(LO.bridge_wnear_usd||0)+(LO.bridge_zec_usd||0);
  const places=[
    {name:'NEAR Intents pool',hue:'#3f6fe8',children:[['NEAR','near'],['Stablecoins','dollars'],['Zcash','zcash'],['Bitcoin','bitcoin'],['Other tokens','other']].map(([name,k])=>({name,value:Q[k][iK]||0}))},
    {name:'Staked NEAR',hue:'#4f7fe8',children:staked.map(p=>({name:p.name,value:p.tvl}))},
    {name:'Rhea, less staking tokens',hue:'#00b37a',children:[{name:'Rhea Lend',value:prot('rhea-lend')-inLend},{name:'Rhea Dex',value:prot('rhea-dex')-inDex}]},
    {name:'Other DeFi',hue:'#8b918f',children:others.map(p=>({name:p.name,value:p.tvl}))}];
  const steps=[[1,'DefiLlama, every application added up',listed],[2,'staking tokens held in Rhea, counted twice',-twice],[3,"DefiLlama's NEAR Intents row, the public part only",-intRow],[4,'the whole Intents pool, public and confidential',K.poolDay.total],[5,'bridge rows, set apart',-escrow],[6,'value on NEAR, counted once',once]];
  f.once=`Counted once, ${fmt.usd(once)} sits on NEAR, and ${Math.abs(poolPart-.5)<.05?'half':fmt.pct(poolPart,0)} of it is the Intents pool`;
  ans.once=[fmt.usd(once),`on NEAR on ${dm(K.day)}, counted once; ${fmt.pct(poolPart,0)} of it is the Intents pool`];
  key.once=`${fmt.usd(listed)} listed, ${fmt.usd(once)} counted once`;
  key.map=`${fmt.pct(poolPart,0)} in the Intents pool, ${fmt.pct(stakedUsd/once,0)} staked NEAR, ${fmt.pct((rheaOwn+otherUsd)/once,0)} other DeFi`;
  key.leftOut=`${fmt.usd(bridgeHeld)} held by the bridge, ${fmt.usd(LO.exchanges_usd)} on exchanges`;
  read.once=`DefiLlama lists ${fmt.usd(listed)} across ${PR.length} applications on NEAR. That sum counts ${fmt.usd(twice)} twice, because ${d3.sum(K.twice,r=>r.in_rhea_near)>d3.sum(K.twice,r=>r.delegated_near)/2?'most':'some'} liquid staking tokens are deposited in Rhea and appear under both. It also shows only the public part of the Intents pool, ${fmt.usd(intRow)} of ${fmt.usd(K.poolDay.total)}, and includes ${fmt.usd(escrow)} held for use on other chains. Counted once, ${fmt.usd(once)} sits on NEAR, and the Intents pool is ${fmt.pct(poolPart,0)} of it.`;
  read.map=`The same ${fmt.usd(once)} by where it sits. The Intents pool is split by asset group, as NEAR's dashboard gives it. Staked NEAR is the NEAR behind the liquid staking tokens, wherever the tokens are held, ${fmt.usd(stakedUsd)}. Rhea is its lending market and exchange without the staking tokens deposited in them, ${fmt.usd(rheaOwn)}; with them it is DefiLlama's ${fmt.usd(prot('rhea-lend')+prot('rhea-dex'))}. Every other application together holds ${fmt.usd(otherUsd)}${otherUsd/once<.02?', drawn as Others':''}. Applications too small to draw stay in their group's label.`;
  read.leftOut=`Three figures a reader may expect in the count. The bridge contract holds tokens in use on other chains, so they are not at work on NEAR. Exchange wallets are what DefiLlama labels as the wallets of ${LO.exchanges} exchanges, across all assets: customers' balances, which no application on NEAR holds. DefiLlama's TVL for the chain is not left out: it is inside the count, as Rhea and the smaller applications with the staking tokens deposited in them.`;
  view.once=el=>VZ.waterfall(el,[
    {label:'DefiLlama,\nall applications',short:'Listed',value:listed,total:true,tip:`DefiLlama's ${PR.length} applications on NEAR, added up`},
    {label:'Staking tokens\nheld in Rhea',short:'Counted\ntwice',value:-twice,tip:'Staking tokens deposited in Rhea, counted under liquid staking too'},
    {label:"DefiLlama's\nIntents row",short:'Intents\nrow',value:-intRow,tip:"DefiLlama's row for NEAR Intents: the public part only"},
    {label:'The whole\nIntents pool',short:'The pool',value:K.poolDay.total,tip:'The Intents pool, public and confidential'},
    {label:'Bridge rows,\nset apart',short:'Bridges',value:-escrow,tip:'Escrow for tokens in use on other chains'},
    {label:'Counted\nonce',short:'Once',value:once,total:true,tip:'Value on NEAR, counted once'}],{height:340,fmtV:(v,d)=>d===0?fmt.usd(v,0):el.clientWidth<520?fmt.usd(v,0).replace('$',''):fmt.usd(v)});
  /* The treemap's labels are the reading's figures. In a group that is drawn, applications too small for a box of their
     own are not drawn and stay in the group's label (labelTotal), where the treemap would otherwise move them to
     Others; a whole group too small to draw still goes under Others. */
  const mapTree=places.map(g=>{const sum=d3.sum(g.children,c=>c.value),big=g.children.filter(c=>c.value/once>=.012),small=sum-d3.sum(big,c=>c.value);return sum/once>=.02&&big.length&&small>0&&small/once<.012?{...g,children:big,labelTotal:sum}:g});
  view.map=el=>VZ.treemap(el,{name:'Value on NEAR, counted once',children:mapTree},{height:440});
  view.leftOut=el=>{const row=(a,b,c)=>`<tr><td>${a}</td><td class="num"><b class="fig">${b}</b></td><td>${c}</td></tr>`;el.innerHTML=`<div class="tw"><table class="t chk"><thead><tr><th>Left out</th><th class="num">Value</th><th>What it is</th></tr></thead><tbody>${row('Tokens held by the bridge contract, omni.bridge.near',fmt.usd(bridgeHeld),`${fmt.compact(LO.bridge_wnear,1)} wrapped NEAR, ${fmt.usd(LO.bridge_wnear_usd)}, and ${fmt.int(LO.bridge_zec)} Zcash, ${fmt.usd(LO.bridge_zec_usd)}`)}${row('Exchange wallets on NEAR',fmt.usd(LO.exchanges_usd),`Wallets DefiLlama labels for ${LO.exchanges} exchanges, all assets`)}${row("DefiLlama's TVL for the chain, for reference",fmt.usd(LO.defi_usd),'Lending, DEXs and restaking; inside the count')}</tbody></table></div>`};

  /* DOLLARS. Dollar-pegged tokens in the Intents pool beside the stablecoins DefiLlama counts on NEAR, both on the pool's
     newest day and on the first day of its year; NEAR's place among the chains on stablecoins over market cap; the
     largest single-day falls of DefiLlama's series; and who holds what it counts. */
  const SB=K.stables,sAt=new Map(SB.d.map((d,i)=>[d,SB.usd[i]])),poolAt=new Map(Q.d.map((d,i)=>[d,Q.dollars[i]])),poolDollars=SB.d.map(d=>poolAt.has(d)?poolAt.get(d):null);
  const janDay=`${poolDay.slice(0,4)}-01-01`,dNow=Q.dollars[m],dJan=poolAt.get(janDay),sNow=sAt.get(poolDay),sJan=sAt.get(janDay),sChg=sNow&&sJan?sNow/sJan-1:null;
  const ratios=LC.peers.filter(p=>p.mcap&&p.stablecoins).map(p=>({id:p.chain_id,r:p.stablecoins/p.mcap})).sort((a,b)=>a.r-b.r),nearR=(ratios.find(q=>q.id==='near')||{}).r,nearRank=ratios.findIndex(q=>q.id==='near')+1,peerMed=d3.median(ratios.filter(q=>q.id!=='near'),q=>q.r);
  const falls=SB.d.map((d,i)=>i?{d,by:SB.usd[i]-SB.usd[i-1]}:null).filter(Boolean).sort((a,b)=>a.by-b.by).slice(0,3).sort((a,b)=>d3.ascending(a.d,b.d));
  const H=K.holders,hold=name=>H.find(h=>h.holder===name)||{usd:0,part:0},hTotal=d3.sum(H,h=>h.usd),HTONE={'binancecold3.near':'#d97f2e','Bridge accounts':'#8a70e0','Rhea lending and DEX':'#00b37a','NEAR Intents':'#3f6fe8'};
  f.dollars=dJan?`Stablecoins in the Intents pool are ${(dNow/dJan).toFixed(1)} times their level on 1 January, at ${fmt.usd(dNow)}${sChg!=null?`; on the NEAR chain itself they ${sChg>=0?'rose':'fell'} ${fmt.pct(Math.abs(sChg),0)}`:''}`:`${fmt.usd(dNow)} of stablecoins sits in the Intents pool`;
  ans.dollars=[fmt.usd(dNow),`in stablecoins in the Intents pool on ${dm(poolDay)}${dJan?`, ${(dNow/dJan).toFixed(1)} times the figure on 1 January`:''}`];
  key.dollars=`${fmt.usd(dNow)} in the pool, ${fmt.usd(sNow)} counted on NEAR`;
  key.holders=`${fmt.pct(hold('binancecold3.near').part,0)} in one account, ${fmt.pct(hold('Rhea lending and DEX').part,0)} in NEAR's DeFi`;
  read.dollars=`Two counts of dollars. Stablecoins held in NEAR Intents ${dJan?`went from ${fmt.usd(dJan)} on 1 January to ${fmt.usd(dNow)}`:`came to ${fmt.usd(dNow)} on ${dm(poolDay)}`}. Stablecoins on the NEAR chain itself, by DefiLlama's count, ${sChg!=null?`${sChg>=0?'rose':'fell'} ${fmt.pct(Math.abs(sChg),0)} to ${fmt.usd(sNow)}`:`came to ${fmt.usd(sNow)}`}. ${hold('NEAR Intents').usd<dNow/10?"The two barely overlap, because the pool's stablecoins are deposited from other chains":`The two overlap: intents.near holds ${fmt.usd(hold('NEAR Intents').usd)} of the stablecoins counted on NEAR`}. NEAR's stablecoins are ${fmt.pct(nearR,1)} of its market cap, ${nearRank===1?'the lowest':nearRank===ratios.length?'the highest':`the ${['','','second','third','fourth','fifth','sixth'][nearRank]||nearRank+'th'} lowest`} of the ${numWord(ratios.length)} chains.`;
  read.holders=`Who holds the ${fmt.usd(hTotal)} of stablecoins DefiLlama counts on NEAR, on ${dm(K.holdersDay)}: the 100 largest holders of each of four tokens, in groups. One account, binancecold3.near, holds ${fmt.pct(hold('binancecold3.near').part,1)}; it is named from its account id alone, and so are the bridge accounts, which hold ${fmt.pct(hold('Bridge accounts').part,1)}. Rhea's lending market and exchange hold ${fmt.pct(hold('Rhea lending and DEX').part,1)} and NEAR Intents ${fmt.pct(hold('NEAR Intents').part,1)}. The issuer's own treasury account is left out, because what it holds has not been issued.`;
  view.holders=el=>{hbars(el,H.map(h=>({label:h.holder,value:h.usd,color:HTONE[h.holder]||'#8b918f'})),{fmtV:v=>`${fmt.usd(v)} · ${fmt.pct(v/hTotal,1)}`,labelWidth:230});el.classList.add('rk-stack')};

  /* THE TILE, THE HEADER CHART AND THE GAUGES. The pool at the end of each of the last 60 weeks; dollar-pegged tokens in
     the pool against the first day of the year; NEAR in liquid staking against the same day a year earlier. */
  const poolWeeks=rollUp(Q.d,[{values:Q.total,how:'last'}],'week',{partial:true}).series[0].values.filter(v=>v!=null).slice(-60);
  const jan=Q.d.indexOf(`${poolDay.slice(0,4)}-01-01`),dollars=Q.dollars[m],dollarsJan=jan<0?null:Q.dollars[jan];
  const lsDay=MO.lstNow[0].d,lsNow=d3.sum(MO.lstNow,r=>r.staked),lsAgoDay=addDays(lsDay,-365),lsAgo=lstAt.get(lsAgoDay),lsChg=lsAgo?lsNow/lsAgo-1:null;
  const tile=`${fmt.pct(poolPart,0)} of it is the Intents pool; ${fmt.pct(K.poolDay.conf/K.poolDay.total,0)} of the pool is confidential.`;
  /* NEAR AT WORK. NEAR staked through the liquid staking tokens, by day, and what stNEAR paid in each complete month,
     which gives the one sentence on pay. `cut` is the day issuance was halved, from dim_event; the
     twelve months that ended before it are set against the months that began after it. */
  const wD=L.d.filter(d=>d<=poolDay),wLst=wD.map(d=>lstAt.get(d)),nearAt=new Map(Q.d.map((d,i)=>[d,Q.near_tokens[i]])),wPool=wD.map(d=>nearAt.has(d)?nearAt.get(d):null);
  const wI=wD.length-1,wJ=wD.indexOf(janDay),bothAt=i=>wLst[i]+(wPool[i]||0),bothChg=wJ<0||wPool[wJ]==null?null:bothAt(wI)/bothAt(wJ)-1;
  const lsAll=L.d.map(d=>lstAt.get(d)),lsPk=d3.maxIndex(lsAll),SN=K.stnear,cut=(SUP.cutMark[0]||{}).d;
  const paidBefore=cut?SN.month.map((mo,i)=>periodEnd.month(mo)<cut?SN.paid_a_year[i]:null).filter(v=>v!=null).slice(-12):[],paidAfter=cut?SN.month.map((mo,i)=>mo>cut?SN.paid_a_year[i]:null).filter(v=>v!=null):[];
  const paidThen=d3.median(paidBefore),paidNow=d3.median(paidAfter),paidPart=paidThen?paidNow/paidThen:null,weeksToPeak=cut&&L.d[lsPk]>cut?Math.round((Date.parse(L.d[lsPk])-Date.parse(cut))/6048e5):null;
  const took=MO.security.cut.took,vdDay=lastOf(VD.d),stMean=(a,b)=>d3.mean(VD.stake.filter((v,i)=>v!=null&&VD.d[i]>=a&&VD.d[i]<=b)),stWas=stMean(addDays(took,-90),addDays(took,-1)),stIs=stMean(addDays(vdDay,-89),vdDay),stakeChg=stWas&&stIs?stIs/stWas-1:null;
  f.work=`Liquid-staked NEAR is ${less(lsChg)} a year ago${stakeChg!=null?`; all staked NEAR is ${fmt.pct(Math.abs(stakeChg),1)} ${stakeChg>=0?'higher':'lower'} than before the ${took.slice(0,4)} cut`:''}`;
  ans.work=[fmt.compact(lsNow,1),`NEAR in liquid staking, ${less(lsChg)} a year earlier`];
  key.staying=`${fmt.compact(lsNow,1)} in liquid staking, ${fmt.compact(lsAll[lsPk],1)} at the ${fmt.month(L.d[lsPk])} peak`;
  read.staying=`NEAR staked through the ${numWord(lstTokens.length)} liquid staking tokens: ${fmt.compact(lsNow,1)} on ${dm(lsDay)}, ${less(lsChg)} a year earlier, which is the scorecard's claim. It was highest on ${fmt.date(L.d[lsPk])}, at ${fmt.compact(lsAll[lsPk],1)}${weeksToPeak?`, ${weeksToPeak} weeks after issuance was halved`:''}.${paidPart!=null?` What staking pays ${Math.abs(paidPart-.5)<.06?'halved':`${paidPart<1?'fell':'rose'} to ${fmt.pct(paidPart,0)} of its level`} with the ${cut.slice(0,4)} cut (see <a href="#holder-return">Supply</a>).`:''} The second chart splits the total by token.`;
  /* Liquid staking by token: the third chart of this question. It was a question of its own on the Security page
     until 2026-11-12; the total it adds up to is the first chart's. */
  const tokNow=t=>(MO.lstNow.find(r=>r.token===t)||{}).staked||0,tokAgoAt=L.d.indexOf(lsAgoDay),tokAgo=t=>tokAgoAt<0||!L.by[t]?null:L.by[t][tokAgoAt],tokList=a=>a.join(', ').replace(/, ([^,]*)$/,' and $1');
  key.tokens=lstTokens.map(t=>`${t} ${fmt.compact(tokNow(t),1)}`).join(', ');
  read.tokens=`NEAR held behind each liquid staking token, read from its contract. On ${dm(lsDay)} ${tokList(lstTokens.map(t=>`${t} holds ${fmt.compact(tokNow(t),1)}`))}; a year earlier ${tokList(lstTokens.map(t=>tokAgo(t)?`${t} held ${fmt.compact(tokAgo(t),1)}`:`${t} had not begun`))}. These tokens can be sold without the wait to unstake: they are ${fmt.pct(lsNow/LC.validators.total_stake_near,1)} of all staked NEAR (see <a href="#stake-stays">Security</a>). The month view goes back to ${fmt.month(LSM.m[0])}; daily readings begin in ${fmt.month(L.d[0])}.`;

  /* WHAT IT IS MADE OF, on K.day. What Rhea's lending contract and its two DEX contracts hold in the tokens the
     warehouse can price, and the Intents pool the same day, each split into staked NEAR, NEAR and assets from
     outside. Then the share of each staking token's supply that sits in Rhea, and the NEAR behind it. */
  const MD=K.made,mdUsd=d3.sum(MD,r=>r.usd),mdStaked=d3.sum(MD,r=>r.staked_usd),mdNear=d3.sum(MD,r=>r.wnear_usd),nearOf=r=>(r.staked_usd+r.wnear_usd)/r.usd,mdOf=p=>MD.find(r=>r.place===p)||{staked_usd:0,wnear_usd:0,usd:1};
  const rheaNear=(mdStaked+mdNear)/mdUsd,poolK=d3.sum(parts,k=>Q[k][iK]||0),poolNear=Q.near[iK]/poolK,TW=[...K.twice].sort((a,b)=>b.part_in_rhea-a.part_in_rhea),lstAllNear=d3.sum(TW,r=>r.delegated_near),lstRheaNear=d3.sum(TW,r=>r.in_rhea_near);
  const madeRows=[['NEAR Intents pool',0,Q.near[iK],poolK],...MD.map(r=>[r.place,r.staked_usd,r.wnear_usd,r.usd])].sort((a,b)=>b[3]-a[3]);
  f.made=`NEAR's own DeFi is ${fmt.pct(rheaNear,0)} NEAR or staked NEAR, and Rhea is ${fmt.pct(rhea,1)} of it`;
  ans.made=[fmt.pct(rheaNear,0),`of what Rhea's lending market and exchange hold is NEAR or staked NEAR; Rhea is ${fmt.pct(rhea,1)} of NEAR's DeFi`];
  key.madeOf=`${fmt.pct(nearOf(mdOf('Rhea Lend')),0)} of Rhea Lend is NEAR, ${fmt.pct(nearOf(mdOf('Rhea DEX')),0)} of Rhea DEX; ${fmt.pct(poolNear,0)} of the Intents pool is NEAR`;
  key.inRhea=`${fmt.pct(lstRheaNear/lstAllNear,0)} of all liquid-staked NEAR sits in Rhea`;
  read.madeOf=`What each place holds on ${dm(K.day)}, split into NEAR itself and assets from outside. Rhea's lending market and its exchange, Rhea DEX, hold ${fmt.usd(mdUsd)} in priced tokens: ${fmt.pct(mdStaked/mdUsd,0)} is the staking tokens stNEAR, LiNEAR and rNEAR and ${fmt.pct(mdNear/mdUsd,0)} is wrapped NEAR, so ${fmt.pct(rheaNear,0)} is NEAR in one form or another.${rheaNear>.5?" So NEAR's DeFi follows NEAR's price in dollars.":''} In the Intents pool ${fmt.pct(poolNear,0)} is NEAR and ${fmt.pct(1-poolNear,0)} is assets from outside.`;
  read.inRhea=`The share of each staking token's supply that sits in Rhea's lending market and exchange on ${dm(K.day)}: ${andList(TW.map(r=>`${fmt.pct(r.part_in_rhea,0)} of ${r.token}`))}. In NEAR that is ${fmt.compact(lstRheaNear,1)} of the ${fmt.compact(lstAllNear,1)} staked through the ${numWord(TW.length)} tokens, ${fmt.pct(lstRheaNear/lstAllNear,0)}, and ${fmt.pct(inLend/twice,0)} of it is in the lending market. So liquid staking and NEAR's DeFi are ${lstRheaNear>lstAllNear/2?'largely':'partly'} the same NEAR, and this page does not add the two together.`;
  view.madeOf=el=>VZ.stackColumns(el,[...['Rhea Lend','Rhea DEX'].map(p=>mdOf(p)).filter(r=>r.place).map(r=>({title:`${r.place}, ${fmt.usd(r.usd)}`,segments:[{label:'Staked NEAR',value:r.staked_usd,color:'#4f7fe8'},{label:'NEAR',value:r.wnear_usd,color:'#00a874'},{label:'Outside assets',value:r.usd-r.staked_usd-r.wnear_usd,color:'#8b918f'}]})),{title:`NEAR Intents pool, ${fmt.usd(poolK)}`,segments:[{label:'NEAR',value:Q.near[iK],color:'#00a874'},{label:'Outside assets',value:poolK-Q.near[iK],color:'#8b918f'}]}],{height:300});
  view.inRhea=el=>{hbars(el,TW.map(r=>({label:`${r.token}: ${fmt.compact(r.in_rhea_near,1)} of ${fmt.compact(r.delegated_near,1)} NEAR`,value:r.part_in_rhea,color:'#4f7fe8'})),{fmtV:v=>fmt.pct(v,1),labelWidth:230});el.classList.add('rk-stack')};

  /* CAPITAL AT WORK. How many times the pool turned over in each complete month, the newest against the same month a
     year earlier, and the fees charged over the value held for the three protocols that charge nearly all
     application fees on NEAR. */
  const TN=K.turns,tI=TN.month.length-1,tM=TN.month[tI],tY=TN.month.indexOf(`${+tM.slice(0,4)-1}${tM.slice(4)}`),turnsNow=TN.turns_per_30_days[tI],turnsAgo=tY<0?null:TN.turns_per_30_days[tY];
  const volX=tY<0?null:TN.volume_usd[tI]/TN.volume_usd[tY],poolX=tY<0?null:TN.average_pool_usd[tI]/TN.average_pool_usd[tY],tPk=d3.maxIndex(TN.turns_per_30_days),FY=K.fees,feeOf=name=>FY.find(r=>r.protocol_name===name)||{};
  f.earn=turnsAgo!=null?`The Intents pool turned over ${turnsNow.toFixed(1)} times in ${monthName(tM)}, against ${turnsAgo.toFixed(1)} a year earlier: it is ${poolX.toFixed(1)} times as large, on ${volX.toFixed(1)} times the volume`:`The Intents pool turned over ${turnsNow.toFixed(1)} times in ${monthName(tM)}`;
  ans.earn=[turnsNow.toFixed(1),`times the Intents pool turned over in ${monthName(tM)}${turnsAgo!=null?`; ${turnsAgo.toFixed(1)} a year earlier`:''}`];
  key.turns=`${turnsNow.toFixed(1)} turns in ${monthName(tM)}${turnsAgo!=null?`, ${turnsAgo.toFixed(1)} a year earlier`:''}`;
  read.turns=`How many times the pool turned over in each complete month: volume on all routes over the month's average pool, scaled to 30 days. In ${fmt.month(tM)} ${fmt.usd(TN.volume_usd[tI])} went through a pool that averaged ${fmt.usd(TN.average_pool_usd[tI])}, ${turnsNow.toFixed(1)} turns${turnsAgo!=null?`; a year earlier ${fmt.usd(TN.volume_usd[tY])} went through ${fmt.usd(TN.average_pool_usd[tY])}, ${turnsAgo.toFixed(1)} turns`:''}. Fees are charged on volume, not on what rests in the pool, so a larger pool is not larger earnings. ${fmt.pct(K.poolDay.conf/K.poolDay.total,0)} of the pool sits in confidential balances.`;
  view.turns=chart(()=>({type:'line',x:TN.month,series:[{name:'Times the Intents pool turned over, per 30 days',values:TN.turns_per_30_days,color:'#3f6fe8'}],yFmt:v=>v.toFixed(0),tipFmt:v=>v.toFixed(1)+' turns',tipDate:fmt.month,height:300}));

  /* What the whole page cannot tell: printed once, in the box at the foot of the tab */
  const limits=["How the Intents pool splits into public and confidential balances, and what the confidential part holds. These are NEAR's own figures. The pool's total is checked on chain on the day of the reading, and its main tokens at each month end.",
   'How much is borrowed against the staking tokens deposited in Rhea, so no leverage figure is shown.',
   `Why DefiLlama's count of stablecoins on NEAR falls in single-day steps (${falls.map(q=>`${fmt.usd(Math.abs(q.by))} on ${fmt.date(q.d)}`).join(', ')}). No change over a year is printed for it.`,
   'Who is behind an account. binancecold3.near and the bridge accounts are named from their account names.',
   `What the ${C.unpriced} tokens in the Intents pool with no price here are worth. They are left out of the check on chain.`,
   `Whether a missing day is a fault. ${fNow} days of ${yr} and ${fPrev} of ${+yr-1} are left out of NEAR's DeFi because DefiLlama's reading of Rhea Lend fell to about half and came back while prices did not move.`];
  return{madeRows,TW,TN,wD,wLst,once,onceDay:K.day,poolPart,stakeChg,turnsNow,turnsAgo,turnsMonth:tM,limits,poolWeeks,dollars,dollarsJan,lsNow,lsChg,tile,less,places,steps,LO,SB,poolDollars,H,K,F,Q,n,m,af,day,poolDay,pool,poolDefi,nearClean,usdClean,now,ago,chg,usdNow,fNow,fPrev,lst,rhea,lendLst,since,f,ans,key,read,view};
})();
/* ============================================================================================
   THE SITE IS THESE TWO LISTS. Navigation, the front page, subject pages, search and the library
   are all generated from them. Adding a subject or an analysis means adding one entry.
   ============================================================================================ */
const ETF=VZ.etfFacts();
/* ============================================================================================
   THE ETF PAGE'S FIGURES. Every number its tile, gauges, cards, readings and tables print is worked
   out here from the exported series (LC.etf, LC.more.etf and the absorption table), so they agree
   with each other and with the charts. Fund figures stop on the fund's newest trading day (`day`)
   and chain figures on the newest day read on chain (`chainDay`). The 30 days count the fund's flow
   on the trading days inside them and the chain's issuance on all 30, as the warehouse does.
   ============================================================================================ */
const NRR=(()=>{
  const D=LC.etf.daily,C=LC.etf.chain,X=LC.more.etf,F=X.facts,DY=X.days,P=X.poolDaily,A=EA,HUE=VZ.ETF_HUE,MINT='#d97f2e',CHAIN='#00a874',GREY='#8b918f';
  const x2=v=>`${v<0?'−':''}${Math.abs(v).toFixed(2)}×`,x1=v=>`${v<0?'−':''}${Math.abs(v).toFixed(1)}`,p1=v=>fmt.pct(v,1),p2=v=>fmt.pct(v,2),n2=v=>fmt.compact(v,Math.abs(v)>=1e6?2:0),usd2=v=>fmt.usd(v,2),sp=v=>fmt.signedPct(v,0);
  const list=a=>a.length<2?a.join(''):`${a.slice(0,-1).join(', ')} and ${a[a.length-1]}`,sum=a=>d3.sum(a,v=>v||0),cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
  const addDays=(d,k)=>new Date(Date.parse(d+'T00:00:00Z')+k*864e5).toISOString().slice(0,10),ord=k=>{const v=k%100,s=['th','st','nd','rd'];return k+(s[(v-20)%10]||s[v]||s[0])};
  const lastI=a=>{for(let i=a.length-1;i>=0;i--)if(a[i]!=null)return i;return -1},last=a=>a[lastI(a)],plural=(k,w)=>`${numWord(k)} ${w}${k===1?'':'s'}`;
  const N={x2,HUE,f:{},ans:{},key:{},read:{},sql:{},rows:{},spec:{},view:{}};
  /* ---- Trading days, the seed baskets left out ---- */
  const T=D.d.map((_,i)=>i).filter(i=>D.basis[i]!=='seed_capital'&&D.flow[i]!=null),i0=T[0],iN=T[T.length-1],first=D.d[i0],day=D.d[iN],chainDay=lastOf(C.d),tDays=T.map(i=>D.d[i]);
  const made=T.filter(i=>D.flow_shares[i]>0),left=T.filter(i=>D.flow_shares[i]<0);
  const net=D.cum[iN],created=sum(made.map(i=>D.flow[i])),redeemed=-sum(left.map(i=>D.flow[i])),createdShares=sum(made.map(i=>D.flow_shares[i])),redeemedShares=-sum(left.map(i=>D.flow_shares[i]));
  const first3=sum(T.slice(0,3).map(i=>D.flow[i])),iCreate=lastOf(made),lastCreate=D.d[iCreate],after=T.filter(i=>i>iCreate),idle=after.length,outSince=-sum(after.map(i=>D.flow[i]));
  const shares=last(D.shares),peakShares=d3.max(T,i=>D.shares[i]),sharesChg=shares/peakShares-1;
  const est=T.filter(i=>D.basis[i]==='chain_settlement'),estBars=est.filter(i=>D.flow[i]>0).length,estUsd=sum(est.map(i=>D.flow[i])),prelim=est.filter(i=>D.rep_flow[i]!=null);
  const iRep=lastI(D.rep_cum),repDay=D.d[iRep],repUnder=1-D.cum[iRep]/D.rep_cum[iRep],iPage=T.find(i=>D.basis[i]==='fund_page'),pageFrom=iPage==null?null:D.d[iPage];
  const assets=D.assets[iN],nav=D.nav[iN],nav0=D.nav[i0],paidIn=created+F.seed_usd,gone=paidIn-redeemed-assets,avgCreate=created/createdShares,avgRedeem=redeemedShares?redeemed/redeemedShares:null,under=1-nav/avgCreate;
  const navChg=nav/nav0-1,nearNavChg=(nav/F.nps_last)/(nav0/F.nps_first)-1,goneText=gone>=0?`${fmt.usd(gone)} less than holders put in, net of what they took out`:`${fmt.usd(-gone)} more than holders put in, net of what they took out`;
  /* ---- The fund's flow against the chain's issuance: 30 days, since trading began, and by week ---- */
  /* The 30-day figure on every calendar day that has 30 days of trading behind it. On a trading day it is the
     warehouse's flow_to_issuance_30d_ratio; the days between are filled in from the same two daily series. */
  const iT=DY.d.indexOf(first),win=(a,i)=>{let s=0;for(let k=i-29;k<=i;k++)s+=a[k]||0;return s},kR=DY.d.map((_,i)=>i).filter(i=>i>=iT+29),R30={x:kR.map(i=>DY.d[i]),y:kR.map(i=>win(DY.flow,i)/win(DY.minted,i))};
  const r30=lastOf(A.ratio30),to30=lastOf(A.d),from30=addDays(to30,-29);
  let iUnder=null;for(let k=R30.y.length-1;k>=0&&R30.y[k]<1;k--)iUnder=k;
  const underSince=iUnder==null?null:R30.x[iUnder],beforeUnder=iUnder?{d:R30.x[iUnder-1],v:R30.y[iUnder-1]}:null;
  const cumRatio=lastOf(A.ratio),cumFlow=lastOf(A.flow),cumMinted=lastOf(A.minted);
  const k30=DY.d.map((_,i)=>i).filter(i=>DY.d[i]>=from30&&DY.d[i]<=to30),mintDay=sum(k30.map(i=>DY.minted[i]))/k30.length,received30=sum(k30.map(i=>DY.received[i]));
  const W=rollUp(DY.d,[{name:'f',values:DY.flow,how:'sum'},{name:'m',values:DY.minted,how:'sum'}],'week',{head:true});
  const weeks=W.x.map((w,i)=>({w,flow:W.series[0].values[i],minted:W.series[1].values[i]})).filter(w=>periodEnd.week(w.w)<=lastOf(DY.d)).map(w=>({...w,x:w.flow/w.minted}));
  const backK=DY.d.map((_,i)=>i).filter(i=>DY.d[i]>lastCreate),back=-sum(backK.map(i=>DY.flow[i])),backMinted=sum(backK.map(i=>DY.minted[i]));
  const baskets=mintDay*7/F.nps_last/1e4,basketsUsd=baskets*1e4*nav,spare=cumFlow-cumMinted,oneOn=addDays(to30,Math.ceil(spare/mintDay)),failShares=spare/F.nps_last;
  const cumF=(()=>{let s=0;return DY.d.slice(iT).map((_,k)=>s+=DY.flow[iT+k]||0)})(),cumM=(()=>{let s=0;return DY.d.slice(iT).map((_,k)=>s+=DY.minted[iT+k]||0)})();
  /* ---- Yield, premium, size and the checks ---- */
  const staked=last(D.staked),iU=C.unstaking.reduce((b,v,i)=>v!=null&&v>(C.unstaking[b]||0)?i:b,0),unstake=C.unstaking[iU]>0?{d:C.d[iU],near:C.unstaking[iU],share:C.unstaking[iU]/C.near[iU],page:D.staked[D.d.indexOf(C.d[iU])]}:null;
  const closes=T.filter(i=>D.prem[i]!=null),lastClose=D.d[lastOf(closes)],maxGap=d3.max(closes,i=>Math.abs(D.prem[i])),meanGap=d3.mean(closes,i=>Math.abs(D.prem[i]));
  const estEnd=est.length?D.d[lastOf(est)]:null,early=closes.filter(i=>estEnd&&D.d[i]<=estEnd),late=closes.filter(i=>estEnd&&D.d[i]>estEnd),gapEarly=early.length?d3.mean(early,i=>Math.abs(D.prem[i])):null,gapLate=late.length?d3.mean(late,i=>Math.abs(D.prem[i])):null;
  const near=lastOf(C.near),circ=lastOf(C.circ),iPeak=C.circ.indexOf(d3.max(C.circ)),peakCirc=C.circ[iPeak],peakDay=C.d[iPeak],poolShare=lastOf(C.pool_share),wallets=lastOf(C.wallets),rewards=sum(C.rewards),settled=lastOf(C.settled);
  const rankNow=lastOf(P.rank),valNow=lastOf(P.validators),stakedAll=lastOf(P.staked),ofStake=near/stakedAll,best=d3.min(P.rank),bestDay=P.d[P.rank.indexOf(best)],rank0=P.rank[0],val0=P.validators[0];
  const size=X.size,revenue=(size.find(r=>r.kind==='revenue')||{}).near;
  const CK=id=>LC.etf.checks.find(c=>c.check_id===id),ckShares=CK('etf_nrr_shares_chain_vs_fund'),ckHeld=CK('etf_nrr_near_chain_vs_fund'),ckFlow=CK('etf_nrr_cumulative_flow_vs_reported'),ckMoved=CK('etf_nrr_near_delivered_chain_vs_fund'),ckNav=CK('etf_nrr_nav_vs_coinbase_range');
  const trustDay=D.d[lastI(D.near_in_trust)],same=settled===shares,pc=c=>`${(+c.diff_pct).toFixed(2)}%`,heldAbove=ckHeld.value_a>=ckHeld.value_b;
  Object.assign(N,{D,C,F,T,day,first,chainDay,net,created,redeemed,first3,lastCreate,idle,outSince,shares,peakShares,sharesChg,assets,nav,nav0,gone,goneText,paidIn,r30,to30,from30,underSince,cumRatio,weeks,near,circ,ofStake,rankNow,valNow,settled,same,
    ratio:R30,assetsBy:{x:tDays,y:T.map(i=>D.assets[i])}});

  /* ---- Question 1: is the fund still taking in more NEAR than the chain mints ---- */
  const wl=weeks[0],rest=weeks.slice(1),firstNeg=rest.findIndex(w=>w.x<0),tail=firstNeg<0?[]:rest.slice(firstNeg),head=firstNeg<0?rest:rest.slice(0,firstNeg),tidyTail=tail.every(w=>w.x<0),falling=head.every((w,i)=>w.x<(i?head[i-1].x:wl.x));
  const weekClause=!rest.length?'':tidyTail?`${head.length?(falling?'; the ratio fell every week after':`; the ${plural(head.length,'week')} after read ${list(head.map(w=>x1(w.x)))}`):''}${tail.length?`${head.length?', and in':'; in'} ${tail.length===1?'the last full week':`the last ${numWord(tail.length)} full weeks`} the fund handed NEAR back`:''}`:`; the ${plural(rest.length,'full week')} since read ${list(rest.map(w=>x1(w.x)))}, and below zero the fund handed NEAR back`;
  N.f.absorb=`${r30>=0?`The fund took in ${r30.toFixed(2)} times the NEAR created over the 30 days to ${dm(to30)}, against ${x1(wl.x)} times in its launch week`:`The fund handed back ${(-r30).toFixed(2)} times the NEAR created over the 30 days to ${dm(to30)}; in its launch week it took in ${x1(wl.x)} times`}.`;
  N.ans.absorb=[x2(r30),`the NEAR created, taken in over the 30 days to ${dm(to30)}`];
  N.key.weeks=`${x2(r30)} over 30 days`;N.key.since=`${x2(cumRatio)} since ${dm(first)}`;
  N.read.weeks=`Each pair of bars is the NEAR the fund took in, net of redemptions, beside the NEAR the chain created in the same days; a bar below zero is NEAR handed back. Launch week took in ${x1(wl.x)} times the new NEAR${weekClause}. Over the 30 days to ${dm(to30)} it ${r30>=0?`took in ${r30.toFixed(2)}`:`handed back ${(-r30).toFixed(2)}`} times what was created${r30<1?', which counts against the case':''}. Where the fund's NEAR came from is not known: stake moved between pools in the weeks before its launch (see <a href="#stake-stays">Security</a>).`;
  N.read.since=`Running totals from ${dm(first)}: NEAR into the fund, net, and NEAR created by the chain. The fund's total is ${x2(cumRatio)} the NEAR created.${cumRatio>=1?` It falls slowly: with no flows at all it stays above 1 until about ${fmt.month(oneOn)}, and going under 1 today would take redemptions of ${n2(failShares)} shares, ${fmt.pct(failShares/shares,0)} of the fund.`:''} That is why the card and the scorecard read the last 30 days.`;
  N.sql.weeks=`-- NEAR the fund took in each day, net of redemptions and without the seed baskets, beside the NEAR the chain created.\n-- A day with no trading has no flow. The days start on the Monday of the fund's first trading week.\nselect s.date_day,\n       coalesce(f.flow_near, 0) as into_the_fund_near,\n       s.minted_near as created_near\nfrom gold.fct_supply_daily s\nleft join gold.fct_etf_nrr_daily f on f.date_day = s.date_day and f.flow_basis <> 'seed_capital'\nwhere s.date_day between date '${DY.d[0]}' and date '${lastOf(DY.d)}'\norder by 1;`;
  N.sql.since=`-- Running totals from the fund's first trading day: NEAR into the fund, net, and NEAR created by the chain\nselect s.date_day,\n       sum(coalesce(f.flow_near, 0)) over (order by s.date_day) as into_the_fund_near,\n       sum(s.minted_near) over (order by s.date_day) as created_near\nfrom gold.fct_supply_daily s\nleft join gold.fct_etf_nrr_daily f on f.date_day = s.date_day and f.flow_basis <> 'seed_capital'\nwhere s.date_day between date '${first}' and date '${lastOf(DY.d)}'\norder by 1;`;
  N.spec.weeks=()=>({type:'bar',x:DY.d,series:[{name:'Into the fund, net',values:DY.flow,color:HUE},{name:'Created by the chain',values:DY.minted,color:MINT}],yFmt:v=>fmt.compact(v,0),tipFmt:v=>`${n2(v)} NEAR`,height:320});
  N.spec.since=()=>({type:'line',x:DY.d.slice(iT),series:[{name:'Into the fund, net',values:cumF,color:HUE,label:'Fund'},{name:'Created by the chain',values:cumM,color:MINT,label:'Created'}],endLabels:true,yFmt:v=>fmt.compact(v,0),tipFmt:v=>`${n2(v)} NEAR`,height:320});

  /* ---- Question 2: how much money came in, and is it still coming ---- */
  N.f.flows=`Net inflow is ${fmt.usd(net)}; ${fmt.usd(first3)} came in the first three trading days${idle?`, and no share has been created since ${dm(lastCreate)}`:''}.`;
  N.ans.flows=[fmt.usd(net),`net inflow since launch${idle?`; no new share since ${dm(lastCreate)}`:''}`];
  /* NEAR's reported spot volume on an average day, from the Market page's export, to set the fund's inflow beside */
  const spotDay=MO.market&&MO.market.fund&&MO.market.spot?MO.market.spot.volume_a_day:null;
  N.read.flows=`A day's flow is the change in shares times that day's NAV. ${fmt.usd(first3)} came in the first three trading days${idle?`; no share has been created since ${dm(lastCreate)}, and ${fmt.usd(outSince)} has left since`:''}.${est.length?` The ${plural(est.length,'day')} from ${dm(D.d[est[0]])} to ${dm(estEnd)} are estimated from NEAR settling on chain (the paler bars).`:''} On ${dm(repDay)} the running total was ${p2(Math.abs(repUnder))} ${repUnder>=0?'under':'over'} SoSoValue's (the dots).${spotDay?` The whole net inflow, ${fmt.usd(MO.market.fund.flow)}, equals ${fmt.pct(MO.market.fund.flow/spotDay,0)} of one average day of NEAR's reported spot trading.`:''}`;
  N.sql.flows=`-- Each trading day's net flow, the running total, how the flow was reached, and SoSoValue's running total\n-- on the days the data here holds one. The seed capital is left out.\nselect date_day, flow_usd, cumulative_flow_usd, flow_basis, reported_cumulative_usd\nfrom gold.fct_etf_nrr_daily\nwhere flow_usd is not null and flow_basis is distinct from 'seed_capital'\norder by 1;`;
  N.rows.flows=()=>({cols:['date_day','flow_usd','cumulative_flow_usd','flow_basis','reported_cumulative_usd'],rows:T.map(i=>[D.d[i],D.flow[i],D.cum[i],D.basis[i],D.rep_cum[i]])});

  /* ---- Question 3: what the fund's holders have made ---- */
  N.f.value=`Holders have ${fmt.usd(assets)}, ${gone>=0?`${fmt.usd(gone)} less`:`${fmt.usd(-gone)} more`} than they put in net of redemptions; the average share was created at ${usd2(avgCreate)} and is worth ${usd2(nav)}.`;
  N.ans.value=[fmt.usd(assets),`net assets; ${goneText}`];
  N.read.value=`Net assets beside the money put in less the money taken out, the seed included: all holders together at NAV, not any one holder's return. Since the first trading day NEAR moved ${fmt.signedPct(nearNavChg,1)} and a share ${fmt.signedPct(navChg,1)}. NEAR ${F.near_before>=0?'rose':'fell'} ${fmt.pct(Math.abs(F.near_before),0)} in the 30 days before trading began and stands ${sp(F.near_since)} since ${dm(F.seed_day)}, while ${numWord(F.peers)} peers stand ${sp(F.peers_since_best)} to ${sp(F.peers_since_worst)} (see <a href="#price">Market</a>). No share has been created at a NAV under ${usd2(F.lowest_creation_nav)}.`;
  N.sql.value=`-- Net assets, and the money put in less the money taken out with the seed capital included, on each trading day\nselect date_day, net_assets_usd,\n       cumulative_flow_usd + (select net_assets_usd from gold.fct_etf_nrr_daily where flow_basis = 'seed_capital') as net_money_put_in_usd\nfrom gold.fct_etf_nrr_daily\nwhere flow_usd is not null and flow_basis is distinct from 'seed_capital'\norder by 1;`;
  N.spec.value=()=>({type:'line',x:tDays,series:[{name:'Net assets',values:T.map(i=>D.assets[i]),color:HUE,area:true,label:'Net assets'},{name:'Net money put in',values:T.map(i=>D.cum[i]+F.seed_usd),color:MINT,label:'Put in'}],endLabels:true,yFmt:v=>fmt.usd(v,0),tipFmt:v=>fmt.usd(v),height:300});

  /* ---- Question 4: what a share earns in NEAR, and what holding it costs ---- */
  const rates=[['Staking on the network',F.stake_rate,GREY,'staking_on_the_network'],['The fund before expenses, by Bitwise',F.gross_rate,HUE,'fund_before_expenses'],["The fund's wallets, measured on chain",F.chain_rate,HUE,'fund_wallets_on_chain'],["A share after the fund's expenses, by Bitwise",F.net_rate,HUE,'share_after_expenses'],["A share's NEAR, measured",F.share_rate,HUE,'share_measured'],['Issuance',F.supply_growth,MINT,'issuance']].filter(r=>r[1]!=null);
  const pts=v=>(100*v).toFixed(2);
  /* Staking directly, less issuance: after a pool's fee (what the liquid staking tokens paid) and before it, on the newest day, as the Supply page prints them */
  const liqNow=lastOf(MO.yieldDaily.liquid.filter(v=>v!=null)),stakeLo=liqNow-DN.gross_inflation_rate,stakeHi=DN.real_staking_yield_rate,pt1=v=>(100*v).toFixed(1),overIss=F.net_rate-F.supply_growth;
  N.f.yield=`A share earns ${p2(F.net_rate)} a year in NEAR after the fund's expenses, ${fmt.pct(F.net_rate/F.gross_rate,0)} of the ${p2(F.gross_rate)} the fund earns. That is ${pts(Math.abs(overIss))} points a year ${overIss>=0?'above':'below'} issuance (${p2(F.supply_growth)}), against ${pt1(stakeLo)} to ${pt1(stakeHi)} points for staking directly, depending on the pool's fee.`;
  N.ans.yield=[p2(F.net_rate),`a year in NEAR reaches a share; staking pays ${p2(F.stake_rate)}`];
  const gapsDown=closes.map(i=>Math.abs(D.prem[i])).sort((a,b)=>b-a),oneOut=gapsDown.length>2&&gapsDown[0]>2*gapsDown[1];
  N.key.rates=`${p2(F.net_rate)} reaches a share`;N.key.premium=oneOut?`${closes.length-1} of ${closes.length} closes were within ${gapsDown[1].toFixed(2)}% of NAV`:`All ${closes.length} closes so far were within ${maxGap.toFixed(2)}% of NAV`;
  N.read.rates=`Each bar is a rate in % a year, in NEAR; the network's rate and issuance are over the 30 days to ${dm(F.rate_day)}. The fund's wallets earned ${p2(F.chain_rate)} on chain over ${F.chain_days} days, against the network's ${p2(F.stake_rate)}. Bitwise publishes its rate before and after the fund's staking expenses; the data here does not show what those are. The fund is ${staked>=0.9999?'fully staked':`${p1(staked)} staked`}, so a redemption waits for unstaking${unstake?`: ${n2(unstake.near)} NEAR, ${p1(unstake.share)} of the fund, was unstaking on ${dm(unstake.d)}`:''}.`;
  N.read.premium=`Each bar compares the close with that day's NAV: what a buyer on the exchange pays above or below the fund's value. Shares closed within ${maxGap.toFixed(2)}% of NAV on the ${closes.length} of ${T.length} trading days with a close, ${meanGap.toFixed(2)}% on average${gapEarly!=null&&gapLate!=null?`: ${gapEarly.toFixed(2)}% to ${dm(estEnd)} and ${gapLate.toFixed(2)}% since`:''}. The closes run to ${dm(lastClose)}, as far as Bitwise's chart reached when it was read.`;
  N.sql.rates=`-- Six yearly rates in NEAR: what staking pays on the network, what the fund earns before and after its expenses\n-- (Bitwise's page), what its wallets earned on chain over ${F.chain_days} days, what one share's NEAR grew by, and issuance\nwith d as (select * from gold.fct_etf_nrr_daily where flow_basis <> 'seed_capital'),\n     net as (select * from gold.fct_net_dilution_daily where date_day <= (select max(date_day) from d) order by date_day desc limit 1),\n     chain as (select * from gold.fct_etf_nrr_chain_daily order by date_day desc limit ${F.chain_days}),\n     page as (select date_day, near_in_trust / shares_outstanding as near_per_share from d\n              where fund_page_shares is not null and near_in_trust is not null)\nselect 'staking_on_the_network' as rate, (select nominal_staking_yield_rate from net) as per_year\nunion all select 'fund_before_expenses', (select arg_max(gross_staking_rate, date_day) from d where gross_staking_rate is not null)\nunion all select 'fund_wallets_on_chain', (select avg(rewards_near) * 365 / avg(near_in_wallets) from chain)\nunion all select 'share_after_expenses', (select arg_max(net_staking_rate, date_day) from d where net_staking_rate is not null)\nunion all select 'share_measured', (select (arg_max(near_per_share, date_day) / arg_min(near_per_share, date_day) - 1) * 365.0\n                                           / datediff('day', min(date_day), max(date_day)) from page)\nunion all select 'issuance', (select gross_inflation_rate from net);`;
  N.rows.rates=()=>({cols:['rate','per_year'],rows:rates.map(r=>[r[3],r[1]])});
  N.view.rates=el=>{hbars(el,rates.map(r=>({label:r[0],value:+(100*r[1]).toFixed(2),color:r[2]})),{fmtV:v=>`${v.toFixed(2)}%`,labelWidth:290});el.classList.add('rk-stack')};
  N.sql.premium=`-- How far the closing market price is above or below NAV, each trading day with a close\nselect date_day, premium_discount_pct\nfrom gold.fct_etf_nrr_daily\nwhere premium_discount_pct is not null\norder by 1;`;
  N.rows.premium=()=>({cols:['date_day','premium_discount_pct'],rows:closes.map(i=>[D.d[i],D.prem[i]])});

  /* ---- Question 5: how big the fund is on NEAR ---- */
  N.f.size=`The fund's ${fmt.compact(near,1)} NEAR is ${p2(circ)} of circulating supply and ${p1(ofStake)} of all staked NEAR; its pool is the ${ord(rankNow)} largest of ${valNow}.`;
  N.ans.size=[fmt.compact(near,1),`NEAR, ${p2(circ)} of circulating supply`];
  N.key.circ=`${p2(circ)} of circulating supply`;N.key.beside=`${fmt.compact(near,1)} NEAR beside ${plural(size.length-1,'other holder')}`;
  N.read.circ=`NEAR in the fund as a share of circulating supply, by day; the mark is its peak, ${p2(peakCirc)}. It is counted on chain in the wallets Bitwise lists, inside ${X.pool}, where the fund is ${p1(poolShare)} of the stake. That pool went from ${ord(rank0)} of ${val0} pools before launch to ${ord(best)} by ${dm(bestDay)} and is ${ord(rankNow)} of ${valNow} now (see <a href="#s-security">Security</a>). Other pools carry a fund's name, but no owner is confirmed, so nothing else is counted.`;
  N.read.beside=`NEAR that the data here measures in one place on ${dm(chainDay)}: the fund, the liquid staking tokens by the NEAR delegated behind them, NEAR's revenue wallets and the protocol treasury. veNEAR is left out because it is not an amount of NEAR.${revenue?` The fund holds ${x1(near/revenue)} times the NEAR in the revenue wallets.`:''}`;
  N.sql.circ=`-- NEAR in the fund's listed wallets as a share of circulating supply, each day\nselect date_day, share_of_circulating_supply\nfrom gold.fct_etf_nrr_chain_daily\norder by 1;`;
  N.sql.beside=`-- NEAR held in one place on ${dm(chainDay)}: the fund, the liquid staking tokens, NEAR's revenue wallets and the treasury\nwith day as (select max(date_day) as d from gold.fct_etf_nrr_chain_daily),\n     bal as (select account_id, balance_near from gold.fct_wallet_balance_daily, day where date_day = day.d)\nselect 'The Bitwise ETF' as holder, near_in_wallets as near\nfrom gold.fct_etf_nrr_chain_daily, day where date_day = day.d\nunion all\nselect token, delegated_near from gold.fct_lst_snapshot\nwhere snapshot_date = (select max(snapshot_date) from gold.fct_lst_snapshot, day where snapshot_date <= day.d + 1)\nunion all\nselect 'NEAR''s revenue wallets', sum(balance_near) from bal\nwhere account_id in (select distinct account_id from gold.fct_revenue_inflows_daily)\nunion all\nselect 'Protocol treasury', balance_near from bal where account_id = 'treasury.near'\norder by near desc;`;
  N.rows.beside=()=>({cols:['holder','near'],rows:size.map(r=>[r.name,r.near])});
  N.spec.circ=()=>({type:'area',step:true,x:C.d,series:[{name:'Share of circulating supply',values:C.circ,color:HUE}],marks:[{d:peakDay,label:'Peak'}],yFmt:v=>fmt.pct(v,1),tipFmt:v=>fmt.pct(v,2),height:300});
  N.view.beside=el=>{hbars(el,size.map(r=>({label:r.name,value:r.near,color:r.kind==='fund'?HUE:GREY})),{fmtV:v=>fmt.compact(v,1),labelWidth:210});el.classList.add('rk-stack')};

  /* ---- Question 6: can the fund be checked without taking its word ---- */
  const sharesAt=C.d.map(d=>{let v=null;D.d.forEach((x,i)=>{if(x<=d&&D.shares[i]!=null)v=D.shares[i]});return v}),gap=sharesAt.map((v,i)=>v==null||C.settled[i]==null?null:v-C.settled[i]);
  let lastGap=-1;gap.forEach((v,i)=>{if(v)lastGap=i});
  const fundShares="(select d.shares_outstanding from gold.fct_etf_nrr_daily d\n        where d.date_day <= c.date_day and d.shares_outstanding is not null\n        order by d.date_day desc limit 1)";
  N.f.check=`${same?`The chain counts the same ${fmt.int(shares)} shares as the fund`:`The chain counts ${fmt.int(settled)} shares against the fund's ${fmt.int(shares)}`}, and the NEAR held is ${pc(ckHeld)} ${heldAbove?'above':'below'} Bitwise's figure.`;
  N.ans.check=same?[fmt.int(settled),`shares on chain and on Bitwise's page; chain NEAR within ${pc(ckHeld)}`]:[fmt.int(settled),`shares on chain, against ${fmt.int(shares)} on Bitwise's page`];
  N.key.counts=same?`${fmt.int(shares)} both ways`:`${fmt.int(settled)} against ${fmt.int(shares)}`;N.key.gap=lastGap<gap.length-1?`Zero since ${dm(C.d[lastGap+1])}`:`${fmt.int(Math.abs(gap[lastGap]))} shares today`;
  N.read.check=`The chain counts whole baskets of NEAR settling in the fund's listed wallets: ${same?`${fmt.int(settled)} shares, the same as the fund's`:`${fmt.int(settled)} shares against the fund's ${fmt.int(shares)}`}. The two counts step apart and meet again, because the chain nets orders against each other; ${same?'there is no gap now':`the gap now is ${fmt.int(Math.abs(settled-shares))} shares`}.${est.length?` From ${dm(D.d[est[0]])} to ${dm(estEnd)} the fund's count was itself taken from the chain, so those ${plural(est.length,'day')} test nothing.`:''} In the table, the NEAR held includes ${fmt.compact(rewards,1)} NEAR of staking rewards.`;
  N.sql.counts=`-- The fund's share count, carried forward to each day on chain, and the shares settled on chain\nselect c.date_day,\n       ${fundShares} as fund_shares,\n       c.running_settled_shares as settled_on_chain\nfrom gold.fct_etf_nrr_chain_daily c\norder by 1;`;
  N.sql.gap=`-- How far the fund's share count is ahead of the chain, each day\nselect c.date_day,\n       ${fundShares} - c.running_settled_shares as gap\nfrom gold.fct_etf_nrr_chain_daily c\norder by 1;\n\n-- The five checks in the table under the charts, as this site keeps them\nselect check_id, source_a, value_a, source_b, value_b, diff_pct, independence, status\nfrom gold.dq_reconciliation\nwhere check_id like 'etf_nrr_%'\norder by check_id;`;
  N.rows.counts=()=>({cols:['date_day','fund_shares','settled_on_chain'],spec:{x:C.d,series:[{name:"Fund's share count",values:sharesAt},{name:'Settled on chain',values:C.settled}],tipFmt:fmt.int}});
  N.spec.counts=()=>({type:'line',step:true,x:C.d,series:[{name:"Fund's share count",values:sharesAt,color:HUE,label:'Fund'},{name:'Settled on chain',values:C.settled,color:CHAIN,label:'Chain'}],yFmt:v=>fmt.compact(v,0),tipFmt:fmt.int,height:250});
  N.spec.gap=()=>({x:C.d,series:[{name:'Shares apart',values:gap,color:HUE}],tipFmt:v=>fmt.int(Math.abs(v))});
  N.view.gap=el=>VZ.divergingBars(el,{x:C.d,values:gap,height:250,pos:HUE,neg:CHAIN,posLabel:'Fund ahead of the chain',negLabel:'Chain ahead of the fund',tipLabel:'Shares apart',fmtTip:v=>fmt.int(Math.abs(v)),fmtAxis:v=>v?fmt.compact(v,0):'0'});
  const free=c=>c.independence==='independent'?'independent sources':'same upstream, so it proves less';
  const checkRows=[
   ['Shares',`${fmt.int(ckShares.value_a)} in whole baskets`,fmt.int(ckShares.value_b),ckShares.value_a===ckShares.value_b?'Equal':pc(ckShares),dm(day),`The count, to the basket; ${free(ckShares)}`],
   ['NEAR delivered',`${n2(ckMoved.value_a)} moved in after the seed`,`${n2(ckMoved.value_b)} the shares stand for`,pc(ckMoved),dm(chainDay),`What was paid in; ${free(ckMoved)}`],
   ['NEAR held',`${n2(ckHeld.value_a)} in the listed wallets`,`${n2(ckHeld.value_b)} in trust, by Bitwise`,pc(ckHeld),dm(trustDay),`What is there now, rewards included; ${free(ckHeld)}`],
   ['NAV',`${fmt.int(ckNav.value_a)} of ${fmt.int(ckNav.value_b)} trading days inside`,"NEAR's low and high on Coinbase that day",ckNav.value_a===ckNav.value_b?'None outside':`${fmt.int(ckNav.value_b-ckNav.value_a)} outside`,`${dm(first)} to ${dm(day)}`,`The NEAR price each NAV implies; ${free(ckNav)}`],
   ['Net inflow',usd2(ckFlow.value_a),`${usd2(ckFlow.value_b)}, by SoSoValue`,pc(ckFlow),dm(repDay),cap(free(ckFlow))]];
  N.checks=`<div class="tw nrr-chk"><table class="t chk"><thead><tr><th>Check</th><th>On chain, or worked out here</th><th>The fund, or another source</th><th>Apart</th><th>As of</th><th>What it tests</th></tr></thead><tbody>${checkRows.map(r=>`<tr><td><b>${r[0]}</b></td><td>${r[1]}</td><td>${r[2]}</td><td><b class="fig">${r[3]}</b></td><td>${r[4]}</td><td>${r[5]}</td></tr>`).join('')}</tbody></table></div>`;

  /* ---- Question 7: what would change this reading ---- */
  const STAMP={holds:['holds','Holds'],against:['risk','Against'],crossed:['risk','Crossed'],watch:['pending','Watched']},gapNow=+ckHeld.diff_pct,ahead=F.net_rate-F.supply_growth;
  const TR=[
   {id:'flow_to_issuance_30_days',what:'NEAR taken in over NEAR created, 30 days',to:'etf-absorption',st:r30>=1?'holds':'against',fig:x2(r30),v:r30,bar:1,
    text:`The scorecard's claim, with a bar of 1.${r30<1&&underSince?` It has been under 1 since ${dm(underSince)}.`:''} Four weeks in a row of net creations above the NEAR created that week would turn it.`},
   {id:'flow_to_issuance_since_trading_began',what:'The same since trading began',to:'etf-absorption--since',st:'watch',fig:x2(cumRatio),v:cumRatio,
    text:`${cumRatio>=1?`It cannot go under 1 before about ${fmt.month(oneOn)} unless ${fmt.pct(failShares/shares,0)} of the fund is redeemed, so it says little about demand today.`:'It is watched beside the 30-day test.'}`},
   {id:'trading_days_since_a_share_was_created',what:'Trading days since a share was created',to:'etf-flows',st:'watch',fig:String(idle),v:idle,
    text:`The last creation was on ${dm(lastCreate)}.`},
   {id:'shares_against_their_peak',what:'Shares against their peak',to:'etf-flows',st:'watch',fig:fmt.signedPct(sharesChg,1),v:sharesChg,
    text:`${fmt.int(shares)} shares against ${fmt.int(peakShares)} at the most.`},
   {id:'near_held_chain_against_fund_pct',what:'NEAR held: the chain against the fund',to:'etf-check',st:ckHeld.status==='agree'?'holds':'crossed',fig:pc(ckHeld),v:gapNow,bar:1,
    text:`This site's check allows 1%. A gap that keeps growing would mean the fund uses wallets or a pool this site does not read.`},
   {id:'share_staking_rate_less_issuance',what:"A share's staking rate after expenses, less issuance",to:'etf-yield',st:ahead>=0?'holds':'crossed',fig:`${ahead>=0?'+':'−'}${pts(Math.abs(ahead))} points`,v:ahead,bar:0,
    text:`${p2(F.net_rate)} against ${p2(F.supply_growth)}. Below zero, a share's NEAR would grow more slowly than the supply.`},
   {id:'largest_gap_between_close_and_nav_pct',what:'Largest gap between a close and NAV',to:'etf-yield--premium',st:'watch',fig:`${maxGap.toFixed(2)}%`,v:maxGap,
    text:`A gap that widens would mean creating and redeeming shares no longer holds the price to the fund's value.`}];
  const tc={holds:0,against:0,crossed:0,watch:0};TR.forEach(r=>tc[r.st]++);const barred=TR.length-tc.watch,lost=tc.against+tc.crossed;
  N.trip=TR;
  N.f.trip=`${cap(numWord(tc.holds))} of the ${numWord(barred)} tests under this page ${tc.holds===1?'holds':'hold'}${lost?` and ${numWord(lost)} ${lost===1?'stands':'stand'} against the case`:''}; ${numWord(tc.watch)} more figures are watched without a bar.`;
  N.ans.trip=[`${tc.holds} of ${barred}`,`tests with a bar hold${lost?`; ${numWord(lost)} ${lost===1?'stands':'stand'} against the case`:''}`];
  N.read.trip=`Each row is something this page's reading rests on, the figure it stands at today and what would change it. The first two are the same ratio over two windows: the scorecard tests the last 30 days, because that is the window that can move, and the figure since trading began is only watched. Each name links to the question that shows it.`;
  N.sql.trip=`-- The figures this page is watched by, each from the table that keeps it. The first is the scorecard's claim.\nwith d as (select * from gold.fct_etf_nrr_daily where flow_basis <> 'seed_capital'),\n     a as (select * from gold.fct_etf_absorption_daily order by date_day desc limit 1),\n     net as (select * from gold.fct_net_dilution_daily where date_day <= (select max(date_day) from d) order by date_day desc limit 1)\nselect 'flow_to_issuance_30_days' as test, value, threshold as bar\nfrom gold.fct_thesis_scorecard where claim_id = 'etf_took_in_more_than_issuance'\nunion all select 'flow_to_issuance_since_trading_began', (select cumulative_flow_to_issuance_ratio from a), null\nunion all select 'trading_days_since_a_share_was_created',\n          (select count(*) from d where date_day > (select max(date_day) from d where flow_shares > 0)), null\nunion all select 'shares_against_their_peak', (select arg_max(shares_outstanding, date_day) / max(shares_outstanding) - 1 from d), null\nunion all select 'near_held_chain_against_fund_pct', diff_pct, tolerance_pct\n          from gold.dq_reconciliation where check_id = 'etf_nrr_near_chain_vs_fund'\nunion all select 'share_staking_rate_less_issuance',\n          (select arg_max(net_staking_rate, date_day) from d where net_staking_rate is not null) - (select gross_inflation_rate from net), 0\nunion all select 'largest_gap_between_close_and_nav_pct', (select max(abs(premium_discount_pct)) from d), null\norder by 1;`;
  N.rows.trip=()=>({cols:['test','value','bar'],rows:[...TR].sort((a,b)=>a.id<b.id?-1:1).map(r=>[r.id,r.v,r.bar==null?null:r.bar])});
  N.view.trip=el=>{el.innerHTML=`<div class="tw"><table class="t chk trip"><thead><tr><th>What the reading rests on</th><th>Today</th><th>What would change it</th></tr></thead><tbody>${TR.map(r=>`<tr><td><a href="#${r.to}">${r.what}</a></td><td><b class="fig">${r.fig}</b><span class="stamp ${STAMP[r.st][0]}">${STAMP[r.st][1]}</span></td><td>${r.text}</td></tr>`).join('')}</tbody></table></div>`};

  /* ---- The header and the home tile ---- */
  N.blurb='NRR, the fund that holds NEAR for US investors: whether it takes in more NEAR than the chain creates, what flowed in, what holders have made and earn, and whether the chain agrees with the fund.';
  N.limits=['Where the fund\'s NEAR came from, and whether any of it was bought on the market: a creation is NEAR delivered to the fund.',
   'Who holds the shares, and why creations stopped or started: the data cannot tell a move in price from a change in demand.',
   'What the fund\'s staking expenses are and who receives them. Bitwise publishes its rate before and after them.',
   'Whether other pools that carry a fund\'s name belong to one. No owner is confirmed, so only the wallets Bitwise lists are counted.'];
  N.tile=`${idle?`No share has been created since ${dm(lastCreate)}.`:`Shares were last created on ${dm(lastCreate)}.`} It holds ${fmt.compact(near,1)} NEAR, ${p2(circ)} of circulating supply.`;
  N.kp=[['Shares outstanding',fmt.int(shares)],['NAV a share',usd2(nav)],['Trading days since a share was created',String(idle)]];
  return N;
})();
/* ============================================================================================
   THE MARKET PAGE'S FIGURES. Every number its tile, gauges, cards and readings print is worked out
   here from the exported series (LC.more.market, LC.peers and the multiples), so they agree with
   each other and with the charts. Prices, supply and ranks by market cap run to the newest full day
   (`day`); fees and multiples stop on the settled fee day (`set`). The median peer is the median of
   the six other chains. A year of income is the 30 days to the settled day times 365/30.
   ============================================================================================ */
const bump=VZ.peerBump('fees');
const nearRanks=bump.series.find(s=>s.key==='near').values.filter(v=>v!=null);
const MKT=(()=>{
  const K=MO.market,P=K.prices,X=K.multiples,N9=K.ninety,G=K.growth,chains=LC.peers.map(p=>p.chain_id),others=chains.filter(c=>c!=='near');
  const n=P.d.length-1,day=P.d[n],day0=P.d[0],set=LC.windows.fees,yr=day.slice(0,4),nm=VZ.nameOf,HUE='#d9658f',GREY='#8b918f';
  const addDays=(d,k)=>new Date(Date.parse(d+'T00:00:00Z')+k*864e5).toISOString().slice(0,10);
  const sp=(v,d=0)=>fmt.signedPct(v,d),pc=(v,d=0)=>fmt.pct(Math.abs(v),d),times=(v,d=2)=>v.toFixed(d)+'×',dir=v=>v>=0?'up':'down',rose=v=>v>=0?'rose':'fell';
  const ORD=['','1st','2nd','3rd','4th','5th','6th','7th'],PLACE=['','the highest','second','third','fourth','fifth','sixth','seventh'];
  const andList=a=>a.length>1?`${a.slice(0,-1).join(', ')} and ${a[a.length-1]}`:a.join(''),count=k=>['no','one','two','three','four','five','six','seven'][k]||String(k);
  const gOf=c=>G.find(r=>r.chain_id===c),pOf=c=>LC.peers.find(p=>p.chain_id===c),gN=gOf('near'),pN=pOf('near');
  const per=g=>g==='day'?'date_day':`date_trunc('${g}', date_day)`;
  const f={},ans={},key={},read={},view={},sql={},rows={},sqlFor={},lines={};

  /* PRICE AGAINST THE PEERS. Closes of the UTC day. The year runs from the close 365 days before the newest day. */
  const px=(c,d)=>P.by[c][P.d.indexOf(d)],chg=(c,a=day0,b=day)=>px(c,b)/px(c,a)-1,med=(a,b)=>d3.median(others,c=>chg(c,a,b));
  const nearYr=chg('near'),peerYr=med(day0,day),lo=d3.min(others,c=>chg(c)),hi=d3.max(others,c=>chg(c));
  /* NEAR's path over the median peer's, both set to 1 on the first day */
  const rel=P.d.map((_,i)=>(P.by.near[i]/P.by.near[0])/d3.median(others,c=>P.by[c][i]/P.by[c][0]));
  const inYr=d3.range(n+1).filter(i=>P.d[i].slice(0,4)===yr),iLow=inYr[d3.minIndex(inYr,i=>P.by.near[i])],iHigh=inYr[d3.maxIndex(inYr,i=>P.by.near[i])];
  const dec31=`${+yr-1}-12-31`,ytd=P.d.includes(dec31)?chg('near',dec31,day):null,d30=chg('near',addDays(day,-30),day),offHigh=1-P.by.near[n]/P.by.near[iHigh],priceNow=P.by.near[n],highIs30=P.d[iHigh]===addDays(day,-30);
  /* The run before the fund's first day of trading: NEAR's lowest close in the two weeks before that day, its highest
     close after that low and before the fund, and where it stood on the eve of the first dated event inside the run */
  const fund=K.fundDay,run=(()=>{const w0=P.d.indexOf(addDays(fund,-14)),w1=P.d.indexOf(addDays(fund,-1));if(w0<0||w1<0)return null;
    const ix=d3.range(w0,w1+1),a=ix[d3.minIndex(ix,i=>P.by.near[i])],up=ix.filter(i=>i>=a),b=up[d3.maxIndex(up,i=>P.by.near[i])];if(b<=a)return null;
    const ev=K.marks.filter(m=>m.d>P.d[a]&&m.d<=P.d[b]).sort((p,q)=>p.d<q.d?-1:1)[0],e=ev?P.d.indexOf(addDays(ev.d,-1)):-1;
    return{a:P.d[a],b:P.d[b],pa:P.by.near[a],pb:P.by.near[b],up:P.by.near[b]/P.by.near[a]-1,peer:med(P.d[a],P.d[b]),eve:e>a?{d:P.d[e],p:P.by.near[e],up:P.by.near[e]/P.by.near[a]-1}:null}})();
  const sinceFund=P.d.includes(fund)?{near:chg('near',fund,day),peer:med(fund,day)}:null;
  /* The seven lines, the six peers first and NEAR last so that it is drawn on top */
  const order=[...others].sort((a,b)=>chg(b)-chg(a)).concat('near');
  lines.peers=order.map(c=>({name:nm(c),label:nm(c),values:P.by[c].map(v=>v==null?null:v/P.by[c][0]*100),how:'last',color:VZ.hueOf(c),width:c==='near'?3.25:1.75}));
  /* The scale runs from the power of ten under the lowest point to a round figure above the highest */
  const allIdx=lines.peers.flatMap(s=>s.values).filter(v=>v!=null),topIdx=d3.max(allIdx)*1.12,pow=10**Math.floor(Math.log10(topIdx)),peersDomain=[10**Math.floor(Math.log10(d3.min(allIdx))),[1,2,3,5,10].map(k=>k*pow).find(v=>v>=topIdx)];
  f.price=`NEAR is ${dir(nearYr)} ${pc(nearYr)} in the year to ${dm(day)}${hi<0?`, and all six peers are down, by ${pc(hi)} to ${pc(lo)}`:`; the median of six peers is ${dir(peerYr)} ${pc(peerYr)}`}.`;
  ans.price=[sp(nearYr,1),`in the year to ${dm(day)}; the median of six peers ${sp(peerYr,1)}`];
  key.pricePeers=`NEAR ${sp(nearYr,1)}; the six peers ${sp(lo)} to ${sp(hi)}`;
  key.priceLong=offHigh<.005?`${fmt.usd(priceNow,2)} on ${dm(day)}, ${yr}'s highest close`:`${fmt.usd(priceNow,2)} on ${dm(day)}, ${pc(offHigh)} under ${yr}'s highest close`;
  read.pricePeers=`Each line is one token's price, set to 100 on ${fmt.date(day0)}, on a log scale. NEAR ends the year ${dir(nearYr)} ${pc(nearYr)}${hi<0?`; the six peers fell ${pc(hi)} to ${pc(lo)}`:lo>=0?`; the six peers rose ${pc(lo)} to ${pc(hi)}`:`; the six peers moved ${sp(lo)} to ${sp(hi)}`}.${run?` From ${dm(run.a)} to ${dm(run.b)}, before the Bitwise fund's first day of trading, NEAR went from ${fmt.usd(run.pa,2)} to ${fmt.usd(run.pb,2)}.`:''}${sinceFund?` From the fund's first close${run?'':` on ${dm(fund)}`} to ${dm(day)} NEAR is ${sp(sinceFund.near,1)} and the median peer ${sp(sinceFund.peer,1)}.`:''} The marks are dated events and name no cause.`;
  read.priceLong=`NEAR's close by day, week or month. It is ${fmt.usd(priceNow,2)} on ${dm(day)}${ytd!=null?`, ${sp(ytd)} from the close of 31 December ${+yr-1}`:''}. ${yr}'s lowest close was ${fmt.usd(P.by.near[iLow],2)} on ${dm(P.d[iLow])} and its highest ${fmt.usd(P.by.near[iHigh],2)} on ${dm(P.d[iHigh])}${offHigh<.005?'':`; the price is ${pc(offHigh)} under that high${highIs30?', which was 30 days earlier':` and ${dir(d30)} ${pc(d30)} in 30 days`}`}. The marks are dated events and name no cause. Drag the strip under the chart to zoom.`;
  sqlFor.peers=(g,x,to)=>`-- Each token's close, set to 100 on its close of ${fmt.date(day0)}. A week or a month takes its last close.
with base as (
  select chain_id, price_usd as first_close
  from gold.fct_peer_daily
  where date_day = date '${day0}'
)
select ${per(g)} as ${g},
       ${order.map(c=>`last(price_usd / first_close * 100 order by date_day) filter (where chain_id = '${c}') as ${c}`).join(',\n       ')}
from gold.fct_peer_daily
join base using (chain_id)
where date_day between date '${day0}' and date '${to||day}'
group by 1
order by 1;`;

  /* THE MULTIPLE ON APP FEES AGAINST THE MEDIAN PEER'S, on each settled day of a year */
  const m=X.d.length-1,ratio=X.d.map((_,i)=>X.near[i]/X.peer[i]),rNow=ratio[m],iMin=d3.minIndex(ratio),under=ratio.filter(v=>v<1).length;
  let lastUnder=-1;ratio.forEach((v,i)=>{if(v<1)lastUnder=i});
  const aboveSince=rNow>=1&&lastUnder>=0&&lastUnder<m?X.d[lastUnder+1]:null;
  /* Two ways to ask whether the price ran ahead of the fees: from the day of the lowest ratio, and against a year earlier */
  const capUp=X.cap[m]/X.cap[iMin]-1,feeUp=X.fees_30d[m]/X.fees_30d[iMin]-1,yrFees=gN.f90/gN.f90_year_ago-1,yrCap=gN.cap_90d/gN.cap_90d_year_ago-1;
  /* NEAR's place among the seven on app fees, over the last 31 settled days */
  const ranks31=X.near_rank.slice(-31),placeNow=X.near_rank[m],placeDays=k=>ranks31.filter(v=>v===k).length,otherPlace=[...new Set(ranks31)].filter(k=>k!==placeNow).sort((a,b)=>placeDays(b)-placeDays(a))[0];
  lines.rerate=[{name:'NEAR',values:X.near,how:'last',color:HUE,width:3},{name:'Median of the six peers',values:X.peer,how:'last',color:GREY,width:2}];
  ans.rerating=[times(rNow),`the median peer's multiple on app fees on ${dm(set)}; ${times(ratio[iMin])} on ${dm(X.d[iMin])}`];
  key.rerate=`NEAR ${fmt.int(X.near[m])}×, the median peer ${fmt.int(X.peer[m])}×`;
  sqlFor.rerate=(g,x,to)=>`-- Market cap over a year of app fees (the 30 days to each day, times 365/30): NEAR, and the median of
-- the six other chains. A week or a month takes its last day. The newest five days are provisional
-- (is_provisional), because their fees can still change.
with days as (
  select date_day,
         max(multiple) filter (where chain_id = 'near') as near_multiple,
         median(multiple) filter (where chain_id <> 'near') as median_peer_multiple
  from gold.fct_valuation_multiples_daily
  where basis = 'app_fees'
    and date_day between date '${X.d[0]}' and date '${to||set}'
  group by 1
)
select ${per(g)} as ${g},
       last(near_multiple order by date_day) as near_multiple,
       last(median_peer_multiple order by date_day) as median_peer_multiple
from days
group by 1
order by 1;`;

  /* THE SAME QUESTION ON WHAT REACHES THE TOKEN: both multiples from the 90 days to each day, as a year */
  const q=N9.d.length-1,iTokLow=d3.minIndex(N9.token),iTokHigh=d3.maxIndex(N9.token),feeMove=N9.fees[q]/N9.fees[0]-1,tokMove=N9.token[q]/N9.token[0]-1;
  const lastBuy=lastOf(MO.walletEvents.filter(e=>e.event==='bought_with_usdc').map(e=>e.d).sort()),payWord=(v,what)=>Math.abs(v)<.1?`about what it paid then for ${what}`:`${pc(v)} ${v>0?'more':'less'} for ${what} than it did then`;
  f.rerating=`On app fees the market pays ${pc(feeMove)} ${feeMove>=0?'more':'less'} for NEAR than on ${fmt.date(N9.d[0])}; on what reaches the token it pays ${pc(tokMove)} ${tokMove>=0?'more':'less'}. NEAR trades at ${times(rNow)} the median peer's multiple on app fees.`;
  lines.token=[{name:'Market cap over a year of app fees',label:'App fees',values:N9.fees,how:'last',color:HUE,width:2.5},{name:'Market cap over a year of what reaches the token',label:'The token',values:N9.token,how:'last',color:'#00a874',width:2.5}];
  key.token=`On app fees ${fmt.int(N9.fees[0])}× to ${fmt.int(N9.fees[q])}×; on what reaches the token ${fmt.int(N9.token[0])}× to ${fmt.int(N9.token[q])}×`;
  read.token=`Market cap over a year of income, from the 90 days to each day: on app fees, and on what reaches the token (gas burned plus what NEAR's revenue wallets received). The second went from ${fmt.int(N9.token[0])}× to ${fmt.int(N9.token[q])}× since ${fmt.date(N9.d[0])}: the market pays ${payWord(tokMove,'a dollar that reaches the token')}${tokMove<feeMove&&N9.wallets_over_fees[q]>N9.wallets_over_fees[0]?`, because the wallets' receipts rose`:`. The wallets' receipts went`} from ${fmt.pct(N9.wallets_over_fees[0],1)} to ${fmt.pct(N9.wallets_over_fees[q],1)} of app fees. No peer has a comparable series.`;
  sqlFor.token=(g,x,to)=>`-- Market cap over a year of income, taken from the 90 days to each day (times 365/90): on NEAR's app fees, and
-- on what reaches the token (gas burned at each day's close plus the dollars the three revenue wallets received)
with income as (
  select s.date_day, m.market_cap_usd, p.fees_usd,
         s.burn_near * m.price_usd + coalesce(i.received_usd, 0) as reaches_token_usd
  from gold.fct_supply_daily s
  join gold.fct_market_daily m using (date_day)
  left join (select date_day, sum(received_usd) as received_usd
             from gold.fct_revenue_inflows_daily group by 1) i using (date_day)
  left join (select date_day, fees_usd from gold.fct_peer_daily where chain_id = 'near') p using (date_day)
  where s.date_day <= date '${to||set}'
), days as (
  select date_day,
         market_cap_usd / (sum(fees_usd) over w * 365 / 90) as on_app_fees,
         market_cap_usd / (sum(reaches_token_usd) over w * 365 / 90) as on_what_reaches_the_token
  from income
  window w as (order by date_day rows between 89 preceding and current row)
)
select ${per(g)} as ${g},
       last(on_app_fees order by date_day) as on_app_fees,
       last(on_what_reaches_the_token order by date_day) as on_what_reaches_the_token
from days
where date_day between date '${N9.d[0]}' and date '${to||set}'
group by 1
order by 1;`;

  /* WHAT THE MARKET PAYS ON EACH KIND OF INCOME, on the settled day. A chain with a day missing in its 30 has no reading. */
  const asOf=TH.multiples.asOf,capSet=gN.cap,R=basis=>multRows(basis),place=basis=>1+R(basis).findIndex(r=>r.chain_id==='near'),missing=basis=>chains.filter(c=>!R(basis).some(r=>r.chain_id===c));
  const M=basis=>mult('near',basis).multiple,yearOf=basis=>mult('near',basis).basis_30d_usd*365/30;
  const gapNote=basis=>{const miss=missing(basis);if(!miss.length)return'';const d=miss.map(c=>gOf(c).gas_days_30d);return ` ${andList(miss.map(nm))} ${miss.length>1?'have':'has'} no reading here: ${miss.length>1?'their gas figures are':'its gas figure is'} empty on ${d.every(v=>v===29)?'one':'some'} of the 30 days, and no multiple is given for a window with a day missing. So NEAR's place is among ${count(R(basis).length)} chains, not seven.`};
  key.worth=basis=>{const miss=missing(basis);return `NEAR ${fmt.int(M(basis))}×${miss.length?`; ${andList(miss.map(nm))} ${miss.length>1?'have':'has'} no reading`:`, ${PLACE[place(basis)]} of ${R(basis).length}`}`};
  const wallets30=d3.sum(LC.wallet30,w=>w.usd),burn30=mult('near','holder_revenue').basis_30d_usd-wallets30,gas30=mult('near','gas_fees').basis_30d_usd,onReceipts=capSet/(wallets30*365/30);
  const keep=c=>pOf(c).revenue_30d/pOf(c).fees_30d,keepLo=d3.min(chains,keep),keepHi=d3.max(chains,keep);
  const iFees=K.intents.fees_30d/pN.fees_30d,iRev=K.intents.revenue_30d/pN.revenue_30d,iDex=K.intents.volume_30d/pN.dex_30d;
  const mv=(c,b,k)=>(TH.multiples.latest.find(r=>r.chain_id===c&&r.basis===b)||{})[k],m365=c=>mv(c,'app_fees','multiple_365d'),place365=1+others.filter(c=>m365(c)>m365('near')).length;
  /* A chain whose 30 days lack one day keeps its reading, scaled up from the other 29, and the tab says so */
  const scaleNote=basis=>{const sc=R(basis).filter(r=>r.days_with_value<30);return sc.length?` ${andList(sc.map(r=>nm(r.chain_id)))}'s reading is scaled up from ${sc[0].days_with_value} of its 30 days, because its gas figure is empty on the other.`:''};
  const revRatio=M('app_revenue')/d3.median(R('app_revenue').filter(r=>r.chain_id!=='near'),r=>r.multiple);
  f.worth=`NEAR trades at ${fmt.int(M('app_fees'))}× its last 30 days of app fees as a year, ${PLACE[place('app_fees')]} of seven chains, and at ${fmt.int(M('holder_revenue'))}× what reaches its token.`;
  ans.worth=[fmt.int(M('app_fees'))+'×',`market cap over the 30 days of app fees to ${dm(asOf)}, as a year; ${PLACE[place('app_fees')]} of seven`];
  read.appFees=`Each bubble is a chain, sized by TVL; each diagonal is one multiple of market cap over a year of app fees, taking the 30 days to ${dm(asOf)} as a year. NEAR's app fees are ${fmt.usd(yearOf('app_fees'))} a year, ${fmt.pct(iFees,0)} of them from NEAR Intents. NEAR is ${PLACE[placeNow]} of seven here${otherPlace?` and was ${PLACE[otherPlace]} on ${placeDays(otherPlace)} of the last ${ranks31.length} settled days`:''}. On the last 365 days of fees, ${fmt.usd(gN.f365)}, its multiple is ${fmt.int(m365('near'))}×, ${PLACE[place365]} of seven.`;
  read.appRevenue=`The part of app fees that applications or their tokens keep: ${fmt.pct(keepLo,0)} to ${fmt.pct(keepHi,0)} of fees on these seven chains over the 30 days. NEAR is ${PLACE[place('app_revenue')]} of ${count(R('app_revenue').length)} here, at ${times(revRatio)} the median peer's multiple. ${fmt.pct(iRev,0)} of NEAR's is NEAR Intents' revenue, which is what NEAR's revenue wallets receive, so this multiple, ${fmt.int(M('app_revenue'))}×, and the one on what reaches the token, ${fmt.int(M('holder_revenue'))}×, are mostly one sum.${gapNote('app_revenue')}`;
  /* The supply behind each market cap: market cap over price, on the newest day against a year earlier */
  const S=K.supply.map(r=>({...r,change:r.now/r.year_ago-1})).sort((a,b)=>b.change-a.change),supN=S.find(r=>r.chain_id==='near').change,supMed=d3.median(S.filter(r=>r.chain_id!=='near'),r=>r.change);
  key.supply=`NEAR ${sp(supN,1)}, the median peer ${sp(supMed,1)}`;
  read.supply=`How much the number of tokens behind each market cap changed in the year to ${dm(day)}: NEAR's ${sp(supN,1)}, the median peer's ${sp(supMed,1)}. A market cap can rise with no move in price when more tokens are counted, and each chain counts a different share of its supply.`;
  view.supply=el=>{hbars(el,S.map(r=>({label:nm(r.chain_id),value:r.change})),{fmtV:v=>sp(v,1),color:HUE,labelWidth:150,emphasis:nm('near')});el.classList.add('rk-stack')};
  sql.supply=`-- The supply behind each market cap (market cap over price) on ${fmt.date(day)} against a year earlier
select chain_id,
       max(implied_supply_tokens) filter (where date_day = date '${day0}') as supply_a_year_earlier,
       max(implied_supply_tokens) filter (where date_day = date '${day}') as supply_now,
       max(implied_supply_tokens) filter (where date_day = date '${day}')
         / max(implied_supply_tokens) filter (where date_day = date '${day0}') - 1 as change
from gold.fct_peer_daily
group by 1
order by 4 desc;`;
  rows.supply=()=>({cols:['chain_id','supply_a_year_earlier','supply_now','change'],rows:S.map(r=>[r.chain_id,r.year_ago,r.now,r.change])});

  /* FEE GROWTH. The scorecard's test (three complete months against the three before), then the yearly and 90-day looks at it */
  const yrG=c=>gOf(c).f90/gOf(c).f90_year_ago-1,qG=c=>gOf(c).f90/gOf(c).f90_before-1,mG=c=>gOf(c).q_now/gOf(c).q_before-1,bestBy=fn=>others.reduce((a,c)=>fn(c)>fn(a)?c:a);
  const bestYr=bestBy(yrG),bestQ=bestBy(qG),bestM=bestBy(mG),leadYr=yrG('near')-yrG(bestYr),leadQ=qG('near')-qG(bestQ),leadM=mG('near')-mG(bestM),medM=d3.median(others,mG),leadMed=mG('near')-medM;
  const flat=gN.f90/gN.f90_year_ago_in_a_month-1,d30f=gN.f30/gN.f30_before-1,pts=v=>`${v>=0?'+':'−'}${Math.abs(v*100).toFixed(Math.abs(v)<.1?1:0)} points`;
  const Q=K.quarters,mo=d=>monthName(d),qNow=`${mo(Q.now_from)} to ${mo(Q.now_to)}`,qBefore=`${mo(Q.before_from)} to ${mo(addDays(Q.now_from,-1))}`;
  const GR=[...chains].sort((a,b)=>mG(b)-mG(a));
  f.growth=`NEAR's app fees ${rose(mG('near'))} ${pc(mG('near'))} over ${qNow} against ${qBefore}, and the median peer's ${rose(medM)} ${pc(medM)}: NEAR ${leadMed>=0?'leads':'trails'} by ${pts(Math.abs(leadMed)).replace(/^\+/,'')}.`;
  ans.growth=[sp(mG('near'),1),`in app fees, ${qNow} against the three months before; the median peer ${sp(medM,1)}`];
  key.growth=`NEAR ${sp(mG('near'),1)} on the three months before and ${sp(yrG('near'))} over a year`;
  read.growth=`Two bars for each chain. The first is its app fees over ${qNow} against ${qBefore}, the scorecard's test: NEAR ${sp(mG('near'),1)}, the median peer ${sp(medM,1)} and the fastest (${nm(bestM)}) ${sp(mG(bestM),1)}${Math.abs(leadM)<.01?', level with NEAR':''}. The second is the 90 days to ${dm(set)} against the same 90 days a year earlier: NEAR ${sp(yrG('near'))}, the best peer (${nm(bestYr)}) ${sp(yrG(bestYr))}. A year ago NEAR's fees had barely started, which is why the scorecard reads quarters. Its last 30 days of fees are ${pc(d30f)} ${d30f<0?'below':'above'} the 30 before, and ${fmt.pct(iFees,0)} of them are NEAR Intents, in figures NEAR reports.`;
  /* Two bars a chain on one scale, with zero where the scale puts it */
  view.growth=el=>{const all=GR.flatMap(c=>[mG(c),yrG(c)]),min=Math.min(0,d3.min(all)),max=Math.max(0,d3.max(all)),pad=17,at=v=>pad+(v-min)/(max-min)*(100-2*pad),zero=at(0);
    const bar=(v,cls)=>`<span class="mk-gt"><i class="mk-gz" style="left:${zero}%"></i><i class="mk-gb ${cls}" style="left:${Math.min(zero,at(v))}%;width:${Math.max(.6,Math.abs(at(v)-zero))}%"></i><b style="${v>=0?`left:calc(${at(v)}% + 6px)`:`right:calc(${100-at(v)}% + 6px)`}">${sp(v)}</b></span>`;
    el.innerHTML=legend([[HUE,'Against the three complete months before'],['#e9b3c6','Against the same 90 days a year earlier']])+`<div class="mk-grow">${GR.map(c=>`<div class="mk-gr${c==='near'?' on':''}"><span class="mk-gl">${nm(c)}</span><span class="mk-gs">${bar(mG(c),'yr')}${bar(yrG(c),'qt')}</span></div>`).join('')}</div>`};
  sql.growth=`-- App fees by chain: ${qNow} against ${qBefore}, which is the scorecard's test, and the 90 days to
-- ${fmt.date(set)} against the same 90 days a year earlier
select chain_id,
       sum(fees_usd) filter (where date_day >= date '${Q.now_from}' and date_day <= date '${Q.now_to}')
         / sum(fees_usd) filter (where date_day >= date '${Q.before_from}' and date_day < date '${Q.now_from}') - 1 as change_on_the_three_months_before,
       sum(fees_usd) filter (where date_day > date '${set}' - interval 90 day)
         / sum(fees_usd) filter (where date_day > date '${set}' - interval 455 day
                                   and date_day <= date '${set}' - interval 365 day) - 1 as change_on_a_year_earlier
from gold.fct_peer_daily
where date_day <= date '${set}'
group by 1
order by 2 desc;`;
  rows.growth=()=>({cols:['chain_id','change_on_the_three_months_before','change_on_a_year_earlier'],rows:GR.map(c=>[c,mG(c),yrG(c)])});
  /* Rank by monthly fees: where NEAR was twelve months ago, and since when it has held its place */
  const rk=nearRanks,rkNow=lastOf(rk),rk12=rk[Math.max(0,rk.length-13)];let rkHeld=rk.length-1;while(rkHeld>0&&rk[rkHeld-1]===rkNow)rkHeld--;
  const CR=K.capRank,cr=CR.place.length-1;let crFrom=cr;while(crFrom>0&&CR.place[crFrom-1]===CR.place[cr])crFrom--;
  const capStep=crFrom>0?`By market cap NEAR went from ${ORD[CR.place[crFrom-1]]} of seven at the end of ${fmt.month(CR.d[crFrom-1])} to ${ORD[CR.place[crFrom]]} at the end of ${fmt.month(CR.d[crFrom])}.`:'';
  key.ranks=`#${rk[0]} to #${rkNow} by monthly fees in two years`;
  read.ranks=`Rank by monthly app fees over the last ${bump.months.length} complete months. NEAR went from ${ORD[rk[0]]} to ${ORD[rkNow]}${rk12===rk[0]?`, all of it in the last twelve months: it was still ${ORD[rk12]} in ${fmt.month(bump.months[Math.max(0,rk.length-13)]+'-01')}`:`; it was ${ORD[rk12]} twelve months ago`}${rkHeld>0?` and has been ${ORD[rkNow]} since ${fmt.month(bump.months[rkHeld]+'-01')}`:''}. ${fmt.pct(iFees,0)} of NEAR's fees are NEAR Intents. ${capStep} Point at a line to isolate a chain.`;
  key.compare='Any measure, any chains, by full week';
  read.compare=`Pick a measure and the chains. Indexed sets each chain to 100 in its first full week, the week of ${fmt.date(LC.peerWeekly.near.d[0])}, so growth can be compared across very different sizes. Fees and revenue are app fees and the part applications keep, from DefiLlama; gas is not in them.`;

  /* WHERE NEAR RANKS, and how much of that is NEAR Intents. Flows are the 30 days to the settled day as a year. */
  const yrOf=v=>v==null?null:v*365/30,C=chains.map(c=>{const p=pOf(c);return{c,mcap:p.mcap,fees:yrOf(p.fees_30d),rev:yrOf(p.revenue_30d),dex:yrOf(p.dex_30d),stable:p.stablecoins,tvl:p.tvl,capTvl:p.mcap&&p.tvl?p.mcap/p.tvl:null,capStable:p.mcap&&p.stablecoins?p.mcap/p.stablecoins:null}});
  const exFees=yrOf(pN.fees_30d-K.intents.fees_30d),exDex=yrOf(pN.dex_30d-K.intents.volume_30d);
  const rankRow=(label,k,note,fv=fmt.usd,swap)=>({label,note,items:C.map(r=>({key:r.c,v:swap&&r.c==='near'?swap:r[k]})).filter(r=>r.v!=null&&r.v>0).sort((a,b)=>b.v-a.v).map(r=>({key:r.key,name:nm(r.key),value:fv(r.v)}))});
  const RK=[rankRow('Market cap','mcap'),rankRow('Fees','fees','a year'),rankRow('Fees','fees','a year, NEAR without Intents',fmt.usd,exFees),rankRow('Revenue','rev','kept by applications, a year'),rankRow('DEX volume','dex','a year'),rankRow('DEX volume','dex','a year, NEAR without Intents',fmt.usd,exDex),rankRow('Stablecoins','stable'),rankRow('TVL','tvl'),rankRow('Market cap over TVL','capTvl','highest first',v=>fmt.int(v)+'×'),rankRow('Market cap over stablecoins','capStable','highest first',v=>fmt.int(v)+'×')];
  const at=i=>1+RK[i].items.findIndex(x=>x.key==='near'),rkCap=at(0),rkFees=at(1),rkExFees=at(2),rkRev=at(3),rkDex=at(4),rkExDex=at(5),rkStable=at(6),rkTvl=at(7),nearC=C.find(r=>r.c==='near');
  const byPlace=new Map();[['market cap',rkCap],['DEX volume',rkDex],['revenue',rkRev],['fees',rkFees],['TVL',rkTvl],['stablecoins',rkStable]].forEach(([w,k])=>byPlace.set(k,[...(byPlace.get(k)||[]),w]));
  const placeWord=k=>k===RK[6].items.length&&k===chains.length?'last':ORD[k],behind=RK[0].items[rkCap],gapBehind=behind?1-pOf(behind.key).mcap/pN.mcap:null;
  f.rankings=`NEAR ranks ${andList([...byPlace.keys()].sort((a,b)=>a-b).map(k=>`${placeWord(k)} by ${andList(byPlace.get(k))}`))}.`;
  ans.rankings=[ORD[rkCap],`by market cap; ${placeWord(rkStable)} of seven by stablecoins`];
  read.rankings=`Each row ranks the seven chains on one measure: levels on ${dm(day)}; fees, revenue and DEX volume over ${F30} as a year. NEAR is ${ORD[rkCap]} by market cap, ${ORD[rkFees]} by fees, ${ORD[rkExFees]} by fees without Intents and ${placeWord(rkStable)} by stablecoins. NEAR Intents is ${fmt.pct(iFees,0)} of NEAR's app fees and ${fmt.pct(iDex,0)} of its DEX volume, in figures NEAR reports. NEAR's market cap is ${fmt.int(nearC.capStable)}× its stablecoins and ${fmt.int(nearC.capTvl)}× its TVL; DefiLlama's TVL for a chain leaves bridges out, which is where it files NEAR Intents.`;
  view.rankings=el=>VZ.rankMatrix(el,RK);
  sql.rankings=`-- Each chain on six measures: levels on its latest day, and flows in the 30 days to ${fmt.date(set)} as a year.
-- NEAR is also shown without NEAR Intents, whose fees and volume are inside its figures.
with chains as (
  select chain_id,
         last(market_cap_usd order by date_day) as market_cap_usd,
         sum(fees_usd) filter (where ${sqlWin(set)}) * 365 / 30 as fees_a_year_usd,
         sum(revenue_usd) filter (where ${sqlWin(set)}) * 365 / 30 as revenue_a_year_usd,
         sum(dex_volume_usd) filter (where ${sqlWin(set)}) * 365 / 30 as dex_volume_a_year_usd,
         last(stablecoins_usd order by date_day) as stablecoins_usd,
         last(tvl_usd order by date_day) as tvl_usd
  from gold.fct_peer_daily
  group by 1
), intents as (
  select sum(fees_usd) * 365 / 30 as fees_a_year_usd, sum(volume_usd) * 365 / 30 as volume_a_year_usd
  from gold.fct_intents_daily
  where ${sqlWin(set)}
)
select c.chain_id, c.market_cap_usd, c.fees_a_year_usd, c.revenue_a_year_usd, c.dex_volume_a_year_usd,
       c.stablecoins_usd, c.tvl_usd,
       case when c.chain_id = 'near' then c.fees_a_year_usd - i.fees_a_year_usd end as fees_without_intents_usd,
       case when c.chain_id = 'near' then c.dex_volume_a_year_usd - i.volume_a_year_usd end as dex_volume_without_intents_usd,
       c.market_cap_usd / c.tvl_usd as market_cap_over_tvl,
       c.market_cap_usd / c.stablecoins_usd as market_cap_over_stablecoins
from chains c, intents i
order by 2 desc nulls last;`;
  rows.rankings=()=>({cols:['chain_id','market_cap_usd','fees_a_year_usd','revenue_a_year_usd','dex_volume_a_year_usd','stablecoins_usd','tvl_usd','fees_without_intents_usd','dex_volume_without_intents_usd','market_cap_over_tvl','market_cap_over_stablecoins'],
    rows:C.map(r=>[r.c,r.mcap,r.fees,r.rev,r.dex,r.stable,r.tvl,r.c==='near'?exFees:null,r.c==='near'?exDex:null,r.capTvl,r.capStable])});

  /* EVERY BASIS IN ONE VIEW: the seven chains ranked by multiple on each kind of income, the highest first */
  const MB=[['app_fees','multiple','App fees','30 days as a year','app fees'],['app_fees','multiple_365d','App fees','the last 365 days','the last 365 days of app fees'],['all_fees','multiple','All fees, with gas','30 days as a year','all fees'],['app_revenue','multiple','Kept by applications','30 days as a year','what applications keep'],['gas_fees','multiple','Gas alone','30 days as a year','gas alone']];
  const MX=MB.map(([b,k,label,note])=>({label,note,items:chains.map(c=>({key:c,v:mv(c,b,k)})).filter(r=>r.v>0).sort((a,b)=>b.v-a.v).map(r=>({key:r.key,name:nm(r.key),value:fmt.int(r.v)+'×'}))}));
  const mxAt=MX.map(r=>1+r.items.findIndex(x=>x.key==='near')),mxLo=d3.min(mxAt),mxHi=d3.max(mxAt);
  key.matrix=`NEAR is ${ORD[mxLo]}${mxHi>mxLo?` to ${ORD[mxHi]}`:''} of seven on every basis`;
  read.matrix=`Each row ranks the seven chains by market cap over one kind of income on ${dm(asOf)}, the highest first. NEAR is ${andList(MB.map((b,i)=>`${ORD[mxAt[i]]} on ${b[4]}`))}. Every row but the second takes 30 days as a year.${scaleNote('all_fees')}`;
  view.matrix=el=>VZ.rankMatrix(el,MX);
  sql.matrix=`-- Market cap over a year of income on ${fmt.date(asOf)}, one column for each kind of income. Four take the
-- 30 days to that day times 365/30; the second takes the last 365 days of app fees as they were.
select chain_id,
       max(multiple) filter (where basis = 'app_fees') as on_app_fees,
       max(multiple_365d) filter (where basis = 'app_fees') as on_app_fees_365_days,
       max(multiple) filter (where basis = 'all_fees') as on_all_fees,
       max(multiple) filter (where basis = 'app_revenue') as on_app_revenue,
       max(multiple) filter (where basis = 'gas_fees') as on_gas_fees
from gold.fct_valuation_multiples_daily
where date_day = date '${asOf}'
group by 1
order by 2 desc;`;
  rows.matrix=()=>({cols:['chain_id','on_app_fees','on_app_fees_365_days','on_all_fees','on_app_revenue','on_gas_fees'],rows:[...chains].sort((a,b)=>mv(b,'app_fees','multiple')-mv(a,'app_fees','multiple')).map(c=>[c,...MB.map(([b,k])=>mv(c,b,k)??null)])});

  /* WHOLE SUPPLY. What each cap counted of its token's total supply on the day the totals were read, and each chain's
     value on its whole supply at the newest day's price. A chain with no reading of its total cannot be placed. */
  const SR=K.supplyReadings,srOf=c=>SR.find(r=>r.chain_id===c),whole=c=>srOf(c)?pOf(c).mcap/Math.min(1,srOf(c).share):null,noTotal=chains.filter(c=>!srOf(c));
  if(SR.length&&srOf('near')){const part=SR.filter(r=>r.chain_id!=='near'&&r.share<.995).sort((a,b)=>a.share-b.share),all=SR.filter(r=>r.chain_id!=='near'&&r.share>=.995),wr=1+others.filter(c=>whole(c)!=null&&whole(c)>whole('near')).length;
    read.supply+=` On ${dm(SR[0].d)} the market cap counted ${andList(part.map(r=>`${fmt.pct(r.share,0)} of ${nm(r.chain_id)}'s`))} total supply${all.length?`, all of ${andList(all.map(r=>nm(r.chain_id)+"'s"))}`:''} and ${fmt.pct(srOf('near').share,1)} of NEAR's. Valued on its whole supply NEAR is ${ORD[wr]} of the ${count(SR.length)} chains with a reading; by market cap it is ${ORD[rkCap]} of seven.${noTotal.length?` ${andList(noTotal.map(nm))} ${noTotal.length>1?'have':'has'} no reading of total supply.`:''}`}

  /* THE LARGEST APPLICATION ON EACH CHAIN, in the newest reading that holds all seven, and what leaving yield out does */
  const AP=K.apps,apN=AP.top.find(r=>r.chain_id==='near'),apBig=AP.top.filter(r=>r.share>=.5),apRest=AP.top.filter(r=>r.share<.5);
  const YC=K.yieldCut,yCuts=YC.lists.flatMap((_,i)=>YC['cut_'+i]),yAll=YC.nothing_left_out,yCats=new Set(YC.lists.flatMap(l=>l.categories)),yTop=AP.top.filter(r=>yCats.has(r.category));
  const yLists=YC.lists.map((l,i)=>andList(l.categories.filter(c=>!i||!YC.lists[i-1].categories.includes(c)))).map((t,i)=>i?`then also ${t}`:t).join('; ');
  key.rankMatrix=`${ORD[rkCap]} by market cap and ${ORD[rkFees]} by fees; ${ORD[rkExFees]} by fees without Intents`;
  key.apps=`${apN.protocol_name} is ${fmt.pct(apN.share,0)} of NEAR's app fees on DefiLlama's reading of ${dm(AP.read)}`;
  read.apps=`The largest application's share of each chain's app fees: ${apN.protocol_name} is ${fmt.pct(apN.share,0)} of NEAR's on DefiLlama's reading of ${dm(AP.read)}${apBig.some(r=>r.chain_id!=='near')?`, as ${andList(apBig.filter(r=>r.chain_id!=='near').map(r=>`${r.protocol_name} is ${fmt.pct(r.share,0)} of ${nm(r.chain_id)}'s`))}`:''}. ${yTop.length?`${count(yTop.length).replace(/^./,c=>c.toUpperCase())} of the seven largest applications are funds or staked tokens, whose fees are yield paid to holders; with such yield left out`:'With the yield of funds and staked tokens left out,'} NEAR's multiple is ${times(d3.min(yCuts))} to ${times(d3.max(yCuts))} the median peer's, and with nothing left out ${times(d3.min(yAll))} to ${times(d3.max(yAll))} on the same readings. This is a range, not a result.`;
  view.apps=el=>{hbars(el,AP.top.map(r=>({label:`${nm(r.chain_id)}: ${r.protocol_name}`,value:r.share})),{fmtV:v=>fmt.pct(v,0),color:HUE,labelWidth:230,emphasis:`${nm('near')}: ${apN.protocol_name}`});el.classList.add('rk-stack')};
  sql.apps=`-- The largest application on each chain by fees over the 30 days to DefiLlama's reading of ${fmt.date(AP.read)},
-- and its share of the chain's app fees in that reading
select chain_id, protocol_name, category, fees_30d_usd, share_of_chain_fees_30d
from gold.fct_peer_app_fees_snapshot
where snapshot_date = date '${AP.read}'
qualify row_number() over (partition by chain_id order by fees_30d_usd desc nulls last, protocol_name) = 1
order by share_of_chain_fees_30d desc, chain_id;`;
  rows.apps=()=>({cols:['chain_id','protocol_name','category','fees_30d_usd','share_of_chain_fees_30d'],rows:AP.top.map(r=>[r.chain_id,r.protocol_name,r.category,r.fees_30d,r.share])});
  /* The reading of the first re-rating chart is set here, because it quotes the range with yield left out */
  read.rerate=`NEAR's market cap over a year of app fees, beside the median of six peers. ${rNow>=1?`${lastUnder>=0?`NEAR was cheaper than the median until ${dm(X.d[lastUnder])}`:'NEAR was dearer than the median on every day of the year'} and is ${rNow.toFixed(2)} times it on ${dm(set)}, the scorecard's result against the case`:`NEAR is cheaper than the median, at ${rNow.toFixed(2)} times it on ${dm(set)}, which the scorecard counts for the case`}. Part of the gap is how fees are counted: some peers' fees include yield passed to holders of funds and staked tokens, and with that left out NEAR is ${d3.min(yCuts).toFixed(2)} to ${d3.max(yCuts).toFixed(2)} times the median (see <a href="#rankings--largest-app">Where does NEAR rank</a>).`;

  /* WHAT WOULD CHANGE THIS READING. Two rows are scorecard claims and keep its bars; the others are watched. */
  const dear=SCV('near_is_dearer_than_the_median_peer'),grew=SCV('near_fees_outgrew_the_median_peer'),STAMP={holds:['holds','Holds'],against:['risk','Against'],crossed:['risk','Crossed'],watch:['pending','Watched']};
  const T=[
   {id:'near_is_dearer_than_the_median_peer',what:"NEAR's multiple on app fees over the median peer's",to:'rerating',st:dear>=1?'against':'holds',fig:times(dear),v:dear,bar:1,
    text:`The scorecard's one result on price, and it ${dear>=1?'stands against the case':'holds for the case'}. Below 1, NEAR would be cheaper than the median peer on app fees${aboveSince?`, as it was until ${dm(X.d[lastUnder])}`:''}.`},
   {id:'near_fees_outgrew_the_median_peer',what:'App fees on the three months before, NEAR less the median peer',to:'fee-growth',st:grew>=0?'holds':'crossed',fig:pts(grew),v:grew,bar:0,
    text:`NEAR's change in app fees over three complete months less the median peer's, the scorecard's test. Below zero, NEAR's fees would have grown more slowly than most of its peers'.`},
   {id:'multiple_on_what_applications_keep',what:'The same multiple on what applications keep',to:'worth--app-revenue',st:'watch',fig:times(revRatio),v:revRatio,
    text:`NEAR's multiple over the median peer's on the part of fees applications keep. Below 1 would mean the premium lies in what is counted as fees and not in the price.`},
   {id:'fee_lead_on_the_90_days_before',what:'Fee growth on the 90 days before, NEAR less the best peer',to:'fee-growth',st:'watch',fig:pts(leadQ),v:leadQ,
    text:`NEAR's lead on the newest 90 days against the 90 before. Below zero would mean the lead of the last quarter has gone.`},
   {id:'fees_30_days_on_the_30_before',what:"NEAR's last 30 days of app fees against the 30 before",to:'fee-growth',st:'watch',fig:sp(d30f),v:d30f,
    text:`A fall that lasts would lift every multiple on this page with no move in the price.`},
   {id:'intents_share_of_app_fees',what:"NEAR Intents' share of NEAR's app fees",to:'rankings',st:'watch',fig:fmt.pct(iFees,0),v:iFees,
    text:`NEAR's place among the peers on fees is one application, in figures NEAR reports. Without it NEAR is ${ORD[rkExFees]} of seven.`},
   {id:'rank_by_market_cap',what:'Rank by market cap',to:'rankings',st:'watch',fig:ORD[rkCap],v:rkCap,
    text:`${behind?`${behind.name} is next, ${pc(gapBehind)} behind.`:'No chain is ranked behind it.'}`}];
  const tc={holds:0,against:0,crossed:0,watch:0};T.forEach(r=>tc[r.st]++);const barred=T.length-tc.watch,NUM=['none','one','two','three','four','five','six','seven'],cap=s=>s[0].toUpperCase()+s.slice(1);
  f.trip=`${cap(NUM[tc.holds])} of the ${NUM[barred]} tests under this page ${tc.holds===1?'holds':'hold'}${tc.against+tc.crossed?` and ${NUM[tc.against+tc.crossed]} ${tc.against+tc.crossed===1?'stands':'stand'} against the case`:''}; ${NUM[tc.watch]} more figures are watched without a bar.`;
  ans.trip=[`${tc.holds} of ${barred}`,`tests with a bar hold${tc.against+tc.crossed?`; ${NUM[tc.against+tc.crossed]} already ${tc.against+tc.crossed===1?'stands':'stand'} against the case`:''}`];
  read.trip=`Each row is something this page's reading rests on, the figure it stands at today and what would change it. The first two are claims from the scorecard and keep its bars: NEAR's multiple on app fees over the median peer's, and its fee growth over three complete months less the median peer's. The others have no bar and are only watched. Each name links to the question that shows it.`;
  view.trip=el=>{el.innerHTML=`<div class="tw"><table class="t chk trip"><thead><tr><th>What the reading rests on</th><th>Today</th><th>What would change it</th></tr></thead><tbody>${T.map(r=>`<tr><td><a href="#${r.to}">${r.what}</a></td><td><b class="fig">${r.fig}</b><span class="stamp ${STAMP[r.st][0]}">${STAMP[r.st][1]}</span></td><td>${r.text}</td></tr>`).join('')}</tbody></table></div>`};
  const w90=`date_day > date '${set}' - interval 90 day`,w30=sqlWin(set);
  sql.trip=`-- Two tests are scorecard claims, read from the scorecard with their bars. The other five are worked out
-- from their tables and have no bar. Fees and multiples stop on ${fmt.date(set)}, the newest settled day.
with fees as (
  select chain_id,
         sum(fees_usd) filter (where ${w90})
           / sum(fees_usd) filter (where date_day > date '${set}' - interval 180 day
                                     and date_day <= date '${set}' - interval 90 day) - 1 as on_the_90_before,
         sum(fees_usd) filter (where ${w30}) as fees_30d,
         sum(fees_usd) filter (where date_day > date '${set}' - interval 60 day
                                 and date_day <= date '${set}' - interval 30 day) as fees_30d_before
  from gold.fct_peer_daily
  where date_day <= date '${set}'
  group by 1
), caps as (
  select chain_id, last(market_cap_usd order by date_day) as market_cap_usd
  from gold.fct_peer_daily
  group by 1
)
select claim_id as test, value, threshold as bar
from gold.fct_thesis_scorecard
where claim_id in ('near_is_dearer_than_the_median_peer', 'near_fees_outgrew_the_median_peer')
union all
select 'multiple_on_what_applications_keep',
       max(multiple) filter (where chain_id = 'near') / median(multiple) filter (where chain_id <> 'near'), null
from gold.fct_valuation_multiples_daily
where basis = 'app_revenue' and date_day = date '${asOf}'
union all
select 'fee_lead_on_the_90_days_before',
       max(on_the_90_before) filter (where chain_id = 'near') - max(on_the_90_before) filter (where chain_id <> 'near'), null
from fees
union all
select 'fees_30_days_on_the_30_before', fees_30d / fees_30d_before - 1, null
from fees
where chain_id = 'near'
union all
select 'intents_share_of_app_fees',
       (select sum(fees_usd) from gold.fct_intents_daily where ${w30}) / fees_30d, null
from fees
where chain_id = 'near'
union all
select 'rank_by_market_cap',
       (select count(*) from caps where market_cap_usd >= (select market_cap_usd from caps where chain_id = 'near')), null
order by 1;`;
  rows.trip=()=>({cols:['test','value','bar'],rows:[...T].sort((a,b)=>a.id<b.id?-1:1).map(r=>[r.id,r.v,r.bar==null?null:r.bar])});

  /* THE TILE, THE GAUGES AND THE FRONT PAGE */
  const tokFrom=lastBuy?addDays(lastBuy,30):X.d[0],tk=X.d.map((d,i)=>i).filter(i=>X.d[i]>=tokFrom&&X.token[i]!=null),tokLo=d3.min(tk,i=>X.token[i]),tokHi=d3.max(tk,i=>X.token[i]);
  const tile={val:times(rNow),lab:`NEAR's multiple on app fees over the median peer's, ${dm(set)}`,read:`NEAR's price is ${dir(nearYr)} ${pc(nearYr)} in a year; the median peer's is ${dir(peerYr)} ${pc(peerYr)}.`,
    kp:[['Price',fmt.usd(priceNow,2)],['Market cap',fmt.usd(LC.latest.mcap)],['Market cap to app fees',fmt.int(M('app_fees'))+'×'],['To what reaches the token',fmt.int(M('holder_revenue'))+'×']]};
  const gauges={
    price:{t:`NEAR's price over the median peer's, both set to 1 on ${fmt.date(day0)}`,v:times(rel[n]),s:`NEAR ${sp(nearYr,1)}, the median peer ${sp(peerYr,1)}`,x:P.d,y:rel},
    ratio:{t:`NEAR's multiple on app fees over the median peer's, ${dm(set)}`,v:times(rNow),s:`${times(ratio[iMin])} on ${dm(X.d[iMin])}${aboveSince?`; below 1 until ${dm(X.d[lastUnder])}`:''}`,x:X.d,y:ratio},
    token:{t:`Market cap over a year of what reaches the token, ${dm(set)}`,v:`${fmt.int(M('holder_revenue'))}×`,s:`${fmt.int(tokLo)}× to ${fmt.int(tokHi)}× since ${dm(tokFrom)}`,x:tk.map(i=>X.d[i]),y:tk.map(i=>X.token[i])}};
  /* Beside the fee claim's gap on the front page: the two rates it is made of */
  const claimNote={near_fees_outgrew_the_median_peer:`NEAR ${sp(mG('near'),1)}, the median peer ${sp(medM,1)}`};
  /* The fastest peer over the scorecard's quarters, for the note under the fee claim on the front page */
  const fast={name:nm(bestM),g:mG(bestM),lead:leadM};
  const limits=['Why the price moved. The marks on the charts are dated events and name no cause.',
   'How NEAR compares with the whole market: the peers are six chains, and Bitcoin\'s price is not in the data here.',
   'What reaches a peer\'s token. No peer has a series like the revenue wallets\' receipts, so that multiple is NEAR\'s alone.',
   'A like-for-like count of fees. What counts as a fee is DefiLlama\'s reading of each chain\'s applications, and NEAR Intents\' figures are NEAR\'s own.'];
  return{K,P,X,N9,f,ans,key,read,view,sql,rows,sqlFor,lines,peersDomain,tile,gauges,T,STAMP,RK,rkCap,day,day0,set,claimNote,fast,leadQ,leadYr,limits};
})();

/* ============================================================================================
   THE GOVERNANCE PAGE'S FIGURES. Every number its tile, gauges, cards, readings and tables print is
   worked out here from the exported series (LC.more.governance, the daily supply series, the
   scenarios and the protocol config), so they agree with each other and with the charts. A vote's
   figures are the contract's, as last read (`read`). What a vote decides is read by hand from its
   own text and kept in the warehouse's registry. "In force" is said only of what the protocol
   config shows, never of a vote's status. Issuance figures stop on the day the scenarios
   read (`set`); veNEAR runs to its newest reading.
   ============================================================================================ */
const GOV=(()=>{
  const X=LC.more.governance,V=X.votes,F=X.filings,VE=X.venearDaily,RISE=X.rise,CAP=X.cap,D=LC.daily,VDY=LC.validatorsDaily,HUE='#d9584a',GREY='#8b918f',MINT='#d97f2e';
  const p0=v=>fmt.pct(v,0),p1=v=>fmt.pct(v,1),p2=v=>fmt.pct(v,2),k1=v=>fmt.compact(v,1),k2=v=>fmt.compact(v,2),sum=a=>d3.sum(a,v=>v||0);
  const cap=s=>s.charAt(0).toUpperCase()+s.slice(1),plural=(k,w)=>`${numWord(k)} ${w}${k===1?'':'s'}`,list=a=>a.length<2?a.join(''):`${a.slice(0,-1).join(', ')} and ${a[a.length-1]}`;
  const addDays=(d,k)=>new Date(Date.parse(d+'T00:00:00Z')+k*864e5).toISOString().slice(0,10),between=(a,b)=>Math.round((Date.parse(b+'T00:00:00Z')-Date.parse(a+'T00:00:00Z'))/864e5);
  const addMonths=(d,m)=>{const t=new Date(d+'T00:00:00Z');return new Date(Date.UTC(t.getUTCFullYear(),t.getUTCMonth()+m,t.getUTCDate())).toISOString().slice(0,10)};
  const at=d=>D.d.indexOf(d),span=(a,b)=>[at(a),at(b)+1],meanOf=(v,a,b)=>d3.mean(v.slice(...span(a,b))),sumOf=(v,a,b)=>sum(v.slice(...span(a,b)));
  const G={HUE,VE,f:{},ans:{},key:{},read:{},sql:{},rows:{},view:{},sqlFor:{},marks:{}};

  /* ---- The votes. A decision is a real vote that is not a sensing vote; the cut is the one with a ramp, and the
     rebate is the one a protocol version has carried out ---- */
  const KIND={protocol_setting:'Protocol setting',spending:'Spending',rules:'Rules',sensing:'Sensing vote'};
  const isSens=v=>v.kind==='sensing',dec=V.filter(v=>!isSens(v)),sens=V.filter(isSens),ofKind=k=>dec.filter(v=>v.kind===k);
  const CUT=V.find(v=>v.ramp_months!=null),REB=V.find(v=>v.in_force_protocol_version!=null),newest=lastOf(dec),first=V[0];
  const tag=v=>`${v.hsp||`proposal ${v.proposal_id}`} (${v.short_name})`,cast=v=>v.for_venear+v.against_venear+v.abstain_venear,against=v=>v.support==null?0:1-v.support;
  const capNow=CAP.now,capEnd=CAP.target,cutLive=capNow<CAP.when_voted-1e-9,read=F.read_on,cutName=`the cut to ${p1(capEnd)}`;
  const proto=ofKind('protocol_setting'),spend=ofKind('spending'),rules=ofKind('rules'),live=v=>v===CUT?cutLive:v.in_force_date!=null,protoLive=proto.filter(live).length;
  const months=Math.round(between(first.opened,LC.asOf)/30.44),tlDay=CUT.timelock_end.slice(0,10),tlHour=CUT.timelock_end.slice(11),tlOver=read>tlDay;
  /* The timelock, said so that it is true whenever it is read: when it ends, and what the contract read on the day of the reading */
  const tlRuns=tlOver?'ran':'runs',tlText=`The timelock ${tlRuns} to ${dm(tlDay)} at ${tlHour} UTC. On ${dm(read)}, the day of this reading, the contract read ${CUT.status}. Whatever it reads after that changes nothing on the chain.`,tlRow=`The contract read ${CUT.status} on ${dm(read)}; its timelock ${tlRuns} to ${dm(tlDay)}.`;
  Object.assign(G,{V,dec,CUT,REB,newest,capNow,capEnd,cutLive});

  /* ---- Question 1: what House of Stake has decided, and what has reached the chain ---- */
  const TR=LC.more.treasuryOut.filter(r=>r.d>=`${LC.asOf.slice(0,4)}-01-01`),trOut=sum(TR.map(r=>r.near)),trMonths=[...new Set(TR.map(r=>monthName(r.d.slice(0,8)+'01')))];
  const sup=v=>{const t=v>=0.995?p2(v):p0(v);return t==='100.00%'?'100%':t};
  const chain=v=>isSens(v)?[null,'Decides nothing by design']
    :v.kind==='protocol_setting'?(v===CUT?(cutLive?['holds','The ramp has begun',`the protocol config reads ${p2(capNow)}`]:['pending','Not in force',`the protocol config reads ${p1(capNow)}`])
      :v.in_force_date?['holds','In force',`${fmt.date(v.in_force_date)}, protocol version ${v.in_force_protocol_version}`]:['pending','Not in force','no protocol version carries it'])
    :v.kind==='spending'?[null,'Payments not traced']:v.kind==='rules'?[null,'Not a chain setting']:[null,'Not yet read'];
  const tick=(v,bar,color)=>`<span class="meter mt"><i style="width:${Math.round(v*100)}%;background:${color}"></i><em style="left:${(bar*100).toFixed(1)}%"></em></span>`;
  const row=v=>{const c=chain(v);return `<tr><td class="dec-w"><b>${v.short_name||v.title}</b><small>${v.what_it_changes?`${v.what_it_changes}. `:''}${v.hsp?`${v.hsp}, proposal`:'Proposal'} ${v.proposal_id}, vote closed ${fmt.date(v.closed)}</small></td><td data-l="Kind">${KIND[v.kind]||'Not yet read'}</td><td class="meter-c" data-l="Support">${v.support==null?'–':tick(v.support,v.approval_threshold,'var(--chart-1)')+`<b>${sup(v.support)}</b>`}</td><td class="meter-c" data-l="Turnout">${tick(v.turnout,v.quorum_threshold,'var(--chart-2)')}<b>${p0(v.turnout)}</b></td><td class="num" data-l="Accounts that voted">${v.voters} of ${v.snapshot_accounts}</td><td class="dec-c" data-l="On chain">${c[0]?`<span class="stamp ${c[0]}">${c[1]}</span><small>${c[2]}</small>`:c[1]}</td></tr>`};
  const shown=[...dec].reverse(),shownSens=[...sens].reverse();
  G.f.decided=`${dec.length} decisions in ${months} months: ${proto.length} change a protocol setting and ${protoLive} ${protoLive===1?'is':'are'} in force; ${spend.length} spend NEAR and ${rules.length} set rules. ${F.defeated?`${cap(numWord(F.defeated))} ${F.defeated===1?'was':'were'} defeated.`:'None was defeated.'}`;
  G.ans.decided=[`${proto.length} of ${dec.length}`,`decisions change a protocol setting; ${protoLive} ${protoLive===1?'is':'are'} in force`];
  G.read.decided=`Every vote on the House of Stake contract: the ${dec.length} decisions, newest first${sens.length?`, then ${plural(sens.length,'sensing vote')}, first readings that bind nothing`:''}. Support is the share of veNEAR voting for; turnout is the share of all veNEAR that voted (quorum ${p0(CUT.quorum_threshold)}). The contract records votes and carries nothing out. ${cutLive?`HSP-029's ramp has begun: the protocol config reads ${p2(capNow)}.`:`HSP-029 passed, and the chain still creates ${p1(capNow)} a year until validators adopt it.`}${trOut>1e6?` No proposal covers the ${k1(trOut)} NEAR that left treasury.near in ${list(trMonths)} ${LC.asOf.slice(0,4)} (see <a href="#treasury-share">Supply</a>).`:''}`;
  G.sql.decided=`-- Every real vote on vote.dao: the decisions, newest first, then the sensing votes. What each one decides is read by\n-- hand from its own text. Tests and filings that never opened for a vote are left out. For the cut to ${p1(capEnd)},\n-- "not in force" is the cap in gold.fct_protocol_config, which read ${capNow} on ${dm(CAP.read_on)}.\nselect proposal_id, hsp, short_name, kind, voters, snapshot_accounts, support, approval_threshold,\n       turnout, quorum_threshold, voting_end_date as vote_closed, in_force_date, in_force_protocol_version\nfrom gold.fct_governance_decisions\norder by coalesce(kind = 'sensing', false), proposal_id desc;`;
  G.rows.decided=()=>({cols:['proposal_id','hsp','short_name','kind','voters','snapshot_accounts','support','approval_threshold','turnout','quorum_threshold','vote_closed','in_force_date','in_force_protocol_version'],rows:[...shown,...shownSens].map(v=>[v.proposal_id,v.hsp,v.short_name,v.kind,v.voters,v.snapshot_accounts,v.support,v.approval_threshold,v.turnout,v.quorum_threshold,v.closed,v.in_force_date,v.in_force_protocol_version])});
  G.view.decided=el=>{el.innerHTML=`<div class="tw dec-tw"><table class="t dec"><thead><tr><th>Decision</th><th>Kind</th><th class="meter-h">Support</th><th class="meter-h">Turnout</th><th class="num">Voted</th><th>On chain</th></tr></thead><tbody>${shown.map(row).join('')}${shownSens.length?`<tr class="dec-sub"><td colspan="6">Sensing votes: a first reading that binds nothing</td></tr>${shownSens.map(row).join('')}`:''}</tbody></table></div>`};

  /* ---- Question 2: how much these decisions change what NEAR issues ---- */
  const S0=scen('current','measured'),S1=scen('hsp029_end_state','measured'),mintNow=S0.issuance_near_per_day,mintEnd=S1.issuance_near_per_day,set=S0.as_of_date;
  const cutDay=X.cutDay,b0=addDays(cutDay,-30),b1=addDays(cutDay,-1),a0=addMonths(cutDay.slice(0,8)+'01',1),a1=addDays(addMonths(a0,1),-1),before=meanOf(D.minted,b0,b1),after=meanOf(D.minted,a0,a1);
  const off2025=(before-after)*365,offCut=(mintNow-mintEnd)*365,cutShare=1-mintEnd/mintNow;
  const upDay=REB.in_force_date,g0=addDays(upDay,-30),g1=addDays(upDay,-1),share0=CAP.rebate_share_before,rebDay=share0*sumOf(D.gas,g0,g1)/30,rebShare=share0*sumOf(D.gas,g0,g1)/sumOf(D.minted,g0,g1);
  const m0=at(`${+LC.asOf.slice(0,4)-1}-01-01`);
  G.mint={d:D.d.slice(m0),v:D.minted.slice(m0)};G.mintEnd=mintEnd;
  G.marks.mint=[{d:cutDay,label:'Cut to 2.5%, by validators'},{d:REB.closed,label:'Rebate vote closes'},{d:CUT.closed,label:`${p1(capEnd)} vote closes`},{d:upDay,label:'Rebate removed'}];
  const levels=[['before_the_2025_cut',fmt.month(b1),'before cut',before*365,false,`The 30 days to ${fmt.date(b1)}, before the 2025 cut`],['now',fmt.month(set),'now',mintNow*365,false,`The 30 days to ${fmt.date(set)}`],['at_the_end_of_the_ramp',`At ${p1(capEnd)}`,'voted',mintEnd*365,true,`At the end of the ramp to ${p1(capEnd)}: voted${cutLive?'':', not in force'}`]];
  G.f.size=`The 2025 cut took ${k1(off2025)} NEAR a year off what is created. ${cap(cutName)} would take ${k1(offCut)} more${cutLive?', and its ramp has begun':' and is not in force'}.`;
  G.ans.size=[`${k1(mintNow)} → ${k1(mintEnd)}`,`NEAR created a day: now, and at ${p1(capEnd)} a year${cutLive?'':', which is voted and not in force'}`];
  G.key.minted=`${k1(mintNow)} a day now`;G.key.year=`${k1(mintNow*365)} a year now, ${k1(mintEnd*365)} at ${p1(capEnd)}`;
  G.read.minted=`NEAR created a day. The 2025 cut took it from ${k1(before)} to ${k1(after)}; the dashed line, ${k1(mintEnd)}, is ${cutName}${cutLive?', whose ramp has begun':', voted with no date'}. Removing the gas rebate changes what is burned, at most ${fmt.int(rebDay)} NEAR a day, not what is created. What the cut would do to break-even is on <a href="#net-issuance">Supply</a>.`;
  G.read.year=`NEAR created in a year at three levels: the 30 days before the 2025 cut, the 30 days to ${dm(set)}, and at ${p1(capEnd)}. The first two are measured and the dashed bar is a scenario. The 2025 cut removed ${k1(off2025)} NEAR a year and is in force. ${cap(cutName)} would remove ${k1(offCut)} more, ${Math.round(offCut/(rebDay*365))} times the most the rebate's removal can burn${cutLive?'; its ramp has begun':', and it is still a vote'}.`;
  G.sqlFor.minted=(g,x,to)=>{const e=periodEnd[g](lastOf(x));return `-- ${g==='day'?'NEAR created each day':`NEAR created a day, as the mean of each ${g}'s days`}, beside what the chain would create at ${p1(capEnd)} a year:\n-- a scenario${cutLive?'':' with no date, because the ramp has not begun'}\nselect ${g==='day'?'date_day':`date_trunc('${g}', date_day)`} as ${g},\n       avg(minted_near) as created_a_day,\n       (select r.annual_issuance_rate * d.minted_30d_near / 30 / d.gross_inflation_rate\n        from gold.fct_net_dilution_daily d, registry.issuance_scenarios r\n        where d.date_day = date '${set}' and r.scenario_id = 'hsp029_end_state') as at_the_end_of_the_ramp\nfrom gold.fct_supply_daily\nwhere date_day between date '${x[0]}' and date '${to&&to<e?to:e}'\ngroup by 1\norder by 1;`};
  G.sql.year=`-- NEAR created in a year at three levels: the 30 days before the first halved reward of 2025, the 30 days to\n-- ${set}, and the end of HSP-029's ramp, which is a scenario on the same supply\nselect 'before_the_2025_cut' as level, avg(minted_near) * 365 as near_a_year\nfrom gold.fct_supply_daily where date_day between date '${b0}' and date '${b1}'\nunion all\nselect 'now', minted_30d_near / 30 * 365 from gold.fct_net_dilution_daily\nwhere date_day = date '${set}'\nunion all\nselect 'at_the_end_of_the_ramp', r.annual_issuance_rate * d.minted_30d_near * 365 / 30 / d.gross_inflation_rate\nfrom gold.fct_net_dilution_daily d, registry.issuance_scenarios r\nwhere d.date_day = date '${set}' and r.scenario_id = 'hsp029_end_state'\norder by 2 desc;`;
  G.rows.year=()=>({cols:['level','near_a_year'],rows:levels.map(l=>[l[0],l[3]])});
  G.view.year=el=>VZ.targetBars(el,levels.map(l=>({label:l[1],label2:l[2],value:l[3],dashed:l[4],show:true,tip:l[5]})),{fmtV:(v,d)=>fmt.compact(v,d===0?0:1),hue:MINT,height:320,emphasis:1});

  /* ---- Question 3: how long a vote takes to reach the chain, and when the cut could arrive ---- */
  const thread=X.threads.find(t=>/reduce inflation/i.test(t.title)),cutThread=X.threads.find(t=>/HSP-029/i.test(t.title));
  const daysReb=between(REB.closed,upDay),days2025=thread?between(thread.created,cutDay):null,since=between(CUT.closed,read),firstStep=addDays(tlDay,CUT.grace_days),lastStep=addMonths(firstStep,CUT.ramp_months);
  const vAt=d=>VDY.validators[VDY.d.indexOf(d)],vNow=lastOf(VDY.validators),vChg=vNow/vAt(addDays(lastOf(VDY.d),-60))-1,vPeak=d3.max(VDY.validators),vPeakDay=VDY.d[VDY.validators.indexOf(vPeak)];
  const dbl=SCR('a_doubling_of_volume_reaches_deflation_after_the_cut');
  const longAgo=Math.round(daysReb/30.44),dates=[
   {id:'the_2025_cut',name:'Issuance from 5% to 2.5% a year',by:'Adopted by validators; no House of Stake vote',opened:thread?thread.created:null,openedAs:'Forum thread',closed:null,live:cutDay,liveAs:`${fmt.date(cutDay)}, the first halved reward`,days:days2025,daysAs:'from thread to chain'},
   {id:'the_gas_rebate',name:'Gas rebate removed',by:`Proposal ${REB.proposal_id}`,opened:REB.opened,openedAs:'Vote opened',closed:REB.closed,live:upDay,liveAs:`${fmt.date(upDay)}, protocol version ${REB.in_force_protocol_version}`,days:daysReb,daysAs:'from vote to chain'},
   {id:'the_cut_to_1_6_pct',name:`Issuance cap to ${p1(capEnd)} a year`,by:`${CUT.hsp}, proposal ${CUT.proposal_id}`,opened:CUT.opened,openedAs:'Vote opened',closed:CUT.closed,live:cutLive?CAP.read_on:null,liveAs:cutLive?`The ramp has begun: the config reads ${p2(capNow)}`:`Not in force: the config reads ${p1(capNow)} on ${dm(CAP.read_on)}`,days:since,daysAs:'since the vote, so far'}];
  G.f.time=`About ${numWord(longAgo)} months: ${daysReb} days for the gas rebate${days2025!=null?`, ${days2025} for the 2025 cut`:''}. ${cutLive?`The ramp to ${p1(capEnd)} has begun`:`The chain still reads ${p1(capNow)}, ${since} days after the vote`}.`;
  G.ans.time=[`${daysReb} days`,`from the gas rebate's vote to the protocol version that removed it`];
  G.key.dates=`${daysReb} days for the rebate`;
  G.read.dates=`A passed vote is a mandate, not a change: validators make it by adopting a new protocol version. The gas rebate's removal took ${daysReb} days from vote to chain${days2025!=null?`; the 2025 cut took ${days2025} days from forum thread to the first halved reward`:''}. ${cutLive?`HSP-029's ramp has begun: the protocol config reads ${p2(capNow)}.`:`HSP-029's text says it takes effect one quarter after ratification; if ratification is the end of its timelock, the first step comes no earlier than ${monthName(firstStep.slice(0,8)+'01')} ${firstStep.slice(0,4)} and ${p1(capEnd)} no earlier than ${monthName(lastStep.slice(0,8)+'01')} ${lastStep.slice(0,4)}. That is this site's reading of the text, not a schedule.`} ${tlText}`;
  G.sql.dates=`-- How long a decision took to reach the chain. The 2025 cut is dated to the first halved epoch reward paid to\n-- treasury.near, which receives a tenth of each epoch's issuance. The last row counts days to the newest reading.\nwith cut as (\n  select min(date_day) as d from (\n    select date_day, amount_token / lag(amount_token) over (order by block_timestamp_ns) as against_the_one_before\n    from gold.fct_wallet_transfers\n    where account_id = 'treasury.near' and transfer_type = 'EpochRewards')\n  where against_the_one_before < 0.6),\nthread as (select min(created_date) as d from gold.fct_governance_threads where title ilike 'Reduce Inflation%'),\nread as (select max(read_on) as d from gold.fct_governance_proposals)\nselect 'the_2025_cut' as decision, (select d from thread) as opened, null as vote_closed, (select d from cut) as in_force,\n       datediff('day', (select d from thread), (select d from cut)) as days\nunion all\nselect 'the_gas_rebate', voting_start_date, voting_end_date, in_force_date, datediff('day', voting_end_date, in_force_date)\nfrom gold.fct_governance_decisions where in_force_protocol_version is not null\nunion all\nselect 'the_cut_to_1_6_pct', voting_start_date, voting_end_date, in_force_date, datediff('day', voting_end_date, (select d from read))\nfrom gold.fct_governance_decisions where ramp_months is not null\norder by 2;`;
  G.rows.dates=()=>({cols:['decision','opened','vote_closed','in_force','days'],rows:dates.map(r=>[r.id,r.opened,r.closed,r.id==='the_cut_to_1_6_pct'?CUT.in_force_date:r.live,r.days])});
  G.view.dates=el=>{el.innerHTML=`<div class="tw"><table class="t chk trip"><thead><tr><th>Decision</th><th>Days</th><th>From its opening to the chain</th></tr></thead><tbody>${dates.map(r=>`<tr><td><b>${r.name}</b><small class="dec-by">${r.by}</small></td><td><b class="fig">${r.days==null?'–':r.days}</b><span class="dec-by">${r.daysAs}</span></td><td>${r.opened?`${r.openedAs} ${fmt.date(r.opened)}. `:''}${r.closed?`Vote closed ${fmt.date(r.closed)}. `:''}${r.id==='the_cut_to_1_6_pct'?r.liveAs:`In force ${r.liveAs}`}.${r===dates[2]&&cutThread?` Its forum thread opened on ${fmt.date(cutThread.created)}.`:''}</td></tr>`).join('')}</tbody></table></div>`};

  /* ---- Question 4: who decides ---- */
  const share=v=>v.share_of_accounts_voting,weight=CUT.turnout*CUT.snapshot_accounts/CUT.voters,ofSupply=cast(CUT)/D.supply[at(CUT.closed)],forOfCast=CUT.for_venear/cast(CUT);
  let ci=-1;V.forEach((v,i)=>{if(against(v)>=0.01)ci=i});
  const upTo=V.slice(0,ci+1),after2=V.slice(ci+1),agBefore=sum(upTo.map(v=>v.against_venear)),agSince=sum(after2.map(v=>v.against_venear)),lastHard=upTo.length?lastOf(upTo):null;
  const closest=dec.reduce((a,b)=>b.support<a.support?b:a),thin=dec.reduce((a,b)=>b.turnout-b.quorum_threshold<a.turnout-a.quorum_threshold?b:a),thinBy=cast(thin)-thin.quorum_threshold*thin.eligible_venear,thinVotes=thinBy/(cast(thin)/thin.voters);
  const small=v=>!v?'0':v<1?v.toFixed(6):fmt.int(v),longMonth=d=>`${monthName(d.slice(0,8)+'01')} ${d.slice(0,4)}`,label=v=>fmt.month(v.closed),name=v=>`${v.short_name}${v.hsp?`, ${v.hsp}`:''}`;
  /* The vote with the largest share against, and the votes after it */
  const big=V.reduce((a,b)=>against(b)>against(a)?b:a),bigAfter=V.slice(V.indexOf(big)+1),agAfter=sum(bigAfter.map(v=>v.against_venear)),fell=share(lastOf(V))<share(first)&&lastOf(V).snapshot_accounts>first.snapshot_accounts;
  G.f.who=`${CUT.voters} of ${CUT.snapshot_accounts} accounts voted on ${cutName}, and they carried ${p0(CUT.turnout)} of veNEAR.${against(big)>0?` The largest vote against was ${p0(against(big))} of the veNEAR cast for or against, on ${big.short_name} in ${longMonth(big.closed)}${bigAfter.length?`; the ${plural(bigAfter.length,'vote')} since drew ${small(agAfter)} veNEAR against between them`:''}.`:''}`;
  G.ans.who=[`${CUT.voters} of ${CUT.snapshot_accounts}`,`accounts voted on ${cutName}; they carried ${p0(CUT.turnout)} of veNEAR`];
  G.key.accounts=`${p0(share(first))} on the first vote, ${p0(share(lastOf(V)))} on the newest`;G.key.against=after2.length?`${small(agSince)} veNEAR against since ${longMonth(lastHard.closed)}`:`${p0(against(lastOf(V)))} against on the newest vote`;
  G.read.accounts=`Each bar is one vote, oldest first: accounts that voted over accounts that could. A dashed bar is a sensing vote. The share went from ${p0(share(first))} to ${p0(share(lastOf(V)))}${fell?' because':';'} the roll ${fell?'grew':'went'} from ${first.snapshot_accounts} to ${lastOf(V).snapshot_accounts} while voters stayed between ${d3.min(V,v=>v.voters)} and ${d3.max(V,v=>v.voters)}. On ${cutName}, ${CUT.voters} accounts voted, holding ${p0(CUT.turnout)} of all veNEAR, and ${p2(forOfCast)} of that was for. The NEAR behind them is at most ${p2(ofSupply)} of supply.`;
  G.read.against=`The same votes: the veNEAR against over the veNEAR for plus against. Abstentions are left out, as the contract leaves them out of support.${against(big)>0?` The largest share against was ${p0(against(big))}, on ${tag(big)}${bigAfter.length?`; the ${plural(bigAfter.length,'vote')} since drew ${small(agAfter)} veNEAR against between them${bigAfter.includes(CUT)?`, and ${cutName} drew ${plural(CUT.voters_against,'account')} against`:''}`:''}.`:''} ${F.defeated?'':'No real proposal has been defeated. '}The data cannot tell agreement from opponents who stopped voting.`;
  G.sql.accounts=`-- One row for each real vote, oldest first: the accounts that voted over the accounts in the vote's snapshot\nselect proposal_id, voting_end_date as vote_closed, kind, voters, snapshot_accounts, share_of_accounts_voting\nfrom gold.fct_governance_decisions\norder by proposal_id;`;
  G.rows.accounts=()=>({cols:['proposal_id','vote_closed','kind','voters','snapshot_accounts','share_of_accounts_voting'],rows:V.map(v=>[v.proposal_id,v.closed,v.kind,v.voters,v.snapshot_accounts,share(v)])});
  G.sql.against=`-- The same votes: the veNEAR against over the veNEAR for plus against, with the veNEAR and the accounts against\nselect proposal_id, voting_end_date as vote_closed, 1 - support as against_share, against_venear, voters_against\nfrom gold.fct_governance_decisions\norder by proposal_id;`;
  G.rows.against=()=>({cols:['proposal_id','vote_closed','against_share','against_venear','voters_against'],rows:V.map(v=>[v.proposal_id,v.closed,against(v),v.against_venear,v.voters_against])});
  const pctV=(v,d)=>d===0||!v||v>=0.005?fmt.pct(v,0):v<0.00005?'0%':fmt.pct(v,2);
  G.view.accounts=el=>VZ.targetBars(el,V.map((v,i)=>({label:label(v),value:share(v),dashed:isSens(v),show:!i||i===V.length-1||'wide',tip:`${name(v)}: ${v.voters} of ${v.snapshot_accounts} accounts`})),{fmtV:pctV,hue:HUE,height:320,emphasis:V.length-1});
  G.view.against=el=>VZ.targetBars(el,V.map((v,i)=>({label:label(v),value:against(v),dashed:isSens(v),show:!i||i===V.length-1||'wide',tip:`${name(v)}: ${small(v.against_venear)} veNEAR against, from ${plural(v.voters_against,'account')}`})),{fmtV:pctV,hue:HUE,height:320,emphasis:V.length-1});

  /* ---- Question 5: what stands behind the votes, and whether it is growing ---- */
  const n=VE.d.length,veNow=VE.total[n-1],veDay=VE.d[n-1],pk=d3.maxIndex(VE.total),vePeak=VE.total[pk],peakDay=VE.d[pk],under=1-veNow/vePeak;
  let fi=1;for(let i=2;i<n;i++)if(VE.total[i]/VE.total[i-1]<VE.total[fi]/VE.total[fi-1])fi=i;
  const fall=1-VE.total[fi]/VE.total[fi-1],fallDay=VE.d[fi],growth=F.growth_a_year,lockedNow=RISE.now*365/growth,lockedPeak=RISE.atPeak*365/growth,lockedChg=1-RISE.now/RISE.atPeak;
  const per=[];VE.d.forEach((d,i)=>{const k=Math.floor(Math.max(i-1,0)/90);(per[k]=per[k]||{from:d,n:0}).to=d;per[k].acc=VE.accounts[i];per[k].n++});
  per.forEach((p,k)=>{p.added=p.acc-(k?per[k-1].acc:0);p.full=p.n>=90});
  const fullPer=per.filter(p=>p.full),tail=per.find(p=>!p.full),newDays=[];
  for(let i=Math.max(1,n-60);i<n;i++){const da=VE.accounts[i]-VE.accounts[i-1];if(da>0)newDays.push({d:VE.d[i],da,off:Math.abs(VE.total[i]-VE.total[i-1]-RISE.now)})}
  const fraction=v=>v>.29&&v<.37?'a third':v>.22&&v<.28?'a quarter':v>.17&&v<.22?'a fifth':p0(v);
  G.marks.venear=[{d:peakDay,label:'Peak'},{d:fallDay,label:`${p1(fall)} left in a day`},{d:CUT.opened,label:`${p1(capEnd)} vote opens`}];
  const atPeak=under<0.0005;
  G.f.power=`${k2(veNow)} veNEAR is outstanding, ${atPeak?'the most so far':`${p1(under)} under its ${monthName(peakDay.slice(0,8)+'01')} peak although it rises by itself`}.${newDays.length?' New accounts still register and add almost no weight.':''}`;
  G.ans.power=[k2(veNow),`veNEAR outstanding, ${atPeak?'the most so far':`${p1(under)} under its ${dm(peakDay)} peak`}`];
  G.key.venear=`${k2(veNow)} veNEAR on ${dm(veDay)}`;G.key.joined=`${lastOf(VE.accounts)} accounts registered`;
  G.read.venear=`veNEAR is voting power, not NEAR locked: an account gets it for locking NEAR, and it then grows by itself, ${p0(growth)} a year. So the total rises about ${fmt.int(RISE.now)} a day when nobody locks anything, and a flat line means NEAR left. It stood at ${k2(veNow)} on ${dm(veDay)}${atPeak?', the most so far':`, ${p1(under)} under its peak of ${k2(vePeak)} on ${dm(peakDay)} ${peakDay.slice(0,4)}`}; on ${dm(fallDay)} ${p1(fall)} of it left in a day. At that rate the rise means about ${k1(lockedNow)} NEAR locked${atPeak?'':`, against about ${k1(lockedPeak)} in ${monthName(peakDay.slice(0,8)+'01')}`}: an estimate, not a measurement. All veNEAR is ${p2(veNow/LC.latest.supply)} of NEAR's supply, so the NEAR locked is no more than that.`;
  G.read.joined=`Accounts registered with venear.dao, in steps of 90 days from its first day. The count cannot fall, so it is accounts ever registered, ${lastOf(VE.accounts)}, not accounts holding veNEAR today. ${fullPer[0].added} registered in the first 90 days and ${lastOf(fullPer).added} in the latest full 90${tail?`; the dashed bar is the ${tail.n} days since, with ${tail.added}`:''}.${newDays.length?` Registering adds almost no weight now: on the ${plural(newDays.length,'day')} since ${dm(newDays[0].d)} when ${sum(newDays.map(r=>r.da))} accounts registered, veNEAR rose within ${fmt.int(d3.max(newDays,r=>r.off))} of its usual daily amount.`:''}`;
  G.sqlFor.venear=(g,x,to)=>{const e=periodEnd[g](lastOf(x));return `-- veNEAR outstanding${g==='day'?', each day':`, as the last reading of each ${g}`}. A reading shows the first block of its day.\nselect ${g==='day'?'snapshot_date':`date_trunc('${g}', snapshot_date)`} as ${g},\n       last(total_venear order by snapshot_date) as venear_outstanding\nfrom gold.fct_venear_snapshot\nwhere total_venear > 0\n  and snapshot_date between date '${x[0]}' and date '${to&&to<e?to:e}'\ngroup by 1\norder by 1;`};
  G.sql.joined=`-- Accounts registered with venear.dao, added in each 90 days from its first day with veNEAR. The count never falls, so\n-- a period's newest reading less the newest reading before it is what was added. The last row is the days since.\nwith v as (select snapshot_date, accounts,\n                  datediff('day', min(snapshot_date) over (), snapshot_date) as day_n\n           from gold.fct_venear_snapshot where total_venear > 0),\n     p as (select greatest(day_n - 1, 0) // 90 as period, min(snapshot_date) as from_day, max(snapshot_date) as to_day,\n                  max(accounts) as accounts_at_end, count(*) as readings\n           from v group by 1)\nselect from_day, to_day, readings,\n       accounts_at_end - coalesce(lag(accounts_at_end) over (order by period), 0) as accounts_added\nfrom p\norder by period;`;
  G.rows.joined=()=>({cols:['from_day','to_day','readings','accounts_added'],rows:per.map(p=>[p.from,p.to,p.n,p.added])});
  G.view.joined=el=>VZ.targetBars(el,per.map(p=>({label:fmt.month(p.from),label2:p.full?'':`${p.n} days`,value:p.added,dashed:!p.full,show:true,tip:`${fmt.date(p.from)} to ${fmt.date(p.to)}`})),{fmtV:v=>fmt.int(v),hue:HUE,height:300,emphasis:-1});

  /* ---- Question 6: what would change this reading. The last row is Supply's claim on the scorecard and keeps its bar ---- */
  const STAMP={holds:['holds','Holds'],against:['risk','Against'],watch:['pending','Watched']},LV=LC.more.security.leavers,deadline=addDays(CUT.closed,180);
  const TRIP=[
   {id:'issuance_cap_in_the_protocol_config',what:'The cap on issuance in the protocol config',to:'vote-to-chain',st:cutLive?'holds':'watch',fig:cutLive?p2(capNow):p1(capNow),v:capNow,
    text:cutLive?`It read ${p1(CAP.when_voted)} when the vote closed, so the ramp has begun.`:`The long case needs this to fall to ${p1(capEnd)}. The vote passed on ${dm(CUT.closed)} and validators must adopt it. The gas rebate took ${daysReb} days from vote to chain; ${fmt.date(deadline)} is 180 days after this vote.`},
   {id:'days_since_the_cut_was_voted',what:`Days since the ${p1(capEnd)} vote closed`,to:'vote-to-chain',st:'watch',fig:String(since),v:since,
    text:`${tlRow}`},
   {id:'share_of_accounts_voting_on_the_newest_decision',what:'Accounts that voted on the newest decision',to:'who-decides',st:'watch',fig:p1(share(newest)),v:share(newest),
    text:`${newest.voters} of ${newest.snapshot_accounts}. A decision with more than one account in ten voting would change this page's reading of who decides.`},
   {id:'venear_against_on_the_newest_decision',what:'veNEAR against on the newest decision',to:'who-decides--against',st:'watch',fig:p1(newest.against_venear/cast(newest)),v:newest.against_venear/cast(newest),
    text:`It came from ${plural(newest.voters_against,'account')}. A vote with more than a tenth against would show that decisions are contested again.`},
   {id:'typical_daily_rise_in_venear',what:'What veNEAR rises by in a day, with no new account',to:'voting-power',st:'watch',fig:fmt.int(RISE.now),v:RISE.now,
    text:`It moves only when NEAR is locked or leaves; above ${fmt.int(RISE.atPeak)}, its level in ${monthName(peakDay.slice(0,8)+'01')}, more NEAR would be locked than at the peak.`},
   {id:'break_even_multiple_at_the_end_of_the_ramp',what:`Break-even volume at ${p1(capEnd)}: Supply's claim`,to:'net-issuance',st:dbl.status==='holds'?'holds':'against',fig:`${dbl.value.toFixed(1)}×`,v:dbl.value,bar:dbl.threshold,
    text:`Supply's claim on the scorecard, with a bar of ${dbl.threshold}: a doubling of Intents volume. It is modelled, and it moves every day with the price, the fees and the volume.`}];
  const tc={holds:0,against:0,watch:0};TRIP.forEach(r=>tc[r.st]++);const barred=TRIP.filter(r=>r.bar!=null).length,lost=TRIP.filter(r=>r.bar!=null&&r.st==='against').length,kept=barred-lost;
  G.trip=TRIP;
  G.f.trip=`${cutLive?`The ramp has begun: the protocol config reads ${p2(capNow)}`:`The protocol config still reads ${p1(capNow)}; the long case needs ${p1(capEnd)}`}. ${cap(numWord(TRIP.length-barred-1))} more figures are watched without a bar, and break-even is Supply's claim.`;
  G.ans.trip=[String(TRIP.length-barred),`figures watched without a bar; break-even is Supply's claim`];
  G.read.trip=`Each row is a figure this page's reading rests on, where it stands today and what would change it. The first, the cap in the protocol config, is the one the long case waits on. The last is Supply's claim on the scorecard and keeps its bar${lost?', where it stands against the case':''}; the others have no bar and are only watched. Each name links to the question that shows it.`;
  G.sql.trip=`-- The figures this page is watched by, each from the table that keeps it. The break-even multiple is Supply's claim\n-- on the scorecard. The veNEAR against is a share of all the veNEAR that voted.\nwith newest as (select * from gold.fct_governance_decisions where kind <> 'sensing' order by proposal_id desc limit 1),\n     cut as (select * from gold.fct_governance_decisions where ramp_months is not null),\n     v as (select snapshot_date, total_venear - lag(total_venear) over (order by snapshot_date) as rise,\n                  accounts - lag(accounts) over (order by snapshot_date) as added\n           from gold.fct_venear_snapshot)\nselect 'issuance_cap_in_the_protocol_config' as test,\n       (select arg_max(max_inflation_rate, snapshot_date) from gold.fct_protocol_config) as value, null as bar\nunion all select 'days_since_the_cut_was_voted',\n          (select datediff('day', voting_end_date, (select max(read_on) from gold.fct_governance_proposals)) from cut), null\nunion all select 'share_of_accounts_voting_on_the_newest_decision', (select share_of_accounts_voting from newest), null\nunion all select 'venear_against_on_the_newest_decision',\n          (select against_venear / (for_venear + against_venear + abstain_venear) from newest), null\nunion all select 'typical_daily_rise_in_venear',\n          (select median(rise) from v where added = 0 and snapshot_date > (select max(snapshot_date) from v) - 30), null\nunion all select 'break_even_multiple_at_the_end_of_the_ramp', value, threshold\n          from gold.fct_thesis_scorecard where claim_id = 'a_doubling_of_volume_reaches_deflation_after_the_cut'\norder by 1;`;
  G.rows.trip=()=>({cols:['test','value','bar'],rows:[...TRIP].sort((a,b)=>a.id<b.id?-1:1).map(r=>[r.id,r.v,r.bar==null?null:r.bar])});
  G.view.trip=el=>{el.innerHTML=`<div class="tw"><table class="t chk trip"><thead><tr><th>What the reading rests on</th><th>Today</th><th>What would change it</th></tr></thead><tbody>${TRIP.map(r=>`<tr><td><a href="#${r.to}">${r.what}</a></td><td><b class="fig">${r.fig}</b><span class="stamp ${STAMP[r.st][0]}">${STAMP[r.st][1]}</span></td><td>${r.text}</td></tr>`).join('')}</tbody></table></div>`};

  /* ---- The header: three gauges and the home tile. The first is the cap in the protocol config, above issuance as measured over the 30 days to each day ---- */
  G.gauges={
   cap:{t:`The cap on issuance in force, ${dm(CAP.read_on)}`,v:cutLive?p2(capNow):p1(capNow),s:`a year. ${cutLive?`The ramp to ${p1(capEnd)} has begun`:`${p1(capEnd)} passed its vote on ${dm(CUT.closed)}; not in force`}. The line is issuance as measured over 30 days`,x:DL.d,y:DL.gross},
   voted:{t:`Accounts that voted on ${newest===CUT?cutName:'the newest decision'}`,v:p0(share(newest)),s:`${newest.voters} of ${newest.snapshot_accounts}; they carried ${p0(newest.turnout)} of veNEAR`,x:V.map(v=>v.proposal_id),y:V.map(share),names:V.map(v=>`${name(v)}, ${fmt.month(v.closed)}`)},
   venear:{t:'veNEAR outstanding',v:k2(veNow),s:`${atPeak?'The most so far':`${p1(under)} under its ${dm(peakDay)} peak`}; rises about ${fmt.int(RISE.now)} a day by itself`,x:VE.d,y:VE.total}};
  G.blurb='Who sets NEAR\'s monetary policy, what they have decided, and whether it has reached the chain.';
  G.tileVal=String(CUT.voters);G.tileLab=`Accounts that voted on ${cutName}`;
  G.tile=`${CUT.voters} accounts holding ${p0(CUT.turnout)} of the voting power voted, and ${p2(forOfCast)} of that was for. ${cutLive?`The ramp to ${p1(capEnd)} has begun: the protocol config reads ${p2(capNow)}.`:`It is not in force: the chain still creates ${p1(capNow)} a year.`}`;
  G.kp=[['Decisions',String(dec.length)],['Sensing votes',String(sens.length)],['Accounts registered',String(lastOf(VE.accounts))]];
  G.limits=['Who the voters are, how concentrated veNEAR is, how much of it is delegated, and whether the same accounts vote each time: the data here holds totals, not accounts.',
   'Whether any voted payment was made. No payment is traced, and the wallets House of Stake pays from are not read.',
   'Why almost nobody votes against. Agreement, and opponents who stopped voting, look the same in these figures.',
   `When, or whether, validators will adopt ${cutName}, and what "ratification" means in the proposal's text. The earliest dates on this page assume it is the end of the timelock.`,
   'The NEAR locked behind veNEAR, except as an estimate: it rests on veNEAR growing in a straight line on the NEAR locked, which fits the data and was not read in the contract\'s code.'];
  return G;
})();

/* ============================================================================================
   THE SECURITY PAGE'S FIGURES. Every number its tile, gauges, cards, readings and tables print is
   worked out here from the exported series (LC.more.security and the daily validator series), so
   they agree with each other and with the charts. A pool is a staking pool account with a seat in
   an epoch: the warehouse has no register of who runs one, so nothing here says "operator". Every
   validator figure is read in the last complete epoch of a day, the epoch in force as the next day
   began, and "now" is the newest of those. A Chain Signatures row dated D is the contract's state
   at D's first block, so it is printed as the close of the day before. Pools that share a name are
   counted once only inside a reading, and marked there as a reading of account names.
   ============================================================================================ */
const SEC=(()=>{
  const X=LC.more.security,N=X.now,L=X.leavers,PAY=X.pay,CUT=X.cut,SEP=X.september,SGD=X.signersDaily,SG=X.signers,D=LC.daily,HUE='#5f7a8a',WARM='#d97f2e',GREY='#8b918f';
  const p0=v=>fmt.pct(v,0),p1=v=>fmt.pct(v,1),p2=v=>fmt.pct(v,2),k1=v=>fmt.compact(v,1),f1=v=>(+v).toFixed(1),usd2=v=>'$'+(+v).toFixed(2);
  const cap=s=>s.charAt(0).toUpperCase()+s.slice(1),plural=(k,w)=>`${numWord(k)} ${w}${k===1?'':'s'}`,list=a=>a.length<2?a.join(''):`${a.slice(0,-1).join(', ')} and ${a[a.length-1]}`;
  const addDays=(d,k)=>new Date(Date.parse(d+'T00:00:00Z')+k*864e5).toISOString().slice(0,10),longMonth=d=>`${monthName(d.slice(0,8)+'01')} ${d.slice(0,4)}`;
  const mean=(d,v,a,b)=>d3.mean(v.filter((x,i)=>x!=null&&d[i]>=a&&d[i]<=b)),valAt=(d,v,day)=>{const i=d.indexOf(day);return i<0?null:v[i]};
  const frac=v=>v>.57&&v<.635?'three fifths':v>.635&&v<.7?'two thirds':v>.71&&v<.79?'three quarters':v>.47&&v<.53?'half':p0(v);
  const n=VD.d.length-1,day=VD.d[n],d0=VD.d[0],W30=[addDays(day,-29),day],Y30=[addDays(day,-394),addDays(day,-365)],F30=[d0,addDays(d0,29)],W90=[addDays(day,-89),day];
  const S={HUE,WARM,X,VD,f:{},ans:{},key:{},read:{},sql:{},rows:{},view:{},sqlFor:{},marks:{}};

  /* ---- Question 1: who could halt the chain. The pools that together first pass a third of the stake ---- */
  const third=N.third,margin=N.third_share-1/3,yr=d3.range(n+1).filter(i=>VD.d[i]>addDays(day,-365)),thirdLo=d3.min(yr,i=>VD.nakamoto[i]),thirdHi=d3.max(yr,i=>VD.nakamoto[i]);
  const reads30=d3.rollups(d3.range(n+1).filter(i=>VD.d[i]>=W30[0]),v=>v.length,i=>VD.nakamoto[i]).sort((a,b)=>a[0]-b[0]);
  const top=LC.validatorsTop,short=a=>a.replace('.poolv1.near','').replace('.pool.near',''),restStake=N.stake-d3.sum(top,v=>v.stake);
  const groups=N.groups_narrow===N.groups_wide?numWord(N.groups_wide):`${numWord(Math.min(N.groups_narrow,N.groups_wide))} or ${numWord(Math.max(N.groups_narrow,N.groups_wide))}`;
  const everyNth=Math.round(N.epochs_in_span/N.epochs_on_file),box=v=>v.rank<=third?'the_pools_that_hold_a_third':'the_rest_of_the_40_largest';
  const m3=v=>({first:mean(VD.d,v,...F30),year:mean(VD.d,v,...Y30),now:mean(VD.d,v,...W30)}),T10=m3(VD.top10),N33=m3(VD.nakamoto),N67=m3(VD.two_thirds);
  S.f.map=`${cap(numWord(third))} pools hold ${margin<.02?'just over':'over'} a third of the stake, and the ${N.producers} pools that produce blocks hold ${p0(N.producers_share)} of it.`;
  S.ans.map=[String(third),`pools hold a third of the stake (${p1(N.third_share)}), in the epoch of ${dm(day)}`];
  S.read.map=`Each box is a staking pool, sized by its stake in the newest epoch. If a third of the stake goes offline or refuses, the chain stops finalising blocks. ${cap(numWord(third))} pools pass that third (${p1(N.third_share)}) and the ten largest hold ${p1(VD.top10[n])}. These are pools, not firms: one firm can run several, and by their names the third sits with ${groups} groups. ${p2(N.block_rate)} of the blocks due in the newest epoch were produced.`;
  S.sql.map=`-- The 40 largest pools of the newest complete epoch, and everyone else in one row, each with the box it is drawn in:\n-- the pools that together first pass a third of the stake, the rest of the 40 largest, and everyone else\nwith ep as (\n  select max(epoch_height) as epoch from gold.fct_validator_summary where is_epoch_complete\n),\ntop as (\n  select validator_account_id, stake_near, stake_share,\n         sum(stake_share) over (order by stake_rank) - stake_share as share_of_larger_pools\n  from gold.fct_validator_epoch\n  where epoch_height = (select epoch from ep) and stake_rank <= 40\n)\nselect case when share_of_larger_pools < 1.0 / 3 then 'the_pools_that_hold_a_third'\n            else 'the_rest_of_the_40_largest' end as box,\n       validator_account_id, stake_near, stake_share\nfrom top\nunion all\nselect 'everyone_else', (validators - 40) || ' more pools',\n       total_stake_near - (select sum(stake_near) from top),\n       1 - (select sum(stake_share) from top)\nfrom gold.fct_validator_summary\nwhere epoch_height = (select epoch from ep)\norder by 3 desc;`;
  S.rows.map=()=>({cols:['box','validator_account_id','stake_near','stake_share'],rows:[...top.map(v=>[box(v),v.account,v.stake,v.share]),['everyone_else',`${N.rest_pools} more pools`,restStake,N.rest_share]].sort((a,b)=>b[2]-a[2])});
  S.view.map=el=>VZ.treemap(el,{name:'Stake',children:[
    {name:`The ${numWord(third)} pools that hold a third`,hue:WARM,children:top.filter(v=>v.rank<=third).map(v=>({name:short(v.account),value:v.stake}))},
    {name:'The rest of the 40 largest',hue:HUE,children:top.filter(v=>v.rank>third).map(v=>({name:short(v.account),value:v.stake}))},
    {name:'Everyone else',hue:GREY,children:[{name:`${N.rest_pools} more pools`,value:restStake}]}]},{height:460,fmtV:v=>fmt.compact(v)+' NEAR'});

  /* ---- Question 2: is control concentrating. Means over 30 days, because single days flip between two counts ---- */
  const claim=SCR('ten_pools_hold_a_third'),under=yr.filter(i=>VD.top10[i]<claim.threshold),lastUnder=d3.max(d3.range(n+1).filter(i=>VD.top10[i]<claim.threshold));
  const pk=d3.maxIndex(VD.top10),worse=[T10.now>T10.first,N33.now<N33.first,N67.now<N67.first].filter(Boolean).length,gap3=N33.now-N33.year;
  const vsYear=Math.abs(T10.now-T10.year)<.015?'it is about where it was':T10.now>T10.year?'it is tighter as well':'it has eased',lostLo=d3.min(SEP.lost,r=>-r.change),lostHi=d3.max(SEP.lost,r=>-r.change);
  S.f.conc=`Stake is ${T10.now>T10.first?'more':'less'} concentrated than at the start of ${d0.slice(0,4)}: the ten largest pools hold ${p1(T10.now)}, against ${p1(T10.first)} then and ${p1(T10.year)} a year ago.`;
  S.ans.conc=[p0(T10.now),`of stake with the ten largest pools, as a 30-day mean; ${p0(T10.year)} a year earlier, ${p0(T10.first)} in ${fmt.month(d0)}`];
  S.key.top10=`${p1(T10.now)} over 30 days, ${p1(T10.year)} a year earlier`;S.key.third=`${f1(N33.now)} pools over 30 days, ${f1(N33.first)} in ${fmt.month(d0)}`;
  S.read.top10=`The ten largest pools' share of all stake: ${p1(T10.now)} over 30 days, against ${p1(T10.year)} a year earlier and ${p1(T10.first)} in ${longMonth(d0)}.${claim.value!=null?` The scorecard tests the newest epoch against a third: ${p1(claim.value)}${claim.stands==='against'?', which counts against the case':', which is under that bar'}.`:''}`;
  S.read.third=`The fewest pools whose stake together passes a third of the total, by day, drawn as steps because it is a count. As means over 30 days it took ${f1(N33.first)} pools in ${longMonth(d0)}, ${f1(N33.year)} a year ago and ${f1(N33.now)} now. Two thirds of the stake took ${f1(N67.first)}, ${f1(N67.year)} and ${f1(N67.now)} pools. The count is over staking pools, not the firms behind them.`;

  /* ---- Question 3: is the validator set shrinking, and does it matter. The pools that left, and what they held ---- */
  const then=L.pools_then,now=VD.validators[n],up=L.upgrade_day,inWin=up>L.from_day&&up<=day;
  const ORD=['','largest','second largest','third largest','fourth largest','fifth largest','sixth largest','seventh largest','eighth largest','ninth largest','tenth largest'];
  const fallAt=X.falls.findIndex(r=>r.d===up),nearVer=X.falls.filter(r=>r.days_from_a_version!=null&&r.days_from_a_version<=2).length;
  /* Marks: the first day each protocol version shows in a block, from the version that halved issuance on; a version
     first seen within three days of the one before it shares that one's mark */
  const vers=X.versions.filter(v=>v.d>=CUT.took).reduce((a,v)=>{if(!a.length||v.d>addDays(lastOf(a).d,3))a.push(v);return a},[]);
  S.marks.count=vers.map(v=>({d:v.d,label:`v${v.version}`}));
  S.f.count=`The set went from ${then} pools to ${now} in 60 days; the ${L.pools} that left held ${p1(L.share)} of the stake${L.producers?`, and ${numWord(L.producers)} of them produced blocks`:', and none produced blocks'}.`;
  S.ans.count=[p1(L.share),`of stake left with the ${L.pools} pools that dropped out since ${dm(L.from_day)}; the count went from ${then} to ${now}`];
  S.read.count=`The number of validator pools went from ${then} to ${now} in 60 days. The ${L.pools} that left ${L.share<.05?'were small: together they':'together'} held ${p1(L.share)} of the stake${L.producers?`, and ${numWord(L.producers)} of them produced blocks`:', and none produced blocks'}.${inWin?` ${L.after} of them left after protocol version ${L.upgrade_version} on ${dm(up)}.`:''}${vers.length?' Each mark is the first day a protocol version shows in a block.':''} ${X.otherEpochs.length?`The count also moves between epochs: on ${dm(day)} one seated ${now} and another ${list(X.otherEpochs.map(String))}, so the`:'The'} scorecard tests the ten largest pools' share and not this count (see <a href="#concentration">concentration</a>).`;
  S.sqlFor.count=(g,x,to)=>{const e=periodEnd[g](lastOf(x));return `-- Pools seated, and the pools among them that produced a block, a chunk or an endorsement, in the last complete epoch\n-- of each day${g==='day'?'':`. A ${g} takes its newest day.`}\nwith work as (\n  select epoch_height,\n         count(*) filter (where coalesce(blocks_produced, 0) + coalesce(chunks_produced, 0)\n                                + coalesce(endorsements_produced, 0) > 0) as working\n  from gold.fct_validator_epoch\n  where is_epoch_complete\n  group by 1\n)\nselect ${g==='day'?'s.approx_date_day':`date_trunc('${g}', s.approx_date_day)`} as ${g},\n       arg_max(s.validators, s.epoch_height) as pools_seated,\n       arg_max(w.working, s.epoch_height) as pools_that_did_any_work\nfrom gold.fct_validator_summary s\njoin work w using (epoch_height)\nwhere s.is_epoch_complete\n  and s.approx_date_day between date '${x[0]}' and date '${to&&to<e?to:e}'\ngroup by 1\norder by 1;`};

  /* ---- Question 4: does the stake stay when the pay falls. Three windows of 90 days: before the 2025 cut, the first
     wholly after it (once the 30-day yield holds no day from before), and the newest ---- */
  const YD=X.yieldDaily,yAt=new Map(YD.d.map((d,i)=>[d,YD.paid[i]])),paid=VD.d.map(d=>yAt.has(d)?yAt.get(d):null),took=CUT.took,halved=(LC.events.find(e=>/issuance halved/i.test(e.title))||{}).event_date||addDays(took,1);
  const A=[addDays(took,-90),addDays(took,-1)],B=[addDays(took,30),addDays(took,119)],w3=v=>({a:mean(VD.d,v,...A),b:mean(VD.d,v,...B),c:mean(VD.d,v,...W90)}),PY=w3(paid),SR=w3(VD.staked),ST=w3(VD.stake);
  const stakeChg=ST.c/ST.a-1,srChg=SR.c-SR.a,stakedNow=VD.staked[n],minted=k=>valAt(D.d,D.minted,addDays(took,k)),at16=PAY.yield*GOV.capEnd/PAY.issuance;
  const sd=SEP.days,s0=SEP.stake[sd.start],sm=SEP.stake[sd.mid],s1=SEP.stake[sd.low],s2=SEP.stake[sd.back],left=s0-s1,early=(s0-sm)/left,back=(s2-s1)/left,weeks=Math.round((Date.parse(sd.low)-Date.parse(sd.start))/6048e5);
  S.paid=paid;S.stakeChg=stakeChg;S.marks.stays=[{d:halved,label:'Issuance halved'}];
  S.f.stays=`After pay was halved in ${longMonth(took)}, staked NEAR ${stakeChg>=0?'rose':'fell'} ${p1(Math.abs(stakeChg))} and its share of supply went from ${p1(SR.a)} to ${p1(SR.c)}, on 90-day means.`;
  S.ans.stays=[p1(SR.c),`of supply staked over the last 90 days; ${p1(SR.a)} in the 90 before pay was halved`];
  S.read.stays=`When issuance was halved in ${longMonth(took)}, staking pay ${PY.c<PY.a?'fell':'rose'} from ${p1(PY.a)} to ${p1(PY.c)} a year. Staked NEAR ${stakeChg>=0?'rose':'fell'} ${p1(Math.abs(stakeChg))} (${k1(ST.a)} to ${k1(ST.c)}, 90-day means) and its share of supply went from ${p1(SR.a)} to ${p1(SR.c)}. One cut is one observation. Stake can move fast: ${k1(left)} NEAR, ${p0(left/s0)} of all stake, left in ${numWord(weeks)} weeks of ${longMonth(sd.start)}, and about ${frac(back)} was back by ${dm(sd.back)}, in other pools: ${list(SEP.gained.map(r=>r.pool))}${SEP.gained.some(r=>/bitwise/.test(r.pool))?' (see <a href="#s-etf">ETF</a>)':''}. The data here does not show who moved it.`;
  S.sqlFor.stays=(g,x,to)=>{const e=periodEnd[g](lastOf(x)),day=g==='day';return `-- What staking pays in a year before the pool's commission (rewards over stake across the 30 days to each day), and the\n-- share of all NEAR that is staked in the last complete epoch of each day${day?'':`. A ${g} takes its newest day.`}\nwith v as (\n  select approx_date_day as date_day,\n         arg_max(staking_ratio, epoch_height) as staked_share\n  from gold.fct_validator_summary\n  where is_epoch_complete and approx_date_day is not null\n  group by 1\n)\nselect ${day?'v.date_day':`date_trunc('${g}', v.date_day)`} as ${g},\n       ${day?'n.nominal_staking_yield_rate':'last(n.nominal_staking_yield_rate order by v.date_day)'} as staking_yield,\n       ${day?'v.staked_share':'last(v.staked_share order by v.date_day)'} as staked_share\nfrom v\nleft join gold.fct_net_dilution_daily n on n.date_day = v.date_day\nwhere v.date_day between date '${x[0]}' and date '${to&&to<e?to:e}'\n${day?'':'group by 1\n'}order by 1;`};

  /* ---- Question 5: who could sign for Chain Signatures. The signer set and how many of them a signature needs ---- */
  const sn=SGD.d.length-1,close=SGD.d[sn],sNow=SGD.signers[sn],tNow=SGD.needed[sn],yi=SGD.d.indexOf(addDays(close,-365)),sYr=yi<0?null:SGD.signers[yi],tYr=yi<0?null:SGD.needed[yi];
  const stopNow=sNow-tNow+1,stopYr=sYr==null?null:sYr-tYr+1,year=close.slice(0,4),joined=SG.filter(r=>r.since>=`${year}-01-01`).length,fromStart=SG.filter(r=>r.since===SGD.d[0]).length,fa=sYr==null?-1:SGD.signers.findIndex(v=>v>sYr),firstAbove=fa<0?null:SGD.d[fa];
  const gaps=d3.rollups(X.signerGaps,v=>v.map(r=>r.d),r=>r.signer),RQ=MO.signerDaily,rqM=d3.rollups(RQ.d.map((d,i)=>[d.slice(0,7),RQ.txns[i]]).filter(r=>r[1]!=null),v=>d3.mean(v,r=>r[1]),r=>r[0]),rqPk=rqM.reduce((a,b)=>b[1]>a[1]?b:a),rqNow=lastOf(rqM);
  const tee=LC.events.find(e=>/TEE/.test(e.title)),F=X.signerFacts,sgFrom=Math.max(0,SGD.d.findIndex(d=>d>=d0));
  /* Signature schemes the contract supports: how many now, how many a year before the newest close, and the closes at
     which each addition was first read. A row's day is the first block of that day, so the close is the day before. */
  const SCH=MO.signerDomains||[],schNow=SCH.length?lastOf(SCH).domains:null,schYr=(()=>{if(!SCH.length)return null;
    const y=addDays(close,-365),b=SCH.filter(q=>addDays(q.d,-1)<=y);return b.length?lastOf(b).domains:SCH[0].was})();
  S.SGD=SGD;
  S.f.mpc=`Chain Signatures needs ${tNow} of its ${sNow} signers.${sYr!=null?` A year earlier it needed ${tYr} of ${sYr}, and ${numWord(joined)} of today's ${numWord(sNow)} joined in ${year}.`:''}`;
  S.ans.mpc=[`${tNow} of ${sNow}`,`signers must agree; ${numWord(stopNow)} going offline would stop signing (close of ${dm(close)})`];
  S.key.set=`${tNow} of ${sNow} at the close of ${dm(close)}`;S.key.who=`${cap(numWord(joined))} of ${numWord(sNow)} joined in ${year}`;
  S.read.set=`Chain Signatures needs ${tNow} of its ${sNow} signers${sYr!=null?`; a year earlier it needed ${tYr} of ${sYr}`:''}. ${cap(numWord(stopNow))} going offline would stop new signatures. ${cap(numWord(joined))} of today's signers joined in ${year}. NEAR says the signers run in secure enclaves; ${F.enclave_rows?'NearBlocks lists an enclave for some of them':'the data here cannot confirm it'}. Chain Signatures handles ${fmt.compact(USE.CS.tx)} transactions a day (see <a href="#chain-sigs">Usage</a>); how much value depends on these keys is not known.`;
  S.read.who=`The ${sNow} accounts in the set at the close of ${dm(close)}, with the first close at which each was in it and, under its name, the address of its node as NearBlocks lists it.${fromStart?` ${cap(numWord(fromStart))} ${fromStart===1?'has':'have'} been in the set since the first reading, at the close of ${fmt.date(SGD.d[0])}.`:''}${F.enclave_rows?'':" NearBlocks' field for an enclave is empty for every signer in every reading so far."} The data here does not show who stands behind each account.`;
  S.sqlFor.set=(g,x,to)=>`-- The Chain Signatures signer set and how many of them a signature needs. A row dated D is the contract's state at\n-- D's first block, so each row here is the close of the day before. Monthly before 2025, daily since.\nselect snapshot_date - 1 as at_the_close_of,\n       participants as signers,\n       threshold as signers_needed\nfrom gold.fct_mpc_state\nwhere snapshot_date - 1 between date '${x[0]}' and date '${lastOf(x)}'\norder by 1;`;
  S.sql.who=`-- The signers at the newest close, the first close at which each was in the set, and its node's address\nwith first_seen as (\n  select operator_account_id, min(snapshot_date) as first_row\n  from gold.fct_mpc_participants\n  group by 1\n)\nselect p.operator_account_id as signer,\n       f.first_row - 1 as in_the_set_since_the_close_of,\n       o.node_url\nfrom gold.fct_mpc_participants p\njoin first_seen f using (operator_account_id)\nleft join gold.fct_mpc_operators o\n  on o.operator_account_id = p.operator_account_id\n and o.snapshot_date = (select max(snapshot_date) from gold.fct_mpc_operators)\nwhere p.snapshot_date = (select max(snapshot_date) from gold.fct_mpc_participants)\norder by 2, 1;`;
  S.rows.who=()=>({cols:['signer','in_the_set_since_the_close_of','node_url'],rows:SG.map(r=>[r.signer,r.since,r.node])});
  S.view.who=el=>{el.innerHTML=`<div class="tw"><table class="t"><thead><tr><th>Signer</th><th>In the set since</th></tr></thead><tbody>${SG.map(r=>`<tr><td style="overflow-wrap:anywhere"><b>${r.signer}</b><small style="display:block;color:var(--mute);font-size:12.5px;margin-top:2px">${r.node?r.node.replace(/^https?:\/\//,'').replace(/:80$/,''):'no address listed'}</small></td><td style="white-space:nowrap">${fmt.date(r.since)}</td></tr>`).join('')}</tbody></table></div>`};

  /* ---- The header: three gauges, each the newest value of the series it draws and the card of the question it opens ---- */
  S.gauges={
   third:{t:'Pools that hold a third of stake',v:String(third),s:`${thirdLo} to ${thirdHi} over the past year; ${VD.nakamoto[0]} in ${fmt.month(d0)}`,x:VD.d,y:VD.nakamoto},
   staked:{t:'Share of supply staked over the last 90 days',v:p1(SR.c),s:`${p1(SR.a)} in the 90 before pay was halved`,x:VD.d,y:VD.d.map(d=>d<addDays(d0,89)?null:mean(VD.d,VD.staked,addDays(d,-89),d))},
   signers:{t:`Chain Signatures, close of ${dm(close)}`,v:`${tNow} of ${sNow}`,s:sYr!=null?`signers must agree; ${tYr} of ${sYr} a year earlier`:'signers must agree',x:SGD.d.slice(sgFrom),y:SGD.signers.slice(sgFrom),needed:SGD.needed.slice(sgFrom)}};
  S.blurb='Who could halt NEAR or sign for it, whether that is getting worse, and whether the stake stays when the pay falls.';
  S.tileVal=String(third);S.tileLab='Pools holding a third of stake';
  S.tile=`The ten largest pools hold ${p0(T10.now)} of the stake, and the ${L.pools} pools that left in 60 days held ${p1(L.share)}.`;
  S.kp=[['Pools seated',String(N.pools)],["Block producers' share of stake",p0(N.producers_share)],['Staking pays, a year',p1(PAY.yield)],['NEAR staked',k1(N.stake)]];
  S.limits=['Who runs each pool. Pools that share a name are counted once only inside a reading, from the account names; the data here has no register of who runs a pool.',
   ...((LC.more.bigquery||{}).stakeOwners?['Who the largest owners of stake are. Their balances are read as sums, and no account is named.']:[]),
   'Why a pool leaves, and whether the count will return. The day a protocol version first shows is a date, not a cause.',
   `Who unstaked in ${longMonth(sd.start)}, or why, and whether the stake would stay through a second cut in pay. One cut is one observation.`,
   'Whether the Chain Signatures signers run in secure enclaves, and how much value their keys guard.',
   `Outages between readings. Every validator figure comes from the chain's own list of validators, read for about one epoch in ${numWord(everyNth)}, with no second source to check it against.`];
  return S;
})();

/* NEAR the treasury paid out in the newest 12 months, in payouts of 1M NEAR or more: the Supply card says so */
const TRS_PAID=d3.sum((LC.more.treasuryOut||[]).filter(r=>r.near>=1e6&&r.d>new Date(Date.parse(LC.asOf)-365*864e5).toISOString().slice(0,10)),r=>r.near);
const SUBJECTS=[
 {id:'intents',short:'Intents',name:'NEAR Intents',big:true,hue:'#3f6fe8',blurb:'Cross-chain swaps settled through NEAR: where the volume goes, who pays for it and how much reaches NEAR\'s wallets.',val:fmt.usd(LC.vol30,2),lab:`Volume, 30 days to ${dm(LC.asOf)}`,read:`1Click carried ${fmt.pct(lastOf(PAY.vol),0)} of ${monthName(lastOf(PAY.m))}'s volume and ${fmt.pct(lastOf(PAY.fee),0)} of its fees, and NEAR's wallets received ${fmt.pct(QR.now.share,1)} of all fees over the last three months.`,viz:(el,h)=>miniTree(el,VZ.chainTree(),h||136),kp:[['Volume, 30 days',fmt.usd(LC.vol30,2)],[`Fees, ${FN30.slice(4)}`,softIf(FEE_SOFT,fmt.usd(LC.intents30.fees))],['Volume, all time',fmt.usd(LC.intentsAll.volLast)],[LC.intentsAll.swapsThrough===LC.asOf?'Swaps, all time':`Swaps, all time to ${dm(LC.intentsAll.swapsThrough)}`,fmt.compact(LC.intentsAll.swapsAll)]]},
 {id:'revenue',short:'Revenue',name:'Revenue',hue:'#00a874',blurb:`What reaches NEAR's wallets from those fees, checked against wallet transfers, and what it would take to pay for issuance.`,val:fmt.usd(REACH.d30),lab:`Received, ${N30.slice(4)}`,read:`${fmt.pct(DN.offset_share,1)} of new NEAR is received or burned.`,viz:el=>miniBars(el,monthRev.map(m=>m[1]),{color:'#00a874',height:72,count:14}),kp:[['Received, 30 days',fmt.usd(REACH.d30)],['New NEAR received or burned',fmt.pct(DN.offset_share,1)],['NEAR held',fmt.compact(HELD.now,2)],...(CHECK.open?[["On NEAR's page, not received",fmt.usd(CHECK.gap,2)]]:[])]},
 {id:'supply',short:'Supply',name:'Supply and issuance',hue:'#d97f2e',blurb:'How much new NEAR appears each year, who is paid it, what comes back, and where the supply sits.',val:fmt.signedPct(SHARE.total,2),lab:`Supply growth a year, 30 days to ${dm(DN.date_day)}`,read:`${fmt.compact(SUP.now.all,1)} NEAR was created or unlocked in 12 months, against ${fmt.compact(SUP.ago.all,1)} the year before.${TRS_PAID>0?` The treasury also paid out ${fmt.compact(TRS_PAID,1)} NEAR in those 12 months; that NEAR was counted when it was created.`:''}`,viz:(el,h)=>miniBars(el,SUP.months.map(m=>m[1]),{color:'#d97f2e',height:h||72,count:SUP.months.length}),kp:[['Total supply',fmt.compact(LC.latest.supply,2)],[`Added, 30 days to ${dm(DN.date_day)}`,fmt.compact(SUP.grew,2)],['Received and held',fmt.compact(DN.revenue_inflow_30d_near,0)],['Burned, at least',fmt.compact(DN.burn_30d_near,1)],['To treasury',fmt.compact(SUP.trs30,0)],['Staked, newest epoch',fmt.pct(lastOf(LC.validatorsDaily.staked),0)]]},
 {id:'governance',short:'Governance',name:'Governance',hue:GOV.HUE,blurb:GOV.blurb,val:GOV.tileVal,lab:GOV.tileLab,read:GOV.tile,viz:el=>miniBars(el,GOV.V.map(v=>v.voters),{color:GOV.HUE,height:72,count:20}),kp:GOV.kp,limits:GOV.limits},
 {id:'etf',short:'ETF',name:'Bitwise NEAR ETF',big:true,hue:VZ.ETF_HUE,blurb:NRR.blurb,val:NRR.r30!=null?NRR.x2(NRR.r30):fmt.usd(ETF.cum),lab:NRR.r30!=null?`NEAR taken in over NEAR created, 30 days to ${dm(NRR.to30)}`:'Net inflow since launch',read:NRR.tile,viz:(el,h)=>VZ.miniWaterfall(el,{height:h||118}),kp:NRR.kp,limits:NRR.limits},
 {id:'market',short:'Market',name:'Market and peers',hue:'#d9658f',blurb:'What the price has done beside six other chains, what the market pays for what NEAR earns, and how much of its place is one application.',val:MKT.tile.val,lab:MKT.tile.lab,read:MKT.tile.read,viz:el=>spark(el,W.price.slice(-60).filter(v=>v!=null),{color:'#d9658f',height:72,stroke:2}),kp:MKT.tile.kp,limits:MKT.limits},
 {id:'capital',short:'Capital',name:'Capital and DeFi',hue:'#0f9a8a',blurb:'How much value rests on NEAR counted once, how much of it is NEAR itself, and whether outside money is arriving.',val:fmt.usd(CPL.once),lab:`On NEAR, counted once, ${dm(CPL.onceDay)}`,read:CPL.tile,viz:el=>spark(el,CPL.poolWeeks,{color:'#0f9a8a',height:72,stroke:2}),kp:[["NEAR's DeFi in dollars, DefiLlama",fmt.usd(CPL.usdNow)],['Stablecoins on NEAR, DefiLlama',fmt.usd(nearP.stablecoins)]],limits:CPL.limits},
 {id:'usage',short:'Usage',name:'Network usage',hue:'#7f62e0',blurb:USE.blurb,val:fmt.compact(USE.sig),lab:'Distinct signers a day, 30-day average',read:USE.tile,viz:el=>miniStripes(el,D.txns.slice(-900)),kp:[['Transactions, 30 days',fmt.compact(LC.chain30.txns)],['Active accounts a day',fmt.compact(USE.active)]],limits:USE.limits},
 {id:'security',short:'Security',name:'Security',hue:SEC.HUE,blurb:SEC.blurb,val:SEC.tileVal,lab:SEC.tileLab,read:SEC.tile,viz:el=>miniBars(el,LC.validatorsTop.slice(0,32).map(v=>v.share),{color:SEC.HUE,height:72,count:32}),kp:SEC.kp,limits:SEC.limits},
 {id:'builders',short:'Developers',name:'Developers',hue:'#c9932a',blurb:DEVS.blurb,val:DEVS.one(DEVS.core.now),lab:'Authors a week on the core client',read:DEVS.tile,viz:el=>miniBars(el,DEVS.C.core,{color:'#c9932a',height:72,count:36}),kp:DEVS.kp,limits:DEVS.limits},
 {id:'quality',short:'Checks',name:'Checks and limits',hue:'#59625f',blurb:'Where the sources agree, where they do not and why, and what the data cannot settle.',val:`${R.differs} of ${R.total}`,lab:'Comparisons beyond their limit',read:`${R.independent_agree} agreements are between independent sources.`,viz:el=>{el.innerHTML=`<div style="display:flex;gap:3px;height:18px;margin:0 17px 18px;border-radius:5px;overflow:hidden" aria-hidden="true"><i style="flex:${R.independent_agree};background:var(--chart-1)"></i><i style="flex:${R.agree-R.independent_agree};background:var(--chart-mute)"></i><i style="flex:${R.differs};background:#d9584a"></i></div>`},kp:[['Independent agreements',String(R.independent_agree)],['Same upstream',String(R.agree-R.independent_agree)],['Differences',String(R.differs)]],limits:[`An agreement between two figures that share an upstream confirms the copy more than the figure: ${R.same_upstream_agree} of the ${R.agree} agreements are of that kind.`,`A check compares two figures and cannot show that both are right. Where only one source publishes a figure, it stands on that source alone.`,`Figures read by hand or on request, such as SoSoValue's fund flows and NEAR's dashboard on Dune, are dated and linked, and are only as new as their last reading.`]},
];
const statusClass=s=>s==='Succeeded'||s==='Executed'?'holds':s==='Voting'||s==='Timelock'?'pending':'planned';
const statusName=s=>s==='Timelock'?'Passed, timelock':s;
const miniMeter=(v,color)=>`<span class="meter"><i style="width:${Math.round(v*100)}%;background:${color}"></i></span>`;
/* DATA QUALITY. The comparisons that differ are sorted by what kind of gap each is. The kind is this site's reading of
   the note the warehouse keeps for the check; a check with no entry here shows as "Explained" and still carries its note. */
/* The kind of each gap is read from the warehouse (dq_reconciliation.gap_kind, set in registry/reconciliation_notes.csv).
   A gap with no kind there shows as Explained until someone sorts it. */
const DQ_KINDS={
 open:{t:'Unsettled',d:'no source says which figure is right',c:'risk'},
 fault:{t:'A source is wrong',d:'one side is a known fault or a retired figure',c:'notyet'},
 defs:{t:'Two definitions',d:'both figures are right about different things',c:'pending'},
 design:{t:'Expected',d:'the method predicts a gap of this size',c:'holds'},
 noted:{t:'Explained',d:'the note gives the reason',c:'pending'}};
const DQ_ORDER=['open','fault','defs','design','noted'];
const DQ_DIFF=LC.recon.filter(r=>r.status==='differs').map(r=>({...r,kind:r.gap_kind&&r.gap_kind!=='noted'&&DQ_KINDS[r.gap_kind]?r.gap_kind:'noted'})).sort((a,b)=>DQ_ORDER.indexOf(a.kind)-DQ_ORDER.indexOf(b.kind)||b.diff_pct-a.diff_pct);
const dqCount=k=>DQ_DIFF.filter(r=>r.kind===k).length;
const DQ_CHECKS=new Set(LC.recon.map(r=>r.check_id)).size,DQ_NO_NOTE=DQ_DIFF.filter(r=>!r.explanation).length;
const dqCap=s=>s.charAt(0).toUpperCase()+s.slice(1);
const dqList=a=>a.length<2?a.join(''):`${a.slice(0,-1).join(', ')} and ${a[a.length-1]}`;
/* A figure of unknown unit: a ratio keeps four decimals, a small amount two, a large one is shortened */
const dqVal=q=>q==null?'–':q===0?'0':Math.abs(q)<1?(+q).toFixed(4):Math.abs(q)<10000?String(+(+q).toFixed(2)):fmt.compact(q,2);
const dqPct=p=>`${(+p).toFixed(+p>=10?1:2)}%`;
const dqGist=t=>((t||'').match(/^.*?[.](?=\s|$)/)||[t||''])[0];
const dqFree=r=>r.independence==='independent'?'Independent sources':'Same upstream';
const dqPair=r=>`<div class="dq-pair"><div><small>${r.source_a}</small><b>${dqVal(r.value_a)}</b></div><div><small>${r.source_b}</small><b>${dqVal(r.value_b)}</b></div><div class="dq-gap ${r.status==='differs'?'out':'in'}"><small>Apart, against a limit of ${+r.tolerance_pct}%</small><b>${dqPct(r.diff_pct)}</b></div></div>`;
/* The comparison under the dot strip */
const dqCard=r=>`<header><b>${r.metric}${r.subject?` <em>${r.subject}</em>`:''}</b><span class="dq-tags"><span class="stamp ${r.status==='differs'?'risk':'holds'}">${r.status==='differs'?'Beyond its limit':'Within its limit'}</span><span class="dq-ind">${dqFree(r)}</span></span></header>${dqPair(r)}${r.explanation?`<p>${r.explanation}</p>`:''}`;
/* The comparisons that differ, sorted by kind. One is open at a time: the first unsettled one to begin with */
const DQ_CHEV='<svg class="dq-chev" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
const dqDiffs=()=>`<div class="dq-sum">${DQ_ORDER.filter(dqCount).map(k=>`<div class="dq-k ${DQ_KINDS[k].c}"><b>${dqCount(k)}</b><span>${DQ_KINDS[k].t}<small>${dqCap(DQ_KINDS[k].d)}</small></span></div>`).join('')}</div>
<div class="dq-list">${DQ_DIFF.map((r,i)=>`<details class="dq-d"${!i&&r.kind==='open'?' open':''}><summary><span class="stamp ${DQ_KINDS[r.kind].c}">${DQ_KINDS[r.kind].t}</span><span class="dq-m"><b>${r.metric}${r.subject?` <em>${r.subject}</em>`:''}</b><small>${dqGist(r.explanation)}</small></span><span class="dq-g"><b>${dqPct(r.diff_pct)}</b><small>limit ${+r.tolerance_pct}%</small></span>${DQ_CHEV}</summary><div class="dq-b">${dqPair(r)}<p>${r.explanation||'No note is written for this gap.'}</p><p class="dq-ind">${dqFree(r)}${r.independence==='independent'?'':': the two figures share a source, so an agreement between them would prove little either way'}</p></div></details>`).join('')}</div>`;
/* Opening a gap closes the one that was open. The page is moved by as much as that takes away above the row, so the
   row just opened stays where it was pressed. */
const dqOneOpen=el=>el.addEventListener('toggle',e=>{const d=e.target;if(!d.open||!d.classList||!d.classList.contains('dq-d'))return;
  const y=d.getBoundingClientRect().top;el.querySelectorAll('details.dq-d[open]').forEach(x=>{if(x!==d)x.open=false});
  const dy=d.getBoundingClientRect().top-y;if(dy)scrollBy({top:dy,behavior:'instant'})},true);
/* Freshness, by the source each dataset is read from. The source is taken from the staging model's name. */
const dqSrcOf=m=>{if(/hos_proposals/.test(m))return'hos';if(/^(fct|stg)_dune/.test(m))return'dune';const p=(m.match(/^stg_(.+?)__/)||[])[1];return({revenue_page:'revenue',intents_explorer:'explorer',oneclick:'explorer',nrr_fund:'bitwise'})[p]||p};
const FR_BY=(()=>{const m=new Map();FR.forEach(r=>{const id=dqSrcOf(r.model);if(!m.has(id))m.set(id,[]);m.get(id).push(r)});
  return [...m].map(([id,rows])=>({id,rows,behind:d3.max(rows,r=>r.days_behind),oldest:d3.min(rows,r=>r.latest_data_day),stale:rows.filter(r=>r.is_stale).length,noLimit:rows.filter(r=>r.max_days_behind==null).length}))
    .sort((a,b)=>b.stale-a.stale||b.behind-a.behind||b.noLimit-a.noLimit||b.rows.length-a.rows.length)})();
const frWorst=g=>g.stale?['risk',`${g.stale} past ${g.stale===1?'its':'their'} limit`]:g.behind>1?['notyet',`Up to ${g.behind} days behind`]:['holds','Current'];
/* The registry's wording for a claim that cannot be tested, with this site's names: market makers, and the data here */
const dqSay=t=>String(t||'').replace(/\bsolvers\b/g,'market makers').replace(/\bsolver\b/g,'market maker').replace(/\b([Tt])he warehouse holds\b/g,'$1he data here holds').replace(/\s*\(registry\/[^)]*\)/g,'').replace(/\b\d{4}-\d{2}-\d{2}\b/g,d=>fmt.date(d));
const dqOpen=()=>`<div class="tw"><table class="t dq-open"><thead><tr><th>Claim</th><th>It would count</th><th>Why the data cannot settle it</th></tr></thead><tbody>${TH.open.map(c=>`<tr><td style="min-width:200px"><b>${dqSay(c.claim)}</b></td><td style="white-space:nowrap">${c.side==='bull'?'For the long case':'Against it'}</td><td style="min-width:260px">${dqCap(dqSay((c.test||'').replace(/^Not (testable|settled):\s*/,'')))}</td></tr>`).join('')}</tbody></table></div>`;
/* How the claims were chosen: dated history, so its figures are fixed. The four rules are listed; the reading gives the rest. */
/* The claims off the scorecard, by why: no public source can test them, or a test ran and its result cannot be told from chance */
const dqOpenKinds=()=>{const no=TH.open.filter(c=>c.status!=='not_settled').length,odd=TH.open.length-no,bits=[];
  if(no)bits.push(`${numWord(no)} ${no===1?'has':'have'} no public source that can test ${no===1?'it':'them'}`);
  if(odd)bits.push(`${numWord(odd)} ${odd===1?'was':'were'} tested and the result cannot be told from chance`);
  return bits.length?dqCap(bits.join(', and '))+'.':''};
const DQ_RULES=[
  ['On the case',"A claim sits on one of the case's links or names a risk to it."],
  ['Scored once','No measurement is scored twice.'],
  ['Able to fail','A claim must be able to hold and able to fail.'],
  ['Complete months','A claim about Intents reads three complete months.']];
const dqMethod=()=>`<div class="tw"><table class="t dq-open"><thead><tr><th>Rule</th><th>What it requires</th></tr></thead><tbody>${DQ_RULES.map(r=>`<tr><td style="white-space:nowrap"><b>${r[0]}</b></td><td style="min-width:260px">${r[1]}</td></tr>`).join('')}</tbody></table></div>`;

/* THE POOL'S HISTORY, READ FROM THE CHAIN. At each month end the intents.near contract's balances of wNEAR, the
   stablecoins and the pool's other main assets, valued at prices from outside NEAR, beside the dashboard's value of the
   same assets. The widest gaps are the warehouse's own checks. With no rows the tab is not shown. */
const PHV=(()=>{const P=LC.more.poolHistory,R=P&&P.rows||[],F=P&&P.facts;if(!R.length||!F)return null;
  const rc=(id,sub)=>LC.recon.find(r=>r.check_id===id&&(!sub||String(r.subject||'').startsWith(sub))),gap=(a,b)=>a!=null&&b?a/b-1:null,sg=v=>v==null?'–':`${v>=0?'+':'−'}${Math.abs(v*100).toFixed(1)}%`;
  const st=rc('intents_pool_dollars_month_ends_chain_vs_dune','month ends since'),stOld=rc('intents_pool_dollars_month_ends_chain_vs_dune','month ends before'),ot=rc('intents_pool_priced_assets_month_ends_chain_vs_dune'),wn=rc('intents_pool_wnear_month_ends_dune_vs_coinbase_range');
  const pair=(a,b)=>a==null?'–':`${fmt.usd(a)}<span class="ph-d"> / ${b==null?'–':fmt.usd(b)}</span>`,cell=(a,b)=>`<td class="num">${pair(a,b)}</td><td class="num ph-g">${sg(gap(a,b))}</td>`;
  return{
    key:`${fmt.pct(F.covered_share,0)} of the pool read from the chain at ${F.month_ends} month ends, from ${fmt.month(F.first_chain_day)}`,
    read:`Each row is a month end at which the intents.near contract's balances were read from the chain: wNEAR, the stablecoins and ${numWord(F.other_assets)} other main assets, together ${fmt.pct(F.covered_share,0)} of the pool on ${dm(F.dashboard_day)}. Each is valued at a price from outside NEAR (a stablecoin at one dollar) beside the dashboard's value of the same assets.${st?` The stablecoins are at most ${(+st.diff_pct).toFixed(1)}% apart${st.status==='agree'?'':', beyond the limit,'} since the dashboard has carried all of them${ot?`, and the other priced assets at most ${(+ot.diff_pct).toFixed(1)}%${ot.status==='agree'?'':', beyond the limit'}`:''}.`:''}${wn&&wn.value_b?` For wNEAR the dashboard's value implies a NEAR price inside that day's trading range at ${fmt.int(wn.value_a)} of ${fmt.int(wn.value_b)} month ends.`:''}${F.unpriced?` ${F.unpriced} ${F.unpriced.includes(',')?'have':'has'} no public price.`:''} The dashboard does not say at what hour it values an asset, so a day's price move sits in each gap.`,
    sql:P.sql,
    rows:()=>({cols:['date_day','near_on_chain','near_chain_usd','near_dashboard_usd','stablecoins_chain_usd','stablecoins_dashboard_usd','others_chain_usd','others_dashboard_usd','other_assets_priced'],rows:R.map(r=>[r.date_day,r.near_on_chain,r.near_chain_usd,r.near_dashboard_usd,r.stablecoins_chain_usd,r.stablecoins_dashboard_usd,r.others_chain_usd,r.others_dashboard_usd,r.other_assets_priced])}),
    view:el=>{el.innerHTML=`<div class="tw"><table class="t ph"><thead><tr><th>Day</th><th class="num">NEAR on chain</th><th class="num">Its value <span class="ph-d">/ dashboard</span></th><th class="num">Gap</th><th class="num">Stablecoins <span class="ph-d">/ dashboard</span></th><th class="num">Gap</th><th class="num">Other priced assets <span class="ph-d">/ dashboard</span></th><th class="num">Gap</th></tr></thead><tbody>${[...R].reverse().map(r=>`<tr><td>${fmt.date(r.date_day)}</td><td class="num">${fmt.compact(r.near_on_chain,2)}</td>${cell(r.near_chain_usd,r.near_dashboard_usd)}${cell(r.stablecoins_chain_usd,r.stablecoins_dashboard_usd)}${cell(r.others_chain_usd,r.others_dashboard_usd)}</tr>`).join('')}</tbody></table></div>`}}})();
/* INTENTS BESIDE THE OTHER CROSS-CHAIN SWAP SERVICES. Two kinds of figure, never added together: the swaps a service
   settled, and the tokens sent through a service to arrive on another chain, which also counts a transfer of the same
   token. Each row is set beside Intents over the scorecard's quarter. With no rows the question is not shown. */
const RV=(()=>{const A=(LC.more.rivals||[]).filter(r=>r.vol_q>0),me=A.find(r=>r.is_near_intents),others=A.filter(r=>!r.is_near_intents);
  if(!me||!others.length)return null;
  const KIND={swap_volume:'Swaps settled',bridge_volume:'Tokens sent across chains'},x=r=>r.vol_q/me.vol_q,list=a=>a.length<2?a.join(''):a.slice(0,-1).join(', ')+' and '+a[a.length-1];
  const top=k=>others.filter(r=>r.figure_kind===k).sort((a,b)=>b.vol_q-a.vol_q)[0],sw=top('swap_volume'),br=top('bridge_volume'),q=qName(QR.now),max=Math.max(...A.map(r=>r.vol_q));
  const rel=v=>v>=1?`${v.toFixed(1)} times Intents' volume`:`${fmt.pct(v,0)} of Intents' volume`,names=k=>list(A.filter(r=>r.figure_kind===k).map(r=>r.service_name)),gaps=others.filter(r=>me.days_q-r.days_q>=7);
  return{
    f:`Over ${q} ${sw?`${sw.service_name}, the largest other swap service, settled ${rel(x(sw))}`:''}${sw&&br?'; ':''}${br?`${br.service_name} moved ${rel(x(br))} across chains, same-token transfers included`:''}`,
    ans:[fmt.usd(me.vol_q,1),`of swaps settled by Intents over ${qShort(QR.now)}${sw?`; ${sw.service_name}, the largest other swap service, settled ${fmt.usd(sw.vol_q,1)}`:''}`],
    read:`Each row is a service that swaps a token on one chain for a token on another, with its volume over ${q} and over the 30 days to ${dm(LC.asOf)}. The figures are of two kinds and are not one measure. ${names('swap_volume')} report the swaps they settled. ${names('bridge_volume')} report the tokens sent through them to arrive on another chain, which also counts a transfer of the same token. Intents' figure is NEAR's own and the others are DefiLlama's.${gaps.length?` DefiLlama reads no volume for ${list(gaps.map(r=>`${r.service_name} on ${me.days_q-r.days_q} days`))} of the quarter and gives no reason.`:''} So the table sets sizes side by side and does not settle who is larger at the same job, which is why the <a href="#untestable">claim about competitors</a> stays untested.`,
    sql:`-- NEAR Intents and the other cross-chain swap services: volume over ${q} and over the 30 days to ${fmt.date(LC.asOf)}.\n-- figure_kind says what a row counts: the swaps a service settled, or the tokens sent through it across chains.\nselect service_name, figure_kind,\n       sum(volume_usd) filter (where date_day >= date '${QR.now.m0}'\n                                 and date_day < date '${QR.now.m1}' + interval 1 month) as volume_quarter_usd,\n       sum(volume_usd) filter (where date_day > date '${LC.asOf}' - interval 30 day\n                                 and date_day <= date '${LC.asOf}') as volume_30d_usd\nfrom gold.fct_swap_services_daily\ngroup by 1, 2\nhaving volume_quarter_usd > 0\norder by 3 desc;`,
    rows:()=>({cols:['service_name','figure_kind','volume_quarter_usd','volume_30d_usd'],rows:A.map(r=>[r.service_name,r.figure_kind,r.vol_q,r.vol_30d])}),
    view:el=>{el.innerHTML=`<div class="tw"><table class="t rv"><thead><tr><th>Service</th><th>What its figure counts</th><th class="num">${qShort(QR.now)}</th><th>Beside Intents</th><th class="num">30 days to ${dm(LC.asOf)}</th></tr></thead><tbody>${A.map(r=>`<tr${r.is_near_intents?' class="on"':''}><td><b>${r.service_name}</b></td><td>${KIND[r.figure_kind]||r.figure_kind}</td><td class="num">${fmt.usd(r.vol_q,1)}</td><td><span class="rv-b"><i class="${r.figure_kind==='swap_volume'?'sw':'br'}" style="width:${(100*r.vol_q/max).toFixed(1)}%"></i></span><span class="rv-x">${r.is_near_intents?'':`${x(r).toFixed(2)}×`}</span></td><td class="num">${fmt.usd(r.vol_30d,1)}</td></tr>`).join('')}</tbody></table></div>`}}})();
/* NEAR'S PUBLIC BIGQUERY DATASET. Three questions read it: which contracts the accounts that sign transactions call,
   and whether accounts come back (Usage), and whether its counts match NearBlocks' (Checks). The exporter runs each
   query and ships its rows with its SQL, so the query under a chart is the one whose rows the chart draws. A part
   whose rows are missing is null, and its question is not shown. */
const BQ=(()=>{const B=LC.more.bigquery||{},HUE='#7f62e0',ord=n=>{const s=['th','st','nd','rd'],v=n%100;return n+(s[(v-20)%10]||s[v]||s[0])};
  const NAME={'game.hot.tg':"HOT's game",'intents.near':'the Intents contract'},nameOf=r=>NAME[r.contract_id]||r.contract_id;
  const short=a=>a.length>24?`${a.slice(0,6)}…${a.slice(-4)}`:a,sub=t=>`<small style="display:block;color:var(--mute);font-size:13px;font-weight:400">${t}</small>`;
  const who=(()=>{const C=B.contracts&&B.contracts.rows||[],Y=B.days&&B.days.cols,lead=C.find(r=>r.rank_by_signers===1);
    if(!lead||!Y||!Y.date_day||!Y.date_day.length)return null;
    const it=C.find(r=>r.contract_id==='intents.near'),day=lead.date_day,n=Y.date_day.length,k=Y.date_day.indexOf(day),all=k<0?Math.round(lead.signers/lead.signer_share):Y.all_signers[k];
    const share=Y.date_day.map((d,i)=>Y.all_signers[i]&&Y.leader_signers[i]!=null?Y.leader_signers[i]/Y.all_signers[i]:null),ok=share.map((v,i)=>i).filter(i=>share[i]!=null);
    const led=Y.leader_rank.filter(v=>v===1).length,low=ok.reduce((a,i)=>share[i]<share[a]?i:a,ok[0]),mid=d3.median(ok,i=>share[i]);
    const at=(a,from,to)=>d3.mean(Y.date_day.map((d,i)=>d>from&&d<=to?a[i]:null).filter(v=>v!=null));
    const last=Y.date_day[n-1],cut=new Date(Date.parse(last+'T00:00:00Z')-30*864e5).toISOString().slice(0,10),first=Y.date_day[0],end0=Y.date_day[Math.min(n,30)-1];
    const I={calls:at(Y.intents_calls,cut,last),calls0:at(Y.intents_calls,'0000',end0),sig:at(Y.intents_signers,cut,last),sig0:at(Y.intents_signers,'0000',end0)};
    const both=n>=60&&I.calls0&&I.sig0,grewAsCalls=both&&I.calls/I.calls0>I.sig/I.sig0;
    const lName=nameOf(lead),Lc=lName.charAt(0).toUpperCase()+lName.slice(1);
    return{
      f:`${fmt.pct(lead.signer_share,1)} of the accounts that signed a function call on ${dm(day)} called ${lName}${it?`; ${fmt.int(it.signers)} called the Intents contract`:''}`,
      ans:[fmt.pct(lead.signer_share,1),`of the accounts that signed a function call on ${dm(day)} called ${lName}`],
      key:{newest:`${Lc} ${fmt.pct(lead.signer_share,1)}${it?`, the Intents contract ${fmt.int(it.signers)} accounts`:''}`,
        days:`${Lc} a median ${fmt.pct(mid,1)} of signers${both?`; Intents ${fmt.compact(I.sig,0)} signers a day, ${fmt.compact(I.sig0,0)} in the first 30 days`:''}`},
      read:{newest:`Each row is a contract and the accounts that signed a call to it on ${dm(day)}, of ${fmt.compact(all)} that signed any; the bars are on a log scale. ${Lc} led on ${led===n?`all ${n} days read`:`${led} of the ${n} days read`}.${it?` The Intents contract is ${ord(it.rank_by_calls)} by calls and ${ord(it.rank_by_signers)} by accounts${it.rank_by_calls<it.rank_by_signers?', so its calls come from few accounts':''}.`:" The Intents contract is not among this day's largest."} An account that calls two contracts counts under both, so the shares do not add up, and a relayer counts once however many users it signs for.`,
        days:`Accounts a day that signed a function call, and those among them that called ${lName} and the Intents contract, on a log scale. ${Lc} took a median ${fmt.pct(mid,1)}, never under ${fmt.pct(share[low],1)}.${both?` Between the first and the newest 30 days read, calls to the Intents contract went from ${fmt.compact(I.calls0)} a day to ${fmt.compact(I.calls)} and its signers from ${fmt.int(I.sig0)} to ${fmt.int(I.sig)}: ${grewAsCalls?'Intents grows in calls, not in accounts on NEAR':'its users sign on other chains, so it adds few accounts on NEAR'}${USE.lead&&!USE.lead.volLeads?`, which is one reason its volume does not <a href="#volume-and-users">lead usage</a>`:''}.`:''}`},
      sql:{newest:B.contracts.sql,days:B.days.sql},
      rows:{newest:()=>({cols:['date_day','contract_id','entity','signers','signer_share','function_calls','rank_by_signers','rank_by_calls'],rows:C.map(r=>[r.date_day,r.contract_id,r.entity,r.signers,r.signer_share,r.function_calls,r.rank_by_signers,r.rank_by_calls])}),
        days:()=>({cols:['date_day','all_signers','leader_signers','leader_rank','intents_signers','intents_calls'],rows:Y.date_day.map((d,i)=>[d,Y.all_signers[i],Y.leader_signers[i],Y.leader_rank[i],Y.intents_signers[i],Y.intents_calls[i]])})},
      view:{newest:el=>{const max=Math.max(10,d3.max(C,r=>r.signers)),w=v=>v>1?100*Math.log10(v)/Math.log10(max):0,narrow=(el.clientWidth||innerWidth)<560;
          /* Narrow, the function calls move under the bar, so the names keep their width */
          el.innerHTML=`<div class="tw"><table class="t rv"><thead><tr><th>Contract</th><th style="white-space:normal">Share of the day's signers <span class="rv-x">(bar: accounts, log scale)</span></th>${narrow?'':'<th class="num">Function calls</th>'}</tr></thead><tbody>${C.map(r=>`<tr${r.contract_id==='intents.near'?' class="on"':''}><td><b title="${r.contract_id}">${short(r.contract_id).replace(/([.-])/g,'$1<wbr>')}</b>${sub(r.entity&&r.entity!=='Unlabelled'?r.entity:'No label')}</td><td style="white-space:nowrap"><span class="rv-b" style="width:min(170px,20vw)"><i class="sw" style="width:${w(r.signers).toFixed(1)}%"></i></span><span class="rv-x">${fmt.pct(r.signer_share,1)}</span>${sub(`${fmt.int(r.signers)} accounts`)}${narrow?sub(`${fmt.int(r.function_calls)} calls, ${ord(r.rank_by_calls)}`):''}</td>${narrow?'':`<td class="num">${fmt.int(r.function_calls)}${sub(`${ord(r.rank_by_calls)} by calls`)}</td>`}</tr>`).join('')}</tbody></table></div>`},
        days:chart(()=>({x:Y.date_day,series:[{name:'Signed any function call',values:Y.all_signers,color:'#8b918f'},{name:`Called ${lName}`,values:Y.leader_signers,color:HUE},{name:'Called the Intents contract',values:Y.intents_signers,color:'#3f6fe8'}],log:true,yFmt:v=>fmt.compact(v,0),tipFmt:fmt.int,height:320}))}};})();
  const back=(()=>{const H=B.cohorts&&B.cohorts.rows||[],F=B.cohorts&&B.cohorts.facts||{},one=H.filter(r=>r.months_later===1);if(!one.length)return null;
    const big=one.reduce((a,b)=>b.accounts>a.accounts?b:a),now=one.reduce((a,b)=>b.first_signed_year>a.first_signed_year?b:a),Ys=[...new Set(H.map(r=>r.first_signed_year))].sort(),Ks=[...new Set(H.map(r=>r.months_later))].sort((a,b)=>a-b);
    const old=F.signed_last_month?F.signed_last_month_older/F.signed_last_month:null,yr=F.last_month?F.last_month.slice(0,4):null,falls=SCR('usage_is_falling').status==='holds';
    const later=k=>k===1?'the next month':`${k} months later`;
    return{
      f:`${fmt.pct(big.retained_share,1)} of the accounts that first signed in ${big.first_signed_year} signed again the next month${big===now?'':`; of those that first signed in ${now.first_signed_year}, ${fmt.pct(now.retained_share,1)} did`}`,
      ans:[fmt.pct(now.retained_share,1),`of the accounts that first signed in ${now.first_signed_year} signed again the next month${big===now?'':`, against ${fmt.pct(big.retained_share,1)} for ${big.first_signed_year}`}`],
      key:`${fmt.pct(now.retained_share,1)} of ${now.first_signed_year}'s accounts signed again the next month`,
      read:`Each row is the year accounts first signed a transaction; each cell is the share that signed again that many months later, blank until its month is complete.${F.accounts_ever?` Of the ${fmt.compact(F.accounts_ever)} accounts that ever signed, ${fmt.compact(big.accounts)} first signed in ${big.first_signed_year}.`:''}${old!=null?` Of the ${fmt.compact(F.signed_last_month)} that signed in ${monthName(F.last_month)}, ${fmt.pct(old,0)} first signed before ${yr}${F.skipped_month?`; ${monthName(F.skipped_month)} is left out, because ${fmt.compact(F.skipped_deleted)} of its ${fmt.compact(F.skipped_signed)} signers signed their own deletion`:''}.`:''}${now.retained_share<big.retained_share?` This year's new accounts rarely return${falls?', so they do little against the fall in signers on the <a href="#overview">scorecard</a>':''}.`:''} A batch of accounts made for one use pulls a year's share down.`,
      sql:B.cohorts.sql,
      rows:()=>({cols:['first_signed_year','months_later','cohort_months','accounts','signed_again','retained_share'],rows:H.map(r=>[r.first_signed_year,r.months_later,r.cohort_months,r.accounts,r.signed_again,r.retained_share])}),
      view:el=>{const max=d3.max(H,r=>r.retained_share)||1,a=v=>.1+.85*Math.sqrt(v/max),wide=el.clientWidth>=560;
        return VZ.echart(el,()=>(el.clientWidth<560?36:44)*Ys.length+34,t=>({...LCC.baseOption(t),grid:{left:4,right:6,top:28,bottom:4,containLabel:true},
          tooltip:{...LCC.tooltipBase(t),formatter:p=>{const r=H[p.dataIndex];return `<div class="lcc-tip-head">First signed in ${r.first_signed_year}</div><div class="lcc-tip-row"><span>Signed again ${later(r.months_later)}</span><b>${fmt.pct(r.retained_share,1)}</b></div><div class="lcc-tip-row"><span>Of the accounts</span><b>${fmt.compact(r.accounts,1)}</b></div>`}},
          xAxis:{type:'category',position:'top',data:Ks.map(k=>wide?(k===1?'Next month':`${k} months on`):`+${k} mo`),axisLine:{show:false},axisTick:{show:false},axisLabel:{...LCC.axisText(t),interval:0}},
          yAxis:{type:'category',inverse:true,data:Ys.map(String),axisLine:{show:false},axisTick:{show:false},axisLabel:{...LCC.axisText(t)}},
          aria:{enabled:true,label:{description:`Heatmap of the share of accounts that signed again, by the year they first signed (${Ys[0]} to ${Ys[Ys.length-1]}) and months later (${Ks.join(', ')}). ${big.first_signed_year}: ${fmt.pct(big.retained_share,1)} the next month; ${now.first_signed_year}: ${fmt.pct(now.retained_share,1)}.`}},
          series:[{type:'heatmap',data:H.map(r=>({value:[Ks.indexOf(r.months_later),Ys.indexOf(r.first_signed_year),r.retained_share],itemStyle:{color:LCC.rgba(HUE,a(r.retained_share))},label:{color:a(r.retained_share)>.8?'#fff':t.strong}})),
            label:{show:true,formatter:p=>fmt.pct(p.value[2],1),fontSize:wide?13:12,fontFamily:t.font,fontWeight:600},itemStyle:{borderColor:t.surface,borderWidth:3,borderRadius:6},emphasis:{disabled:true}}]}))}};})();
  const check=(()=>{const K=LC.recon.filter(r=>/bigquery/.test(r.check_id));if(!K.length)return null;
    const agree=K.filter(r=>r.status==='agree').length,D=K.filter(r=>r.status==='differs'),by=id=>K.find(r=>r.check_id===id);
    const sig=by('chain_signers_days_equal_bigquery_vs_nearblocks'),tx=by('chain_txns_days_equal_bigquery_vs_nearblocks');
    const days=r=>r.value_a===r.value_b?`all ${fmt.int(r.value_b)} days both hold`:`${fmt.int(r.value_a)} of ${fmt.int(r.value_b)} days`;
    const kind=r=>r.gap_kind&&DQ_KINDS[r.gap_kind]?r.gap_kind:'noted';
    return{
      f:`${agree} of the ${K.length} comparisons with a second count of the chain agree${sig?`; distinct signers equal NearBlocks' on ${days(sig)}`:''}`,
      ans:[`${agree} of ${K.length}`,'comparisons with a second count of the chain agree'],
      read:`Each row sets a figure counted in NEAR's public BigQuery dataset beside the same figure from NearBlocks, an archival node or the lockup contracts.${sig&&tx?` Distinct signers are equal on ${days(sig)} and transactions on ${days(tx)}, so the two count the same chain.`:''}${D.length?` The ${D.length===1?'one that differs comes':`${numWord(D.length)} that differ come`} first, each with its reason.`:''} The transaction and signer counts on this site are NearBlocks', and this is the check on them; when NearBlocks stops serving its signer count on 22 November, BigQuery's carries it.`,
      sql:`-- Every comparison of a figure counted in NEAR's public BigQuery dataset with the same figure from another source,\n-- the ones that differ first\nselect check_id, metric, source_a, value_a, source_b, value_b, diff_pct, tolerance_pct, independence, status, gap_kind\nfrom gold.dq_reconciliation\nwhere check_id like '%bigquery%'\norder by case status when 'differs' then 0 else 1 end, diff_pct desc, check_id;`,
      rows:()=>({cols:['check_id','metric','source_a','value_a','source_b','value_b','diff_pct','tolerance_pct','independence','status','gap_kind'],rows:K.map(r=>[r.check_id,r.metric,r.source_a,r.value_a,r.source_b,r.value_b,r.diff_pct,r.tolerance_pct,r.independence,r.status,r.gap_kind||null])}),
      view:el=>{const narrow=(el.clientWidth||innerWidth)<560,src=s=>String(s||'').replace(/\b[Tt]his warehouse\b/,'this site');
        /* Narrow, the result moves under the comparison's name, so the table keeps two columns */
        const stamp=r=>r.status==='differs'?`<span class="stamp ${DQ_KINDS[kind(r)].c}">${DQ_KINDS[kind(r)].t}</span>`:'<span class="stamp holds">Within its limit</span>';
        el.innerHTML=`<div class="tw"><table class="t"><thead><tr><th>What is compared</th><th class="num">Apart</th>${narrow?'':'<th>Result</th>'}</tr></thead><tbody>${K.map(r=>`<tr><td style="min-width:${narrow?0:220}px;white-space:normal;line-height:1.45"><b style="font-weight:500">${r.metric}</b>${narrow?`<div style="margin:3px 0 1px">${stamp(r)}</div>`:''}${sub(`${src(r.source_a)}: ${dqVal(r.value_a)}`)}${sub(`${src(r.source_b)}: ${dqVal(r.value_b)}`)}${r.status==='differs'&&r.explanation?sub(dqGist(r.explanation)):''}</td><td class="num" style="vertical-align:top">${dqPct(r.diff_pct)}${sub(`limit ${+r.tolerance_pct}%`)}</td>${narrow?'':`<td style="vertical-align:top">${stamp(r)}</td>`}</tr>`).join('')}</tbody></table></div>`}};})();
  /* INTENTS' SHARE OF THE CHAIN'S TRANSACTIONS, the claim intents_share_of_transactions_is_rising. The line is the
     share of the transactions of the seven days to each day that were sent to the Intents contract; the two quarters
     are the ones the scorecard's test reads. `check` sets the chain's count beside the volume NEAR reports, for the
     note under the growth claim on the front page. */
  const traffic=(()=>{const T=B.traffic,Y=T&&T.cols,F=T&&T.facts;if(!Y||!Y.date_day||Y.date_day.length<8||!F||F.share_now==null||F.share_before==null)return null;
    const sum7=(a,i)=>d3.sum(a.slice(i-6,i+1)),roll=Y.date_day.map((d,i)=>i<6?null:sum7(Y.intents_txns,i)/sum7(Y.all_txns,i)).slice(6),days=Y.date_day.slice(6);
    const mAt=k=>{const t=new Date(F.end_day+'T00:00:00Z');return new Date(Date.UTC(t.getUTCFullYear(),t.getUTCMonth()+k,1)).toISOString().slice(0,10)},span=k=>`${monthName(mAt(k-2))} to ${monthName(mAt(k))}`;
    const up=F.share_now>=F.share_before,since=F.days_since>=7&&F.share_since!=null,word=v=>v<0?'fell':'rose';
    /* The days since the last complete month: when the contract's transactions rose far more than the volume NEAR reports, the share says more about how swaps settle than about trade */
    const apart=since&&F.txns_since_change!=null&&F.volume_since_change!=null&&F.txns_since_change-F.volume_since_change>=0.2;
    return{roll,
      two:F.sent_30d!=null&&F.touch_30d!=null?`A transaction is sent to one account and can touch others as it runs. Over the last 30 days ${fmt.pct(F.sent_30d,1)} of NEAR's transactions were sent to the Intents contract and ${fmt.pct(F.touch_30d,1)} touched it.`:'',
      f:`${fmt.pct(F.share_now,1)} of NEAR's transactions went to the Intents contract over ${span(0)}, against ${fmt.pct(F.share_before,1)} over the three months before`,
      ans:[fmt.pct(F.share_now,1),`of NEAR's transactions went to the Intents contract over ${span(0)}, ${fmt.pct(F.share_before,1)} over the three months before`],
      key:`${fmt.pct(F.share_now,1)} over ${span(0)}, ${fmt.pct(F.share_before,1)} over the three months before`,
      read:`The line is the share of each day's transactions sent to the Intents contract, as a mean of the seven days to that day. It was ${fmt.pct(F.share_before,1)} over ${span(-3)} and ${fmt.pct(F.share_now,1)} over ${span(0)}${since?`, and ${fmt.pct(F.share_since,1)} over the ${F.days_since} days since${F.days_first_since===F.days_since?', on each of which the contract received more transactions than any other account':''}`:''}.${apart?` Over those days its transactions ran ${fmt.pct(Math.abs(F.txns_since_change),0)} ${F.txns_since_change<0?'below':'above'} ${monthName(mAt(0))}'s on ${fmt.pct(Math.abs(F.volume_since_change),0)} ${F.volume_since_change<0?'less':'more'} volume, so they show more transactions for each dollar swapped, not more trade.`:''} ${up?'More':'Less'} of the chain's work is now the product the case rests on, which the <a href="#overview">scorecard</a> counts ${up?'for':'against'} it. Relayers and market makers send these transactions, so they measure activity and not users.`,
      check:F.txns_change!=null&&F.volume_change!=null?`On the chain, transactions sent to the Intents contract ${word(F.txns_change)} ${fmt.pct(Math.abs(F.txns_change),1)} over the same months, and the volume NEAR reports ${word(F.volume_change)} ${fmt.pct(Math.abs(F.volume_change),1)}.`:'',
      sql:T.sql,
      rows:()=>({cols:['date_day','all_txns','intents_txns','share','rank_by_txns'],rows:Y.date_day.map((d,i)=>[d,Y.all_txns[i],Y.intents_txns[i],Y.share[i],Y.rank_by_txns[i]])}),
      view:chart(()=>({x:days,series:[{name:'Sent to the Intents contract, share of the seven days to each day',values:roll,color:'#3f6fe8'}],yFmt:v=>fmt.pct(v,0),tipFmt:v=>fmt.pct(v,1),height:320}))}})();
  /* What the count of signers is made of, for the note under the usage claim on the front page */
  const game=B.game&&B.game.share!=null?{...B.game,name:NAME[B.game.contract_id]||B.game.contract_id}:null;
  /* HAS THE CHAIN EVER STOPPED, for the Security page: blocks made on every day since launch. A slow day is read
     against the median of the 30 days before it. It is a record and not a scorecard claim, because a test that has
     never failed in the data tells the count nothing. */
  const blocks=(()=>{const K=B.blocks,Y=K&&K.cols,F=K&&K.facts,S=F&&F.slow||[];if(!Y||!Y.date_day||!F||!F.days||!S.length)return null;
    const all=F.days_with_blocks===F.days,low=S[0],p0=v=>fmt.pct(v,0),ks=Object.keys(Y);
    const faster=F.seconds_now&&F.seconds_two_years_ago&&F.step_month&&F.seconds_now<0.8*F.seconds_two_years_ago;
    const slowest=S.map((r,i)=>`${fmt.date(r.date_day)} at ${p0(r.share_of_usual)}${i?'':' of the median of the 30 days before'}`),list=a=>a.length<2?a.join(''):`${a.slice(0,-1).join(', ')} and ${a[a.length-1]}`;
    return{
      f:`NEAR has made blocks on ${all?`every one of its ${fmt.int(F.days)} days`:`${fmt.int(F.days_with_blocks)} of its ${fmt.int(F.days)} days`}; the slowest, ${fmt.date(low.date_day)}, made ${p0(low.share_of_usual)} of the usual`,
      ans:[`${fmt.int(F.days_with_blocks)} of ${fmt.int(F.days)}`,`days since launch with blocks; the slowest made ${p0(low.share_of_usual)} of the usual`],
      read:`Blocks made each day since ${fmt.date(F.first_day)}; the marks are the slowest days. ${all?'No day is without blocks':`${fmt.int(F.days-F.days_with_blocks)} days are without blocks`}. The slowest ${S.length>1?'were':'was'} ${list(slowest)}${F.year_low_share!=null?`; over the last 12 months the lowest was ${p0(F.year_low_share)}, on ${dm(F.year_low_day)}`:''}.${faster?` The step in ${fmt.month(F.step_month)} is blocks coming faster: one every ${F.seconds_now.toFixed(2)} seconds now, against ${F.seconds_two_years_ago.toFixed(2)} two years earlier.`:''} ${all?'So the chain has not lost a day, though a':'A'} stop of some hours shows here only as a slow day.`,
      sql:K.sql,
      rows:()=>({cols:ks,rows:Y.date_day.map((d,i)=>ks.map(k=>Y[k][i]))}),
      view:chart(()=>({type:'line',x:Y.date_day,series:[{name:'Blocks a day',values:Y.blocks,color:'#5f7a8a'}],marks:S.map(r=>({d:r.date_day,label:p0(r.share_of_usual)})).sort((a,b)=>a.d<b.d?-1:1),yFmt:v=>fmt.compact(v,0),tipFmt:fmt.int,height:320,zoom:true}))}})();
  const table=Y=>()=>{const ks=Object.keys(Y);return{cols:ks,rows:Y[ks[0]].map((d,i)=>ks.map(k=>Y[k][i]))}},daily='the week and month views average them';
  /* HOW MANY CONTRACTS ARE IN USE, for the Developers page: the contracts that received a function call each day */
  const inUse=(()=>{const K=B.inUse,Y=K&&K.cols,F=K&&K.facts;if(!Y||!F||F.days_now!==30||F.days_first!==30)return null;
    const up=F.called_now>F.called_first,lowLast=F.low_month&&F.low_called<Math.min(F.called_now,F.called_first);
    return{
      f:`${fmt.int(F.called_now)} contracts a day received a call over the last 30 days, against ${fmt.int(F.called_first)} in the 30 days from ${dm(F.first_day)}`,
      ans:[fmt.int(F.called_now),'contracts a day received a call over the last 30 days'],
      read:`Contracts that received a function call each day; ${daily}. ${fmt.int(F.called_now)} a day were called over the last 30 days, against ${fmt.int(F.called_first)} in the 30 days from ${dm(F.first_day)}${lowLast?` and ${fmt.int(F.low_called)} in ${monthName(F.low_month)}, the lowest month`:''}. ${up?'More':'Less'} code is being called than in the spring${game&&game.share>=0.5?`, though ${game.name} still takes most of the accounts that sign (see <a href="#who-signs">Usage</a>)`:''}. A contract counts on a day when one account or one other contract called it once.`,
      sql:K.sql,rows:table(Y),
      view:chart(()=>({type:'line',x:Y.date_day,series:[{name:'Contracts called',values:Y.contracts_called,color:'#c9932a'}],yFmt:v=>fmt.compact(v,0),tipFmt:fmt.int,height:300}))}})();
  /* WHO RECEIVES THE TRANSACTIONS, COUNTED EXACTLY, for the Usage page: each day's 25 largest receivers, by group */
  const receivers=(()=>{const K=B.receivers,R=K&&K.rows||[],F=K&&K.facts;if(!R.length||!F||!F.covered)return null;
    const named=R.filter(r=>r.receiver_group!=='No label'),top=named.slice(0,3),shown=R.filter(r=>r.share>=0.002),rest=1-F.covered,p1=v=>fmt.pct(v,1);
    const label=r=>r.receiver_group==='No label'?'Accounts with no label':r.receiver_group,list=a=>a.length<2?a.join(''):`${a.slice(0,-1).join(', ')} and ${a[a.length-1]}`;
    return{
      key:top.map(r=>`${r.receiver_group} ${p1(r.share)}`).join(', '),
      read:`Each bar is a group's share of the last 30 days' transactions, counted from those sent to its accounts among each day's 25 largest receivers, which took ${fmt.pct(F.covered,0)} of all transactions. ${list(top.map((r,i)=>`${r.receiver_group}${i?'':' received'} ${p1(r.share)}`))}. Each transaction counts once and none is sampled, so these can be ranked. A transaction that a relayer sends to a user's own account falls under smaller receivers, so the two consumer apps read lower here than in the sample.`,
      sql:K.sql,
      rows:()=>({cols:['receiver_group','accounts','txns','share'],rows:R.map(r=>[r.receiver_group,r.accounts,r.txns,r.share])}),
      view:el=>{hbars(el,[...shown.map(r=>({label:label(r),value:r.share})),{label:'All smaller receivers',value:rest}],{fmtV:p1,color:HUE,labelWidth:190,emphasis:'NEAR Intents'});el.classList.add('rk-stack')}}})();
  /* IS NEAR ADDING ACCOUNTS, for the Usage page: the accounts that signed their first transaction, by month */
  const first=(()=>{const K=B.firstSigners,Y=K&&K.cols,F=K&&K.facts;if(!Y||!F||!F.last_month||F.last_signers==null)return null;
    const O=F.open,n=Y.month.length,c=v=>fmt.compact(v,1);
    return{
      key:`${c(F.last_signers)} in ${monthName(F.last_month)}${F.year_ago_signers!=null?`, ${c(F.year_ago_signers)} a year earlier`:''}`,
      read:`Accounts that signed their first transaction, by month${O?`; the lighter bar is ${monthName(O.month)} so far, to ${dm(O.read_through)}`:''}. ${c(F.last_signers)} did in ${monthName(F.last_month)}${F.year_ago_signers!=null?`, against ${c(F.year_ago_signers)} a year earlier`:''}${F.low_month&&F.low_month!==F.last_month?`, and the lowest of the last 12 months was ${c(F.low_signers)} in ${monthName(F.low_month)}`:''}.${O&&O.first_time_signers>F.last_signers?` ${monthName(O.month)}'s first ${O.days_read} days already hold ${c(O.first_time_signers)}.`:''} ${game&&game.share>=0.5?`Most accounts that sign call ${game.name}, so a month's first-time signers follow that game.`:'A first signature is a new account, not a new person.'}`,
      sql:K.sql,rows:table(Y),
      view:chart(()=>({type:'bar',x:Y.month,open:!!O,through:O?O.read_through:null,series:[{name:'Accounts signing for the first time',values:Y.first_time_signers,color:HUE,open:!!O}],yFmt:v=>fmt.compact(v,0),tipFmt:fmt.int,tipDate:fmt.month,height:300}))}})();
  /* WHO MOVES THE STABLECOINS ON NEAR, for the Capital page: the accounts that signed a transaction sent to Tether's
     and Circle's token contracts, the newest 30 days against the same 30 days a year earlier */
  const stable=(()=>{const K=B.stableSenders,Y=K&&K.cols,F=K&&K.facts;if(!Y||!F||F.tether_now==null||F.circle_now==null)return null;
    const fewerMore=F.circle_now<F.circle_ago&&F.circle_txns_now>F.circle_txns_ago;
    return{
      key:`${fmt.int(F.tether_now)} accounts a day send to Tether's contract, ${fmt.int(F.tether_ago)} a year earlier`,
      read:`Accounts a day that signed a transaction sent to Tether's and Circle's token contracts on NEAR; ${daily}. Over the last 30 days ${fmt.int(F.tether_now)} a day sent to Tether's and ${fmt.int(F.circle_now)} to Circle's, against ${fmt.int(F.tether_ago)} and ${fmt.int(F.circle_ago)} a year earlier. Circle's contract received ${fmt.compact(F.circle_txns_now)} transactions a day against ${fmt.compact(F.circle_txns_ago)}${fewerMore?', so fewer accounts send more of them, which is what automated senders look like':''}. A stablecoin moved inside an exchange or a bridge call is not counted here.`,
      sql:K.sql,rows:table(Y),
      view:chart(()=>({type:'line',x:Y.date_day,series:[{name:"Accounts sending to Tether's contract",values:Y.tether_accounts,color:'#00a874'},{name:"Accounts sending to Circle's contract",values:Y.circle_accounts,color:'#3f6fe8'}],yFmt:v=>fmt.compact(v,0),tipFmt:fmt.int,height:300}))}})();
  /* HOW MUCH RHEA'S EXCHANGE IS USED, for the Capital page: the accounts a day that signed a call to its contract */
  const rhea=(()=>{const K=B.rheaUse,Y=K&&K.cols,F=K&&K.facts;if(!Y||!F||F.accounts_now==null||F.accounts_first==null)return null;
    const up=F.accounts_now>F.accounts_first,peaked=F.peak_month&&F.peak_accounts>1.2*Math.max(F.accounts_now,F.accounts_first),gone=peaked?(F.peak_accounts-F.accounts_now)/(F.peak_accounts-F.accounts_first):null;
    return{
      key:`${fmt.int(F.accounts_now)} accounts a day${peaked?`, ${fmt.int(F.peak_accounts)} in ${monthName(F.peak_month)}`:''}`,
      read:`Accounts a day that signed a call to Rhea's exchange contract; ${daily}. ${fmt.int(F.accounts_now)} a day did over the last 30 days, against ${fmt.int(F.accounts_first)} in the 30 days from ${dm(F.first_day)}${peaked?`; ${monthName(F.peak_month)}, the highest month, had ${fmt.int(F.peak_accounts)}`:''}. ${up?'More':'Fewer'} accounts use the exchange than in the spring${peaked&&gone>0.5?`, but most of ${monthName(F.peak_month)}'s rise has gone`:''}. An account here can be a bot, and one account can sign for many users.`,
      sql:K.sql,rows:table(Y),
      view:chart(()=>({type:'line',x:Y.date_day,series:[{name:"Accounts using Rhea's exchange",values:Y.accounts,color:'#3f6fe8'}],yFmt:v=>fmt.compact(v,0),tipFmt:fmt.int,height:300}))}})();
  /* WHO SENDS THE INTENTS CONTRACT ITS TRANSACTIONS, for the Usage page: the contract's own account, the largest other
     sender of the last 30 days, and everyone else, as shares of the transactions the contract received each day */
  const senders=(()=>{const K=B.senders,Y=K&&K.cols,F=K&&K.facts;if(!Y||!F||F.own_30d==null||F.second_30d==null)return null;
    const rest=Y.date_day.map((d,i)=>Math.max(0,1-Y.own_account_share[i]-Y.second_sender_share[i])),p1=v=>fmt.pct(v,1);
    const whose=F.second_entity&&F.second_entity!=='Unlabelled'?`, by its name ${F.second_entity}'s,`:'',two=F.own_30d+F.second_30d;
    return{
      key:`The contract's own account ${fmt.pct(F.own_30d,0)}, ${F.second_id} ${fmt.pct(F.second_30d,0)}`,
      read:`Each line is a sender's share of the transactions the Intents contract received that day; ${daily}. Over the last 30 days the contract's own account signed ${p1(F.own_30d)} of them and ${F.second_id}${whose} ${p1(F.second_30d)}${F.second_first_day?`, having first passed 1% on ${fmt.date(F.second_first_day)}`:''}; about ${fmt.int(F.signers_30d)} accounts a day sent the rest. ${two>=0.9?'Two accounts relay almost all of them':'They are relayed'}, so the chain does not show who fills the swaps, and the claim that a few market makers fill most volume stays among those the data <a href="#untestable">cannot settle</a>.`,
      sql:K.sql,rows:table(Y),
      view:chart(()=>({type:'line',x:Y.date_day,series:[{name:"The contract's own account",values:Y.own_account_share,color:'#3f6fe8'},{name:F.second_id,values:Y.second_sender_share,color:'#d97f2e'},{name:'All other senders',values:rest,color:'#8b918f'}],yFmt:v=>fmt.pct(v,0),tipFmt:v=>fmt.pct(v,1),height:300}))}})();
  /* TRANSACTIONS BY WHO SIGNED THEM, for the Usage page. By signer the two batch streams are three accounts, so
     they can be read back to the first day BigQuery was read */
  const split=(()=>{const K=B.split,Y=K&&K.cols,F=K&&K.facts;if(!Y||!F||F.first_quarter_share==null||F.outside_now==null)return null;
    const qn=d=>`the ${['first','second','third','fourth'][Math.round((+d.slice(5,7)-1)/3)]} quarter of ${d.slice(0,4)}`,p0=v=>fmt.pct(v,0),c=v=>fmt.compact(v,v>=1e6?2:1);
    return{
      key:`The two batch streams signed ${p0(F.last_quarter_share)} of transactions in ${qn(F.last_quarter)}`,
      read:`Transactions a day since ${fmt.date(F.first_day)}, split by who signed them; ${daily}. The two batch streams signed ${p0(F.first_quarter_share)} of all transactions in ${qn(F.first_quarter)} and ${p0(F.last_quarter_share)} in ${qn(F.last_quarter)}. Without them NEAR ran ${c(F.outside_first)} transactions a day in the 30 days from ${fmt.date(F.first_day)} and runs ${c(F.outside_now)} now.${F.days_both?` Counted this way the streams are within ${fmt.pct(Math.max(Math.abs(F.apart),0.0001),2)} of NearBlocks' count over the ${fmt.int(F.days_both)} days both hold.`:''} An account outside a day's 25 largest signers is counted under all other signers.`,
      sql:K.sql,rows:table(Y),
      view:chart(()=>({type:'stack',x:Y.date_day,series:[{name:'The two batch streams',values:Y.batch_stream_txns,color:'#8b918f'},{name:"Sweat's relayer",values:Y.sweat_relayer_txns,color:'#d97f2e'},{name:'All other signers',values:Y.other_txns,color:HUE}],yFmt:v=>fmt.compact(v,0),tipFmt:fmt.int,height:320}))}})();
  /* WHO CALLS THE CHAIN SIGNATURES CONTRACT, for the Usage page: the last 30 days' calls by who made them, with the
     contract's own calls and its signing nodes' calls named apart from the accounts that ask for a signature */
  const sig=(()=>{const K=B.sigCallers,R=K&&K.rows||[],F=K&&K.facts;if(!R.length||!F)return null;
    const asks=R.filter(r=>r.kind==='asks'&&r.caller_group!=='Other callers'),own=R.find(r=>r.kind==='itself'),nodes=R.find(r=>r.kind==='nodes'),askAll=d3.sum(R.filter(r=>r.kind==='asks'),r=>r.share),p1=v=>fmt.pct(v,1);
    if(!asks.length)return null;
    const top=asks[0],second=asks[1],answering=[own?`the contract's own calls (${p1(own.share)})`:'',nodes?`its ${fmt.int(nodes.accounts)} signing nodes' (${p1(nodes.share)})`:''].filter(Boolean);
    return{
      key:asks.slice(0,2).map(r=>`${r.caller_group} ${p1(r.share)}`).join(', '),
      read:`Each bar is a caller's share of the function calls the contract received over the last 30 days, for each day's 25 largest callers. ${top.caller_group} made ${p1(top.share)} of them${second?` and ${second.caller_group} ${p1(second.share)}`:''}.${answering.length?` ${answering.join(' and ').replace(/^t/,'T')} are the work of answering, so ${top.caller_group} makes ${fmt.pct(top.share/askAll,0)} of the calls that ask.`:''} One request can take several calls, so these are shares of calls, not of signatures.`,
      sql:K.sql,
      rows:()=>({cols:['caller_group','kind','accounts','calls','share'],rows:R.map(r=>[r.caller_group,r.kind,r.accounts,r.calls,r.share])}),
      view:el=>{hbars(el,R.map(r=>({label:r.caller_group,value:r.share})),{fmtV:p1,color:'#3f6fe8',labelWidth:190});el.classList.add('rk-stack')}}})();
  /* WHO OWNS THE STAKE, for the Security page: the share of the listed staked NEAR owned by the largest account, the
     ten largest and the hundred largest, from the day the dataset's list holds most of the stake. The pools' ten
     largest are set beside it: a pool is who runs the stake, an owner is who put it there. */
  const owners=(()=>{const K=B.stakeOwners,Y=K&&K.cols,F=K&&K.facts;if(!Y||!F||F.t10_now==null||F.t100_now==null)return null;
    const p1=v=>fmt.pct(v,1),up=F.t10_now>F.t10_first,pool=F.pool_top_10,gap=pool!=null?F.t10_now-pool:null;
    const beside=pool==null?'':` It is ${Math.abs(gap)<0.05?'about as concentrated as':gap>0?'more concentrated than':'less concentrated than'} the pools, where the ten largest hold ${p1(pool)}.`;
    return{
      f:`The ten largest owners hold ${p1(F.t10_now)} of the staked NEAR on the list, which covers ${fmt.pct(F.listed_now,0)} of all stake; the hundred largest hold ${p1(F.t100_now)}`,
      ans:[p1(F.t10_now),'of listed staked NEAR is owned by the ten accounts with the most, over the last 30 days'],
      read:`Each line is the share of the listed staked NEAR owned by the accounts with the most: the largest, the ten largest and the hundred largest; ${daily}. Over the last 30 days the ten largest owned ${p1(F.t10_now)}, against ${p1(F.t10_first)} in the 30 days from ${fmt.date(F.first_day)}, and the largest alone ${p1(F.big_now)}, against ${p1(F.big_first)}. Ownership has ${up?'concentrated':'spread'} since then.${beside} An owner can be a liquid staking contract or an exchange holding many people's NEAR, and about ${fmt.int(F.holders_now)} accounts own all the stake listed.`,
      sql:K.sql,rows:table(Y),
      view:chart(()=>({type:'line',x:Y.date_day,series:[{name:'The hundred largest owners',values:Y.top_100_share,color:'#8b918f'},{name:'The ten largest',values:Y.top_10_share,color:'#5f7a8a'},{name:'The largest',values:Y.largest_share,color:'#d97f2e'}],yFmt:v=>fmt.pct(v,0),tipFmt:v=>fmt.pct(v,1),height:320}))}})();
  return{who,back,check,traffic,game,blocks,inUse,receivers,first,stable,rhea,senders,split,sig,owners};
})();
/* ============================================================================================
   HOW THE COUNT HAS MOVED. The scorecard on every day, from gold.fct_thesis_scorecard_daily (TH.history): each
   tested claim measured as the scorecard measures it, with the data cut at that day. Two places draw it. The base
   of "The case so far" closes the card as the rail opens it: three counts in the card's own marks (the best
   stretch, the worst one after it, the newest day) beside the chart, which names the same stretches. The question
   "How steady is the count?" on the Checks page draws the same chart with a range switch, the latest changes, and
   each test day by day. Every word and number is worked out from the data, so both follow the claims as they change.
   Wherever a claim is named, a risk is set off by "Risk:" as in the ledger, so it never reads as an assertion.
   A file written before the history existed has none, and then neither is drawn.
   ============================================================================================ */
const CZH=(()=>{
  const H=TH.history;if(!H||!H.n)return null;
  const DAY=864e5,T0=Date.parse(H.start+'T00:00:00Z'),N=H.n,ids=TH.scorecard.map(c=>c.claim_id).filter(k=>H.claims[k]),TOTAL=ids.length;
  const dayAt=i=>new Date(T0+i*DAY).toISOString().slice(0,10);
  /* One letter a day for each claim (f for the case, a against it, a full stop while it cannot be tested yet), and
     its values, which arrive as runs and are laid out by day here */
  const S={},VAL={};ids.forEach(k=>{S[k]=H.claims[k].s;const v=VAL[k]=new Array(N),r=H.claims[k].v;r.forEach(([i,x],n)=>{const to=n+1<r.length?r[n+1][0]:N;for(let j=i;j<to;j++)v[j]=x})});
  const F=new Array(N).fill(0),A=new Array(N).fill(0),U=new Array(N).fill(0);
  ids.forEach(k=>{const s=S[k];for(let i=0;i<N;i++){const c=s[i];if(c==='f')F[i]++;else if(c==='a')A[i]++;else U[i]++}});
  /* Every change of side, and the first day each test could run */
  const TURNS=[];ids.forEach(k=>{const s=S[k];for(let i=1;i<N;i++)if(s[i]!==s[i-1]&&s[i]!=='.')TURNS.push({i,k,from:s[i-1],to:s[i]})});
  TURNS.sort((a,b)=>a.i-b.i||ids.indexOf(a.k)-ids.indexOf(b.k));
  const claimOf=k=>TH.scorecard.find(c=>c.claim_id===k);
  const val=(c,v)=>v==null?'–':scNum(v,c.unit);
  const dOf=(d,o)=>new Date(d+'T00:00:00Z').toLocaleDateString('en-GB',{timeZone:'UTC',...o});
  const dY=d=>dOf(d,{day:'numeric',month:'short',year:'numeric'}),dM=d=>dOf(d,{day:'numeric',month:'short'});
  const word=n=>['no','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve','thirteen','fourteen','fifteen','sixteen','seventeen','eighteen','nineteen','twenty'][n]||String(n);
  const RANGES=[{k:'all',t:`Since ${dOf(H.start,{month:'short',year:'numeric'})}`,from:()=>0},{k:'12m',t:'12 months',from:()=>Math.max(0,N-1-365)},{k:'90d',t:'90 days',from:()=>Math.max(0,N-1-90)}];
  /* The home band reads the last 12 months, from the first day on which at most three tests could not run yet */
  const W12=(()=>{let i=Math.max(0,N-1-365);while(i<N-1&&U[i]>3)i++;return i})();
  let range='12m';const redraws=new Set();
  const start=()=>RANGES.find(r=>r.k===range).from();

  /* Runs of days with the same count. A stretch is a run that lasted a week or more, so a count that held for a day
     or two is never named as the best or the worst. The newest run is "now", not a stretch. */
  const STRETCH=7;
  const stretches=(i0,i1)=>{const runs=[];let a=i0;for(let i=i0+1;i<=i1+1;i++)if(i>i1||F[i]!==F[a]||A[i]!==A[a]){runs.push({a,b:i-1,n:i-a});a=i}
    return runs.filter(r=>r.n>=STRETCH&&U[r.a]<=3&&r.b<i1)};
  const net=i=>F[i]-A[i];
  /* A stretch's days in words, to the day: "12 to 30 Jul 2026", "31 Jan to 29 Apr 2026" */
  const period=(x,y)=>{const a=dayAt(x),b=dayAt(y);if(a===b)return dY(a);if(a.slice(0,7)===b.slice(0,7))return `${+a.slice(8)} to ${dY(b)}`;
    return a.slice(0,4)===b.slice(0,4)?`${dM(a)} to ${dY(b)}`:`${dY(a)} to ${dY(b)}`};
  /* A stretch of days in up to three counts, in the order they happened: the best stretch, the worst one after it,
     and the newest day. A best that does not beat the newest day is left out, and the worst is then looked for over
     the whole stretch. Each count but the newest also marks its days on the chart. */
  const story=(i0,i1)=>{const ok=stretches(i0,i1),rows=[],marks=[];
    if(ok.length){
      const top=Math.max(...ok.map(r=>net(r.a))),best=ok.filter(r=>net(r.a)===top),showBest=top>net(i1);
      const pool=showBest?ok.filter(r=>r.a>lastOf(best).b):ok;let worst=null;
      if(pool.length){const low=Math.min(...pool.map(r=>net(r.a)));if(low<net(i1))worst=pool.filter(r=>net(r.a)===low)}
      if(showBest){const a=best[0].a,b=lastOf(best).b;rows.push({k:'best',label:'Best stretch',i:a,when:period(a,b)});marks.push({k:'best',a,b,label:'Best'})}
      if(worst){const a=worst[0].a,b=lastOf(worst).b;rows.push({k:'worst',label:showBest?'Worst since':'Worst stretch',i:a,when:period(a,b)});marks.push({k:'worst',a,b,label:'Worst'})}}
    rows.push({k:'now',label:'Now',i:i1,when:dY(dayAt(i1))+(U[i1]?`, ${word(U[i1])} not yet testable`:'')});
    return{rows,marks}};
  /* A count as a meter in the card's own marks: the number for the case at the solid end, the number against it at
     the hollow end, and a dotted gap for the tests that could not run yet */
  const pair=i=>`<span class="czn"><b class="czn-f">${F[i]}</b><span class="sx-vh"> for, </span><span class="czn-bar" aria-hidden="true"><i class="is-for" style="flex:${F[i]}"></i>${U[i]?`<i class="is-wait" style="flex:${U[i]}"></i>`:''}<i class="is-against" style="flex:${A[i]}"></i></span><b class="czn-a">${A[i]}</b><span class="sx-vh"> against</span></span>`;
  const turnsOf=(k,i0,i1)=>TURNS.filter(t=>t.k===k&&t.i>i0&&t.i<=i1&&t.from!=='.').length;
  /* What changed over a stretch, for the finding and the answer card */
  const changes=(i0,i1)=>{let days=0;for(let i=i0+1;i<=i1;i++)if(F[i]!==F[i-1]||A[i]!==A[i-1])days++;
    const fs=stretches(i0,i1).concat([{a:i1}]).map(r=>F[r.a]);
    return{days,moved:ids.filter(k=>turnsOf(k,i0,i1)).length,lo:Math.min(...fs),hi:Math.max(...fs)}};
  /* A claim's bar in words that do not depend on which side of it the claim stands today */
  const barWords=c=>{if(!c||c.comparison==null)return '';const up=c.comparison!=='<=',zero=!c.threshold&&(c.unit==='rate'||c.unit==='share points');
    return `${c.side==='bear'?'risk bar':'bar'}: ${zero?`any ${up?'rise':'fall'}`:csBarWords(c)}`};

  /* As many month or week labels as fit with room between them: about one per 100px, never fewer than three */
  const ticksFor=(x,w,i0,i1)=>{const days=i1-i0,n=Math.max(3,Math.floor(w/100));
    if(days<=120){const t=x.ticks(d3.utcWeek.every(days<=60?1:2));return{t:t.length>n?t.filter((_,k)=>k%Math.ceil(t.length/n)===0):t,f:d3.utcFormat('%-d %b')}}
    const every=[1,2,3,4,6].find(m=>x.ticks(d3.utcMonth.every(m)).length<=n)||12,t=x.ticks(d3.utcMonth.every(every));
    return{t,f:d=>d.getUTCMonth()===0||d===t[0]?d3.utcFormat('%b %Y')(d):d3.utcFormat('%b')(d)}};

  /* The count each day: results for the case above the line, against it below. o.compact draws it shorter for the
     home page; o.marks are the stretches to name. */
  let uid=0;
  const draw=(box,tip,i0,i1,o={})=>{
    box.textContent='';const w=box.clientWidth;if(!w)return;
    const compact=!!o.compact,marks=o.marks||[],narrow=w<560,h=o.h||(compact?(narrow?168:176):(narrow?214:254)),m={l:24,r:narrow?76:88,t:22,b:compact?24:28},iw=w-m.l-m.r,ih=h-m.t-m.b;
    let M=0;for(let i=i0;i<=i1;i++)M=Math.max(M,F[i],A[i]);M=Math.max(6,M+1);
    const x=d3.scaleUtc().domain([new Date(T0+i0*DAY),new Date(T0+i1*DAY)]).range([0,iw]),y=d3.scaleLinear().domain([-M,M]).range([ih,0]);
    const X=i=>x(new Date(T0+Math.min(i,i1)*DAY)),id='czg'+(++uid);
    const svg=d3.select(box).append('svg').attr('height',h).attr('viewBox',`0 0 ${w} ${h}`).attr('role','img')
      .attr('aria-label',`Results for and against the long case each day from ${dY(dayAt(i0))} to ${dY(dayAt(i1))}: ${F[i1]} support it and ${A[i1]} count against it on the last day.`);
    const defs=svg.append('defs'),grad=(k,cls,y1,y2,o1,o2)=>{const g=defs.append('linearGradient').attr('id',id+k).attr('gradientUnits','userSpaceOnUse').attr('x1',0).attr('x2',0).attr('y1',y1).attr('y2',y2);
      g.append('stop').attr('offset',0).attr('class',cls).attr('stop-opacity',o1);g.append('stop').attr('offset',1).attr('class',cls).attr('stop-opacity',o2)};
    grad('f','st-for',y(M),y(0),.3,.04);grad('a','st-against',y(0),y(-M),.03,.2);
    const g=svg.append('g').attr('transform',`translate(${m.l},${m.t})`);
    /* Stretches where four or more tests could not run yet, hatched */
    const waits=[];let s=null;for(let i=i0;i<=i1;i++){if(U[i]>=4){if(s==null)s=i}else if(s!=null){waits.push([s,i]);s=null}}if(s!=null)waits.push([s,i1]);
    if(waits.length)defs.append('pattern').attr('id',id+'h').attr('patternUnits','userSpaceOnUse').attr('width',7).attr('height',7).attr('patternTransform','rotate(45)').append('line').attr('class','hatch').attr('x1',0).attr('y1',0).attr('x2',0).attr('y2',7);
    waits.forEach(([a,b])=>{g.append('rect').attr('fill',`url(#${id}h)`).attr('x',X(a)).attr('y',0).attr('width',Math.max(0,X(b)-X(a))).attr('height',ih).attr('rx',3);
      let lo=TOTAL,hi=0;for(let i=a;i<b;i++){lo=Math.min(lo,U[i]);hi=Math.max(hi,U[i])}
      const label=`${hi===lo?hi:`${hi} to ${lo}`} of ${TOTAL} tests could not run yet`;if(X(b)-X(a)>label.length*5.6+16)g.append('text').attr('class','band-t').attr('x',X(a)+8).attr('y',ih-8).text(label)});
    /* The named stretches: a column under the lines and the name above the plot */
    const cols=marks.filter(k=>k.b>=i0&&k.a<=i1).map(k=>{const x0=X(Math.max(k.a,i0)),x1=X(Math.min(k.b+1,i1));return{...k,x0,x1,cx:(x0+x1)/2}});
    cols.forEach((k,n)=>{g.append('rect').attr('class','hl').attr('data-k',k.k).attr('x',k.x0).attr('y',0).attr('width',Math.max(2,k.x1-k.x0)).attr('height',ih).attr('rx',3);
      if(n&&Math.abs(k.cx-cols[n-1].cx)<54)return;
      g.append('line').attr('class','hl-k').attr('x1',k.cx).attr('x2',k.cx).attr('y1',-5).attr('y2',0);
      g.append('text').attr('class','hl-t').attr('data-k',k.k).attr('x',k.cx).attr('y',-10).attr('text-anchor','middle').text(k.label)});
    const yt=d3.range(-Math.floor(M/5)*5,M+1,5).filter(v=>v);
    g.append('g').attr('class','grid').selectAll('line').data(yt).join('line').attr('x1',0).attr('x2',iw).attr('y1',y).attr('y2',y);
    g.append('g').selectAll('text').data(yt).join('text').attr('x',-8).attr('y',v=>y(v)+4).attr('text-anchor','end').text(v=>Math.abs(v));
    const step=d3.curveStepAfter,pts=d3.range(i0,i1+2),xs=i=>i>i1?iw:X(i),fv=i=>F[Math.min(i,i1)],av=i=>A[Math.min(i,i1)];
    g.append('path').attr('fill',`url(#${id}f)`).attr('d',d3.area().curve(step).x(xs).y0(y(0)).y1(i=>y(fv(i)))(pts));
    g.append('path').attr('fill',`url(#${id}a)`).attr('d',d3.area().curve(step).x(xs).y0(y(0)).y1(i=>y(-av(i)))(pts));
    g.append('line').attr('class','zero').attr('x1',0).attr('x2',iw).attr('y1',y(0)).attr('y2',y(0));
    g.append('path').attr('class','l-for').attr('d',d3.line().curve(step).x(xs).y(i=>y(fv(i)))(pts));
    g.append('path').attr('class','l-against').attr('d',d3.line().curve(step).x(xs).y(i=>y(-av(i)))(pts));
    const T=ticksFor(x,iw,i0,i1);
    g.append('g').selectAll('text').data(T.t).join('text').attr('x',x).attr('y',ih+(compact?17:19)).attr('text-anchor',(d,k)=>k===0&&x(d)<24?'start':'middle').text(T.f);
    /* The newest day: each line ends on the case's mark, solid for and hollow against, with its number beside it */
    const yF=y(F[i1]),yA=y(-A[i1]);
    g.append('circle').attr('class','halo-for').attr('cx',iw).attr('cy',yF).attr('r',9);g.append('circle').attr('class','dot-for').attr('cx',iw).attr('cy',yF).attr('r',4.5);
    g.append('circle').attr('class','halo-against').attr('cx',iw).attr('cy',yA).attr('r',9);g.append('circle').attr('class','dot-against').attr('cx',iw).attr('cy',yA).attr('r',4);
    const e=g.append('g').attr('transform',`translate(${iw+16},0)`);
    e.append('text').attr('class','end-t').attr('y',yF+5).text(F[i1]).append('tspan').attr('class','end-s').attr('dx',5).text('for');
    e.append('text').attr('class','end-t').attr('y',yA+5).text(A[i1]).append('tspan').attr('class','end-s').attr('dx',5).text('against');
    /* The pointer finds the nearest day: its count, and the latest change on or before it */
    const cross=g.append('line').attr('class','cross').attr('y1',0).attr('y2',ih).style('display','none');
    const cF=g.append('circle').attr('class','cur-for').attr('r',4.5).style('display','none'),cA=g.append('circle').attr('class','cur-against').attr('r',4.5).style('display','none');
    const show=px=>{const i=Math.max(i0,Math.min(i1,Math.round((x.invert(px)-T0)/DAY))),cx=X(i);
      cross.attr('x1',cx).attr('x2',cx).style('display',null);cF.attr('cx',cx).attr('cy',y(F[i])).style('display',null);cA.attr('cx',cx).attr('cy',y(-A[i])).style('display',null);
      const today=TURNS.filter(t=>t.i===i),prior=today.length?today:TURNS.filter(t=>t.i<=i&&t.i>i0).slice(-1);
      const ch=prior.map(t=>`<small>${t.i===i?'Changed this day':`Last change, ${dY(dayAt(t.i))}`}</small>${czRisk(claimOf(t.k))}${claimOf(t.k).claim}: ${t.from==='.'?'first run, ':'now '}${t.to==='f'?'supports the case':'counts against it'}.`).join('<br>');
      tip.innerHTML=`<b>${dY(dayAt(i))}</b><div class="r"><i class="k kf"></i><strong>${F[i]}</strong> support the case</div><div class="r"><i class="k ka"></i><strong>${A[i]}</strong> count against it</div>${U[i]?`<div class="r"><i class="k ku"></i><strong>${U[i]}</strong> could not run yet</div>`:''}${ch?`<div class="ch">${ch}</div>`:''}`;
      tip.hidden=false;const host=tip.offsetParent||box,hb=host.getBoundingClientRect(),bb=box.getBoundingClientRect(),ox=bb.left-hb.left,oy=bb.top-hb.top,tw=tip.offsetWidth,hw=host.clientWidth;
      let left=ox+m.l+cx+14;if(left+tw>hw)left=ox+m.l+cx-14-tw;tip.style.left=Math.max(0,left)+'px';tip.style.top=Math.min(oy+m.t+6,host.clientHeight-tip.offsetHeight-10)+'px'};
    const hide=()=>{cross.style('display','none');cF.style('display','none');cA.style('display','none');tip.hidden=true};
    g.append('rect').attr('width',iw).attr('height',ih).attr('fill','transparent').style('cursor','crosshair')
      .on('pointermove',ev=>show(d3.pointer(ev)[0])).on('pointerdown',ev=>show(d3.pointer(ev)[0])).on('pointerleave',hide)};
  /* A count and its stretch on the chart point at each other, as the rail's marks and the ledger's rows do */
  const wireStory=(list,plot)=>{const lite=k=>{list.querySelectorAll('[data-k]').forEach(r=>r.classList.toggle('lit',!!k&&r.dataset.k===k));plot.querySelectorAll('.hl,.hl-t').forEach(r=>r.classList.toggle('lit',!!k&&r.getAttribute('data-k')===k))};
    const of=e=>{const r=e.target.closest('[data-k]');return r&&r.dataset.k!=='now'?r.dataset.k:null};
    list.addEventListener('pointerover',e=>lite(of(e)));list.addEventListener('pointerleave',()=>lite(null));
    list.addEventListener('focusin',e=>lite(of(e)));list.addEventListener('focusout',()=>lite(null))};
  /* A chart is drawn at once, and again when its box changes width. The redraw waits for the next frame: drawing
     inside the observer's own call would change the layout it is still reporting on. The first drawing does not
     wait, because a tab opened in the background is given no frame until it is shown. */
  const keep=(el,fn)=>{let wPrev=el.clientWidth,frame=0;if(wPrev)fn();
    const ro=new ResizeObserver(()=>{const w=el.clientWidth;if(Math.abs(w-wPrev)>2){wPrev=w;cancelAnimationFrame(frame);frame=requestAnimationFrame(fn)}});ro.observe(el);return()=>{cancelAnimationFrame(frame);ro.disconnect()}};

  /* The base of the case card on the home page */
  const S12=story(W12,N-1);
  const band=()=>`<section class="czb" id="czb" aria-labelledby="czb-h">
      <div class="czb-side">
        <ol class="czb-rows" id="czb-rows"><li class="czb-hd" aria-hidden="true"><span></span><span class="czn"><b class="czn-f"></b><span class="czn-k"><span>For</span><span>Against</span></span><b class="czn-a"></b></span></li>${S12.rows.map(r=>`<li class="czb-row" data-k="${r.k}"${r.k==='now'?'':' tabindex="0"'}><span class="czb-l"><b>${r.label}</b><small>${r.when}</small></span>${pair(r.i)}</li>`).join('')}</ol>
      </div>
      <div class="czb-body"><div class="czb-head"><h3 id="czb-h">How the count has moved</h3><p>The same ${TOTAL} tests, run on the data up to each day</p><a class="czb-go" href="#steady--tests">Each test, day by day${ARROW}</a></div>
        <div class="czb-plot" id="czb-plot"></div>
      </div>
      <div class="czh-tip" id="czb-tip" hidden></div>
    </section>`;
  const wire=()=>{const plot=$('#czb-plot'),tip=$('#czb-tip'),list=$('#czb-rows');if(!plot||!tip||!list)return;
    cleanup.push(keep(plot,()=>draw(plot,tip,W12,N-1,{compact:true,h:146,marks:S12.marks})));wireStory(list,plot)};

  /* The latest changes, newest first: when, which way, the claim, its bar, and the value before and after */
  const turnsHtml=(i0,i1,n=5)=>{const list=TURNS.filter(t=>t.i>i0&&t.i<=i1).slice(-n).reverse(),yNow=dayAt(i1).slice(0,4);
    if(!list.length)return '<p class="czh-none">No test changed side in this stretch.</p>';
    return `<ol class="czt">${list.map(t=>{const c=claimOf(t.k),v=VAL[t.k],first=t.from==='.',d=dayAt(t.i),f=t.to==='f';
      return `<li class="${f?'is-for-row':'is-against-row'}"><a class="czt-r" href="#${CLAIM_AT[t.k]||'library'}"><time datetime="${d}">${d.slice(0,4)===yNow?dM(d):dY(d)}</time><i class="cz-m ${f?'is-for':'is-against'}" aria-hidden="true"></i><span><strong>${czRisk(c)}${c.claim}</strong><span class="s"><b>${first?'First run: ':'Now '}${f?'supports the case':'counts against the case'}</b>${barWords(c)?` · ${barWords(c)}`:''}</span></span><span class="v">${first?'first value':`was ${val(c,v[t.i-1])}`}<b>${val(c,v[t.i])}</b></span></a></li>`}).join('')}</ol>`};
  /* Each test as a lane, grouped as the case groups them, then how many times it turned. The rows are written first
     and the stretches drawn once a lane's width is known. */
  const lanesHtml=(i0,i1)=>{const P=czParts(csTested().filter(c=>S[c.claim_id])),turns=n=>n?`<b>${n}</b> ${n===1?'turn':'turns'}`:'Steady';
    return `<div class="czl-key" aria-hidden="true"><span><i class="kf"></i>Supports the case</span><span><i class="ka"></i>Counts against it</span><span><i class="ku"></i>Could not run yet</span></div>
    <div class="czl">${P.map(p=>`<section class="czl-g"><h4>${p.title}</h4>${p.list.map(c=>`<div class="czl-r"><span class="czl-n">${czRisk(c)}${c.claim}</span><span class="czl-l" data-k="${c.claim_id}"></span><span class="czl-t">${turns(turnsOf(c.claim_id,i0,i1))}</span></div>`).join('')}</section>`).join('')}
    <div class="czl-ax"><div></div></div></div>`};
  /* Where the edges between a lane's stretches are drawn. A result that stood for a day is narrower than a pixel or
     two, and drawn at a width one can see it would cover its neighbour. So every stretch gets at least LANE_MIN
     pixels, and the edges move just enough to make room: pushed right from the start, pushed left from the end, and
     set halfway between the two. A cluster of short stretches then opens around its own days, and every edge away
     from it stays on its day. */
  const LANE_MIN=7,LAY=new Map();
  const laneEdges=(runs,i0,span,W)=>{const n=runs.length,t=[0].concat(runs.map(r=>(r.b+1-i0)/span*W)),need=Math.min(LANE_MIN,W/n),f=t.slice(),b=t.slice();
    for(let k=1;k<n;k++)f[k]=Math.max(t[k],f[k-1]+need);
    for(let k=n-1;k>0;k--)f[k]=Math.min(f[k],f[k+1]-need);
    for(let k=n-1;k>0;k--)b[k]=Math.min(t[k],b[k+1]-need);
    for(let k=1;k<n;k++)b[k]=Math.max(b[k],b[k-1]+need);
    return t.map((_,k)=>(f[k]+b[k])/2)};
  const fillLanes=(host,i0,i1)=>{const lanes=[...host.querySelectorAll('.czl-l')],W=lanes.length?lanes[0].clientWidth:0;if(!W)return;
    const span=i1+1-i0,x=d3.scaleUtc().domain([new Date(T0+i0*DAY),new Date(T0+(i1+1)*DAY)]).range([0,W]),T=ticksFor(x,W,i0,i1),tk=T.t.map(d=>`<i class="tk" style="left:${x(d).toFixed(1)}px"></i>`).join('');
    lanes.forEach(l=>{const s=S[l.dataset.k],runs=[];let a=i0;for(let i=i0+1;i<=i1+1;i++)if(i>i1||s[i]!==s[a]){runs.push({a,b:i-1,st:s[a]});a=i}
      const e=laneEdges(runs,i0,span,W);LAY.set(l.dataset.k,{runs,e});
      /* A two-pixel gap between neighbours, a pixel from each */
      l.innerHTML=tk+runs.map((r,k)=>{const x0=e[k]+(k?1:0),x1=e[k+1]-(k<runs.length-1?1:0);return `<i class="s ${r.st==='f'?'sf':r.st==='a'?'sa':'su'}" style="left:${x0.toFixed(1)}px;width:${Math.max(1,x1-x0).toFixed(1)}px"></i>`}).join('')+'<i class="cu"></i>'});
    host.querySelector('.czl-ax div').innerHTML=T.t.map(d=>`<span style="left:${x(d).toFixed(1)}px">${T.f(d)}</span>`).join('')};
  /* The pointer names the day under it: the stretch it is over, then how far along that stretch */
  const wireLanes=(box,tip)=>{
    box.addEventListener('pointermove',e=>{const l=e.target.closest('.czl-l'),lay=l&&LAY.get(l.dataset.k);box.querySelectorAll('.cu').forEach(c=>c.style.display='none');if(!lay){tip.hidden=true;return}
      const b=l.getBoundingClientRect(),px=Math.max(0,Math.min(b.width-.01,e.clientX-b.left)),k=l.dataset.k,c=claimOf(k);
      let n=lay.runs.length-1;for(let q=0;q<lay.runs.length;q++)if(px<lay.e[q+1]){n=q;break}
      const r=lay.runs[n],i=Math.min(r.b,r.a+Math.floor((px-lay.e[n])/(lay.e[n+1]-lay.e[n])*(r.b-r.a+1))),st=S[k][i];
      const cu=l.querySelector('.cu');cu.style.left=px+'px';cu.style.display='block';
      tip.innerHTML=`<b>${czRisk(c)}${c.claim}</b><div>${dY(dayAt(i))}: ${st==='f'?'supports the case':st==='a'?'counts against it':'could not run yet'}${st!=='.'?`, ${val(c,VAL[k][i])}`:''}</div>${barWords(c)?`<div class="ch">${cap(barWords(c))}</div>`:''}`;
      tip.hidden=false;const hb=box.getBoundingClientRect(),tw=tip.offsetWidth,cx=e.clientX-hb.left;
      tip.style.left=Math.max(0,Math.min(hb.width-tw,cx+14+tw>hb.width?cx-14-tw:cx+14))+'px';tip.style.top=(b.bottom-hb.top+8)+'px'});
    box.addEventListener('pointerleave',()=>{tip.hidden=true;box.querySelectorAll('.cu').forEach(c=>c.style.display='none')})};

  /* The question on the Checks page: its finding, its answer card, and its two charts */
  const C12=changes(W12,N-1),steady=ids.filter(k=>!turnsOf(k,W12,N-1)).length,sent=s=>s.charAt(0).toUpperCase()+s.slice(1);
  const view={
    count:el=>{el.innerHTML=`<div class="czq"><div class="gtop"><span class="gseg" role="group" aria-label="Time range">${RANGES.map(r=>`<button type="button" data-r="${r.k}" aria-pressed="${r.k===range}">${r.t}</button>`).join('')}</span><p class="czq-note"></p></div><ol class="czs"></ol><div class="czh-plot"></div><div class="czh-tip" hidden></div><h4 class="czt-h">Latest changes</h4><div class="czq-turns"></div></div>`;
      const box=el.querySelector('.czq'),plot=box.querySelector('.czh-plot'),tip=box.querySelector('.czh-tip'),cells=box.querySelector('.czs');
      box.querySelector('.gseg').addEventListener('click',e=>{const b=e.target.closest('button[data-r]');if(!b||b.dataset.r===range)return;range=b.dataset.r;redraws.forEach(f=>f())});
      wireStory(cells,plot);
      const paint=()=>{const i0=start(),i1=N-1,st=story(i0,i1);box.querySelectorAll('.gseg button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.r===range)));
        let j=i0;while(j<i1&&U[j]>3)j++;
        box.querySelector('.czq-note').textContent=U[i0]>3?`Hatched until ${dY(dayAt(j))}: four or more tests could not run yet`:'';
        cells.style.setProperty('--n',st.rows.length);cells.innerHTML=st.rows.map(r=>`<li data-k="${r.k}"${r.k==='now'?'':' tabindex="0"'}><span class="t">${r.label}</span>${pair(r.i)}<small>${r.when}</small></li>`).join('');
        draw(plot,tip,i0,i1,{marks:st.marks});box.querySelector('.czq-turns').innerHTML=turnsHtml(i0,i1)};
      const stop=keep(plot,paint);redraws.add(paint);return()=>{stop();redraws.delete(paint)}},
    tests:el=>{el.innerHTML=`<div class="czq"><div class="czq-lanes"></div><div class="czh-tip" hidden></div></div>`;
      const box=el.querySelector('.czq'),host=box.querySelector('.czq-lanes'),tip=box.querySelector('.czh-tip');wireLanes(box,tip);
      const paint=()=>{host.innerHTML=lanesHtml(start(),N-1);fillLanes(host,start(),N-1)};
      const stop=keep(host,paint);redraws.add(paint);return()=>{stop();redraws.delete(paint)}}};
  /* The stretches each claim's result has stood, as the lanes draw them and the query returns them */
  const runsOf=()=>ids.slice().sort().flatMap(k=>{const s=S[k],out=[];let a=0;for(let i=1;i<=N;i++)if(i===N||s[i]!==s[a]){out.push([k,dayAt(a),dayAt(i-1),i-a,s[a]==='f'?'for':s[a]==='a'?'against':null]);a=i}return out});
  return{band,wire,view,
    src:['defillama','explorer','dune','fastnear','revenue','rpc','nearblocks','coinmetrics','bitwise'],
    f:`In the last 12 months between ${C12.lo} and ${C12.hi} of the ${TOTAL} results supported the case for a week or more; the count changed on ${C12.days} days`,
    ans:[`${C12.moved} of ${TOTAL}`,'tests changed side in 12 months'],
    key:{count:'Results that support the case above the line, results that count against it below',tests:'How long each result has stood, and how many times it turned'},
    read:{count:`Each day runs the scorecard's own tests again on the data up to that day. A test joins once the stretch it reads is whole: six complete months for a test of three months against three, a year for a yearly test. The data is as it stood on ${dY(H.end)}; sources revise recent days, so a day's count can differ from what was read on that day. The tests and their bars were set in November 2026 with these series in view, so this shows how today's tests read on earlier data, not what was argued then.`,
      tests:`${sent(word(steady))} of the ${TOTAL} tests stayed on one side all through the last 12 months; the others turned at least once. The tests are grouped by the part of the case they rest on, in the order of <a href="#overview">The case so far</a>. A turn is a change of side; the first day a test could run is not one.`},
    sql:{count:`-- Results for and against the long case on each day, with every test's data cut at that day.\n-- The chart draws the days its range switch names; these are all of them.\nselect date_day,\n       count(*) filter (where stands = 'for') as results_for,\n       count(*) filter (where stands = 'against') as results_against,\n       count(*) filter (where status = 'not_yet_testable') as not_yet_testable\nfrom gold.fct_thesis_scorecard_daily\ngroup by 1\norder by 1;`,
      tests:`-- Each tested claim's result as stretches of days: a new row whenever it changes side, or first can be tested\nwith marked as (\n  select *, case when stands is distinct from lag(stands) over (partition by claim_id order by date_day) then 1 else 0 end as starts\n  from gold.fct_thesis_scorecard_daily\n), numbered as (\n  select *, sum(starts) over (partition by claim_id order by date_day) as stretch from marked\n)\nselect claim_id, min(date_day) as first_day, max(date_day) as last_day, count(*) as days, any_value(stands) as stands\nfrom numbered\ngroup by claim_id, stretch\norder by claim_id, first_day;`},
    rows:{count:()=>({cols:['date_day','results_for','results_against','not_yet_testable'],rows:d3.range(N).map(i=>[dayAt(i),F[i],A[i],U[i]])}),
      tests:()=>({cols:['claim_id','first_day','last_day','days','stands'],rows:runsOf()})}};
})();

const ANALYSES=[
 /* Intents */
 {id:'market-share',isNew:true,subject:'intents',form:'Ranked bars',q:'Is Intents taking share, or riding the market?',f:`Over the last three months Intents volume ${msWord(msQ.i)} ${fmt.pct(Math.abs(msQ.i),0)} and the six chains' DEX volume ${msWord(msQ.p)} ${fmt.pct(Math.abs(msQ.p),0)}, so Intents ${msQ.after>=msQ.before?'gained':'lost'} share`,ans:[fmt.pct(msQ.after,2),`of six chains' DEX volume over three months, from ${fmt.pct(msQ.before,2)} in the three before`],src:['revenue','defillama'],read:`Volume over ${monthName(MSQ.then.m0)} to ${monthName(MSQ.then.m1)} and over ${monthName(MSQ.now.m0)} to ${monthName(MSQ.now.m1)}: Intents across all routes, and the DEX volume of Aptos, Avalanche, Ethereum, Solana, Sui and TON together. The third pair is the first over the second, which is the scorecard's test. Each pair has its own scale, because the six chains trade about ${(MSQ.now.p/MSQ.now.i).toFixed(0)} times as much as Intents settles.`,table:'gold.fct_intents_daily, gold.fct_peer_daily',sql:`with i as (\n  select date_trunc('month', date_day) as month, sum(volume_usd) as intents_usd\n  from gold.fct_intents_daily group by 1\n), p as (\n  select date_trunc('month', date_day) as month, sum(dex_volume_usd) as peers_dex_usd\n  from gold.fct_peer_daily where chain_id <> 'near' group by 1\n)\nselect min(month) as from_month, max(month) as to_month,\n       sum(intents_usd) as intents_usd,\n       sum(peers_dex_usd) as peers_dex_usd,\n       sum(intents_usd) / sum(peers_dex_usd) as intents_over_peers\nfrom i join p using (month)\nwhere month between date '${MSQ.then.m0}' and date '${MSQ.now.m1}'\ngroup by month >= date '${MSQ.now.m0}'\norder by 1;`,view:el=>{el.innerHTML=`<div class="qpair">${MSQ.sets.map(s=>`<div><div class="qp-h"><span>${s[0]}</span><b>${s[2]}</b></div><div class="qp-b"></div></div>`).join('')}</div>`;el.querySelectorAll('.qp-b').forEach((box,k)=>{const s=MSQ.sets[k];hbars(box,[{label:MSQ.lab(MSQ.then),value:MSQ.then[s[1]]},{label:MSQ.lab(MSQ.now),value:MSQ.now[s[1]]}],{fmtV:s[4],color:s[3],labelWidth:88,emphasis:MSQ.lab(MSQ.now)})})}},
 ...(RV?[{id:'rivals',subject:'intents',form:'Table',q:'How large is Intents beside services that do the same job?',f:RV.f,ans:RV.ans,src:['revenue','defillama'],read:RV.read,table:'gold.fct_swap_services_daily',sql:RV.sql,exact:RV.rows,view:RV.view}]:[]),
 {id:'intents-volume',isNew:true,subject:'intents',form:'Bars',q:'More swaps, or bigger swaps?',f:SWM.ago?`${SWM.now.avg>SWM.ago.avg?(SWM.now.swaps>SWM.ago.swaps?'Both':'Bigger swaps'):SWM.now.swaps>SWM.ago.swaps?'More swaps':'Neither'}: ${monthName(SWM.now.m)}'s volume was ${(SWM.now.vol/SWM.ago.vol).toFixed(1)} times that of a year earlier on ${fmt.pct(Math.abs(SWM.now.swaps/SWM.ago.swaps-1),0)} ${SWM.now.swaps<SWM.ago.swaps?'fewer':'more'} swaps`:`The average swap was ${usdInt(SWM.now.avg)} in ${monthName(SWM.now.m)}`,ans:[usdInt(SWM.now.avg),SWM.ago?`the average swap in ${monthName(SWM.now.m)}, against ${usdInt(SWM.ago.avg)} a year earlier`:`the average swap in ${monthName(SWM.now.m)}`],src:['dune','revenue'],read:`Bars are swaps across all routes, as NEAR's dashboard counts them, and the line is volume over swaps: the average swap.`,table:'gold.fct_dune_intents_swaps_daily, gold.fct_intents_daily',sql:`select date_trunc('month', date_day) as month,\n       sum(s.swaps) as swaps,\n       sum(i.volume_usd) / sum(s.swaps) as average_swap_usd\nfrom gold.fct_dune_intents_swaps_daily s\njoin gold.fct_intents_daily i using (date_day)\ngroup by 1\norder by 1;`,view:chart(()=>({type:'bar',x:SWM.full.map(r=>r.m),series:[{name:'Swaps',values:SWM.full.map(r=>r.swaps),color:'--chart-2',fmt:v=>fmt.int(v)},{name:'Average swap',values:SWM.full.map(r=>r.avg),color:'#d97f2e',axis:'right',fmt:usdInt,yFmt:usdInt}],yFmt:v=>fmt.compact(v),tipDate:fmt.month,height:330}))},
 {id:'where-swaps-go',subject:'intents',form:'Stacked bars',q:'What moves through Intents, and between which chains?',f:`Stablecoins were ${fmt.pct(AGM.now.stables,0)} of ${monthName(AGM.now.m)}'s volume across all routes${AGM.ago?`, against ${fmt.pct(AGM.ago.stables,0)} a year earlier`:''}`,ans:[fmt.pct(AGM.now.stables,0),`of ${monthName(AGM.now.m)}'s volume was in stablecoins${AGM.ago?`, ${fmt.pct(AGM.ago.stables,0)} a year earlier`:''}`],src:['dune'],read:agRead,table:'gold.fct_dune_intents_asset_daily',sql:agSql("date_trunc('month', date_day) as month"),view:chart(()=>({type:'stack',x:AGM.full.map(r=>r.m),series:AG_SETS.map(([k,name,color])=>({name,values:AGM.full.map(r=>r[k]),color})),yDomain:[0,1],yStep:0.25,yFmt:v=>fmt.pct(v,0),tipFmt:v=>fmt.pct(v,1),tipDate:fmt.month,height:340}))},
 {id:'which-volume-pays',isNew:true,subject:'intents',form:'Bars',q:'Which volume pays the fees?',f:`1Click carried ${fmt.pct(lastOf(PAY.vol),0)} of ${monthName(lastOf(PAY.m))}'s volume and ${fmt.pct(lastOf(PAY.fee),0)} of its fees`,ans:[fmt.pct(lastOf(PAY.fee),0),`of ${monthName(lastOf(PAY.m))}'s fees came from the ${fmt.pct(lastOf(PAY.vol),0)} of volume that 1Click carried`],src:['explorer','revenue'],read:`Each pair of bars is 1Click's share of all Intents volume and of all fees in a month: in ${monthName(lastOf(PAY.m))}, ${fmt.pct(lastOf(PAY.vol),0)} of the volume paid ${fmt.pct(lastOf(PAY.fee),0)} of the fees, because apps add their own fee on 1Click swaps.${PAY.over?` In ${PAY.over} ${PAY.over===1?'month':'months'} the Explorer and NEAR's revenue page disagree slightly and 1Click's fees read above the total; ${PAY.over===1?'that month is':'those months are'} drawn at 100%.`:''}`,table:'gold.fct_intents_unit_economics_monthly, gold.fct_intents_channel_economics_monthly',sql:paySql('       o.oneclick_usd / u.volume_usd as share_of_volume,\n       least(o.oneclick_fees_usd / u.fees_usd, 1) as share_of_fees'),view:chart(()=>({type:'bar',x:PAY.m,series:[{name:"1Click's share of volume",values:PAY.vol,color:'--chart-2'},{name:"1Click's share of fees",values:PAY.fee,color:'#00a874'}],yDomain:[0,1],yStep:0.25,yFmt:v=>fmt.pct(v,0),tipFmt:v=>fmt.pct(v,1),tipDate:fmt.month,height:320}))},
 {id:'who-pays',subject:'intents',form:'Stacked bars',q:'Who charges the fees?',f:`${chName(CH.top)} charged ${fmt.pct(CH.share(CH.top,CH.last),0)} of 1Click's app fees in ${monthName(CH.last)}${CH.yearAgo?`, and ${fmt.pct(CH.share(CH.top,CH.yearAgo),0)} a year earlier`:''}`,ans:[fmt.pct(CH.share(CH.top,CH.last),0),`of 1Click app fees came through ${chName(CH.top)} in ${monthName(CH.last)}`],src:['explorer'],read:`App fees charged on finished 1Click swaps, by the partner that sent them, named as the fee data names them. An app fee is what a partner adds for itself, not NEAR's revenue. 1Click carried ${fmt.pct(chCover,0)} of all Intents volume in ${monthName(CH.last)}.`,table:'gold.fct_intents_channel_economics_monthly',sql:`select month_start, referral, app_fee_usd, share_of_fees\nfrom gold.fct_intents_channel_economics_monthly\nwhere is_month_complete and month_start >= date '${CH.months[0]}'\norder by 1, 3 desc;`,view:chart(()=>({type:'stack',x:CH.months,series:CH.refs.map((r,i)=>({name:chName(r),values:CH.months.map(m=>CH.fee(r,m)),color:CH_HUES[i%CH_HUES.length]})),yFmt:v=>fmt.usd(v,0),tipFmt:v=>fmt.usd(v),tipDate:fmt.month,height:340}))},
 {id:'revenue-drivers',isNew:true,subject:'intents',form:'Waterfall',q:"What do NEAR's wallets receive, and what drove revenue?",f:`NEAR's wallets received ${fmt.pct(QR.now.share,1)} of fees over ${qName(QR.now)}, against ${fmt.pct(QR.then.share,1)} over ${qName(QR.then)}; ${qrWord.f}`,ans:[fmt.pct(QR.now.share,1),`of fees received by NEAR's wallets over three months, against ${fmt.pct(QR.then.share,1)} in the three before`],src:['revenue','defillama','explorer'],read:`Revenue ${qrWord.up?'rose':'fell'} by ${fmt.usd(Math.abs(QR.span))} between the two quarters. ${qrWord.read} Most fees are charged on 1Click, whose volume ${msWord(QR.ocG)} ${fmt.pct(Math.abs(QR.ocG),0)} while volume on all routes ${msWord(QR.allG)} ${fmt.pct(Math.abs(QR.allG),0)}${QR.allG>QR.ocG?', so the volume that grew is not the volume that pays':''}.${QR.then.other<1?' Part of the third step is a gap between two sources closing, so read it as approximate.':''}`,table:'gold.fct_intents_unit_economics_monthly, gold.fct_intents_channel_economics_monthly',sql:`-- Revenue here is DefiLlama's count of what NEAR's revenue wallets received, valued at each day's close.\n-- The Revenue page counts the same receipts on arrival, so its totals differ slightly.\nwith months as (\n  select u.month_start, u.revenue_usd, u.fees_usd, o.oneclick_usd, o.oneclick_fees_usd,\n         row_number() over (order by u.month_start desc) as months_back\n  from gold.fct_intents_unit_economics_monthly u\n  join (\n    select month_start, sum(volume_usd) as oneclick_usd, sum(app_fee_usd) as oneclick_fees_usd\n    from gold.fct_intents_channel_economics_monthly\n    where is_month_complete\n    group by 1\n  ) o using (month_start)\n  where u.is_month_complete and u.revenue_usd > 0\n)\nselect min(month_start) as from_month, max(month_start) as to_month,\n       sum(revenue_usd) as revenue_usd,\n       sum(oneclick_usd) as oneclick_volume_usd,\n       sum(oneclick_fees_usd) / sum(oneclick_usd) as oneclick_fee_rate,\n       sum(fees_usd) / sum(oneclick_fees_usd) as all_fees_over_oneclick_fees,\n       sum(revenue_usd) / sum(fees_usd) as share_of_fees_received\nfrom months\nwhere months_back <= 6\ngroup by months_back <= 3\norder by 1;`,view:el=>VZ.waterfall(el,[{label:qShort(QR.then),short:qTwo(QR.then),value:QR.then.rev,total:true,tip:`Revenue, ${qName(QR.then)}`},...QR.parts.map(p=>({label:p.lab,short:p.short,value:p.v,tip:cap(p.name)})),{label:qShort(QR.now),short:qTwo(QR.now),value:QR.now.rev,total:true,tip:`Revenue, ${qName(QR.now)}`}],{height:360,fmtV:(v,d)=>d===0?fmt.usd(v,0):fmt.usd(v,v>=1e6?2:0)})},
 {id:'how-confidential',isNew:true,subject:'intents',form:'Stacked bars',q:'How much is confidential, and did the fees hold?',f:`${fmt.pct(ueNow.confidential,0)} of Intents volume settled confidentially in ${monthName(ueNow.m)}${ueCur.complete?'':`, and ${fmt.pct(ueCur.confidential,0)} so far in ${monthName(ueCur.m)}`}${SW?`; the fee charged per $10,000 has ${SW.held?'held':'fallen'} so far`:''}`,ans:[fmt.pct(ueNow.confidential,0),`of volume was confidential in ${monthName(ueNow.m)}`],src:['revenue','nearblocks'],read:`Volume across all routes, split into the part NearBlocks sees on the public chain and the rest, which settles confidentially. ${outsideNote}`,table:'gold.fct_intents_daily',sql:`select date_trunc('week', date_day) as week,\n       sum(public_volume_usd) as public_usd,\n       greatest(sum(volume_usd) - sum(public_volume_usd), 0) as confidential_usd\nfrom gold.fct_intents_daily\nwhere date_day >= date '${IW.d[confFrom]}' and date_day < date '${lastOf(IW.d)}' + interval 7 day\ngroup by 1\norder by 1;`,view:chart(()=>({type:'stack',x:IW.d.slice(confFrom),series:[{name:'Public',values:IW.pub.slice(confFrom),color:'#3f6fe8'},{name:'Confidential',values:IW.vol.slice(confFrom).map((v,k)=>Math.max(0,v-IW.pub[confFrom+k])),color:'#8b918f'}],yFmt:v=>fmt.usd(v,0),tipFmt:v=>fmt.usd(v),tipDate:wk,height:320}))},
 {id:'intents-capital',isNew:true,subject:'intents',form:'Stacked bars',q:'How much capital sits in Intents?',f:`${fmt.usd(CAP.now,0)} sat in Intents on ${dm(CAP.day)}, ${fmt.pct(CAP.conf,0)} of it in confidential balances${CAP.ago?`, against ${fmt.usd(CAP.ago,0)} a year earlier`:''}`,ans:[fmt.usd(CAP.now,0),`held in Intents on ${dm(CAP.day)}${CAP.ago?`, against ${fmt.usd(CAP.ago,0)} a year earlier`:''}`],src:['dune','fastnear'],read:capRead,table:'gold.fct_dune_intents_tvl_daily',sql:capSql('date_day'),view:chart(()=>({type:'stack',x:TV.d,series:[{name:'Public',values:TV.pub,color:'#3f6fe8'},{name:'Confidential',values:TV.conf,color:'#8b918f'}],yFmt:v=>fmt.usd(v,0),tipFmt:v=>fmt.usd(v),height:320}))},
 {id:'intents-tripwires',isNew:true,subject:'intents',form:'Table',q:'What would change this reading?',f:TRIP.f,ans:[`${TRIP.c.holds} of ${TRIP.rows.length}`,'tests under this page hold with room'],src:['revenue','explorer','dune'],read:tripRead,table:'gold.fct_thesis_scorecard, gold.fct_intents_1click_daily, gold.fct_intents_daily',sql:tripQuery,exact:()=>({cols:['test','today','status','what_would_change_it'],rows:TRIP.rows.map(r=>[r.id,r.fig,TRIP.STAMP[r.st][1].toLowerCase(),r.text])}),view:tripView},
 /* Revenue */
 {id:'what-reaches',isNew:true,subject:'revenue',form:'Stacked bars',q:'What reaches the token, and from what?',f:`NEAR's wallets received ${fmt.usd(REACH.lastRec,2)} in ${lastMonth.name}, ${fmt.pct(REACH.share,0)} of what reached the token; the rest was gas burned`,ans:[fmt.usd(REACH.lastRec,2),`received by NEAR's wallets in ${lastMonth.name}; ${fmt.pct(REACH.share,0)} of what reached the token`],src:['fastnear','nearblocks','rpc','coinmetrics'],read:REACH.read,table:'gold.fct_wallet_transfers, gold.fct_supply_daily, gold.fct_market_daily',sql:"select date_day, burn_near\nfrom gold.fct_supply_daily order by 1;",view:chart(()=>({type:'stack',x:REACH.d,series:[{name:"Received by NEAR's wallets",values:REACH.rec,color:'#00a874'},{name:'Gas burned',values:REACH.burn,color:'#3f6fe8'}],yFmt:v=>fmt.usd(v,0),tipFmt:fmt.usd,height:320}))},
 {id:'wallet-check',subject:'revenue',form:'Line chart',q:'Can the revenue figure be checked?',f:CHECK.open?`Chain transfers confirm what NEAR's wallets received to ${(+walletChk.diff_pct).toFixed(1)}%, but NEAR has reported ${fmt.usd(CHECK.gap,2)} more than they received since ${monthName(CHECK.from)}`:`Chain transfers confirm what NEAR's wallets received to ${(+walletChk.diff_pct).toFixed(1)}%, and the revenue NEAR reports is within ${fmt.pct(Math.abs(CHECK.all),1)} of it`,read:`${CHECK.open?`Until ${monthName(CHECK.last)} ${CHECK.last.slice(0,4)}, the revenue NEAR published matched what its wallets received, within ${fmt.pct(CHECK.before,1)}. Since ${monthName(CHECK.from)} NEAR has reported ${fmt.usd(CHECK.booked,2)} and the wallets received ${fmt.usd(CHECK.paid,2)}: ${Math.round(CHECK.paid/CHECK.booked*100)} cents for each dollar reported. No cause has been published.`:`The revenue NEAR publishes on its revenue page is ${fmt.pct(Math.abs(CHECK.all),1)} from what its wallets received in all.`} The wallet figure is the one anyone can check on chain, so this site uses it; the fee total it is compared with is NEAR's own.${SCR('revenue_reaches_the_wallets').status==='fails'?' That gap is why this test counts against the case.':''}`,table:'gold.fct_revenue_page_monthly, gold.fct_wallet_transfers',sql:"select month_start, revenue_usd\nfrom gold.fct_revenue_page_monthly order by 1;",view:chart(()=>({type:'line',x:CHECK.months,series:[{name:"Revenue NEAR reports",values:CHECK.run.page,color:'#ff9b54',label:'Reported'},{name:"Received by NEAR's wallets",values:CHECK.run.got,color:'#00a874',label:'Received'}],marks:CHECK.open?[{d:CHECK.from,label:'The gap opens'}]:[],endLabels:true,yFmt:v=>fmt.usd(v,0),tipFmt:v=>fmt.usd(v,2),tipDate:fmt.month,height:320}))},
 {id:'revenue-sources',isNew:true,subject:'revenue',form:'Stacked bars',q:'Where does the revenue come from?',f:`${fmt.pct(LINES.share,0)} of what NEAR's wallets received in ${lastMonth.name} matched a 1Click fee that names them${CHECK.lines?`; until ${monthName(CHECK.lines.to)} ${CHECK.lines.to.slice(0,4)} all of it did`:''}`,ans:[fmt.pct(LINES.share,0),`of ${lastMonth.name}'s receipts match a 1Click fee that names the wallets${CHECK.lines?`; all of them did until ${monthName(CHECK.lines.to)}`:''}`],src:['explorer','fastnear','revenue'],read:`Each bar is a month of receipts${lastOf(LINES.months)>lastMonth.start?' (the last is a part month)':''}, split by whether a 1Click fee names NEAR's wallet as the one to be paid. ${CHECK.lines?`Until ${monthName(CHECK.lines.to)} ${CHECK.lines.to.slice(0,4)} every dollar could be matched to a fee; in ${lastMonth.name}, ${fmt.pct(LINES.share,0)} could`:`In ${lastMonth.name}, ${fmt.pct(LINES.share,0)} could be matched to a fee`} (${fmt.usd(LINES.matched[LINES.i],LINES.matched[LINES.i]>=1e6?2:0)} of ${fmt.usd(LINES.matched[LINES.i]+LINES.unmatched[LINES.i],2)}). The rest arrives from the Intents contract with no public record of what it was charged for${LINES.then&&LINES.now.miss>LINES.then.miss&&LINES.now.hit<=LINES.then.hit?", so the rise in NEAR's share of fees sits in money that cannot be traced":''}. No cause has been published.`,table:'gold.fct_intents_1click_fee_recipient_daily, gold.fct_wallet_transfers',sql:`-- What NEAR's revenue wallets received each month, split by whether a 1Click fee names the wallet.
-- A matched fee never counts for more than its wallet received.
with paid as (
  select date_trunc('month', date_day) as month, account_id, sum(case when asset_id = 'nep141:17208628f84f5d6ad33f0da3bbbeb27ffcb398eac501a31bd6ad2011e36133a1' then amount_token else amount_usd end) as usd
  from gold.fct_wallet_transfers
  where account_id in (select distinct account_id from gold.fct_revenue_inflows_daily)
    and direction = 'in' and counterparty_id = 'intents.near'
    and asset_id in ('native:near', 'nep141:wrap.near', 'nep141:17208628f84f5d6ad33f0da3bbbeb27ffcb398eac501a31bd6ad2011e36133a1')
    and date_day between date '${LINES.months[0]}' and date '${LC.asOf}'
  group by 1, 2
), lines as (
  select date_trunc('month', date_day) as month, recipient as account_id, sum(fee_usd) as usd
  from gold.fct_intents_1click_fee_recipient_daily
  where is_in_daily_run and date_day between date '${LINES.months[0]}' and date '${LC.asOf}'
  group by 1, 2
)
select p.month,
       sum(least(coalesce(l.usd, 0), p.usd)) as matches_a_fee_line_usd,
       sum(greatest(p.usd - coalesce(l.usd, 0), 0)) as no_fee_line_usd
from paid p
left join lines l on l.month = p.month and l.account_id = p.account_id
group by 1
order by 1;`,view:chart(()=>({type:'stack',x:LINES.months,series:[{name:'Matched to a 1Click fee',values:LINES.matched,color:'#00a874'},{name:'No matching fee',values:LINES.unmatched,color:'#8b918f'}],yFmt:v=>fmt.usd(v,0),tipFmt:fmt.usd,tipDate:fmt.month,height:300}))},
 {id:'wallet-use',isNew:true,subject:'revenue',form:'Stacked bars',q:'Where does the NEAR go?',f:`The revenue wallets hold ${fmt.compact(HELD.now,2)} NEAR; ${fmt.pct(HELD.gone,1)} of what they received has left, and ${HELD.none}`,ans:[fmt.compact(HELD.now,2),`NEAR held on ${dm(HELD.date)}; ${fmt.pct(HELD.gone,1)} has left, ${HELD.none}`],src:['fastnear'],read:HELD.read,table:'gold.fct_wallet_balance_daily, gold.fct_revenue_inflows_daily',sql:`select date_trunc('week', date_day) as week, account_id,\n       last(balance_near order by date_day) as balance_near\nfrom gold.fct_wallet_balance_daily\nwhere account_id in (select distinct account_id from gold.fct_revenue_inflows_daily)\n  and date_day >= date '${WH.d[0]}' and date_day < date '${lastOf(WH.d)}' + interval 7 day\ngroup by 1, 2\norder by 1, 2;`,view:chart(()=>({type:'stack',x:WH.d,series:WALLETS.filter(([a])=>WH.accounts[a]).map(([a,name,color])=>({name,values:WH.accounts[a].map(v=>v||0),color})),yFmt:v=>fmt.compact(v,0),tipFmt:v=>fmt.compact(v,2)+' NEAR',tipDate:wk,height:320}))},
 {id:'issuance-share',isNew:true,subject:'revenue',form:'Stacked bars',q:IDX.record?'How much new NEAR does it pay for, and why did a record month pay for less?':'How much new NEAR does it pay for, and why does the share fall when the price rises?',f:`${fmt.pct(DN.offset_share,1)} of the NEAR created in ${N30} was received by NEAR's wallets or burned${SHARE.peakDay===DN.date_day?', the most since NEAR began to arrive every day':`, down from ${fmt.pct(SHARE.peak,1)} on ${dm(SHARE.peakDay)}`}`,ans:[fmt.pct(DN.offset_share,1),`of the NEAR created in ${N30.slice(4)}: ${SHARE.R.toFixed(1)}% received by NEAR's wallets, ${SHARE.B.toFixed(1)}% burned`],src:['fastnear','nearblocks','rpc'],read:SHARE.read,table:'gold.fct_net_dilution_daily',sql:`select date_day,\n       revenue_inflow_30d_near / minted_30d_near as received_share,\n       burn_30d_near / minted_30d_near as burned_share\nfrom gold.fct_net_dilution_daily\nwhere date_day between date '${DL.d[offFrom]}' and date '${DN.date_day}'\norder by 1;`,view:chart(()=>({type:'stack',x:DL.d.slice(offFrom),series:[{name:"Received by NEAR's wallets",values:DL.recv.slice(offFrom),color:'#00a874'},{name:'Burned',values:DL.burnt.slice(offFrom),color:'#3f6fe8'}],marks:SHARE.marks,yFmt:v=>fmt.pct(v,0),tipFmt:v=>fmt.pct(v,1),height:300}))},
 {id:'the-bill',subject:'revenue',form:'Ranked bars',q:'What would it take to cover issuance?',f:`NEAR's wallets received ${fmt.usd(BILL.rec)} in ${N30}; the NEAR created in those days cost ${fmt.usd(BILL.iss)}`,read:`All bars cover ${N30}${LC.windows.feesTo===DN.date_day?'':`, and the fees ${FN30}`}. The new NEAR cost ${fmt.usd(BILL.iss)}, or ${fmt.usd(BILL.iss16)} at the ${CAP16} issuance HSP-029 proposes; NEAR's wallets received ${fmt.usd(BILL.rec)}; every fee charged on Intents, partners' included, came to ${softIf(FEE_SOFT,fmt.usd(BILL.fees))}, ${softIf(FEE_SOFT,fmt.pct(BILL.fees/BILL.iss,0))} of the cost${BILL.fees<BILL.iss?", so even receiving every fee would not pay for issuance at today's volume":''}. The volume needed is on <a href="#net-issuance">Supply</a>. Put as a price, today's revenue would cover issuance with NEAR at $${BILL.be.toFixed(2)}.`,table:'gold.fct_net_dilution_daily, gold.fct_intents_daily',sql:`select revenue_inflow_30d_usd, minted_30d_usd\nfrom gold.fct_net_dilution_daily\nwhere date_day = date '${DN.date_day}';`,view:el=>{hbars(el,[{label:"Received by NEAR's wallets",value:BILL.rec,color:'#00a874'},{label:'All fees charged on Intents',value:BILL.fees,color:'#8b918f'},{label:`New NEAR at ${CAP16} issuance`,value:BILL.iss16,color:'#ff9b54'},{label:'New NEAR created',value:BILL.iss,color:'#ff9b54'}],{fmtV:v=>fmt.usd(v),labelWidth:200});el.classList.add('rk-stack')}},
 {id:'revenue-tripwires',isNew:true,subject:'revenue',form:'Table',q:'What would change this reading?',f:RTRIP.f,ans:[`${RTRIP.ok} of ${RTRIP.barred}`,`tests with a bar hold${RTRIP.bad?`; ${RTRIP.words[RTRIP.bad]} already ${RTRIP.bad===1?'stands':'stand'} against the case`:''}`],src:['revenue','fastnear','explorer','nearblocks','rpc'],read:RTRIP.read,table:'gold.fct_thesis_scorecard, gold.fct_net_dilution_daily, gold.fct_revenue_page_monthly, gold.fct_wallet_transfers, gold.fct_intents_1click_fee_recipient_daily, gold.fct_intents_daily',sql:RTRIP.sql,exact:()=>({cols:['test','today','status','what_would_change_it'],rows:RTRIP.rows.map(r=>[r.id,r.fig,RTRIP.STAMP[r.st][1].toLowerCase(),r.text])}),view:el=>{el.innerHTML=`<div class="tw"><table class="t chk trip"><thead><tr><th>What the reading rests on</th><th>Today</th><th>What would change it</th></tr></thead><tbody>${RTRIP.rows.map(r=>`<tr><td><a href="#${r.to}">${r.what}</a></td><td><b class="fig">${r.fig}</b><span class="stamp ${RTRIP.STAMP[r.st][0]}">${RTRIP.STAMP[r.st][1]}</span></td><td>${r.text}</td></tr>`).join('')}</tbody></table></div>`}},
 /* Supply */
 {id:'supply-curve',subject:'supply',form:'Stacked bars',q:'How much new NEAR is there each year, and why did it fall?',f:SUP.f.curve,ans:SUP.ans.curve,src:['nearblocks','rpc'],read:SUP.read.newNear,table:'gold.fct_circulating_supply_daily, gold.fct_supply_daily',sql:'',view:null},
 {id:'burn',subject:'supply',form:'Waterfall',q:'What takes NEAR back out?',f:SUP.f.burn,ans:SUP.ans.burn,src:['nearblocks','rpc','fastnear'],read:SUP.read.went,table:'gold.fct_net_dilution_daily',sql:'',view:SUP.view.went},
 {id:'net-issuance',subject:'supply',form:'Waterfall',q:'What would it take for revenue to match issuance?',f:SUP.f.match,ans:SUP.ans.match,src:['nearblocks','rpc','fastnear'],read:SUP.read.levers,table:'gold.fct_net_dilution_daily',sql:'',view:SUP.view.levers},
 {id:'treasury-share',subject:'supply',form:'Area chart',q:'Who is paid the new NEAR?',f:SUP.f.treasury,ans:SUP.ans.treasury,src:['fastnear'],read:SUP.read.balance,table:'gold.fct_wallet_balance_daily',sql:'',view:null},
 {id:'holder-return',isNew:true,subject:'supply',form:'Line chart',q:'What does staking pay after fees and dilution?',f:SUP.f.stake,ans:SUP.ans.stake,src:['rpc','nearblocks'],read:SUP.read.yield,table:'gold.fct_net_dilution_daily, gold.fct_lst_snapshot',sql:'',view:null},
 {id:'unlocks',isNew:true,subject:'supply',form:'Line chart',q:'Is anything still locked, and where does the supply sit?',f:SUP.f.locked,ans:SUP.ans.locked,src:['rpc'],read:SUP.read.locked,table:'gold.fct_circulating_supply_daily',sql:'',view:null},
 /* Usage */
 {id:'accounts',subject:'usage',form:'Line chart',q:'How many accounts are active each day, and whose are they?',f:USE.f.accounts,ans:USE.ans.accounts,src:['nearblocks'],read:USE.read.lines,table:'gold.fct_chain_daily, gold.fct_contract_daily',sql:'',view:null},
 {id:'stripes',subject:'usage',form:'Calendar stripes',q:USE.q.stripes,f:USE.f.stripes,ans:USE.ans.stripes,src:['nearblocks'],read:USE.read.days,table:'gold.fct_chain_daily',sql:'select date_day, txns from gold.fct_chain_daily order by 1;',view:el=>VZ.calendar(el,{d:D.d,v:D.txns,marks:[{d:USE.B.day,label:fmt.date(USE.B.day)}],rowH:innerWidth<640?24:32,unit:' transactions'})},
 {id:'clean-usage',isNew:true,subject:'usage',form:'Stacked bars',q:'What is left without the two batch streams, and is it growing?',f:USE.f.clean,ans:USE.ans.clean,src:['nearblocks','revenue'],read:USE.read.clean,table:'gold.fct_usage_quality_daily',sql:'',view:null},
 {id:'who-uses',isNew:true,subject:'usage',form:'Table',q:'Which contracts are used?',f:USE.f.who,ans:USE.ans.who,src:['nearblocks'],read:USE.read.table,table:'gold.fct_contract_daily, gold.fct_chain_daily',sql:USE.contractsSql,view:USE.view.table},
 ...(BQ.who?[{id:'who-signs',isNew:true,subject:'usage',form:'Ranked bars',q:'Which contracts do accounts call?',f:BQ.who.f,ans:BQ.who.ans,src:['bigquery','registry'],read:BQ.who.read.newest,table:'gold.fct_bigquery_contract_daily',sql:BQ.who.sql.newest,view:BQ.who.view.newest}]:[]),
 ...(BQ.traffic?[{id:'intents-traffic',isNew:true,subject:'usage',form:'Line chart',q:"How many of NEAR's transactions go to Intents?",f:BQ.traffic.f,ans:BQ.traffic.ans,src:['bigquery'],read:BQ.traffic.read,table:'gold.fct_bigquery_receiver_daily, gold.fct_bigquery_chain_daily',sql:BQ.traffic.sql,exact:BQ.traffic.rows,view:BQ.traffic.view}]:[]),
 ...(BQ.back?[{id:'come-back',isNew:true,subject:'usage',form:'Heatmap',q:'Do accounts come back?',f:BQ.back.f,ans:BQ.back.ans,src:['bigquery'],read:BQ.back.read,table:'gold.fct_bigquery_signer_cohort_monthly',sql:BQ.back.sql,exact:BQ.back.rows,view:BQ.back.view}]:[]),
 {id:'volume-and-users',isNew:true,subject:'usage',form:'Table',q:'Does Intents volume lead network usage?',f:USE.f.lead,ans:USE.ans.lead,src:['revenue','coinmetrics','nearblocks'],read:USE.read.lags,table:'gold.fct_usage_lead_correlations',sql:USE.lagsSql,view:USE.view.lags},
 {id:'chain-sigs',isNew:true,subject:'usage',form:'Line chart',q:'How much is Chain Signatures used?',f:USE.f.sigs,ans:USE.ans.sigs,src:['nearblocks','rpc'],read:USE.read.sigTx,table:'gold.fct_chain_signatures_daily, gold.fct_mpc_state',sql:'',view:null},
 /* Capital */
 {id:'tvl-map',subject:'capital',form:'Waterfall',q:'How much value is on NEAR, counted once?',f:CPL.f.once,ans:CPL.ans.once,src:['defillama','dune','fastnear','rpc'],read:CPL.read.once,table:'gold.fct_protocol_tvl_daily, gold.fct_dune_intents_tvl_daily, gold.fct_wallet_holdings, gold.fct_lst_snapshot',sql:'',view:CPL.view.once},
 {id:'made-of',subject:'capital',form:'Stacked columns',q:'How much of it is NEAR itself, and who holds it?',f:CPL.f.made,ans:CPL.ans.made,src:['fastnear','explorer','rhea','dune','defillama'],read:CPL.read.madeOf,table:'gold.fct_wallet_holdings, gold.fct_dune_intents_tvl_asset_daily',sql:'',view:CPL.view.madeOf},
 {id:'tvl-history',subject:'capital',form:'Line chart',q:"Has NEAR's DeFi grown, or has the price?",f:CPL.f.history,ans:CPL.ans.history,src:['defillama','coinmetrics','rpc'],read:CPL.read.inNear,table:'gold.fct_defi_tvl_daily, gold.fct_lst_snapshot',sql:'',view:null},
 {id:'near-at-work',subject:'capital',form:'Stacked bars',q:'Are holders putting NEAR to work?',f:CPL.f.work,ans:CPL.ans.work,src:['rpc'],read:CPL.read.staying,table:'gold.fct_lst_snapshot',sql:'',view:null},
 {id:'dollars',subject:'capital',form:'Line chart',q:'Is outside money arriving, and where?',f:CPL.f.dollars,ans:CPL.ans.dollars,src:['dune','defillama'],read:CPL.read.dollars,table:'gold.fct_dune_intents_tvl_asset_daily, gold.fct_peer_daily',sql:'',view:null},
 {id:'intents-pool',subject:'capital',form:'Line chart',q:"Is the Intents pool bigger than NEAR's DeFi, and what is in it?",f:CPL.f.pool,ans:CPL.ans.pool,src:['dune','defillama','coinmetrics'],read:CPL.read.poolDefi,table:'gold.fct_dune_intents_tvl_daily, gold.fct_defi_tvl_daily',sql:'',view:null},
 {id:'capital-at-work',subject:'capital',form:'Line chart',q:'How hard does the pool work?',f:CPL.f.earn,ans:CPL.ans.earn,src:['revenue','dune'],read:CPL.read.turns,table:'gold.fct_intents_daily, gold.fct_dune_intents_tvl_daily',sql:CPL.K.sql.turns,view:CPL.view.turns},
 /* Market */
 {id:'price',isNew:true,subject:'market',form:'Line chart',q:"What has NEAR's price done against its peers?",f:MKT.f.price,ans:MKT.ans.price,src:['coinmetrics','coinbase','defillama','nearblocks','registry'],read:MKT.read.pricePeers,table:'gold.fct_peer_daily',sql:'-- by step',view:null},
 {id:'rerating',isNew:true,subject:'market',form:'Line chart',q:"Has the market paid up for NEAR's fees?",f:MKT.f.rerating,ans:MKT.ans.rerating,src:['defillama','coinmetrics','nearblocks','rpc'],read:MKT.read.rerate,table:'gold.fct_valuation_multiples_daily',sql:'-- by step',view:null},
 {id:'worth',subject:'market',form:'Bubble chart',q:'What does the market pay on each kind of income?',f:MKT.f.worth,ans:MKT.ans.worth,src:['defillama','coinmetrics','nearblocks','rpc'],read:MKT.read.appFees,table:'gold.fct_valuation_multiples_daily',sql:worthSql('app_fees'),view:worthView('app_fees',[10,30,100],'App fees a year','fees')},
 {id:'fee-growth',isNew:true,subject:'market',form:'Grouped bars',q:"Are NEAR's fees really outgrowing its peers'?",f:MKT.f.growth,ans:MKT.ans.growth,src:['defillama'],read:MKT.read.growth,table:'gold.fct_peer_daily',sql:MKT.sql.growth,view:MKT.view.growth},
 {id:'rankings',subject:'market',form:'Rank matrix',q:'Where does NEAR rank, and how much of that is Intents?',f:MKT.f.rankings,ans:MKT.ans.rankings,src:['defillama','coinmetrics','nearblocks','rpc','revenue'],read:MKT.read.rankings,table:'gold.fct_peer_daily, gold.fct_intents_daily',sql:MKT.sql.rankings,exact:MKT.rows.rankings,view:MKT.view.rankings},
 {id:'market-tripwires',isNew:true,subject:'market',form:'Table',q:'What would change this reading?',f:MKT.f.trip,ans:MKT.ans.trip,src:['defillama','coinmetrics','revenue'],read:MKT.read.trip,table:'gold.fct_thesis_scorecard, gold.fct_valuation_multiples_daily, gold.fct_peer_daily, gold.fct_intents_daily',sql:MKT.sql.trip,exact:MKT.rows.trip,view:MKT.view.trip},
 /* Developers */
 {id:'core-team',subject:'builders',form:'Line chart',q:"Is NEAR's core still being built?",f:DEVS.f.core,ans:DEVS.ans.core,src:['github','rpc'],read:DEVS.read.core(true),table:'gold.fct_dev_activity_weekly',sql:DEVS.sql.core(DEVS.C.d),view:chart(DEVS.spec.core)},
 {id:'core-vs-peers',subject:'builders',form:'Ranked bars',q:"How does NEAR's core team compare with other chains'?",f:DEVS.f.peers,ans:DEVS.ans.peers,src:['github'],read:DEVS.read.peers,table:'gold.fct_dev_activity_weekly',sql:DEVS.sql.peers,view:DEVS.view.peers},
 {id:'code-on-chain',subject:'builders',form:DEVS.chain.bq?'Line chart':'Bars',q:'Is new code reaching the chain?',f:DEVS.f.chain,ans:DEVS.ans.chain,src:[DEVS.chain.bq?'bigquery':'nearblocks'],read:DEVS.read.chain,table:DEVS.chain.bq?'gold.fct_bigquery_action_daily':'gold.fct_chain_daily',sql:DEVS.chain.bq?DEVS.chain.bq.sql:DEVS.sql.chainNb,view:chart(DEVS.chain.bq?DEVS.spec.chainBq:DEVS.spec.chain)},
 ...(BQ.inUse?[{id:'contracts-in-use',isNew:true,subject:'builders',form:'Line chart',q:'How many contracts are in use?',f:BQ.inUse.f,ans:BQ.inUse.ans,src:['bigquery'],read:BQ.inUse.read,table:'gold.fct_bigquery_action_daily',sql:BQ.inUse.sql,exact:BQ.inUse.rows,view:BQ.inUse.view}]:[]),
 /* ETF, defined once in shared/viz.js */
 {id:'etf-absorption',isNew:true,subject:'etf',form:'Bars',q:'Is the fund still taking in more NEAR than the chain creates?',f:NRR.f.absorb,ans:NRR.ans.absorb,src:['bitwise','sosovalue','nearblocks','rpc'],read:NRR.read.weeks,table:'gold.fct_etf_nrr_daily, gold.fct_supply_daily',sql:NRR.sql.weeks,view:chart(NRR.spec.weeks)},
 {id:'etf-flows',subject:'etf',form:'Waterfall',q:'How much money came in, and is it still coming?',f:NRR.f.flows,ans:NRR.ans.flows,src:['bitwise','sosovalue','rpc'],read:NRR.read.flows,table:'gold.fct_etf_nrr_daily',sql:NRR.sql.flows,view:el=>VZ.flowWaterfall(el),data:()=>({x:ETF.flows.map(r=>r.d),series:[{name:'Net flow',values:ETF.flows.map(r=>r.flow)},{name:'Running total',values:ETF.flows.map(r=>r.cum)}],yFmt:v=>fmt.usd(v)})},
 {id:'etf-value',subject:'etf',form:'Line chart',q:"What have the fund's holders made?",f:NRR.f.value,ans:NRR.ans.value,src:['bitwise','sosovalue'],read:NRR.read.value,table:'gold.fct_etf_nrr_daily',sql:NRR.sql.value,spec:NRR.spec.value,view:chart(NRR.spec.value)},
 {id:'etf-yield',subject:'etf',form:'Ranked bars',q:'What does a share earn in NEAR, and what does holding it cost?',f:NRR.f.yield,ans:NRR.ans.yield,src:['bitwise','rpc','nearblocks'],read:NRR.read.rates,table:'gold.fct_etf_nrr_daily, gold.fct_etf_nrr_chain_daily, gold.fct_net_dilution_daily',sql:NRR.sql.rates,view:NRR.view.rates},
 {id:'etf-size',subject:'etf',form:'Area chart',q:'How big is the fund on NEAR?',f:NRR.f.size,ans:NRR.ans.size,src:['rpc','bitwise','nearblocks'],read:NRR.read.circ,table:'gold.fct_etf_nrr_chain_daily',sql:NRR.sql.circ,view:chart(NRR.spec.circ)},
 {id:'etf-check',subject:'etf',form:'Step lines',q:'Can the fund be checked without taking its word?',f:NRR.f.check,ans:NRR.ans.check,src:['bitwise','rpc','sosovalue','coinbase'],read:NRR.read.check,table:'gold.fct_etf_nrr_daily, gold.fct_etf_nrr_chain_daily',sql:NRR.sql.counts,view:chart(NRR.spec.counts)},
 {id:'etf-tripwires',subject:'etf',form:'Table',q:'What would change this reading?',f:NRR.f.trip,ans:NRR.ans.trip,src:['bitwise','rpc','nearblocks'],read:NRR.read.trip,table:'gold.fct_etf_absorption_daily, gold.fct_thesis_scorecard, gold.fct_etf_nrr_daily, gold.dq_reconciliation, gold.fct_net_dilution_daily',sql:NRR.sql.trip,exact:NRR.rows.trip,view:NRR.view.trip},
 /* Governance */
 {id:'proposals',subject:'governance',form:'Table',q:'What has House of Stake decided, and what has reached the chain?',f:GOV.f.decided,ans:GOV.ans.decided,src:['hos','rpc','registry'],read:GOV.read.decided,table:'gold.fct_governance_decisions',sql:GOV.sql.decided,exact:GOV.rows.decided,view:GOV.view.decided},
 {id:'decision-size',subject:'governance',form:'Line chart',q:'How much do these decisions change the NEAR created each day?',f:GOV.f.size,ans:GOV.ans.size,src:['nearblocks','rpc','registry'],read:GOV.read.minted,table:'gold.fct_supply_daily, gold.fct_net_dilution_daily',sql:'',view:null},
 {id:'vote-to-chain',subject:'governance',form:'Table',q:`How long does a vote take to reach the chain, and when could ${fmt.pct(GOV.capEnd,1)} arrive?`,f:GOV.f.time,ans:GOV.ans.time,src:['hos','rpc','gov','fastnear','registry'],read:GOV.read.dates,table:'gold.fct_governance_decisions, gold.fct_governance_threads, gold.fct_wallet_transfers, gold.fct_governance_proposals',sql:GOV.sql.dates,view:GOV.view.dates},
 {id:'who-decides',subject:'governance',form:'Bars with targets',q:'Who decides?',f:GOV.f.who,ans:GOV.ans.who,src:['hos','rpc'],read:GOV.read.accounts,table:'gold.fct_governance_decisions',sql:GOV.sql.accounts,view:GOV.view.accounts},
 {id:'voting-power',subject:'governance',form:'Line chart',q:'What stands behind the votes, and is it growing?',f:GOV.f.power,ans:GOV.ans.power,src:['rpc','hos'],read:GOV.read.venear,table:'gold.fct_venear_snapshot',sql:'',view:null},
 {id:'governance-tripwires',subject:'governance',form:'Table',q:'What would change this reading?',f:GOV.f.trip,ans:GOV.ans.trip,src:['hos','rpc','nearblocks'],read:GOV.read.trip,table:'gold.fct_governance_decisions, gold.fct_protocol_config, gold.fct_venear_snapshot, gold.fct_thesis_scorecard, gold.fct_governance_proposals',sql:GOV.sql.trip,exact:GOV.rows.trip,view:GOV.view.trip},
 /* Security */
 {id:'stake-map',subject:'security',form:'Treemap',q:'Who could halt the chain?',f:SEC.f.map,ans:SEC.ans.map,src:['rpc'],read:SEC.read.map,table:'gold.fct_validator_epoch, gold.fct_validator_summary',sql:SEC.sql.map,exact:SEC.rows.map,view:SEC.view.map},
 ...(BQ.blocks?[{id:'block-record',isNew:true,subject:'security',form:'Line chart',q:'Has the chain ever stopped?',f:BQ.blocks.f,ans:BQ.blocks.ans,src:['bigquery'],read:BQ.blocks.read,table:'gold.fct_bigquery_chain_daily',sql:BQ.blocks.sql,exact:BQ.blocks.rows,view:BQ.blocks.view}]:[]),
 {id:'concentration',subject:'security',form:'Line chart',q:'Is control concentrating?',f:SEC.f.conc,ans:SEC.ans.conc,src:['rpc'],read:SEC.read.top10,table:'gold.fct_validator_summary',sql:'-- by step',view:null},
 ...(BQ.owners?[{id:'stake-owners',isNew:true,subject:'security',form:'Line chart',q:'Who owns the stake?',f:BQ.owners.f,ans:BQ.owners.ans,src:['bigquery','rpc'],read:BQ.owners.read,table:'gold.fct_bigquery_staking_balance_daily',sql:BQ.owners.sql,exact:BQ.owners.rows,view:BQ.owners.view}]:[]),
 {id:'validator-count',isNew:true,subject:'security',form:'Line chart',q:'Is the validator set shrinking, and does it matter?',f:SEC.f.count,ans:SEC.ans.count,src:['rpc','registry'],read:SEC.read.count,table:'gold.fct_validator_summary, gold.fct_validator_epoch',sql:'-- by step',view:null},
 {id:'stake-stays',isNew:true,subject:'security',form:'Line chart',q:'Does the stake stay when the pay falls?',f:SEC.f.stays,ans:SEC.ans.stays,src:['rpc','nearblocks','registry'],read:SEC.read.stays,table:'gold.fct_validator_summary, gold.fct_net_dilution_daily',sql:'-- by step',view:null},
 {id:'mpc',isNew:true,subject:'security',form:'Step lines',q:'Who could sign for Chain Signatures?',f:SEC.f.mpc,ans:SEC.ans.mpc,src:['rpc'],read:SEC.read.set,table:'gold.fct_mpc_state',sql:'-- by step',view:null},
 /* Data quality */
 {id:'ledger',subject:'quality',form:'Dot strip',q:'How far apart are the sources?',f:`${R.differs} of ${R.total} comparisons between sources fall outside their limit, ${R.independent_differs?`${R.independent_differs} of them`:'none of them'} between independent sources`,read:`Each dot is one comparison of two figures for the same thing, placed by how far apart they are. A dot is red when the gap is beyond the limit set for that check, so a green dot can sit to the right of a red one. ${R.independent_agree} of the ${R.agree} agreements are between independent sources; the other ${R.same_upstream_agree} share an upstream.${R.not_available?` ${R.not_available===1?'One check':dqCap(numWord(R.not_available))+' checks'} could not run on this snapshot, so ${R.not_available===1?'it has':'they have'} no dot.`:''} Select a dot to read it.`,table:'gold.dq_reconciliation',sql:'select check_id, value_a, value_b, diff_pct, tolerance_pct, independence, status\nfrom gold.dq_reconciliation order by status, diff_pct desc;',view:el=>{el.innerHTML=legend([['#00b37a','Within its limit'],['#e5604f','Beyond its limit']])+'<div id="l-s"></div><div class="dq-card" id="l-r" aria-live="polite"></div>';const rows=LC.recon.filter(r=>r.diff_pct!=null);const pick=i=>{$('#l-r').innerHTML=dqCard(rows[i])};pick(0);return VZ.ledgerStrip($('#l-s'),rows,{onPick:pick,height:320})}},
 {id:'disagreements',subject:'quality',form:'Table',q:`Why do the ${numWord(R.differs)} differ?`,f:dqCount('open')?`${dqCap(numWord(dqCount('open')))} of the ${numWord(R.differs)} gaps ${dqCount('open')===1?'is':'are'} unsettled${R.differs>dqCount('open')?`; the other ${numWord(R.differs-dqCount('open'))} ${R.differs-dqCount('open')===1?'is':'are'} accounted for`:''}`:`None of the ${numWord(R.differs)} gaps is unsettled; each is accounted for`,read:`Each row is a comparison beyond its limit, sorted by what kind of gap it is. The kind is this site's reading of the note written for the check, and the note is under each row in full. Each check has its own limit, from ${d3.min(LC.recon,r=>+r.tolerance_pct)}% to ${d3.max(LC.recon,r=>+r.tolerance_pct)}%. Where a row names a year, a repository or a launch day, only that one comparison of the check differs.`,table:'gold.dq_reconciliation',sql:"select * from gold.dq_reconciliation where status = 'differs';",view:el=>{el.innerHTML=dqDiffs();dqOneOpen(el)}},
 ...(BQ.check?[{id:'bigquery-check',isNew:true,subject:'quality',form:'Table',q:'Can the chain counts be checked?',f:BQ.check.f,ans:BQ.check.ans,src:['bigquery','nearblocks','rpc'],read:BQ.check.read,table:'gold.dq_reconciliation',sql:BQ.check.sql,exact:BQ.check.rows,view:BQ.check.view}]:[]),
 {id:'untestable',isNew:true,subject:'quality',form:'Table',q:'What can the data not settle?',f:`${dqCap(numWord(TH.open.length))} of the ${TH.scorecard.length+TH.open.length} claims cannot be settled by the data yet, so they stay off the scorecard`,ans:[String(TH.open.length),`of ${TH.scorecard.length+TH.open.length} claims the data cannot settle yet`],src:['registry'],read:`A claim goes on the scorecard only when the data can settle it. ${dqOpenKinds()} They stay listed here so that their absence from the scorecard is not read as a result: ${numWord(TH.open.filter(c=>c.side==='bear').length)} would count against the long case and ${numWord(TH.open.filter(c=>c.side==='bull').length)} for it.`,table:'gold.fct_thesis_scorecard, gold.dim_claim',sql:`select s.claim, s.side, c.pillar, c.test\nfrom gold.fct_thesis_scorecard s\njoin gold.dim_claim c using (claim_id)\nwhere s.status in ('not_testable', 'not_settled');`,exact:()=>({cols:['claim','side','pillar','test'],rows:TH.open.map(c=>[c.claim,c.side,c.pillar,c.test])}),view:el=>{el.innerHTML=dqOpen()}},
 {id:'method',subject:'quality',form:'Table',q:'How were the claims chosen?',f:'The claims were cut from 29 to 20 on 11 November 2026 by four rules; three were added on 12 November and one on 14 November',ans:[String(DQ_RULES.length),'rules a claim had to pass'],src:['registry'],read:`On 12 November 2026 three claims were added and two were pointed at a different measure. On 13 November the claim on fee growth was moved from a yearly window to quarters, the window the other growth claims read. On 14 November that claim was pointed at the median peer, which the claim on price already read, the hypothesis that Intents volume leads usage was moved to the claims the data cannot settle, and a claim on Intents' share of the chain's transactions was added. The bars were written on 10 to 14 November with the readings in view, so they are round bars for what each claim means, not predictions. Today ${TH.scorecard.length} claims are tested on the <a href="#overview">scorecard</a>${TH.open.length?` and ${numWord(TH.open.length)} cannot be settled (see <a href="#untestable">the question before this one</a>)`:''}. The query lists each bar with the reason written for it.`,table:'gold.dim_claim',sql:`-- Each tested claim with the part of the case it sits on, its bar and the reason written for the bar\nselect claim_id, pillar, side, comparison, threshold, unit, why_this_threshold\nfrom gold.dim_claim\nwhere comparison is not null\norder by pillar, claim_id;`,exact:()=>({cols:['claim_id','pillar','side','comparison','threshold','unit','why_this_threshold'],rows:[...TH.scorecard].sort((a,b)=>d3.ascending(a.pillar,b.pillar)||d3.ascending(a.claim_id,b.claim_id)).map(c=>[c.claim_id,c.pillar,c.side,c.comparison,c.threshold,c.unit,c.why])}),view:el=>{el.innerHTML=dqMethod()}},
 ...(CZH?[{id:'steady',isNew:true,subject:'quality',form:'Step lines',q:'How steady is the count?',f:CZH.f,ans:CZH.ans,src:CZH.src,read:CZH.read.count,table:'gold.fct_thesis_scorecard_daily',sql:'',view:CZH.view.count}]:[]),
];

/* Every analysis also states its short answer and its sources, so the cards, the rail and the logo row generate themselves */
const conf30=scope('confidential','volume_30d')/scope('all','volume_30d');
const capOf=w=>d3.sum(LC.capture.filter(c=>c.time_window===w),c=>c.capture_rate);
const ANS={
 'where-swaps-go':[fmt.pct(conf30,0),'of volume is confidential'],
 'the-bill':[fmt.pct(BILL.fees/BILL.iss,0),`of what 30 days of new NEAR cost, if NEAR's wallets received every fee on Intents; they received ${fmt.usd(BILL.rec)} of ${fmt.usd(BILL.iss)}`],'wallet-check':CHECK.open?[fmt.usd(CHECK.gap,2),`reported by NEAR since ${monthName(CHECK.from)} and not received by its wallets; the wallet count itself checks to ${(+walletChk.diff_pct).toFixed(1)}%`]:[fmt.usd(walletAll),'received by the wallets, counted from chain transfers'],
 'proposals':[String(realProposals.length),'real votes so far'],'stake-map':[String(LC.validators.nakamoto_33),'pools hold a third'],'ledger':[`${R.differs} of ${R.total}`,'comparisons fall outside their limit'],'disagreements':[String(dqCount('open')),`of the ${numWord(R.differs)} gaps ${dqCount('open')===1?'is':'are'} unsettled`],
};
const SRC={
 'where-swaps-go':['nearblocks','dune'],'who-pays':['dune'],'the-bill':['fastnear','revenue','nearblocks','rpc','coinmetrics'],'wallet-check':['fastnear','revenue','defillama','explorer'],
 'proposals':['hos','rpc'],'stake-map':['rpc'],
 'ledger':['defillama','nearblocks','dune','fastnear','rpc','revenue','coinmetrics','coinbase','bitwise','sosovalue'],'disagreements':['defillama','nearblocks','rpc','revenue'],
};
ANALYSES.forEach(a=>{a.ans=a.ans||ANS[a.id];a.src=a.src||SRC[a.id]||[]});

/* Most questions have one chart. A question listed here holds several, as tabs or side by side.
   Its own chart stays first, and each one brings its own key figure, reading, query and sources. */
const MANY_CHARTS=(()=>{
  const conf=scope('confidential','volume_30d'),top=LC.chains30.slice(0,8),ten=d3.sum(LC.chains30,c=>c.vol);
  const kept=d3.sum(LC.wallet30,w=>w.usd),i0=IW.rev.findIndex(v=>v>0);
  const wk=IW.d.slice(i0),wkRev=IW.rev.slice(i0),wkFee=IW.fees.slice(i0);
  return {
   'price':{first:{id:'peers',label:'Against six peers, over a year',key:MKT.key.pricePeers},more:[
    {id:'long',label:"NEAR's price, all of it",key:MKT.key.priceLong,form:'Area chart',read:MKT.read.priceLong,table:'gold.fct_market_daily',sql:'',src:['coinmetrics','coinbase','defillama','nearblocks','registry'],view:null}]},
   'rerating':{first:{id:'fees',label:"On app fees, against the median peer",key:MKT.key.rerate},more:[
    {id:'token',label:'On what reaches the token',key:MKT.key.token,form:'Line chart',read:MKT.read.token,table:'gold.fct_market_daily, gold.fct_supply_daily, gold.fct_revenue_inflows_daily, gold.fct_peer_daily',sql:'',src:['defillama','coinmetrics','nearblocks','rpc','fastnear'],view:null}]},
   'worth':{first:{id:'app-fees',label:'App fees',key:MKT.key.worth('app_fees'),exact:worthRows('app_fees')},more:[
    {id:'app-revenue',label:'Kept by applications',key:MKT.key.worth('app_revenue'),form:'Bubble chart',read:MKT.read.appRevenue,
     table:'gold.fct_valuation_multiples_daily',sql:worthSql('app_revenue'),src:['defillama','coinmetrics','nearblocks','rpc'],exact:worthRows('app_revenue'),view:worthView('app_revenue',[30,100,300],'App revenue a year','revenue')},
    {id:'matrix',label:'Every basis',key:MKT.key.matrix,form:'Rank matrix',read:MKT.read.matrix,table:'gold.fct_valuation_multiples_daily',sql:MKT.sql.matrix,src:['defillama','coinmetrics','nearblocks','rpc'],exact:MKT.rows.matrix,view:MKT.view.matrix},
    {id:'supply',label:'Supply behind the cap',key:MKT.key.supply,form:'Ranked bars',read:MKT.read.supply,table:'gold.fct_peer_daily, gold.fct_peer_supply_readings',sql:MKT.sql.supply,src:['coinmetrics','nearblocks','rpc'],exact:MKT.rows.supply,view:MKT.view.supply}]},
   'rankings':{first:{id:'matrix',label:'Rank on each measure',key:MKT.key.rankMatrix,exact:MKT.rows.rankings},more:[
    {id:'largest-app',label:'The largest application on each chain',key:MKT.key.apps,form:'Ranked bars',read:MKT.read.apps,table:'gold.fct_peer_app_fees_snapshot, gold.fct_peer_daily',sql:MKT.sql.apps,src:['defillama','coinmetrics'],exact:MKT.rows.apps,view:MKT.view.apps}]},
   'fee-growth':{first:{id:'bars',label:'Over a year and over a quarter',key:MKT.key.growth,exact:MKT.rows.growth},more:[
    {id:'ranks',label:'Rank by monthly fees',key:MKT.key.ranks,form:'Rank over time',read:MKT.read.ranks,table:'gold.fct_peer_daily',sql:'--',src:['defillama'],
     view:el=>VZ.bump(el,{x:bump.months,series:bump.series,count:bump.count,fmtTip:m=>new Date(m+'-01T00:00:00Z').toLocaleDateString('en-GB',{month:'short',year:'2-digit',timeZone:'UTC'}),height:380})},
    {id:'compare',label:'Any measure, by week',key:MKT.key.compare,form:'Compare tool',read:MKT.read.compare,table:'gold.fct_peer_daily',sql:'--',src:['defillama','coinmetrics','nearblocks','rpc'],view:el=>VZ.compare(el,{metric:'fees',indexed:true})}]},
   'who-uses':{layout:'stack',first:{id:'table',label:'The busiest contracts',key:USE.key.table},more:[
    {id:'families',label:'Who the transactions are for',key:USE.key.families,form:'Stacked bars',read:USE.read.families,table:'gold.fct_receiver_sample_daily, gold.fct_chain_daily',sql:LC.usage.familiesSql,src:['neardata','nearblocks'],view:USE.view.families},
    ...(BQ.receivers?[{id:'exact',label:'The largest receivers, counted exactly',key:BQ.receivers.key,form:'Ranked bars',read:BQ.receivers.read,table:'gold.fct_bigquery_receiver_daily, gold.fct_bigquery_chain_daily',sql:BQ.receivers.sql,src:['bigquery','registry'],exact:BQ.receivers.rows,view:BQ.receivers.view}]:[])]},
   ...(BQ.traffic&&BQ.senders?{'intents-traffic':{layout:'stack',first:{id:'share',label:"Share of NEAR's transactions",key:BQ.traffic.key,exact:BQ.traffic.rows},more:[
    {id:'senders',label:'Who sends them',key:BQ.senders.key,form:'Line chart',read:BQ.senders.read,table:'gold.fct_bigquery_signer_daily',sql:BQ.senders.sql,src:['bigquery','registry'],exact:BQ.senders.rows,view:BQ.senders.view}]}}:{}),
   ...(BQ.back&&BQ.first?{'come-back':{layout:'stack',first:{id:'again',label:'The share that signed again',key:BQ.back.key,exact:BQ.back.rows},more:[
    {id:'first-time',label:'Accounts signing for the first time',key:BQ.first.key,form:'Bars',read:BQ.first.read,table:'gold.fct_bigquery_signer_cohort_monthly',sql:BQ.first.sql,src:['bigquery'],exact:BQ.first.rows,view:BQ.first.view}]}}:{}),
   ...(BQ.who?{'who-signs':{layout:'stack',first:{id:'newest',label:'The newest day',key:BQ.who.key.newest,exact:BQ.who.rows.newest},more:[
    {id:'days',label:'Every day read',key:BQ.who.key.days,form:'Line chart',read:BQ.who.read.days,table:'gold.fct_bigquery_action_daily, gold.fct_bigquery_contract_daily',sql:BQ.who.sql.days,src:['bigquery'],exact:BQ.who.rows.days,view:BQ.who.view.days}]}}:{}),
   'accounts':{layout:'stack',first:{id:'lines',label:"Active accounts, signers and HOT's callers",key:USE.key.lines},more:[
    {id:'long',label:'Signers since '+D.d[0].slice(0,4),key:USE.key.long,form:'Line chart',read:USE.read.long,table:'gold.fct_chain_daily',sql:'',src:['nearblocks'],view:null}]},
   'volume-and-users':{layout:'stack',first:{id:'lags',label:'Volume and price against usage',key:USE.key.lags},more:[
    {id:'footprint',label:"Intents' own transactions and swaps",key:USE.key.footprint,form:'Line chart',read:USE.read.footprint,table:'gold.fct_usage_quality_daily, gold.fct_dune_intents_swaps_daily',sql:'',src:['nearblocks','dune'],view:null}]},
   'concentration':{layout:'stack',first:{id:'top10',label:'Stake held by the ten largest pools',key:SEC.key.top10},more:[
    {id:'third',label:'Fewest pools that hold over a third',key:SEC.key.third,form:'Step lines',read:SEC.read.third,table:'gold.fct_validator_summary',sql:'',src:['rpc'],view:null}]},
   'mpc':{layout:'stack',first:{id:'set',label:'Signers, and how many a signature needs',key:SEC.key.set},more:[
    {id:'who',label:'The signers today',key:SEC.key.who,form:'Table',read:SEC.read.who,table:'gold.fct_mpc_participants, gold.fct_mpc_operators',sql:SEC.sql.who,src:['rpc','nearblocks'],exact:SEC.rows.who,view:SEC.view.who}]},
   'chain-sigs':{layout:'stack',first:{id:'txns',label:'Transactions a day',key:USE.key.sigTx},more:[
    {id:'callers',label:'Accounts asking for signatures',key:USE.key.sigCallers,form:'Line chart',read:BQ.sig?USE.read.sigCallers.replace('The data here does not show who the callers are.','Who they are is in the next chart.'):USE.read.sigCallers,table:'gold.fct_chain_signatures_daily',sql:'',src:['nearblocks'],view:null},
    ...(BQ.sig?[{id:'who',label:'Who calls the contract',key:BQ.sig.key,form:'Ranked bars',read:BQ.sig.read,table:'gold.fct_bigquery_caller_daily, gold.fct_mpc_participants',sql:BQ.sig.sql,src:['bigquery','registry','rpc'],exact:BQ.sig.rows,view:BQ.sig.view}]:[])]},
   'market-share':{layout:'stack',first:{id:'quarter',label:'The last three months against the three before',key:`Intents ${sgnPct(msQ.i)}, the six chains ${sgnPct(msQ.p)}`,exact:()=>({cols:['from_month','to_month','intents_usd','peers_dex_usd','intents_over_peers'],rows:[MSQ.then,MSQ.now].map(q=>[q.m0,q.m1,q.i,q.p,q.s])})},more:[
    {id:'share',label:'Share of the market, by month',key:`${fmt.pct(MS.ratio[msN],1)} in ${monthName(MS.m[msN])}`,form:'Line chart',
     read:`Intents volume in each full month over the six chains' DEX volume. It is a yardstick, not a market definition: Intents swaps cross chains, and those venues mostly trade within one. ${msYearNote}`,table:'gold.fct_intents_daily, gold.fct_peer_daily',sql:`with i as (\n  select date_trunc('month', date_day) as month, sum(volume_usd) as intents_usd\n  from gold.fct_intents_daily group by 1\n), p as (\n  select date_trunc('month', date_day) as month, sum(dex_volume_usd) as peers_dex_usd\n  from gold.fct_peer_daily where chain_id <> 'near' group by 1\n)\nselect month, intents_usd / peers_dex_usd as share\nfrom i join p using (month)\nwhere month between date '${MS.m[0]}' and date '${MS.m[msN]}'\norder by 1;`,view:chart(()=>({type:'line',x:MS.m,series:[{name:"Share of six chains' DEX volume",values:MS.ratio,color:'--chart-2',area:true}],yFmt:v=>fmt.pct(v,1),tipFmt:v=>fmt.pct(v,2),tipDate:fmt.month,height:300})),src:['revenue','defillama']},
    {id:'index',label:'Both, indexed',key:`Intents ${(MS.intents[msN]/MS.intents[msY]*100).toFixed(0)}, the six chains ${(MS.peers[msN]/MS.peers[msY]*100).toFixed(0)}`,form:'Line chart',
     read:`Both series are set to 100 in ${fmt.month(MS.m[msY])}. A share can rise because the top grows or because the bottom shrinks${MS.intents[msN]>MS.intents[msY]&&MS.peers[msN]<MS.peers[msY]?', and here both happened':''}: Intents volume went from ${fmt.usd(MS.intents[msY])} to ${fmt.usd(MS.intents[msN])} a month, and the six chains' DEX volume from ${fmt.usd(MS.peers[msY])} to ${fmt.usd(MS.peers[msN])}.`,
     table:'gold.fct_intents_daily, gold.fct_peer_daily',sql:`with i as (\n  select date_trunc('month', date_day) as month, sum(volume_usd) as intents_usd\n  from gold.fct_intents_daily group by 1\n), p as (\n  select date_trunc('month', date_day) as month, sum(dex_volume_usd) as peers_dex_usd\n  from gold.fct_peer_daily where chain_id <> 'near' group by 1\n)\nselect month,\n       100 * intents_usd / first(intents_usd) over (order by month) as intents_index,\n       100 * peers_dex_usd / first(peers_dex_usd) over (order by month) as peers_index\nfrom i join p using (month)\nwhere month between date '${MS.m[msY]}' and date '${MS.m[msN]}'\norder by 1;`,src:['revenue','defillama'],
     view:chart(()=>({type:'line',x:MS.m.slice(msY),series:[{name:'Intents volume',values:MS.intents.slice(msY).map(v=>v/MS.intents[msY]*100),color:'--chart-2',label:'Intents'},{name:"Six chains' DEX volume",values:MS.peers.slice(msY).map(v=>v/MS.peers[msY]*100),color:'--chart-3',label:'Six chains'}],endLabels:true,yFmt:v=>v.toFixed(0),tipFmt:v=>v.toFixed(0),tipDate:fmt.month,height:280}))}]},
   'how-confidential':{layout:'stack',first:{id:'split',label:'Public and confidential',key:`${fmt.pct(ueNow.confidential,0)} confidential in ${monthName(ueNow.m)}${ueCur.complete?'':`, ${fmt.pct(ueCur.confidential,0)} so far in ${monthName(ueCur.m)}`}`},more:[
    {id:'fee',label:'Fee charged across the switch',key:SW?`${SW.fig} per $10,000 from the switch, $${SW.before.toFixed(2)} before`:'Fee per $10,000 swapped',form:'Line chart',
     read:`Fees over volume across all routes, per $10,000 swapped.${SW?` The mark is ${fmt.date(SW.day)}, the first day more than four-fifths of volume settled confidentially. Over the ${SW.n} days from then the fee was ${SW.fig}, against $${SW.before.toFixed(2)} over the 30 days before, so what is charged has ${SW.held?'held through the switch so far':'fallen since the switch'}.`:''} Fees and volume are NEAR's own figures; what its wallets receive can be read on chain.`,
     table:'gold.fct_intents_daily',sql:`select date_day,\n       10000 * fees_usd / volume_usd as fee_per_10k_usd\nfrom gold.fct_intents_daily\nwhere not is_fee_revenue_provisional and date_day >= date '${FE.d[0]}'\norder by 1;`,src:['revenue'],
     view:chart(()=>({type:'line',x:FE.d,series:[{name:'Fee per $10,000 swapped',values:FE.d.map((_,i)=>fePer([i])),color:'#00a874'}],marks:feMarks,yFmt:v=>'$'+v.toFixed(0),tipFmt:v=>'$'+v.toFixed(2),height:280}))},
    {id:'checks',label:'What can still be checked from outside',key:`Revenue on chain, within ${fmt.pct(walletGap,1)}`,form:'Table',
     read:`What an outsider can count without relying on a figure NEAR publishes about itself. NearBlocks reads the public chain, so it sees public routes only. The Explorer is NEAR's own service, but it lists every 1Click swap, public or confidential, so its senders are the one count of users that did not fall with the switch.`,
     table:'gold.fct_intents_daily, gold.fct_intents_1click_daily, gold.fct_bigquery_receiver_daily, gold.fct_thesis_scorecard',sql:`-- What an outsider can still count, by month: NearBlocks sees public routes only, the Explorer sees 1Click only\nselect date_trunc('month', d.date_day) as month,\n       avg(d.public_swaps) as nearblocks_swaps_a_day,\n       avg(d.public_accounts) as nearblocks_accounts_a_day,\n       avg(o.senders) as oneclick_senders_a_day,\n       sum(least(d.public_volume_usd, d.volume_usd)) / sum(d.volume_usd) as public_part_of_volume\nfrom gold.fct_intents_daily d\nleft join gold.fct_intents_1click_daily o using (date_day)\nwhere d.date_day between date '${oPrev.m}' and date '${LC.asOf}'\ngroup by 1\norder by 1;\n\n-- Transactions the Intents contract received, counted from the public chain\nselect date_trunc('month', date_day) as month,\n       avg(txns) as transactions_a_day\nfrom gold.fct_bigquery_receiver_daily\nwhere receiver_account_id = 'intents.near'\n  and date_day between date '${oPrev.m}' and date '${LC.asOf}'\ngroup by 1\norder by 1;\n\n-- The gap between the wallets' receipts and reported revenue\nselect value\nfrom gold.fct_thesis_scorecard\nwhere claim_id = 'revenue_reaches_the_wallets';`,src:['fastnear','nearblocks','explorer','dune','bigquery'],
     exact:()=>({cols:['what','seen_from_outside','reading'],rows:outsideRows().map(r=>[r[0],r[2],r[3].replace(/<[^>]+>/g,'')])}),
     view:el=>{el.innerHTML=`<p class="chk-lead">${SW?`Since ${dm(SW.day)} most volume settles confidentially`:'Part of the volume settles confidentially'}, so this shows how far each figure on this page can still be checked.<span class="chk-key"><span class="stamp holds">By anyone, on chain</span><span class="stamp pending">Only in part</span><span class="stamp risk">Not at all: NEAR's figure alone</span></span></p><div class="tw"><table class="t chk"><thead><tr><th>What</th><th>Seen from outside</th><th>Reading</th></tr></thead><tbody>${outsideRows().map(r=>`<tr><td>${r[0]}</td><td><span class="stamp ${r[1]}">${r[2]}</span></td><td>${r[3]}</td></tr>`).join('')}</tbody></table></div>`}}]},
   'intents-volume':{first:{id:'swaps',label:'Swaps and their size',key:SWM.ago?`${fmt.compact(SWM.now.swaps)} swaps in ${monthName(SWM.now.m)}, ${fmt.compact(SWM.ago.swaps)} a year earlier`:`${fmt.compact(SWM.now.swaps)} swaps in ${monthName(SWM.now.m)}`},more:[
    {id:'volume',label:'Volume',key:`${fmt.usd(LC.vol30,2)} in the 30 days to ${dm(LC.asOf)}`,form:'Bars',
     read:'Volume across all routes. Drag the handles under the chart to zoom.',
     table:'gold.fct_intents_daily',sql:"select date_trunc('week', date_day) wk, sum(volume_usd)\nfrom gold.fct_intents_daily group by 1 order by 1;",src:['revenue','defillama'],
     view:chart(()=>{const f=flows(IW.d,IW.vol);return{type:'bar',x:f.x,series:[{name:'Volume',values:f.v,color:'--chart-2'}],yFmt:v=>fmt.usd(v,0),tipFmt:fmt.usd,tipDate:wk,height:330,zoom:true}})},
    {id:'bands',label:`1Click swaps by size, ${monthName(TH.oneclickMonth)}`,key:`${fmt.pct(szBig('swaps'),1)} of swaps, ${fmt.pct(szBig('usd'),0)} of volume`,exact:()=>({cols:['size_band','swaps','volume_usd'],rows:BANDS.map(([b])=>[b,szOf(b,'swaps'),szOf(b,'usd')])}),form:'Stacked columns',
     read:`Finished 1Click swaps in ${monthName(TH.oneclickMonth)}, split by size, counted once by number and once by dollars. Most swaps are small and most of the volume is not: ${fmt.int(szOf('under_100','swaps'))} swaps were under $100, and ${fmt.int(szOf('100k_and_over','swaps'))} were $100,000 or more.`,table:'gold.fct_intents_1click_size_daily',sql:`select size_band, sum(swaps) as swaps, sum(amount_in_usd) as volume_usd\nfrom gold.fct_intents_1click_size_daily\nwhere is_in_daily_run and date_trunc('month', date_day) = date '${TH.oneclickMonth}'\ngroup by 1\norder by 3;`,view:el=>VZ.stackColumns(el,[['Swaps, by number','swaps'],['Volume, by dollars','usd']].map(([title,k])=>({title,segments:BANDS.slice().reverse().map(([b,label,color])=>({label,value:szOf(b,k),color}))})),{height:360}),src:['explorer']},
    {id:'big',label:'1Click swaps of $10,000 or more',key:`${fmt.pct(lastOf(SZM.usd_10k),0)} of volume from swaps of $10,000 or more`,form:'Line chart',
     read:`The share of 1Click volume, and of 1Click swaps, that came from swaps of $10,000 or more. The volume share has stayed between ${fmt.pct(d3.min(SZM.usd_10k.slice(szFrom)),0)} and ${fmt.pct(d3.max(SZM.usd_10k.slice(szFrom)),0)} since ${fmt.month(SZM.m[szFrom])}.`,
     table:'gold.fct_intents_1click_size_daily',sql:`select date_trunc('month', date_day) as month,\n       sum(amount_in_usd) filter (where size_band in ('10k_to_100k', '100k_and_over'))\n         / sum(amount_in_usd) as share_of_volume,\n       sum(swaps) filter (where size_band in ('10k_to_100k', '100k_and_over'))\n         / sum(swaps) as share_of_swaps\nfrom gold.fct_intents_1click_size_daily\nwhere is_in_daily_run and date_day >= date '${SZM.m[szFrom]}'\n  and date_day < date '${TH.oneclickMonth}' + interval 1 month\ngroup by 1\norder by 1;`,src:['explorer'],
     view:chart(()=>({type:'line',x:SZM.m.slice(szFrom),series:[{name:'Share of volume',values:SZM.usd_10k.slice(szFrom),color:'#1f3f9e',label:'Volume'},{name:'Share of swaps',values:SZM.swaps_10k.slice(szFrom),color:'--chart-3',label:'Swaps'}],endLabels:true,yFmt:v=>fmt.pct(v,0),tipFmt:v=>fmt.pct(v,1),tipDate:fmt.month,height:280}))}]},
   'which-volume-pays':{layout:'stack',first:{id:'shares',label:'Share of volume, share of fees',key:`${fmt.pct(lastOf(PAY.vol),0)} of volume, ${fmt.pct(lastOf(PAY.fee),0)} of fees in ${monthName(lastOf(PAY.m))}`},more:[
    {id:'rates',label:'Fee per $10,000 on each',key:`$${lastOf(PAY.oc).toFixed(0)} through 1Click, $${lastOf(PAY.rest).toFixed(2)} on the rest`,form:'Line chart',
     read:`Fees per $10,000 swapped in each full month: on the volume that came through 1Click, and on the rest, which is all fees less 1Click's over all volume less 1Click's. Where that difference falls below zero it is drawn as zero. The data here does not show what the fees outside 1Click are charged for.`,
     table:'gold.fct_intents_unit_economics_monthly, gold.fct_intents_channel_economics_monthly',sql:paySql('       10000 * o.oneclick_fees_usd / o.oneclick_usd as oneclick_fee_per_10k_usd,\n       greatest(10000 * (u.fees_usd - o.oneclick_fees_usd) / (u.volume_usd - o.oneclick_usd), 0) as rest_fee_per_10k_usd'),src:['explorer','revenue'],
     view:chart(()=>({type:'line',x:PAY.m,series:[{name:'Through 1Click',values:PAY.oc,color:'--chart-2',label:'1Click'},{name:'The rest of the volume',values:PAY.rest,color:'#d97f2e',label:'The rest'}],endLabels:true,yFmt:v=>'$'+v.toFixed(0),tipFmt:v=>'$'+v.toFixed(2),tipDate:fmt.month,height:280}))}]},
   'revenue-drivers':{first:{id:'bridge',label:'What drove revenue',key:`${signedUsd(QR.span)} quarter on quarter`,exact:()=>({cols:['from_month','to_month','revenue_usd','oneclick_volume_usd','oneclick_fee_rate','all_fees_over_oneclick_fees','share_of_fees_received'],rows:[QR.then,QR.now].map(s=>[s.m0,s.m1,s.rev,s.vol,s.rate,s.other,s.share])})},more:[
    {id:'received',label:'Fee charged and fee received',key:`$${(ueNow.take*1e4).toFixed(2)} of $${(ueNow.fee_rate*1e4).toFixed(2)} received in ${monthName(ueNow.m)}`,form:'Stacked bars',
     read:`The whole bar is the fee charged across all routes per $10,000 swapped, and the green part is what NEAR's wallets received. The fee charged has stayed between $${d3.min(keptBps).toFixed(0)} and $${d3.max(keptBps).toFixed(0)} since ${fmt.month(keptM[0].m)}${d3.max(keptM,u=>u.capture)/d3.min(keptM,u=>u.capture)>d3.max(keptBps)/d3.min(keptBps)?", so what the wallets receive per $10,000 has moved mostly with NEAR's share of fees":''}. The data here does not show who received the rest.`,
     table:'gold.fct_intents_unit_economics_monthly',sql:`select month_start,\n       net_take_rate * 10000 as received_per_10k_usd,\n       (fee_rate - net_take_rate) * 10000 as rest_per_10k_usd\nfrom gold.fct_intents_unit_economics_monthly\nwhere is_month_complete and month_start >= date '${keptM[0].m}'\norder by 1;`,src:['revenue','defillama'],
     view:chart(()=>({type:'stack',x:keptM.map(u=>u.m),series:[{name:"Received by NEAR's wallets",values:keptM.map(u=>u.take*1e4),color:'#00a874'},{name:'The rest of the fee',values:keptM.map(u=>(u.fee_rate-u.take)*1e4),color:'#d97f2e'}],yFmt:v=>'$'+v.toFixed(0),tipFmt:v=>'$'+v.toFixed(2),tipDate:fmt.month,height:300}))},
    {id:'weeks',label:'Week by week',key:`$${bpsNow.toFixed(2)} per $10,000 received, against $${bpsSummer.toFixed(2)} from June to August`,form:'Bubble scatter',
     read:`Each bubble is a week, sized by fees and coloured from old to recent. Each diagonal is one rate: revenue per $10,000 of volume across all routes. The median week was $${bpsSummer.toFixed(2)} from June to August 2026, and $${bpsNow.toFixed(2)} over the last six weeks.`,
     table:'gold.fct_intents_daily',sql:"select date_trunc('week', date_day) wk, sum(volume_usd), sum(revenue_usd)\nfrom gold.fct_intents_daily group by 1 order by 1;",src:['revenue','defillama'],
     view:takeView}]},
   'who-pays':{first:{id:'months',label:'By month',key:`${chName(CH.top)} ${fmt.pct(CH.share(CH.top,CH.last),0)} in ${monthName(CH.last)}`},more:[
    {id:'prices',label:'What each partner charges',key:`${chLabel(CP.top.referral)} ${per10k(CP.top.bps)} per $10,000 and all the others ${per10k(CP.restBps)}`,form:'Bubble chart',
     read:`Each bubble is a partner in ${monthName(TH.oneclickMonth)}: across, the volume it sent through 1Click; up, the app fee it charged per $10,000; its size, its fees. ${CP.small?`The ${fmt.int(CP.small)} partners under 1% of the month's volume are one bubble. `:''}${chLabel(CP.top.referral)} sent ${fmt.pct(CP.top.volShare,0)} of the volume and charged ${per10k(CP.top.bps)} per $10,000 on it, against ${per10k(CP.restBps)} across all the others${CP.top.bps>CP.restBps?', so its share of fees exceeds its share of volume':''}.${TH.feesToNear>0?` ${fmt.pct(TH.feesToNear,1)} of the month's app fees went straight to NEAR's revenue wallets.`:''}`,
     table:'gold.fct_intents_channel_economics_monthly',sql:`with in_month as (\n  select referral, volume_usd, app_fee_usd, share_of_volume\n  from gold.fct_intents_channel_economics_monthly\n  where month_start = date '${TH.oneclickMonth}'\n)\nselect case when share_of_volume >= 0.01 then referral else 'other' end as partner,\n       count(*) as partners,\n       sum(volume_usd) as volume_usd,\n       sum(app_fee_usd) as app_fee_usd,\n       10000 * sum(app_fee_usd) / sum(volume_usd) as app_fee_per_10k_usd\nfrom in_month\ngroup by 1\norder by 3 desc;`,src:['explorer'],
     exact:()=>({cols:['partner','partners','volume_usd','app_fee_usd','app_fee_per_10k_usd'],rows:CP.rows.map(r=>[r.referral,r.channels,r.vol,r.fees,r.bps])}),
     view:el=>VZ.bubbles(el,{points:CP.rows.map(r=>({name:chLabel(r.referral),x:r.vol,y:r.bps,size:cpSize(r.fees),color:cpHue(r.referral),on:r.referral===CP.top.referral,pos:r.referral===CP.top.referral?'left':'top',tip:`<div class="lcc-tip-head">${chLabel(r.referral)}${r.channels>1?`, ${fmt.int(r.channels)} partners`:''}</div><div class="lcc-tip-row"><span>Volume</span><b>${fmt.usd(r.vol)}</b></div><div class="lcc-tip-row"><span>App fees</span><b>${fmt.usd(r.fees)}</b></div><div class="lcc-tip-row"><span>App fee per $10,000</span><b>${per10k(r.bps)}</b></div>`})),lines:[],xLabel:'Volume sent through 1Click',yLabel:'App fee per $10,000 swapped',height:440,dropCrowded:true,fmtX:fmt.usd,fmtY:v=>`$${+v.toPrecision(2)}`})},
    {id:'breadth',label:'Partners paying $10,000 or more',key:`${lastOf(ccPaying)} in ${monthName(lastOf(CC.m))}, ${ccPaying[ccFrom]} in ${fmt.month(CC.m[ccFrom])}`,form:'Bars',
     read:`The number of partners that charged at least $10,000 of app fees in a month; swaps that name no partner are left out. ${fmt.int(lastOf(ccNamed))} partners sent a finished swap in ${monthName(lastOf(CC.m))}, against ${fmt.int(ccNamed[ccFrom])} in ${fmt.month(CC.m[ccFrom])}. ${ccMore?'More partners pay':'No more partners pay than then'}, ${ccMore===!ccTopFell?'but':'and'} the largest one's share of fees has ${ccTopFell?'fallen':'not fallen'}.`,
     table:'gold.fct_intents_channel_economics_monthly',sql:`select month_start,\n       count(*) filter (where app_fee_usd >= 10000) as partners_paying_10k\nfrom gold.fct_intents_channel_economics_monthly\nwhere is_month_complete and month_start >= date '${CC.m[ccFrom]}'\n  and referral <> '(none)'\ngroup by 1\norder by 1;`,src:['explorer'],
     view:chart(()=>({type:'bar',x:CC.m.slice(ccFrom),series:[{name:'Partners paying $10,000 or more',values:ccPaying.slice(ccFrom),color:'--chart-2'}],yFmt:v=>v.toFixed(0),tipFmt:v=>String(v),tipDate:fmt.month,height:280}))},
    {id:'alltime',label:"All time, NEAR's dashboard",key:`${chLabel(LC.channels[0].referral)} ${fmt.pct(LC.channels[0].share,0)} of fees listed by partner`,form:'Ranked bars',
     read:`All-time fees by partner, as NEAR's dashboard lists them. This list was read on ${dm(LC.windows.duneRead)} and is not updated daily.${LC.channelBucket?` NEAR's list also holds ${fmt.usd(LC.channelBucket)} under "confidential intents", which is a way of settling and not a partner, so it is left out of this ranking.`:''}`,
     table:'gold.fct_intents_fee_channels',sql:`select referral as partner, fees_usd,\n       fees_usd / sum(fees_usd) over () as share_of_listed_fees\nfrom gold.fct_intents_fee_channels\nwhere referral <> 'confidential intents'\norder by fees_usd desc limit 8;`,src:['dune'],
     view:el=>{hbars(el,LC.channels.map(c=>({label:chLabel(c.referral),value:c.fees_usd})),{fmtV:v=>fmt.usd(v),emphasis:chLabel(LC.channels[0].referral),color:'--chart-3',labelWidth:190})}}]},
   'where-swaps-go':{first:{id:'groups',label:'All routes, by asset',key:`Stablecoins ${fmt.pct(AGM.now.stables,0)} in ${monthName(AGM.now.m)}${AGM.ago?`, ${fmt.pct(AGM.ago.stables,0)} a year earlier`:''}`},more:[
    {id:'sides',label:`1Click, by chain and asset, ${monthName(TH.oneclickMonth)}`,key:`${VZ.nameOf(sideLead[0])} leads at ${fmt.usd(sideLead[1])}`,exact:()=>({cols:['blockchain','symbol','volume_usd'],rows:TH.oneclickSides.map(r=>[r.chain,r.symbol,r.vol])}),form:'Treemap',
     read:`Boxes are sized by finished 1Click volume in ${monthName(TH.oneclickMonth)}. Each swap counts half on the asset sold and half on the asset bought, so the boxes add up to the month's volume. 1Click carried ${fmt.pct(chCover,0)} of all Intents volume that month, and the rest is split by chain and asset on NEAR's dashboard, but not by pair. The first tab has that split for every route.`,table:'gold.fct_intents_1click_pair_daily',sql:`with sides as (\n  select origin_blockchain as blockchain, origin_symbol as symbol, amount_in_usd\n  from gold.fct_intents_1click_pair_daily\n  where is_in_daily_run and date_trunc('month', date_day) = date '${TH.oneclickMonth}'\n  union all\n  select destination_blockchain, destination_symbol, amount_in_usd\n  from gold.fct_intents_1click_pair_daily\n  where is_in_daily_run and date_trunc('month', date_day) = date '${TH.oneclickMonth}'\n)\nselect blockchain, symbol, sum(amount_in_usd) / 2 as volume_usd\nfrom sides\ngroup by 1, 2\norder by 3 desc;`,view:el=>VZ.treemap(el,sidesTree(),{height:500}),src:['explorer']},
    {id:'corridors',label:'1Click, from chain to chain',key:COR.top.map(p=>`${p.name} ${fmt.pct(p.part,0)}`).join(', ')||'1Click volume by route',form:'Flow diagram',
     read:`Finished 1Click swaps in ${monthName(TH.oneclickMonth)}: on the left the chain of the asset sold, on the right the chain bought, each band as wide as its volume. Chains under 5% of the month's volume at both ends are one group.${COR.top.length>1?` ${COR.top[0].name}, both ways, carried ${fmt.pct(COR.top[0].part,0)} of the volume, and ${COR.top[1].name} ${fmt.pct(COR.top[1].part,0)}.`:''}${TH.corridorSame>0?` Swaps that start and end on one chain were ${fmt.pct(TH.corridorSame,0)}.`:''} 1Click carried ${fmt.pct(chCover,0)} of all Intents volume that month, so this maps that part only.`,
     table:'gold.fct_intents_1click_pair_daily',sql:`with p as (\n  select coalesce(origin_blockchain, 'unknown') as origin,\n         coalesce(destination_blockchain, 'unknown') as destination, amount_in_usd\n  from gold.fct_intents_1click_pair_daily\n  where is_in_daily_run and date_trunc('month', date_day) = date '${TH.oneclickMonth}'\n), ends as (\n  select origin as blockchain, sum(amount_in_usd) as usd from p group by 1\n  union all\n  select destination, sum(amount_in_usd) from p group by 1\n), large as (\n  select blockchain from ends group by 1\n  having max(usd) >= 0.05 * (select sum(amount_in_usd) from p)\n)\nselect case when origin in (select blockchain from large) then origin else 'other' end as from_chain,\n       case when destination in (select blockchain from large) then destination else 'other' end as to_chain,\n       sum(amount_in_usd) as volume_usd\nfrom p\ngroup by 1, 2\norder by 3 desc;`,src:['explorer'],
     exact:()=>({cols:['from_chain','to_chain','volume_usd'],rows:COR.rows.map(r=>[r.o,r.d,r.vol])}),
     view:el=>VZ.sankey(el,{nodes:[...COR.from.map(c=>({name:corName(c),color:corHue(c)})),...COR.to.map(c=>({name:corName(c)+'\u200b',color:corHue(c)}))],links:COR.rows.map(r=>({source:corName(r.o),target:corName(r.d)+'\u200b',value:r.vol})),height:480,iterations:0,room:112})},
    {id:'months',label:'1Click, over time',key:`Zcash ${fmt.pct(lastOf(MIX.zec),0)} in ${monthName(TH.oneclickMonth)}, ${fmt.pct(SCV('zcash_is_on_a_fifth_of_volume'),1)} over three months; Bitcoin ${fmt.pct(lastOf(MIX.btc),0)}`,form:'Line chart',
     read:`The share of 1Click volume with Zcash on one side, with Bitcoin on one side, and swapped from one stablecoin to another. Zcash was on ${fmt.pct(MIX.zec[mixFrom],0)} of volume in ${fmt.month(MIX.m[mixFrom])}, the first month with over $500M of volume. A swap between Zcash and Bitcoin counts in both lines.`,
     table:'gold.fct_intents_1click_pair_daily',sql:`select date_trunc('month', date_day) as month,\n       sum(amount_in_usd) filter (where origin_symbol = 'ZEC' or destination_symbol = 'ZEC')\n         / sum(amount_in_usd) as zcash_share,\n       sum(amount_in_usd) filter (where origin_blockchain = 'btc' or destination_blockchain = 'btc')\n         / sum(amount_in_usd) as bitcoin_share,\n       sum(amount_in_usd) filter (where origin_symbol in (${STABLES}) and destination_symbol in (${STABLES}))\n         / sum(amount_in_usd) as stablecoin_to_stablecoin_share\nfrom gold.fct_intents_1click_pair_daily\nwhere is_in_daily_run and date_day >= date '${MIX.m[mixFrom]}'\n  and date_day < date '${TH.oneclickMonth}' + interval 1 month\ngroup by 1\norder by 1;`,src:['explorer'],
     view:chart(()=>({type:'line',x:MIX.m.slice(mixFrom),series:[{name:'Zcash on one side',values:MIX.zec.slice(mixFrom),color:'#e0a02a',label:'Zcash'},{name:'Bitcoin on one side',values:MIX.btc.slice(mixFrom),color:'#0f9a8a',label:'Bitcoin'},{name:'Stablecoin to stablecoin',values:MIX.stables.slice(mixFrom),color:'--chart-2',label:'Stablecoins'}],endLabels:true,yFmt:v=>fmt.pct(v,0),tipFmt:v=>fmt.pct(v,1),tipDate:fmt.month,height:300}))}]},
   'wallet-check':{layout:'stack',first:{id:'totals',label:"Reported revenue against the wallets' receipts",key:CHECK.open?`${fmt.usd(CHECK.gap,2)} apart since ${monthName(CHECK.from)}`:`${fmt.pct(Math.abs(CHECK.all),1)} apart in all`},more:[
    {id:'checks',label:'The checks, side by side',key:`${CHECKS.filter(r=>r.ok).length} agree, ${CHECKS.filter(r=>!r.ok).length} ${CHECKS.filter(r=>!r.ok).length===1?'does':'do'} not`,form:'Table',
     read:`Each row sets two figures for the same thing side by side. A check counts for more when its two figures come from two sources: DefiLlama's revenue comes from NEAR's own query of the wallets, so its match with the transfers confirms the count and nothing more.`,
     table:'gold.dq_reconciliation, gold.fct_revenue_page_monthly, gold.fct_wallet_transfers, gold.fct_intents_1click_fee_recipient_daily',src:['fastnear','revenue','defillama','explorer'],
     sql:`-- The checks of the revenue figure: the two figures compared and how far apart they are
with paid as (
  select date_trunc('month', date_day) as month, sum(case when asset_id = 'nep141:17208628f84f5d6ad33f0da3bbbeb27ffcb398eac501a31bd6ad2011e36133a1' then amount_token else amount_usd end) as usd
  from gold.fct_wallet_transfers
  where account_id in (select distinct account_id from gold.fct_revenue_inflows_daily)
    and direction = 'in' and counterparty_id = 'intents.near'
    and asset_id in ('native:near', 'nep141:wrap.near', 'nep141:17208628f84f5d6ad33f0da3bbbeb27ffcb398eac501a31bd6ad2011e36133a1')
    and date_day <= date '${LC.asOf}'
  group by 1
), lines as (
  select date_trunc('month', date_day) as month, sum(fee_usd) as usd
  from gold.fct_intents_1click_fee_recipient_daily
  where is_in_daily_run and recipient in (select distinct account_id from gold.fct_revenue_inflows_daily)
  group by 1
)
select 'transfers_against_defillama' as check_name, value_b as first_figure, value_a as second_figure, diff_pct / 100 as apart
from gold.dq_reconciliation where check_id = 'intents_revenue_all_time_defillama_vs_wallets'
union all
select 'wallet_table_against_transfers', sum(value_a), sum(value_b), max(diff_pct) / 100
from gold.dq_reconciliation where check_id = 'intents_revenue_near_page_wallets_vs_transfers'${CHECK.lines?`
union all
select 'fee_lines_against_receipts', l.usd, p.usd, abs(1 - l.usd / p.usd)
from (select sum(usd) as usd from lines where month between date '${CHECK.first}' and date '${CHECK.lines.to}') l,
     (select sum(usd) as usd from paid where month between date '${CHECK.first}' and date '${CHECK.lines.to}') p`:''}${CHECK.open?`
union all
select 'near_series_against_receipts', b.usd, p.usd, 1 - p.usd / b.usd
from (select sum(revenue_usd) as usd from gold.fct_revenue_page_monthly where month_start >= date '${CHECK.from}') b,
     (select sum(usd) as usd from paid where month >= date '${CHECK.from}') p`:''};`,
     exact:()=>({cols:['check_name','first_figure','second_figure','apart','agrees','what_it_shows'],rows:CHECKS.map(r=>[r.id,r.a,r.b,r.apart,r.ok,r.note])}),view:checksView}]},
   'issuance-share':{layout:'stack',first:{id:'share',label:'Received and burned, as shares of the NEAR created',key:`${fmt.pct(DN.offset_share,1)} in ${N30}`},more:[
    {id:'index',label:IDX.record?'Why a record month paid for less':'Dollars, price and NEAR received',key:`${fmt.month(IDX.months[0])} = 100. ${monthName(IDX.last)}: dollars ${Math.round(IDX.usd[IDX.n])}, price ${Math.round(IDX.price[IDX.n])}, NEAR ${Math.round(IDX.near[IDX.n])}`,form:'Line chart',
     read:IDX.read,table:'gold.fct_wallet_transfers, gold.fct_revenue_inflows_daily, gold.fct_market_daily',src:['fastnear','coinmetrics'],
     sql:`-- By month: the dollars NEAR's wallets received, NEAR's average price and the NEAR they received,
-- each set to 100 in ${fmt.month(IDX.months[0])}
with paid as (
  select date_trunc('month', date_day) as month, sum(case when asset_id = 'nep141:17208628f84f5d6ad33f0da3bbbeb27ffcb398eac501a31bd6ad2011e36133a1' then amount_token else amount_usd end) as usd
  from gold.fct_wallet_transfers
  where account_id in (select distinct account_id from gold.fct_revenue_inflows_daily)
    and direction = 'in' and counterparty_id = 'intents.near'
    and asset_id in ('native:near', 'nep141:wrap.near', 'nep141:17208628f84f5d6ad33f0da3bbbeb27ffcb398eac501a31bd6ad2011e36133a1')
  group by 1
), got as (
  select date_trunc('month', date_day) as month, sum(received_near) as near
  from gold.fct_revenue_inflows_daily group by 1
), px as (
  select date_trunc('month', date_day) as month, avg(price_usd) as price
  from gold.fct_market_daily group by 1
)
select month,
       100 * usd / first_value(usd) over (order by month) as dollars_received,
       100 * price / first_value(price) over (order by month) as average_price,
       100 * near / first_value(near) over (order by month) as near_received
from paid
join got using (month)
join px using (month)
where month between date '${IDX.months[0]}' and date '${IDX.last}'
order by 1;`,
     view:chart(()=>({type:'line',x:IDX.months,series:[{name:'Dollars received',values:IDX.usd,color:'#00a874',label:'Dollars'},{name:"NEAR's average price",values:IDX.price,color:'#ff9b54',label:'Price'},{name:'NEAR received',values:IDX.near,color:'#3f6fe8',label:'NEAR'}],endLabels:true,yFmt:v=>v.toFixed(0),tipFmt:v=>v.toFixed(0),tipDate:fmt.month,height:300}))}]},
   'supply-curve':{first:{id:'new-near',label:'Created or unlocked',key:SUP.key.newNear},more:[
    {id:'rate',label:'Issuance rate',key:SUP.key.rate,form:'Line chart',read:SUP.read.rate,table:'gold.fct_net_dilution_daily',sql:'',src:['nearblocks','rpc'],view:null}]},
   'treasury-share':{layout:'stack',first:{id:'balance',label:'What treasury.near holds',key:SUP.key.balance},more:[
    {id:'receivers',label:'Who it paid',key:SUP.key.receivers,form:'Table',read:SUP.read.receivers,table:'gold.fct_wallet_transfers',sql:'',src:['fastnear'],view:SUP.view.receivers},
    {id:'split',label:'Stakers and the treasury',key:SUP.key.split,form:'Stacked bars',read:SUP.read.split,table:'gold.fct_supply_daily',sql:'',src:['nearblocks','rpc'],view:null}]},
   'holder-return':{first:{id:'yield',label:'Three rates',key:SUP.key.yield},more:[
    {id:'stake',label:'What is staked',key:SUP.key.stake,form:'Stacked bars',read:SUP.read.stake,table:'gold.fct_validator_summary, gold.fct_validator_epoch, gold.fct_etf_nrr_chain_daily',sql:'',src:['rpc'],view:SUP.view.stake}]},
   'burn':{layout:'stack',first:{id:'where-it-went',label:'Thirty days of new NEAR',key:SUP.key.went},more:[
    {id:'burn-weeks',label:'Gas burned over time',key:SUP.key.burnWeeks,form:'Stacked bars',read:SUP.read.burnWeeks,table:'gold.fct_supply_daily, gold.fct_chain_daily',sql:'',src:['nearblocks','rpc'],view:null}]},
   'net-issuance':{first:{id:'levers',label:'What slowed it',key:SUP.key.levers},more:[
    {id:'model',label:'The model',key:SUP.key.model,form:'Interactive model',read:SUP.read.model,table:'gold.fct_deflation_scenarios',sql:'',src:['nearblocks','rpc','defillama','coinmetrics'],view:modelView},
    {id:'scenarios',label:'Break-even by scenario',key:SUP.key.scenarios,form:'Ranked bars',read:SUP.read.scenarios,
     table:'gold.fct_net_dilution_daily, gold.fct_intents_daily, gold.fct_market_daily',sql:TH.scenariosSql,src:['nearblocks','rpc','revenue','defillama','coinmetrics'],
     exact:()=>({cols:Object.keys(TH.scenarios[0]),rows:TH.scenarios.map(s=>Object.values(s))}),
     view:el=>hbars(el,scenRows.map(s=>({label:`${s.scenario_id==='current'?'Today':'At 1.6%'}: ${fmt.pct(s.capture_rate,s.capture_case==='measured'?1:0)} of fees${s.capture_case==='measured'?', as now':''}`,value:s.breakeven_volume_multiple,color:s.scenario_id==='current'?'#d97f2e':'#00a874'})),{fmtV:v=>v.toFixed(2)+'×',labelWidth:230})},
    ...(HZ?[{id:'horizon',label:'Years to break even',key:HZ.key,form:'Table',read:HZ.read,table:'gold.fct_net_dilution_daily, gold.fct_intents_daily, gold.fct_market_daily',sql:HZ.sql,src:['nearblocks','rpc','revenue','defillama','coinmetrics'],exact:HZ.exact,view:HZ.view}]:[])]},
   'unlocks':{layout:'stack',first:{id:'locked',label:'Still locked',key:SUP.key.locked},more:[
    {id:'map',label:'Where the supply sits',key:SUP.key.map,form:'Ranked bars',read:SUP.read.map,table:'gold.fct_supply_daily',sql:'',src:['rpc','nearblocks','defillama','fastnear'],view:SUP.view.map}]},
   'tvl-map':{layout:'stack',first:{id:'once',label:"From DefiLlama's list to one count",key:CPL.key.once},more:[
    {id:'map',label:'Where it sits',key:CPL.key.map,form:'Treemap',read:CPL.read.map,table:'gold.fct_dune_intents_tvl_asset_daily, gold.fct_protocol_tvl_daily, gold.fct_wallet_holdings, gold.fct_lst_snapshot',sql:'',src:['dune','defillama','fastnear','rpc'],view:CPL.view.map},
    {id:'left-out',label:'Left out of the count',key:CPL.key.leftOut,form:'Table',read:CPL.read.leftOut,table:'gold.fct_wallet_holdings, gold.fct_exchange_balance_daily, gold.fct_peer_daily',sql:'',src:['fastnear','explorer','defillama'],view:CPL.view.leftOut}]},
   'made-of':{layout:'stack',first:{id:'near-share',label:'NEAR itself and assets from outside',key:CPL.key.madeOf},more:[
    {id:'in-rhea',label:'Staking tokens held in Rhea',key:CPL.key.inRhea,form:'Ranked bars',read:CPL.read.inRhea,table:'gold.fct_lst_snapshot, gold.fct_wallet_holdings',sql:'',src:['rpc','fastnear'],view:CPL.view.inRhea}]},
   'tvl-history':{first:{id:'in-near',label:'Counted in NEAR',key:CPL.key.inNear},more:[
    {id:'in-dollars',label:'In dollars',key:CPL.key.inDollars,form:'Area chart',read:CPL.read.inDollars,table:'gold.fct_defi_tvl_daily',sql:'',src:['defillama','coinmetrics'],view:null},
    ...(BQ.rhea?[{id:'use',label:"Accounts using Rhea's exchange",key:BQ.rhea.key,form:'Line chart',read:BQ.rhea.read,table:'gold.fct_bigquery_contract_daily',sql:BQ.rhea.sql,src:['bigquery'],exact:BQ.rhea.rows,view:BQ.rhea.view}]:[])]},
   'near-at-work':{layout:'stack',first:{id:'staying',label:'NEAR in liquid staking',key:CPL.key.staying},more:[
    {id:'tokens',label:'Liquid staking, by token',key:CPL.key.tokens,form:'Stacked bars',read:CPL.read.tokens,table:'gold.fct_lst_snapshot',sql:'',src:['rpc'],view:null}]},
   'dollars':{layout:'stack',first:{id:'lines',label:'Stablecoins in the pool and on NEAR',key:CPL.key.dollars},more:[
    {id:'holders',label:'Who holds the stablecoins on NEAR',key:CPL.key.holders,form:'Ranked bars',read:CPL.read.holders,table:'gold.fct_token_holders, gold.fct_stablecoin_assets',sql:'',src:['fastnear','defillama'],view:CPL.view.holders},
    ...(BQ.stable?[{id:'senders',label:'Who moves the stablecoins on NEAR',key:BQ.stable.key,form:'Line chart',read:BQ.stable.read,table:'gold.fct_bigquery_receiver_daily',sql:BQ.stable.sql,src:['bigquery','registry'],exact:BQ.stable.rows,view:BQ.stable.view}]:[])]},
   'intents-pool':{first:{id:'against-defi',label:"The pool and NEAR's DeFi",key:CPL.key.poolDefi},more:[
    {id:'by-asset',label:'What is in the pool',key:CPL.key.poolAssets,form:'Stacked bars',read:CPL.read.poolAssets,table:'gold.fct_dune_intents_tvl_asset_daily',sql:'',src:['dune'],view:null},
    {id:'on-chain',label:'The check on chain',key:CPL.key.poolChain,form:'Table',read:CPL.read.poolChain,table:'gold.fct_wallet_holdings, gold.fct_dune_intents_tvl_daily',sql:'',src:['fastnear','explorer','rhea','dune'],view:CPL.view.poolChain},
    ...(PHV?[{id:'history',label:'Month ends, read from the chain',key:PHV.key,form:'Table',read:PHV.read,table:'gold.fct_intents_pool_chain_monthly, gold.fct_token_price_daily, gold.fct_dune_intents_tvl_asset_daily',sql:PHV.sql,src:['rpc','coinmetrics','defillama','dune'],exact:PHV.rows,view:PHV.view}]:[])]},
   'stripes':{layout:'stack',first:{id:'days',label:'Every day since '+D.d[0].slice(0,4),key:USE.key.days,spec:()=>({x:D.d,series:[{name:'Transactions',values:D.txns,color:'#7f62e0'}],tipFmt:fmt.int}),read:USE.read.days},more:[
    {id:'weeks',label:'Transactions a day',key:USE.key.txns,form:'Area chart',read:USE.read.txns,table:'gold.fct_chain_daily',sql:'',src:['nearblocks'],view:null},
    ...(BQ.split?[{id:'signers',label:'By who signed them',key:BQ.split.key,form:'Stacked bars',read:BQ.split.read,table:'gold.fct_bigquery_signer_daily',sql:BQ.split.sql,src:['bigquery'],exact:BQ.split.rows,view:BQ.split.view}]:[])]},
   ...(DEVS.chain.bq?{'code-on-chain':{first:{id:'deploys',label:'Deploys and who signs them',key:DEVS.key.chain,exact:DEVS.rows.chainBq},more:[
    {id:'nearblocks',label:"NearBlocks' count",key:DEVS.key.chainNb,form:'Bars',read:DEVS.read.chainNb,table:'gold.fct_chain_daily',sql:DEVS.sql.chainNb,src:['nearblocks'],view:chart(DEVS.spec.chain)}]}}:{}),
   'core-vs-peers':{first:{id:'bars',label:`Newest ${DEVS.half} weeks`,key:DEVS.key.peers},more:[
    {id:'table',label:`Against the ${DEVS.half} weeks before`,key:DEVS.key.peersTable,form:'Table',read:DEVS.read.peersTable,table:'gold.fct_dev_activity_weekly',sql:DEVS.sql.peers,src:['github'],view:DEVS.view.peersTable}]},
   'etf-absorption':{first:{id:'weeks',label:'Week by week',key:NRR.key.weeks},more:[
    {id:'since',label:'Since trading began',key:NRR.key.since,form:'Line chart',read:NRR.read.since,table:'gold.fct_etf_nrr_daily, gold.fct_supply_daily',sql:NRR.sql.since,src:['bitwise','sosovalue','nearblocks','rpc'],view:chart(NRR.spec.since)}]},
   'etf-yield':{first:{id:'rates',label:'What a share earns',key:NRR.key.rates},more:[
    {id:'premium',label:'Price against NAV',key:NRR.key.premium,form:'Diverging bars',read:NRR.read.premium,table:'gold.fct_etf_nrr_daily',sql:NRR.sql.premium,src:['bitwise'],view:el=>VZ.premiumBars(el)}]},
   'etf-size':{first:{id:'circ',label:'Share of supply',key:NRR.key.circ},more:[
    {id:'beside',label:'Beside other holders',key:NRR.key.beside,form:'Ranked bars',read:NRR.read.beside,table:'gold.fct_etf_nrr_chain_daily, gold.fct_lst_snapshot, gold.fct_wallet_balance_daily',sql:NRR.sql.beside,src:['rpc','fastnear','nearblocks'],view:NRR.view.beside}]},
   'etf-check':{layout:'pair',after:NRR.checks,first:{id:'counts',label:'Share counts',key:NRR.key.counts},more:[
    {id:'gap',label:'Gap between them',key:NRR.key.gap,form:'Diverging bars',table:'gold.fct_etf_nrr_daily, gold.fct_etf_nrr_chain_daily, gold.dq_reconciliation',sql:NRR.sql.gap,src:['bitwise','rpc','sosovalue','coinbase'],spec:NRR.spec.gap,view:NRR.view.gap}]},
   'decision-size':{first:{id:'minted',label:'Created a day',key:GOV.key.minted},more:[
    {id:'year',label:'A year, at three levels',key:GOV.key.year,form:'Bars with targets',read:GOV.read.year,table:'gold.fct_supply_daily, gold.fct_net_dilution_daily',sql:GOV.sql.year,src:['nearblocks','rpc','registry'],exact:GOV.rows.year,view:GOV.view.year}]},
   'who-decides':{first:{id:'accounts',label:'Accounts that voted',key:GOV.key.accounts,exact:GOV.rows.accounts},more:[
    {id:'against',label:'Votes against',key:GOV.key.against,form:'Bars with targets',read:GOV.read.against,table:'gold.fct_governance_decisions',sql:GOV.sql.against,src:['hos','rpc'],exact:GOV.rows.against,view:GOV.view.against}]},
   ...(CZH?{'steady':{layout:'stack',first:{id:'count',label:'The count, day by day',key:CZH.key.count},more:[
    {id:'tests',label:'Each test, day by day',key:CZH.key.tests,form:'Timeline',read:CZH.read.tests,table:'gold.fct_thesis_scorecard_daily',sql:'',src:CZH.src,view:CZH.view.tests}]}}:{}),
   'voting-power':{first:{id:'venear',label:'veNEAR by day',key:GOV.key.venear},more:[
    {id:'joined',label:'Accounts registered',key:GOV.key.joined,form:'Bars with targets',read:GOV.read.joined,table:'gold.fct_venear_snapshot',sql:GOV.sql.joined,src:['rpc'],exact:GOV.rows.joined,view:GOV.view.joined}]},
  };
})();
Object.entries(MANY_CHARTS).forEach(([id,m])=>{
  const a=ANALYSES.find(x=>x.id===id);
  a.layout=m.layout||'tabs';a.after=m.after;
  a.charts=[{form:a.form,read:a.read,table:a.table,sql:a.sql,src:a.src,view:a.view,...m.first},...m.more];
  a.src=[...new Set(a.charts.flatMap(c=>c.src))];
  a.table=[...new Set(a.charts.flatMap(c=>c.table.split(', ')))].join(', ');
  a.sql=a.charts.map(c=>c.sql).join('\n\n');
});
const chartsOf=a=>a.charts||[a];
/* ============================================================================================
   ONE QUERY PER CHART, AND THE ROWS IT DRAWS. Each chart's query is the one the build runs on the
   warehouse (_build/export_data.py runs the same SQL), written with the filters the chart applies,
   and its rows are exactly what the chart draws. The page's query, the Studio's editor and its
   result grid therefore always show the same thing.
   ============================================================================================ */
(()=>{
  const FEES=LC.windows.fees,LAST=LC.asOf,DUNE=LC.windows.dune,F30W=sqlWin(FEES),D30W=sqlWin(LAST);
  const weeksOf=x=>`date_day >= date '${x[0]}' and date_day < date '${x[x.length-1]}' + interval 7 day`;
  const daysOf=x=>`date_day between date '${x[0]}' and date '${x[x.length-1]}'`;
  const fullWeeks=`date_day <= date '${FEES}'\n  and date_trunc('week', date_day) + interval 6 day <= date '${FEES}'`;
  /* Whole weeks at both ends, as the export takes them: the first week is the first full one inside 735 days */
  const twoYears=`date_trunc('week', date_day) > date_trunc('week', date '${FEES}' - interval 735 day)\n  and ${fullWeeks}`;
  const xOf=c=>{const s=c.view&&c.view.spec?c.view.spec():typeof c.spec==='function'?c.spec():typeof c.data==='function'?c.data():null;return s&&s.x};
  const weekly=(table,expr,as,where='')=>x=>`select date_trunc('week', date_day) as week, ${expr} as ${as}\nfrom gold.${table}\nwhere ${where}${weeksOf(x)}\ngroup by 1 order by 1;`;
  const conf=LC.scopes.find(s=>s.scope==='confidential'&&s.metric==='volume_30d').value_usd;
  const alias=id=>({'buybacks.multisignature.near':'buyback_wallet','fefundsadmin.sputnik-dao.near':'front_end_fund','1csfundsadmin.sputnik-dao.near':'oneclick_fund'}[id]||id.replace(/\W+/g,'_'));
  const chains=LC.peers.map(p=>p.chain_id);
  const monthlyFees=Object.fromEntries(chains.map(c=>{const w=LC.peerWeekly[c];return[c,d3.rollup(w.d.map((d,i)=>({d,v:w.fees[i]})),g=>d3.sum(g,r=>r.v||0),r=>r.d.slice(0,7))]}));
  const capWin=['all_time','ytd','d30','d7'],capMech=['front_end','b2b_partners','quote_improvement'];
  const lastM=monthRev[monthRev.length-1][0];
  const E={
   /* Intents */
   'where-swaps-go--map':{asOf:DUNE,sql:`-- Public volume by chain and asset, and the confidential total from NEAR's Dune dashboard,
-- over the 30 days its last reading covers, to ${dm(DUNE)}
select blockchain as chain, symbol, sum(volume_usd) as volume_usd
from gold.fct_intents_asset_daily
where ${sqlWin(DUNE)}
group by 1, 2
having sum(volume_usd) > 0
union all
select 'confidential', null, value_usd
from gold.fct_intents_dashboard_readings
where scope = 'confidential' and metric = 'volume_30d'
  and snapshot_date = date '${LC.windows.duneRead}'
order by 3 desc;`,
    rows:()=>({cols:['chain','symbol','volume_usd'],rows:[['confidential',null,conf],...LC.assets30.map(a=>[a.chain,a.symbol,a.vol])].sort((a,b)=>b[2]-a[2])})},
   'where-swaps-go--chains':{asOf:DUNE,sql:`-- The eight public chains that settled the most over the same 30 days
select blockchain, sum(volume_usd) as volume_usd
from gold.fct_intents_chain_daily
where ${sqlWin(DUNE)}
group by 1
order by 2 desc
limit 8;`,
    rows:()=>({cols:['blockchain','volume_usd'],rows:LC.chains30.slice(0,8).map(c=>[c.blockchain,c.vol])})},
   'revenue-drivers--weeks':{sql:`-- Each full week's volume, the revenue NEAR's wallets received and the fees paid: volume and fees across all
-- routes per NEAR's revenue page, revenue per DefiLlama. Only weeks with at least $5,000 of revenue are drawn.
select date_trunc('week', date_day) as week,
       sum(volume_usd) as volume_usd,
       sum(revenue_usd) as revenue_usd,
       sum(fees_usd) as fees_usd
from gold.fct_intents_daily
where ${fullWeeks}
group by 1
having sum(volume_usd) > 0 and sum(revenue_usd) >= 5000
order by 1;`,
    rows:()=>({cols:['week','volume_usd','revenue_usd','fees_usd'],rows:weeks.filter(p=>p.x>0&&p.y>=5000).map(p=>[p.d,p.x,p.y,IW.fees[IW.d.indexOf(p.d)]])})},
   'intents-volume--volume':{sql:weekly('fct_intents_daily','sum(volume_usd)','volume_usd')},
   'who-pays':{asOf:LC.windows.dune,sql:`-- All-time fees by partner, as NEAR's dashboard listed them when it was last read
select referral as partner, fees_usd,
       fees_usd / sum(fees_usd) over () as share_of_listed_fees
from gold.fct_intents_fee_channels
where snapshot_date = date '${LC.windows.duneRead}'
  and referral <> 'confidential intents'
order by fees_usd desc
limit 8;`,
    rows:()=>({cols:['partner','fees_usd','share_of_listed_fees'],rows:LC.channels.map(c=>[c.referral,c.fees_usd,c.share])})},
   /* Revenue */
   'the-bill':{asOf:DN.date_day,sql:`-- The 30 days to ${dm(DN.date_day)} on one ruler, each day at its own price: what NEAR's wallets received,
-- every fee charged on Intents${LC.windows.feesTo===DN.date_day?'':` (the 30 days to ${dm(LC.windows.feesTo)})`}, and what the NEAR created cost, as it was and at 1.6% a year
select 'received by NEAR''s wallets' as bar, revenue_inflow_30d_usd as usd
from gold.fct_net_dilution_daily where date_day = date '${DN.date_day}'
union all
select 'all fees charged on Intents', sum(fees_usd)
from gold.fct_intents_daily where ${sqlWin(LC.windows.feesTo)}
union all
select 'new NEAR at 1.6% issuance', minted_30d_usd * 0.016 / gross_inflation_rate
from gold.fct_net_dilution_daily where date_day = date '${DN.date_day}'
union all
select 'new NEAR created', minted_30d_usd
from gold.fct_net_dilution_daily where date_day = date '${DN.date_day}';`,
    rows:()=>({cols:['bar','usd'],rows:[["received by NEAR's wallets",BILL.rec],['all fees charged on Intents',BILL.fees],['new NEAR at 1.6% issuance',BILL.iss16],['new NEAR created',BILL.iss]]})},
   'wallet-check':{sql:`-- Running totals by month: NEAR's own monthly revenue series, from revenue.near.org, beside what the
-- Intents contract paid NEAR's three revenue wallets, counted on arrival (USDC at one dollar, NEAR at the transfer's value)
with paid as (
  select date_trunc('month', date_day) as month,
         sum(case when asset_id = 'nep141:17208628f84f5d6ad33f0da3bbbeb27ffcb398eac501a31bd6ad2011e36133a1' then amount_token else amount_usd end) as usd
  from gold.fct_wallet_transfers
  where account_id in (select distinct account_id from gold.fct_revenue_inflows_daily)
    and direction = 'in' and counterparty_id = 'intents.near'
    and asset_id in ('native:near', 'nep141:wrap.near', 'nep141:17208628f84f5d6ad33f0da3bbbeb27ffcb398eac501a31bd6ad2011e36133a1')
    and date_day <= date '${LAST}'
  group by 1
)
select p.month_start as month,
       sum(p.revenue_usd) over (order by p.month_start) as near_series_running_usd,
       sum(coalesce(paid.usd, 0)) over (order by p.month_start) as received_running_usd
from gold.fct_revenue_page_monthly p
left join paid on paid.month = p.month_start
order by 1;`,
    rows:()=>({cols:['month','near_series_running_usd','received_running_usd'],rows:CHECK.months.map((m,i)=>[m,CHECK.run.page[i],CHECK.run.got[i]])})},
   /* Supply */
   'net-issuance--model':{asOf:LC.windows.feesTo,sql:`-- The model's starting point: the break-even scenario for today's issuance at the share of fees
-- NEAR's wallets received
${TH.modelSql}`,
    rows:()=>{const s=scen('current','measured'),c=Object.keys(s);return{cols:c,rows:[c.map(k=>s[k])]}}},
   'treasury-share--receivers':{sql:`-- Every day on which treasury.near sent 1M NEAR or more to one account
select date_day, counterparty_id as receiver, count(*) as transfers, sum(-amount_token) as near_paid
from gold.fct_wallet_transfers
where account_id = 'treasury.near' and direction = 'out' and asset_id = 'native:near'
  and date_day <= date '${LAST}'
group by 1, 2
having sum(-amount_token) >= 1000000
order by 1, 2;`,
    rows:()=>({cols:['date_day','receiver','transfers','near_paid'],rows:SUP.tre.outs.map(r=>[r.d,r.receiver,r.transfers,r.near])})},
   'holder-return--stake':{sql:`-- Mean stake in each month in three parts: the Bitwise fund's wallets, the pools named cnear and the rest.
-- A day's stake is the mean of the epochs sampled on it.
with st as (
  select approx_date_day as d, avg(total_stake_near) as stake
  from gold.fct_validator_summary
  where approx_date_day between date '${SUP.SM.m[0]}' and date '${LAST}'
  group by 1
), cn as (
  select s.approx_date_day as d, sum(v.stake_near) / count(distinct s.epoch_height) as cnear
  from gold.fct_validator_summary s
  join gold.fct_validator_epoch v using (epoch_height)
  where v.validator_account_id like 'cnear-%'
  group by 1
), etf as (
  select date_day as d, near_in_wallets as etf from gold.fct_etf_nrr_chain_daily
)
select date_trunc('month', st.d) as month,
       avg(coalesce(etf.etf, 0)) as bitwise_etf,
       avg(coalesce(cn.cnear, 0)) as cnear_pools,
       avg(st.stake - coalesce(etf.etf, 0) - coalesce(cn.cnear, 0)) as everything_else
from st
left join etf using (d)
left join cn using (d)
group by 1
order by 1;`,
    rows:()=>({cols:['month','bitwise_etf','cnear_pools','everything_else'],rows:SUP.SM.m.map((m,i)=>[m,SUP.SM.etf[i],SUP.SM.cnear[i],SUP.SM.other[i]])})},
   'burn--where-it-went':{asOf:DN.date_day,sql:`-- The 30 days to the newest full day. NEAR created less NEAR burned as gas is what total supply grew by;
-- less the NEAR the revenue wallets received and hold, it is the new NEAR outside those wallets.
select minted_30d_near as created,
       -burn_30d_near as burned_as_gas,
       minted_30d_near - burn_30d_near as supply_grew_by,
       -revenue_inflow_30d_near as received_and_held,
       net_issuance_30d_near as left_outside_the_wallets
from gold.fct_net_dilution_daily
where date_day = date '${DN.date_day}';`,
    rows:()=>({cols:['created','burned_as_gas','supply_grew_by','received_and_held','left_outside_the_wallets'],rows:[[DN.minted_30d_near,-DN.burn_30d_near,SUP.grew,-DN.revenue_inflow_30d_near,DN.net_issuance_30d_near]]})},
   'net-issuance--levers':{asOf:DN.date_day,sql:`-- Why the yearly rate of new NEAR, after burn and what the revenue wallets receive, fell between the last
-- 30-day window before issuance was halved and the newest window: the part from the cut, and the
-- part from burn and receipts taking more
with a as (select * from gold.fct_net_dilution_daily where date_day = date '${SUP.lev?SUP.lev.from:DN.date_day}'),
     b as (select * from gold.fct_net_dilution_daily where date_day = date '${DN.date_day}')
select 1 as step, 'after burn and receipts, before the cut' as what, a.net_inflation_rate as points from a
union all
select 2, 'issuance halved', b.gross_inflation_rate - a.gross_inflation_rate from a, b
union all
select 3, 'burn and receipts took more',
       (a.gross_inflation_rate - a.net_inflation_rate) - (b.gross_inflation_rate - b.net_inflation_rate) from a, b
union all
select 4, 'after burn and receipts, now', b.net_inflation_rate from b
order by 1;`,
    rows:()=>({cols:['step','what','points'],rows:SUP.lev?[[1,'after burn and receipts, before the cut',SUP.lev.a],[2,'issuance halved',-SUP.lev.cut],[3,'burn and receipts took more',-SUP.lev.off],[4,'after burn and receipts, now',SUP.lev.b]]:[]})},
   'unlocks--map':{sql:`-- Where total supply sits on the newest day, in parts that do not overlap. Staked is the newest complete
-- epoch's count; exchange wallets are dollars across all assets over NEAR's price, so an upper bound; wNEAR
-- is split by who holds it. What is left has no public label.
with v as (
  select (select total_supply_near from gold.fct_supply_daily where date_day = date '${LAST}') as supply,
         (select total_stake_near from gold.fct_validator_summary
          where epoch_height = (select max(epoch_height) from gold.fct_validator_summary where is_epoch_complete)) as staked,
         (select sum(delegated_near) from gold.fct_lst_snapshot
          where snapshot_date = (select max(snapshot_date) from gold.fct_lst_snapshot)) as liquid_staking,
         (select near_in_wallets from gold.fct_etf_nrr_chain_daily where date_day = date '${LAST}') as etf,
         (select sum(stake_near) from gold.fct_validator_epoch
          where validator_account_id like 'cnear-%'
            and epoch_height = (select max(epoch_height) from gold.fct_validator_summary where is_epoch_complete)) as cnear,
         (select sum(e.balance_usd) / max(m.price_usd)
          from gold.fct_exchange_balance_daily e join gold.fct_market_daily m using (date_day)
          where e.date_day = date '${LAST}') as exchanges,
         (select sum(balance_near) from gold.fct_wallet_balance_daily
          where date_day = date '${LAST}'
            and account_id in (select distinct account_id from gold.fct_revenue_inflows_daily)) as revenue_wallets,
         (select balance_near from gold.fct_wallet_balance_daily
          where date_day = date '${LAST}' and account_id = 'treasury.near') as treasury
), w as (
  select sum(amount_token) filter (where holder_account_id = 'intents.near') as intents,
         sum(amount_token) filter (where holder_category = 'bridge') as bridges,
         sum(amount_token) filter (where holder_entity = 'Rhea') as rhea
  from gold.fct_token_holders
  where token_id = 'wrap.near' and snapshot_date = date '${SUP.P.holders_day}'
)
select supply, staked - liquid_staking - etf - cnear as staked_everything_else, liquid_staking, cnear, etf,
       exchanges, intents, bridges, rhea, revenue_wallets, treasury,
       supply - staked - exchanges - intents - bridges - rhea - revenue_wallets - treasury as not_labelled
from v, w;`,
    rows:()=>({cols:['part','near','share_of_supply'],rows:SUP.map.map(r=>[r.label,r.value,r.value/SUP.P.supply])})},
   /* Usage */
   'stripes--days':{sql:x=>`select date_day, txns\nfrom gold.fct_chain_daily\nwhere ${daysOf(x)}\norder by 1;`},
   'who-uses--table':{sql:USE.contractsSql,rows:()=>({cols:['account_id','entity','txns_a_day','share_of_all_txns','callers_a_day','kind','txns_a_day_six_months_earlier'],rows:USE.CT.map(r=>[r.account_id,r.entity,r.txns_a_day,r.share_of_all_txns,r.callers_a_day,r.kind,r.txns_a_day_six_months_earlier])})},
   'who-uses--families':{sql:LC.usage.familiesSql,rows:()=>({cols:['period','period_start','family','days','share','plus_minus'],rows:USE.FAM.map(r=>[r.period,r.period_start,r.family,r.days,r.share,r.plus_minus])})},
   'volume-and-users--lags':{sql:USE.lagsSql,rows:()=>({cols:['leader','usage_measure','lead_weeks','correlation','weeks','chance_bound'],rows:USE.L.filter(r=>r.lead_weeks<=2).map(r=>[r.leader,r.usage_measure,r.lead_weeks,r.r,r.weeks,r.bound])})},
   /* Capital */
   'tvl-map--once':{sql:`-- Value on NEAR counted once, on ${CPL.K.day}: DefiLlama's applications added up, less the staking tokens that also
-- sit in Rhea's lending market and DEX (each token's share held there, read on chain, times DefiLlama's TVL for
-- that token), with the whole Intents pool in place of DefiLlama's row for its public part, and the bridge rows set apart
with p as (
  select protocol_slug, protocol_name, category, tvl_usd
  from gold.fct_protocol_tvl_daily
  where date_day = date '${CPL.K.day}'
), held as (
  select token_id, sum(amount_token) as in_rhea
  from gold.fct_wallet_holdings
  where snapshot_date = date '${CPL.K.day}' and account_id in ${CPL.K.sql.rhea}
  group by 1
), twice as (
  select sum(h.in_rhea / l.token_supply * p.tvl_usd) as usd
  from gold.fct_lst_snapshot l
  join held h on h.token_id = l.contract
  join p on p.protocol_name = case l.token when 'stNEAR' then 'Meta Pool Near'
                                           when 'LiNEAR' then 'LiNEAR Protocol'
                                           when 'rNEAR' then 'RHEA LST' end
  where l.snapshot_date = date '${CPL.K.day}'
), steps as (
  select 1 as step, 'DefiLlama, every application added up' as what, (select sum(tvl_usd) from p) as usd
  union all
  select 2, 'staking tokens held in Rhea, counted twice', -(select usd from twice)
  union all
  select 3, 'DefiLlama''s NEAR Intents row, the public part only',
         -(select tvl_usd from p where protocol_slug = 'near-intents')
  union all
  select 4, 'the whole Intents pool, public and confidential',
         (select sum(tvl_usd) from gold.fct_dune_intents_tvl_daily where date_day = date '${CPL.K.day}')
  union all
  select 5, 'bridge rows, set apart',
         -(select sum(tvl_usd) from p where category in ('Bridge', 'Canonical Bridge') and protocol_slug <> 'near-intents')
)
select step, what, usd from steps
union all
select 6, 'value on NEAR, counted once', sum(usd) from steps
order by 1;`,
    rows:()=>({cols:['step','what','usd'],rows:CPL.steps})},
   'tvl-map--map':{sql:`-- The same value by where it sits: the Intents pool by asset group, staked NEAR by liquid staking protocol,
-- Rhea's lending market and DEX without the staking tokens deposited in them, and every other protocol
with p as (
  select protocol_slug, protocol_name, category, tvl_usd
  from gold.fct_protocol_tvl_daily
  where date_day = date '${CPL.K.day}'
), held as (
  select token_id, sum(amount_token) as in_rhea,
         coalesce(sum(amount_token) filter (where account_id = 'contract.main.burrow.near'), 0) as in_lend
  from gold.fct_wallet_holdings
  where snapshot_date = date '${CPL.K.day}' and account_id in ${CPL.K.sql.rhea}
  group by 1
), twice as (
  select sum(h.in_lend / l.token_supply * p.tvl_usd) as in_lend_usd,
         sum((h.in_rhea - h.in_lend) / l.token_supply * p.tvl_usd) as in_dex_usd
  from gold.fct_lst_snapshot l
  join held h on h.token_id = l.contract
  join p on p.protocol_name = case l.token when 'stNEAR' then 'Meta Pool Near'
                                           when 'LiNEAR' then 'LiNEAR Protocol'
                                           when 'rNEAR' then 'RHEA LST' end
  where l.snapshot_date = date '${CPL.K.day}'
)
select 'NEAR Intents pool' as place,
       case when symbol in ${CPL.K.sql.near} then 'NEAR'
            when upper(symbol) in ${CPL.K.sql.dollars} then 'Stablecoins'
            when symbol = 'ZEC' then 'Zcash'
            when upper(symbol) in ${CPL.K.sql.bitcoin} then 'Bitcoin'
            else 'Other tokens' end as box,
       sum(tvl_usd) as usd
from gold.fct_dune_intents_tvl_asset_daily
where date_day = date '${CPL.K.day}'
group by 1, 2
union all
select 'Staked NEAR', protocol_name, tvl_usd from p where category = 'Liquid Staking'
union all
select 'Rhea, less staking tokens', protocol_name,
       tvl_usd - case protocol_slug when 'rhea-lend' then (select in_lend_usd from twice)
                                    else (select in_dex_usd from twice) end
from p where protocol_slug in ('rhea-lend', 'rhea-dex')
union all
select 'Other DeFi', protocol_name, tvl_usd
from p
where category not in ('Liquid Staking', 'Bridge', 'Canonical Bridge')
  and protocol_slug not in ('rhea-lend', 'rhea-dex')
order by 1, 3 desc;`,
    rows:()=>({cols:['place','box','usd'],rows:CPL.places.flatMap(g=>g.children.map(c=>[g.name,c.name,c.value])).sort((a,b)=>d3.ascending(a[0],b[0])||b[2]-a[2])})},
   'tvl-map--left-out':{sql:`-- What the count leaves out, on the same day
select 'tokens held by omni.bridge.near: wrapped NEAR' as item, sum(amount_token) as tokens, sum(value_usd) as usd
from gold.fct_wallet_holdings
where snapshot_date = date '${CPL.K.day}' and account_id = 'omni.bridge.near' and token_id = 'wrap.near'
union all
select 'tokens held by omni.bridge.near: Zcash', sum(amount_token), sum(value_usd)
from gold.fct_wallet_holdings
where snapshot_date = date '${CPL.K.day}' and account_id = 'omni.bridge.near' and token_id = 'zec.omft.near'
union all
select 'exchange wallets DefiLlama labels on NEAR', null, sum(balance_usd)
from gold.fct_exchange_balance_daily
where date_day = date '${CPL.K.day}'
union all
select 'DefiLlama''s TVL for the NEAR chain, for reference', null, tvl_usd
from gold.fct_peer_daily
where chain_id = 'near' and date_day = date '${CPL.K.day}';`,
    rows:()=>{const L=CPL.LO;return{cols:['item','tokens','usd'],rows:[['tokens held by omni.bridge.near: wrapped NEAR',L.bridge_wnear,L.bridge_wnear_usd],['tokens held by omni.bridge.near: Zcash',L.bridge_zec,L.bridge_zec_usd],['exchange wallets DefiLlama labels on NEAR',null,L.exchanges_usd],["DefiLlama's TVL for the NEAR chain, for reference",null,L.defi_usd]]}}},
   'made-of--near-share':{sql:`-- What each place holds on ${CPL.K.day}, in NEAR itself and in assets from outside. Rhea: what its lending contract
-- and its two DEX contracts hold in the tokens that have a price here, told apart by contract and not by the
-- symbol a contract gives itself. The Intents pool: NEAR's dashboard, public and confidential balances together,
-- with its wNEAR and NEAR in the column near_usd.
select case when account_id = 'contract.main.burrow.near' then 'Rhea Lend' else 'Rhea DEX' end as place,
       coalesce(sum(value_usd) filter (where token_id in ('meta-pool.near', 'linear-protocol.near', 'lst.rhealab.near')), 0) as staked_near_usd,
       coalesce(sum(value_usd) filter (where token_id = 'wrap.near'), 0) as near_usd,
       sum(value_usd) as usd
from gold.fct_wallet_holdings
where snapshot_date = date '${CPL.K.day}' and account_id in ${CPL.K.sql.rhea} and value_usd is not null
group by 1
union all
select 'NEAR Intents pool', 0, sum(tvl_usd) filter (where symbol in ${CPL.K.sql.near}), sum(tvl_usd)
from gold.fct_dune_intents_tvl_asset_daily
where date_day = date '${CPL.K.day}'
order by 4 desc;`,
    rows:()=>({cols:['place','staked_near_usd','near_usd','usd'],rows:CPL.madeRows})},
   'made-of--in-rhea':{sql:`-- The share of each liquid staking token's supply that sits in Rhea's lending market and DEX on ${CPL.K.day},
-- and the NEAR behind it
select l.token,
       sum(h.amount_token) / max(l.token_supply) as part_in_rhea,
       coalesce(sum(h.amount_token) filter (where h.account_id = 'contract.main.burrow.near'), 0) / max(l.token_supply) as part_in_rhea_lend,
       max(l.delegated_near) as staked_near,
       sum(h.amount_token) / max(l.token_supply) * max(l.delegated_near) as in_rhea_near
from gold.fct_lst_snapshot l
join gold.fct_wallet_holdings h on h.token_id = l.contract and h.snapshot_date = l.snapshot_date
where l.snapshot_date = date '${CPL.K.day}' and h.account_id in ${CPL.K.sql.rhea}
group by 1
order by 2 desc;`,
    rows:()=>({cols:['token','part_in_rhea','part_in_rhea_lend','staked_near','in_rhea_near'],rows:CPL.TW.map(r=>[r.token,r.part_in_rhea,r.in_lend_usd/r.tvl_usd,r.delegated_near,r.in_rhea_near])})},
   'capital-at-work':{sql:`-- How many times the Intents pool turned over in each complete month: volume across all routes over the
-- month's average pool, scaled to 30 days. A day with no total on the dashboard is left out of the average.
${CPL.K.sql.turns}`,
    rows:()=>{const T=CPL.TN;return{cols:['month','volume_usd','average_pool_usd','turns_per_30_days'],rows:T.month.map((mo,i)=>[mo,T.volume_usd[i],T.average_pool_usd[i],T.turns_per_30_days[i]])}}},
   'dollars--holders':{sql:`-- Who holds the stablecoins DefiLlama counts on NEAR: the 100 largest holders of four stablecoins, in groups.
-- Only Rhea, Aurora and NEAR Intents carry a label checked by hand; the Binance and bridge accounts are named from their
-- account ids alone. The issuer's treasury account is left out, because what it holds has not been issued.
${CPL.K.sql.holders}`,
    rows:()=>({cols:['holder','usd','part'],rows:CPL.H.map(h=>[h.holder,h.usd,h.part])})},
   'intents-pool--on-chain':{sql:`-- What the contract intents.near holds, in the tokens that have a price here, on the read after the
-- dashboard's last day, against the dashboard's value for that day. A read shows the start of its day.
with dashboard as (
  select date_day,
         sum(tvl_usd) as dashboard_usd,
         sum(tvl_usd) filter (where scope = 'public') as public_usd,
         sum(tvl_usd) filter (where scope = 'confidential') as confidential_usd
  from gold.fct_dune_intents_tvl_daily
  where date_day = (select max(date_day) from gold.fct_dune_intents_tvl_daily)
  group by 1
), chain as (
  select snapshot_date as read_day,
         sum(value_usd) as on_chain_usd,
         count(*) filter (where value_usd is not null) as tokens_priced,
         count(*) filter (where value_usd is null) as tokens_without_a_price
  from gold.fct_wallet_holdings
  where account_id = 'intents.near'
    and snapshot_date = least((select max(snapshot_date) from gold.fct_wallet_holdings),
                              (select max(date_day) + 1 from gold.fct_dune_intents_tvl_daily))
  group by 1
)
select d.date_day as dashboard_day, d.dashboard_usd, d.public_usd, d.confidential_usd,
       c.read_day, c.on_chain_usd, c.on_chain_usd / d.dashboard_usd - 1 as apart,
       c.tokens_priced, c.tokens_without_a_price
from dashboard d, chain c;`,
    rows:()=>{const C=CPL.K.chain,D=CPL.K.poolDay;return{cols:['dashboard_day','dashboard_usd','public_usd','confidential_usd','read_day','on_chain_usd','apart','tokens_priced','tokens_without_a_price'],rows:[[C.dashboard_day,C.dashboard,D.pub,D.conf,C.read_day,C.on_chain,C.on_chain/C.dashboard-1,C.priced,C.unpriced]]}}},
   /* Market */
   'fee-growth--compare':{asOf:FEES,sql:`-- Every measure for every chain, by full week over two years
select chain_id, date_trunc('week', date_day) as week,
       sum(fees_usd) as fees_usd, sum(revenue_usd) as revenue_usd,
       last(tvl_usd order by date_day) as tvl_usd,
       last(market_cap_usd order by date_day) as market_cap_usd,
       sum(dex_volume_usd) as dex_volume_usd,
       last(stablecoins_usd order by date_day) as stablecoins_usd
from gold.fct_peer_daily
where ${twoYears}
group by 1, 2
order by 1, 2;`,
    rows:()=>({cols:['chain_id','week','fees_usd','revenue_usd','tvl_usd','market_cap_usd','dex_volume_usd','stablecoins_usd'],rows:[...chains].sort().flatMap(c=>{const w=LC.peerWeekly[c];return w.d.map((d,i)=>[c,d,w.fees[i],w.revenue[i],w.tvl[i],w.mcap[i],w.dex[i],w.stablecoins[i]])})})},
   'fee-growth--ranks':{asOf:FEES,sql:`-- Each chain's rank by fees in each of the last 24 months. A month here holds the full weeks
-- that start in it, as the chart adds them up.
with weeks as (
  select chain_id, date_trunc('week', date_day) as week, sum(fees_usd) as fees_usd
  from gold.fct_peer_daily
  where ${twoYears}
  group by 1, 2
), months as (
  select strftime(week, '%Y-%m') as month, chain_id, sum(fees_usd) as fees_usd
  from weeks group by 1, 2
)
select month, chain_id, fees_usd,
       rank() over (partition by month order by fees_usd desc) as fees_rank
from months
where fees_usd > 0 and month between '${bump.months[0]}' and '${bump.months[bump.months.length-1]}'
order by 1, 4;`,
    rows:()=>({cols:['month','chain_id','fees_usd','fees_rank'],rows:bump.months.flatMap((m,k)=>bump.series.filter(s=>s.values[k]!=null).map(s=>[m,s.key,monthlyFees[s.key].get(m),s.values[k]]).sort((a,b)=>a[3]-b[3]))})},
   /* Developers */
   'core-vs-peers--bars':{sql:DEVS.sql.peers,rows:DEVS.rows.peers},
   'core-vs-peers--table':{sql:DEVS.sql.peers,rows:DEVS.rows.peers},
   /* ETF */
   'etf-absorption--weeks':{sql:NRR.sql.weeks},
   'etf-absorption--since':{sql:NRR.sql.since},
   'etf-flows':{sql:NRR.sql.flows,rows:NRR.rows.flows},
   'etf-value':{sql:NRR.sql.value},
   'etf-yield--rates':{sql:NRR.sql.rates,rows:NRR.rows.rates},
   'etf-yield--premium':{sql:NRR.sql.premium,rows:NRR.rows.premium},
   'etf-size--circ':{sql:NRR.sql.circ},
   'etf-size--beside':{sql:NRR.sql.beside,rows:NRR.rows.beside},
   'etf-check--counts':{sql:NRR.sql.counts,rows:NRR.rows.counts},
   'etf-check--gap':{sql:NRR.sql.gap},
   /* Governance */
   'proposals':{sql:GOV.sql.decided,rows:GOV.rows.decided},
   'decision-size--year':{sql:GOV.sql.year,rows:GOV.rows.year},
   'vote-to-chain':{sql:GOV.sql.dates,rows:GOV.rows.dates},
   'who-decides--accounts':{sql:GOV.sql.accounts,rows:GOV.rows.accounts},
   'who-decides--against':{sql:GOV.sql.against,rows:GOV.rows.against},
   'voting-power--joined':{sql:GOV.sql.joined,rows:GOV.rows.joined},
   'governance-tripwires':{sql:GOV.sql.trip,rows:GOV.rows.trip},
   /* Security */
   'stake-map':{sql:SEC.sql.map,rows:SEC.rows.map},
   'mpc--who':{sql:SEC.sql.who,rows:SEC.rows.who},
   /* Data quality */
   ...(CZH?{'steady--count':{sql:CZH.sql.count,rows:CZH.rows.count},'steady--tests':{sql:CZH.sql.tests,rows:CZH.rows.tests}}:{}),
   'ledger':{sql:`-- Every comparison between two sources that has a gap to show, the ones that differ first
-- A check on wallets, years or tokens runs once for each, so ${R.total} comparisons come from ${DQ_CHECKS} checks
select check_id, metric, subject, source_a, value_a, source_b, value_b,
       diff_pct, tolerance_pct, independence, status
from gold.dq_reconciliation
where diff_pct is not null
order by case status when 'differs' then 0 else 1 end, diff_pct desc;`,
    rows:()=>({cols:['check_id','metric','subject','source_a','value_a','source_b','value_b','diff_pct','tolerance_pct','independence','status'],rows:LC.recon.filter(r=>r.diff_pct!=null).map(r=>[r.check_id,r.metric,r.subject,r.source_a,r.value_a,r.source_b,r.value_b,r.diff_pct,r.tolerance_pct,r.independence,r.status])})},
   'disagreements':{sql:`-- The comparisons that differ beyond their limit, with both figures and the note written for each
select check_id, metric, subject, source_a, value_a, source_b, value_b,
       diff_pct, tolerance_pct, independence, explanation
from gold.dq_reconciliation
where status = 'differs'
order by diff_pct desc;`,
    rows:()=>({cols:['check_id','metric','subject','source_a','value_a','source_b','value_b','diff_pct','tolerance_pct','independence','explanation'],rows:LC.recon.filter(r=>r.status==='differs').sort((a,b)=>b.diff_pct-a.diff_pct).map(r=>[r.check_id,r.metric,r.subject,r.source_a,r.value_a,r.source_b,r.value_b,r.diff_pct,r.tolerance_pct,r.independence,r.explanation||null])})},
  };
  E['who-pays--alltime']=E['who-pays'];E['wallet-check--totals']=E['wallet-check'];E['the-bill--ruler']=E['the-bill'];
  ANALYSES.filter(a=>a.status!=='planned'&&a.sql).forEach(a=>{
    chartsOf(a).forEach(c=>{
      const e=E[a.charts?`${a.id}--${c.id}`:a.id];if(!e)return;
      c.sql=typeof e.sql==='function'?e.sql(xOf(c)):e.sql;
      const reads=[...new Set([...c.sql.replace(/--[^\n]*/g,'').matchAll(/\b(?:from|join)\s+gold\.([a-z_][a-z0-9_]*)/gi)].map(m=>'gold.'+m[1]))],notes=String(c.table||'').split(/,\s*/).filter(t=>t&&!/^gold\./.test(t));
      c.table=[...reads,...notes].join(', ');
      if(e.rows)c.exact=e.rows;if(e.asOf)c.asOf=e.asOf;
    });
    if(a.charts){a.table=[...new Set(a.charts.flatMap(c=>c.table.split(', ')))].join(', ');a.sql=a.charts.map(c=>c.sql).join('\n\n')}
  });
})();
/* ============================================================================================
   THE STEPS OF EACH CHART OVER TIME. One entry per chart: its days, how each series rolls up, and
   the query for the step in view, so the query under a chart always matches what the chart draws.
   A chart whose table has no finer step than it shows is left as it is and is not listed here.
   Every query stops on the last day the chart has, so a period in progress reads the same in both.
   ============================================================================================ */
(()=>{
  const A=id=>ANALYSES.find(x=>x.id===id),C=(id,cid)=>{const a=A(id);return cid?a.charts.find(x=>x.id===cid):a};
  const DY=LC.daily,ID=LC.intentsDaily,MD=MO.marketDaily,OD=MO.oneclickDaily,CD=MO.channelDaily,IN=MO.inflowDaily,WD=MO.walletDaily,UD=MO.usageDaily,SD=MO.signerDaily,LD=MO.lstDaily;
  const END=LC.asOf,FEES=LC.windows.fees;
  /* The days of fees and multiples after the settled day are kept apart in the data (LC.soft). The charts that run
     to the newest day append them here and are given the settled day, so they mark what comes after it; a figure
     in words that reads those days is marked too (SOFT). */
  const SF=LC.soft||{},withTail=(a,k,col)=>a.concat((SF[k]&&SF[k][col])||[]);
  const from=(d,day)=>Math.max(0,d.findIndex(x=>x>=day)),firstVal=a=>Math.max(0,a.findIndex(v=>v!=null));
  const ratio=(num,den)=>ix=>{let n=0,m=0;for(const i of ix){n+=num[i]||0;m+=den[i]||0}return m?n/m:null};
  const long=x=>x.length>150;
  /* SQL for the step in view */
  const per=(g,col='date_day')=>g==='day'?col:`date_trunc('${g}', ${col})`;
  const span=(g,x,col='date_day',end)=>{const e=periodEnd[g](x[x.length-1]);return `${col} between date '${x[0]}' and date '${end&&end<e?end:e}'`};
  const one=(table,cols,{where,col='date_day',end}={})=>(g,x,to)=>`select ${per(g,col)} as ${g},\n       ${cols.map(([e,as])=>`${e} as ${as}`).join(',\n       ')}\nfrom gold.${table}\nwhere ${where?where+'\n  and ':''}${span(g,x,col,end||to)}\ngroup by 1\norder by 1;`;
  const AGG={sum:c=>`sum(${c})`,mean:c=>`avg(${c})`,last:c=>`last(${c} order by date_day)`};
  /* A chart that already has a query by day keeps it: the week and month views read that query's rows */
  const wrap=(daily,cols,how)=>(g,x,to)=>{if(g==='day')return daily;const rows=daily.trim().replace(/;\s*$/,'').split('\n'),notes=rows.filter(l=>l.startsWith('--')),body=rows.filter(l=>!l.startsWith('--')&&!/^order by /i.test(l));
    return `${notes.join('\n')}${notes.length?'\n':''}with days as (\n${body.map(l=>'  '+l).join('\n')}\n)\nselect date_trunc('${g}', date_day) as ${g},\n       ${cols.map(c=>`${AGG[how](c)} as ${c}`).join(',\n       ')}\nfrom days\nwhere ${span(g,x,'date_day',to)}\ngroup by 1\norder by 1;`};
  const tablesOf=sql=>[...new Set([...sql.replace(/--[^\n]*/g,'').matchAll(/\b(?:from|join)\s+gold\.([a-z_][a-z0-9_]*)/gi)].map(m=>'gold.'+m[1]))].join(', ');
  const set=(id,cid,build,sql,opts={})=>{
    const a=A(id),c=C(id,cid);if(!c)throw new Error(`no chart ${id} ${cid||''}`);
    c.view=grained(build,opts);c.sqlFor=sql;delete c.exact;
    if(opts.read)c.read=opts.read;if(opts.label)c.label=opts.label;
    const fresh=()=>{const s=c.view.spec(),g=c.view.step&&c.view.steps().includes(c.view.step)?c.view.step:c.view.start;c.sql=sql(g,s.x,s.through);c.table=tablesOf(c.sql);if(a.charts){a.sql=a.charts.map(x=>x.sql).join('\n\n');a.table=[...new Set(a.charts.flatMap(x=>String(x.table||'').split(', ')))].join(', ')}};
    fresh();
    c.view.onStep=(g,el)=>{fresh();const at=ANALYSES.find(x=>x.id===el.dataset.view);if(at!==a)return;const pre=document.getElementById('sql-'+(a.charts&&a.layout==='stack'?`${a.id}--${c.id}`:a.id));sqlFill(pre,a.charts?(a.layout==='stack'?sqlOf([c]):querySql(a)):sqlOf([a]))};
  };
  /* A chart drawn from a spec by day: every series rolls up the same way */
  const stepped=(id,cid,how,cols,opts={})=>{const a=A(id),c=C(id,cid),base=c.view&&c.view.spec?c.view.spec:typeof c.spec==='function'?c.spec:a.spec,daily=c.sql;
    set(id,cid,g=>{const s=base(),r=rollUp(s.x,s.series.map(q=>({...q,how})),g,{partial:how==='last'});return{...s,...r,type:how==='sum'&&g!=='day'&&s.type==='bar'?'bar':s.type}},wrap(daily,cols,how),{start:'day',...opts})};

  /* ---- Intents ---- */
  /* Swaps across all routes stop at the dashboard's last reading; the average swap is volume over swaps in the period */
  const swTo=ID.d.filter(d=>d<=SWM.through).length,swFrom=firstVal(ID.swaps_all),swD=ID.d.slice(swFrom,swTo),swN=ID.swaps_all.slice(swFrom,swTo),swV=ID.vol.slice(swFrom,swTo);
  set('intents-volume','swaps',g=>{const r=rollUp(swD,[{name:'Swaps',values:swN,how:'sum',color:'--chart-2',fmt:v=>fmt.int(v)},{name:'Average swap',of:ix=>{let v=0,n=0;for(const i of ix)if(swN[i]!=null){v+=swV[i]||0;n+=swN[i]}return n?v/n:null},color:'#d97f2e',axis:'right',fmt:usdInt,yFmt:usdInt}],g,{end:SWM.through});return{type:'bar',...r,yFmt:v=>fmt.compact(v),height:330,zoom:long(r.x)}},
    (g,x,to)=>`select ${per(g)} as ${g},\n       sum(s.swaps) as swaps,\n       sum(i.volume_usd) / sum(s.swaps) as average_swap_usd\nfrom gold.fct_dune_intents_swaps_daily s\njoin gold.fct_intents_daily i using (date_day)\nwhere ${span(g,x,'date_day',to)}\ngroup by 1\norder by 1;`,
    {start:'month',read:`Bars are swaps across all routes, as NEAR's dashboard counts them, and the line is volume over swaps: the average swap.${SWM.peak.m&&SWM.peak.m!==SWM.now.m?` Swaps were highest in ${fmt.month(SWM.peak.m)}, at ${fmt.compact(SWM.peak.swaps)}; by ${fmt.month(SWM.now.m)} they were ${upDown(SWM.now.swaps/SWM.peak.swaps-1)} and the average swap had gone from ${usdInt(SWM.peak.avg)} to ${usdInt(SWM.now.avg)}${SWM.now.swaps<SWM.peak.swaps&&SWM.now.avg>SWM.peak.avg?', so volume has held up through larger swaps, not more of them':''}.`:''}`});
  set('intents-volume','volume',g=>{const r=rollUp(ID.d,[{name:'Volume',values:ID.vol,how:'sum',color:'--chart-2'}],g);return{type:'bar',...r,yFmt:v=>fmt.usd(v,0),tipFmt:fmt.usd,height:330,zoom:true}},
    one('fct_intents_daily',[['sum(volume_usd)','volume_usd']]),{read:'Volume across all routes. Drag the handles under the chart to zoom.'});
  const msSql=body=>(g,x,to)=>`with i as (\n  select ${per(g)} as ${g}, sum(volume_usd) as intents_usd\n  from gold.fct_intents_daily\n  where ${span(g,x,'date_day',to)}\n  group by 1\n), p as (\n  select ${per(g)} as ${g}, sum(dex_volume_usd) as peers_dex_usd\n  from gold.fct_peer_daily\n  where chain_id <> 'near' and ${span(g,x,'date_day',to)}\n  group by 1\n)\nselect ${g},\n       ${body(g)}\nfrom i join p using (${g})\norder by 1;`;
  const MX={d:withTail(MD.d,'market','d'),intents:withTail(MD.intents,'market','intents'),peers:withTail(MD.peers,'market','peers')};
  set('market-share','share',g=>{const r=rollUp(MX.d,[{name:"Share of six chains' DEX volume",of:ratio(MX.intents,MX.peers),color:'--chart-2',area:true}],g);return{type:'line',...r,settled:FEES,yFmt:v=>fmt.pct(v,1),tipFmt:v=>fmt.pct(v,2),height:300,zoom:long(r.x)}},
    msSql(()=>'intents_usd / peers_dex_usd as share'),{start:'month',read:`Intents volume over the six chains' DEX volume. It is a yardstick, not a market definition: Intents swaps cross chains, and those venues mostly trade within one. ${msYearNote}`});
  const msFrom=from(MX.d,MS.m[msY]),msD=MX.d.slice(msFrom),msI=MX.intents.slice(msFrom),msP=MX.peers.slice(msFrom);
  set('market-share','index',g=>{const r=rollUp(msD,[{name:'Intents volume',values:msI,how:'sum',color:'--chart-2',label:'Intents'},{name:"Six chains' DEX volume",values:msP,how:'sum',color:'--chart-3',label:'Six chains'}],g);r.series.forEach(s=>{s.values=idx(s.values)});return{type:'line',...r,settled:FEES,endLabels:true,yFmt:v=>v.toFixed(0),tipFmt:v=>v.toFixed(0),height:280,zoom:long(r.x)}},
    msSql(g=>`100 * intents_usd / first(intents_usd) over (order by ${g}) as intents_index,\n       100 * peers_dex_usd / first(peers_dex_usd) over (order by ${g}) as peers_index`),{start:'month',read:`Both series are set to 100 in their first period, at the start of ${fmt.month(MS.m[msY])}. A share can rise because the top grows or because the bottom shrinks${MS.intents[msN]>MS.intents[msY]&&MS.peers[msN]<MS.peers[msY]?', and here both happened':''}: Intents volume went from ${fmt.usd(MS.intents[msY])} to ${fmt.usd(MS.intents[msN])} a month, and the six chains' DEX volume from ${fmt.usd(MS.peers[msY])} to ${fmt.usd(MS.peers[msN])}.`});
  set('who-pays','months',g=>{const r=rollUp(CD.d,CH.refs.map((ref,k)=>({name:chName(ref),values:CD.by[ref]||CD.d.map(()=>0),how:'sum',color:CH_HUES[k%CH_HUES.length]})),g,{end:END});return{type:'stack',...r,yFmt:v=>fmt.usd(v,0),tipFmt:v=>fmt.usd(v),height:340,zoom:long(r.x)}},
    (g,x,to)=>`-- The chart keeps the eight partners that charged the most and adds the rest together\nselect ${per(g)} as ${g}, referral as partner,\n       sum(app_fee_usd) filter (where status = 'SUCCESS') as app_fee_usd\nfrom gold.fct_intents_1click_channel_daily\nwhere is_in_daily_run and ${span(g,x,'date_day',to)}\ngroup by 1, 2\norder by 1, 3 desc;`,{start:'month',label:'Over time'});
  const odFrom=from(OD.d,MIX.m[mixFrom]),odD=OD.d.slice(odFrom),od=k=>OD[k].slice(odFrom),odVol=od('vol'),odZec=od('zec'),odBtc=od('btc'),odSt=od('stables'),odSw=od('swaps'),odUsd=od('usd'),odSw10=od('swaps_10k'),odUsd10=od('usd_10k');
  set('where-swaps-go','groups',g=>{const r=rollUp(AG.d,AG_SETS.map(([k,name,color])=>({name,of:agPart(k),color})),g,{end:AGM.through});return{type:'stack',...r,yDomain:[0,1],yStep:0.25,yFmt:v=>fmt.pct(v,0),tipFmt:v=>fmt.pct(v,1),height:340,zoom:long(r.x)}},
    (g,x,to)=>agSql(`${per(g)} as ${g}`,span(g,x,'date_day',to)),{start:'month',read:agRead});
  set('where-swaps-go','months',g=>{const r=rollUp(odD,[{name:'Zcash on one side',of:ratio(odZec,odVol),color:'#e0a02a',label:'Zcash'},{name:'Bitcoin on one side',of:ratio(odBtc,odVol),color:'#0f9a8a',label:'Bitcoin'},{name:'Stablecoin to stablecoin',of:ratio(odSt,odVol),color:'--chart-2',label:'Stablecoins'}],g,{end:END});return{type:'line',...r,endLabels:true,yFmt:v=>fmt.pct(v,0),tipFmt:v=>fmt.pct(v,1),height:300,zoom:long(r.x)}},
    (g,x,to)=>`select ${per(g)} as ${g},\n       sum(amount_in_usd) filter (where origin_symbol = 'ZEC' or destination_symbol = 'ZEC')\n         / sum(amount_in_usd) as zcash_share,\n       sum(amount_in_usd) filter (where origin_blockchain = 'btc' or destination_blockchain = 'btc')\n         / sum(amount_in_usd) as bitcoin_share,\n       sum(amount_in_usd) filter (where origin_symbol in (${STABLES}) and destination_symbol in (${STABLES}))\n         / sum(amount_in_usd) as stablecoin_to_stablecoin_share\nfrom gold.fct_intents_1click_pair_daily\nwhere is_in_daily_run and ${span(g,x,'date_day',to)}\ngroup by 1\norder by 1;`,{start:'month',label:'1Click, over time'});
  set('intents-volume','big',g=>{const r=rollUp(odD,[{name:'Share of volume',of:ratio(odUsd10,odUsd),color:'#1f3f9e',label:'Volume'},{name:'Share of swaps',of:ratio(odSw10,odSw),color:'--chart-3',label:'Swaps'}],g,{end:END});return{type:'line',...r,endLabels:true,yFmt:v=>fmt.pct(v,0),tipFmt:v=>fmt.pct(v,1),height:280,zoom:long(r.x)}},
    (g,x,to)=>`select ${per(g)} as ${g},\n       sum(amount_in_usd) filter (where size_band in ('10k_to_100k', '100k_and_over'))\n         / sum(amount_in_usd) as share_of_volume,\n       sum(swaps) filter (where size_band in ('10k_to_100k', '100k_and_over'))\n         / sum(swaps) as share_of_swaps\nfrom gold.fct_intents_1click_size_daily\nwhere is_in_daily_run and ${span(g,x,'date_day',to)}\ngroup by 1\norder by 1;`,{start:'month',label:'Large 1Click swaps, over time'});
  /* The split starts where the public count starts; before that only the total exists */
  const cfFrom=firstVal(ID.pub),cfD=ID.d.slice(cfFrom),cfPub=ID.pub.slice(cfFrom),cfVol=ID.vol.slice(cfFrom),cfOver=cfD.filter((d,k)=>cfPub[k]!=null&&cfVol[k]!=null&&cfPub[k]>cfVol[k]);
  set('how-confidential','split',g=>{const r=rollUp(cfD,[{name:'Public',values:cfPub,how:'sum',color:'#3f6fe8'},{name:'Confidential',flow:true,of:ix=>{let p=0,v=0;for(const i of ix){p+=cfPub[i]||0;v+=cfVol[i]||0}return Math.max(0,v-p)},color:'#8b918f'}],g);return{type:'stack',...r,yFmt:v=>fmt.usd(v,0),tipFmt:v=>fmt.usd(v),height:320,zoom:long(r.x)}},
    one('fct_intents_daily',[['sum(public_volume_usd)','public_usd'],['greatest(sum(volume_usd) - sum(public_volume_usd), 0)','confidential_usd']]),{read:`Volume across all routes, split into the part NearBlocks sees on the public chain and the rest, which settles confidentially. ${outsideNote}${cfOver.length?` On ${cfOver.length} ${cfOver.length===1?'day':`days, the last on ${fmt.date(lastOf(cfOver))}`}, the public count reads slightly above the all-route figure; ${cfOver.length===1?'that day shows':'those days show'} no confidential volume.`:''}`});
  const FX={d:withTail(FE.d,'fees','d'),fee:withTail(FE.fee,'fees','fee'),vol:withTail(FE.vol,'fees','vol')},fePerX=ix=>{let f=0,v=0;for(const i of ix)if(FX.fee[i]!=null){f+=FX.fee[i];v+=FX.vol[i]||0}return v?f/v*1e4:null};
  set('how-confidential','fee',g=>{const r=rollUp(FX.d,[{name:'Fee per $10,000 swapped',of:fePerX,color:'#00a874'}],g,{end:END});return{type:'line',...r,settled:FEES,marks:feMarks,yFmt:v=>'$'+v.toFixed(0),tipFmt:v=>'$'+v.toFixed(2),height:280}},
    one('fct_intents_daily',[['10000 * sum(fees_usd) / sum(volume_usd)','fee_per_10k_usd']]),{start:'day',steps:['day','week']});
  set('intents-capital',null,g=>{const r=rollUp(TV.d,[{name:'Public',values:TV.pub,how:'last',color:'#3f6fe8'},{name:'Confidential',values:TV.conf,how:'last',color:'#8b918f'}],g,{partial:true});return{type:'stack',...r,yFmt:v=>fmt.usd(v,0),tipFmt:v=>fmt.usd(v),height:320,zoom:long(r.x)}},
    (g,x,to)=>capSql(`${per(g)} as ${g}`,span(g,x,'date_day',to)),{start:'week'});

  /* ---- Revenue ---- */
  set('what-reaches',null,g=>{const r=rollUp(REACH.d,[{name:"Received by NEAR's wallets",values:REACH.rec,how:'sum',color:'#00a874'},{name:'Gas burned',values:REACH.burn,how:'sum',color:'#3f6fe8'}],g,{end:END});return{type:'stack',...r,yFmt:v=>fmt.usd(v,0),tipFmt:fmt.usd,height:320}},
    (g,x,to)=>`-- Dollars the Intents contract paid NEAR's revenue wallets, counted on the day they arrived (USDC at one
-- dollar, NEAR at the transfer's value), and the gas burned at each day's price
with paid as (
  select date_day, sum(case when asset_id = 'nep141:17208628f84f5d6ad33f0da3bbbeb27ffcb398eac501a31bd6ad2011e36133a1' then amount_token else amount_usd end) as usd
  from gold.fct_wallet_transfers
  where account_id in (select distinct account_id from gold.fct_revenue_inflows_daily)
    and direction = 'in' and counterparty_id = 'intents.near'
    and asset_id in ('native:near', 'nep141:wrap.near', 'nep141:17208628f84f5d6ad33f0da3bbbeb27ffcb398eac501a31bd6ad2011e36133a1')
  group by 1
)
select ${per(g,'s.date_day')} as ${g},
       sum(coalesce(paid.usd, 0)) as received_usd,
       sum(s.burn_near * k.price_usd) as gas_burned_usd
from gold.fct_supply_daily s
join gold.fct_market_daily k on k.date_day = s.date_day
left join paid on paid.date_day = s.date_day
where ${span(g,x,'s.date_day',to)}
group by 1
order by 1;`,{start:'month'});
  set('issuance-share','share',g=>{const r=rollUp(DL.d.slice(offFrom),[{name:"Received by NEAR's wallets",values:DL.recv.slice(offFrom),how:'last',color:'#00a874'},{name:'Burned',values:DL.burnt.slice(offFrom),how:'last',color:'#3f6fe8'}],g,{partial:true});return{type:'stack',...r,marks:SHARE.marks,yFmt:v=>fmt.pct(v,0),tipFmt:v=>fmt.pct(v,1),height:300}},
    one('fct_net_dilution_daily',[['last(revenue_inflow_30d_near / minted_30d_near order by date_day)','received_share'],['last(burn_30d_near / minted_30d_near order by date_day)','burned_share']],{end:END}),{start:'month',read:SHARE.read});
  set('wallet-use',null,g=>{const r=rollUp(WD.d,WALLETS.filter(([acc])=>WD.by[acc]).map(([acc,name,color])=>({name,values:WD.by[acc].map(v=>v||0),how:'last',color})),g,{partial:true});return{type:'stack',...r,marks:HELD.marks,yFmt:v=>fmt.compact(v,0),tipFmt:v=>fmt.compact(v,2)+' NEAR',height:320,zoom:long(r.x)}},
    (g,x,to)=>`select ${per(g)} as ${g}, account_id,\n       last(balance_near order by date_day) as balance_near\nfrom gold.fct_wallet_balance_daily\nwhere account_id in (select distinct account_id from gold.fct_revenue_inflows_daily)\n  and ${span(g,x,'date_day',END)}\ngroup by 1, 2\norder by 1, 2;`,{read:HELD.read});

  /* ---- Supply ---- */
  set('supply-curve','new-near',g=>{const r=rollUp(DY.d.slice(SUP.b0),[{name:'Created, less burned',values:SUP.dMint.slice(SUP.b0),how:'sum',color:'#d97f2e'},{name:'Unlocked',values:SUP.dUnl.slice(SUP.b0),how:'sum',color:'#3f6fe8'}],g);return{type:'stack',...r,marks:[...SUP.unlockMark,...SUP.cutMark],yFmt:v=>fmt.compact(v,0),tipFmt:v=>fmt.compact(v,2)+' NEAR',height:340,zoom:long(r.x)}},
    (g,x,to)=>`-- NEAR created less NEAR burned is the change in total supply. NEAR unlocked is the fall in what lockup
-- schedules and the two Foundation lockup accounts hold. Together they are the change in circulating supply.
-- The bars start in ${fmt.month(SUP.barsFrom)}, after the last lockups were created.
with days as (
  select c.date_day,
         s.total_supply_near - lag(s.total_supply_near) over (order by c.date_day) as created_less_burned,
         lag(c.lockup_locked_near + c.foundation_locked_near) over (order by c.date_day)
           - (c.lockup_locked_near + c.foundation_locked_near) as unlocked
  from gold.fct_circulating_supply_daily c
  join gold.fct_supply_daily s using (date_day)
)
select ${per(g)} as ${g},
       sum(created_less_burned) as created_less_burned,
       sum(unlocked) as unlocked
from days
where ${span(g,x,'date_day',to)}
group by 1
order by 1;`,{steps:['week','month'],start:'month'});
  const ISS=SUP.ISS;
  set('supply-curve','rate',g=>{const r=rollUp(ISS.d,[{name:'Issuance, a year',values:ISS.gross,how:'last',color:'#d97f2e',label:'Issuance'},{name:hspPassed?'Voted, no start date':'Proposed, at a vote',values:ISS.d.map(()=>.016),how:'last',color:'#8b918f',dash:true,label:hspPassed?'Voted':'Proposed'}],g,{partial:true});/* A mark in the period still in progress sits on that period's point */
    return{type:'line',...r,endLabels:true,marks:[...SUP.cutMark,...SUP.hspMark].map(m=>m.d>lastOf(r.x)?{...m,d:lastOf(r.x)}:m),yFmt:v=>fmt.pct(v,0),tipFmt:v=>fmt.pct(v,2),height:320,zoom:true}},
    (g,x,to)=>`-- The dashed line on the chart is 1.6%, the rate HSP-029 would ramp to; it is not in this table\nselect ${per(g)} as ${g},\n       last(gross_inflation_rate order by date_day) as issuance_rate\nfrom gold.fct_net_dilution_daily\nwhere ${span(g,x,'date_day',END)}\ngroup by 1\norder by 1;`,{start:'month'});
  const TRD=SUP.TR;
  set('treasury-share','balance',g=>{const r=rollUp(TRD.d,[{name:'Held by treasury.near',values:TRD.held,how:'last',color:'#d97f2e'}],g,{partial:true});return{type:'area',...r,marks:SUP.tre.marks,yFmt:v=>fmt.compact(v,0),tipFmt:v=>fmt.compact(v,2)+' NEAR',height:320,zoom:true}},
    one('fct_wallet_balance_daily',[['last(balance_near order by date_day)','balance_near']],{where:"account_id = 'treasury.near'",end:END}));
  const pdD=DY.d.slice(SUP.paidFrom),pdT=DY.treasury.slice(SUP.paidFrom),pdS=pdD.map((_,i)=>DY.minted[SUP.paidFrom+i]==null?null:DY.minted[SUP.paidFrom+i]-(pdT[i]||0));
  set('treasury-share','split',g=>{const r=rollUp(pdD,[{name:'To validators and their delegators',values:pdS,how:'sum',color:'#5f7a8a'},{name:'To treasury.near',values:pdT,how:'sum',color:'#d97f2e'}],g);return{type:'stack',...r,marks:SUP.cutMark,yFmt:v=>fmt.compact(v,0),tipFmt:v=>fmt.compact(v,2)+' NEAR',height:300,zoom:long(r.x)}},
    one('fct_supply_daily',[['sum(minted_near - treasury_reward_near)','to_stakers'],['sum(treasury_reward_near)','to_treasury']]),{steps:['week','month'],start:'month'});
  const YD=SUP.Y;
  set('holder-return','yield',g=>{const r=rollUp(YD.d,[{name:'Before pool fees',values:YD.before_fees,how:'last',color:'#5f7a8a',label:'Before fees'},{name:'Liquid staking paid',values:YD.liquid,how:'last',color:'#00a874',label:'Paid'},{name:'Issuance',values:YD.issuance,how:'last',color:'#d97f2e',label:'Issuance'}],g,{partial:true});return{type:'line',...r,endLabels:true,marks:SUP.cutMark,yFmt:v=>fmt.pct(v,0),tipFmt:v=>fmt.pct(v,2),height:330}},
    (g,x,to)=>`-- Liquid staking paid: the growth of NEAR per token over 90 days, as a yearly rate, for stNEAR and rNEAR,
-- weighted by the NEAR each has staked. A reading shows the first block of its day, so it is dated to the
-- day before. All three rates are the growth over their window times 365 over its days.
-- LiNEAR is left out because its price did not move on ${SUP.st.still} days this year${SUP.st.both>SUP.st.liqFrom?`; before ${fmt.date(SUP.st.both)} the line is stNEAR alone`:''}.
with p as (
  select snapshot_date as d, token, price_near, delegated_near
  from gold.fct_lst_snapshot
  where token in ('stNEAR', 'rNEAR') and snapshot_date >= date '2025-01-01'
), paid as (
  select a.d - 1 as date_day,
         sum((a.price_near / b.price_near - 1) * 365 / 90 * a.delegated_near) / sum(a.delegated_near) as liquid_staking_paid
  from p a join p b on b.token = a.token and b.d = a.d - 90
  group by 1
)
select ${per(g,'n.date_day')} as ${g},
       last(n.nominal_staking_yield_rate order by n.date_day) as before_pool_fees,
       last(paid.liquid_staking_paid order by n.date_day) as liquid_staking_paid,
       last(n.gross_inflation_rate order by n.date_day) as issuance
from gold.fct_net_dilution_daily n
left join paid using (date_day)
where n.nominal_staking_yield_rate is not null
  and ${span(g,x,'n.date_day',END)}
group by 1
order by 1;`,{start:'day'});
  const bnFrom=firstVal(DY.burn),bnD=DY.d.slice(bnFrom),bnB=DY.burn.slice(bnFrom),bnR=bnD.map((_,i)=>{const gas=DY.gas[bnFrom+i];return gas==null||bnB[i]==null?null:Math.max(0,gas-bnB[i])});
  set('burn','burn-weeks',g=>{const r=rollUp(bnD,[{name:'Burned, at least',values:bnB,how:'sum',color:'#d97f2e'},{name:'Rest of the gas fee',values:bnR,how:'sum',color:'#b9c1bd'}],g);return{type:'stack',...r,marks:SUP.burnMarks,yFmt:v=>fmt.compact(v,0),tipFmt:v=>fmt.compact(v,1)+' NEAR',height:300,zoom:long(r.x)}},
    (g,x,to)=>`select ${per(g,'s.date_day')} as ${g},\n       sum(s.burn_near) as burned_at_least,\n       sum(greatest(c.gas_fee_near - s.burn_near, 0)) as rest_of_the_gas_fee\nfrom gold.fct_supply_daily s\njoin gold.fct_chain_daily c using (date_day)\nwhere ${span(g,x,'s.date_day',to)}\ngroup by 1\norder by 1;`);
  const lkD=DY.d.slice(SUP.lkFrom);
  set('unlocks','locked',g=>{const r=rollUp(lkD,[{name:'Still locked',values:DY.locked.slice(SUP.lkFrom),how:'last',color:'#d97f2e',area:true,label:'Locked'},{name:'Never left its lockup',values:DY.never.slice(SUP.lkFrom),how:'last',color:'#8b918f',label:'Never moved'}],g,{partial:true});return{type:'line',...r,endLabels:true,marks:SUP.unlockMark,yFmt:v=>fmt.compact(v,0),tipFmt:v=>fmt.compact(v,2)+' NEAR',height:320,zoom:true}},
    one('fct_circulating_supply_daily',[['last(lockup_locked_near + foundation_locked_near order by date_day)','still_locked_near'],[`last(case when date_day >= date '${SUP.neverFrom}' then transfers_never_enabled_near end order by date_day)`,'never_left_its_lockup_near']],{end:END}));

  /* ---- Usage ---- */
  /* Every series here is a count a day, so the week and month views are means and no period in progress reads as a fall */
  const UX=LC.usage.days,sgFrom=firstVal(DY.signers),brk=[...USE.marks.streams,...USE.marks.relay];
  set('stripes','weeks',g=>{const r=rollUp(DY.d,[{name:'Transactions a day',values:DY.txns,how:'mean',color:'#7f62e0'}],g);return{type:'area',...r,marks:brk,yFmt:v=>fmt.compact(v,0),tipFmt:fmt.int,height:280,zoom:long(r.x)}},
    one('fct_chain_daily',[['avg(txns)','txns_a_day']]));
  set('clean-usage',null,g=>{const r=rollUp(UX.d,[{name:'Everything else',values:UX.other,how:'mean',color:'#7f62e0'},{name:'NEAR Intents',values:UX.intents,how:'mean',color:'#3f6fe8'},{name:"Sweat's relayer",values:UX.sweat,how:'mean',color:'#d9658f'},{name:"HOT's game",values:UX.hot,how:'mean',color:'#e0a02a'},{name:'Two batch streams',values:UX.batch,how:'mean',color:'#b9c1bd'}],g,{end:END});return{type:'stack',...r,marks:brk,yFmt:v=>fmt.compact(v,0),tipFmt:fmt.int,height:340,zoom:long(r.x)}},
    one('fct_usage_quality_daily',[['avg(other_txns)','everything_else'],['avg(intents_txns)','near_intents'],['avg(sweat_relayer_txns)','sweat_relayer'],['avg(hot_game_txns)','hot_game'],['avg(batch_stream_txns)','batch_streams']],{where:'other_txns is not null'}));
  set('accounts','lines',g=>{const r=rollUp(UX.d,[{name:'Active accounts',values:UX.active,how:'mean',color:'--chart-4',label:'Active'},{name:'Distinct signers',values:UX.signers,how:'mean',color:'--chart-1',label:'Signers'},{name:"Accounts calling HOT's game",values:UX.hot_callers,how:'mean',color:'#e0a02a',label:'HOT'}],g,{end:END});return{type:'line',log:true,...r,endLabels:true,marks:[...brk,...USE.marks.hot],yFmt:v=>fmt.compact(v,0),tipFmt:fmt.int,height:340,zoom:long(r.x)}},
    (g,x,to)=>`select ${per(g,'c.date_day')} as ${g},\n       avg(c.active_accounts_with_relayed) as active_accounts,\n       avg(c.distinct_signers) as distinct_signers,\n       avg(h.unique_callers) as hot_game_callers\nfrom gold.fct_chain_daily c\nleft join gold.fct_contract_daily h\n  on h.date_day = c.date_day and h.account_id = 'game.hot.tg'\nwhere ${span(g,x,'c.date_day',to)}\ngroup by 1\norder by 1;`);
  set('accounts','long',g=>{const r=rollUp(DY.d.slice(sgFrom),[{name:'Distinct signers',values:DY.signers.slice(sgFrom),how:'mean',color:'--chart-1'}],g);return{type:'line',log:true,...r,marks:USE.marks.streams,yFmt:v=>fmt.compact(v,0),tipFmt:fmt.int,height:300,zoom:true}},
    one('fct_chain_daily',[['avg(distinct_signers)','distinct_signers']]));
  set('volume-and-users','footprint',g=>{const r=rollUp(UX.d,[{name:'Transactions touching intents.near',values:UX.intents,how:'mean',color:'#3f6fe8',label:'Txns'},{name:'Swaps on every route',values:UX.swaps,how:'mean',color:'--chart-3',label:'Swaps'}],g,{end:END});return{type:'line',...r,endLabels:true,yFmt:v=>fmt.compact(v,0),tipFmt:fmt.int,height:300,zoom:long(r.x)}},
    one('fct_usage_quality_daily u\nleft join gold.fct_dune_intents_swaps_daily s using (date_day)',[['avg(u.intents_txns)','intents_txns_a_day'],['avg(s.swaps)','swaps_a_day']],{where:'u.intents_txns is not null'}));
  set('chain-sigs','txns',g=>{const r=rollUp(SD.d,[{name:'Transactions a day',values:SD.txns,how:'mean',color:'#7f62e0',area:true}],g,{end:END});return{type:'line',...r,marks:MO.signerDomains.map(q=>({d:q.d,label:`${q.domains} schemes`})),yFmt:v=>fmt.compact(v,0),tipFmt:fmt.int,height:300,zoom:long(r.x)}},
    one('fct_chain_signatures_daily',[['avg(txns)','txns_a_day']]));
  set('chain-sigs','callers',g=>{const r=rollUp(SD.d,[{name:'Accounts a day',values:SD.signers,how:'mean',color:'#7f62e0'}],g,{end:END});return{type:'line',...r,yFmt:v=>v.toFixed(0),tipFmt:v=>v.toFixed(0),height:260,zoom:long(r.x)}},
    one('fct_chain_signatures_daily',[['avg(signers)','accounts_a_day']]));

  /* ---- Capital, Market, Developers ---- */
  const prFrom=firstVal(DY.price);
  /* A level on a fault day is left empty, so a week or a month takes its last clean day */
  const cpD=CPL.F.d,cpLst="(select snapshot_date as date_day, sum(delegated_near) as liquid_staked_near\n           from gold.fct_lst_snapshot\n           where snapshot_date >= date '"+MO.lstDaily.d[0]+"' group by 1)";
  set('tvl-history','in-near',g=>{const r=rollUp(cpD,[{name:"NEAR's DeFi, counted in NEAR",values:CPL.nearClean,how:'last',color:'#0f9a8a',label:'DeFi'},{name:'NEAR in liquid staking',values:CPL.lst,how:'last',color:'#4f7fe8',label:'Staking'}],g,{partial:true});return{type:'line',...r,endLabels:true,yFmt:v=>fmt.compact(v,0),tipFmt:v=>fmt.compact(v,1)+' NEAR',height:330,zoom:true}},
    (g,x,to)=>g==='day'?`-- DefiLlama's TVL for the NEAR chain counted in NEAR, with fault days left empty, beside NEAR in liquid staking\nselect d.date_day,\n       case when not d.is_fault then d.tvl_in_near end as defi_in_near,\n       l.liquid_staked_near\nfrom gold.fct_defi_tvl_daily d\nleft join ${cpLst} l using (date_day)\nwhere ${span(g,x,'d.date_day',to)}\norder by 1;`
      :`-- DefiLlama's TVL for the NEAR chain counted in NEAR, beside NEAR in liquid staking: the last clean day of each ${g}\nselect date_trunc('${g}', d.date_day) as ${g},\n       last(d.tvl_in_near order by d.date_day) filter (where not d.is_fault) as defi_in_near,\n       last(l.liquid_staked_near order by d.date_day) filter (where l.liquid_staked_near is not null) as liquid_staked_near\nfrom gold.fct_defi_tvl_daily d\nleft join ${cpLst} l using (date_day)\nwhere ${span(g,x,'d.date_day',to)}\ngroup by 1\norder by 1;`,{start:'week'});
  const cpDollars=`(select date_day, sum(tvl_usd) as stablecoins_in_intents_usd\n           from gold.fct_dune_intents_tvl_asset_daily\n           where upper(symbol) in ${CPL.K.sql.dollars}\n           group by 1)`;
  set('dollars','lines',g=>{const r=rollUp(CPL.SB.d,[{name:'Stablecoins in the Intents pool',values:CPL.poolDollars,how:'last',color:'#3f6fe8',label:'Intents'},{name:'Stablecoins on NEAR, by DefiLlama',values:CPL.SB.usd,how:'last',color:'#0f9a8a',label:'On NEAR'}],g,{partial:true});return{type:'line',...r,endLabels:true,yFmt:v=>fmt.usd(v,0),tipFmt:fmt.usd,height:330,zoom:true}},
    (g,x,to)=>g==='day'?`-- Stablecoins held in NEAR Intents, from NEAR's dashboard, beside the stablecoins DefiLlama counts on NEAR\nselect c.date_day,\n       p.stablecoins_in_intents_usd,\n       c.stablecoins_usd as stablecoins_on_near_usd\nfrom gold.fct_peer_daily c\nleft join ${cpDollars} p using (date_day)\nwhere c.chain_id = 'near' and c.stablecoins_usd is not null\n  and ${span(g,x,'c.date_day',to)}\norder by 1;`
      :`-- Stablecoins held in NEAR Intents beside the stablecoins DefiLlama counts on NEAR: the last day of each ${g} that has a value\nselect date_trunc('${g}', c.date_day) as ${g},\n       last(p.stablecoins_in_intents_usd order by c.date_day) filter (where p.stablecoins_in_intents_usd is not null) as stablecoins_in_intents_usd,\n       last(c.stablecoins_usd order by c.date_day) as stablecoins_on_near_usd\nfrom gold.fct_peer_daily c\nleft join ${cpDollars} p using (date_day)\nwhere c.chain_id = 'near' and c.stablecoins_usd is not null\n  and ${span(g,x,'c.date_day',to)}\ngroup by 1\norder by 1;`,{start:'week'});
  const cpQ=CPL.Q,cpS=CPL.K.sql,cpA=cpQ.d.slice(CPL.af),cpTone={near:'#00a874',dollars:'#3f6fe8',zcash:'#e0a02a',bitcoin:'#d97f2e',other:'#8b918f'},cpName={near:'NEAR',dollars:'Stablecoins',zcash:'Zcash',bitcoin:'Bitcoin',other:'Everything else'};
  const cpPoolDays=`select p.date_day,\n         case when count(p.tvl_usd) = count(*) then sum(p.tvl_usd) end as intents_pool_usd,\n         max(case when not d.is_fault then d.tvl_usd end) as defi_usd\n  from gold.fct_dune_intents_tvl_daily p\n  left join gold.fct_defi_tvl_daily d using (date_day)`;
  set('intents-pool','against-defi',g=>{const r=rollUp(cpQ.d,[{name:'Held in NEAR Intents',values:cpQ.total,how:'last',color:'#3f6fe8',label:'Intents'},{name:"NEAR's DeFi, by DefiLlama",values:CPL.poolDefi,how:'last',color:'#0f9a8a',label:'DeFi'}],g,{partial:true});return{type:'line',...r,endLabels:true,yFmt:v=>fmt.usd(v,0),tipFmt:fmt.usd,height:330,zoom:long(r.x)}},
    (g,x,to)=>g==='day'?`-- The value held in NEAR Intents, public and confidential together, beside DefiLlama's TVL for the NEAR chain.\n-- A day with no public value on the dashboard has no total, and a fault day of the DeFi figure is left empty.\n${cpPoolDays.replace(/\n  /g,'\n')}\nwhere ${span(g,x,'p.date_day',to)}\ngroup by 1\norder by 1;`
      :`-- The value held in NEAR Intents beside DefiLlama's TVL for the NEAR chain: the last day of each ${g} that has a value\nwith days as (\n  ${cpPoolDays}\n  where ${span(g,x,'p.date_day',to)}\n  group by 1\n)\nselect date_trunc('${g}', date_day) as ${g},\n       last(intents_pool_usd order by date_day) filter (where intents_pool_usd is not null) as intents_pool_usd,\n       last(defi_usd order by date_day) filter (where defi_usd is not null) as defi_usd\nfrom days\ngroup by 1\norder by 1;`,{start:'week'});
  const cpAssetCols=`sum(tvl_usd) filter (where symbol in ${cpS.near}) as near_usd,\n       sum(tvl_usd) filter (where upper(symbol) in ${cpS.dollars}) as stablecoins_usd,\n       sum(tvl_usd) filter (where symbol = 'ZEC') as zcash_usd,\n       sum(tvl_usd) filter (where upper(symbol) in ${cpS.bitcoin}) as bitcoin_usd,\n       sum(tvl_usd) filter (where symbol not in ${cpS.near} and symbol <> 'ZEC'\n                              and upper(symbol) not in ${cpS.dollars}\n                              and upper(symbol) not in ${cpS.bitcoin}) as other_usd`;
  set('intents-pool','by-asset',g=>{const r=rollUp(cpA,['near','dollars','zcash','bitcoin','other'].map(k=>({name:cpName[k],values:cpQ[k].slice(CPL.af),how:'last',color:cpTone[k]})),g,{partial:true});return{type:'stack',...r,yFmt:v=>fmt.usd(v,0),tipFmt:fmt.usd,height:340,zoom:long(r.x)}},
    (g,x,to)=>g==='day'?`-- The value held in NEAR Intents by asset group, public and confidential together, as NEAR's dashboard splits it\nselect date_day,\n       ${cpAssetCols}\nfrom gold.fct_dune_intents_tvl_asset_daily\nwhere ${span(g,x,'date_day',to)}\ngroup by 1\norder by 1;`
      :`-- The value held in NEAR Intents by asset group on the last day of each ${g}\nselect date_trunc('${g}', date_day) as ${g},\n       ${cpAssetCols}\nfrom gold.fct_dune_intents_tvl_asset_daily\nwhere date_day in (select max(date_day) from gold.fct_dune_intents_tvl_asset_daily\n                   where ${span(g,x,'date_day',to)}\n                   group by date_trunc('${g}', date_day))\ngroup by 1\norder by 1;`,{start:'week'});
  const cpWork=`(select snapshot_date as date_day, sum(delegated_near) as liquid_staked_near\n      from gold.fct_lst_snapshot\n      group by 1) l`;
  set('near-at-work','staying',g=>{const r=rollUp(CPL.wD,[{name:'NEAR in liquid staking',values:CPL.wLst,how:'last',color:'#4f7fe8'}],g,{partial:true});return{type:'stack',...r,marks:SUP.cutMark,yFmt:v=>fmt.compact(v,0),tipFmt:v=>fmt.compact(v,1)+' NEAR',height:330,zoom:long(r.x)}},
    (g,x,to)=>g==='day'?`-- NEAR staked through the liquid staking tokens\nselect l.date_day, l.liquid_staked_near\nfrom ${cpWork}\nwhere ${span(g,x,'l.date_day',to)}\norder by 1;`
      :`-- NEAR staked through the liquid staking tokens: the last day of each ${g}\nselect date_trunc('${g}', l.date_day) as ${g},\n       last(l.liquid_staked_near order by l.date_day) as liquid_staked_near\nfrom ${cpWork}\nwhere ${span(g,x,'l.date_day',to)}\ngroup by 1\norder by 1;`,{start:'week'});
  set('tvl-history','in-dollars',g=>{const r=rollUp(cpD,[{name:"NEAR's DeFi, in dollars",values:CPL.usdClean,how:'last',color:'#0f9a8a'}],g,{partial:true});return{type:'area',...r,yFmt:v=>fmt.usd(v,0),tipFmt:fmt.usd,height:330,zoom:true}},
    (g,x,to)=>g==='day'?`-- DefiLlama's TVL for the NEAR chain in dollars, with fault days left empty\nselect date_day,\n       case when not is_fault then tvl_usd end as defi_usd\nfrom gold.fct_defi_tvl_daily\nwhere ${span(g,x,'date_day',to)}\norder by 1;`
      :`-- DefiLlama's TVL for the NEAR chain in dollars: the last clean day of each ${g}\nselect date_trunc('${g}', date_day) as ${g},\n       last(tvl_usd order by date_day) filter (where not is_fault) as defi_usd\nfrom gold.fct_defi_tvl_daily\nwhere ${span(g,x,'date_day',to)}\ngroup by 1\norder by 1;`,{start:'week'});
  /* Market: seven tokens set to 100 a year back; NEAR's price as far back as it goes; the multiple on app fees beside
     the median peer's; and the two 90-day multiples. All four are levels, so a week or a month takes its last day. */
  set('price','peers',g=>({type:'line',...rollUp(MKT.P.d,MKT.lines.peers,g,{partial:true}),log:true,yDomain:MKT.peersDomain,endLabels:true,noLegend:true,marks:MKT.K.marks,yFmt:v=>fmt.int(v),tipFmt:v=>v.toFixed(0),height:420}),MKT.sqlFor.peers);
  set('price','long',g=>{const r=rollUp(DY.d.slice(prFrom),[{name:'Price',values:DY.price.slice(prFrom),how:'last',color:'#d9658f'}],g,{partial:true});return{type:'area',...r,marks:MKT.K.marks,yFmt:v=>'$'+v.toFixed(v<10?1:0),tipFmt:v=>'$'+v.toFixed(2),height:320,zoom:true}},
    one('fct_market_daily',[['last(price_usd order by date_day)','price_usd']],{end:END}));
  set('rerating','fees',g=>({type:'line',settled:FEES,...rollUp(withTail(MKT.X.d,'multiples','d'),MKT.lines.rerate.map((s,k)=>({...s,values:withTail(s.values,'multiples',['near','peer'][k])})),g,{partial:true}),yFmt:v=>fmt.int(v)+'×',tipFmt:v=>v.toFixed(1)+'×',height:340}),MKT.sqlFor.rerate);
  set('rerating','token',g=>({type:'line',settled:FEES,...rollUp(withTail(MKT.N9.d,'ninety','d'),MKT.lines.token.map((s,k)=>({...s,values:withTail(s.values,'ninety',['fees','token'][k])})),g,{partial:true}),log:true,endLabels:true,noLegend:true,yFmt:v=>fmt.int(v)+'×',tipFmt:v=>v.toFixed(v<100?1:0)+'×',height:340}),MKT.sqlFor.token);
  set('core-team',null,()=>DEVS.spec.core(),(g,x)=>DEVS.sql.core(x),{steps:['week'],start:'week'});
  if(BQ.inUse)stepped('contracts-in-use',null,'mean',['contracts_called'],{start:'week'});
  if(BQ.owners)stepped('stake-owners',null,'mean',['largest_share','top_10_share','top_100_share'],{start:'week'});
  if(BQ.traffic&&BQ.senders)stepped('intents-traffic','senders','mean',['own_account_share','second_sender_share'],{start:'week'});
  if(BQ.split)stepped('stripes','signers','mean',['batch_stream_txns','sweat_relayer_txns','other_txns'],{start:'week'});
  if(BQ.rhea)stepped('tvl-history','use','mean',['accounts'],{start:'week'});
  if(BQ.stable)stepped('dollars','senders','mean',['tether_accounts','circle_accounts'],{start:'week'});
  if(DEVS.chain.bq)stepped('code-on-chain','deploys','mean',['deploys','accounts_given_code','accounts_signing','accounts_taking_shared_code'],{start:'week'});
  set('code-on-chain',DEVS.chain.bq?'nearblocks':null,g=>{const Q=DEVS.chain,r=rollUp(Q.Dp.d,[{name:'Contracts deployed',values:Q.Dp.n,how:'sum',color:DEVS.HUE}],g);return{type:'bar',...r,marks:Q.marks,yFmt:v=>fmt.compact(v,0),tipFmt:v=>fmt.int(v),height:320,zoom:long(r.x)}},
    one('fct_chain_daily',[['sum(new_contracts_v3)','contracts_deployed']]),{start:'week'});

  /* ---- ETF: about six weeks of days, so day and week only ---- */
  stepped('etf-absorption','weeks','sum',['into_the_fund_near','created_near'],{start:'week'});
  stepped('etf-absorption','since','last',['into_the_fund_near','created_near']);
  stepped('etf-value',null,'last',['net_assets_usd','net_money_put_in_usd']);
  stepped('etf-size','circ','last',['share_of_circulating_supply']);
  stepped('etf-check','counts','last',['fund_shares','settled_on_chain']);

  /* ---- Security ---- */
  const vSql=(expr,as)=>(g,x,to)=>`select ${per(g,'approx_date_day')} as ${g},\n       arg_max(${expr}, epoch_height) as ${as}\nfrom gold.fct_validator_summary\nwhere is_epoch_complete and ${span(g,x,'approx_date_day',END)}\ngroup by 1\norder by 1;`;
  /* ---- Governance ---- */
  set('decision-size','minted',g=>{const r=rollUp(GOV.mint.d,[{name:'NEAR created a day',values:GOV.mint.v,how:'mean',color:'#d97f2e',label:'Created'},{name:`At ${fmt.pct(GOV.capEnd,1)} a year: voted${GOV.cutLive?'':', no start date'}`,values:GOV.mint.d.map(()=>GOV.mintEnd),how:'last',color:'#8b918f',dash:true,label:`At ${fmt.pct(GOV.capEnd,1)}`}],g);return{type:'line',...r,endLabels:true,marks:GOV.marks.mint,yFmt:v=>fmt.compact(v,0),tipFmt:v=>fmt.int(v),height:340,zoom:long(r.x)}},GOV.sqlFor.minted);
  set('voting-power','venear',g=>{const r=rollUp(GOV.VE.d,[{name:'veNEAR outstanding',values:GOV.VE.total,how:'last',color:GOV.HUE,area:true}],g,{partial:true});return{type:'line',...r,marks:GOV.marks.venear,yFmt:v=>fmt.compact(v,1),tipFmt:v=>fmt.compact(v,2),height:320,zoom:long(r.x)}},GOV.sqlFor.venear,{start:'day'});
  set('concentration','top10',g=>{const r=rollUp(VD.d,[{name:'Stake held by the ten largest pools',values:VD.top10,how:'last',color:SEC.HUE}],g,{partial:true});return{type:'line',...r,yFmt:v=>fmt.pct(v,0),tipFmt:v=>fmt.pct(v,1),height:280,zoom:long(r.x)}},
    vSql('top_10_share','top_10_share'),{start:'day'});
  set('concentration','third',g=>{const r=rollUp(VD.d,[{name:'Fewest pools that hold over a third',values:VD.nakamoto,how:'last',color:SEC.WARM}],g,{partial:true});return{type:'line',step:true,...r,yFmt:v=>v.toFixed(0),tipFmt:v=>String(v),height:240,zoom:long(r.x)}},
    vSql('nakamoto_33','pools_for_a_third'),{start:'day'});
  set('validator-count',null,g=>{const r=rollUp(VD.d,[{name:'Pools seated',values:VD.validators,how:'last',color:SEC.HUE,label:'Seated'},{name:'Pools that did any work',values:VD.working,how:'last',color:SEC.WARM,label:'Did work'}],g,{partial:true});return{type:'line',...r,endLabels:true,marks:SEC.marks.count,yFmt:v=>v.toFixed(0),tipFmt:v=>String(v),height:320,zoom:long(r.x)}},
    SEC.sqlFor.count,{start:'day'});
  set('stake-stays',null,g=>{const r=rollUp(VD.d,[{name:'What staking pays a year, before pool commission',values:SEC.paid,how:'last',color:SEC.WARM,label:'Pay'},{name:'Share of supply staked',values:VD.staked,how:'last',color:SEC.HUE,label:'Staked'}],g,{partial:true});return{type:'line',...r,endLabels:true,marks:SEC.marks.stays,yFmt:v=>fmt.pct(v,0),tipFmt:v=>fmt.pct(v,1),height:340,zoom:long(r.x)}},
    SEC.sqlFor.stays,{start:'day'});
  set('mpc','set',()=>({type:'line',step:true,x:SEC.SGD.d,series:[{name:'Signers',values:SEC.SGD.signers,color:SEC.HUE,label:'Signers'},{name:'Signers a signature needs',values:SEC.SGD.needed,color:SEC.WARM,label:'Needed'}],endLabels:true,yFmt:v=>v.toFixed(0),tipFmt:v=>String(v),height:300,zoom:true}),
    SEC.sqlFor.set,{start:'day',steps:['day']});
  set('near-at-work','tokens',g=>{const r=g==='month'?{x:LSM.m,series:lstTokens.map(t=>({name:t,values:LSM.tokens[t].map(v=>v||0),color:LST_HUES[t]||'#8b918f'}))}:rollUp(LD.d,lstTokens.filter(t=>LD.by[t]).map(t=>({name:t,values:LD.by[t].map(v=>v||0),how:'last',color:LST_HUES[t]||'#8b918f'})),g,{partial:true});return{type:'stack',...r,yFmt:v=>fmt.compact(v,0),tipFmt:v=>fmt.compact(v,2)+' NEAR',height:320,zoom:long(r.x)}},
    (g,x,to)=>g==='month'?`select date_trunc('month', snapshot_date) as month, token,\n       first(delegated_near order by snapshot_date) as delegated_near\nfrom gold.fct_lst_snapshot\ngroup by 1, 2\norder by 1, 2;`:`select ${per(g,'snapshot_date')} as ${g}, token,\n       last(delegated_near order by snapshot_date) as delegated_near\nfrom gold.fct_lst_snapshot\nwhere ${span(g,x,'snapshot_date',END)}\ngroup by 1, 2\norder by 1, 2;`,{start:'month'});
})();
const svg=(d,size=20)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const GLYPH={
 'Waterfall':'<path d="M4 20h3.5v-7H4zM10 13h3.5V8H10zM16 8h3.5V4H16z"/>','Step lines':'<path d="M3 19h5v-6h5V8h8"/>','Diverging bars':'<path d="M3 12h18M6 12V6h3v6M11 12v6h3v-6M16 12V8h3v4"/>',
 'Treemap':'<rect x="3" y="4" width="10" height="16" rx="1.5"/><rect x="15" y="4" width="6" height="7" rx="1.5"/><rect x="15" y="13" width="6" height="7" rx="1.5"/>',
 'Bubble scatter':'<circle cx="7" cy="16" r="2.5"/><circle cx="12" cy="10" r="1.5"/><circle cx="17.5" cy="7" r="3.5"/><path d="M3 21 21 3" opacity=".35"/>',
 'Bubble chart':'<circle cx="8" cy="15" r="4.5"/><circle cx="17" cy="8" r="3"/><circle cx="17" cy="17" r="1.5"/>',
 'Bars':'<path d="M5 20v-7M10 20V7M15 20v-5M20 20V4"/>',
 'Ranked bars':'<path d="M4 6h16M4 12h10M4 18h5"/>',
 'Grouped bars':'<path d="M4 5.5h13M4 9h8M4 15h10M4 18.5h5"/>',
 'Stacked bars':'<path d="M6 20v-5M6 12V9M12 20v-8M12 9V4M18 20v-3M18 14v-3"/>',
 'Stacked columns':'<rect x="4" y="4" width="7" height="16" rx="1.5"/><path d="M4 10h7"/><rect x="13" y="4" width="7" height="16" rx="1.5"/><path d="M13 14h7"/>',
 'Bars with targets':'<path d="M5 20v-4M10 20v-6"/><rect x="14" y="5" width="6" height="15" rx="1.5" stroke-dasharray="2.5 2.5"/>',
 'Flow diagram':'<path d="M3 6c8 0 8 6 18 6M3 18c8 0 8-6 18-6M3 6v12"/>',
 'Calendar stripes':'<path d="M4 5v14M7.5 5v14M11 5v14M14.5 5v14" /><path d="M18 5v14M21 5v14" opacity=".35"/>',
 'Line chart':'<path d="M3 17l5-6 4 3 8-9"/>','Area chart':'<path d="M3 16l6-6 4 3 8-8v15H3z"/>',
 'Rank over time':'<path d="M3 7c5 0 5 10 10 10s3-10 8-10M3 17c5 0 5-10 10-10s3 10 8 10"/>',
 'Rank matrix':'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9.5h18M3 15h18M9 4v16M15 4v16"/>',
 'Compare tool':'<path d="M3 18c4-1 6-8 9-8s5 5 9 4M3 12c4 0 6-6 9-6s5 3 9 2"/>',
 'Interactive model':'<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
 'Dot strip':'<path d="M3 12h18" opacity=".35"/><circle cx="6" cy="12" r="1.6"/><circle cx="11" cy="12" r="1.6"/><circle cx="15" cy="12" r="1.6"/><circle cx="20" cy="12" r="1.6"/>',
 'Table':'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18M3 14.5h18"/>','Commands':'<path d="m5 8 4 4-4 4M12 17h7"/>','Histogram':'<path d="M4 20v-4h4v-6h4v-5h4v8h4v7z"/>','Stacked area':'<path d="M3 18l6-5 4 2 8-7M3 13l6-4 4 1 8-6"/>','Heatmap':'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16M15 4v16M3 12h18"/>','Timeline':'<path d="M4 12h16"/><circle cx="7" cy="12" r="1.6"/><circle cx="13" cy="12" r="1.6"/><circle cx="18" cy="12" r="1.6"/>',
};
const glyph=(form,size)=>svg(GLYPH[form]||GLYPH['Table'],size);
const ARROW=svg('<path d="M5 12h14M13 6l6 6-6 6"/>',18);
const ICON_SQL=svg('<ellipse cx="12" cy="5.5" rx="7" ry="2.6"/><path d="M5 5.5v13c0 1.45 3.13 2.6 7 2.6s7-1.15 7-2.6v-13"/><path d="M5 12c0 1.45 3.13 2.6 7 2.6s7-1.15 7-2.6"/>',15);
/* Share: an arrow leaving its box. The button opens shared/share.js's sheet, which makes a picture of the chart */
const ICON_SHARE=svg('<path d="M12 14.5V4"/><path d="m8 8 4-4 4 4"/><path d="M5 11.5v7A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5v-7"/>',15);
const ICON_LINK=svg('<path d="M9.5 14.5l5-5"/><path d="M11 6.6l1.3-1.3a4.2 4.2 0 0 1 6 6l-1.3 1.3"/><path d="M13 17.4l-1.3 1.3a4.2 4.2 0 0 1-6-6l1.3-1.3"/>',15);
const ICON_DONE=svg('<path d="M5 12.5l4.2 4.2L19 7"/>',15);
const ICON_COPY=svg('<rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M5.5 15H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v.5"/>',15);
/* The query box. Every line is numbered and coloured, and the head names the tables the query reads. Whatever writes
   a query into a box writes it through sqlFill, so a changed chart or step keeps the numbering and the colours. */
const sqlLines=sql=>String(sql).split('\n').map(l=>`<span class="ln">${sxHl(l).replace(/\n$/,'')||' '}</span>`).join('');
/* A table named above a query opens its page in the docs, in a new tab so the chart keeps its place; a name the catalog
   does not hold stays plain */
const docHref=n=>`docs/#${n.replace(/^gold\./,'').replace(/_/g,'-')}`;
const sqlTab=n=>typeof LCAT!=='undefined'&&LCAT.tables[n.slice(5)]?`<a class="qx-t" href="${docHref(n)}" target="_blank" rel="noopener" title="Open ${n} in the docs">${n}</a>`:`<span class="qx-t">${n}</span>`;
const sqlTabs=sql=>{const t=[...new Set(String(sql).match(/\bgold\.[a-z0-9_]+/g)||[])];return t.map((n,i)=>i<3?sqlTab(n):sqlTab(n).replace('class="qx-t"','class="qx-t qx-x" hidden')).join('')+(t.length>3?`<button type="button" class="qx-t qx-m" aria-expanded="false" title="${t.slice(3).join(', ')}">and ${t.length-3} more</button>`:'')};
/* A query that reads more than three tables names the first three; the rest open in place */
document.addEventListener('click',e=>{const m=e.target.closest&&e.target.closest('.qx-m');if(!m)return;const row=m.parentElement;row.querySelectorAll('.qx-x').forEach(x=>{x.hidden=false});const first=row.querySelector('.qx-x');m.remove();if(first)first.focus()});
const sqlFill=(pre,sql)=>{if(!pre)return;pre.innerHTML=sqlLines(sql);const t=pre.parentElement&&pre.parentElement.querySelector('.qx-tabs');if(t)t.innerHTML=sqlTabs(sql)};
const sqlText=pre=>[...pre.querySelectorAll('.ln')].map(l=>l.textContent.replace(/\s+$/,'')).join('\n');

/* Interactive analyses */
const paintRange=el=>el.style.setProperty('--p',((el.value-el.min)/(el.max-el.min)*100)+'%');
function modelView(el){
  /* The issuance slider opens on the measured rate, and at that setting the model uses the rate unrounded */
  const R0=+(baseline.rate*100).toFixed(2);
  el.innerHTML=`<div class="model"><div>
    <div class="chips" id="m-pre"></div>
    <div class="f"><label for="m-r">Issuance rate <b id="m-rv"></b></label><input id="m-r" type="range" min="1.6" max="${Math.max(2.5,R0)}" step="0.01" value="${R0}"></div>
    <div class="f"><label for="m-v">Intents volume <b id="m-vv"></b></label><input id="m-v" type="range" min="0.5" max="10" step="0.05" value="1"></div>
    <div class="f"><label for="m-p">NEAR price <b id="m-pv"></b></label><input id="m-p" type="range" min="1" max="25" step="0.01" value="${baseline.price}"></div>
  </div><div><div class="bignum"><span id="m-ring"></span><span id="m-n"></span></div><p style="color:var(--mute);font-size:14.5px;margin:5px 0 10px" id="m-s"></p><div id="m-c"></div></div></div>`;
  const P=[['Today',R0,1],['At 1.6%',1.6,1],['3× volume',R0,3],['Both',1.6,3]];
  el.querySelector('#m-pre').innerHTML=P.map((p,i)=>`<button class="chip" data-i="${i}">${p[0]}</button>`).join('');
  const t0=new Date(LC.asOf+'T00:00:00Z'),months=d3.range(0,25).map(i=>new Date(Date.UTC(t0.getUTCFullYear(),t0.getUTCMonth()+i,1)).toISOString().slice(0,10));
  el.querySelector('#m-c').insertAdjacentHTML('afterend',`<p class="gnote" style="text-align:left;margin:6px 0 0">The 24 months of a ramp to the chosen rate. No start date is set, so they are counted from ${fmt.month(months[0])}.</p>`);
  let c=null;
  const upd=()=>{const rv=+el.querySelector('#m-r').value,r=Math.abs(rv-R0)<.005?baseline.rate:rv/100,v=+el.querySelector('#m-v').value,p=+el.querySelector('#m-p').value;const x=model({rate:r,volMult:v,price:p});
    el.querySelectorAll('input[type=range]').forEach(paintRange);
    el.querySelector('#m-rv').textContent=fmt.pct(r,2);el.querySelector('#m-vv').textContent=v.toFixed(2)+'× today';el.querySelector('#m-pv').textContent='$'+p.toFixed(2);
    el.querySelector('#m-ring').innerHTML=ring(Math.min(1,x.covered),{size:58,width:7,color:'var(--chart-1)',track:'var(--soft)'});
    el.querySelector('#m-n').textContent=fmt.signedPct(x.netRate);el.querySelector('#m-s').textContent=`New NEAR a year, after burn and what the wallets receive. ${fmt.compact(x.minted)} created, ${fmt.compact(x.offset)} burned or received, ${fmt.pct(Math.min(1,x.covered),0)} of it offset at $${p.toFixed(2)}.`;
    el.querySelectorAll('#m-pre button').forEach(b=>{const q=P[b.dataset.i];b.setAttribute('aria-pressed',Math.abs(q[1]-r*100)<.006&&Math.abs(q[2]-v)<.03)});
    const ramp=months.map((_,i)=>baseline.rate+(r-baseline.rate)*i/24);
    const spec={type:'area',x:months,series:[{name:'Issuance',values:ramp,color:'--chart-3',label:'Issuance'},{name:'After burn and receipts',values:ramp.map(q=>model({rate:q,volMult:v,price:p}).netRate),color:'--chart-1',label:'Remaining'}],endLabels:true,noLegend:true,yFmt:y=>fmt.pct(y,1),tipFmt:y=>fmt.pct(y,2),tipDate:fmt.month,height:230,alt:'Issuance, and the new NEAR left after burn and what the wallets receive, over 24 months'};
    if(c)c.update(spec);else c=timeChart(el.querySelector('#m-c'),spec)};
  el.addEventListener('input',upd);
  el.querySelector('#m-pre').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const q=P[b.dataset.i];el.querySelector('#m-r').value=q[1];el.querySelector('#m-v').value=q[2];el.querySelector('#m-p').value=baseline.price;upd()});
  upd();
  return {destroy(){c&&c.destroy()}};
}
/* The same views applied to any entry */
const subj=id=>SUBJECTS.find(s=>s.id===id);
const isLive=a=>a.status!=='planned';
const inSubject=id=>ANALYSES.filter(a=>a.subject===id);
const hubSections=()=>SUBJECTS.map(s=>({id:s.id,name:s.short,full:s.name,hue:s.hue,href:'#s-'+s.id,analyses:inSubject(s.id).filter(isLive).map(a=>({title:a.q,tables:[...new Set(chartsOf(a).flatMap(c=>VZ.tablesIn(c.table||'',c.sql||'')))],src:[...new Set([...(a.src||[]),...chartsOf(a).flatMap(c=>c.src||[])])]}))}));
const main=$('#main');
/* A page of text (the thesis, About) arrives with its words in it. They are kept here, so that a move to another page
   and back puts the same words back. */
const STATIC=document.getElementById('nh-static');
/* A row that scrolls sideways (the chart tabs and the question bar on a phone) always fades at its end; once it has
   moved it fades at its start too, so words never stop at a hard edge */
document.addEventListener('scroll',e=>{const t=e.target;if(t.classList&&(t.classList.contains('ctabs')||t.classList.contains('rail-box')))t.classList.toggle('moved',t.scrollLeft>4)},{capture:true,passive:true});
let cleanup=[];
const track=r=>{if(r)cleanup.push(typeof r==='function'?r:r.destroy?()=>r.destroy():null)};
/* Which chart each question is showing. It lives here so a theme change or a return visit keeps the choice. */
const chartSel={};
let liveCharts={};
const curChart=a=>{const list=chartsOf(a);return list.find(c=>c.id===chartSel[a.id])||list[0]};
const chartLink=a=>'#'+a.id+(a.layout==='tabs'&&curChart(a)!==a.charts[0]?'--'+curChart(a).id:'');
const linkFor=(a,cId)=>a.layout==='stack'&&cId&&cId!==a.charts[0].id?`#${a.id}--${cId}`:a.layout==='tabs'?chartLink(a):'#'+a.id;
const sqlOf=list=>list.map(c=>`-- ${c.table}\n${c.sql}`).join('\n\n');
const querySql=a=>sqlOf(a.layout==='pair'?a.charts:[curChart(a)]);
const stopView=r=>{if(typeof r==='function')r();else if(r&&r.destroy)r.destroy()};
/* Figures in a reading are set in the ink colour, so the numbers are easy to find */
const FIG_RE=/(\$\d[\d,]*(?:\.\d+)?[KMBT]?|(?<![\w.])\d[\d,]*(?:\.\d+)?(?:%|×| ?bps\b)|(?<![\w.])\d[\d,]*(?:\.\d+)?[KMBT]\b|(?<![\w.])\d{1,3}(?:,\d{3})+\b)/g;
/* A day and its month never part across a line, which matters most in justified text */
const DATE_RE=/\b(\d{1,2}) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sept?|Oct|Nov|Dec)\b/g;
const figHtml=p=>p.replace(FIG_RE,'<b class="n">$1</b>').replace(DATE_RE,'$1&nbsp;$2');
/* REVISABLE FIGURES. A figure worked out from Intents fees after the settled day carries SOFT in front of it (softIf).
   Once it is on the page it gets the dashed underline the home page's hero uses, with words for a screen reader, and
   the page's header line says what the underline means. A figure figHtml set in bold is underlined whole, its sign too. */
const SOFT_FIG=/^[+−-]?\$?\d[\d,]*(?:\.\d+)?(?:[KMBT]\b|%|×| ?bps\b)?/;
const softMark=root=>{const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,{acceptNode:t=>t.data.includes(SOFT)?NodeFilter.FILTER_ACCEPT:NodeFilter.FILTER_SKIP}),found=[];
  while(w.nextNode())found.push(w.currentNode);
  for(const t of found){let at;
    while((at=t.data.lastIndexOf(SOFT))>=0){const rest=t.data.slice(at+1),m=rest.match(SOFT_FIG),next=t.nextSibling,box=document.createElement('span');
      if(t.parentNode.closest('svg')){t.data=t.data.slice(0,at)+rest;continue}
      if(m){t.data=t.data.slice(0,at);box.textContent=m[0];t.after(box);if(rest.length>m[0].length)box.after(rest.slice(m[0].length))}
      else if(/^[+−-]?$/.test(rest)&&next&&next.nodeType===1&&next.classList.contains('n')){t.data=t.data.slice(0,at);t.after(box);if(rest)box.append(rest);box.append(next)}
      else{t.data=t.data.slice(0,at)+rest;continue}
      box.className='soft-n';box.insertAdjacentHTML('beforeend','<span class="sx-vh"> (can still be revised)</span>')}}};
new MutationObserver(ms=>{for(const m of ms)for(const n of m.addedNodes){if(n.nodeType===1)softMark(n);else if(n.nodeType===3&&n.data.includes(SOFT)&&n.parentNode)softMark(n.parentNode)}}).observe(main,{childList:true,subtree:true});
/* TERMS IN A READING. A term a public reader may not know is marked where a reading first uses it, and explained on
   hover or focus. The words are fixed and hold no figure that moves. A subject's own terms, which the line at the top
   of its page already explains, are not marked on that page. */
const GLOSS={
  oneclick:['1Click',"NEAR Intents' ready-made swap service for apps and wallets, which add their own fee."],
  intents:['NEAR Intents','A service for swapping tokens across blockchains. Market makers compete to fill each swap, and a contract on NEAR settles it and holds the tokens.'],
  wallets:['The revenue wallets',"Three accounts listed on NEAR's revenue page that receive revenue from the Intents contract. They hold what they receive."],
  confidential:['Confidential','The tokens stay in the intents.near contract, and who holds or swapped what is kept private.'],
  partner:['Partner','An app or wallet that sends swaps through 1Click and adds its own fee.'],
  partners:['SwapKit, Zodl, Zashi, LI.FI, Rango','Partners, named as the fee data names them.'],
  routes:['All routes',"Every way a swap reaches Intents, as NEAR's own figures count it."],
  dash:["NEAR's dashboard","NEAR's own figures about itself, published on its public dashboard."],
  revpage:["NEAR's revenue page","NEAR's own figures about its revenue, at revenue.near.org."],
  explorer:['The Explorer',"NEAR's own list of 1Click swaps."],
  nearblocks:['NearBlocks','An independent explorer that reads the public NEAR chain.'],
  defillama:['DefiLlama','An independent data site that tracks applications across chains.'],
  dex:['DEX volume','Trading on exchanges that run on a blockchain. Here it is a yardstick for the size of Intents, not its market.'],
  zcash:['Zcash','A cryptocurrency built for private payments.'],
  stables:['Stablecoins','Tokens made to be worth one US dollar, such as USDT and USDC.'],
  issuance:['Issuance','The new NEAR the chain creates to pay stakers and its treasury, as a rate a year.'],
  epoch:['Epoch',"The chain's accounting period, a few hours long."],
  treasury:['treasury.near','An account written into the protocol that is paid a tenth of new NEAR. Who decides its spending is not in the data.'],
  lockups:['Lockups',"Contracts that released early holders' NEAR on a schedule."],
  circulating:['Circulating supply','Total supply less what lockup contracts still hold.'],
  rebate:['Gas rebate','Until 4 Nov 2026 a contract could be paid up to 30% of the fee on calls to it. Now the whole fee is burned.'],
  hsp029:['HSP-029','The proposal to lower issuance from 2.5% to 1.6% a year over 24 months. Validators must adopt it before it takes effect.'],
  hos:['House of Stake',"NEAR's body for votes by token holders."],
  venear:['veNEAR','Voting power in House of Stake, received for locking NEAR.'],
  timelock:['Timelock','A wait after a vote passes, before its result can be carried out.'],
  sensing:['Sensing vote','A first reading that binds nothing.'],
  quorum:['Quorum','The least share of all veNEAR that must vote for a result to count.'],
  version:['Protocol version',"A change to the chain's rules ships as a numbered version, and is in force when validators run it."],
  config:['Protocol config',"The chain's own list of its settings."],
  nav:['NAV','The value of the NEAR behind one share of the fund.'],
  nrr:['NRR','The Bitwise NEAR ETF, by its ticker.'],
  appfees:['App fees','What users pay the applications on a chain. Gas is what they pay the chain itself.'],
  median:['Median peer','The middle one of the six other chains compared here.'],
  tvl:['TVL',"The dollar value of tokens deposited in a chain's applications."],
  once:['Counted once','A token deposited in two places is counted in one.'],
  lst:['Liquid staking','Receipts for staked NEAR (stNEAR, rNEAR, LiNEAR) that earn the staking rate and can be sold without the wait to unstake.'],
  wnear:['wNEAR','NEAR in the form applications can hold. One wNEAR is one NEAR.'],
  rhea:['Rhea',"Runs NEAR's largest lending market and exchange."],
  metapool:['Meta Pool','Issues stNEAR, a liquid staking token.'],
  bridge:['Bridge','A contract that holds a token on one chain while a copy is used on another.'],
  turnover:['Turnover','Monthly volume over the average pool: how many times the pool was used.'],
  relayer:['Relayer',"An account that signs and pays for other users' transactions."],
  batch:['Batch streams',"Two automated jobs that made up most of NEAR's transactions until 2 April 2026."],
  apps:['HOT, Sweat, Kai-Ching','Applications, named from their account names.'],
  implicit:['Implicit account','An account named by a 64-character key.'],
  correlation:['Correlation','How closely two series move together, from −1 to +1.'],
  chainsig:['Chain Signatures','Lets a NEAR account sign transactions on other blockchains. Its key is split among operators, and a set number must cooperate.'],
  enclave:['Secure enclave',"Hardware that keeps a key hidden from the machine's operator."],
  scorecard:['Scorecard','The list of tested claims on the home page.'],
  tripwire:['Tripwire',"A result that would change the author's mind if it stopped holding."],
  logscale:['Log scale','Equal distances are equal percentage moves.'],
};
/* How each term is written in the text; the longer forms come first so that they win */
const TM_FORMS=[['oneclick','1Click'],['intents','NEAR Intents'],['wallets',"(?:NEAR's )?revenue wallets"],['confidential','[Cc]onfidential(?:ly)?'],['partners','SwapKit|Zodl|Zashi|LI\\.FI|Rango'],['partner','[Pp]artners?'],['routes','all routes'],
  ['dash',"NEAR's (?:public |own )?dashboard"],['revpage',"NEAR's revenue page"],['explorer','the Explorer'],['nearblocks','NearBlocks'],['defillama','DefiLlama'],['dex','DEX volume'],['zcash','Zcash'],['stables','[Ss]tablecoins?'],
  ['issuance','[Ii]ssuance'],['epoch','[Ee]pochs?'],['treasury','treasury\\.near'],['lockups','[Ll]ockups?'],['circulating','[Cc]irculating supply'],['rebate','gas rebate'],['hsp029','HSP-029'],['hos','House of Stake'],['venear','veNEAR'],
  ['timelock','[Tt]imelock'],['sensing','sensing votes?'],['quorum','[Qq]uorum'],['version','protocol version'],['config','protocol config'],['nav','NAV'],['nrr','NRR'],['appfees','[Aa]pp fees'],['median','median peer'],['tvl','TVL'],
  ['once','[Cc]ounted once'],['lst','[Ll]iquid[- ]stak(?:ing|ed)'],['wnear','wNEAR'],['rhea','Rhea'],['metapool','Meta Pool'],['bridge','[Bb]ridges?'],['turnover','turned over|[Tt]urnover'],['relayer','[Rr]elayers?'],
  ['batch','batch streams?'],['apps','HOT|Sweat|Kai-Ching'],['implicit','implicit accounts?'],['correlation','[Cc]orrelations?'],['chainsig','Chain Signatures'],['enclave','secure enclaves?'],['scorecard','[Ss]corecard'],['tripwire','[Tt]ripwires?'],['logscale','log scale']];
const TM_RE=new RegExp('(?<![\\w.-])(?:'+TM_FORMS.map(([k,f])=>`(?<${k}>${f})`).join('|')+')(?![\\w-])','g');
/* The terms each subject's own top line explains */
const TM_OWN={intents:['oneclick','intents','wallets','confidential'],revenue:['wallets','issuance'],supply:['issuance','epoch','hsp029'],governance:['hos','venear','hsp029'],etf:['nrr','nav'],market:['appfees','median'],capital:['tvl','once','lst','rhea'],usage:['relayer','batch','apps'],security:['chainsig']};
let tmSubject=null;
const tmMark=(p,seen)=>{let out='',at=0;const own=TM_OWN[tmSubject]||[];
  for(const m of p.matchAll(TM_RE)){const k=Object.keys(m.groups).find(g=>m.groups[g]!=null);if(!k||seen.has(k)||own.includes(k))continue;seen.add(k);
    out+=figHtml(p.slice(at,m.index))+`<span class="tm" tabindex="0" data-tm="${k}">${m[0]}</span>`;at=m.index+m[0].length}
  return out+figHtml(p.slice(at))};
/* A reading as HTML: figures in bold, a day kept with its month and, with `terms`, each term marked once. Text inside a link is left alone. */
const readHtml=(t,terms)=>{const seen=new Set();let inA=0;
  return (t||'').split(/(<[^>]+>)/).map(p=>{if(p.startsWith('<')){if(/^<a[\s>]/.test(p))inA++;else if(p==='</a>')inA=Math.max(0,inA-1);return p}
    return terms&&!inA?tmMark(p,seen):figHtml(p)}).join('')};
/* A reading with the sources and query of the chart above it. The key names the figure that its ids and buttons answer to. */
function caption(a,key,c,{read,src,list}){
  return `<div class="cap"><p class="read" id="rd-${key}"${read?'':' hidden'}>${readHtml(read,true)}</p>
    <div class="cap-meta"><span id="sr-${key}">${VZ.sources(src)}</span><span class="a-acts"><button class="icn icn-q" type="button" data-act="sql" data-id="${key}" aria-controls="qx-${key}" aria-expanded="false" aria-label="Show the query" data-tip="Show the query">${ICON_SQL}<span class="icn-w" aria-hidden="true">Query</span></button><button class="icn" type="button" data-act="share" data-a="${a.id}" data-c="${c?c.id:''}" aria-label="Share this chart as an image" data-tip="Share as an image">${ICON_SHARE}</button><button class="icn" type="button" data-act="link" data-a="${a.id}" data-c="${c?c.id:''}" aria-label="Copy a link to this chart" data-tip="Copy a link to this chart">${ICON_LINK}</button></span></div>
    <div class="qx" id="qx-${key}"><div class="qx-in"><div class="qx-box"><div class="qx-h"><b>Query</b><span class="qx-tabs">${sqlTabs(sqlOf(list))}</span><button class="icn" type="button" data-act="copysql" data-id="${key}" aria-label="Copy the query" data-tip="Copy the query">${ICON_COPY}</button></div><pre class="q-sql" id="sql-${key}">${sqlLines(sqlOf(list))}</pre></div></div></div></div>`;
}
/* i and n say where the chart stands among the question's charts; they are left out where charts sit side by side */
const figHead=(c,i,n)=>`<figcaption class="fig-h"><span class="fig-c"><span class="fig-i" aria-hidden="true">${glyph(c.form,17)}</span><span class="fig-t"><b>${c.label}</b><small>${readHtml(c.key)}</small></span></span>${n>1?`<span class="fig-k">${i+1} of ${n}</span>`:''}</figcaption>`;
/* One chart, or several as tabs, side by side, or one below another, each with its own reading */
function figures(a){
  if(!a.charts)return `<figure class="fig"><div class="body" data-view="${a.id}"></div>${caption(a,a.id,null,{read:a.read,src:a.src,list:[a]})}</figure>`;
  if(a.layout==='stack')return a.charts.map((c,i)=>`<figure class="fig" id="f-${a.id}--${c.id}">${figHead(c,i,a.charts.length)}<div class="body" data-view="${a.id}" data-c="${c.id}"></div>${caption(a,`${a.id}--${c.id}`,c,{read:c.read,src:c.src,list:[c]})}</figure>`).join('');
  if(a.layout==='pair')return `<div class="cpair">${a.charts.map(c=>`<figure class="fig" id="f-${a.id}--${c.id}">${figHead(c)}<div class="body" data-view="${a.id}" data-c="${c.id}"></div></figure>`).join('')}</div>${a.after||''}${caption(a,a.id,null,{read:a.read,src:a.src,list:a.charts})}`;
  const on=curChart(a);
  return `<div class="ctrack"><div class="ctabs" role="tablist" aria-label="Charts for this question"><span class="ctab-glide" aria-hidden="true"></span>${a.charts.map(c=>`<button class="ctab" type="button" role="tab" id="ct-${a.id}-${c.id}" aria-controls="cp-${a.id}" aria-selected="${c===on}" tabindex="${c===on?0:-1}" data-a="${a.id}" data-chart="${c.id}"><span class="ctab-i" aria-hidden="true">${glyph(c.form,17)}</span><span class="ctab-t"><b>${c.label}</b><small>${readHtml(c.key)}</small></span></button>`).join('')}</div></div>
    <figure class="fig"><div class="body" role="tabpanel" tabindex="0" id="cp-${a.id}" aria-labelledby="ct-${a.id}-${on.id}" data-view="${a.id}" data-c="${on.id}"></div>${caption(a,a.id,on,{read:on.read,src:on.src,list:[on]})}</figure>`;
}
function article(a,i,live){
  if(!isLive(a))return `<article class="a plan" id="${a.id}"><span class="stamp planned">Planned, ${a.phase.toLowerCase()}</span><h2>${a.q}</h2><p>${a.form} from <code style="font-size:12.5px">${a.table}</code>. The slot is ready, so publishing fills it in.</p></article>`;
  return `<article class="a" id="${a.id}" style="--hue:${subj(a.subject).hue}"><header class="a-head${live.length>1?'':' solo'}">${live.length>1?`<span class="a-no" aria-hidden="true">${i+1}</span>`:''}<p class="q">${live.length>1?`<span class="sx-vh">Question ${i+1}: </span>`:''}${a.q}</p><h2>${a.f}</h2></header>${figures(a)}</article>`;
}
function mountViews(){
  main.querySelectorAll('[data-view]').forEach(el=>{
    const a=ANALYSES.find(x=>x.id===el.dataset.view),c=el.dataset.c?a.charts.find(x=>x.id===el.dataset.c):a;
    /* A chart that cannot be drawn says so in its place, and the rest of the page stands */
    let r=null;try{r=c.view(el)}catch(e){el.innerHTML='<p class="view-err">This chart could not be drawn from the newest data.</p>';console.error('chart',a.id,c.id||'',e)}
    if(el.getAttribute('role')==='tabpanel')liveCharts[a.id]=r;else track(r);
  });
  cleanup.push(()=>{Object.values(liveCharts).forEach(stopView);liveCharts={}});
}
/* Swap one question's chart in place. Everything else on the page keeps its state. */
/* The card under the chosen chart tab is measured from the tab, so it slides when another is chosen and follows
   the tabs when the page changes width */
const ctGlide=(root=document)=>root.querySelectorAll('.ctabs').forEach(tl=>{const on=tl.querySelector('.ctab[aria-selected="true"]'),g=tl.querySelector('.ctab-glide');if(!on||!g||!on.offsetWidth)return;
  g.style.width=on.offsetWidth+'px';g.style.height=on.offsetHeight+'px';g.style.transform=`translate(${on.offsetLeft}px,${on.offsetTop}px)`;
  if(!tl.classList.contains('ready'))requestAnimationFrame(()=>requestAnimationFrame(()=>tl.classList.add('ready')))});
addEventListener('resize',()=>ctGlide());
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(()=>ctGlide());
function selectChart(a,id,focus){
  if(!a.charts||a.layout!=='tabs')return;
  const c=a.charts.find(x=>x.id===id)||a.charts[0];
  chartSel[a.id]=c.id;
  const art=document.getElementById(a.id);if(!art)return;
  art.querySelectorAll('.ctab').forEach(t=>{const on=t.dataset.chart===c.id;t.setAttribute('aria-selected',on);t.tabIndex=on?0:-1;if(on&&focus)t.focus()});
  /* Where the tabs scroll, the row moves to keep the chosen one in sight */
  ctGlide(art);
  const tl=art.querySelector('.ctabs'),ton=tl&&tl.querySelector('[aria-selected="true"]');
  if(ton&&tl.scrollWidth>tl.clientWidth+1)tl.scrollTo({left:Math.max(0,ton.offsetLeft-28),behavior:LCC.reduce()?'auto':'smooth'});
  const old=art.querySelector('[role=tabpanel]');
  if(old.dataset.c!==c.id){
    stopView(liveCharts[a.id]);VZ.hideTip();
    const fresh=document.createElement('div');
    fresh.className='body cswap';fresh.id=old.id;fresh.tabIndex=0;fresh.setAttribute('role','tabpanel');fresh.setAttribute('aria-labelledby',`ct-${a.id}-${c.id}`);fresh.dataset.view=a.id;fresh.dataset.c=c.id;
    old.replaceWith(fresh);
    liveCharts[a.id]=c.view(fresh);
  }
  const rd=$('#rd-'+a.id);rd.innerHTML=readHtml(c.read,true);rd.hidden=!c.read;
  $('#sr-'+a.id).innerHTML=VZ.sources(c.src);
  sqlFill($('#sql-'+a.id),querySql(a));
}

/* SQL with its comments, strings, keywords and numbers marked, for the query under each chart, and the magnifier of a find
   field. The Studio (site/studio/) reads both from here. */
const sxEsc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const SX_KW='select|from|where|group|by|order|limit|join|left|inner|on|as|and|or|not|in|with|sum|avg|count|min|max|case|when|then|else|end|desc|asc|date_trunc|over|partition|having|distinct|union|all|is|null|between|interval';
const SX_RE=new RegExp(`(--[^\\n]*)|('(?:[^']|'')*')|\\b(${SX_KW})\\b|\\b(\\d+(?:\\.\\d+)?)\\b`,'gi');
const sxHl=sql=>sxEsc(sql).replace(SX_RE,(m,c,s,k,n)=>c?`<i class="c">${c}</i>`:s?`<i class="s">${s}</i>`:k?`<b>${k}</b>`:`<i class="n">${n}</i>`)+'\n';
const SX_FIND=svg('<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/>',15);
const HERO_RANGES={All:null,'1Y':'1Y','6M':'6M'};
/* The scorecard on the home page. Where each claim's evidence sits on the site today; a claim with no chart yet goes to its subject. */
const CLAIM_AT={intents_is_gaining_share:'market-share',volume_stayed_above_2bn_a_month:'intents-volume',capture_is_rising:'revenue-drivers',fee_base_is_widening:'who-pays',revenue_reaches_the_wallets:'wallet-check',revenue_wallets_keep_their_near:'wallet-use',etf_took_in_more_than_issuance:'etf-absorption',offsets_are_rising:'issuance-share',unlocks_are_behind:'unlocks',a_doubling_of_volume_reaches_deflation_after_the_cut:'net-issuance',near_fees_outgrew_the_median_peer:'fee-growth',near_is_dearer_than_the_median_peer:'rerating',fees_depend_on_one_partner:'who-pays',zcash_is_on_a_fifth_of_volume:'where-swaps-go',usage_is_falling:'accounts',intents_volume_leads_usage:'volume-and-users',intents_share_of_transactions_is_rising:'intents-traffic',ten_pools_hold_a_third:'concentration',liquid_staking_is_shrinking:'near-at-work',dollars_are_arriving_in_intents:'dollars'};
/* A claim's comparison in words, for a bar written out in full */
const SC_CMP={'>=':'at least','<=':'at most'};
const cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
const trim0=s=>s.replace(/\.0+(?=\D|$)/,'');
/* A claim's value in its own unit; a bar is written shorter, with no sign and no spare zeros */
const scNum=(v,u,bar)=>{if(v==null)return '–';const a=Math.abs(v);
  if(u==='share')return bar?trim0(fmt.pct(v,1)):fmt.pct(v,a<.001?3:1);
  if(u==='rate')return bar?(v<0?'−':'')+trim0(fmt.pct(a,1)):fmt.signedPct(v,a<.1?2:1);
  if(u==='share points')return bar?trim0((v*100).toFixed(1))+' points':(v>=0?'+':'−')+(a*100).toFixed(1)+' pts';
  if(u==='multiple')return bar?trim0(v.toFixed(1))+'×':(+v.toFixed(2)<0?'−':'')+a.toFixed(2)+'×';
  if(u==='USD')return fmt.usd(v,bar?0:2);
  if(u==='correlation')return bar?a.toFixed(2):(v>=0?'+':'−')+a.toFixed(2);
  return fmt.int(v)};
/* ============================================================================================
   THE CASE SO FAR. The scorecard as the long case's own argument: five links in the order they depend on each other,
   then the network they rest on. A rail gives each part one mark for each result, and the ledger under it lists every
   result with its number, in the same order. Counts, words and marks all come from gold.fct_thesis_scorecard, so the
   section redraws itself whatever registry/claims.csv holds. Claims that cannot be tested stay off this page.
   ============================================================================================ */
const csTested=()=>TH.scorecard.filter(c=>c.status==='holds'||c.status==='fails');
/* A close call sits within 15% of a bar of its own size, so the next reading could turn it. A bar of zero has no size. */
const CS_NEAR=.15,csNear=c=>!!c.threshold&&c.value!=null&&Math.abs(c.value/c.threshold-1)<=CS_NEAR;
const csNearWords=c=>{const d=c.value-c.threshold,a=Math.abs(d),u=c.unit,p=trim0((a*100).toFixed(1));
  const amt=u==='share'||u==='rate'||u==='share points'?`${p} ${p==='1'?'point':'points'}`:u==='multiple'?`${trim0(a.toFixed(2))}×`:u==='USD'?fmt.usd(a,1):u==='correlation'?a.toFixed(2):fmt.int(a);
  return `${amt} ${d<0?'below':'above'} its bar`};
const csBarWords=c=>`${SC_CMP[c.comparison]||''} ${scNum(c.threshold,c.unit,true)}`.trim();
/* The parts of the case. A claim joins a part by its id, or else by its pillar; within a part, claims follow the order
   of its pillars. A claim that fits no part is listed last under its own heading, so a new claim always shows. */
const CASE_PARTS=[
  {key:'growth',link:true,title:'Intents keeps growing',short:'growth',pillars:['growth'],claims:['volume_stayed_above_2bn_a_month']},
  {key:'fees',link:true,title:'NEAR receives more of the fees',short:'fees',pillars:['value capture','concentration']},
  {key:'token',link:true,title:'The revenue reaches the token',short:'the token',claims:['revenue_reaches_the_wallets','revenue_wallets_keep_their_near']},
  {key:'supply',link:true,title:'New supply is absorbed',short:'supply',pillars:['supply','demand']},
  {key:'price',link:true,title:'It is not priced in yet',short:'price',pillars:['valuation']},
  {key:'network',title:'The network holds up',short:'the network',pillars:['usage','security']},
];
const czParts=T=>{
  const partOf=c=>CASE_PARTS.find(p=>(p.claims||[]).includes(c.claim_id))||CASE_PARTS.find(p=>(p.pillars||[]).includes(c.pillar));
  const by=new Map(CASE_PARTS.map(p=>[p.key,[]])),rest=[];
  T.forEach(c=>{const p=partOf(c);(p?by.get(p.key):rest).push(c)});
  /* What supports the part first, then what counts against it */
  const build=(p,l,no)=>{const pl=p.pillars||[],rk=c=>{const k=pl.indexOf(c.pillar);return k<0?pl.length:k};
    const s=l.map((c,k)=>[c,k]).sort((a,b)=>rk(a[0])-rk(b[0])||a[1]-b[1]).map(x=>x[0]);
    const list=s.filter(c=>c.stands==='for').concat(s.filter(c=>c.stands!=='for'));
    return{...p,no,list,n:list.length,nFor:list.filter(c=>c.stands==='for').length}};
  let no=0;
  const out=CASE_PARTS.filter(p=>by.get(p.key).length).map(p=>build(p,by.get(p.key),p.link?++no:0));
  if(rest.length)out.push(build({key:'other',title:'Other evidence',short:'the other evidence'},rest,0));
  return out};
const czWord=n=>['no','one','two','three','four','five','six','seven','eight','nine','ten'][n]||String(n);
const czList=a=>a.length<2?a.join(''):a.slice(0,-1).join(', ')+' and '+lastOf(a);
/* How a part came out, in the same words on the rail and above its rows */
const czVd=p=>{const n=p.n,f=p.nFor;
  if(f===n)return n===1?'The one result supports it':n===2?'Both results support it':`All ${n} results support it`;
  if(!f)return n===1?'The one result counts against it':n===2?'Both results count against it':`All ${n} results count against it`;
  return `${f} of ${n} results ${f===1?'supports':'support'} it`};
/* The answer, in sentences built from the hero's figures on the newest full day: the verdict first, then what it rests
   on and how far away it is at the measured pace. Each clause has a wording for the opposite state, so the paragraph
   stays true when the data moves: the gap closed (no years), volume not growing (no years), a multiple at or under 1.
   The multiples and the years rest on fees; when those run past the settled day, `sf` marks the figure for czAnswer
   (a word joiner before it, which czAnswer turns into the dashed underline) and `s.soft` says a note is owed. */
const czVerdict=P=>{const s=[],X=HERO.dilution,off=X.offset_share,closed=off>=1,x0=HERO.breakEven.current,x1=HERO.breakEven.hsp029_end_state;
  const sf=v=>{if(x0&&heroSoft(x0.as_of_date)){s.soft=true;return '\u2060'+v}return v};
  const m0=x0?x0.breakeven_volume_multiple:null,m1=x1?x1.breakeven_volume_multiple:null,cut=`the cut of issuance to ${fmt.pct(GOV.capEnd,1)}, ${GOV.cutLive?'whose ramp has begun':'voted and not in force'}`;
  s.push(`<b>${closed?'The gap has closed.':'Not yet.'}</b> The long case needs the fees NEAR's revenue wallets receive and the gas burned to match the new NEAR the chain creates.`);
  s.push(closed?`Today they offset all of it: ${fmt.pct(off,1)}.`:`Today they offset ${fmt.pct(off,1)} of it.`);
  if(!closed&&m0!=null)s.push(m0>1?`To match it, Intents volume has to be ${sf(m0.toFixed(1)+'×')} today's${m1==null?'':m1>1?`, or ${sf(m1.toFixed(1)+'×')} after ${cut}`:`, and today's volume would do after ${cut}`}.`
    :`At the ${dm(x0.as_of_date)} price and NEAR's share of fees, today's Intents volume would already match it.`);
  if(x0&&HERO.growth!=null){const g=HERO.growth,down=VOL30!=null&&VOL30<0,y=r=>r&&r.years_to_breakeven!=null?sf(r.years_to_breakeven.toFixed(1)):null;
    const recent=VOL30==null?'':`, ${(g>0)===!down?'and':'though'} its newest 30 days are ${fmt.pct(Math.abs(VOL30),0)} ${down?'below':'above'} the 30 before`;
    const grew=`Volume ${g>0?`grew ${fmt.pct(g,0)}`:g<0?`fell ${fmt.pct(-g,0)}`:'did not grow'} over the last year${recent}`;
    if(closed||m0==null||m0<=1)s.push(grew+'.');
    else if(g<=0)s.push(`${grew}. At the yearly pace volume is not growing, so the gap does not close.`);
    else if(x0.years_to_breakeven!=null)s.push(`${grew}. At the yearly pace, with the price and NEAR's share of fees unchanged, matching it is about ${y(x0)} years away${m1!=null&&m1>1&&x1.years_to_breakeven!=null?`, or ${y(x1)} after the cut`:m1!=null&&m1<=1?', or as soon as the cut is in force':''}. That is arithmetic, not a forecast.`)}
  s.push('The count of results is not a vote: they do not weigh the same.');
  return s};
/* The objection a staker raises first: new NEAR is paid to stakers, so it dilutes only NEAR that is not staked. The
   staked share is the mean over the same 30 days as the yields, so it can differ by a point from the newest epoch's. */
const czStake=()=>{const X=HERO.dilution,k=X.staked_share,n=X.nominal_staking_yield_rate,r=X.real_staking_yield_rate;if(k==null||n==null||r==null)return '';
  return `New NEAR is paid mostly to stakers: over the 30 days to ${dm(X.date_day)}, ${fmt.pct(k,0)} of supply was staked and earned ${fmt.pct(n,1)} a year before pools' fees, ${r>0?`${fmt.pct(r,1)} after dilution, so the dilution falls on NEAR that is not staked`:'which does not keep up with dilution, so stakers lose share too'}.`};
/* Where the case stands, in sentences that stay grammatical for any outcome */
const czLede=P=>{
  const links=P.filter(p=>p.no),others=P.filter(p=>!p.no),full=links.filter(p=>p.nFor===p.n),hit=links.filter(p=>p.nFor<p.n),nL=links.length;
  const s=[];
  if(nL)s.push(full.length===nL?`All ${czWord(nL)} links of the case hold on every test.`:!full.length?'No link of the case holds on every test.'
    :`${cap(czWord(full.length))} of the ${czWord(nL)} links in the case ${full.length===1?'holds':'hold'} on every test: ${czList(full.map(p=>p.short))}.`);
  const bits=[];
  if(hit.length&&full.length){const ones=hit.every(p=>p.n-p.nFor===1);
    bits.push(hit.length===1?`${hit[0].short} has ${ones?'one result':'results'} against it`:`${czList(hit.map(p=>p.short))} ${ones?'each have one result':'have results'} against them`)}
  others.filter(p=>p.nFor<p.n).forEach(p=>{const n=p.n,a=n-p.nFor;
    bits.push(a===n?(n===1?`the one test of ${p.short} counts against it`:n===2?`both tests of ${p.short} count against it`:`all ${czWord(n)} tests of ${p.short} count against it`)
      :`${czWord(a)} of the ${czWord(n)} tests of ${p.short} ${a===1?'counts':'count'} against it`)});
  if(bits.length)s.push(cap(bits.length<3?bits.join(', and '):czList(bits))+'.');
  return s.join(' ')};
/* The same count by what a test reads (dim_claim.reading): where NEAR stands against a fixed bar, and which way it is
   moving between two stretches of time. A long case is a case about direction, so the two are said apart. */
const czWays=T=>{const of=k=>T.filter(c=>c.reading===k),st=of('state'),di=of('direction'),f=a=>a.filter(c=>c.stands==='for').length;
  return st.length&&di.length?`Of the ${czWord(st.length)} tests of where NEAR stands today, ${czWord(f(st))} ${f(st)===1?'supports':'support'} the case; of the ${czWord(di.length)} tests of which way it is moving, ${czWord(f(di))} ${f(di)===1?'does':'do'}.`:''};
/* The series a claim rests on, where the site carries one. A small line beside the claim shows whether its result is
   a trend or one reading; `bar` adds the claim's own bar where the series is in the bar's unit. A claim with no entry
   here, or whose series is missing, simply has no line. */
const CASE_TREND={
  intents_is_gaining_share:()=>({v:TH.marketShare.ratio}),
  volume_stayed_above_2bn_a_month:c=>({v:TH.unitEconomics.filter(r=>r.complete).map(r=>r.vol).slice(-18),bar:c.threshold}),
  capture_is_rising:()=>({v:TH.unitEconomics.filter(r=>r.complete&&r.fees>0).map(r=>r.capture).slice(-14)}),
  fee_base_is_widening:()=>({v:ccPaying}),
  revenue_wallets_keep_their_near:()=>{const h=LC.more.walletHeld,a=Object.values(h.accounts);return{v:h.d.map((_,i)=>d3.sum(a,x=>x[i]||0))}},
  etf_took_in_more_than_issuance:c=>({v:TH.etfAbsorption.ratio30.filter(v=>v!=null),bar:c.threshold}),
  offsets_are_rising:()=>({v:TH.dilution.offs.slice(-420)}),
  unlocks_are_behind:()=>{const k=LC.more.locked;return{v:k.lockups.map((x,i)=>x+(k.foundation[i]||0)).slice(-160)}},
  near_fees_outgrew_the_median_peer:()=>({v:LC.peerFeesWeekly.near.fees.slice(-78)}),
  near_is_dearer_than_the_median_peer:c=>{const mm=TH.multiples.monthly,near=mm['near|app_fees'],peers=Object.keys(mm).filter(k=>k.endsWith('|app_fees')&&!k.startsWith('near|')).map(k=>new Map(mm[k].m.map((m,i)=>[m,mm[k].v[i]])));
    return{v:near.m.map((m,i)=>{const p=peers.map(x=>x.get(m)).filter(x=>x>0);return near.v[i]>0&&p.length>2?near.v[i]/d3.median(p):null}),bar:c.threshold}},
  fees_depend_on_one_partner:c=>({v:TH.concentration.filter(r=>r.dimension==='channel_fees'&&r.complete).map(r=>r.top1),bar:c.threshold}),
  zcash_is_on_a_fifth_of_volume:c=>({v:TH.oneclickMix.zec,bar:c.threshold}),
  usage_is_falling:()=>({v:USE.sigRoll.slice(-400)}),
  intents_share_of_transactions_is_rising:()=>({v:BQ.traffic?BQ.traffic.roll:[]}),
  ten_pools_hold_a_third:c=>({v:LC.validatorsDaily.top10.slice(-400),bar:c.threshold}),
  liquid_staking_is_shrinking:()=>{const L=MO.lstDaily;return{v:L.d.map((_,i)=>d3.sum(Object.values(L.by),v=>v[i]||0)).slice(-400)}},
  dollars_are_arriving_in_intents:()=>({v:CPL.Q.dollars.slice(CPL.af)}),
};
/* The line is drawn on a 100 by 28 grid that stretches to its box; strokes keep their width, and the dot at the newest
   reading is a zero-length stroke with a round cap, so stretching never flattens it. */
const czSpark=c=>{const f=CASE_TREND[c.claim_id];if(!f)return '';
  let t;try{t=f(c)}catch(e){return ''}
  let v=((t&&t.v)||[]).filter(x=>x!=null&&isFinite(x));if(v.length<4)return '';
  const step=Math.ceil(v.length/64);if(step>1)v=v.filter((_,i)=>(v.length-1-i)%step===0);
  let lo=Math.min(...v),hi=Math.max(...v);if(t.bar!=null){lo=Math.min(lo,t.bar);hi=Math.max(hi,t.bar)}
  if(hi===lo)hi=lo+1;
  const X=i=>(i/(v.length-1)*100).toFixed(1),Y=x=>(25.5-(x-lo)/(hi-lo)*23).toFixed(1),line=v.map((x,i)=>`${i?'L':'M'}${X(i)},${Y(x)}`).join('');
  return `<svg class="cz-sp" viewBox="0 0 100 28" preserveAspectRatio="none" aria-hidden="true"><path class="ar" d="${line}L100,28L0,28Z"/>${t.bar!=null?`<path class="br" d="M0,${Y(t.bar)}H100"/>`:''}<path class="ln" d="${line}"/><path class="dt" d="M100,${Y(lastOf(v))}h0"/></svg>`};
/* A claim's outcome in words. A claim for the case supports it when it holds; a risk counts against the case when it
   passes its risk bar. The bar follows in the claim's own unit: "over" and "under" follow the test's comparison, so a
   risk tested with "at most" reads the other way round, and a bar of zero is any rise or any fall. */
const czState=c=>c.stands==='for'?'Supports the case':'Counts against the case';
/* Whether the sentence is true, said before what it means for the case, so a claim that failed never stands alone as
   an assertion: a claim for the case holds or does not; a risk, set off by "Risk:", is true today or not. */
const czRisk=c=>c.side==='bear'?'Risk: ':'';
const czResult=c=>c.side==='bear'?(c.status==='holds'?'True today':'Not true today'):(c.status==='holds'?'Holds':'Does not hold');
const czLabel=c=>`${czResult(c)}, so it ${czState(c).toLowerCase()}`;
const czBar=c=>{const up=c.comparison!=='<=',zero=!c.threshold&&(c.unit==='rate'||c.unit==='share points');
  if(c.side==='bear')return zero?`risk bar: any ${up?'rise':'fall'}`:`${(c.status==='holds')===up?'over':'under'} the risk bar of ${scNum(c.threshold,c.unit,true)}`;
  return `bar: ${zero?`any ${up?'rise':'fall'}`:csBarWords(c)}`};
/* Intents volume over the newest 30 days against the 30 before: the verdict and the note under the growth tests */
const VOL30=(()=>{const v=LC.intentsDaily.vol,n=v.length,a=d3.sum(v.slice(n-30)),b=d3.sum(v.slice(n-60,n-30));return b>0?a/b-1:null})();
/* One line under a group or a row where the headline number alone would mislead. Each is worked out from the data,
   and a note whose figures are missing is not shown. */
const czTry=(f,c)=>{try{return f(c)||''}catch(e){return ''}};
const GROUP_NOTE={
  growth:()=>VOL30==null?'':`The newest 30 days of volume are ${fmt.pct(Math.abs(VOL30),0)} ${VOL30<0?'below':'above'} the 30 before.`,
};
const CLAIM_NOTE={
  near_fees_outgrew_the_median_peer:()=>{const F=MKT.fast;return !F||F.g==null?'':`The fastest peer, ${F.name}, ${F.g<0?'fell':'rose'} ${fmt.pct(Math.abs(F.g),1)}: ${Math.abs(F.lead)<.01?'level with NEAR':`${Math.abs(F.lead*100).toFixed(0)} points ${F.lead>0?'behind':'ahead of'} NEAR`}.`},
  intents_is_gaining_share:()=>BQ.traffic?BQ.traffic.check:'',
  usage_is_falling:()=>{const G=BQ.game;return G?`${fmt.pct(G.share,0)} of the accounts that signed any transaction in these 30 days called ${G.name}. Outside it ${fmt.int(G.outside_now)} accounts a day signed, against ${fmt.int(G.outside_before)} six months earlier.`:''},
  capture_is_rising:()=>{const u=lastOf(ueDone),p=lastOf(TH.unitEconomics),part=p&&!p.complete&&p.fees>0?p:null;
    return `${fmt.pct(u.capture,0)} in ${monthName(u.m)}${part?` and ${fmt.pct(part.capture,0)} in ${monthName(part.m)} so far`:''}${u.m===lastMonth.start&&isFinite(LINES.share)?`; ${fmt.pct(LINES.share,0)} of ${monthName(u.m)}'s receipts match a fee that names the wallets`:''}.`},
  zcash_is_on_a_fifth_of_volume:()=>`${fmt.pct(lastOf(MIX.zec),0)} in ${monthName(lastOf(MIX.m))} alone.`,
  dollars_are_arriving_in_intents:()=>{const T=LC.more.capital.turns,i=T.month.length-1,m=T.month[i],y=T.month.indexOf(`${+m.slice(0,4)-1}${m.slice(4)}`);
    return `The pool turned over ${T.turns_per_30_days[i].toFixed(1)} times in ${monthName(m)}${y<0?'':`, ${T.turns_per_30_days[y].toFixed(1)} a year earlier`}.`},
  liquid_staking_is_shrinking:()=>{const g=CPL.stakeChg;return g==null?'':`All staked NEAR is ${fmt.pct(Math.abs(g),1)} ${g<0?'lower':'higher'} than before the 2025 cut.`},
  intents_volume_leads_usage:c=>{const l=LC.usage.lags.find(r=>r.leader==='intents_volume');return c.status==='holds'||!l?'':`No lead found: ${l.weeks} weeks cannot tell a link this weak from chance.`},
  revenue_reaches_the_wallets:c=>c.status==='fails'?"Because it does not hold, the revenue on this site is what NEAR's wallets received, not what NEAR reports.":'',
};
/* Claims that read complete months; the others read to their newest day */
const CZ_MONTHLY=['intents_is_gaining_share','capture_is_rising','fee_base_is_widening','dollars_are_arriving_in_intents','volume_stayed_above_2bn_a_month','fees_depend_on_one_partner','zcash_is_on_a_fifth_of_volume','near_fees_outgrew_the_median_peer','intents_share_of_transactions_is_rising'];
/* The stretch of time each claim's test reads, in words, worked out from the day the scorecard measured it. The row on
   the front page and the line under the claim's question both say it, so a result over three months is never taken
   for today's figure. Each entry follows the claim's test in registry/claims.csv; a claim with no entry says its day. */
const czMonth=(d,k)=>{const t=new Date(d+'T00:00:00Z');return new Date(Date.UTC(t.getUTCFullYear(),t.getUTCMonth()+k,1)).toISOString().slice(0,10)};
const czQtr=(d,k)=>`${monShort(czMonth(d,k-2))} to ${monShort(czMonth(d,k))}`;
const czQtrs=d=>`${czQtr(d,0)}, against ${czQtr(d,-3)}`;
const CLAIM_SPAN={
  intents_is_gaining_share:czQtrs,capture_is_rising:czQtrs,fee_base_is_widening:czQtrs,dollars_are_arriving_in_intents:czQtrs,near_fees_outgrew_the_median_peer:czQtrs,intents_share_of_transactions_is_rising:czQtrs,
  volume_stayed_above_2bn_a_month:d=>`The lowest month of ${czQtr(d,0)}`,
  fees_depend_on_one_partner:d=>czQtr(d,0),zcash_is_on_a_fifth_of_volume:d=>czQtr(d,0),
  revenue_reaches_the_wallets:d=>`All time, to ${dm(d)}`,revenue_wallets_keep_their_near:d=>`All time, to ${dm(d)}`,
  etf_took_in_more_than_issuance:d=>`30 days to ${dm(d)}`,
  offsets_are_rising:d=>`90 days to ${dm(d)}, against the 90 before`,
  usage_is_falling:d=>`30 days to ${dm(d)}, against six months earlier`,
  liquid_staking_is_shrinking:d=>`${dm(d)}, against a year earlier`,
  a_doubling_of_volume_reaches_deflation_after_the_cut:d=>`Modelled on ${dm(d)}`,
  intents_volume_leads_usage:d=>`Full weeks to ${dm(d)}`,
  ten_pools_hold_a_third:d=>`The epoch of ${dm(d)}`,
};
const czSpan=c=>c.as_of_date?(CLAIM_SPAN[c.claim_id]||(d=>`On ${dm(d)}`))(c.as_of_date):'';
/* A result as one row of its link's table: the claim with the time its test reads, how it came out, its trend, and
   its number over the bar it is read against */
const czCls=c=>c.stands==='for'?'is-for':'is-against';
const czBarLine=c=>`${czBar(c)}${csNear(c)?(c.side==='bear'?`, by ${csNearWords(c).replace(/ (below|above) its bar$/,'')}`:`, ${csNearWords(c)}`):''}`;
const czRow=c=>{const note=CLAIM_NOTE[c.claim_id]?czTry(CLAIM_NOTE[c.claim_id],c):'',mk=MKT.claimNote[c.claim_id];
  return `<li><a class="cz-r ${czCls(c)}" href="#${CLAIM_AT[c.claim_id]||'library'}" data-i="${c.claim_id}"><span class="czr-t"><i class="cz-m ${czCls(c)}" aria-hidden="true"></i><strong>${czRisk(c)}${c.claim}${c.pillar==='watch'?'<em class="cz-tag">tripwire</em>':''}</strong>${czSpan(c)?`<span class="cz-w">${czSpan(c)}</span>`:''}${mk?`<span class="cz-n">${mk}.</span>`:''}${note?`<span class="cz-n">${note}</span>`:''}</span><span class="czr-o"><b>${czResult(c)}</b><span class="sx-vh">, </span><span>so it ${czState(c).toLowerCase()}</span></span><span class="czr-p">${czSpark(c)}</span><span class="czr-v"><b>${scNum(c.value,c.unit)}</b><span>${czBarLine(c)}</span></span></a></li>`};
/* The answer in three parts: the verdict and what the case needs, the arithmetic with its figures set in ink, and
   the two cautions on how to read it */
const czAnswer=P=>{const s=czVerdict(P),ARI=' That is arithmetic, not a forecast.',tail=[];
  const body=s.slice(1,-1).map(x=>x.includes(ARI)?(tail.push(ARI.trim()),x.replace(ARI,'')):x);if(s.soft)tail.push(heroSoftNote());tail.push(lastOf(s));
  const figs=t=>figHtml(t).replace(/(?<![\w.>])(\d+\.\d+)(?= years| after the cut)/g,'<b class="n">$1</b>').replace(/\u2060<b class="n">/g,'<b class="n soft">').replace(/\u2060/g,'');
  return `<p class="czv-a">${s[0]}</p>${body.length?`<p class="czv-b">${figs(body.join(' '))}</p>`:''}<p class="czv-c">${tail.join(' ')}</p>`};
/* A side note opens on its own claim, set in ink: the words up to its first colon, or else its first sentence */
const czNote=(t,plain)=>{if(!t)return '';if(plain)return `<p>${t}</p>`;const c=t.indexOf(': '),d=t.indexOf('. '),k=c>0&&(d<0||c<d)?c+1:d>=0?d+1:t.length;return `<p><b>${t.slice(0,k)}</b>${t.slice(k)}</p>`};
/* Which link is in view, and whether every link is open. Kept here so the card comes back as the reader left it. */
let CZ_SEL=null,CZ_ALL=false;
const czSection=T=>{
  const P=czParts(T),nF=T.filter(c=>c.stands==='for').length,nA=T.length-nF;
  const dOf=f=>lastOf(T.filter(f).map(c=>c.as_of_date).filter(Boolean).sort()),mEnd=dOf(c=>CZ_MONTHLY.includes(c.claim_id)),dEnd=dOf(c=>!CZ_MONTHLY.includes(c.claim_id));
  const when=`${mEnd?`Tests on complete months read the three months to ${dm(mEnd)}. `:''}${dEnd?`${mEnd?'Each of the other tests':'Each test'} reads to its newest day, ${dm(dEnd)} at the latest. `:''}`;
  const mark=p=>p.no||'+';
  const lastLink=P.filter(p=>p.no).pop();
  const rail=P.map(p=>`<li class="${p.no?'':'cz-base'}${p===lastLink||!p.no?' cz-end':''}"><button class="cz-p" type="button" data-p="${p.key}" aria-expanded="false" aria-controls="cz-g-${p.key}"><span class="cz-no" aria-hidden="true">${mark(p)}</span><span class="cz-t">${p.title}</span><span class="cz-s" aria-hidden="true">${p.list.map(c=>`<i class="${c.stands==='for'?'is-for':'is-against'}" data-i="${c.claim_id}"></i>`).join('')}</span><span class="cz-vd">${czVd(p)}</span>${svg('<path d="M6 9l6 6 6-6"/>',18).replace('<svg ','<svg class="cz-chev" ')}</button></li>`).join('')+'<li class="cz-glide" role="presentation" aria-hidden="true"></li>';
  const heads='<div class="czr-h" aria-hidden="true"><span>Test</span><span>Result</span><span>Trend</span><span>Reading, and its bar</span></div>';
  const panels=P.map(p=>`<section class="czp" id="cz-g-${p.key}" data-p="${p.key}" aria-labelledby="cz-h-${p.key}" hidden><header class="czp-h"><span class="czp-nu" aria-hidden="true">${mark(p)}</span><h3 id="cz-h-${p.key}">${p.title}</h3></header><p class="czp-sub"><b>${czVd(p)}.</b>${GROUP_NOTE[p.key]&&czTry(GROUP_NOTE[p.key])?` ${czTry(GROUP_NOTE[p.key])}`:''}</p>${heads}<ul>${p.list.map(czRow).join('')}</ul></section>`).join('');
  return `<section class="case-sec" aria-labelledby="case-h">
    <div class="sec-head"><h2 id="case-h">The case so far</h2><span class="cz-tally"><span><i class="cz-m is-for" aria-hidden="true"></i><b>${nF}</b> ${nF===1?'result supports':'results support'} the long case</span><span><i class="cz-m is-against" aria-hidden="true"></i><b>${nA}</b> ${nA===1?'counts':'count'} against it</span></span></div>
    <div class="czv">
      <div class="czv-main">${czAnswer(P)}</div>
      <div class="czv-side">${czNote(czTry(czStake))}${czNote(czLede(P))}${czNote(czWays(T),true)}</div>
    </div>
    <div class="card cz" id="cz">
      <div class="cz-tip" id="cz-tip" hidden></div>
      <div class="cz-main">
      <div class="cz-side"><ol class="cz-rail" style="--n:${P.length}" aria-label="The parts of the long case, in order">${rail}</ol></div>
      <div class="cz-body">
        <div class="cz-bar">
          <div class="cz-ctl"><span class="cz-seg" role="group" aria-label="How much of the case to show"><button type="button" data-view="one" aria-pressed="true">One link</button><button type="button" data-view="all" aria-pressed="false">All ${T.length} tests</button></span><span class="cz-nav"><button type="button" data-step="-1" aria-label="Previous link">${svg('<path d="M15 6l-6 6 6 6"/>',18)}</button><button type="button" data-step="1" aria-label="Next link">${svg('<path d="M9 6l6 6-6 6"/>',18)}</button></span></div>
        </div>
        <div class="cz-panels">${panels}</div>
      <div class="cz-foot"><p>Each row is one test with a stated bar.${T.some(c=>c.pillar==='watch')?' A tripwire is a result that would change the author\'s mind if it stopped holding.':''} Select a row to see its chart and query.</p><p>${when}Each row states its own period. <a href="#method">How the claims were chosen</a><span aria-hidden="true"> · </span><a href="thesis/">The thesis</a></p></div>
      </div>
      </div>
      ${CZH?CZH.band():''}
    </div>
  </section>`};
/* Four findings the subject pages hold, each one line that leads with its figure and links to the question that shows
   it. Each line is built from the figures its question prints and says no more than the question does; a line whose
   figures or question are missing is left out, and the block shows only with two lines or more. */
const czFinds=()=>{const yr=LC.asOf.slice(0,4),live=id=>ANALYSES.some(a=>a.id===id&&isLive(a));
  const L=[
    ['wallet-check',()=>CHECK.open&&CHECK.gap>0?[fmt.usd(CHECK.gap,2),`of the revenue NEAR has reported since ${monthName(CHECK.from)} was not received by its wallets.`]:null],
    ['who-signs',()=>{const w=BQ.who;return w&&w.f.startsWith(w.ans[0])?[w.ans[0],`${w.f.slice(w.ans[0].length).trim()}.`]:null}],
    ['come-back',()=>{const one=(LC.more.bigquery.cohorts.rows||[]).filter(r=>r.months_later===1);if(!one.length)return null;
      const big=one.reduce((a,b)=>b.accounts>a.accounts?b:a),now=one.reduce((a,b)=>b.first_signed_year>a.first_signed_year?b:a),y=r=>String(r.first_signed_year)===yr?'this year':`in ${r.first_signed_year}`;
      return[fmt.pct(now.retained_share,1),big===now?`of the accounts that first signed ${y(now)}, the year with the most new accounts, signed again the next month.`
        :`of the accounts that first signed ${y(now)} signed again the next month, against ${fmt.pct(big.retained_share,1)} for ${big.first_signed_year}, the year with the most new accounts.`]}],
    ['treasury-share',()=>{const t=SUP.tre;if(!t.paid)return null;const one=t.payDays.every(d=>d.slice(0,4)===yr);
      return[`${fmt.compact(t.paid,1)} NEAR`,`was paid out by treasury.near ${one?'this year':`on ${t.when}`}, ${fmt.pct(t.ofSupply,1)} of supply; no House of Stake proposal covers these payouts.`]}],
  ].map(([id,f])=>{if(!live(id))return null;try{const r=f();return r&&r[0]&&r[1]?{id,v:r[0],t:r[1]}:null}catch(e){return null}}).filter(Boolean);
  if(L.length<2)return '';
  const an=id=>ANALYSES.find(x=>x.id===id),sub=id=>{const a=an(id);return a?subj(a.subject):null};
  /* A unit in words after the figure is set small, so the figure itself leads */
  const fig=v=>{const m=/^(.*\d\S*)\s+([A-Za-z]+)$/.exec(v);return m?`${m[1]}<small>${m[2]}</small>`:v};
  return `<section class="czf" aria-labelledby="czf-h"><div class="sec-head"><h2 id="czf-h">${cap(czWord(L.length))} findings from the evidence</h2></div>
    <ul class="czf-l card">${L.map(r=>{const s=sub(r.id);return `<li><a class="czf-r" href="#${r.id}"${s?` style="--hue:${s.hue}"`:''}><span class="czf-n"><b class="czf-v">${fig(r.v)}</b>${s?`<span class="czf-k"><i aria-hidden="true"></i>${s.short}</span>`:''}</span><span class="czf-x">${r.t}</span>${svg('<path d="M9 6l6 6-6 6"/>',16)}</a></li>`}).join('')}</ul></section>`};
/* The rail steps through the case: a link opens its tests, the arrows go to the link before and after, and the switch
   opens every link at once. A mark still lights its row and a row its mark; a mark of another link opens that link
   first. On a phone the rail is a list, so each link's tests open under its own line. */
const czWire=()=>{
  const box=$('#cz'),tip=$('#cz-tip');if(!box||!tip)return;
  const rail=box.querySelector('.cz-rail'),host=box.querySelector('.cz-panels');
  const tabs=[...rail.querySelectorAll('.cz-p')],keys=tabs.map(t=>t.dataset.p),panel=new Map([...box.querySelectorAll('.czp')].map(p=>[p.dataset.p,p]));
  const all=new Map(TH.scorecard.map(c=>[c.claim_id,c])),still=matchMedia('(prefers-reduced-motion: reduce)').matches,phone=matchMedia('(max-width:600px)');
  const steps=[...box.querySelectorAll('[data-step]')],views=[...box.querySelectorAll('[data-view]')];
  if(CZ_SEL!==''&&!keys.includes(CZ_SEL))CZ_SEL=keys[0];
  /* The tab behind the part in view glides to the next one. It is placed from that part's own box, so it holds where
     the parts stand in a column, in rows of three, or in one row, and it is placed again when the rail changes size. */
  const glide=rail.querySelector('.cz-glide'),lis=tabs.map(t=>t.parentNode),wide=matchMedia('(min-width:1001px)');
  /* With every part open on a wide window the chain follows the reader, and marks the part being read */
  let spy=keys[0];
  const inView=()=>CZ_ALL?(wide.matches?spy:null):CZ_SEL;
  const place=()=>{const li=lis[keys.indexOf(inView())];if(!glide)return;if(!li||phone.matches){glide.classList.remove('on');return}
    const one=lis.every(l=>l.offsetTop===lis[0].offsetTop),col=!one&&lis.every(l=>l.offsetLeft===lis[0].offsetLeft);let x,y,w,h;
    if(col){const b=li.firstElementChild;x=li.offsetLeft-6;y=li.offsetTop+b.offsetTop-1;w=rail.clientWidth-x+1;h=b.offsetHeight+2}
    else{const cs=getComputedStyle(rail),g=parseFloat(cs.columnGap)||0,pt=parseFloat(cs.paddingTop)||0;x=li.offsetLeft-g/2;w=li.offsetWidth+g;y=one?pt/2:li.offsetTop-10;h=one?rail.offsetHeight-pt/2+1:li.offsetHeight+20}
    glide.style.transform=`translate(${x}px,${y}px)`;glide.style.width=w+'px';glide.style.height=h+'px';
    glide.classList.toggle('col',col);glide.classList.toggle('free',!one&&!col);glide.classList.add('on')};
  const ro=new ResizeObserver(()=>{if(!document.contains(rail)){ro.disconnect();return}glide.classList.remove('ready');place();void glide.offsetWidth;glide.classList.add('ready')});
  const rowOf=id=>box.querySelector(`.cz-r[data-i="${id}"]`),markOf=id=>rail.querySelector(`i[data-i="${id}"]`);
  const paint=()=>{const k=keys.indexOf(CZ_SEL);
    box.classList.toggle('all',CZ_ALL);
    tabs.forEach(t=>{t.setAttribute('aria-expanded',String(CZ_ALL||t.dataset.p===CZ_SEL));t.parentNode.classList.toggle('on',t.dataset.p===inView())});
    keys.forEach((key,i)=>{const p=panel.get(key),home=phone.matches?tabs[i].parentNode:host;p.hidden=!(CZ_ALL||key===CZ_SEL);if(p.parentNode!==home)home.appendChild(p)});
    steps.forEach(b=>{b.disabled=CZ_ALL||k+ +b.dataset.step<0||k+ +b.dataset.step>=keys.length});
    views.forEach(b=>b.setAttribute('aria-pressed',String((b.dataset.view==='all')===CZ_ALL)));place()};
  const headMin=()=>{const hd=$('.head');return (hd?hd.getBoundingClientRect().bottom:0)+12};
  const alignTab=key=>{if(!key||CZ_ALL)return;
    const min=headMin(),p=panel.get(key);if(!p)return;
    if(phone.matches){const li=tabs[keys.indexOf(key)]&&tabs[keys.indexOf(key)].parentNode;if(!li)return;
      const top=li.getBoundingClientRect().top,pTop=p.getBoundingClientRect().top;
      if(top<min||pTop>min+(innerHeight-min)*.55)scrollBy({top:top-min,behavior:'instant'});
      return}
    if(wide.matches){const top=box.getBoundingClientRect().top;
      if(top<min||top>innerHeight-180)scrollBy({top:top-min,behavior:'instant'});
      return}
    const target=box.querySelector('.cz-bar')||p,top=target.getBoundingClientRect().top,pTop=p.getBoundingClientRect().top;
    if(pTop<min||pTop>innerHeight-160)scrollBy({top:top-min,behavior:'instant'})};
  const pick=(key,align=true)=>{CZ_SEL=key;paint();if(align)alignTab(key)};
  let cur=null;
  const lite=id=>{if(id===cur)return;[cur,id].forEach((x,k)=>{if(!x)return;const r=rowOf(x),m=markOf(x);if(r)r.classList.toggle('lit',!!k);if(m)m.classList.toggle('lit',!!k)});cur=id};
  const say=m=>{const c=all.get(m.dataset.i);if(!c){tip.hidden=true;return}
    tip.innerHTML=`<b>${czRisk(c)}${c.claim}</b><span>${scNum(c.value,c.unit)}: ${czLabel(c).toLowerCase()}, ${czBar(c)}</span>`;
    tip.hidden=false;const fb=box.getBoundingClientRect(),mb=m.getBoundingClientRect(),w=tip.offsetWidth;
    tip.style.left=Math.max(w/2+8,Math.min(fb.width-w/2-8,mb.left+mb.width/2-fb.left))+'px';tip.style.top=(mb.top-fb.top)+'px'};
  const show=(el,start)=>{el.scrollIntoView({behavior:still?'auto':'smooth',block:start?'start':'nearest'});el.classList.remove('flash');void el.offsetWidth;el.classList.add('flash')};
  rail.addEventListener('pointerover',e=>{const m=e.target.closest('i[data-i]');lite(m?m.dataset.i:null);if(m&&e.pointerType==='mouse')say(m);else tip.hidden=true});
  rail.addEventListener('pointerleave',()=>{lite(null);tip.hidden=true});
  rail.addEventListener('click',e=>{const m=e.target.closest('i[data-i]'),p=e.target.closest('.cz-p');if(!p)return;tip.hidden=true;
    const key=p.dataset.p;
    if(CZ_ALL){if(m)show(rowOf(m.dataset.i));else show(phone.matches?p.parentNode:panel.get(key),true);return}
    /* On a phone a second touch on the open link closes it */
    if(phone.matches&&!m&&key===CZ_SEL){pick('',false);return}
    pick(key,!m);if(m)show(rowOf(m.dataset.i))});
  rail.addEventListener('keydown',e=>{const d=e.key==='ArrowRight'||e.key==='ArrowDown'?1:e.key==='ArrowLeft'||e.key==='ArrowUp'?-1:0,i=tabs.indexOf(e.target.closest('.cz-p'));
    if(!d||i<0||!tabs[i+d])return;e.preventDefault();tabs[i+d].focus({preventScroll:true});if(!CZ_ALL)pick(keys[i+d])});
  steps.forEach(b=>b.addEventListener('click',()=>{const k=keys[keys.indexOf(CZ_SEL)+ +b.dataset.step];if(k)pick(k)}));
  /* Which part is under the reading line, a little below the header */
  const watch=()=>{if(!document.contains(box)){removeEventListener('scroll',watch);return}if(!CZ_ALL||!wide.matches)return;
    const line=(parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--head-h'))||58)+150;let k=keys[0];
    keys.forEach(key=>{if(panel.get(key).getBoundingClientRect().top<=line)k=key});
    if(k!==spy){spy=k;paint()}};
  addEventListener('scroll',watch,{passive:true});
  /* Opening every part starts from the one in view; going back to one part keeps the one being read, and brings the
     card's head back into the window if it had scrolled away */
  views.forEach(b=>b.addEventListener('click',()=>{const all=b.dataset.view==='all';if(all===CZ_ALL)return;CZ_ALL=all;
    if(all){spy=CZ_SEL||keys[0];paint();watch()}
    else{CZ_SEL=wide.matches?spy:(CZ_SEL||keys[0]);paint();const top=box.getBoundingClientRect().top,min=headMin();if(top<min)scrollBy({top:top-min,behavior:'instant'})}}));
  wide.addEventListener('change',()=>{if(main.contains(box))paint()});
  phone.addEventListener('change',()=>{if(!main.contains(box))return;if(!phone.matches&&!CZ_SEL)CZ_SEL=keys[0];paint()});
  const fromRow=e=>{const r=e.target.closest('.cz-r[data-i]');lite(r?r.dataset.i:null)};
  box.addEventListener('pointerover',e=>{if(!e.target.closest('.cz-rail'))fromRow(e)});
  host.addEventListener('pointerleave',()=>lite(null));
  box.addEventListener('focusin',fromRow);box.addEventListener('focusout',()=>lite(null));
  paint();if(glide)ro.observe(rail);
};
/* ============================================================================================
   THE SUBJECT'S READING. Each subject page opens with up to three gauges: a number, how it compares,
   and a small chart of how it got there, read from the same series as the questions below it.
   ============================================================================================ */
const gaugesOf=id=>{
  const I=LC.intentsDaily,Dd=LC.daily,ORD=['','1st','2nd','3rd','4th','5th','6th','7th'];
  const tidy=(x,y)=>{const k=x.map((d,i)=>i).filter(i=>y[i]!=null);return{x:k.map(i=>x[i]),y:k.map(i=>y[i])}};
  /* Full weeks only here, so a gauge never ends on a week of one or two days */
  const weeks=(d,series,keep)=>{const r=rollUp(d,[series],'week'),cut=r.open||periodEnd.week(lastOf(r.x))>lastOf(d)?-1:undefined;return{x:r.x.slice(0,cut).slice(-keep),y:r.series[0].values.slice(0,cut).slice(-keep)}};
  const ago=(d,y,days)=>{const day=new Date(Date.parse(lastOf(d)+'T00:00:00Z')-days*864e5).toISOString().slice(0,10),k=d.findIndex(x=>x>=day);return y[Math.max(0,k)]};
  const roll=(y,k)=>{let s=0;return y.map((v,i)=>{s+=v||0;if(i>=k)s-=y[i-k]||0;return i>=k-1?s/k:null})};
  const beside=(a,b)=>{const p=a/b-1;return Math.abs(p)<.005?'the same as':`${fmt.pct(Math.abs(p),0)} ${p>0?'more':'less'} than`};
  const month=x=>fmt.month(x),ends=(x,step)=>[step==='month'?month(x[0]):fmt.month(x[0]),step==='month'?month(lastOf(x)):step==='week'?`week of ${dm(lastOf(x))}`:dm(lastOf(x))];
  const line=(o,step)=>({kind:'line',when:step==='month'?month:step==='week'?wk:fmt.date,ends:ends(o.x,step),...o});
  const bars=(o,step)=>({...line(o,step),kind:'bars'});
  const G={
   intents:()=>{
    const n=I.d.length,v30=d3.sum(I.vol.slice(n-30)),p30=d3.sum(I.vol.slice(n-60,n-30)),f=Math.max(0,I.pub.findIndex(v=>v!=null)),d=I.d.slice(f),pub=I.pub.slice(f),vol=I.vol.slice(f);
    const conf=ix=>{let p=0,v=0;for(const i of ix){p+=pub[i]||0;v+=vol[i]||0}return v?Math.max(0,v-p)/v:null},m=d.length;
    return [
     bars({t:`Volume in the 30 days to ${dm(LC.windows.last)}`,to:'intents-volume',v:fmt.usd(v30,2),s:`${beside(v30,p30)} the 30 days before`,fmt:v=>fmt.usd(v,2),...weeks(I.d,{values:I.vol,how:'sum'},26)},'week'),
     line({t:`Share of six chains' DEX volume`,to:'market-share',v:fmt.pct(msQ.after,2),s:`${qShort(MSQ.now)}, against ${fmt.pct(msQ.before,2)} over ${qShort(MSQ.then)}`,fmt:v=>fmt.pct(v,2),when:m=>`the three months to the end of ${fmt.month(m)}`,x:MS.m.slice(2),y:MS.m.slice(2).map((_,k)=>msSum(MS.intents,k+2)/msSum(MS.peers,k+2))},'month'),
     line({t:'Settled confidentially',to:'how-confidential',v:fmt.pct(conf(d3.range(m-7,m)),0),s:`of the last 7 days, and ${fmt.pct(ueNow.confidential,0)} in ${monthName(ueNow.m)}`,fmt:v=>fmt.pct(v,0),...weeks(d,{of:conf},40)},'week'),
    ]},
   revenue:()=>[
     line({t:`New NEAR received or burned, 30 days to ${dm(DN.date_day)}`,to:'issuance-share',v:fmt.pct(DN.offset_share,1),s:`${fmt.pct(DN.revenue_inflow_30d_near/DN.minted_30d_near,1)} received by NEAR's wallets, the rest burned`,fmt:v=>fmt.pct(v,1),...tidy(DL.d.slice(offFrom),DL.offs.slice(offFrom))},'day'),
     ...(CHECK.open?[line({t:`Reported by NEAR and not received by its wallets, since ${monthName(CHECK.from)}`,to:'wallet-check',v:fmt.usd(CHECK.gap,2),s:`the wallets received ${Math.round(CHECK.paid/CHECK.booked*100)} cents for each dollar reported`,fmt:v=>fmt.usd(v,2),...(()=>{const k=CHECK.months.indexOf(CHECK.from),base=k?CHECK.run.page[k-1]-CHECK.run.got[k-1]:0,x=CHECK.months.slice(k);return{x,y:x.map((_,i)=>CHECK.run.page[k+i]-CHECK.run.got[k+i]-base)}})()},'month')]:[]),
     line({t:`NEAR held by the revenue wallets, ${dm(HELD.date)}`,to:'wallet-use',v:fmt.compact(HELD.now,2),s:`${fmt.pct(HELD.gone,1)} has left; ${HELD.none}`,fmt:v=>fmt.compact(v,2),x:HELD.d,y:HELD.day},'day'),
    ],
   supply:()=>[
     line({t:'New NEAR in 12 months, created or unlocked',to:'supply-curve',v:fmt.compact(SUP.now.all,1),s:`${fmt.compact(SUP.ago.all,1)} in the 12 months before`,fmt:v=>fmt.compact(v,1),x:SUP.g1x,y:SUP.g1y},'day'),
     line({t:`New NEAR a year outside the revenue wallets, 30 days to ${dm(DN.date_day)}`,to:'burn',v:fmt.signedPct(DN.net_inflation_rate),s:`supply itself grew ${fmt.pct(SHARE.total,2)}: the NEAR the wallets receive is held, not burned`,fmt:v=>fmt.signedPct(v),...tidy(SUP.ISS.d,SUP.ISS.net)},'day'),
     line({t:'Liquid staking paid, a year (stNEAR and rNEAR, 90 days)',to:'holder-return',v:fmt.pct(SUP.st.liq,1),s:`${fmt.pct(SUP.st.before,1)} before pool fees; issuance ${fmt.pct(SUP.st.iss,1)}`,fmt:v=>fmt.pct(v,1),...tidy(SUP.Y.d,SUP.Y.liquid)},'day'),
    ],
   usage:()=>{
    const X=LC.usage.days,UDD=MO.usageDaily,sig=tidy(Dd.d.slice(-730),USE.sigRoll.slice(-730)),cl=tidy(UDD.d,roll(UDD.ex_batch,30));
    const two=roll(X.hot.map((v,i)=>v+X.sweat[i]),30),all=roll(X.clean,30),ap=tidy(X.d,two.map((v,i)=>v==null?null:v/all[i]));
    return [
     line({t:'Distinct signers a day, 30-day average',to:'accounts',v:fmt.compact(USE.sig),s:`${fmt.compact(USE.sigYear)} a year earlier`,fmt:v=>fmt.compact(v),...sig},'day'),
     line({t:'Transactions a day without the two batch streams, 30-day average',to:'clean-usage',v:fmt.compact(USE.T.clean),s:`${USE.cm(USE.cleanYear)} a year earlier`,fmt:v=>fmt.compact(v),...cl},'day'),
     line({t:"Share of those from HOT's game and Sweat's relayer",to:'clean-usage',v:fmt.pct(USE.apps,1),s:`${fmt.pct(USE.apps6,1)} six months earlier`,fmt:v=>fmt.pct(v,1),...ap},'day'),
    ]},
   capital:()=>{
    const L=MO.lstDaily,ls={x:L.d,y:L.d.map((_,i)=>d3.sum(Object.values(L.by),v=>v[i]||0))},Q=CPL.Q;
    return [
     line({t:"NEAR's DeFi, counted in NEAR",to:'tvl-history',v:fmt.compact(CPL.now,1),s:`${CPL.less(CPL.chg)} a year earlier`,fmt:v=>fmt.compact(v,1),...weeks(CPL.F.d,{values:CPL.nearClean,how:'last'},104)},'week'),
     line({t:`Stablecoins in the Intents pool, ${dm(CPL.poolDay)}`,to:'dollars',v:fmt.usd(CPL.dollars),s:CPL.dollarsJan?`${(CPL.dollars/CPL.dollarsJan).toFixed(1)} times the figure on 1 January`:'public and confidential balances together',fmt:v=>fmt.usd(v),x:Q.d.slice(CPL.af),y:Q.dollars.slice(CPL.af)},'day'),
     line({t:'NEAR in liquid staking',to:'near-at-work',v:fmt.compact(CPL.lsNow,1),s:CPL.lsChg!=null?`${CPL.less(CPL.lsChg)} a year earlier`:`${fmt.compact(d3.max(ls.y),1)} at the ${fmt.month(ls.x[d3.maxIndex(ls.y)])} peak`,fmt:v=>fmt.compact(v,1),...ls},'day'),
    ]},
   builders:()=>{
    const D=DEVS,C=D.C,team=(t,h,y)=>line({t,to:'core-team',v:D.one(h.now),s:`${D.one(h.before)} in the ${D.half} weeks before; ${D.typical(h)}`,fmt:v=>String(Math.round(v)),x:C.d,y},'week');
    return [
     team('Authors a week on the core client',D.core,C.core),
     team('Authors a week on Chain Signatures',D.mpc,C.mpc),
     D.chain.bq?line({t:`Deploys a day, 30 days to ${dm(D.chain.bq.facts.last_day)}`,to:'code-on-chain',v:D.whole(D.chain.bq.facts.deploys_now),s:`${D.one(D.chain.bq.facts.deploys_first)} in the 30 days from ${dm(D.chain.bq.facts.first_day)}`,fmt:v=>fmt.int(v),x:D.chain.bq.cols.date_day,y:D.chain.bq.cols.deploys},'day')
      :line({t:`Contracts deployed a day, 30 days to ${dm(lastOf(D.chain.Dp.d))}`,to:'code-on-chain',v:D.whole(D.chain.ch.last30),s:D.chain.sub,fmt:v=>fmt.int(v),x:D.chain.Dp.d,y:D.chain.Dp.n},'day'),
    ]},
   market:()=>{const g=MKT.gauges;
    return [
     line({...g.price,to:'price',fmt:v=>v.toFixed(2)+'×'},'day'),
     line({...g.ratio,to:'rerating',fmt:v=>v.toFixed(2)+'×'},'day'),
     line({...g.token,to:'rerating--token',fmt:v=>`${fmt.int(v)}×`},'day'),
    ]},
   etf:()=>[
     line({t:`NEAR taken in over NEAR created, 30 days to ${dm(NRR.to30)}`,to:'etf-absorption',v:NRR.x2(NRR.r30),s:`${NRR.x2(NRR.cumRatio)} since trading began${NRR.underSince?`; under 1 since ${dm(NRR.underSince)}`:''}`,fmt:v=>NRR.x2(v),...NRR.ratio},'day'),
     line({t:`Net assets, ${dm(NRR.day)}`,to:'etf-value',v:fmt.usd(NRR.assets),s:NRR.goneText,fmt:v=>fmt.usd(v),...NRR.assetsBy},'day'),
     line({t:`NEAR in the fund, counted on chain, ${dm(NRR.chainDay)}`,to:'etf-size',v:fmt.compact(NRR.near,1),s:`${fmt.pct(NRR.circ,2)} of circulating supply; ${fmt.pct(NRR.ofStake,1)} of all staked NEAR`,fmt:v=>fmt.compact(v,1),...tidy(LC.etf.chain.d,LC.etf.chain.near)},'day'),
    ],
   governance:()=>{const g=GOV.gauges;
    return [
     line({...g.cap,to:'decision-size',fmt:v=>fmt.pct(v,1)},'day'),
     {kind:'bars',...g.voted,to:'who-decides',fmt:v=>fmt.pct(v,0),when:(x,i)=>g.voted.names[i],ends:['first vote','newest']},
     line({...g.venear,to:'voting-power',fmt:v=>fmt.compact(v,2)},'day'),
    ]},
   security:()=>{const g=SEC.gauges;
    return [
     line({...g.third,to:'stake-map',fmt:v=>String(Math.round(v))},'day'),
     line({...g.staked,...tidy(g.staked.x,g.staked.y),to:'stake-stays',fmt:v=>fmt.pct(v,1)},'day'),
     line({...g.signers,to:'mpc',fmt:(v,i)=>`${g.signers.needed[i]} of ${v}`},'day'),
    ]},
   quality:()=>{
    const open=dqCount('open'),rest=R.differs-open,hue={open:'#ef7563',fault:'#e8954a',defs:'#8b9693',design:'#2fe0a0',noted:'#5e6764'};
    return [
     {t:'Comparisons beyond their limit',to:'ledger',v:`${R.differs} of ${R.total}`,s:`the other ${R.agree} are within theirs`,parts:[['Between independent sources',R.independent_differs,'#ef7563'],['Same upstream',R.same_upstream_differs,'#e8954a']]},
     {t:'Gaps left unsettled',to:'disagreements',v:`${open} of ${R.differs}`,s:rest?`${numWord(rest)} accounted for`:'none accounted for',parts:DQ_ORDER.map(k=>[DQ_KINDS[k].t,dqCount(k),hue[k]])},
     {t:'Claims the data can settle',to:'untestable',v:`${TH.tally.for+TH.tally.against} of ${TH.scorecard.length+TH.open.length}`,s:`${TH.tally.for} for the long case, ${TH.tally.against} against`,parts:[['For',TH.tally.for,'#2fe0a0'],['Against',TH.tally.against,'#ef7563'],['Cannot be tested yet',TH.tally.open,'#8b9693']]},
    ]},
  };
  return (G[id]?G[id]():[]).filter(g=>g.parts||g.y.filter(v=>v!=null).length>2).slice(0,3);
};
/* Where the subject's claims stand: a claim belongs to the subject its evidence sits in */
const caseOf=id=>{const mine=TH.scorecard.filter(c=>{const at=CLAIM_AT[c.claim_id]||'';if(at===`s-${id}`)return true;const a=ANALYSES.find(x=>x.id===at);return!!a&&a.subject===id});return{for:mine.filter(c=>c.stands==='for').length,against:mine.filter(c=>c.stands==='against').length,open:mine.filter(c=>c.stands==='open').length,all:mine.length}};
/* Key numbers a gauge already states in other words or over a newer window: they are not repeated under the band */
const KP_COVERED={intents:['Volume, 30 days'],revenue:['New NEAR received or burned','NEAR held',"On NEAR's page, not received"],quality:['Differences']};
const esc=s=>String(s).replace(/\u2060/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
const gaugeHtml=(g,i)=>`<div class="gz-i" data-g="${i}"><div class="gz-w"><p class="gz-t">${g.to?`<a href="#${g.to}">${g.t}</a>`:g.t}</p><span class="gz-v">${g.v}</span><p class="gz-s">${g.s}</p></div>${g.parts
  ?`<div class="gz-f"><div class="gz-bar" role="img" aria-label="${esc(g.parts.map(p=>`${p[0]}: ${p[1]}`).join(', '))}">${g.parts.filter(p=>p[1]>0).map(p=>`<i style="flex:${p[1]};background:${p[2]}"></i>`).join('')}</div><div class="gz-key">${g.parts.filter(p=>p[1]>0).map(p=>`<span><i style="background:${p[2]}"></i>${p[0]} ${fmt.int(p[1])}</span>`).join('')}</div></div>`
  :`<div class="gz-f"><div class="gz-c" role="img" aria-label="${esc(`${g.t}: ${g.v}, ${g.s}. ${g.y.length} points, ${g.ends[0]} to ${g.ends[1]}.`)}"></div><div class="gz-e"><span>${g.ends[0]}</span><span>${g.ends[1]}</span></div></div>`}</div>`;
const readingHtml=(s,kp)=>{const gs=gaugesOf(s.id),c=caseOf(s.id);
  return `${gs.length||kp.length||c.all?'<div class="gz-box">':''}${gs.length?`<div class="gz" style="--n:${gs.length}">${gs.map(gaugeHtml).join('')}</div>`:''}${kp.length||c.all?`<div class="gz-also">${kp.length?`<dl>${kp.map(k=>`<div><dt>${k[0]}</dt><dd>${k[1]}</dd></div>`).join('')}</dl>`:''}${c.all?`<a class="gz-case" href="#overview"><span>On the scorecard</span>${c.for?`<b class="for">${c.for} for</b>`:''}${c.against?`<b class="against">${c.against} against</b>`:''}${c.open?`<b class="open">${c.open} not testable</b>`:''}</a>`:''}</div>`:''}${gs.length||kp.length||c.all?'</div>':''}`};
let gzId=0;
/* One gauge's chart. A series that starts near zero is drawn from zero with its area filled; one that does not is a line alone,
   so a filled area never suggests a baseline the chart does not have. */
function drawGauge(el,g){
  const fig=el.querySelector('.gz-c'),V=el.querySelector('.gz-v'),S=el.querySelector('.gz-s');if(!fig)return()=>{};
  const y=g.y,n=y.length,min=d3.min(y),max=d3.max(y),isBars=g.kind==='bars',zero=isBars||min>=0&&min/(max||1)<.62,lo=zero?Math.min(0,min):min-(max-min)*.14,hi=max+((max-min)||Math.abs(max)||1)*.08,uid=`gz${++gzId}`;
  let w=0,sx=null,sy=null,bw=0;
  const draw=()=>{const W=fig.clientWidth,H=fig.clientHeight;if(!W||!H||Math.abs(W-w)<2)return;w=W;
    sy=d3.scaleLinear([lo,hi],[H-1.5,5]);
    if(isBars){bw=W/n;const gap=Math.min(3,bw*.26);
      fig.innerHTML=`<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">${y.map((v,i)=>v==null?'':`<rect class="br${i===n-1?' now':''}" data-i="${i}" x="${(i*bw+gap/2).toFixed(1)}" y="${sy(Math.max(v,0)).toFixed(1)}" width="${Math.max(1,bw-gap).toFixed(1)}" height="${Math.max(1,Math.abs(sy(v)-sy(0))).toFixed(1)}" rx="${Math.min(2,(bw-gap)/2).toFixed(1)}"/>`).join('')}</svg>`;
      return}
    sx=d3.scaleLinear([0,n-1],[2,W-6]);
    const pts=y.map((v,i)=>[sx(i),v==null?null:sy(v)]),ln=d3.line().defined(p=>p[1]!=null).curve(d3.curveMonotoneX)(pts),ar=zero?d3.area().defined(p=>p[1]!=null).x(p=>p[0]).y0(sy(lo)).y1(p=>p[1]).curve(d3.curveMonotoneX)(pts):'';
    fig.innerHTML=`<svg viewBox="0 0 ${W} ${H}" aria-hidden="true"><defs><linearGradient id="${uid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--ink2);stop-opacity:.3"/><stop offset="1" style="stop-color:var(--ink2);stop-opacity:0"/></linearGradient></defs>${ar?`<path class="ar" d="${ar}" fill="url(#${uid})"/>`:''}<path class="ln" d="${ln}"/><line class="rule" y1="0" y2="${H}" x1="-9" x2="-9"/><circle class="dot" r="4" cx="${sx(n-1).toFixed(1)}" cy="${sy(y[n-1]).toFixed(1)}"/></svg>`};
  const at=ev=>{const r=fig.getBoundingClientRect(),px=ev.clientX-r.left;let i=isBars?Math.floor(px/bw):Math.round(sx.invert(px));i=Math.max(0,Math.min(n-1,i));if(y[i]==null)return;
    el.classList.add('on');V.textContent=g.fmt(y[i],i);S.textContent=g.when(g.x[i],i);
    if(isBars)fig.querySelectorAll('.br').forEach(b=>b.classList.toggle('at',+b.dataset.i===i));
    else{const d=fig.querySelector('.dot'),l=fig.querySelector('.rule');d.setAttribute('cx',sx(i));d.setAttribute('cy',sy(y[i]));l.setAttribute('x1',sx(i));l.setAttribute('x2',sx(i))}};
  const back=()=>{el.classList.remove('on');V.textContent=g.v;S.textContent=g.s;
    if(isBars)fig.querySelectorAll('.br.at').forEach(b=>b.classList.remove('at'));
    else if(sx){const d=fig.querySelector('.dot'),l=fig.querySelector('.rule');if(d){d.setAttribute('cx',sx(n-1));d.setAttribute('cy',sy(y[n-1]))}if(l){l.setAttribute('x1',-9);l.setAttribute('x2',-9)}}};
  draw();const ro=new ResizeObserver(draw);ro.observe(fig);
  fig.addEventListener('pointermove',at);fig.addEventListener('pointerdown',at);fig.addEventListener('pointerleave',back);fig.addEventListener('pointercancel',back);
  return()=>ro.disconnect();
}
const mountReading=s=>{const gs=gaugesOf(s.id);main.querySelectorAll('.gz-i').forEach(el=>{const g=gs[+el.dataset.g];if(g&&!g.parts)cleanup.push(drawGauge(el,g))})};

/* One line under every page title says how fresh the page is. Two switches, both set by hand. ON_HOLD: daily
   collection is paused, so the data is a fixed snapshot, and this line and the Sources page say so. STAYS_PUT: the
   data is collected every night on its own branch, but this site is kept on one snapshot, as it is while the entry
   is judged. Set both to false when the site follows the nightly run. */
const ON_HOLD=false,STAYS_PUT=false;
const ASOF_LINE=`Data through ${fmt.date(LC.asOf)}. Intents fees are final to ${dm(LC.windows.fees)}${FEE_SOFT?'<span class="soft-say">; a figure with a dashed underline uses later fees, which can still be revised</span>':''}. NEAR's dashboard was last read on ${dm(LC.windows.duneRead)}.${ON_HOLD?' This is a fixed snapshot: daily collection is on hold for now.':STAYS_PUT?' This page stays on this snapshot while the entry is judged; newer days are collected every night.':''}`;
/* The terms a reader needs before the first chart of a subject, one entry each, in fixed words that hold no figure that moves.
   `t` is the entries as [term, meaning]; `note` is a sentence that holds for every figure on the page. */
const TERMS={
  intents:{t:[
    ['NEAR Intents',`A service for swapping tokens across blockchains: a user states the swap, market makers (solvers) compete to fill it, and a contract on NEAR, intents.near, settles it and holds the tokens.`],
    ['1Click',`NEAR Intents' ready-made swap service for apps and wallets, which add their own fee, the app fee.`],
    ['Fees and revenue',`Fees are everything users pay on swaps; revenue is the part that arrives in NEAR's three revenue wallets.`],
    ['Confidential swap',`A swap that settles in the same contract, with who swapped what kept private.`]],
   note:`Volume, fees and the split into public and confidential are NEAR's own figures.`},
  revenue:{t:[
    ['Revenue',`What three accounts receive from the Intents contract: the Buyback wallet, the Front-end fund and the 1Click fund, all listed on NEAR's revenue page.`],
    ['Buybacks',`NEAR's name for the NEAR those accounts receive. Since April 2026 it arrives as NEAR, so no purchase can be seen.`],
    ['Issuance',`The new NEAR the chain creates to pay stakers and its treasury.`]]},
  supply:{t:[
    ['New NEAR',`The chain creates new NEAR every epoch, a few hours, to pay those who secure it: nine tenths to stakers and one tenth to treasury.near.`],
    ['Gas',`The fee on each transaction. It is burned.`],
    ['Supply growth',`NEAR created less NEAR burned. NEAR that the revenue wallets receive is held, not burned, so it still counts in supply.`],
    ['HSP-029',`A proposal to lower issuance to ${fmt.pct(GOV.capEnd,1)} a year; ${GOV.cutLive?'its ramp has begun':'it is voted and not in force'}.`]]},
  governance:{t:[
    ['House of Stake',`NEAR's body for votes by token holders.`],
    ['veNEAR',`Voting power. A holder locks NEAR and receives veNEAR.`],
    ['A passed vote',`Does not change the chain: validators must adopt a new version of the protocol.`],
    ['HSP-029',`The proposal to lower issuance from 2.5% to ${fmt.pct(GOV.capEnd,1)} a year over 24 months.`]]},
  etf:{t:[
    ['NRR',`The Bitwise NEAR ETF, a fund listed in the United States whose shares hold staked NEAR.`],
    ['NAV',`The value of the NEAR behind one share.`],
    ['Creating and redeeming',`Large dealers create shares by delivering NEAR to the fund and redeem them to take NEAR out, in baskets of 10,000 shares.`],
    ['Seed',`The shares issued before trading began.`]]},
  market:{t:[
    ['Multiple',`Market cap divided by a year of income: how many years of today's income the valuation equals.`],
    ['App fees and gas',`App fees are what users pay the applications on a chain; gas is what they pay the chain itself.`],
    ['Peers',`Aptos, Avalanche, Ethereum, Solana, Sui and TON. The median peer is the middle one of the six.`]],
   note:`NEAR's market cap counts nearly all of its supply and each peer's counts what its project reports as circulating, so NEAR looks dearer beside them than it would on one rule.`},
  capital:{t:[
    ['TVL',`The dollar value of tokens deposited in a chain's applications.`],
    ['Counted once',`A token deposited in two places is counted in one.`],
    ['Liquid staking token',`A receipt for staked NEAR (stNEAR, rNEAR, LiNEAR) that earns the staking rate and can be sold without the wait to unstake.`],
    ['Rhea',`Runs NEAR's largest lending market and exchange.`],
    ['Intents pool',`The tokens held in the intents.near contract.`]]},
  usage:{t:[
    ['Signer',`An account that signed its own transaction that day.`],
    ['Active accounts',`These also count users whose transactions a relayer signed and paid for. Neither figure counts people.`],
    ['Automated jobs',`Two of them made up most of NEAR's transactions until 2 April 2026 and are left out where the page says so.`],
    ...(BQ.traffic&&BQ.traffic.two?[['Sent to, and touching',BQ.traffic.two]]:[]),
    ...(()=>{const e=[...new Set((LC.usage.contracts||[]).map(c=>c.entity).filter(Boolean))];return e.length>1?[[`${e[0]} and ${e[1]}`,`The two busiest applications, named from their account names.`]]:[]})()]},
  security:{t:[
    ['Validators',`They run the chain. Holders stake NEAR with them through staking pools and share the new NEAR.`],
    ['A third of the stake',`If pools holding over a third of the stake stop, the chain cannot finalise blocks.`],
    ['Chain Signatures',`Lets a NEAR account sign transactions on other blockchains; its key is split among operators, and a set number of them must cooperate to sign.`]]},
  builders:{t:[['Author',`A GitHub account with a commit that week.`]]},
};
/* The glossary at the head of a subject, and the limits at its foot: one build, closed and open. A limit's opening words, up to its first full stop or colon, are set as its lead. */
const ICON_LEXI=svg('<path d="M12 6.6C10.2 5.3 7.7 4.6 4.5 4.6v12.8c3.2 0 5.7.7 7.5 2 1.8-1.3 4.3-2 7.5-2V4.6c-3.2 0-5.7.7-7.5 2Z"/><path d="M12 6.6v12.8"/>',18);
const ICON_OPEN=svg('<circle cx="12" cy="12" r="8.6" stroke-dasharray="2.7 3.05"/><path d="M9.7 9.7a2.35 2.35 0 1 1 3.5 2.05c-.8.46-1.2.95-1.2 1.85"/><path d="M12 16.5h.01"/>',18);
const termsHtml=s=>{const T=TERMS[s.id];if(!T)return'';
  return `<aside class="lexi" aria-labelledby="lexi-h"><header class="lexi-head"><span class="lexi-ic" aria-hidden="true">${ICON_LEXI}</span><h2 id="lexi-h">In plain words</h2><span class="lexi-n">${T.t.length} ${T.t.length>1?'terms':'term'}</span></header><dl class="lexi-list${T.t.every(([k,d])=>k.length+d.length<=110)?' short':''}" data-n="${T.t.length}">${T.t.map(([k,d])=>`<div class="lexi-it"><dt>${k}</dt><dd>${d}</dd></div>`).join('')}</dl>${T.note?`<p class="lexi-note">${T.note}</p>`:''}</aside>`};
const limitsHtml=s=>{const l=s.limits||[];if(!l.length)return'';
  return `<aside class="lexi open" aria-labelledby="lexi-o"><header class="lexi-head"><span class="lexi-ic" aria-hidden="true">${ICON_OPEN}</span><h3 id="lexi-o">What this page cannot tell you</h3><span class="lexi-n">${l.length} ${l.length>1?'limits':'limit'}</span></header><ul class="lexi-list">${l.map(t=>{const m=t.match(/^(.*?[.:])\s+(.+)$/s);return `<li class="lexi-it">${m?`<b>${m[1]}</b> ${m[2]}`:`<b>${t}</b>`}</li>`}).join('')}</ul></aside>`};
/* The front page keeps to the investment case. How the sources agree has its own subject (Quality) and the Sources page, so neither shows here. */
const HOME_HIDDEN=['quality'];
/* What each subject's signature chart shows, under it in the hero */
const SIG={intents:`Volume by chain, all routes, 30 days to ${dm(LC.windows.dune)}`,revenue:`Revenue received each month, to ${lastMonth.name}`,supply:`NEAR created in each full month, from ${fmt.month(SUP.months[0][0])}`,usage:'Transactions each day, one stripe per day',capital:'Value held in the NEAR Intents pool, week by week',builders:'Authors on the core client each week',market:'NEAR price, week by week',etf:'Daily flows since launch',governance:'Accounts that voted on each real vote, oldest first',security:'Share of stake, largest pools first',quality:`How the ${R.total} comparisons between sources came out`};
/* How n question cells sit when at most 5, 4, 3 or 2 fit on a row: the fewest rows, as level as they can be. `t` is how
   many tracks the grid needs, `top` how many each cell of a full row takes, `end` how many each cell of the last row
   takes, and `from` the first cell of the last row; a short last row then fills its row in equal parts. */
const qLay=n=>{const gcd=(a,b)=>b?gcd(b,a%b):a;
  return [5,4,3,2].map(m=>{const rows=Math.ceil(n/m)||1,cols=Math.ceil(n/rows)||1,last=n-cols*(rows-1)||cols,t=cols*last/gcd(cols,last);return{m,t,top:t/cols,end:t/last,from:n-last}})};
const pgLink=(t,dir)=>{const lead=dir==='prev'?ARROW+'Previous subject':'Next subject'+ARROW;
  return t?`<a class="pg ${dir}" href="#s-${t.id}" style="--hue:${t.hue}"><span class="pg-t"><small>${lead}</small><b>${t.name}</b><span class="pg-f"><span class="pg-v">${t.val}</span><span class="pg-l">${t.lab}</span></span></span>${t.viz?`<span class="pg-viz" data-id="${t.id}" aria-hidden="true"></span>`:''}</a>`
    :`<a class="pg ${dir} solo" href="#overview"><span class="pg-t"><small>${dir==='prev'?ARROW+'Back to':'Back to'+ARROW}</small><b>The overview</b><span class="pg-f"><span class="pg-l">The case, the claims and every subject</span></span></span></a>`};
/* SITE-LEVEL PAGES. Sources and the Library open like a subject page: a night hero that ends in three gauges, then the sheet. */
const META_HUE='#1fb58a',LIBST={q:'',s:'',f:'',src:''};
const ICON_OUT=svg('<path d="M14 5h5v5"/><path d="M19 5l-8 8"/><path d="M18 14v4a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h4"/>',15);
const ICON_TERMS=svg('<path d="M7 3.5h7l4 4V20a.5.5 0 0 1-.5.5h-10A.5.5 0 0 1 7 20z"/><path d="M14 3.5V8h4"/><path d="M9.5 12.5h5M9.5 16h5"/>',15);
/* A gauge whose chart is a bar in parts. With key:false the parts are named only on hover, for a bar of many parts. */
const mtGauge=g=>`<div class="gz-i"><div class="gz-w"><p class="gz-t">${g.to?`<a href="#${g.to}">${g.t}</a>`:g.t}</p><span class="gz-v">${g.v}</span><p class="gz-s">${g.s}</p></div><div class="gz-f"><div class="gz-bar" role="img" aria-label="${esc(g.parts.map(p=>`${p[0]}: ${p[1]}`).join(', '))}">${g.parts.filter(p=>p[1]>0).map(p=>`<i style="flex:${p[1]};background:${p[2]}" title="${esc(`${p[0]}: ${p[1]}`)}"></i>`).join('')}</div><div class="gz-key">${g.key===false?'':g.parts.filter(p=>p[1]>0).map(p=>`<span><i style="background:${p[2]}"></i>${p[0]} ${fmt.int(p[1])}</span>`).join('')}</div></div></div>`;
const mtHero=(title,lede,gs,also)=>`<section class="night s-night mt-hero"><div class="wrap s-hero"><nav class="s-top" aria-label="Page"><a class="crumb" href="#overview">Overview</a></nav><div class="s-head mt-head"><div><h1>${title}</h1><p>${lede}</p><p class="s-asof">${ASOF_LINE}</p></div></div><div class="gz-box"><div class="gz" style="--n:${gs.length}">${gs.map(mtGauge).join('')}</div>${also?`<div class="gz-also">${also}</div>`:''}</div></div></section>`;
/* How a source is read, from the access note kept for it: every night, on request or by hand */
const srcAccess=id=>(LC.lineage.sources[id]||{}).access||'';
const srcRead=id=>id==='registry'||/^by hand/i.test(srcAccess(id))?'hand':/on request/i.test((VZ.sourceInfo(id)||{}).how||'')?'request':'script';
const V={
 overview(){
  tmSubject=null;
  const live=ANALYSES.filter(isLive),planned=ANALYSES.filter(a=>!isLive(a));
  /* Questions still to come show only while there are some */
  const next=planned.filter(a=>!HOME_HIDDEN.includes(a.subject));
  /* The case so far is the warehouse's scorecard (gold.fct_thesis_scorecard), drawn by czSection and wired by czWire */
  const caseHtml=czSection(csTested());
  /* The hero reads the newest full day (LC.hero), as the subject pages do, while the scorecard waits for the settled
     day: new NEAR at each day's price and what the revenue wallets received are final once a day has ended. NEAR's share of fees and the
     volume to break even rest on Intents fees, which can still be revised after the settled day, so a figure that reads
     those days is drawn with a dashed underline and the panel says why. */
  const HN=LC.hero,HX=HN.dilution,hDay=HN.day,hSettled=HN.settled;
  const hIss=HX.minted_30d_usd,hRec=HX.revenue_inflow_30d_usd,hClosed=hRec>=hIss,hBar=Math.min(100,100*hRec/hIss).toFixed(1);
  /* The offset's two parts in points, rounded so that they add up to the headline as shown, as SHARE does */
  const hT=Math.round(HX.offset_share*1000)/10,hR=Math.round(HX.revenue_inflow_30d_near/HX.minted_30d_near*1000)/10,hB=Math.round((hT-hR)*10)/10;
  const hGrow=HX.gross_inflation_rate*(1-HX.burn_30d_near/HX.minted_30d_near),hMult=(HX.minted_30d_near-HX.burn_30d_near)/HX.revenue_inflow_30d_near;
  const sc0=HN.breakEven.current,sc1=HN.breakEven.hsp029_end_state,hFS=HN.feeShare,hSoft={be:sc0.as_of_date>hSettled,fs:hFS.now.soft>0};
  const softB=(on,v)=>on?`<b class="soft">${v}</b>`:`<b>${v}</b>`,softA=on=>on?' aria-describedby="hfig-soft"':'';
  /* The chart's revenue is what the wallets received, the headline's measure, which runs to the newest day */
  const HD=LC.daily,IN=LC.more.inflowNearDaily,hEnd=hDay,hRev=new Map(IN.d.map((d,k)=>[d,IN.usd[k]]));
  const hIssued=HD.d.map((d,k)=>HD.minted[k]!=null&&HD.price[k]!=null?HD.minted[k]*HD.price[k]:null),hKept=HD.d.map(d=>d>hEnd?null:hRev.get(d)||0);
  let hStep='week',hFrom=null;
  /* Where the case stands on the scorecard, for the foot of the figures panel */
  const hTested=csTested(),hFor=hTested.filter(c=>c.stands==='for').length,hAgainst=hTested.filter(c=>c.stands==='against').length;
  const iss=(from)=>{const i0=HD.d.findIndex(d=>d>=(from||'2024-12-09')),i1=HD.d.findIndex(d=>d>hEnd),cut=a=>a.slice(i0,i1<0?undefined:i1);const r=rollUp(cut(HD.d),[{name:'Value of NEAR created',values:cut(hIssued),how:'sum',color:'--h-iss',label:'Created',area:true,width:2.5},{name:'Revenue received',values:cut(hKept),how:'sum',color:'--h-kept',label:'Received',area:true,width:2.5}],hStep);return{...r,tipDate:stepTip(hStep)}};
  main.innerHTML=`<section class="night"><div class="wrap hero">
    <div class="hero-top">
      <div>
        <p class="hero-kick"><b>The Long Case</b><span>An investment case for NEAR, tested claim by claim</span></p>
        <h1>NEAR created <span class="h-n h-iss">${fmt.usd(hIss)}</span> of new tokens in 30 days. <span class="h-b">Its revenue wallets received <span class="h-n h-kept">${fmt.usd(hRec)}</span>${hClosed?', more than that':''}.</span></h1>
        <div class="gapbar"><div class="gb-track" role="img" aria-label="To one scale: ${fmt.usd(hRec)} received beside ${fmt.usd(hIss)} created in the 30 days to ${dm(hDay)}"><i style="width:${hBar}%"></i></div><div class="gb-key" style="--k:${hBar}%" aria-hidden="true"><span class="k">Received</span><span class="g">${hClosed?'':'the gap'}</span></div></div>
        <p class="lede">The 30 days to ${dm(hDay)}: new NEAR at each day's price, beside what fees on <span class="tm" tabindex="0" data-tm="intents">NEAR Intents</span> sent to NEAR's <span class="tm" tabindex="0" data-tm="wallets">revenue wallets</span>. ${hClosed?'On these 30 days the gap is closed.':'The long case is that this gap closes. It has not closed yet.'} Below is the evidence, for and against.</p>
        <div class="hero-cta"><button type="button" class="hbtn pri" data-go="case">Read the case${svg('<path d="M12 5v14M6 13l6 6 6-6"/>',17)}</button><a class="hbtn alt" href="docs/">Browse the data${ARROW}</a></div>
      </div>
      <aside class="hfig" aria-labelledby="hfig-h">
        <h2 class="hfig-h" id="hfig-h">Four figures the case turns on</h2>
        <div class="stats">
          <a class="stat" href="#issuance-share"><b>${fmt.pct(HX.offset_share,1)}</b><span><strong>Issuance offset</strong>of the NEAR created in the 30 days to ${dm(hDay)}: ${hR.toFixed(1)}% received by NEAR's wallets, ${hB.toFixed(1)}% burned, counted in NEAR</span></a>
          <a class="stat" href="#burn"><b>${fmt.signedPct(HX.net_inflation_rate)}</b><span><strong>Net new supply</strong>a year: growth of the NEAR outside the revenue wallets, 30 days to ${dm(hDay)}; total supply grows ${fmt.pct(hGrow,2)}</span></a>
          <a class="stat" href="#revenue-drivers"${softA(hSoft.fs)}>${softB(hSoft.fs,fmt.pct(hFS.now.share,1))}<span><strong>NEAR's share of fees</strong>of the fees on Intents received by NEAR's wallets over ${qShort(hFS.now)}, against ${fmt.pct(hFS.then.share,1)} over ${qShort(hFS.then)}</span></a>
          <a class="stat" href="#net-issuance--scenarios"${softA(hSoft.be)}>${softB(hSoft.be,sc0.breakeven_volume_multiple.toFixed(1)+'×')}<span><strong>Volume to break even</strong>${sc0.breakeven_volume_multiple<=1?"today's Intents volume already covers issuance":"today's Intents volume for the wallets to receive as much NEAR as is created"} at the ${dm(sc0.as_of_date)} price; ${hMult.toFixed(1)}× on the NEAR the wallets received over the 30 days; ${sc1.breakeven_volume_multiple.toFixed(1)}× after the cut to ${fmt.pct(GOV.capEnd,1)}${GOV.cutLive?', where the ramp ends':', voted and not in force'}</span></a>
        </div>
        ${hSoft.be||hSoft.fs?`<p class="hfig-soft" id="hfig-soft">${heroSoftNote()}</p>`:''}
        <button type="button" class="hfig-sc" data-go="case"><span class="sc-bar" aria-hidden="true"><i class="sc-for" style="flex:${hFor}"></i><i class="sc-con" style="flex:${hAgainst}"></i></span><span class="sc-t">On the scorecard, <b>${hFor}</b> ${hFor===1?'result supports':'results support'} the long case and <b>${hAgainst}</b> ${hAgainst===1?'counts':'count'} against it</span>${svg('<path d="M12 5v14M6 13l6 6 6-6"/>',16)}</button>
      </aside>
    </div>
    <div class="hero-chart">
      <div class="hc-top"><span class="hc-key"><span data-each="Value of NEAR created each "><i style="background:var(--h-iss)"></i>Value of NEAR created each week</span><span data-each="Revenue received each "><i style="background:var(--h-kept)"></i>Revenue received each week</span></span><span style="display:inline-flex;flex-wrap:wrap;align-items:center;gap:6px 12px">${VZ.sources(['fastnear','rpc','coinmetrics'])}<span class="seg" id="hg" role="group" aria-label="Time step"></span><span class="seg" id="hr" role="group" aria-label="Time range"></span></span></div>
      <div id="ov-main"></div>
    </div>
  </div></section>
  <div class="sheet"><div class="wrap">
    ${caseHtml}
    ${czFinds()}
    <div class="sec-head"><h2>Subjects at a glance</h2><a href="#library">${live.length} questions in the library${planned.length?`, ${planned.length} planned`:''}</a></div>
    <div class="bento" id="grid"></div>
    ${next.length?`<div class="sec-head"><h2>What is next</h2></div><section class="nx" aria-labelledby="nx-h">
      <header><h3 id="nx-h">Coming next</h3><span>${next.length} planned</span></header>
      <ul>${next.map(a=>`<li><a href="#${a.id}" style="--hue:${subj(a.subject).hue}">${a.q}</a></li>`).join('')}</ul>
    </section>`:''}
  </div></div>`;
  czWire();if(CZH)CZH.wire();
  main.querySelectorAll('.hfig .stat>span').forEach(s=>{const st=s.querySelector('strong');if(!st)return;const h=st.outerHTML;s.innerHTML=h+figHtml(s.innerHTML.slice(h.length))});
  /* The hero's two ways to the case scroll to it, clear of the header */
  main.querySelectorAll('[data-go="case"]').forEach(b=>b.addEventListener('click',()=>{const el=main.querySelector('.case-sec');if(el)scrollTo({top:el.getBoundingClientRect().top+scrollY-$('.head').offsetHeight-18,behavior:LCC.reduce()?'auto':'smooth'})}));
  const hChart=timeChart($('#ov-main'),{type:'line',...iss(),endLabels:true,noLegend:true,yFmt:v=>fmt.usd(v,0),tipFmt:fmt.usd,height:Math.max(188,Math.min(232,innerHeight-680)),marks:[{d:'2026-02-23',label:'Fee switch'}]});
  track(hChart);
  const hr=$('#hr');const paintR=cur=>{hr.innerHTML=Object.keys(HERO_RANGES).map(k=>`<button aria-pressed="${k===cur}" data-k="${k}">${k}</button>`).join('')};paintR('All');
  hr.addEventListener('click',e=>{const k=e.target.dataset.k;if(!k)return;paintR(k);hFrom=LCC.rangeFrom(HERO_RANGES[k]);hChart.update(iss(hFrom))});
  const hg=$('#hg'),paintG=()=>{hg.innerHTML=Object.keys(STEP_NAME).map(k=>`<button aria-pressed="${k===hStep}" data-g="${k}">${STEP_NAME[k]}</button>`).join('');main.querySelectorAll('[data-each]').forEach(e=>{e.lastChild.textContent=e.dataset.each+hStep})};paintG();
  hg.addEventListener('click',e=>{const k=e.target.dataset.g;if(!k||k===hStep)return;hStep=k;paintG();hChart.update(iss(hFrom))});
  const g=$('#grid');
  const home=SUBJECTS.filter(s=>!HOME_HIDDEN.includes(s.id));
  /* Each tile shows where its subject stands on the scorecard, in the marks of the case above it */
  const caseMarks=id=>{const c=caseOf(id);return c.for+c.against?`<span class="st-case" role="img" aria-label="On the scorecard: ${c.for} for the long case, ${c.against} against" title="On the scorecard: ${c.for} for the long case, ${c.against} against">${'<i class="is-for"></i>'.repeat(c.for)}${'<i class="is-against"></i>'.repeat(c.against)}</span>`:''};
  g.innerHTML=home.map(s=>{const n=inSubject(s.id).filter(isLive).length,p=inSubject(s.id).length-n;return `<a class="st${s.big?' big':''}" href="#s-${s.id}" style="--hue:${s.hue}"><div class="st-in"><div class="st-name"><b>${s.name}${s.isNew?' <span class="stamp holds" style="margin-left:4px">New</span>':''}</b><em>${caseMarks(s.id)}${n} ${n===1?'question':'questions'}</em></div><div class="st-val">${s.val}</div><div class="st-lab">${s.lab}</div><div class="st-read">${s.read}</div></div><div class="st-viz" data-id="${s.id}"></div></a>`}).join('');
  /* Tiles measure their real width, so they redraw when the grid changes size */
  const drawTiles=()=>{
    /* A feature tile's chart takes the height its tile has to spare; the tile is emptied first, so its old chart does not set that height */
    g.querySelectorAll('.st-viz').forEach(el=>{const big=el.closest('.st.big'),side=big&&getComputedStyle(big).flexDirection==='row';if(side)el.innerHTML='';subj(el.dataset.id).viz(el,side?Math.max(120,el.clientHeight-34):undefined)});
  };
  requestAnimationFrame(drawTiles);
  let tileW=0;const tileRO=new ResizeObserver(()=>{const w=g.clientWidth;if(w&&Math.abs(w-tileW)>2){if(tileW)requestAnimationFrame(drawTiles);tileW=w}});
  tileRO.observe(g);cleanup.push(()=>tileRO.disconnect());
 },
 subject(id){
  tmSubject=id;
  const s=subj(id),list=inSubject(id),live=list.filter(isLive),planned=list.filter(a=>!isLive(a));
  const at=SUBJECTS.indexOf(s),prevS=SUBJECTS[at-1],nextS=SUBJECTS[at+1],sig=SIG[s.id],QL=qLay(live.length);
  main.style.setProperty('--hue',s.hue);
  /* Under the gauges the hero lists only the numbers that neither a gauge nor a question card below already shows */
  const shown=new Set([...(live.length<2?[]:live.map(a=>a.ans&&a.ans[0])),...gaugesOf(s.id).map(g=>g.v)]),kp=s.kp.filter(k=>!shown.has(k[1])&&!(KP_COVERED[s.id]||[]).includes(k[0]));
  main.innerHTML=`<section class="night s-night"><div class="wrap s-hero"><nav class="s-top" aria-label="Subject"><a class="crumb" href="#overview">Overview</a><span class="s-step"><span>${at+1} of ${SUBJECTS.length}</span>${prevS?`<a class="back" href="#s-${prevS.id}" aria-label="Previous subject: ${prevS.name}">${ARROW}</a>`:''}${nextS?`<a href="#s-${nextS.id}" aria-label="Next subject: ${nextS.name}">${ARROW}</a>`:''}</span></nav><div class="s-head"><div><h1>${s.name}</h1><p>${s.blurb}</p><p class="s-asof">${ASOF_LINE}</p></div>${sig&&s.viz?`<figure class="s-sig"><div class="s-viz" data-id="${s.id}"></div><figcaption>${sig}</figcaption></figure>`:''}</div>${readingHtml(s,kp)}</div></section>
  <div class="sheet"><div class="wrap">
    ${termsHtml(s)}
    ${live.length<2?'':`<div class="sec-head"><h2>${live.length} questions this page answers</h2><span>Select one to see its evidence</span></div>
    <nav class="card qdeck" aria-label="The questions and their answers"><div class="qgrid" style="${QL.map(l=>`--t${l.m}:${l.t}`).join(';')}">${live.map((a,i)=>`<a class="qcard" href="#${a.id}" data-q="${a.id}" style="${QL.map(l=>`--g${l.m}:${i>=l.from?l.end:l.top}`).join(';')}"><span class="qcard-top"><span class="qno" aria-hidden="true">${i+1}</span><span class="qr">${a.charts?`<small>${a.charts.length} charts</small>`:''}${glyph(a.form)}</span></span><h3>${a.q}</h3><span class="ans">${a.ans?a.ans[0]:''}</span><small>${a.ans?a.ans[1]:''}</small></a>`).join('')}</div></nav>
    ${planned.length?`<div class="qnext"><span>Coming next</span>${planned.map(a=>`<a href="#${a.id}" data-q="${a.id}">${glyph(a.form,15)}${a.q}</a>`).join('')}</div>`:''}`}
    <div class="layout${live.length<2?' solo':''}">
      ${live.length<2?'':`<nav class="rail" aria-label="Questions"><div class="rail-top"><span class="rail-t">Questions</span><span class="rail-n"><span class="rail-pos" id="r-pos"></span><svg class="rail-ring" viewBox="0 0 20 20" aria-hidden="true"><circle class="t" cx="10" cy="10" r="8"/><circle class="f" cx="10" cy="10" r="8" pathLength="1"/></svg></span></div><span class="rail-bar"><i id="r-fill"></i></span><div class="rail-box"><span class="rail-glide" aria-hidden="true"></span><ol class="rail-list">${live.map((a,i)=>`<li><a class="rq" href="#${a.id}" data-q="${a.id}"><span class="qn">${i+1}</span><span>${a.q}${a.ans?`<em><b>${a.ans[0]}</b> ${a.ans[1]}</em>`:''}</span></a></li>`).join('')}</ol></div><p class="rail-keys"><kbd>J</kbd><kbd>K</kbd>next and previous question</p></nav>`}
      <div class="evi"><div class="doc">${live.map((a,i)=>article(a,i,live)).join('')}${limitsHtml(s)}</div>${planned.length?`<div class="plans"><h3>Coming next on this page</h3>${planned.map(a=>article(a)).join('')}</div>`:''}<nav class="pager" aria-label="Previous and next subject">${pgLink(prevS,'prev')}${pgLink(nextS,'next')}</nav></div>
    </div>
  </div></div>`;
  mountViews();
  mountReading(s);
  curSubject=id;
  /* The two previews at the foot draw their subjects' own small charts, and draw them again when the page changes width */
  const pv=[...main.querySelectorAll('.pg-viz')];
  if(pv.length){let pw=0;const drawPv=()=>{const nw=main.clientWidth;if(!nw||Math.abs(nw-pw)<2)return;pw=nw;pv.forEach(el=>{el.innerHTML='';subj(el.dataset.id).viz(el,72)})};drawPv();const pro=new ResizeObserver(drawPv);pro.observe(main);cleanup.push(()=>pro.disconnect())}
  /* The signature chart redraws when the hero changes width */
  const sv=main.querySelector('.s-viz');
  if(sv){let w=0;const draw=()=>{if(!sv.offsetParent)return;const nw=sv.clientWidth;if(Math.abs(nw-w)<2)return;w=nw;s.viz(sv)};draw();const ro=new ResizeObserver(draw);ro.observe(sv);cleanup.push(()=>ro.disconnect())}
  /* The rail follows the reader */
  const arts=[...main.querySelectorAll('.a:not(.plan)')],links=[...main.querySelectorAll('.rq')];
  let cur=-1;
  /* Where the question being read sits in the rail: the spine fills to its foot and the card moves under it. It is
     measured again when the rail changes size, because a question that wraps differently moves the ones below it. */
  const railBox=main.querySelector('.rail-box'),railList=main.querySelector('.rail-list');
  const place=()=>{const l=links[cur];if(!l||!railList)return;
    railList.style.setProperty('--fill',(l.offsetTop+l.offsetHeight)+'px');
    if(railBox){railBox.style.setProperty('--cur-y',l.offsetTop+'px');railBox.style.setProperty('--cur-h',l.offsetHeight+'px');railBox.style.setProperty('--cur-x',l.offsetLeft+'px');railBox.style.setProperty('--cur-w',l.offsetWidth+'px')}};
  const spy=()=>{
    const line=innerHeight*.38;let i=0;
    arts.forEach((a,k)=>{if(a.getBoundingClientRect().top<=line)i=k});
    if(i===cur)return;cur=i;
    links.forEach((l,k)=>{l.classList.toggle('cur',k===i);l.classList.toggle('done',k<i);if(k===i)l.setAttribute('aria-current','true');else l.removeAttribute('aria-current')});
    const pos=$('#r-pos');if(pos)pos.textContent=`${i+1} of ${arts.length}`;
    const fill=$('#r-fill');if(fill)fill.style.width=((i+1)/arts.length*100)+'%';
    if(railBox)railBox.parentElement.style.setProperty('--p',((i+1)/arts.length).toFixed(3));
    place();
    /* As a column taller than the window the rail scrolls on its own (a wheel over it moves it), and nothing else would bring it
       back. So at each change it is moved to hold the question being read whole, with the next one in sight: to its top at the
       first question, where its heading shows, and to its foot at the last. */
    const rail=railBox&&railBox.parentElement;
    if(rail&&links[i]&&rail.scrollHeight>rail.clientHeight+1){
      const y=links[i].getBoundingClientRect().top-rail.getBoundingClientRect().top+rail.scrollTop,h=links[i].offsetHeight,at=rail.scrollTop,room=rail.clientHeight,end=rail.scrollHeight-room;
      const to=i===0?0:i===links.length-1?end:y-12<at?y-12:y+h+48>at+room?y+h+48-room:at;
      if(Math.abs(to-at)>1)rail.scrollTo({top:Math.min(end,Math.max(0,to)),behavior:LCC.reduce()?'auto':'smooth'})}
    /* As a bar, the row scrolls to keep the question being read in sight */
    if(railBox&&links[i]&&railBox.scrollWidth>railBox.clientWidth+1)railBox.scrollTo({left:Math.max(0,links[i].offsetLeft-28),behavior:LCC.reduce()?'auto':'smooth'});
  };
  addEventListener('scroll',spy,{passive:true});spy();
  ctGlide(main);
  if(railBox){const rro=new ResizeObserver(place);rro.observe(railBox);cleanup.push(()=>rro.disconnect());requestAnimationFrame(()=>requestAnimationFrame(()=>railBox.classList.add('ready')))}
  qNav=d=>{const n=arts[Math.max(0,cur)+d];if(n)jump(n.id)};
  cleanup.push(()=>{removeEventListener('scroll',spy);qNav=null});
 },
 sources(){
  main.style.setProperty('--hue',META_HUE);
  const secs=hubSections(),rel=secs.map(s=>({...s,...VZ.sectionSources(s)}));
  /* The charts that credit each source, in all and by subject */
  const use={};ANALYSES.filter(isLive).forEach(a=>chartsOf(a).forEach(c=>(c.src||a.src||[]).forEach(id=>{const u=use[id]||(use[id]={n:0,by:{}});u.n++;u.by[a.subject]=(u.by[a.subject]||0)+1})));
  /* Within a kind, the source that the most charts credit comes first. A source that reaches no chart is left off. */
  const ids=VZ.sourceGroups.flatMap(([g])=>Object.keys(LC.lineage.sources).filter(id=>(VZ.sourceInfo(id)||{}).group===g&&rel.some(s=>s.plottedIds.includes(id)||s.behindIds.includes(id))).sort((a,b)=>((use[b]||{}).n||0)-((use[a]||{}).n||0)||d3.ascending(a,b)));
  const relOf=id=>rel.map(s=>s.plottedIds.includes(id)?'on':s.behindIds.includes(id)?'behind':'');
  const nRead=k=>ids.filter(id=>srcRead(id)===k).length,off=nRead('request')+nRead('hand');
  const gs=[
   {t:'Sources behind this site',v:String(ids.length),s:ON_HOLD?`${nRead('script')} are collected by a daily run, on hold for now${off?`; ${numWord(off)} are read on request or by hand`:''}`:`${nRead('script')} are collected every night${off?`, ${numWord(off)} on request or by hand`:''}`,parts:[[ON_HOLD?'Daily run, on hold':'Collected every night',nRead('script'),'#2fe0a0'],['Read on request',nRead('request'),'#e8954a'],['Read by hand',nRead('hand'),'#8b9693']]},
   {t:'Comparisons between sources that agree',to:'ledger',v:`${R.agree} of ${R.total}`,s:`${R.independent_agree} of them between independent sources`,parts:[['Independent, agree',R.independent_agree,'#2fe0a0'],['Same upstream, agree',R.same_upstream_agree,'#8b9693'],['Differ',R.differs,'#ef7563']]}];
  const also=`<dl><div><dt>Data through</dt><dd>${fmt.date(LC.asOf)}</dd></div></dl><a class="gz-case" href="#s-quality"><span>How they are checked</span><b class="open">${subj('quality').name}</b></a><a class="gz-case" href="docs/" style="margin-left:0"><span>Data dictionary</span><b class="open">Every table and field</b></a>`;
  const row=id=>{const s=VZ.sourceInfo(id),info=LC.lineage.sources[id]||{},u=use[id]||{n:0,by:{}},r=relOf(id),f=FR_BY.find(g=>g.id===id),w=f?frWorst(f):null;
   const on=rel.filter((x,i)=>r[i]==='on').map(x=>x.full),behind=rel.filter((x,i)=>r[i]==='behind').map(x=>x.full);
   const say=`${on.length?`Credited on charts in ${dqList(on)}.`:'No chart credits it directly.'}${behind.length?` It also feeds tables behind ${dqList(behind)}.`:''}`;
   return `<article class="sl-r" id="src-${id}" data-rel="${r.map(x=>x?x[0]:'-').join('')}">
    <span class="src sl-logo"><img src="${s.logo}" alt="" width="22" height="22" loading="lazy"></span>
    <div class="sl-name"><b>${s.name}</b><small>${s.how}</small></div>
    <p class="sl-what">${s.what}</p>
    <div class="sl-reach"><span class="sx-vh">${say}</span>${rel.map((x,i)=>`<i class="sl-dot ${r[i]}" style="--hue:${x.hue}" title="${esc(`${x.full}: ${r[i]==='on'?`credited on ${u.by[x.id]||0} ${u.by[x.id]===1?'chart':'charts'}`:r[i]==='behind'?'feeds a table behind its charts':'not used'}`)}" aria-hidden="true"></i>`).join('')}</div>
    <div class="sl-n">${u.n?`<b>${u.n}</b>${u.n===1?'chart':'charts'}`:'<span class="sl-none">Behind the charts</span>'}</div>
    <div class="sl-fresh">${f?`<span class="stamp ${w[0]}">${dm(f.oldest)}</span>`:`<span class="sl-none">${srcRead(id)==='hand'?'Dated by hand':'No date'}</span>`}</div>
    <div class="sl-links">${id==='registry'?'':`<a class="icn" href="${s.url}" target="_blank" rel="noopener" aria-label="Open the site of ${esc(s.name)}" data-tip="Open its site">${ICON_OUT}</a>`}${info.terms?`<a class="icn" href="${info.terms}" target="_blank" rel="noopener" aria-label="Read the terms of ${esc(s.name)}" data-tip="Read its terms">${ICON_TERMS}</a>`:''}</div>
   </article>`};
  main.innerHTML=`${mtHero('Sources',`Every number on this site comes from one of ${ids.length} public sources${ON_HOLD?`, as read for the snapshot of ${dm(LC.pinned)}.`:`. The data is collected every night; this site shows the snapshot of ${dm(LC.pinned)}.`}`,gs,also)}
  <div class="sheet"><div class="wrap" style="padding-bottom:64px">
   <div class="sec-head"><h2>What reaches each subject</h2><span>Select a logo or a subject to trace its lines</span></div>
   <div class="mapcard" id="src-map"></div>
   <div class="sec-head"><h2>Every source</h2><span>What it gives, how it is read and where it is used</span></div>
   <div class="sl-bar"><div class="chips" id="sl-f" role="group" aria-label="Show the sources of one subject"></div><div class="sl-key" aria-hidden="true"><span><i class="sl-dot on"></i>A chart credits it</span><span><i class="sl-dot behind"></i>It feeds a table behind the charts</span></div></div>
   <p class="sl-say" id="sl-say" aria-live="polite"></p>
   <div class="card sl" id="sl" style="--k:${rel.length}">
    <div class="sl-head" aria-hidden="true"><span></span><span>Source and how it is read</span><span>What it gives</span><span class="sl-reach">${rel.map(x=>`<i class="sl-dot on" style="--hue:${x.hue}" title="${esc(x.full)}"></i>`).join('')}</span><span>On this site</span><span>Newest data</span><span></span></div>
    ${VZ.sourceGroups.map(([g,label])=>{const list=ids.filter(id=>VZ.sourceInfo(id).group===g);return list.length?`<section class="sl-g"><h3>${label}<small>${list.length}</small></h3>${list.map(row).join('')}</section>`:''}).join('')}
   </div>
  </div></div>`;
  track(VZ.sourceMap($('#src-map'),{sections:secs}));
  /* One subject at a time: the sources that do not reach it step back */
  let cur='';
  const paint=()=>{
   $('#sl-f').innerHTML=`<button class="chip" type="button" aria-pressed="${!cur}" data-sub="">All subjects</button>`+rel.map(x=>`<button class="chip sl-chip" type="button" aria-pressed="${cur===x.id}" data-sub="${x.id}" style="--hue:${x.hue}"><i></i>${x.name}</button>`).join('');
   const k=rel.findIndex(x=>x.id===cur);
   let on=0,behind=0;
   main.querySelectorAll('.sl-r').forEach(el=>{const c=k<0?'o':el.dataset.rel[k];el.classList.toggle('off',c==='-');if(c==='o')on++;if(c==='b')behind++;el.querySelectorAll('.sl-dot').forEach((d,i)=>d.classList.toggle('cur',i===k))});
   main.querySelectorAll('.sl-head .sl-dot').forEach((d,i)=>d.classList.toggle('cur',i===k));
   $('#sl-say').innerHTML=k<0?`${ids.length} sources in ${VZ.sourceGroups.filter(([g])=>ids.some(id=>VZ.sourceInfo(id).group===g)).length} kinds. Each dot is a subject, in the subject's colour and the order of the header.`:`<b>${on}</b> ${on===1?'source is':'sources are'} credited on the charts of <a href="#s-${cur}">${rel[k].full}</a>${behind?`, and <b>${behind}</b> more ${behind===1?'feeds':'feed'} the tables behind them`:''}.`;
  };
  $('#sl-f').addEventListener('click',e=>{const b=e.target.closest('[data-sub]');if(!b)return;cur=b.dataset.sub===cur?'':b.dataset.sub;paint();const again=$(`#sl-f [data-sub="${cur}"]`);if(again)again.focus()});
  paint();
 },
 library(){
  main.style.setProperty('--hue',META_HUE);
  const st=LIBST,all=ANALYSES,live=all.filter(isLive),charts=live.flatMap(chartsOf);
  const forms=d3.rollups(charts,v=>v.length,c=>c.form).sort((a,b)=>b[1]-a[1]||d3.ascending(a[0],b[0]));
  const srcOf=a=>[...new Set([...(a.src||[]),...chartsOf(a).flatMap(c=>c.src||[])])].filter(id=>VZ.sourceInfo(id));
  const tabsOf=a=>[...new Set(chartsOf(a).flatMap(c=>VZ.tablesIn(c.table||'',c.sql||'')))];
  const srcIds=[...new Set(live.flatMap(srcOf))].sort((a,b)=>d3.ascending(VZ.sourceInfo(a).name.toLowerCase(),VZ.sourceInfo(b).name.toLowerCase()));
  const gs=[
   {t:'Questions answered',v:String(live.length),s:`across ${SUBJECTS.length} subjects`,key:false,parts:SUBJECTS.map(s=>[s.name,inSubject(s.id).filter(isLive).length,s.hue])}];
  const also=`<dl><div><dt>Sources credited</dt><dd>${srcIds.length}</dd></div><div><dt>Data through</dt><dd>${fmt.date(LC.asOf)}</dd></div>${all.length>live.length?`<div><dt>Planned</dt><dd>${all.length-live.length}</dd></div>`:''}</dl><a class="gz-case" href="#sources"><span>Where the data comes from</span><b class="open">Sources</b></a>`;
  main.innerHTML=`${mtHero('Library',`All ${live.length} questions this site answers, each with its answer, in one list. Find one by a word, a subject, a chart form or a source.`,gs,also)}
  <div class="sheet"><div class="wrap" style="padding-bottom:64px">
   <div class="sec-head"><h2>Every question</h2><span id="lb-count" aria-live="polite"></span></div>
   <div class="lb-tools"><span class="sx-findw lb-find">${SX_FIND}<input class="sx-find" id="lb-find" type="search" placeholder="Find a question, a figure or a table" aria-label="Find in the library" autocomplete="off" value="${esc(st.q)}"></span>
    <select class="lb-sel" id="lb-form" aria-label="Chart form"><option value="">Any chart form</option>${forms.map(f=>`<option value="${esc(f[0])}"${st.f===f[0]?' selected':''}>${f[0]} (${f[1]})</option>`).join('')}</select>
    <select class="lb-sel" id="lb-src" aria-label="Source"><option value="">Any source</option>${srcIds.map(id=>`<option value="${id}"${st.src===id?' selected':''}>${esc(VZ.sourceInfo(id).name)}</option>`).join('')}</select></div>
   <div class="chips lb-chips" id="lb-subj" role="group" aria-label="Subject"></div>
   <div class="card lb" id="lb"></div>
  </div></div>`;
  const HAY=new Map(all.map(a=>[a.id,[a.q,a.f,(a.ans||[]).join(' '),subj(a.subject).name,chartsOf(a).map(c=>`${c.label||''} ${c.form}`).join(' '),tabsOf(a).join(' '),srcOf(a).map(id=>VZ.sourceInfo(id).name).join(' ')].join(' ').toLowerCase()]));
  const words=()=>st.q.toLowerCase().split(/\s+/).filter(Boolean);
  /* A question passes when every filter set lets it through; the subject chips count what the other filters leave */
  const pass=(a,subject)=>(!subject||!st.s||a.subject===st.s)&&(!st.f||chartsOf(a).some(c=>c.form===st.f))&&(!st.src||srcOf(a).includes(st.src))&&words().every(w=>HAY.get(a.id).includes(w));
  const row=a=>{const cs=chartsOf(a),fs=[...new Set(cs.map(c=>c.form))];
   return `<li class="lb-r">${isLive(a)?`<span class="lb-v">${a.ans?a.ans[0]:''}</span>`:'<span class="lb-v"><span class="stamp planned">Planned</span></span>'}<div class="lb-q"><a href="#${a.id}">${a.q}</a>${isLive(a)?`<p>${a.f}</p>`:''}</div><div class="lb-m"><span class="lb-f">${fs.map(f=>`<i title="${esc(f)}">${glyph(f,16)}</i>`).join('')}<small>${cs.length} ${cs.length===1?'chart':'charts'}<span class="sx-vh">: ${fs.join(', ')}</span></small></span>${isLive(a)?`<span class="lb-s">${VZ.sources(srcOf(a))}</span>`:''}</div></li>`};
  const paint=()=>{
   const loose=all.filter(a=>pass(a,false)),hit=loose.filter(a=>!st.s||a.subject===st.s);
   $('#lb-subj').innerHTML=`<button class="chip" type="button" aria-pressed="${!st.s}" data-s="">All<small>${loose.length}</small></button>`+SUBJECTS.map(s=>{const n=loose.filter(a=>a.subject===s.id).length;return `<button class="chip sl-chip" type="button" aria-pressed="${st.s===s.id}" data-s="${s.id}" style="--hue:${s.hue}"${n?'':' disabled'}><i></i>${s.short}<small>${n}</small></button>`}).join('');
   $('#lb').innerHTML=hit.length?SUBJECTS.filter(s=>hit.some(a=>a.subject===s.id)).map(s=>{const mine=hit.filter(a=>a.subject===s.id);
     return `<section class="lb-g" style="--hue:${s.hue}"><header><h3><i></i><a href="#s-${s.id}">${s.name}</a></h3><span>${mine.length} ${mine.length===1?'question':'questions'}</span></header><ul class="lb-list">${mine.map(row).join('')}</ul></section>`}).join('')
    :`<div class="lb-empty"><b>No question matches.</b><span>Try a shorter word, or clear the filters.</span><button class="ctl alt" type="button" id="lb-clear">Clear the filters</button></div>`;
   $('#lb-count').textContent=hit.length===all.length?`${all.length} questions`:`${hit.length} of ${all.length} questions`;
  };
  $('#lb-find').addEventListener('input',e=>{st.q=e.target.value;paint()});
  $('#lb-form').addEventListener('change',e=>{st.f=e.target.value;paint()});
  $('#lb-src').addEventListener('change',e=>{st.src=e.target.value;paint()});
  $('#lb-subj').addEventListener('click',e=>{const b=e.target.closest('[data-s]');if(!b||b.disabled)return;st.s=b.dataset.s===st.s?'':b.dataset.s;paint();const again=$(`#lb-subj [data-s="${st.s}"]`);if(again)again.focus()});
  $('#lb').addEventListener('click',e=>{if(e.target.id!=='lb-clear')return;st.q=st.s=st.f=st.src='';$('#lb-find').value='';$('#lb-form').value='';$('#lb-src').value='';paint();$('#lb-find').focus()});
  paint();
 },
};
let libClick=null;

function toast(t){const d=document.createElement('div');d.className='toast';d.setAttribute('role','status');d.textContent=t;document.body.append(d);setTimeout(()=>d.remove(),3600)}

/* The header takes the roomiest layout in which every subject shows on one line beside the tools (see the data-fit styles).
   Phones keep their own two-row layout, and the Studio hides the subjects, so neither needs fitting. */
/* The pill behind the current page. It is redrawn with the tabs, so it starts where the last one stood and slides to the
   new page; after a resize or a refit it is simply put in place. The header's spot follows it. */
let glideAt=null;
function tabSpot(){
  const head=$('.head'),on=$('#tabs a[aria-current]');if(!head)return;
  if(!on||!on.offsetWidth){head.style.removeProperty('--cur-x');head.style.removeProperty('--cur-hue');return}
  const hb=head.getBoundingClientRect(),ob=on.getBoundingClientRect();
  head.style.setProperty('--cur-x',Math.round(ob.left+ob.width/2-hb.left)+'px');
  head.style.setProperty('--cur-hue',getComputedStyle(on).getPropertyValue('--tab-hue').trim()||'#00ec97');
}
function tabGlide(slide){
  const t=$('#tabs'),g=t&&t.querySelector('.tab-glide');if(!g)return;
  const on=t.querySelector('a[aria-current]');
  if(!on||!on.offsetWidth){g.style.opacity='0';glideAt=null;tabSpot();return}
  const to={x:on.offsetLeft,y:on.offsetTop,w:on.offsetWidth,h:on.offsetHeight,hue:getComputedStyle(on).getPropertyValue('--tab-hue').trim()||'#00ec97'};
  const put=p=>{g.style.width=p.w+'px';g.style.height=p.h+'px';g.style.transform=`translate(${p.x}px,${p.y}px)`;g.style.setProperty('--tab-hue',p.hue)};
  if(slide&&glideAt&&!LCC.reduce()){g.style.transition='none';put(glideAt);g.style.opacity='1';void g.offsetWidth;g.style.transition=''}
  else if(!slide||!glideAt){g.style.transition='none';put(to);g.style.opacity='1';void g.offsetWidth;g.style.transition=''}
  put(to);g.style.opacity='1';glideAt=to;tabSpot();
}
/* A fainter pill follows the pointer along the tabs */
(()=>{const t=$('#tabs');if(!t)return;
  t.addEventListener('pointerover',e=>{const a=e.target.closest('a'),h=t.querySelector('.tab-hov');if(!h||!a||e.pointerType!=='mouse')return;
    const fresh=h.style.opacity!=='1';if(fresh)h.style.transition='none';
    h.style.width=a.offsetWidth+'px';h.style.height=a.offsetHeight+'px';h.style.transform=`translate(${a.offsetLeft}px,${a.offsetTop}px)`;
    if(fresh){void h.offsetWidth;h.style.transition=''}h.style.opacity='1'});
  t.addEventListener('pointerleave',()=>{const h=t.querySelector('.tab-hov');if(h)h.style.opacity='0'});
  t.addEventListener('scroll',tabSpot,{passive:true})})();
function fitHead(){
  const head=$('.head'),tabs=$('#tabs');if(!head||!tabs)return;
  if(innerWidth<=760||document.body.classList.contains('in-studio')){head.removeAttribute('data-fit');return}
  for(const k of ['0','1','2','3','4','5']){head.dataset.fit=k;if(k==='5'||tabs.scrollWidth<=tabs.clientWidth+1)break}
}
/* Refit when the window changes, when the web font arrives, and when a scrollbar appears or goes (the footer's width follows the page's).
   The last waits a frame: resizing the header from inside one observer's callback would trip the observer that tracks the header's height. */
const refitHead=()=>{fitHead();tabGlide(false)};
addEventListener('resize',refitHead);
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(refitHead);
new ResizeObserver(()=>requestAnimationFrame(refitHead)).observe($('.end'));
$('#end-up').addEventListener('click',()=>{scrollTo({top:0,behavior:LCC.reduce()?'auto':'smooth'});$('.brand').focus({preventScroll:true})});
/* A contact that is only a name: pressing it copies the name, and the row says so for a moment */
$('#endnav').addEventListener('click',e=>{const b=e.target.closest('.end-copy');if(!b)return;const t=b.querySelector('.end-copy-t'),name=b.dataset.copy;
  const done=ok=>{t.textContent=ok?'Copied':name;b.classList.toggle('done',ok);if(ok)setTimeout(()=>{t.textContent=name;b.classList.remove('done')},1500)};
  (navigator.clipboard?navigator.clipboard.writeText(name):Promise.reject()).then(()=>done(true),()=>done(false))});
/* The footer's Support row opens the same sheet as the heart in the header */
$('#endnav').addEventListener('click',e=>{if(e.target.closest('.end-sup'))openSupport()});
/* The site's pages that are not subjects, as the footer lists them, each under the icon the header gives it */
const END_SITE=[
  ['chain','Chain, live',svg('<path d="M3 12h4l2.5-6 5 12 2.5-6h4"/>',16)],
  ['overview','Overview',svg('<rect x="3" y="3" width="7.5" height="9.5" rx="1.6"/><rect x="13.5" y="3" width="7.5" height="5.5" rx="1.6"/><rect x="13.5" y="11.5" width="7.5" height="9.5" rx="1.6"/><rect x="3" y="15.5" width="7.5" height="5.5" rx="1.6"/>',16)],
  ['thesis','The thesis',svg('<path d="M6 3h8.5L19 7.5V21H6Z"/><path d="M14 3v5h5"/><path d="M9.5 12.5h6"/><path d="M9.5 16.5h6"/>',16),'thesis/'],
  ['sources','Sources',svg('<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 12.5 9 5 9-5"/><path d="m3 17 9 5 9-5"/>',16)],
  ['library','Library',svg('<path d="M4 4v16"/><path d="M8.5 7v13"/><path d="M13 4v16"/><path d="m17 6.5 3.5 13"/>',16)],
  ['about','About',svg('<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5"/><path d="M12 7.6h.01"/>',16),'about/'],
  ['code','Method and code',svg('<path d="m8 7-5 5 5 5"/><path d="m16 7 5 5-5 5"/><path d="m13.5 4-3 16"/>',16),'https://github.com/mojtb/near-hub'],
  ['notice','Data notice',svg('<path d="M12 3 3 7v6c0 4.5 3.8 7.4 9 8 5.2-.6 9-3.5 9-8V7Z"/><path d="M12 8.5v4"/><path d="M12 16h.01"/>',16),'https://github.com/mojtb/near-hub/blob/main/DATA_NOTICE.md']];
/* Where to reach the author, each under its service's own mark. One with an address opens it; one that is only a name is copied when pressed. */
const brandMark=d=>`<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="${d}"/></svg>`;
const END_CONTACT=[
  {on:'X',name:'@Mo_DeFi',url:'https://x.com/Mo_DeFi',icon:brandMark('M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z')},
  {on:'Discord',name:'mo.defi',copy:'mo.defi',icon:brandMark('M20.317 4.3698a19.7913 19.7913 0 00-4.8851-1.5152.0741.0741 0 00-.0785.0371c-.211.3753-.4447.8648-.6083 1.2495-1.8447-.2762-3.68-.2762-5.4868 0-.1636-.3933-.4058-.8742-.6177-1.2495a.077.077 0 00-.0785-.037 19.7363 19.7363 0 00-4.8852 1.515.0699.0699 0 00-.0321.0277C.5334 9.0458-.319 13.5799.0992 18.0578a.0824.0824 0 00.0312.0561c2.0528 1.5076 4.0413 2.4228 5.9929 3.0294a.0777.0777 0 00.0842-.0276c.4616-.6304.8731-1.2952 1.226-1.9942a.076.076 0 00-.0416-.1057c-.6528-.2476-1.2743-.5495-1.8722-.8923a.077.077 0 01-.0076-.1277c.1258-.0943.2517-.1923.3718-.2914a.0743.0743 0 01.0776-.0105c3.9278 1.7933 8.18 1.7933 12.0614 0a.0739.0739 0 01.0785.0095c.1202.099.246.1981.3728.2924a.077.077 0 01-.0066.1276 12.2986 12.2986 0 01-1.873.8914.0766.0766 0 00-.0407.1067c.3604.698.7719 1.3628 1.225 1.9932a.076.076 0 00.0842.0286c1.961-.6067 3.9495-1.5219 6.0023-3.0294a.077.077 0 00.0313-.0552c.5004-5.177-.8382-9.6739-3.5485-13.6604a.061.061 0 00-.0312-.0286zM8.02 15.3312c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9555-2.4189 2.157-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.9555 2.4189-2.1569 2.4189zm7.9748 0c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9554-2.4189 2.1569-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.946 2.4189-2.1568 2.4189Z')}];
/* Support: where a reader can send a tip, one address a network. The heart in the header and the last row of the
   footer's Contact list open one sheet that lists them, each with a copy button; nearhub.tech/#support opens it too.
   An entry whose address is empty is left out, and with none filled the site shows no Support button at all. Each
   address must pass its network's pattern, or it is left out and the console says why, so a mangled address is never shown. */
const SUPPORT=[
  {id:'near',name:'NEAR',what:'NEAR, or USDC and USDT on NEAR',addr:'nearhubwiz.near',ok:/^(?:[a-z\d]+[-_])*[a-z\d]+(?:\.(?:[a-z\d]+[-_])*[a-z\d]+)*$|^[\da-f]{64}$/,
    mark:'<path fill="#fff" d="M17.8 1.22 13.79 7.18a.43.43 0 0 0 .63.55l3.95-3.42a.16.16 0 0 1 .27.12v10.73a.16.16 0 0 1-.28.1L6.42.71A1.99 1.99 0 0 0 4.9 0h-.44a1.99 1.99 0 0 0-1.99 1.99v20.02a1.99 1.99 0 0 0 3.73.98l4.01-5.96a.43.43 0 0 0-.63-.55l-3.95 3.42a.16.16 0 0 1-.27-.12V8.84a.16.16 0 0 1 .28-.1l11.94 14.55A1.99 1.99 0 0 0 19.1 24h.44a1.99 1.99 0 0 0 1.99-1.99V1.99A1.99 1.99 0 0 0 19.54 0a1.99 1.99 0 0 0-1.74 1.22Z" transform="translate(8.2 8.2) scale(.65)"/>',bg:'#0c100f'},
  {id:'evm',name:'Ethereum and EVM chains',what:'ETH or USDC on Ethereum, Base or Arbitrum',addr:'0xc0Eb52992D8aE561E3D3D326Bb6b0bD7735F0489',ok:/^0x[\da-fA-F]{40}$/,
    mark:'<g fill="#fff" transform="translate(8.2 8.2) scale(.65)"><path d="M11.94 17.97 4.58 13.62 11.94 24l7.37-10.38-7.37 4.35Z" opacity=".75"/><path d="M12.06 0 4.69 12.22l7.37 4.36 7.36-4.35L12.06 0Z"/></g>',bg:'#627eea'},
  {id:'btc',name:'Bitcoin',what:'BTC on the Bitcoin network',addr:'bc1q0zmefsvm34zyhz3et4fu5awe7wy5x7fwg4g90k',ok:/^(?:bc1[ac-hj-np-z02-9]{11,71}|[13][a-km-zA-HJ-NP-Z1-9]{25,34})$/,
    mark:'<path fill="#fff" fill-rule="evenodd" transform="rotate(14 16 16)" d="M13.4 8.6h1.5V10h1.3V8.6h1.5V10c2 .2 3.2 1.3 3.2 2.9 0 1-.5 1.8-1.4 2.2 1.3.4 2 1.3 2 2.6 0 1.9-1.4 3.2-3.8 3.3v1.4h-1.5V21h-1.3v1.4h-1.5V21h-2.3v-1.8h1.1V12.8h-1.1V11h2.3Zm1.5 4v2.4h2.5c.8 0 1.3-.5 1.3-1.2s-.5-1.2-1.3-1.2Zm0 4.1v2.5h2.9c.9 0 1.5-.5 1.5-1.25s-.6-1.25-1.5-1.25Z"/>',bg:'#f7931a'},
  {id:'sol',name:'Solana',what:'SOL or USDC on Solana',addr:'13DbDpdrVVg23YrRHdiBdKctSEhQ5VNtz97VPHQCJnrm',ok:/^[1-9A-HJ-NP-Za-km-z]{32,44}$/,
    mark:'<defs><linearGradient id="sup-sol" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#9945ff"/><stop offset="1" stop-color="#14f195"/></linearGradient></defs><g fill="url(#sup-sol)"><path d="M10.6 9h13.2l-2.6 2.9H8Z"/><path d="M8 14.55h13.2l2.6 2.9H10.6Z"/><path d="M10.6 20.1h13.2l-2.6 2.9H8Z"/></g>',bg:'#0c100f'}];
const supList=SUPPORT.filter(s=>{if(!s.addr)return false;if(s.ok.test(s.addr))return true;console.warn(`Support: the ${s.name} address does not look like one, so it is left out`);return false});
const I_HEART=(size=16,w=2)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>`;
let supDlg=null;
function supSheet(){
  if(supDlg)return supDlg;
  const cp=svg('<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/>',15),ok=svg('<path d="m5 12.5 4.5 4.5L19 7.5"/>',15);
  supDlg=document.createElement('dialog');supDlg.className='sup';supDlg.setAttribute('aria-labelledby','sup-t');supDlg.setAttribute('aria-describedby','sup-lede');
  supDlg.innerHTML=`<div class="sup-h"><span class="sup-hic">${I_HEART(18,2)}</span><b id="sup-t">Support NEAR Hub</b><button class="sup-x" type="button" aria-label="Close" data-sup="close">${svg('<path d="M6 6l12 12M18 6 6 18"/>',18)}</button></div>
    <div class="sup-in"><p class="sup-lede" id="sup-lede">NEAR Hub is free to read, with no ads and no sign-up. One person builds it, and its data is rebuilt every night on a server the author pays for. If it is useful to you, a tip keeps it running.</p>
    <ul class="sup-list">${supList.map(s=>`<li class="sup-row"><span class="sup-mk" style="--mk:${s.bg}"><svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">${s.mark}</svg></span><span class="sup-tx"><b>${s.name}</b><small>${s.what}</small><code class="sup-ad">${s.addr}</code></span><button type="button" class="sup-cp" data-copy="${s.addr}" aria-label="Copy the ${s.name} address">${cp.replace('<svg ','<svg class="i-cp" ')}${ok.replace('<svg ','<svg class="i-ok" ')}<span aria-live="polite">Copy</span></button></li>`).join('')}</ul>
    <p class="sup-note">Send only on the network named above each address: coins sent on another network can be lost. A tip buys no say in the case: every claim is tested the same way, whoever pays.</p></div>`;
  document.body.append(supDlg);
  supDlg.addEventListener('click',e=>{
    if(e.target===supDlg)return supDlg.close();
    const b=e.target.closest('button');if(!b)return;
    if(b.dataset.sup==='close')return supDlg.close();
    if(b.dataset.copy){const t=b.querySelector('span'),done=k=>{t.textContent=k?'Copied':'Copy';b.classList.toggle('done',k);clearTimeout(b._t);if(k)b._t=setTimeout(()=>done(false),1600)};
      (navigator.clipboard?navigator.clipboard.writeText(b.dataset.copy):Promise.reject()).then(()=>done(true),()=>{
        /* Where the clipboard is refused, the address is selected, so the reader can copy it by hand */
        const ad=b.parentNode.querySelector('.sup-ad'),r=document.createRange();r.selectNodeContents(ad);const sel=getSelection();sel.removeAllRanges();sel.addRange(r)})}
  });
  /* Closed, the sheet drops #support from the address, so the heart opens it again and a reload does not */
  supDlg.addEventListener('close',()=>{if(location.hash==='#support'){try{history.replaceState(null,'',location.pathname+location.search)}catch(e){}}});
  return supDlg;
}
const openSupport=()=>{if(!supList.length)return;const d=supSheet();if(!d.open)d.showModal()};
(()=>{const b=$('#sup');if(!b)return;if(!supList.length){b.remove();return}b.onclick=openSupport})();
const supHash=()=>{if(location.hash==='#support')openSupport()};
addEventListener('hashchange',supHash);
/* Addresses. Each page has its own address, nearhub.tech/intents/, so a search engine can list it and a shared link
   shows that page's title. A question is a place on its subject's page, named by its id: nearhub.tech/supply/#burn,
   and a chart in it by the question's id and the chart's: #net-issuance--scenarios. Inside the code a page keeps the
   name it had when every page was a #-address (s-intents, sources, library, overview), a question is its id, and links
   are still written that way (#s-intents, #burn): fixLink gives each link the address of the page it opens as the link
   is drawn. Opened from a folder on disk, where a page cannot change its address, the site keeps to #-addresses
   (index.html#s-intents, index.html#burn). An old address still opens its page, and the address bar changes to the
   page's own: a #-address (/#s-intents), and a question as it was written before, with a- in front (/#a-burn).
   tools/site_pages.py writes the list of pages, with each one's title and description, into every page as #nh-pages. */
const NH_PAGES=(()=>{try{return JSON.parse(document.getElementById('nh-pages').textContent)}catch(e){return []}})();
const HASH_MODE=location.protocol==='file:'||!NH_PAGES.length;
const SITE_ROOT=window.NH_ROOT||'';
const PAGE_KEY=/^(?:s-[a-z]+|overview|sources|library|chain|studio|studio-edit)$/;
/* The question an address names, as the code names it: its id, with a chart's after two dashes (net-issuance--scenarios).
   With a- in front, as questions were written before (a-burn), it names the same question. A chart the question does not
   have is left out. Only a question's id names one, so a #-link to a place in a page of text (#limits) names none. */
function qKey(h){
  const [id,chart]=h.split('--'),a=ANALYSES.find(x=>x.id===id)||(id.startsWith('a-')&&ANALYSES.find(x=>x.id===id.slice(2)));
  if(!a)return null;
  return chart&&a.charts&&a.charts.some(c=>c.id===chart)?a.id+'--'+chart:a.id;
}
/* The page or question an address names, as the code names it, or null */
const keyOf=h=>PAGE_KEY.test(h)?h:qKey(h);
/* The question a key names */
const qOf=key=>ANALYSES.find(a=>a.id===key.split('--')[0]);
const pageOf=key=>NH_PAGES.find(p=>p.key===key);
const pageKeyOf=key=>{const q=qKey(key);if(q)return 's-'+qOf(q).subject;return pageOf(key)?key:'overview'};
const pathOf=p=>'/'+(p&&p.slug?p.slug+'/':'');
/* The thesis and About are pages of text: tools/site_pages.py writes their words into their own folder's page, and the
   scripts draw the header and footer around them. Their words are only in that page, so a link to one loads it. */
const isText=key=>(pageOf(key)||{}).kind==='text';
/* What follows the # in the address, as it was written */
const hashNow=()=>{const h=location.hash.slice(1);try{return decodeURIComponent(h)}catch(e){return h}};
/* The page being read: a question or an old #-address in the address names it; otherwise the folder does. A #-link
   to a place in a page of text (#limits) names no page. */
function routeKey(){
  const k=keyOf(hashNow());
  if(HASH_MODE)return k||document.documentElement.dataset.page||'overview';
  if(k)return k;
  const slug=location.pathname.replace(/index\.html$/,'').replace(/^\/+|\/+$/g,'');
  const p=NH_PAGES.find(x=>x.slug===slug);return p?p.key:'overview';
}
function urlFor(key){
  if(isText(key)){const p=pageOf(key);return HASH_MODE?SITE_ROOT+p.slug+'/index.html':pathOf(p)}
  const q=qKey(key);
  if(HASH_MODE)return '#'+(q||key);
  if(q)return pathOf(pageOf(pageKeyOf(q)))+'#'+q;
  if(key==='studio'||key==='studio-edit')return '/#'+key;
  return pathOf(pageOf(key));
}
/* An old #-address, or a question shown under another page's address, becomes the address of the page that shows it,
   and a question written as before (#a-burn) is written as now (#burn). A place in a page of text keeps its #. */
function canonUrl(){
  const raw=location.hash.slice(1),now=hashNow(),key=keyOf(now);
  if(HASH_MODE){if(key&&key!==now){try{history.replaceState(null,'',location.pathname+location.search+'#'+key)}catch(e){location.replace('#'+key)}}return}
  const [path,hash]=urlFor(routeKey()).split('#');
  const legacy=/^(?:s-[a-z]+|overview|sources|library|chain)$/.test(now),keep=!hash&&raw&&!key?raw:hash;
  if(location.pathname!==path||legacy||(hash&&hash!==now)){try{history.replaceState(null,'',path+location.search+(keep?'#'+keep:''))}catch(e){}}
}
function openRoute(key){
  if(isText(key)&&!(STATIC&&STATIC.dataset.page===key)){location.href=urlFor(key);return}
  if(HASH_MODE){const to=isText(key)?'':key;if(location.hash.slice(1)===to)route();else location.hash=to;return}
  const url=urlFor(key);
  if(location.pathname+location.hash!==url){try{history.pushState(null,'',url)}catch(e){location.href=url;return}}
  navigate();
}
/* The window's title, the page's description and its canonical address follow the page being read */
function setMeta(key){
  const p=pageOf(pageKeyOf(key));if(!p)return;
  if(document.title!==p.title)document.title=p.title;
  const d=document.querySelector('meta[name="description"]');if(d&&d.content!==p.description)d.content=p.description;
  const c=document.querySelector('link[rel="canonical"]');if(c){const u=new URL(pathOf(p),c.href).href;if(c.href!==u)c.href=u}
}
/* A link to one of the site's own pages: written as a #-address (#s-intents, #burn) or as a folder (sources/, ../),
   or to a question in its subject's folder (supply/#burn), as the pages of text write them */
function linkKey(h){
  if(h[0]==='#'){const k=keyOf(h.slice(1));return k&&!/^studio(?:-edit)?$/.test(k)?k:null}
  if(/^(?:[a-z][a-z0-9+.-]*:|\/)/i.test(h))return null;
  const [file,place]=h.replace(/^(?:\.\.?\/)+/,'').split('#'),path=file.replace(/index\.html$/,'');
  if(place)return qKey(place);
  if(path===''||path==='.')return 'overview';
  const p=NH_PAGES.find(x=>x.slug&&path===x.slug+'/');return p?p.key:null;
}
/* Each such link carries the page's name (data-route), which a click opens in place, and the address it opens, for a
   new tab and for search engines. A link to the docs is written from the site's top folder. */
function fixLink(a){
  const h=a.getAttribute('href');if(!h)return;
  if(/^(?:\.\.?\/)*docs\//.test(h)){const to=SITE_ROOT+h.replace(/^(?:\.\.?\/)+/,'');if(to!==h)a.setAttribute('href',to);return}
  /* A place in a page of text (thesis/#limits) loads that page, at the place */
  const at=/^(?:\.\.?\/)*([a-z-]+)\/#([\w-]+)$/.exec(h),txt=at&&NH_PAGES.find(p=>p.slug===at[1]&&p.kind==='text');
  if(txt){const to=urlFor(txt.key)+'#'+at[2];if(to!==h)a.setAttribute('href',to);return}
  const key=linkKey(h);if(!key)return;
  a.dataset.route=key;
  const url=urlFor(key);if(url!==h)a.setAttribute('href',url);
}
/* A page of text: its words go back in place if another page was drawn over them, and the reader lands on the place
   the address names (#limits) or at the top. Opened at another page's address, the page that holds the words loads. */
V.text=key=>{
  main.style.setProperty('--hue',META_HUE);
  if(!STATIC||STATIC.dataset.page!==key){
    const to=new URL(urlFor(key),location.href);
    if(to.pathname!==location.pathname){location.replace(to.href);return}
    V.overview();scrollTo(0,0);return}
  if(!main.contains(STATIC))main.replaceChildren(STATIC);
  textSpy();
  const id=hashNow(),el=id&&!keyOf(id)?document.getElementById(id):null;
  if(el)el.scrollIntoView();else scrollTo(0,0);
};
/* The list of a text's sections marks the one being read: the first whose part of the page crosses the band under the header */
function textSpy(){
  const toc=STATIC.querySelector('.sp-toc');if(!toc||!window.IntersectionObserver)return;
  const secs=[...STATIC.querySelectorAll('.sp-sec')],lit=new Set();
  const paint=()=>{const on=secs.find(s=>lit.has(s));toc.querySelectorAll('a').forEach(a=>{const now=!!on&&a.hash==='#'+on.dataset.sec;a.classList.toggle('on',now);if(now)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current')})};
  const top=(parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--head-h'))||58)+24;
  const io=new IntersectionObserver(es=>{es.forEach(e=>{if(e.isIntersecting)lit.add(e.target);else lit.delete(e.target)});paint()},{rootMargin:`-${top}px 0px -62% 0px`});
  secs.forEach(s=>io.observe(s));cleanup.push(()=>io.disconnect());
}
function paintTabs(){
  const h=routeKey(),q=qOf(h);const cur=h.startsWith('s-')?h.slice(2):q?q.subject:null;
  const t=$('#tabs');t.innerHTML='<i class="tab-glide" aria-hidden="true"></i><i class="tab-hov" aria-hidden="true"></i>'+SUBJECTS.map(s=>`<a href="#s-${s.id}" style="--tab-hue:${s.hue}"${cur===s.id?' aria-current="page"':''}>${s.short}${s.isNew?'<span class="new">New</span>':''}</a>`).join('')+[['sources','Sources'],['library','Library']].map(([k,n,u],i)=>`<a class="tab-x${i?'':' first'}" href="${u||'#'+k}"${h===k?' aria-current="page"':''}>${n}</a>`).join('');
  document.querySelectorAll('.tools a[data-t]').forEach(a=>{const on=a.dataset.t===h;if(on)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
  /* The footer's map: every subject in open columns, the one being read lit in its colour, then the site's other pages and the author's contacts */
  const en=$('#endnav'),at=cur||h.startsWith('studio')?'':END_SITE.some(([k])=>k===h)?h:'overview';
  if(en)en.innerHTML=`<div class="end-subj"><h2 id="en-s">Subjects</h2><ul aria-labelledby="en-s">${SUBJECTS.map(s=>`<li><a href="#s-${s.id}" style="--hue:${s.hue}"${cur===s.id?' aria-current="page"':''}><i aria-hidden="true"></i>${s.name}</a></li>`).join('')}</ul></div><div class="end-site"><h2 id="en-p">Site</h2><ul aria-labelledby="en-p">${END_SITE.map(([k,n,ic,u])=>`<li><a href="${u||'#'+k}"${at===k?' aria-current="page"':''}>${ic}${n}</a></li>`).join('')}</ul></div><div class="end-contact"><h2 id="en-c">Contact</h2><ul aria-labelledby="en-c">${END_CONTACT.map(c=>c.url?`<li><a href="${c.url}" target="_blank" rel="noopener" title="${c.name} on ${c.on}">${c.icon}<span class="sx-vh">${c.on}: </span>${c.name}</a></li>`:`<li><button type="button" class="end-copy" data-copy="${c.copy}" title="Copy this ${c.on} username">${c.icon}<span class="sx-vh">${c.on} username, press to copy: </span><span class="end-copy-t" aria-live="polite">${c.name}</span>${svg('<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/>',13).replace('<svg ','<svg class="cp" ')}</button></li>`).join('')}${supList.length?`<li><button type="button" class="end-sup" aria-haspopup="dialog">${I_HEART(16,1.8)}Support NEAR Hub</button></li>`:''}</ul></div>`;
  const end=$('.end');if(end)end.style.setProperty('--end-hue',cur&&subj(cur)?subj(cur).hue:'#00ec97');
  choPill(h);
  fitHead();
  /* Keep the current section in view when the row scrolls */
  const on=t.querySelector('[aria-current]');if(on&&t.scrollWidth>t.clientWidth)t.scrollLeft=on.offsetLeft-(t.clientWidth-on.offsetWidth)/2;
  tabGlide(true);
}
let curSubject=null,qNav=null;
const goTo=(id,smooth,fig)=>{const el=(fig&&document.getElementById(`f-${id}--${fig}`))||document.getElementById(id);if(el)el.scrollIntoView({behavior:smooth&&!LCC.reduce()?'smooth':'auto',block:'start'})};
function jump(id){try{history.pushState(null,'','#'+id)}catch(e){}goTo(id,true)}
/* The pill beside the logo leads to the Chain page: a lit dot and the page's name, lit itself while its page is open */
function choPill(h){const a=document.getElementById('lv');if(!a)return;if(h==='chain')a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')}
/* The Chain page (chain/), the site's one live page, is kept in shared/chain.js and shared/chain.css and fetched the first
   time it is opened, so the other pages do not carry it: its styles, after this page's two stylesheets, then its code,
   which adds V.chain. Where they cannot be fetched, its address opens the home page. */
let chainWait=null;
const chainLoad=()=>chainWait||(chainWait=new Promise((ok,no)=>{
  const css=Object.assign(document.createElement('link'),{rel:'stylesheet',href:SITE_ROOT+'shared/chain.css'}),js=Object.assign(document.createElement('script'),{src:SITE_ROOT+'shared/chain.js'});
  const fail=()=>{css.remove();js.remove();chainWait=null;no()};
  css.onload=()=>document.body.append(js);js.onload=()=>V.chain?ok():fail();css.onerror=js.onerror=fail;
  $('#css-tail').after(css)}));
/* The Studio is a project of its own, kept in site/studio/ and fetched the first time #studio is opened: its styles, then its
   code, which adds V.studio and V.studioEdit. The stylesheet goes between this page's two stylesheets, where its rules stood
   when they were part of the page. Where the folder is absent, #studio opens the home page. */
let studioWait=null;
const studioLoad=()=>studioWait||(studioWait=new Promise((ok,no)=>{
  const css=Object.assign(document.createElement('link'),{rel:'stylesheet',href:SITE_ROOT+'studio/studio.css'}),js=Object.assign(document.createElement('script'),{src:SITE_ROOT+'studio/studio.js'});
  const fail=()=>{css.remove();js.remove();studioWait=null;no()};
  css.onload=()=>document.body.append(js);js.onload=()=>V.studio?ok():fail();css.onerror=js.onerror=fail;
  $('#css-tail').before(css)}));
function route(){
  const hash=routeKey();
  setMeta(hash);
  const hit=qOf(hash)||null,chartId=hit?hash.split('--')[1]:undefined;
  if(hit&&chartId)chartSel[hit.id]=chartId;
  const target=hit?hit.subject:hash.startsWith('s-')?hash.slice(2):null;
  /* Moving inside the open subject only scrolls, so charts keep their state and nothing flashes */
  if(target&&target===curSubject){paintTabs();if(hit){if(chartId)selectChart(hit,chartId);goTo(hit.id,true,hit.layout==='stack'?chartId:null)}else scrollTo({top:0,behavior:LCC.reduce()?'auto':'smooth'});return}
  curSubject=null;main.style.removeProperty('--hue');
  cleanup.forEach(f=>f&&f());cleanup=[];
  if(libClick){main.removeEventListener('click',libClick);libClick=null}
  VZ.hideTip();
  const h=hash;
  document.body.classList.toggle('in-studio',h==='studio'||h==='studio-edit');
  paintTabs();
  if(hit){V.subject(hit.subject);goTo(hit.id,false,hit.layout==='stack'?chartId:null);return}
  if(h.startsWith('s-')&&subj(h.slice(2))){V.subject(h.slice(2));scrollTo(0,0);return}
  if(h==='library'){V.library();scrollTo(0,0);return}
  if(h==='chain'){
    if(!V.chain){chainLoad().then(()=>{if(routeKey()===h)route()},()=>{if(routeKey()!==h)return;try{history.replaceState(null,'',urlFor('overview'))}catch(e){}route()});return}
    V.chain();scrollTo(0,0);return}
  if(h==='sources'){V.sources();scrollTo(0,0);return}
  if(h==='studio'||h==='studio-edit'){
    if(!V.studio){studioLoad().then(()=>{if(routeKey()===h)route()},()=>{if(routeKey()!==h)return;try{history.replaceState(null,'',urlFor('overview'))}catch(e){}route()});return}
    V[h==='studio'?'studio':'studioEdit']();scrollTo(0,0);return}
  if(isText(h)){V.text(h);return}
  V.overview();scrollTo(0,0);
}
/* One orchestrated moment: opening a subject carries its tile's chart into the page header. Other moves stay instant. */
const navigate=()=>{
  const h=routeKey(),to=h.startsWith('s-')?h.slice(2):null;
  if(!document.startViewTransition||LCC.reduce()||!to||to===curSubject||!subj(to)){route();return}
  const from=main.querySelector(`.st-viz[data-id="${to}"]`);if(from)from.style.viewTransitionName='sig';
  /* The page changes once, whichever comes first: the transition's update, or a short fallback for browsers that are not painting frames.
     A newer move skips an unfinished one; that is expected, so its promises are settled quietly. */
  let done=false;const run=()=>{if(done)return;done=true;route()};
  const vt=document.startViewTransition(run);
  [vt.ready,vt.finished,vt.updateCallbackDone].forEach(p=>p.catch(()=>{}));
  setTimeout(run,450);
};
/* The back and forward buttons, and a #-address typed or followed, route once, though a browser may report the move twice
   (popstate, then hashchange) */
let navSoon=false;
const onNav=()=>{if(navSoon)return;navSoon=true;setTimeout(()=>{navSoon=false;canonUrl();navigate()},0)};
addEventListener('hashchange',onNav);
if(!HASH_MODE)addEventListener('popstate',onNav);
/* A click on a link to one of the site's pages opens it in the page already loaded, as a #-address did, so nothing is
   fetched again. A click with a key held, or a link meant for a new tab, is left to the browser. */
document.addEventListener('click',e=>{
  if(e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
  const a=e.target.closest&&e.target.closest('a[data-route]');
  if(!a||(a.target&&a.target!=='_self')||a.hasAttribute('download'))return;
  e.preventDefault();openRoute(a.dataset.route);
});
/* Arrow keys move along a question's chart tabs */
main.addEventListener('keydown',e=>{
  const tab=e.target.closest&&e.target.closest('.ctab');if(!tab)return;
  const tabs=[...tab.parentElement.querySelectorAll('.ctab')],i=tabs.indexOf(tab);
  const to={ArrowRight:(i+1)%tabs.length,ArrowLeft:(i-1+tabs.length)%tabs.length,Home:0,End:tabs.length-1}[e.key];
  if(to===undefined)return;
  e.preventDefault();const a=ANALYSES.find(x=>x.id===tab.dataset.a);selectChart(a,tabs[to].dataset.chart,true);try{history.replaceState(null,'',chartLink(a))}catch(err){}
});
main.addEventListener('click',e=>{
  const tab=e.target.closest('.ctab');
  if(tab){const a=ANALYSES.find(x=>x.id===tab.dataset.a);selectChart(a,tab.dataset.chart);try{history.replaceState(null,'',chartLink(a))}catch(err){}return}
  const qk=e.target.closest('[data-q]');
  if(qk&&!e.metaKey&&!e.ctrlKey&&curSubject){e.preventDefault();jump(qk.dataset.q);return}
  const b=e.target.closest('[data-act]');if(!b)return;
  if(b.dataset.act==='sql'){const x=$('#qx-'+b.dataset.id),open=!x.classList.contains('open');x.classList.toggle('open',open);const t=open?'Hide the query':'Show the query';b.setAttribute('aria-expanded',open);b.dataset.tip=t;b.setAttribute('aria-label',t);if(!actTip.hidden)showActTip(b)}
  if(b.dataset.act==='copysql'){const pre=$('#sql-'+b.dataset.id);
    const done=ok=>{b.innerHTML=ok?ICON_DONE:ICON_COPY;b.classList.toggle('done',ok);b.dataset.tip=ok?'Query copied':'Copying is blocked here';showActTip(b);setTimeout(()=>{b.innerHTML=ICON_COPY;b.classList.remove('done');b.dataset.tip='Copy the query';actTip.hidden=true},1500)};
    (navigator.clipboard&&pre?navigator.clipboard.writeText(sqlText(pre)):Promise.reject()).then(()=>done(true),()=>done(false))}
  if(b.dataset.act==='link'){const url=new URL(urlFor(linkFor(ANALYSES.find(x=>x.id===b.dataset.a),b.dataset.c).slice(1)),location.href).href;
    const done=ok=>{b.innerHTML=ok?ICON_DONE:ICON_LINK;b.classList.toggle('done',ok);b.dataset.tip=ok?'Link copied':'Copying is blocked here';showActTip(b);setTimeout(()=>{b.innerHTML=ICON_LINK;b.classList.remove('done');b.dataset.tip='Copy a link to this chart';actTip.hidden=true},1500)};
    (navigator.clipboard?navigator.clipboard.writeText(url):Promise.reject()).then(()=>done(true),()=>done(false))}
});

/* Icon buttons say what they do on hover and on focus, in the same tip as the source logos */
const actTip=document.createElement('div');actTip.className='src-tip';actTip.hidden=true;actTip.setAttribute('role','tooltip');
function showActTip(el){if(!actTip.isConnected)document.body.append(actTip);actTip.innerHTML=el.dataset.tm&&GLOSS[el.dataset.tm]?`<b>${GLOSS[el.dataset.tm][0]}</b><span>${GLOSS[el.dataset.tm][1]}</span>`:`<b>${el.dataset.tip}</b>`;actTip.hidden=false;const r=el.getBoundingClientRect(),w=actTip.offsetWidth,h=actTip.offsetHeight,topMin=VZ.stickyBottom();actTip.style.left=Math.min(innerWidth-w-8,Math.max(8,r.left+r.width/2-w/2))+'px';actTip.style.top=(r.top-h-8>topMin?r.top-h-8:r.bottom+8)+'px'}
const tipOf=t=>t.closest?t.closest('.icn[data-tip],.tm[data-tm]'):null;
main.addEventListener('pointerover',e=>{const el=tipOf(e.target);if(el)showActTip(el)});
main.addEventListener('pointerout',e=>{if(tipOf(e.target))actTip.hidden=true});
main.addEventListener('focusin',e=>{const el=tipOf(e.target);if(el)showActTip(el)});
main.addEventListener('focusout',e=>{if(tipOf(e.target))actTip.hidden=true});
addEventListener('scroll',()=>{actTip.hidden=true;const open=document.querySelectorAll('.cz-tip:not([hidden]),.czh-tip:not([hidden])');if(open.length){open.forEach(el=>{el.hidden=true});document.querySelectorAll('.czb-plot .cross,.czh-plot .cross,.czb-plot .cur-for,.czh-plot .cur-for,.czb-plot .cur-against,.czh-plot .cur-against,.czl-l .cu').forEach(el=>{el.style.display='none'})}},{passive:true});

/* Search reads the same lists */
function openFind(){
  if(document.querySelector('.cmdk'))return;
  const prev=document.activeElement;
  const box=document.createElement('div');box.className='cmdk';box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-label','Find a question');
  box.innerHTML=`<div class="cmdk-box"><input id="find-in" placeholder="Try fees, treasury or SwapKit" aria-label="Search"><ul></ul></div>`;document.body.append(box);
  const input=box.querySelector('input'),ul=box.querySelector('ul');let items=[],on=0;
  const idx=()=>[...SUBJECTS.map(s=>({t:s.name,h:'Subject',go:'s-'+s.id,x:s.blurb})),{t:'The thesis',h:'Page',go:'thesis',x:'the long case verdict rating hold claims evidence for against limits break-even arithmetic'},{t:'Library',h:'Page',go:'library',x:'all questions index'},{t:'Where the data comes from',h:'Page',go:'sources',x:'sources lineage logos map provenance'},{t:'About NEAR Hub',h:'Page',go:'about',x:'author who method how claims are chosen updates contact disclosure advice'},...ANALYSES.map(a=>({t:(a.f||a.q).replace(/\u2060/g,''),h:subj(a.subject).short,go:a.id,x:(a.charts?a.charts.map(c=>c.label+' '+c.form).join(' ')+' ':'')+a.q+' '+a.table+' '+(a.read||'')}))];
  const close=()=>{box.remove();prev&&prev.focus&&prev.focus()};
  const paint=()=>{const q=input.value.toLowerCase().trim();items=idx().filter(i=>!q||(i.t+' '+i.h+' '+i.x).toLowerCase().includes(q)).slice(0,9);on=Math.min(on,Math.max(0,items.length-1));ul.innerHTML=items.length?items.map((it,i)=>`<li><button class="${i===on?'on':''}" data-i="${i}"><span>${it.t}</span><small>${it.h}</small></button></li>`).join(''):'<li style="padding:10px;color:var(--mute);font-size:14px">Nothing matches. Try a broader word, such as fees.</li>'};
  const go=i=>{const it=items[i];if(!it)return;close();openRoute(it.go)};
  input.addEventListener('input',()=>{on=0;paint()});
  box.addEventListener('keydown',e=>{if(e.key==='Escape')close();if(e.key==='ArrowDown'){on=Math.min(items.length-1,on+1);paint();e.preventDefault()}if(e.key==='ArrowUp'){on=Math.max(0,on-1);paint();e.preventDefault()}if(e.key==='Enter')go(on)});
  ul.addEventListener('click',e=>{const b=e.target.closest('button');if(b)go(+b.dataset.i)});box.addEventListener('click',e=>{if(e.target===box)close()});
  paint();input.focus();
}
$('#find').onclick=openFind;
addEventListener('keydown',e=>{if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();openFind()}const typing=/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)||document.querySelector('.cmdk');if(e.key==='/'&&!typing){e.preventDefault();openFind()}if(qNav&&!typing&&!e.metaKey&&!e.ctrlKey&&!e.altKey){if(e.key==='j'){e.preventDefault();qNav(1)}if(e.key==='k'){e.preventDefault();qNav(-1)}}});
/* The reading place holds while the window changes width. The browser keeps its scroll offset through a resize, and
   its own scroll anchoring gives up whenever a padding that depends on the width changes above the anchor, which here
   is every step. Everything above the reader reflows, so the page seemed to scroll away by itself. The page keeps its
   own anchor instead: when scrolling stops it notes the first block that starts under the top of the window, with the blocks
   around it in case a redraw replaces that one, and after each change of width, and each late change of the page's height, it
   puts that block back where it stood. A change of height alone is left to the browser, so a phone's bars sliding in
   and out never fight a scroll. */
(()=>{
  const STABLE='p,li,h1,h2,h3,h4,figure,section,article,header,tr,a.st,a.stat,.a,.cap,.hero-chart';
  let marks=[],busy=false,wPrev=innerWidth,tNote=0,tEnd=0;
  /* The anchor is the first block that starts in view, looking down from under the header: what the reader is on.
     Holding the top of a tall block whose end is in view would let that end, and everything after it, slide. With
     nothing starting in view the block that fills the window is held by its top. */
  const chain=e=>{const out=[];while(e&&e!==main&&main.contains(e)&&out.length<6){if(e.matches(STABLE))out.push({e,top:e.getBoundingClientRect().top});e=e.parentElement}return out};
  /* A bar that sticks under the header never moves, so it cannot be the anchor: the reading line starts under it */
  const stuck=e=>{for(;e&&e!==main&&main.contains(e);e=e.parentElement){const p=getComputedStyle(e).position;if(p==='sticky'||p==='fixed')return e}return null};
  const note=()=>{marks=[];if(busy||scrollY<4)return;
    const head=$('.head');let hb=head?head.getBoundingClientRect().bottom:0,first=null;
    for(let i=0;i<3;i++){const s=stuck(document.elementFromPoint(innerWidth*.5,hb+6));if(!s)break;hb=Math.max(hb+1,s.getBoundingClientRect().bottom)}
    for(const dy of [28,90,160,240,340])for(const fx of [.5,.25,.75]){const e=document.elementFromPoint(innerWidth*fx,hb+dy);if(stuck(e))continue;
      const c=chain(e);if(!c.length)continue;
      first=first||c;const k=c.findIndex(m=>m.top>=hb-4);if(k>=0){marks=c.slice(k).concat(c.slice(0,k));return}}
    marks=first||[]};
  const hold=()=>{const m=marks.find(x=>document.contains(x.e));if(!m)return;
    const d=m.e.getBoundingClientRect().top-m.top;if(Math.abs(d)>1)scrollBy({top:d,behavior:'instant'})};
  const end=()=>{busy=false;note()};
  addEventListener('scroll',()=>{if(busy)return;clearTimeout(tNote);tNote=setTimeout(note,120)},{passive:true});
  addEventListener('resize',()=>{if(innerWidth===wPrev)return;wPrev=innerWidth;busy=true;hold();clearTimeout(tEnd);tEnd=setTimeout(end,320)});
  /* Charts and tiles redraw a frame or two after the width changes, and can change the page's height when they do */
  new ResizeObserver(()=>{if(busy)hold()}).observe(main);
  /* The reader's own scroll ends the hold at once */
  ['wheel','touchstart','keydown'].forEach(k=>addEventListener(k,()=>{if(busy){clearTimeout(tEnd);end()}},{passive:true}));
})();
/* Sticky elements sit under the header, whose height changes when the tabs wrap */
new ResizeObserver(([e])=>document.documentElement.style.setProperty('--head-h',e.target.offsetHeight+'px')).observe($('.head'));

/* Theme: follow the system on first visit; remember any manual override in localStorage and keep <meta name="color-scheme"> in sync. */
const root=document.documentElement,themeMeta=document.querySelector('meta[name="color-scheme"]'),themeMq=matchMedia('(prefers-color-scheme:dark)'),THEME_KEY='nearhub.theme';
const isDark=()=>root.dataset.theme?root.dataset.theme==='dark':themeMq.matches;
const applyTheme=t=>{
  const next=t==='dark'||t==='light'?t:null;
  if(themeMeta)themeMeta.content=next||'light dark';
  if(next){if(root.dataset.theme!==next)root.dataset.theme=next}
  else if(root.dataset.theme)delete root.dataset.theme;
};
$('#theme').onclick=()=>{
  const sys=themeMq.matches?'dark':'light',next=isDark()?'light':'dark',store=next===sys?null:next;
  applyTheme(store);
  try{if(store)localStorage.setItem(THEME_KEY,store);else localStorage.removeItem(THEME_KEY)}catch(e){}
};
/* The theme button shows the mode the page is in now: a sun by day, a moon at night. It is a toggle for night mode. */
const paintTheme=()=>{const dark=isDark(),b=$('#theme');b.setAttribute('aria-label','Night mode');b.setAttribute('aria-pressed',String(dark));b.title=dark?'Night mode is on':'Day mode is on'};
paintTheme();
const repaint=()=>{const y=scrollY;curSubject=null;route();scrollTo(0,y)};
new MutationObserver(()=>{paintTheme();repaint()}).observe(root,{attributes:true,attributeFilter:['data-theme']});
/* The choice is shared with the docs: a change made there shows here at once in another tab, and on return in this one */
const themeSync=()=>{let t;try{t=localStorage.getItem(THEME_KEY)}catch(e){return}applyTheme(t==='dark'||t==='light'?t:null)};
addEventListener('storage',e=>{if(e.key===null||e.key===THEME_KEY)themeSync()});
addEventListener('pageshow',themeSync);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)themeSync()});
themeMq.addEventListener('change',()=>{if(!root.dataset.theme){paintTheme();repaint()}});
/* Links get their pages' addresses: those in the page now, and each one drawn later */
canonUrl();
document.querySelectorAll('a[href]').forEach(fixLink);
new MutationObserver(recs=>{for(const r of recs)for(const n of r.addedNodes){if(n.nodeType!==1)continue;if(n.tagName==='A')fixLink(n);else if(n.firstElementChild)n.querySelectorAll('a[href]').forEach(fixLink)}}).observe(document.body,{childList:true,subtree:true});
main.removeAttribute('aria-busy');
route();
supHash();
/* ECharts is the largest file the page loads and only the charts need it. It is fetched once the words and figures have
   drawn, so on a slow line it does not share the bandwidth with the data. Each chart draws once it is in view and
   ECharts has arrived (LCC.whenDrawable). */
document.head.append(Object.assign(document.createElement('script'),{src:'https://cdnjs.cloudflare.com/ajax/libs/echarts/6.0.0/echarts.min.js',onload:LCC.echartsArrived}));
