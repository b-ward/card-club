import test from 'node:test';
import assert from 'node:assert/strict';
import {inviteCode,inviteLink} from '../game/invites.mjs';
test('invitations carry only the room ID and work with pasted lowercase codes',()=>{
 const link=inviteLink('https://club.test/?internal=abc#fragment','ABCD23');
 assert.equal(link,'https://club.test/?room=ABCD23');
 assert.equal(inviteCode(link.toLowerCase()),'ABCD23');
 assert.equal(inviteCode('https://club.test/?room=AB-!23'),null);
});
