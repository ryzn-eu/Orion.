const site='net-orion.it'
const services={[site]:['Orion','','','Copertura']}
const host=document.createElement('div')
host.setAttribute('translate','no')
document.body.append(host)
const root=host.attachShadow({mode:'open'})
root.innerHTML=`<style>
:host{font:15px/1.45 system-ui;color:#122744;text-align:left;letter-spacing:normal}
*{box-sizing:border-box}button,a,input,select,textarea{font:inherit}
button,a{cursor:pointer;border:none;border-radius:12px;padding:10px 14px;background:#114f61;color:white;text-decoration:none}
button:disabled{opacity:.55}button:hover,a:hover{filter:brightness(1.15)}
dialog{color-scheme:light;background:white;color:#112943;border:none;border-radius:22px;width:min(460px,94vw);padding:24px;max-height:86dvh;box-shadow:0 22px 90px #00132955}
dialog::backdrop{background:#031728aa}h2,h3,p{margin:8px 0 14px}small{color:#196358;font-weight:700}
.close{float:right}input,select,textarea{width:100%;margin:5px 0 14px;padding:12px;border:1px solid #aebcc7;border-radius:10px;color:#10243a;background:white}
article{border-top:1px solid #dee5eb;padding:12px 0;overflow-wrap:anywhere}
article button,form button{margin:4px;font-size:14px}.secondary{background:#e8f1f3;color:#114f61}
output{display:block;color:#9e3b15;white-space:pre-line}#news{white-space:pre-wrap;overflow-wrap:anywhere}
@media print{.bar,dialog{display:none}}
</style>
<dialog aria-label="Area Horizon"><button class="close" aria-label="Chiudi">×</button><small>HORIZON ID</small><h2></h2><p id="news"></p><output role="status"></output><section></section></dialog>`
const $=q=>root.querySelector(q)
const node=(tag,text,parent)=>{const el=document.createElement(tag);el.textContent=text;parent.append(el);return el}
const dialog=$('dialog'),section=$('section')
$('.close').onclick=()=>dialog.close()
let auth,api,topic=services[site]?.[3],generation=0
const status=text=>$('output').textContent=text
async function call(path,data,anonymous=false){
 const headers={}
 if(!anonymous)headers.Authorization='Bearer '+await auth.currentUser.getIdToken()
 if(data)headers['Content-Type']='application/json'
 const res=await fetch('https://horizon-portali.se-02-ba-bro.workers.dev/'+path,{method:data?'POST':'GET',headers,body:JSON.stringify(data)})
 if(!res.ok)throw Error(res.status===429?'Limite giornaliero raggiunto.':'Servizio non disponibile. Riprova tra poco.')
 return res.json()
}
function action(button,fn){
 return async e=>{
  e.preventDefault()
  button.disabled=true
  status('')
  try{await fn()}catch(err){status(err.code?'Operazione non riuscita. Controlla le credenziali e riprova.':err.message)}
  finally{button.disabled=false}
 }
}
function button(label,fn,parent=section){
 const b=node('button',label,parent)
 b.type='button'
 b.onclick=action(b,fn)
 return b
}
async function render(){
 const current=++generation
 section.replaceChildren()
 status('')
 const user=auth.currentUser
 if(!user){
  section.innerHTML=`<p>Usa lo stesso account di SB-Horizon Italia ed Europa.</p><form><label>Email<input type="email" autocomplete="username" required></label><label>Password<input type="password" autocomplete="current-password" required></label><button>Accedi</button></form><p><a style="display:inline-block" href="https://sb-horizon.it/">Crea un account su Horizon Italia ↗</a></p>`
  const form=$('form'),email=$('input'),pass=$('input[type=password]')
  form.onsubmit=action($('form button'),()=>api.signInWithEmailAndPassword(auth,email.value.trim(),pass.value))
  button('Recupera password',async()=>{
   if(!email.reportValidity())return
   await api.sendPasswordResetEmail(auth,email.value.trim())
   status('Se l’account esiste, controlla la posta.')
  }).className='secondary'
  return
 }
 node('article',user.email,section)
 button('Esci',()=>api.signOut(auth)).className='secondary'
 if(!user.emailVerified)button('Verifica email',async()=>{await api.sendEmailVerification(user);status('Controlla la posta e accedi di nuovo.')})
 try{
  const {tickets,staff,line}=await call('me')
  if(current!==generation)return
  node('h3','La mia linea Orion',section)
  if(line){
   const card=node('article',line.label+' · '+line.state,section)
   node('p',line.used===null?'Consumi non disponibili':line.month+' · '+line.used.toLocaleString('it-IT')+' GB utilizzati',card)
   node('small','Aggiornamento manuale dello staff · '+line.updated+' UTC',card)
  }else{
   node('p',user.emailVerified?'Per associare la linea apri una richiesta di assistenza. Lo staff verificherà la titolarità.':'Verifica la tua email per consultare i dati della linea.',section)
  }
  button('Verifica connessione al portale',async()=>{
   const start=performance.now()
   await call('notice',undefined,true)
   status('Portale raggiungibile · risposta in '+Math.round(performance.now()-start)+' ms')
  })
  node('h3','Le mie richieste',section)
  const select=node('select','',section)
  select.setAttribute('aria-label','Oggetto della richiesta')
  for(const name of new Set([services[site][3],'Assistenza','Promozioni']))node('option',name,select)
  select.value=topic
  const question=node('textarea','',section)
  question.placeholder='Descrivi la richiesta. Evita password e dati sensibili.'
  question.setAttribute('aria-label','Messaggio per lo staff')
  question.maxLength=350
  question.value=draft
  question.required=true
  question.oninput=()=>{draft=question.value}
  button('Invia richiesta',async()=>{if(!question.value.trim())return status('Scrivi la richiesta prima di inviarla.');topic=select.value;const {id}=await call('ticket',{topic,question:question.value});draft='';await render();status('Richiesta n. '+id+' ricevuta.')})
  button('Aggiorna',render).className='secondary'
  node('p','Controlla qui lo stato delle richieste inviate da questo portale.',section)
  const row=(t,parent)=>{const entry=node('article','#'+t.id+' · '+t.topic+' · '+t.created.slice(0,10)+' — '+t.state,parent)
   if(t.question)node('p',t.question,entry)
   if(t.reply)node('p','Staff · '+t.reply,entry)
   return entry
  }
  for(const t of tickets)row(t,section)
  if(!staff)return
  node('h3','CMS · Avviso pubblico',section)
  const area=node('textarea','',section)
  area.maxLength=240
  area.setAttribute('aria-label','Testo avviso')
  area.value=$('#news').textContent
  button('Pubblica',async()=>{await call('notice',{message:area.value});await news();status('Avviso aggiornato.')})
  button('Rimuovi avviso',async()=>{await call('notice',{message:''});area.value='';await news()}).className='secondary'
  const {rows,stats}=await call('queue')
  if(current!==generation)return
  node('h3','Attività · ultimi 30 giorni',section)
  node('p',stats.users+' utenti con richieste · '+stats.total+' richieste',section)
  for(const t of rows){
   const el=row(t,section)
   const details=node('details','',el)
   node('summary','Aggiorna linea associata alla richiesta',details)
   const form=node('form','',details)
   form.innerHTML=`<label>Offerta<input name="plan" maxlength="60" required></label>
    <label>Stato<select name="state"><option>In attivazione</option><option>Attiva</option><option>Manutenzione</option><option>Sospesa</option><option>Cessata</option></select></label>
    <label>Mese<input type="month" name="month" required></label>
    <label>GB utilizzati (facoltativo)<input name="used" type="number" step="any" min="0" max="10000000"></label>
    <label><input style="width:auto" type="checkbox" required> Ho verificato la titolarità. Sostituisci i dati della linea dell’utente.</label>
    <button>Salva linea</button>`
   form.onsubmit=action(form.querySelector('button'),async()=>{
    const fields=new FormData(form)
    await call('line',{id:t.id,label:fields.get('plan'),state:fields.get('state'),month:fields.get('month'),used:fields.get('used')===''?null:Number(fields.get('used'))})
    details.open=false
    status('Linea aggiornata per la richiesta n. '+t.id)
   })
   const response=node('textarea',t.reply||'',el)
   response.placeholder='Risposta privata'
   response.maxLength=350
   response.setAttribute('aria-label','Risposta alla richiesta '+t.id)
   button('Invia risposta',async()=>{await call('reply',{id:t.id,reply:response.value});await render()},el)
   if(t.state!=='Chiusa')for(const state of ['In lavorazione','Chiusa'])button(state,async()=>{await call('state',{id:t.id,state});await render()},el)
  }
 }catch(err){if(current===generation)status(err.message)}
}
async function news(){
 const {message}=await call('notice',undefined,true)
 $('#news').textContent=message||''
}
let draft='', loading
export function openPortal(choice,draftText=''){
 draft=draftText
 if(!loading) loading=start().catch(()=>{
  loading=null
  status('Horizon ID non disponibile. Chiudi e riprova.')
 })
 topic=choice
 dialog.showModal()
 if(auth)render()
 else status('Connessione a Horizon ID… Se il servizio non risponde, ricarica la pagina.')
}
async function start(){
 $('h2').textContent=services[site][0]

 const base='https://www.gstatic.com/firebasejs/10.5.0/'
 const [app,sdk]=await Promise.all([import(base+'firebase-app.js'),import(base+'firebase-auth.js')])
 api=sdk
 auth=sdk.getAuth(app.getApps().length?app.getApp():app.initializeApp({apiKey:'AIzaSyBJjhL9-d-2QMKDYviV7KfYhUOHWDAoasU',authDomain:'horizongls.firebaseapp.com',projectId:'horizongls'}))
 sdk.onAuthStateChanged(auth,user=>{

  if(dialog.open)render()
  else{generation++;section.replaceChildren()}
 })
 news().catch(()=>{})
}
