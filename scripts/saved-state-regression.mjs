import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
import {createRequire} from 'node:module';

const require=createRequire(import.meta.url), Model=require('../public/model.js');
const source=fs.readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
const key='decision-compass-v1';
function init(raw,{failRemove=false}={}){
 const elements=new Map(), writes=[], events=[];
 const element=()=>({style:{},classList:{toggle(){}},append(){},replaceChildren(){},setAttribute(){},focus(){},querySelector(){return element()}});
 const document={createElement:element,getElementById(id){if(!elements.has(id))elements.set(id,element());return elements.get(id)},body:element()};
 const localStorage={getItem(id){assert.equal(id,key);return raw},setItem(id,value){assert.equal(id,key);writes.push(value);events.push("write")},removeItem(){events.push("remove");if(failRemove)throw Error("Storage unavailable")}};
 const context={document,localStorage,Model,window:{},confirm:()=>true};
 vm.createContext(context);
 vm.runInContext(source,context);
 return {context,writes,document,events};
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

// The network accepts saved comparisons whose criterion and option IDs overlap.
// Search, focus, and selected edges must still distinguish the two node types.
{
 const elements=new Map();
 let gradients=0;
 const ctx={
   setTransform(){},clearRect(){},beginPath(){},arc(){},fill(){},moveTo(){},lineTo(){},stroke(){},
   createLinearGradient(){gradients++;return {addColorStop(){}}}
 };
 function el(){
   return {dataset:{},style:{setProperty(){}},children:[],hidden:false,value:'',clientWidth:800,clientHeight:400,
     append(...children){this.children.push(...children)},
     replaceChildren(...children){this.children=children},
     setAttribute(){},addEventListener(){},focus(){document.activeElement=this},getContext(){return ctx}};
 }
 const get=id=>{if(!elements.has(id))elements.set(id,el());return elements.get(id)};
 const document={createElement:el,querySelectorAll:()=>get('networkGrid').children,activeElement:null,addEventListener(){}};
 const state={title:'Overlapping IDs',criteria:[{id:'shared',name:'Criterion',weight:100}],
   options:[{id:'shared',name:'Alternative',scores:{shared:7}},{id:'another',name:'Other',scores:{shared:5}}]};
 assert.equal(Model.validComparison(state),true);
 const context={document,window:{},M:Model,state,$:get,devicePixelRatio:1,ResizeObserver:class{observe(){}}};
 vm.createContext(context);
 vm.runInContext(fs.readFileSync(new URL('../public/network.js',import.meta.url),'utf8'),context);
 const grid=get('networkGrid');
 const getNode=(type,id)=>grid.children.find(b=>b.dataset.type===type&&b.dataset.id===id);
 get('nodeSearch').value='Alternative';
 get('nodeSearch').oninput();
 assert.equal(getNode('criterion','shared').hidden,true,'nonmatching criterion must stay hidden');
 assert.equal(getNode('option','shared').hidden,false,'matching alternative must remain visible');
 assert.match(get('nodeCount').textContent,/^1 of 3/);
 get('nodeSearch').value='';
 get('edgeFilter').value='selected';
 gradients=0;
 getNode('option','shared').onclick();
 assert.equal(gradients,1,'selecting an option must highlight only its edges');
 getNode('option','shared').focus();
 context.window.drawNetwork(state,Model.weights(state.criteria),Model.rank(state));
 assert.equal(document.activeElement,getNode('option','shared'),'redraw restores exact node type and ID');
}
console.log('Network regressions: search, edge selection and focus distinguish overlapping IDs.');

// A stored comparison with an inherited score ID renders no actual editable score.
for(const id of ["__proto__","constructor","toString","hasOwnProperty"]){
 const reserved={...valid,criteria:[{...valid.criteria[0],id}],options:[{...valid.options[0],scores:{}}]};
 assert.equal(Model.validComparison(reserved),false,id);
 const result=init(JSON.stringify(reserved));
 assert.equal(result.writes.length,0,"unreadable save is not overwritten");
}
for(const failRemove of [false,true]){
 const result=init(JSON.stringify(valid),{failRemove});
 const writes=result.writes.length;
 result.document.getElementById("clearData").onclick();
 assert.equal(result.writes.length,writes,"clear must not replace the saved comparison before removeItem");
 assert.equal(result.events.at(-1),"remove");
 assert.match(result.document.getElementById("privacyStatus").textContent,failRemove?/Unable to clear/:/previous comparison has been removed/);
}
console.log("Saved comparison reserved-ID and storage clearing regressions passed.");
