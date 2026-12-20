import { clock, clusters, modeLabels, money, orderLabels, research, scenarios, windowLabel, workflow, merchants } from './data.js';
import { forecast, getCluster, getMeal, getMerchant, getOpportunities, merchantEstimate, matchesOffer, pilotReadout, remaining, requestOpen, sold } from './engine.js';
import { button, callout, empty, esc, field, icon, option, price, progress, row, section, stat, tag, title } from './ui.js';

function opportunityCard(item,state) {
  const {merchant,eligible,ready,reasons,target}=item;
  return `<article class="panel opportunity">
    <div class="request-head"><span class="icon-tile">${icon('store')}</span><div><h3>${esc(getMeal(merchant.meal).name)}</h3><p>${esc(merchant.name)} · ${esc(getCluster(merchant.cluster).name)} · ${item.day?'Tomorrow':'Today'}</p></div>${tag(ready?'Ready to publish':'Action needed',ready?'success':'warning')}</div>
    <div class="merchant-numbers"><div><span>Compatible requests</span><strong>${eligible.length} / ${target}</strong></div><div><span>All-in meal price</span><strong>${price(item.price.total)}</strong></div><div><span>Preparation lead</span><strong>${merchant.lead} min</strong></div></div>
    ${progress(eligible.length,target)}
    <div class="request-meta"><span>${icon('clock')} ${esc(windowLabel(item.from,item.to))}</span><span>${icon('pin')} ${esc(modeLabels[merchant.mode])}</span><span>${icon('box')} Max ${merchant.capacity} meals</span></div>
    ${!ready?`<ul class="reasons">${reasons.map(reason=>`<li>${esc(reason)}</li>`).join('')}</ul>`:callout('shield','Standing terms verified','This merchant honours accepted orders even if uptake falls below target.','success')}
    <div class="actions">${ready?button('Review and publish','opportunity',{id:item.key,kind:'primary',glyph:'arrow'}):button('Review economics','opportunity',{id:item.key,glyph:'receipt'})}</div>
  </article>`;
}
export function merchantPage(state) {
  const opportunities=getOpportunities(state);
  const active=state.offers.filter(offer=>offer.closesAt>state.now&&!offer.paused&&!state.settings.paused.includes(offer.merchantId));
  const orders=state.orders.filter(order=>order.status!=='cancelled');
  return `${title('Merchant workspace','See compatible demand, validate the economics and publish a meal offer.','PARTNER PORTAL')}
    <div class="stat-grid three">${stat('Ready opportunities',opportunities.filter(item=>item.ready).length,'Pass price, timing and terms','users')}${stat('Published and open',active.length,'Available to compatible students','store','peach')}${stat('Accepted demo orders',orders.length,'Independent purchases','receipt','mint')}</div>
    <section class="block">${section('Demand opportunities','Counts show compatible requests. Individual budgets are private.',button('Standing terms','terms',{glyph:'sliders'}))}
      <div class="opportunity-grid">${opportunities.map(item=>opportunityCard(item,state)).join('') || empty('users','No open opportunities','New compatible requests will appear here.')}</div>
    </section>
    <section class="block">${section('Published offers','Pause new sales at any time. Confirmed orders retain their commitments.')}
      <div class="stack">${state.offers.map(offer=>merchantOffer(state,offer)).join('')||empty('tag','No offers published','Review an eligible opportunity and approve its terms.')}</div>
    </section>
    <section class="block">${section('Kitchen preparation','Accepted meals stay on the preparation list when a batch underfills.')}
      ${orders.length?`<div class="panel table-wrap"><table><thead><tr><th>Order</th><th>Meal</th><th>Outbound window</th><th>Preparation state</th></tr></thead><tbody>${orders.map(order=>{const offer=state.offers.find(item=>item.id===order.offerId);return `<tr><td>${esc(order.id)}</td><td>${esc(getMeal(offer.meal).name)}</td><td>${esc(windowLabel(offer.from,offer.to))}</td><td>${tag(orderLabels[order.status],'success')}</td></tr>`;}).join('')}</tbody></table></div>`:empty('food','No meals in the kitchen','Orders appear here after demo payment is confirmed.')}</section>`;
}
function merchantOffer(state,offer) {
  const count=sold(state,offer);
  const closed=offer.closesAt<=state.now;
  const paused=offer.paused||state.settings.paused.includes(offer.merchantId);
  const underfill=closed&&count<offer.target;
  return `<article class="panel published"><div class="request-head"><span class="icon-tile ${closed?'':'success'}">${icon('tag')}</span><div><h3>${esc(getMeal(offer.meal).name)} · ${price(offer.price.total)}</h3><p>${esc(offer.id)} · ${esc(getMerchant(offer.merchantId).name)} · Cutoff ${esc(clock(offer.closesAt))} IST</p></div>${tag(underfill?'Underfilled':closed?'Closed':paused?'Paused':'Published',underfill?'warning':closed||paused?'neutral':'success')}</div>
  <div class="request-meta"><span>${count} confirmed / ${offer.target} target</span><span>${remaining(state,offer)} unreserved / ${offer.capacity} capacity</span><span>Estimated merchant contribution ${price(merchantEstimate(offer,count))}</span></div>
  ${underfill?callout('shield','Accepted orders stand',`${count} purchased against a target of ${offer.target}. Review the batch economics after fulfilment.`,'warning'):''}
  ${!closed?button(offer.paused?'Resume this offer':'Pause new sales','pause-offer',{id:offer.id,glyph:offer.paused?'refresh':'shield'}):''}</article>`;
}
export function opportunityDialog(item) {
  const {merchant,price:quote,ready,eligible,target,worstLoss}=item;
  return `${callout('users',`${eligible.length} compatible requests · Target ${target}`,`Fulfilment ${windowLabel(item.from,item.to)} IST · Purchase cutoff ${clock(item.closesAt)} IST.`)}
  ${row('Merchant settlement',money(quote.settlement))}
  ${row('Fulfilment charge',money(quote.logistics))}
  ${row('Fees and taxes',money(quote.fees))}
  <div class="line total"><span>Final student price</span><strong>${price(quote.total)}</strong></div>
  ${row('Estimated platform contribution per meal',money(quote.platformContribution))}
  ${row('Modelled maximum merchant underfill loss',money(worstLoss))}
  <p class="soft-text">Indicative scenario figures. Settlement, charges and economic assumptions are shown separately.</p>
  <details class="sensitivity"><summary>Merchant contribution by realised quantity</summary>
  ${[1,5,10,15].filter(q=>q<=merchant.capacity).map(q=>row(`${q} ${q===1?'confirmed meal':'confirmed meals'}`,money(merchantEstimate({merchantId:merchant.id,price:quote},q)))).join('')}
  </details>
  ${ready?`<form id="publish-form" data-id="${esc(item.key)}">
  ${field('Offer capacity',`<input name="capacity" type="number" min="1" max="${merchant.capacity}" step="1" required value="${Math.min(merchant.capacity,eligible.length)}">`,'The merchant will honour each accepted order.')}
  <div class="actions dialog-actions">${button('Approve and publish','',{type:'submit',kind:'primary',glyph:'check'})}</div></form>`:
  callout('alert','Publication blocked',item.reasons.join('. '),'warning')}`;
}
export function termsDialog(state) {
  return `<div class="stack compact">${merchants.map(merchant=>`<div class="terms-row"><strong>${esc(merchant.name)}</strong><p>${merchant.tiers.map(([q,value])=>`${q}+ requests · ${price(value)} settlement`).join(' / ')}</p><p>${merchant.honour?'Honours all accepted orders.':'Requires a minimum of confirmed orders.'}</p>${button(state.settings.paused.includes(merchant.id)?'Resume merchant':'Pause merchant','pause-merchant',{id:merchant.id,kind:'text'})}</div>`).join('')}</div>
  <div class="actions dialog-actions">${button(state.settings.auto?'Turn off auto-publication':'Use standing terms to auto-publish','toggle-auto',{glyph:'bolt'})}</div>`;
}

