const sites = ['sbrotto-holding.it','infohorizon.it','net-orion.it','sb-horizon.it','sb-horizon.eu']
const lookup = 'https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=AIzaSyBJjhL9-d-2QMKDYviV7KfYhUOHWDAoasU'
export default {
 async fetch(req,{DB}) {
  const origin=req.headers.get('Origin')||''
  const site=sites.find(s=>origin==='https://'+s||origin==='https://www.'+s)
  if(!site) return new Response(null,{status:403})
  const headers={'Access-Control-Allow-Origin':origin,'Vary':'Origin','Access-Control-Allow-Headers':'Authorization, Content-Type','Access-Control-Allow-Methods':'GET, POST','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}
  const send=(data,status=200)=>Response.json(data,{headers,status})
  if(req.method==='OPTIONS')return new Response(null,{headers,status:204})
  const path=new URL(req.url).pathname
  const sql=(q,...args)=>DB.prepare(q).bind(...args)
  try {
   if(path==='/notice'&&req.method==='GET')return send(await sql('SELECT message FROM notices WHERE site=?',site).first()||{})
   const idToken=req.headers.get('Authorization')?.match(/^Bearer ([\w.-]{100,4096})$/)?.[1]
   if(!idToken)return send({},401)
   const result=await fetch(lookup,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({idToken})})
   if(!result.ok)return send({},401)
   const user=(await result.json()).users?.[0]
   if(!user?.localId||user.disabled)return send({},401)
   const uid=user.localId
   const staff=user.emailVerified===true&&user.email==='dev@infohorizon.it'
   if(req.method==='GET'&&path==='/me'){
    const tickets=await sql('SELECT id,topic,state,created,question,reply FROM tickets LEFT JOIN details ON ticket=id WHERE uid=? AND site=? ORDER BY id DESC LIMIT 50',uid,site).all()
    const line=site==='net-orion.it'&&user.emailVerified===true
     ?await sql("SELECT label,state,used,month,updated FROM lines WHERE uid=?",uid).first():null
    return send({staff,tickets:tickets.results,line})
   }
   if(!staff&&path!=='/ticket')return send({},403)
   if(req.method==='GET'&&path==='/queue'){
    const rows=await sql('SELECT id,topic,state,created,question,reply FROM tickets LEFT JOIN details ON ticket=id WHERE site=? ORDER BY id DESC LIMIT 100',site).all()
    const stats=await sql("SELECT count(distinct uid) users,count(*) total FROM tickets WHERE site=? AND created>=datetime('now','-30 days')",site).first()
    return send({stats,rows:rows.results})
   }
   if(req.method!=='POST'||req.headers.get('Content-Type')!=='application/json'||Number(req.headers.get('Content-Length')??Infinity)>2048)return send({},400)
   const data=await req.json().catch(()=>null)
   if(!data)return send({},400)
   if(path==='/ticket'&&['Assistenza','Copertura','Documenti','Partnership','Promozioni'].includes(data.topic)){
    if(typeof data.question!=='string'||data.question.length>350)return send({},400)
    const [r]=await DB.batch([
     sql("INSERT INTO tickets(uid,site,topic) SELECT ?,?,? WHERE (SELECT count(*) FROM tickets WHERE uid=? AND created>=datetime('now','-1 day'))<10",uid,site,data.topic,uid),
     sql('INSERT INTO details(ticket,question) SELECT last_insert_rowid(),? WHERE changes()=1',data.question.trim())
    ])
    return r.meta.changes?send({id:r.meta.last_row_id}):send({},429)
   }
   if(staff&&path==='/notice'&&typeof data.message==='string'&&data.message.length<=240){
    await sql('INSERT OR REPLACE INTO notices(site,message) VALUES(?,?)',site,data.message.trim()).run()
    return send({ok:true})
   }
   if(staff&&site==='net-orion.it'&&path==='/line'&&Number.isSafeInteger(data.id)){
    const {label,state,used,month}=data
    if(typeof label!=='string'||!label.trim()||label.length>60||
       !['In attivazione','Attiva','Manutenzione','Sospesa','Cessata'].includes(state)||
       (used!==null&&(!Number.isFinite(used)||used<0||used>10000000))||
       typeof month!=='string'||!/^20[0-9]{2}-(0[1-9]|1[0-2])$/.test(month))return send({},400)
    const result=await sql('INSERT OR REPLACE INTO lines(uid,label,state,used,month) SELECT uid,?,?,?,? FROM tickets WHERE id=? AND site=?',label.trim(),state,used,month,data.id,site).run()
    return send({},result.meta.changes?200:404)
   }
   if(staff&&path==='/reply'&&Number.isSafeInteger(data.id)&&typeof data.reply==='string'&&data.reply.trim()&&data.reply.length<=350){
    const r=await sql('UPDATE details SET reply=? WHERE ticket IN (SELECT id FROM tickets WHERE site=? AND id=?)',data.reply.trim(),site,data.id).run()
    return send({},r.meta.changes?200:404)
   }
   if(staff&&path==='/state'&&Number.isSafeInteger(data.id)&&['In lavorazione','Chiusa'].includes(data.state)){
    const r=await sql('UPDATE tickets SET state=? WHERE site=? AND id=?',data.state,site,data.id).run()
    return send({},r.meta.changes?200:404)
   }
   return send({},400)
  }catch{return send({},503)}
 }
}
