import { catalogue, clusters, defaults, meals, merchants, scenarios, workflow } from './data.js';

const minute = (day, time) => day * 1440 + time;
const overlap = (a,b,c,d) => Math.max(a,c) <= Math.min(b,d);
const sortByPrice = (a,b) => a.total - b.total;
function requireRule(ok, message) { if (!ok) throw new Error(message); }
export const getMeal = id => meals.find(meal => meal.id === id);
export const getCluster = id => clusters.find(cluster => cluster.id === id);
export const getMerchant = id => merchants.find(merchant => merchant.id === id);
export const priceFor = (merchant, settlement) => ({
  settlement, logistics:merchant.logistics, fees:merchant.fees,
  total:settlement + merchant.logistics + merchant.fees,
  platformContribution:merchant.logistics + merchant.fees - merchant.pass - merchant.handling - merchant.payout,
});

function matchesMeal(request, meal) {
  if (request.occasion !== meal.occasion || request.restrictions) return false;
  if (request.diet === 'jain' && meal.diet !== 'jain') return false;
  if (request.diet === 'vegetarian' && !['vegetarian','jain'].includes(meal.diet)) return false;
  if (request.diet === 'chicken' && meal.diet !== 'chicken') return false;
  return request.flexibility === 'similar' || request.meal === meal.id;
}
const matchesMode = (request, mode) => request.mode === 'either' || request.mode === mode;
export const requestOpen = (request, state) => !request.withdrawn && !state.orders.some(order => order.requestId === request.id && order.status !== 'cancelled') && state.now < minute(request.day,request.deadline);
export function matchesOffer(request, offer) {
  return offer.day === request.day && request.cluster === offer.cluster && request.budget >= offer.price.total &&
    matchesMeal(request,getMeal(offer.meal)) && matchesMode(request,offer.mode) &&
    request.from <= offer.from && request.to >= offer.to &&
    offer.publishedAt < minute(request.day,request.deadline);
}

export function quoteDiscovery(request, unavailable = false) {
  if (unavailable) return { status:'unavailable', rows:[], source:'Unavailable', reason:'The menu service is unavailable. Retry to establish what the sample catalogue can serve.' };
  const rows = catalogue.filter(item => item.cluster === request.cluster && matchesMeal(request,getMeal(item.meal))).map(item => {
    const reasons = [];
    if (item.total > request.budget) reasons.push('Above budget');
    if (!matchesMode(request,item.mode)) reasons.push('Different fulfilment method');
    if (!overlap(request.from,request.to,...item.window)) reasons.push('Outside meal window');
    return { ...item, eligible:reasons.length===0, reasons };
  }).sort(sortByPrice);
  return { status:rows.some(item => item.eligible) ? 'served' : 'unmet', rows, source:'Demo catalogue', reason:request.restrictions ? 'The sample catalogue cannot verify written ingredient restrictions.' : '' };
}

export function initialState(scenarioId = 'success') {
  const scenario = scenarios.find(item => item.id === scenarioId) ?? scenarios[0];
  const state = { version:1, scenario:scenario.id, now:900, requests:[], offers:[], orders:[], reservations:[], cases:[], searches:[], events:[], feedback:[], settings:{ auto:false, riskLimit:25, mcpOffline:scenario.id==='offline', paused:[] }, profile:{ cluster:'north', budget:110, diet:'vegetarian', notify:true }, next:1 };
  let form = {...defaults};
  if (scenario.id === 'chicken') form = {...scenario.form};
  if (scenario.id === 'jain') form = {...scenario.form};
  const count = scenario.id === 'jain' ? 2 : 4;
  for (let index=0; index<count; index++) {
    const seed = {...form, budget:form.budget + index*3, id:`SEED-${index+1}`, student:`peer-${index+1}`, created:840, discovery:'unmet'};
    state.requests.push(seed);
  }
  if (['underfill','capacity','payment'].includes(scenario.id)) {
    const request = createRequest(state,scenario.form,'unmet','student');
    const id = getOpportunities(state).find(item => item.merchant.id==='R01' && item.ready).key;
    const offer = publishOffer(state,id,scenario.id==='capacity'?1:undefined);
    if (scenario.id==='underfill') {
      for (const seed of state.requests.slice(0,4)) {
        reserve(state,offer.id,seed.id,seed.student);
        pay(state,offer.id,seed.student,true);
      }
      advanceTime(state,offer.closesAt - state.now);
    }
    if (scenario.id==='payment') state.events.push({name:'Demo setup',when:state.now,note:`Checkout ready for ${request.id}.` });
  }
  return state;
}
const nextId = (state, prefix) => `${prefix}-${String(state.next++).padStart(3,'0')}`;
export const log = (state,name,note) => state.events.unshift({name,note,when:state.now});

