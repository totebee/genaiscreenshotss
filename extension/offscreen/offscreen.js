// ============================================================
// GenAIScreenShots — Offscreen Document
// Handles: MediaRecorder (tab recording) + Canvas stitching
// ============================================================

let mediaRecorder = null;
let recordedChunks = [];
let stream = null;

// ── Message Router ───────────────────────────────────────────
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.target !== 'offscreen') return;

  switch (msg.action) {
    case 'START_RECORDING':
      startRecording(msg.streamId, msg.options).then(sendResponse);
      return true;

    case 'STOP_RECORDING':
      stopRecording().then(sendResponse);
      return true;

    case 'STITCH_STRIPS':
      stitchStrips(msg.strips).then(sendResponse);
      return true;
  }
});

// ── Tab Recording ────────────────────────────────────────────
async function startRecording(streamId, options = {}) {
  try {
    // Get media stream from streamId (tabCapture)
    const constraints = {
      video: {
        mandatory: {
          chromeMediaSource: 'tab',
          chromeMediaSourceId: streamId
        }
      },
      audio: options.audio ? {
        mandatory: {
          chromeMediaSource: 'tab',
          chromeMediaSourceId: streamId
        }
      } : false
    };

    stream = await navigator.mediaDevices.getUserMedia(constraints);

    // Add microphone track if requested
    if (options.microphone) {
      try {
        const micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const micTrack = micStream.getAudioTracks()[0];
        if (micTrack) stream.addTrack(micTrack);
      } catch (e) {
        console.warn('Microphone not available:', e);
      }
    }

    recordedChunks = [];
    
    const mimeType = getSupportedMimeType(options.format);
    mediaRecorder = new MediaRecorder(stream, {
      mimeType,
      videoBitsPerSecond: 5000000 // 5 Mbps
    });

    mediaRecorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) {
        recordedChunks.push(e.data);
      }
    };

    mediaRecorder.onstop = async () => {
      const blob = new Blob(recordedChunks, { type: mimeType });
      const blobUrl = URL.createObjectURL(blob);
      
      // Send to background for download
      chrome.runtime.sendMessage({
        action: 'RECORDING_DONE',
        blob: blobUrl,
        options: { format: mimeType.includes('mp4') ? 'mp4' : 'webm' }
      });

      // Stop all tracks
      if (stream) {
        stream.getTracks().forEach(t => t.stop());
        stream = null;
      }
      recordedChunks = [];
    };

    mediaRecorder.start(1000); // 1 second chunks
    return { ok: true };
  } catch (err) {
    console.error('Offscreen: Start recording error:', err);
    return { ok: false, error: err.message };
  }
}

async function stopRecording() {
  if (mediaRecorder && mediaRecorder.state !== 'inactive') {
    mediaRecorder.stop();
  }
  return { ok: true };
}

function getSupportedMimeType(preferredFormat) {
  const types = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
    'video/mp4',
    ''
  ];
  for (const type of types) {
    if (!type || MediaRecorder.isTypeSupported(type)) return type || 'video/webm';
  }
  return 'video/webm';
}

// ── Canvas Stitching ─────────────────────────────────────────
async function stitchStrips(strips) {
  try {
    if (!strips || strips.length === 0) return { ok: false, error: 'No strips' };

    // Load first image to get width
    const firstImg = await loadImage(strips[0]);
    const totalHeight = strips.reduce((acc, _, i) => acc + 0, 0);

    // Load all images first to compute total height
    const images = await Promise.all(strips.map(loadImage));
    const height = images.reduce((h, img) => h + img.height, 0);
    const width = images[0].width;

    const canvas = document.getElementById('stitch-canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');

    let y = 0;
    for (const img of images) {
      ctx.drawImage(img, 0, y);
      y += img.height;
    }

    const dataUrl = canvas.toDataURL('image/png', 1.0);
    
    // Send to background
    chrome.runtime.sendMessage({
      action: 'STITCH_DONE',
      dataUrl
    });

    return { ok: true };
  } catch (err) {
    console.error('Offscreen: Stitch error:', err);
    return { ok: false, error: err.message };
  }
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

// ── Listen for STITCH_DONE response from background ─────────
chrome.runtime.onMessage.addListener((msg) => {
  if (msg.action === 'STITCH_DONE') {
    // background handles it
  }
});
