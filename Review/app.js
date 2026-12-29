'use strict';
let sourceFile=null;
const $=id=>document.getElementById(id), player=$('player'), canvas=document.createElement('canvas');
let src='',reader,frames=[],hits=[],marks=new Map(),active=null,version=0,running=false,busy=false,total=0,interval=1,filename='',demo=false;
const norm=s=>s.normalize('NFKC').toLowerCase().replace(/\s/g,'');
const words=()=>[...new Set($('terms').value.split(/[\n,，、;；]/).map(norm).filter(Boolean))];
const time=t=>String(Math.floor(t/60)).padStart(2,'0')+':'+(t%60).toFixed(2).padStart(5,'0');
const done=()=>total>0&&frames.length===total;
const quick=element('div',''), pageSize=40;
let rules, last=new Map(), filtered=[], page=0, sampleIndex=0;
let requestId=0, draft=null, timer=0, average=0, dirty=false, previousImage=null;
function element(tag,txt){const el=document.createElement(tag);el.textContent=txt;return el}
function notice(msg=''){$('notice').hidden=!msg;$('notice').textContent=msg}
function readRules(){
 const keys=words(),mail=$('mail').checked,phone=$('phone').checked;
 return {keys,mail,phone,valid:!!(keys.length||mail||phone)};
}
function status(msg){
 $('bar').value=frames.length/(total||1);
 const state=done()?'扫描完成':running?'扫描中':busy?'正在完成当前帧…':frames.length?'已暂停':'准备就绪';
 const left=Math.ceil(average*(total-frames.length)/1000);
 const tip=running?(!frames.length?' · 正在识别首帧…':left?' · 预计剩余 '+(left>=60?Math.ceil(left/60)+' 分钟':left+' 秒'):''):'';
 $('state').textContent=msg||(total?state+' · '+frames.length+' / '+total+' 帧'+tip:'导入后，设置检查内容并开始扫描。');
 $('run').textContent=running?'暂停扫描':busy?'暂停中…':done()?'重新扫描':frames.length?'继续扫描':'开始扫描';
 $('run').disabled=!total||busy&&!running;
 $('step').disabled=busy;
 $('save').disabled=!frames.length||!rules.valid||!!timer;
}
function eventOnce(v,event,action){
 return new Promise((resolve,reject)=>{
  const finish=ok=>{clearTimeout(timer);v.removeEventListener(event,good);v.removeEventListener('error',bad);ok?resolve():reject(Error('画面读取失败，请尝试 H.264 格式 MP4。'))};
  const good=()=>finish(true),bad=()=>finish(false),timer=setTimeout(bad,20000);
  v.addEventListener(event,good);v.addEventListener('error',bad);action();
 });
}
function reset(){
 sourceFile=null;
 if($('detail').open)$('detail').close();
 ++version;running=busy=false;total=0;
 if(reader){reader.removeAttribute('src');reader.load();reader=null}
 player.removeAttribute('src');player.load();
 if(src)URL.revokeObjectURL(src);
 src='';filename='';canvas.width=0;canvas.height=0;
 $('name').textContent='尚未导入';$('empty').hidden=false;
 player.hidden=$('change').hidden=$('clear').hidden=true;
 if(demo&&draft){
  $('mode').selectedIndex=draft.mode;$('terms').value=draft.text;
  $('mail').checked=draft.mail;$('phone').checked=draft.phone;
  draft=null;$('mode').onchange();
 }
 demo=false;plan();
}

