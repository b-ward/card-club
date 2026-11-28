'use client';
import React,{useEffect,useId,useRef} from 'react';
import {Icon} from './art';

export function Modal({title,close,children,className}){
 const ref=useRef(null),titleId=useId();
 useEffect(()=>{if(!ref.current.open)ref.current.showModal()},[]);
 return <dialog ref={ref} className={className} aria-labelledby={titleId} onCancel={close} onClick={e=>{if(e.target===ref.current)close()}}>
   <div className="modalInner">
     <div className="modalhead"><h2 id={titleId}>{title}</h2><button aria-label="Close" onClick={close}><Icon name="close"/></button></div>
     {children}
   </div>
 </dialog>
}
