import assert from 'node:assert/strict';
import {calls} from '../game/engine.mjs';
// Exercise the packaged Worker with four independent clients and an isolated D1.
import {Miniflare} from 'miniflare';
import {readFileSync,readdirSync} from 'node:fs';
import path from 'node:path';
const root=path.resolve('dist/server');
const modules=readdirSync(root,{recursive:true}).filter(n=>n.endsWith('.js')).sort((a,b)=>a==='index.js'?-1:b==='index.js'?1:0).map(n=>({type:'ESModule',path:path.join(root,n),contents:readFileSync(path.join(root,n))}));
const runtime=new Miniflare({modules,modulesRoot:root,d1Databases:['DB'],compatibilityDate:'2026-05-15',compatibilityFlags:['nodejs_compat']});
try {
const db=await runtime.getD1Database('DB');
await db.prepare(readFileSync('drizzle/0000_tiresome_skrulls.sql','utf8')).run();

let base='https://club.test/api/rooms';
async function request(path,token,body){
 const r=await runtime.dispatchFetch(base+path,{method:body?'POST':'GET',headers:{...(token?{Authorization:'Bearer '+token}:{}),'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});
 return {status:r.status,data:r.status===204?null:await r.json()};
}
const host=await request('',null,{name:'South tester',options:{defenceOnSuccess:false}});assert.equal(host.status,201,JSON.stringify(host.data.error));
const path='/'+host.data.code;
const joins=await Promise.all(['West tester','North tester','East tester'].map(name=>request(path+'/join',null,{name})));
const sessions=[host,...joins].map(r=>r.data).sort((a,b)=>a.seat-b.seat);
assert.deepEqual(sessions.map(s=>s.seat),[0,1,2,3]);
assert.equal((await request(path+'/join',null,{name:'Fifth'})).status,409);
assert.equal((await request(path,null)).status,403);
const snapshots=await Promise.all(sessions.map(s=>request(path,s.token)));
assert.equal(new Set(snapshots.flatMap(x=>x.data.game.hand)).size,40);
for(const {data} of snapshots){assert.equal(data.game.hand.length,10);for(const k of ['hands','kitty','initial'])assert(!(k in data.game))}
let state=snapshots[0].data;
const read=async p=>(await request(path,sessions[p].token)).data;
const move=(p,action,v=state.version)=>request(path+'/action',sessions[p].token,{version:v,action});
assert.equal((await move((state.game.turn+1)%4,{type:'pass'})).status,400);
const first=await Promise.all([1,2].map(()=>move(state.game.turn,{type:'bid',bid:'6H'})));
assert.deepEqual(first.map(x=>x.status).sort(),[200,409]);state=first.find(x=>x.status===200).data;
for(let i=0;i<3;i++){const r=await move(state.game.turn,{type:'pass'});assert.equal(r.status,200);state=r.data}
let own=await read(state.game.turn);
assert.equal(own.game.hand.length,13);assert.equal(own.game.phase,'kitty');
state=(await move(own.seat,{type:'discard',cards:own.game.hand.slice(0,3)})).data;
for(let i=0;i<40;i++){
 own=await read(state.game.turn);
 assert.equal(own.version,state.version);
 if(!i){const bad=await move(own.seat,{type:'play',card:'unknown'});assert.equal(bad.status,400)}
 const r=await move(own.seat,{type:'play',card:own.game.legal[0]});assert.equal(r.status,200);state=r.data;
}
assert.equal(state.game.phase,'round');assert.equal(state.game.tricks.reduce((a,b)=>a+b),10);
const reconnect=await read(0);assert.equal(reconnect.seat,0);assert.deepEqual(reconnect.game.scores,state.game.scores);
assert.equal((await request(path+'?v='+state.version,sessions[0].token)).status,204);
state=(await move(0,{type:'next'})).data;assert.equal(state.game.round,2);
// Seed the end of this match, then exercise simultaneous rematch requests over HTTP.
const row=await db.prepare('SELECT data FROM rooms WHERE code=?').bind(host.data.code).first();
const room=JSON.parse(row.data);
room.game.phase='over';room.game.winner=0;
await db.prepare('UPDATE rooms SET data=? WHERE code=?').bind(JSON.stringify(room),host.data.code).run();
const rematch={type:'rematch',dealId:room.game.dealId};
assert.equal((await move(0,rematch)).data.votes.length,1);
assert.equal((await move(0,rematch)).data.votes.length,1);
const votes=await Promise.all([1,2,3].map(p=>move(p,rematch)));
assert(votes.every(r=>r.status===200));
for(let p=0;p<4;p++){
 const fresh=await read(p);
 assert.equal(fresh.seat,p);assert.equal(fresh.game.phase,'bid');assert.equal(fresh.game.round,1);
 assert.equal(fresh.game.options.defenceOnSuccess,false);assert.deepEqual(fresh.game.scores,[0,0]);
 assert.deepEqual(fresh.votes,[]);assert.notEqual(fresh.game.dealId,rematch.dealId);
}
assert.equal((await move(0,rematch)).status,409);
console.log('Four independent HTTP sessions completed bidding, kitty, 40 plays, scoring, reconnect and next deal against the local D1-backed Worker. Concurrent joins and duplicate actions passed.');

for(const count of [2,3]){
 const {data:host}=await request('',null,{name:'Mixed table host'});
 const path='/'+host.code;
 const humans=[host];
 const move=(seat,version,action)=>request(path+'/action',humans[seat].token,{version,action});
 assert.equal((await move(0,host.version,{type:'start'})).status,400);
 let state=host;
 for(let i=1;i<count;i++){
   state=(await request(path+'/join',null,{name:'Guest '+i})).data;
   humans.push(state);
 }
 assert.equal((await move(1,state.version,{type:'start'})).status,400);
 assert.equal((await move(0,host.version,{type:'start'})).status,409);
 state=(await move(0,state.version,{type:'start'})).data;
 assert.equal(state.humanCount,count);
 assert.deepEqual(state.names.slice(count),count===2?['CPU North','CPU East']:['CPU East']);
 assert.equal((await request(path+'/join',null,{name:'Late guest'})).status,409);

 let cpuPlay=0;
 for(let step=0;step<100&&state.game.phase!=='round'&&state.game.phase!=='over';step++){
   const {turn,phase}=state.game;
   if(turn>=count){
     // Make the scheduled move due immediately to exercise the real poll path without waiting.
     await db.prepare("UPDATE rooms SET data=json_set(data,'$.cpuDue',0) WHERE code=?").bind(host.code).run();
     const polls=await Promise.all(humans.map(h=>request(path+'?v='+state.version,h.token)));
     const updates=polls.filter(r=>r.status===200);
     assert.equal(updates.length,count);
     for(const {data} of updates){
       assert.equal(data.version,state.version+1);
       assert(!('hands' in data.game));
     }
     state=updates[0].data;
     if(phase==='play')cpuPlay++;
   }else{
     const {data:own}=await request(path,humans[turn].token);
     const {game}=own;
     const action=phase==='bid'?(game.auction.length?{type:'pass'}:{type:'bid',bid:'6S'})
       :phase==='kitty'?{type:'discard',cards:game.hand.slice(0,3)}
       :{type:'play',card:game.legal[0],call:calls(game)[0]};
     const response=await move(turn,own.version,action);
     assert.equal(response.status,200,response.data.error);
     state=response.data;
   }
 }
 assert(state.game.playedTricks.length===10&&cpuPlay>0);
 const {data}=await db.prepare("UPDATE rooms SET data=json_set(data,'$.game.phase','over','$.game.winner',0) WHERE code=? RETURNING data").bind(host.code).first();
 const rematch={type:'rematch',dealId:JSON.parse(data).game.dealId};
 const votes=await Promise.all(humans.map(h=>move(h.seat,state.version,rematch)));
 assert(votes.every(r=>r.status===200));
 const fresh=(await request(path,host.token)).data;
 assert.notEqual(fresh.game.dealId,rematch.dealId);
 assert.equal(fresh.game.phase,'bid');
 assert.equal(fresh.humanCount,count);
 assert.deepEqual(fresh.names,state.names);
 assert.deepEqual(fresh.votes,[]);
}
console.log('Two- and three-human 500 rooms filled empty seats, synchronized CPU moves under concurrent polling and rematched with human votes.');

base='https://club.test/api/bridge-rooms';
assert.equal((await request(path+'/join',null,{name:'Wrong game'})).status,404);
for(const count of [2,5]){
 const headsUp=count===5;
 const {data:host}=await request('',null,{name:'Bridge host',options:{headsUp}});
 assert.equal(host.options.headsUp,headsUp);
 const path='/'+host.code;
 let state=host;
 const seats=[host];
 const start=(s)=>request(path+'/action',s.token,{version:state.version,action:{type:'start'}});
 assert.equal((await start(host)).status,400);
 for(let i=1;i<count;i++){
   state=(await request(path+'/join',null,{name:'Guest '+i})).data;
   seats.push(state);
 }
 if(count===5)assert.equal((await request(path+'/join',null,{name:'Sixth'})).status,409);
 assert.equal((await start(seats[1])).status,400);
 state=(await start(host)).data;
 assert.equal(state.game.phase,'bid');
 assert.equal((await request(path+'/join',null,{name:'Late guest'})).status,409);
 while(state.game.phase!=='round'){
   const p=state.game.turn,own=(await request(path,seats[p].token)).data;
   assert(!('hands' in own.game));
   if(headsUp){
     assert.deepEqual(own.game.hand,[]);
     assert.deepEqual(own.game.legal,[]);
     assert.equal(own.game.faceUp[p],null);
     assert.equal(own.game.canPlayBlind,own.game.phase==='play');
     if(own.game.phase==='bid')assert.equal(own.game.faceUp.filter(Boolean).length,count-1);
   }
   const action=own.game.phase==='bid'?{type:'bid',bid:0}:headsUp?{type:'play-blind'}:{type:'play',card:own.game.hand[0]};
   const result=await request(path+'/action',seats[p].token,{version:own.version,action});
   assert.equal(result.status,200); state=result.data;
 }
 assert.equal(state.game.history.length,1);
}
console.log('German Bridge room isolation, host start, capacity and online scoring passed for two and five seats.');

base='https://club.test/api/trio-rooms';
assert.equal((await request(path+'/join',null,{name:'Wrong game'})).status,404);
const {data:trioHost}=await request('',null,{name:'Trio host'});
const trioPath='/'+trioHost.code;
const trioAction=(session,state,action)=>request(trioPath+'/action',session.token,{version:state.version,action});
assert.equal((await trioAction(trioHost,trioHost,{type:'start'})).status,400);
const {data:trioGuest}=await request(trioPath+'/join',null,{name:'Trio guest'});
assert.equal((await trioAction(trioGuest,trioGuest,{type:'start'})).status,400);
let trioState=(await trioAction(trioHost,trioGuest,{type:'start'})).data;
assert.equal(trioState.game.phase,'draw');
const trioSeats=[trioHost,trioGuest];
const active=trioSeats[trioState.game.turn], waiting=trioSeats[1-trioState.game.turn];
const {data:activeRead}=await request(trioPath,active.token);
const {data:waitingRead}=await request(trioPath,waiting.token);
assert.equal(new Set([...activeRead.game.hand,...waitingRead.game.hand]).size,24);
for(const snapshot of [activeRead,waitingRead]){
 assert.equal(snapshot.game.hand.length,12);
 assert.equal(snapshot.game.remaining,null);
 for(const key of ['hands','stock','discard'])assert(!(key in snapshot.game));
}
assert.equal((await trioAction(waiting,trioState,{type:'draw',from:'stock'})).status,400);
const draws=await Promise.all([1,2].map(()=>trioAction(active,trioState,{type:'draw',from:'discard'})));
assert.deepEqual(draws.map(draw=>draw.status).sort(),[200,409]);
trioState=draws.find(draw=>draw.status===200).data;
assert.equal(trioState.game.hand.length,13);
assert(trioState.game.hand.includes(activeRead.game.top));
trioState=(await trioAction(active,trioState,{type:'discard',card:trioState.game.hand[0]})).data;
assert.equal(trioState.game.turn,waiting.seat);
assert.equal(trioState.game.phase,'draw');
assert.equal((await request(trioPath+'?v='+trioState.version,waiting.token)).status,204);

// Start a final-discard position and verify round scoring, reconnect, and host-only next deal.
const rowTrio=await db.prepare('SELECT data FROM rooms WHERE code=?').bind(trioHost.code).first();
const finishRoom=JSON.parse(rowTrio.data);
finishRoom.game.phase='play';
finishRoom.game.opened[waiting.seat]=true;
finishRoom.game.hands[waiting.seat]=['2S:0'];
finishRoom.game.hands[active.seat]=['AS:12','X:52'];
await db.prepare('UPDATE rooms SET data=? WHERE code=?').bind(JSON.stringify(finishRoom),trioHost.code).run();
trioState=(await trioAction(waiting,trioState,{type:'discard',card:'2S:0'})).data;
assert.equal(trioState.game.phase,'round');
assert.equal(trioState.game.scores[active.seat],50);
assert.equal((await trioAction(trioGuest,trioState,{type:'next'})).status,400);
const nextTrio=(await trioAction(trioHost,trioState,{type:'next'})).data;
assert.equal(nextTrio.game.round,2);
assert.deepEqual(nextTrio.game.scores,trioState.game.scores);
assert.equal((await request(trioPath,trioGuest.token)).data.game.hand.length,12);
console.log('Trio room isolation, 12-card deals, private hands, concurrent draws, scoring and next round passed over HTTP.');
}finally{await runtime.dispose()}
