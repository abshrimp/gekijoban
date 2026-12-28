import pools from './pools.json' with {type:'json'}
import demoList from './demo.json' with {type:'json'}
const initial=[23,17,9]
// /?mode=demo で「回す」を押すと demo.json の順に出る（最後まで行くと最初に戻る）
const demo=demoList.map(a=>a.map((x,i)=>pools[i].indexOf(x)))
const enc=s=>new TextEncoder().encode(s)
const b64=b=>btoa(String.fromCharCode(...b)).replaceAll('+','-').replaceAll('/','_').replaceAll('=','')
// 共有IDは英数字6文字。作品番号22ビット（8+7+7）に検査用の0を12ビット足し、鍵付きのFeistel変換で並べ替える
// 番号の割り当ては固定なので、作品を末尾に追加しても既存の共有リンクは変わらない（上限 256・128・128 件）
const abc='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz',HALF=2**17
const mix=async(mac,round,x)=>new DataView(await crypto.subtle.sign('HMAC',mac,new Uint8Array([round,x>>>16,x>>>8,x]))).getUint32(0)%HALF
async function seal(mac,[a,b,c]){
 const n=(a*2**14+b*2**7+c)*2**12
 let l=Math.floor(n/HALF),r=n%HALF
 for(let i=0;i<6;i++)[l,r]=[r,l^await mix(mac,i,r)]
 let v=l*HALF+r,s=''
 for(let i=0;i<6;i++){s=abc[v%62]+s;v=Math.floor(v/62)}
 return s
}
async function unseal(mac,s){
 const v=[...s].reduce((n,c)=>n*62+abc.indexOf(c),0)
 if(v>=HALF*HALF)return null
 let l=Math.floor(v/HALF),r=v%HALF
 for(let i=5;i>=0;i--)[l,r]=[r^await mix(mac,i,l),l]
 const n=l*HALF+r,k=Math.floor(n/2**12),ids=[k>>>14,k>>>7&127,k&127]
 return n%2**12===0&&ids.every((x,i)=>x<pools[i].length)?ids:null
}
// 以前の42文字の共有リンク（/r/…）を読むためだけに残している
async function openOld(key,s){
 if(!/^[a-zA-Z0-9_-]{42}$/.test(s))return null
 try{
 const b=Uint8Array.from(atob(s.replaceAll('-','+').replaceAll('_','/').concat('==')),x=>x.charCodeAt(0))
 if(b64(b)!==s)return null
 const a=[...new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:b.slice(0,12)},key,b.slice(12)))]
 return a.every((v,i)=>v<pools[i].length)?a:null
 }catch{return null}
}
function draw(n,old){
 let x
 do{x=crypto.getRandomValues(new Uint16Array(1))[0]}while(x>=65536-65536%n||x%n===old)
 return x%n
}
const u32=x=>new Uint8Array([x>>>24,x>>>16,x>>>8,x])
const crcTable=Array.from({length:256},(_,n)=>{for(let i=0;i<8;i++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n})
function chunk(type,bytes){
 const d=new Uint8Array(4+bytes.length);d.set(enc(type));d.set(bytes,4)
 let crc=-1
 for(const x of d)crc=crcTable[(crc^x)&255]^(crc>>>8)
 return [u32(bytes.length),d,u32(~crc)]
}
// Each strip starts a fresh DEFLATE block. Combine Adler-32 over the uncompressed rows.
async function png(asset,ids){
 const parts=await Promise.all([0,...ids,0].map(async(v,i)=>{
 const r=await asset(i+'-'+v+'.bin')
 if(!r.ok)throw Error('Missing strip')
 return new DataView(await r.arrayBuffer())
 }))
 let a=1,b=0,data=new Uint8Array(6+parts.reduce((n,p)=>n+p.byteLength-8,0)),pos=2;data.set([120,156])
 for(const p of parts){
 const n=p.getUint32(0),s=p.getUint32(4)
 b=(b+(s>>>16)+n*(a-1))%65521
 a=(a+(s&65535)-1)%65521
 data.set(new Uint8Array(p.buffer,8),pos);pos+=p.byteLength-8
 }
 data.set(u32((b<<16)|a),pos)
 return new Response(new Blob([new Uint8Array([137,80,78,71,13,10,26,10]),...chunk('IHDR',[...u32(1200),...u32(630),8,2,0,0,0]),...chunk('IDAT',data),...chunk('IEND',[])]),{headers:{'Content-Type':'image/png','Cache-Control':'public,max-age=31536000,immutable'}})
}
export default {async fetch(req,env){
 const {origin,pathname:path,search}=new URL(req.url)
 const asset=f=>env.ASSETS.fetch(origin+'/'+f)
 const bad=()=>new Response('無効なリンクです。',{status:404})
 if(!env.RESULT_KEY||env.RESULT_KEY.length<32)return new Response('RESULT_KEY is missing',{status:503})
 const key=await crypto.subtle.importKey('raw',await crypto.subtle.digest('SHA-256',enc(env.RESULT_KEY)), 'AES-GCM',false,['encrypt','decrypt'])
 const mac=await crypto.subtle.importKey('raw',enc('share-id:'+env.RESULT_KEY),{name:'HMAC',hash:'SHA-256'},false,['sign'])
 const open=s=>/^[0-9A-Za-z]{6}$/.test(s)?unseal(mac,s):openOld(key,s)
 if(path==='/draw'&&req.method==='POST'){
 if(req.headers.get('Content-Type')!=='application/json'||Number(req.headers.get('content-length'))>200)return bad()
 const input=await req.json().catch(()=>null)
 if(!input)return bad()
 const old=input.token?await open(String(input.token)):initial
 if(!old)return bad()
 const ids=Number.isInteger(input.demo)&&input.demo>=0?demo[input.demo%demo.length]:old.map((x,i)=>draw(pools[i].length,x))
 return Response.json({ids,token:await seal(mac,ids)},{headers:{'Cache-Control':'no-store'}})
 }
 if(!['GET','HEAD'].includes(req.method))return bad()
 if(path==='/se.bin')return new Response((await asset('se.bin')).body,{headers:{'Content-Type':'application/octet-stream','Cache-Control':'public,max-age=604800'}})
 if(path==='/top.jpg')return new Response((await asset('top.jpg')).body,{headers:{'Content-Type':'image/jpeg','Cache-Control':'public,max-age=86400'}})
 const m=path.match(/^\/(?:r\/(?=[\w-]{42}(?:\.|$)))?([0-9A-Za-z]{6}|[\w-]{42})(\.png)?$/)
 if(!m&&path!=='/')return bad()
 const given=m?.[1]||'',ids=given?await open(given):pools.map(p=>draw(p.length))
 if(!ids)return bad()
 if(m?.[2])return png(asset,ids)
 const token=await seal(mac,ids),url=origin+'/'+(given?token:''),img=given?url+'.png':origin+'/top.jpg?2'
 // トップは特定の作品名を出さず、サイト名と専用の画像にする
 const title=!given?'劇場版スロット':'劇場版 '+pools[0][ids[0]]+' '+pools[1][ids[1]]+pools[2][ids[2]]
 const html=await (await asset('page.txt')).text()
 const esc=s=>s.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;')
 return new Response(html.replace('INITIAL_STATE',JSON.stringify({ids,token})).replace('<meta property="og:title" content="劇場版スロット">',`<meta property="og:title" content="${esc(title)}"><meta property="og:url" content="${url}"><meta property="og:image" content="${img}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="${img}"><meta name="twitter:title" content="${esc(title)}">`),{headers:{'Content-Type':'text/html;charset=utf-8','Cache-Control':'no-store'}})
}}
