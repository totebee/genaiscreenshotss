// GenAIScreenShots — Annotation Editor
// Powered by Fabric.js + jsPDF

/* global fabric, jspdf */

let canvas = null;
let currentTool = 'select';
let isDrawing = false;
let drawStartX = 0, drawStartY = 0;
let activeShape = null;
let undoStack = [], redoStack = [];
let zoomLevel = 1;
let bgImage = null;

// ─── Init ─────────────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', async () => {
  initFabric();
  bindToolbar();
  bindKeyboard();
  bindDragDrop();
  updateStatusBar();

  // Check if launched with pending annotation from popup
  await loadPendingAnnotation();

  // Check if PDF export mode
  const params = new URLSearchParams(location.search);
  if (params.get('mode') === 'pdf') {
    await exportFromHistory();
  }
});

// ─── Fabric.js init ───────────────────────────────────────────────────────────
function initFabric() {
  canvas = new fabric.Canvas('annotationCanvas', {
    width: 800,
    height: 500,
    backgroundColor: '#fff',
    selection: true,
    preserveObjectStacking: true
  });

  // Free drawing mode
  canvas.freeDrawingBrush = new fabric.PencilBrush(canvas);
  canvas.freeDrawingBrush.color = '#ff4444';
  canvas.freeDrawingBrush.width = 3;

  // Canvas events
  canvas.on('mouse:down', onCanvasMouseDown);
  canvas.on('mouse:move', onCanvasMouseMove);
  canvas.on('mouse:up', onCanvasMouseUp);
  canvas.on('mouse:move', updateMousePos);
  canvas.on('object:added', () => { saveUndo(); updateEmptyState(); });
  canvas.on('object:modified', saveUndo);
  canvas.on('path:created', saveUndo);
}

// ─── Toolbar binding ──────────────────────────────────────────────────────────
function bindToolbar() {
  // Tool buttons
  document.querySelectorAll('.tool-btn[data-tool]').forEach(btn => {
    btn.addEventListener('click', () => setTool(btn.dataset.tool));
  });

  // Stroke width
  const strokeWidth = document.getElementById('strokeWidth');
  strokeWidth?.addEventListener('input', () => {
    document.getElementById('strokeWidthVal').textContent = strokeWidth.value;
    canvas.freeDrawingBrush.width = parseInt(strokeWidth.value);
    updateSelectedObjects({ strokeWidth: parseInt(strokeWidth.value) });
  });

  // Opacity
  const opacityRange = document.getElementById('opacityRange');
  opacityRange?.addEventListener('input', () => {
    const val = parseInt(opacityRange.value);
    document.getElementById('opacityVal').textContent = val + '%';
    updateSelectedObjects({ opacity: val / 100 });
  });

  // Stroke color
  document.getElementById('strokeColor')?.addEventListener('input', (e) => {
    canvas.freeDrawingBrush.color = e.target.value;
    updateSelectedObjects({ stroke: e.target.value });
  });

  // Fill
  document.getElementById('fillColor')?.addEventListener('input', updateFill);
  document.getElementById('fillEnabled')?.addEventListener('change', updateFill);

  // Font
  document.getElementById('fontFamily')?.addEventListener('change', (e) => {
    updateSelectedObjects({ fontFamily: e.target.value });
  });
  document.getElementById('fontSize')?.addEventListener('change', (e) => {
    updateSelectedObjects({ fontSize: parseInt(e.target.value) });
  });

  // History
  document.getElementById('undoBtn')?.addEventListener('click', undo);
  document.getElementById('redoBtn')?.addEventListener('click', redo);
  document.getElementById('deleteBtn')?.addEventListener('click', deleteSelected);
  document.getElementById('clearBtn')?.addEventListener('click', clearAnnotations);

  // Export
  document.getElementById('savePNGBtn')?.addEventListener('click', () => exportImage('png'));
  document.getElementById('saveJPGBtn')?.addEventListener('click', () => exportImage('jpeg'));
  document.getElementById('savePDFBtn')?.addEventListener('click', exportPDF);
  document.getElementById('copyClipBtn')?.addEventListener('click', copyToClipboard);

  // Load
  document.getElementById('loadImageBtn')?.addEventListener('click', () => document.getElementById('imageFileInput').click());
  document.getElementById('loadImageEmptyBtn')?.addEventListener('click', () => document.getElementById('imageFileInput').click());
  document.getElementById('imageFileInput')?.addEventListener('change', onFileLoad);

  // Zoom
  document.getElementById('zoomInBtn')?.addEventListener('click', () => changeZoom(0.1));
  document.getElementById('zoomOutBtn')?.addEventListener('click', () => changeZoom(-0.1));
  document.getElementById('zoomFitBtn')?.addEventListener('click', fitToScreen);
}

