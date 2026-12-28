import {readFileSync as read} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import worker from './worker.js'
const pools=JSON.parse(read('pools.json'))
const page=read('public/page.txt','utf8')
new Function(page.split('<script>').at(-1).split('</script>')[0])
const wiki=JSON.parse(page.match(/^const wiki=(.*);$/m)[1])
assert.deepEqual(wiki.map(a=>a.length),pools.map(a=>a.length))
for(const [i,a] of [ [0],...pools,[0] ].entries())for(let j=0;j<a.length;j++)assert(read('public/'+i+'-'+j+'.bin').length>8)
const env={RESULT_KEY:crypto.randomUUID(),ASSETS:{fetch:url=>new Response(read('public'+new URL(url).pathname))}}
const call=(path,opts)=>worker.fetch(new Request('https://gekijoban.ebii.net'+path,opts),env)
const {token,ids}=await (await call('/draw',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})).json()
assert.match(token,/^[0-9A-Za-z]{6}$/)
const path='/'+token
const html=await (await call(path)).text()
assert(html.includes(path+'.png'))
assert(html.includes(JSON.stringify({ids,token})))
assert.equal((await call(path+'.png')).headers.get('content-type'),'image/png')
assert.equal((await call(path.slice(0,-1)+(token.endsWith('A')?'B':'A'))).status,404)
// 以前の形式の共有リンクも開け、短いIDに置き換わる
const old=await crypto.subtle.importKey('raw',await crypto.subtle.digest('SHA-256',new TextEncoder().encode(env.RESULT_KEY)),'AES-GCM',false,['encrypt']),iv=crypto.getRandomValues(new Uint8Array(12))
const legacy=Buffer.from([...iv,...new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},old,new Uint8Array(ids)))]).toString('base64url')
assert((await (await call('/r/'+legacy)).text()).includes(JSON.stringify({ids,token})))
assert.equal((await call('/r/'+legacy+'.png')).status,200)
assert((await (await call('/se.bin')).arrayBuffer()).byteLength>1e5)
// 効果音を差し替えたら URL の番号も変える（ブラウザに残った古いファイルとのずれを防ぐ）
assert(page.includes("fetch('/se.bin?"+createHash('sha256').update(read('public/se.bin')).digest('hex').slice(0,8)+"')"))
// トップは毎回ランダムな結果で、その共有リンクも正しい
const tops=await Promise.all(Array.from({length:5},async()=>JSON.parse((await (await call('/')).text()).match(/let (\{ids,token\})=(\{.*?\}),busy/)[2])))
assert(new Set(tops.map(t=>t.token)).size>1)
assert((await (await call('/'+tops[0].token)).text()).includes(JSON.stringify(tops[0])))
const top=await (await call('/')).text()
assert(top.includes('<meta property="og:title" content="劇場版スロット">')&&top.includes('content="https://gekijoban.ebii.net/top.jpg?2"'))
assert.equal((await call('/top.jpg')).headers.get('content-type'),'image/jpeg')
// デモの作品名がすべて実在し、順番に出て最初に戻る
const demo=JSON.parse(read('demo.json')).map(a=>a.map((x,i)=>pools[i].indexOf(x)))
assert(demo.flat().every(i=>i>=0))
for(let i=0;i<=demo.length;i++)assert.deepEqual((await (await call('/draw',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({demo:i})})).json()).ids,demo[i%demo.length])
