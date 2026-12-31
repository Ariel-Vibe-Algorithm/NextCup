// The science tab shows the unmodified single-dose M3 reference.
function graph(curve, start, minute, span, mobile, science=false){
 if(curve.error) return `<p class="notice">${esc(curve.error)}</p>`
 const w=mobile?338:650, h=mobile?194:185, L=32, R=w-15, B=h-27, T=26
 const x=n=>L+(n-10)/(span-10)*(R-L), y=v=>B-v/2.5*(B-T)
 const points=curve.samples.filter(n=>n<span).concat(span)
 const line=points.map(n=>x(n)+','+y(curve.values[n-10])).join(' ')
 const label=n=>science?n:time(start+n)
 const focus=minute>=10 && minute<=span
 const cx=x(minute), cy=y(curve.values[minute-10])
 const tagX=Math.max(L+24,Math.min(R-24,cx))
 const ticks=science?[10,120,240,360,480,600,720].filter((_,i)=>!mobile||i%2===0):Array.from({length:5},(_,i)=>i?span*i/4:10)
 return `<svg class="plot" dir="ltr" viewBox="0 0 ${w} ${h}" role="img" aria-label="עקומת ריכוז קפאין בפלזמה במיליגרם לליטר" data-start="${start}" data-span="${span}" data-w="${w}">
 <defs><linearGradient id="areaFill" x2="0" y2="1"><stop stop-color="#76c29b" stop-opacity=".46"/><stop offset="1" stop-color="#b8e3c7" stop-opacity=".1"/></linearGradient></defs>
 ${[0,.5,1,1.5,2,2.5].map(v=>`<line x1="${L}" x2="${R}" y1="${y(v)}" y2="${y(v)}" stroke="#dfe7e2" stroke-dasharray="${v?'4 5':'0'}"/><text x="20" y="${y(v)+4}" text-anchor="end">${v}</text>`).join('')}
 ${ticks.map((n,i)=>`<text x="${x(n)}" y="${h-5}" text-anchor="${i===0?'start':i===ticks.length-1?'end':'middle'}">${label(n)}</text>`).join('')}
 <polygon points="${L},${B} ${line} ${R},${B}" fill="url(#areaFill)"/>
 <polyline points="${line}" stroke="#208063" stroke-width="3.1" stroke-linejoin="round" stroke-linecap="round" fill="none"/>
 ${points.map(n=>`<circle cx="${x(n)}" cy="${y(curve.values[n-10])}" r="3" fill="#208063"/>`).join('')}
 ${focus?`<g class="marker"><line x1="${cx}" x2="${cx}" y1="23" y2="${B}" stroke="#d7833e" stroke-width="1.5" stroke-dasharray="4 4"/><circle cx="${cx}" cy="${cy}" r="10" fill="#ec9448" opacity=".25"/><circle cx="${cx}" cy="${cy}" r="6" fill="#dc7728" stroke="#fff" stroke-width="2.5"/><rect x="${tagX-26}" y="0" width="52" height="23" rx="7" fill="#ffefdc"/><text x="${tagX}" y="16" class="tagLabel" text-anchor="middle">${label(minute)}</text></g>`:''}
 </svg><output class="tip" hidden></output>`
}
function showPoint(e,s) {
 const el=e.target.closest('.plot')
 if(!el)return
 const {start,span,w,daily}=el.dataset, box=el.getBoundingClientRect()
 const offset=(e.clientX-box.left)/box.width
 const fraction=Math.max(0,Math.min(1,(offset*w-32)/(w-47)))
 const minute=daily?+start+Math.round(fraction*span):10+Math.round(fraction*(span-10))
 const tip=el.nextElementSibling
 tip.hidden=false
 tip.style.left=Math.min(69,Math.max(31,offset*100))+'%'
 const v=daily?s.level(minute):s.data.curve.values[minute-10]
 tip.textContent=(daily?time(minute):minute+' min')+'  ·  '+v.toFixed(2)+' mg/L'
}

