'use client';
import React,{useState,useEffect} from 'react';
import {Card,TurnStatus} from './table';
import {Icon} from './art';
import {Modal} from './modal';
import {bidChoices,isHeadsUp,openingSeat} from '../game/bridge.mjs';
import {suitNames} from '../game/engine.mjs';
import {playSound} from './effects';

export function BridgeRules(){
 return <div className="rules"><h3>The deal</h3><p>Each player plays for themselves. Start with one card each, add one per round up to ten, then count back down to one. A dealer is chosen at random each round. A card turned up from the remaining deck sets trumps. With Heads Up enabled for round one, each player can see everyone else’s card and plays their own face down.</p><h3>Call your tricks</h3><p>Starting left of the dealer, each player predicts how many tricks they will take. The dealer bids last and must leave the total bids either above or below the number of tricks available.</p><h3>Play the hand</h3><p>The first bidder leads. Follow the suit led whenever you can. Otherwise play any card. The highest trump wins, or the highest card of the led suit if nobody trumps. Aces are high. The winner leads next.</p><h3>Keep score</h3><p>An exact bid earns 10 plus the bid squared. Calling zero and taking none earns 10. Calling five and taking five earns 35. A missed bid loses the square of the difference, whether you take too few or too many tricks. Bid four and take two or six to lose four points. Highest score after 19 rounds wins, with ties shared.</p></div>
}
const signed = points => points>0?'+'+points:points<0?'−'+Math.abs(points):'0';

