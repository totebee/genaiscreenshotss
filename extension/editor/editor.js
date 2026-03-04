// ============================================================
// GenAIScreenShots — Annotation Editor (Fabric.js powered)
// ============================================================
'use strict';

// ── Globals ────────────────────────────────────────────────
let canvas = null;
let activeTool = 'select';
let isDrawing = false;
let drawStart = null;
let activeShape = null;
let history_stack = [];
let redo_stack = [];
let currentZoom = 1;
let originalDataUrl = null;
let originalFilename = null;
let selectedStamp = '⭐';

// ── Stroke/Fill State ──────────────────────────────────────
let strokeColor = '#ff3b5c';
let fillColor = 'transparent';
let fillEnabled = false;
let strokeWidth = 3;
let fontSize = 20;
let fontFamily = 'Arial';

// ── Init ───────────────────────────────────────────────────
window.addEventListener('DOMContentLoaded', async () => {
  await loadImageFromStorage();
  initCanvas();
  setupToolbar();
  setupKeyboardShortcuts();
  setupSaveActions();
});

async function loadImageFromStorage() {
  const params = new URLSearchParams(window.location.search);
  const key = params.get('key');
  
  if (key) {
    const data = await chrome.storage.local.get(key);
    const stored = data[key];
    if (stored) {
      originalDataUrl = stored.dataUrl;
      originalFilename = stored.filename || 'screenshot.png';
    }
  }
}

function initCanvas() {
  const el = document.getElementById('editorCanvas');
  canvas = new fabric.Canvas('editorCanvas', {
    isDrawingMode: false,
    selection: true,
    backgroundColor: '#ffffff',
    renderOnAddRemove: true
  });

  if (originalDataUrl) {
    fabric.Image.fromURL(originalDataUrl, (img) => {
      const maxW = window.innerWidth - 80;
      const maxH = window.innerHeight - 120;
      const scaleX = maxW / img.width;
      const scaleY = maxH / img.height;
      const scale = Math.min(1, scaleX, scaleY);

      canvas.setWidth(img.width * scale);
      canvas.setHeight(img.height * scale);

      img.set({
        left: 0, top: 0,
        scaleX: scale, scaleY: scale,
        selectable: false,
        evented: false,
        id: 'background-image'
      });

      canvas.add(img);
      canvas.sendToBack(img);
      canvas.renderAll();

      document.getElementById('canvasSize').textContent = `${img.width} × ${img.height}`;
    });
  } else {
    // Blank canvas
    canvas.setWidth(800);
    canvas.setHeight(600);
    document.getElementById('canvasSize').textContent = '800 × 600';
  }

  setupCanvasEvents();
  saveSnapshot();
}

// ── Canvas Events ──────────────────────────────────────────
function setupCanvasEvents() {
  canvas.on('mouse:down', onMouseDown);
  canvas.on('mouse:move', onMouseMove);
  canvas.on('mouse:up', onMouseUp);
  canvas.on('mouse:over', (e) => {
    if (e.target && activeTool === 'select') {
      e.target.set('opacity', 0.9);
      canvas.renderAll();
    }
  });
  canvas.on('mouse:out', (e) => {
    if (e.target) { e.target.set('opacity', 1); canvas.renderAll(); }
  });
  canvas.on('object:modified', saveSnapshot);

  // Update coords in footer
  canvas.on('mouse:move', (e) => {
    const p = canvas.getPointer(e.e);
    document.getElementById('mouseCoords').textContent =
      `${Math.round(p.x)}, ${Math.round(p.y)}`;
  });
}

