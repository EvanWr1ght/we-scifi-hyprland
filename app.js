(function loadGoogleFont() {
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  const host = ['fonts', 'googleapis', 'com'].join('.');
  link.href = 'https://' + host + '/css2?family=JetBrains+Mono:wght@400;700;800&display=swap';
  document.head.appendChild(link);
})();

let isWallpaperPaused = false;
let rafId = null;
let clockIntervalId = null;
let activeWorkspace = '1';

// Часы в Waybar
function updateClock() {
  const el = document.getElementById('clock-pill');
  if (el) el.textContent = new Date().toLocaleTimeString('ru-RU');
}

function startClock() {
  if (!clockIntervalId) {
    updateClock();
    clockIntervalId = setInterval(updateClock, 1000);
  }
}

function stopClock() {
  if (clockIntervalId) {
    clearInterval(clockIntervalId);
    clockIntervalId = null;
  }
}
startClock();

// Переключение рабочих столов
function switchWorkspace(wsId) {
  if (wsId !== '1' && wsId !== '2') return;
  activeWorkspace = wsId;
  document.querySelectorAll('.workspace').forEach(w => w.classList.remove('active'));
  document.querySelectorAll('.ws-btn').forEach(b => b.classList.remove('active'));

  const target = document.getElementById('ws-' + wsId);
  const btn = document.querySelector(`.ws-btn[data-ws="${wsId}"]`);
  if (target) target.classList.add('active');
  if (btn) btn.classList.add('active');

  if (wsId === '1' && !isWallpaperPaused && rafId === null) {
    rafId = requestAnimationFrame(renderSaturn);
  }
}

document.querySelectorAll('.ws-btn').forEach(btn => {
  btn.addEventListener('click', () => switchWorkspace(btn.dataset.ws));
});

document.addEventListener('keydown', (e) => {
  if (e.key === '1' || e.key === '2') switchWorkspace(e.key);
});

function setAccent(hex, glow) {
  document.documentElement.style.setProperty('--accent', hex);
  document.documentElement.style.setProperty('--accent-glow', glow);
  document.documentElement.style.setProperty('--win-border', glow);
}

function applyWallpaper(url) {
  const layer = document.getElementById('wallpaper-layer');
  if (layer) layer.style.backgroundImage = `url('${url}')`;
}

// Безопасное копирование для браузера и Wallpaper Engine
function copyTextSafe(text, buttonEl) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).catch(() => fallbackCopy(text));
  } else {
    fallbackCopy(text);
  }
  const old = buttonEl.textContent;
  buttonEl.textContent = 'COPIED!';
  setTimeout(() => { buttonEl.textContent = old; }, 1200);
}

function fallbackCopy(text) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  try { document.execCommand('copy'); } catch (_) {}
  document.body.removeChild(ta);
}

let currentGhHandle = 'https://github.com';
let currentTgHandle = 'magistraaaaal.t.me';

document.getElementById('gh-copy').addEventListener('click', function () {
  copyTextSafe(currentGhHandle, this);
});

document.getElementById('tg-copy').addEventListener('click', function () {
  copyTextSafe(currentTgHandle, this);
});

// Оптимизированный 3D ASCII-рендер Сатурна с кольцами и щелью Кассини (Zero-GC)
const WIDTH = 68;
const HEIGHT = 26;
const TOTAL_CELLS = WIDTH * HEIGHT;
const zBuffer = new Float32Array(TOTAL_CELLS);
const charBuffer = new Uint8Array(TOTAL_CELLS);
const CHARS = ' .,-~:;=!*#$@';
const CHARS_MAX = CHARS.length - 1;
const canvasEl = document.getElementById('ascii-canvas');

let spinAngle = 0;
let wobblePhase = 0;
let isWarping = false;
let weSpeedMultiplier = 1.0;

let calmLine = 'SECTOR 09 // ORBITAL TELEMETRY LOCKED';
let warpLine = 'CAUTION: HYPERDRIVE ENGAGED // WARP FACTOR 9';

