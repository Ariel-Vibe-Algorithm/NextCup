function hero(s) {
 const {d,p,target,data}=s, last=d.logs.at(-1)
 const count=countCups(d.logs)
 let title='הקפה שלי', eyebrow='עוד לא נרשמו כוסות', note='אפשר להוסיף גם קפה ששתית מוקדם יותר היום.'
 if(p.status==='window'){
  title=range(p.from,p.to)
  eyebrow='הזמן המומלץ לקפה'
  note=`לקראת <strong>${esc(target.title)}</strong> ב־${hm(target.start)}`
 }else if(last){
  eyebrow=cupLabel(count)+' היום'
  title=`<bdi dir="rtl">${totalMg(d.logs)} מ״ג</bdi>`
  note=target&&s.level?`ב־${hm(target.start)} יעברו <strong>${target.start-last.at} דקות</strong> מהכוס האחרונה · <bdi dir="ltr">${s.level(target.start).toFixed(2)} mg/L</bdi>`:`${esc(last.drink)} בשעה ${hm(last.at)}`
 }else if(d.skip){
  title='היום בלי קפה'
  eyebrow='הבחירה שלך נשמרה'
  note='גם יום בלי קפה נחשב ברצף התיעוד.'
 }else if(p.status==='blocked'){
  title='אין חלון פנוי'
  eyebrow='התכנון להיום'
  note={past:'זמן הקפה לפני הפגישה כבר עבר.',busy:'יש אירוע אחר בזמן המתאים לקפה.',user_limit:'הזמן המתאים חורג מהגבול שקבעת.'}[p.reason]
 }else if(d.saved){
  title=hm(d.saved)
  eyebrow='שמרת זמן לקפה'
  note='הפסקה קטנה ביומן שלך.'
 }
 return `<section class="hero">
 <div class="art">${data.illustration}</div>
 <div class="heroBody">
 <div class="eyebrow">${icon(last||d.skip?'check':'spark',21)}${eyebrow}${p.status==='window'?btn('why','','info','tiny','למה דווקא אז?'):''}</div>
 <div class="big ${!title.includes('<')?'word':''}">${title}</div>
 <div class="note">${note}</div>
 <div class="actions">${btn('log',last?'כוס נוספת':'רישום כוס','cup','primary')}
 ${last?btn('undo','ביטול רישום','reset','glass'):d.skip?btn('unskip','ביטול דילוג','reset','glass'):btn('scan','הספלים שלי','scan','glass')}</div>
 </div></section>`
}

function timeline(s,extended=false){
 const {d,p,target}=s
 const rows=d.events.map(e=>({
  at:e.start,end:e.end,title:e.title,action:'event:'+e.id,
  icon:e.id===target?.id?'bag':'people',tone:e.id===target?.id?'purple':'blue',priority:e.priority
 }))
 if(p.status==='window') rows.push({at:p.from,end:p.to,title:'חלון לקפה',icon:'cup',tone:'green',action:'log'})
 if(!d.skip && d.saved!==null) rows.push({at:d.saved,title:'זמן ששמרתי לקפה',icon:'heart',tone:'green',action:'save'})
 d.logs.forEach(l=>rows.push({at:l.at,title:l.drink+(l.count>1?' × '+l.count:'')+' · '+l.mg+' מ״ג',icon:'cup',tone:'green',action:'editLog:'+l.id}))
 if(d.limit!==null) rows.push({at:d.limit,title:'גבול הקפה שלי',icon:'stop',tone:'peach',action:'prefs'})
 rows.push({at:d.bed+(d.bed<720?1440:0),title:'שעת שינה',icon:'sleep_first',tone:'night',action:'prefs'})
 rows.sort((a,b)=>a.at-b.at)
 return `<section class="card timeline">
 <div class="between"><h2>${icon('calendar',22)}היום ביומן</h2>${extended?btn('new','הוספה','add','link'):btn('nav:1','לתכנון','left','link')}</div>
 ${!d.events.length?`<p class="caption">אין פגישות ביומן. ${btn('new','הוספת אירוע','add','link')}</p>`:''}
 <div class="rows">
 ${rows.map(r=>`<button type="button" class="entry ${r.tone}" data-act="${esc(r.action)}">
 <span class="round">${icon(r.icon,21)}</span>
 <span class="eventTitle">${esc(r.title)}${r.priority===3?'<small>עדיפות גבוהה</small>':''}</span>
 <span class="eventTime">${r.end?range(r.at,r.end):hm(r.at)}</span>${icon('left',15)}</button>`).join('')}
 </div>
 <div class="source between">${btn('calendar',sourceName[d.source],d.source==='demo'?'calendar':'link','link')}
 ${btn('new','הוספת אירוע','add','link')}</div></section>`
}

