import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
import {createRequire} from 'node:module';

const require=createRequire(import.meta.url), Model=require('../public/model.js');
const source=fs.readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
const key='decision-compass-v1';
function init(raw){
 const elements=new Map(), writes=[];
 const element=()=>({style:{},classList:{toggle(){}},append(){},replaceChildren(){},setAttribute(){},focus(){},querySelector(){return element()}});
 const document={createElement:element,getElementById(id){if(!elements.has(id))elements.set(id,element());return elements.get(id)},body:element()};
 const localStorage={getItem(id){assert.equal(id,key);return raw},setItem(id,value){assert.equal(id,key);writes.push(value)},removeItem(){}};
 const context={document,localStorage,Model,window:{},confirm:()=>true};
 vm.createContext(context);
 vm.runInContext(source,context);
 return {context,writes,document};
}

const valid={title:'My saved comparison',sample:false,criteria:[{id:'c1',name:'Cost',weight:100}],options:[{id:'a',name:'A',scores:{c1:7}}]};
const good=init(JSON.stringify(valid));
assert.equal(vm.runInContext('state.title',good.context),valid.title);
assert.deepEqual(JSON.parse(good.writes[0]),valid);

const malformed=[
 'not JSON',
 JSON.stringify({...valid,criteria:'wrong'}),
 JSON.stringify({...valid,options:[null]}),
 JSON.stringify({...valid,options:[{...valid.options[0],scores:null}]}),
 JSON.stringify({...valid,criteria:[valid.criteria[0],valid.criteria[0]]}),
 JSON.stringify({...valid,options:[valid.options[0],valid.options[0]]}),
 JSON.stringify({...valid,options:[{...valid.options[0],scores:{c1:'bad'}}]}),
 JSON.stringify({...valid,criteria:[{...valid.criteria[0],weight:101}]})
];
for(const raw of malformed){
 const result=init(raw);
 assert.equal(vm.runInContext('state.sample',result.context),true);
 assert.equal(result.writes.length,0,'do not overwrite unreadable saved data');
 assert.match(result.document.getElementById('save').textContent,/could not be restored/);
}
const fresh=init(null);
assert.equal(vm.runInContext('state.sample',fresh.context),true);
assert.equal(fresh.writes.length,1);
const emptyScore=init(JSON.stringify({...valid,options:[{...valid.options[0],scores:{}}]}));
assert.equal(vm.runInContext('state.title',emptyScore.context),valid.title);
const recovered=init(malformed[0]);
recovered.document.getElementById('title').oninput({target:{value:'Recovered'}});
assert.equal(JSON.parse(recovered.writes[0]).title,'Recovered');
console.log('Saved comparison recovery: 12 scenarios passed.');
