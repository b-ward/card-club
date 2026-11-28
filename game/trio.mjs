import {shuffle, suits} from './engine.mjs';

export const minPlayers = 2;
export const maxPlayers = 5;
const handSize = 12;
const ranks = ['2','3','4','5','6','7','8','9','10','J','Q','K','A'];
export const deck = [0,1].flatMap(copy =>
  [...suits.flatMap(suit => ranks.map(rank => rank+suit)), 'X', 'X']
    .map((face, index) => face+':'+(copy*54+index))
);

export const faceOf = id => id.split(':')[0];
export const rankOf = id => faceOf(id)==='X' ? 'X' : faceOf(id).slice(0,-1);
export const pointsFor = id => ({X:30,A:20,K:13,Q:12,J:11}[rankOf(id)] ?? Number(rankOf(id)));
const sumHand = hand => hand.reduce((sum,card) => sum+pointsFor(card),0);
const nextSeat = (g, seat) => (seat+1)%g.hands.length;
const check = (allowed, message) => { if(!allowed) throw Error(message); };

export function deal(count, {cards=shuffle(deck), opener=Math.floor(Math.random()*count), history=[], scores=Array(count).fill(0)}={}) {
  check(Number.isInteger(count)&&count>=minPlayers&&count<=maxPlayers,'Choose two to five players.');
  const stock = [...cards];
  const hands = Array.from({length:count}, () => stock.splice(0,handSize));
  return {
    dealId:crypto.randomUUID(), round:history.length+1, phase:'draw', turn:opener,
    hands, stock, discard:[stock.pop()], melds:[], opened:Array(count).fill(false),
    scores:[...scores], history, winner:null
  };
}

export function trioRank(cards) {
  if(cards.length!==3||new Set(cards).size!==3) return null;
  const natural = cards.map(rankOf).filter(rank => rank!=='X');
  return natural.length&&natural.every(rank => rank===natural[0]) ? natural[0] : null;
}

export const fitsMeld = (card, meld) => rankOf(card)==='X'||rankOf(card)===meld.rank;

export function act(g, seat, action) {
  if(action?.type==='next') {
    check(g.phase==='round'&&seat===0,'The host can deal after the round ends.');
    return deal(g.hands.length,{scores:g.scores,history:g.history});
  }
  check(g.phase!=='round'&&seat===g.turn,'Wait for your turn.');
  const hand = g.hands[seat];
  if(action?.type==='draw') {
    check(g.phase==='draw','You already drew a card this turn.');
    if(action.from==='stock') {
      if(!g.stock.length&&g.discard.length>1) {
        const top = g.discard.pop();
        g.stock = shuffle(g.discard);
        g.discard = [top];
      }
      check(g.stock.length,'The deck is empty. Take the top discard.');
      hand.push(g.stock.pop());
    } else {
      check(action.from==='discard'&&g.discard.length,'Choose a pile with cards.');
      hand.push(g.discard.pop());
    }
    g.phase='play';
    return g;
  }
  check(g.phase==='play','Draw a card before playing.');
  if(action?.type==='open') {
    const {groups} = action;
    check(!g.opened[seat],'You already laid your opening trios.');
    check(Array.isArray(groups)&&groups.length===2&&groups.every(group => Array.isArray(group)&&group.length===3),'Lay two trios together.');
    const cards = groups.flat();
    check(new Set(cards).size===6&&cards.every(card => hand.includes(card)),'Pick six distinct cards from your hand.');
    check(hand.length>6,'Keep one card to discard.');
    const ranks = groups.map(trioRank);
    check(ranks.every(Boolean),'Each trio needs three matching ranks, including at least one natural card.');
    for(const [i,group] of groups.entries()) g.melds.push({owner:seat,rank:ranks[i],cards:[...group]});
    g.hands[seat]=hand.filter(card => !cards.includes(card));
    g.opened[seat]=true;
  } else if(action?.type==='lay') {
    const {cards, meld:index} = action;
    const meld = Number.isInteger(index) ? g.melds[index] : null;
    check(g.opened[seat]&&meld,'Lay your two trios before adding to the table.');
    check(Array.isArray(cards)&&cards.length&&new Set(cards).size===cards.length&&cards.every(card => hand.includes(card)&&fitsMeld(card,meld)),'Select cards that match this trio, or jokers.');
    check(cards.length<hand.length,'Keep one card to discard.');
    meld.cards.push(...cards);
    g.hands[seat]=hand.filter(card => !cards.includes(card));
  } else {
    check(action?.type==='discard'&&hand.includes(action.card),'Select one card from your hand to discard.');
    hand.splice(hand.indexOf(action.card),1);
    g.discard.push(action.card);
    if(hand.length) {
      g.turn=nextSeat(g,seat);
      g.phase='draw';
    } else {
      const penalties=g.hands.map(sumHand);
      g.scores=g.scores.map((score,i) => score+penalties[i]);
      g.history=[...g.history,{round:g.round,winner:seat,penalties}];
      g.winner=seat;
      g.phase='round';
    }
  }
  return g;
}

