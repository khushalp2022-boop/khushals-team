// Local development server. Uses the same route handlers as the hosted app.
import {createServer} from 'node:http'
import {DatabaseSync} from 'node:sqlite'
import {stripTypeScriptTypes} from 'node:module'
import {readFileSync,writeFileSync,readdirSync,mkdirSync,existsSync} from 'node:fs'
import {randomBytes,randomInt} from 'node:crypto'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
mkdirSync('.local',{recursive:true})
const config='.local/settings.json'
if(!existsSync(config))writeFileSync(config,JSON.stringify({STORE_PIN:String(randomInt(100000,1000000)),CUSTOMER_SECRET:randomBytes(32).toString('hex')},null,2),{mode:0o600})
const settings=JSON.parse(readFileSync(config,'utf8'))
if(!/^\d{6}$/.test(settings.STORE_PIN)||typeof settings.STORE_PIN!=='string'||!settings.CUSTOMER_SECRET)throw Error('Check .local/settings.json. STORE_PIN must be six digits inside quotes.')
const sql=new DatabaseSync('.local/shop.sqlite')
sql.exec('CREATE TABLE IF NOT EXISTS migrations(name TEXT PRIMARY KEY)')
function atomic(fn){
 sql.exec('BEGIN IMMEDIATE')
 try{const result=fn();sql.exec('COMMIT');return result}
 catch(error){sql.exec('ROLLBACK');throw error}
}
for(const file of readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort()){
 if(!sql.prepare('SELECT name FROM migrations WHERE name=?').get(file))atomic(()=>{
 sql.exec(readFileSync('drizzle/'+file,'utf8'))
 sql.prepare('INSERT INTO migrations VALUES(?)').run(file)
 })
}
// Local adapter for the Cloudflare D1 calls in app/api.
const DB={
 prepare(query){const stmt=sql.prepare(query);return {bind(...args){return {
 first:()=>stmt.get(...args),all:()=>({results:stmt.all(...args)}),run:()=>stmt.run(...args)
 }}}},
 batch(statements){return atomic(()=>statements.map(s=>s.run()))}
}
globalThis.localKhataEnv={...settings,DB}
async function route(path){
 const src=readFileSync('app/'+path+'route.ts','utf8').replace("import {env} from 'cloudflare:workers'","const env=globalThis.localKhataEnv")
 return import('data:text/javascript;base64,'+Buffer.from(stripTypeScriptTypes(src)).toString('base64'))
}
const handlers=new Map([['GET /',(await route('')).GET],['POST /api/sync',(await route('api/sync/')).POST],['POST /api/customer',(await route('api/customer/')).POST]])
const assets=new Set(readdirSync('public').map(f=>'/'+f))
const port=Number(process.env.PORT||3000),base='http://127.0.0.1:'+port
createServer(async(req,res)=>{
 try{
 const path=new URL(req.url,base).pathname
 if(req.headers.host!==new URL(base).host&&req.headers.host!=='localhost:'+port){res.writeHead(403);return res.end()}
 if(req.method==='GET'&&assets.has(path)){
 const type={css:'text/css',js:'text/javascript',svg:'image/svg+xml'}[path.split('.').pop()]
 res.writeHead(200,{'Content-Type':type,'Cache-Control':'no-cache'})
 return res.end(readFileSync('public'+path))
 }
 const fn=handlers.get(req.method+' '+path)
 if(!fn){res.writeHead(404);return res.end()}
 const parts=[];let size=0
 for await(const chunk of req){size+=chunk.length;if(size>1048576){res.writeHead(413);return res.end()}parts.push(chunk)}
 const headers=new Headers(req.headers)
 headers.set('cf-connecting-ip','local')
 const answer=await fn(new Request(base+path,{method:req.method,headers,body:parts.length?Buffer.concat(parts):undefined}))
 res.writeHead(answer.status,Object.fromEntries(answer.headers));res.end(Buffer.from(await answer.arrayBuffer()))
 }catch(e){console.error(e.message.slice(0,120));res.writeHead(500);res.end('Check the terminal for errors.')}
}).listen(port,'127.0.0.1',()=>{
 console.log('My Khata   '+base+'\nCustomer   '+base+'/#customer\nLocal merchant password: '+settings.STORE_PIN+'\nPress Ctrl+C to stop.')
})
