import assert from 'node:assert/strict';
import test from 'node:test';
import {act,deal,view,bot,bidChoices,openingSeat} from '../game/bridge.mjs';

for(const players of [2,3,4,5]) test('Complete German Bridge match for '+players,()=>{
 let g=deal(players);
 for(let round=1;round<=19;round++){
   const size=Math.min(round,20-round);
   assert.equal(g.size,size);
   assert.equal(new Set([...g.hands.flat(),g.upcard]).size,size*players+1);
   assert.equal(g.turn,openingSeat(g));
   while(g.phase==='bid'){
     const blocked=size-g.bids.reduce((a,b)=>a+b,0);
     if(g.turn===g.dealer && blocked>=0){
       assert(!bidChoices(g).includes(blocked));
       assert.throws(()=>act(g,g.turn,{type:'bid',bid:blocked}));
     }
     g=act(g,g.turn,bot(g));
   }
   assert.equal(g.turn,openingSeat(g));
   assert.notEqual(g.bids.reduce((a,b)=>a+b),size);
   const before=[...g.scores];
   while(g.phase==='play'){
     const own=view(g,g.turn);
     assert(!('hands' in own));
     const follow=own.hand.filter(c=>c.at(-1)===g.trick[0]?.card.at(-1));
     assert.deepEqual(own.legal,follow.length?follow:own.hand);
     g=act(g,g.turn,bot(g));
   }
   assert.equal(g.taken.reduce((a,b)=>a+b),size);
   assert.deepEqual(g.scores,before.map((s,i)=>s+(g.bids[i]===g.taken[i]?10+g.bids[i]**2:-((g.bids[i]-g.taken[i])**2))));
   if(round<19)g=act(g,0,{type:'next'});
 }
 assert.equal(g.phase,'over');assert.equal(g.history.length,19);
});

test('missed bids lose the square in either direction',()=>{
 const g=deal(3);
 Object.assign(g,{round:6,size:6,phase:'play',turn:2,upcard:'2H',
   bids:[4,0,3],taken:[2,1,2],trick:[{p:0,card:'3S'},{p:1,card:'4S'}],
   hands:[[],[],['AS']]});
 act(g,2,{type:'play',card:'AS'});
 assert.deepEqual(g.history[0].points,[-4,-1,19]);
 assert.deepEqual(g.scores,[-4,-1,19]);
});

test('Heads Up hides your card during bidding and play, then ends after the first round',()=>{
 let g=deal(3,1,{headsUp:true});
 g.hands=[['AS'],['2D'],['3C']];
 g.upcard='2S';
 const own=view(g,0);
 assert.deepEqual(own.faceUp,[null,'2D','3C']);
 assert(!JSON.stringify(own).includes('AS'));
 const cpuBid=bot(g);
 g.hands[2]=['AH'];
 assert.deepEqual(bot(g),cpuBid);
 while(g.phase==='bid')act(g,g.turn,bot(g));
 assert.equal(g.turn,2);
 const lead=view(g,2);
 assert(lead.canPlayBlind);
 assert(!JSON.stringify(lead).includes('AH'));
 assert.throws(()=>act(g,2,{type:'play',card:'AH'}));
 act(g,2,{type:'play-blind'});
 assert.equal(view(g,2).trick[0].card,'AH');
 while(g.phase==='play')act(g,g.turn,bot(g));
 g=act(g,0,{type:'next'});
 assert.equal(view(g,0).hand.length,2);
 assert(!('faceUp' in view(g,0)));
});

test('the first bidder and first leader are reselected each round',t=>{
 const random=t.mock.method(Math,'random',()=>.7);
 let g=deal(5);
 assert.equal(g.turn,4);
 while(g.phase==='bid')g=act(g,g.turn,bot(g));
 assert.equal(g.turn,4);
 while(g.phase==='play')g=act(g,g.turn,bot(g));
 random.mock.mockImplementation(()=>.3);
 g=act(g,0,{type:'next'});
 assert.equal(g.turn,2);
 while(g.phase==='bid')g=act(g,g.turn,bot(g));
 assert.equal(g.turn,2);
});
