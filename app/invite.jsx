'use client';
import React,{useState} from 'react';
import {gameTitles} from '../game/catalog.mjs';
import {inviteLink} from '../game/invites.mjs';
export function Invite({code,game}) {
  const [feedback,setFeedback]=useState('');
  const [manual,setManual]=useState('');
  const link=inviteLink(window.location.origin,code,game);
  async function copy(codeOnly=false){
    const text=codeOnly?code:link;
    try {await navigator.clipboard.writeText(text);setFeedback(codeOnly?'Room code copied.':'Invite link copied.');setManual('')}
    catch {setManual(text);setFeedback('Select and copy the text below.')}
  }
  async function share(){
    try {await navigator.share({title:'Card Club',text:'Join my '+gameTitles[game]+' table.',url:link})}
    catch(e){if(e.name!=='AbortError')await copy()}
  }
  return <div className="inviteActions"><div><button className="primary" onClick={()=>copy()}>Copy invite link</button>{typeof navigator.share==='function'&&<button onClick={share}>Share invite…</button>}<button onClick={()=>copy(true)}>Copy code</button></div><span role="status">{feedback}</span>{manual&&<input aria-label="Text to copy" readOnly value={manual} onFocus={e=>e.target.select()}/>}</div>
}