// ─── Tool management ──────────────────────────────────────────────────────────
function setTool(tool) {
  currentTool = tool;
  document.querySelectorAll('.tool-btn[data-tool]').forEach(b => {
    b.classList.toggle('active', b.dataset.tool === tool);
  });

  document.getElementById('statusTool').textContent = 'Tool: ' + tool.charAt(0).toUpperCase() + tool.slice(1);

  // Free drawing
  canvas.isDrawingMode = tool === 'pencil';
  canvas.selection = tool === 'select';

  if (tool === 'pencil') {
    const color = document.getElementById('strokeColor')?.value || '#ff4444';
    const size = parseInt(document.getElementById('strokeWidth')?.value || '3');
    canvas.freeDrawingBrush.color = color;
    canvas.freeDrawingBrush.width = size;
  }

  // Show/hide text options
  const textOpts = document.getElementById('textToolOptions');
  if (textOpts) textOpts.style.opacity = tool === 'text' ? '1' : '0.5';

  canvas.requestRenderAll();
}

// ─── Drawing events ───────────────────────────────────────────────────────────
function onCanvasMouseDown(opt) {
  if (canvas.isDrawingMode) return;
  if (currentTool === 'select') return;

  isDrawing = true;
  const p = canvas.getPointer(opt.e);
  drawStartX = p.x;
  drawStartY = p.y;

  const color = document.getElementById('strokeColor')?.value || '#ff4444';
  const fillColor = document.getElementById('fillColor')?.value || 'transparent';
  const fillEnabled = document.getElementById('fillEnabled')?.checked;
  const strokeW = parseInt(document.getElementById('strokeWidth')?.value || '3');
  const opacity = parseInt(document.getElementById('opacityRange')?.value || '100') / 100;

  const commonProps = {
    stroke: color,
    strokeWidth: strokeW,
    fill: fillEnabled ? fillColor : 'transparent',
    opacity,
    selectable: false
  };

  switch (currentTool) {
    case 'line':
      activeShape = new fabric.Line([p.x, p.y, p.x, p.y], { ...commonProps, fill: 'transparent' });
      break;
    case 'rect':
      activeShape = new fabric.Rect({ left: p.x, top: p.y, width: 0, height: 0, ...commonProps });
      break;
    case 'circle':
      activeShape = new fabric.Ellipse({ left: p.x, top: p.y, rx: 0, ry: 0, ...commonProps });
      break;
    case 'arrow':
      activeShape = createArrow(p.x, p.y, p.x, p.y, color, strokeW, opacity);
      break;
    case 'highlight':
      activeShape = new fabric.Rect({
        left: p.x, top: p.y, width: 0, height: 0,
        fill: 'rgba(255, 235, 59, 0.45)',
        stroke: 'transparent', strokeWidth: 0, opacity,
        selectable: false
      });
      break;
    case 'blur':
      activeShape = new fabric.Rect({
        left: p.x, top: p.y, width: 0, height: 0,
        fill: 'rgba(100,100,100,0.7)',
        stroke: color, strokeWidth: 1, opacity,
        selectable: false
      });
      break;
    case 'text': {
      const text = new fabric.IText('Text', {
        left: p.x, top: p.y,
        fill: color,
        fontSize: parseInt(document.getElementById('fontSize')?.value || '20'),
        fontFamily: document.getElementById('fontFamily')?.value || 'Arial',
        opacity
      });
      canvas.add(text);
      canvas.setActiveObject(text);
      text.enterEditing();
      setTool('select');
      return;
    }
    case 'crop':
      activeShape = new fabric.Rect({
        left: p.x, top: p.y, width: 0, height: 0,
        stroke: '#63cab7', strokeWidth: 2,
        fill: 'rgba(99,202,183,0.1)', selectable: false,
        strokeDashArray: [6, 3]
      });
      break;
  }

  if (activeShape) canvas.add(activeShape);
}