// Validate before releasing a working video. A slower open must never replace a newer one.
async function openFile(f,isDemo=false){
 if(!isDemo&&!f)return;
 const id=++requestId;
 let candidate='';
 notice('正在读取视频…');
 try{
  if(isDemo){
   const res=await fetch('/demo.mp4');if(!res.ok)throw Error('样片加载失败');
   f=await res.blob();if(id!==requestId)return;
  }
  const v=document.createElement('video');v.muted=true;v.preload='auto';
  candidate=URL.createObjectURL(f);
  await eventOnce(v,'loadeddata',()=>v.src=candidate);
  if(id!==requestId)return;
  if(!Number.isFinite(v.duration)||!v.duration||!v.videoWidth||!v.videoHeight)throw Error('请选择有画面的有效 MP4 视频。');
  notice();
  if(src&&!confirm('更换将清除当前复核记录，是否继续？'))return;
  reset();
  if(isDemo){
   draft={mode:$('mode').selectedIndex,text:$('terms').value,mail:$('mail').checked,phone:$('phone').checked};
   demo=true;$('mode').selectedIndex=0;$('mode').onchange();$('terms').value='明川科技，青松计划';
   $('mail').checked=$('phone').checked=true;
  }
  filename=demo?'职场外发示例.mp4':f.name;
  sourceFile=f;src=candidate;candidate='';reader=v;player.src=src;
  const scale=Math.min(1,1920/Math.max(v.videoWidth,v.videoHeight));
  canvas.width=Math.max(1,Math.round(v.videoWidth*scale));canvas.height=Math.max(1,Math.round(v.videoHeight*scale));
  $('name').textContent=filename+' · '+time(v.duration);$('name').title=filename;
  player.hidden=$('change').hidden=$('clear').hidden=false;$('empty').hidden=true;
  plan();
 }catch(e){if(id===requestId)notice(e.message+(src?' 已保留原视频和复核记录。':''))}
 finally{if(candidate)URL.revokeObjectURL(candidate)}
}
function plan(){
 interval=+$('step').value;total=reader?Math.ceil(reader.duration/interval):0;
 frames=[];hits=[];marks.clear();active=previousImage=null;dirty=false;average=0;
 $('filter').selectedIndex=0;notice();update();
}
$('step').onchange=()=>{
 if(!total)return;
 if(frames.length&&!confirm('更换间隔需要清空结果重新扫描，继续吗？')){$('step').value=interval;return}
 plan();
};
$('pick').onclick=$('change').onclick=()=>$('file').click();
$('file').onchange=e=>{openFile(e.target.files[0]);e.target.value=''};
$('sample').onclick=()=>openFile(null,true);
$('clear').onclick=()=>{
 if(!confirm(demo?'退出样片，恢复试用前的设置？':'清除视频、关键词和复核记录？'))return;
 ++requestId;if(!demo)$('terms').value='';reset();
};
window.ondragover=e=>{if(e.dataTransfer.types.includes('Files')){e.preventDefault();$('screen').classList.add('drag')}};
window.ondragleave=e=>{if(!e.relatedTarget)$('screen').classList.remove('drag')};
window.ondrop=e=>{
 $('screen').classList.remove('drag');
 if($('redact').open){e.preventDefault();return}
 if(!e.dataTransfer.files.length)return;
 e.preventDefault();
 if(e.dataTransfer.files.length>1){notice('请一次选择一个视频。');return}
 openFile(e.dataTransfer.files[0]);
};
window.addEventListener('beforeunload',e=>{
 if(dirty){e.preventDefault();e.returnValue=true}
});

quick.className='row wrap';quick.id='quick';
$('terms').parentElement.after(quick);
function syncQuick(){
 for(const btn of quick.children){
  const picked=rules.keys.includes(btn.dataset.term);
  btn.setAttribute('aria-pressed',picked);
  btn.textContent=(picked?'✓ ':'＋ ')+btn.dataset.term;
 }
}
$('mode').onchange=()=>{
 $('terms').placeholder=['例如 明川科技、青松计划…','例如 学校名称、授课教师姓名…','填写需要查找的文字…'][$('mode').selectedIndex];
 quick.replaceChildren();
 for(const term of [['内部专用','保密','禁止外传'],['学校','授课教师','班级'],[]][$('mode').selectedIndex]){
  const btn=element('button','');btn.dataset.term=term;
  btn.onclick=()=>{
   const field=$('terms');
   if(words().includes(term))field.value=field.value.split(/[\n,，、;；]/).filter(x=>norm(x)&&norm(x)!==term).join('，');
   else field.value+=(field.value.trim()?'，':'')+term;
   update();
  };
  quick.append(btn);
 }
 quick.hidden=!quick.children.length;syncQuick();
};

