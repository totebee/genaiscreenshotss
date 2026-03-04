// ============================================================
// GenAIScreenShots — Content Script
// Handles: Full-page scroll capture, region selection overlay
// ============================================================
(function () {
  'use strict';

  if (window.__genaiInitialized) return;
  window.__genaiInitialized = true;

  // ── State ──────────────────────────────────────────────────
  let isCapturingRegion = false;
  let isCapturingFullPage = false;
  let regionOverlay = null;
  let regionStart = null;
  let regionBox = null;

  // ── Message Listener (from background) ────────────────────
  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (msg.action === 'PING') {
      sendResponse({ ok: true });
    }
    return true;
  });

  // ── postMessage Listener (from injected scripts) ──────────
  window.addEventListener('message', async (event) => {
    if (event.source !== window) return;

    switch (event.data?.type) {
      case 'GENAI_FULLPAGE_START':
        if (!isCapturingFullPage) startFullPageCapture();
        break;
      case 'GENAI_REGION_START':
        if (!isCapturingRegion) startRegionCapture();
        break;
    }
  });

  // ══════════════════════════════════════════════════════════
  // FULL PAGE SCREENSHOT
  // Uses scroll + captureVisibleTab stitching approach
  // ══════════════════════════════════════════════════════════
  async function startFullPageCapture() {
    isCapturingFullPage = true;
    
    showCaptureIndicator('Capturing full page...');
    
    const originalScrollX = window.scrollX;
    const originalScrollY = window.scrollY;
    const originalOverflow = document.documentElement.style.overflow;

    // Get full dimensions
    const fullWidth = Math.max(
      document.body.scrollWidth,
      document.documentElement.scrollWidth,
      document.body.offsetWidth,
      document.documentElement.offsetWidth
    );
    const fullHeight = Math.max(
      document.body.scrollHeight,
      document.documentElement.scrollHeight,
      document.body.offsetHeight,
      document.documentElement.offsetHeight
    );

    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;

    // Temporarily hide scrollbars
    document.documentElement.style.overflow = 'hidden';

    const strips = [];
    let scrollY = 0;

    try {
      while (scrollY < fullHeight) {
        window.scrollTo(0, scrollY);
        await new Promise(r => setTimeout(r, 120)); // Wait for render

        const result = await chrome.runtime.sendMessage({ action: 'CAPTURE_VISIBLE' });
        if (result?.dataUrl) {
          const remainingHeight = fullHeight - scrollY;
          strips.push({
            dataUrl: result.dataUrl,
            scrollY,
            viewportHeight: Math.min(viewportHeight, remainingHeight),
            fullHeight
          });
        }

        scrollY += viewportHeight;
        updateCaptureIndicator(`Capturing... ${Math.min(100, Math.round((scrollY / fullHeight) * 100))}%`);
      }

      // Restore scroll position
      document.documentElement.style.overflow = originalOverflow;
      window.scrollTo(originalScrollX, originalScrollY);

      hideCaptureIndicator();

      if (strips.length === 0) throw new Error('No strips captured');

      // Stitch on the page
      await stitchStripsOnPage(strips, fullWidth, fullHeight, viewportWidth, viewportHeight);

    } catch (err) {
      document.documentElement.style.overflow = originalOverflow;
      window.scrollTo(originalScrollX, originalScrollY);
      hideCaptureIndicator();
      console.error('[GenAI] Full page error:', err);
      chrome.runtime.sendMessage({ action: 'NOTIFY', title: 'Capture Error', message: err.message });
    } finally {
      isCapturingFullPage = false;
    }
  }

  async function stitchStripsOnPage(strips, fullWidth, fullHeight, vpW, vpH) {
    const canvas = document.createElement('canvas');
    canvas.width = fullWidth;
    canvas.height = fullHeight;
    const ctx = canvas.getContext('2d');

    for (const strip of strips) {
      const img = await loadImage(strip.dataUrl);
      const srcH = Math.min(vpH, strip.fullHeight - strip.scrollY);
      ctx.drawImage(img, 0, 0, vpW, srcH, 0, strip.scrollY, fullWidth, srcH * (fullWidth / vpW));
    }

    const dataUrl = canvas.toDataURL('image/png', 1.0);
    
    // Send stitched result to background
    chrome.runtime.sendMessage({
      action: 'REGION_CAPTURED',
      dataUrl,
      type: 'fullpage'
    });
  }

  // ══════════════════════════════════════════════════════════
  // REGION SELECTION
  // ══════════════════════════════════════════════════════════
  function startRegionCapture() {
    isCapturingRegion = true;
    createRegionOverlay();
  }

  function createRegionOverlay() {
    // Backdrop
    regionOverlay = document.createElement('div');
    regionOverlay.id = '__genai_region_overlay';
    Object.assign(regionOverlay.style, {
      position: 'fixed',
      top: '0',
      left: '0',
      width: '100vw',
      height: '100vh',
      zIndex: '2147483646',
      cursor: 'crosshair',
      background: 'rgba(0,0,0,0.35)',
      userSelect: 'none'
    });

    // Instruction tooltip
    const tip = document.createElement('div');
    Object.assign(tip.style, {
      position: 'absolute',
      top: '20px',
      left: '50%',
      transform: 'translateX(-50%)',
      background: 'rgba(15,15,25,0.9)',
      backdropFilter: 'blur(12px)',
      color: '#fff',
      padding: '10px 22px',
      borderRadius: '100px',
      fontSize: '14px',
      fontFamily: 'system-ui, sans-serif',
      fontWeight: '500',
      border: '1px solid rgba(255,255,255,0.15)',
      pointerEvents: 'none',
      letterSpacing: '0.3px'
    });
    tip.textContent = 'Click and drag to select region  ·  ESC to cancel';
    regionOverlay.appendChild(tip);

    // Selection box
    regionBox = document.createElement('div');
    Object.assign(regionBox.style, {
      position: 'absolute',
      border: '2px solid #6ee7f7',
      boxShadow: '0 0 0 2000px rgba(0,0,0,0.4), 0 0 20px rgba(110,231,247,0.5)',
      display: 'none',
      pointerEvents: 'none'
    });
    regionOverlay.appendChild(regionBox);

    // Dimension label
    const dimLabel = document.createElement('div');
    dimLabel.id = '__genai_dim_label';
    Object.assign(dimLabel.style, {
      position: 'absolute',
      background: 'rgba(15,15,25,0.85)',
      backdropFilter: 'blur(8px)',
      color: '#6ee7f7',
      padding: '3px 8px',
      borderRadius: '4px',
      fontSize: '12px',
      fontFamily: 'monospace',
      display: 'none',
      pointerEvents: 'none',
      zIndex: '2147483647'
    });
    regionOverlay.appendChild(dimLabel);

    document.body.appendChild(regionOverlay);

    // Events
    regionOverlay.addEventListener('mousedown', onRegionMouseDown);
    regionOverlay.addEventListener('mousemove', onRegionMouseMove);
    regionOverlay.addEventListener('mouseup', onRegionMouseUp);
    document.addEventListener('keydown', onRegionKeyDown);
  }

  function onRegionMouseDown(e) {
    e.preventDefault();
    regionStart = { x: e.clientX, y: e.clientY };
    regionBox.style.display = 'block';
    updateRegionBox(e.clientX, e.clientY, e.clientX, e.clientY);
  }

  function onRegionMouseMove(e) {
    if (!regionStart) return;
    updateRegionBox(regionStart.x, regionStart.y, e.clientX, e.clientY);

    const w = Math.abs(e.clientX - regionStart.x);
    const h = Math.abs(e.clientY - regionStart.y);
    const dimLabel = document.getElementById('__genai_dim_label');
    if (dimLabel) {
      dimLabel.textContent = `${Math.round(w)} × ${Math.round(h)}`;
      dimLabel.style.display = 'block';
      dimLabel.style.left = (Math.min(regionStart.x, e.clientX) + w / 2 - 30) + 'px';
      dimLabel.style.top = (Math.min(regionStart.y, e.clientY) - 24) + 'px';
    }
  }

  async function onRegionMouseUp(e) {
    if (!regionStart) return;
    
    const x1 = Math.min(regionStart.x, e.clientX);
    const y1 = Math.min(regionStart.y, e.clientY);
    const x2 = Math.max(regionStart.x, e.clientX);
    const y2 = Math.max(regionStart.y, e.clientY);

    const width = x2 - x1;
    const height = y2 - y1;

    if (width < 10 || height < 10) {
      cleanupRegion();
      return;
    }

    // Hide overlay briefly for clean capture
    regionOverlay.style.display = 'none';
    await new Promise(r => setTimeout(r, 100));

    // Capture visible area
    const result = await chrome.runtime.sendMessage({ action: 'CAPTURE_VISIBLE' });
    regionOverlay.style.display = '';
    cleanupRegion();

    if (!result?.dataUrl) return;

    // Crop using canvas
    const dpr = window.devicePixelRatio || 1;
    const canvas = document.createElement('canvas');
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    const ctx = canvas.getContext('2d');

    const img = await loadImage(result.dataUrl);
    ctx.drawImage(img, x1 * dpr, y1 * dpr, width * dpr, height * dpr, 0, 0, canvas.width, canvas.height);

    const croppedDataUrl = canvas.toDataURL('image/png', 1.0);
    chrome.runtime.sendMessage({ action: 'REGION_CAPTURED', dataUrl: croppedDataUrl, type: 'region' });
  }

  function onRegionKeyDown(e) {
    if (e.key === 'Escape') cleanupRegion();
  }

  function updateRegionBox(x1, y1, x2, y2) {
    const left = Math.min(x1, x2);
    const top = Math.min(y1, y2);
    const width = Math.abs(x2 - x1);
    const height = Math.abs(y2 - y1);

    Object.assign(regionBox.style, {
      left: left + 'px',
      top: top + 'px',
      width: width + 'px',
      height: height + 'px'
    });
  }

  function cleanupRegion() {
    if (regionOverlay) {
      regionOverlay.removeEventListener('mousedown', onRegionMouseDown);
      regionOverlay.removeEventListener('mousemove', onRegionMouseMove);
      regionOverlay.removeEventListener('mouseup', onRegionMouseUp);
      regionOverlay.remove();
      regionOverlay = null;
    }
    document.removeEventListener('keydown', onRegionKeyDown);
    regionStart = null;
    regionBox = null;
    isCapturingRegion = false;
  }

  // ══════════════════════════════════════════════════════════
  // CAPTURE INDICATOR UI
  // ══════════════════════════════════════════════════════════
  let captureIndicator = null;

  function showCaptureIndicator(text) {
    captureIndicator = document.createElement('div');
    captureIndicator.id = '__genai_capture_indicator';
    Object.assign(captureIndicator.style, {
      position: 'fixed',
      top: '20px',
      right: '20px',
      zIndex: '2147483647',
      background: 'rgba(10,10,20,0.9)',
      backdropFilter: 'blur(16px)',
      color: '#fff',
      padding: '12px 20px',
      borderRadius: '12px',
      fontSize: '14px',
      fontFamily: 'system-ui, sans-serif',
      fontWeight: '500',
      border: '1px solid rgba(255,255,255,0.12)',
      display: 'flex',
      alignItems: 'center',
      gap: '10px',
      boxShadow: '0 8px 32px rgba(0,0,0,0.3)'
    });
    
    const spinner = document.createElement('div');
    Object.assign(spinner.style, {
      width: '16px',
      height: '16px',
      border: '2px solid rgba(110,231,247,0.3)',
      borderTop: '2px solid #6ee7f7',
      borderRadius: '50%',
      animation: 'genai-spin 0.8s linear infinite'
    });
    
    if (!document.getElementById('__genai_styles')) {
      const style = document.createElement('style');
      style.id = '__genai_styles';
      style.textContent = `
        @keyframes genai-spin { to { transform: rotate(360deg); } }
        @keyframes genai-pulse { 0%,100% { opacity:1; } 50% { opacity:0.5; } }
      `;
      document.head.appendChild(style);
    }

    const label = document.createElement('span');
    label.id = '__genai_indicator_text';
    label.textContent = text;

    captureIndicator.appendChild(spinner);
    captureIndicator.appendChild(label);
    document.body.appendChild(captureIndicator);
  }

  function updateCaptureIndicator(text) {
    const el = document.getElementById('__genai_indicator_text');
    if (el) el.textContent = text;
  }

  function hideCaptureIndicator() {
    if (captureIndicator) {
      captureIndicator.remove();
      captureIndicator = null;
    }
  }

  // ── Utils ──────────────────────────────────────────────────
  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = src;
    });
  }

})();
