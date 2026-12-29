import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
const html=fs.readFileSync('index.html','utf8'), sync=fs.readFileSync('sync.js','utf8')
const ctx=vm.createContext({TextEncoder})
vm.runInContext(html.slice(html.indexOf('const fresh='),html.indexOf('let db=fresh()')) + html.slice(html.indexOf('function valid('),html.indexOf('function commit(')) + sync.slice(0,sync.indexOf('const syncButton=')),ctx)
const exec=s=>vm.runInContext(s,ctx)
test('valid empty wallet and reject malformed backup',()=>{assert.equal(exec('valid(fresh())'),true);assert.equal(exec('valid(null)'),false);assert.equal(exec('valid({allow:500000,g:[],t:[]})'),false)})
test('independent deposits merge and canonical key order is ignored',()=>{assert.equal(exec(`(()=>{const b=fresh(),l=fresh(),r=fresh(),x={id:2,n:25000,g:1,d:'2027-01-01T10:00',c:'Allowance',desc:'Test',ref:'',method:'',spend:false};l.t.push(x);r.t.push({...x,id:3,n:75000});return sum(combine(b,l,r).t)})()`),100000);assert.equal(exec("equal({a:1,b:2},{b:2,a:1})"),true)})
test('duplicate references and negative balances rejected; concurrent edit conflicts',()=>{assert.equal(exec(`(()=>{const b=fresh(),x={id:2,n:-100,g:1,d:'2027-01-01T10:00',c:'Other',desc:'Test',ref:'a',method:'',spend:true};b.t.push(x);return valid(b)})()`),false);assert.throws(()=>exec("combine(fresh(),{...fresh(),allow:1},{...fresh(),allow:2})"),/conflict/)})

test('motorcycles keep the primary goal and separate future and funded states',()=>{
 const check=expr=>exec(`(()=>{const b=fresh(),g={id:2,name:'Bike',target:20000000,plan:0,end:'',bike:{brand:'KTM',model:'390 Duke',state:'future',photo:''}};b.g.push(g);const t={id:4,n:50000,g:2,d:'2027-01-02T12:00',c:'Allowance',desc:'Bike',ref:'',method:'',spend:false};${expr};return valid(b)})()`)
 assert.equal(check(''),true)
 assert.equal(check('b.g[0].bike=g.bike'),false)
 assert.equal(check('g.plan=50000'),false)
 assert.equal(check('b.t.push(t)'),false)
 assert.equal(check("g.bike.state='active';g.plan=50000;g.end='2029-12-31';b.t.push(t)"),true)
})