export function operationsPage(state) {
  const inFlight=state.orders.filter(order=>workflow.includes(order.status)&&order.status!=='completed');
  const completed=state.orders.filter(order=>order.status==='completed');
  const cancelled=state.orders.filter(order=>order.status==='cancelled');
  return `${title('Fulfilment desk','Move individual orders through preparation, dispatch and handover.','OPERATIONS')}
    <div class="stat-grid three">${stat('In progress',inFlight.length,'Accepted orders','truck','peach')}${stat('Completed',completed.length,'Verified handovers','check','mint')}${stat('Open support',state.cases.filter(item=>!item.resolved).length,'Student-raised cases','bell')}</div>
    <section class="block">${section('Dispatch queue','Orders use a simulated delivery partner and individual handover codes.')}
      <div class="stack">${inFlight.length?inFlight.map(order=>dispatchCard(state,order)).join(''):empty('truck','No orders to dispatch','Confirm a student payment to see how fulfilment works.',button('Go to student activity','activity',{glyph:'arrow'}))}</div>
    </section>
    ${cancelled.length?`<section class="block">${section('Refund queue')}<div class="stack">${cancelled.map(order=>`<div class="panel service-row"><div><strong>${esc(order.id)}</strong><p>Cancelled · ${price(order.value)} · ${esc(order.refund)}</p></div>${order.refund==='initiated'?button('Complete demo refund','refund',{id:order.id,glyph:'check'}):tag('Refunded','success')}</div>`).join('')}</div></section>`:''}
    ${completed.length?`<section class="block">${section('Completed orders')}<div class="stack">${completed.map(order=>`<div class="panel service-row"><div><strong>${esc(order.id)}</strong><p>${price(order.value)} · ${esc(order.delay?`Delay reported: ${order.delay} min`:'No delay reported')}</p></div>${tag('Handover verified','success')}</div>`).join('')}</div></section>`:''}
    <section class="block">${section('Customer support')}<div class="stack">
      ${state.cases.length?state.cases.map(item=>`<div class="panel service-row"><div><strong>${esc(item.id)} · ${esc(item.orderId)}</strong><p>${esc(item.reason)}</p></div>${item.resolved?tag('Resolved','success'):button('Resolve ticket','resolve',{id:item.id,glyph:'check'})}</div>`).join(''):empty('info','No support tickets','Student issues and resolution status appear here.')}</div>
    </section>`;
}
function dispatchCard(state,order) {
  const offer=state.offers.find(item=>item.id===order.offerId);
  const next=workflow[workflow.indexOf(order.status)+1];
  return `<article class="panel published"><div class="request-head"><span class="icon-tile">${icon('truck')}</span><div><h3>${esc(getMeal(offer.meal).name)} · ${esc(order.id)}</h3><p>${esc(getMerchant(offer.merchantId).name)} · ${esc(modeLabels[offer.mode])} · ${esc(windowLabel(offer.from,offer.to))}</p></div>${tag(orderLabels[order.status],'success')}</div>
  <div class="request-meta"><span>${icon('pin')} ${esc(getCluster(offer.cluster).point)}</span><span>${icon('users')} ${esc(order.rider ?? 'Partner unassigned')}</span>${order.delay?`<span>${icon('alert')} Updated estimate +${order.delay} min</span>`:''}</div>
  <div class="actions">${!order.rider?button('Assign demo partner','assign',{id:order.id,glyph:'users'}):''}${button(next==='completed'?'Verify handover':`Mark ${orderLabels[next].toLowerCase()}`,next==='completed'?'verify':'advance-order',{id:order.id,kind:'primary',glyph:'check',disabled:next==='inTransit'&&!order.rider})}${button('Report 15 min delay','delay',{id:order.id,glyph:'clock'})}${button('Cancel order','cancel-confirm',{id:order.id,kind:'text'})}</div></article>`;
}

