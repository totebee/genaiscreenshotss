// GenAIScreenShots — Popup Script
// Full interactive popup logic

const bg = chrome.runtime;

// ─── State ────────────────────────────────────────────────────────────────────
let isPremium = false;
let isRecording = false;
let recTimerInterval = null;
let recSeconds = 0;
let isPaused = false;
let selectedFormat = 'png';
let selectedQuality = 'high';
let selectedSource = 'tab';
let currentTab = null;

// ─── Init ─────────────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', async () => {
  await initUser();
  await initCurrentTab();
  loadSettings();
  loadSchedules();
  loadHistory();
  checkRecordingStatus();
  bindEvents();
});

async function initUser() {
  try {
    const res = await bg.sendMessage({ action: 'get-user' });
    if (res && res.user) {
      isPremium = res.user.paid;
      updatePremiumUI();
    }
  } catch (e) {
    console.warn('[POPUP] User fetch failed:', e);
  }
}

async function initCurrentTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  currentTab = tab;
  if (!tab) return;

  // Page info
  const titleEl = document.getElementById('pageTitle');
  const urlEl = document.getElementById('pageUrl');
  const faviconEl = document.getElementById('pageFavicon');

  if (titleEl) titleEl.textContent = tab.title || 'Unknown page';
  if (urlEl) {
    try {
      const url = new URL(tab.url);
      urlEl.textContent = url.hostname;
    } catch { urlEl.textContent = ''; }
  }
  if (faviconEl && tab.favIconUrl) {
    const img = document.createElement('img');
    img.src = tab.favIconUrl;
    img.onerror = () => faviconEl.innerHTML = '🌐';
    faviconEl.appendChild(img);
  } else if (faviconEl) {
    faviconEl.textContent = '🌐';
  }

  // Disable on chrome:// pages
  if (tab.url && (tab.url.startsWith('chrome://') || tab.url.startsWith('chrome-extension://'))) {
    document.getElementById('captureVisibleBtn').disabled = true;
    document.getElementById('captureFullPageBtn').disabled = true;
    document.getElementById('captureRegionBtn').disabled = true;
    document.getElementById('startRecordBtn').disabled = true;
    showToast('⚠️ Cannot capture Chrome internal pages');
  }
}

function updatePremiumUI() {
  const btn = document.getElementById('premiumBtn');
  const banner = document.getElementById('premiumBanner');

  if (isPremium) {
    btn.style.color = '#f0b429';
    btn.style.background = 'rgba(240,180,41,0.15)';
    btn.title = '✅ Premium Active';
    if (banner) banner.style.display = 'none';
    // Unlock premium features
    document.querySelectorAll('.premium-feature').forEach(el => {
      el.classList.remove('locked');
    });
    document.querySelectorAll('.premium-lock').forEach(el => el.style.display = 'none');
    document.getElementById('schedulePremiumLock').style.display = 'none';
  } else {
    if (banner) banner.style.display = 'block';
    document.querySelectorAll('[data-premium="true"]').forEach(el => {
      el.classList.add('locked');
    });
  }
}

