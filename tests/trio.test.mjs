import assert from 'node:assert/strict';
import {test} from 'node:test';
import {act,deal,deck,faceOf,playCpu,pointsFor,view} from '../game/trio.mjs';
import {inviteCode,inviteLink} from '../game/invites.mjs';

const take = (cards, faces) => faces.map(face => {
  const i=cards.findIndex(card=>faceOf(card)===face);
  assert(i>=0,'Card missing: '+face);
  return cards.splice(i,1)[0];
});
const move = (g, action) => act(g,g.turn,action);

test('Trio invites select the correct game without changing the room code', () => {
  const url=inviteLink('https://club.test','ABC234','trio');
  assert.equal(inviteCode(url),'ABC234');
  assert.equal(new URL(url).searchParams.get('game'),'trio');
});

test('open with two trios, add to other players’ trios, and score the last discard', () => {
  const rest=[...deck];
  const hand=take(rest,['2C','2D','6C','6D','6H','4S','4S','8C','5S','10S','KS','AS']);
  const other=take(rest,['4C','4D','4H','8D','8H','8S','3S','7S','JS','QS','AH','X']);
  const [start,drawJoker,drawEight,drawTwo]=take(rest,['2S','X','8S','2H']);
  const g=deal(2,{opener:0,cards:[...hand,...other,...rest,drawTwo,drawEight,drawJoker,start]});

  assert.notEqual(hand[5],hand[6]);
  assert.equal(new Set(deck).size,108);
  assert.throws(()=>act(g,1,{type:'draw',from:'stock'}),/turn/);
  assert.throws(()=>move(g,{type:'discard',card:hand[11]}),/Draw/);
  move(g,{type:'draw',from:'discard'});
  assert.throws(()=>move(g,{type:'draw',from:'stock'}),/already drew/);
  assert.throws(()=>move(g,{type:'open',groups:[[hand[0],hand[1],hand[1]],[hand[2],hand[3],hand[4]]]}),/distinct/);
  move(g,{type:'open',groups:[[hand[0],hand[1],start],[hand[2],hand[3],hand[4]]]});
  move(g,{type:'discard',card:hand[11]});

  move(g,{type:'draw',from:'discard'});
  assert.throws(()=>move(g,{type:'lay',cards:[other[11]],meld:0}),/Lay your two/);
  move(g,{type:'open',groups:[other.slice(0,3),other.slice(3,6)]});
  move(g,{type:'discard',card:other[9]});
  move(g,{type:'draw',from:'stock'});
  move(g,{type:'lay',cards:[drawJoker],meld:0});
  move(g,{type:'discard',card:hand[10]});
  move(g,{type:'draw',from:'discard'});
  move(g,{type:'discard',card:other[7]});

  move(g,{type:'draw',from:'stock'});
  assert.throws(()=>move(g,{type:'lay',cards:[hand[8]],meld:2}),/match/);
  move(g,{type:'lay',cards:[hand[5],hand[6]],meld:2});
  move(g,{type:'lay',cards:[hand[7],drawEight],meld:3});
  move(g,{type:'discard',card:hand[9]});
  move(g,{type:'draw',from:'discard'});
  move(g,{type:'discard',card:hand[9]});
  const publicView=view(g,0);
  assert.equal(publicView.remaining,null);
  assert(!('stock' in publicView)&&!('hands' in publicView)&&!('discard' in publicView));

  move(g,{type:'draw',from:'stock'});
  move(g,{type:'lay',cards:[drawTwo],meld:0});
  move(g,{type:'discard',card:hand[8]});
  assert.equal(g.phase,'round');
  assert.deepEqual(g.scores,[0,97]); // 3, J, A, Joker, A, K
  assert.deepEqual(g.history,[{round:1,winner:0,penalties:[0,97]}]);
  assert.deepEqual(view(g,0).remaining,g.hands);
  assert.throws(()=>act(g,1,{type:'next'}),/host/);
  const next=act(g,0,{type:'next'});
  assert.equal(next.round,2);
  assert.deepEqual(next.scores,g.scores);
  assert.deepEqual(next.hands.map(x=>x.length),[12,12]);
});

test('recycle the discard pile and retain its top card', () => {
  const g=deal(2,{opener:0});
  const top=g.discard.pop();
  const older=[...g.stock];
  g.discard=[...older,top];
  g.stock=[];
  assert(view(g,0).canDrawStock);
  move(g,{type:'draw',from:'stock'});
  assert.deepEqual(g.discard,[top]);
  assert(older.includes(g.hands[0].at(-1)));
  assert.equal(g.stock.length,older.length-1);
});

test('practice CPUs finish rounds for each table size without losing or duplicating cards', () => {
  assert.deepEqual(['2S','10S','JS','QS','KS','AS','X'].map(pointsFor),[2,10,11,12,13,20,30]);
  for(const players of [2,3,4,5]){
    const g=deal(players);
    for(let turn=0;turn<800&&g.phase!=='round';turn++)playCpu(g);
    assert.equal(g.phase,'round');
    assert.equal(g.hands[g.winner].length,0);
    const all=[...g.hands.flat(),...g.melds.flatMap(m=>m.cards),...g.stock,...g.discard];
    assert.equal(all.length,deck.length);
    assert.equal(new Set(all).size,deck.length);
  }
});