export const defaultForecast = {students:600,requests:4,unmet:50,match:45,offer:70,conversion:40,completion:95,incremental:55,aov:110,unit:7,regular:10,fixed:2000};
const definitions=[
  ['students','Eligible students',1,100000,1],['requests','Meal requests per student',0,30,0.1],['unmet','Unmet requirements (%)',0,100,1],
  ['match','Compatible demand (%)',0,100,1],['offer','Offer coverage (%)',0,100,1],['conversion','Offer-to-order conversion (%)',0,100,1],
  ['completion','Completion rate (%)',0,100,1],['incremental','Incremental share (%)',0,100,1],['aov','All-in order value (₹)',0,5000,1],
  ['unit','DemandDrop contribution per order (₹)',-100,500,1],['regular','Regular order contribution (₹)',-100,500,1],['fixed','Monthly pilot operating cost (₹)',0,1000000,1],
];

function projected(input) {
  const pct=['unmet','match','offer','conversion','completion','incremental'];
  return forecast(Object.fromEntries(Object.entries(input).map(([key,value])=>[key,pct.includes(key)?value/100:value])));
}
function forecastStats(input) {
  const result=projected(input);
  return `${stat('Estimated completed orders',Math.round(result.completed),'Per month','receipt')}${stat('Estimated incremental orders',Math.round(result.added),'Uses selected incremental share','plus','mint')}${stat('Estimated GOV',money(Math.round(result.gov)),'Gross value of completed orders','bag','peach')}${stat('Net incremental contribution',money(Math.round(result.contribution)),result.breakeven===null?'No break-even at these inputs':`Break-even at ${result.breakeven} completed orders`,'chart')}`;
}
export function refreshForecast(input) { return forecastStats(input); }

