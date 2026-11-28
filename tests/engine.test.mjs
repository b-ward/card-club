import test from 'node:test';
import assert from 'node:assert/strict';
import {act,allowedBids,award,bids,bot,calls,deal,deck,legal,power,score,suit,view,winning} from '../game/engine.mjs';
test('deal and pick a new opener after four passes',t=>{
 let g=deal({dealer:3});assert.equal(new Set([...g.hands.flat(),...g.kitty]).size,43);assert.deepEqual(g.hands.map(h=>h.length),[10,10,10,10]);
 t.mock.method(crypto,'getRandomValues',bytes=>{bytes.fill(2);return bytes});
 for(let i=0;i<4;i++)g=act(g,i,{type:'pass'});
 assert.equal(g.round,2);assert.equal(g.dealer,2);assert.equal(g.turn,3);
});
test('bid order, permanent passes and kitty validation',()=>{
 let g=deal({dealer:3});assert(!allowedBids(g).includes('M'));assert(allowedBids(g).includes('O'));
 act(g,0,{type:'bid',bid:'7N'});act(g,1,{type:'pass'});act(g,2,{type:'bid',bid:'M'});act(g,3,{type:'pass'});
 assert.throws(()=>act(g,0,{type:'bid',bid:'7N'}));act(g,0,{type:'pass'});assert.equal(g.turn,2);assert.equal(g.hands[2].length,13);
 assert.throws(()=>act(g,2,{type:'discard',cards:Array(3).fill(g.hands[2][0])}));
 assert.deepEqual(bids.slice(-4),['10D','O','10H','10N'])
});
test('bower hierarchy and follow suit',()=>{
 const g=deal();Object.assign(g,{bid:'6H',phase:'play',turn:0,lead:'H',trick:[{p:3,card:'AH'}]});g.hands[0]=['JD','AD','5S'];
 assert.equal(suit(g,'JD'),'H');assert.deepEqual(legal(g),['JD']);assert.throws(()=>act(g,0,{type:'play',card:'AD'}));
 const cards=['AH','JD','JH','X'];assert.deepEqual([...cards].sort((a,b)=>power(g,a,'H')-power(g,b,'H')),cards);
 assert.equal(winning(g,[{p:0,card:'AD'},{p:1,card:'5H'}]).p,1)
});
test('no-trump and misère joker',()=>{
 const g=deal();Object.assign(g,{phase:'play',bid:'M',turn:0,trick:[{p:2,card:'AH'}],lead:'H'});g.hands[0]=['X','5S'];
 assert.deepEqual(legal(g),['X']);g.bid='6N';assert.equal(legal(g).length,2);
 g.hands[0].push('KH');assert.deepEqual(legal(g),['KH']);g.joker='D';assert(power(g,'KH','H')>power(g,'X','H'));
 g.joker=null;g.trick=[];g.led=['S','D','H','C'];assert(!legal(g).includes('X'));g.tricks=[4,5];assert.equal(calls(g).length,4);
});
test('scores and game boundaries',()=>{
 assert.deepEqual(score('6S',10),{ok:true,contract:250,defence:0});assert.deepEqual(score('M',1),{ok:false,contract:-250,defence:0});
 function finish(b,start,made){const g=deal({scores:start});Object.assign(g,{bid:b,bidder:0,phase:'play',turn:3,lead:'S',tricks:[made,9-made],trick:[{p:0,card:'AS'},{p:1,card:'5S'},{p:2,card:'6S'}]});g.hands[3]=['7S'];return act(g,3,{type:'play',card:'7S'})}
 assert.equal(finish('6N',[400,0],5).winner,0);assert.equal(finish('8N',[-300,0],5).winner,1);assert.equal(finish('6N',[0,490],5).winner,null)
});
test('every contract completes 10 tricks; private projections and open reveal',()=>{
 for(const b of bids)for(let sample=0;sample<12;sample++){
   let g=deal();award(g,b,sample%4);g=act(g,g.turn,bot(g));let n=0;
   while(g.phase==='play'){
     const v=view(g,g.turn);for(const k of ['hands','initial','kitty'])assert(!(k in v));
     assert.equal(!!v.open,b==='O'&&!!g.last);g=act(g,g.turn,bot(g));n++;
   }
   assert.equal(n,['O','M'].includes(b)?30:40);assert.equal(g.tricks[0]+g.tricks[1],10);
 }
});
test('history contains completed public plays in order and supports older rooms',()=>{
 let g=deal();award(g,'6H',0);act(g,0,bot(g));
 for(let i=0;i<8;i++)act(g,g.turn,bot(g));
 assert.deepEqual(g.playedTricks.map(t=>t.number),[1,2]);assert.equal(g.playedTricks[0].cards.length,4);
 delete g.playedTricks;
 for(let i=0;i<4;i++)act(g,g.turn,bot(g));
 assert.deepEqual(g.playedTricks.map(t=>t.number),[2,3]);assert.deepEqual(view(g,1).playedTricks,g.playedTricks);
});

test('regular Misère can open with the house rule and keeps the declarer’s hand private',()=>{
 let g=deal({dealer:3,options:{earlyMisere:true}});
 assert(allowedBids(g).includes('M'));
 g=act(g,0,{type:'bid',bid:'M'});
 for(let p=1;p<4;p++)act(g,p,{type:'pass'});
 act(g,0,bot(g));
 for(let i=0;i<3;i++)act(g,g.turn,bot(g));
 assert.equal(g.playedTricks[0].cards.some(({p})=>p===2),false);
 assert.equal(view(g,1).open,null);
 assert.deepEqual(score('M',0),{ok:true,contract:250,defence:0});
});

test('CPU discards to void a side suit while keeping strong cards and both bowers',()=>{
 const g=deal();
 award(g,'6H',0);
 g.hands[0]=['X','JH','JD','AH','KH','5H','7C','8C','5S','6S','KS','AS','AD'];
 const {cards}=bot(g);
 assert.deepEqual(cards,['7C','8C','5S']);
 act(g,0,{type:'discard',cards});
 assert(g.hands[0].includes('JD'));
 assert(!g.hands[0].some(c=>suit(g,c)==='C'));
});
