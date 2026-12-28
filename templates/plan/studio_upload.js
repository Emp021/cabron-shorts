// Fast uploads in YouTube Studio, with plan/studio_upload.py running. Put this whole file ONCE into the page .../videos/upload?d=ud of the right channel, then:
//   U.start()  loads, checks and hands over all videos of plan/studio_upload.py, fills each one and stops at READY
//   U.start({go:true})  the same, and also presses Schedule on each one that reads back right
//   U.go()  presses Schedule on the one that is READY      U.check(k)  reads the finished video back from its edit page
// Each returns at once; `await U.wait()` answers when it is done or after 35 s (call it again).
window.U=(()=>{
const B=window.UB||'http://127.0.0.1:8765/',S=ms=>new Promise(r=>setTimeout(r,ms)),$=(s,r=document)=>r.querySelector(s),A=(s,r=document)=>[...r.querySelectorAll(s)];
const vis=e=>!!e&&[...e.getClientRects()].some(r=>r.width>0&&r.height>0),nz=s=>(s||'').replace(/[\u00a0\u202f]/g,' ').replace(/\s+/g,' ').trim(),D=()=>$('ytcp-uploads-dialog');
const until=async(f,ms,what)=>{const end=Date.now()+ms;for(;;){const r=f();if(r)return r;if(Date.now()>end){if(what)throw Error('waited for '+what);return null}await S(100)}};
const fire=(e,...t)=>t.forEach(x=>e.dispatchEvent(x==='enter'?new KeyboardEvent('keydown',{key:'Enter',keyCode:13,which:13,bubbles:true}):x==='input'?new InputEvent(x,{bubbles:true}):new Event(x,{bubbles:true})));
const give=(i,fs)=>{const d=new DataTransfer();fs.forEach(f=>d.items.add(f));i.files=d.files;fire(i,'change')};
const on=e=>($('[role=checkbox]',e)||e).getAttribute('aria-checked')==='true',radio=(n,r)=>$('tp-yt-paper-radio-button[name='+n+']',r);
const tags=r=>[...new Set(A('#tags-container #chip-text',r).map(c=>c.innerText.trim()))].join(','),pk=r=>A('ytcp-datetime-picker',r).find(vis);
const inp=p=>A('input',p).filter(vis).pop(),when=p=>nz($('#datepicker-trigger',p).innerText)+' '+nz(inp(p).value),want=k=>M.videos[k].date+' '+M.videos[k].time;
let M,cur='',job=null,busy=false,log=[],t0=0;const ids={},say=s=>log.push(Math.round((Date.now()-t0)/1000)+'s '+s);
const box=async(el,txt)=>{el.focus();await S(100);const s=getSelection(),r=document.createRange();r.selectNodeContents(el);s.removeAllRanges();s.addRange(r);document.execCommand('delete');
 txt.split('\n').forEach((l,i)=>{if(i)document.execCommand('insertParagraph');if(l)document.execCommand('insertText',false,l)});fire(el,'input');await S(200);document.body.click();el.blur();return nz(el.innerText)===nz(txt)};
const pick=async(sel,val,r)=>{const tr=A(sel+' ytcp-text-dropdown-trigger',r).find(vis);if(!tr)return false;if(tr.innerText.includes(val))return true;tr.click();
 const it=await until(()=>A('tp-yt-paper-item').filter(vis).find(x=>nz(x.innerText)===val),6000);if(!it){document.body.click();return false}it.scrollIntoView({block:'center'});it.click();return !!await until(()=>tr.innerText.includes(val),4000)};
const LANG='#language-input',CAT='#category';
const load=async()=>{M=await fetch(B+'meta.json').then(r=>r.json());if(!location.pathname.includes(M.channel))throw Error('WRONG CHANNEL '+location.pathname);
 if(-new Date().getTimezoneOffset()!==M.offset)throw Error('the clock of this PC is in another time zone');
 const i=await until(()=>$('input[name=Filedata]'),20000,'the upload window'),fs=[];
 for(const[k,m]of Object.entries(M.videos)){const b=await fetch(B+k+'.mp4').then(r=>r.arrayBuffer()),h=[...new Uint8Array(await crypto.subtle.digest('SHA-256',b))].map(x=>x.toString(16).padStart(2,'0')).join('');
  if(h!==m.sha)throw Error(k+' did not arrive intact');fs.push(new File([b],m.name,{type:'video/mp4'}))}
 give(i,fs);say('handed over '+fs.length)};
const open=async k=>{const n=M.videos[k].name,here=()=>{const d=D();return d&&A('#textbox',d).filter(vis).length>1&&nz(d.innerText).includes(n)};
 await until(()=>here()||vis($('[aria-label="Edit video '+n+'"]')),90000,'the form of '+k);if(!here()){$('[aria-label="Edit video '+n+'"]').click();await until(here,30000,'the form of '+k)}await S(500);cur=k};
const fill=async k=>{const m=M.videos[k],d=D(),b=A('#textbox',d),bad=[],ok=(v,n)=>{if(!v)bad.push(n)};
 ok(await box(b[0],m.title),'title');ok(await box(b[1],m.text+' '),'description');
 const im=await fetch(B+k+'.jpg').then(r=>r.arrayBuffer());give($('ytcp-thumbnail-uploader input[type=file]',d)||$('input#file-loader',d),[new File([im],k+'.jpg',{type:'image/jpeg'})]);
 const tb=$('#toggle-button',d);if(/more/i.test(tb.innerText)){tb.click();await until(()=>vis($('#tags-container',d)),8000,'the advanced settings')}
 const kid=radio('VIDEO_MADE_FOR_KIDS_NOT_MFK',d);kid.click();ok(await until(()=>on(kid),3000),'not for kids');
 if(m.ai==='no'){const a=radio('VIDEO_HAS_ALTERED_CONTENT_NO',d);a?.click();ok(a&&await until(()=>on(a),3000),'AI use')}
 const lk=A('ytcp-checkbox-lit',d).find(c=>/how many viewers like/i.test(c.innerText));if(lk&&on(lk))($('[role=checkbox]',lk)||lk).click();ok(lk&&await until(()=>!on(lk),3000),'hidden likes');
 const tc=$('#tags-container',d),cl=$('#clear-button',tc);if(vis(cl)){cl.click();await until(()=>!tags(d),3000)}
 const ti=$('input#text-input',tc);ti.focus();ti.value=m.tags+',';fire(ti,'input');await S(100);ti.blur();ok(await until(()=>tags(d)===m.tags,5000),'tags');
 if(m.language)ok(await pick(LANG,m.language,d),'language');if(m.category)ok(await pick(CAT,m.category,d),'category');
 ok(!/must be|couldn.t be uploaded|too (big|large)/i.test(nz($('ytcp-thumbnail-uploader',d)?.innerText)),'cover');if(bad.length)throw Error(k+' wrong: '+bad.join(', '))};
const date=async k=>{const m=M.videos[k],d=D(),ex=()=>A('#second-container-expand-button, #second-container ytcp-icon-button',d).find(vis);
 for(let i=0;i<8&&!pk(d)&&!ex();i++){const n=$('#next-button',d);if(vis(n))n.click();await until(()=>pk(d)||ex(),1200)}
 if(!pk(d)){ex()?.click();await until(()=>pk(d),6000,'the schedule fields')}const p=pk(d);
 if(nz($('#datepicker-trigger',p).innerText)!==m.date){$('#datepicker-trigger',p).click();const cal=()=>A('ytcp-date-picker input').find(vis),c=await until(cal,5000,'the calendar');
  c.focus();c.value=m.date;fire(c,'input','change');await S(100);c.closest('form')?.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));const set=()=>nz($('#datepicker-trigger',p).innerText)===m.date;if(!await until(set,1500)){fire(c,'enter');await until(set,1500)}c.blur();
  if(cal())c.closest('tp-yt-paper-dialog')?.close?.();if(await until(()=>!cal(),1500)===null)throw Error('calendar still open: click an empty spot, then run U.time()')}
 await time(k)};