document.getElementById('saturn-stage').addEventListener('click', () => {
  isWarping = !isWarping;
  const stage = document.getElementById('saturn-stage');
  const quote = document.getElementById('saturn-quote');
  const drivePill = document.getElementById('drive-pill');
  stage.classList.toggle('warping', isWarping);
  quote.textContent = isWarping ? warpLine : calmLine;
  if (drivePill) {
    drivePill.textContent = isWarping ? 'WARP' : 'NOMINAL';
    drivePill.style.color = isWarping ? '#ef4444' : '';
  }
});

function renderSaturn() {
  if (isWallpaperPaused || activeWorkspace !== '1') {
    rafId = null;
    return;
  }

  zBuffer.fill(0);
  charBuffer.fill(0);

  const halfW = WIDTH * 0.5;
  const halfH = HEIGHT * 0.5;

  // Наклон оси Сатурна (26.7 град + плавное покачивание)
  const tiltX = 0.44 + Math.sin(wobblePhase) * 0.07;
  const tiltZ = -0.32 + Math.cos(wobblePhase * 0.7) * 0.05;

  const cosTX = Math.cos(tiltX);
  const sinTX = Math.sin(tiltX);
  const cosTZ = Math.cos(tiltZ);
  const sinTZ = Math.sin(tiltZ);

  // Источник света (звезда слева-сверху-спереди)
  const lx = -0.45, ly = 0.52, lz = 0.72;

  // 1. Сфера планеты с атмосферными полосами
  const planetR = 0.86;
  for (let phi = 0; phi <= 3.1416; phi += 0.038) {
    const sinP = Math.sin(phi);
    const cosP = Math.cos(phi);
    // Сплюснутость газового гиганта у полюсов
    const y0 = cosP * planetR * 0.90;
    const bandShade = Math.sin(cosP * 14.0) * 0.08;

    for (let theta = 0; theta < 6.2832; theta += 0.038) {
      const x0 = sinP * Math.cos(theta) * planetR;
      const z0 = sinP * Math.sin(theta) * planetR;

      // Поворот планеты (X -> Z)
      const y1 = y0 * cosTX - z0 * sinTX;
      const z1 = y0 * sinTX + z0 * cosTX;
      const x2 = x0 * cosTZ - y1 * sinTZ;
      const y2 = x0 * sinTZ + y1 * cosTZ;
      const z2 = z1 + 4.3;

      if (z2 <= 0.1) continue;
      const ooz = 1 / z2;
      const xp = (halfW + 52.0 * ooz * x2) | 0;
      const yp = (halfH - 26.0 * ooz * y2) | 0;

      if (xp >= 0 && xp < WIDTH && yp >= 0 && yp < HEIGHT) {
        const idx = xp + yp * WIDTH;
        if (ooz > zBuffer[idx]) {
          zBuffer[idx] = ooz;

          // Поворот нормали для освещения
          const ny1 = cosP * cosTX - (sinP * Math.sin(theta)) * sinTX;
          const nz1 = cosP * sinTX + (sinP * Math.sin(theta)) * cosTX;
          const nx2 = (sinP * Math.cos(theta)) * cosTZ - ny1 * sinTZ;
          const ny2 = (sinP * Math.cos(theta)) * sinTZ + ny1 * cosTZ;

          const diff = Math.max(0.12, nx2 * lx + ny2 * ly + nz1 * lz + bandShade);
          charBuffer[idx] = Math.max(1, Math.min(CHARS_MAX, (diff * CHARS_MAX) | 0));
        }
      }
    }
  }

  // 2. Кольца Сатурна (внутреннее кольцо B + щель Кассини + внешнее кольцо A)
  for (let r = 1.14; r <= 1.98; r += 0.032) {
    // Щель Кассини (разрыв между кольцами)
    if (r > 1.62 && r < 1.71) continue;

    const ringDensity = r < 1.62 ? 0.78 : 0.56;
    const stepTheta = 0.024;

    for (let theta = 0; theta < 6.2832; theta += stepTheta) {
      const a = theta + spinAngle;
      const x0 = r * Math.cos(a);
      const y0 = 0;
      const z0 = r * Math.sin(a);

      const y1 = y0 * cosTX - z0 * sinTX;
      const z1 = y0 * sinTX + z0 * cosTX;
      const x2 = x0 * cosTZ - y1 * sinTZ;
      const y2 = x0 * sinTZ + y1 * cosTZ;
      const z2 = z1 + 4.3;

      if (z2 <= 0.1) continue;
      const ooz = 1 / z2;
      const xp = (halfW + 52.0 * ooz * x2) | 0;
      const yp = (halfH - 26.0 * ooz * y2) | 0;

      if (xp >= 0 && xp < WIDTH && yp >= 0 && yp < HEIGHT) {
        const idx = xp + yp * WIDTH;
        if (ooz > zBuffer[idx]) {
          zBuffer[idx] = ooz;
          // Мерцание частиц льда на кольцах при вращении
          const shimmer = Math.sin(theta * 6.0 + spinAngle * 2.0) * 0.12;
          const lum = Math.max(0.22, ringDensity + shimmer + (1.8 - z1) * 0.08);
          charBuffer[idx] = Math.max(1, Math.min(CHARS_MAX, (lum * CHARS_MAX) | 0));
        }
      }
    }
  }

  let frame = '';
  for (let row = 0; row < HEIGHT; row++) {
    const offset = row * WIDTH;
    let line = '';
    for (let col = 0; col < WIDTH; col++) {
      line += CHARS.charAt(charBuffer[offset + col]);
    }
    frame += line + '\n';
  }
  canvasEl.textContent = frame;

  const speed = (isWarping ? 0.095 : 0.024) * weSpeedMultiplier;
  spinAngle += speed;
  wobblePhase += speed * 0.45;

  rafId = requestAnimationFrame(renderSaturn);
}

