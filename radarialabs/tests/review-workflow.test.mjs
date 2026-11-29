import test from "node:test";
import assert from "node:assert/strict";
import {parseSelected,parseAnalyses,compare} from "../review-workflow.js";
const candidate={id:"COL-1",title:"Exemplo",source_url:"https://example.org/release",source_type:"primary",published_on:"2026-11-29",status:"under_review"};
const report=(provider)=>({candidate_id:"COL-1",provider,summary:"Conferência manual necessária.",verification:"parcial",recommendation:"verificar",scores:{impacto:4,aplicabilidade:3,evidencia:2,novidade:1},evidence:["https://example.org/release"]});
test("lote selecionado validado",()=>{const rows=parseSelected({sample_only:false,candidates:[candidate]});assert.equal(rows.length,1);assert.equal(rows[0].status,"under_review");});
test("rejeita lote de demonstração e URL insegura",()=>{
  assert.throws(()=>parseSelected({sample_only:true,candidates:[candidate]}));
  assert.throws(()=>parseSelected({sample_only:false,candidates:[{...candidate,source_url:"http://example.org"}]}));
});
test("análises ligadas ao ID e provedor correto",()=>{
  const ids=new Set(["COL-1"]);assert.equal(parseAnalyses([report("chatgpt")],"chatgpt",ids).length,1);
  assert.throws(()=>parseAnalyses([report("claude")],"chatgpt",ids));
  assert.throws(()=>parseAnalyses([{...report("chatgpt"),candidate_id:"DESCONHECIDO"}],"chatgpt",ids));
});
test("divergência e nota ponderada",()=>{
 const a=report("chatgpt"),b=report("claude");b.scores.impacto=5;
 const res=compare(a,b);
 assert.equal(res.score,60);
 assert.equal(res.divergences.length,1);
 assert.equal(compare(a,null),null);
});
