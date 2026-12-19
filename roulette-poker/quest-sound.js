/* 효과음은 소리를 켜는 첫 입력에서만 초기화한다. 시간 단위는 초. */
globalThis.QuestSound = (() => {
  'use strict';
  const active = new Set();
  let ctx, master, mix, noise, enabled = false, lastTick = -Infinity;

  function enable(on) {
    enabled = false;
    if (!on) {
      if (!ctx || ctx.state === 'closed') return;
      const now = ctx.currentTime;
      master.gain.setTargetAtTime(0, now, 0.002);
      for (const source of active) source.stop(now + 0.012);
      active.clear();
      lastTick = -Infinity;
      return;
    }
    const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Audio) return;
    try {
      if (!ctx || ctx.state === 'closed') {
        ctx = new Audio();
        // 연속 타격과 팡파르가 겹쳐도 출력이 갑자기 커지지 않게 한다.
        mix = ctx.createDynamicsCompressor();
        mix.threshold.value = -14;
        mix.knee.value = 10;
        mix.ratio.value = 10;
        mix.attack.value = 0.003;
        mix.release.value = 0.12;
        master = ctx.createGain();
        master.gain.value = 0;
        mix.connect(master);
        master.connect(ctx.destination);
        noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.5), ctx.sampleRate);
        const samples = noise.getChannelData(0);
        for (let i = 0; i < samples.length; ++i) samples[i] = Math.random() * 2 - 1;
      }
      if (ctx.state !== 'running') ctx.resume().catch(() => {});
      master.gain.setTargetAtTime(0.28, ctx.currentTime, 0.003);
      enabled = true;
    } catch {
      // 오디오를 지원하지 않거나 사용이 제한된 환경에서도 게임은 진행한다.
      ctx = null;
    }
  }

  function voice(source, start, duration, level, attack, filter) {
    const env = ctx.createGain();
    env.gain.setValueAtTime(0, start);
    env.gain.linearRampToValueAtTime(level, start + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    if (filter) source.connect(filter);
    (filter || source).connect(env);
    env.connect(mix);
    active.add(source);
    source.onended = () => {
      active.delete(source);
      source.disconnect();
      if (filter) filter.disconnect();
      env.disconnect();
    };
    source.start(start);
    source.stop(start + duration);
  }

  function tone(t, hz, len, gain, shape = 'triangle', end = hz) {
    const osc = ctx.createOscillator();
    osc.type = shape;
    osc.frequency.setValueAtTime(hz, t);
    if (end !== hz) osc.frequency.exponentialRampToValueAtTime(end, t + len * 0.8);
    voice(osc, t, len, gain, 0.003);
  }

  function sweep(t, from, to, len, gain, attack = 0.006) {
    const source = ctx.createBufferSource();
    source.buffer = noise;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 1.3;
    filter.frequency.setValueAtTime(from, t);
    filter.frequency.exponentialRampToValueAtTime(to, t + len * 0.7);
    voice(source, t, len, gain, attack, filter);
  }

  // D장조 음계. 짧은 윗배음으로 어택을 살린다.
  function bell(t, semitones, len = 0.32, gain = 0.22) {
    const hz = 587.33 * 2 ** (semitones / 12);
    tone(t, hz, len, gain);
    tone(t, hz * 2.005, len * 0.45, gain * 0.27, 'sine');
  }

  function hit(t, index) {
    switch (index) {
      case 0: // 검
        sweep(t, 5100, 720, 0.14, 0.57);
        tone(t + 0.025, 1750, 0.14, 0.12, 'triangle', 930);
        tone(t + 0.03, 240, 0.1, 0.29, 'sine', 60);
        break;
      case 1: // 화염
        sweep(t, 1400, 110, 0.38, 0.82, 0.018);
        tone(t, 170, 0.32, 0.37, 'triangle', 48);
        sweep(t + 0.072, 3600, 450, 0.21, 0.27);
        break;
      case 2: // 창
        tone(t, 320, 0.07, 0.12, 'square', 1080);
        sweep(t + 0.035, 2600, 850, 0.09, 0.51);
        tone(t + 0.035, 2050, 0.2, 0.13, 'sine');
        tone(t + 0.035, 195, 0.13, 0.33, 'triangle', 72);
        break;
      case 3: // 바람
        sweep(t, 410, 3700, 0.26, 0.55, 0.055);
        sweep(t + 0.085, 3100, 450, 0.29, 0.42, 0.025);
        tone(t + 0.045, 590, 0.21, 0.09, 'sine', 1180);
    }
  }

  function play(key, n = 0) {
    if (!enabled || !ctx || ctx.state === 'closed') return;
    const t = ctx.currentTime;
    const index = Math.max(0, Math.trunc(n) || 0);
    switch (key) {
      case 'spin':
        sweep(t, 450, 2100, 0.35, 0.32, 0.04);
        for (let i = 0; i < 7; ++i)
          tone(t + i * (0.022 + 0.004 * i), 1080 - 80 * i, 0.04, 0.11, 'triangle', 250);
        break;
      case 'tick':
        if (t - lastTick < 0.025) return;
        lastTick = t;
        tone(t, 1650, 0.03, 0.115, 'triangle', 420);
        break;
      case 'card':
        bell(t, [0, 2, 4, 7, 12][Math.min(index, 4)]);
        break;
      case 'hit':
        hit(t, Math.min(index, 3));
        break;
      case 'combo': {
        const rank = Math.min(8, Math.max(1, index));
        const notes = [-12, -8, -5, -3, 0, 4, 7, 9, 12];
        const count = 2 + Math.floor(rank / 2);
        for (let i = 0; i < count; ++i)
          bell(t + i * 0.049, notes[rank + 1 - count + i], i === count - 1 ? 0.45 : 0.2, 0.18);
        break;
      }
      case 'cast':
        sweep(t, 540, 3800, 0.4, 0.32, 0.12);
        [0, 7, 12, 19].forEach((note, i) => bell(t + i * 0.055, note, 0.31, 0.12));
        break;
      case 'hurt':
        sweep(t, 1200, 220, 0.16, 0.45);
        tone(t, 210, 0.25, 0.19, 'square', 56);
        tone(t + 0.045, 166, 0.22, 0.22, 'triangle', 52);
        break;
      case 'pick':
        bell(t, 7, 0.13, 0.14);
        bell(t + 0.05, 12, 0.21, 0.16);
        break;
      case 'clear':
        [0, 4, 7, 12].forEach((note, i) => bell(t + i * 0.083, note, 0.4, 0.18));
        break;
      case 'win':
        [0, 4, 7, 12, 9, 7, 12].forEach((note, i) => bell(t + i * 0.11, note, i === 6 ? 0.86 : 0.4, 0.17));
        tone(t, 146.83, 0.65, 0.2);
        tone(t + 0.44, 220, 0.32, 0.17);
        tone(t + 0.66, 293.66, 0.85, 0.2);
        break;
      case 'lose':
        [3, 0, -5, -12].forEach((note, i) => bell(t + i * 0.15, note, 0.56, 0.16));
        tone(t + 0.45, 146.83, 0.72, 0.18);
    }
  }

  return { enable, play };
})();