const time=async k=>{const m=M.videos[k],p=pk(D()),ti=inp(p),it=()=>A('tp-yt-paper-item').filter(vis).find(x=>nz(x.innerText)===m.time);
 if(nz(ti.value)!==m.time){if(!it()){ti.click();ti.focus()}(await until(it,4000,m.time+' in the list')).click();await until(()=>nz(ti.value)===m.time,3000)}
 const why=await right(k,25000);if(why)throw Error(k+' STOP '+why);ids[k]=nz(A('a[href*="shorts/"],a[href*="youtu.be/"],a[href*="watch?v="]',D()).map(a=>a.href)[0]).match(/(?:shorts\/|youtu\.be\/|v=)([\w-]{11})/)?.[1]||new URL(location.href).searchParams.get('udvid');
 say('READY '+k+' '+ids[k]+' '+when(p))};
const right=async(k,ms)=>{let why='';await until(()=>{const t=nz(D().innerText),p=pk(D());why=[p&&when(p)===want(k)?'':'date '+(p?when(p):'none'),t.includes(nz(M.videos[k].title))?'':'title',/saved as private/i.test(t)?'':'not saved',nz($('#done-button',D()).innerText)==='Schedule'?'':'button',/(copyright|policy|issues?) (claim|issue|strike)?s? ?found/i.test(t.replace(/no issues found/ig,''))?'YouTube found a problem':''].filter(Boolean).join(', ');return !why},ms);return why};
const go=async k=>{const why=await right(k,5000);if(why)throw Error(k+' STOP '+why);$('#done-button',D()).click();
 const dlg=()=>A('ytcp-uploads-still-processing-dialog,ytcp-video-share-dialog,ytcp-prechecks-warning-dialog,ytcp-confirmation-dialog,ytcp-dialog,tp-yt-paper-dialog').filter(e=>e!==$('tp-yt-paper-dialog',D()||document.body)&&(vis(e)||A('tp-yt-paper-dialog',e).some(vis))),btn=(e,re)=>A('ytcp-button,ytcp-icon-button,button',e).filter(vis).find(b=>re.test(nz(b.innerText)||b.getAttribute('aria-label')||b.id));
 const end=await until(()=>{for(const e of dlg()){const t=nz(e.innerText);if(/still checking your content/i.test(t)){btn(e,/^got it$/i)?.click();continue}const m=t.match(/public on (\w+ \d+, \d+) at (\d+:\d\d [AP]M)/i);if(m)return{e,m}}},25000,'the confirmation of '+k);
 const day=new Date(end.m[1]),is=day.toLocaleString('en-US',{month:'short'})+' '+day.getDate()+', '+day.getFullYear()+' '+end.m[2];if(is!==want(k))throw Error(k+' was scheduled for '+is+', wanted '+want(k));
 say('SCHEDULED '+k+' '+ids[k]+' '+is);cur='';btn(end.e,/close/i)?.click();await S(800)};
