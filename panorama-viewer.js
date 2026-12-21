/* Local-file compatible viewer. Texture data is embedded by the documentation build. */
(()=>{
'use strict';
const canvas=document.getElementById('panoramaCanvas');if(!canvas)return;
const message=document.getElementById('panoramaMessage'),root=document.getElementById('panoramaViewer');
const gl=canvas.getContext('webgl',{alpha:false,antialias:true});
if(!gl){message.textContent='This browser cannot display the interactive panorama.';return;}
const vertex='attribute vec2 p;varying vec2 v;void main(){v=p;gl_Position=vec4(p,0.,1.);}';
const fragment=`precision highp float;varying vec2 v;uniform sampler2D tex;uniform float yaw;uniform float pitch;uniform float lens;uniform float aspect;
void main(){vec3 d=normalize(vec3(v.x*aspect*lens,v.y*lens,-1.));float cp=cos(pitch),sp=sin(pitch);d=vec3(d.x,cp*d.y-sp*d.z,sp*d.y+cp*d.z);float cy=cos(yaw),sy=sin(yaw);d=vec3(cy*d.x-sy*d.z,d.y,sy*d.x+cy*d.z);float u=fract(atan(d.x,-d.z)/6.28318530718+0.5);float t=0.5-asin(clamp(d.y,-1.,1.))/3.14159265359;gl_FragColor=texture2D(tex,vec2(u,t));}`;
function shader(kind,source){const s=gl.createShader(kind);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;}
let program;
try{program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,vertex));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fragment));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));}catch(error){message.textContent='The panorama renderer could not start.';return;}
gl.useProgram(program);const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),gl.STATIC_DRAW);const pos=gl.getAttribLocation(program,'p');gl.enableVertexAttribArray(pos);gl.vertexAttribPointer(pos,2,gl.FLOAT,false,0,0);
const uniforms={};for(const key of ['tex','yaw','pitch','lens','aspect'])uniforms[key]=gl.getUniformLocation(program,key);
let yaw=0,pitch=0,fov=70,ready=false,drag=null;
function draw(){if(!ready)return;const rect=canvas.getBoundingClientRect(),dpr=Math.min(window.devicePixelRatio||1,2);const w=Math.max(1,Math.round(rect.width*dpr)),h=Math.max(1,Math.round(rect.height*dpr));if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}gl.viewport(0,0,w,h);gl.uniform1f(uniforms.yaw,yaw);gl.uniform1f(uniforms.pitch,pitch);gl.uniform1f(uniforms.lens,Math.tan(fov*Math.PI/360));gl.uniform1f(uniforms.aspect,w/h);gl.drawArrays(gl.TRIANGLES,0,6);}
function clampPitch(){pitch=Math.max(-Math.PI/2+0.015,Math.min(Math.PI/2-0.015,pitch));yaw=((yaw+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI;}
const rotationButton = document.getElementById('panoramaRotation');
const radiansPerSecond = 2 * Math.PI / 90;
let autoRotate = false;
let inView = true;
let frame = 0;
let previousTime = null;
let resumeAfter = 0;

function animate(time) {
  frame = 0;
  if (previousTime !== null && time > resumeAfter) {
    const elapsed = Math.min(100, time - Math.max(previousTime, resumeAfter));
    yaw += radiansPerSecond * elapsed / 1000;
    clampPitch();
    draw();
  }
  previousTime = time;
  frame = requestAnimationFrame(animate);
}

function syncRotation() {
  rotationButton.textContent = autoRotate ? 'Pause rotation' : 'Start rotation';
  if (ready && autoRotate && inView && !document.hidden && !drag) {
    if (!frame) frame = requestAnimationFrame(animate);
  } else {
    cancelAnimationFrame(frame);
    frame = 0;
    previousTime = null;
  }
}

function holdView() {
  resumeAfter = performance.now() + 2000;
}

rotationButton.onclick = () => {
  autoRotate = !autoRotate;
  resumeAfter = 0;
  syncRotation();
};
document.addEventListener('visibilitychange', syncRotation);
if (window.IntersectionObserver) {
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    syncRotation();
  }).observe(canvas);
}
syncRotation();
canvas.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);canvas.focus();root.classList.add('dragging');syncRotation();});
canvas.addEventListener('pointermove',e=>{if(!drag)return;yaw-=(e.clientX-drag.x)*0.004;pitch+=(e.clientY-drag.y)*0.004;drag={x:e.clientX,y:e.clientY};clampPitch();draw();});
for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,()=>{if(!drag)return;drag=null;root.classList.remove('dragging');holdView();syncRotation();});
canvas.addEventListener('keydown',e=>{if(e.key==='ArrowLeft')yaw-=0.1;else if(e.key==='ArrowRight')yaw+=0.1;else if(e.key==='ArrowUp')pitch+=0.08;else if(e.key==='ArrowDown')pitch-=0.08;else return;e.preventDefault();holdView();clampPitch();draw();});
document.getElementById('panoramaReset').onclick=()=>{holdView();yaw=0;pitch=0;fov=70;draw();};
document.getElementById('panoramaFullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else if(root.requestFullscreen)await root.requestFullscreen();}catch{message.textContent='Full screen is unavailable in this browser.';}};
window.addEventListener('resize',draw);document.addEventListener('fullscreenchange',draw);if(window.ResizeObserver)new ResizeObserver(draw).observe(canvas);
const selector = document.getElementById('panoramaLighting');
const download = document.getElementById('panoramaDownload');
const images = window.bunkerLightingImages = new Map([['original', window.bunkerPanoramaTexture]]);
const loading = new Map();
const texture = gl.createTexture();
let selectionVersion = 0;
let displayed = 'original';

function getImageData(option) {
  const id = option.value;
  if (images.has(id)) return Promise.resolve(images.get(id));
  if (!loading.has(id)) {
    const pending = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = option.dataset.texture;
      script.onload = () => images.has(id) ? resolve(images.get(id)) : reject(new Error('Missing texture'));
      script.onerror = () => reject(new Error('Missing script'));
      document.head.appendChild(script);
    }).finally(() => loading.delete(id));
    loading.set(id, pending);
  }
  return loading.get(id);
}

function applyTexture(image) {
  const max = gl.getParameter(gl.MAX_TEXTURE_SIZE);
  let source = image;
  if (image.width > max || image.height > max) {
    const scaled = document.createElement('canvas');
    const scale = Math.min(max / image.width, max / image.height);
    scaled.width = Math.floor(image.width * scale);
    scaled.height = Math.floor(image.height * scale);
    scaled.getContext('2d').drawImage(image, 0, 0, scaled.width, scaled.height);
    source = scaled;
  }
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, source);
  gl.uniform1i(uniforms.tex, 0);
}

async function changeLighting() {
  const version = ++selectionVersion;
  const option = selector.selectedOptions[0];
  message.textContent = 'Loading ' + option.text.toLowerCase() + '…';
  try {
    const image = new Image();
    image.src = await getImageData(option);
    await image.decode();
    if (version !== selectionVersion) return;
    applyTexture(image);
    ready = true;
    syncRotation();
    displayed = option.value;
    root.dataset.ready = 'true';
    root.dataset.lighting = displayed;
    download.href = option.dataset.full;
    message.textContent = 'Drag to look around · Arrow keys also work';
    draw();
  } catch {
    if (version !== selectionVersion) return;
    selector.value = displayed;
    selector.dispatchEvent(new Event('lighting-restored'));
    message.textContent = 'The selected panorama could not load.';
  }
}
selector.addEventListener('change', changeLighting);
selector.value = 'original';
changeLighting();
})();
