import { Muxer, ArrayBufferTarget } from "https://esm.sh/mp4-muxer@5.2.2";

const $ = (id) => document.getElementById(id);
const canvas = $("preview");
const ctx = canvas.getContext("2d", { alpha: false });
const codeEl = $("code");
const templates = window.CODE_VIDEO_TEMPLATES || {};
const names = {particles:"Partikel 2D",bars:"Grafik batang",typewriter:"Mesin tik",wave:"Gelombang",pulse:"Pulse",cube:"Kubus 3D",globe:"Globe 3D"};
let selected = "particles", props = {}, playing = true, startAt = performance.now(), raf = 0, lastT = 0;
let renderBusy = false;

function dimensions() {
  const h = Number($("resolution").value);
  const [rw,rh] = $("ratio").value.split(":").map(Number);
  const w = Math.round(h * rw / rh / 2) * 2;
  return {w,h};
}
function parsePropSchema(source) {
  const match = source.match(/\/\*\s*props\s*([\s\S]*?)\*\//);
  if (!match) return [];
  try { return JSON.parse(match[1].trim()); } catch { return []; }
}
function readProps() {
  const schema = parsePropSchema(codeEl.value);
  const next = {};
  for (const item of schema) next[item.key] = props[item.key] ?? item.value;
  props = next;
  $("props").innerHTML = "";
  for (const item of schema) {
    const label = document.createElement("label");
    label.textContent = item.label || item.key;
    const input = document.createElement("input");
    input.type = item.type === "range" ? "range" : item.type === "checkbox" ? "checkbox" : item.type === "color" ? "color" : "text";
    if (input.type === "checkbox") input.checked = Boolean(props[item.key]);
    else input.value = props[item.key] ?? "";
    if (item.min != null) input.min = item.min;
    if (item.max != null) input.max = item.max;
    if (item.step != null) input.step = item.step;
    input.addEventListener("input", () => {
      props[item.key] = input.type === "checkbox" ? input.checked : input.type === "range" ? Number(input.value) : input.value;
      draw(lastT);
    });
    label.append(input); $("props").append(label);
  }
}
function draw(t) {
  const {w,h} = dimensions();
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  const D = Math.max(1, Number($("duration").value) || 5);
  try {
    const fn = new Function("ctx","W","H","t","D","P", codeEl.value);
    fn(ctx, w, h, t, D, props);
    $("error").textContent = "";
  } catch (err) {
    $("error").textContent = err?.stack || String(err);
    ctx.fillStyle = "#180d14"; ctx.fillRect(0,0,w,h);
    ctx.fillStyle = "#ffb4ab"; ctx.font = "18px sans-serif"; ctx.fillText("Kode memiliki error — lihat pesan di bawah preview.",24,42);
  }
  $("preview-time").textContent = t.toFixed(2) + "s";
}
function animate(now) {
  if (playing) {
    const duration = Math.max(1, Number($("duration").value) || 5);
    lastT = ((now - startAt) / 1000) % duration;
    draw(lastT);
  }
  raf = requestAnimationFrame(animate);
}
function selectTemplate(key) {
  if (!templates[key]) return;
  selected = key; codeEl.value = templates[key]; props = {};
  readProps(); startAt = performance.now(); draw(0);
}
function saveProject() {
  localStorage.setItem("code-video-project-v1", JSON.stringify({code:codeEl.value,selected,props,duration:$("duration").value,fps:$("fps").value,ratio:$("ratio").value,resolution:$("resolution").value,quality:$("quality").value}));
  alert("Proyek tersimpan di browser ini.");
}
function loadProject() {
  try {
    const saved = JSON.parse(localStorage.getItem("code-video-project-v1") || "null");
    if (!saved) return false;
    codeEl.value = saved.code || ""; selected = saved.selected || selected; props = saved.props || {};
    for (const key of ["duration","fps","ratio","resolution","quality"]) if (saved[key]) $(key).value = saved[key];
    readProps(); return true;
  } catch { return false; }
}
function dbOpen() {
  return new Promise((resolve,reject) => {
    const req = indexedDB.open("code-video-browser",1);
    req.onupgradeneeded = () => req.result.createObjectStore("videos",{keyPath:"id",autoIncrement:true});
    req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error);
  });
}
async function saveVideo(blob, meta) {
  const db = await dbOpen();
  return new Promise((resolve,reject) => {
    const tx = db.transaction("videos","readwrite");
    tx.objectStore("videos").add({blob,name:meta.name,created:Date.now(),duration:meta.duration,width:meta.width,height:meta.height,size:blob.size}).onsuccess = e => resolve(e.target.result);
    tx.onerror = () => reject(tx.error);
  });
}
async function listVideos() {
  const db=await dbOpen();
  return new Promise((resolve,reject)=>{const r=db.transaction("videos").objectStore("videos").getAll();r.onsuccess=()=>resolve(r.result.sort((a,b)=>b.created-a.created));r.onerror=()=>reject(r.error);});
}
async function deleteVideo(id) {
  const db=await dbOpen(); return new Promise((resolve,reject)=>{const tx=db.transaction("videos","readwrite");tx.objectStore("videos").delete(Number(id));tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});
}
async function refreshGallery() {
  const root=$("gallery"); root.innerHTML="";
  try {
    const items=await listVideos();
    if (!items.length) {root.className="gallery-empty";root.textContent="Belum ada video. Hasil render akan tersimpan di browser ini.";return;}
    root.className="";
    for (const item of items) {
      const row=document.createElement("div");row.className="video-item";
      const video=document.createElement("video");video.controls=true;video.preload="none";video.src=URL.createObjectURL(item.blob);
      const info=document.createElement("div");const title=document.createElement("strong");title.textContent=item.name;const sub=document.createElement("small");sub.textContent=new Date(item.created).toLocaleString()+" · "+(item.size/1048576).toFixed(1)+" MB · "+item.width+"×"+item.height;info.append(title,sub);
      const actions=document.createElement("div");actions.className="video-actions";
      const download=document.createElement("button");download.className="button secondary";download.textContent="Download";download.onclick=()=>downloadBlob(item.blob,item.name);
      const remove=document.createElement("button");remove.className="button ghost";remove.textContent="Hapus";remove.onclick=async()=>{await deleteVideo(item.id);refreshGallery();};
      actions.append(download,remove);row.append(video,info,actions);root.append(row);
    }
  } catch(err) {root.className="gallery-empty";root.textContent="Penyimpanan browser tidak tersedia: "+err.message;}
}
function downloadBlob(blob,name) {const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);}
async function renderMp4() {
  if (renderBusy) return;
  if (!("VideoEncoder" in window) || !("VideoFrame" in window)) {alert("Browser ini belum mendukung WebCodecs. Gunakan Chrome atau Edge versi terbaru.");return;}
  renderBusy=true; $("render").disabled=true; $("progress-wrap").hidden=false; $("error").textContent="";
  const {w,h}=dimensions(), fps=Number($("fps").value), duration=Math.max(1,Number($("duration").value)||5), total=Math.ceil(fps*duration);
  const quality=Number($("quality").value), bitrate=Math.round(w*h*fps*quality*0.07);
  const target=new ArrayBufferTarget();
  let encoder;
  try {
    encoder=new VideoEncoder({output:(chunk,meta)=>muxer.addVideoChunk(chunk,meta),error:e=>{throw e;}});
    const muxer=new Muxer({target,video:{codec:"avc",width:w,height:h,frameRate:fps},fastStart:"in-memory"});
    encoder.configure({codec:"avc1.42001f",width:w,height:h,bitrate,framerate:fps,latencyMode:"quality",avc:{format:"avc"}});
    const exportCanvas=document.createElement("canvas");exportCanvas.width=w;exportCanvas.height=h;
    const exportCtx=exportCanvas.getContext("2d",{alpha:false});
    const fn=new Function("ctx","W","H","t","D","P",codeEl.value);
    const renderProps={...props};
    for(let i=0;i<total;i++){
      const t=i/fps;
      fn(exportCtx,w,h,t,duration,renderProps);
      const frame=new VideoFrame(exportCanvas,{timestamp:Math.round(i*1e6/fps),duration:Math.round(1e6/fps)});
      encoder.encode(frame,{keyFrame:i===0 || i%Math.max(1,fps*2)===0});frame.close();
      if(i%4===0){$("progress").style.width=((i+1)/total*100).toFixed(1)+"%";$("progress-label").textContent="Merender "+(i+1)+" / "+total+" frame";await new Promise(r=>setTimeout(r,0));}
      if(encoder.encodeQueueSize>12) await new Promise(r=>setTimeout(r,20));
    }
    await encoder.flush();encoder.close();muxer.finalize();
    const blob=new Blob([target.buffer],{type:"video/mp4"});
    if(blob.size<1000) throw new Error("File hasil terlalu kecil; encoding mungkin gagal.");
    const name="code-video-"+new Date().toISOString().replace(/[:.]/g,"-")+".mp4";
    await saveVideo(blob,{name,duration,width:w,height:h});
    downloadBlob(blob,name);$("progress").style.width="100%";$("progress-label").textContent="Selesai · "+(blob.size/1048576).toFixed(1)+" MB";
    await refreshGallery();
  } catch(err) {
    try{if(encoder&&encoder.state!=="closed")encoder.close();}catch{}
    $("error").textContent="Render gagal: "+(err?.message||String(err));
    $("progress-label").textContent="Render gagal";
  } finally {renderBusy=false;$("render").disabled=false;}
}

const select=$("template-select");
for(const [key,label] of Object.entries(names)){if(templates[key]){const o=document.createElement("option");o.value=key;o.textContent=label;select.append(o);}}
select.value=selected;
select.addEventListener("change",()=>selectTemplate(select.value));
codeEl.addEventListener("input",()=>{readProps();draw(lastT);});
$("duration").addEventListener("change",()=>draw(lastT));
for(const id of ["fps","ratio","resolution","quality"])$(id).addEventListener("change",()=>draw(lastT));
$("save-project").addEventListener("click",saveProject);
$("render").addEventListener("click",renderMp4);
$("refresh-gallery").addEventListener("click",refreshGallery);
$("reset-code").addEventListener("click",()=>selectTemplate(selected));
$("preview-toggle").addEventListener("click",()=>{playing=!playing;$("preview-toggle").textContent=playing?"Jeda preview":"Lanjutkan preview";if(playing)startAt=performance.now()-lastT*1000;});
if(!loadProject())selectTemplate(selected);else draw(0);
refreshGallery();requestAnimationFrame(animate);