export function validateRequest(state, form) {
  requireRule(getCluster(form.cluster) && getMeal(form.meal)?.occasion === form.occasion,'Choose a valid campus, meal and occasion.');
  requireRule(['vegetarian','chicken','jain','any'].includes(form.diet) && ['exact','similar'].includes(form.flexibility),'Choose valid food preferences.');
  requireRule(matchesMeal({...form,restrictions:''},getMeal(form.meal)) || form.flexibility==='similar','Choose a meal that matches your dietary preference.');
  requireRule(['pickup','delivery','either'].includes(form.mode), 'Choose a fulfilment method.');
  requireRule(Number.isInteger(form.budget) && form.budget >= 40 && form.budget <= 600,'Enter a whole-rupee budget from ₹40 to ₹600.');
  requireRule([0,1].includes(form.day) && [form.from,form.to,form.deadline].every(value=>Number.isInteger(value) && value>=0 && value<1440),'Enter valid times for today or tomorrow.');
  requireRule(form.from < form.to && form.deadline < form.from,'The decision deadline must come before the meal window.');
  requireRule(minute(form.day,form.deadline)>state.now,'Your decision deadline has passed.');
  requireRule(minute(form.day,form.from) >= state.now+45,'Choose a meal at least 45 minutes ahead.');
}

export function createRequest(state, form, discovery, student='student', editId=null) {
  validateRequest(state,form);
  requireRule(discovery==='unmet' && quoteDiscovery(form,state.settings.mcpOffline).status==='unmet','Check for existing supply before requesting a new offer.');
  if (editId) {
    const previous = state.requests.find(request=>request.id===editId && request.student===student);
    requireRule(previous && requestOpen(previous,state) && !availableOffers(state,previous).length && !activeReservation(state,student), 'This request can no longer be edited.');
    previous.withdrawn = true;
  }
  requireRule(!state.requests.some(request=>requestOpen(request,state) && request.student===student && request.day===form.day &&
    request.cluster===form.cluster && request.occasion===form.occasion),'You already have a request for this meal occasion. Edit or withdraw it first.');
  const request = { ...form, id:nextId(state,'DD'), student, created:state.now, discovery:'unmet' };
  state.requests.push(request);
  log(state,'Meal request submitted',request.id);
  if (state.settings.auto) {
    for (const item of getOpportunities(state).filter(item=>item.ready)) publishOffer(state,item.key);
  }
  return request;
}

