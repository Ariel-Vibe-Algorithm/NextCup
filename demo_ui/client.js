function fresh(live,now,empty=false) {
 return {
  now:live?now:840, name:live?'':'יאיר',source:live?'local':'demo',bed:0,limit:1020,
  mode:empty||live?'balance':'focus', feedback:'',sound:true,quiet:false,sleep:'',usual:'',
  skip:false,snooze:null,saved:null,planned:false,drink:'קפה פילטר',mugs:{},logs:[],
  events:empty||live?[]:[
   {id:'e1',title:'הכנה עם הצוות',start:880,end:895,priority:1},
   {id:'e2',title:'פגישת משקיעים',start:900,end:930,priority:3}
  ]
 }
}
const storeKey='nextcup-v1'
function readStorage(){
 try{return JSON.parse(localStorage.getItem(storeKey))||{}}catch{return {}}
}
function initial(data){
 const store=readStorage()
 const s={live:true, data, page:0, modal:null, arg:'', banner:'', minutes:60, span:240, fact:0,
   history:store.history||{},keys:new Map(),tag:new URL(location.href).searchParams.get('cup')}
 openDay(s,store)
 return s
}
function openDay(s,store,empty=false){
 const {live,data}=s
 s.date=new Date((live?data.day:'2027-01-06')+'T12:00:00')
 s.d=(live?store[data.day]:store.demo)||{...fresh(live,data.minute,empty),...(live?store.prefs:{})}
 s.previous=live?earlierDoses(store,data.day):[]
 if(live){
  s.d.now=data.minute
  s.history=store.history||{}
  const mugs={}
  for(const [key,value] of Object.entries(s.d.mugs||{}))mugs[cupKey(key)]=value
  s.d.mugs=mugs
 }
 s.p=null
 s.page=0
 s.banner=''
}
function persist(s){
 const {live,d,data}=s,store=readStorage()
 if(live){
  const {name,drink,mugs,limit,bed,usual,sleep,sound,quiet}=d
  store.prefs={name,drink,mugs,limit,bed,usual,sleep,sound,quiet}
  s.history[data.day]=countCups(d.logs)||(d.skip?0:null)
  store.history=s.history
  for(const k of Object.keys(store)){
   if(/^\d{4}-\d\d-\d\d$/.test(k)&&k!==data.day){
    if(store[k].feedback) (store.feedback??={})[k]=store[k].feedback
    // Keep only time and total dose from the two preceding dates.
    if(k<data.day&&Date.parse(data.day)-Date.parse(k)<=2*86400000)
     store[k]={logs:store[k].logs.map(({at,mg})=>({at,mg}))}
    else if(k<data.day)delete store[k]
   }
  }
 }
 store[live?data.day:'demo']=d
 try{localStorage.setItem(storeKey,JSON.stringify(store))}catch{s.banner='האחסון המקומי אינו זמין. השינויים יישמרו עד לרענון.'}
}
function chime(){
 try{
  const ctx=new AudioContext(),o=ctx.createOscillator(),g=ctx.createGain()
  o.frequency.value=830
  g.gain.setValueAtTime(.065,ctx.currentTime)
  g.gain.exponentialRampToValueAtTime(.0001,ctx.currentTime+.34)
  o.connect(g).connect(ctx.destination)
  o.onended=()=>ctx.close()
  o.start();o.stop(ctx.currentTime+.35)
 }catch{/* The visual confirmation is always shown. */}
}
function applyImport(s,events){
 const {d}=s
 d.events=events.map((e,i)=>{
  const old=d.events.find(r=>r.id===e.id)
  return {...e,title:old?.title||'פגישה '+(i+1),priority:old?.priority??1}
 })
 d.source=s.importSource
 d.snooze=null
 if(!d.events.length)d.mode='balance'
 s.page=0
 return d.events.length?'היומן עודכן. אפשר לבחור אירוע ולשנות עדיפות.':'לא נמצאו אירועים מתוזמנים ביום הזה.'
}
function saveLog(s,form,fail){
 const {d,modal,arg}=s, at=parseTime(form.at)
 const old=modal==='editLog'?d.logs.find(l=>l.id===arg):null
 if(s.live&&at>d.now)return fail('אפשר לרשום כוס רק אחרי ששתית אותה.')
 if(modal==='tag'&&d.logs.some(l=>l.source==='nfc'&&Math.abs(l.at-at)<5)&&!form.another)
  return fail('כבר רשמת כוס בשעה הזו. אפשר לערוך אותה או לאשר כוס נוספת.')
 const count=Number(form.count),perCup=Number(form.mg)
 if(!Object.hasOwn(drinks,form.drink)||!Number.isSafeInteger(count)||count<1||count>99||
    !Number.isFinite(perCup)||perCup<=0||perCup>2000)return fail('בדקו את מספר הכוסות ואת כמות הקפאין לכוס.')
 const entry={id:old?.id||s.actionId,drink:form.drink,at,count,perCup,mg:Number((perCup*count).toFixed(2)),
              source:old?.source||(modal==='tag'?'nfc':'manual')}
 if(old)Object.assign(old,entry)
 else if(!d.logs.some(l=>l.id===entry.id)){
  d.logs.push(entry)
  d.lastAdded=entry.id
 }
 if(modal==='tag'&&form.remember)d.mugs[arg]={drink:form.drink,perCup}
 d.logs.sort((a,b)=>a.at-b.at)
 if(!s.live)d.now=Math.max(d.now,at)
 d.skip=false
 d.saved=null
 if(d.sound&&!d.quiet)chime()
 s.page=0
 return old?'הרישום עודכן':(count===1?'נרשמה כוס':'נרשמו '+cupLabel(count))+' · '+form.drink+' בשעה '+time(at)
}

