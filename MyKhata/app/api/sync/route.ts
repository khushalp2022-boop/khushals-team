import {env} from 'cloudflare:workers'
export async function POST(req:Request){
const db=(env as any).DB
const address=req.headers.get('cf-connecting-ip')||'unknown'
const minute=Math.floor(Date.now()/60000)
const secret=(env as any).STORE_PIN
if(!secret)return new Response(null,{status:503})
const pin=req.headers.get('X-Store-Pin')
if(pin!==secret){
await db.prepare('INSERT INTO attempts VALUES(?,?,1) ON CONFLICT(address) DO UPDATE SET tries=CASE WHEN minute=excluded.minute THEN tries+1 ELSE 1 END, minute=excluded.minute').bind(address,minute).run()
}
const limited=await db.prepare('SELECT tries FROM attempts WHERE address=? AND minute=?').bind(address,minute).first()
if(limited?.tries>=8)return new Response(null,{status:429})
if(pin!==secret)return new Response(null,{status:401})
const {key,events,login}=await req.json() as any
if(login===true)return new Response(null,{status:204})
if(!/^[a-f0-9-]{36}$/.test(key)||!Array.isArray(events)||events.length>60)return new Response(null,{status:400})
const shop=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key)))).join('-')

if(events.length)await db.batch(events.map((e:any)=>db.prepare('INSERT OR IGNORE INTO events VALUES(?,?,?)').bind(shop,e.id,JSON.stringify(e))))
const {results}=await db.prepare('SELECT data FROM events WHERE shop=?').bind(shop).all()
return Response.json(results.map((r:any)=>JSON.parse(r.data)))
}