function candidateFor(state, merchant, day) {
  const [earliest, latest] = merchant.window;
  const meal = getMeal(merchant.meal);
  const baseline = state.requests.filter(request=>requestOpen(request,state) && request.cluster===merchant.cluster && request.day===day &&
    matchesMode(request,merchant.mode) && matchesMeal(request,meal) && overlap(request.from,request.to,earliest,latest));
  // Test a bounded interval around each eligible start time, since matching pairwise can overstate demand.
  const duration = 5;
  const starts = [...new Set([earliest, ...baseline.map(request=>Math.max(earliest,request.from))])];
  const all = [];
  for (const from of starts) {
    if (from+duration>latest) continue;
    const overlapping = baseline.filter(request=>request.from<=from && request.to>=from+duration);
    for (const [target,settlement] of merchant.tiers) {
      const price = priceFor(merchant,settlement);
      const eligible = overlapping.filter(request=>request.budget>=price.total);
      const to = Math.min(latest,...eligible.map(request=>request.to));
      const closesAt = minute(day,from)-merchant.lead;
      const unit = settlement-merchant.cost;
      const worstLoss = Math.max(0,-(Math.min(unit,unit*merchant.capacity)-merchant.setup));
      const reasons = [];
      if (eligible.length<target) reasons.push(`${target-eligible.length} more compatible requests needed`);
      if (!merchant.honour) reasons.push('Merchant requires a confirmed minimum before honouring orders');
      if (state.settings.paused.includes(merchant.id)) reasons.push('Merchant is paused for new offers');
      if (closesAt<=state.now+10) reasons.push('Insufficient checkout and preparation time');
      if (worstLoss>state.settings.riskLimit || unit*target<merchant.setup) reasons.push('Merchant underfill exposure exceeds pilot rules');
      if (price.platformContribution<0) reasons.push('Estimated platform contribution is below zero');
      if (state.offers.some(offer=>offer.merchantId===merchant.id && offer.day===day && !offer.paused && offer.closesAt>state.now)) reasons.push('A published offer already covers this window');
      if (state.offers.some(offer=>offer.merchantId===merchant.id && offer.day===day && (sold(state,offer)+reserved(state,offer)>0))) reasons.push('This outlet already has accepted orders or checkout holds in the slot');
      all.push({key:`${merchant.id}:${day}`, merchant, day, target, price, from, to, closesAt, eligible, reasons, worstLoss, ready:!reasons.length});
    }
  }
  return all.sort((a,b)=>Number(b.ready)-Number(a.ready) ||
    (a.ready ? a.price.total-b.price.total : (a.target-a.eligible.length)-(b.target-b.eligible.length)) ||
    b.eligible.length-a.eligible.length || a.from-b.from)[0];
}
export function getOpportunities(state) {
  return merchants.flatMap(merchant=>[0,1].map(day=>candidateFor(state,merchant,day)).filter(item=>item && (item.eligible.length || item.day===0)));
}
export function publishOffer(state,key,limit) {
  const item = getOpportunities(state).find(option=>option.key===key);
  requireRule(item?.ready, item?.reasons.join('. ') || 'This opportunity is unavailable.');
  const capacity = limit ?? Math.min(item.merchant.capacity,item.eligible.length);
  requireRule(Number.isInteger(capacity) && capacity>=1 && capacity<=item.merchant.capacity,'Choose a valid capacity.');
  const offer = { id:nextId(state,'OF'), merchantId:item.merchant.id, meal:item.merchant.meal, day:item.day, cluster:item.merchant.cluster, mode:item.merchant.mode,
    target:item.target, capacity, from:item.from, to:item.to, price:item.price, closesAt:item.closesAt, publishedAt:state.now, paused:false };
  state.offers.push(offer);
  log(state,'Merchant published offer',`${offer.id} · ${item.merchant.name}`);
  return offer;
}
export function activeReservation(state, student) {
  return state.reservations.find(reservation=>reservation.student===student && reservation.expires>state.now);
}
export const sold = (state,offer) => state.orders.filter(order=>order.offerId===offer.id && order.status!=='cancelled').length;
export const reserved = (state,offer) => state.reservations.filter(reservation=>reservation.offerId===offer.id && reservation.expires>state.now).length;
export const remaining = (state,offer) => Math.max(0,offer.capacity-sold(state,offer)-reserved(state,offer));
export function availableOffers(state,request) {
  if (!request || request.withdrawn || state.orders.some(order=>order.requestId===request.id && order.status!=='cancelled')) return [];
  return state.offers.filter(offer=>!request.declined?.includes(offer.id) && !offer.paused && !state.settings.paused.includes(offer.merchantId) && state.now<offer.closesAt && matchesOffer(request,offer)).sort((a,b)=>sortByPrice(a.price,b.price));
}
export function requestStatus(state,request) {
  if (request.withdrawn) return 'Withdrawn';
  if (state.orders.some(order=>order.requestId===request.id && order.status!=='cancelled')) return 'Ordered';
  if (availableOffers(state,request).some(offer=>remaining(state,offer)>0 || activeReservation(state,request.student)?.offerId===offer.id)) return 'Offer available';
  if (!requestOpen(request,state)) return 'Decision window closed';
  if (getOpportunities(state).some(item=>item.eligible.some(member=>member.id===request.id) && item.ready)) return 'Merchant review';
  return 'Matching';
}
export function withdraw(state,id) {
  const request = state.requests.find(item=>item.id===id && item.student==='student');
  requireRule(request && !request.withdrawn && !state.orders.some(order=>order.requestId===id && order.status!=='cancelled'),'This request cannot be withdrawn.');
  request.withdrawn = true;
  state.reservations = state.reservations.filter(item=>item.requestId!==id);
  log(state,'Request withdrawn',id);
}
export function decline(state,offerId,student='student') {
  const offer=state.offers.find(item=>item.id===offerId);
  const request=state.requests.find(item=>item.student===student && availableOffers(state,item).includes(offer));
  requireRule(request,'This offer is no longer available.');
  request.declined=[...(request.declined??[]),offerId];
  if (activeReservation(state,student)?.offerId===offerId) release(state,student);
  log(state,'Student declined offer',offerId);
}
export function reserve(state, offerId, requestId, student='student') {
  const existing = activeReservation(state,student);
  if (existing?.offerId===offerId && existing.requestId===requestId) return existing;
  requireRule(!existing,'Release your existing checkout hold before starting another.');
  const offer = state.offers.find(item=>item.id===offerId);
  const request = state.requests.find(item=>item.id===requestId && item.student===student);
  requireRule(offer && availableOffers(state,request).includes(offer) && remaining(state,offer)>0,'This offer is no longer available for this request.');
  const reservation={offerId,requestId,student,expires:Math.min(offer.closesAt,state.now+5)};
  state.reservations.push(reservation);
  log(state,'Checkout capacity held',offer.id);
  return reservation;
}
export function release(state, student='student') {
  state.reservations = state.reservations.filter(item=>item.student!==student);
}
export function pay(state,offerId,student='student',success=true) {
  const reservation = activeReservation(state,student);
  requireRule(reservation?.offerId===offerId,'Your checkout hold has expired. Reopen the offer to try again.');
  const offer = state.offers.find(item=>item.id===offerId);
  const request = state.requests.find(item=>item.id===reservation.requestId);
  requireRule(availableOffers(state,request).includes(offer),'This offer can no longer accept payments.');
  release(state,student);
  if (!success) {
    log(state,'Simulated payment failed',offerId);
    return null;
  }
  const order = { id:nextId(state,'ORD'), offerId, requestId:request.id, student, status:'confirmed', at:state.now, history:[{status:'confirmed',at:state.now}],
    value:offer.price.total, backup:request.backup, delay:0, refund:'none' };
  state.orders.push(order);
  log(state,'Order confirmed',order.id);
  return order;
}
export function recordExisting(state, id, form) {
  const search=quoteDiscovery(form,state.settings.mcpOffline);
  requireRule(search.rows.some(item=>item.id===id && item.eligible),'This option is unavailable.');
  log(state,'Existing catalogue path selected',id+' · handoff preview');
  state.existingSelected=(state.existingSelected??0)+1;
}
export function advanceTime(state,amount) {
  requireRule(Number.isInteger(amount) && amount>=0,'Choose a valid time increment.');
  state.now += amount;
  state.reservations = state.reservations.filter(item=>item.expires>state.now);
  if (state.settings.auto) {
    for (const item of getOpportunities(state).filter(item=>item.ready)) publishOffer(state,item.key);
  }
}
export function changeOrder(state,id,action,code='') {
  const order=state.orders.find(item=>item.id===id);
  requireRule(order && workflow.includes(order.status) && order.status!=='completed','This order can no longer be updated.');
  const index=workflow.indexOf(order.status);
  if (action==='delay') {
    order.delay+=15; order.history.push({status:'delay',at:state.now}); log(state,'Student notified of delay',id);
  } else if (action==='cancel') {
    order.status='cancelled'; order.refund='initiated'; order.history.push({status:order.status,at:state.now}); log(state,'Order cancelled · refund initiated',id);
  } else if (action==='next') {
    requireRule(workflow[index+1]!=='inTransit' || order.rider,'Assign a delivery partner before dispatch.');
    requireRule(index!==workflow.length-2 || code===handoverCode(order),'Enter the correct demo handover code.');
    order.status=workflow[index+1]; order.history.push({status:order.status,at:state.now}); log(state,'Fulfilment updated',`${id} · ${order.status}`);
  }
}
export const handoverCode = order => String(4800 + Number(order.id.split('-').at(-1)));
export function settleRefund(state,id) {
  const order=state.orders.find(item=>item.id===id && item.refund==='initiated');
  requireRule(order,'There is no pending refund for this order.');
  order.refund='refunded';
  log(state,'Simulated refund completed',id);
}
export function ticket(state,orderId,reason) {
  const order=state.orders.find(item=>item.id===orderId && item.student==='student');
  requireRule(order && reason.trim().length>=3 && reason.length<=250,'Enter a brief issue description.');
  state.cases.push({id:nextId(state,'SUP'),orderId,reason:reason.trim(),resolved:false});
  log(state,'Support ticket opened',orderId);
}
export function feedback(state,orderId,score) {
  requireRule(state.orders.some(order=>order.id===orderId && order.student==='student' && order.status==='completed') && [1,2,3,4,5].includes(score),'Choose a valid rating.');
  state.feedback=state.feedback.filter(item=>item.orderId!==orderId);
  state.feedback.push({orderId,score});
}
export function assignRider(state,id) {
  const order=state.orders.find(item=>item.id===id && workflow.includes(item.status) && item.status!=='completed');
  requireRule(order,'This order is unavailable for dispatch.');
  order.rider='Demo partner DP-01';
  log(state,'Delivery partner assigned',id);
}
export function merchantEstimate(offer,qty) {
  const merchant=getMerchant(offer.merchantId);
  return qty ? qty*(offer.price.settlement-merchant.cost)-merchant.setup : 0;
}

export function forecast({students,requests,unmet,match,offer,conversion,completion,incremental,aov,unit,regular,fixed}) {
  const completed=students*requests*unmet*match*offer*conversion*completion;
  const added=completed*incremental;
  const migrated=completed-added;
  const perOrder=unit-(1-incremental)*regular;
  return { completed,added,migrated,gov:completed*aov,contribution:added*unit+migrated*(unit-regular)-fixed, breakeven:perOrder>0?Math.ceil(fixed/perOrder):null };
}

export function pilotReadout(values) {
  const treatmentDelta=(values.treatmentAfter-values.treatmentBefore)/values.treatmentSize;
  const controlDelta=(values.controlAfter-values.controlBefore)/values.controlSize;
  const lift=treatmentDelta-controlDelta;
  const contributionPerEligible=values.netContribution/values.treatmentSize;
  const decision=values.onTime<90||values.cancellation>5 ? 'Pause and investigate' :
    lift<=0 ? 'Reassess demand' : contributionPerEligible<=0 ? 'Improve commercial terms' : 'Consider a wider pilot';
  return {lift,contributionPerEligible,decision};
}
