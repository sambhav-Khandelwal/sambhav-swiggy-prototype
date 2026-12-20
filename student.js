import { clock, clusters, defaults, inputTime, meals, modeLabels, money, orderLabels, windowLabel, workflow } from './data.js';
import { activeReservation, availableOffers, getCluster, getMeal, getMerchant, getOpportunities, handoverCode, quoteDiscovery, remaining, requestOpen, requestStatus } from './engine.js';
import { assetUrl, button, callout, dateClock, empty, esc, field, icon, mealImage, option, price, progress, row, section, tag, title } from './ui.js';

const cardMealText=[
  ['Vegetarian thali','Collection',105,'thali'],
  ['Chicken rice bowl','Gate delivery',118,'chicken'],
  ['Jain thali','Separate preparation',null,'jain'],
];
const studentRequests=state=>state.requests.filter(item=>item.student==='student').reverse();
const studentOrders=state=>state.orders.filter(item=>item.student==='student').reverse();

function mealSamples() {
  return cardMealText.map(([name,mode,total,id])=>`<article class="meal-card">
    <div class="meal-art">${mealImage(getMeal(id))}${tag(mode,'image-tag')}</div>
    <div class="meal-caption"><div><h3>${name}</h3><p>${esc(getMeal(id).contents)}</p></div>${total?`<strong class="meal-price">${price(total)}</strong>`:`<span class="soft-text">Needs demand</span>`}</div>
    <div class="meal-bottom"><span>${total?'Illustrative all-in price':'Example dietary requirement'}</span>${button('Explore','sample',{id,kind:'text',glyph:'arrow'})}</div>
  </article>`).join('');
}

export function home(state) {
  const campus=getCluster(state.profile.cluster);
  const requests=studentRequests(state).filter(item=>!item.withdrawn);
  const orders=studentOrders(state);
  const featured=getOpportunities(state).find(item=>item.merchant.id==='R01' && item.day===0);
  const latestOffer=state.offers.findLast(item=>item.merchantId==='R01');
  const posted=latestOffer && !latestOffer.paused && latestOffer.closesAt>state.now;
  const status=posted?'Offer published':latestOffer?.closesAt<=state.now?'Purchase window closed':latestOffer?.paused?'Offer paused':featured?.ready?'Ready for restaurant review':'Matching student requests';
  const interest=featured?.eligible.length??0;
  const displayInterest=latestOffer?latestOffer.target:interest;
  return `<section class="hero" aria-labelledby="hero-title">
    <div class="hero-content">
      <div class="hero-location">${icon('pin')} <span>${esc(campus.name)}</span> <span class="mini-dot"></span> <span>Student marketplace</span></div>
      <h1 id="hero-title">Your budget.<br><em>Your next meal.</em></h1>
      <p>Tell us what you want and when you need it. Nearby requests can help a restaurant put a new meal on the menu.</p>
      <div class="hero-actions">${button('Request a meal','new',{kind:'primary',glyph:'plus'})}${button('How it works','how',{kind:'plain',glyph:'arrow'})}</div>
    </div>
    <div class="hero-art"><img src="${assetUrl('hero.webp')}" alt="Indian vegetarian thali with rotis, rice, dal and curry" width="1400" height="933" fetchpriority="high">
      <aside class="hero-status">
        <span class="hero-status-icon">${icon(posted?'check':'users')}</span>
        <div><span>Tonight’s veg thali</span><strong>${esc(status)}</strong></div>
        <b>${displayInterest}/${latestOffer?.target??featured?.target??5}</b>
      </aside>
    </div>
  </section>
  <div class="confidence-strip">
    <div>${icon('rupee')}<span><strong>All-in pricing</strong><small>Set your total budget</small></span></div>
    <div>${icon('clock')}<span><strong>A decision deadline</strong><small>Leave time for a backup</small></span></div>
    <div>${icon('shield')}<span><strong>Order on your terms</strong><small>Pay only when you choose an offer</small></span></div>
  </div>
  <section class="block">
    ${section('Your activity','Follow a request, accept an offer or check an order.',button('View all activity','activity',{kind:'text',glyph:'arrow'}))}
    <div class="activity-peek">
      ${requests.length ? requests.slice(0,2).map(req=>requestCard(state,req,true)).join('') : empty('receipt','Your next meal starts here','Tell us what would make an upcoming meal work for you.',button('Start a request','new',{glyph:'plus'}))}
      ${orders.length ? orderCard(state,orders[0],true) : ''}
    </div>
  </section>
  <section class="block">
    ${section('What could be on the menu','Explore the example meals used in the demo.')}
    <div class="meal-grid">${mealSamples()}</div>
  </section>`;
}