function weekData(s){
 const {d,live,history}=s
 const rows=[]
 for(let i=27;i>=0;i--){
  const day=new Date(s.date)
  day.setDate(day.getDate()-i)
  const key=day.toLocaleDateString('sv-SE')
  const count=i?(live?(history[key]??null):[null,1,2,2,1,0,1,1,0,2,1,null,1,2,0,2,2,1,1,2,1,1,null,1,0,2,1][27-i]):(countCups(d.logs)|| (d.skip?0:null))
  rows.push({day:weekdays[day.getDay()],count})
 }
 return rows
}

function streakCard(s) {
 const last=s.week.slice(-7)
 return `<section class="card streak"><div class="between"><h2><span class="flame">${icon('fire',25)}</span>רצף התיעוד שלי</h2>${btn('nav:3','להישגים','left','link')}</div>
 <div class="days">${last.map(({day,count},i)=>`<div class="${i===6?'today':''}"><span>${day}</span><div class="day ${count!==null?'done':''}">${count!==null?icon('check',17):i===6?icon('cup',16):'·'}</div></div>`).join('')}</div>
 <p class="caption"><strong>${s.streak} ימים ברצף</strong>${s.live?'':' · שבוע לדוגמה'} · גם דילוג נחשב</p>
 </section>`
}

function dailyActions(s) {
 return `<section class="card"><h2>${icon('heart')}הבחירות שלי</h2>
 <p>מתי מתאים לך לעצור להפסקה?</p>
 <div class="actions">${btn('save',s.d.saved?'שמרתי ל־'+hm(s.d.saved):'לשמור כוס לאחר כך','clock')}
 ${!s.d.logs.length?btn(s.d.skip?'unskip':'skip',s.d.skip?'ביטול דילוג':'היום לא שתיתי','check'):''}
 ${btn('feedback','איך היה היום?','spark')}</div>
 </section>`
}

function planView(s){
 return `<div class="grid"><div class="stack">${timeline(s,true)}${dailyActions(s)}</div><div class="stack">
 <section class="card"><h2>${icon('tune')}העדפות תכנון</h2><p>מה חשוב לך היום?</p>${modeChoices(s)}
 <div class="choices">${btn('prefs','שינה, משקה ושעה אחרונה','edit','rowBtn') + btn('calendar','חיבור יומן או ייבוא קובץ','calendar','rowBtn')}</div>
 </section>
 <section class="card"><h2>${icon('scan')}הספלים שלי</h2><p>לכל ספל אפשר לשמור משקה קבוע בדפדפן הזה.</p>${btn('scan','פתיחת הספלים','scan')}</section></div></div>`
}

