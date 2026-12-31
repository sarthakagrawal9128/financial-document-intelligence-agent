import fs from 'node:fs';
import assert from 'node:assert/strict';
const root = new URL('../workflows/', import.meta.url);
const load = file => JSON.parse(fs.readFileSync(new URL(file, root),'utf8'));
const ing = load('01-index-documents.json');
const query = load('02-document-intelligence-agent.json');
const bench = load('03-evaluate-and-compare.json');
const flows = [ing,query,bench];
const params = (w,n) => w.nodes.find(x=>x.name===n).parameters;
let scripts=0,expressions=0;
for(const w of flows){
 const names=new Set(w.nodes.map(n=>n.name));
 assert.equal(names.size,w.nodes.length);
 for(const [from,c] of Object.entries(w.connections)){
  assert(names.has(from));
  for(const target of Object.values(c).flat(2))assert(names.has(target.node));
 }
 for(const n of w.nodes){
  if(n.parameters.jsCode){new Function('$json','$','$input',n.parameters.jsCode);scripts++;}
  for(const v of Object.values(n.parameters))
   if(typeof v==='string'&&v.startsWith('={{')){
    new Function('$json','$','return ('+v.slice(3,-2).trim()+')');expressions++;
   }
 }
}
const memory={};
const lookup=n=>({first:()=>({json:memory[n]}),all:()=>memory[n].map(json=>({json}))});
function run(w,n,input={},items=[]){
 const source=params(w,n).jsCode.replace('https://configure-your-qdrant.invalid:6333','https://mock.qdrant.example:6333');
 return new Function('$json','$','$input',source)(input,lookup,{all:()=>items.map(json=>({json}))}).map(i=>i.json);
}
function exp(w,n,key,input={}){
 const s=params(w,n)[key];
 return new Function('$json','$','return ('+s.slice(3,-2).trim()+')')(input,lookup);
}
// Deterministic fake embeddings only. Never report resulting scores as measured performance.
function fakeVec(text){
 const a=Array(2048).fill(0);
 for(const token of String(text).toLowerCase().match(/[a-z0-9]+/g)||[]){
  let hash=0; for(const c of token)hash=(Math.imul(hash,33)+c.charCodeAt(0))>>>0;
  a[hash%2048]++;
 }
 const norm=Math.sqrt(a.reduce((x,y)=>x+y*y,0))||1;
 return a.map(v=>v/norm);
}
function fakeEmbed(input){
 return {data:(Array.isArray(input)?input:[input]).map((s,index)=>({index,embedding:fakeVec(s)})).reverse()};
}
const source=memory['Configure and load corpus']=run(ing,'Configure and load corpus')[0];
const eb1=JSON.parse(exp(ing,'Embed semantic boundary units','jsonBody',source));
const chunk=memory['Create fixed and semantic chunks']=run(ing,'Create fixed and semantic chunks',fakeEmbed(eb1.input))[0];
const eb2=JSON.parse(exp(ing,'Embed final chunks','jsonBody',chunk));
const records=memory['Build vector records']=run(ing,'Build vector records',fakeEmbed(eb2.input))[0];
assert.equal(source.sections.length,12);
assert.equal(run(ing,'Check schema',{result:{config:{params:{vectors:{size:2048,distance:'Cosine'}}}}})[0].points.length,records.points.length);
const wrongSchema={result:{config:{params:{vectors:{size:768,distance:'Cosine'}}}}};
assert.throws(()=>run(ing,'Check schema',wrongSchema));
memory['Count fixed']={result:{count:records.counts.fixed}};
const verified=run(ing,'Verify index',{result:{count:records.counts.semantic}})[0];
assert.equal(verified.status,'indexed');
assert.throws(()=>run(ing,'Verify index',{result:{count:0}}));
const gold=memory['Retrieval gold suite']=run(bench,'Retrieval gold suite');
const normalize=t=>t.toLowerCase().replace(/\s+/g,' ').trim();
for(const strategy of ['fixed','semantic'])
 for(const g of gold)for(const [section,phrase] of g.gold)
  assert(chunk.chunks.some(c=>c.strategy===strategy&&c.section_id===section&&normalize(c.text).includes(normalize(phrase))),strategy+' '+g.id+' '+phrase);
