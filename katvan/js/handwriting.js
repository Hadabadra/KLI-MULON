/* כתבן — Hebrew handwriting ("משקפת", Mishkefet-v1 by Itai Inbar).
 *
 * Our own glue, written for כתבן from the published description of the model
 * (github.com/itayinbarr/heb-ocr, code MIT): a character CTC line recognizer
 * that takes one text line, 64 px high, ink bright on a dark ground, and gives
 * log-probabilities over 198 characters per 4 px of width. Weights:
 * huggingface.co/itayinbar/Mishkefet-v1, CC BY-NC-SA 4.0.
 *
 * The model file is the one the "צופה PDF+OCR" viewer offers for download
 * (an "MKF1" container: header JSON + wasm + model + lm + words). We use its
 * `wasm` (the stock onnxruntime-web 1.24.3 binary, checked by size) and
 * `model` (the int8 ONNX graph); our ONNX Runtime JS is vendor/ort (MIT).
 * Pages are split into lines with a simple ink projection, each line is read
 * on its own at three widths (the surest reading wins), greedy CTC decoding. Runs on the page's thread, one line at a
 * time, yielding between lines so the window stays responsive.
 */
(function () {
  'use strict';

  var LINE_H = 64, MAX_W = 2560, MIN_W = 16, STRIDE = 4;
  // The model's vocabulary (charset.json of Mishkefet-v1). Index 0 is the CTC blank.
  var CHARS = [''].concat(
    'אבגדהוזחטיכךלמםנןסעפףצץקרשת0123456789'.split(''),
    ' \'"-.,:;!?()[]{}/\\|*+=%&#@_<>~^$'.split(''),
    'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ'.split(''),
    '˙،ءآأؤإئابةتثجحخدذرزسشصضطظعغـفقكلمنهوىي§½ÅÆØäåæéöøü°Éàâçèêîôùûœ¬ºę·¼¾ß•¶ïÿ¤€'.split('')
  );
  var WASM_SIZE = 12361745; // onnxruntime-web 1.24.3 ort-wasm-simd-threaded.wasm

  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      if (document.querySelector('script[data-kv-src="' + src + '"]')) { resolve(); return; }
      var s = document.createElement('script');
      s.src = src; s.dataset.kvSrc = src;
      s.onload = function () { resolve(); };
      s.onerror = function () { s.remove(); reject(new Error(src)); };
      document.head.appendChild(s);
    });
  }
  function b64ToBytes(b) {
    var s = atob(b), out = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
    return out;
  }

  // ------------------------------------------------------------------ the model file
  function parse(buf) {
    var u8 = new Uint8Array(buf);
    if (u8.length < 16 || String.fromCharCode(u8[0], u8[1], u8[2], u8[3]) !== 'MKF1') throw new Error('bad_model');
    var hl = new DataView(u8.buffer, u8.byteOffset, u8.byteLength).getUint32(4, true);
    if (hl <= 0 || 8 + hl > u8.length) throw new Error('bad_model');
    var hdr = JSON.parse(new TextDecoder().decode(u8.subarray(8, 8 + hl)));
    var base = 8 + hl, parts = {};
    (hdr.parts || []).forEach(function (p) {
      var off = base + p[1], len = p[2];
      if (off + len > u8.length) throw new Error('bad_model');
      parts[p[0]] = u8.subarray(off, off + len);
    });
    if (!parts.model || !parts.wasm) throw new Error('bad_model');
    if (parts.wasm.length !== WASM_SIZE) throw new Error('bad_runtime');
    return { name: hdr.name || '', model: parts.model, wasm: parts.wasm };
  }

  var session = null, starting = null, glueUrl = '';
  async function start(getBytes, onStage) {
    if (session) return session;
    if (starting) return starting;
    starting = (async function () {
      if (onStage) onStage('load');
      var buf = await getBytes();
      if (!buf) throw new Error('no_model');
      var a = parse(buf);
      await loadScript('vendor/ort/ort.wasm.min.js');
      await loadScript('vendor/ort/ort-glue.js');
      var ort = window.ort;
      if (!glueUrl) glueUrl = URL.createObjectURL(new Blob([b64ToBytes(window.KATVAN_ORT_GLUE)], { type: 'text/javascript' }));
      ort.env.wasm.numThreads = 1; // no cross-origin isolation in a plugin page
      ort.env.wasm.proxy = false;
      ort.env.wasm.wasmBinary = a.wasm.slice().buffer;
      ort.env.wasm.wasmPaths = { mjs: glueUrl };
      if (onStage) onStage('init');
      var s = await ort.InferenceSession.create(a.model.slice(), { executionProviders: ['wasm'], graphOptimizationLevel: 'all' });
      session = { ort: ort, s: s };
      return session;
    })();
    try { return await starting; } catch (e) { session = null; throw e; } finally { starting = null; }
  }
  function stop() {
    if (session) { try { session.s.release(); } catch (e) { /* gone */ } }
    session = null;
  }

  // ------------------------------------------------------------------ image helpers
  function grayOf(canvas, x, y, w, h) {
    var d = canvas.getContext('2d', { willReadFrequently: true }).getImageData(x, y, w, h).data;
    var g = new Float32Array(w * h);
    for (var i = 0, j = 0; i < g.length; i++, j += 4) {
      var a = d[j + 3] / 255; // transparent = white paper
      g[i] = (0.299 * d[j] + 0.587 * d[j + 1] + 0.114 * d[j + 2]) * a + 255 * (1 - a);
    }
    return g;
  }
  // Three box blurs ≈ a Gaussian blur of the given sigma.
  function blur(src, w, h, sigma) {
    var r = Math.max(1, Math.round(Math.sqrt(12 * sigma * sigma / 3 + 1) / 2));
    var a = Float32Array.from(src), b = new Float32Array(src.length);
    for (var pass = 0; pass < 3; pass++) {
      boxH(a, b, w, h, r); boxV(b, a, w, h, r);
    }
    return a;
  }
  function boxH(s, d, w, h, r) {
    for (var y = 0; y < h; y++) {
      var o = y * w, acc = 0, n = 0;
      for (var x = -r; x < w + r; x++) {
        if (x + r < w) { acc += s[o + Math.min(w - 1, x + r)]; n++; }
        if (x - r - 1 >= 0) { acc -= s[o + x - r - 1]; n--; }
        if (x >= 0 && x < w) d[o + x] = acc / n;
      }
    }
  }
  function boxV(s, d, w, h, r) {
    for (var x = 0; x < w; x++) {
      var acc = 0, n = 0;
      for (var y = -r; y < h + r; y++) {
        if (y + r < h) { acc += s[(y + r) * w + x]; n++; }
        if (y - r - 1 >= 0) { acc -= s[(y - r - 1) * w + x]; n--; }
        if (y >= 0 && y < h) d[y * w + x] = acc / n;
      }
    }
  }
  function percentiles(v, lo, hi) {
    var step = Math.max(1, Math.floor(v.length / 60000)), s = [];
    for (var i = 0; i < v.length; i += step) s.push(v[i]);
    s.sort(function (a, b) { return a - b; });
    return [s[Math.floor((s.length - 1) * lo)], s[Math.floor((s.length - 1) * hi)]];
  }
  // One line crop → the model's input: lighting flattened, stretched to the full
  // range, 64 px high, inverted (ink near 1, paper near 0).
  function prepare(canvas, box, scale) {
    var w = Math.max(1, Math.round(box.w)), h = Math.max(1, Math.round(box.h));
    var g = grayOf(canvas, Math.round(box.x), Math.round(box.y), w, h);
    var bl = blur(g, w, h, Math.max(h / 8, 3));
    var flat = new Float32Array(g.length);
    for (var i = 0; i < g.length; i++) flat[i] = g[i] / Math.max(bl[i], 1e-3);
    var p = percentiles(flat, 0.02, 0.98);
    var span = p[1] - p[0];
    var tmp = document.createElement('canvas');
    tmp.width = w; tmp.height = h;
    var tx = tmp.getContext('2d');
    var img = tx.createImageData(w, h);
    for (var k = 0, j = 0; k < flat.length; k++, j += 4) {
      var v = span < 1e-6 ? 255 : Math.max(0, Math.min(255, (flat[k] - p[0]) / span * 255));
      img.data[j] = img.data[j + 1] = img.data[j + 2] = v; img.data[j + 3] = 255;
    }
    tx.putImageData(img, 0, 0);
    var nw = Math.max(MIN_W, Math.min(MAX_W, Math.round(w * LINE_H / h * (scale || 1))));
    var out = document.createElement('canvas');
    out.width = nw; out.height = LINE_H;
    var ox = out.getContext('2d', { willReadFrequently: true });
    ox.imageSmoothingEnabled = true; ox.imageSmoothingQuality = 'high';
    ox.drawImage(tmp, 0, 0, nw, LINE_H);
    var d = ox.getImageData(0, 0, nw, LINE_H).data;
    var data = new Float32Array(nw * LINE_H);
    for (var q = 0, m = 0; q < data.length; q++, m += 4) data[q] = 1 - d[m] / 255;
    tmp.width = 0; out.width = 0;
    return { data: data, width: nw };
  }

  // ------------------------------------------------------------------ lines on a page
  function otsu(g) {
    var hist = new Float64Array(256);
    for (var i = 0; i < g.length; i++) hist[Math.max(0, Math.min(255, g[i] | 0))]++;
    var total = g.length, sum = 0;
    for (var t = 0; t < 256; t++) sum += t * hist[t];
    var sumB = 0, wB = 0, best = 0, thr = 128;
    for (var k = 0; k < 256; k++) {
      wB += hist[k]; if (!wB) continue;
      var wF = total - wB; if (!wF) break;
      sumB += k * hist[k];
      var mB = sumB / wB, mF = (sum - sumB) / wF, between = wB * wF * (mB - mF) * (mB - mF);
      if (between > best) { best = between; thr = k; }
    }
    return thr;
  }
  // Text lines of a page (or a marked region): bands of rows with ink, split
  // where the ink profile drops near zero; each band trimmed to its ink columns.
  function findLines(canvas) {
    var W = canvas.width, H = canvas.height;
    var g = grayOf(canvas, 0, 0, W, H);
    var thr = Math.min(otsu(g), 200);
    var row = new Float32Array(H), ink = new Uint8Array(W * H);
    for (var y = 0; y < H; y++) {
      var c = 0;
      for (var x = 0; x < W; x++) { if (g[y * W + x] < thr) { ink[y * W + x] = 1; c++; } }
      row[y] = c;
    }
    var maxRow = 0;
    for (var r = 0; r < H; r++) maxRow = Math.max(maxRow, row[r]);
    if (!maxRow) return [];
    // smooth the profile over a few rows
    var sm = new Float32Array(H), k = Math.max(1, Math.round(H / 300));
    for (var i = 0; i < H; i++) {
      var a = 0, n = 0;
      for (var j = Math.max(0, i - k); j <= Math.min(H - 1, i + k); j++) { a += row[j]; n++; }
      sm[i] = a / n;
    }
    var cut = Math.max(1, maxRow * 0.04);
    var bands = [], s = -1;
    for (var yy = 0; yy <= H; yy++) {
      var on = yy < H && sm[yy] > cut;
      if (on && s < 0) s = yy;
      if (!on && s >= 0) { bands.push([s, yy]); s = -1; }
    }
    if (!bands.length) return [];
    var heights = bands.map(function (b) { return b[1] - b[0]; }).sort(function (a, b) { return a - b; });
    var med = heights[Math.floor(heights.length / 2)];
    // drop specks; join a band that is much thinner than a line to its neighbour (dots, nikud)
    var merged = [];
    bands.forEach(function (b) {
      var last = merged[merged.length - 1];
      if (last && (b[1] - b[0] < med * 0.35 || last[1] - last[0] < med * 0.35) && b[0] - last[1] < med * 0.6) last[1] = b[1];
      else merged.push(b.slice());
    });
    var out = [];
    merged.forEach(function (b) {
      var h = b[1] - b[0];
      if (h < Math.max(4, med * 0.25)) return;
      var x0 = W, x1 = -1;
      for (var y = b[0]; y < b[1]; y++) for (var x = 0; x < W; x++) if (ink[y * W + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; }
      if (x1 < x0) return;
      var pad = Math.round(h * 0.5);
      var y0 = Math.max(0, b[0] - pad), y1 = Math.min(H, b[1] + pad);
      var px = Math.round(h * 0.3);
      out.push({ x: Math.max(0, x0 - px), y: y0, w: Math.min(W, x1 + 1 + px) - Math.max(0, x0 - px), h: y1 - y0 });
    });
    return out;
  }

  // ------------------------------------------------------------------ reading
  function decode(lp, T, C) {
    var text = '', prev = -1, sum = 0, n = 0;
    for (var t = 0; t < T; t++) {
      var o = t * C, best = 0, bv = lp[o];
      for (var c = 1; c < C; c++) if (lp[o + c] > bv) { bv = lp[o + c]; best = c; }
      if (best !== 0 && best !== prev) { text += CHARS[best] || ''; sum += Math.exp(bv); n++; }
      prev = best;
    }
    return { text: text.replace(/\s+/g, ' ').trim(), conf: n ? sum / n : 0 };
  }
  // Hands differ in how tightly they pack letters, and the model's reading changes
  // with that spacing: read the line at a few widths and keep the surest reading
  // (the "multi-scale" reading the model's author describes).
  var SCALES = [1, 0.82, 1.22];
  async function readLine(S, canvas, box) {
    var best = null;
    for (var i = 0; i < SCALES.length; i++) {
      var r = await readOnce(S, canvas, box, SCALES[i]);
      if (r.text && (!best || r.conf > best.conf)) best = r;
    }
    return best || { text: '', conf: 0 };
  }
  async function readOnce(S, canvas, box, scale) {
    var p = prepare(canvas, box, scale);
    var input = new S.ort.Tensor('float32', p.data, [1, 1, LINE_H, p.width]);
    var res = await S.s.run({ image: input });
    var out = res.logprobs;
    var T = Math.min(out.dims[1], Math.max(1, Math.floor(p.width / STRIDE)));
    var r = decode(out.data, T, out.dims[2]);
    try { input.dispose && input.dispose(); out.dispose && out.dispose(); } catch (e) { /* older ort */ }
    return r;
  }
  function tick() { return new Promise(function (r) { setTimeout(r, 0); }); }

  // canvas → { lines: [{ text, conf, bbox: [x0, y0, x1, y1] }] }. opts.single reads
  // the whole canvas as one line; opts.onProgress(fraction); opts.cancelled().
  async function recognize(canvas, getBytes, opts) {
    opts = opts || {};
    var S = await start(getBytes, opts.onStage);
    var boxes = opts.single ? [{ x: 0, y: 0, w: canvas.width, h: canvas.height }] : findLines(canvas);
    // a short region with a single band: read it whole (keeps descenders and dots)
    if (!opts.single && boxes.length === 1 && canvas.height < boxes[0].h * 2.2) boxes = [{ x: 0, y: 0, w: canvas.width, h: canvas.height }];
    var lines = [];
    for (var i = 0; i < boxes.length; i++) {
      if (opts.cancelled && opts.cancelled()) break;
      var b = boxes[i];
      var r = await readLine(S, canvas, b);
      if (r.text) lines.push({ text: r.text, conf: r.conf, bbox: [b.x, b.y, b.x + b.w, b.y + b.h] });
      if (opts.onProgress) opts.onProgress((i + 1) / boxes.length);
      await tick();
    }
    return { lines: lines };
  }

  window.KatvanHandwriting = {
    recognize: recognize,
    check: function (buf) { return parse(buf).name; },
    stop: stop,
    loaded: function () { return !!session; },
    _findLines: findLines,
    _chars: CHARS,
  };
})();
