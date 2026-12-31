// App estimates are separate from the single-dose research adapter.
// Use PK Tracker's superposition principle and 5 h terminal half-life,
// with NextCup's per-minute M3 profile as the response to 96.34 mg.
const referenceMg=96.34, tailMinutes=300
const countCups=logs=>logs.reduce((n,l)=>n+(l.count??1),0)
const totalMg=logs=>Number(logs.reduce((n,l)=>n+l.mg,0).toFixed(2))
const cupLabel=n=>n===1?'כוס אחת':n+' כוסות'
const cupKey=key=>key==='m7p2kx9'?'1':key==='q4z8wb3'?'2':key

function earlierDoses(store,day){
 const doses=[]
 for(const [date,record] of Object.entries(store)){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||date>=day)continue
  const offset=(Date.parse(date)-Date.parse(day))/60000
  if(offset>=-2880)for(const {at,mg} of record.logs||[])doses.push({at:at+offset,mg})
 }
 return doses
}
function profile(curve,logs){
 const doses=[...logs]
 return minute=>{
  let sum=0
  for(const {at,mg} of doses){
   const age=minute-at
   if(age<=0)continue
   const response=age<10?curve.values[0]*age/10:
    age>720?curve.values.at(-1)*2**(-(age-720)/tailMinutes):curve.values[age-10]
   sum+=response*mg/referenceMg
  }
  return sum
 }
}
function updateProfile(s){
 const {d,data,p}=s
 s.preview=!d.logs.length&&p.status==='window'
 const candidate={at:Math.floor((p.from+p.to)/2),mg:drinks[d.drink]}
 s.doses=[...s.previous,...d.logs,...(s.preview?[candidate]:[])]
 s.level=data.curve.error?null:profile(data.curve,s.doses)
}
