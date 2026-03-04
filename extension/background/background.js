// ============================================================
// GenAIScreenShots — Background Service Worker (MV3)
// ============================================================
import { setupContextMenus, handleContextMenuClick } from './contextMenus.js';
import { handleAlarms } from './scheduler.js';

// ── ExtPay Integration ──────────────────────────────────────
// ExtPay is loaded via importScripts in the service worker
// We import it as a module-compatible shim
const EXTPAY_ID = 'screenshots'; // Your ExtensionPay ID

// ── State ───────────────────────────────────────────────────
let isRecording = false;
let offscreenDocumentCreated = false;

// ── Lifecycle ───────────────────────────────────────────────
chrome.runtime.onInstalled.addListener(async (details) => {
  console.log('[GenAIScreenShots] Installed:', details.reason);
  setupContextMenus();
  
  // Set defaults
  const defaults = {
    fileFormat: 'png',
    fileNameTemplate: 'screenshot_{date}_{time}',
    quality: 90,
    autoDownload: true,
    notifications: true,
    darkMode: false,
    annotationColor: '#ff0000',
    annotationWidth: 3,
    schedules: [],
    captureCount: 0,
    theme: 'glass-dark'
  };
  
  const existing = await chrome.storage.sync.get(Object.keys(defaults));
  const toSet = {};
  for (const [key, val] of Object.entries(defaults)) {
    if (existing[key] === undefined) toSet[key] = val;
  }
  if (Object.keys(toSet).length) await chrome.storage.sync.set(toSet);

  // Show welcome notification
  if (details.reason === 'install') {
    chrome.notifications.create('welcome', {
      type: 'basic',
      iconUrl: chrome.runtime.getURL('icons/icon128.png'),
      title: 'GenAIScreenShots Installed!',
      message: 'Click the toolbar icon to start capturing. Press Ctrl+Shift+S for full-page screenshot.',
      priority: 1
    });
  }
});

// ── Command Handler ──────────────────────────────────────────
chrome.commands.onCommand.addListener(async (command) => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab) return;

  switch (command) {
    case 'capture-fullpage':
      await captureFullPage(tab);
      break;
    case 'capture-visible':
      await captureVisible(tab);
      break;
    case 'capture-region':
      await startRegionCapture(tab);
      break;
    case 'start-recording':
      await toggleRecording(tab);
      break;
  }
});

// ── Message Router ───────────────────────────────────────────
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  handleMessage(msg, sender, sendResponse);
  return true; // Keep channel open for async
});

async function handleMessage(msg, sender, sendResponse) {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    
    switch (msg.action) {
      // ── Screenshots ──
      case 'CAPTURE_FULLPAGE':
        await captureFullPage(tab);
        sendResponse({ ok: true });
        break;
        
      case 'CAPTURE_VISIBLE':
        const dataUrl = await captureVisible(tab);
        sendResponse({ ok: true, dataUrl });
        break;
        
      case 'CAPTURE_REGION':
        await startRegionCapture(tab);
        sendResponse({ ok: true });
        break;

      case 'REGION_CAPTURED':
        // Content script sends back region data URL
        await processCapture(msg.dataUrl, 'region', tab);
        sendResponse({ ok: true });
        break;

      case 'FULLPAGE_STRIPS':
        // Content script sends stitched strips
        await stitchStripsOffscreen(msg.strips, tab);
        sendResponse({ ok: true });
        break;

      // ── Recording ──
      case 'START_RECORDING':
        const recResult = await startRecording(tab, msg.options);
        sendResponse(recResult);
        break;
        
      case 'STOP_RECORDING':
        await stopRecording();
        sendResponse({ ok: true });
        break;
        
      case 'RECORDING_DONE':
        await saveRecording(msg.blob, msg.options);
        sendResponse({ ok: true });
        break;

      // ── Payment ──
      case 'GET_USER':
        const user = await getExtPayUser();
        sendResponse({ ok: true, user });
        break;
        
      case 'OPEN_PAYMENT':
        await openPaymentPage();
        sendResponse({ ok: true });
        break;

      // ── Scheduling ──
      case 'SCHEDULE_CAPTURE':
        await scheduleCapture(msg.schedule);
        sendResponse({ ok: true });
        break;
        
      case 'GET_SCHEDULES':
        const { schedules } = await chrome.storage.sync.get('schedules');
        sendResponse({ ok: true, schedules: schedules || [] });
        break;
        
      case 'DELETE_SCHEDULE':
        await deleteSchedule(msg.id);
        sendResponse({ ok: true });
        break;

      // ── Utils ──
      case 'OPEN_EDITOR':
        await openEditor(msg.dataUrl, msg.filename);
        sendResponse({ ok: true });
        break;

      case 'DOWNLOAD_FILE':
        await downloadFile(msg.dataUrl, msg.filename);
        sendResponse({ ok: true });
        break;

      case 'NOTIFY':
        showNotification(msg.title, msg.message);
        sendResponse({ ok: true });
        break;

      default:
        sendResponse({ ok: false, error: 'Unknown action' });
    }
  } catch (err) {
    console.error('[GenAIScreenShots] Error:', err);
    sendResponse({ ok: false, error: err.message });
  }
}

