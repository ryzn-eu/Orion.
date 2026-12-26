const {test}=require('node:test')
const assert=require('node:assert/strict')
const vm=require('node:vm')
const fs=require('node:fs')
test('Italian midnight controls the festive theme independently of browser timezone',()=>{
 const ctx={document:{addEventListener(){},documentElement:{classList:{toggle(){}}}},setInterval(){}}
 vm.runInNewContext(fs.readFileSync('season.js','utf8'),ctx)
 for(const [iso,winter] of [['2026-11-30T22:59Z',false],['2026-11-30T23:00Z',true],['2027-01-06T22:59Z',true],['2027-01-06T23:00Z',false]])
  assert.equal(ctx.season(new Date(iso)),winter)
})
