import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import test from 'node:test';
const M=createRequire(import.meta.url)('../public/model.js');
const source=fs.readFileSync(new URL('../public/advisor.js',import.meta.url),'utf8');
function fixture(extra={}){
 const elements=new Map();
 const $=id=>{if(!elements.has(id))elements.set(id,{value:'Which is best?',textContent:'',checked:false,disabled:false});return elements.get(id)};
 $('aiKey').value='sk-testOnlyNotARealKey123456';$('aiConsent').checked=true;
 const state={title:'Snapshot test',criteria:[{id:'c',name:'Value',weight:100}],options:[{id:'a',name:'A',scores:{c:9}},{id:'b',name:'B',scores:{c:6}}]};
 const context={$,state,M,AbortSignal,setTimeout,clearTimeout,...extra};
 vm.createContext(context);vm.runInContext(source,context);
 return {$,state,context};
}
test('API analysis warns if comparison or question changes before reply',async()=>{
 let resolve,request;const f=fixture({fetch:(url,opts)=>{request=JSON.parse(opts.body);return new Promise(r=>resolve=r)}});
 const pending=f.$('askAI').onclick();assert.equal(request.comparison.rankings[0].name,'A');
 f.state.options[0].scores.c=1;f.$('aiQuestion').value='What changed?';
 resolve({ok:true,json:async()=>({answer:'A leads in the original snapshot.'})});await pending;
 assert.match(f.$('aiAnswer').textContent,/SNAPSHOT/);assert.match(f.$('aiAnswer').textContent,/A leads/);
 assert.equal(f.$('askAI').disabled,false);
});
test('built-in AI uses submitted prompt, not edits during model startup, and labels stale results',async()=>{
 let available,modelPrompt,destroyed=false;
 const f=fixture({LanguageModel:{availability:()=>new Promise(r=>available=r),create:async()=>({prompt:async p=>{modelPrompt=p;return 'Original analysis'},destroy(){destroyed=true}})}});
 const pending=f.$('localAI').onclick();
 f.state.options[0].scores.c=1;f.$('aiQuestion').value='New question';
 available('available');await pending;
 assert.match(modelPrompt,/Which is best\?/);assert.match(modelPrompt,/"name":"A","total":9/);
 assert.doesNotMatch(modelPrompt,/New question/);assert.match(f.$('aiAnswer').textContent,/SNAPSHOT/);
 assert.ok(destroyed);assert.equal(f.$('localAI').disabled,false);
});