// ─── Event Binding ────────────────────────────────────────────────────────────
function bindEvents() {
  // ── Tabs ──────────────────────────────────────────────────────────────────
  document.querySelectorAll('.tab').forEach(tab => {
    tab.addEventListener('click', () => switchTab(tab.dataset.tab));
  });

  // ── Format badges ──────────────────────────────────────────────────────────
  document.querySelectorAll('.badge').forEach(badge => {
    badge.addEventListener('click', () => {
      document.querySelectorAll('.badge').forEach(b => b.classList.remove('active'));
      badge.classList.add('active');
      selectedFormat = badge.dataset.format;
    });
  });

  // ── Capture buttons ────────────────────────────────────────────────────────
  document.getElementById('captureVisibleBtn').addEventListener('click', captureVisible);
  document.getElementById('captureFullPageBtn').addEventListener('click', () => requirePremium(captureFullPage));
  document.getElementById('captureRegionBtn').addEventListener('click', () => requirePremium(captureRegion));
  document.getElementById('captureScrollingBtn').addEventListener('click', captureScrolling);

  // ── Save filename ──────────────────────────────────────────────────────────
  document.getElementById('saveFilenameBtn').addEventListener('click', saveFilenameTemplate);

  // ── Quality selectors ──────────────────────────────────────────────────────
  document.querySelectorAll('.quality-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.quality-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      selectedQuality = btn.dataset.quality;
    });
  });

  // ── Source selectors ───────────────────────────────────────────────────────
  document.getElementById('srcTab').addEventListener('click', () => selectSource('tab'));
  document.getElementById('srcDesktop').addEventListener('click', () => requirePremium(() => selectSource('desktop')));
  document.getElementById('srcWindow').addEventListener('click', () => requirePremium(() => selectSource('window')));

  // ── Recording ──────────────────────────────────────────────────────────────
  document.getElementById('startRecordBtn').addEventListener('click', toggleRecording);
  document.getElementById('stopRecBtn').addEventListener('click', stopRecording);
  document.getElementById('pauseResumeBtn').addEventListener('click', togglePauseResume);

  // ── Premium ────────────────────────────────────────────────────────────────
  document.getElementById('premiumBtn').addEventListener('click', openPaymentPage);
  document.getElementById('upgradeBannerBtn')?.addEventListener('click', openPaymentPage);
  document.getElementById('upgradeGateBtn').addEventListener('click', openPaymentPage);
  document.getElementById('closeGateBtn').addEventListener('click', closeGate);

  // ── Schedule ───────────────────────────────────────────────────────────────
  document.getElementById('scheduleType').addEventListener('change', onScheduleTypeChange);
  document.getElementById('addScheduleBtn').addEventListener('click', () => requirePremium(addSchedule));

  // ── History ────────────────────────────────────────────────────────────────
  document.getElementById('clearHistoryBtn').addEventListener('click', clearHistory);

  // ── Footer ─────────────────────────────────────────────────────────────────
  document.getElementById('openAnnotationBtn').addEventListener('click', () => requirePremium(openAnnotation));
  document.getElementById('openPDFBtn').addEventListener('click', () => requirePremium(openPDF));
  document.getElementById('openOptionsPageBtn').addEventListener('click', openOptionsPage);
  document.getElementById('settingsBtn').addEventListener('click', openOptionsPage);

  // ── Options live save ──────────────────────────────────────────────────────
  ['autoDownloadOpt', 'showNotifOpt', 'openAnnotatorOpt'].forEach(id => {
    document.getElementById(id)?.addEventListener('change', saveSettingsLive);
  });
  document.getElementById('captureDelay')?.addEventListener('change', saveSettingsLive);
}

// ─── Tab switching ────────────────────────────────────────────────────────────
function switchTab(tabId) {
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t.dataset.tab === tabId));
  document.querySelectorAll('.tab-content').forEach(c => c.classList.toggle('active', c.id === 'tab-' + tabId));
}

// ─── Capture: Visible ─────────────────────────────────────────────────────────
async function captureVisible() {
  const delay = parseInt(document.getElementById('captureDelay')?.value || '0');
  if (delay > 0) {
    showToast(`⏱ Capturing in ${delay}s...`);
    window.close();
    await sleep(delay * 1000);
  }

  showLoading('Capturing visible area...');
  try {
    const res = await bg.sendMessage({ action: 'capture-visible' });
    if (res && res.dataUrl) {
      await handleCaptureResult(res);
    } else {
      showToast('❌ Capture failed');
    }
  } catch (e) {
    showToast('❌ ' + e.message);
  } finally {
    hideLoading();
  }
}

// ─── Capture: Full Page ────────────────────────────────────────────────────────
async function captureFullPage() {
  const delay = parseInt(document.getElementById('captureDelay')?.value || '0');
  if (delay > 0) {
    showToast(`⏱ Capturing in ${delay}s...`);
    window.close();
    await sleep(delay * 1000);
    return;
  }

  showLoading('Capturing full page...');
  try {
    const res = await bg.sendMessage({ action: 'capture-fullpage' });
    if (res && res.dataUrl) {
      await handleCaptureResult(res);
    } else {
      showToast('❌ Full page capture failed');
    }
  } catch (e) {
    showToast('❌ ' + e.message);
  } finally {
    hideLoading();
  }
}

// ─── Capture: Region ──────────────────────────────────────────────────────────
async function captureRegion() {
  window.close();
  await bg.sendMessage({ action: 'capture-region' });
}

