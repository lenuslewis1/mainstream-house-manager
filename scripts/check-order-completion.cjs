// Run after npm install --prefix tmp/order-test --no-save @electric-sql/pglite@0.6.3
const { PGlite } = require('../tmp/order-test/node_modules/@electric-sql/pglite');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const pg = new PGlite();
const database = {
  prepare(sql) {
    return { bind(...args) {
      return {
        async first() { return (await pg.query(sql,args)).rows[0]; },
        async run(client=pg) { return { meta: { changes:(await client.query(sql,args)).affectedRows } }; }
      };
    }};
  },
  batch: statements => pg.transaction(async tx => {
    const results = [];
    for (const statement of statements) results.push(await statement.run(tx));
    return results;
  })
};
function load(file) {
  const exports = {};
  const js = ts.transpileModule(fs.readFileSync(file,'utf8'), {
    compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}
  }).outputText;
  new Function('require','exports',js)(() => ({
    database, getChatGPTUser:async()=>({displayName:'Test manager'}),
    validDate:()=>false, aiResponse:async()=>JSON.stringify({tasks:[{title:'Proof',notes:''}]})
  }),exports);
  return exports;
}
const { PATCH } = load('app/api/items/[id]/route.ts');
const { autoTasks } = load('lib/auto-tasks.ts');
async function change(id,status) {
  const response=await PATCH({json:async()=>({status})},{params:Promise.resolve({id})});
  assert.equal(response.status,200);
  return (await response.json()).completedTasks;
}
(async()=>{
  await pg.exec('CREATE SCHEMA neon_auth; CREATE TABLE neon_auth."user" (id text, name text, email text)');
  for(const file of fs.readdirSync('drizzle/neon').filter(f=>f.endsWith('.sql')).sort())
    await pg.exec(fs.readFileSync('drizzle/neon/'+file,'utf8'));
  await pg.exec(`INSERT INTO work_items(id,kind,title,status,created_at,updated_at) VALUES
    ('a','project','First','Planning',1,1),('b','booking','Second','Confirmed',1,1);
    INSERT INTO work_items(id,kind,title,status,task_source_kind,task_source_id,created_at,updated_at) VALUES
    ('x','task','X','Blocked','order','a',1,1),('y','task','Y','Review','order','a',1,1),
    ('z','task','Z','Done','order','a',1,1),('c','task','C','To do','content','a',1,1),
    ('u','task','U','To do','',NULL,1,1),('t','task','T','In progress','order','b',1,1)`);
  assert.equal((await autoTasks('order','a')).added,1);
  await change('a','In review');
  await change('b','Cancelled');
  assert.equal((await pg.query('SELECT * FROM task_updates')).rows.length,0);
  assert.equal(await change('a','Delivered'),3);
  assert.equal(await change('a','Delivered'),0);
  await change('a','Planning');
  assert.deepEqual((await pg.query("SELECT id FROM work_items WHERE kind='task' AND status!='Done' ORDER BY id")).rows.map(r=>r.id),['c','t','u']);
  assert.equal((await pg.query("SELECT updated_at FROM work_items WHERE id='z'")).rows[0].updated_at,1);
  assert.equal(await change('b','Completed'),1);
  assert.equal((await pg.query("SELECT * FROM task_updates WHERE author='Test manager'")).rows.length,4);
  // Finish an order after Pomaa's last read but before it writes the checklist.
  await pg.exec("INSERT INTO work_items(id,kind,title,status,created_at,updated_at) VALUES ('late','project','Late','Planning',1,1)");
  const batch = database.batch;
  database.batch = async statements => {
    database.batch = batch;
    assert.equal(await change('late','Delivered'),0);
    return batch(statements);
  };
  const late = await autoTasks('order','late');
  assert.deepEqual(late,{state:'Done',added:0});
  assert.equal((await pg.query("SELECT * FROM work_items WHERE task_source_id='late'")).rows.length,0);
  console.log('Order, booking, generation, isolation, activity history and idempotency checks passed.');
})().catch(e=>{ console.error(e.message,e.query);process.exitCode=1; }).finally(()=>pg.close());