rafId = requestAnimationFrame(renderSaturn);

// Системный аудиовизуализатор CAVA (36 полос через GPU transform)
const BANDS = 36;
const eqContainer = document.getElementById('cava-eq');
const barElements = Array.from({ length: BANDS }, () => {
  const bar = document.createElement('i');
  eqContainer.appendChild(bar);
  return bar;
});
const smoothedValues = new Float32Array(BANDS).fill(0.06);
let audioGain = 1.8;

const statusEl = document.getElementById('cava-status');
const peakEl = document.getElementById('cava-peak');

function handleSystemAudio(audioArray) {
  if (isWallpaperPaused || activeWorkspace !== '2' || !Array.isArray(audioArray) || audioArray.length < 128) return;

  let maxVal = 0;
  for (let i = 0; i < BANDS; i++) {
    const idx = ((i / BANDS) * 64) | 0;
    const left = Number.isFinite(audioArray[idx]) ? audioArray[idx] : 0;
    const right = Number.isFinite(audioArray[idx + 64]) ? audioArray[idx + 64] : 0;
    const raw = ((left + right) * 0.5) * audioGain;
    const target = Math.min(1.0, Math.max(0.06, raw));

    if (target > smoothedValues[i]) {
      smoothedValues[i] = target;
    } else {
      smoothedValues[i] = Math.max(0.06, smoothedValues[i] * 0.82);
    }

    barElements[i].style.transform = `scaleY(${smoothedValues[i].toFixed(3)})`;
    if (smoothedValues[i] > maxVal) maxVal = smoothedValues[i];
  }

  if (maxVal > 0.1) {
    statusEl.textContent = 'STREAM: ACTIVE';
    peakEl.textContent = `PEAK: ${Math.round(maxVal * 100)}%`;
  } else {
    statusEl.textContent = 'IDLE // SILENCE';
    peakEl.textContent = 'PEAK: 0%';
  }
}

if (window.wallpaperRegisterAudioListener) {
  window.wallpaperRegisterAudioListener(handleSystemAudio);
}

