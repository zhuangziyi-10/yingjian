'use strict'
const $=id=>document.getElementById(id),all=s=>[...document.querySelectorAll(s)]
const icons={
plus:'M12 4v16M4 12h16',undo:'M8 5 3 10l5 5M3 10h11a6 6 0 0 1 0 12',redo:'m16 5 5 5-5 5m5-5H10a6 6 0 0 0 0 12',save:'M4 3h13l4 4v14H3V3h1M8 3v6h8V3M7 21v-8h10v8',export:'M12 16V3m-6 6 6-6 6 6M3 15v6h18v-6',target:'M9 3H3v6m12-6h6v6M3 15v6h6m6 0h6v-6M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
back:'M5 5v14M19 5 9 12l10 7Z',forth:'M19 5v14M5 5l10 7-10 7Z',play:'M6 3 20 12 6 21Z',pause:'M7 4v16M17 4v16',sound:'M3 9v6h4l6 5V4L7 9H3m14-1q4 4 0 8m3-11q6 7 0 14',mute:'M3 9v6h4l6 5V4L7 9H3m14 0 6 6m0-6-6 6',full:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
render:'m12 2 2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4Z',check:'m4 12 5 5L20 6',film:'M3 4h18v16H3ZM7 4v16M17 4v16M3 9h4m10 0h4M3 15h4m10 0h4',wave:'M3 10v4m4-9v14m5-17v20m5-15v10m4-7v4',
camera:'M2 6h14v12H2zM16 10l6-4v12l-6-4Z',ship:'M2 14l10-5 10 5-4 5H6Zm6-3V6h8v5m-4-5V2M3 22h18',light:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2'}
function ico(i){return '<svg width="17" height="17" viewBox="0 0 24 24" fill="'+(i==='play'?'currentColor':'none')+'" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+icons[i]+'"/></svg>'}
all('[data-i]').forEach(el=>el.insertAdjacentHTML('afterbegin',ico(el.dataset.i)))
const token=document.querySelector('meta[name=key]').content,vid=$('vid'),N=3216
let pid='',P,idx=-1,i=1680,edits=[],redos=[],draft,locked=false,mode='edit',tab='props',zoom=false,playing=false,version=0,timer,job,toastTimer,drag=false,saved='',activeRender=false,pending=false
const clamp=(v,l,r)=>Math.min(r,Math.max(l,v)),pad=n=>('0'+n).slice(-2),time=n=>pad(Math.floor(n/1440))+':'+pad(Math.floor(n/24)%60)+':'+pad(n%24)
const shot=()=>P.shots[idx],clip=n=>P.shots.findIndex(x=>x.start<=n&&n<=x.end),changed=()=>!!draft&&(!!draft.id||Object.keys(draft.v).length>0)
const list=()=>changed()?[...edits.filter((_,n)=>n!==editing),draft]:edits
function msg(t){let a=all('dialog[open]').at(-1)||document.body;a.append($('toast'));$('toast').textContent=t;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,4200)}
async function call(path,data={},headers={}){
 let r=await fetch('/'+path,{method:'POST',headers:{'X-Director':token,...headers},body:data instanceof Blob?data:JSON.stringify({pid,...data})})
 if(!r.ok)throw Error((await r.json()).error||'服务异常')
 return path==='frame'?r.blob():r.json()
}
window.onunhandledrejection=e=>msg(e.reason.message||'请检查本地服务')
function thumb(n){return '/'+pid+'/thumb/'+(P.stills?'s'+n:P.shots[n].plate)+'.jpg'}
function updateMarks(){
 $('marks').innerHTML='';if(!P)return
 let [start,end]=span(),w=end-start+1
 for(let e of list()){
  let a=Math.max(e.a,start),b=Math.min(e.b,end)
  if(b>=a)$('marks').insertAdjacentHTML('beforeend','<i style="left:'+((a-start)/w*100)+'%;width:'+((1+b-a)/w*100)+'%"></i>')
 }
 all('.shot').forEach((x,n)=>{let s=P.shots[n];x.classList.toggle('changed',list().some(e=>e.a<=s.end&&e.b>=s.start))})
 $('saveState').textContent=dirty()?'未保存':'已保存'
 $('apply').disabled=!changed();$('undo').disabled=!changed()&&!edits.length&&!undos.length;$('redo').disabled=changed()||!redos.length
}
function dirty(){return changed()||JSON.stringify(edits)!==saved}
function resetDraft(){
 editing=-1
 draft={a:shot().start,b:shot().end,fade:0,v:{},fit:'cover',texture:shot().plate};$('scope').value='shot';$('range').hidden=true;locked=false
}
function rangeSet(){
 if(!locked){
 let m=$('scope').value
 if(m==='frame')draft.a=draft.b=i
 if(m==='shot'){draft.a=shot().start;draft.b=shot().end}
 draft.fade=m==='part'?clamp(Math.round(+$('fade').value),0,Math.min(240,Math.floor((draft.b-draft.a)/2))):0
 }
 $('interval').textContent=time(draft.a)+' – '+time(draft.b)
 $('apply').lastChild.textContent=({shot:'应用到镜头',part:'应用到选区',frame:'应用到这一帧'})[$('scope').value]
}
function updateRange(){locked=false;rangeSet();if($('scope').value==='part'&&document.activeElement!==$('fade'))$('fade').value=draft.fade;locked=changed();updateMarks();renderSoon()}
$('scope').onchange=()=>{let p=$('scope').value==='part';$('range').hidden=!p;if(p){draft.a=shot().start;draft.b=shot().end}updateRange()}
$('inPt').onclick=()=>{draft.a=i;draft.b=Math.max(i,draft.b);updateRange()}
$('outPt').onclick=()=>{draft.b=i;draft.a=Math.min(i,draft.a);updateRange()}
$('fade').oninput=updateRange
function span(){return zoom?[shot().start,shot().end]:[0,N-1]}
function timeline(){
 let [a,b]=span(),n=b-a+1
 $('focus').lastChild.textContent=zoom?'显示全片':'放大当前镜头'
 $('film').innerHTML=P.shots.map((s,k)=>zoom&&k!==idx?'':'<div class="'+(k===idx?'selected':'')+'" data-n="'+k+'" style="flex:'+ (s.end-s.start+1)+';background-image:url('+thumb(k)+')"></div>').join('')
 $('ticks').innerHTML=Array.from({length:10},(_,j)=>'<span style="left:'+j*10+'%">'+time(a+Math.floor(n*j/10)).slice(0,zoom?8:5)+'</span>').join('')
 let cv=$('wave'),g=cv.getContext('2d');cv.width=Math.max(800,cv.clientWidth*2);cv.height=90;g.fillStyle='#65b9b7'
 for(let k=0;k<cv.width;k+=4){
 let j=a+Math.floor(n*k/cv.width),v=Math.max(...P.wave.slice(j,a+Math.ceil(n*(k+4)/cv.width)),0)
 let h=Math.max(1,Math.sqrt(v)*85);g.fillRect(k,45-h/2,2,h)
 }
 updateMarks();needle()
}
function needle(){let [a,b]=span();$('needle').style.left=100*(i-a)/(b-a)+'%';$('lanes').setAttribute('aria-valuenow',i);$('lanes').setAttribute('aria-valuetext',time(i))}
$('focus').onclick=()=>{zoom=!zoom;timeline()}
function locate(){let el=all('.shot')[idx];if(el)el.scrollIntoView({block:'center',behavior:'instant'})}
$('locate').onclick=locate
function position(n,scroll=true){
 let old=idx;i=clamp(n,0,N-1);idx=clip(i)
 if(old!==idx){
  if(old!==-1&&changed()){addChange();msg('上一镜头的修改已加入记录，保存后写入工程')}
  resetDraft();panels()
  all('.shot').forEach((el,k)=>el.classList.toggle('on',k===idx))
  $('shotTitle').textContent=pad(idx+1)+'　'+shot().name
  if(scroll&&!drag)locate()
  timeline()
 }
 rangeSet();$('now').textContent=time(i);$('frameInfo').textContent='第 '+(i+1)+' 帧　·　1920 × 804'
 needle()
}
function seek(n){
 playing=false;vid.pause();play.innerHTML=ico('play');position(n)
 if(P.video)vid.currentTime=(i+.15)/24
 renderSoon()
}
function scrub(e){let t=$('lanes').getBoundingClientRect(),[a,b]=span();seek(Math.round(a+(b-a)*clamp((e.clientX-t.left)/t.width,0,1)))}
$('lanes').onpointerdown=e=>{drag=true;e.currentTarget.setPointerCapture(e.pointerId);scrub(e)}
$('lanes').onpointermove=e=>{if(drag)scrub(e)}
$('lanes').onlostpointercapture=()=>{drag=false;locate();renderSoon()}
$('back').onclick=()=>seek(i-1);$('forth').onclick=()=>seek(i+1)
$('mute').onclick=()=>{vid.muted=!vid.muted;$('mute').innerHTML=ico(vid.muted?'mute':'sound')}
$('fullscreen').onclick=()=>document.fullscreenElement?document.exitFullscreen():$('mat').requestFullscreen()
function step(){if(!playing)return;position(Math.min(N-1,Math.floor(vid.currentTime*24)));requestAnimationFrame(step)}
$('play').onclick=async()=>{
 if(!P.video){msg('仅 ZIP 模式可逐帧预览。导出当前镜头后可连续回看。');return}
 if(!vid.paused){vid.pause();return}
 if(i>=N-1)vid.currentTime=0
 await vid.play()
}
vid.onplay=()=>{playing=true;version++;clearTimeout(timer);hideImages();$('play').innerHTML=ico('pause');$('status').textContent='原片播放中 · 暂停后查看修改';step()}
vid.onpause=()=>{if(!playing||!vid.paused)return;playing=false;$('play').innerHTML=ico('play');position(Math.floor(vid.currentTime*24));renderSoon()}
function hideImages(){for(let id of ['base','frame','wipe','split'])$(id).hidden=true}
function split(){
 let pct=$('split').value
 $('wipe').style.left=pct+'%';$('frame').style.clipPath=mode==='compare'?'inset(0 0 0 '+pct+'%)':'none'
}
$('split').oninput=split
function setMode(m){mode=m;all('[data-mode]').forEach(b=>b.classList.toggle('on',b.dataset.mode===m))}
all('[data-mode]').forEach(b=>b.onclick=()=>{vid.pause();setMode(b.dataset.mode);renderSoon(true)})
async function place(id,blob,stamp){
 let url=URL.createObjectURL(blob),image=new Image();image.src=url;await image.decode()
 if(version!==stamp){URL.revokeObjectURL(url);return}
 let el=$(id);if(el.src.startsWith('blob:'))URL.revokeObjectURL(el.src)
 el.src=url;el.hidden=false
}
function renderSoon(force=false){
 version++;clearTimeout(timer);pending=false
 if(playing)return
 if(force||drag||$('frame').dataset.idx!==String(i)||mode==='source')hideImages()
 if(mode==='source'&&P.video){$('status').textContent='原片';return}
 if(job){$('status').textContent='导出中 · 暂停渲染预览';return}
 $('status').textContent=drag?'拖动定位中…':'正在渲染…'
 timer=setTimeout(render,force?0:drag?220:115)
}
async function render(){
 if(activeRender){pending=true;return}
 activeRender=true;let stamp=version,num=i
 try{
 if(!P.video&&mode!=='edit')await place('base',await call('frame',{i:num,edits:[]}),stamp)
 if(mode!=='source'&&stamp===version)await place('frame',await call('frame',{i:num,edits:list()}),stamp)
 if(stamp!==version)return
 $('frame').dataset.idx=String(i)
 $('wipe').hidden=$('split').hidden=mode!=='compare';split()
 $('status').textContent=mode==='compare'?'左 · 原始　 /　右 · 修改':mode==='source'?'原始渲染':changed()&&(i<draft.a||i>draft.b)?'当前帧在修改区间外':list().some(e=>e.a<=i&&e.b>=i)?'修改预览':'原始渲染'
 }catch(e){if(stamp===version&&!job){$('status').textContent='渲染失败';msg(e.message)}}finally{activeRender=false;if(pending){pending=false;render()}}
}
$('render').onclick=()=>{vid.pause();if(mode==='source')setMode('edit');renderSoon(true)}
const defs={
 zoom:['画面缩放',65,240,100,'%'],cx:['取景横移',-45,45,0,'%'],cy:['取景纵移',-45,45,0,'%'],
 size:['小船大小',10,270,100,'%'],boatX:['小船横移',-70,70,0,'%'],angle:['船头转角',-90,90,0,'°'],lamp:['灯笼亮度',0,300,100,'%'],
 wind:['风浪强度',0,300,100,'%'],particles:['粒子数量',0,300,100,'%'],spark:['粒子亮度',0,300,100,'%'],light:['画面亮度',10,250,100,'%'],sub:['字幕显隐',0,100,100,'%'],
 texSize:['贴图大小',5,400,100,'%'],texX:['水平位置',-100,100,0,'%'],texY:['垂直位置',-100,100,0,'%'],opacity:['不透明度',0,100,100,'%']}
function scale(k){return k==='angle'?Math.PI/180:.01}
function controls(ks){
 return ks.map(k=>{let [label,l,h,d,u]=defs[k],v=draft.v[k]===undefined?d:Math.round(draft.v[k]/scale(k))
 return '<div class="control"><label for="'+k+'">'+label+'</label><input type="range" id="'+k+'" min="'+l+'" max="'+h+'" value="'+v+'" style="--fill:'+100*(v-l)/(h-l)+'%"><span class="num"><button class="'+(v===d?'':'dirty')+'" title="点击恢复默认值">'+v+u+'</button></span></div>'}).join('')
}
function group(t,ic,ks,open=true){return '<details class="section" '+(open?'open':'')+'><summary>'+ico(ic)+t+'</summary>'+controls(ks)+'</details>'}
function editChange(){
 locked=changed();if(mode==='source')setMode('edit')
 if(!vid.paused)vid.pause()
 updateMarks();renderSoon()
}
function bindControls(){
 all('.control input').forEach(el=>{
 let k=el.id,[,l,h,d,u]=defs[k],reset=el.nextSibling.firstChild
 el.oninput=()=>{let x=+el.value;if(x===d)delete draft.v[k];else draft.v[k]=x*scale(k)
 el.style.setProperty('--fill',100*(x-l)/(h-l)+'%');reset.textContent=x+u;reset.classList.toggle('dirty',x!==d);editChange()}
 reset.onclick=()=>{el.value=d;el.oninput()}
 })
}
function panels(){
 let s=shot()
 $('props').innerHTML=group('镜头','camera',['zoom','cx','cy'])+(s.boat?group('小船与灯光','ship',['size','boatX','angle','lamp']):'')+
 group('光影与字幕','light',['light','sub'])+(s.fx?group('环境特效','render',[...(s.kind<5?['wind']:[]),'particles','spark']):'')+
 '<div class="section"><small>数值相对原始动画。点击右侧数值可恢复默认。要改已应用的参数，请到「修改记录」编辑。</small></div>'
 textures();historyList();bindControls()
}
function textures(){
 let s=shot(),k=draft.texture,id=draft.id
 $('texture').innerHTML='<div class="section"><div class="line"><b>'+P.tex[k]+'</b><span class="spacer"></span><a download href="/'+pid+'/'+k+'.png">下载原图</a></div><img alt="原始贴图" src="/'+pid+'/thumb/'+k+'.jpg">'+
 '<input id="texfile" type="file" accept=".png,.jpg,.jpeg,.webp" hidden><button id="choose" class="wide primary">'+ico('plus')+(id?'重新选图':'上传替换图')+'</button><details id="library"><summary>从工程素材中选择</summary><div id="tiles">'+Object.entries(P.tex).map(([key,name])=>'<button data-choose="'+key+'" title="'+name+'"><img src="/'+pid+'/thumb/'+key+'.jpg" alt="">'+name+'</button>').join('')+'</div></details><p>支持 PNG、JPG、WebP。透明区域保留原画。这里只改变当前选区，不改原始文件。</p></div>'+
 (id?'<div class="section"><div class="line"><b>替换图</b><span class="spacer"></span><button id="removeTex">移除</button></div><img alt="新贴图" src="/'+pid+'/thumb/'+id+'.jpg"><div class="line">适配方式<span class="spacer"></span><select aria-label="贴图适配" id="fit"><option value="cover">铺满裁切</option><option value="contain">完整显示</option><option value="stretch">拉伸对齐</option></select></div>'+controls(['texSize','texX','texY','opacity'])+'</div>':'')+
 '<div class="section"><b>替换提示</b><p>'+(s.boat?'这是场景底图。船和船夫由代码单独绘制，换背景会保留它们。':k==='calligraphy'?'片名使用黑底亮字，建议上传黑底方图。':'人物、背景等若已画在同一张图上，请下载原图并改好后上传，或用透明 PNG 覆盖局部。')+' 水线、灯光和粒子位置沿用原动画。</p></div>'
 $('choose').onclick=()=>$('texfile').click()
 $('texfile').onchange=e=>replaceImage(e.target.files[0])
 all('[data-choose]').forEach(btn=>btn.onclick=async()=>{let target=draft,res=await fetch('/'+pid+'/'+btn.dataset.choose+'.png');if(res.ok&&target===draft)await replaceImage(await res.blob())})
 async function replaceImage(f){
 if(!f)return
 let target=draft;$('choose').disabled=true
 try{let data=await call('texture',f,{'X-Project':pid});if(target!==draft)return
 draft.id=data.id;textures();bindControls();editChange()}finally{if($('choose'))$('choose').disabled=false}
 }
 if(id){$('fit').value=draft.fit;$('fit').onchange=()=>{draft.fit=$('fit').value;editChange()}
 $('removeTex').onclick=()=>{delete draft.id;for(let k of ['texX','texY','texSize','opacity'])delete draft.v[k];textures();bindControls();editChange()}}
}


