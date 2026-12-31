// Offline contract test. No real client ID or network request.
const vm = require('node:vm')
const fs = require('node:fs')
const assert = require('node:assert/strict')
let authorizations=0
const calls=[]
const sandbox={
 URLSearchParams, id:()=>'local-id',
 window:{google:{accounts:{oauth2:{
  hasGrantedAllScopes:()=>true,
  initTokenClient(opts){
   assert.equal(opts.scope,'https://www.googleapis.com/auth/calendar.events.owned.readonly')
   return {requestAccessToken(){authorizations++;opts.callback({access_token:'test-only',expires_in:3600})}}
  }
 }}}},
 fetch:async(url,opts)=>{
  calls.push(url)
  assert.equal(opts.headers.Authorization,'Bearer test-only')
  assert.ok(!opts.method||opts.method==='GET')
  assert.ok(!new URL(url).searchParams.get('fields').includes('summary'))
  return {ok:true,json:async()=>({items:[{id:'remote',start:{dateTime:'2027-01-06T15:00:00+02:00'}}]})}
 }
}
const read=vm.runInNewContext(fs.readFileSync('demo_ui/calendar.js','utf8')+'\nsyncGoogle',sandbox)
const state={date:new Date(2027,0,6),data:{google:'demo'},keys:new Map()}
async function test(){
 for(let i=0;i<2;i++){
  const result=await new Promise((resolve,reject)=>read(state,resolve,reject))
  assert.equal(result.items[0].id,'local-id')
  assert.equal(result.source,'google')
  assert.ok(!JSON.stringify(result).includes('test-only'))
 }
 assert.equal(authorizations,1)
 assert.equal(calls.length,2)
 console.log('Mock Google Calendar OAuth, narrow scope, GET, refresh, private fields OK')
}
test().catch(err=>{console.error(err);process.exitCode=1})