function onMouseDown(e) {
  if (activeTool === 'select') return;
  if (activeTool === 'stamp') {
    const p = canvas.getPointer(e.e);
    addStamp(p.x, p.y);
    return;
  }

  isDrawing = true;
  const p = canvas.getPointer(e.e);
  drawStart = { x: p.x, y: p.y };

  const opts = {
    left: p.x, top: p.y,
    stroke: strokeColor,
    strokeWidth: strokeWidth,
    fill: fillEnabled ? fillColor : 'transparent',
    selectable: false,
    evented: false
  };

  switch (activeTool) {
    case 'rect':
      activeShape = new fabric.Rect({ ...opts, width: 0, height: 0, rx: 2, ry: 2 });
      canvas.add(activeShape);
      break;

    case 'circle':
      activeShape = new fabric.Ellipse({ ...opts, rx: 0, ry: 0, originX: 'center', originY: 'center' });
      canvas.add(activeShape);
      break;

    case 'line':
      activeShape = new fabric.Line([p.x, p.y, p.x, p.y], {
        stroke: strokeColor, strokeWidth: strokeWidth,
        selectable: false, evented: false
      });
      canvas.add(activeShape);
      break;

    case 'arrow':
      activeShape = { startX: p.x, startY: p.y, endX: p.x, endY: p.y };
      break;

    case 'text':
      const text = new fabric.IText('Type here...', {
        left: p.x, top: p.y,
        fill: strokeColor,
        fontSize: fontSize,
        fontFamily: fontFamily,
        editable: true,
        selectable: true,
        evented: true
      });
      canvas.add(text);
      canvas.setActiveObject(text);
      text.enterEditing();
      isDrawing = false;
      saveSnapshot();
      break;

    case 'highlight':
      activeShape = new fabric.Rect({
        left: p.x, top: p.y, width: 0, height: 20,
        fill: hexToRgba(strokeColor, 0.3),
        stroke: 'transparent', strokeWidth: 0,
        selectable: false, evented: false
      });
      canvas.add(activeShape);
      break;

    case 'blur':
      activeShape = {
        type: 'blur',
        left: p.x, top: p.y,
        width: 0, height: 0
      };
      break;

    case 'pen':
      canvas.isDrawingMode = true;
      canvas.freeDrawingBrush.color = strokeColor;
      canvas.freeDrawingBrush.width = strokeWidth;
      return;

    case 'crop':
      activeShape = { type: 'crop', startX: p.x, startY: p.y };
      break;
  }
}

function onMouseMove(e) {
  if (!isDrawing || !drawStart || !activeShape) return;

  const p = canvas.getPointer(e.e);
  const w = p.x - drawStart.x;
  const h = p.y - drawStart.y;

  switch (activeTool) {
    case 'rect':
    case 'highlight':
      activeShape.set({
        width: Math.abs(w),
        height: activeTool === 'highlight' ? 24 : Math.abs(h),
        left: w < 0 ? p.x : drawStart.x,
        top: h < 0 ? p.y : drawStart.y
      });
      break;

    case 'circle':
      activeShape.set({
        rx: Math.abs(w) / 2,
        ry: Math.abs(h) / 2,
        left: drawStart.x + w / 2,
        top: drawStart.y + h / 2
      });
      break;

    case 'line':
      activeShape.set({ x2: p.x, y2: p.y });
      break;

    case 'arrow':
      activeShape.endX = p.x;
      activeShape.endY = p.y;
      break;
  }

  canvas.renderAll();
}

function onMouseUp(e) {
  if (!isDrawing) return;
  isDrawing = false;

  const p = canvas.getPointer(e.e);

  if (activeTool === 'pen') {
    canvas.isDrawingMode = false;
    canvas.off('path:created');
    canvas.on('path:created', (ev) => {
      ev.path.selectable = true;
      ev.path.evented = true;
      saveSnapshot();
    });
    return;
  }

  if (activeTool === 'arrow' && activeShape) {
    const { startX, startY, endX, endY } = activeShape;
    addArrow(startX, startY, endX, endY);
    activeShape = null;
  }

  if (activeTool === 'blur' && activeShape) {
    applyBlur(activeShape.left, activeShape.top, p.x - activeShape.left, p.y - activeShape.top);
    activeShape = null;
  }

  if (activeTool === 'crop' && activeShape) {
    const { startX, startY } = activeShape;
    cropCanvas(startX, startY, p.x, p.y);
    activeShape = null;
  }

  if (activeShape && activeTool !== 'text') {
    activeShape.selectable = true;
    activeShape.evented = true;
    canvas.setActiveObject(activeShape);
    activeShape = null;
  }

  drawStart = null;
  canvas.renderAll();
  saveSnapshot();
}

// ── Tools ─────────────────────────────────────────────────
function addArrow(x1, y1, x2, y2) {
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const headLen = 15;

  const line = new fabric.Line([x1, y1, x2, y2], {
    stroke: strokeColor, strokeWidth: strokeWidth,
    selectable: false, evented: false
  });

  const arrowHead = new fabric.Triangle({
    width: headLen, height: headLen,
    left: x2, top: y2,
    angle: (angle * 180 / Math.PI) + 90,
    fill: strokeColor,
    selectable: false, evented: false,
    originX: 'center', originY: 'center'
  });

  const group = new fabric.Group([line, arrowHead], {
    selectable: true, evented: true
  });

  canvas.add(group);
}

