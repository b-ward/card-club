const suits = ['S', 'H', 'C', 'D'];
const ranks = ['2','3','4','5','6','7','8','9','10','J','Q','K','A'];
const deck = suits.flatMap(s => ranks.map(r => r+s));
const suit = card => card.at(-1);
const rank = card => ranks.indexOf(card.slice(0,-1));
const next = (g, seat) => (seat+1) % g.scores.length;
const randomDealer = count => Math.floor(Math.random()*count);
const sum = values => values.reduce((a,b)=>a+b,0);

export const openingSeat = g => next(g,g.dealer);

function startRound(g) {
  const cards = [...deck];
  for (let i=cards.length-1; i>0; i--) {
    const j = Math.floor(Math.random()*(i+1));
    [cards[i],cards[j]] = [cards[j],cards[i]];
  }
  const size = Math.min(g.round,20-g.round);
  return {...g,size,phase:'bid',turn:openingSeat(g),upcard:cards.pop(),
    bids:g.scores.map(()=>null),taken:g.scores.map(()=>0),trick:[],last:null,
    hands:g.scores.map(()=>cards.splice(0,size).sort((a,b)=>suits.indexOf(suit(a))-suits.indexOf(suit(b))||rank(a)-rank(b)))};
}

export function gameOptions(options) {
  return {headsUp:options?.headsUp===true};
}
export const isHeadsUp = g => g.round===1 && g.options?.headsUp===true;

export function deal(count, dealer, options) {
  if (!Number.isInteger(count)||count<2||count>5) throw Error('Choose two to five players.');
  return startRound({round:1,dealer:dealer??randomDealer(count),options:gameOptions(options),scores:Array(count).fill(0),history:[],dealId:crypto.randomUUID()});
}
export function bidChoices(g) {
  const blocked = g.bids.filter(x=>x===null).length===1 ? g.size-sum(g.bids) : -1;
  return Array.from({length:g.size+1},(_,i)=>i).filter(i=>i!==blocked);
}
function legal(g,seat) {
  const hand=g.hands[seat];
  const following=g.trick.length?hand.filter(c=>suit(c)===suit(g.trick[0].card)):[];
  return following.length?following:hand;
}
function power(g,card,lead) {
  return rank(card)+(suit(card)===suit(g.upcard)?26:suit(card)===lead?13:0);
}
function winning(g,trick) {
  const lead=suit(trick[0].card);
  return trick.reduce((best,x)=>power(g,x.card,lead)>power(g,best.card,lead)?x:best);
}
export function act(g,p,a) {
  if (a?.type==='next' && g.phase==='round')
    return startRound({...g,round:g.round+1,dealer:randomDealer(g.scores.length)});
  if (g.turn!==p) throw Error('Wait for your turn.');
  if (g.phase==='bid' && a?.type==='bid') {
    if (!bidChoices(g).includes(a.bid)) throw Error('Choose a legal bid.');
    g.bids[p]=a.bid;
    g.turn=next(g,p);
    if (g.bids.every(x=>x!==null)) g.phase='play';
    return g;
  }
  if (g.phase!=='play') throw Error('Choose a legal card.');
  const blind=isHeadsUp(g);
  const card=blind?g.hands[p][0]:a?.card;
  if (a?.type!==(blind?'play-blind':'play')||!legal(g,p).includes(card)) throw Error('Choose a legal card.');
  g.hands[p].splice(g.hands[p].indexOf(card),1);
  g.trick.push({p,card});
  g.turn=next(g,p);
  if (g.trick.length===g.scores.length) {
    const winner=winning(g,g.trick).p;
    g.last={cards:g.trick,winner}; g.trick=[]; g.turn=winner; g.taken[winner]++;
    if (sum(g.taken)===g.size) {
      const points=g.bids.map((bid,i)=>bid===g.taken[i]?10+bid**2:-((bid-g.taken[i])**2));
      g.scores=g.scores.map((score,i)=>score+points[i]);
      g.history.push({round:g.round,size:g.size,bids:[...g.bids],taken:[...g.taken],points});
      g.phase=g.round===19?'over':'round';
    }
  }
  return g;
}
export function view(g,seat) {
  const {hands,...visible}=g;
  const canPlay=g.phase==='play'&&g.turn===seat;
  if(isHeadsUp(g)){
    return {...visible,hand:[],legal:[],canPlayBlind:canPlay,
      faceUp:hands.map((h,p)=>p===seat?null:h[0]??null)};
  }
  return {...visible,hand:hands[seat],legal:canPlay?legal(g,seat):[]};
}
function headsUpEstimate(g) {
  const first=openingSeat(g);
  const visible=g.hands.map((h,p)=>p===g.turn?null:h[0]);
  const candidates=deck.filter(c=>c!==g.upcard&&!visible.includes(c));
  const wins=candidates.filter(card=>{
    const trick=visible.map((c,p)=>({p,card:c??card}));
    return winning(g,[...trick.slice(first),...trick.slice(0,first)]).p===g.turn;
  });
  return wins.length/candidates.length;
}

export function bot(g) {
  const hand=g.hands[g.turn],trump=suit(g.upcard);
  if (g.phase==='bid') {
    const estimate=isHeadsUp(g)?headsUpEstimate(g):hand.reduce((total,c)=>total+(suit(c)===trump?
      .45+.5*rank(c)/12:Math.pow(rank(c)/12,g.scores.length+2)*.8),0);
    return {type:'bid',bid:bidChoices(g).reduce((a,b)=>Math.abs(b-estimate)<Math.abs(a-estimate)?b:a)};
  }
  if (isHeadsUp(g)) return {type:'play-blind'};
  const wants=g.taken[g.turn]<g.bids[g.turn];
  const lead=g.trick.length?suit(g.trick[0].card):null;
  const cards=[...legal(g,g.turn)].sort((a,b)=>power(g,a,lead)-power(g,b,lead));
  if (!lead) return {type:'play',card:wants?cards.at(-1):cards[0]};
  const current=winning(g,g.trick).card;
  const beats=c=>power(g,c,lead)>power(g,current,lead);
  const card=wants?(cards.find(beats)??cards[0]):(cards.filter(c=>!beats(c)).at(-1)??cards[0]);
  return {type:'play',card};
}
