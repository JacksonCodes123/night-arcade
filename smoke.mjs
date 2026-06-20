// Headless runtime smoke test for the self-contained canvas games.
// Executes a game's inline JS under a DOM/canvas/WebAudio shim, pumps ~150
// animation frames, fires both players' control keys, and reports any thrown
// error. Catches white-screen / undefined-reference / bad-init bugs that
// `node --check` cannot.  Usage: node smoke.mjs path/to/index.html
import fs from 'node:fs';
import vm from 'node:vm';

const file = process.argv[2];
if (!file) { console.error('usage: node smoke.mjs <index.html>'); process.exit(2); }
const html = fs.readFileSync(file, 'utf8');

// --- extract every <script> body (ignore <script src=...>) ---
const scripts = [];
const re = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
let m;
while ((m = re.exec(html)) !== null) {
  if (/\bsrc\s*=/.test(m[1])) continue;
  scripts.push(m[2]);
}
if (!scripts.length) { console.error('NO_INLINE_SCRIPT'); process.exit(2); }

// --- a permissive proxy that answers any method as a no-op and any prop sanely ---
const numProps = new Set(['width','height','offsetWidth','offsetHeight','clientWidth','clientHeight','innerWidth','innerHeight','devicePixelRatio','length','lineWidth','globalAlpha','x','y','top','left','right','bottom']);
function makeCtx() {
  const target = {
    canvas: null, fillStyle:'#000', strokeStyle:'#000', globalAlpha:1, lineWidth:1,
    font:'10px sans-serif', textAlign:'left', textBaseline:'alphabetic', lineCap:'butt',
    lineJoin:'miter', shadowBlur:0, shadowColor:'#000', globalCompositeOperation:'source-over',
    miterLimit:10, imageSmoothingEnabled:true,
  };
  const handler = {
    get(t, p) {
      if (p in t) return t[p];
      if (p === 'measureText') return () => ({ width: 10, actualBoundingBoxAscent:8, actualBoundingBoxDescent:2 });
      if (p === 'getImageData') return (x,y,w=1,h=1) => ({ data: new Uint8ClampedArray(Math.max(1,w*h)*4), width:w, height:h });
      if (p === 'createImageData') return (w=1,h=1) => ({ data: new Uint8ClampedArray(Math.max(1,w*h)*4), width:w, height:h });
      if (p === 'createLinearGradient' || p === 'createRadialGradient' || p === 'createConicGradient')
        return () => ({ addColorStop(){} });
      if (p === 'createPattern') return () => ({});
      if (p === 'getContextAttributes') return () => ({});
      if (p === 'setLineDash' || p === 'getLineDash') return () => [];
      // any other accessed prop: assume a method
      return () => {};
    },
    set(t, p, v) { t[p] = v; return true; },
  };
  return new Proxy(target, handler);
}

function makeElement(tag='div') {
  const listeners = {};
  const el = {
    tagName: String(tag).toUpperCase(), nodeType:1, style:{}, dataset:{},
    width: 800, height: 600, clientWidth: 800, clientHeight: 600,
    offsetWidth: 800, offsetHeight: 600, className:'', id:'', innerHTML:'', textContent:'',
    classList: { add(){}, remove(){}, toggle(){}, contains(){return false;} },
    children: [], childNodes: [],
    getContext: () => { const c = makeCtx(); return c; },
    getBoundingClientRect: () => ({ left:0, top:0, right:800, bottom:600, width:800, height:600, x:0, y:0 }),
    addEventListener: (type, fn) => { (listeners[type] ||= []).push(fn); },
    removeEventListener: (type, fn) => { if (listeners[type]) listeners[type] = listeners[type].filter(f=>f!==fn); },
    dispatch: (type, ev) => { (listeners[type]||[]).forEach(fn => fn(ev)); },
    _listeners: listeners,
    appendChild: (c) => { el.children.push(c); return c; },
    removeChild: (c) => c, insertBefore: (c)=>c, setAttribute(){}, getAttribute(){return null;},
    removeAttribute(){}, querySelector(){return null;}, querySelectorAll(){return [];},
    focus(){}, blur(){}, requestFullscreen(){return Promise.resolve();},
    toDataURL: () => 'data:,', getAttributeNS(){return null;}, cloneNode(){ return makeElement(tag); },
    play(){return Promise.resolve();}, pause(){}, load(){},
  };
  el.querySelector = (sel) => makeElement(/canvas/i.test(sel)?'canvas':(/img/i.test(sel)?'img':'div'));
  el.querySelectorAll = (sel) => [makeElement(/canvas/i.test(sel)?'canvas':'div')];
  el.closest = () => null;
  return el;
}

const docListeners = {};
const elementsById = {};
function getEl(id){ return (elementsById[id] ||= makeElement('canvas')); }

