'use strict';

(()=>{
 const dialog=$('redact'), video=document.createElement('video'), canvas=$('redCanvas');
 const ctx=canvas.getContext('2d'), slider=$('redSeek'), state=$('redState');
 let selected=[],boxes=[],encoding=false,frameCallback=null,loading=false;
 video.muted=true;video.playsInline=true;
 const selectedHits=()=>hits.filter(h=>flag(h)==='需处理');
 const limit=(n)=>Math.max(0,Math.min(n,1));

 window.redactionSync=()=>{
  const count=selectedHits().length;
  $('redOpen').textContent=count?'打码导出 · '+count:'打码导出';
  $('redOpen').disabled=!count||!done()||!!timer;
  $('redOpen').title=!count?'先标记需处理的片段':!done()?'完成扫描后可导出打码视频':'预览所有标记为需处理的片段';
 };
 window.redactionSync();

 // Rectangles use normalized left/top/right/bottom edges on the displayed frame.
 // Combine only near-identical overlapping tracks, retaining their entire union.
 function buildMasks(){
  const pad=+$('redPad').value;
  boxes=[];$('redList').replaceChildren();
  for(const h of selected){
   let tracks=[];
   for(const p of h.points){
    const a=Math.max(0,p.t-pad), b=Math.min(reader.duration,p.t+pad);
    tracks=tracks.filter(rect=>rect[1]>=a);
    for(const [,x,y,w,height] of p.rows){
     const dx=Math.max(.006,5/canvas.width),dy=Math.max(.009,5/canvas.height);
     const edges=[limit(x-dx),limit(y-dy),limit(x+w+dx),limit(y+height+dy)];
     const match=tracks.find(rect=>edges.every((v,i)=>Math.abs(rect[i+2]-v)<.012));
     if(match){
      match[1]=b;
      edges.forEach((v,i)=>{match[i+2]=(i<2?Math.min:Math.max)(v,match[i+2])});
     }else{
      const rect=[a,b,...edges];tracks.push(rect);boxes.push(rect);
     }
    }
   }
   const button=element('button',h.value);
   button.append(element('small',time(Math.max(0,h.start-pad))+' – '+time(Math.min(reader.duration,h.end+pad))));
   button.onclick=()=>locate(h.start);
   $('redList').append(button);
  }
  $('redSave').disabled=loading||!boxes.length||boxes.length>1500;
  state.textContent=boxes.length>1500?'遮挡框超过 1500 个，请分段处理。':'将生成独立的 MP4 文件';
  draw(video.currentTime);
 }
 function draw(t){
  if(!dialog.open||video.readyState<2||video.seeking)return;
  if(t>=video.duration)t=Math.max(0,video.duration-.000001);
  const W=canvas.width,H=canvas.height;
  ctx.drawImage(video,0,0,W,H);
  ctx.fillStyle='black';
  for(const [a,b,x,y,r,d] of boxes){
   if(t<a||t>=b)continue;
   const u=Math.floor(x*W),v=Math.floor(y*H);
   ctx.fillRect(u,v,Math.ceil(r*W)-u,Math.ceil(d*H)-v);
  }
  slider.value=t;
  $('redTime').textContent=time(t)+' / '+time(video.duration);
  const pad=+$('redPad').value;
  selected.forEach((h,i)=>{
   const btn=$('redList').children[i],current=String(t>=h.start-pad&&t<h.end+pad);
   if(btn&&btn.getAttribute('aria-pressed')!==current)btn.setAttribute('aria-pressed',current);
  });
 }
 function tick(_,meta){
  draw(meta?.mediaTime??video.currentTime);
  if(!video.paused&&dialog.open)
   frameCallback=video.requestVideoFrameCallback?video.requestVideoFrameCallback(tick):requestAnimationFrame(tick);
 }
 function stopLoop(){
  if(frameCallback===null)return;
  if(video.cancelVideoFrameCallback)video.cancelVideoFrameCallback(frameCallback);
  else cancelAnimationFrame(frameCallback);
  frameCallback=null;
 }
 function locate(t){
  video.pause();video.currentTime=t;
  if(!video.seeking)draw(t);
 }
 video.onseeked=()=>draw(video.currentTime);
 video.onplay=()=>{stopLoop();$('redPlay').textContent='暂停';tick()};
 video.onpause=()=>{stopLoop();$('redPlay').textContent='播放';draw(video.currentTime)};
 $('redPlay').onclick=()=>{if(video.paused)video.play().catch(()=>{});else video.pause()};
 slider.oninput=()=>locate(+slider.value);
 $('redPad').onchange=buildMasks;
 $('redAudio').onchange=()=>{
  $('redInfo').textContent=$('redAudio').checked?'不会检查或遮盖语音内容。':'导出的 MP4 将没有声音。';
 };
 $('redOpen').onclick=async()=>{
  if(timer)update();
  if(dialog.open||loading||!done())return;
  selected=selectedHits();
  if(!selected.length)return;
  player.pause();
  const pending=hits.filter(h=>flag(h)==='待复核').length;
  $('redCount').textContent='需处理 · '+selected.length+' 段';
  $('redWarning').textContent=(pending?'还有 '+pending+' 段待复核，不会打码。':'')+'仅遮挡“需处理”的文字行。抽帧间移动、闪现或漏识别的文字可能未被遮住。';
  $('redPad').replaceChildren();
  for(const p of [interval/2,interval,interval*2]){
   const o=element('option',p+' 秒');o.value=p;o.selected=p===interval;$('redPad').append(o);
  }
  $('redAudio').onchange();
  $('redProgress').hidden=true;
  slider.max=reader.duration;slider.value=0;
  canvas.width=reader.videoWidth;canvas.height=reader.videoHeight;
  loading=true;buildMasks();state.textContent='正在准备预览…';
  $('redPlay').disabled=slider.disabled=true;
  dialog.showModal();
  try{
   await eventOnce(video,'loadeddata',()=>video.src=src);
   if(!dialog.open)return;
   loading=false;buildMasks();
   $('redPlay').disabled=slider.disabled=false;
   locate(selected[0].start);
  }catch(e){if(dialog.open)state.textContent='预览加载失败，请返回复核后重试。'}
  finally{loading=false}
 };
 $('redClose').onclick=()=>dialog.close();
 dialog.oncancel=e=>{if(encoding)e.preventDefault()};
 dialog.onclose=()=>{
  video.pause();stopLoop();video.removeAttribute('src');video.load();
  canvas.width=canvas.height=0;selected=[];boxes=[];$('redList').replaceChildren();
 };
 function lockSettings(on){
  encoding=on;
  for(const id of ['redClose','redSave','redPad','redAudio'])$(id).disabled=on;
  $('redProgress').hidden=!on;
 }
 // The POST contains a short numeric plan followed by the original file. No names or keywords.
 async function runExport(){
  const plan=new TextEncoder().encode(JSON.stringify({boxes,audio:$('redAudio').checked}));
  const data=new Blob([plan,sourceFile],{type:'application/octet-stream'});
  const res=await fetch('/redact',{method:'POST',headers:{'X-Plan-Bytes':String(plan.length)},body:data});
  if(res.status===409)throw Error('另一个导出正在运行，请稍后再试。');
  if(res.status===413)throw Error('视频过大，本机导出支持小于 8 GB 的文件。');
  if(!res.ok)throw Error('导出服务不可用，请重新启动映检。');
  const stream=res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer='';
  while(true){
   const part=await stream.read();
   if(part.done)throw Error('导出中断，请检查磁盘空间后重试。');
   buffer+=part.value;
   const lines=buffer.split('\n');buffer=lines.pop();
   for(const line of lines){
    const event=JSON.parse(line);
    if(event.error)throw Error(event.error);
    if(event.download){
     const link=element('a','');
     link.href=event.download;link.download='映检-已打码.mp4';
     document.body.append(link);link.click();link.remove();
     state.textContent='编码完成，已请求下载。请检查浏览器下载列表。';
     return;
    }
    const percent=Math.min(99,Math.floor(event.seconds/reader.duration*100));
    $('redProgress').value=percent;
    state.textContent='正在本机编码 · '+percent+'%';
   }
  }
 }
 $('redSave').onclick=async()=>{
  if(!sourceFile||!done()||!boxes.length||encoding||loading)return;
  video.pause();lockSettings(true);$('redProgress').value=0;state.textContent='正在本机准备视频…';
  try{await runExport()}
  catch(e){state.textContent=e instanceof TypeError?'本机连接中断，请确认映检正在运行。':e.message}
  finally{lockSettings(false)}
 };
})();

