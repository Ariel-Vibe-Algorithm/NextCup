// All values (including those between samples) come from the Python M3 adapter.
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
function showPoint(e,curve,science) {
 const el=e.target.closest('.plot')
 if(!el)return
 const {start,span,w}=el.dataset, box=el.getBoundingClientRect()
 const offset=(e.clientX-box.left)/box.width
 const min=Math.min(+span,Math.max(10,Math.round((offset*w-32)/(w-47)*(span-10)+10)))
 const tip=el.nextElementSibling
 tip.hidden=false
 tip.style.left=Math.min(76,Math.max(24,offset*100))+'%'
 tip.textContent=(science?min+' min':time(+start+min))+'  ·  '+curve.values[min-10].toFixed(2)+' mg/L'
}
function chartCard(s) {
 const {d,p,target,data,mobile}=s, last=d.logs[0]
 const at=last?.at??(p.status==='window'?Math.floor((p.from+p.to)/2):null)
 const diff=at!==null && target?target.start-at:-1
 const within=diff>=10&&diff<=720
 const span=s.span
 const value=data.curve.values?.[diff-10]
 const preview=!last
 let msg=preview?'תצוגה מקדימה לכוס בשעה ':'לפי הכוס שנרשמה בשעה '
 const unavailable=p.basis!=='reference'||at===null
 return `<section class="card chart">
 <div class="between"><h2>${icon('wave',24)}עקומת הקפאין${btn('why','','info','tiny','על העקומה')}</h2>
 ${unavailable?'':`<span class="unit" dir="ltr">mg/L</span>`}</div>
 ${data.curve.error?`<p class="notice">${esc(data.curve.error)}</p>`:
 unavailable?`<div class="empty">${icon('science',36)}<strong>${p.basis!=='reference'?'אין אומדן למנה הזו':'עדיין אין כוס לתצוגה'}</strong><p>${p.basis!=='reference'?'המחקר בדק מנה אחת של 96.34 מ״ג בלבד. היומן ממשיך לעקוב אחרי כל הכוסות.':'אחרי רישום מנת המחקר תופיע כאן העקומה.'}</p>${btn('nav:4','לעקומת המחקר','left','link')}</div>`:
 `<p class="caption">${msg}${hm(at)} · מנת המחקר <bdi dir="ltr">96.34</bdi> מ״ג</p>
 <div class="plotbox">${graph(data.curve,at,diff,span,mobile)}</div>
 <div class="legend"><span><i></i>ריכוז משוער בפלזמה</span>${within?`<span>${diff<=span?'<i class="orange"></i>':''}${esc(target.title)} · <bdi dir="ltr">${value.toFixed(2)} mg/L</bdi></span>`:target?'<span>האירוע מחוץ לטווח המחקר</span>':''}
 ${btn('span',span===720?'12 שעות':'4 שעות','clock','link')}</div>`}
 </section>`
}