// One result per continuous keyword run, with all matching text boxes at each sample.
function match(frame,index){
 let changed=false;
 for(const row of frame.rows){
  const s=row[5], found=rules.keys.filter(w=>s.includes(w)).map(w=>['关键词',w]);
  if(rules.mail)for(const m of s.matchAll(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/g))found.push(['邮箱',m[0]]);
  if(rules.phone)for(const m of s.replace(/-/g,'').matchAll(/(?<!\d)(?:\+?86)?1[3-9]\d{9}(?!\d)/g))found.push(['手机号',m[0]]);
  for(const [type,value] of found){
   changed=true;
   const key=JSON.stringify([type,value]);
   let h=last.get(key);
   if(!h||h.index<index-1){
    h={type,value,row,start:frame.t,id:key+':'+index,points:[]};
    hits.push(h);last.set(key,h);
   }
   if(h.index!==index){
    h.end=frame.t;h.index=index;h.points.push({t:frame.t,rows:[]});
   }
   const rows=h.points.at(-1).rows;
   if(rows.at(-1)!==row)rows.push(row);
  }
 }
 return changed;
}
// Extending an already reviewed segment adds new content requiring review.
function flag(h){
 const mark=marks.get(h.id);
 return mark?.end===h.end?mark.tag:'待复核';
}
function update(){
 clearTimeout(timer);timer=0;rules=readRules();syncQuick();
 last.clear();hits=[];page=0;
 if(rules.valid)frames.forEach(match);
 active=hits.find(h=>h.id===active?.id)||null;
 if(frames.length)dirty=true;
 status();render();overlay();
}
$('terms').oninput=()=>{
 if(!frames.length){update();return}
 clearTimeout(timer);$('save').disabled=$('redOpen').disabled=true;
 timer=setTimeout(update,150);
};
$('terms').onchange=()=>{if(timer)update()};
$('phone').oninput=$('mail').oninput=update;

// Byte comparison only. Even very small differences can carry private information.
async function recognize(v,t,id){
 if(v.currentTime!==t||v.seeking)await eventOnce(v,'seeked',()=>v.currentTime=t);
 if(id!==version)return;
 canvas.getContext('2d').drawImage(v,0,0,canvas.width,canvas.height);
 const blob=await new Promise(r=>canvas.toBlob(r,'image/jpeg',.95));
 const bytes=new Uint8Array(await blob.arrayBuffer());
 if(id!==version)return;
 if(previousImage?.length===bytes.length&&bytes.every((x,i)=>x===previousImage[i]))return frames.at(-1).rows;
 const res=await fetch('/ocr',{method:'POST',body:blob,signal:AbortSignal.timeout(90000)});
 if(!res.ok)throw Error();
 const rows=await res.json();
 if(id===version)previousImage=bytes;
 for(const row of rows)row.push(norm(row[0]));
 return rows;
}
$('run').onclick=async()=>{
 if(running){running=false;status();return}
 if(timer)update();
 if(!rules.valid){$('terms').focus();return status('请填写关键词或选择一种联系方式。')}
 if(done()){if(!confirm('重新扫描会清除复核记录，继续吗？'))return;plan()}
 const id=version,v=reader;
 running=busy=true;dirty=true;status();let error='';
 try{
  while(id===version&&running&&frames.length<total){
   const t=frames.length*interval,start=performance.now();
   const rows=await recognize(v,t,id);
   if(id!==version)return;
   const frame={t,rows};frames.push(frame);dirty=true;
   average=average?average*.8+(performance.now()-start)*.2:performance.now()-start;
   const changed=match(frame,frames.length-1);
   status();if(changed||frames.length===1)render();
  }
 }catch(e){error='扫描中断，已保留进度。请确认本机服务在运行，再点击扫描按钮重试。'}
 finally{if(id===version){running=busy=false;status(error);render()}}
};

