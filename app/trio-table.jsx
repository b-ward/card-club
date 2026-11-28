'use client';
import React,{useEffect,useState} from 'react';
import {Card,TurnStatus} from './table';
import {Icon} from './art';
import {Modal} from './modal';
import {symbols} from '../game/engine.mjs';
import {faceOf,fitsMeld,pointsFor,trioRank} from '../game/trio.mjs';
import {playSound} from './effects';

export function TrioRules(){
 return <div className="rules">
   <h3>The deal</h3><p>Two to five players get 12 cards each from two standard decks plus four jokers. Turn one card face up to start the discard pile.</p>
   <h3>Your turn</h3><p>Draw from the deck or take the top discard. To open, lay down two trios together. Each trio is three cards of one rank, regardless of suit. A joker can stand in for any rank, and each trio needs at least one natural card.</p>
   <h3>Build on trios</h3><p>After opening, including on the same turn, add matching cards or jokers to your own trios or anyone else’s. Keep one card to discard. When the deck runs out, the discards below the top card are shuffled into a fresh deck.</p>
   <h3>Going out and scoring</h3><p>Discard one card to end your turn. If it was your last card, you win the round. Everyone else adds up the points left in their hand. Cards 2–10 are worth face value, jacks 11, queens 12, kings 13, aces 20, and jokers 30. Lower totals are better. Keep playing rounds with the running score.</p>
 </div>;
}

function cardLabel(id){
 const face=faceOf(id);
 return face==='X'?'★':face.slice(0,-1)+symbols[face.at(-1)];
}

function TrioHand({hand,selected,staged,enabled,toggle}){
 const cards=[...hand].sort((a,b)=>pointsFor(a)-pointsFor(b)||faceOf(a).localeCompare(faceOf(b)));
 return <div className="trioHand">{cards.map(card=><div key={card} className={staged.includes(card)?'trioStaged':undefined}>
   <Card card={faceOf(card)} active={selected.includes(card)} disabled={!enabled||staged.includes(card)} onClick={()=>toggle(card)}/>
 </div>)}</div>;
}

function Scorecard({g,names,close}){
 return <Modal title="Trio scorecard" close={close} className="tableHistory bridgeScores">
   <p>Lower totals are better.</p>
   <table><thead><tr><th scope="col">Player</th><th scope="col">Total</th></tr></thead>
   <tbody>{names.map((name,i)=><tr key={i}><th scope="row">{name}</th><td>{g.scores[i]} pts</td></tr>)}</tbody></table>
   {g.history.length>0&&<table className="trioScoreHistory"><thead><tr><th scope="col">Round</th><th scope="col">Winner</th><th scope="col">Points added</th></tr></thead>
   <tbody>{[...g.history].reverse().map(({round,winner,penalties})=><tr key={round}><th scope="row">{round}</th><td>{names[winner]}</td>
     <td>{names.map((name,i)=><div key={i}>{name} {penalties[i]}</div>)}</td></tr>)}</tbody></table>}
 </Modal>;
}

