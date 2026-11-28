// @ts-nocheck
'use client';
import React,{useEffect,useRef,useState} from 'react';
import {Header,Lobby} from './art';
import {Invite} from './invite';
import {inviteCode} from '../game/invites.mjs';
import {gameId,gameTitles} from '../game/catalog.mjs';
import * as trioGame from '../game/trio.mjs';
import {TrioTable,TrioRules} from './trio-table';
import {Options} from './options';
import {unlockAudio,playSound} from './effects';
import {Table} from './table';
import {Modal} from './modal';
import {act,bot,deal,gameOptions,seats,view} from '../game/engine.mjs';
function read(k){try{return JSON.parse(localStorage.getItem(k)||'null')}catch{return null}}
async function roomApi(base,path,token,body,signal){
 const r=await fetch(base+path,{method:body?'POST':'GET',headers:{...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined,cache:'no-store',signal});
 if(r.status===204)return null;const data=await r.json();if(!r.ok)throw Error(data.error||'Request failed.');return data;
}
import * as bridgeGame from '../game/bridge.mjs';
import {BridgeTable,BridgeRules} from './bridge-table';
export default function Page(){
 const [game,select]=useState(null);
 useEffect(()=>{const q=new URL(location.href).searchParams;
 select(gameId(q.has('room')?q.get('game'):localStorage.getItem('club-game')))},[]);
 function choose(id){localStorage.setItem('club-game',id);select(id)}
 return game?<Club key={game} game={game} choose={choose}/>:<main aria-label="Loading card table"/>;
}
function Club({game,choose}){
 const bridge=game==='bridge', trio=game==='trio', fiveSeats=bridge||trio;
 const title=gameTitles[game];
 const prefix=game+'-';
 const api=(...args)=>roomApi(game==='500'?'/api/rooms':'/api/'+game+'-rooms',...args);
 const [players,setPlayers]=useState(4);
 const engine=trio?trioGame:bridge?bridgeGame:{act,bot,deal,view};
 const [mode,M]=useState('lobby'),[modal,A]=useState(''),[raw,G]=useState(null),[room,U]=useState(null),[remote,V]=useState(null),[saved,Y]=useState(null),[tab,T]=useState('create'),[name,H]=useState(''),[code,C]=useState(''),[err,E]=useState(''),[busy,B]=useState(false),[sound,S]=useState(false);
 useEffect(()=>{if(import.meta.env.PROD&&'serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{});},[]);
 const [invitedRoom,setInvitedRoom]=useState('');
 const [options,setOptions]=useState(()=>trio?{}:bridge?bridgeGame.gameOptions():gameOptions());
 const version=useRef(0),active=useRef(null),locked=useRef(false);
 function onlineState(data){if(data&&data.version>=version.current){version.current=data.version;V(data)}}
 function clearInvite(){const u=new URL(location.href);if(u.searchParams.has('room')){u.searchParams.delete('room');u.searchParams.delete('game');history.replaceState(history.state,'',u)}}
 function closeOnline(){A('');E('');setInvitedRoom('');clearInvite()}
 function enterRoom(cred,data){localStorage.setItem('club-game',game);clearInvite();setInvitedRoom('');localStorage.setItem(prefix+'room-'+cred.code,JSON.stringify(cred));active.current=cred.code;version.current=0;U(cred);onlineState(data);M('online');Y(cred);localStorage.setItem(prefix+'seat',JSON.stringify(cred));localStorage.setItem(prefix+'active','online');A('')}
 useEffect(()=>{Y(read(prefix+'seat'));S(!!read('500-sound'));const last=localStorage.getItem(prefix+'active');
 const incoming=inviteCode(location.href);
 if(new URL(location.href).searchParams.has('room')){
   T('join');C(incoming||'');setInvitedRoom(incoming||'');A('online');
   if(!incoming){E('This invite has an invalid room code. Enter the six-character code to join.');return}
   const prior=read(prefix+'room-'+incoming)||read(prefix+'seat');
   if(prior?.code===incoming)api('/'+incoming,prior.token).then(d=>enterRoom(prior,d)).catch(()=>E('Enter your name to join this table.'));
   return;
 }
 if(last==='online'){const c=read(prefix+'seat');if(c)api('/'+c.code,c.token).then(d=>enterRoom(c,d)).catch(e=>E(e.message))}
 else if(last==='practice'){const g=read(prefix+'practice');if(g){if(fiveSeats)setPlayers(g.scores.length);G(g);M('practice')}}},[]);
 useEffect(()=>{if(raw&&mode==='practice')localStorage.setItem(prefix+mode,JSON.stringify(raw))},[raw,mode]);
 useEffect(()=>{if(mode!=='online'||!room)return;let alive=true,t;const abort=new AbortController();
 async function poll(){try{const d=await api('/'+room.code+'?v='+version.current,room.token,null,abort.signal);if(alive){onlineState(d);E(v=>v==='Reconnecting to the table…'?'':v)}}catch{if(alive)E('Reconnecting to the table…')}finally{if(alive)t=setTimeout(poll,document.hidden?4000:900)}}poll();return ()=>{alive=false;abort.abort();clearTimeout(t)}},[room,mode]);
 useEffect(()=>{if(mode!=='practice'||!raw||raw.turn===0||!(trio?raw.phase==='draw':['bid','kitty','play'].includes(raw.phase)))return;
 const t=setTimeout(()=>{try{G(trio?trioGame.playCpu(structuredClone(raw)):engine.act(structuredClone(raw),raw.turn,engine.bot(raw)))}catch(e){E(e.message)}},raw.phase==='play'&&raw.last&&!raw.trick.length?1900:1150);return ()=>clearTimeout(t)},[mode,raw]);
 function tone(force=sound){if(force){unlockAudio();playSound('tap')}}
 useEffect(()=>{if(!sound)return;window.addEventListener('pointerdown',unlockAudio);window.addEventListener('keydown',unlockAudio);return ()=>{window.removeEventListener('pointerdown',unlockAudio);window.removeEventListener('keydown',unlockAudio)}},[sound]);
 function back(){clearInvite();active.current=null;M('lobby');A('');E('');localStorage.removeItem(prefix+'active')}
 function requestLobby(){if(table)A('leave');else back()}
 function start(m){E('');tone();if(m==='online'){A('online');return}A(m)}
 function localDeal(opts){A('');tone();const g=trio?trioGame.deal(players):bridge?bridgeGame.deal(players,undefined,opts):deal({options:opts});G(g);M('practice');localStorage.setItem(prefix+'active','practice')}
 async function enter(action){if(locked.current)return;locked.current=true;B(true);E('');
 try{if(action==='resume'){enterRoom(saved,await api('/'+saved.code,saved.token));return}
 const d=await api(action==='create'?'':'/'+code.trim().toUpperCase()+'/join',null,{name,options:action==='create'?options:undefined});enterRoom({code:d.code,token:d.token},d)}catch(e){E(e.message)}finally{locked.current=false;B(false)}}
 async function send(a){if(locked.current)return;E('');tone();
 if(mode==='online'){locked.current=true;B(true);try{const d=await api('/'+room.code+'/action',room.token,{version:version.current,action:a});if(active.current===room.code)onlineState(d)}catch(e){E(e.message)}finally{locked.current=false;B(false)}}
 else{if(a.type==='rematch'&&raw.phase==='over'){localDeal(raw.options);return}try{G(engine.act(structuredClone(raw),0,a))}catch(e){E(e.message)}}}
 const table=mode==='online'?remote?.game:raw?engine.view(raw,0):null;
 const seated=remote?.names.length??0;
 const host=remote?.seat===0;
 const cpuCount=4-seated;
 const inviteFilled=invitedRoom!==''&&code===invitedRoom;
 const names=mode==='online'?remote?.names:trio?['You','CPU 1','CPU 2','CPU 3','CPU 4'].slice(0,raw?.scores.length):bridge?['You','West','North','East','South'].slice(0,raw?.scores.length):['You','West','North','East'];
 return <><Header rules={()=>A('rules')} sound={sound} toggle={()=>{S(!sound);localStorage.setItem('500-sound',JSON.stringify(!sound));tone(!sound)}} home={requestLobby}/>{err&&modal!=='online'&&<p role="alert" className="error">{err}</p>}
 {mode==='lobby'?<Lobby start={start} game={game} choose={choose}/>:table&&trio?<TrioTable g={table} names={names} seat={mode==='online'?remote.seat:0} send={send} back={requestLobby} busy={busy} room={mode==='online'?room?.code:null} sound={sound}/>:table&&bridge?<BridgeTable g={table} names={names} seat={mode==='online'?remote.seat:0} send={send} back={requestLobby} busy={busy} room={mode==='online'?room?.code:null} votes={remote?.votes||[]} sound={sound}/>:table?<Table g={table} names={names} seat={mode==='online'?remote.seat:0} mode={mode} send={send} back={requestLobby} busy={busy} room={room?.code} sound={sound} votes={remote?.votes||[]} humanCount={remote?.humanCount??4}/>:<main className="waiting"><div className="waitHeading"><span className="roomLabel">{title.toUpperCase()} · PRIVATE TABLE</span><h1>{host?'Your private room':'You’re in the room'}</h1><p>{host?'Share the invite link or room code so friends can join.':'Stay here. The game will open automatically when it starts.'}</p></div><div className="roomTicket"><span>ROOM CODE</span><strong className="roomcode">{room?.code}</strong><Invite code={room?.code} game={game}/></div><h3>At the table <small>{remote?.names.length} / {fiveSeats?5:4}</small></h3><ul className="roster">{(fiveSeats?['Host','Seat 2','Seat 3','Seat 4','Seat 5']:seats).map((s,i)=><li key={s}><b>{s}</b><span>{remote?.names[i]||'Open seat'}</span></li>)}</ul>{bridge&&remote?.options?.headsUp&&<p>Heads Up is on for the first round.</p>}{host?<div className="startRoom">
 <p role="status">{seated<2?(fiveSeats?'One more player is needed to start.':'Invite at least one friend. CPUs fill any empty seats when you start.'):(fiveSeats?'Start when everyone is here.':'Start with '+cpuCount+' CPU '+(cpuCount===1?'player':'players')+' or wait for more friends.')}</p>
 <button className="primary" disabled={busy||seated<2} onClick={()=>send({type:'start'})}>{seated>=2&&!fiveSeats?'Start with '+cpuCount+' '+(cpuCount===1?'CPU':'CPUs'):'Start game'}</button>
 </div>:<p role="status">Waiting for {remote?.names[0]||'the host'} to start.</p>}<button className="quiet" onClick={back}>Back to lobby</button></main>}
 {modal==='practice'&&<Modal title="Practice game" close={()=>A('')}>{fiveSeats?<label>Players, including you<select value={players} onChange={e=>setPlayers(Number(e.target.value))}>{[2,3,4,5].map(n=><option key={n}>{n}</option>)}</select></label>:null}{!trio&&<Options options={options} change={setOptions} bridge={bridge}/>}<button className="primary" onClick={()=>localDeal(options)}>Deal first round</button></Modal>}
 {modal==='online'&&<Modal title={title+' online'} close={closeOnline}><div className="tabs">{['create','join'].map(x=><button key={x} className={tab===x?'chosen':''} aria-pressed={tab===x} onClick={()=>{T(x);E('')}}>{x==='create'?'Create room':'Join a room'}</button>)}</div><form onSubmit={e=>{e.preventDefault();enter(tab)}}>
 {tab==='join'&&<p className="joinHelp">{inviteFilled?'Your invite already includes the room code. Enter your name and tap Join room.':'Enter your name and the six-character code from the host.'}</p>}
 <label>Your name<input value={name} required maxLength={24} placeholder="Enter your name" autoComplete="nickname" onChange={e=>H(e.target.value)}/></label>
 {tab==='create'?(!trio&&<Options options={options} change={setOptions} bridge={bridge}/>):<label>Room code<input value={code} required minLength={6} maxLength={6} autoCapitalize="characters" autoCorrect="off" spellCheck={false} placeholder="ABC123" onChange={e=>C(e.target.value.toUpperCase())}/></label>}{err&&<p role="alert" className="error">{err}</p>}<button className="primary" disabled={busy}>{busy?'Connecting…':tab==='join'?'Join room':'Create private room'}</button></form>{saved&&<button disabled={busy} onClick={()=>enter('resume')}>Resume room {saved.code}</button>}</Modal>}

 {modal==='leave'&&<Modal title="Leave this game?" close={()=>A('')}><p>Are you sure you want to return to the lobby?</p><div className="leaveActions"><button onClick={()=>A('')}>Stay in game</button><button onClick={back}>Leave game</button></div></Modal>}
 {modal==='rules'&&bridge&&<Modal title="German Bridge rules" close={()=>A('')}><BridgeRules/></Modal>}
 {modal==='rules'&&trio&&<Modal title="Trio rulebook" close={()=>A('')}><TrioRules/></Modal>}
 {modal==='rules'&&!fiveSeats&&<Modal title="500 rulebook" close={()=>A('')}><div className="rules"><h3>The deal</h3><p>Partners sit opposite. A 43-card deck gives each player ten cards and leaves three in the kitty. A dealer is chosen at random for each deal. The player to their left bids first.</p><h3>The auction</h3><p>Bid six to ten tricks. At each level the order is spades, clubs, diamonds, hearts, then no trumps. A pass lasts for the auction. Four passes trigger a fresh deal.</p><h3>Misère</h3><p>Win zero tricks while your partner sits out. In regular Misère, your hand stays private. It ranks below eight spades and opens after a seven-trick bid unless the table allows it earlier. Open Misère ranks between ten diamonds and ten hearts and reveals your hand after trick one.</p><h3>Playing the hand</h3><p>The declarer picks up the kitty, discards three and leads. Follow suit whenever possible. The joker, right bower and same-colour left bower are the three highest trumps. The left bower belongs to trumps.</p><h3>No-trump joker</h3><p>The declarer may assign the joker a suit before play. An unassigned joker wins when played. Follow suit first. When void in misère, you must play it. When leading it, call a suit that has yet to be led. On the last trick any suit may be called if all four have been led.</p><h3>Scoring</h3><p>Make your bid to gain its value, or lose that value for falling short. A ten-trick sweep earns at least 250. By default, defenders earn ten per trick except in misère. The table can limit defensive points to failed contracts and turn off the sweep bonus. Make a contract to go out at 500 or more. Reaching −500 loses the game.</p><a href="https://www.pagat.com/euchre/500.html" target="_blank" rel="noreferrer">Australian four-handed rules · Pagat</a></div></Modal>}</>
}
