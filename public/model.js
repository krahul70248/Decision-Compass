(function(g){
const clamp=(v,max)=>Math.min(max,Math.max(0,Number(v)||0));
function weights(criteria){let sum=criteria.reduce((s,c)=>s+clamp(c.weight,100),0);return criteria.map(c=>sum?clamp(c.weight,100)/sum:1/criteria.length)}
function rank(state,w=weights(state.criteria)){return state.options.map(o=>({id:o.id,name:o.name,parts:state.criteria.map((c,i)=>clamp(o.scores[c.id],10)*w[i])})).map(o=>({...o,total:o.parts.reduce((s,v)=>s+v,0)})).sort((a,b)=>b.total-a.total)}
function scenario(base,i,p){if(base.length===1)return [1];p=clamp(p,100)/100;let other=base.reduce((s,v,j)=>s+(j===i?0:v),0);return base.map((v,j)=>j===i?p:(1-p)*(other?v/other:1/(base.length-1)))}
function winners(rows){return rows.filter(r=>Math.abs(r.total-rows[0].total)<1e-8)}
g.Model={clamp,weights,rank,scenario,winners};if(typeof module!=='undefined')module.exports=g.Model;
})(globalThis);