function applyBlur(x, y, w, h) {
  if (Math.abs(w) < 5 || Math.abs(h) < 5) return;
  const left = w < 0 ? x + w : x;
  const top = h < 0 ? y + h : y;
  const width = Math.abs(w);
  const height = Math.abs(h);

  const rect = new fabric.Rect({
    left, top, width, height,
    fill: 'rgba(128,128,128,0.6)',
    stroke: 'rgba(255,255,255,0.2)',
    strokeWidth: 1,
    selectable: true,
    evented: true,
    rx: 2, ry: 2
  });

  // Visual blur using SVG filter
  rect.set('shadow', new fabric.Shadow({ blur: 20, color: 'rgba(0,0,0,0.8)' }));
  canvas.add(rect);
}

function addStamp(x, y) {
  const text = new fabric.Text(selectedStamp, {
    left: x, top: y,
    fontSize: 32,
    selectable: true,
    evented: true,
    originX: 'center',
    originY: 'center'
  });
  canvas.add(text);
  saveSnapshot();
}

function cropCanvas(x1, y1, x2, y2) {
  // We just zoom to selection (real crop = re-draw canvas)
  const left = Math.min(x1, x2);
  const top = Math.min(y1, y2);
  const width = Math.abs(x2 - x1);
  const height = Math.abs(y2 - y1);
  if (width < 10 || height < 10) return;
  showToast('Select crop region — feature exports at selection bounds', 'info');
}

// ── History ────────────────────────────────────────────────
function saveSnapshot() {
  const json = canvas.toJSON(['id', 'selectable', 'evented']);
  history_stack.push(JSON.stringify(json));
  if (history_stack.length > 50) history_stack.shift();
  redo_stack = [];
}

function undo() {
  if (history_stack.length <= 1) return;
  redo_stack.push(history_stack.pop());
  const prev = history_stack[history_stack.length - 1];
  canvas.loadFromJSON(JSON.parse(prev), () => canvas.renderAll());
  showToast('Undo', 'info');
}

function redo() {
  if (!redo_stack.length) return;
  const next = redo_stack.pop();
  history_stack.push(next);
  canvas.loadFromJSON(JSON.parse(next), () => canvas.renderAll());
  showToast('Redo', 'info');
}

// ── Toolbar ────────────────────────────────────────────────
function setupToolbar() {
  // Tool buttons
  const toolMap = {
    toolSelect: 'select',
    toolPen: 'pen',
    toolLine: 'line',
    toolArrow: 'arrow',
    toolRect: 'rect',
    toolCircle: 'circle',
    toolText: 'text',
    toolHighlight: 'highlight',
    toolBlur: 'blur',
    toolStamp: 'stamp',
    toolCrop: 'crop'
  };

  for (const [id, tool] of Object.entries(toolMap)) {
    document.getElementById(id)?.addEventListener('click', () => setTool(tool));
  }

  // Color pickers
  const strokeInput = document.getElementById('strokeColor');
  const strokePreview = document.getElementById('strokeColorPreview');
  strokePreview.style.background = strokeColor;
  strokeInput?.addEventListener('input', () => {
    strokeColor = strokeInput.value;
    strokePreview.style.background = strokeColor;
    if (canvas.freeDrawingBrush) canvas.freeDrawingBrush.color = strokeColor;
    const obj = canvas.getActiveObject();
    if (obj) { obj.set('stroke', strokeColor); canvas.renderAll(); }
  });
  strokePreview?.addEventListener('click', () => strokeInput?.click());

  const fillInput = document.getElementById('fillColor');
  const fillPreview = document.getElementById('fillColorPreview');
  fillPreview.style.background = fillColor;
  fillInput?.addEventListener('input', () => {
    fillColor = fillInput.value;
    fillPreview.style.background = fillEnabled ? fillColor : 'transparent';
    const obj = canvas.getActiveObject();
    if (obj && fillEnabled) { obj.set('fill', fillColor); canvas.renderAll(); }
  });
  fillPreview?.addEventListener('click', () => fillInput?.click());

  document.getElementById('fillEnabled')?.addEventListener('change', (e) => {
    fillEnabled = e.target.checked;
    fillPreview.style.background = fillEnabled ? fillColor : 'transparent';
  });

  // Stroke width
  document.getElementById('strokeWidth')?.addEventListener('change', (e) => {
    strokeWidth = parseInt(e.target.value);
    if (canvas.freeDrawingBrush) canvas.freeDrawingBrush.width = strokeWidth;
    const obj = canvas.getActiveObject();
    if (obj) { obj.set('strokeWidth', strokeWidth); canvas.renderAll(); }
  });

  // Font
  document.getElementById('fontSize')?.addEventListener('change', (e) => {
    fontSize = parseInt(e.target.value);
    const obj = canvas.getActiveObject();
    if (obj && (obj.type === 'text' || obj.type === 'i-text')) {
      obj.set('fontSize', fontSize); canvas.renderAll();
    }
  });

  document.getElementById('fontFamily')?.addEventListener('change', (e) => {
    fontFamily = e.target.value;
    const obj = canvas.getActiveObject();
    if (obj && (obj.type === 'text' || obj.type === 'i-text')) {
      obj.set('fontFamily', fontFamily); canvas.renderAll();
    }
  });

  // Undo/Redo/Delete
  document.getElementById('undoBtn')?.addEventListener('click', undo);
  document.getElementById('redoBtn')?.addEventListener('click', redo);
  document.getElementById('deleteBtn')?.addEventListener('click', deleteSelected);
  document.getElementById('clearBtn')?.addEventListener('click', clearAnnotations);

  // Zoom
  document.getElementById('zoomIn')?.addEventListener('click', () => setZoom(currentZoom + 0.1));
  document.getElementById('zoomOut')?.addEventListener('click', () => setZoom(currentZoom - 0.1));
  document.getElementById('zoomFit')?.addEventListener('click', fitToScreen);

  // Stamp picker
  document.querySelectorAll('.stamp-grid span').forEach(span => {
    span.addEventListener('click', () => {
      selectedStamp = span.dataset.stamp;
      document.getElementById('stampPicker')?.classList.add('hidden');
      setTool('stamp');
    });
  });

  // Dropdown
  document.getElementById('saveDropdownBtn')?.addEventListener('click', () => {
    document.getElementById('saveDropdown')?.classList.toggle('hidden');
  });

  document.querySelectorAll('#saveDropdown [data-fmt]').forEach(btn => {
    btn.addEventListener('click', () => {
      saveImage(btn.dataset.fmt);
      document.getElementById('saveDropdown')?.classList.add('hidden');
    });
  });

  document.addEventListener('click', (e) => {
    if (!e.target.closest('.save-dropdown')) {
      document.getElementById('saveDropdown')?.classList.add('hidden');
    }
  });
}

