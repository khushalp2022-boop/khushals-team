import {env} from 'cloudflare:workers'
const hash=async (s:string)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)))).join('-')
const reply=(data:any,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}})
export async function POST(req:Request){
const db=(env as any).DB
const data:any=await req.json().catch(()=>null)
if(!data||typeof data!=='object')return reply(null,400)
const {action,key,c,password}=data
let phone=typeof data.phone==='string'?data.phone.replace(/[\s().\u200e\u200f-]/g,''):''
if(/^0[6-9]\d{9}$/.test(phone))phone=phone.slice(1)
if(/^\d{10}$/.test(phone))phone='91'+phone
phone=phone.replace(/^(\+|00)/,'')
const valid=/^[1-9]\d{7,14}$/.test(phone)&&(!phone.startsWith('91')||/^91[6-9]\d{9}$/.test(phone))&&typeof password==='string'&&password.trim().length>=8&&password.length<=128
const pepper=(env as any).CUSTOMER_SECRET
if(!pepper)return reply(null,503)
const phoneId=await hash(pepper+':number:'+phone)
async function derive(salt:string){
const enc=new TextEncoder()
const raw=await crypto.subtle.importKey('raw',enc.encode(pepper+':password:'+password),'PBKDF2',false,['deriveBits'])
return Array.from(new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',salt:enc.encode(salt),iterations:100000,hash:'SHA-256'},raw,256))).join('-')
}
const minute=Math.floor(Date.now()/60000)
const addr='portal:'+(req.headers.get('cf-connecting-ip')||'local')
const limited=await db.prepare('SELECT tries FROM attempts WHERE address=? AND minute=?').bind(addr,minute).first()
if(limited?.tries>=8)return reply(null,429)
async function deny(){
await db.prepare('INSERT INTO attempts VALUES(?,?,1) ON CONFLICT(address) DO UPDATE SET tries=CASE WHEN minute=excluded.minute THEN tries+1 ELSE 1 END, minute=excluded.minute').bind(addr,minute).run()
return reply(null,401)
}
const secret=(env as any).STORE_PIN
if(!secret)return reply(null,503)
if(action==='statement'){
if(!valid)return deny()
const auth=await db.prepare('SELECT shop,customer,salt,digest FROM phone_logins WHERE phone=?').bind(phoneId).first()
const digest=await derive(auth?.salt||crypto.randomUUID())
if(!auth||auth.digest!==digest)return deny()
const {results}=await db.prepare('SELECT data FROM events WHERE shop=?').bind(auth.shop).all()
const events=results.map((r:any)=>JSON.parse(r.data)).sort((a:any,b:any)=>a.t-b.t||(a.id<b.id?-1:1))
const products=new Map(),rows=[]
let balance=0,name='',purchased=0,paid=0
for(const e of events){
const mine=String(e.c)===auth.customer
if(e.type==='Customer'&&mine)name=e.name
if(e.type==='Product')products.set(String(e.p),{...e})
const product=products.get(String(e.p))
if(e.type==='Stock'&&product&&product.q+e.q>=0)product.q+=e.q
if(e.type==='Credit sale'&&product&&product.q>=e.q){
product.q-=e.q
if(mine){
const amount=product.price*e.q
balance+=amount;purchased+=amount
rows.unshift({t:e.t,item:product.name,qty:e.q,price:product.price,amount})
}}
if(mine&&e.type==='Payment'&&balance>=e.a){
balance-=e.a;paid+=e.a
rows.unshift({t:e.t,payment:true,amount:e.a})
}}
return name?reply({name,balance,purchased,paid,rows}):deny()
}
if(req.headers.get('X-Store-Pin')!==secret)return deny()
if(typeof key!=='string'||!/^[a-f0-9-]{36}$/.test(key)||typeof c!=='string'||!(/^[a-f0-9-]{1,36}$/.test(c)))return reply(null,400)
const shop=await hash(key)
if(action==='revoke'){
await db.prepare('DELETE FROM phone_logins WHERE shop=? AND customer=?').bind(shop,c).run()
return reply({active:false})
}
if(action==='status')return reply({active:!!await db.prepare('SELECT 1 FROM phone_logins WHERE shop=? AND customer=?').bind(shop,c).first()})
if(action!=='issue'||!valid||password===secret)return reply(null,400)
const exists=await db.prepare("SELECT 1 FROM events WHERE shop=? AND json_extract(data,'$.type')='Customer' AND CAST(json_extract(data,'$.c') AS TEXT)=?").bind(shop,c).first()
if(!exists)return reply(null,409)
const salt=crypto.randomUUID()
try{
await db.prepare('INSERT INTO phone_logins VALUES(?,?,?,?,?) ON CONFLICT(shop,customer) DO UPDATE SET phone=excluded.phone,salt=excluded.salt,digest=excluded.digest').bind(shop,c,phoneId,salt,await derive(salt)).run()
}catch(e){if(String(e).includes('UNIQUE'))return reply(null,422);throw e}
return reply({active:true})
}