function onCanvasMouseMove(opt) {
  if (!isDrawing || !activeShape) return;
  const p = canvas.getPointer(opt.e);

  switch (currentTool) {
    case 'line':
      activeShape.set({ x2: p.x, y2: p.y });
      break;
    case 'rect':
    case 'highlight':
    case 'blur':
    case 'crop': {
      const w = p.x - drawStartX;
      const h = p.y - drawStartY;
      activeShape.set({
        left: w < 0 ? p.x : drawStartX,
        top: h < 0 ? p.y : drawStartY,
        width: Math.abs(w),
        height: Math.abs(h)
      });
      break;
    }
    case 'circle': {
      const rx = Math.abs(p.x - drawStartX) / 2;
      const ry = Math.abs(p.y - drawStartY) / 2;
      activeShape.set({
        left: Math.min(p.x, drawStartX),
        top: Math.min(p.y, drawStartY),
        rx, ry
      });
      break;
    }
    case 'arrow':
      updateArrow(activeShape, drawStartX, drawStartY, p.x, p.y);
      break;
  }
  canvas.requestRenderAll();
}

function onCanvasMouseUp(opt) {
  if (!isDrawing) return;
  isDrawing = false;

  if (activeShape) {
    // Finalize crop
    if (currentTool === 'crop') {
      const rect = activeShape.getBoundingRect();
      if (rect.width > 10 && rect.height > 10) {
        cropCanvas(rect);
      }
      canvas.remove(activeShape);
    } else {
      activeShape.set({ selectable: true });
      canvas.setActiveObject(activeShape);
      saveUndo();
    }
    activeShape = null;
  }

  if (currentTool !== 'select' && currentTool !== 'pencil') {
    setTool('select');
  }
}

// ─── Arrow helper ─────────────────────────────────────────────────────────────
function createArrow(x1, y1, x2, y2, color, strokeW, opacity) {
  const headLen = 15;
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const points = [
    { x: x1, y: y1 },
    { x: x2 - headLen * Math.cos(angle - 0.4), y: y2 - headLen * Math.sin(angle - 0.4) },
    { x: x2, y: y2 },
    { x: x2 - headLen * Math.cos(angle + 0.4), y: y2 - headLen * Math.sin(angle + 0.4) },
    { x: x2, y: y2 },
    { x: x1, y: y1 }
  ];
  return new fabric.Polyline(points, {
    stroke: color, strokeWidth: strokeW,
    fill: 'transparent', opacity, selectable: false
  });
}

function updateArrow(arrow, x1, y1, x2, y2) {
  if (!arrow) return;
  const headLen = 15;
  const angle = Math.atan2(y2 - y1, x2 - x1);
  arrow.points = [
    { x: x1, y: y1 },
    { x: x2 - headLen * Math.cos(angle - 0.4), y: y2 - headLen * Math.sin(angle - 0.4) },
    { x: x2, y: y2 },
    { x: x2 - headLen * Math.cos(angle + 0.4), y: y2 - headLen * Math.sin(angle + 0.4) },
    { x: x2, y: y2 }
  ];
  arrow.setCoords();
}

// ─── Crop ─────────────────────────────────────────────────────────────────────
function cropCanvas(rect) {
  const dataUrl = canvas.toDataURL({
    left: rect.left / zoomLevel,
    top: rect.top / zoomLevel,
    width: rect.width / zoomLevel,
    height: rect.height / zoomLevel,
    format: 'png',
    multiplier: window.devicePixelRatio || 1
  });
  loadImageFromDataUrl(dataUrl);
  showToast('✂️ Cropped!');
}

// ─── Undo / Redo ──────────────────────────────────────────────────────────────
function saveUndo() {
  undoStack.push(JSON.stringify(canvas.toJSON(['selectable', 'evented'])));
  redoStack = [];
}

function undo() {
  if (undoStack.length < 2) return;
  redoStack.push(undoStack.pop());
  const state = undoStack[undoStack.length - 1];
  canvas.loadFromJSON(state, () => {
    canvas.requestRenderAll();
    updateEmptyState();
  });
}

function redo() {
  if (redoStack.length === 0) return;
  const state = redoStack.pop();
  undoStack.push(state);
  canvas.loadFromJSON(state, () => {
    canvas.requestRenderAll();
    updateEmptyState();
  });
}

// ─── Selection helpers ────────────────────────────────────────────────────────
function updateSelectedObjects(props) {
  const active = canvas.getActiveObjects();
  active.forEach(obj => obj.set(props));
  canvas.requestRenderAll();
}

