// Muestra sintética. Solo evalúa la clasificación, nunca el trámite ni su resolución.
import {readFileSync} from 'node:fs'
import {normal, motor} from './web/motor.mjs'
const read=f=>JSON.parse(readFileSync(new URL(f+'.json',import.meta.url)))
const data=read('./web/catalogo')
const {buscar}=motor(data,read('./web/guias'))
const tests=read('./consultas')
function baseline(q,lang) {
  const tokens=s=>[...new Set(normal(s).split(' ').filter(x=>x.length>2 && !['las','los','con','del','por','para','una','unha','que','como','onde','quiero','quero','meu','por','hay','hai','mi'].includes(x)))]
  const query=tokens(q)
  return data.items.map(r=>{
    const title=tokens(r[lang].title)
    const score=query.includes(r.id.toLowerCase())?100:query.filter(t=>title.includes(t)).length/Math.sqrt(1+title.length)
    return {id:r.id,score}
  }).filter(x=>x.score).sort((a,b)=>b.score-a.score)
}
const totals=[0,0]
for(const {q,lang,expected} of tests){
  const pair=[baseline(q,lang),buscar(q,lang)]
  const r=pair.map((list,i)=>{
    const choice=list.slice(0,Math.max(1,expected.length)).map(x=>x.id)
    const ok=choice.length===expected.length && expected.every(id=>choice.includes(id)) &&
      (expected.length!==2||!list[0]?.best)
    if(ok)totals[i]++
    return (ok?'✓ ':'✗ ')+(choice.join('+')||'∅')
  })
  console.log(...r.map(x=>x.padEnd(19)),lang,q)
}
console.log('Título y código',totals[0],'/',tests.length,' · Atallo',totals[1],'/',tests.length)