// ─── Capture: Scrolling ───────────────────────────────────────────────────────
async function captureScrolling() {
  showLoading('Scrolling capture...');
  window.close();
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab) return;

    // Ask content script for dimensions
    const dims = await chrome.tabs.sendMessage(tab.id, { action: 'get-page-dimensions' });
    if (!dims) { showToast('❌ Could not read page dimensions'); return; }

    // Ask content to do the scrolling + capture
    await chrome.tabs.sendMessage(tab.id, {
      action: 'capture-full-page-scroll',
      totalHeight: dims.totalHeight,
      viewportHeight: dims.viewportHeight
    });
  } catch (e) {
    showToast('❌ ' + (e.message || 'Scrolling capture failed'));
  } finally {
    hideLoading();
  }
}

// ─── Handle Capture Result ────────────────────────────────────────────────────
async function handleCaptureResult(res) {
  const { dataUrl, filename } = res;
  const autoDownload = document.getElementById('autoDownloadOpt')?.checked ?? true;
  const openAnnotator = document.getElementById('openAnnotatorOpt')?.checked ?? false;

  // Save to history
  await saveToHistory({ dataUrl, filename, url: currentTab?.url, title: currentTab?.title });

  if (openAnnotator && isPremium) {
    // Open annotation page with this image
    const annotationUrl = chrome.runtime.getURL('annotation/annotation.html');
    chrome.storage.local.set({ pendingAnnotation: { dataUrl, filename } }, () => {
      chrome.tabs.create({ url: annotationUrl });
    });
    showToast('✏️ Opening annotation editor...');
    return;
  }

  if (autoDownload) {
    await bg.sendMessage({ action: 'download-image', dataUrl, filename });
    showToast('✅ Saved: ' + filename);
  } else {
    // Show preview in popup
    showPreview(dataUrl, filename);
  }
}

// ─── Preview ──────────────────────────────────────────────────────────────────
function showPreview(dataUrl, filename) {
  // Mini preview at bottom
  const existing = document.getElementById('capturePreview');
  if (existing) existing.remove();

  const preview = document.createElement('div');
  preview.id = 'capturePreview';
  preview.style.cssText = `
    position:fixed; bottom:50px; left:0; right:0; z-index:50;
    padding:8px 14px;
    background: rgba(14,18,32,0.95);
    border-top: 1px solid rgba(255,255,255,0.1);
    display:flex; align-items:center; gap:10px;
  `;
  preview.innerHTML = `
    <img src="${dataUrl}" style="height:40px;width:60px;object-fit:cover;border-radius:4px;border:1px solid rgba(255,255,255,0.1)">
    <div style="flex:1;overflow:hidden">
      <div style="font-size:11px;color:rgba(255,255,255,0.8);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${filename}</div>
    </div>
    <button id="previewDownloadBtn" style="background:rgba(99,202,183,0.2);border:1px solid rgba(99,202,183,0.3);color:#63cab7;font-size:11px;padding:4px 10px;border-radius:6px;cursor:pointer">Save</button>
    <button id="previewCloseBtn" style="background:none;border:none;color:rgba(255,255,255,0.4);cursor:pointer;font-size:16px;line-height:1">×</button>
  `;
  document.getElementById('app').appendChild(preview);

  document.getElementById('previewDownloadBtn').onclick = async () => {
    await bg.sendMessage({ action: 'download-image', dataUrl, filename });
    preview.remove();
    showToast('✅ Downloaded!');
  };
  document.getElementById('previewCloseBtn').onclick = () => preview.remove();
}

// ─── Recording ────────────────────────────────────────────────────────────────
async function toggleRecording() {
  if (isRecording) {
    await stopRecording();
  } else {
    await startRecording();
  }
}

async function startRecording() {
  const tabAudio = document.getElementById('tabAudioOpt')?.checked ?? true;
  const micAudio = document.getElementById('micAudioOpt')?.checked ?? false;
  const fps = parseInt(document.getElementById('fpsSelect')?.value || '30');

  showLoading('Starting recording...');
  window.close();

  try {
    let action = 'start-tab-recording';
    if (selectedSource === 'desktop' || selectedSource === 'window') {
      action = 'start-desktop-capture';
    }

    const res = await bg.sendMessage({
      action,
      options: {
        includeTabAudio: tabAudio,
        includeMicAudio: micAudio,
        quality: selectedQuality,
        fps
      }
    });

    if (res && res.ok) {
      isRecording = true;
      startRecTimer();
      updateRecordingUI(true);
      showToast('🔴 Recording started');
    } else {
      showToast('❌ ' + (res?.error || 'Failed to start recording'));
    }
  } catch (e) {
    showToast('❌ ' + e.message);
  } finally {
    hideLoading();
  }
}