export function BridgeTable({g,names,seat,send,back,busy,room,votes,sound}){
 const [history,show]=useState(false);
 const [choice,setChoice]=useState(null);
 const mine=g.turn===seat, bidding=g.phase==='bid',end=['round','over'].includes(g.phase);
 const choices=bidding?bidChoices(g):[], chosen=choices.includes(choice)?choice:choices[0];
 const shown=g.trick.length?g.trick:g.last?.cards||[];
 const first=openingSeat(g), headsUp=isHeadsUp(g);
 const showHeadsUp=headsUp&&!end;
 const visibleCards=showHeadsUp?g.faceUp.flatMap((card,p)=>card?[{p,card,faceUp:true}]:[]):[];
 const tableCards=[...shown,...visibleCards];
 const firstBid=g.bids[first];
 const opener=first===seat?'You':names[first];
 const openingLead=bidding||(!g.trick.length&&!g.last);
 const winners=names.filter((_,i)=>g.scores[i]===Math.max(...g.scores));
 const endTitle=g.phase==='over'?(winners.length===1?winners[0]+' won the game':winners.join(' & ')+' tied for first'):'Round complete';
 useEffect(()=>{setChoice(null);if(sound)playSound('deal')},[g.dealId,g.round]);
 return <main className={'gamemain bridgeGame'+(headsUp?' bridgeHeadsUp':'')}><div className="gamebar"><button className="quiet" onClick={back}><Icon name="exit" size={16}/> Lobby</button><b>German Bridge</b><span>{room?'Room '+room:'Practice'}</span></div>
 <div className="bridgeRoster">{names.map((name,i)=><button key={i} onClick={()=>show(true)} className={!end&&g.turn===i?'toAct':''} aria-haspopup="dialog"><strong>{name}{i===seat&&name!=='You'?' (you)':''}</strong><b>{g.scores[i]} pts</b><small>Bid {g.bids[i]??'—'} · Won {g.taken[i]}</small></button>)}</div>
 <section className="bridgeFelt"><div className="bridgeDeal"><span>Round {g.round} / 19</span><span>{g.size} {g.size===1?'card':'cards'} each</span></div>
 <div className="bridgeOpening">
   <div><span>First bid</span><strong>{opener}{firstBid===null?'':' · '+firstBid}</strong></div>
   <div><span>{openingLead?'Leads the first trick':'First trick lead'}</span><strong>{opener}</strong></div>
 </div>
 <div className="bridgeCenter"><aside><small>Trump</small><Card card={g.upcard} disabled/><span>{suitNames[g.upcard.at(-1)]}</span></aside>
 <div className="bridgeTrick">{tableCards.length?<div className="bridgePlays">{tableCards.map(({p,card,faceUp})=><div key={p} className={faceUp?'bridgeVisibleCard':undefined} role="group" aria-label={names[p]+(faceUp?', card in hand':', card played')}><Card card={card} disabled/><small>{names[p]}</small></div>)}</div>:<div className="stack"><i/><i/><i>♣</i></div>}
 {!g.trick.length&&g.last&&!end&&<small>{names[g.last.winner]} won the trick</small>}
 <TurnStatus active={!end&&mine}>{end?endTitle:mine
   ?'Your turn · '+(bidding?'Place your bid':headsUp?'Play your card':openingLead?'Lead a card':'Play a card')
   :names[g.turn]+(bidding?' is bidding':openingLead?' leads the first trick':' to play')}</TurnStatus></div></div>
 </section>
 <div className="tablemeta"><span>Dealer · {names[g.dealer]}</span><span>Total bid · {g.bids.reduce((a,b)=>a+b,0)} / {g.size}</span><button className="historyTrigger quiet" onClick={()=>show(true)}><Icon name="book" size={15}/> Scorecard</button></div>
 <section className={'playPanel'+(!end&&mine?' yourMove':'')}>{end?<><h2>{endTitle}</h2><p>You bid {g.bids[seat]} and took {g.taken[seat]}. <strong>{signed(g.history.at(-1).points[seat])} points</strong></p><button className="primary" disabled={busy||(g.phase==='over'&&room&&votes.includes(seat))} onClick={()=>send(g.phase==='over'?{type:'rematch',dealId:g.dealId}:{type:'next'})}>{g.phase==='round'?'Deal next round':room?'Vote for rematch · '+votes.length+'/'+names.length:'Play again'}</button></>:<><div className="handhead"><h2>{headsUp?<>
   {(bidding||!g.trick.some(({p})=>p===seat))&&<span className="bridgeCardBack" aria-hidden="true">♣</span>}
   Your face-down card
 </>:'Your hand'}</h2><span>{bidding?'Bidding':g.taken[seat]+' won / '+g.bids[seat]+' bid'}</span></div>{headsUp?
   g.canPlayBlind&&<button className="primary bridgePlayBlind" disabled={busy} onClick={()=>send({type:'play-blind'})}>Play face-down card</button>:
 <div className="hand">{g.hand.map((card,i)=><div key={card} className={i&&card.at(-1)!==g.hand[i-1].at(-1)?'suitBreak':''}><Card card={card} disabled={busy||!g.legal.includes(card)} onClick={()=>send({type:'play',card})}/></div>)}</div>}
 {mine&&bidding?<><div className="actionbox bidActions"><label>Your bid<select value={chosen} onChange={e=>setChoice(Number(e.target.value))}>{choices.map(i=><option key={i} value={i}>{i} {i===1?'trick':'tricks'}</option>)}</select></label><button className="primary" disabled={busy} onClick={()=>send({type:'bid',bid:chosen})}>Place bid</button></div>{choices.length<=g.size&&<p>The last bid must leave the total above or below {g.size}.</p>}</>:mine&&!g.canPlayBlind&&g.trick.length>0?<p className="waitline">Follow {suitNames[g.trick[0].card.at(-1)]} if you can.</p>:null}</>}</section>
 {history&&<Modal title="German Bridge scorecard" close={()=>show(false)} className="tableHistory"><div className="bridgeScores"><table><thead><tr><th>Player</th><th>Bid</th><th>Won</th><th>Points</th></tr></thead>{[...g.history].reverse().map(h=><tbody key={h.round}><tr><th colSpan="4">Round {h.round} · {h.size} {h.size===1?'card':'cards'}</th></tr>{names.map((n,i)=><tr key={i}><td>{n}</td><td>{h.bids[i]}</td><td>{h.taken[i]}</td><td>{signed(h.points[i])}</td></tr>)}</tbody>)}</table>{!g.history.length&&<p>Scores appear after the first round.</p>}</div></Modal>}</main>
}