function overlay(){
 const layer=$('boxes');
 if(!active||player.seeking||!player.paused||!player.videoWidth){layer.replaceChildren();return}
 const n=Math.round((player.currentTime-active.start)/interval), point=active.points[n];
 if(!point||Math.abs(player.currentTime-point.t)>.04){layer.replaceChildren();return}
 const W=player.clientWidth,H=player.clientHeight;
 const k=Math.min(W/player.videoWidth,H/player.videoHeight),a=k*player.videoWidth,b=k*player.videoHeight;
 layer.replaceChildren(...point.rows.map(([,x,y,w,h])=>{
  const box=element('i','');
  Object.assign(box.style,{left:((W-a)/2+x*a-4)+'px',top:((H-b)/2+y*b-4)+'px',width:(w*a+8)+'px',height:(h*b+8)+'px'});
  return box;
 }));
 if(sampleIndex!==n){sampleIndex=n;showPoint()}
}
player.onplay=player.onpause=player.onseeking=player.onseeked=player.onloadeddata=overlay;
new ResizeObserver(overlay).observe(player);

function showPoint(){
 if(!active)return;
 const point=active.points[sampleIndex];
 $('cursor').max=active.points.length-1;$('cursor').value=sampleIndex;
 $('cursor').disabled=active.points.length<2;
 $('sampleTime').textContent=time(point.t);
 $('sampleCount').textContent=(sampleIndex+1)+' / '+active.points.length+' 帧 · '+point.rows.length+' 处';
 $('cursor').setAttribute('aria-valuetext',$('sampleTime').textContent);
}
function seek(n){
 if(!active)return;
 sampleIndex=n;showPoint();player.pause();
 player.currentTime=active.points[n].t;overlay();
}
$('cursor').oninput=()=>seek(+$('cursor').value);
$('locate').onclick=()=>seek(sampleIndex);

