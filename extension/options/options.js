// ============================================================
// GenAIScreenShots — Options Page Controller
// ============================================================
'use strict';

const SETTINGS_KEYS = [
  'fileNameTemplate', 'fileFormat', 'quality', 'autoDownload', 'openEditor',
  'notifications', 'copyToClipboard', 'saveAs', 'scrollDelay', 'hideScrollbar',
  'highDpi', 'captureDelay', 'watermarkEnabled', 'watermarkText',
  'videoBitrate', 'recordFormat', 'defaultTabAudio', 'defaultMicrophone',
  'maxRecordDuration'
];

document.addEventListener('DOMContentLoaded', async () => {
  setupNavigation();
  await loadSettings();
  setupSaveHandler();
  setupDangerButtons();
  await loadAccountInfo();
});

// ── Navigation ────────────────────────────────────────────────
function setupNavigation() {
  document.querySelectorAll('.nav-item').forEach(item => {
    item.addEventListener('click', (e) => {
      e.preventDefault();
      const sectionId = item.dataset.section;

      document.querySelectorAll('.nav-item').forEach(i => i.classList.remove('active'));
      document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));

      item.classList.add('active');
      document.getElementById('section-' + sectionId)?.classList.add('active');
    });
  });
}

// ── Load Settings ─────────────────────────────────────────────
async function loadSettings() {
  const data = await chrome.storage.sync.get(SETTINGS_KEYS);

  setInputValue('fileNameTemplate', data.fileNameTemplate || 'screenshot_{date}_{time}');
  setSelectValue('fileFormat', data.fileFormat || 'png');
  setRangeValue('quality', data.quality ?? 90);
  setCheckbox('autoDownload', data.autoDownload !== false);
  setCheckbox('openEditor', data.openEditor || false);
  setCheckbox('notifications', data.notifications !== false);
  setCheckbox('copyToClipboard', data.copyToClipboard || false);
  setCheckbox('saveAs', data.saveAs || false);
  setInputValue('scrollDelay', data.scrollDelay || 120);
  setCheckbox('hideScrollbar', data.hideScrollbar !== false);
  setCheckbox('highDpi', data.highDpi !== false);
  setSelectValue('captureDelay', data.captureDelay || 0);
  setCheckbox('watermarkEnabled', data.watermarkEnabled || false);
  setInputValue('watermarkText', data.watermarkText || '');
  setSelectValue('videoBitrate', data.videoBitrate || 5000000);
  setSelectValue('recordFormat', data.recordFormat || 'webm');
  setCheckbox('defaultTabAudio', data.defaultTabAudio !== false);
  setCheckbox('defaultMicrophone', data.defaultMicrophone || false);
  setInputValue('maxRecordDuration', data.maxRecordDuration || 30);
}

function setInputValue(id, val) {
  const el = document.getElementById(id);
  if (el) el.value = val;
}

function setSelectValue(id, val) {
  const el = document.getElementById(id);
  if (el) el.value = val;
}

function setCheckbox(id, val) {
  const el = document.getElementById(id);
  if (el) el.checked = val;
}

function setRangeValue(id, val) {
  const el = document.getElementById(id);
  if (el) {
    el.value = val;
    const displayEl = document.getElementById(id + 'Display');
    if (displayEl) displayEl.textContent = val + '%';
    el.addEventListener('input', () => {
      if (displayEl) displayEl.textContent = el.value + '%';
    });
  }
}

// ── Save Settings ─────────────────────────────────────────────
function setupSaveHandler() {
  document.getElementById('saveBtn')?.addEventListener('click', saveSettings);
}

async function saveSettings() {
  const settings = {
    fileNameTemplate: document.getElementById('fileNameTemplate')?.value || 'screenshot_{date}_{time}',
    fileFormat: document.getElementById('fileFormat')?.value || 'png',
    quality: parseInt(document.getElementById('quality')?.value || 90),
    autoDownload: document.getElementById('autoDownload')?.checked || false,
    openEditor: document.getElementById('openEditor')?.checked || false,
    notifications: document.getElementById('notifications')?.checked !== false,
    copyToClipboard: document.getElementById('copyToClipboard')?.checked || false,
    saveAs: document.getElementById('saveAs')?.checked || false,
    scrollDelay: parseInt(document.getElementById('scrollDelay')?.value || 120),
    hideScrollbar: document.getElementById('hideScrollbar')?.checked !== false,
    highDpi: document.getElementById('highDpi')?.checked !== false,
    captureDelay: parseInt(document.getElementById('captureDelay')?.value || 0),
    watermarkEnabled: document.getElementById('watermarkEnabled')?.checked || false,
    watermarkText: document.getElementById('watermarkText')?.value || '',
    videoBitrate: parseInt(document.getElementById('videoBitrate')?.value || 5000000),
    recordFormat: document.getElementById('recordFormat')?.value || 'webm',
    defaultTabAudio: document.getElementById('defaultTabAudio')?.checked !== false,
    defaultMicrophone: document.getElementById('defaultMicrophone')?.checked || false,
    maxRecordDuration: parseInt(document.getElementById('maxRecordDuration')?.value || 30)
  };

  await chrome.storage.sync.set(settings);
  
  const statusEl = document.getElementById('saveStatus');
  if (statusEl) {
    statusEl.textContent = '✓ Settings saved!';
    setTimeout(() => { statusEl.textContent = ''; }, 3000);
  }
}

// ── Danger Buttons ────────────────────────────────────────────
function setupDangerButtons() {
  document.getElementById('clearHistoryBtn')?.addEventListener('click', async () => {
    if (confirm('Clear all capture history?')) {
      await chrome.storage.local.set({ captureHistory: [] });
      alert('History cleared.');
    }
  });

  document.getElementById('clearAllBtn')?.addEventListener('click', async () => {
    if (confirm('Reset ALL settings to defaults? This cannot be undone.')) {
      await chrome.storage.sync.clear();
      await chrome.storage.local.clear();
      location.reload();
    }
  });

  document.getElementById('upgradeBtn')?.addEventListener('click', () => {
    chrome.tabs.create({ url: chrome.runtime.getURL('payment/payment.html') });
  });
}

// ── Account Info ──────────────────────────────────────────────
async function loadAccountInfo() {
  try {
    const result = await chrome.runtime.sendMessage({ action: 'GET_USER' });
    const user = result?.user;
    
    if (user) {
      const planEl = document.querySelector('.account-plan');
      const emailEl = document.getElementById('accountEmail');
      const upgradeBtn = document.querySelector('.upgrade-cta');
      
      if (user.paid) {
        if (planEl) planEl.textContent = 'Pro Plan ✦';
        if (emailEl) emailEl.textContent = user.email || 'Pro subscriber';
        if (upgradeBtn) { upgradeBtn.textContent = '✓ Active Pro'; upgradeBtn.disabled = true; }
      } else {
        if (emailEl) emailEl.textContent = user.email || 'Free user';
      }
    }
  } catch (e) {
    console.log('Account info:', e.message);
  }
}
