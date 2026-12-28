import {readFileSync as read} from 'node:fs'
import assert from 'node:assert/strict'
import worker from './worker.js'
const pools=JSON.parse(read('pools.json'))
const page=read('public/page.txt','utf8')
new Function(page.split('<script>')[1].split('</script>')[0])
const wiki=JSON.parse(page.match(/^const wiki=(.*);$/m)[1])
assert.deepEqual(wiki.map(a=>a.length),pools.map(a=>a.length))
for(const [i,a] of [ [0],...pools,[0] ].entries())for(let j=0;j<a.length;j++)assert(read('public/'+i+'-'+j+'.bin').length>8)
const env={RESULT_KEY:crypto.randomUUID(),ASSETS:{fetch:url=>new Response(read('public'+new URL(url).pathname))}}
const call=(path,opts)=>worker.fetch(new Request('https://gekijoban.ebii.net'+path,opts),env)
const {token,ids}=await (await call('/draw',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})).json()
const path='/r/'+token
const html=await (await call(path)).text()
assert(html.includes(path+'.png'))
assert(html.includes(JSON.stringify({ids,token})))
assert.equal((await call(path+'.png')).headers.get('content-type'),'image/png')
assert.equal((await call(path.slice(0,-1)+(token.endsWith('A')?'B':'A'))).status,404)