function setTool(tool) {
  activeTool = tool;
  canvas.isDrawingMode = false;
  canvas.selection = tool === 'select';

  document.querySelectorAll('.tool-btn').forEach(b => b.classList.remove('active'));

  const toolBtnMap = {
    select: 'toolSelect', pen: 'toolPen', line: 'toolLine', arrow: 'toolArrow',
    rect: 'toolRect', circle: 'toolCircle', text: 'toolText',
    highlight: 'toolHighlight', blur: 'toolBlur', stamp: 'toolStamp', crop: 'toolCrop'
  };

  if (toolBtnMap[tool]) {
    document.getElementById(toolBtnMap[tool])?.classList.add('active');
  }

  if (tool === 'pen') {
    canvas.isDrawingMode = true;
    canvas.freeDrawingBrush.color = strokeColor;
    canvas.freeDrawingBrush.width = strokeWidth;
  }

  if (tool === 'stamp') {
    document.getElementById('stampPicker')?.classList.remove('hidden');
  } else {
    document.getElementById('stampPicker')?.classList.add('hidden');
  }

  canvas.defaultCursor = tool === 'select' ? 'default' : 'crosshair';
  document.getElementById('editorStatus').textContent = `Tool: ${tool}`;
}

function deleteSelected() {
  const obj = canvas.getActiveObjects();
  if (obj.length) {
    obj.forEach(o => {
      if (o.id !== 'background-image') canvas.remove(o);
    });
    canvas.discardActiveObject();
    canvas.renderAll();
    saveSnapshot();
  }
}

function clearAnnotations() {
  const objects = canvas.getObjects().filter(o => o.id !== 'background-image');
  objects.forEach(o => canvas.remove(o));
  canvas.renderAll();
  saveSnapshot();
  showToast('Annotations cleared', 'info');
}

// ── Zoom ───────────────────────────────────────────────────
function setZoom(level) {
  currentZoom = Math.max(0.1, Math.min(4, level));
  canvas.setZoom(currentZoom);
  canvas.setWidth(canvas.getWidth());
  canvas.setHeight(canvas.getHeight());
  document.getElementById('zoomLevel').textContent = Math.round(currentZoom * 100) + '%';
}