export function insightsPage(state,tab,input,pilot) {
  const tabs=[['funnel','Marketplace'],['forecast','Economics'],['pilot','Pilot'],['evidence','Research'],['mcp','MCP monitor']];
  return `${title('Swiggy insights','Track how unserved meal requirements turn into offers, orders and commercial outcomes.','CONTROL CENTRE')}
    <div class="segmented" aria-label="Insights view">${tabs.map(([id,label])=>`<button type="button" class="${tab===id?'active':''}" data-action="insight" data-id="${id}" aria-pressed="${tab===id}">${label}</button>`).join('')}</div>
    ${tab==='forecast'?forecastView(input):tab==='pilot'?pilotView(pilot):tab==='evidence'?evidenceView():tab==='mcp'?mcpView(state):marketplace(state)}`;
}
function marketplace(state) {
  const completed=state.orders.filter(order=>order.status==='completed');
  const accepted=state.orders.filter(order=>order.status!=='cancelled');
  const eligible=new Set(getOpportunities(state).flatMap(item=>item.eligible.map(request=>request.id)));
  const notified=new Set(state.requests.filter(request=>state.offers.some(offer=>matchesOffer(request,offer))).map(request=>request.id));
  const submitted=state.requests.length;
  const volume=[['Recorded requests',submitted,'requests'],['Open unmet requirements',state.requests.filter(request=>requestOpen(request,state)).length,'requests'],['Currently compatible',eligible.size,'requests'],['Published offers',state.offers.length,'offers'],['Potential offer reach',notified.size,'requests'],['Confirmed orders',accepted.length,'orders'],['Completed orders',completed.length,'orders']];
  const underfill=state.offers.filter(offer=>offer.closesAt<=state.now&&sold(state,offer)<offer.target);
  const searches=state.searches.filter(item=>item.status==='served').length;
  const impact=completed.reduce((acc,order)=>acc+state.offers.find(offer=>offer.id===order.offerId).price.platformContribution,0);
  const observedBackups=completed.filter(order=>order.backup!=='unknown' && order.backup!=='regular').length;
  return `<div class="stat-grid three insight-stats">${stat('Completed demo GOV',money(completed.reduce((sum,item)=>sum+item.value,0)),`${completed.length} completed orders`,'bag','peach')}${stat('Modelled platform contribution',money(impact),'Before fixed costs and migration effects','chart','mint')}${stat('Existing-supply matches',searches,'Successful sample catalogue checks','search')}</div>
  <div class="insight-grid block">
    <section class="panel insight-panel"><h2>From requirement to order</h2><p>Tracks each stage by its own unit.</p><div class="funnel">
      ${volume.map(([name,value,unit])=>`<div><div><span>${name}</span><strong>${value} <small>${unit}</small></strong></div><span class="bar"><span style="width:${100*value/Math.max(submitted,...volume.map(stage=>stage[1]),1)}%"></span></span></div>`).join('')}
    </div></section>
    <section class="panel insight-panel"><h2>Pilot guardrails</h2><p>Controls and checks for this demo session.</p>
      ${row('Underfilled offers at cutoff',underfill.length)}${row('Orders with delay reported',state.orders.filter(order=>order.delay).length)}${row('Cancelled orders',state.orders.filter(order=>order.status==='cancelled').length)}${row('Completed with a stated non-Swiggy backup',observedBackups)}
      ${callout('info','Measure incrementality in a pilot','Compare eligible students in treatment and control, accounting for academic schedule, pre-pilot usage and campus spillover. Backup choice is self-reported.')}
    </section>
  </div>
  <section class="block">${section('Campus activity','Peer requests are seeded for the demo.')}
   <div class="panel table-wrap"><table><thead><tr><th>Campus</th><th>Requests</th><th>Open requests</th><th>Offers published</th><th>Completed orders</th></tr></thead><tbody>${clusters.map(cluster=>`<tr><td>${esc(cluster.name)}</td><td>${state.requests.filter(r=>r.cluster===cluster.id).length}</td><td>${state.requests.filter(r=>r.cluster===cluster.id&&requestOpen(r,state)).length}</td><td>${state.offers.filter(o=>o.cluster===cluster.id).length}</td><td>${completed.filter(order=>state.offers.find(o=>o.id===order.offerId).cluster===cluster.id).length}</td></tr>`).join('')}</tbody></table></div></section>`;
}
function forecastView(input) {
  return `<section class="block first">${section('Monthly pilot scenario','Change assumptions to see migration, contribution and break-even.',button('Reset assumptions','reset-forecast',{glyph:'refresh'}))}
  <div class="stat-grid four" id="forecast-stats" aria-live="polite">${forecastStats(input)}</div>
  <div class="panel insight-panel forecast-panel"><form id="forecast-form" class="inputs-grid">${definitions.map(([key,label,min,max,step])=>field(label,`<input type="number" name="${key}" value="${esc(input[key])}" min="${min}" max="${max}" step="${step}" required>`)).join('')}</form>
  ${callout('info','Contribution assumptions','New orders add DemandDrop contribution. Migrated orders add the difference versus regular orders. Monthly programme costs reduce the result.')}</div></section>`;
}
function evidenceView() {
  return `<section class="block first">${section('Survey signals','Descriptive counts from the supplied workbook. No raw responses are included.')}
  <div class="stat-grid four">${research.map(item=>stat(item.label,`${(100*item.numerator/item.denominator).toFixed(1)}%`,`${item.numerator.toLocaleString('en-IN')} of ${item.denominator.toLocaleString('en-IN')}`,'chart')).join('')}</div>
  <div class="panel insight-panel evidence-notes">${research.map(item=>`<div class="line"><span>${esc(item.label)}</span><strong>${esc(item.detail)}</strong></div>`).join('')}
  ${callout('info','Evidence boundaries','The survey summaries describe the supplied sample and the price scenarios are indicative. Demo merchants, campuses and transactions are illustrative. No survey figure is treated as realised conversion or as national prevalence.')}</div></section>`;
}
function mcpView(state) {
  return `<section class="block first">${section('Swiggy Food discovery monitor','Demo adapter uses the documented menu search tool name.')}
  ${callout(state.settings.mcpOffline?'alert':'link',state.settings.mcpOffline?'Simulated outage':'Fixture transport',state.settings.mcpOffline?'Menu discovery is unavailable in this scenario.':'Discovery uses a sample catalogue. No Swiggy credentials or live transactions are involved.',state.settings.mcpOffline?'warning':'')}
  <div class="panel table-wrap log-table"><table><thead><tr><th>Time (IST)</th><th>Tool</th><th>Query</th><th>Decision</th><th>Source</th></tr></thead><tbody>${state.searches.length?state.searches.map(item=>`<tr><td>${esc(clock(item.when))}</td><td><code>${esc(item.tool)}</code></td><td>${esc(item.query)}</td><td>${tag(({served:'Existing fit',unmet:'Residual unmet',unavailable:'Unavailable'})[item.status],item.status==='unavailable'?'warning':'neutral')}</td><td>${esc(item.source)}</td></tr>`).join(''):'<tr><td colspan="5">Run a student meal search to record a discovery attempt.</td></tr>'}</tbody></table></div>
  <section class="block">${section('Session event log')}<div class="panel table-wrap"><table><thead><tr><th>Time (IST)</th><th>Event</th><th>Detail</th></tr></thead><tbody>${state.events.length?state.events.slice(0,40).map(item=>`<tr><td>${esc(clock(item.when))}</td><td>${esc(item.name)}</td><td>${esc(item.note)}</td></tr>`).join(''):'<tr><td colspan="3">No recorded prototype events.</td></tr>'}</tbody></table></div></section></section>`;
}

