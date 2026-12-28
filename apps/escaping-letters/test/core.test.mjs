import test from 'node:test'; import assert from 'node:assert';
import {createLevel,canEscape,tap,hint,score} from '../js/core.js';
test('lane clear escape order',()=>{const l=createLevel('SOL');assert.equal(l.word,'SOL');assert.ok(l.pieces.length>=3)});
test('blocked piece cannot escape',()=>{const s={pieces:[{id:'a',letter:'S',x:0,y:0,dir:'right',path:[[0,0],[1,0]]},{id:'b',letter:'O',x:2,y:0,dir:'up',path:[[2,0]]}],next:0,word:'SO'};assert.equal(canEscape(s,'a'),false)});
test('wrong letter no hearts punishment',()=>{const l=createLevel('SOL');const p=l.pieces.find(p=>p.letter!==l.word[l.next]&&canEscape(l,p.id));if(p){const r=tap(l,p.id);assert.equal(r.ok,false);assert.equal(r.state.hearts,undefined)}});
test('hint ladder lane sound outline',()=>{const l=createLevel('SOL');assert.equal(hint(l,0).kind,'lane');assert.equal(hint(l,1).kind,'sound');assert.equal(hint(l,2).kind,'outline')});
test('private stars score',()=>{assert.equal(score({hints:0,mistakes:0}),3);assert.equal(score({hints:2,mistakes:1}),1)});
