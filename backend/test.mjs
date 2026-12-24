import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import worker from './worker.mjs'
const db=new DatabaseSync(':memory:')
db.exec(readFileSync(new URL('./schema.sql',import.meta.url),'utf8'))
const DB={
 prepare(sql){
  const stmt=db.prepare(sql)
  return {bind:(...args)=>({
   all:()=>({results:stmt.all(...args)}),first:()=>stmt.get(...args)??null,
   run:()=>{const {changes,lastInsertRowid}=stmt.run(...args);return {meta:{changes,last_row_id:lastInsertRowid}}}
  })}
 },
 batch:items=>items.map(q=>q.run())
}
let user={localId:'a',email:'dev@infohorizon.it',emailVerified:false}
global.fetch=async()=>Response.json({users:[user]})
let origin='https://net-orion.it'
const request=(path,data)=>worker.fetch(new Request('https://localhost/'+path,{
 method:data?'POST':'GET',body:JSON.stringify(data),headers:{Origin:origin,Authorization:'Bearer '+'x'.repeat(200),'Content-Type':'application/json','Content-Length':String(JSON.stringify(data)?.length||0)}
}),{DB})
assert.equal((await request('queue')).status,403)
assert.equal((await request('notice',{message:'x'})).status,403)
const ticket=()=>request('ticket',{topic:'Assistenza',question:'Test'})
assert.equal((await ticket()).status,200)
assert.equal((await (await request('me')).json()).tickets[0].question,'Test')
user.localId='b'
assert.equal((await (await request('me')).json()).tickets.length,0)
user.emailVerified=true
assert.equal((await (await request('queue')).json()).stats.users,1)
assert.equal((await request('reply',{id:1,reply:'Ok'})).status,200)
assert.equal((await request('notice',{message:'Test'})).status,200)
origin='https://infohorizon.it'
assert.equal((await request('state',{id:1,state:'Chiusa'})).status,404)
assert.equal((await request('reply',{id:1,reply:'No'})).status,404)
assert.deepEqual(await (await request('notice')).json(),{})
origin='https://net-orion.it'
user={localId:'a'}
assert.equal((await (await request('me')).json()).tickets[0].reply,'Ok')
for(let i=1;i<10;i++)assert.equal((await ticket()).status,200)
assert.equal((await ticket()).status,429)
origin='https://invalid.example'
assert.equal((await request('me')).status,403)
origin='https://net-orion.it'
const line={id:1,label:'FWA',state:'Attiva',used:41,month:'2026-12'}
assert.equal((await request('line',line)).status,403)
user={localId:'b',email:'dev@infohorizon.it',emailVerified:true}
assert.equal((await request('line',{...line,used:-3})).status,400)
assert.equal((await request('line',line)).status,200)
assert.equal((await (await request('me')).json()).line,null)
user={localId:'a',emailVerified:true}
assert.equal((await (await request('me')).json()).line.used,41)
origin='https://infohorizon.it'
assert.equal((await (await request('me')).json()).line,null)
