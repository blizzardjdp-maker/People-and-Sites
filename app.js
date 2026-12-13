
'use strict';
const key='people-sites-v1', fields=['name','role','site','location','coverage','notes','manager','cell_phone','area','queue','trinity_email'];
const examples=[];
const $=id=>document.getElementById(id);
const newID=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
const letterOf=name=>{const first=norm(name.trim()).slice(0,1).toUpperCase();return alphabet.includes(first)?first:'#';};
const az=$('az'), roster=$('rosterScroll'), jumpButtons=new Map();
// WebKit may focus the scroll frame after a touch. Keep that focus usable
// without drawing the frame's keyboard indicator for a pointer interaction.
roster.parentElement.addEventListener('pointerdown',()=>{
 roster.setAttribute('data-pointer-focus','');
},{capture:true,passive:true});
document.addEventListener('keydown',()=>{
 roster.removeAttribute('data-pointer-focus');
},true);

let currentGroups=new Map(), pointer=null, lastJump='';
const letterPopup=$('azLetterPopup');
const phoneLayout=matchMedia('(max-width: 819px), (pointer: coarse)');
let popupTimer=0, scrollFrame=0, scriptedScroll=null;
function hideLetter(){
 clearTimeout(popupTimer);
 letterPopup.classList.remove('is-visible');
}
function fadeLetter(){
 clearTimeout(popupTimer);
 if(pointer===null)popupTimer=setTimeout(hideLetter,650);
}
function showLetter(letter){
 if(!letter||!phoneLayout.matches||az.hidden)return;
 const rail=az.getBoundingClientRect(), marker=jumpButtons.get(letter)?.getBoundingClientRect();
 const frame=roster.getBoundingClientRect();
 const center=marker?marker.top+marker.height/2:rail.top+rail.height/2;
 const y=Math.max(frame.top+30,Math.min(frame.bottom-30,center));
 letterPopup.textContent=letter;
 letterPopup.style.left=(rail.left-9)+'px';
 letterPopup.style.top=y+'px';
 letterPopup.classList.add('is-visible');
 fadeLetter();
}
function visibleLetter(){
 const top=roster.getBoundingClientRect().top+8;
 let active='';
 for(const [letter,heading] of currentGroups){
  if(active&&heading.getBoundingClientRect().top>top)break;
  active=letter;
 }
 if(roster.scrollTop>1&&roster.scrollTop+roster.clientHeight>=roster.scrollHeight-2){
  for(const letter of currentGroups.keys())active=letter;
 }
 return active;
}
roster.addEventListener('scroll',()=>{
 if(scrollFrame||!phoneLayout.matches)return;
 scrollFrame=requestAnimationFrame(()=>{
  scrollFrame=0;
  if(scriptedScroll!==null&&Math.abs(scriptedScroll-roster.scrollTop)<1)return;
  scriptedScroll=null;
  if(pointer===null)showLetter(visibleLetter());
 });
},{passive:true});
function goTop(show=false){
 roster.scrollTop=0;
 scriptedScroll=roster.scrollTop;
 if(show)showLetter(currentGroups.keys().next().value);
}
function jump(letter){
 if(letter==='Top'){goTop(true);return;}
 const group=currentGroups.get(letter);
 if(!group)return;
 roster.scrollTop+=group.getBoundingClientRect().top-roster.getBoundingClientRect().top-6;
 scriptedScroll=roster.scrollTop;
 jumpButtons.get(lastJump)?.classList.remove('jumped');
 jumpButtons.get(letter)?.classList.add('jumped');lastJump=letter;
 showLetter(letter);
}
for(const letter of [...alphabet,'Top']){
 const b=document.createElement('button');b.type='button';b.textContent=letter;b.dataset.letter=letter;
 b.setAttribute('aria-label',letter==='Top'?'Back to top':'Jump to '+letter);
 if(letter==='Top')b.className='az-top';
 b.addEventListener('click',e=>{if(letter==='Top'||e.detail===0||e.pointerType===''||e.pointerType==='mouse')jump(letter);});
 az.append(b);jumpButtons.set(letter,b);
}
function jumpAt(x,y){
 for(const [letter,button] of jumpButtons){
  const rect=button.getBoundingClientRect();
  if(x>=rect.left&&x<rect.right&&y>=rect.top&&y<rect.bottom){if(letter!=='Top'&&letter!==lastJump)jump(letter);return;}
 }
}
az.addEventListener('pointerdown',e=>{
 if(e.button!==0)return;
 const b=e.target.closest('button');
 if(!b||!az.contains(b)||b.dataset.letter==='Top')return;
 lastJump='';pointer=e.pointerId;az.setPointerCapture(pointer);
 jump(b.dataset.letter);
});
az.addEventListener('pointermove',e=>{if(e.pointerId===pointer)jumpAt(e.clientX,e.clientY);});
for(const type of ['pointerup','pointercancel','lostpointercapture'])az.addEventListener(type,e=>{
 if(e.pointerId===pointer){pointer=null;jumpButtons.get(lastJump)?.classList.remove('jumped');lastJump='';fadeLetter();}
});
$('returnTop').addEventListener('click',()=>goTop(true));