export function TrioTable({g,names,seat,send,back,busy,room,sound}){
 const [history,show]=useState(false);
 const [picked,setPicked]=useState([]);
 const [first,setFirst]=useState([]);
 const [target,setTarget]=useState(null);
 const mine=g.turn===seat, ended=g.phase==='round', drawing=g.phase==='draw';
 const canPlay=mine&&g.phase==='play', opened=g.opened[seat];
 const selected=picked.filter(card=>g.hand.includes(card));
 const staged=first.every(card=>g.hand.includes(card))?first:[];
 const selectedRank=trioRank(selected);
 const matching=meld=>selected.length>0&&selected.every(card=>fitsMeld(card,meld));
 const canLay=canPlay&&opened&&selected.length<g.hand.length;
 const canAdd=canLay&&g.melds[target]&&matching(g.melds[target]);
 const player=i=>i===seat?'You':names[i];
 const whoWon=g.winner===seat?'You won the round':names[g.winner]+' won the round';

 useEffect(()=>{setPicked([]);setFirst([]);setTarget(null)},[g.dealId,g.turn,g.phase]);
 useEffect(()=>{if(sound)playSound('deal')},[g.dealId]);

 function toggle(card){
   setTarget(null);
   setPicked(old=>old.includes(card)?old.filter(id=>id!==card):opened||old.length<3?[...old,card]:[...old.slice(1),card]);
 }
 function play(action){
   send(action);
   setPicked([]);
   setFirst([]);
   setTarget(null);
 }

 return <main className="gamemain trioGame">
   <div className="gamebar"><button className="quiet" onClick={back}><Icon name="exit" size={16}/> Lobby</button><b>Trio</b><span>{room?'Room '+room:'Practice'}</span></div>
   <div className="bridgeRoster">{names.map((name,i)=><button key={i} onClick={()=>show(true)} className={!ended&&g.turn===i?'toAct':''} aria-haspopup="dialog">
     <strong>{player(i)}</strong><b>{g.scores[i]} pts</b><small>{g.counts[i]} cards{g.opened[i]?' · Open':''}</small>
   </button>)}</div>
   <section className="bridgeFelt trioFelt">
     <div className="bridgeDeal"><span>Round {g.round}</span><button className="quiet" onClick={()=>show(true)}><Icon name="book" size={15}/> Scorecard</button></div>
     <TurnStatus active={mine&&!ended}>{ended?whoWon:mine?drawing?'Your turn · Draw a card':opened?'Your turn · Add cards or discard':'Your turn · Lay two trios or discard':names[g.turn]+'’s turn'}</TurnStatus>
     <div className="trioPiles">
       <div><button className="trioStock" disabled={busy||!mine||!drawing||!g.canDrawStock} onClick={()=>send({type:'draw',from:'stock'})} aria-label="Draw from deck"><span aria-hidden="true">♣</span></button>
         <small>{g.stockCount?'Deck · '+g.stockCount:g.canDrawStock?'Deck · Reshuffle':'Deck empty'}</small></div>
       <div>{g.top?<Card card={faceOf(g.top)} disabled={busy||!mine||!drawing} onClick={()=>send({type:'draw',from:'discard'})} actionLabel="Take top discard"/>:<div className="trioEmptyPile" aria-label="Discard pile empty"/>}
         <small>Discard pile</small></div>
     </div>
     {g.melds.length>0&&<div className="trioMelds" aria-label="Trios on the table">
       {g.melds.map((meld,i)=><button key={i} disabled={busy||!canLay||!matching(meld)} aria-pressed={target===i} onClick={()=>setTarget(i)}>
         <strong>{player(meld.owner)} · {meld.rank}s</strong>
         <span className="trioMeldCards">{meld.cards.map(card=><span key={card} className={/[HD]$/.test(faceOf(card))?'redInk':undefined}>{cardLabel(card)}</span>)}</span>
       </button>)}
     </div>}
   </section>
   <section className={'playPanel trioPanel'+(mine&&!ended?' yourMove':'')}>
     {ended?<><h2>Round {g.round} scores</h2><ul className="trioTally">{g.history.at(-1).penalties.map((points,i)=><li key={i}>
       <strong>{player(i)}</strong><span>{g.remaining[i].map(cardLabel).join('  ')||'Hand empty'}</span><b>+{points} pts</b>
     </li>)}</ul>
     {seat===0?<button className="primary" disabled={busy} onClick={()=>send({type:'next'})}>Deal next round</button>:<p>Waiting for {names[0]} to deal the next round.</p>}</>:<>
       <div className="handhead"><h2>Your hand</h2><span>{g.hand.length} cards</span></div>
       <TrioHand hand={g.hand} selected={selected} staged={staged} enabled={canPlay&&!busy} toggle={toggle}/>
       {canPlay&&<div className="trioActions">
         {staged.length>0&&<p>First trio ready · {staged.map(cardLabel).join('  ')}. Select your second trio.</p>}
         {!opened&&!staged.length&&<p>Select three cards of the same rank or a card to discard. Jokers are wild.</p>}
         {opened&&<p>{canAdd?'Add to '+player(g.melds[target].owner)+' · '+g.melds[target].rank+'s.':canLay&&g.melds.some(matching)?'Choose a highlighted trio to add your cards.':'Select matching cards to add, or one card to discard.'}</p>}
         <div className="actionbox">
           {!opened&&<button className="primary" disabled={busy||!selectedRank||g.hand.length<=6} onClick={()=>staged.length?play({type:'open',groups:[staged,selected]}):(setFirst(selected),setPicked([]))}>{staged.length?'Lay both trios':'Set first trio'}</button>}
           {opened&&<button className="primary" disabled={busy||!canAdd} onClick={()=>play({type:'lay',meld:target,cards:selected})}>Add to trio</button>}
           <button disabled={busy||selected.length!==1||staged.length>0} onClick={()=>play({type:'discard',card:selected[0]})}>{g.hand.length===1?'Discard and go out':'Discard card'}</button>
           {(selected.length>0||staged.length>0)&&<button className="quiet" onClick={()=>{setPicked([]);setFirst([]);setTarget(null)}}>Clear</button>}
         </div>
       </div>}
     </>}
   </section>
   {history&&<Scorecard g={g} names={names} close={()=>show(false)}/>}
 </main>;
}
