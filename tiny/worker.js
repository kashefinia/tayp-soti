// TinyASR (Telegram, Apache-2.0, github.com/dkaraush/tinyasr) recognition worker, single thread.
// Adapted from tinyasr's web demo. Messages:
//  {type:"init", wasm, vad, para, model}  -> {type:"ready"}
//  {type:"start", lang}                    (new streaming session)
//  {type:"audio", x: Float32Array 16 kHz}  -> {type:"events", ev:[...]}
//  {type:"stop"}                           -> {type:"events", ev} then {type:"stopped"}
let x = null, MEM = null, M = 0, S = 0;
const BEAM = 1;
const mem = () => new Uint8Array(MEM.buffer);
function str(p) { if (!p) return null; const m = mem(); let e = p; while (m[e]) e++; return new TextDecoder().decode(m.slice(p, e)); }
function put(b) { const p = x.tinyasr_alloc(b.length); mem().set(b, p); return [p, b.length]; }
function cstr(s) { return put(new TextEncoder().encode(s + "\0")); }
function free(a) { x.tinyasr_dealloc(a[0], a[1]); }
function withPcm(a, f) {
  const p = x.tinyasr_alloc(a.length * 4);
  new Float32Array(MEM.buffer, p, a.length).set(a);
  try { return f(p); } finally { x.tinyasr_dealloc(p, a.length * 4); }
}
function json(p) { const s = str(p); if (!s) return []; try { return JSON.parse(s); } catch (e) { return []; } }
function stop() {
  if (!S) return;
  postMessage({ type: "events", ev: json(x.tinyasr_session_finish(S)) });
  x.tinyasr_session_free(S); S = 0;
}
onmessage = ev => {
  const m = ev.data;
  try {
    if (m.type === "init") {
      const now = () => performance.now() / 1000;
      x = new WebAssembly.Instance(new WebAssembly.Module(m.wasm), { env: { now } }).exports;
      MEM = x.memory;
      const a = put(new Uint8Array(m.model)), v = put(new Uint8Array(m.vad)), err = x.tinyasr_alloc(256);
      mem()[err] = 0;
      M = x.tinyasr_load(a[0], a[1], v[0], v[1], err, 256);
      free(a); free(v);
      const e = str(err); x.tinyasr_dealloc(err, 256);
      if (!M) throw new Error(e || "could not load model");
      if (m.para) {
        const pb = put(new Uint8Array(m.para)), pe = x.tinyasr_alloc(256);
        x.tinyasr_set_para(M, pb[0], pb[1], pe, 256);
        free(pb); x.tinyasr_dealloc(pe, 256);
      }
      postMessage({ type: "ready" });
    } else if (m.type === "start") {
      stop();
      const l = cstr(m.lang || "fa"), err = x.tinyasr_alloc(512);
      mem()[err] = 0;
      S = x.tinyasr_session_new(M, l[0], x.tinyasr_clock(), BEAM, 0, err, 512);
      const e = str(err); free(l); x.tinyasr_dealloc(err, 512);
      if (!S) throw new Error(e || "could not start recognition");
    } else if (m.type === "audio") {
      if (S) postMessage({ type: "events", ev: json(withPcm(m.x, p => x.tinyasr_session_push(S, p, m.x.length))) });
    } else if (m.type === "stop") {
      stop(); postMessage({ type: "stopped" });
    }
  } catch (err) { postMessage({ type: "error", text: String(err && err.message || err) }); }
};