function howSteps() {
  return `<ol class="steps-box">
    <li><span>${icon('search')}</span><div><strong>Check today’s choices</strong><p>We check the sample catalogue for a meal that fits your requirements.</p></div></li>
    <li><span>${icon('users')}</span><div><strong>Match local demand</strong><p>Compatible requests form a single opportunity for a restaurant.</p></div></li>
    <li><span>${icon('bag')}</span><div><strong>Decide when an offer arrives</strong><p>Review the all-in price and checkout individually.</p></div></li>
  </ol>`;
}
export const howDialog = () => `${howSteps()}${callout('clock','A backup stays open','If a match cannot be found by your deadline, you can recheck existing meals or change your request.')}`;

export function requestPage(form,result,state,editId) {
  const mealOptions=meals.filter(meal=>meal.occasion===form.occasion).map(meal=>option(meal.id,meal.name,form.meal)).join('');
  return `
    ${button('Back to student home','home',{kind:'text back',glyph:'back'})}
    ${title(editId?'Edit your meal request':'What are you in the mood for?','Set your budget, meal and timing. We’ll check what’s already available.','MEAL REQUEST')}
    <div class="layout-form">
      <div>
        <form class="panel request-form" id="request-form">
          <div class="form-section">
            <h2>Meal requirements</h2>
            <p class="soft-text">Describe your meal below or start with a quick note.</p>
            <div class="smart-input"><label for="natural">${icon('spark')} Quick fill from a meal description</label><div><input id="natural" name="natural" maxlength="180" placeholder="A vegetarian thali under ₹110 around 7:30 PM"><button class="btn secondary" type="button" data-action="parse">Use details</button></div><small>Rule-based demo. Review the fields before you continue.</small></div>
            <div class="inputs-grid">
              ${field('Campus cluster',`<select name="cluster" required>${clusters.map(cluster=>option(cluster.id,cluster.name,form.cluster)).join('')}</select>`)}
              ${field('Meal occasion',`<select name="occasion" required>${['Dinner','Snack'].map(value=>option(value,value,form.occasion)).join('')}</select>`)}
              ${field('Preferred meal',`<select name="meal" required>${mealOptions}</select>`)}
              ${field('Dietary requirement',`<select name="diet" required>${[['vegetarian','Vegetarian'],['chicken','Chicken'],['jain','Jain'],['any','No preference']].map(pair=>option(...pair,form.diet)).join('')}</select>`)}
              ${field('Maximum total (₹)',`<input name="budget" type="number" min="40" max="600" step="1" value="${esc(form.budget)}" required>`,'Include all charges.') }
              ${field('Meal flexibility',`<select name="flexibility">${option('exact','Only this meal',form.flexibility)}${option('similar','Comparable meals are fine',form.flexibility)}</select>`)}
            </div>
            ${field('Ingredient or allergen exclusions (optional)',`<input name="restrictions" maxlength="100" value="${esc(form.restrictions)}" placeholder="List ingredients you must avoid">`,'The sample catalogue cannot verify additional exclusions.')}
          </div>
          <div class="form-section">
            <h2>Time and handover</h2>
            <div class="inputs-grid">
              ${field('Meal day',`<select name="day">${option(0,'Today',form.day)}${option(1,'Tomorrow',form.day)}</select>`)}
              ${field('Fulfilment method',`<select name="mode">${Object.entries(modeLabels).map(pair=>option(...pair,form.mode)).join('')}</select>`)}
              ${field('Earliest fulfilment',`<input name="from" type="time" required value="${inputTime(form.from)}">`)}
              ${field('Latest fulfilment',`<input name="to" type="time" required value="${inputTime(form.to)}">`)}
              ${field('Offer decision deadline',`<input name="deadline" type="time" required value="${inputTime(form.deadline)}">`,'Choose a time that leaves room for a backup.')}
              ${field('What would you do without an offer?',`<select name="backup">${[['offline','Use a canteen, mess or home option'],['regular','Order on regular Swiggy'],['competitor','Use another delivery app'],['skip','Postpone or skip the purchase'],['unknown','Unsure']].map(pair=>option(...pair,form.backup)).join('')}</select>`)}
            </div>
            <div class="form-end"><small>All times are in IST.</small>${button('Check existing meals','',{type:'submit',kind:'primary',glyph:'search'})}</div>
          </div>
        </form>
        ${result ? discoveryResult(result,state,editId) : ''}
      </div>
      <aside class="panel side-guide"><p class="eyebrow">HOW IT WORKS</p><h2>From request to meal</h2>${howSteps()}${callout('clock','Demo clock',`${clock(state.now)} IST · advance time in Demo controls.`)}</aside>
    </div>`;
}

