function field(name,label,value,type='text',extra=''){
 return `<label>${label}<input name="${name}" type="${type}" value="${esc(value)}" ${extra} ${type==='time'?'dir="ltr"':''}></label>`
}
const timeField=(name,label,n,optional=false)=>field(name,label,n===null?'':time(n),'time',optional?'':'required')
const select=(name,label,choices,value)=>`<label>${label}<select name="${name}">${Object.entries(choices).map(([k,v])=>`<option value="${esc(k)}" ${String(value)===k?'selected':''}>${esc(v)}</option>`).join('')}</select></label>`
const check=(name,label,on)=>`<label class="check"><input type="checkbox" name="${name}" ${on?'checked':''}>${label}</label>`
const submit=(text='שמירה')=>`<button class="primary submit" type="submit">${text}</button>`
function dialogParts(s){
 const {modal:m,arg,d,data,p,target}=s
 if(['log','editLog','tag'].includes(m)){
  const log=m==='editLog'?d.logs.find(l=>l.id===arg):null
  const tag=m==='tag'?data.tags[arg]:null
  const preset=tag?d.mugs[arg]:null
  const drink=log?.drink||(typeof preset==='string'?preset:preset?.drink)||d.drink
  const mg=log?.perCup??log?.mg??preset?.perCup??drinks[drink]
  const at=log?.at??(!s.live&&p.status==='window'?Math.floor((p.from+p.to)/2):d.now)
  const recent=tag&&d.logs.some(l=>l.source==='nfc'&&Math.abs(l.at-at)<5)
  return [log?'עריכת רישום':tag||'רישום כוס',
   `${select('drink','מה שתית?',Object.fromEntries(Object.keys(drinks).map(k=>[k,k])),drink)}
   <div class="pair">${timeField('at','שעת השתייה',at)}
   ${field('count','מספר כוסות',log?.count??1,'number','min="1" max="99" step="1" required inputmode="numeric"')}</div>
   ${field('mg','קפאין לכוס במ״ג',mg,'number','min="0.01" max="2000" step="0.01" required inputmode="decimal"')}
   ${tag?`<label class="check" ${recent?'':'hidden'}><input type="checkbox" name="another">סרקתי שוב כדי לרשום כוס נוספת</label>
   ${check('remember','לזכור את המשקה לספל הזה',true)}`:''}
   ${submit(log?'שמירת השינויים':'שתיתי')+ (log?btn('removeLog:'+log.id,'מחיקת הרישום','','link danger'):'')}`]
 }
 if(m==='event'||m==='new'){
  const e=d.events.find(x=>x.id===arg)
  const start=e?.start??Math.min(d.now+60,1410)
  return [e?'עריכת אירוע':'אירוע חדש',
   (e&&e.id==='e2'&&d.source==='demo'?btn('move','דחייה בשעה ל־'+hm(start+60),'clock','soft wide'):'')+
   field('title','שם האירוע',e?.title||'','text','maxlength="44" required')+
   `<div class="pair">${timeField('start','התחלה',start)+timeField('end','סיום',e?.end??start+30)}</div>`+
   select('priority','עדיפות',{1:'רגילה',2:'בינונית',3:'גבוהה'},e?.priority??3)+
   '<small>השינויים נשמרים כאן בלבד. שעת סיום מוקדמת מציינת את מחר.</small>'+
   submit()+(e?btn('delete:'+arg,'מחיקת האירוע','','link danger'):'')]
 }
 if(m==='mode')return ['מה חשוב לך היום?',modeChoices(s)+btn('prefs','העדפות נוספות','tune','rowBtn')]
 if(m==='curve')return ['איך קוראים את הגרף?',
  `<p>הקו הירוק מחבר את התרומה של כל הכוסות לפי הזמן שחלף וכמות הקפאין בכל אחת. החלק המקווקו מראה את המשך היום.</p>
  <p>אפשר לגעת בגרף כדי לראות את הריכוז המשוער בשעה מסוימת. לשינוי כמות או שעה, בוחרים את הכוס ביומן.</p>${btn('nav:4','איך מחשבים?','science','primary')}`]
 if(m==='why')return ['איך בחרנו את הזמן?',
  `<p>שתי הנקודות הגבוהות בעקומה הקבוצתית נמדדו 30 ו־40 דקות אחרי השתייה. אם כבר תכננת לשתות קפה, זה הטווח שחיפשנו לפני האירוע.</p>
  ${target?`<p>היעד שלך הוא <strong>${esc(target.title)}</strong> ב־${hm(target.start)}. לקחנו בחשבון אירועים חופפים, שעת שינה וגבול אישי.</p>`:''}
  ${btn('nav:4','בדיקת העקומה','science','primary')}`]
 if(m==='prefs')return ['ההעדפות שלי',`<p>כמה פרטים שיתאימו את התכנון ליום שלך.</p>
  ${field('name','שם לתצוגה (רשות)',d.name,'text','maxlength="18"')}
  ${select('mode','המטרה שלי',modes,d.mode)}
  <div class="pair">${select('drink','הקפה המועדף',Object.fromEntries(Object.keys(drinks).map(k=>[k,k])),d.drink)+select('usual','כוסות ביום',{'':'לדלג','1':'1','2':'2','3':'3','4+':'4+'},d.usual)}</div>
  <div class="pair">${timeField('bed','שעת שינה',d.bed)+timeField('limit','שעה אחרונה לקפה',d.limit,true)}</div>
  ${select('sleep','איך ההירדמות בדרך כלל?',{'':'לדלג',easy:'קלה',mid:'משתנה',hard:'קשה'},d.sleep)}
  <small>ההרגלים מיועדים למעקב בלבד. אפשר להשאיר את השעה האחרונה ריקה.</small>
  ${check('sound','צליל קצר באישור כוס',d.sound)+check('quiet','מצב שקט ללא תזכורות וצלילים',d.quiet)+submit('שמירת העדפות')}
  ${btn('demo','כלים להצגה','clock','link')}`]
 if(m==='demo')return ['כלים להצגה',`<p>${s.live?'היום האישי לפי שעון ישראל':'יום הדגמה עם שעון קבוע'} · ${hm(d.now)}</p>
  <div class="choices">${btn('reset','התחלה מחדש עם פגישת משקיעים','reset','rowBtn')+btn('empty','יום לדוגמה בלי פגישות','balance','rowBtn')+btn('live','מעבר ליום האישי שלי','clock','rowBtn')}</div>
  <small>איפוס הדמו ישאיר את נתוני היום האישי בדפדפן הזה.</small>
  ${s.live?'':timeField('now','שינוי שעת ההדגמה',d.now)+submit('עדכון השעה')}`]
 if(m==='scan')return ['הספלים שלי',`<p>כותבים את הקישור על מדבקת NFC. בסריקה הבאה מאשרים בלחיצה על ״שתיתי״.</p>
  <div class="mugs">${Object.entries(data.tags).map(([key,label])=>`<div>${btn('tag:'+key,label,'cup','primary')}
  ${s.qr?.[key]?`<a class="qr" href="${esc(s.qr[key].url)}"><img alt="QR · ${label}" src="data:image/png;base64,${s.qr[key].image}"></a>
  ${navigator.clipboard?.writeText ? btn('copy:'+key,'העתקת קישור','link','link')
     : `<label>לחיצה ארוכה להעתקה<input type="text" dir="ltr" readonly value="${esc(s.qr[key].url)}"></label>`}`:''}</div>`).join('')}</div>
  <small>אפשר לשתף ספל. המשקה הקבוע וההיסטוריה נשמרים בדפדפן של כל אחד.</small>`]
 if(m==='calendar')return ['חיבור יומן',`<p>ייבוא ל־${s.date.toLocaleDateString('he-IL')} לפי שעון ישראל. נשתמש בשעות ובשמות חלופיים. אפשר לערוך אותם ולסמן עדיפות.</p>
  <label>ייבוא קובץ ICS<input type="file" name="file" accept=".ics,text/calendar" required></label>
  <small>אירועים בודדים בלבד. ${data.static?'הקובץ מעובד בדפדפן.':'הקובץ מעובד בשרת.'} הייבוא מחליף את האירועים בתצוגה הזאת.</small>
  ${submit('ייבוא מהקובץ')}
  <hr><h3 dir="ltr">Google Calendar</h3>
  ${data.google?btn('google',d.source==='google'?'רענון היומן':'חיבור לקריאה בלבד','calendar','soft wide'):'<p>אפשר לייצא את היומן לקובץ ICS ולייבא אותו כאן.</p>'}
  ${d.source==='google'||d.source==='ics'?btn('unlink','הסרת האירועים המיובאים','','link danger'):''}
  <small>אין כתיבה ליומן המקורי. לא נשמרים שמות ומיקומים מהיומן.</small>`]
 if(m==='save')return ['לשמור כוס לאחר כך',`<p>אולי לקפה עם סבא או להפסקה עם חברים? הזמן יופיע ביומן בלי להוסיף כוס.</p>
  ${timeField('at','זמן להפסקה',d.saved??Math.min(1439,d.now+30))+submit('שמירת הזמן')+(d.saved!==null?btn('unsave','הסרת ההפסקה','','link danger'):'')}`]
 if(m==='feedback')return ['איך הרגשת היום?',`<p>זו תחושה אישית שתישמר בתובנות שלך.</p><div class="choices">${['הייתי ממוקד','היה לי קשה להתרכז','הרגשתי עייפות','הרגשתי כרגיל'].map(label=>btn('rate:'+label,label,'','rowBtn')).join('')}</div>`]
 if(m==='notify')return ['התראות',`<p>${d.quiet?'מצב שקט פעיל.':p.status==='window'?`תזכורת לחלון הקפה בשעה ${hm(Math.max(p.from,d.snooze||0))} כל עוד המסך פתוח.`:'אין תזכורות מתוכננות כרגע.'}</p>
  ${p.status==='window'&&!d.quiet?btn('snooze','דחייה בחמש דקות','clock')+btn('skip','היום בלי קפה','check','link'):''}
  ${btn('prefs','הגדרות צליל ומצב שקט','tune','rowBtn')}`]
 return ['NextCup','']
}
