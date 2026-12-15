import assert from 'node:assert/strict';import {advice} from '../worker/handler.mjs';import fs from 'node:fs';
const make=(body={},origin='https://example.test')=>new Request('https://example.test/api/advice',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(body)});
assert.equal((await advice(make({},'https://other.test'))).status,403);assert.equal((await advice(make({}))).status,400);
const input={key:'sk-testOnlyNotARealKey123456',question:'Compare',comparison:{title:'Example'}};
const noUpstream=()=>{assert.fail('Malformed data reached upstream')};
for(const raw of ['null','[]','{']){
 const r=new Request('https://example.test/api/advice',{method:'POST',headers:{Origin:'https://example.test','Content-Type':'application/json'},body:raw});
 assert.equal((await advice(r,noUpstream)).status,400);
}
assert.equal((await advice(make({...input,comparison:[]}),noUpstream)).status,400);
assert.equal((await advice(make(input),async()=>new Response('not json',{status:200}))).status,502);

let mock=async(url,init)=>{assert.equal(url,'https://api.openai.com/v1/responses');assert.equal(init.headers.Authorization,'Bearer '+input.key);let b=JSON.parse(init.body);assert.equal(b.store,false);assert.equal(b.model,'gpt-4.1-mini');assert.equal(JSON.parse(b.input).question,'Compare');return new Response(JSON.stringify({output:[{content:[{type:'output_text',text:'Mock analysis'}]}]}),{status:200})};
assert.deepEqual(await (await advice(make(input),mock)).json(),{answer:'Mock analysis'});
for(const type of ['application/jsonp','application/json-invalid']){
  const r=new Request('https://example.test/api/advice',{method:'POST',headers:{Origin:'https://example.test','Content-Type':type},body:JSON.stringify(input)});
  assert.equal((await advice(r,noUpstream)).status,415,type);
}
for(const type of ['Application/JSON','application/json; charset=UTF-8']){
  const r=new Request('https://example.test/api/advice',{method:'POST',headers:{Origin:'https://example.test','Content-Type':type},body:JSON.stringify(input)});
  assert.deepEqual(await (await advice(r,mock)).json(),{answer:'Mock analysis'});
}
assert.equal((await advice(make(input),async()=>new Response('',{status:401}))).status,401);
assert.equal((await advice(make(input),async()=>new Response('',{status:429}))).status,429);
const src=fs.readFileSync('dist/server/index.js','utf8');const worker=(await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'))).default;assert.equal(typeof worker.fetch,'function');assert.equal((await worker.fetch(new Request('https://example.test/'))).status,200);console.log('Server route/contract checks passed (mock upstream, no live API key).');

const seo=await (await worker.fetch(new Request('https://example.test/'))).text();assert.match(seo,/<title>Decision Compass \| Compare Options/);assert.equal((seo.match(/rel="canonical"/g)||[]).length,1);assert.match(seo,/"@type":"WebSite"/);assert.match(seo,/name="description" content="Decision Compass by Rahul Kumar/);const sm=await worker.fetch(new Request('https://example.test/sitemap.xml'));assert.match(sm.headers.get('content-type'),/application\/xml/);assert.match(await sm.text(),/<loc>https:\/\/decision-compass\.krahul70248\.workers\.dev\/<\/loc>/);console.log('Canonical, sitemap, structured site identity and descriptive title passed.');
