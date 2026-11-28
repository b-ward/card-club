import React from 'react';
export function Options({options,change,bridge}){
  const fields=bridge?[
    ['headsUp','Heads Up first round','See everyone else’s card and play your own face down.'],
  ]:[
    ['defenceOnSuccess','Defenders score on a made contract','Award 10 points per defensive trick even when the bidding team makes its bid. Misère is excluded.'],
    ['slamBonus','Ten-trick sweep bonus','Award at least 250 points for winning all ten tricks.'],
    ['earlyMisere','Allow Misère before a seven-trick bid','Make regular Misère available from the start of the auction.'],
    ['highlightBowers','Preview bowers while bidding','Mark the two jacks that would become bowers in the indicated suit.'],
  ];
  return <fieldset className="gameOptions"><legend>Table rules</legend>{fields.map(([key,title,description])=><label key={key}><input type="checkbox" checked={options[key]} onChange={e=>change({...options,[key]:e.target.checked})}/><span>{title}<small>{description}</small></span></label>)}</fieldset>;
}
