import React from 'react';
import {gameIds,gameTitles} from '../game/catalog.mjs';
export function Icon({name,size=21}){
 const paths={users:<><circle cx="9" cy="8" r="3"/><path d="M2 20v-2a6 6 0 0 1 12 0v2m2-15a3 3 0 0 1 0 6m1 3a5 5 0 0 1 5 5"/></>,bot:<><rect x="3" y="7" width="18" height="13" rx="3"/><path d="M12 3v4M6 20v2m12-2v2M1 13h2m18 0h2m-14 1v-2m6 2v-2m-5 5h4"/><circle cx="12" cy="3" r="1"/></>,sliders:<><path d="M4 5h7m4 0h5M4 12h2m4 0h10M4 19h10m4 0h2"/><circle cx="13" cy="5" r="2"/><circle cx="8" cy="12" r="2"/><circle cx="16" cy="19" r="2"/></>,book:<><path d="M12 6C8 3 5 4 2 4v14c4-1 7-1 10 2 3-3 6-3 10-2V4c-3 0-6-1-10 2v14"/></>,volume:<><path d="M3 9h4l5-4v14l-5-4H3Zm13-1a7 7 0 0 1 0 8m3-11a11 11 0 0 1 0 14"/></>,mute:<><path d="M3 9h4l5-4v14l-5-4H3Zm14 1 5 5m0-5-5 5"/></>,close:<path d="m6 6 12 12M18 6 6 18"/>,exit:<><path d="m10 5-7 7 7 7M4 12h16"/></>};
 return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>
}
export function ClubMark(){return <span className="brandMark" aria-hidden="true"><i/><b>♣</b></span>}
export function Fan(){
 return <div className="fan" aria-hidden="true"><i className="glint g1">✦</i><i className="glint g2">✧</i><i className="glint g3">✦</i>
 {['nine','king','ace'].map((c,i)=><div className={'heroCard '+c} key={c}><div className="cardInset"/><b className="corner">{['9','K','A'][i]}<small>{['♦','♥','♠'][i]}</small></b>
 {i===0?<div className="pipgrid">{Array.from({length:9},(_,j)=><i key={j}>♦</i>)}</div>:i===1?<img src="/king.svg" alt=""/>:<div className="aceMedal"><svg viewBox="0 0 120 140"><g fill="none" stroke="#977844" strokeWidth="1">{Array.from({length:24},(_,i)=><path key={i} transform={'rotate('+i*15+' 60 70)'} d="M60 7v9m0 4v2"/>)}</g><path fill="#173b33" d="M60 25C49 43 22 57 22 76c0 19 24 27 35 8-2 11-5 16-12 22h30c-8-6-11-12-12-22 12 19 35 11 35-8 0-19-26-33-38-51Z"/><path d="M60 40c-5 9-24 23-26 32" fill="none" stroke="#c5ad70" strokeWidth="2"/><text x="60" y="80" textAnchor="middle" fill="#f4e7c4" fontFamily="Georgia" fontSize="19" fontStyle="italic" fontWeight="bold">♣</text></svg></div>}
 <b className="corner lower">{['9','K','A'][i]}<small>{['♦','♥','♠'][i]}</small></b></div>)}</div>
}
function BridgeCards(){
 return <div className="fan bridgeCards" aria-hidden="true">
   <div className="heroCard bridgeBack"><div className="cardInset"/><span>♦</span></div>
   <div className="heroCard bridgeUpcard">
     <div className="cardInset"/>
     <b className="corner">5<small>♥</small></b>
     <div className="bridgePips">{Array.from({length:5},(_,i)=><span key={i}>♥</span>)}</div>
     <b className="corner lower">5<small>♥</small></b>
   </div>
 </div>
}
function TrioCards(){
 return <div className="fan" aria-hidden="true">{['♣','♦','♠'].map((suit,i)=><div className={'heroCard trioHeroCard trioHero'+i} key={suit}>
   <div className="cardInset"/><b className="corner">8<small>{suit}</small></b>
   <div className="trioHeroPips">{Array.from({length:8},(_,pip)=><span key={pip}>{suit}</span>)}</div>
   <b className="corner lower">8<small>{suit}</small></b>
 </div>)}</div>
}
export function Header({rules,sound,toggle,home}){
 return <header><div className="topinner"><button className="brand" onClick={home}><ClubMark/>Card Club</button><div className="topright"><button className="rulelink" onClick={rules}><Icon name="book" size={17}/> Rulebook</button><i/><button className="sound" onClick={toggle} aria-label={sound?'Mute sound':'Enable sound'} aria-pressed={sound}><Icon name={sound?'volume':'mute'} size={18}/></button></div></div></header>
}
const modes=[
 ['online','♠','Multiplayer','Play with one to three friends. CPUs fill empty seats.','Play online'],
 ['practice','♥','Practice','Play a hand with three computer players.','Start practice']
];
export function Lobby({start,game,choose}){
 const bridge=game==='bridge', trio=game==='trio';
 return <main className="clubhouse">
   <nav className="gamePicker" aria-label="Choose a game">{gameIds.map(id=><button key={id} aria-pressed={game===id} onClick={()=>choose(id)}>{gameTitles[id]}</button>)}</nav>
   <section className="masthead"><div className="titleBlock"><h1>{gameTitles[game]}</h1><div className="houseRules">{bridge||trio?'2–5 players':'Four players'} <i>·</i> {trio?'Two trios to open':bridge?'19 rounds':'First to 500'}</div></div>{trio?<TrioCards/>:bridge?<BridgeCards/>:<Fan/>}</section>
   <section className="tableList"><h2>Choose a table</h2>{modes.map(([id,symbol,title,desc,cta])=><article key={id} className="modeRow">
     <span aria-hidden="true" className={'rowSuit '+id}>{symbol}</span><div><h3>{title}</h3><p>{bridge||trio?(id==='online'?'Open a private table for two to five players.':'Take on one to four computer players.'):desc}</p></div>
     <button className={id==='online'?'primary':''} onClick={()=>start(id)}>{cta}</button>
   </article>)}</section>
 </main>
}
