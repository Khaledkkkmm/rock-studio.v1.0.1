const api = window.rockStudioAPI;

let mediaRecorder = null;
let recordedChunks = [];
let activeStream = null;
let timerInterval = null;
let secondsElapsed = 0;
let saveFolder = '';

const activationScreen = document.getElementById('activationScreen');
const appShell = document.getElementById('appShell');
const activateBtn = document.getElementById('activateBtn');
const recordButton = document.getElementById('recordButton');
const recStatusBadge = document.getElementById('recStatusBadge');
const livePreview = document.getElementById('livePreview');
const recordTimer = document.getElementById('recordTimer');
const sourceSelect = document.getElementById('sourceSelect');
const micAudioCheck = document.getElementById('micAudioCheck');
const systemAudioCheck = document.getElementById('systemAudioCheck');
const fpsSelect = document.getElementById('fpsSelect');
const bitrateSelect = document.getElementById('bitrateSelect');
const themeToggleBtn = document.getElementById('themeToggleBtn');
const saveFolderInput = document.getElementById('saveFolderInput');
const chooseFolderBtn = document.getElementById('chooseFolderBtn');
const recordingsList = document.getElementById('recordingsList');
const galleryPlayer = document.getElementById('galleryPlayer');
const refreshGalleryBtn = document.getElementById('refreshGalleryBtn');

function formatDuration(totalSec) {
  const hrs = String(Math.floor(totalSec / 3600)).padStart(2, '0');
  const mins = String(Math.floor((totalSec % 3600) / 60)).padStart(2, '0');
  const secs = String(totalSec % 60).padStart(2, '0');
  return `${hrs}:${mins}:${secs}`;
}

function switchPage(pageName) {
  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.page === pageName);
  });
  document.querySelectorAll('.page').forEach((sec) => {
    sec.classList.toggle('active', sec.id === `page-${pageName}`);
  });
  if (pageName === 'gallery') {
    loadGallery();
  }
}

async function populateSources() {
  const sources = await api.getSources();
  sourceSelect.innerHTML = '';
  sources.forEach((src) => {
    const option = document.createElement('option');
    option.value = src.id;
    option.textContent = src.name;
    sourceSelect.appendChild(option);
  });
}

async function buildMixedStream() {
  const fps = Number(fpsSelect.value) || 60;
  const constraints = {
    audio: systemAudioCheck.checked
      ? {
          mandatory: {
            chromeMediaSource: 'desktop'
          }
        }
      : false,
    video: {
      mandatory: {
        chromeMediaSource: 'desktop',
        chromeMediaSourceId: sourceSelect.value,
        maxFrameRate: fps
      }
    }
  };

  let screenStream;
  try {
    screenStream = await navigator.mediaDevices.getUserMedia(constraints);
  } catch (_err) {
    screenStream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: {
        mandatory: {
          chromeMediaSource: 'desktop',
          chromeMediaSourceId: sourceSelect.value,
          maxFrameRate: fps
        }
      }
    });
  }

  const audioContext = new AudioContext();
  const destination = audioContext.createMediaStreamDestination();
  let hasAudio = false;

  if (screenStream.getAudioTracks().length > 0) {
    const sysSource = audioContext.createMediaStreamSource(new MediaStream(screenStream.getAudioTracks()));
    sysSource.connect(destination);
    hasAudio = true;
  }

  if (micAudioCheck.checked) {
    try {
      const micStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      const micSource = audioContext.createMediaStreamSource(micStream);
      micSource.connect(destination);
      hasAudio = true;
    } catch (_micErr) {
      // Continue without mic if permission is denied
    }
  }

  const tracks = [...screenStream.getVideoTracks()];
  if (hasAudio) {
    tracks.push(...destination.stream.getAudioTracks());
  }

  return new MediaStream(tracks);
}