function discoveryResult(result,state,editId) {
  const served = result.status==='served';
  const offline = result.status==='unavailable';
  const heading=served?'An existing meal fits':offline?'Menu check unavailable':'No exact fit in the demo catalogue';
  return `<section class="panel discovery" id="discovery" tabindex="-1">${section(heading, result.reason || 'Comparable meals are checked against your price, timing and fulfilment preferences.',tag(result.source,offline?'warning':'neutral'))}
    ${result.rows.length?`<div class="list">${result.rows.map(item=>`<div class="supply-row"><div><strong>${esc(item.name)}</strong><span>${esc(item.shop)} · ${esc(modeLabels[item.mode])}</span><span>${esc(windowLabel(...item.window))}</span></div><div><strong>${price(item.total)}</strong>${item.eligible?button('Preview standard handoff','existing-choice',{id:item.id,kind:'secondary'}):`<small>${esc(item.reasons.join(' · '))}</small>`}</div></div>`).join('')}</div>`:''}
    ${served?callout('check','Use existing supply','This meal already fits. You can preview the ordinary ordering handoff.','success'):offline?button('Restore demo catalogue','restore-mcp',{kind:'secondary',glyph:'refresh'}):`<div class="form-end"><small>Submitting is free. You can withdraw or pay individually if a suitable offer appears.</small>${button(editId?'Save revised request':'Create DemandDrop request','submit-request',{kind:'primary',glyph:'arrow'})}</div>`}
  </section>`;
}