function updateFill() {
  const color = document.getElementById('fillColor')?.value || '#ffffff';
  const enabled = document.getElementById('fillEnabled')?.checked;
  updateSelectedObjects({ fill: enabled ? color : 'transparent' });
}

function deleteSelected() {
  const active = canvas.getActiveObjects();
  if (!active.length) return;
  canvas.discardActiveObject();
  active.forEach(obj => {
    if (obj !== bgImage) canvas.remove(obj);
  });
  saveUndo();
  updateEmptyState();
}

function clearAnnotations() {
  const objs = canvas.getObjects().filter(o => o !== bgImage);
  objs.forEach(o => canvas.remove(o));
  saveUndo();
  updateEmptyState();
}

// ─── Load image ───────────────────────────────────────────────────────────────
function onFileLoad(e) {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (ev) => loadImageFromDataUrl(ev.target.result);
  reader.readAsDataURL(file);
  e.target.value = '';
}

function loadImageFromDataUrl(dataUrl) {
  fabric.Image.fromURL(dataUrl, (img) => {
    // Resize canvas to image
    canvas.setWidth(img.width);
    canvas.setHeight(img.height);
    img.set({ selectable: false, evented: false, hasBorders: false, hasControls: false });
    canvas.setBackgroundImage(img, canvas.renderAll.bind(canvas));
    bgImage = img;

    // Clear old annotations
    canvas.getObjects().forEach(o => canvas.remove(o));

    undoStack = [];
    redoStack = [];
    saveUndo();
    updateEmptyState();
    fitToScreen();
    document.getElementById('statusSize').textContent = `Canvas: ${img.width}×${img.height}`;
  }, { crossOrigin: 'anonymous' });
}

async function loadPendingAnnotation() {
  const stored = await chrome.storage.local.get('pendingAnnotation');
  if (stored.pendingAnnotation?.dataUrl) {
    loadImageFromDataUrl(stored.pendingAnnotation.dataUrl);
    chrome.storage.local.remove('pendingAnnotation');
  }
}

// ─── Export ───────────────────────────────────────────────────────────────────
function exportImage(format) {
  const dataUrl = canvas.toDataURL({
    format,
    quality: format === 'jpeg' ? 0.92 : 1,
    multiplier: window.devicePixelRatio || 1
  });
  const ext = format === 'jpeg' ? 'jpg' : 'png';
  const filename = 'GenAI_annotated_' + new Date().toISOString().replace(/[:.]/g, '-') + '.' + ext;
  downloadDataUrl(dataUrl, filename);
  showToast('✅ Saved as ' + ext.toUpperCase());
}

function exportPDF() {
  const dataUrl = canvas.toDataURL({ format: 'png', multiplier: window.devicePixelRatio || 1 });
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({
    orientation: canvas.width > canvas.height ? 'landscape' : 'portrait',
    unit: 'px',
    format: [canvas.width, canvas.height]
  });
  doc.addImage(dataUrl, 'PNG', 0, 0, canvas.width, canvas.height);
  doc.save('GenAI_annotated_' + new Date().toISOString().replace(/[:.]/g, '-') + '.pdf');
  showToast('✅ PDF exported!');
}

async function exportFromHistory() {
  const stored = await chrome.storage.local.get('history');
  const history = stored.history || [];
  if (history.length === 0) {
    showToast('No captures in history');
    return;
  }

  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  let first = true;

  for (const item of history) {
    if (!item.dataUrl) continue;
    if (!first) doc.addPage();
    first = false;

    const img = await loadImageSize(item.dataUrl);
    const pageW = doc.internal.pageSize.getWidth();
    const ratio = pageW / img.width;
    const h = img.height * ratio;
    doc.addImage(item.dataUrl, 'PNG', 0, 0, pageW, h);

    doc.setFontSize(9);
    doc.setTextColor(150);
    doc.text(item.filename || '', 10, h + 12);
  }

  doc.save('GenAI_history_' + new Date().toISOString().replace(/[:.]/g, '-') + '.pdf');
  showToast('✅ PDF exported from history!');
}

function loadImageSize(src) {
  return new Promise(resolve => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.src = src;
  });
}