function mount(s,root){
 const $=selector=>root.querySelector(selector)
 const send=payload=>{
  s.wait=id()
  s.dispatch('request',{id:s.wait,live:s.live,...payload})
 }
 const request=()=>{
  const {now,mode,bed,limit,events,logs,skip,drink}=s.d
  send({state:{now,mode,bed,limit,skip,dose:drinks[drink],
   events:events.map(({id,start,end,priority})=>({id,start,end,priority})),
   logs:logs.map(({id,at,source,mg})=>({id,at,source,mg}))}})
 }
 function draw(){
  if(!s.p)return
  s.target=s.d.events.find(e=>e.id===s.p.event_id)
  updateProfile(s)
  s.mobile=root.clientWidth<650
  s.week=weekData(s)
  s.streak=0
  const history=s.week.at(-1).count===null?s.week.slice(0,-1):s.week.slice()
  for(const day of history.reverse()){
   if(day.count===null)break
   s.streak++
  }
  root.innerHTML=view(s)+'<dialog aria-labelledby="modalTitle"></dialog>'
  if(s.returnTop){
   root.scrollIntoView({block:'start'})
   s.returnTop=false
  }
  if(s.modal)open(s.modal,s.arg)
 }
 function close(){
  if($('dialog')?.open)$('dialog').close()
  s.modal=null
  s.arg=''
 }
 function fail(msg){
  const box=$('.error')
  if(s.modal&&box)box.textContent=msg
  else{s.banner=msg;draw()}
  return null
 }
 function open(m,arg=''){
  s.modal=m;s.arg=arg;s.actionId=id()
  const dialog=$('dialog'),[title,body]=dialogParts(s)
  dialog.innerHTML=`<div class="between"><h2 id="modalTitle">${title}</h2>${btn('close','','close','tiny','סגירה')}</div><form>${body}<div class="error" role="alert"></div></form>`
  dialog.oncancel=()=>{s.modal=null}
  if(!dialog.open)dialog.showModal()
  if(m==='scan'&&!s.qr)send({qr:s.data.origin||location.origin+location.pathname})
  if(m==='calendar'&&s.data.google)loadGoogle().catch(()=>{})
 }
 function commit(message='',resetReminder=true){
  close()
  if(resetReminder)s.d.snooze=null
  s.banner=message
  s.returnTop=true
  persist(s)
  request()
 }
 function receive(calendar){
  s.importSource=calendar.source
  send({calendar})
 }
 function action(str){
  const [act,arg]=str.split(':'),{d}=s
  switch(act){
   case 'close':return close()
   case 'clear':s.banner='';return draw()
   case 'nav':close();s.page=+arg;s.banner='';draw();root.scrollIntoView({block:'start'});return
   case 'mode':if(!arg)return open(act);d.mode=arg;return commit()
   case 'move':{
    const e=d.events.find(x=>x.id===s.arg)
    if(e.start>=1380)return fail('אפשר להזיז אירוע רק בתוך היום הזה.')
    e.start+=60;e.end+=60
    d.now=Math.max(d.now,867)
    s.page=0
    return commit(e.title+' נדחתה ל־'+time(e.start)+(d.logs.length?' · התוכנית עודכנה עם אותה כוס.':' · חלון הקפה עודכן.'))
   }
   case 'delete':d.events=d.events.filter(e=>e.id!==arg);if(!d.events.length)d.mode='balance';return commit('האירוע הוסר')
   case 'skip':d.skip=true;d.saved=null;return commit('נשמר יום ללא קפה')
   case 'unskip':d.skip=false;return commit()
   case 'undo':{
    const key=d.lastAdded??d.logs.at(-1)?.id
    d.logs=d.logs.filter(l=>l.id!==key)
    d.lastAdded=null
    return commit('הרישום האחרון בוטל')
   }
   case 'removeLog':d.logs=d.logs.filter(l=>l.id!==arg);return commit('הרישום נמחק')
   case 'unsave':d.saved=null;return commit()
   case 'rate':d.feedback=arg;return commit('המשוב נשמר',false)
   case 'reset':case 'empty':case 'live':
    s.live=act==='live'
    openDay(s,s.live?readStorage():{},act==='empty')
    return commit('',false)
   case 'fact':s.fact=(s.fact+1)%3;return draw()
   case 'span':s.span=s.span===240?720:240;return draw()
   case 'snooze':{
    const next=Math.max(d.now,s.p.from,d.snooze||0)+5
    if(next>s.p.to)return fail('אין עוד חמש דקות בחלון הזה.')
    d.snooze=next;return commit('התזכורת נדחתה ל־'+time(d.snooze),false)
   }
   case 'google':return syncGoogle(s,receive,()=>fail('החיבור לא הושלם. אפשר לנסות שוב או לייבא קובץ.'))
   case 'unlink':d.events=[];d.mode='balance';s.token=null;s.keys.clear();d.source=s.live?'local':'demo';return commit('האירועים הוסרו מהתצוגה')
   case 'copy':return navigator.clipboard?.writeText(s.qr[arg].url).then(()=>fail('הקישור הועתק')).catch(()=>fail(s.qr[arg].url))??fail(s.qr[arg].url)
   default:open(act,arg)
  }
 }
 root.onclick=e=>{
  const button=e.target.closest('button[data-act]')
  if(button)action(button.dataset.act)
  if(e.target.tagName==='DIALOG'){
   const rect=e.target.getBoundingClientRect()
   if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)close()
  }
 }
 root.onsubmit=async e=>{
  e.preventDefault()
  const form=Object.fromEntries(new FormData(e.target)),{d,modal:m,arg}=s
  if(m==='calendar'){
   if(form.file.size>512000)return fail('הקובץ גדול מ־500KB.')
   try{return receive({source:'ics',text:await form.file.text()})}catch{return fail('לא ניתן לקרוא את הקובץ.')}
  }
  if(['tag','log','editLog'].includes(m)){
   const note=saveLog(s,form,fail)
   if(note)commit(note)
   return
  }
  if(m==='prefs'){
   const {name,mode,drink,sleep,usual}=form
   Object.assign(d,{name:name.trim(),mode,drink,sleep,usual,bed:parseTime(form.bed),limit:parseTime(form.limit),sound:!!form.sound,quiet:!!form.quiet})
   return commit('ההעדפות נשמרו')
  }
  if(m==='new'||m==='event'){
   const start=parseTime(form.start),end=parseTime(form.end)
   if(start===end||!form.title.trim())return fail('נדרשים שם וטווח שעות תקין.')
   const event={title:form.title.trim(),start,end:end<start?end+1440:end,priority:+form.priority}
   if(m==='new')d.events.push({...event,id:id()})
   else Object.assign(d.events.find(e=>e.id===arg),event)
   d.planned=true
   return commit('היומן עודכן והתכנון חושב מחדש.')
  }
  if(m==='demo'){
   const now=parseTime(form.now)
   if(d.logs.some(l=>l.at>now))return fail('יש לבטל קודם כוסות שנרשמו אחרי השעה הזאת.')
   d.now=now
   return commit('',false)
  }
  if(m==='save'){
   const at=parseTime(form.at)
   if(at<d.now||at>=d.bed+(d.bed<720?1440:0)||d.limit!==null&&at>d.limit)
    return fail('יש לבחור זמן פנוי בהמשך היום, לפני השינה ועד לשעה האחרונה שבחרת.')
   if(d.events.some(e=>e.start<=at&&at<e.end))return fail('יש אירוע בזמן הזה. כדאי לנסות שעה אחרת.')
   d.skip=false;d.saved=at
   return commit('נשמרה הפסקה ב־'+time(at))
  }
 }
 root.oninput=e=>{
  if(e.target.name==='drink'&&$('[name=mg]'))$('[name=mg]').value=drinks[e.target.value]
  if(e.target.name==='at'&&s.modal==='tag'){
   const at=parseTime(e.target.value)
   const confirm=$('[name=another]')
   confirm.checked=false
   confirm.closest('label').hidden=!s.d.logs.some(l=>l.source==='nfc'&&Math.abs(l.at-at)<5)
  }
  if(e.target.id==='minutes'){
   const c=s.data.curve,n=s.minutes=+e.target.value
   $('#mins').textContent=n
   $('#value').textContent=c.values[n-10].toFixed(2)+' mg/L'
   $('#modelGraph').innerHTML=graph(c,0,n,720,s.mobile,true)
  }
 }
 root.onpointermove=root.onpointerdown=e=>showPoint(e,s)
 root.onpointerout=e=>{
  const plot=e.target.closest('.plot')
  if(plot&&!plot.contains(e.relatedTarget))plot.nextElementSibling.hidden=true
 }
 s.update=()=>{
  const r=s.data.response
  if(!s.wait){request();return}
  if(r.id!==s.wait)return
  if(r.error)return fail(r.error)
  if(r.events)return commit(applyImport(s,r.events))
  if(r.qr){s.qr=r.qr;if(s.modal==='scan')open('scan');return}
  s.p=r.plan
  const {p,d}=s
  if(!d.quiet&&p.status==='window'&&d.now>=Math.max(p.from,d.snooze||0)&&!s.banner)
   s.banner='חלון הקפה שלך פתוח עד '+time(p.to)
  draw()
  if(s.tag){
   const key=cupKey(s.tag);s.tag=null
   const url=new URL(location.href);url.searchParams.delete('cup')
   window.history.replaceState(window.history.state,'',url)
   if(Object.hasOwn(s.data.tags,key))open('tag',key)
   else fail('התג לא מוכר. אפשר לרשום כוס ידנית.')
  }
 }
 // NFC links often open a separate tab. Refresh the other view on a new log.
 function sync(event){
  if(!root.isConnected)return window.removeEventListener('storage',sync)
  if(event.key!==storeKey||!s.live)return
  const store=readStorage(),day=store[s.data.day]
  if(!day||!day.events)return
  if(s.modal){
   s.d.logs=day.logs
   s.d.lastAdded=day.lastAdded
   s.d.mugs=day.mugs
   if(s.modal==='tag')$('[name=at]').dispatchEvent(new Event('input',{bubbles:true}))
   return
  }
  const page=s.page
  openDay(s,store)
  s.page=page
  request()
 }
 window.addEventListener('storage',sync)
 const tick=setInterval(()=>{
  if(!root.isConnected)return clearInterval(tick)
  if(!s.live||s.modal)return
  const parts=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Jerusalem',hour:'2-digit',minute:'2-digit',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts().map(({type,value})=>[type,value]))
  if([parts.year,parts.month,parts.day].join('-')!==s.data.day){location.reload();return}
  const n=Number(parts.hour)*60+Number(parts.minute)
  if(n!==s.d.now){s.d.now=s.data.minute=n;request()}
 },10000)
 const resize=new ResizeObserver(()=>{
  if(!root.isConnected)return resize.disconnect()
  if(s.p&&!s.modal&&s.mobile!==(root.clientWidth<650))draw()
 })
 resize.observe(root)
}
export default function renderNextCup({parentElement,data,setStateValue}){
 const root=parentElement.querySelector('#nc')
 if(!root._state){
  root._state=initial(data)
  mount(root._state,root)
 }
 const s=root._state
 s.data=data
 s.dispatch=setStateValue
 s.update()
}