async function stopRecording() {
  showLoading('Stopping recording...');
  try {
    const res = await bg.sendMessage({ action: 'stop-recording' });
    if (res && res.ok) {
      isRecording = false;
      isPaused = false;
      stopRecTimer();
      updateRecordingUI(false);
      showToast('✅ Recording saved!');
    }
  } catch (e) {
    showToast('❌ ' + e.message);
  } finally {
    hideLoading();
  }
}

async function togglePauseResume() {
  if (!isRecording) return;
  if (!isPaused) {
    await bg.sendMessage({ target: 'offscreen', action: 'pause-recording' });
    isPaused = true;
    clearInterval(recTimerInterval);
    document.getElementById('pauseResumeBtn').innerHTML = `
      <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
        <polygon points="5 3 19 12 5 21 5 3"/>
      </svg>
    `;
    document.querySelector('.rec-dot').style.animationPlayState = 'paused';
  } else {
    await bg.sendMessage({ target: 'offscreen', action: 'resume-recording' });
    isPaused = false;
    startRecTimer();
    document.getElementById('pauseResumeBtn').innerHTML = `
      <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
        <rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/>
      </svg>
    `;
    document.querySelector('.rec-dot').style.animationPlayState = 'running';
  }
}

function updateRecordingUI(recording) {
  const status = document.getElementById('recordingStatus');
  const startBtn = document.getElementById('startRecordBtn');
  if (status) status.style.display = recording ? 'flex' : 'none';
  if (startBtn) {
    if (recording) {
      startBtn.innerHTML = `
        <div class="btn-icon"><svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><rect x="4" y="4" width="16" height="16"/></svg></div>
        Stop Recording <span class="keyboard-hint">Ctrl+Shift+X</span>
      `;
      startBtn.classList.add('stop');
    } else {
      startBtn.innerHTML = `
        <div class="btn-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="12" r="8"/></svg></div>
        Start Recording <span class="keyboard-hint">Ctrl+Shift+X</span>
      `;
      startBtn.classList.remove('stop');
    }
  }
}

function startRecTimer() {
  recTimerInterval = setInterval(() => {
    recSeconds++;
    const m = Math.floor(recSeconds / 60).toString().padStart(2, '0');
    const s = (recSeconds % 60).toString().padStart(2, '0');
    const el = document.getElementById('recTimer');
    if (el) el.textContent = `${m}:${s}`;
  }, 1000);
}

function stopRecTimer() {
  clearInterval(recTimerInterval);
  recSeconds = 0;
  const el = document.getElementById('recTimer');
  if (el) el.textContent = '00:00';
}

async function checkRecordingStatus() {
  try {
    const res = await bg.sendMessage({ action: 'get-recording-status' });
    if (res && res.isRecording) {
      isRecording = true;
      updateRecordingUI(true);
      startRecTimer();
    }
  } catch (e) {}
}

// ─── Source selector ──────────────────────────────────────────────────────────
function selectSource(src) {
  selectedSource = src;
  document.querySelectorAll('.source-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.src === src);
  });
}

// ─── Schedule ─────────────────────────────────────────────────────────────────
function onScheduleTypeChange() {
  const type = document.getElementById('scheduleType').value;
  document.getElementById('schedOnce').style.display = type === 'once' ? 'block' : 'none';
  document.getElementById('schedInterval').style.display = type === 'interval' ? 'block' : 'none';
  document.getElementById('schedDaily').style.display = type === 'daily' ? 'block' : 'none';
}

