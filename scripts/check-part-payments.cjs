// Run after npm install --prefix tmp/order-test --no-save @electric-sql/pglite@0.6.3
const {PGlite} = require('../tmp/order-test/node_modules/@electric-sql/pglite');
const assert = require('node:assert/strict');
const ts = require('typescript');
const fs = require('node:fs');
const pg = new PGlite();
let manager = true;
const database = {
  prepare(sql) { return {bind: (...args) => ({sql,args})}; },
  batch: statements => pg.transaction(async tx => {
    const results = [];
    for (const {sql,args} of statements) results.push({results:(await tx.query(sql,args)).rows});
    return results;
  })
};
function load(file,imports={}) {
  const exports = {};
  const js = ts.transpileModule(fs.readFileSync(file,'utf8'),{
    compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}
  }).outputText;
  new Function('require','exports',js)(name=>imports[name],exports);
  return exports;
}
const {POST} = load('app/api/orders/[id]/payment/route.ts',{
  '@/lib/finance':load('lib/finance.ts'),
  '@/db/client':{database},
  '@/app/chatgpt-auth':{getChatGPTUser:async role=>role==='finance' && manager}
});
async function pay(expectedAmount,amount,code) {
  const result = await POST({json:async()=>({expectedAmount,amount})},{params:Promise.resolve({id:'order'})});
  const data = await result.json();
  assert.equal(result.status,code,JSON.stringify(data));
  return data;
}
(async()=>{
  await pg.exec('CREATE SCHEMA neon_auth; CREATE TABLE neon_auth."user" (id text, name text, email text)');
  for (const file of fs.readdirSync('drizzle/neon').filter(f=>f.endsWith('.sql')).sort())
    await pg.exec(fs.readFileSync('drizzle/neon/'+file,'utf8'));
  await pg.exec(`INSERT INTO work_items(id,kind,title,status,price,currency,created_at,updated_at)
    VALUES ('order','project','Printing','Planning','100','GHS',1,1)`);
  manager=false;
  await pay('100','25',403);
  manager=true;
  for(const amount of ['0','-1','100.01','2.222','',null,30]) await pay('100',amount,400);
  assert.equal((await pay('100','25.25',201)).remaining,'74.75');
  await pay('100','25.25',409);
  await pg.exec("UPDATE work_items SET status='Pending' WHERE project_id='order'");
  await pay('100','15',409);
  await pg.exec("UPDATE work_items SET status='Completed' WHERE project_id='order'");
  assert.equal((await pay('74.75','50',201)).remaining,'24.75');
  assert.equal((await pay('24.75',undefined,201)).remaining,'0.00');
  assert.equal((await pay('24.75','24.75',200)).alreadyPaid,true);
  const receipts=await pg.query("SELECT amount FROM work_items WHERE project_id='order' AND kind='finance' AND currency='GHS' AND direction='Income'");
  assert.deepEqual(receipts.rows.map(r=>Number(r.amount)).sort(),[24.75,25.25,50]);
  console.log('PASS part payments, stale retries, permissions, pending payments, validation and final settlement');
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>pg.close());
