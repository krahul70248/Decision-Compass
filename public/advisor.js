'use strict';
// All providers share the answer and status elements. Only the latest
// requested analysis may update them; older requests still release resources.
let advisorRun=0;
function beginAdvisorRun(){return ++advisorRun}
function advisorOutput(run,id,text){if(run===advisorRun)$(id).textContent=text}

$('askAI').onclick=async()=>{
 const run=beginAdvisorRun(),key=$('aiKey').value.trim(),question=$('aiQuestion').value.trim();
 advisorOutput(run,'localStatus','');
 if(!$('aiConsent').checked){advisorOutput(run,'aiAnswer','Please consent before sending your comparison.');return}
 if(!key||!question){advisorOutput(run,'aiAnswer','Enter an API key and question.');return}
 const btn=$('askAI');btn.disabled=true;
 advisorOutput(run,'aiAnswer','Requesting OpenAI analysis…');$('aiKey').value='';
 const comparison=advisorComparison(),snapshot=JSON.stringify(comparison);
 try{
  const res=await fetch('/api/advice',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({key,question,comparison}),signal:AbortSignal.timeout(40000)});
  const data=await res.json();
  if(!res.ok)throw Error(data.error||'AI request failed');
  advisorOutput(run,'aiAnswer',advisorSnapshotLabel(snapshot,question)+(data.answer||'No analysis returned.'));
 }catch(e){advisorOutput(run,'aiAnswer','AI request failed: '+e.message+' Your comparison is still saved locally.')}
 finally{btn.disabled=false;$('aiConsent').checked=false}
};

function advisorComparison(){return {title:state.title,criteria:state.criteria.map((c,i)=>({name:c.name,weight:M.weights(state.criteria)[i]})),alternatives:state.options.map(o=>({name:o.name,scores:state.criteria.map(c=>M.clamp(o.scores[c.id],10))})),rankings:M.rank(state).map(o=>({name:o.name,total:o.total}))}}
function advisorSnapshotLabel(snapshot,question){return JSON.stringify(advisorComparison())!==snapshot||$('aiQuestion').value.trim()!==question?'SNAPSHOT — comparison or question changed while AI was running. Run again for latest results.\n\n':''}
function buildAdvisorPrompt(){return 'Analyze this decision using only the user-entered comparison. Explain trade-offs, risks, missing information, and practical next steps; identify assumptions. Do not invent facts or treat sample scores as verified. Answer in the language of the question.\nQuestion: '+$('aiQuestion').value.trim()+'\nComparison: '+JSON.stringify(advisorComparison())}
function freeReport(){const w=M.weights(state.criteria),r=M.rank(state,w),win=M.winners(r),leader=r[0],gap=r.length>1?leader.total-r[1].total:0;let best=leader.parts.indexOf(Math.max(...leader.parts)),other=r.length>1?r[1]:null;let same=0,total=0;state.criteria.forEach((c,i)=>[0,25,50,75,100].forEach(p=>{let result=M.winners(M.rank(state,M.scenario(w,i,p)));if(result.map(x=>x.id).sort().join('|')===win.map(x=>x.id).sort().join('|'))same++;total++}));return ['FREE CALCULATED REPORT', 'Decision: '+state.title,'Leader(s): '+win.map(x=>x.name).join(', ')+' — '+leader.total.toFixed(2)+'/10',other?'Margin over next-ranked option: '+gap.toFixed(2)+' points.':'Only one alternative is available.', 'Largest contribution for '+leader.name+': '+state.criteria[best].name+' ('+leader.parts[best].toFixed(2)+' points).','Stability: '+same+' of '+total+' priority scenarios retain the same leader(s).','Next steps: confirm the underlying scores and evidence, compare the leading alternatives on your most important criteria, and stress-test uncertain priorities. This is a mathematical summary, not an AI-generated answer.'].join('\n\n')}
$('localReport').onclick=()=>{const run=beginAdvisorRun();advisorOutput(run,'aiAnswer',freeReport());advisorOutput(run,'localStatus','Free report generated. No API call or data transfer.')};
$('copyPrompt').onclick=async()=>{try{await navigator.clipboard.writeText(buildAdvisorPrompt());$('localStatus').textContent='Prompt copied. Paste it into ChatGPT if you choose to share the comparison.'}catch{$('aiAnswer').textContent=buildAdvisorPrompt();$('localStatus').textContent='Clipboard unavailable. Select and copy the prompt from the answer area.'}};
$('localAI').onclick=async()=>{
 const run=beginAdvisorRun(),btn=$('localAI');
 const snapshot=JSON.stringify(advisorComparison()),questionAtStart=$('aiQuestion').value.trim(),promptAtStart=buildAdvisorPrompt();
 const status=text=>advisorOutput(run,'localStatus',text);
 let session;btn.disabled=true;
 try{
  if(!globalThis.LanguageModel?.availability||!globalThis.LanguageModel?.create){status('On-device AI is not available in this browser. Try a supported desktop Chrome browser or use the free calculated report.');return}
  const availability=await LanguageModel.availability();
  if(run!==advisorRun)return;
  if(availability==='unavailable'){status('This device cannot run the browser language model. Use the free calculated report or copy a prompt.');return}
  status(availability==='available'?'Starting local model…':'Preparing the local model; your browser may download model files.');
  session=await LanguageModel.create({monitor(m){m.addEventListener('downloadprogress',e=>status('Preparing local AI: '+Math.round(e.loaded*100)+'%'))}});
  if(run!==advisorRun)return;
  status('Generating on-device analysis…');
  const result=await session.prompt(promptAtStart);
  if(!result?.trim())throw Error('No text returned');
  const stale=advisorSnapshotLabel(snapshot,questionAtStart);
  advisorOutput(run,'aiAnswer',stale+result);
  status(stale?'Completed for the previous snapshot; rerun for latest inputs.':'Local language model response generated. No paid API call.');
 }catch(e){status('Local AI unavailable: '+e.message+'. Try the free report.')}
 finally{try{session?.destroy()}catch{}finally{btn.disabled=false}}
};