async function addSchedule() {
  const type = document.getElementById('scheduleType').value;
  const captureType = document.getElementById('schedCaptureType').value;
  const url = document.getElementById('schedUrl').value;
  const label = document.getElementById('schedLabel').value || 'Schedule';

  let schedule = { type, captureType, url, label };

  if (type === 'once') {
    const dt = document.getElementById('schedDatetime').value;
    if (!dt) { showToast('⚠️ Please set a date/time'); return; }
    schedule.timestamp = new Date(dt).getTime();
  } else if (type === 'interval') {
    const min = parseInt(document.getElementById('schedIntervalMin').value);
    if (!min || min < 1) { showToast('⚠️ Invalid interval'); return; }
    schedule.intervalMinutes = min;
    schedule.delayMinutes = 0;
  } else if (type === 'daily') {
    const t = document.getElementById('schedTime').value;
    if (!t) { showToast('⚠️ Please set a time'); return; }
    schedule.time = t;
  }

  showLoading('Adding schedule...');
  try {
    const res = await bg.sendMessage({ action: 'schedule-screenshot', schedule });
    if (res && res.ok) {
      showToast('✅ Schedule added!');
      loadSchedules();
    } else {
      showToast('❌ Failed to add schedule');
    }
  } finally {
    hideLoading();
  }
}

async function loadSchedules() {
  const res = await bg.sendMessage({ action: 'get-schedules' });
  const schedules = res?.schedules || [];
  const countEl = document.getElementById('schedCount');
  if (countEl) countEl.textContent = schedules.length;

  const list = document.getElementById('schedulesList');
  if (!list) return;

  if (schedules.length === 0) {
    list.innerHTML = `
      <div class="empty-state">
        <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.3)" stroke-width="1.5">
          <rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/>
          <line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>
        </svg>
        <p>No schedules yet</p>
      </div>
    `;
    return;
  }

  list.innerHTML = schedules.map(s => `
    <div class="schedule-item" data-alarm="${s.alarmName}">
      <div class="schedule-icon">🕐</div>
      <div class="schedule-info">
        <div class="schedule-name">${s.label || 'Schedule'}</div>
        <div class="schedule-detail">${formatScheduleDetail(s)}</div>
      </div>
      <div class="item-actions">
        <button class="icon-btn-sm delete-schedule-btn" data-alarm="${s.alarmName}" title="Delete">
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/>
          </svg>
        </button>
      </div>
    </div>
  `).join('');

  list.querySelectorAll('.delete-schedule-btn').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      const alarmName = e.currentTarget.dataset.alarm;
      await bg.sendMessage({ action: 'remove-schedule', alarmName });
      showToast('✅ Schedule removed');
      loadSchedules();
    });
  });
}

function formatScheduleDetail(s) {
  if (s.type === 'once') {
    const d = new Date(s.timestamp);
    return 'Once: ' + d.toLocaleString();
  } else if (s.type === 'interval') {
    return `Every ${s.intervalMinutes} min • ${s.captureType}`;
  } else if (s.type === 'daily') {
    return `Daily at ${s.time} • ${s.captureType}`;
  }
  return '';
}

// ─── History ──────────────────────────────────────────────────────────────────
async function saveToHistory(item) {
  try {
    const stored = await chrome.storage.local.get('history');
    const history = stored.history || [];
    history.unshift({
      id: Date.now(),
      filename: item.filename,
      url: item.url,
      title: item.title,
      thumb: item.dataUrl?.substring(0, 200) + '...',
      dataUrl: item.dataUrl,
      timestamp: Date.now()
    });
    // Keep last 20 items
    const trimmed = history.slice(0, 20);
    await chrome.storage.local.set({ history: trimmed });
  } catch (e) {}
}

async function loadHistory() {
  const stored = await chrome.storage.local.get('history');
  const history = stored.history || [];
  const list = document.getElementById('historyList');
  if (!list) return;

  if (history.length === 0) {
    list.innerHTML = `
      <div class="empty-state">
        <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.3)" stroke-width="1.5">
          <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/>
          <circle cx="12" cy="13" r="4"/>
        </svg>
        <p>No captures yet</p>
      </div>
    `;
    return;
  }

  list.innerHTML = history.map(item => `
    <div class="history-item" data-id="${item.id}">
      ${item.dataUrl ? `<img class="history-thumb" src="${item.dataUrl}" alt="${item.filename}" data-dataurl="${item.dataUrl}" data-filename="${item.filename}">` : '<div class="history-icon">📷</div>'}
      <div class="history-info">
        <div class="history-name">${item.filename}</div>
        <div class="history-detail">${new Date(item.timestamp).toLocaleString()}</div>
      </div>
      <div class="item-actions">
        <button class="icon-btn-sm redownload-btn" data-id="${item.id}" title="Download again">
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
            <polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>
          </svg>
        </button>
        <button class="icon-btn-sm delete-history-btn" data-id="${item.id}" title="Delete">
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
          </svg>
        </button>
      </div>
    </div>
  `).join('');

  list.querySelectorAll('.redownload-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      const id = parseInt(btn.dataset.id);
      const item = history.find(h => h.id === id);
      if (item) {
        await bg.sendMessage({ action: 'download-image', dataUrl: item.dataUrl, filename: item.filename });
        showToast('✅ Downloaded!');
      }
    });
  });

  list.querySelectorAll('.delete-history-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      const id = parseInt(btn.dataset.id);
      const filtered = history.filter(h => h.id !== id);
      await chrome.storage.local.set({ history: filtered });
      loadHistory();
    });
  });

  // Thumbnail click = preview
  list.querySelectorAll('.history-thumb').forEach(thumb => {
    thumb.addEventListener('click', () => {
      const dataUrl = thumb.dataset.dataurl;
      const filename = thumb.dataset.filename;
      if (dataUrl) showPreview(dataUrl, filename);
    });
  });
}