export function requestCard(state,req,compact=false) {
  const meal=getMeal(req.meal);
  const status=requestStatus(state,req);
  const offers=availableOffers(state,req);
  const opportunity=getOpportunities(state).find(item=>item.eligible.some(member=>member.id===req.id));
  const displayOffer=offers[0];
  return `<article class="panel request-card ${compact?'compact':''}">
    <div class="request-head"><span class="icon-tile">${icon('food')}</span><div><h3>${esc(meal.name)}</h3><p>${esc(req.id)} · ${req.day?'Tomorrow':'Today'} · ${esc(windowLabel(req.from,req.to))}</p></div>${tag(status,status==='Offer available'||status==='Ordered'?'success':status.includes('closed')?'warning':'neutral')}</div>
    <div class="request-meta"><span>${icon('pin')} ${esc(getCluster(req.cluster).name)}</span><span>${icon('tag')} ${price(req.budget)} max</span><span>${icon('clock')} Decision by ${esc(clock(req.deadline))}</span></div>
    ${!compact&&opportunity&&requestOpen(req,state)&&!displayOffer?`<div class="request-progress"><div><strong>${opportunity.eligible.length} compatible requests</strong><span>Publication target ${opportunity.target}</span></div>${progress(opportunity.eligible.length,opportunity.target)}</div>`:''}
    ${displayOffer ? `<div class="offer-call"><div><strong>${esc(getMerchant(displayOffer.merchantId).name)}</strong><span>${remaining(state,displayOffer)} available · Buy by ${esc(clock(displayOffer.closesAt))}</span></div><strong>${price(displayOffer.price.total)}</strong></div>` : ''}
    ${!compact&&status==='Decision window closed'?callout('clock','Choose your backup',req.restrictions?'The catalogue could not verify your ingredient exclusions. Recheck alternatives without changing your requirements.':'We could not secure an eligible offer in the decision window. Recheck existing meals or start a new request.','warning'):''}
    <div class="actions">
      ${displayOffer?button('View offer','offer',{id:displayOffer.id,kind:'primary',glyph:'arrow'}):requestOpen(req,state)?button('Edit request','edit',{id:req.id,kind:'secondary'}):''}
      ${!compact&&offers.length>1?offers.slice(1).map(offer=>button(`View ${money(offer.price.total)} option`,'offer',{id:offer.id})).join(''):''}
      ${status==='Decision window closed'?button('Recheck existing meals','repeat',{id:req.id,glyph:'refresh'}):''}
      ${!compact&&status!=='Ordered'&&status!=='Withdrawn'?button('Withdraw','withdraw-confirm',{id:req.id,kind:'text'}):''}
      ${compact&&status!=='Offer available'?button('View activity','activity',{kind:'text',glyph:'arrow'}):''}
    </div>
  </article>`;
}

export function orderCard(state,order,compact=false) {
  const offer=state.offers.find(item=>item.id===order.offerId);
  const meal=getMeal(offer.meal);
  const step=workflow.indexOf(order.status);
  const rating=state.feedback.find(item=>item.orderId===order.id);
  const support=state.cases.filter(item=>item.orderId===order.id);
  return `<article class="panel order-card">
    <div class="request-head"><span class="icon-tile success">${icon('bag')}</span><div><h3>${esc(meal.name)}</h3><p>${esc(order.id)} · ${price(order.value)} · ${esc(getMerchant(offer.merchantId).name)}</p></div>${tag(orderLabels[order.status],order.status==='cancelled'?'warning':'success')}</div>
    ${order.status!=='cancelled'?`<p class="order-time">${icon('clock')} ${offer.day?'Tomorrow':'Today'}, ${esc(windowLabel(offer.from,offer.to))} IST ${order.delay?`<strong> · Estimated +${order.delay} min</strong>`:''}</p>`:callout('info','Refund',order.refund==='refunded'?'Demo refund complete.':'Demo refund initiated.','warning')}
    ${!compact&&step>=0 ? `<ol class="order-progress">${workflow.map((status,i)=>`<li class="${i<=step?'done':''}" ${i===step?'aria-current="step"':''}><span>${i<=step?icon('check'):''}</span><small>${orderLabels[status]}</small></li>`).join('')}</ol>` : ''}
    ${!compact&&step>=0&&step<workflow.length-1?callout('pin',offer.mode==='pickup'?getCluster(offer.cluster).point:'Campus gate delivery',`Demo handover code ${handoverCode(order)}${order.rider?` · ${order.rider}`:''}`):''}
    ${!compact&&support.length?`<div class="ticket-list">${support.map(item=>`<p>${esc(item.id)} · ${esc(item.reason)} · ${item.resolved?'Resolved':'Open'}</p>`).join('')}</div>`:''}
    <div class="actions">${compact?button('Track order','activity',{kind:'text',glyph:'arrow'}):`${button('Get help','support',{id:order.id,glyph:'info'})}${order.status==='completed'?button(rating?`Rating ${rating.score}/5`:'Rate meal','rate',{id:order.id,glyph:'check'}):''}${button('Request again','repeat',{id:order.requestId,kind:'text',glyph:'refresh'})}`}</div>
  </article>`;
}
export function activity(state) {
  const requests=studentRequests(state);
  const orders=studentOrders(state);
  return `${button('Back to student home','home',{kind:'text back',glyph:'back'})}
  ${title('Your campus activity','See offers, check deadlines and follow individual orders.','STUDENT')}
  <section class="block first">${section('Meal requests', '',button('New request','new',{kind:'primary',glyph:'plus'}))}
  <div class="stack">${requests.length?requests.map(request=>requestCard(state,request)).join(''):empty('receipt','No requests yet','Request an upcoming meal to see the matching status here.')}</div></section>
  <section class="block">${section('Orders','Only confirmed demo purchases appear here.')}<div class="stack">${orders.length?orders.map(order=>orderCard(state,order)).join(''):empty('bag','No orders yet','Your orders and handover details will appear here.')}</div></section>`;
}

