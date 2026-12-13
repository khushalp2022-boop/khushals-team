;(()=>{
const q=s=>document.querySelector(s),form=q('#customerLogin'),problem=q('#problem')
q('#showCustomer').onchange=e=>form.elements.pass.type=e.target.checked?'text':'password'
function switchTo(customer){
form.elements.pass.type='password'
loginForm.hidden=customer;form.hidden=!customer
loginForm.reset();form.reset();problem.textContent=''
loginForm.elements.namedItem("pin").type='password'
q('.banner p').textContent=customer?'Personal statement':'Merchant ledger'
}
q('#switchCustomer').onclick=()=>switchTo(true)
q('#switchMerchant').onclick=()=>switchTo(false)
let access,expiry
function logout(){access=null;location.replace(location.pathname+'#customer');location.reload()}
if(location.hash==='#customer')switchTo(true)
const money=n=>'₹'+(n/100).toLocaleString('en-IN',{maximumFractionDigits:2})
const safe=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
async function show(){
let res=await fetch('/api/customer',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(access),cache:'no-store',signal:AbortSignal.timeout(12000)})
if(!res.ok)throw Error(res.status===429?'Too many attempts. Try again in one minute.':res.status===401?'Check your WhatsApp number and password or ask your shopkeeper for a reset.':'Unable to load. Try again online.')
let a=await res.json()
if(!access)return
form.reset()
q('#root').innerHTML='<header><div class="wrap"><div class="brand">My Khata</div><button id="exit" class="outline">Log out</button></div></header><section class="personal wrap"><div class="head title"><div><h1>'+safe(a.name)+'</h1><small>My account</small></div><button id="refresh" class="outline">Refresh</button></div><article class="hero">Amount to pay<h2>'+money(a.balance)+'</h2><small>'+(a.balance?'Outstanding balance':'Paid in full')+'</small></article><div class="head totals"><div>Purchases<h3>'+money(a.purchased)+'</h3></div><div>Payments<h3>'+money(a.paid)+'</h3></div></div><article><h3>My purchases and payments</h3>'+(a.rows.map(e=>'<div class="row"><div class="grow"><b>'+(e.payment?'Payment received':safe(e.item))+'</b><small>'+new Date(e.t).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})+(e.payment?'':' · '+e.qty+' × '+money(e.price))+'</small></div><strong class="'+(e.payment?'paid':'')+'">'+(e.payment?'−':'')+money(e.amount)+'</strong></div>').join('')||'<p>No transactions yet.</p>')+'</article><p>Only synced records appear here. This view locks after five minutes.</p></section>'
q('#exit').onclick=logout
q('#refresh').onclick=()=>show().catch(logout)
clearTimeout(expiry);expiry=setTimeout(logout,300000)
}
form.onsubmit=async e=>{
e.preventDefault()
access={action:'statement',phone:form.elements.phone.value,password:form.elements.pass.value}
problem.textContent='Opening account…'
form.querySelector('.primary').disabled=true;q('#switchMerchant').disabled=true
try{await show()}catch(err){access=null;problem.textContent=navigator.onLine?err.message:'Connect to the internet to view your account.';form.querySelector('.primary').disabled=false;q('#switchMerchant').disabled=false}
}
})()
