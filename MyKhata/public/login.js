navigator.serviceWorker?.register('/sw.js')
const loginForm=document.querySelector('#unlock')
let storePass=''
document.querySelector('#show').onchange=e=>loginForm.pin.type=e.target.checked?'text':'password'
async function verifier(pin,salt){
const enc=new TextEncoder(),key=await crypto.subtle.importKey('raw',enc.encode(pin),'PBKDF2',false,['deriveBits'])
return String(new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',iterations:600000,salt:enc.encode(salt)},key,256)))
}
loginForm.onsubmit=async e=>{
e.preventDefault()
let pin=loginForm.pin.value,err=document.querySelector('#error'),b=loginForm.querySelector('button')
err.textContent='';b.disabled=true;b.textContent='Checking…'
try{
if(!/^\d{6}$/.test(pin))throw Error('Enter six digits.')
let r=await fetch('/api/sync',{method:'POST',headers:{'Content-Type':'application/json','X-Store-Pin':pin},body:'{"login":true}',signal:AbortSignal.timeout(8000)}).catch(()=>null)
if(r?.status===429)throw Error('Too many attempts. Try again in a minute.')
if(r?.status===401)throw Error('Incorrect password. Please try again.')
if(r?.status===204){
let salt=crypto.randomUUID()
localStorage.setItem('khataAccess',JSON.stringify({salt,check:await verifier(pin,salt)}))
}else{
let saved=JSON.parse(localStorage.getItem('khataAccess'))
if(!saved)throw Error('Connect to the internet for your first login.')
if(await verifier(pin,saved.salt)!==saved.check)throw Error('Incorrect password. Please try again.')
}
storePass=pin;loginForm.pin.value=''
let script=document.createElement('script');script.src='/ledger.js';script.onerror=()=>{err.textContent='Reconnect and reload to finish setup.';b.disabled=false;b.textContent='Log in →'};document.body.append(script)
}catch(ex){err.textContent=ex.message;b.disabled=false;b.textContent='Log in →';loginForm.pin.select()}
}
function lockStore(){storePass='';document.body.replaceChildren();location.reload()}
window.addEventListener('pageshow',e=>{if(e.persisted)lockStore()})
