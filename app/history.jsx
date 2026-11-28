'use client';
import React from 'react';
import {Tabs} from 'radix-ui';
import {label,seats,symbols} from '../game/engine.mjs';
import {Modal} from './modal';

function CardMark({card}){
 const suit=card.at(-1);
 return <span className={suit==='D'||suit==='H'?'redInk':''}>{card==='X'?'Joker':card.slice(0,-1)+symbols[suit]}</span>;
}

function BiddingHistory({auction,names,round}){
 if(!auction.length)return <p>The first bid will appear here.</p>;
 return <table>
   <caption className="srOnly">Round {round} bidding order</caption>
   <thead><tr><th scope="col">Turn</th><th scope="col">Player</th><th scope="col">Call</th></tr></thead>
   <tbody>{auction.map(({p,b},i)=><tr key={i}>
     <td>{i+1}</td><th scope="row">{names[p]} {names[p]!==seats[p]&&<small>{seats[p]}</small>}</th>
     <td className={b?'bidInk':'passInk'}>{b?label(b):'Pass'}</td>
   </tr>)}</tbody>
 </table>;
}

function TrickHistory({g,names}){
 const completed=g.tricks[0]+g.tricks[1];
 const records=g.playedTricks??(g.last?[{...g.last,number:completed}]:[]);
 if(!records.length)return <p>Completed tricks will appear here.</p>;
 return <ol className="trickLog">{records.map(({cards,w,number})=><li key={number}>
   <div className="trickTitle"><b>Trick {number}</b><span>Won by {names[w]}</span></div>
   <ul>{cards.map(({p,card})=><li key={p}><small>{names[p]}</small><strong><CardMark card={card}/></strong></li>)}</ul>
 </li>)}</ol>;
}

const signed=points=>points>0?'+'+points:points;

function ScoreHistory({entries=[],names,team,teamNames}){
 const teams=[team,1-team];
 if(!entries.length)return <p>Scores appear here after each completed round.</p>;
 return <table className="scoreLog">
   <caption className="srOnly">Round scores</caption>
   <thead><tr>
     <th scope="col">Round</th>
     {teams.map(i=><th scope="col" key={i}>{teamNames[i]}</th>)}
   </tr></thead>
   <tbody>{[...entries].reverse().map(({round,bid,bidder,ok,tricks,changes,totals})=><tr key={round}>
     <th scope="row">Round {round}<strong>{label(bid)}</strong><small>{names[bidder]} · {ok?'Made':'Failed'}</small></th>
     {teams.map(i=><td key={i}><strong>{totals[i]}</strong><small>{signed(changes[i])} pts · {tricks[i]} {tricks[i]===1?'trick':'tricks'}</small></td>)}
   </tr>)}</tbody>
 </table>;
}

export function History({g,names,team,teamNames,defaultTab,close}){
 return <Modal title="Table history" close={close} className="tableHistory">
   <Tabs.Root className="historyTabs" defaultValue={defaultTab}>
     <Tabs.List className="historyTabList" aria-label="History sections">
       <Tabs.Trigger value="auction">Bidding</Tabs.Trigger>
       <Tabs.Trigger value="tricks">Tricks</Tabs.Trigger>
       <Tabs.Trigger value="scores">Scores</Tabs.Trigger>
     </Tabs.List>
     <Tabs.Content value="auction">
       <h3>Round {g.round}</h3>
       <BiddingHistory auction={g.auction} names={names} round={g.round}/>
     </Tabs.Content>
     <Tabs.Content value="tricks">
       <h3>Round {g.round}</h3>
       <TrickHistory g={g} names={names}/>
     </Tabs.Content>
     <Tabs.Content value="scores">
       <ScoreHistory entries={g.roundScores} names={names} team={team} teamNames={teamNames}/>
     </Tabs.Content>
   </Tabs.Root>
 </Modal>;
}