const check=async k=>{M=await fetch(B+'meta.json').then(r=>r.json());const m=M.videos[k],id=ids[k],ed=()=>A('ytcp-video-metadata-editor #textbox').filter(vis);
 if(!location.pathname.includes(id)){(await until(()=>$('a[href*="/video/'+id+'/edit"]'),15000,k+' in the list')).click()}
 await until(()=>location.pathname.includes(id)&&ed().length>1&&nz(ed()[0].innerText),20000,'the edit page');const tb=$('#toggle-button');if(tb&&/more/i.test(tb.innerText)){tb.click();await until(()=>vis($('#tags-container')),8000)}
 await until(()=>tags()===m.tags,5000);const b=ed(),lk=A('ytcp-checkbox-lit').find(c=>/how many viewers like/i.test(c.innerText)),vb=$('ytcp-video-metadata-visibility'),v=nz(vb.innerText);
 ($('#select-button',vb)||vb.firstElementChild).click();const p=await until(()=>pk(),6000),w=p?when(p):'no date';
 const r={title:nz(b[0].innerText)===nz(m.title),description:nz(b[1].innerText)===nz(m.text),tags:tags()===m.tags,notForKids:on(radio('VIDEO_MADE_FOR_KIDS_NOT_MFK')),likesHidden:!!lk&&!on(lk),scheduled:/scheduled/i.test(v),date:w===want(k)};if(m.ai==='no')r.ai=on(radio('VIDEO_HAS_ALTERED_CONTENT_NO'));if(m.language)r.language=nz($(LANG)?.innerText).includes(m.language);if(m.category)r.category=nz($(CAT)?.innerText).includes(m.category);
 say((Object.values(r).every(Boolean)?'ALL RIGHT ':'WRONG ')+k+' '+id+' '+w+' '+Object.entries(r).filter(x=>!x[1]).map(x=>x[0]).join(', '))};
const run=f=>{if(busy)return 'still busy';busy=true;log=[];t0=Date.now();job=f().catch(e=>say('ERROR '+e.message)).finally(()=>{say('done');busy=false});return 'started'};
return{start:(o={})=>run(async()=>{if(!M)await load();if(cur&&ids[cur])throw Error(cur+' is still READY: run U.go() first');for(const k of Object.keys(M.videos)){if(ids[k])continue;await open(k);await fill(k);await date(k);if(!o.go)return;await go(k)}}),
 go:()=>run(()=>go(cur)),time:()=>run(()=>time(cur)),check:(k,id)=>run(()=>{if(id)ids[k]=id;return check(k)}),
 up:()=>A('ytcp-multi-progress-monitor li, ytcp-multi-progress-monitor .row, ytcp-video-upload-progress').map(x=>nz(x.innerText)).join(' | ').slice(0,900),
 wait:async(s=35)=>{await Promise.race([job,S(s*1000)]);return log.join('\n')+(busy?'\n(still working)':'')},ids}})();'U ready'