// ── Full-Page Screenshot ─────────────────────────────────────
async function captureFullPage(tab) {
  if (!tab || !tab.id) throw new Error('No active tab');
  if (tab.url?.startsWith('chrome://') || tab.url?.startsWith('chrome-extension://')) {
    showNotification('Cannot Capture', 'Chrome internal pages cannot be captured.');
    return;
  }

  try {
    // Inject content script to orchestrate scrolling
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: initFullPageCapture
    });
    incrementCaptureCount();
  } catch (err) {
    console.error('Full-page capture error:', err);
    showNotification('Capture Failed', err.message);
  }
}

// This function runs IN the page (content script injection)
function initFullPageCapture() {
  window.postMessage({ type: 'GENAI_FULLPAGE_START' }, '*');
}

// ── Visible Screenshot ───────────────────────────────────────
async function captureVisible(tab) {
  if (!tab || !tab.id) throw new Error('No active tab');
  
  const dataUrl = await chrome.tabs.captureVisibleTab(tab.windowId, {
    format: 'png',
    quality: 100
  });
  
  await processCapture(dataUrl, 'visible', tab);
  return dataUrl;
}

// ── Region Capture ───────────────────────────────────────────
async function startRegionCapture(tab) {
  if (!tab || !tab.id) return;
  if (tab.url?.startsWith('chrome://')) {
    showNotification('Cannot Capture', 'Chrome internal pages cannot be captured.');
    return;
  }
  
  await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func: () => window.postMessage({ type: 'GENAI_REGION_START' }, '*')
  });
}

// ── Process & Save Capture ───────────────────────────────────
async function processCapture(dataUrl, type, tab) {
  const settings = await chrome.storage.sync.get([
    'fileNameTemplate', 'autoDownload', 'notifications', 'openEditor'
  ]);

  const filename = generateFilename(settings.fileNameTemplate || 'screenshot_{date}_{time}', type);

  if (settings.openEditor) {
    await openEditor(dataUrl, filename);
  } else if (settings.autoDownload !== false) {
    await downloadFile(dataUrl, filename + '.png');
    if (settings.notifications !== false) {
      showNotification('Screenshot Saved', `Saved as ${filename}.png`);
    }
  }

  // Also send to popup if open
  chrome.runtime.sendMessage({ action: 'NEW_CAPTURE', dataUrl, filename, type }).catch(() => {});
  incrementCaptureCount();
}

// ── Stitch Strips in Offscreen ───────────────────────────────
async function stitchStripsOffscreen(strips, tab) {
  await ensureOffscreenDocument();
  
  // Send strips to offscreen for stitching
  chrome.runtime.sendMessage({
    target: 'offscreen',
    action: 'STITCH_STRIPS',
    strips
  });
  
  // offscreen will reply with STITCH_DONE
}

// ── Recording ───────────────────────────────────────────────
async function startRecording(tab, options = {}) {
  if (isRecording) return { ok: false, error: 'Already recording' };
  if (!tab || !tab.id) return { ok: false, error: 'No active tab' };
  
  try {
    // Get media stream ID via tabCapture
    const streamId = await new Promise((resolve, reject) => {
      chrome.tabCapture.getMediaStreamId(
        { targetTabId: tab.id },
        (id) => {
          if (chrome.runtime.lastError) reject(chrome.runtime.lastError);
          else resolve(id);
        }
      );
    });

    await ensureOffscreenDocument();

    // Send to offscreen to start MediaRecorder
    await chrome.runtime.sendMessage({
      target: 'offscreen',
      action: 'START_RECORDING',
      streamId,
      options: {
        audio: options.audio !== false,
        microphone: options.microphone || false,
        format: options.format || 'webm'
      }
    });

    isRecording = true;
    
    // Update badge
    chrome.action.setBadgeText({ text: '●' });
    chrome.action.setBadgeBackgroundColor({ color: '#ff4444' });

    showNotification('Recording Started', 'Click stop in the popup or press Ctrl+Shift+E to stop.');
    return { ok: true };
  } catch (err) {
    console.error('Start recording error:', err);
    return { ok: false, error: err.message };
  }
}

async function stopRecording() {
  if (!isRecording) return;
  
  await ensureOffscreenDocument();
  await chrome.runtime.sendMessage({
    target: 'offscreen',
    action: 'STOP_RECORDING'
  });
  
  isRecording = false;
  chrome.action.setBadgeText({ text: '' });
}

async function toggleRecording(tab) {
  if (isRecording) {
    await stopRecording();
  } else {
    await startRecording(tab, {});
  }
}

async function saveRecording(blobBase64, options = {}) {
  const format = options.format || 'webm';
  const settings = await chrome.storage.sync.get(['fileNameTemplate', 'notifications']);
  const filename = generateFilename(settings.fileNameTemplate || 'recording_{date}_{time}', 'recording') + '.' + format;

  // Convert base64 to download
  const url = blobBase64; // Already a blob URL from offscreen
  await chrome.downloads.download({
    url,
    filename,
    saveAs: false
  });

  if (settings.notifications !== false) {
    showNotification('Recording Saved', `Saved as ${filename}`);
  }
}

