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

test('a pending API response cannot overwrite a newer calculated report',async()=>{
 let resolve;
 const f=fixture({fetch:()=>new Promise(r=>resolve=r)});
 const pending=f.$('askAI').onclick();
 f.$('localReport').onclick();
 const report=f.$('aiAnswer').textContent;
 resolve({ok:true,json:async()=>({answer:'Older API response'})});
 await pending;
 assert.equal(f.$('aiAnswer').textContent,report);
 assert.match(f.$('localStatus').textContent,/Free report generated/);
 assert.equal(f.$('askAI').disabled,false);
});

test('a pending local model cannot overwrite a newer API result',async()=>{
 let complete,destroyed=false;
 const f=fixture({LanguageModel:{
  availability:async()=> 'available',
  create:async()=>({prompt:()=>new Promise(r=>complete=r),destroy(){destroyed=true}})
 },fetch:async()=>({ok:true,json:async()=>({answer:'Newer API response'})})});
 const pending=f.$('localAI').onclick();
 while(!complete)await Promise.resolve();
 await f.$('askAI').onclick();
 complete('Older model response');await pending;
 assert.equal(f.$('aiAnswer').textContent,'Newer API response');
 assert.equal(f.$('localAI').disabled,false);assert.ok(destroyed);
});

test('older open-weight worker progress and errors cannot replace newer report status',()=>{
 let worker;
 class FakeWorker{constructor(){worker=this}postMessage(){}terminate(){}}
 const f=fixture({Worker:FakeWorker,setTimeout:()=>1,clearTimeout:()=>{}});
 f.$('openWeightAI').onclick();
 f.$('localReport').onclick();
 const status=f.$('localStatus').textContent;
 worker.onmessage({data:{status:'Older download progress'}});
 assert.equal(f.$('localStatus').textContent,status);
 worker.onmessage({data:{error:'Older failure'}});
 assert.equal(f.$('localStatus').textContent,status);
 assert.equal(f.$('openWeightAI').disabled,false);
});

test('a timed-out worker cannot publish a late result, and retry releases its own button',()=>{
 const workers=[],timers=[];
 class FakeWorker{constructor(){workers.push(this)}postMessage(){}terminate(){this.terminated=true}}
 const f=fixture({Worker:FakeWorker,setTimeout:fn=>{timers.push(fn);return timers.length},clearTimeout:()=>{}});
 f.$('openWeightAI').onclick();
 const oldMessage=workers[0].onmessage;
 timers[0]();
 assert.ok(workers[0].terminated);
 assert.match(f.$('localStatus').textContent,/timed out/);
 f.$('openWeightAI').onclick();
 oldMessage({data:{answer:'Late result'}});
 assert.equal(f.$('openWeightAI').disabled,true);
 assert.doesNotMatch(f.$('aiAnswer').textContent,/Late result/);
 workers[1].onmessage({data:{answer:'Retry succeeded'}});
 assert.equal(f.$('openWeightAI').disabled,false);
 assert.match(f.$('aiAnswer').textContent,/Retry succeeded/);
});

test('synchronous worker failure clears its timeout before retry',()=>{
 const workers=[],cancelled=[];
 class FakeWorker{constructor(){workers.push(this)}postMessage(){throw Error('Post failed')}terminate(){this.terminated=true}}
 const f=fixture({Worker:FakeWorker,setTimeout:()=>42,clearTimeout:id=>cancelled.push(id)});
 f.$('openWeightAI').onclick();
 assert.equal(f.$('openWeightAI').disabled,false);
 assert.match(f.$('localStatus').textContent,/Post failed/);
 assert.deepEqual(cancelled,[42]);assert.ok(workers[0].terminated);
});
