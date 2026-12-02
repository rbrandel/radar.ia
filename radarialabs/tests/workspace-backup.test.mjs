import test from "node:test";
import assert from "node:assert/strict";
import {makeWorkspace,storagePlan,validateWorkspace,WORKSPACE_KEYS} from "../workspace-backup.mjs";
const data = {
 [WORKSPACE_KEYS[0]]: {version:1,items:[{id:"COL1",title:"Teste",triage:"selected"}]},
 [WORKSPACE_KEYS[1]]: {version:1,candidates:[{id:"COL1"}],analyses:[],decisions:[]},
 [WORKSPACE_KEYS[2]]: []
};
const saved = Object.fromEntries(Object.entries(data).map(([k,v])=>[k,JSON.stringify(v)]));
test("backup roundtrip with all three local collections",()=>{
 const backup = makeWorkspace(key => saved[key] ?? null,"2026-11-29T12:00:00Z");
 assert.equal(backup.publication_enabled,false);
 assert.equal(storagePlan(backup).length,3);
 assert.deepEqual(JSON.parse(storagePlan(backup)[0].value),data[WORKSPACE_KEYS[0]]);
});
test("rejects unrecognized keys and auto publication",()=>{
 const base = makeWorkspace(key=>saved[key]??null,"2026-11-29T12:00:00Z");
 assert.throws(()=>validateWorkspace({...base,publication_enabled:true}));
 assert.throws(()=>validateWorkspace({...base,data:{...base.data,evil:{secret:"x"}}}));
});
test("rejects invalid editorial values",()=>{
 const base=makeWorkspace(key=>saved[key]??null,"2026-11-29T12:00:00Z");
 const invalid=structuredClone(base);
 invalid.data[WORKSPACE_KEYS[0]].items[0].triage="published";
 assert.throws(()=>storagePlan(invalid));
});
test("rejects empty restore",()=>{
 const blank=makeWorkspace(()=>null,"2026-11-29T12:00:00Z");
 assert.throws(()=>storagePlan(blank));
});
