// Optional in-browser runtime for GitHub Pages. Shares all UI code with Streamlit.
// Each estimate is sampled from the Python M3 adapter during the public build.
function dayPlan({state:d},curve) {
 const logs=[...new Map(d.logs.map(l=>[l.id,l])).values()]
 const events=[...new Map(d.events.map(e=>[e.id,e])).values()]
 const future=events.filter(e=>e.start>=d.now).sort((a,b)=>
  b.priority-a.priority||a.start-b.start||a.id.localeCompare(b.id))
 const valid=logs.length<=1&&(logs[0]?.mg??d.dose)===96.34
 const base={event_id:future[0]?.id??null,from:null,to:null,
   estimates:[],basis:valid?'reference':'unavailable'}
 function finish(status,reason,updates={}){return {...base,status,reason,...updates}}
 if(logs.length){
  if(valid)for(const e of future){
   const n=e.start-logs[0].at
   if(n>=10&&n<=720)base.estimates.push({event_id:e.id,minutes:n,mg_l:curve.values[n-10]})
  }
  return finish('logged','already_logged')
 }
 if(d.skip||!events.length)return finish('idle',d.skip?'skipped':'no_events')
 if(!future.length)return finish('blocked','past')
 const limit=Math.min(d.bed+(d.bed<720?1440:0)-1,d.limit??Infinity)
 const windows=[]
 let cause
 for(const e of d.mode==='focus'?future.slice(0,1):future){
  const a=Math.max(d.now,e.start-40), b=Math.min(limit,e.start-30)
  if(b<a){cause??=e.start-30<d.now?'past':'user_limit';continue}
  const busy=t=>events.some(other=>other.start<=t&&t<other.end)
  const before=windows.length
  for(let t=a;t<=b;t++){
   if(busy(t))continue
   const cover=future.filter(f=>f.start-t>=30&&f.start-t<=40)
   let end=t
   while(end<b&&!busy(end+1))end++
   if(d.mode==='balance')end=Math.min(end,...cover.map(f=>f.start-30))
   windows.push({e,from:t,to:end,count:cover.length})
   if(d.mode!=='balance')break
  }
  if(windows.length===before)cause??='busy'
 }
 if(!windows.length)return finish('blocked',cause)
 windows.sort((a,b)=>d.mode==='balance'?
   b.count-a.count||b.e.priority-a.e.priority||a.e.start-b.e.start||a.from-b.from:a.from-b.from)
 const {from,to,e}=windows[0]
 return finish('window','target_band',{from,to,event_id:e.id})
}

const jerusalemClock=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Jerusalem',hourCycle:'h23',
 year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'})
function clockParts(date){
 const p=Object.fromEntries(jerusalemClock.formatToParts(date).map(({type,value})=>[type,value]))
 return {day:[p.year,p.month,p.day].join('-'),minute:60*Number(p.hour)+Number(p.minute)}
}
function importICS(text,day){
 if(text.length>512000||!text.includes('BEGIN:VCALENDAR')||!text.includes('END:VCALENDAR'))throw Error('ICS')
 const appointments=new Map()
 const items=text.replace(/\r?\n[ \t]/g,'').split('BEGIN:VEVENT').slice(1)
 function minutes(value){
  const match=/^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(?:\d\d)?(Z?)$/.exec(value)
  if(!match)throw Error('Time')
  const [,year,mo,da,h,m,z]=match
  const date=year+'-'+mo+'-'+da
  const local=z?clockParts(new Date(date+'T'+h+':'+m+':00Z')):{day:date,minute:60*Number(h)+Number(m)}
  return (Date.parse(local.day)-Date.parse(day))/60000+local.minute
 }
 for(const item of items){
  const fields={}
  if(!item.includes('END:VEVENT'))throw Error('Event')
  for(const line of item.split('END:VEVENT')[0].split(/\r?\n/)){
   const at=line.indexOf(':')
   if(at<1)continue
   const [name,...params]=line.slice(0,at).split(';')
   if(['RRULE','RECURRENCE-ID'].includes(name))throw Error('Single events only')
   if(!['DTSTART','DTEND','UID','TRANSP','STATUS'].includes(name))continue
   if(params.some(v=>v.startsWith('TZID=')&&v!=='TZID=Asia/Jerusalem'))throw Error('Timezone')
   fields[name]=line.slice(at+1).trim()
  }
  if(fields.STATUS==='CANCELLED'||fields.TRANSP==='TRANSPARENT'||/^[0-9]{8}$/.test(fields.DTSTART))continue
  const start=Math.max(0,minutes(fields.DTSTART)),end=Math.min(2880,minutes(fields.DTEND))
  if(start>=1440||end<=start)continue
  appointments.set(fields.UID||start,{start,end,priority:1})
 }
 return [...appointments.values()].sort((a,b)=>a.start-b.start).slice(0,100).map(e=>({...e,id:id()}))
}

function runPages(data,codes){
 const parentElement=document.body
 function setStateValue(key,request){
  queueMicrotask(()=>{
   let response
   try{
    if(request.calendar)response={events:importICS(request.calendar.text,request.live?data.day:'2027-01-06')}
    else if(request.qr)response={qr:codes}
    else response={plan:dayPlan(request,data.curve)}
   }catch{
    response={error:'בדקו שהקובץ מכיל אירועים בודדים עם התחלה וסיום בשעון ישראל או UTC.'}
   }
   data.response={id:request.id,...response}
   renderNextCup({parentElement,data,setStateValue})
  })
 }
 Object.assign(data,clockParts(new Date()),{static:true,response:{},google:''})
 renderNextCup({parentElement,data,setStateValue})
}