// The y-axis follows the combined peak. Include the exact minute of every
// drink and reference knot, even when downsampling a long day on mobile.
function dailyGraph(s,start,end,meeting){
 const {d,level,mobile,doses}=s
 const w=mobile?338:650,h=mobile?190:185,L=32,R=w-15,B=h-27,T=27
 const x=t=>L+(t-start)/(end-start)*(R-L)
 const times=new Set([start,d.now,end])
 for(let m=start;m<end;m+=Math.ceil((end-start)/(R-L)))times.add(m)
 const marks=new Set()
 for(const {at} of doses){
  if(at>=start&&at<=end)marks.add(at)
  for(const delta of [0,...s.data.curve.samples]){
   if(at+delta>=start&&at+delta<=end)times.add(at+delta)
  }
 }
 const pts=[...times].sort((a,b)=>a-b).map(t=>[t,level(t)])
 const peak=Math.max(.01,...pts.map(pt=>pt[1]))
 const unit=10**Math.floor(Math.log10(peak/4))
 const step=unit*[1,1.5,2,2.5,3,4,5,6,8,10].find(v=>v*unit*4>=peak)
 const y=v=>B-v/(step*4)*(B-T)
 const pos=([t,v])=>x(t).toFixed(2)+','+y(v).toFixed(2)
 const nowX=x(d.now),nowY=y(level(d.now))
 const label=Math.min(R-25,Math.max(L+25,nowX))
 const ticks=mobile?4:6
 return `<svg class="plot axis" dir="ltr" viewBox="0 0 ${w} ${h}" data-daily="1" data-span="${end-start}" data-start="${start}" data-w="${w}" role="img" aria-label="ריכוז קפאין משוער במיליגרם לליטר לאורך היום">
 <defs><linearGradient id="coffeeArea" x2="0" y2="1"><stop stop-color="#6cba93" stop-opacity=".43"/><stop offset="1" stop-color="#dff3e7" stop-opacity=".19"/></linearGradient></defs>
 ${Array.from({length:5},(_,i)=>`<line x1="${L}" x2="${R}" y1="${y(i*step)}" y2="${y(i*step)}" stroke="#dce6e0" stroke-dasharray="${i?'3 5':'0'}"/><text x="26" text-anchor="end" y="${y(i*step)+4}">${+((i*step).toPrecision(3))}</text>`).join('')}
 ${Array.from({length:ticks+1},(_,i)=>{
  const t=Math.round(start+(end-start)*i/ticks)
  return `<text x="${x(t)}" y="${h-5}" text-anchor="${i===0?'start':i===ticks?'end':'middle'}">${time(t)}</text>`
 }).join('')}
 <polygon points="${L},${B} ${pts.map(pos).join(' ')} ${R},${B}" fill="url(#coffeeArea)"/>
 <g stroke="#198063" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" fill="none">
 <polyline class="history" points="${pts.filter(([t])=>t<=d.now).map(pos).join(' ')}"/>
 <polyline class="forecast" stroke-dasharray="6 5" points="${pts.filter(([t])=>t>=d.now).map(pos).join(' ')}"/></g>
 ${[...marks].map(t=>`<circle class="dose" cx="${x(t)}" cy="${y(level(t))}" r="4.5" fill="#fff" stroke="#197455" stroke-width="2"/>`).join('')}
 <line x1="${nowX}" x2="${nowX}" y1="23" y2="${B}" stroke="#2e765e" stroke-dasharray="3 3"/>
 <circle cx="${nowX}" cy="${nowY}" r="10" fill="#208063" opacity=".17"/>
 <circle cx="${nowX}" cy="${nowY}" r="5" stroke="white" stroke-width="2" fill="#136249"/>
 <rect x="${label-25}" width="50" height="22" rx="8" fill="#d9efe1"/><text x="${label}" y="15" text-anchor="middle" style="fill:#104e3b;font-weight:800">${time(d.now)}</text>
 ${meeting?`<g class="marker"><line x1="${x(meeting.start)}" x2="${x(meeting.start)}" y1="${y(level(meeting.start))}" y2="${B}" stroke="#d7833e" stroke-dasharray="4 3"/><circle cx="${x(meeting.start)}" cy="${y(level(meeting.start))}" r="6" stroke="white" stroke-width="2" fill="#dc7728"/></g>`:''}
 </svg><output class="tip" hidden></output>`
}
function chartCard(s){
 const {d,level,target,preview}=s
 const first=d.logs[0]?.at??d.now
 const start=Math.max(0,Math.floor((Math.min(d.now-45,first-15))/60)*60)
 const end=Math.ceil(Math.max(d.now+s.span,(target?.start||0)+30)/60)*60
 const active=s.doses.length&&(preview||d.logs.length||level?.(d.now)>=.005)
 const heading=`<div class="between"><h2>${icon('wave',24)}עקומת הקפאין${btn('curve','','info','tiny','על העקומה')}</h2><span class="unit" dir="ltr">mg/L</span></div>`
 if(!level)return `<section class="card">${heading}<p>${esc(s.data.curve.error)}</p></section>`
 if(!active)return `<section class="card chart">${heading}<div class="empty">${icon('cup',32)}<strong>מתי שתית קפה?</strong><p>כאן אפשר לראות איך כל כוס משנה את הגרף.</p>${btn('log','הוספת כוס','add','link')}</div></section>`
 const next=d.now+30
 return `<section class="card chart">
 ${heading}
 <p class="caption">עכשיו <bdi class="level" dir="ltr">${level(d.now).toFixed(2)}</bdi> · בעוד חצי שעה <bdi class="level" dir="ltr">${level(next).toFixed(2)}</bdi></p>
 <div class="plotbox">${dailyGraph(s,start,end,target)}</div>
 <div class="legend"><span><i></i>אומדן עד עכשיו</span><span class="forecast">המשך היום</span>
 ${btn('span',s.span===240?'עוד 12 שעות':'עוד 4 שעות','clock','link')}</div>
 ${preview?`<p class="caption">תכנון ל${esc(d.drink)} בשעה ${hm(s.doses.at(-1).at)}</p>`:''}
 ${target?`<div class="legend"><span class="eventKey"><i class="orange"></i>${esc(target.title)} · ${hm(target.start)} · <bdi dir="ltr">${level(target.start).toFixed(2)} mg/L</bdi></span></div>`:''}
 ${!d.logs.length&&s.previous.length&&level(d.now)>=.005?'<small>כולל קפאין מכוסות שתועדו בימים הקודמים</small>':''}
 </section>`
}
