/* Buttons, forms and playback, shared by the lessons. Each lesson supplies a Lesson object:
   render(name, rate, numbers) gives { samples }, QUESTIONS holds the answers, and report(numbers) describes the visitor's own sound. */
(function () {
  'use strict';
  var ctx = null, current = null;
  function el(id) { return document.getElementById(id); }

  function stop() {
    if (!current) return;
    current.src.onended = null;
    current.src.stop();
    current = null;
  }

  // Nothing is announced when a sound starts, so that speech does not cover it.
  function play(name, options) {
    var key = JSON.stringify([name, options]), status = el(name + '-status');
    var same = current && current.key === key;
    if (current && current.status !== status) current.status.textContent = '';
    stop();
    if (same) { status.textContent = 'Stopped.'; return; }
    status.textContent = '';
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    var r = Lesson.render(name, ctx.sampleRate, options);
    var buf = ctx.createBuffer(1, r.samples.length, ctx.sampleRate), src = ctx.createBufferSource();
    buf.getChannelData(0).set(r.samples);
    src.buffer = buf;
    src.connect(ctx.destination);
    src.onended = function () { current = null; status.textContent = 'Finished.' + (options ? ' ' + Lesson.report(options) : ''); };
    current = { src: src, key: key, status: status };
    src.start();
  }

  document.querySelectorAll('button[data-sound]').forEach(function (b) {
    b.addEventListener('click', function () { play(b.dataset.sound); });
  });
  document.querySelectorAll('form[data-guess]').forEach(function (f) {
    f.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var id = f.dataset.guess, status = el(id + '-status'), text = Sound.judge(Lesson.QUESTIONS[id], el(id).valueAsNumber);
      status.textContent = '';                                 // so that a repeated message is spoken again
      setTimeout(function () { status.textContent = text; }, 50);
    });
  });
  el('own').addEventListener('submit', function (ev) {
    ev.preventDefault();
    var numbers = {};
    this.querySelectorAll('input').forEach(function (e) {
      var v = e.valueAsNumber;
      if (!isFinite(v)) v = +e.defaultValue;
      v = Math.min(+e.max, Math.max(+e.min, v));
      if (e.valueAsNumber !== v) e.value = v;
      numbers[e.id] = v;
    });
    play('own', numbers);
  });
})();