// Show the original paused frame without the native player controls covering the edges.
const detail=$('detail'), viewer=$('viewer'), still=$('still');
let shownPoint=null, outlines=true;
function paintDetail(){
 const ctx=still.getContext('2d'),w=still.width,h=still.height;
 ctx.drawImage(player,0,0,w,h);
 if(outlines){
  ctx.strokeStyle='#ffb428';ctx.lineWidth=Math.max(2,w/650);
  for(const [,x,y,a,b] of shownPoint.rows)ctx.strokeRect(x*w-3,y*h-3,a*w+6,b*h+6);
 }
 $('outlines').textContent=outlines?'隐藏标框':'显示标框';
}
function zoomTo(zoom,x,y){
 viewer.classList.toggle('zoom',zoom);
 still.style.width=zoom?still.width*2+'px':'';
 still.style.height=zoom?still.height*2+'px':'';
 $('zoom').textContent=zoom?'完整画面':'放大细节';
 if(zoom){
  viewer.scrollLeft=x*still.clientWidth-viewer.clientWidth/2;
  viewer.scrollTop=y*still.clientHeight-viewer.clientHeight/2;
 }
}
$('inspect').onclick=async()=>{
 if(!active)return;
 const point=active.points[sampleIndex],id=version;
 $('inspect').disabled=true;
 try{
  player.pause();
  if(player.seeking||player.currentTime!==point.t||player.readyState<2){
   await eventOnce(player,'seeked',()=>player.currentTime=point.t);
  }
  if(version!==id||point!==active?.points[sampleIndex])return;
  shownPoint=point;outlines=true;
  const scale=Math.min(1,4096/Math.max(player.videoWidth,player.videoHeight));
  still.width=Math.round(player.videoWidth*scale);still.height=Math.round(player.videoHeight*scale);
  $('detailHeading').textContent='命中画面 · '+time(point.t)+' · '+point.rows.length+' 处';
  paintDetail();zoomTo(false);detail.showModal();
 }catch(e){if(version===id)notice('画面尚未就绪，请重新定位后再试。')}
 finally{$('inspect').disabled=false}
};
$('zoom').onclick=()=>{
 const [,x,y,w,h]=shownPoint.rows[0];
 zoomTo(!viewer.classList.contains('zoom'),x+w/2,y+h/2);
};
still.onclick=e=>zoomTo(!viewer.classList.contains('zoom'),e.offsetX/still.clientWidth,e.offsetY/still.clientHeight);
$('outlines').onclick=()=>{outlines=!outlines;paintDetail()};
$('closeDetail').onclick=()=>detail.close();
detail.onclose=()=>{shownPoint=null;still.width=still.height=0};
function selectHit(h,reveal=false){
 if(!h)return;
 active=h;page=Math.floor(filtered.indexOf(h)/pageSize);
 seek(0);render();
 if(reveal){
  const rect=$('screen').getBoundingClientRect();
  if(rect.top<0||$('review').getBoundingClientRect().bottom>innerHeight)$('screen').scrollIntoView({block:'start'});
 }
}
function stepHit(delta){
 const index=filtered.indexOf(active);
 selectHit(filtered[index<0?(delta>0?0:filtered.length-1):index+delta],true);
}
$('prev').onclick=()=>stepHit(-1);
$('next').onclick=()=>stepHit(1);
window.addEventListener('keydown',e=>{
 if(detail.open||$('redact').open)return;
 if(e.ctrlKey||e.altKey||e.metaKey||e.isComposing||e.target.matches('input,textarea,select,video,[contenteditable]'))return;
 if(e.key==='['||e.key===']'){e.preventDefault();stepHit(e.key==='['?-1:1)}
});
function markHit(h,tag){
 if(!h)return;
 const i=filtered.indexOf(h);
 if(flag(h)===tag)marks.delete(h.id);
 else marks.set(h.id,{tag,end:h.end});
 dirty=true;
 const removed=$('filter').value!=='全部'&&flag(h)!==$('filter').value;
 if(removed&&active===h){
  const next=filtered[i+1]||filtered[i-1];
  active=next||null;
  if(next){page=Math.floor(Math.min(i,filtered.length-2)/pageSize);seek(0)}
  else overlay();
 }
 render();
}
$('action').onclick=()=>markHit(active,'需处理');
$('ignore').onclick=()=>markHit(active,'已忽略');
function toolbar(){
 $('review').hidden=!filtered.length;
 if(!filtered.length)return;
 const i=filtered.indexOf(active);
 $('position').textContent=i<0?filtered.length+' 段':(i+1)+' / '+filtered.length;
 $('prev').hidden=i<0; $('prev').disabled=i<=0;
 $('next').disabled=i===filtered.length-1;
 $('target').textContent=active?active.value+' · '+flag(active):'可用 [ 和 ] 切换命中片段';
 $('next').textContent=active?'下一处':'开始复核';
 $('actions').hidden=$('range').hidden=!active;
 if(!active)return;
 $('action').setAttribute('aria-pressed',flag(active)==='需处理');
 $('ignore').setAttribute('aria-pressed',flag(active)==='已忽略');
 showPoint();
}

