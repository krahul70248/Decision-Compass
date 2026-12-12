(function(g){
const clamp=(v,max)=>Math.min(max,Math.max(0,Number(v)||0));
function weights(criteria){let sum=criteria.reduce((s,c)=>s+clamp(c.weight,100),0);return criteria.map(c=>sum?clamp(c.weight,100)/sum:1/criteria.length)}
function rank(state,w=weights(state.criteria)){return state.options.map(o=>({id:o.id,name:o.name,parts:state.criteria.map((c,i)=>clamp(o.scores[c.id],10)*w[i])})).map(o=>({...o,total:o.parts.reduce((s,v)=>s+v,0)})).sort((a,b)=>b.total-a.total)}
function scenario(base,i,p){if(base.length===1)return [1];p=clamp(p,100)/100;let other=base.reduce((s,v,j)=>s+(j===i?0:v),0);return base.map((v,j)=>j===i?p:(1-p)*(other?v/other:1/(base.length-1)))}
function winners(rows){return rows.filter(r=>Math.abs(r.total-rows[0].total)<1e-8)}
// Saved data is external input: reject malformed or incompatible comparisons before rendering.
function validComparison(state){
 const record=o=>o!==null&&typeof o==='object'&&!Array.isArray(o);
 // Scores are keyed by IDs in ordinary JavaScript objects. Reserved
 // prototype properties are not valid editable criterion/alternative IDs.
 const id=v=>typeof v==='string'&&/^[A-Za-z0-9_-]+$/.test(v)&&!Object.hasOwn(Object.prototype,v);
 const unique=items=>new Set(items.map(x=>x.id)).size===items.length;
 const bounded=(v,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=max;
 if(!record(state)||typeof state.title!=='string'||!Array.isArray(state.criteria)||!state.criteria.length||
    !Array.isArray(state.options)||!state.options.length)return false;
 if(!state.criteria.every(c=>record(c)&&id(c.id)&&typeof c.name==='string'&&bounded(c.weight,100))||!unique(state.criteria))return false;
 const criteriaIds=new Set(state.criteria.map(c=>c.id));
 return state.options.every(o=>record(o)&&id(o.id)&&typeof o.name==='string'&&record(o.scores)&&
    Object.entries(o.scores).every(([k,v])=>criteriaIds.has(k)&&bounded(v,10)))&&unique(state.options);
}
g.Model={clamp,weights,rank,scenario,winners,validComparison};if(typeof module!=='undefined')module.exports=g.Model;
})(globalThis);
