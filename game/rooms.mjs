import {deal,act,bot,view,gameOptions,seats} from './engine.mjs';
import * as bridge from './bridge.mjs';
import * as trio from './trio.mjs';
const games={
  '500':{deal:(_count,options)=>deal({options}),act,view,gameOptions,maxPlayers:4},
  bridge:{...bridge,deal:(count,options)=>bridge.deal(count,undefined,options),maxPlayers:5},
  trio:{...trio,gameOptions:()=>({})}
};
const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store','Vary':'Authorization'}});
const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function code(){return Array.from(crypto.getRandomValues(new Uint8Array(6)),n=>alphabet[n%32]).join('')}
async function digest(token){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))),n=>n.toString(16).padStart(2,'0')).join('')}
const isCpuTurn=room=>room.players[room.game?.turn]?.cpu&&['bid','kitty','play'].includes(room.game.phase);
function scheduleCpu(room){
  if(!isCpuTurn(room)){delete room.cpuDue;return}
  const g=room.game;
  room.cpuDue=Date.now()+(g.phase==='play'&&g.last&&!g.trick.length?1900:1150);
}
function snapshot(room,p,version,engine){return {votes:room.votes||[],humanCount:room.players.filter(x=>!x.cpu).length,options:engine.gameOptions(room.options),names:room.players.map(x=>x.name),seat:p,version,game:room.game?engine.view(room.game,p):null}}
export async function rooms(request,db){
  const method=request.method,url=new URL(request.url),path=url.pathname.split('/').filter(Boolean),id=path[2],op=path[3];
  const gameId=path[1]==='trio-rooms'?'trio':path[1]==='bridge-rooms'?'bridge':'500';
  const is500=gameId==='500', engine=games[gameId];
  try {
    if(!db) return json({error:'Room storage is unavailable.'},503);
    const body=method==='POST'?await request.json():{};
    const creating=method==='POST'&&!id,joining=method==='POST'&&op==='join';
    let person,token;
    if(creating||joining){
      const name=typeof body.name==='string'?body.name.trim():'';
      if(!name||name.length>24)return json({error:'Enter a name of 1–24 characters.'},400);
      token=crypto.randomUUID();person={name,key:await digest(token)};
    }
    if(creating){
      const room={gameId,players:[person],game:null,options:engine.gameOptions(body.options)};
      for(let i=0;i<5;i++){
        const c=code(),r=await db.prepare('INSERT OR IGNORE INTO rooms (code,version,data) VALUES (?,1,?)').bind(c,JSON.stringify(room)).run();
        if(r.meta.changes)return json({code:c,token,...snapshot(room,0,1,engine)},201);
      }
      return json({error:'Please try creating the room again.'},503);
    }
    if(!id||!/^\w{6}$/.test(id))return json({error:'Enter a six-character room code.'},400);
    const key=joining?null:await digest((request.headers.get('Authorization')||'').replace(/^Bearer /,''));
    for(let retry=0;retry<5;retry++){
      const row=await db.prepare('SELECT version,data FROM rooms WHERE code=?').bind(id).first();
      const room=row&&JSON.parse(row.data);
      if(!room || (room.gameId??(room.bridge?'bridge':'500'))!==gameId)return json({error:'Room not found. Check the code.'},404);
      let p=room.players.findIndex(x=>x.key===key);
      if(joining){
        if(room.game)return json({error:'This game has started.'},409);
        if(room.players.length>=engine.maxPlayers)return json({error:'All seats are taken.'},409);
        p=room.players.length;
        room.players.push(person);
        if(is500&&room.players.length===4)room.game=engine.deal(room.players.length,room.options);
      }else{
        if(p<0)return json({error:'This device has no seat at this table.'},403);
        if(method==='GET'&&!op){
          // Active clients advance one due CPU move at a time using the same version check as human moves.
          if(!isCpuTurn(room)||Date.now()<room.cpuDue){
            return Number(url.searchParams.get('v'))===row.version?new Response(null,{status:204,headers:{'Cache-Control':'no-store'}}):json(snapshot(room,p,row.version,engine));
          }
          room.game=act(room.game,room.game.turn,bot(room.game));
        }else{
          if(method!=='POST'||op!=='action')return json({error:'Unknown room operation.'},404);
          if(!room.game&&body.action?.type==='start'){
            if(p!==0||room.players.length<2)return json({error:'The host can start once two players are seated.'},400);
            if(body.version!==row.version)return json({error:'The guest list changed. Check the table and start again.'},409);
            if(is500){
              for(const seat of seats.slice(room.players.length))room.players.push({name:'CPU '+seat,cpu:true});
            }
            room.game=engine.deal(room.players.length,room.options);
          }else if(!room.game)return json({error:'Waiting for the host to start.'},400);
          else if(body.action?.type==='rematch'){
            if(room.game.phase!=='over'||body.action.dealId!==room.game.dealId)return json({error:'This game has already changed.'},409);
            room.votes??=[];
            if(room.votes.includes(p))return json(snapshot(room,p,row.version,engine));
            room.votes.push(p);
            if(room.players.every((player,seat)=>player.cpu||room.votes.includes(seat))){
              room.game=engine.deal(room.players.length,room.options);
              room.votes=[];
            }
          }else{
            if(body.version!==row.version)return json({error:'Table updated. Try your move again.'},409);
            room.game=engine.act(room.game,p,body.action);
          }
        }
      }
      if(is500)scheduleCpu(room);
      const saved=await db.prepare('UPDATE rooms SET data=?,version=version+1 WHERE code=? AND version=?').bind(JSON.stringify(room),id,row.version).run();
      if(saved.meta.changes)return json({...snapshot(room,p,row.version+1,engine),...(joining?{code:id,token}:{})});
    }
    return json({error:'The table is busy. Please retry.'},409);
  }catch(e){return json({error:e instanceof SyntaxError?'Invalid request.':e.message},400)}
}