async function startRecording() {
  if (!sourceSelect.value) {
    await populateSources();
  }
  if (!sourceSelect.value) return;

  activeStream = await buildMixedStream();
  livePreview.srcObject = activeStream;
  recordedChunks = [];
  secondsElapsed = 0;
  recordTimer.textContent = '00:00:00';

  const bitrate = Number(bitrateSelect.value) || 8000000;
  mediaRecorder = new MediaRecorder(activeStream, {
    mimeType: 'video/webm;codecs=vp9,opus',
    videoBitsPerSecond: bitrate
  });

  mediaRecorder.ondataavailable = (event) => {
    if (event.data && event.data.size > 0) {
      recordedChunks.push(event.data);
    }
  };

  mediaRecorder.onstop = async () => {
    clearInterval(timerInterval);
    recStatusBadge.textContent = '● REC READY';
    recStatusBadge.classList.remove('is-recording');
    recordButton.textContent = 'بدء التسجيل';

    const blob = new Blob(recordedChunks, { type: 'video/webm' });
    const arrayBuffer = await blob.arrayBuffer();
    const filename = `ROCK-STUDIO-${Date.now()}.webm`;
    await api.saveRecording({
      buffer: Array.from(new Uint8Array(arrayBuffer)),
      filename,
      folderPath: saveFolder
    });

    if (activeStream) {
      activeStream.getTracks().forEach((t) => t.stop());
      activeStream = null;
      livePreview.srcObject = null;
    }
    loadGallery();
  };

  mediaRecorder.start(500);
  recStatusBadge.textContent = '● RECORDING';
  recStatusBadge.classList.add('is-recording');
  recordButton.textContent = 'إيقاف التسجيل';

  timerInterval = setInterval(() => {
    secondsElapsed += 1;
    recordTimer.textContent = formatDuration(secondsElapsed);
  }, 1000);
}

function stopRecording() {
  if (mediaRecorder && mediaRecorder.state !== 'inactive') {
    mediaRecorder.stop();
  }
}

async function loadGallery() {
  const items = await api.listRecordings(saveFolder);
  recordingsList.innerHTML = '';

  if (!items.length) {
    recordingsList.innerHTML = '<p>لا توجد تسجيلات محفوظة بعد.</p>';
    return;
  }

  items.forEach((item) => {
    const row = document.createElement('div');
    row.className = 'recording-item';

    const sizeMb = (item.size / (1024 * 1024)).toFixed(2);
    const info = document.createElement('div');
    info.innerHTML = `<strong>${item.name}</strong><div>${sizeMb} MB</div>`;

    const actions = document.createElement('div');
    actions.className = 'recording-actions';

    const previewBtn = document.createElement('button');
    previewBtn.textContent = 'معاينة';
    previewBtn.onclick = () => {
      galleryPlayer.src = `file://${item.path.replace(/\\/g, '/')}`;
      galleryPlayer.classList.remove('hidden');
      galleryPlayer.play();
    };

    const openBtn = document.createElement('button');
    openBtn.textContent = 'فتح';
    openBtn.onclick = () => api.openRecording(item.path);

    const folderBtn = document.createElement('button');
    folderBtn.textContent = 'المجلد';
    folderBtn.onclick = () => api.showInFolder(item.path);

    const delBtn = document.createElement('button');
    delBtn.textContent = 'حذف';
    delBtn.className = 'delete-btn';
    delBtn.onclick = async () => {
      await api.deleteRecording(item.path);
      loadGallery();
    };

    actions.append(previewBtn, openBtn, folderBtn, delBtn);
    row.append(info, actions);
    recordingsList.appendChild(row);
  });
}

activateBtn.addEventListener('click', async () => {
  activationScreen.classList.add('hidden');
  appShell.classList.remove('hidden');
  await populateSources();
  await loadGallery();
});

document.querySelectorAll('.nav-item').forEach((btn) => {
  btn.addEventListener('click', () => switchPage(btn.dataset.page));
});

recordButton.addEventListener('click', async () => {
  if (mediaRecorder && mediaRecorder.state === 'recording') {
    stopRecording();
  } else {
    await startRecording();
  }
});

themeToggleBtn.addEventListener('click', () => {
  document.body.classList.toggle('theme-dark');
  document.body.classList.toggle('theme-light');
});

chooseFolderBtn.addEventListener('click', async () => {
  const selected = await api.selectSaveFolder();
  if (selected) {
    saveFolder = selected;
    saveFolderInput.value = selected;
    loadGallery();
  }
});

refreshGalleryBtn.addEventListener('click', loadGallery);

setInterval(async () => {
  if (appShell.classList.contains('hidden')) return;
  const stats = await api.getSystemStats();
  document.getElementById('cpuStat').textContent = `${stats.cpu}%`;
  document.getElementById('ramStat').textContent = `${stats.ram}%`;
}, 2000);