async function clearHistory() {
  await chrome.storage.local.set({ history: [] });
  loadHistory();
  showToast('✅ History cleared');
}

// ─── Settings ─────────────────────────────────────────────────────────────────
async function loadSettings() {
  const stored = await chrome.storage.sync.get('settings');
  const settings = stored.settings || {};

  const autoDownload = document.getElementById('autoDownloadOpt');
  const showNotif = document.getElementById('showNotifOpt');
  const filenameTemplate = document.getElementById('filenameTemplate');

  if (autoDownload) autoDownload.checked = settings.autoDownload !== false;
  if (showNotif) showNotif.checked = settings.showNotifications !== false;
  if (filenameTemplate) filenameTemplate.value = settings.filenameTemplate || 'GenAI_{date}_{time}';
}

async function saveSettingsLive() {
  const stored = await chrome.storage.sync.get('settings');
  const settings = stored.settings || {};
  settings.autoDownload = document.getElementById('autoDownloadOpt')?.checked ?? true;
  settings.showNotifications = document.getElementById('showNotifOpt')?.checked ?? true;
  await chrome.storage.sync.set({ settings });
}

async function saveFilenameTemplate() {
  const val = document.getElementById('filenameTemplate')?.value?.trim();
  if (!val) return;
  const stored = await chrome.storage.sync.get('settings');
  const settings = stored.settings || {};
  settings.filenameTemplate = val;
  await chrome.storage.sync.set({ settings });
  showToast('✅ Filename template saved');
}

// ─── Premium Gate ─────────────────────────────────────────────────────────────
function requirePremium(fn) {
  if (isPremium) {
    fn();
  } else {
    showGate();
  }
}

function showGate() {
  document.getElementById('premiumGate').style.display = 'flex';
}

function closeGate() {
  document.getElementById('premiumGate').style.display = 'none';
}

function openPaymentPage() {
  bg.sendMessage({ action: 'open-payment' });
}

// ─── Annotation + PDF ─────────────────────────────────────────────────────────
async function openAnnotation() {
  const annotationUrl = chrome.runtime.getURL('annotation/annotation.html');
  chrome.tabs.create({ url: annotationUrl });
}

async function openPDF() {
  const stored = await chrome.storage.local.get('history');
  const history = stored.history || [];
  if (history.length === 0) {
    showToast('⚠️ No captures to export as PDF');
    return;
  }
  const pdfUrl = chrome.runtime.getURL('annotation/annotation.html?mode=pdf');
  chrome.tabs.create({ url: pdfUrl });
}

function openOptionsPage() {
  chrome.runtime.openOptionsPage();
}

// ─── UI Helpers ───────────────────────────────────────────────────────────────
function showLoading(text = 'Working...') {
  const overlay = document.getElementById('loadingOverlay');
  const textEl = document.getElementById('loadingText');
  if (overlay) overlay.style.display = 'flex';
  if (textEl) textEl.textContent = text;
}

function hideLoading() {
  const overlay = document.getElementById('loadingOverlay');
  if (overlay) overlay.style.display = 'none';
}

let toastTimeout;
function showToast(msg) {
  let toast = document.getElementById('globalToast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'globalToast';
    toast.className = 'toast';
    document.getElementById('app').appendChild(toast);
  }
  toast.textContent = msg;
  toast.style.display = 'block';
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => { toast.style.display = 'none'; }, 2500);
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }
