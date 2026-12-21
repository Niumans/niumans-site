// A quiet D major pentatonic soundscape. Nothing is created until a user opts in.
export function mountAudio(buttons, language) {
  const controls = Array.from(buttons);
  const Audio = window.AudioContext || window.webkitAudioContext;
  let ctx, master, room, nextNote, stopTimer;
  let on = false, unavailable = !Audio, phrase = 0, revision = 0;

  function translate() {
    const es = language() === 'es';
    const label = unavailable ? (es ? 'Audio no disponible' : 'Audio unavailable')
      : on ? (es ? 'Desactivar sonido' : 'Mute sound')
      : (es ? 'Activar sonido' : 'Enable sound');
    for (const button of controls) {
      button.setAttribute('aria-pressed', String(on));
      button.setAttribute('aria-label', label);
      button.title = label;
      button.disabled = unavailable;
      const span = button.querySelector('span:not([aria-hidden="true"])');
      if (span) span.textContent = label;
    }
  }

  // Dry stereo image, with a shared diffuse tail behind each voice.
  function voice(position) {
    const level = ctx.createGain();
    const pan = ctx.createStereoPanner?.();
    if (pan) {
      pan.pan.value = position;
      level.connect(pan);
      pan.connect(master);
    } else level.connect(master);
    level.connect(room);
    return level;
  }
  function sine(hz, output, start = ctx.currentTime) {
    const osc = ctx.createOscillator();
    osc.frequency.value = hz;
    osc.connect(output);
    osc.start(start);
    return osc;
  }
  function prepare() {
    ctx = new Audio();
    master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);
    room = ctx.createConvolver();
    const impulse = ctx.createBuffer(2, Math.floor(2.9 * ctx.sampleRate), ctx.sampleRate);
    for (let side = 0; side < 2; side++) {
      const channel = impulse.getChannelData(side);
      for (let i = 0; i < channel.length; i++) {
        const t = i / ctx.sampleRate;
        channel[i] = (Math.random() * 2 - 1) * Math.min(1, t * 40) * Math.exp(-2.3 * t);
      }
    }
    room.buffer = impulse;
    const wet = ctx.createGain();
    wet.gain.value = .88;
    room.connect(wet);
    wet.connect(master);

    // Slow, slightly detuned voices swell independently around a stable open fifth.
    const bed = [
      [146.83, .145, -.12, .043], [220, .095, .44, .057],
      [220.18, .065, -.52, .033], [293.58, .058, .28, .061],
      [329.63, .034, -.59, .079], [369.99, .032, .49, .039]
    ];
    for (const [hz, volume, position, rate] of bed) {
      const level = voice(position);
      level.gain.value = volume;
      const swell = ctx.createGain();
      swell.gain.value = volume * .46;
      swell.connect(level.gain);
      sine(rate, swell);
      sine(hz, level);
    }
  }

  // Widely spaced bell notes with an offset second harmonic.
  const notes = [9, 14, 7, 4, 2, 7, 12, 9, 4, 0, 2, 7];
  const rests = [2.5, 5.9, 3.1, 6.8, 2.2, 4.3, 5.6, 3.8, 6.7, 2.8, 4, 7.1];
  function chime() {
    if (!on || document.hidden) return;
    const hz = 293.665 * 2 ** (notes[phrase] / 12);
    const position = Math.cos(phrase * 2.4) * .47;
    const t = ctx.currentTime + .09;
    for (const [ratio, peak, duration] of [[1, .145, 6.6], [2.003, .021, 2.8]]) {
      const level = voice(position);
      level.gain.setValueAtTime(0, t);
      level.gain.linearRampToValueAtTime(peak, t + .17);
      level.gain.exponentialRampToValueAtTime(.00001, t + duration);
      sine(hz * ratio, level, t).stop(t + duration + .02);
    }
    nextNote = setTimeout(chime, rests[phrase] * 1000);
    phrase = (phrase + 1) % notes.length;
  }
  function sync() {
    const id = ++revision;
    clearTimeout(nextNote);
    clearTimeout(stopTimer);
    if (!ctx) return;
    const audible = on && !document.hidden;
    const now = ctx.currentTime;
    const fade = audible ? .85 : document.hidden ? .05 : .34;
    const volume = master.gain.value;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(volume, now);
    master.gain.linearRampToValueAtTime(audible ? .26 : 0, now + fade);
    if (audible) {
      ctx.resume().then(() => {
        if (id === revision) chime();
      }).catch(() => {
        if (id === revision) { on = false; translate(); sync(); }
      });
    } else {
      stopTimer = setTimeout(() => {
        if (id === revision && ctx.state === 'running') ctx.suspend().catch(() => {});
      }, fade * 1000 + 30);
    }
  }
  function toggle() {
    if (unavailable) return;
    if (!ctx) {
      try { prepare(); }
      catch {
        unavailable = true;
        ctx?.close().catch(() => {});
        ctx = null;
        translate();
        return;
      }
    }
    on = !on;
    translate();
    sync();
  }
  for (const button of controls) button.addEventListener('click', toggle);
  if (controls.length) document.addEventListener('visibilitychange', sync);
  translate();
  return {
    translate,
    destroy() {
      revision++;
      clearTimeout(nextNote);
      clearTimeout(stopTimer);
      document.removeEventListener('visibilitychange', sync);
      for (const button of controls) button.removeEventListener('click', toggle);
      ctx?.close().catch(() => {});
    }
  };
}
