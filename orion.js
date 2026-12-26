const get=id=>document.getElementById(id)
const sky=get('sky')
for(let i=0;i<62;i++){
 const dot=document.createElement('i')
 dot.style.cssText='top:0;left:'+Math.random()*100+'%;animation-duration:'+(9+Math.random()*14)+'s;animation-delay:-'+Math.random()*22+'s'
 sky.append(dot)
}
function pause(value){
 sky.classList.toggle('paused',value)
 get('snow').textContent=value?'▶':'Ⅱ'
 get('snow').setAttribute('aria-label',value?'Avvia neve':'Pausa neve')
}
pause(matchMedia('(prefers-reduced-motion: reduce)').matches)
get('snow').onclick=()=>pause(!sky.classList.contains('paused'))
function toggleNav(open){
 get('links').classList.toggle('open',open)
 get('menu').setAttribute('aria-expanded',open)
}
get('menu').onclick=()=>toggleNav(!get('links').classList.contains('open'))
get('links').onclick=()=>toggleNav(false)
document.addEventListener('keydown',e=>{if(e.key==='Escape')toggleNav(false)})
get('legal').onclick=()=>get('notes').showModal()
const descriptions=[
 'La fibra collega la stazione alla rete principale. Da qui il segnale radio raggiunge gli edifici nella zona servita.',
 'L’antenna riceve e trasmette dati. Edifici, rilievi e vegetazione possono limitare la visibilità verso la stazione.',
 'Un cavo collega l’antenna al router. In casa puoi usare Wi-Fi o Ethernet, a seconda dei dispositivi.'
]
const buttons=document.querySelectorAll('.tabs button')
buttons.forEach((b,i)=>b.onclick=()=>{
 buttons.forEach((btn,j)=>{
  btn.classList.toggle('active',i===j)
  btn.setAttribute('aria-pressed',i===j)
  get('nodes').children[j].classList.toggle('lit',i===j)
 })
 get('desc').textContent=descriptions[i]
})
buttons[0].click()
const town=get('town')
get('local').oninput=()=>{
 get('draft').textContent=''
 get('review').hidden=true
 town.setCustomValidity('')
}
get('local').onsubmit=e=>{
 e.preventDefault()
 if(!/^[\p{L}][\p{L} .’'/-]+$/u.test(town.value.trim())){
  town.setCustomValidity('Indica il nome del comune.')
  return town.reportValidity()
 }
 get('draft').textContent='Richiedo una verifica di copertura FWA per '+town.value.trim()+' ('+get('zip').value+'). Utilizzo: '+get('type').value+'.'
 get('review').hidden=false
 get('review').querySelector('button').focus()
}
let portal
document.querySelectorAll('[data-portal]').forEach(button=>button.onclick=async()=>{
 toggleNav(false)
 try{
  portal??=import('./portal.js')
  const api=await portal
  api.openPortal(button.dataset.portal,button.dataset.portal==='Copertura'?get('draft').textContent:'')
 }catch{
  portal=null
  alert('Portale non disponibile. Riprova o chiama il gruppo al numero 030 540 9202.')
 }
})
get('health').onclick=async function(){
 this.disabled=true
 const output=get('response')
 output.textContent='Verifica in corso…'
 const start=performance.now()
 try{
  const result=await fetch('https://horizon-portali.se-02-ba-bro.workers.dev/notice',{cache:'no-store',signal:AbortSignal.timeout(6000)})
  if(!result.ok)throw Error()
  const {message}=await result.json()
  output.textContent='Portale raggiungibile in '+Math.round(performance.now()-start)+' ms. Il test misura la risposta del portale, non la velocità della linea. '+(message||'')
 }catch{
  output.textContent='Portale non raggiungibile da questo dispositivo. Riprova o chiama 030 540 9202.'
 }finally{this.disabled=false}
}
