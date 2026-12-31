// ==UserScript==
// @name         Poke'Catch BGM
// @namespace    local.pokecatch.bgm
// @version      2.2.0
// @updateURL    https://raw.githubusercontent.com/weissy/pokecatch-tool/main/pokecatch-bgm.user.js
// @downloadURL  https://raw.githubusercontent.com/weissy/pokecatch-tool/main/pokecatch-bgm.user.js
// @description  给 pokecatch-online.app 挂一个本地音乐播放器：选择文件夹后记住曲库，音量/随机/循环/进度全部记忆（Web Audio 播放，兼容页面 CSP）
// @match        https://pokecatch-online.app/*
// @match        https://pokecatch-online.pages.dev/*
// @run-at       document-idle
// @grant        none
// @noframes
// ==/UserScript==

/* 用法：Tampermonkey / Violentmonkey 导入本文件即可。
   第一次点右下角「♪」→「选择文件夹」，选好放音乐的目录；之后每次打开游戏点一下 ▶ 就能接着放。
   Chrome / Edge 支持记住文件夹（File System Access）；其他浏览器自动降级为「加文件」，刷新后重选。 */

(function () {
  'use strict';

  if (window.__PCBGM__) { try { window.__PCBGM__.show(); } catch (e) {} return; }

  var KEY = 'pcbgm.v2';
  var FAB_POS_KEY = 'pcbgm.fab-pos.v1';
  var AUDIO_RE = /\.(mp3|m4a|aac|ogg|oga|opus|wav|flac|webm|mp4)$/i;
  var saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { saved = {}; }
  var hidePause = saved.hidePause !== false;   // 切走标签页/最小化时自动暂停
  var autoPaused = false;                      // 这次暂停是"切走"触发的

  /* ---------------- 状态 ---------------- */

  var tracks = [];              // { id, name, file, buffer? }
  var idx = -1;
  var vol = typeof saved.vol === 'number' ? saved.vol : 0.55;
  var muted = !!saved.muted;
  var shuffle = !!saved.shuffle;
  var repeat = saved.repeat === 'one' || saved.repeat === 'off' ? saved.repeat : 'all';
  var gain = 1;
  var pendingStart = false;
  var dirHandle = null;
  var tick = 0;
  var rateWarned = false;
  var playbackRate = 1;

  // 页面 CSP 没有 media-src（默认 none），<audio src=blob:> 会被拦截并持续触发 error → 切歌。
  // 改用 Web Audio：读取本地文件字节后 decodeAudioData 解码播放，不经过媒体资源加载。
  var AC = window.AudioContext || window.webkitAudioContext;
  var audioCtx = null, gainNode = null, sourceNode = null;
  var curBuffer = null, duration = 0;
  var paused = true, wantPlay = false;
  var offset = 0, startAt = 0, startOffset = 0;
  var loadSeq = 0, loadState = '', failStreak = 0;
  var failedIds = new Set();  // 本次会话里解码失败的曲目，避免跳过时反复重试同一首

  var audio = {
    get paused() { return paused; },
    get currentTime() { return computePos(); },
    set currentTime(v) { seekTo(+v || 0); },
    get duration() { return curBuffer ? curBuffer.duration : duration; },
    get src() { var t = current(); return t ? 'pcbgm:' + t.id : ''; },
    get volume() { return clamp(effectiveVol(), 0, 1); },
    set volume(v) { /* 音量由 vol/gain 控制 */ },
    get playbackRate() { return playbackRate; },
    set playbackRate(v) {
      if (Math.abs(v - 1) < 1e-3) return;
      var bad = v;
      playbackRate = 1;
      if (!rateWarned) {
        rateWarned = true;
        console.warn('[PokeCatch BGM] playbackRate 被外部改为 ' + bad + '，已恢复为 1×');
      }
      if (statusEl) setStatus('播放速度被外部修改，已恢复 1×');
    },
    play: function () { play(); return Promise.resolve(); },
    pause: function () { pause(); },
    addEventListener: function () {},
    removeEventListener: function () {}
  };

  // 有扩展或页面脚本把播放速率调慢时自动还原；只影响速度，不动音量
  function enforceRate() {
    if (Math.abs(playbackRate - 1) < 1e-3) return;
    playbackRate = 1;
  }

  /* ---------------- 工具 ---------------- */

  function stripExt(n) { return String(n || '').replace(/\.[^.]+$/, '') || '未命名'; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  function idbOpen() {
    return new Promise(function (res, rej) {
      var r = indexedDB.open('pcbgm', 1);
      r.onupgradeneeded = function () { r.result.createObjectStore('kv'); };
      r.onsuccess = function () { res(r.result); };
      r.onerror = function () { rej(r.error); };
    });
  }
  function idbGet(k) {
    return idbOpen().then(function (db) {
      return new Promise(function (res, rej) {
        var t = db.transaction('kv', 'readonly').objectStore('kv').get(k);
        t.onsuccess = function () { res(t.result); };
        t.onerror = function () { rej(t.error); };
      });
    });
  }
  function idbSet(k, v) {
    return idbOpen().then(function (db) {
      return new Promise(function (res, rej) {
        var t = db.transaction('kv', 'readwrite').objectStore('kv').put(v, k);
        t.onsuccess = function () { res(); };
        t.onerror = function () { rej(t.error); };
      });
    });
  }

  /* ---------------- 播放核心 ---------------- */

  function effectiveVol() { return muted ? 0 : vol * gain; }
  function ensureCtx() {
    if (!AC) return null;
    if (!audioCtx) {
      try { audioCtx = new AC(); } catch (e) { return null; }
      gainNode = audioCtx.createGain();
      gainNode.gain.value = clamp(effectiveVol(), 0, 1);
      gainNode.connect(audioCtx.destination);
    }
    return audioCtx;
  }
  function applyGain() { if (gainNode) gainNode.gain.value = clamp(effectiveVol(), 0, 1); }

  function fade(to, ms, cb) {
    to = clamp(to, 0, 1);
    if (!ms) { gain = to; applyGain(); if (cb) cb(); return; }
    var from = gain, t0 = performance.now();
    (function step(t) {
      var k = Math.min(1, (t - t0) / ms);
      gain = from + (to - from) * k;
      applyGain();
      if (k < 1) requestAnimationFrame(step); else if (cb) cb();
    })(t0);
  }

  function current() { return idx >= 0 && idx < tracks.length ? tracks[idx] : null; }

  function computePos() {
    if (sourceNode && audioCtx) {
      var d = curBuffer ? curBuffer.duration : 0;
      return clamp(startOffset + Math.max(0, audioCtx.currentTime - startAt), 0, d || Infinity);
    }
    return offset;
  }

  function stopSource() {
    var s = sourceNode;
    sourceNode = null;
    if (!s) return;
    try { s.onended = null; } catch (e) {}
    try { s.stop(0); } catch (e) {}
    try { s.disconnect(); } catch (e) {}
  }

  function startSource(pos) {
    var ctx = ensureCtx();
    if (!ctx || !curBuffer) return;
    stopSource();
    var src = ctx.createBufferSource();
    src.buffer = curBuffer;
    src.connect(gainNode);
    var dur = curBuffer.duration;
    var p = Math.max(0, Math.min(pos || 0, Math.max(0, dur - 0.05)));
    startOffset = p; offset = p; startAt = ctx.currentTime;
    sourceNode = src; paused = false; loadState = '';
    src.onended = function () {
      if (sourceNode !== src) return;
      sourceNode = null; paused = true; offset = dur;
      handleEnded();
    };
    try { src.start(0, p); } catch (e) {
      try { src.start(0); } catch (e2) {
        sourceNode = null; paused = true;
        onTrackError(loadSeq);
        return;
      }
    }
    gain = 0; applyGain(); fade(1, 260);
    pendingStart = false;
    render(); updateMeta(); persist();
  }

  function ensureRunning(seq, pos) {
    var ctx = ensureCtx();
    if (!ctx) { setStatus('浏览器不支持音频播放'); renderNow(); return; }
    var resume = ctx.state === 'running' ? Promise.resolve() : (ctx.resume ? ctx.resume() : Promise.resolve());
    Promise.resolve(resume).then(function () {
      if (seq !== loadSeq || !wantPlay) return;
      if (ctx.state !== 'running') { pendingStart = true; setStatus('点一下 ▶ 继续'); renderNow(); return; }
      if (sourceNode) return;
      startSource(pos);
    }).catch(function () {
      if (seq === loadSeq) { pendingStart = true; setStatus('点一下 ▶ 继续'); renderNow(); }
    });
    if (ctx.state !== 'running') { pendingStart = true; setStatus('点一下 ▶ 继续'); renderNow(); }
  }

  function decodeTrack(t) {
    if (t.buffer) return Promise.resolve(t.buffer);
    var ctx = ensureCtx();
    if (!ctx) return Promise.reject(new Error('no AudioContext'));
    return Promise.resolve(t.file.arrayBuffer()).then(function (ab) {
      return new Promise(function (res, rej) {
        var p = null;
        try { p = ctx.decodeAudioData(ab, res, rej); } catch (e) { rej(e); return; }
        if (p && typeof p.then === 'function') p.then(res, rej);
      });
    }).then(function (buf) {
      t.buffer = buf;
      return buf;
    });
  }

  function freeBuffersExcept(i) {
    for (var k = 0; k < tracks.length; k++) if (k !== i) tracks[k].buffer = null;
  }

  function onTrackError(seq) {
    if (seq !== loadSeq) return;
    loadState = 'error'; curBuffer = null; paused = true;
    failStreak++;
    var failedTrack = current();
    if (failedTrack) failedIds.add(failedTrack.id);
    var allFailed = tracks.length > 0 && tracks.every(function (x) { return failedIds.has(x.id); });
    if (allFailed) {
      wantPlay = false; pendingStart = false;
      setStatus('音频都放不了'); renderNow(); return;
    }
    setStatus('这首放不了，已跳过');
    setTimeout(function () {
      if (seq !== loadSeq || !wantPlay) return;
      var ni = pickNext(true);
      if (ni >= 0 && ni !== idx) playTrack(ni, 0);
      else { wantPlay = false; render(); }
    }, 600);
  }

  function handleEnded() {
    failStreak = 0;
    if (repeat === 'one') { offset = 0; wantPlay = true; startSource(0); return; }
    if (repeat === 'off' && idx === tracks.length - 1 && !shuffle) { wantPlay = false; render(); return; }
    next(true);
  }

  function pickNext(skipFailed) {
    var n = tracks.length;
    if (n <= 1) return idx;
    if (shuffle) {
      for (var tries = 0; tries < n * 3; tries++) {
        var r = Math.floor(Math.random() * n);
        if (r !== idx && !(skipFailed && failedIds.has(tracks[r].id))) return r;
      }
    }
    for (var k = 1; k < n; k++) {
      var j = (idx + k) % n;
      if (!(skipFailed && failedIds.has(tracks[j].id))) return j;
    }
    return -1;
  }

  function playTrack(i, seek) {
    if (i < 0 || i >= tracks.length) return;
    enforceRate();
    var t = tracks[i];
    failedIds.delete(t.id);
    var same = i === idx;
    var hasSeek = typeof seek === 'number' && isFinite(seek) && seek > 0;
    if (same && t.buffer && t.buffer === curBuffer && !hasSeek) {
      wantPlay = true;
      if (sourceNode) { paused = false; return; }
      offset = clamp(offset, 0, Math.max(0, (curBuffer.duration || 0) - 0.05));
      ensureRunning(loadSeq, offset);
      render();
      return;
    }
    idx = i; wantPlay = true; pendingStart = false;
    loadSeq++;
    var seq = loadSeq;
    stopSource();
    paused = true; loadState = ''; failStreak = 0;
    var pos = hasSeek ? seek : (same ? offset : 0);
    if (t.buffer) {
      freeBuffersExcept(i);
      curBuffer = t.buffer; duration = curBuffer.duration;
      saved.time = pos;
      ensureRunning(seq, pos);
      render(); updateMeta(); persist();
      return;
    }
    curBuffer = null; duration = 0; offset = pos; saved.time = pos;
    loadState = 'decoding';
    render();
    decodeTrack(t).then(function (buf) {
      if (seq !== loadSeq) return;
      freeBuffersExcept(i);
      curBuffer = buf; duration = buf.duration; loadState = '';
      ensureRunning(seq, pos);
    }).catch(function () {
      onTrackError(seq);
    });
  }

  function play() {
    if (!tracks.length) { toast('先选择音乐文件夹'); openPanel(true); return; }
    enforceRate();
    wantPlay = true;
    if (idx < 0) { playTrack(0); return; }
    var t = current();
    if (!t) return;
    if (!curBuffer || t.buffer !== curBuffer) { playTrack(idx, offset > 1 ? offset : 0); return; }
    if (offset >= (curBuffer.duration || 0) - 0.05) offset = 0;
    ensureRunning(loadSeq, offset);
  }

  function pause() {
    wantPlay = false; pendingStart = false;
    if (sourceNode) offset = computePos();
    stopSource();
    paused = true; persist(); render();
  }

  function seekTo(t) {
    t = Math.max(0, +t || 0);
    if (curBuffer && t > (curBuffer.duration || 0) - 0.05) t = Math.max(0, (curBuffer.duration || 0) - 0.05);
    offset = t;
    if (sourceNode) startSource(t);
    else if (wantPlay && curBuffer) ensureRunning(loadSeq, t);
    persist();
  }

  function toggle() {
    if (paused) play(); else pause();
  }

  function next(auto) {
    if (!tracks.length) return;
    if (tracks.length === 1) {
      offset = 0; wantPlay = true;
      if (curBuffer) startSource(0); else playTrack(idx, 0);
      return;
    }
    if (auto && repeat === 'one') {
      offset = 0; wantPlay = true;
      if (curBuffer) startSource(0); else playTrack(idx, 0);
      return;
    }
    playTrack(pickNext(), 0);
  }

  function prev() {
    if (!tracks.length) return;
    if (!paused && computePos() > 3) { seekTo(0); render(); return; }
    var n = tracks.length === 1 ? 0 : shuffle ? (function () {
      var r; do { r = Math.floor(Math.random() * tracks.length); } while (r === idx);
      return r;
    })() : (idx - 1 + tracks.length) % tracks.length;
    playTrack(n, 0);
  }

  /* 离开页面（切标签 / 最小化）自动暂停，回来时接着播 */
  function onVisibility() {
    if (!hidePause) return;
    if (document.hidden) {
      if (!paused) { autoPaused = true; pause(); }
    } else if (autoPaused) {
      autoPaused = false;
      if (idx >= 0) play();
    }
  }
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('pagehide', function () {
    if (!paused) pause();
    persist();
  });

  /* ---------------- 持久化 ---------------- */

  function persist() {
    var t = current();
    if (t) { saved.cur = t.id; saved.time = computePos() || 0; }
    try {
      localStorage.setItem(KEY, JSON.stringify({
        vol: vol, muted: muted, shuffle: shuffle, repeat: repeat,
        hidePause: hidePause,
        cur: saved.cur || null,
        time: saved.time || 0
      }));
    } catch (e) {}
  }

  setInterval(function () {
    if (!sourceNode) return;
    if (++tick % 6) return;
    persist();
  }, 1000);
  window.addEventListener('beforeunload', persist);


  /* ---------------- 曲库 ---------------- */

  function releaseTracks() {
    wantPlay = false; pendingStart = false;
    loadSeq++;
    stopSource();
    paused = true; offset = 0; curBuffer = null; duration = 0; loadState = ''; failStreak = 0;
    tracks.forEach(function (t) { t.buffer = null; });
    failedIds.clear();
    tracks = [];
    idx = -1;
  }

  async function scanDir(dir, depth, out, prefix) {
    var it = dir.values();
    for (var r = await it.next(); !r.done; r = await it.next()) {
      var h = r.value;
      var path = (prefix ? prefix + '/' : '') + h.name;
      if (h.kind === 'file') {
        if (AUDIO_RE.test(h.name)) out.push({ path: path, name: h.name, handle: h });
      } else if (depth > 0 && h.name.charAt(0) !== '.') {
        await scanDir(h, depth - 1, out, path);
      }
      if (out.length > 2000) break;
    }
    return out;
  }

  async function loadFromHandle(handle) {
    dirHandle = handle;
    setStatus('扫描中…');
    var entries;
    try { entries = await scanDir(handle, 2, [], '', 0); } catch (e) { setStatus('读取文件夹失败'); return; }
    entries.sort(function (a, b) { return a.path.localeCompare(b.path, undefined, { numeric: true, sensitivity: 'base' }); });

    releaseTracks();
    for (var i = 0; i < entries.length; i++) {
      try {
        var f = await entries[i].handle.getFile();
        tracks.push({ id: entries[i].path, name: stripExt(entries[i].name), file: f });
      } catch (e) { /* 文件被移走/改名：跳过 */ }
    }
    var restored = restorePosition();
    if (!restored) persist();
    render();
    setStatus(tracks.length ? '已就绪' : '这个文件夹里没有音频');
  }

  function restorePosition() {
    if (idx >= 0 || !saved.cur) return false;
    var i = -1;
    for (var k = 0; k < tracks.length; k++) if (tracks[k].id === saved.cur) { i = k; break; }
    if (i < 0) return false;
    idx = i;
    offset = Math.max(0, +saved.time || 0);
    loadState = '';
    paused = true;
    curBuffer = null; duration = 0;
    return true;
  }

  function addFiles(list) {
    var added = 0;
    Array.prototype.forEach.call(list || [], function (f) {
      if (!f) return;
      if (!/^audio\//.test(f.type || '') && !AUDIO_RE.test(f.name || '')) return;
      tracks.push({ id: 'file:' + f.name + ':' + f.size, name: stripExt(f.name), file: f });
      added++;
    });
    if (added) {
      if (idx < 0) playTrack(tracks.length - added);
      persist(); render();
      toast('已加入 ' + added + ' 首');
    } else {
      toast('没有识别到音频文件');
    }
    return added;
  }

  /* ---------------- UI ---------------- */

  var CSS = [
    '#pcbgm-root{position:fixed;right:14px;bottom:14px;z-index:2147483000;font:13px/1.45 system-ui,-apple-system,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;color:#e8ecf4}',
    '#pcbgm-root *{box-sizing:border-box}',
    '#pcbgm-root button{font:inherit;color:inherit;cursor:pointer;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.06);border-radius:8px;padding:4px 8px;line-height:1.2}',
    '#pcbgm-root button:hover{background:rgba(255,203,5,.18);border-color:rgba(255,203,5,.5)}',
    '#pcbgm-root button[hidden]{display:none!important}',
    '#pcbgm-root .fab{width:40px;height:40px;border-radius:50%;padding:0;font-size:18px;color:#ffcb05;background:rgba(18,20,28,.85);border:1px solid rgba(255,255,255,.2);box-shadow:0 6px 20px rgba(0,0,0,.4);backdrop-filter:blur(8px);display:flex;align-items:center;justify-content:center;cursor:grab;touch-action:none;user-select:none;-webkit-user-select:none}',
    '#pcbgm-root.dragging .fab{cursor:grabbing}',
    '#pcbgm-root .fab.on{color:#12141c;background:#ffcb05}',
    '#pcbgm-root .panel{position:absolute;right:0;bottom:50px;width:300px;max-height:min(66vh,560px);display:flex;flex-direction:column;gap:8px;padding:10px;border-radius:14px;border:1px solid rgba(255,255,255,.15);background:rgba(18,20,28,.95);box-shadow:0 18px 44px rgba(0,0,0,.55);backdrop-filter:blur(12px)}',
    '#pcbgm-root .panel[hidden]{display:none!important}',
    '#pcbgm-root.pcbgm-flip-x .panel{right:auto;left:0}',
    '#pcbgm-root.pcbgm-flip-y .panel{bottom:auto;top:50px}',
    '#pcbgm-root.pcbgm-flip-x .toast{right:auto;left:0}',
    '#pcbgm-root .head{display:flex;align-items:center;gap:8px}',
    '#pcbgm-root .head b{color:#ffcb05;letter-spacing:.05em}',
    '#pcbgm-root .status{margin-left:auto;font-size:11px;opacity:.6;max-width:150px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '#pcbgm-root .x{border:0;background:transparent;font-size:16px;padding:0 4px;opacity:.65}',
    '#pcbgm-root .now{font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:0 2px}',
    '#pcbgm-root .ctrl{display:flex;align-items:center;gap:6px}',
    '#pcbgm-root .ctrl button{flex:1;text-align:center}',
    '#pcbgm-root .play{flex:1.4!important;font-size:15px;color:#12141c;background:#ffcb05;border-color:#ffcb05}',
    '#pcbgm-root .play:hover{background:#ffd83d}',
    '#pcbgm-root .shuf.on,#pcbgm-root .rep.on{color:#12141c;background:#ffcb05;border-color:#ffcb05}',
    '#pcbgm-root .rep.one{color:#12141c;background:#ffcb05;border-color:#ffcb05}',
    '#pcbgm-root .row{display:flex;align-items:center;gap:6px}',
    '#pcbgm-root .mute{border:0;background:transparent;padding:0 2px;font-size:14px}',
    '#pcbgm-root input[type=range]{flex:1;accent-color:#ffcb05;height:18px;margin:0}',
    '#pcbgm-root .btns button{flex:1;font-size:12px;padding:5px 4px}',
    '#pcbgm-root .restore{width:100%;font-size:12px;padding:6px 4px;border-color:rgba(255,203,5,.55);color:#ffcb05}',
    '#pcbgm-root .panel>*{flex-shrink:0}',
    '#pcbgm-root .list{list-style:none;margin:0;padding:0;overflow:auto;flex:1 1 auto;min-height:0;border-top:1px solid rgba(255,255,255,.09);border-bottom:1px solid rgba(255,255,255,.09);overscroll-behavior:contain}',
    '#pcbgm-root .list:empty{display:none}',
    '#pcbgm-root .list li{display:flex;align-items:center;gap:6px;padding:5px 4px;border-radius:6px;font-size:12px;cursor:pointer}',
    '#pcbgm-root .list li:hover{background:rgba(255,255,255,.07)}',
    '#pcbgm-root .list li.on{color:#ffcb05}',
    '#pcbgm-root .list li .n{flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '#pcbgm-root .list li .eq{width:10px;font-size:10px;opacity:.8}',
    '#pcbgm-root .hint{font-size:10.5px;opacity:.45;margin:0}',
    '#pcbgm-root .chk{display:flex;align-items:center;gap:5px;font-size:11px;opacity:.75;cursor:pointer;user-select:none}',
    '#pcbgm-root .chk input{accent-color:#ffcb05;margin:0}',
    '#pcbgm-root .toast{position:absolute;right:0;bottom:50px;background:rgba(18,20,28,.96);border:1px solid rgba(255,203,5,.5);border-radius:10px;padding:8px 12px;font-size:12px;white-space:nowrap;box-shadow:0 10px 30px rgba(0,0,0,.5)}',
    '#pcbgm-root .panel.dragover{border-color:#ffcb05;box-shadow:0 0 0 2px rgba(255,203,5,.35)}'
  ].join('');

  var root, fab, panel, statusEl, nowEl, playBtn, listEl, volEl, muteBtn, shufBtn, repBtn, rescanBtn, restoreBtn, fileInput, toastEl, toastTimer, fabDrag;

  function setStatus(s) { if (statusEl) statusEl.textContent = s; }

  function toast(s) {
    if (!toastEl) { toastEl = document.createElement('div'); toastEl.className = 'toast'; root.appendChild(toastEl); }
    toastEl.textContent = s;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.hidden = true; }, 1800);
  }

  function renderNow() {
    var t = current();
    if (nowEl) nowEl.textContent = t ? t.name : '还没有音乐';
    if (playBtn) playBtn.textContent = audio.paused ? '▶' : '❚❚';
    if (shufBtn) shufBtn.classList.toggle('on', shuffle);
    if (repBtn) {
      repBtn.classList.toggle('on', repeat !== 'off');
      repBtn.classList.toggle('one', repeat === 'one');
      repBtn.title = repeat === 'one' ? '单曲循环' : repeat === 'all' ? '列表循环' : '不循环';
    }
    if (muteBtn) muteBtn.textContent = muted ? '🔇' : '🔊';
    if (fab) fab.classList.toggle('on', !audio.paused);
    if (!pendingStart) {
      if (loadState === 'decoding') setStatus('解码中…');
      else if (loadState === 'error') { /* 保留错误提示 */ }
      else setStatus(pendingRestore ? '点「恢复上次的曲库」继续' : paused ? (tracks.length ? '已暂停' : '未选择音乐') : '播放中');
    }
  }

  function render() {
    renderNow();
    if (!listEl) return;
    listEl.textContent = '';
    tracks.forEach(function (t, i) {
      var li = document.createElement('li');
      li.dataset.i = i;
      if (i === idx) li.className = 'on';
      var eq = document.createElement('span');
      eq.className = 'eq';
      eq.textContent = i === idx ? (audio.paused ? '⏸' : '♪') : '';
      var n = document.createElement('span');
      n.className = 'n';
      n.textContent = t.name;
      li.appendChild(eq); li.appendChild(n);
      listEl.appendChild(li);
    });
    if (rescanBtn) rescanBtn.hidden = !dirHandle;
    if (restoreBtn) restoreBtn.hidden = !(dirHandle && !tracks.length && !pendingRestore);
  }

  function openPanel(open) {
    panel.hidden = !open;
    if (open) { if (fabDrag) fabDrag.syncPanel(); render(); }
  }

  var pendingRestore = false;   // 有句柄但还没拿到权限
  var hidePauseEl = null;

  /* ---------------- 图标拖动 ---------------- */

  function clampFabPos(x, y) {
    var r = root.getBoundingClientRect ? root.getBoundingClientRect() : null;
    var w = (r && r.width) || 40;
    var h = (r && r.height) || 40;
    var vw = window.innerWidth || document.documentElement.clientWidth || 1024;
    var vh = window.innerHeight || document.documentElement.clientHeight || 768;
    var m = 4;
    return {
      x: Math.max(m, Math.min(vw - w - m, x)),
      y: Math.max(m, Math.min(vh - h - m, y))
    };
  }

  function syncFabPanel() {
    var r = root.getBoundingClientRect ? root.getBoundingClientRect() : null;
    var vw = window.innerWidth || document.documentElement.clientWidth || 1024;
    var vh = window.innerHeight || document.documentElement.clientHeight || 768;
    var panelW = Math.min(300, vw - 12);
    var panelH = Math.min(vh * 0.66, 560);
    var x = r ? r.left : 0, y = r ? r.top : 0, right = r ? r.right : x + 40;
    var flipX = right - panelW < 4 && x + panelW <= vw - 4;
    var flipY = y - 10 - panelH < 4 && y + 50 + panelH <= vh - 4;
    root.classList.toggle('pcbgm-flip-x', flipX);
    root.classList.toggle('pcbgm-flip-y', flipY);
  }

  function applyFabPos(pos) {
    root.style.left = Math.round(pos.x) + 'px';
    root.style.top = Math.round(pos.y) + 'px';
    root.style.right = 'auto';
    root.style.bottom = 'auto';
    syncFabPanel();
  }

  function loadFabPos() {
    try {
      var p = JSON.parse(localStorage.getItem(FAB_POS_KEY) || 'null');
      if (p && Number.isFinite(p.x) && Number.isFinite(p.y)) return p;
    } catch (e) {}
    return null;
  }

  function saveFabPos(pos) {
    try { localStorage.setItem(FAB_POS_KEY, JSON.stringify({ x: Math.round(pos.x), y: Math.round(pos.y) })); } catch (e) {}
  }

  function initFabDrag() {
    var saved = loadFabPos();
    if (saved) applyFabPos(clampFabPos(saved.x, saved.y));
    var drag = null;
    var suppress = false;
    function pid(e) { return e.pointerId == null ? 0 : e.pointerId; }
    function onMove(e) {
      if (!drag || pid(e) !== drag.id) return;
      var dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
      if (!drag.moved && dx * dx + dy * dy < 25) return;
      if (!drag.moved) {
        drag.moved = true;
        root.classList.add('dragging');
      }
      if (e.cancelable) e.preventDefault();
      var pos = clampFabPos(drag.left + dx, drag.top + dy);
      drag.pos = pos;
      applyFabPos(pos);
    }
    function onUp(e) {
      if (!drag || pid(e) !== drag.id) return;
      var moved = drag.moved, pos = drag.pos;
      if (moved) {
        suppress = true;
        setTimeout(function () { suppress = false; }, 0);
        if (pos) saveFabPos(pos);
      }
      root.classList.remove('dragging');
      try { if (fab.releasePointerCapture) fab.releasePointerCapture(pid(e)); } catch (err) {}
      drag = null;
    }
    fab.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (drag) return;
      var r = root.getBoundingClientRect ? root.getBoundingClientRect() : { left: 0, top: 0 };
      drag = { id: pid(e), sx: e.clientX, sy: e.clientY, left: r.left || 0, top: r.top || 0, moved: false, pos: null };
      try { if (fab.setPointerCapture) fab.setPointerCapture(drag.id); } catch (err) {}
    });
    window.addEventListener('pointermove', onMove, true);
    window.addEventListener('pointerup', onUp, true);
    window.addEventListener('pointercancel', onUp, true);
    window.addEventListener('resize', function () {
      if (root.style.left && root.style.top) {
        var r = root.getBoundingClientRect();
        var pos = clampFabPos(r.left, r.top);
        applyFabPos(pos);
        saveFabPos(pos);
      } else {
        syncFabPanel();
      }
    });
    return { suppressed: function () { return suppress; }, syncPanel: syncFabPanel };
  }

  function build() {
    var style = document.createElement('style');
    style.textContent = CSS;
    document.head.appendChild(style);

    root = document.createElement('div');
    root.id = 'pcbgm-root';
    root.innerHTML = [
      '<button class="fab" data-act="toggle" title="背景音乐（Alt+M）">♪</button>',
      '<section class="panel" hidden>',
      '  <div class="head"><b>BGM</b><span class="status">未选择音乐</span><button class="x" data-act="close" title="收起">×</button></div>',
      '  <div class="now">还没有音乐</div>',
      '  <div class="ctrl">',
      '    <button data-act="prev" title="上一首（Alt+←）">⏮</button>',
      '    <button data-act="play" class="play" title="播放/暂停（Alt+M）">▶</button>',
      '    <button data-act="next" title="下一首（Alt+→）">⏭</button>',
      '    <button data-act="shuffle" class="shuf" title="随机播放">🔀</button>',
      '    <button data-act="repeat" class="rep" title="循环">🔁</button>',
      '  </div>',
      '  <div class="row"><button class="mute" data-act="mute" title="静音">🔊</button><input type="range" min="0" max="100" step="1" title="音量"></div>',
      '  <div class="row btns"><button data-act="folder">选择文件夹</button><button data-act="files">加文件</button><button data-act="rescan" hidden>重扫</button></div>',
      '  <button class="restore" data-act="restore" hidden>恢复上次的曲库</button>',
      '  <label class="chk"><input type="checkbox" class="hidePause"> 切走标签页时自动暂停</label>',
      '  <ul class="list"></ul>',
      '  <p class="hint">拖入音频文件也可以 · Alt+M 播放/暂停 · Alt+←/→ 切歌</p>',
      '</section>'
    ].join('');

    document.body.appendChild(root);

    fab = root.querySelector('.fab');
    panel = root.querySelector('.panel');
    statusEl = root.querySelector('.status');
    nowEl = root.querySelector('.now');
    playBtn = root.querySelector('.play');
    listEl = root.querySelector('.list');
    volEl = root.querySelector('input[type=range]');
    muteBtn = root.querySelector('.mute');
    shufBtn = root.querySelector('.shuf');
    repBtn = root.querySelector('.rep');
    rescanBtn = root.querySelector('[data-act="rescan"]');
    restoreBtn = root.querySelector('.restore');
    hidePauseEl = root.querySelector('.hidePause');
    hidePauseEl.checked = hidePause;
    fabDrag = initFabDrag();

    fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = 'audio/*';
    fileInput.multiple = true;
    fileInput.hidden = true;
    root.appendChild(fileInput);

    volEl.value = String(Math.round((muted ? 0 : vol) * 100));

    ['pointerdown', 'mousedown', 'click', 'dblclick'].forEach(function (ev) {
      root.addEventListener(ev, function (e) { e.stopPropagation(); });
    });

    root.addEventListener('click', function (e) {
      if (fabDrag && fabDrag.suppressed()) return;
      var el = e.target.closest ? e.target.closest('[data-act],[data-i]') : null;
      if (!el) return;
      if (el.dataset.i != null) { playTrack(+el.dataset.i); return; }
      switch (el.dataset.act) {
        case 'toggle': openPanel(panel.hidden); break;
        case 'close': openPanel(false); break;
        case 'play': toggle(); break;
        case 'next': next(); break;
        case 'prev': prev(); break;
        case 'shuffle': shuffle = !shuffle; persist(); renderNow(); break;
        case 'repeat':
          repeat = repeat === 'all' ? 'one' : repeat === 'one' ? 'off' : 'all';
          persist(); renderNow();
          break;
        case 'mute':
          muted = !muted;
          volEl.value = String(Math.round((muted ? 0 : vol) * 100));
          gain = 1; applyGain(); persist(); renderNow();
          break;
        case 'folder': pickFolder(); break;
        case 'files': fileInput.click(); break;
        case 'rescan': if (dirHandle) loadFromHandle(dirHandle); break;
        case 'restore': restoreLibrary(); break;
      }
    });

    fileInput.addEventListener('change', function () {
      addFiles(fileInput.files);
      fileInput.value = '';
    });

    hidePauseEl.addEventListener('change', function () {
      hidePause = hidePauseEl.checked;
      if (!hidePause) autoPaused = false;
      persist();
    });

    volEl.addEventListener('input', function () {
      vol = +volEl.value / 100;
      if (muted && vol > 0) muted = false;
      gain = 1;
      applyGain();
      persist();
      renderNow();
    });

    ['dragenter', 'dragover'].forEach(function (ev) {
      root.addEventListener(ev, function (e) { e.preventDefault(); panel.classList.add('dragover'); });
    });
    root.addEventListener('dragleave', function (e) { if (!root.contains(e.relatedTarget)) panel.classList.remove('dragover'); });
    root.addEventListener('drop', function (e) {
      e.preventDefault();
      panel.classList.remove('dragover');
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) addFiles(e.dataTransfer.files);
    });

    document.addEventListener('keydown', function (e) {
      if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      var k = e.key;
      if (k === 'm' || k === 'M') { e.preventDefault(); toggle(); }
      else if (k === 'ArrowRight') { e.preventDefault(); next(); }
      else if (k === 'ArrowLeft') { e.preventDefault(); prev(); }
      else if (k === 'ArrowUp' || k === 'ArrowDown') {
        e.preventDefault();
        vol = clamp(vol + (k === 'ArrowUp' ? 0.05 : -0.05), 0, 1);
        muted = false;
        volEl.value = String(Math.round(vol * 100));
        gain = 1; applyGain(); persist(); renderNow();
      }
    }, true);

    ['pointerdown', 'keydown'].forEach(function (ev) {
      document.addEventListener(ev, function () {
        if (!pendingStart) return;
        pendingStart = false;
        if (idx >= 0) play();
        render();
      }, { capture: true });
    });

    if ('mediaSession' in navigator) {
      try {
        navigator.mediaSession.setActionHandler('play', play);
        navigator.mediaSession.setActionHandler('pause', pause);
        navigator.mediaSession.setActionHandler('nexttrack', function () { next(); });
        navigator.mediaSession.setActionHandler('previoustrack', prev);
      } catch (e) {}
    }

    render();
    bootLibrary();
  }

  function updateMeta() {
    if (!('mediaSession' in navigator) || !window.MediaMetadata) return;
    var t = current();
    if (!t) return;
    try { navigator.mediaSession.metadata = new MediaMetadata({ title: t.name, artist: 'Poke\u2019Catch BGM' }); } catch (e) {}
  }

  /* ---------------- 曲库恢复 ---------------- */

  async function bootLibrary() {
    if (!window.showDirectoryPicker) { setStatus('浏览器不支持记住文件夹，请用「加文件」'); return; }
    var h = null;
    try { h = await idbGet('dir'); } catch (e) {}
    if (!h) return;
    dirHandle = h;
    var state = 'prompt';
    try { state = await h.queryPermission({ mode: 'read' }); } catch (e) {}
    if (state === 'granted') {
      await loadFromHandle(h);
    } else {
      pendingRestore = true;
      restoreBtn.hidden = false;
      setStatus('点「恢复上次的曲库」继续');
    }
  }

  async function pickFolder() {
    if (!window.showDirectoryPicker) { fileInput.click(); return; }
    var h;
    try {
      h = await window.showDirectoryPicker({ mode: 'read', id: 'pcbgm-music' });
    } catch (e) { return; }   // 用户取消
    try { await idbSet('dir', h); } catch (e) { toast('文件夹记不住，下次要重选'); }
    pendingRestore = false;
    await loadFromHandle(h);
  }

  async function restoreLibrary() {
    if (!dirHandle) return;
    try {
      var st = await dirHandle.requestPermission({ mode: 'read' });
      if (st !== 'granted') { setStatus('没有权限'); return; }
      pendingRestore = false;
      restoreBtn.hidden = true;
      await loadFromHandle(dirHandle);
    } catch (e) { setStatus('恢复失败'); }
  }

  /* ---------------- 启动 ---------------- */

  function init() {
    build();
    restorePosition();
    render();
    window.__PCBGM__ = {
      show: function () { openPanel(true); },
      audio: audio,
      rate: function () { return playbackRate; },
      tracks: function () { return tracks.slice(); },
      addFiles: addFiles,
      toggle: toggle,
      next: next,
      prev: prev,
      play: play,
      pause: pause
    };
  }

  if (document.body) init();
  else document.addEventListener('DOMContentLoaded', init, { once: true });
})();
