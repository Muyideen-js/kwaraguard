// Records a voice note: audio for playback and upload, loudness for the waveform, and,
// when the server has no speech-to-text key, a transcript from the browser's own recogniser.
const Recogniser = window.SpeechRecognition ?? window.webkitSpeechRecognition;
const LOCALE = { yo: 'yo-NG', en: 'en-NG' };

export async function startRecording({ lang, useBrowserStt, onLevel }) {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('no-mic');
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });

  const recorder = new MediaRecorder(stream);
  const chunks = [];
  recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);

  const audio = new AudioContext();
  const analyser = audio.createAnalyser();
  analyser.fftSize = 1024;
  audio.createMediaStreamSource(stream).connect(analyser);
  const wave = new Float32Array(analyser.fftSize);
  const levels = [];
  const meter = setInterval(() => {
    analyser.getFloatTimeDomainData(wave);
    const rms = Math.sqrt(wave.reduce((s, v) => s + v * v, 0) / wave.length);
    levels.push(Math.min(1, rms * 6));
    onLevel(levels);
  }, 60);

  let words = '', partial = '', sttError = null, ended = Promise.resolve(), recogniser = null;
  if (useBrowserStt) {
    if (!Recogniser) sttError = 'unsupported';
    else {
      recogniser = new Recogniser();
      Object.assign(recogniser, { lang: LOCALE[lang], continuous: true, interimResults: true });
      recogniser.onresult = (e) => {
        partial = '';
        for (let i = e.resultIndex; i < e.results.length; i++) {
          if (e.results[i].isFinal) words += e.results[i][0].transcript + ' ';
          else partial += e.results[i][0].transcript;
        }
      };
      recogniser.onerror = (e) => (sttError = e.error);
      ended = new Promise((done) => (recogniser.onend = done));
      try { recogniser.start(); } catch { sttError = 'start-failed'; ended = Promise.resolve(); }
    }
  }

  const started = performance.now();
  recorder.start();

  const close = () => {
    clearInterval(meter);
    stream.getTracks().forEach((t) => t.stop());
    audio.close();
  };

  return {
    startedAt: started,
    cancel() {
      recogniser?.abort();
      recorder.stop();
      close();
    },
    async stop() {
      const seconds = (performance.now() - started) / 1000;
      const stopped = new Promise((done) => (recorder.onstop = done));
      recorder.stop();
      recogniser?.stop();
      const t0 = performance.now();
      // The recogniser sends its last words after stop(); give it a moment, not forever.
      await Promise.all([stopped, Promise.race([ended, new Promise((r) => setTimeout(r, 3000))])]);
      close();
      return {
        blob: new Blob(chunks, { type: recorder.mimeType || 'audio/webm' }),
        seconds, bars: squash(levels, 34), sttError, sttMs: Math.round(performance.now() - t0),
        transcript: (words + partial).trim(),
      };
    },
  };
}

const squash = (levels, n) =>
  Array.from({ length: n }, (_, i) => {
    const part = levels.slice(Math.floor((i * levels.length) / n), Math.max(Math.floor(((i + 1) * levels.length) / n), Math.floor((i * levels.length) / n) + 1));
    return part.length ? Math.max(...part) : 0;
  });
