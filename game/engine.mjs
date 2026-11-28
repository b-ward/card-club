export const suits = ['S','C','D','H'];
export const symbols = {S:'♠',C:'♣',D:'♦',H:'♥',N:'NT'};
export const suitNames = {S:'Spades',C:'Clubs',D:'Diamonds',H:'Hearts',N:'No trumps'};
export const seats = ['South','West','North','East'];
export const ranks = ['4','5','6','7','8','9','10','J','Q','K','A'];
export const deck = [...suits.flatMap((s,i)=>ranks.slice(i<2?1:0).map(r=>r+s)), 'X'];
export const bids = [];
for(let n=6;n<=10;n++) for(const s of [...suits,'N']){
  bids.push(n+s);
  if(n===7 && s==='N') bids.push('M');
  if(n===10 && s==='D') bids.push('O');
}
export const mis = b => b==='M'||b==='O';
export const label = b => b==='M'?'Misère':b==='O'?'Open misère': b ? parseInt(b)+' '+suitNames[b.at(-1)] : 'No bid';
export const value = b => mis(b)?(b==='M'?250:500):40+(parseInt(b)-6)*100+20*[...suits,'N'].indexOf(b.at(-1));
export function shuffle(source=deck){
  const cards=[...source];
  for(let i=cards.length-1;i>0;i--){
    let x; const n=i+1, limit=2**32-(2**32%n);
    do{x=crypto.getRandomValues(new Uint32Array(1))[0]}while(x>=limit);
    const j=x%n; [cards[i],cards[j]]=[cards[j],cards[i]];
  }
  return cards;
}
function check(ok,msg){if(!ok) throw Error(msg)}
export function gameOptions(options){
  return {
    defenceOnSuccess: options?.defenceOnSuccess !== false,
    highlightBowers: options?.highlightBowers !== false,
    slamBonus: options?.slamBonus !== false,
    earlyMisere: options?.earlyMisere === true,
  };
}
export function deal({options,dealer=crypto.getRandomValues(new Uint8Array(1))[0]%4,scores=[0,0],round=1,cards=shuffle(),roundScores=[]}={}){
  check(cards.length===43 && new Set(cards).size===43 && cards.every(c=>deck.includes(c)),'Use all 43 cards exactly once.');
  return {options:gameOptions(options),dealId:crypto.randomUUID(),dealer,round,scores:[...scores],startScores:[...scores],roundScores:[...roundScores],initial:[...cards],hands:seats.map((_,i)=>cards.slice(10*i,10*i+10)),kitty:cards.slice(40),turn:(dealer+1)%4,phase:'bid',bid:null,bidder:null,passed:[],auction:[],playedTricks:[],trick:[],last:null,tricks:[0,0],lead:null,led:[],joker:null,winner:null,result:null};
}
export function allowedBids(g){
  return bids.slice(bids.indexOf(g.bid)+1).filter(b=>b!=='M'||g.options?.earlyMisere||parseInt(g.bid)===7);
}
export function trump(g){return suits.includes(g.bid?.at(-1))?g.bid.at(-1):null}
export function suit(g,c){
  const t=trump(g); if(c==='X')return t||g.joker;
  const s=c.at(-1);
  if(t && c[0]==='J' && (suits.indexOf(s)>>1)===(suits.indexOf(t)>>1))return t;
  return s;
}
export function power(g,c,lead){
  const t=trump(g),s=suit(g,c);
  if(c==='X' && !s)return 100;
  const rank=c==='X'?20:t && s===t && c[0]==='J'?(c.at(-1)===t?19:18):ranks.indexOf(c.slice(0,-1));
  return rank+(t && s===t?60:s===lead?30:0);
}
export function calls(g){const fresh=suits.filter(s=>!g.led.includes(s));return fresh.length?fresh:g.tricks[0]+g.tricks[1]===9?suits:[]}
export function legal(g){
  if(g.phase!=='play')return [];
  const h=g.hands[g.turn];
  if(!g.trick.length)return h.filter(c=>c!=='X'||suit(g,c)||calls(g).length);
  const follow=h.filter(c=>suit(g,c)===g.lead);
  if(follow.length)return follow;
  return mis(g.bid)&&h.includes('X')&&!g.joker?['X']:h;
}
export function score(b,made,options){
  const ok=mis(b)?made===0:made>=parseInt(b);
  return {ok,contract:ok?(made===10&&options?.slamBonus!==false?Math.max(250,value(b)):value(b)):-value(b),defence:mis(b)||(ok&&options?.defenceOnSuccess===false)?0:(10-made)*10};
}
export function scoringHistory(g){
  const entries=g.roundScores??[];
  if(!g.result||entries.some(entry=>entry.round===g.round))return entries;
  const team=g.bidder%2;
  const changes=team===0?[g.result.contract,g.result.defence]:[g.result.defence,g.result.contract];
  return [...entries,{
    round:g.round,bid:g.bid,bidder:g.bidder,ok:g.result.ok,
    tricks:[...g.tricks],changes,totals:[...g.scores],
  }];
}
function settle(g){
  const team=g.bidder%2, other=1-team;
  g.result=score(g.bid,g.tricks[team],g.options);
  g.scores[team]+=g.result.contract;g.scores[other]+=g.result.defence;
  g.winner=g.scores[team]<=-500?other:g.result.ok && g.scores[team]>=500?team:null;
  g.phase=g.winner===null?'round':'over';
  g.roundScores=scoringHistory(g);
}
export function award(g,b,p){
  check(bids.includes(b)&&Number.isInteger(p)&&p>=0&&p<4,'Choose a contract and player.');
  g.bid=b;g.bidder=p;g.turn=p;g.phase='kitty';g.hands[p].push(...g.kitty);g.kitty=[];
}
export function winning(g,trick=g.trick){return trick.reduce((a,b)=>power(g,b.card,g.lead)>power(g,a.card,g.lead)?b:a)}
export function act(g,p,a){
  if(a.type==='next'){
    check(g.phase==='round','Finish this round first.');
    return deal({options:g.options,round:g.round+1,scores:g.scores,roundScores:scoringHistory(g)});
  }
  check(g.turn===p,'Wait for your turn.');
  if(g.phase==='bid'){
    check(a.type==='pass'||a.type==='bid'&&allowedBids(g).includes(a.bid),'Choose a higher legal bid.');
    g.auction.push({p,b:a.type==='pass'?null:a.bid});
    if(a.type==='pass')g.passed.push(p);else {g.bid=a.bid;g.bidder=p}
    if(g.passed.length===4)return deal({options:g.options,round:g.round+1,scores:g.scores,roundScores:scoringHistory(g)});
    if(g.passed.length===3&&g.bid){award(g,g.bid,g.bidder);return g}
    do {g.turn=(g.turn+1)%4}while(g.passed.includes(g.turn));
  }else if(g.phase==='kitty'){
    check(a.type==='discard'&&Array.isArray(a.cards)&&a.cards.length===3&&new Set(a.cards).size===3&&a.cards.every(c=>g.hands[p].includes(c)),'Select three different cards from your hand.');
    check(!a.joker||suits.includes(a.joker)&&!trump(g)&&g.hands[p].includes('X')&&!a.cards.includes('X'),'Invalid joker nomination.');
    g.joker=a.joker||null; g.kitty=[...a.cards];g.hands[p]=g.hands[p].filter(c=>!a.cards.includes(c));g.phase='play';
  }else if(g.phase==='play'){
    check(a.type==='play'&&legal(g).includes(a.card),'Choose a legal card and follow suit.');
    if(!g.trick.length){
      const s=suit(g,a.card);
      check(s||calls(g).includes(a.call),'Call an available suit for the joker.');
      g.lead=s||a.call;if(!g.led.includes(g.lead))g.led.push(g.lead);
    }
    g.hands[p]=g.hands[p].filter(c=>c!==a.card);
    g.trick.push({p,card:a.card});
    if(g.trick.length===(mis(g.bid)?3:4)){
      const w=winning(g).p;
      const completed=g.tricks[0]+g.tricks[1];
      g.playedTricks??=g.last?[{...g.last,number:completed}]:[];
      g.tricks[w%2]++;
      g.last={cards:g.trick,w};
      g.playedTricks.push({...g.last,number:completed+1});
      g.turn=w;g.trick=[];
      if(g.tricks[0]+g.tricks[1]===10)settle(g);
    }else{
      g.turn=(p+1)%4;if(mis(g.bid)&&g.turn===(g.bidder+2)%4)g.turn=(g.turn+1)%4;
    }
  }else throw Error('This round has finished.');
  return g;
}
export function view(g,p){
  const {hands,kitty,initial,startScores,...state}=g;
  return {...state,roundScores:scoringHistory(g),hand:hands[p],counts:hands.map(h=>h.length),legal:g.turn===p?legal(g):[],open:g.bid==='O'&&g.last?hands[g.bidder]:null};
}
function bidStrength(hand,t){
  const model={bid:'6'+t};
  const trumps=hand.filter(c=>suit(model,c)===t);
  const highTrumps=trumps.filter(c=>c==='X'||['J','A'].includes(c[0])).length;
  const outside=hand.filter(c=>!trumps.includes(c));
  const aces=outside.filter(c=>c[0]==='A').length;
  const guardedKings=outside.filter(c=>c[0]==='K'&&outside.includes('A'+c.at(-1))).length;
  if(t==='N')return aces+guardedKings*.7+(hand.includes('X')?1:0);
  if(trumps.length<4&&!(trumps.length===3&&highTrumps>=2))return 0;
  return trumps.length*.55+highTrumps*.6+aces+guardedKings*.45;
}
function botBid(g,p,hand){
  const pass={type:'pass'};
  if(!g.auction.length){
    const candidates=suits.map(t=>{
      const trumps=hand.filter(c=>suit({bid:'6'+t},c)===t);
      return {t,length:trumps.length,strength:trumps.reduce((total,c)=>total+power({bid:'6'+t},c,t)-60,0)};
    }).sort((a,b)=>b.length-a.length||b.strength-a.strength);
    const best=candidates[0];
    if(best.length<=4&&!hand.some(c=>c==='X'||['A','K','J'].includes(c[0])))return pass;
    return {type:'bid',bid:'6'+best.t};
  }
  const partner=(p+2)%4;
  if(g.bidder===partner)return pass;
  const partnerBid=g.auction.findLast(entry=>entry.p===partner&&entry.b)?.b;
  const partnerPassed=g.passed.includes(partner);
  const strengths=Object.fromEntries([...suits,'N'].map(t=>[t,bidStrength(hand,t)]));
  const available=allowedBids(g);
  for(let level=6;level<=10;level++){
    const playable=available.filter(b=>{
      if(parseInt(b)!==level)return false;
      const t=b.at(-1);
      const partnerSupports=partnerBid?.at(-1)===t;
      const support=partnerSupports?1.35:partnerPassed ? .35 : .7;
      const kittyAllowance=t==='N' ? .25 : .7;
      return strengths[t]+support+kittyAllowance>=level-.25;
    });
    if(playable.length){
      const supported=playable.find(b=>b.at(-1)===partnerBid?.at(-1));
      const preferred=playable.reduce((best,b)=>strengths[b.at(-1)]>strengths[best.at(-1)]?b:best);
      return {type:'bid',bid:supported??preferred};
    }
    // Misère is a solo contract, so it gets no credit for partner support.
    const solo=level===7?'M':level===10?'O':null;
    if(solo&&available.includes(solo)&&!partnerBid&&!hand.includes('X')){
      const low=hand.filter(c=>ranks.indexOf(c.slice(0,-1))<=4).length;
      const high=hand.filter(c=>['A','K','Q'].includes(c[0])).length;
      if(high===0&&low>=(solo==='O'?10:8))return {type:'bid',bid:solo};
    }
  }
  return pass;
}
function trumpDiscards(g, hand, t) {
  const outsideSuits=suits.filter(s=>s!==t);
  const groups=hand.map(c=>suit(g,c));
  const lengths=outsideSuits.map(s=>groups.filter(group=>group===s).length);
  const costs=hand.map((card,i)=>{
    const strength=power(g,card,t);
    const high=card==='X'||['A','K'].includes(card[0])||(groups[i]===t&&card[0]==='J');
    if(high)return 100+strength;
    if(groups[i]===t)return 20+strength-60;
    return strength+(card[0]==='Q'?5:0);
  });
  let best=[],bestScore=-Infinity;
  for(let i=0;i<hand.length-2;i++){
    for(let j=i+1;j<hand.length-1;j++){
      for(let k=j+1;k<hand.length;k++){
        const indices=[i,j,k];
        const discarded=indices.map(index=>groups[index]);
        const shortSuitBonus=outsideSuits.reduce((bonus,s,index)=>{
          const length=lengths[index];
          const remaining=length-discarded.filter(group=>group===s).length;
          if(!length||remaining===length)return bonus;
          return bonus+(remaining===0?10:remaining===1?2:0);
        },0);
        const score=shortSuitBonus-costs[i]-costs[j]-costs[k];
        if(score>bestScore){bestScore=score;best=indices.map(index=>hand[index])}
      }
    }
  }
  return best;
}

export function bot(g){
  const p=g.turn,h=g.hands[p];
  if(g.phase==='bid')return botBid(g,p,h);
  if(g.phase==='kitty'){
    const t=trump(g);
    const direction=mis(g.bid)?-1:1;
    const cards=t?trumpDiscards(g,h,t):[...h].sort((a,b)=>direction*(power(g,a,t)-power(g,b,t))).slice(0,3);
    return {type:'discard',cards};
  }
  const choices=[...legal(g)].sort((a,b)=>power(g,a,g.lead)-power(g,b,g.lead));
  let card=choices[0]; const top=g.trick.length?winning(g):null;
  if(top){
    const canWin=choices.filter(c=>power(g,c,g.lead)>power(g,top.card,g.lead));
    if(mis(g.bid)&&p===g.bidder)card=choices.filter(c=>!canWin.includes(c)).at(-1)||card;
    else if(mis(g.bid)){
      // Leave the declarer on lead when possible.
      const losing=choices.filter(c=>!canWin.includes(c));
      card=top.p===g.bidder?(losing.at(-1)||card):card;
    }else if(top.p%2!==p%2)card=canWin[0]||card;
  }
  return {type:'play',card,call:calls(g)[0]};
}
