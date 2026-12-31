// Run with node --test tests/ui/kinetics.cjs. No live clock or browser is needed.
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const code = fs.readFileSync('demo_ui/kinetics.js','utf8')
const {profile,earlierDoses,countCups,totalMg,cupKey} = vm.runInNewContext(
 code+'\n;({profile,earlierDoses,countCups,totalMg,cupKey})')
const curve = {values:Array(711).fill(2)}
curve.values[0]=1
curve.values[710]=.4
const dose = (at=0,mg=96.34)=>({at,mg})
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,a+' != '+b)

test('single serving, no anticipation, continuous entry and terminal decay',()=>{
 const level=profile(curve,[dose(100)])
 for(const [minute,v] of [[99,0],[100,0],[105,.5],[110,1],[135,2],[820,.4],[1120,.2]])near(level(minute),v)
})
test('overlapping drinks add, editing time does not move another drink',()=>{
 const a=dose(100,60),b=dose(125,105)
 const together=profile(curve,[a,b])
 for(const m of [90,100,120,125,130,155,900,1500])
  near(together(m),profile(curve,[a])(m)+profile(curve,[b])(m))
 near(together(130),2*60/96.34+.5*105/96.34)
})
test('batch equals ten single servings and preserves fractional mg',()=>{
 const batch=[{at:4,count:10,mg:963.4}]
 const singles=Array.from({length:10},()=>dose(4))
 for(const group of [batch,singles]){
  near(profile(curve,group)(34),20)
  assert.equal(countCups(group),10)
  assert.equal(totalMg(group),963.4)
 }
})
test('two prior dates feed the curve without changing the daily counter',()=>{
 const store={demo:{logs:[dose()]},'2026-12-29':{logs:[dose()]},
  '2026-12-30':{logs:[dose(1435)]},'2026-12-31':{logs:[dose(1435)]},'2027-01-01':{logs:[dose()]}}
 const past=earlierDoses(store,'2027-01-01')
 assert.equal(past.length,2)
 assert.equal(past[1].at,-5)
 near(profile(curve,past)(0),.5+.4*2**(-725/300))
 assert.equal(countCups(store['2027-01-01'].logs),1)
})
test('previously written URLs resolve to neutral presets',()=>{
 assert.equal(cupKey('m7p2kx9'),'1')
 assert.equal(cupKey('q4z8wb3'),'2')
 assert.equal(cupKey('1'),'1')
})