function parseCSV(str) {
 const rows=[]; let row=[],cell='',quoted=false;
 str=str.replace(/^\uFEFF/,'');
 for(let i=0;i<str.length;i++){
   const c=str[i];
   if(quoted){if(c==='"'){if(str[i+1]==='"'){cell+='"';i++;}else quoted=false;}else cell+=c;}
   else if(c==='"'&&!cell){quoted=true;}
   else if(c===','){row.push(cell);cell='';}
   else if(c==='\n'||c==='\r'){if(c==='\r'&&str[i+1]==='\n')i++; row.push(cell);rows.push(row);row=[];cell='';}
   else cell+=c;
 }
 if(quoted) throw Error('This CSV has an unfinished quoted field.');
 if(cell||row.length){row.push(cell);rows.push(row);}
 return rows;
}
const limits=[120,120,160,160,300,800,120,60,120,200,254];
const tidy=r=>Object.fromEntries(fields.map((f,i)=>[f,String(r[f]??'').trim().slice(0,limits[i])]));
const norm=s=>s.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();
const digits=s=>String(s??'').replace(/\D/g,'');
const match=(r,q,phoneQuery)=>phoneQuery&&digits(r.cell_phone).includes(phoneQuery)||q.every(x=>norm(fields.map(f=>r[f]).join(' ')).includes(x));
const keyFor=r=>JSON.stringify([norm(r.name.trim()),norm((r.site??'').trim())]);
const csvCell=x=>'"'+String(x??'').replace(/^[\t\r\n]|^\s*[=+\-@]/,m=>"'"+m).replaceAll('"','""')+'"';
const csvLabels={cell_phone:'Cell phone',area:'Area',queue:'Field Services Queue',trinity_email:'Trinity Health Email'};
const toCSV=rows=>[fields.map(f=>csvLabels[f]??f).join(','),...rows.map(r=>fields.map(f=>csvCell(r[f])).join(','))].join('\r\n')+'\r\n';
let records,storageOkay=true,editing=null;
try{const old=localStorage.getItem(key);records=old?JSON.parse(old):examples;if(!Array.isArray(records))throw Error();const testKey=key+'-test'; localStorage.setItem(testKey,'1');localStorage.removeItem(testKey);}catch{records=Array.isArray(records)?records:examples;storageOkay=false;}
const notify=m=>{$('status').textContent=m;};
function persist(next){
 if(storageOkay){try{localStorage.setItem(key,JSON.stringify(next));}catch{storageOkay=false;}}
 $('storageWarning').hidden=storageOkay;
 records=next;render();return true;
}
const filterDefs=[
 {field:'site',id:'siteFilter',label:'All sites',empty:'No sites available'},
 {field:'manager',id:'managerFilter',label:'All leaders',empty:'No leaders available'},
 {field:'area',id:'areaFilter',label:'All areas',empty:'No areas available'},
 {field:'queue',id:'queueFilter',label:'All queues',empty:'No queues available'}
];
const fieldKey=(r,field)=>norm(String(r[field]??'').trim());
function fillFilter(def,values,active){
 const el=$(def.id);
 const choices=[...values].sort((a,b)=>a[1].localeCompare(b[1],undefined,{numeric:true}));
 const item=(value,text)=>{const o=document.createElement('option');o.value=value;o.textContent=text;return o;};
 el.replaceChildren(item('',choices.length?def.label:def.empty),...choices.map(([key,value])=>item(key,value)));
 el.value=active??'';
}
function render(){
 const raw=$('search').value.trim();
 const q=norm(raw).split(/\s+/).filter(Boolean), phoneQuery=/^[+\d().\s-]+$/.test(raw)&&digits(raw).length>=3?digits(raw):'';
 // Snapshot all selections before changing options. An active filter can
 // be cleared even when the search temporarily yields no results.
 const selected=new Map();
 for(const def of filterDefs){
  const key=$(def.id).value;
  const record=key&&records.find(r=>fieldKey(r,def.field)===key);
  if(record)selected.set(def.field,{key,label:String(record[def.field]).trim()});
 }
 const searched=records.filter(r=>match(r,q,phoneQuery));
 const fits=(r,except)=>[...selected].every(([field,{key}])=>field===except||fieldKey(r,field)===key);
 for(const def of filterDefs){
  const values=new Map();
  // Area is a navigation control: it offers every area even if a site
  // or search is active. The other filters still narrow one another.
  const isArea=def.field==='area';
  for(const r of isArea?records:searched){
   const k=fieldKey(r,def.field);
   if(k&&(isArea||fits(r,def.field))&&!values.has(k))values.set(k,String(r[def.field]).trim());
  }
  const active=selected.get(def.field);
  if(active&&!values.has(active.key))values.set(active.key,active.label);
  fillFilter(def,values,active?.key);
 }
 const list=searched.filter(r=>fits(r)).sort((a,b)=>a.name.localeCompare(b.name));
 $('count').textContent=(q.length||selected.size)?list.length+' of '+records.length+' people':list.length+(list.length===1?' person':' people');
 $('clear').hidden=!records.some(r=>r.example);
 currentGroups=new Map();
 const nodes=[];
 list.forEach(r=>{
  const letter=letterOf(r.name);
  if(!currentGroups.has(letter)){
   const heading=document.createElement('h2');heading.className='letter-heading';heading.textContent=letter;
   currentGroups.set(letter,heading);nodes.push(heading);
  }
  const b=document.createElement('button');b.type='button';b.className='card';
  const n=document.createElement('strong');n.textContent=r.name;b.append(n);
  if(r.example){const tag=document.createElement('span');tag.className='badge';tag.textContent='Example';n.append(tag);}
  for(const line of [[r.role,r.site,r.location].filter(Boolean).join(' · '),r.coverage?'Covers: '+r.coverage:'',r.manager?'Leader: '+r.manager:'',r.area?'Area: '+r.area:'',r.queue?'Field Services Queue: '+r.queue:'',r.notes]) if(line){const s=document.createElement('span');s.className='secondary';s.textContent=line;b.append(s);}
  b.addEventListener('click',()=>open(r));nodes.push(b);
 });
 az.hidden=!list.length;
 for(const letter of alphabet){const el=jumpButtons.get(letter), enabled=currentGroups.has(letter);el.setAttribute('aria-disabled',String(!enabled));el.tabIndex=enabled?0:-1;el.classList.remove('jumped');}
 lastJump='';
 if(!nodes.length){const empty=document.createElement('p');empty.className='small';empty.textContent=(q.length||selected.size)?'No matches. Change or clear a filter.':'No people yet. Add someone or import a CSV.';nodes.push(empty);}
 $('results').replaceChildren(...nodes);
 hideLetter();scriptedScroll=roster.scrollTop;
}
function open(r){
 editing=r?.id??null;$('form').reset();
 $('editorTitle').textContent=r?'Edit person':'Add person';$('editorDelete').hidden=!r;
 for(const f of fields)$('form').elements[f].value=r?.[f]??'';
 $('editor').showModal();
 $('editorFields').scrollTop=0;
}
function refilter(){render();goTop();}
$('search').oninput=refilter;
$('areaFilter').onchange=()=>{
 for(const id of ['siteFilter','managerFilter','queueFilter','search'])$(id).value='';
 refilter();
};
$('siteFilter').onchange=()=>{
 const site=$('siteFilter').value;
 if(site){
  const areas=new Set(records.filter(r=>fieldKey(r,'site')===site).map(r=>fieldKey(r,'area')));
  if(areas.size===1){
   const key=areas.values().next().value;
   if(key)$('areaFilter').value=key;
  }
 }
 refilter();
};
$('managerFilter').onchange=refilter;
$('queueFilter').onchange=refilter;
$('add').onclick=()=>open();$('cancel').onclick=()=>$('editor').close();
$('form').onsubmit=e=>{
 e.preventDefault();const r=tidy(Object.fromEntries(new FormData(e.currentTarget)));
 if(!r.name){e.currentTarget.elements.name.focus();return;}
 const prior=records.find(x=>x.id===editing), entry={...r,id:editing??newID(),example:!!prior?.example};
 if(persist(editing?records.map(x=>x.id===editing?entry:x):[...records,entry])){$('editor').close();notify(storageOkay?'Saved in this browser.':'Updated for this session only.');}
 else {alert($('status').textContent);}
};
$('remove').onclick=()=>{const r=records.find(x=>x.id===editing);if(r&&confirm('Delete '+r.name+'?')&&persist(records.filter(x=>x.id!==editing))){$('editor').close();notify('Person deleted.');}};
$('clear').onclick=()=>{if(confirm('Remove fictional examples only?')&&persist(records.filter(r=>!r.example)))notify('Examples removed.');};
function download(name,rows){
 const url=URL.createObjectURL(new Blob(['\uFEFF',toCSV(rows)],{type:'text/csv;charset=utf-8'}));
 const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
$('export').onclick=()=>download('people-and-sites.csv',records.filter(r=>!r.example));
$('sample').onclick=()=>download('people-and-sites-template.csv',[{name:'Example Person', site:'Example Site', manager:'Example Manager',cell_phone:'555-010-1234',area:'Example Area',queue:'Example Queue',trinity_email:'example@example.com'}]);
$('import').onclick=()=>$('file').click();
$('file').onchange=async e=>{
 const f=e.target.files[0];e.target.value='';if(!f)return;
 try{
  if(f.size>2_000_000)throw Error('CSV must be under 2 MB.');
  const bytes=new Uint8Array(await f.arrayBuffer());
  const encoding=bytes[0]===255&&bytes[1]===254?'utf-16le':bytes[0]===254&&bytes[1]===255?'utf-16be':'utf-8';
  let source;
  try{source=new TextDecoder(encoding,{fatal:true}).decode(bytes);}catch{throw Error('Save the spreadsheet as CSV UTF-8, then try again.');}
  const parsed=parseCSV(source), header=(parsed.shift()??[]).map(s=>{
   const k=s.trim().toLowerCase().replace(/[_-]/g,' ').replace(/\s+/g,' ');
   if(k==='roster name')return 'name';
   if(k==='leader')return 'manager';
   if(k==='previous site')return 'previous_site';
   if(['trinity health email','trinity health e mail','trinity email','work email','email','e mail'].includes(k))return 'trinity_email';
   if(['area','service area','field services area'].includes(k))return 'area';
   if(['queue','field service queue','field services queue','fs queue','field services assignment group'].includes(k))return 'queue';
   if(['cell phone','cellphone','cell','cell number','cell phone number','mobile','mobile phone','mobile number','phone','phone number'].includes(k))return 'cell_phone';
   return k;
  });
  if(!header.includes('name'))throw Error('CSV needs a name column. Try the CSV template.');
  const existing=new Map(), existingNames=new Set(), incoming=[], claims=new Map(), updates=new Map(), removed=new Set(), fresh=[];
  let skipped=0, unchanged=0, moved=0;
  const mergeLabels={manager:'manager',cell_phone:'cell phone',area:'area',queue:'queue',trinity_email:'Trinity Health Email'}, count={};
  for(const r of records){
   const key=keyFor(r);
   existingNames.add(norm(r.name.trim()));
   if(!existing.has(key))existing.set(key,[]);
   existing.get(key).push(r);
  }
  for(const cells of parsed){
   if(cells.every(x=>!x.trim()))continue;
   const r=tidy(Object.fromEntries(fields.map(k=>[k,cells[header.indexOf(k)]])));
   if(/^'\+\d/.test(r.cell_phone))r.cell_phone=r.cell_phone.slice(1);
   if(!r.name){skipped++;continue;}
   const key=keyFor(r);
   const oldSite=String(cells[header.indexOf('previous_site')]??'').trim().slice(0,160);
   if(oldSite&&!r.site){skipped++;continue;}
   const oldKey=oldSite?keyFor({name:r.name,site:oldSite}):key;
   const keys=oldKey===key?[key]:[key,oldKey];
   for(const k of keys)claims.set(k,(claims.get(k)??0)+1);
   incoming.push({r,key,oldKey,keys});
  }
  for(const {r,key,oldKey,keys} of incoming){
   const targets=existing.get(key)??[], origins=oldKey===key?[]:existing.get(oldKey)??[];
   if(keys.some(k=>claims.get(k)!==1)||targets.length>1||origins.length>1){
    skipped++;continue;
   }
   // Earlier versions added a second row instead of moving a matched site.
   // Consolidate only the two explicit site keys, without dropping conflicting edits.
   const both=targets.length===1&&origins.length===1;
   const prior=origins[0]??targets[0], carried={};
   if(both){
    let conflict=false;
    for(const f of fields.filter(f=>f!=='name'&&f!=='site')){
     const old=String(prior[f]??'').trim(), newer=String(targets[0][f]??'').trim();
     if(old&&newer&&old!==newer){conflict=true;break;}
     if(!old&&newer)carried[f]=targets[0][f];
    }
    if(conflict){skipped++;continue;}
    removed.add(targets[0].id);
   }
   if(!prior){
    if(oldKey!==key&&existingNames.has(norm(r.name.trim()))){skipped++;continue;}
    fresh.push({...r,id:newID()});continue;
   }
   const patch={...carried};
   if(origins.length){patch.site=r.site;if(!both)moved++;}
   for(const field of Object.keys(mergeLabels)){
    if(r[field]&&r[field]!==String(carried[field]??prior[field]??'').trim()){
     patch[field]=r[field];count[field]=(count[field]??0)+1;
    }
   }
   if(Object.keys(patch).length)updates.set(prior.id,patch);else unchanged++;
  }
  const skippedText=skipped?' '+skipped+' ambiguous or unnamed rows skipped.':'';
  if(!fresh.length&&!updates.size){notify('No changes needed. '+unchanged+' matching entries already up to date.'+skippedText);return;}
  const updated=Object.entries(mergeLabels).filter(([f])=>count[f]).map(([f,label])=>count[f]+' '+label+' '+(count[f]===1?'field':'fields'));
  const summary=[fresh.length?'add '+fresh.length+' new '+(fresh.length===1?'entry':'entries'):'',moved?'move '+moved+' '+(moved===1?'site':'sites'):'',removed.size?'merge '+removed.size+' duplicate '+(removed.size===1?'entry':'entries'):'',updated.length?'update '+updated.join(', '):''].filter(Boolean).join('; ');
  if(confirm('Import CSV: '+summary+'? Matches are by name and site, including any Previous Site supplied. Blank fields do not overwrite existing values.'+skippedText)&&persist([...records.filter(r=>!removed.has(r.id)).map(r=>updates.has(r.id)?{...r,...updates.get(r.id)}:r),...fresh])){
   notify('Import complete: '+fresh.length+' added, '+updates.size+' '+(updates.size===1?'entry':'entries')+' updated, '+unchanged+' unchanged'+(removed.size?', '+removed.size+' duplicate '+(removed.size===1?'entry':'entries')+' merged':'')+'.'+skippedText);
  }
 }catch(e){notify(e.message);}
};
render();$('storageWarning').hidden=storageOkay;

