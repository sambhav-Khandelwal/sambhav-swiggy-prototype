export const clusters = [
  { id: 'north', name: 'Cedar Campus', point: 'North Gate collection point' },
  { id: 'south', name: 'Elm Residence', point: 'Elm Gate collection point' },
];

export const meals = [
  { id: 'thali', name: 'Vegetarian thali', diet: 'vegetarian', occasion: 'Dinner', contents: '2 rotis, dal, 150 g rice and seasonal sabzi', image: 'thali' },
  { id: 'chicken', name: 'Chicken rice bowl', diet: 'chicken', occasion: 'Dinner', contents: '250 g rice and 100 g chicken', image: 'chicken' },
  { id: 'jain', name: 'Jain thali', diet: 'jain', occasion: 'Dinner', contents: '2 rotis, dal, rice and Jain sabzi · separate preparation', image: 'jain' },
  { id: 'roll', name: 'Paneer roll', diet: 'vegetarian', occasion: 'Snack', contents: 'One 180 g paneer roll with chutney', image: 'thali' },
];

export const defaults = {
  cluster: 'north', occasion: 'Dinner', meal: 'thali', diet: 'vegetarian',
  flexibility: 'exact', mode: 'pickup', budget: 110, from: 1155, to: 1170, deadline: 1050, day: 0,
  restrictions: '', backup: 'offline',
};

export const merchants = [
  { id: 'R01', name: 'Cedar Thali Kitchen', meal: 'thali', cluster: 'north', mode: 'pickup', window: [1155, 1170], lead: 90, target: 5, capacity: 20, tiers: [[5,85],[10,80],[15,76]], logistics: 12, fees: 8, pass: 2, handling: 4, payout: 10, cost: 59, setup: 22, honour: true },
  { id: 'R02', name: 'Campus Bowl Kitchen', meal: 'chicken', cluster: 'north', mode: 'delivery', window: [1160, 1180], lead: 90, target: 5, capacity: 15, tiers: [[5,97],[10,92],[15,89]], logistics: 14, fees: 7, pass: 2, handling: 4, payout: 12, cost: 72, setup: 24, honour: true },
  { id: 'R03', name: 'Satvik Kitchen', meal: 'jain', cluster: 'north', mode: 'pickup', window: [1140, 1160], lead: 180, target: 5, capacity: 12, tiers: [[5,125],[10,115]], logistics: 12, fees: 8, pass: 2, handling: 4, payout: 10, cost: 98, setup: 51, honour: false },
];

export const catalogue = [
  { id: 'CAT1', meal: 'thali', name: 'Vegetarian thali', shop: 'Neighbourhood Meals', cluster: 'north', total: 149, baseline: 149, mode: 'delivery', window: [1155,1180] },
  { id: 'CAT2', meal: 'chicken', name: 'Chicken rice bowl', shop: 'Corner Rice House', cluster: 'north', total: 179, baseline: 179, mode: 'delivery', window: [1160,1180] },
  { id: 'CAT3', meal: 'jain', name: 'Jain thali', shop: 'Satvik Kitchen', cluster: 'north', total: 165, baseline: 165, mode: 'pickup', window: [1140,1160] },
  { id: 'CAT4', meal: 'thali', name: 'Vegetarian thali', shop: 'Elm College Cafe', cluster: 'south', total: 108, baseline: 108, mode: 'pickup', window: [1155,1170] },
];

export const scenarios = [
  { id:'success', name:'Demand becomes an offer', description:'Join four compatible requests and publish an illustrative ₹105 thali.', form:{...defaults} },
  { id:'existing', name:'Existing meal fits', description:'An existing ₹108 meal meets a ₹110 budget.', form:{...defaults,cluster:'south'} },
  { id:'chicken', name:'Gate delivery', description:'Match a chicken bowl and simulate ₹118 gate delivery.', form:{...defaults,meal:'chicken',diet:'chicken',mode:'delivery',budget:125,from:1160,to:1180} },
  { id:'jain', name:'Strict dietary match', description:'Jain requirements stay intact when a merchant cannot commit.', form:{...defaults,meal:'jain',diet:'jain',budget:155,from:1140,to:1160,deadline:950} },
  { id:'underfill', name:'Published offer underfills', description:'Four accepted orders remain valid against a target of five.', form:{...defaults} },
  { id:'budget', name:'Budget cannot be met', description:'A ₹90 cap blocks the ₹105 offer.', form:{...defaults,budget:90} },
  { id:'time', name:'Conflicting time windows', description:'Compatible food requests need a common fulfilment window.', form:{...defaults,from:1185,to:1200} },
  { id:'capacity', name:'Last meal available', description:'Open the last available meal and exercise checkout reservations.', form:{...defaults} },
  { id:'payment', name:'Payment and delivery exceptions', description:'Fail a payment, retry, then log a fulfilment delay.', form:{...defaults} },
  { id:'offline', name:'MCP unavailable', description:'A failed discovery call cannot establish unmet demand.', form:{...defaults} },
];

export const workflow = ['confirmed', 'preparing', 'ready', 'inTransit', 'handover', 'completed'];
export const orderLabels = { confirmed:'Confirmed', preparing:'Preparing', ready:'Ready for dispatch', inTransit:'On the way', handover:'At handover', completed:'Completed', cancelled:'Cancelled' };
export const modeLabels = { pickup:'Collection', delivery:'Gate delivery', either:'Either option' };
export const research = [
  { label:'Recent abandoned app purchase', numerator:950, denominator:1247, detail:'At least one occasion in the previous seven days. Includes all workbook survey entries in the denominator.' },
  { label:'Planned at least one meal an hour ahead', numerator:1022, denominator:1247, detail:'Any recent prepared-meal occasion. This does not estimate the advance notice for abandoned meals.' },
  { label:'Selected the potential ₹120 offer', numerator:463, denominator:1247, detail:'Stated choice against other options in a hypothetical scenario.' },
  { label:'Abandoned meal known at least an hour ahead', numerator:365, denominator:950, detail:'Uses the most recent abandoned meal. The workbook places 31–60 minutes in a separate bucket.' },
];

export const money = value => new Intl.NumberFormat('en-IN', { style:'currency', currency:'INR', maximumFractionDigits:Number.isInteger(value)?0:2 }).format(value);
export const clock = minutes => {
  const hour = Math.floor(minutes / 60) % 24;
  return `${hour % 12 || 12}:${String(minutes % 60).padStart(2,'0')} ${hour >= 12 ? 'PM' : 'AM'}`;
};
export const inputTime = minutes => `${String(Math.floor(minutes / 60)).padStart(2,'0')}:${String(minutes % 60).padStart(2,'0')}`;
export const parseTime = time => {
  if (!/^\d{2}:\d{2}$/.test(time)) return NaN;
  const [h,m] = time.split(':').map(Number);
  return h < 24 && m < 60 ? h * 60 + m : NaN;
};
export const windowLabel = (from,to) => `${clock(from)}–${clock(to)}`;