let openWorker=null;
$('openWeightAI').onclick=()=>{
 const run=beginAdvisorRun(),btn=$('openWeightAI');
 const status=text=>advisorOutput(run,'localStatus',text);
 const snapshot=JSON.stringify(advisorComparison()),reportAtStart=freeReport(),questionAtStart=$('aiQuestion').value.trim(),promptAtStart=buildAdvisorPrompt()+'\nVerified mathematical summary: '+reportAtStart+'\nExplain this result. Preserve the stated scores and leader; list uncertainty rather than inventing facts.';
 let timer,worker,settled=false;
 function finish(discard=false){
  if(settled)return;
  settled=true;clearTimeout(timer);btn.disabled=false;
  if(discard&&worker){worker.terminate();if(openWorker===worker)openWorker=null}
 }
 btn.disabled=true;status('Preparing open-source AI…');
 try{
  if(!openWorker)openWorker=new Worker('/free-model.js',{type:'module'});
  worker=openWorker;
  timer=setTimeout(()=>{
   if(settled)return;
   finish(true);status('Model download or inference timed out. Try again or use the free calculated report.');
  },240000);
  worker.onmessage=e=>{
   if(settled)return;
   if(e.data.status)status(e.data.status);
   if(e.data.error){finish(true);status('Open-source AI unavailable: '+e.data.error);return}
   if(e.data.answer){
    finish();
    const stale=advisorSnapshotLabel(snapshot,questionAtStart);
    advisorOutput(run,'aiAnswer',stale+reportAtStart+'\n\nAI-GENERATED COMMENTARY (verify before relying on it)\n'+e.data.answer);
    status(stale?'Completed for the previous snapshot; rerun for latest inputs.':'Open-source on-device model generated commentary. No paid API call.');
   }
  };
  worker.onerror=()=>{if(settled)return;finish(true);status('Unable to load local AI worker. Try the free report.')};
  worker.postMessage({prompt:promptAtStart});
 }catch(e){finish(true);status('Local AI unavailable: '+e.message)}
};