const documentObj = {
  readyState: 'complete',
  getElementById: getEl,
  querySelector: (sel) => { const idm = /^#(.+)/.exec(sel); return idm ? getEl(idm[1]) : makeElement('div'); },
  querySelectorAll: () => [],
  createElement: (tag) => makeElement(tag),
  createElementNS: (ns, tag) => makeElement(tag),
  createTextNode: (t) => ({ nodeType:3, textContent:t }),
  body: makeElement('body'),
  documentElement: makeElement('html'),
  head: makeElement('head'),
  addEventListener: (type, fn) => { (docListeners[type] ||= []).push(fn); },
  removeEventListener: (type, fn) => { if (docListeners[type]) docListeners[type] = docListeners[type].filter(f=>f!==fn); },
  dispatch: (type, ev) => { (docListeners[type]||[]).forEach(fn => fn(ev)); },
  fonts: { add(){}, ready: Promise.resolve(), load: ()=>Promise.resolve() },
  hidden: false, visibilityState: 'visible', cookie: '',
  exitFullscreen(){return Promise.resolve();}, fullscreenElement: null,
};
documentObj.body.parentNode = documentObj.documentElement;

// --- WebAudio shim ---
function makeAudioNode(extra={}) {
  return new Proxy({
    connect(){return this;}, disconnect(){}, start(){}, stop(){},
    gain:{ value:1, setValueAtTime(){}, linearRampToValueAtTime(){}, exponentialRampToValueAtTime(){}, setTargetAtTime(){}, cancelScheduledValues(){} },
    frequency:{ value:440, setValueAtTime(){}, linearRampToValueAtTime(){}, exponentialRampToValueAtTime(){}, setTargetAtTime(){} },
    detune:{ value:0, setValueAtTime(){} },
    Q:{ value:1, setValueAtTime(){} },
    pan:{ value:0, setValueAtTime(){} },
    type:'sine', buffer:null, loop:false, playbackRate:{value:1,setValueAtTime(){}},
    onended:null, ...extra,
  }, { get(t,p){ return p in t ? t[p] : ()=>{}; }, set(t,p,v){t[p]=v;return true;} });
}
class AudioCtxShim {
  constructor(){ this.currentTime=0; this.sampleRate=44100; this.state='running';
    this.destination = makeAudioNode(); }
  createOscillator(){ return makeAudioNode(); }
  createGain(){ return makeAudioNode(); }
  createBiquadFilter(){ return makeAudioNode(); }
  createStereoPanner(){ return makeAudioNode(); }
  createDelay(){ return makeAudioNode(); }
  createConvolver(){ return makeAudioNode(); }
  createDynamicsCompressor(){ return makeAudioNode(); }
  createWaveShaper(){ return makeAudioNode(); }
  createBufferSource(){ return makeAudioNode(); }
  createBuffer(ch=1,len=1,rate=44100){ return { getChannelData:()=>new Float32Array(Math.max(1,len)), length:len, numberOfChannels:ch, sampleRate:rate }; }
  createAnalyser(){ return makeAudioNode({ frequencyBinCount:128, getByteFrequencyData(){}, getByteTimeDomainData(){} }); }
  createPeriodicWave(){ return {}; }
  decodeAudioData(){ return Promise.resolve(this.createBuffer()); }
  resume(){ this.state='running'; return Promise.resolve(); }
  suspend(){ return Promise.resolve(); }
  close(){ return Promise.resolve(); }
}

// --- rAF pump ---
let rafQueue = [];
let rafId = 0;
let now = 0;
let timerQueue = [];
let timerId = 0;
let timerBudget = 2000; // global cap so recursive setTimeout loops can't spin forever
function drainTimers(){
  let n = 0;
  while (timerQueue.length && n < 200 && timerBudget > 0){
    const fn = timerQueue.shift(); timerBudget--; n++;
    try{ fn(); }catch(e){ onErr(e); }
  }
}
function requestAnimationFrame(cb){ const id = ++rafId; rafQueue.push({id, cb}); return id; }
function cancelAnimationFrame(id){ rafQueue = rafQueue.filter(r => r.id !== id); }

const errors = [];
function onErr(e){ errors.push(e && e.stack ? e.stack : String(e)); }

const win = {};
const sandbox = {
  window: win, document: documentObj, self: win, globalThis: win,
  navigator: { userAgent:'node-smoke', platform:'MacIntel', maxTouchPoints:0, language:'en-US', vibrate(){}, getGamepads:()=>[] },
  location: { href:'file://'+file, protocol:'file:', search:'', hash:'', reload(){} },
  console, requestAnimationFrame, cancelAnimationFrame,
  setTimeout: (fn)=>{ if(typeof fn==='function') timerQueue.push(fn); return ++timerId; },
  clearTimeout(){}, setInterval(){ return 0; }, clearInterval(){},
  queueMicrotask: (fn)=>{ if(typeof fn==='function') timerQueue.push(fn); },
  performance: { now: () => now },
  AudioContext: AudioCtxShim, webkitAudioContext: AudioCtxShim,
  Image: class { constructor(){ this.width=1; this.height=1; setTimeout(()=>{ this.onload && this.onload(); },0);} set src(v){} get src(){return '';} addEventListener(t,f){ if(t==='load') setTimeout(()=>f(),0);} },
  Audio: class { constructor(){} play(){return Promise.resolve();} pause(){} addEventListener(){} load(){} },
  localStorage: (()=>{ const s={}; return { getItem:k=>k in s?s[k]:null, setItem:(k,v)=>{s[k]=String(v);}, removeItem:k=>{delete s[k];}, clear:()=>{for(const k in s)delete s[k];}, key:i=>Object.keys(s)[i]??null, get length(){return Object.keys(s).length;} }; })(),
  sessionStorage: (()=>{ const s={}; return { getItem:k=>k in s?s[k]:null, setItem:(k,v)=>{s[k]=String(v);}, removeItem:k=>{delete s[k];}, clear:()=>{} }; })(),
  matchMedia: () => ({ matches:false, addListener(){}, removeListener(){}, addEventListener(){}, removeEventListener(){} }),
  getComputedStyle: () => ({ getPropertyValue:()=>'' }),
  devicePixelRatio: 1, innerWidth: 1280, innerHeight: 800,
  addEventListener: (type, fn) => { (win._l ||= {}); (win._l[type] ||= []).push(fn); },
  removeEventListener: (type, fn) => { if(win._l&&win._l[type]) win._l[type]=win._l[type].filter(f=>f!==fn); },
  dispatchWin: (type, ev) => { (win._l&&win._l[type]||[]).forEach(fn=>fn(ev)); },
  alert(){}, confirm(){return true;}, prompt(){return '';},
  fetch: () => Promise.resolve({ ok:true, json:()=>Promise.resolve({}), text:()=>Promise.resolve('') }),
  CanvasGradient: class {}, Path2D: class { constructor(){} addPath(){} moveTo(){} lineTo(){} arc(){} rect(){} closePath(){} },
  DOMMatrix: class { constructor(){} },
};
// reflect common globals onto window too
Object.assign(win, sandbox);
win.window = win;

const ctx = vm.createContext(sandbox);

try {
  for (const code of scripts) {
    vm.runInContext(code, ctx, { filename: file, timeout: 8000 });
  }
} catch (e) { onErr(e); }

// fire lifecycle + input, pump frames
function pump(frames, dt=16){
  for (let i=0;i<frames;i++){
    now += dt;
    const q = rafQueue; rafQueue = [];
    for (const r of q){ try{ r.cb(now); }catch(e){ onErr(e); } }
    drainTimers();
  }
}
function fireKey(type, key, code){
  const ev = { type, key, code, keyCode: key.length===1?key.toUpperCase().charCodeAt(0):0, location:0,
    preventDefault(){}, stopPropagation(){}, repeat:false, shiftKey:false, ctrlKey:false, altKey:false, metaKey:false };
  try{ documentObj.dispatch(type, ev); }catch(e){onErr(e);}
  try{ sandbox.dispatchWin(type, ev); }catch(e){onErr(e);}
  const c = elementsById['game'] || elementsById['canvas'];
}

try {
  documentObj.dispatch('DOMContentLoaded', {});
  sandbox.dispatchWin('load', {});
  sandbox.dispatchWin('DOMContentLoaded', {});
} catch(e){ onErr(e); }

pump(20);
// start the game (Enter / Space), then drive both players
['Enter',' ','x'].forEach(k => { fireKey('keydown', k, k==='Enter'?'Enter':(k===' '?'Space':'KeyX')); });
pump(40);
// player control keys (both schemes)
const keys = ['a','d','w','s','f','g','h','e','j','k','l','/','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Shift','r','m','p'];
for (const k of keys) fireKey('keydown', k, 'Key'+k.toUpperCase());
pump(60);
for (const k of keys) fireKey('keyup', k, 'Key'+k.toUpperCase());
pump(40);
// restart
fireKey('keydown','r','KeyR'); fireKey('keydown','Enter','Enter');
pump(30);

if (errors.length){
  console.log('FAIL '+file);
  console.log(errors.slice(0,3).join('\n---\n').split('\n').slice(0,18).join('\n'));
  process.exit(1);
} else {
  console.log('PASS '+file+'  (pumped ~190 frames, no runtime errors)');
  process.exit(0);
}