// Настройки Wallpaper Engine
window.wallpaperPropertyListener = {
  applyUserProperties: function (p) {
    if (!p) return;
    if (p.schemecolor && p.schemecolor.value) {
      const rgb = p.schemecolor.value.split(' ').map(c => Math.min(255, Math.max(0, Math.ceil(parseFloat(c) * 255))));
      if (rgb.length === 3 && rgb.every(Number.isFinite)) {
        const hex = '#' + rgb.map(x => x.toString(16).padStart(2, '0')).join('');
        setAccent(hex, `${hex}73`);
      }
    }
    if (p.startworkspace && p.startworkspace.value) {
      switchWorkspace(p.startworkspace.value);
    }
    if (p.customwallpaper !== undefined) {
      const val = (p.customwallpaper.value || '').trim();
      const layer = document.getElementById('wallpaper-layer');
      if (layer) {
        if (!val) {
          layer.style.backgroundImage = '';
        } else {
          const clean = val.replace(/\/g, '/').replace(/^file:\/\/\/+/i, '');
          layer.style.backgroundImage = `url('file:///${encodeURI(clean)}')`;
        }
      }
    }
    if (p.bgbrightness && Number.isFinite(p.bgbrightness.value)) {
      const b = Math.min(1.0, Math.max(0.05, p.bgbrightness.value / 100));
      document.documentElement.style.setProperty('--bg-brightness', b.toFixed(2));
    }
    if (p.winopacity && Number.isFinite(p.winopacity.value)) {
      const a = Math.min(1.0, Math.max(0.15, p.winopacity.value / 100));
      document.documentElement.style.setProperty('--win-alpha', a.toFixed(2));
    }
    if (p.rotationspeed && Number.isFinite(p.rotationspeed.value)) {
      weSpeedMultiplier = Math.min(5.0, Math.max(0.1, p.rotationspeed.value));
    }
    if (p.audiogain && Number.isFinite(p.audiogain.value)) {
      audioGain = Math.min(6.0, Math.max(0.1, p.audiogain.value));
    }
    if (p.ws1calm && typeof p.ws1calm.value === 'string') {
      calmLine = p.ws1calm.value;
      if (!isWarping) document.getElementById('saturn-quote').textContent = calmLine;
    }
    if (p.ws1rage && typeof p.ws1rage.value === 'string') {
      warpLine = p.ws1rage.value;
      if (isWarping) document.getElementById('saturn-quote').textContent = warpLine;
    }
    if (p.fetchhost && typeof p.fetchhost.value === 'string') {
      const parts = p.fetchhost.value.split('@');
      document.getElementById('host-user').textContent = parts[0] || '';
      document.getElementById('host-machine').textContent = parts.slice(1).join('@') || '';
    }
    if (p.fetchos && typeof p.fetchos.value === 'string') {
      document.getElementById('fetch-os-val').textContent = p.fetchos.value;
    }
    if (p.fetchwm && typeof p.fetchwm.value === 'string') {
      document.getElementById('fetch-wm-val').textContent = p.fetchwm.value;
    }
    if (p.fetchstack && typeof p.fetchstack.value === 'string') {
      document.getElementById('fetch-stack-val').textContent = p.fetchstack.value;
    }
    if (p.socialgh && typeof p.socialgh.value === 'string') {
      currentGhHandle = p.socialgh.value;
      document.getElementById('gh-handle-val').textContent = currentGhHandle;
    }
    if (p.socialtg && typeof p.socialtg.value === 'string') {
      currentTgHandle = p.socialtg.value;
      document.getElementById('tg-handle-val').textContent = currentTgHandle;
    }
  },
  setPaused: function (isPaused) {
    isWallpaperPaused = Boolean(isPaused);
    if (isWallpaperPaused) {
      stopClock();
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    } else {
      startClock();
      if (activeWorkspace === '1' && rafId === null) {
        rafId = requestAnimationFrame(renderSaturn);
      }
    }
  }
};
