'use strict';
(function(){
let selected=null, current=null;
const make=(tag,cls,txt)=>{let e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;return e};
const svgNS='http://www.w3.org/2000/svg';
function select(type,id){selected={type,id};renderInsight();paint();document.querySelectorAll('#networkGrid button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.type===type&&b.dataset.id===id)))}
function panelLine(label,value){let d=make('div','lens-line');d.append(make('span','',label),make('strong','',value));return d}
function renderInsight(){
const {s,w,r}=current, box=$('mapInsight');let option=r.find(x=>selected?.type==='option'&&x.id===selected.id),ci=s.criteria.findIndex(c=>selected?.type==='criterion'&&c.id===selected.id);
if(!option&&ci<0){option=r[0];selected={type:'option',id:option.id}}
box.replaceChildren();
if(option){
const index=r.findIndex(x=>Math.abs(x.total-option.total)<1e-8),other=r.find(x=>x.id!==option.id);
box.append(make('span','lens-label',index===0?(M.winners(r).length>1?'JOINT LEADER':'LEADING OPTION'):'ALTERNATIVE '+(index+1)),make('h3','lens-title',option.name||'Untitled'),make('div','lens-score',option.total.toFixed(2)+' / 10'));
const strongest=option.parts.reduce((best,v,i)=>v>option.parts[best]?i:best,0),weakest=s.criteria.reduce((best,c,i)=>w[i]*(10-M.clamp(s.options.find(o=>o.id===option.id).scores[c.id],10))>w[best]*(10-M.clamp(s.options.find(o=>o.id===option.id).scores[s.criteria[best].id],10))?i:best,0);
box.append(panelLine('Biggest contribution',s.criteria[strongest].name+' · '+option.parts[strongest].toFixed(2)),panelLine('Largest weighted gap',s.criteria[weakest].name||'Untitled'));
if(other)box.append(panelLine(index===0?'Lead over next option':'Gap to leader',Math.abs(option.total-other.total).toFixed(2)+' points'));
}else{
let c=s.criteria[ci],sorted=[...s.options].sort((a,b)=>M.clamp(b.scores[c.id],10)-M.clamp(a.scores[c.id],10));
box.append(make('span','lens-label','PRIORITY'),make('h3','lens-title',c.name||'Untitled'),make('div','lens-score',(w[ci]*100).toFixed(1)+'%'),panelLine('Top score',sorted.filter(o=>M.clamp(o.scores[c.id],10)===M.clamp(sorted[0].scores[c.id],10)).map(o=>o.name||'Untitled').join(' / ')+' · '+M.clamp(sorted[0].scores[c.id],10)),panelLine('Weighted contribution range',(Math.min(...r.map(x=>x.parts[ci]))).toFixed(2)+'–'+Math.max(...r.map(x=>x.parts[ci])).toFixed(2)));
}
const topIds=M.winners(r).map(x=>x.id).sort().join('|');let hits=0,total=0;
s.criteria.forEach((c,i)=>[0,25,50,75,100].forEach(p=>{if(M.winners(M.rank(s,M.scenario(w,i,p))).map(x=>x.id).sort().join('|')===topIds)hits++;total++}));
let pct=Math.round(hits/total*100),rob=$('robustness');rob.replaceChildren(make('span','lens-label','STABILITY CHECK'),make('strong','stability-number',pct+'%'),make('p','',hits+' of '+total+' tested priority settings keep the same leader(s). Not a probability or confidence score.'));
}
let yaw=.55,pitch=.12,zoom=1,points=[],visible=[],drag=null;
const stage=$('networkInner'), canvas=$('orbitCanvas'), ctx=canvas.getContext('2d'), grid=$('networkGrid');
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const nodeKey=(type,id)=>type+':'+id;
function project(p,W,H){let c=Math.cos(yaw),s=Math.sin(yaw),x=p.x*c-p.z*s,z=p.x*s+p.z*c;let cp=Math.cos(pitch),sp=Math.sin(pitch),y=p.y*cp-z*sp,Z=p.y*sp+z*cp;let scale=zoom*3.8/(4.6+Z),radius=Math.min(W,H)*.36;return {x:W/2+x*radius*scale,y:H/2+y*radius*scale,z:Z,scale}}
function paint(){
if(!current)return;let W=stage.clientWidth,H=stage.clientHeight,dpr=Math.min(devicePixelRatio||1,2);canvas.width=W*dpr;canvas.height=H*dpr;ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,W,H);
let q=$('nodeSearch').value.trim().toLowerCase(), filter=$('edgeFilter').value, pmap=new Map();
visible=points.filter(p=>!q||p.name.toLowerCase().includes(q));let shown=new Set(visible.map(p=>nodeKey(p.type,p.id)));
for(let p of points){let v=project(p,W,H);let key=nodeKey(p.type,p.id);pmap.set(key,v);p.b.hidden=!shown.has(key);p.b.style.left=v.x+'px';p.b.style.top=v.y+'px';p.b.style.zIndex=String(Math.round((5-v.z)*100));p.b.style.setProperty('--node-scale',String(clamp(v.scale,.73,1.2)))}
for(let n=0;n<95;n++){let x=((n*173.37+23)%W),y=((n*n*31.79+47)%H);ctx.fillStyle=n%7===0?'#b7c5fa80':'#6b84b52b';ctx.beginPath();ctx.arc(x,y,n%7===0?1.7:0.85,0,Math.PI*2);ctx.fill()}
let {s,w,r}=current;
for(let i=0;i<s.criteria.length;i++){let c=s.criteria[i],ck=nodeKey('criterion',c.id),a=pmap.get(ck);for(let o of r){let ok=nodeKey('option',o.id),b=pmap.get(ok),active=(selected?.type==='criterion'&&selected.id===c.id)||(selected?.type==='option'&&selected.id===o.id);if(!a||!b||!shown.has(ck)||!shown.has(ok)||filter==='selected'&&!active||filter==='strong'&&o.parts[i]<Math.max(...o.parts)*.65)continue;let gradient=ctx.createLinearGradient(a.x,a.y,b.x,b.y);gradient.addColorStop(0,active?'#b8a5ff':'#694faf66');gradient.addColorStop(1,active?'#72f4d8':'#368f9b66');ctx.strokeStyle=gradient;ctx.lineWidth=.6+o.parts[i]*1.15;ctx.globalAlpha=active?.9:.45;ctx.shadowBlur=active?10:0;ctx.shadowColor='#987bff';ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke()}}
ctx.globalAlpha=1;ctx.shadowBlur=0;
$('nodeCount').textContent=visible.length+' of '+points.length+' nodes displayed';
}
function draw(s,w,r){current={s,w,r};$('mapTitle').textContent=s.title||'Untitled decision';if(!selected||!(selected.type==='option'?s.options:s.criteria).some(x=>x.id===selected.id))selected={type:'option',id:r[0].id};let focused=document.activeElement?.dataset;let focus=focused?.type&&focused.id?nodeKey(focused.type,focused.id):null;grid.replaceChildren();points=[];
for(const [type,items] of [['criterion',s.criteria],['option',r]]){items.forEach((x,i)=>{let angle=i*2*Math.PI/items.length+(type==='criterion'?0.55:Math.PI/2),radius=type==='criterion'?1.12:.77;let b=make('button','orbit-node '+type);b.type='button';b.dataset.type=type;b.dataset.id=x.id;b.setAttribute('aria-pressed',String(selected.type===type&&selected.id===x.id));let value=type==='criterion'?(100*w[i]).toFixed(1)+'%':x.total.toFixed(2);b.setAttribute('aria-label',(type==='criterion'?'Criterion ':'Alternative ')+(x.name||'Untitled')+' '+value);b.append(make('span','orb-dot',type==='criterion'?'✳':'◉'),make('span','orb-label',x.name||'Untitled'),make('strong','orb-value',value));b.onclick=()=>select(type,x.id);grid.append(b);points.push({id:x.id,type,name:x.name||'Untitled',x:Math.cos(angle)*radius,y:Math.sin(angle)*radius,z:type==='criterion'?-.58:.65,b})})}
renderInsight();paint();if(focus)points.find(p=>nodeKey(p.type,p.id)===focus)?.b.focus();
}
function rotate(d){yaw+=d;paint()}function changeZoom(d){zoom=clamp(zoom*d,.58,1.9);paint()}
$('rotateLeft').onclick=()=>rotate(-.28);$('rotateRight').onclick=()=>rotate(.28);$('zoomIn').onclick=()=>changeZoom(1.15);$('zoomOut').onclick=()=>changeZoom(1/1.15);$('resetCamera').onclick=()=>{yaw=.55;pitch=.12;zoom=1;paint()};$('nodeSearch').oninput=paint;$('edgeFilter').onchange=paint;
$('fullMap').onclick=()=>{const map=$('map');if(document.fullscreenElement)document.exitFullscreen();else if(map.requestFullscreen)map.requestFullscreen().catch(()=>map.classList.toggle('expanded'));else map.classList.toggle('expanded')};document.addEventListener('fullscreenchange',()=>{$('fullMap').textContent=document.fullscreenElement?'Exit full screen':'Expand';paint()});
stage.addEventListener('pointerdown',e=>{if(e.target.closest('button'))return;drag={x:e.clientX,y:e.clientY};stage.setPointerCapture(e.pointerId)});stage.addEventListener('pointermove',e=>{if(!drag)return;yaw+=(e.clientX-drag.x)*.008;pitch=clamp(pitch+(e.clientY-drag.y)*.008,-1.4,1.4);drag={x:e.clientX,y:e.clientY};paint()});stage.addEventListener('pointerup',()=>drag=null);stage.addEventListener('pointercancel',()=>drag=null);stage.addEventListener('wheel',e=>{if(document.activeElement===stage||document.fullscreenElement){e.preventDefault();changeZoom(e.deltaY<0?1.1:1/1.1)}},{passive:false});stage.addEventListener('keydown',e=>{if(e.target!==stage)return;if(e.key==='ArrowLeft'){e.preventDefault();rotate(-.2)}else if(e.key==='ArrowRight'){e.preventDefault();rotate(.2)}else if(e.key==='ArrowUp'){e.preventDefault();pitch=clamp(pitch-.15,-1.4,1.4);paint()}else if(e.key==='ArrowDown'){e.preventDefault();pitch=clamp(pitch+.15,-1.4,1.4);paint()}});
window.drawNetwork=draw;new ResizeObserver(paint).observe(stage);draw(state,M.weights(state.criteria),M.rank(state));
})();