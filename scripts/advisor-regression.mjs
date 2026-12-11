import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),M=require('../public/model.js');
const elements=new Map();function $(id){if(!elements.has(id))elements.set(id,{value:'Which is best?',textContent:'',checked:false,disabled:false});return elements.get(id)}
let worker;class FakeWorker{constructor(){worker=this}postMessage(message){this.request=message}terminate(){}}
const state={title:'Snapshot test',criteria:[{id:'c',name:'Value',weight:100}],options:[{id:'a',name:'A',scores:{c:9}},{id:'b',name:'B',scores:{c:6}}]};
const context={$,M,state,Worker:FakeWorker,setTimeout:()=>1,clearTimeout:()=>{},navigator:{clipboard:{writeText:async()=>{}}}};vm.createContext(context);vm.runInContext(fs.readFileSync('public/advisor.js','utf8'),context);
$('openWeightAI').onclick();assert.match(worker.request.prompt,/A — 9.00/);state.options[0].scores.c=1;worker.onmessage({data:{answer:'A was the leader in the original comparison.'}});assert.match($('aiAnswer').textContent,/SNAPSHOT/);assert.match($('aiAnswer').textContent,/A — 9.00/);assert.doesNotMatch($('aiAnswer').textContent,/B — 6.00/);assert.match($('localStatus').textContent,/previous snapshot/);assert.equal($('openWeightAI').disabled,false);
$('openWeightAI').onclick();worker.onmessage({data:{answer:'B is the leader.'}});assert.match($('aiAnswer').textContent,/B — 6.00/);assert.doesNotMatch($('aiAnswer').textContent,/SNAPSHOT/);console.log('Advisor snapshot regression: two scenarios passed.');
