'use client';
import React,{useState,useRef,useEffect,useLayoutEffect} from 'react';
import {allowedBids,calls,label,mis,ranks,seats,suitNames,suits,symbols,suit,power,trump,value} from '../game/engine.mjs';
import {playSound} from './effects';
import {History} from './history';
import {Icon} from './art';
const rank=c=>c==='X'?'JOKER':c.slice(0,-1);
const sign=c=>c==='X'?'★':symbols[c.at(-1)];
const handSuitOrder=['S','H','C','D'];
const fmt=c=>c==='X'?'Joker':rank(c)+' '+suitNames[c.at(-1)];
export function Card({card,bower,active=false,disabled=false,onClick,actionLabel}){
 return <button className={'playingCard '+('suit-'+card.at(-1)+' ')+(active?'selected':'')} disabled={disabled} onClick={onClick} aria-label={(actionLabel?actionLabel+': ':'')+fmt(card)+(bower?', '+bower:'')} aria-pressed={active}><b>{rank(card)}</b>{bower&&<i className="bowerStar" title={bower}>★</i>}<strong aria-hidden="true">{sign(card)}</strong></button>
}
export function TurnStatus({active,children}){
 return <div role="status" className={'turnStatus'+(active?' yourTurn':'')}>{children}</div>
}
function Hand({cards,toggle,selected,enabled,order,contract,preview}){
 const root=useRef(null),old=useRef({});
 useLayoutEffect(()=>{const next={};Array.from(root.current?.children||[]).forEach(e=>{const key=e.dataset.card,x=e.offsetLeft;next[key]=x;if(old.current[key]!=null&&old.current[key]!==x&&!matchMedia('(prefers-reduced-motion: reduce)').matches)e.animate([{transform:'translateX('+(old.current[key]-x)+'px)'},{transform:'translateX(0)'}],{duration:220})});old.current=next},[cards,order]);
 const model={bid:contract},t=trump(model);
 const group=c=>t?suit(model,c):c.at(-1);
 const suitIndex=c=>group(c)==='X'?4:handSuitOrder.indexOf(group(c));
 const strength=c=>t&&group(c)===t?power(model,c,t)-60:c==='X'?20:ranks.indexOf(rank(c));
 const sorted=[...cards].sort((a,b)=>order==='suit'
   ?suitIndex(a)-suitIndex(b)||strength(a)-strength(b)
   :strength(a)-strength(b)||suitIndex(a)-suitIndex(b));
 const suitBreaks=sorted.map((card,i)=>order==='suit'&&i>0&&group(sorted[i-1])!==group(card));
 const prospective={bid:preview},previewSuit=trump(prospective);
 function bower(c){
   if(!previewSuit||rank(c)!=='J'||suit(prospective,c)!==previewSuit)return '';
   return c.at(-1)===previewSuit?'Right bower':'Left bower';
 }
 return <div className={cards.length>10?'hand handWithKitty':'hand'} ref={root}
   style={{'--card-count':cards.length,'--suit-breaks':suitBreaks.filter(Boolean).length}}>
   {sorted.map((card,i)=><div className={suitBreaks[i]?'suitBreak':''} data-card={card} key={card}>
     <Card card={card} bower={bower(card)} active={selected.includes(card)} disabled={!enabled.includes(card)} onClick={()=>toggle(card)}/>
   </div>)}
 </div>
}
export function Table({g,names,seat,mode,send,back,busy,room,sound,votes,humanCount}){
 const [sel,select]=useState([]),[bid,B]=useState(''),[nom,N]=useState(''),[order,sort]=useState('suit'),[historyTab,setHistoryTab]=useState(null);
 const key=[g.round,g.phase,g.turn,g.hand.join(',')].join('/');const prev=useRef(key);
 if(prev.current!==key){prev.current=key;select([]);B('');N('')}
 const mine=seat===g.turn,team=seat%2,bidding=g.phase==='bid',kitty=g.phase==='kitty',playing=g.phase==='play',end=['round','over'].includes(g.phase);
 const choices=allowedBids(g),choice=choices.includes(bid)?bid:choices[0];
 const dealKey=g.dealId||g.round;
 const lastDeal=useRef(null),lastWin=useRef(null);
 const freshDeal=bidding&&!g.auction.length;
 const won=g.phase==='over'&&g.winner===team;
 useEffect(()=>{
   if(lastDeal.current===dealKey)return;
   lastDeal.current=dealKey;
   if(freshDeal&&sound)playSound('deal');
 },[dealKey,freshDeal,sound]);
 useEffect(()=>{
   if(won&&lastWin.current!==dealKey){lastWin.current=dealKey;if(sound)playSound('win')}
 },[won,dealKey,sound]);
 const toggle=c=>select(s=>s.includes(c)?s.filter(x=>x!==c):kitty?[...s.slice(0,2),c]:[c]);
 const title={bid:'Bidding',kitty:'Select the kitty',play:'Trick '+Math.min(10,1+g.tricks[0]+g.tricks[1]),round:'Round complete',over:'Game complete'}[g.phase];
 const short=p=>names[p]||seats[p];
 const teamNames=[short(0)+' & '+short(2),short(3)+' & '+short(1)];
 const jokerCall=playing&&!g.trick.length&&sel[0]==='X'&&!trump(g)&&!g.joker;
 const completed=g.tricks[0]+g.tricks[1];
 const history=g.playedTricks??(g.last?[g.last]:[]);
 function person(relative){
   const p=(seat+relative)%4;
   const actions=g.auction.filter(entry=>entry.p===p);
   const won=history.filter(trick=>trick.w===p).length;
   const countKnown=history.length===completed||g.tricks[p%2]===history.filter(trick=>trick.w%2===p%2).length;
   return <div className={'person pos'+relative+(p===g.turn&&!end?' current':'')}>
     <b title={short(p)}>{short(p)}</b><small>{p===seat?'YOU':relative===2?'PARTNER':'OPPONENT'}{p===g.dealer?' · D':''}</small>
     {bidding||kitty?<div className="seatBids" aria-label={'Bids by '+short(p)}>{actions.map(({b},i)=><span key={i} title={b?label(b):'Pass'}>{b?(mis(b)?label(b):parseInt(b)+symbols[b.at(-1)]):'Pass'}</span>)}</div>:<span className="seatTricks">{countKnown?won:'—'} {countKnown&&won===1?'trick':'tricks'}</span>}
   </div>
 }
 const currentAction=bidding?'Bid or pass':kitty?'Discard three cards':'Play a card';
 const waitingAction=bidding?'is bidding':kitty?'is choosing the kitty':'to play';
 const display=g.trick.length?g.trick:g.last?.cards||[];
 return <main className="gamemain"><div className="gamebar"><button className="quiet" onClick={back}><Icon name="exit" size={16}/> Lobby</button><b>{mode==='online'?'Room '+room:'Practice table'}</b><span>Round {g.round}</span></div><div className="scorebar">
   <button className="teamScore" aria-haspopup="dialog" aria-label={teamNames[team]+', '+g.scores[team]+' points. View score history'} onClick={()=>setHistoryTab('scores')}>
     <small>{teamNames[team]}</small><b>{g.scores[team]}</b>
   </button>
   <div className="scoreContract"><small>Contract</small><b>{label(g.bid)}</b></div>
   <button className="teamScore" aria-haspopup="dialog" aria-label={teamNames[1-team]+', '+g.scores[1-team]+' points. View score history'} onClick={()=>setHistoryTab('scores')}>
     <small>{teamNames[1-team]}</small><b>{g.scores[1-team]}</b>
   </button>
 </div>
 <section className="feltTable">{freshDeal&&<div key={dealKey} className="dealFlurry" aria-hidden="true">{Array.from({length:20},(_,i)=><i key={i} style={{'--dx':['0px','-32cqw','0px','32cqw'][i%4],'--dy':['90px','0px','-90px','0px'][i%4],'--delay':i*26+'ms','--tilt':(i%2?18:-18)+'deg'}}/>)}</div>}{won&&<div key={'win'+dealKey} className="confetti" aria-hidden="true">{Array.from({length:52},(_,i)=><i key={i} style={{left:(i*37%100)+'%',background:['#e6b75f','#f7ecd4','#de7567','#72bd9e'][i%4],animationDelay:(i%11)*.055+'s','--drift':(i%9-4)*12+'px'}}/>)}</div>}{[1,2,3].map(r=><React.Fragment key={r}>{person(r)}</React.Fragment>)}<div className="tableCenter"><small>{title.toUpperCase()}</small>{display.length>0?<div className="trickPile">{display.map(x=><div key={x.p+'-'+x.card}><Card card={x.card} disabled/><small>{short(x.p)}</small></div>)}</div>:<div className="stack"><i/><i/><i>♣</i></div>}{!g.trick.length&&g.last&&<p>{short(g.last.w)} won the trick</p>}
 <TurnStatus active={!end&&mine}>{end?title:mine?'Your turn · '+currentAction:short(g.turn)+' '+waitingAction}</TurnStatus></div>{person(0)}
 {g.open?.length>0&&<section className="exposed"><h3>{short(g.bidder)} · Open misère</h3><ul>{[...g.open].sort((a,b)=>handSuitOrder.indexOf(a.at(-1))-handSuitOrder.indexOf(b.at(-1))||ranks.indexOf(rank(a))-ranks.indexOf(rank(b))).map(c=><li key={c} aria-label={fmt(c)} className={'suit-'+c.at(-1)}>{rank(c)}<i>{sign(c)}</i></li>)}</ul></section>}</section>
 <div className="tablemeta"><span>Tricks · {g.tricks[team]} – {g.tricks[1-team]}</span><span>Dealer · {short(g.dealer)}</span>{g.joker&&<span>Joker · {suitNames[g.joker]}</span>}<button className="historyTrigger quiet" aria-haspopup="dialog" onClick={()=>setHistoryTab(bidding||kitty?'auction':'tricks')}><Icon name="book" size={14}/> History</button></div>

 <section className={'playPanel'+(!end&&mine?' yourMove':'')}><div className="handhead"><h2>Your hand</h2><button onClick={()=>sort(order==='suit'?'rank':'suit')}>Sort by {order==='suit'?'rank':'suit'}</button></div><Hand cards={g.hand} selected={sel} enabled={mine&&!busy?(kitty?g.hand:playing?g.legal:[]):[]} toggle={toggle} order={order} contract={bidding?null:g.bid} preview={bidding&&g.options?.highlightBowers!==false?(mine?choice:g.bid):null}/>
 {end?<div className="actionbox"><h3>{g.phase==='over'?teamNames[g.winner]+' won the game':(g.result.ok?'Contract made':'Contract failed')}</h3><p>{teamNames[g.bidder%2]} {g.result.contract>0?'+':''}{g.result.contract} · {teamNames[1-g.bidder%2]} +{g.result.defence}</p><button className="primary" onClick={()=>send(g.phase==='over'?{type:'rematch',dealId:g.dealId}:{type:'next'})} disabled={busy||(g.phase==='over'&&mode==='online'&&votes.includes(seat))}>{g.phase==='over'?(mode==='online'?(votes.includes(seat)?'Voted':'Vote for rematch')+' · '+votes.length+'/'+humanCount:'Play again'):'Deal next round'}</button></div>:mine?<div className={bidding?"actionbox bidActions":"actionbox"}>
 {bidding?<><label>Your bid<select value={choice||''} onChange={e=>B(e.target.value)}>{choices.map(b=><option key={b} value={b}>{b==='M'?'Misère (closed hand)':label(b)} · {value(b)} points</option>)}</select></label><button className="primary" disabled={!choice||busy} onClick={()=>send({type:'bid',bid:choice})}>Place bid</button><button disabled={busy} onClick={()=>send({type:'pass'})}>Pass</button></>:kitty?<><p>Choose three cards to discard ({sel.length}/3).</p>{!trump(g)&&g.hand.includes('X')&&!sel.includes('X')&&<label>Joker suit<select value={nom} onChange={e=>N(e.target.value)}><option value="">Unassigned</option>{suits.map(s=><option value={s} key={s}>{suitNames[s]}</option>)}</select></label>}<button className="primary" disabled={sel.length!==3||busy} onClick={()=>send({type:'discard',cards:sel,joker:sel.includes('X')?'':nom})}>Discard three</button></>:<>{jokerCall&&<label>Call a suit<select value={nom||calls(g)[0]} onChange={e=>N(e.target.value)}>{calls(g).map(s=><option key={s} value={s}>{suitNames[s]}</option>)}</select></label>}<button className="primary" disabled={!sel.length||busy} onClick={()=>send({type:'play',card:sel[0],call:nom||calls(g)[0]})}>{sel.length?'Play '+fmt(sel[0]):'Select a card'}</button></>}</div>:null}{bidding&&mine&&!g.options?.earlyMisere&&(!g.bid||parseInt(g.bid)===6)&&<p className="auctionHint">Regular Misère opens after a seven-trick bid.</p>}</section>
 {historyTab&&<History g={g} names={names} team={team} teamNames={teamNames} defaultTab={historyTab} close={()=>setHistoryTab(null)}/>}
 </main>
}
