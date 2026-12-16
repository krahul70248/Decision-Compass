import test from 'node:test';
import assert from 'node:assert/strict';
import {advice} from '../worker/handler.mjs';
const origin='https://decision.test',encoder=new TextEncoder();
const make=(body,headers={})=>new Request(origin+'/api/advice',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',...headers},body,duplex:'half'});
const denied=()=>assert.fail('Upstream must not be called');
const payload={key:'sk-syntheticOnlyNotReal12345',question:'Compare',comparison:{title:'उदाहरण'}};
test('oversized streaming comparison is rejected before the remaining body is consumed',async()=>{
 let produced=0,cancelled=false;
 const stream=new ReadableStream({pull(c){produced++;if(produced===1)c.enqueue(encoder.encode('x'.repeat(45001)));else if(produced===2)c.enqueue(encoder.encode('tail'));else c.close()},cancel(){cancelled=true}});
 const r=await advice(make(stream),denied);
 assert.equal(r.status,413);assert.ok(cancelled,'remaining input should be cancelled');assert.ok(produced<3);
});
test('declared excessive length is rejected without reading the request body',async()=>{
 let reads=0;
 const request={method:'POST',url:origin+'/api/advice',headers:new Headers({Origin:origin,'Content-Type':'application/json','Content-Length':'135001'}),text:async()=>{reads++;return JSON.stringify(payload)},get body(){reads++;return null}};
 const r=await advice(request,denied);
 assert.equal(r.status,413);assert.equal(reads,0);
});
test('provider forwarding disables redirects and preserves a split multilingual UTF-8 payload',async()=>{
 const bytes=encoder.encode(JSON.stringify(payload));
 const stream=new ReadableStream({start(c){for(let i=0;i<bytes.length;i++)c.enqueue(bytes.subarray(i,i+1));c.close()}});
 const r=await advice(make(stream),async(url,opts)=>{
  assert.equal(url,'https://api.openai.com/v1/responses');
  assert.equal(opts.redirect,'error');
  assert.deepEqual(JSON.parse(JSON.parse(opts.body).input).comparison,payload.comparison);
  return Response.json({output:[{content:[{type:'output_text',text:'Mock analysis'}]}]});
 });
 assert.deepEqual(await r.json(),{answer:'Mock analysis'});
});