// Retain visible buttons between scans to keep focus and pointer clicks intact.
function createRow(){
 const row=element('div',''),jump=element('button','');
 jump.className='jump';jump.append(element('b',''),element('strong',''),element('span',''));
 jump.children[1].style.fontSize='14px';
 jump.onclick=()=>selectHit(row.hit,true);
 row.append(jump);
 for(const tag of ['需处理','已忽略']){
  const btn=element('button',tag);
  btn.onclick=()=>markHit(row.hit,tag);
  row.append(btn);
 }
 return row;
}
function syncRow(row,h){
 const [jump,action,ignore]=row.children;
 const [stamp,label,description]=jump.children;
 row.className='hit'+(active===h?' active':'');
 if(row.hit!==h){
  row.hit=h;
  label.textContent=h.type==='关键词'?h.value:h.type;
  description.textContent=h.type==='关键词'&&h.row[5]===h.value?'':h.row[0];
  action.setAttribute('aria-label',h.value+' '+time(h.start)+' 需处理');
  ignore.setAttribute('aria-label',h.value+' '+time(h.start)+' 已忽略');
 }
 const range=time(h.start)+(h.end!==h.start?' – '+time(h.end):'');
 if(stamp.textContent!==range)stamp.textContent=range;
 action.setAttribute('aria-pressed',flag(h)==='需处理');
 ignore.setAttribute('aria-pressed',flag(h)==='已忽略');
}
function render(){
 window.redactionSync?.();
 const list=$('list'),filter=$('filter').value;
 filtered=filter==='全部'?hits:hits.filter(h=>flag(h)===filter);
 if(active&&!filtered.includes(active)){active=null;overlay()}
 $('count').textContent='复核清单 · '+hits.length+' 段 / '+hits.filter(h=>flag(h)==='待复核').length+' 待复核';
 const pages=Math.ceil(filtered.length/pageSize);
 page=Math.max(0,Math.min(page,pages-1));
 $('pages').hidden=pages<2;$('page').textContent=(page+1)+' / '+pages;
 $('back').disabled=!page;$('more').disabled=page+1>=pages;
 toolbar();
 if(!filtered.length){
  const msg=!rules.valid?'没有启用检查项，请填写关键词或勾选联系方式。':hits.length?'此状态下暂无记录。':done()?'抽样未命中，请人工复查。':frames.length?'已扫描画面暂未命中。':'点击命中时间可查看对应画面与文字位置。';
  if(list.textContent!==msg)list.replaceChildren(element('p',msg));
  return;
 }
 const old=new Map([...list.children].map(row=>[row.hit?.id,row]));
 const rows=filtered.slice(page*pageSize,(page+1)*pageSize).map(h=>{
  const row=old.get(h.id)||createRow();
  old.delete(h.id);syncRow(row,h);return row;
 });
 for(const row of old.values())row.remove();
 rows.forEach((row,i)=>{if(list.children[i]!==row)list.insertBefore(row,list.children[i]||null)});
}
$('back').onclick=()=>{page--;render();$('list').scrollTop=0};
$('more').onclick=()=>{page++;render();$('list').scrollTop=0};
$('filter').onchange=()=>{page=0;render();$('list').scrollTop=0};
rules=readRules();$('mode').onchange();status();render();

$('save').onclick=()=>{
 if(!rules.valid||timer||!frames.length)return;
 const scope=[filename,$('mode').value,done()?'抽样完成':'未完成',frames.length+'/'+total,interval,[$('terms').value,$('mail').checked?'邮箱':'',$('phone').checked?'大陆手机号':''].filter(Boolean).join(' / ')];
 const data=[['文件','场景','进度','采样帧数','间隔(秒)','检查项','首个命中(秒)','末次命中(秒)','类型','匹配内容','识别行','复核状态']];
 for(const h of hits)data.push([...scope,h.start,h.end,h.type,h.value,[...new Set(h.points.flatMap(p=>p.rows.map(row=>row[0])))].join(' / '),flag(h)]);
 if(!hits.length)data.push([...scope,'','','','','','抽样暂无命中']);
 const csv=data.map(row=>row.map(val=>'"'+String(val).replace(/^\s*[=+@-]/,"'$&").replaceAll('"','""')+'"').join(',')).join('\r\n');
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}));a.download='外发复核-'+filename+'.csv';a.click();dirty=false;setTimeout(()=>URL.revokeObjectURL(a.href),3000);
};
