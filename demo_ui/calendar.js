// The Google token remains in this browser tab. No account data is used for the built-in demo.
const scope='https://www.googleapis.com/auth/calendar.events.owned.readonly'
function loadGoogle() {
 if(window.google?.accounts?.oauth2)return Promise.resolve()
 return new Promise((resolve,reject)=>{
  const script=document.createElement('script')
  script.src='https://accounts.google.com/gsi/client'
  script.onload=resolve
  script.onerror=reject
  document.head.appendChild(script)
 })
}
async function syncGoogle(s,receive,fail){
 const date=s.date.toLocaleDateString('sv-SE')
 const read=async token=>{
  const items=[]
  const params=new URLSearchParams({
   // Request a padded interval, then filter to the exact Jerusalem day in Python.
   timeMin:new Date(Date.parse(date)-86400000).toISOString(),
   timeMax:new Date(Date.parse(date)+86400000).toISOString(),
   singleEvents:'true',orderBy:'startTime',showDeleted:'false',maxResults:'250',
   fields:'nextPageToken,items(id,start,end,status,transparency)'
  })
  do {
   const r=await fetch('https://www.googleapis.com/calendar/v3/calendars/primary/events?'+params,
     {headers:{Authorization:'Bearer '+token}})
   if(!r.ok){s.token=null; throw Error('read')}
   const page=await r.json()
   items.push(...(page.items||[]))
   if(!page.nextPageToken)break
   params.set('pageToken',page.nextPageToken)
  }while(items.length<2000)
  // Replace identifiers before the response leaves the browser.
  for(const e of items){
   if(!s.keys.has(e.id))s.keys.set(e.id,id())
   e.id=s.keys.get(e.id)
  }
  receive({source:'google',items})
 }
 try{
  if(s.token&&s.until>Date.now())return await read(s.token)
  await loadGoogle()
  const client=window.google.accounts.oauth2.initTokenClient({
   client_id:s.data.google,scope,include_granted_scopes:false,error_callback:fail,
   callback:r=>{
    if(!r.access_token||!window.google.accounts.oauth2.hasGrantedAllScopes(r,scope))return fail()
    s.token=r.access_token
    s.until=Date.now()+1000*(r.expires_in-30)
    read(s.token).catch(fail)
   }
  })
  client.requestAccessToken()
 }catch{fail()}
}
