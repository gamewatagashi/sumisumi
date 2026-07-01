/**
 * main.js
 * シーンJSONの読み込み、アニメーションループ、UI操作、録画を制御する。
 */
(function () {
  const canvas = document.getElementById('stage');
  const renderer = new SumiRenderer(canvas);
  const audio = new AudioAnalyzer();

  const sceneSelect = document.getElementById('sceneSelect');
  const sceneJsonEl = document.getElementById('sceneJson');
  const playBtn = document.getElementById('playBtn');
  const pauseBtn = document.getElementById('pauseBtn');
  const restartBtn = document.getElementById('restartBtn');
  const applyJsonBtn = document.getElementById('applyJsonBtn');
  const audioFileInput = document.getElementById('audioFile');
  const audioReactiveToggle = document.getElementById('audioReactiveToggle');
  const recordBtn = document.getElementById('recordBtn');
  const stopRecordBtn = document.getElementById('stopRecordBtn');
  const recordStatus = document.getElementById('recordStatus');

  let scene = null;
  let playing = false;
  let startTime = 0;
  let elapsedBeforePause = 0;
  let rafId = null;
  let mediaRecorder = null;
  let recordedChunks = [];

  async function loadScene(path) {
    const res = await fetch(path);
    scene = await res.json();
    sceneJsonEl.value = JSON.stringify(scene, null, 2);
    elapsedBeforePause = 0;
    renderStatic();
  }

  function renderStatic() {
    if (!scene) return;
    renderer.renderFrame(scene, elapsedBeforePause, audio);
  }

  function tick() {
    const now = performance.now() / 1000;
    const t = elapsedBeforePause + (now - startTime);
    renderer.renderFrame(scene, t, audio);
    if (scene.duration && t > scene.duration) {
      // ループ再生
      startTime = now;
      elapsedBeforePause = 0;
    }
    if (playing) rafId = requestAnimationFrame(tick);
  }

  playBtn.addEventListener('click', () => {
    if (!scene || playing) return;
    playing = true;
    startTime = performance.now() / 1000;
    audio.play();
    rafId = requestAnimationFrame(tick);
  });

  pauseBtn.addEventListener('click', () => {
    if (!playing) return;
    playing = false;
    const now = performance.now() / 1000;
    elapsedBeforePause += now - startTime;
    audio.pause();
    cancelAnimationFrame(rafId);
  });

  restartBtn.addEventListener('click', () => {
    elapsedBeforePause = 0;
    startTime = performance.now() / 1000;
    if (!playing) renderStatic();
  });

  sceneSelect.addEventListener('change', () => loadScene(sceneSelect.value));

  applyJsonBtn.addEventListener('click', () => {
    try {
      const parsed = JSON.parse(sceneJsonEl.value);
      scene = parsed;
      elapsedBeforePause = 0;
      renderStatic();
    } catch (e) {
      alert('JSONの形式が正しくありません: ' + e.message);
    }
  });

  audioFileInput.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    await audio.loadFile(file);
    recordStatus.textContent = `読み込み済み: ${file.name}`;
    if (playing) audio.play();
  });

  audioReactiveToggle.addEventListener('change', (e) => {
    audio.enabled = e.target.checked;
  });

  // ---- 録画 ----
  recordBtn.addEventListener('click', () => {
    if (!scene) return;
    recordedChunks = [];
    const stream = canvas.captureStream(30);
    mediaRecorder = new MediaRecorder(stream, { mimeType: 'video/webm;codecs=vp9' });
    mediaRecorder.ondataavailable = (e) => { if (e.data.size > 0) recordedChunks.push(e.data); };
    mediaRecorder.onstop = () => {
      const blob = new Blob(recordedChunks, { type: 'video/webm' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'sumie-anim-output.webm';
      a.click();
      recordStatus.textContent = '保存しました(webm)';
    };
    mediaRecorder.start();
    recordBtn.disabled = true;
    stopRecordBtn.disabled = false;
    recordStatus.textContent = '録画中…';
  });

  stopRecordBtn.addEventListener('click', () => {
    if (mediaRecorder && mediaRecorder.state !== 'inactive') mediaRecorder.stop();
    recordBtn.disabled = false;
    stopRecordBtn.disabled = true;
  });

  // 初期シーン読み込み
  loadScene(sceneSelect.value);
})();
