/* On-device open-weight inference, isolated from the page and API-key field. */
export const MODEL='onnx-community/Qwen2.5-0.5B-Instruct';
export const VERSION='4.3.2';
export async function createFreeGenerator(pipeline,device='wasm',progress_callback=()=>{}){
 return pipeline('text-generation',MODEL,{device,dtype:'q4',progress_callback});
}
export async function generateAdvice(generator,prompt){
 const messages=[{role:'system',content:'You are a concise decision assistant. Use only the supplied scores. Explain trade-offs. Do not invent facts.'},{role:'user',content:prompt.slice(0,8000)}];
 const result=await generator(messages,{max_new_tokens:160,do_sample:false});
 const generated=result?.[0]?.generated_text;
 const text=Array.isArray(generated)?generated.findLast(x=>x.role==='assistant')?.content:typeof generated==='string'?generated:'';
 if(!text?.trim())throw Error('Model returned no text');
 return text.trim();
}
if(typeof WorkerGlobalScope!=='undefined'&&globalThis instanceof WorkerGlobalScope){
 let generator;
 self.onmessage=async e=>{
  try{
   if(!generator){self.postMessage({status:'Loading the open-source AI runtime…'});const {pipeline,env}=await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2');env.allowLocalModels=false;generator=await createFreeGenerator(pipeline,'wasm',p=>{if(p.status==='progress'&&Number.isFinite(p.progress))self.postMessage({status:'Downloading model files: '+Math.round(p.progress)+'%'})})}
   self.postMessage({status:'Generating on your device…'});
   self.postMessage({answer:await generateAdvice(generator,String(e.data.prompt))});
  }catch(e){self.postMessage({error:String(e.message||e)})}
 };
}
