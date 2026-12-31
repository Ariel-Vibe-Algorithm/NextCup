const paths = {
 cup:'M3 8h14v5a7 7 0 0 1-14 0ZM17 9h1.5a3.5 3.5 0 0 1 0 7H17M6 2v2m4-2v2m4-2v2M2 22h16',
 home:'M3 10 12 3l9 7v10q0 1-1 1h-5v-7H9v7H4q-1 0-1-1Z',
 calendar:'M5 5H19Q21 5 21 7V19Q21 21 19 21H5Q3 21 3 19V7Q3 5 5 5ZM7 3V7M17 3V7M3 10H21M8 15h2m4 0h2',
 chart:'M4 20V10M10 20V4M16 20V12M22 20V7',
 award:'M7 3H17V9A5 5 0 0 1 7 9ZM7 5H3Q3 11 8 11M17 5H21Q21 11 16 11M12 14V18L8 21H16L12 18',
 science:'M8 3H16M10 3V10L4 19Q3 21 6 21H18Q21 21 20 19L14 10V3M7 15Q10 13 12 15T17 15',
 bell:'M5 10a7 7 0 0 1 14 0c0 4 1 5 2 7H3c1-2 2-3 2-7M10 20q2 3 4 0',
 tune:'M3 6h4m4 0h10M3 17h10m4 0h4M7 6a2 2 0 1 0 4 0a2 2 0 1 0-4 0M13 17a2 2 0 1 0 4 0a2 2 0 1 0-4 0',
 focus:'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M7 12a5 5 0 1 0 10 0a5 5 0 1 0-10 0M12 12h.1',
 balance:'M20 3Q21 23 6 19Q1 6 20 3M3 22 15 10',
 sleep_first:'M20.8 14A9.2 9.2 0 0 1 10 3.2 9 9 0 1 0 20.8 14Z',
 down:'m6 9 6 6 6-6',left:'m15 6-6 6 6 6',back:'m9 6 6 6-6 6',close:'M6 6l12 12M6 18 18 6',
 add:'M12 5V19M5 12H19', check:'m5 12 5 5 9-10', clock:'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M12 7v5l4 2',
 scan:'M8 4H4v4m12-4h4v4M8 20H4v-4m12 4h4v-4M8 10q4-4 8 0m-6 3q2-2 4 0m-2 2h.1',
 spark:'M10 4Q11 13 19 13Q11 13 10 22Q9 13 1 13Q9 13 10 4M18 1v7m-3.5-3.5h7',
 people:'M5 8a4 4 0 1 0 8 0a4 4 0 1 0-8 0M2 20Q2 15 9 15T16 20M16 5a3.5 3.5 0 0 1 0 7M18 15q4 1 4 5',
 bag:'M4 7H20Q21 7 21 9V18Q21 20 19 20H5Q3 20 3 18V9Q3 7 4 7M8 7V5Q8 4 9 4H15Q16 4 16 5V7M3 12Q12 16 21 12M12 13v2',
 stop:'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M6 6l12 12',
 wave:'M2 14h4l3-9 5 14 3-9 2 4h3',
 info:'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M12 11v5M12 8h.01',
 edit:'M4 16 16 4q2-2 4 0t0 4L8 20l-5 1 1-5ZM14 6l4 4',
 fire:'M12 2C12 9 5 9 5 15A7 7 0 0 0 19 15Q19 11 16 8Q16 12 13 12Q16 5 12 2Z',
 reset:'M4 4v6h6M4 10a8.5 8.5 0 1 1 1 7',
 heart:'M12 21 3.5 12a5.3 5.3 0 0 1 8.5-7 5.3 5.3 0 0 1 8.5 7Z',
 sun:'M6.5 12a5.5 5.5 0 1 0 11 0a5.5 5.5 0 1 0-11 0M12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.5 1.5m13 13L20 20M4 20l1.5-1.5m13-13L20 4',
 link:'M10 14q-4-4 0-8l2-2q4-4 8 0t0 8l-2 2m-8 0-1 1m5-5q4 4 0 8l-2 2q-4 4-8 0t0-8l2-2'
}
function icon(name,size=20,css=''){
 return `<svg class="icon ${css}" aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name] || ''}"/></svg>`
}
const brand = `<svg width="42" height="42" viewBox="0 0 44 44" aria-hidden="true"><path fill="#156049" d="M4 16H33V23A14.5 14.5 0 0 1 4 23ZM1 39Q18 43 36 39Z"/><path fill="none" stroke="#156049" stroke-width="3.8" d="M31 19Q42 17 40 24Q39 30 30 29"/><path stroke="#edf7ed" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round" d="M10 26h5l2-4 4 8 2-4h4"/><path fill="none" stroke="#156049" stroke-linecap="round" stroke-width="2.9" d="M13 12c-5-5 4-5 1-9M23 12c-5-5 4-5 1-9"/></svg>NextCup`
const esc = str => String(str??'').replace(/[<>&"']/g, c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[c]))
const time = n => [Math.floor(n/60)%24,n%60].map(x=>String(x).padStart(2,'0')).join(':')
const hm = n => `<bdi dir="ltr">${time(n)}</bdi>`
const range = (a,b)=>`<bdi dir="ltr">${time(a)}${a===b?'':'–'+time(b)}</bdi>`
const parseTime = t => t ? Number(t.slice(0,2))*60 + Number(t.slice(3,5)) : null
const id = ()=>Array.from(crypto.getRandomValues(new Uint32Array(3))).join('-')
const btn = (act,label,ic='',cls='soft',title='')=>`<button type="button" data-act="${esc(act)}" class="${cls}" ${title?'aria-label="'+esc(title)+'" title="'+esc(title)+'"':''}>${ic?icon(ic):''}${label}</button>`
const modes = {focus:'מיקוד',balance:'איזון',sleep_first:'שינה תחילה'}
const drinks = {'קפה פילטר':96.34,'אספרסו':60,'קפה שחור':85,'קפוצ׳ינו':75,'נטול קפאין':4}
const nav = [['home','היום'],['calendar','תכנון'],['chart','תובנות'],['award','הישגים'],['science','המדע']]
const weekdays = ['א׳','ב׳','ג׳','ד׳','ה׳','ו׳','ש׳']
const sourceName = {local:'יומן מקומי',demo:'יומן לדוגמה',ics:'קובץ ICS',google:'Google Calendar'}
