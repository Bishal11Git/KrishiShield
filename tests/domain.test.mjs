import test from 'node:test';
import assert from 'node:assert/strict';
import { seed, change, prioritize, summarizeWeather } from '../app/lib/domain.mjs';
import { scenarioWeather, getWeather } from '../app/lib/weather.mjs';
import { localStore } from '../app/lib/store.mjs';
import { makeRouter } from '../app/router.mjs';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

test('allocation changes stock and status together; duplicate and over-allocation fail',()=>{
  let state=seed();
  state=change(state,'allocate',{id:'demo-1'});
  assert.equal(state.inventory.covers,3);
  assert.equal(state.requests.find(r=>r.id==='demo-1').status,'Allocated');
  assert.equal(state.version,1);
  assert.throws(()=>change(state,'allocate',{id:'demo-1'}),{status:409});
  state=change(state,'allocate',{id:'demo-2'});
  assert.equal(state.inventory.covers,1);
  assert.throws(()=>change(state,'allocate',{id:'demo-3'}),{status:409});
  assert.equal(state.inventory.covers,1);
});

test('input validation and stored observations',()=>{
  const expected={place:'alipurduar',crop:'Potato',urgency:'High',item:'covers',quantity:2};
  assert.throws(()=>change(seed(),'request',{...expected,quantity:-1}),{status:400});
  assert.throws(()=>change(seed(),'request',{...expected,place:'unknown'}),{status:400});
  const state=change(seed(),'report',{...expected,observation:'Heavy fog',note:'Test observation'});
  assert.equal(state.reports[0].demo,false);
  assert.equal(state.reports[0].note,'Test observation');
  assert.equal(state.history.length,1);
});

test('queue puts highest urgency and oldest requests first',()=>{
  const list=prioritize(seed().requests);
  assert.equal(list[0].id,'demo-2');
  assert.equal(list[1].id,'demo-1');
  assert.equal(list[2].urgency,'Medium');
});

test('scenario labeled and no sample observations treated as live',()=>{
  const now=new Date();
  const weather=scenarioWeather('alipurduar',now);
  const result=summarizeWeather(weather,seed(now.getTime()).reports,now.getTime());
  assert.equal(weather.source,'scenario');
  assert.equal(result.risk,'Elevated');
  assert.equal(result.recentReports,0);
  assert.equal(result.confidence,'Scenario only');
});

test('older and mixed reports are identified without claiming verification',()=>{
  const now=Date.now();
  const weather={...scenarioWeather('alipurduar',new Date(now)),source:'live'};
  const reports=[{demo:false,observation:'Visible frost-like deposits',createdAt:new Date(now-500).toISOString()},{demo:false,observation:'No visible concern',createdAt:new Date(now-1000).toISOString()},{demo:false,observation:'Heavy fog',createdAt:new Date(now-4*3600000).toISOString()}];
  const result=summarizeWeather(weather,reports,now);
  assert.equal(result.recentReports,2);assert.equal(result.staleReports,1);assert.equal(result.mixedObservations,true);assert.match(result.confidence,/unverified/);
});

test('unavailable weather provider falls back to a labeled sample',async()=>{
  const result=await getWeather('alipurduar','live',[],async()=>{throw new Error('offline');});
  assert.equal(result.source,'scenario');assert.match(result.reason,/unavailable/);
});

test('live forecast parsing labels real provider payload and uses hourly minimum',async()=>{
  const times=Array.from({length:24},(_,i)=>`2026-12-20T${String(i).padStart(2,'0')}:00`);
  const result=await getWeather('jalpaiguri','live',[],async()=>({ok:true,json:async()=>({current:{time:times[0],temperature_2m:9,relative_humidity_2m:85},hourly:{time:times,temperature_2m:times.map((_,i)=>i===0?4:10),relative_humidity_2m:times.map(()=>85)}})}));
  assert.equal(result.source,'live');assert.equal(result.minimum,4);assert.equal(result.currentTemperature,9);assert.equal(result.points.length,24);
});

test('persistent local router rejects conflicting allocations and isolates workspaces',async()=>{
  const dir=mkdtempSync(join(tmpdir(),'krishi-test-'));
  try{
    const store=localStore(dir),route=makeRouter(store);
    const headers={'x-workspace-id':'test_workspace_12345'};
    const post=(id)=>route({method:'POST',path:'/api/allocate',headers,body:JSON.stringify({id})});
    const results=await Promise.all([post('demo-1'),post('demo-1')]);
    assert.deepEqual(results.map(r=>r.statusCode).sort(),[200,409]);
    const state=await store.get(headers['x-workspace-id']);
    assert.equal(state.inventory.covers,3);
    assert.equal((await localStore(dir).get(headers['x-workspace-id'])).inventory.covers,3);
    assert.equal((await store.get('different_workspace_12345')).inventory.covers,6);
    assert.equal((await route({method:'GET',path:'/api/state',headers:{'x-workspace-id':'../unsafe'}})).statusCode,400);
    assert.equal((await route({method:'GET',path:'/',headers:{}})).statusCode,200);
    assert.equal((await route({method:'GET',path:'/api/health',headers:{}})).statusCode,200);
    const reset=await route({method:'POST',path:'/api/reset',headers,body:'{}'});
    assert.equal(JSON.parse(reset.body).inventory.covers,6);
    assert.equal(JSON.parse(reset.body).version,2);
  }finally{rmSync(dir,{recursive:true,force:true});}
});

test('DynamoDB adapter retries a conditional conflict across separate instances',async()=>{
  const {dynamoStore}=await import('../app/lib/store.mjs');
  class GetItemCommand { constructor(input){this.input=input;} }
  class PutItemCommand { constructor(input){this.input=input;} }
  const database=new Map();
  const client={async send(command){
    const p=command.input;
    if(command instanceof GetItemCommand){const item=database.get(p.Key.WorkspaceId.S);return item?{Item:structuredClone(item)}:{};}
    const id=p.Item.WorkspaceId.S;
    const old=database.get(id);
    const matches=p.ConditionExpression==='attribute_not_exists(WorkspaceId)'?!old:old?.Version.N===p.ExpressionAttributeValues[':expected'].N;
    if(!matches){const conflict=new Error('condition');conflict.name='ConditionalCheckFailedException';throw conflict;}
    database.set(id,structuredClone(p.Item));return {};
  }};
  const sdk={GetItemCommand,PutItemCommand};
  const first=await dynamoStore('test',sdk,client),second=await dynamoStore('test',sdk,client);
  const id='shared-workspace-12345';
  await first.get(id);
  const results=await Promise.allSettled([first.mutate(id,'allocate',{id:'demo-1'}),second.mutate(id,'allocate',{id:'demo-1'})]);
  assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
  assert.equal(results.filter(r=>r.status==='rejected')[0].reason.status,409);
  const saved=await second.get(id);
  assert.equal(saved.inventory.covers,3);assert.equal(saved.version,1);
});
