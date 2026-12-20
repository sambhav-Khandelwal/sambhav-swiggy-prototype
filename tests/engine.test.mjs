import test from 'node:test';
import assert from 'node:assert/strict';
import { defaults, scenarios } from '../data.js';
import { activeReservation, advanceTime, assignRider, availableOffers, changeOrder, createRequest, decline, feedback, forecast, getOpportunities, handoverCode, initialState, merchantEstimate, pay, publishOffer, quoteDiscovery, remaining, requestStatus, reserve, settleRefund, sold, ticket, withdraw } from '../engine.js';
import { createFoodDiscoveryAdapter, demoDiscovery } from '../discovery.js';

function thali(limit) {
  const state=initialState();
  const request=createRequest(state,defaults,'unmet');
  const offer=publishOffer(state,'R01:0',limit);
  return {state,request,offer};
}

test('existing supply is preferred and an outage remains unresolved',()=>{
  const state=initialState('existing');
  const request=scenarios.find(item=>item.id==='existing').form;
  const actual=quoteDiscovery(request);
  assert.equal(actual.status,'served');
  assert.equal(actual.rows[0].total,108);
  assert.throws(()=>createRequest(state,request,'unmet'),/existing supply/);
  state.settings.mcpOffline=true;
  assert.equal(demoDiscovery(request,state).status,'unavailable');
});
test('demand threshold results in a shared ₹105 merchant offer',()=>{
  const state=initialState();
  assert.equal(getOpportunities(state)[0].eligible.length,4);
  assert.throws(()=>publishOffer(state,'R01:0'),/more compatible/);
  const student=createRequest(state,defaults,'unmet');
  assert.equal(requestStatus(state,student),'Merchant review');
  const offer=publishOffer(state,'R01:0');
  assert.equal(offer.price.total,105);
  assert.equal(offer.price.platformContribution,4);
  assert.deepEqual([offer.from,offer.to],[1155,1170]);
  assert.equal(requestStatus(state,student),'Offer available');
  assert.throws(()=>createRequest(state,defaults,'unmet'),/already have a request/);
});
test('strict diets, ingredient restrictions and time windows remain intact',()=>{
  const state=initialState('jain');
  const jain=scenarios.find(item=>item.id==='jain').form;
  const request=createRequest(state,jain,'unmet');
  assert.equal(getOpportunities(state).find(item=>item.merchant.id==='R03').eligible.length,3);
  assert.throws(()=>publishOffer(state,'R03:0'),/confirmed minimum/);
  assert.equal(availableOffers(state,request).length,0);
  const outOfTime=initialState('time');
  createRequest(outOfTime,scenarios.find(item=>item.id==='time').form,'unmet');
  assert.equal(getOpportunities(outOfTime)[0].eligible.length,4);
  const restricted=initialState();
  const allergy=createRequest(restricted,{...defaults,restrictions:'Exclude peanuts'},'unmet');
  assert.equal(getOpportunities(restricted)[0].eligible.some(item=>item.id===allergy.id),false);
});
test('the final all-in price controls eligibility and clock closes unmet requests',()=>{
  const state=initialState('budget');
  const request=createRequest(state,{...defaults,budget:90},'unmet');
  assert.equal(getOpportunities(state)[0].eligible.length,4);
  advanceTime(state,150);
  assert.equal(requestStatus(state,request),'Decision window closed');
  assert.throws(()=>createRequest(state,defaults,'unmet'),/deadline has passed/);
});
test('publishing preserves the order if uptake falls short',()=>{
  const state=initialState('underfill');
  const [offer]=state.offers;
  assert.equal(sold(state,offer),4);
  assert.equal(state.orders.every(order=>order.status==='confirmed'),true);
  assert.equal(offer.target,5);
  assert.equal(state.now,offer.closesAt);
  assert.equal(merchantEstimate(offer,4),82);
});
test('one reservation consumes the last meal and a failed payment releases it',()=>{
  const {state,request,offer}=thali(1);
  const peer=state.requests[0];
  reserve(state,offer.id,request.id);
  assert.equal(remaining(state,offer),0);
  assert.throws(()=>reserve(state,offer.id,peer.id,peer.student),/no longer available/);
  assert.equal(pay(state,offer.id,'student',false),null);
  assert.equal(remaining(state,offer),1);
  reserve(state,offer.id,peer.id,peer.student);
  advanceTime(state,5);
  assert.equal(activeReservation(state,peer.student),undefined);
  reserve(state,offer.id,request.id);
  assert.ok(pay(state,offer.id,'student'));
  assert.throws(()=>pay(state,offer.id,'student'),/expired/);
  assert.equal(remaining(state,offer),0);
});
test('safe fulfilment transitions require assignment and valid handover code',()=>{
  const {state,request,offer}=thali();
  reserve(state,offer.id,request.id);
  const order=pay(state,offer.id,'student');
  changeOrder(state,order.id,'next');
  changeOrder(state,order.id,'next');
  assert.throws(()=>changeOrder(state,order.id,'next'),/Assign a delivery partner/);
  assignRider(state,order.id);
  changeOrder(state,order.id,'next');
  changeOrder(state,order.id,'delay');
  assert.equal(order.delay,15);
  changeOrder(state,order.id,'next');
  assert.throws(()=>changeOrder(state,order.id,'next','0000'),/correct demo handover code/);
  changeOrder(state,order.id,'next',handoverCode(order));
  assert.equal(order.status,'completed');
  feedback(state,order.id,4);
  assert.equal(state.feedback[0].score,4);
  ticket(state,order.id,'The package label was unclear.');
  assert.equal(state.cases[0].resolved,false);
});
test('cancellation, refunds and decline are independent state changes',()=>{
  const {state,request,offer}=thali();
  const peer=state.requests[0];
  reserve(state,offer.id,peer.id,peer.student);
  const order=pay(state,offer.id,peer.student);
  decline(state,offer.id);
  assert.equal(availableOffers(state,request).length,0);
  assert.equal(order.status,'confirmed');
  changeOrder(state,order.id,'cancel');
  assert.equal(order.refund,'initiated');
  settleRefund(state,order.id);
  assert.equal(order.refund,'refunded');
  withdraw(state,request.id);
  assert.equal(requestStatus(state,request),'Withdrawn');
});
test('standing approvals respect merchant pauses and existing order reservations',()=>{
  const state=initialState();
  state.settings.auto=true;
  state.settings.paused.push('R01');
  createRequest(state,defaults,'unmet');
  assert.equal(state.offers.length,0);
  state.settings.paused=[];
  advanceTime(state,0);
  assert.equal(state.offers.length,1);
});
test('financial projection accounts for lower contribution from migrated orders',()=>{
  const impacted=forecast({students:1000,requests:1,unmet:1,match:1,offer:1,conversion:1,completion:1,incremental:.6,aov:100,unit:20,regular:30,fixed:6000});
  assert.deepEqual(impacted,{completed:1000,added:600,migrated:400,gov:100000,contribution:2000,breakeven:750});
});
test('MCP adapter uses documented menu query and rejects failed tool responses',async()=>{
  let actual;
  const live=createFoodDiscoveryAdapter(async call=>{actual=call;return {structuredContent:{success:true,data:{items:[]}}};});
  const result=await live(defaults);
  assert.equal(actual.name,'search_menu');
  assert.equal(actual.arguments.vegFilter,1);
  assert.match(actual.arguments.query,/thali/i);
  assert.equal(result.status,'advisory');
  const failed=createFoodDiscoveryAdapter(async()=>({isError:true}));
  await assert.rejects(failed(defaults),/did not return usable/);
});
test('each built-in scenario loads from a fresh session',()=>{
  for (const scenario of scenarios) assert.equal(initialState(scenario.id).scenario,scenario.id);
});

test('pilot readout adjusts for comparison trends and can stop on a service guardrail',async()=>{
  const {pilotReadout}=await import('../engine.js');
  const sample={treatmentSize:100,controlSize:200,treatmentBefore:100,treatmentAfter:125,controlBefore:200,controlAfter:220,netContribution:350,onTime:93,cancellation:3};
  const result=pilotReadout(sample);
  assert.equal(result.lift,.15);
  assert.equal(result.contributionPerEligible,3.5);
  assert.equal(result.decision,'Consider a wider pilot');
  assert.equal(pilotReadout({...sample,cancellation:6}).decision,'Pause and investigate');
});