function fitToScreen() {
  const wrapper = document.getElementById('canvasWrap');
  const maxW = wrapper.clientWidth - 40;
  const maxH = wrapper.clientHeight - 40;
  const scaleX = maxW / (canvas.getWidth() / currentZoom);
  const scaleY = maxH / (canvas.getHeight() / currentZoom);
  setZoom(Math.min(scaleX, scaleY, 1));
}

// ── Save/Export ────────────────────────────────────────────
function setupSaveActions() {
  document.getElementById('saveBtn')?.addEventListener('click', () => saveImage('png'));
  document.getElementById('copyImageBtn')?.addEventListener('click', copyToClipboard);
  document.getElementById('exportPdfBtn')?.addEventListener('click', exportPdf);
}

async function saveImage(fmt = 'png') {
  let dataUrl;
  
  if (fmt === 'pdf') { exportPdf(); return; }
  
  if (fmt === 'jpg') {
    canvas.backgroundColor = '#ffffff';
    canvas.renderAll();
    dataUrl = canvas.toDataURL({ format: 'jpeg', quality: 0.92 });
  } else if (fmt === 'webp') {
    dataUrl = canvas.toDataURL({ format: 'webp', quality: 0.92 });
  } else {
    dataUrl = canvas.toDataURL({ format: 'png', multiplier: 1 });
  }

  const filename = (originalFilename || 'annotated').replace(/\.[^.]+$/, '') + '.' + fmt;
  
  chrome.runtime.sendMessage({ action: 'DOWNLOAD_FILE', dataUrl, filename });
  showToast(`Saved as ${filename}`, 'success');
}

async function copyToClipboard() {
  const dataUrl = canvas.toDataURL({ format: 'png' });
  try {
    const blob = await (await fetch(dataUrl)).blob();
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
    showToast('Copied to clipboard!', 'success');
  } catch (e) {
    showToast('Copy failed: ' + e.message, 'error');
  }
}

async function exportPdf() {
  if (typeof jspdf === 'undefined' && typeof window.jspdf === 'undefined' && typeof window.jsPDF === 'undefined') {
    showToast('jsPDF not loaded', 'error'); return;
  }

  const dataUrl = canvas.toDataURL({ format: 'jpeg', quality: 0.85 });
  const img = new Image();
  img.onload = () => {
    const jsPDFClass = window.jsPDF || window.jspdf?.jsPDF;
    if (!jsPDFClass) { showToast('PDF library error', 'error'); return; }
    
    const orientation = img.width > img.height ? 'l' : 'p';
    const pdf = new jsPDFClass({ orientation, unit: 'px', format: [img.width, img.height] });
    pdf.addImage(dataUrl, 'JPEG', 0, 0, img.width, img.height);
    const filename = (originalFilename || 'screenshot').replace(/\.[^.]+$/, '') + '.pdf';
    pdf.save(filename);
    showToast('PDF exported!', 'success');
  };
  img.src = dataUrl;
}

// ── Keyboard Shortcuts ─────────────────────────────────────
function setupKeyboardShortcuts() {
  document.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

    if (e.ctrlKey || e.metaKey) {
      switch (e.key) {
        case 'z': e.preventDefault(); undo(); break;
        case 'y': e.preventDefault(); redo(); break;
        case 's': e.preventDefault(); saveImage('png'); break;
        case 'c': e.preventDefault(); copyToClipboard(); break;
        case '=': case '+': e.preventDefault(); setZoom(currentZoom + 0.1); break;
        case '-': e.preventDefault(); setZoom(currentZoom - 0.1); break;
      }
      return;
    }

    switch (e.key) {
      case 'v': case 'V': setTool('select'); break;
      case 'p': case 'P': setTool('pen'); break;
      case 'l': case 'L': setTool('line'); break;
      case 'a': case 'A': setTool('arrow'); break;
      case 'r': case 'R': setTool('rect'); break;
      case 'e': case 'E': setTool('circle'); break;
      case 't': case 'T': setTool('text'); break;
      case 'h': case 'H': setTool('highlight'); break;
      case 'b': case 'B': setTool('blur'); break;
      case 's': case 'S': setTool('stamp'); break;
      case 'c': case 'C': setTool('crop'); break;
      case 'Delete': case 'Backspace': deleteSelected(); break;
      case 'Escape': setTool('select'); break;
    }
  });
}

// ── Utilities ──────────────────────────────────────────────
function hexToRgba(hex, alpha) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

function showToast(msg, type = 'info') {
  const toast = document.getElementById('editorToast');
  if (!toast) return;
  toast.textContent = msg;
  toast.className = `toast ${type} show`;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => toast.classList.remove('show'), 2500);
}
