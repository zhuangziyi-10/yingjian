function tabs(name){
 tab=name
 for(let el of all('[data-tab]')){let yes=el.dataset.tab===name;el.classList.toggle('on',yes);$(el.dataset.tab).hidden=!yes}
 $('rangeBox').hidden=$('applyBox').hidden=name==='history';$('ins').scrollTop=0
 if(name==='history')historyList()
}
all('[data-tab]').forEach(el=>el.onclick=()=>tabs(el.dataset.tab))
let undos=[],editing=-1
function snapshot(){return JSON.stringify(edits)}
function addChange(){remember();if(editing>=0)edits.splice(editing,1);edits.push(draft);editing=-1}
function remember(){undos.push(snapshot());if(undos.length>80)undos.shift();redos=[]}
function historyList(){
 $('history').innerHTML='<div class="section"><b>已应用 '+edits.length+' 处修改</b><p>同一时间的同一项参数以后一次修改为准。点击定位可预览这一段。'+(changed()?'还有未应用的修改。':'')+'</p></div>'+
 edits.map((e,j)=>'<div class="item"><b>'+pad(clip(e.a)+1)+' · '+P.shots[clip(e.a)].name+'</b><p>'+time(e.a)+' – '+time(e.b)+'</p><span>'+[...(e.id?['换贴图']:[]),...Object.keys(e.v).map(k=>defs[k][0])].join('、')+'</span><div class="line"><button data-go="'+j+'">定位</button><button data-edit="'+j+'">编辑</button><button data-delete="'+j+'">移除</button></div></div>').reverse().join('')
 all('[data-go]').forEach(el=>el.onclick=()=>{let e=edits[+el.dataset.go];seek(Math.floor((e.a+e.b)/2))})
 all('[data-delete]').forEach(el=>el.onclick=()=>{if(editing>=0)return msg("请先完成编辑或重置");remember();edits.splice(+el.dataset.delete,1);historyList();updateMarks();renderSoon()})
 all('[data-edit]').forEach(el=>el.onclick=()=>{
 if(changed()||editing>=0){msg('先应用或重置当前调整');return}
 let j=+el.dataset.edit,e=structuredClone(edits[j]);seek(Math.floor((e.a+e.b)/2));editing=j
 draft=e;locked=true
 $('scope').value=draft.a===draft.b?'frame':draft.a===shot().start&&draft.b===shot().end?'shot':'part'
 $('range').hidden=$('scope').value!=='part';$('fade').value=draft.fade;rangeSet()
 panels();tabs(draft.id?'texture':'props');updateMarks();renderSoon();msg('已取回这条记录，调整后请重新应用')
 })
}
function reset(){resetDraft();rangeSet();panels();updateMarks();renderSoon()}
function commit(){
 if(!changed())return
 addChange()
 let previous=draft
 draft={a:previous.a,b:previous.b,fade:previous.fade,fit:'cover',v:{},texture:shot().plate}
 locked=false;rangeSet();panels();updateMarks();renderSoon()
}
$('apply').onclick=()=>{commit();msg('已应用到修改记录 · 可撤销')}
$('clear').onclick=reset
$('undo').onclick=()=>{
 if(changed()){reset();return}
 if(!edits.length&&!undos.length)return
 redos.push(snapshot())
 if(undos.length)edits=JSON.parse(undos.pop());else edits.pop()
 reset()
}
$('redo').onclick=()=>{if(!redos.length||changed())return;undos.push(snapshot());edits=JSON.parse(redos.pop());reset()}
async function save(){
 commit()
 let s=snapshot()
 await call('save',{edits});saved=s;updateMarks();msg('已保存到本地工程')
}
$('save').onclick=save
async function load(pidNew){
 vid.pause();version++;clearTimeout(timer);hideImages()
 pid=pidNew;P=await call('load');idx=-1;zoom=false;undos=[];redos=[];edits=P.edits;saved=snapshot()
 $('projects').value=pid;localStorage.setItem('director-project',pid)
 $('count').textContent=P.shots.length+' 镜'
 $('shotList').innerHTML=P.shots.map((s,k)=>'<button class="shot"><div class="thumb"><img alt="" src="'+thumb(k)+'"><span>'+pad(k+1)+'</span></div><div class="info"><strong>'+s.name+'</strong><small>'+time(s.start)+'</small></div></button>').join('')
 all('.shot').forEach((b,k)=>b.onclick=()=>{let s=P.shots[k];seek(Math.round((s.start+s.end)/2));locate()})
 if(P.video)vid.src='/'+pid+'/source.mp4'
 else {vid.removeAttribute('src');vid.load()}
 vid.hidden=!P.video;vid.poster=thumb(13);$('mute').disabled=!P.video
 setMode('edit');tabs('props')
 let start=edits.length?Math.floor((edits[edits.length-1].a+edits[edits.length-1].b)/2):1680
 position(start);if(P.video)vid.currentTime=(start+.15)/24;renderSoon(true);requestAnimationFrame(locate)
 if(P.active)monitor(P.active)
}
async function boot(id){
 let projects=await call('projects')
 $('projects').replaceChildren(...projects.map(x=>new Option(x.name,x.id)))
 if(!projects.length){$('importBox').showModal();return}
 let pre=id||localStorage.getItem('director-project')
 await load(projects.some(x=>x.id===pre)?pre:projects[0].id)
}
$('projects').onchange=async e=>{
 if(job){e.target.value=pid;msg('请先等导出结束');return}
 if(dirty()&&!confirm('切换工程会丢弃未保存的修改，继续吗？')){e.target.value=pid;return}
 await load(e.target.value)
}
$('import').onclick=()=>{if(job)return msg('请先等导出结束');vid.pause();$('importBox').showModal()}
$('load').onclick=async()=>{
 let z=$('archive').files[0],v=$('movie').files[0]
 if(!z)return msg('请选择代码包 ZIP')
 if(P&&dirty()&&!confirm('切换前放弃未保存的修改吗？'))return
 $('load').disabled=true;$('load').textContent='正在核对工程…'
 try{
 let x=await call('import',new Blob(v?[z,v]:[z]),{'X-Zip':z.size,'X-Title':encodeURIComponent($('title').value.trim()||'容 · 新版本')})
 $('importBox').close();await boot(x.pid);msg('工程副本已建立')
 }finally{$('load').disabled=false;$('load').textContent='导入副本'}
}
function expRange(){
 return $('exportScope').value==='selection'?[draft.a,draft.b]:$('exportScope').value==='shot'?[shot().start,shot().end]:[0,N-1]
}
function expNote(){
 let [a,b]=expRange()
 $('exportNote').textContent=time(a)+' – '+time(b)+'　共 '+(b-a+1)+' 帧，约 '+((b-a+1)/24).toFixed(2)+' 秒。'+(a===0&&b===N-1&&P.video&&list().length?'无修改部分沿用原片画面，全片重新编码。':'按当前工程渲染，包含尚未应用的调整。')+'声音使用工程混音。'
}
function results(){
 $('results').innerHTML=P.files.map(f=>'<div class="item"><span>'+f+'</span><div class="line"><button data-watch="'+f+'">播放</button><a href="/'+pid+'/output/'+f+'?download">下载</a></div></div>').join('')
 all('[data-watch]').forEach(el=>el.onclick=()=>{$('watch').showModal();$('resultVid').src='/'+pid+'/output/'+el.dataset.watch;$('resultVid').play()})
}
$('watch').onclose=()=>$('resultVid').pause()
$('export').onclick=()=>{vid.pause();if(!job)$('exportScope').value='selection';expNote();results();$('expBox').showModal()}
$('exportScope').onchange=expNote
$('startExport').onclick=async()=>{
 let [a,b]=expRange()
 $('startExport').disabled=true
 try{ version++;clearTimeout(timer);pending=false;$('status').textContent='准备导出…'
 let j=await call('export',{a,b,edits:list()});monitor(j.key)}
 finally{$('startExport').disabled=false}
}
$('cancel').onclick=()=>{if(job)call('job',{key:job,cancel:true})}
async function monitor(key){
 job=key;version++;clearTimeout(timer);pending=false;$('progress').hidden=false;$('expOptions').hidden=true
 try{
 while(true){
 let j=await call('job',{key})
 $('progress').firstElementChild.value=j.done/j.total
 $('jobNote').textContent=j.phase+'　'+j.done+' / '+j.total+' 帧'
 $('export').lastChild.textContent=Math.floor(j.done/j.total*100)+'% 导出中'
 if(j.finished){
 if(j.error)msg(j.error);else{if(pid===j.pid){P.files.unshift(j.file);results()}msg('导出完成，点击「导出视频」可回看或下载')}
 break
 }
 await new Promise(resolve=>setTimeout(resolve,550))
 }
 }finally{job=null;$('export').lastChild.textContent='导出视频';$('progress').hidden=true;$('expOptions').hidden=false;renderSoon()}
}
window.addEventListener('beforeunload',e=>{if(P&&dirty()){e.preventDefault();e.returnValue=''}})
document.addEventListener('keydown',e=>{
 if(!P||document.querySelector('dialog[open]'))return
 let key=e.key.toLowerCase()
 if(e.ctrlKey&&['s','z','y'].includes(key)){e.preventDefault();$(({s:'save',z:'undo',y:'redo'})[key]).click();return}
 if(/INPUT|SELECT/.test(e.target.tagName))return
 if(['arrowleft','arrowright',' '].includes(key)){e.preventDefault();$(({'arrowleft':'back','arrowright':'forth',' ':'play'})[key]).click()}
})
boot()