export function offerDialog(state,offer,request) {
  const meal=getMeal(offer.meal);
  const merchant=getMerchant(offer.merchantId);
  const alternative=quoteDiscovery(request).rows[0];
  return `<div class="dialog-meal">${mealImage(meal)}<div>${tag('Merchant approved','success')}<h3>${esc(meal.name)}</h3><p>${esc(merchant.name)} · ${esc(meal.contents)}</p><p>${esc(modeLabels[offer.mode])} · ${esc(windowLabel(offer.from,offer.to))}</p></div></div>
  ${row('Meal and packaging',money(offer.price.settlement))}
  ${row('Fulfilment',money(offer.price.logistics))}
  ${row('Other fees and taxes',money(offer.price.fees))}
  <div class="line total"><span>All-in total</span><strong>${price(offer.price.total)}</strong></div>
  ${callout('check','Fits your request',`Within your ${money(request.budget)} budget. Buy by ${clock(offer.closesAt)} IST while capacity remains.`,'success')}
  ${alternative?`<p class="soft-text offer-comparison">Sample catalogue benchmark: ${price(alternative.total)} from ${esc(alternative.shop)} · ${esc(modeLabels[alternative.mode])}. Prices may reflect different merchants or handover terms.</p>`:''}
  <div class="actions dialog-actions">${button('Continue to demo checkout','reserve',{id:offer.id,kind:'primary',glyph:'arrow',extra:`data-request="${esc(request.id)}"`,disabled:remaining(state,offer)===0&&activeReservation(state,request.student)?.offerId!==offer.id})}${button('Decline offer','decline',{id:offer.id,kind:'text'})}</div>`;
}
export function checkoutDialog(state,offer) {
  const hold=activeReservation(state,'student');
  return `${callout('shield','Simulated checkout','Use a test outcome below. Accepted orders are honoured even if the published target is missed.')}
  ${row('Item',getMeal(offer.meal).name)}
  ${row('Handover',modeLabels[offer.mode])}
  ${row('Hold expires',hold?`${clock(hold.expires)} IST`:'Expired')}
  <div class="line total"><span>Total</span><strong>${price(offer.price.total)}</strong></div>
  <div class="actions dialog-actions">${button('Confirm demo payment','pay',{kind:'primary',id:offer.id,glyph:'check'})}${button('Simulate payment failure','fail-pay',{id:offer.id})}</div>`;
}
export function profileDialog(state) {
  const profile=state.profile;
  return `<form id="profile-form" class="stack compact">
    ${field('Default campus',`<select name="cluster">${clusters.map(item=>option(item.id,item.name,profile.cluster)).join('')}</select>`)}
    ${field('Default budget (₹)',`<input type="number" name="budget" min="40" max="600" required value="${profile.budget}">`)}
    ${field('Default diet',`<select name="diet">${[['vegetarian','Vegetarian'],['chicken','Chicken'],['jain','Jain'],['any','No preference']].map(pair=>option(...pair,profile.diet)).join('')}</select>`)}
    ${button('Save preferences','',{type:'submit',kind:'primary',glyph:'check'})}
  </form>`;
}
