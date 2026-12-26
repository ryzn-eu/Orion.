const rome = new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Rome',day:'2-digit',month:'2-digit'})
function season(date=new Date()){
  const [day,month]=rome.format(date).split('/').map(Number)
  return month===12 || (month===1 && day<=6)
}
function updateSeason(){
  document.documentElement.classList.toggle('winter',season())
}
updateSeason()
setInterval(updateSeason,15000)
document.addEventListener('visibilitychange',updateSeason)
