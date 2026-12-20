import { randomUUID } from 'node:crypto';

export const places = {
  alipurduar: { name: 'Alipurduar', lat: 26.49, lon: 89.53 },
  coochbehar: { name: 'Cooch Behar', lat: 26.32, lon: 89.45 },
  jalpaiguri: { name: 'Jalpaiguri', lat: 26.52, lon: 88.72 }
};

export const crops = ['Potato', 'Tomato', 'Mustard', 'Vegetable seedlings', 'Other'];
export const observations = ['Unusually cold air', 'Visible frost-like deposits', 'Heavy fog', 'No visible concern'];
export const items = [{ id: 'covers', label: 'Nursery covers', unit: 'covers' }, { id: 'sheets', label: 'Protective sheets', unit: 'sheets' }];

export class Problem extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

export function seed(now = Date.now()) {
  const stamp = minutes => new Date(now - minutes * 60000).toISOString();
  return {
    version: 0,
    inventory: { covers: 6, sheets: 8 },
    reports: [
      { id: 'demo-r1', place: 'alipurduar', crop: 'Vegetable seedlings', observation: 'Visible frost-like deposits', urgency: 'High', note: 'Observed on a demonstration nursery bed.', createdAt: stamp(18), demo: true },
      { id: 'demo-r2', place: 'alipurduar', crop: 'Potato', observation: 'Unusually cold air', urgency: 'Medium', note: 'Example field observation.', createdAt: stamp(68), demo: true },
      { id: 'demo-r3', place: 'coochbehar', crop: 'Tomato', observation: 'Heavy fog', urgency: 'Medium', note: 'Example village report.', createdAt: stamp(145), demo: true }
    ],
    requests: [
      { id: 'demo-1', place: 'alipurduar', crop: 'Vegetable seedlings', item: 'covers', quantity: 3, urgency: 'High', createdAt: stamp(22), status: 'Pending', demo: true },
      { id: 'demo-2', place: 'alipurduar', crop: 'Potato', item: 'covers', quantity: 2, urgency: 'High', createdAt: stamp(46), status: 'Pending', demo: true },
      { id: 'demo-3', place: 'coochbehar', crop: 'Tomato', item: 'covers', quantity: 3, urgency: 'Medium', createdAt: stamp(95), status: 'Pending', demo: true },
      { id: 'demo-4', place: 'jalpaiguri', crop: 'Mustard', item: 'sheets', quantity: 4, urgency: 'Medium', createdAt: stamp(120), status: 'Pending', demo: true }
    ],
    history: []
  };
}

const choose = (value, choices, label) => {
  if (!choices.includes(value)) throw new Problem(400, `Invalid ${label}.`);
  return value;
};
function basic(body) {
  return {
    place: choose(body.place, Object.keys(places), 'location'),
    crop: choose(body.crop, crops, 'crop'),
    urgency: choose(body.urgency, ['High', 'Medium', 'Low'], 'urgency')
  };
}
function log(state, message, now) {
  state.history.unshift({ id: randomUUID(), message, time: new Date(now).toISOString() });
  state.history = state.history.slice(0, 30);
}

export function change(original, action, body = {}, now = Date.now()) {
  const state = structuredClone(original);
  const date = new Date(now).toISOString();
  if (action === 'report') {
    if (state.reports.length >= 80) throw new Problem(409, 'Demo report limit reached.');
    const note = typeof body.note === 'string' ? body.note.trim() : '';
    if (note.length > 250) throw new Problem(400, 'Notes must be 250 characters or fewer.');
    state.reports.unshift({ ...basic(body), id: randomUUID(), observation: choose(body.observation, observations, 'observation'), note, createdAt: date, demo: false });
    log(state, 'A field observation was submitted.', now);
  } else if (action === 'request') {
    if (state.requests.length >= 80) throw new Problem(409, 'Demo request limit reached.');
    const quantity = Number(body.quantity);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 20) throw new Problem(400, 'Quantity must be between 1 and 20.');
    state.requests.push({ ...basic(body), id: randomUUID(), item: choose(body.item, items.map(x => x.id), 'resource'), quantity, createdAt: date, status: 'Pending', demo: false });
    log(state, `New request for ${quantity} ${items.find(x => x.id === body.item).unit}.`, now);
  } else if (action === 'allocate') {
    const request = state.requests.find(r => r.id === body.id);
    if (!request) throw new Problem(404, 'Request not found.');
    if (request.status === 'Allocated') throw new Problem(409, 'This request has already been allocated.');
    if (state.inventory[request.item] < request.quantity) throw new Problem(409, 'Not enough stock. Refresh and review the queue.');
    state.inventory[request.item] -= request.quantity;
    request.status = 'Allocated';
    request.allocatedAt = date;
    log(state, `${request.quantity} ${items.find(x => x.id === request.item).unit} allocated to ${request.crop}.`, now);
  } else if (action === 'reset') {
    // Keep the old version so a reset cannot bypass optimistic concurrency checks.
    Object.assign(state, seed(now), { version: original.version });
  } else throw new Problem(404, 'Unknown operation.');
  state.version = original.version + 1;
  return state;
}

export function prioritize(requests) {
  const weight = { High: 0, Medium: 1, Low: 2 };
  return [...requests].sort((a,b) => Number(a.status === 'Allocated') - Number(b.status === 'Allocated') || weight[a.urgency] - weight[b.urgency] || a.createdAt.localeCompare(b.createdAt));
}

export function watchLevel(value) {
  // Illustrative UI bands only, not crop-specific agronomic thresholds.
  return value <= 5 ? 'Elevated' : value <= 10 ? 'Watch' : 'Routine';
}

export function summarizeWeather(weather, reports, now = Date.now()) {
  const submitted = reports.filter(r => !r.demo);
  const recent = submitted.filter(r => now - Date.parse(r.createdAt) <= 2 * 3600000 && now >= Date.parse(r.createdAt));
  const mixed = recent.some(r => r.observation === 'No visible concern') && recent.some(r => ['Unusually cold air', 'Visible frost-like deposits'].includes(r.observation));
  const current = weather.points.filter(p => Number.isFinite(p.temperature));
  const min = Math.min(...current.map(p => p.temperature));
  return {
    minimum: Number.isFinite(min) ? min : null,
    risk: Number.isFinite(min) ? watchLevel(min) : 'Unknown',
    confidence: weather.source !== 'live' ? 'Scenario only' : recent.length ? 'Forecast + unverified observations' : 'Forecast only',
    recentReports: recent.length,
    staleReports: submitted.length - recent.length,
    mixedObservations: mixed
  };
}