function insights(s) {
 const days=s.week.slice(-7), recorded=days.filter(d=>d.count!==null)
 const total=recorded.reduce((n,d)=>n+d.count,0)
 const facts=[
 ['מהמחקר שלנו','במחקר של טוסרי נמדד ריכוז הקפאין בעשרה מועדים אחרי מנה אחת. שתי המדידות הגבוהות בממוצע היו אחרי 30 ו־40 דקות.','Tosri, 2009 · 11 משתתפים','https://archive.lib.cmu.ac.th/full/T/2009/phar0209nt_ch3.pdf#page=20'],
 ['הפסקה קטנה','גם לשבת עם הספל כמה דקות בלי לפתוח את היומן זו תוכנית מצוינת.','',''],
 ['קצת הומור','הקפה ביקש לדחות את הפגישה. הוא עוד לא התעורר.','','']]
 const [type,text,src,url]=facts[s.fact]
 return `<div class="grid"><div class="stack"><section class="card">
 <h2>${icon('chart')}שבעת הימים האחרונים</h2>
 <p>${s.live?'לפי מה שתיעדת בדפדפן הזה':'היסטוריה לדוגמה בשילוב הבחירות שלך היום'}</p>
 <div class="stats"><div><b>${total}</b> כוסות</div><div><b>${recorded.length}</b> ימים מתועדים</div><div><b>${recorded.filter(i=>i.count===0).length}</b> ימים בלי קפה</div></div>
 <div class="bars">${days.map(r=>`<div><b>${r.count??'–'}</b><span style="height:${Math.max(3,r.count*115/Math.max(2,...days.map(d=>d.count)))}px"></span>${r.day}</div>`).join('')}</div><p class="caption">קו מציין יום ללא דיווח. אפס מציין יום שבו בחרת לא לשתות.</p>
 ${recorded.length?`<p>ביום מתועד שתית בממוצע ${(total/recorded.length).toFixed(1)} כוסות. ${s.d.usual?'בשאלון ציינת שרגילים אצלך '+s.d.usual+' ביום.':''}</p>`:''}</section>
 ${dailyActions(s)}</div><div class="stack">
 <section class="card break"><h2>${icon('cup')}הפסקת קפה</h2><p class="caption">${type}</p><h3>${text}</h3>${url?`<a href="${url}" target="_blank" rel="noopener">${src}</a>`:''}
 ${btn('fact','עוד כרטיס','left','link')}</section>
 <section class="card"><h2>${icon('spark')}איך הרגשת היום?</h2><p>${s.d.feedback?esc(s.d.feedback):'משוב קצר יעזור לך להשוות בין ימים.'}</p>${btn('feedback','עדכון משוב','edit')}</section></div></div>`
}

function awards(s){
 const {d}=s
 const badges=[['calendar','יש תוכנית','בחירת יעד ביומן',d.planned],['heart','זמן לעצמי','שמירת כוס לרגע מיוחד',d.saved!==null],
 ['check','בחירה מודעת','תיעוד יום בלי קפה',d.skip],['spark','רגע למחשבה','משוב על היום',d.feedback],['fire','בהתמדה','שלושה ימי תיעוד רצופים',s.streak>=3]]
 return `<div class="grid"><section class="card"><h2>${icon('award')}ההישגים שלי</h2><p>כל בחירה מודעת נחשבת, גם כשמדלגים.</p>
 ${badges.map(([ic,title,note,done])=>`<div class="badge ${done?'earned':''}"><span class="round">${icon(ic,24)}</span><div><h3>${title}</h3><small>${note}</small></div>${done?icon('check'):''}</div>`).join('')}</section><div class="stack">${streakCard(s)}${dailyActions(s)}</div></div>`
}

function science(s) {
 const c=s.data.curve, n=s.minutes
 return `<div class="grid"><section class="card"><h2>${icon('science')}עקומת הבסיס של NextCup</h2>
 ${c.error?`<p class="notice">${esc(c.error)}</p>`:`<p>מנת מחקר אחת של 96.34 מ״ג קפאין</p>
 <div class="stats"><div>דקות מהשתייה <b id="mins">${n}</b></div><div>ריכוז משוער בפלזמה <b id="value" dir="ltr">${c.values[n-10].toFixed(2)} mg/L</b></div></div>
 <input type="range" min="10" max="720" value="${n}" aria-label="דקות מהשתייה" dir="ltr" id="minutes">
 <div class="plotbox" id="modelGraph">${graph(c,0,n,720,s.mobile,true)}</div>
 <p>הנקודה הכתומה מסמנת את הדקה שבחרת. בין עשרת זמני המדידה חיברנו את הממוצעים בקווים ישרים. זו עקומת הבסיס לחישוב היומי.</p>
 ${s.data.static?'<a href="../" target="_blank" rel="noopener">עמוד תוצאות המחקר ↗</a>':'<a href="./Caffeine_Curve" target="_blank" rel="noopener">פתיחת עקומת M3 המקורית ↗</a>'}`}</section>
 <div class="stack"><section class="card"><h2>איך מחושב הגרף שלי?</h2>
 <p>לכל כוס אנחנו מתאימים את גובה עקומת הבסיס לכמות הקפאין ומזיזים את נקודת ההתחלה לשעת השתייה. בכל דקה אנחנו מחברים את הערכים של כל הכוסות.</p>
 <p>בעשר הדקות הראשונות הנחנו עלייה בקו ישר מאפס. אחרי 12 שעות הנחנו שהריכוז יורד בחצי כל חמש שעות. הגרף כולל גם את יתרת הקפאין מהיומיים הקודמים.</p>
 <p>אלה הנחות לחישוב האומדן היומי. הנתונים במחקר מתייחסים למנה אחת.</p></section>
 <section class="card"><h2>מה בדקנו?</h2><p>110 מדידות של ריכוז קפאין בפלזמה אצל 11 גברים, בין 10 ל־720 דקות אחרי מנה אחת.</p>
 <p>בכל סבב בדיקה השארנו משתתף אחד בחוץ. השגיאה המוחלטת הממוצעת ירדה מ־<bdi dir="ltr">0.5784</bdi> בממוצע קבוע ל־<bdi dir="ltr">0.2801 mg/L</bdi> בעקומה.</p>
 <p>הערכים מתארים ריכוז קפאין משוער בפלזמה. תחושת הערנות משתנה מאדם לאדם.</p>
 <a href="https://archive.lib.cmu.ac.th/full/T/2009/phar0209nt_ch3.pdf#page=20" target="_blank" rel="noopener">Tosri, 2009 · טבלה 12B ↗</a></section></div></div>`
}