// ── Scheduling ───────────────────────────────────────────────
async function scheduleCapture(schedule) {
  const { schedules = [] } = await chrome.storage.sync.get('schedules');
  const newSchedule = {
    ...schedule,
    id: Date.now().toString(),
    createdAt: new Date().toISOString()
  };
  schedules.push(newSchedule);
  await chrome.storage.sync.set({ schedules });

  // Create alarm
  const delayMs = new Date(schedule.nextRun).getTime() - Date.now();
  const delayMinutes = Math.max(1, Math.ceil(delayMs / 60000));
  
  chrome.alarms.create(`schedule_${newSchedule.id}`, {
    delayInMinutes: delayMinutes,
    periodInMinutes: schedule.intervalMinutes || undefined
  });
}

async function deleteSchedule(id) {
  const { schedules = [] } = await chrome.storage.sync.get('schedules');
  const updated = schedules.filter(s => s.id !== id);
  await chrome.storage.sync.set({ schedules: updated });
  chrome.alarms.clear(`schedule_${id}`);
}

// ── Alarm Handler ─────────────────────────────────────────────
chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name.startsWith('schedule_')) {
    const scheduleId = alarm.name.replace('schedule_', '');
    const { schedules = [] } = await chrome.storage.sync.get('schedules');
    const schedule = schedules.find(s => s.id === scheduleId);
    
    if (!schedule) return;

    // Open the URL and capture it
    const tab = await chrome.tabs.create({ url: schedule.url, active: false });
    
    // Wait for page load
    await new Promise(resolve => {
      const listener = (tabId, info) => {
        if (tabId === tab.id && info.status === 'complete') {
          chrome.tabs.onUpdated.removeListener(listener);
          resolve();
        }
      };
      chrome.tabs.onUpdated.addListener(listener);
      setTimeout(resolve, 10000); // Safety timeout
    });

    await new Promise(r => setTimeout(r, 2000)); // Extra wait for render
    await captureFullPage(tab);
    
    if (!schedule.keepOpen) {
      setTimeout(() => chrome.tabs.remove(tab.id), 3000);
    }
  }
});

// ── ExtensionPay ─────────────────────────────────────────────
async function getExtPayUser() {
  // ExtPay stores user info in chrome.storage.sync under 'ExtPay'
  const { ExtPay } = await chrome.storage.sync.get('ExtPay');
  return ExtPay || { paid: false, email: null, installedAt: new Date().toISOString() };
}

async function openPaymentPage() {
  chrome.tabs.create({ url: chrome.runtime.getURL('payment/payment.html') });
}

// ── Offscreen Document ───────────────────────────────────────
async function ensureOffscreenDocument() {
  if (offscreenDocumentCreated) return;
  
  const existingContexts = await chrome.runtime.getContexts({
    contextTypes: ['OFFSCREEN_DOCUMENT']
  });
  
  if (existingContexts.length > 0) {
    offscreenDocumentCreated = true;
    return;
  }
  
  await chrome.offscreen.createDocument({
    url: chrome.runtime.getURL('offscreen/offscreen.html'),
    reasons: ['USER_MEDIA', 'DISPLAY_MEDIA', 'AUDIO_PLAYBACK'],
    justification: 'Recording tab video/audio and stitching screenshot canvas'
  });
  
  offscreenDocumentCreated = true;
}

// ── Context Menus ────────────────────────────────────────────
chrome.contextMenus.onClicked.addListener(handleContextMenuClick);

// ── Utilities ────────────────────────────────────────────────
function generateFilename(template, type) {
  const now = new Date();
  const date = now.toISOString().slice(0, 10);
  const time = now.toTimeString().slice(0, 8).replace(/:/g, '-');
  return template
    .replace('{date}', date)
    .replace('{time}', time)
    .replace('{type}', type)
    .replace('{timestamp}', now.getTime());
}

async function downloadFile(url, filename) {
  return chrome.downloads.download({ url, filename, saveAs: false });
}

async function openEditor(dataUrl, filename) {
  const stored = `editor_${Date.now()}`;
  await chrome.storage.local.set({ [stored]: { dataUrl, filename } });
  chrome.tabs.create({
    url: `${chrome.runtime.getURL('editor/editor.html')}?key=${stored}`
  });
}

function showNotification(title, message) {
  chrome.notifications.create({
    type: 'basic',
    iconUrl: chrome.runtime.getURL('icons/icon128.png'),
    title: `GenAIScreenShots: ${title}`,
    message
  });
}

async function incrementCaptureCount() {
  const { captureCount = 0 } = await chrome.storage.sync.get('captureCount');
  await chrome.storage.sync.set({ captureCount: captureCount + 1 });
}

// ── Keep service worker alive (heartbeat) ────────────────────
chrome.runtime.onConnect.addListener(() => {});