assert(chunk.chunks.some(c=>c.strategy==='semantic'&&c.table&&c.text.includes('| Revenue | 1,360 | 1,200 |')&&c.text.includes('| Capital expenditures | 65 | 54 |')));
const scroll={result:{points:records.points.map(p=>({id:p.id,payload:p.payload})),next_page_offset:null}};
function queryMock(question,mode='retrieve'){
 const req=memory['Configure query']=run(query,'Configure query',{body:{question,mode}})[0];
 const eb=JSON.parse(exp(query,'Embed query','jsonBody',req));
 const v=memory['Validate query vector']=run(query,'Validate query vector',fakeEmbed(eb.input))[0];
 const top=strategy=>{
  const body=JSON.parse(exp(query,strategy==='fixed'?'Dense fixed retrieval':'Dense semantic retrieval','jsonBody',v));
  return {result:{points:records.points.filter(p=>p.payload.strategy===strategy)
   .map(p=>({id:p.id,payload:p.payload,score:p.vector.reduce((s,x,i)=>s+x*body.query[i],0)}))
   .sort((a,b)=>b.score-a.score).slice(0,8)}};
 };
 memory['Dense fixed retrieval']=top('fixed');
 memory['Dense semantic retrieval']=top('semantic');
 return memory['Hybrid fusion and evidence rerank']=run(query,'Hybrid fusion and evidence rerank',scroll)[0];
}
const replies=gold.map(g=>run(query,'Return ranked evidence',queryMock(g.question))[0]);
const scores=memory['Score retrieval variants']=run(bench,'Score retrieval variants',{},replies)[0];
assert.equal(scores.test_count,12);
assert.equal(Object.keys(scores.results).length,4);
const checks=memory['Answer gold suite']=run(bench,'Answer gold suite');
const ctx=queryMock(gold[0].question,'answer');
assert.throws(()=>run(query,'Hybrid fusion and evidence rerank',{result:{...scroll.result,next_page_offset:1}}));
const body=JSON.parse(exp(query,'Draft cited financial answer','jsonBody',ctx));
assert.equal(body.response_format.json_schema.strict,true);
assert.equal(body.model,'openai/gpt-oss-120b:free');
assert.equal(body.provider.max_price.prompt,0);
assert.equal(body.provider.max_price.completion,0);
assert.equal(body.provider.max_price.request,0);
assert.equal(body.provider.require_parameters,true);
for(const e of [eb1,eb2]){assert.equal(e.model,'nvidia/nemotron-3.5-embed-1b:free');assert.equal(e.provider.max_price.prompt,0);assert(!e.models);}
for(const w of flows) for(const n of w.nodes) if(n.parameters.url?.startsWith('https://')) assert(n.parameters.url.startsWith('https://openrouter.ai/api/v1/')||n.parameters.url.startsWith('https://configure-your-n8n.invalid/'));
assert(!body.models && !body.plugins);
const id=ctx.evidence[0].chunk_id;
const fmt=a=>({choices:[{finish_reason:'stop',message:{content:JSON.stringify(a)}}]});
assert.equal(run(query,'Check citations and format',fmt({status:'answered',answer:'Synthetic test ['+id+']',citations:[id]}))[0].status,'answered');
assert.equal(run(query,'Check citations and format',fmt({status:'answered',answer:'Synthetic test [AR-99-F-99]',citations:['AR-99-F-99']}))[0].status,'not_found');
assert.throws(()=>run(query,'Check citations and format',{choices:[{finish_reason:'length',message:{content:''}}]}));
const mockedAnswers=checks.map(a=>({question:a.question,status:a.status,
 answer:a.status==='not_found'?'Not found':a.id==='A01'?'1,360 million':a.id==='A02'?'204 / 1,360 = 15%':a.id==='A03'?'3.25x':'185 - 65 = 120 million',
 citations:a.sections.map(section_id=>({section_id}))}));
const report=run(bench,'Build benchmark report',{},mockedAnswers)[0];
assert.equal(report.answer_smoke.count,6);
assert.equal(report.answer_smoke.passed,6);
console.log(JSON.stringify({mock_only:true,workflows:flows.length,compiled_code_nodes:scripts,compiled_expressions:expressions,sections:source.sections.length,units:source.units.length,chunk_counts:records.counts,retrieval_tests:scores.test_count,answer_scoring_tests:report.answer_smoke.count,passed:true},null,2));