function modeChoices(s){
 return `<div class="options">${Object.keys(modes).map(m=>btn('mode:'+m, modes[m],m,s.d.mode===m?'active':'')).join('')}</div>
 <p class="caption">${({focus:'תכנון לפי האירוע שסימנת בעדיפות גבוהה.',balance:'חיפוש זמן שמתאים לכמה אירועים יחד.',sleep_first:'העדפה לחלון המוקדם ביותר שמתאים ליום שלך.'})[s.d.mode]}</p>`
}

function view(s) {
 const {d,page,date,live}=s
 const greeting=d.now<720?'בוקר טוב':d.now<1020?'צהריים טובים':'ערב טוב'
 const title=[greeting+(d.name?', '+esc(d.name):'')+' '+icon(d.now<1080?'sun':'sleep_first',32,'sun'),'התכנון שלי','התובנות שלי','הישגים','המדע מאחורי הקפה'][page]
 const sub=date.toLocaleDateString('he-IL',{weekday:'long',day:'numeric',month:'long',year:'numeric'})
 return `<header><div class="shell bar">
 ${btn('nav:0',brand,'','brand','NextCup')}
 <nav aria-label="ניווט ראשי">${nav.map(([ic,label],i)=>btn('nav:'+i,label,ic,i===page?'here':'')).join('')}</nav>
 <div class="tools">${btn('prefs',esc(d.name.slice(0,1)||'☕'),'','avatar','הפרופיל שלי')}<span></span>${btn('notify','','bell',!d.quiet&&!d.skip&&s.p.status==='window'?'dot':'','התראות')+btn('prefs','','tune','','הגדרות')}</div></div></header>
 <main class="shell"><div class="intro between"><div><h1>${title}</h1>
 <div class="subtitle">${sub} <span>·</span> ${hm(d.now)} ${live?'':btn('demo','יום לדוגמה','down','demo')}</div></div>
 ${btn('mode','מצב '+modes[d.mode]+icon('down',16),d.mode,'mode')}</div>
 ${s.banner?`<div role="status" class="notice between">${esc(s.banner)}${btn('clear','','close','tiny','סגירה')}</div>`:''}
 ${page===0?`<div class="grid home"><div class="stack">${hero(s)}${chartCard(s)}</div>
 <div class="stack">${timeline(s)}${streakCard(s)}</div></div>
 <div class="footActions">${!d.skip&&!d.logs.length?btn('skip','היום לא שתיתי','check','link'):''}${btn('save','לשמור כוס לאחר כך','heart','link')+btn('feedback','איך היה היום?','spark','link')+btn('scan','הספלים שלי','scan','link')}</div>`:[null,planView,insights,awards,science][page](s)}
 <footer>NextCup · ${btn('nav:4','איך זה עובד?','','link')}</footer></main>`
}