export function demoDialog(state) {
  return `<div class="demo-clock"><div><small>DEMO CLOCK · IST</small><strong>${state.now>=1440?'Next day · ':''}${esc(clock(state.now))}</strong></div><div class="actions">${button('+15 min','time',{id:'15',kind:'secondary'})}${button('+60 min','time',{id:'60',kind:'secondary'})}${button('Next decision','deadline',{kind:'secondary',glyph:'clock'})}</div></div>
  <p class="soft-text">Loading a scenario resets this browser’s demo session. Every scenario runs through the same matching and order logic.</p>
  <div class="scenario-grid">${scenarios.map(item=>`<button class="scenario ${state.scenario===item.id?'selected':''}" type="button" data-action="scenario" data-id="${esc(item.id)}"><span><strong>${esc(item.name)}</strong><small>${esc(item.description)}</small></span>${icon('chevron')}</button>`).join('')}</div>
  <div class="actions dialog-actions">${button(state.settings.mcpOffline?'Restore discovery':'Simulate MCP outage','toggle-outage',{glyph:'link'})}${button('Reset demo','reset-confirm',{kind:'text',glyph:'refresh'})}</div>`;
}

export const defaultPilot={cluster:'north',weeks:4,treatmentSize:100,controlSize:100,treatmentBefore:100,treatmentAfter:125,controlBefore:100,controlAfter:110,netContribution:350,onTime:93,cancellation:3};
const pilotInputs=[
  ['weeks','Weeks in each comparison period',1,12],
  ['treatmentSize','Eligible treatment students',1,5000],['controlSize','Eligible comparison students',1,5000],
  ['treatmentBefore','Treatment orders before pilot',0,100000],['treatmentAfter','Treatment orders during pilot',0,100000],
  ['controlBefore','Comparison orders before pilot',0,100000],['controlAfter','Comparison orders during pilot',0,100000],
  ['netContribution','Estimated net pilot contribution (₹)',-100000,100000],['onTime','On-time fulfilment (%)',0,100],
  ['cancellation','Order cancellation rate (%)',0,100],
];
export function refreshPilot(input) {
  const result=pilotReadout(input);
  return `${stat('Estimated order lift',result.lift.toFixed(2),`Per eligible student over ${input.weeks} weeks`,'chart','peach')}${stat('Net contribution per eligible student',money(result.contributionPerEligible),'Uses the modelled total pilot contribution','rupee','mint')}${stat('Illustrative decision',result.decision,'Adjust the inputs to test other cases','shield')}`;
}
function pilotView(input) {
  return `<section class="block first">${section('Controlled pilot readout','Explore a treatment-versus-comparison design with illustrative inputs.',button('Reset pilot inputs','reset-pilot',{glyph:'refresh'}))}
  <div class="stat-grid three" id="pilot-stats" aria-live="polite">${refreshPilot(input)}</div>
  <div class="panel insight-panel forecast-panel"><form id="pilot-form" class="inputs-grid">
  ${field('Treatment campus',`<select name="cluster">${clusters.map(cluster=>option(cluster.id,cluster.name,input.cluster)).join('')}</select>`)}
  ${pilotInputs.map(([key,label,min,max])=>field(label,`<input type="number" name="${key}" value="${esc(input[key])}" min="${min}" max="${max}" required>`)).join('')}</form>
  ${callout('info','How the pilot decision is calculated','Adjust for the pre-pilot order gap using per-student changes. The illustrative guardrails require at least 90% on-time fulfilment and at most 5% cancellation before considering expansion. A real pilot would validate comparison trends, spillovers and merchant contribution.')}</div></section>`;
}