function opening(hand) {
  if(hand.length<=6) return null;
  const jokers = hand.filter(card => rankOf(card)==='X');
  const groups = ranks.map(rank => hand.filter(card => rankOf(card)===rank)).filter(group => group.length);
  const candidates = groups.flatMap(group => group.length>=6 ? [group.slice(0,3),group.slice(3)] : [group]);
  let best = null;
  let fewestJokers = Infinity;
  for(let i=0;i<candidates.length;i++) {
    for(let j=i+1;j<candidates.length;j++) {
      const a=candidates[i].slice(0,3), b=candidates[j].slice(0,3), needA=3-a.length, needB=3-b.length;
      if(needA+needB<=jokers.length&&needA+needB<fewestJokers) {
        best=[[...a,...jokers.slice(0,needA)],[...b,...jokers.slice(needA,needA+needB)]];
        fewestJokers=needA+needB;
      }
    }
  }
  // A double deck lets five or fewer cards of one rank form two trios with jokers.
  for(const group of groups) {
    const need=6-group.length;
    if(need>=1&&need<=jokers.length&&need<fewestJokers) {
      if(group.length<2) continue;
      const split=Math.ceil(group.length/2), first=3-split;
      best=[[...group.slice(0,split),...jokers.slice(0,first)],
        [...group.slice(split),...jokers.slice(first,need)]];
      fewestJokers=need;
    }
  }
  return best;
}

export function playCpu(g) {
  const seat=g.turn;
  const hand=g.hands[seat];
  check(g.phase==='draw','CPU turns start with a draw.');
  const top=g.discard.at(-1);
  const useful=top&&(g.opened[seat] ? g.melds.some(meld => fitsMeld(top,meld)) :
    rankOf(top)==='X'||(!opening(hand)&&(opening([...hand,top])||hand.some(card => rankOf(card)===rankOf(top)))));
  act(g,seat,{type:'draw',from:(useful||(!g.stock.length&&g.discard.length===1))?'discard':'stock'});
  if(!g.opened[seat]) {
    const groups=opening(hand);
    if(groups) act(g,seat,{type:'open',groups});
  }
  if(g.opened[seat]) {
    for(const [i,meld] of g.melds.entries()) {
      const current=g.hands[seat];
      const cards=current.filter(card => fitsMeld(card,meld)).slice(0,current.length-1);
      if(cards.length) act(g,seat,{type:'lay',cards,meld:i});
    }
  }
  const current=g.hands[seat];
  const keepValue=card => {
    if(rankOf(card)==='X') return 100;
    if(g.opened[seat]) return -pointsFor(card);
    return current.filter(other => rankOf(card)===rankOf(other)).length*25-pointsFor(card);
  };
  const card=[...current].sort((a,b) => keepValue(a)-keepValue(b))[0];
  return act(g,seat,{type:'discard',card});
}

export function view(g, seat) {
  return {
    dealId:g.dealId, round:g.round, phase:g.phase, turn:g.turn, winner:g.winner,
    hand:g.hands[seat], counts:g.hands.map(hand => hand.length), opened:g.opened,
    stockCount:g.stock.length, canDrawStock:g.stock.length>0||g.discard.length>1,
    top:g.discard.at(-1)??null, melds:g.melds, scores:g.scores, history:g.history,
    remaining:g.phase==='round'?g.hands:null
  };
}