async function copyToClipboard() {
  canvas.toBlob(async (blob) => {
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      showToast('✅ Copied to clipboard!');
    } catch (e) {
      showToast('❌ Clipboard error: ' + e.message);
    }
  }, 'image/png');
}

// ─── Zoom ─────────────────────────────────────────────────────────────────────
function changeZoom(delta) {
  zoomLevel = Math.max(0.1, Math.min(4, zoomLevel + delta));
  applyZoom();
}

function fitToScreen() {
  const workspace = document.getElementById('annWorkspace');
  if (!workspace || !canvas.width || !canvas.height) return;
  const scaleX = (workspace.clientWidth - 40) / canvas.width;
  const scaleY = (workspace.clientHeight - 40) / canvas.height;
  zoomLevel = Math.min(scaleX, scaleY, 1);
  applyZoom();
}

function applyZoom() {
  const wrap = document.getElementById('canvasWrap');
  if (wrap) {
    wrap.style.transform = `translate(-50%, -50%) scale(${zoomLevel})`;
  }
  const pct = Math.round(zoomLevel * 100) + '%';
  document.getElementById('zoomVal').textContent = pct;
  document.getElementById('statusZoom').textContent = 'Zoom: ' + pct;
}

// ─── Keyboard ────────────────────────────────────────────────────────────────
function bindKeyboard() {
  document.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
    if (e.target.isContentEditable) return;

    const ctrl = e.ctrlKey || e.metaKey;
    if (ctrl && e.key === 'z') { e.preventDefault(); undo(); }
    if (ctrl && (e.key === 'y' || (e.shiftKey && e.key === 'z'))) { e.preventDefault(); redo(); }
    if (ctrl && e.key === 'c' && !canvas.getActiveObject()) copyToClipboard();
    if (ctrl && e.key === 's') { e.preventDefault(); exportImage('png'); }
    if ((e.key === 'Delete' || e.key === 'Backspace') && !canvas.getActiveObject()?.isEditing) {
      deleteSelected();
    }

    // Tool shortcuts
    const shortcuts = { v: 'select', p: 'pencil', l: 'line', r: 'rect', c: 'circle', a: 'arrow', t: 'text', h: 'highlight', b: 'blur', x: 'crop' };
    if (!ctrl && shortcuts[e.key.toLowerCase()]) {
      setTool(shortcuts[e.key.toLowerCase()]);
    }

    // Zoom
    if (ctrl && (e.key === '=' || e.key === '+')) { e.preventDefault(); changeZoom(0.1); }
    if (ctrl && e.key === '-') { e.preventDefault(); changeZoom(-0.1); }
    if (ctrl && e.key === '0') { e.preventDefault(); fitToScreen(); }
  });
}

// ─── Drag & Drop ──────────────────────────────────────────────────────────────
function bindDragDrop() {
  const workspace = document.getElementById('annWorkspace');
  workspace.addEventListener('dragover', (e) => {
    e.preventDefault();
    workspace.classList.add('dragover');
  });
  workspace.addEventListener('dragleave', () => workspace.classList.remove('dragover'));
  workspace.addEventListener('drop', (e) => {
    e.preventDefault();
    workspace.classList.remove('dragover');
    const file = e.dataTransfer.files[0];
    if (file && file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = (ev) => loadImageFromDataUrl(ev.target.result);
      reader.readAsDataURL(file);
    }
  });
}

// ─── Status bar ───────────────────────────────────────────────────────────────
function updateMousePos(opt) {
  const p = canvas.getPointer(opt.e);
  document.getElementById('statusPos').textContent = `Pos: ${Math.round(p.x)}, ${Math.round(p.y)}`;
}

function updateStatusBar() {
  document.getElementById('statusSize').textContent = canvas.width + '×' + canvas.height;
}

function updateEmptyState() {
  const hasObjects = canvas.getObjects().length > 0 || canvas.backgroundImage;
  const emptyEl = document.getElementById('annEmpty');
  if (emptyEl) emptyEl.style.display = hasObjects ? 'none' : 'flex';
}

// ─── Download ─────────────────────────────────────────────────────────────────
function downloadDataUrl(dataUrl, filename) {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  a.click();
}

// ─── Toast ────────────────────────────────────────────────────────────────────
let toastTimer;
function showToast(msg) {
  const el = document.getElementById('annToast');
  if (!el) return;
  el.textContent = msg;
  el.style.display = 'block';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.style.display = 'none'; }, 2500);
}
