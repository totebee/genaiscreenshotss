# GenAIScreenShots Chrome Extension

> The all-in-one AI-powered screenshot & screen recording suite for Chrome.  
> Full-page capture · Region selection · Tab recording · Annotations · Scheduling · PDF Export  

---

## ✦ Features

### FREE (All Users)
| Feature | Details |
|---------|---------|
| **Full-page screenshot** | Scroll-stitch captures any page length |
| **Visible area capture** | One-click current viewport PNG |
| **Region selection** | Drag-to-select any area with dimension overlay |
| **Tab video recording** | Record current tab (WebM) with tab audio |
| **Annotation editor** | Draw, text, arrows, highlights, blur/redact, stamps |
| **Copy to clipboard** | Copy screenshot directly to clipboard |
| **PNG / JPG / WebP export** | Choose format + quality slider |
| **Context menu** | Right-click on any page to capture |
| **Keyboard shortcuts** | Ctrl+Shift+S/V/R/E |
| **5-item capture history** | Recent screenshots in popup |
| **Chrome notifications** | Desktop alerts on save |

### PRO ($5/month via ExtensionPay)
| Feature | Details |
|---------|---------|
| **Auto-scroll full page** | Precise full-length page captures |
| **Desktop / Window recording** | Capture any window or entire desktop |
| **Scheduled captures** | Hourly, daily, weekly automated screenshots |
| **PDF export** | Save screenshots as PDF documents |
| **MP4 recording** | Convert recordings to MP4 |
| **30-day history sync** | Full capture history synced across devices |
| **Custom filename templates** | `{date}`, `{time}`, `{type}`, `{timestamp}` |
| **Watermark-free** | No branding on exports |

---

## 📁 File Structure

```
extension/
├── manifest.json                # MV3 manifest
├── background/
│   ├── background.js            # Service worker (main logic)
│   └── contextMenus.js          # Right-click menu setup
├── content/
│   └── content.js               # Injected into pages (region overlay, full-page scroll)
├── offscreen/
│   ├── offscreen.html           # Hidden document for MediaRecorder
│   └── offscreen.js             # Tab recording + canvas stitching
├── popup/
│   ├── popup.html               # Extension popup
│   ├── popup.css                # Glassy dark theme
│   └── popup.js                 # Popup controller
├── editor/
│   ├── editor.html              # Annotation editor
│   ├── editor.css               # Editor styles
│   └── editor.js                # Fabric.js annotation logic
├── payment/
│   ├── payment.html             # Upgrade page
│   ├── payment.css              # Payment page styles
│   └── payment.js               # ExtPay integration
├── options/
│   ├── options.html             # Settings page
│   ├── options.css              # Settings styles
│   └── options.js               # Settings logic
├── scheduler/
│   ├── scheduler.html           # Schedule manager
│   ├── scheduler.css            # Scheduler styles
│   └── scheduler.js             # Scheduler logic
├── libs/
│   ├── ExtPay.js                # ExtensionPay library ← REPLACE WITH OFFICIAL
│   ├── fabric.min.js            # Fabric.js canvas library ← DOWNLOAD REQUIRED
│   └── jspdf.umd.min.js         # jsPDF library ← DOWNLOAD REQUIRED
└── icons/
    ├── icon16.png               # ← GENERATE (see below)
    ├── icon32.png               # ← GENERATE
    ├── icon48.png               # ← GENERATE
    ├── icon128.png              # ← GENERATE
    └── generate_icons.html      # Open in browser to create icons
```

---

## 🚀 Installation (Developer Mode)

### Step 1: Download Required Libraries

You must download 3 external libraries and place them in `extension/libs/`:

#### 1. Fabric.js (Canvas annotation library)
```
Download: https://cdnjs.cloudflare.com/ajax/libs/fabric.js/5.3.1/fabric.min.js
Save as:  extension/libs/fabric.min.js
```

#### 2. jsPDF (PDF export)
```
Download: https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js
Save as:  extension/libs/jspdf.umd.min.js
```

#### 3. ExtPay.js (ExtensionPay — CRITICAL)
```
Download: https://extensionpay.com/downloads/ExtPay.js
Save as:  extension/libs/ExtPay.js
```
> The included `ExtPay.js` is a stub for development. Replace it with the official file.

### Step 2: Generate Icons

1. Open `extension/icons/generate_icons.html` in Chrome
2. Click each "Save icon" button to download all 4 sizes
3. Place the downloaded PNG files in `extension/icons/`

   **OR** use the Node.js script:
   ```bash
   cd extension/icons
   npm install canvas
   node create_icons.js
   ```

### Step 3: Load in Chrome

1. Open Chrome → go to `chrome://extensions`
2. Enable **Developer mode** (top right toggle)
3. Click **Load unpacked**
4. Select the `extension/` folder
5. The GenAIScreenShots icon will appear in your toolbar

---

## 💳 ExtensionPay Setup

Your Extension ID is **`screenshots`** (already configured in the code).

### For Real Payments (Production):

1. Go to [extensionpay.com](https://extensionpay.com) and create an account
2. Create a new extension with ID: `screenshots`
3. Set price to **$5.00/month**
4. Replace `extension/libs/ExtPay.js` with the official library from:
   `https://extensionpay.com/downloads/ExtPay.js`
5. The `payment.html` page already calls `ExtPay('screenshots').openPaymentPage()`

### How Payment Works:
- User clicks "Upgrade to Pro" → Opens ExtensionPay payment page
- User pays $5/month via Stripe
- ExtPay sets `chrome.storage.sync.ExtPay.paid = true`
- Extension checks this on startup → unlocks Pro features

---

## ⌨️ Keyboard Shortcuts

| Action | Windows/Linux | Mac |
|--------|--------------|-----|
| Full Page Screenshot | `Ctrl+Shift+S` | `Cmd+Shift+S` |
| Visible Area | `Ctrl+Shift+V` | `Cmd+Shift+V` |
| Region Select | `Ctrl+Shift+R` | `Cmd+Shift+R` |
| Start/Stop Recording | `Ctrl+Shift+E` | `Cmd+Shift+E` |

To customize: `chrome://extensions/shortcuts`

---

## 🎨 Editor Keyboard Shortcuts

| Key | Tool |
|-----|------|
| V | Select / Move |
| P | Freehand Pen |
| L | Line |
| A | Arrow |
| R | Rectangle |
| E | Ellipse |
| T | Text |
| H | Highlight |
| B | Blur / Redact |
| S | Stamp |
| C | Crop |
| Del | Delete selected |
| Ctrl+Z | Undo |
| Ctrl+Y | Redo |
| Ctrl+S | Save PNG |

---

## 🔧 Technical Architecture

### Manifest V3 Compliance
- **Service Worker** (`background.js`) — No persistent background page
- **Offscreen Document** — Used for `MediaRecorder` (required in MV3)
- **Content Scripts** — Injected for scrolling capture and region overlay
- **`chrome.tabCapture`** — Stream source for tab recording
- **`chrome.alarms`** — Scheduling (persists across service worker restarts)

### Recording Pipeline
```
User clicks Record
  → chrome.tabCapture.getMediaStreamId() [background]
  → ensureOffscreenDocument() [background]
  → navigator.mediaDevices.getUserMedia(constraints) [offscreen]
  → new MediaRecorder(stream) [offscreen]
  → ondataavailable → collect chunks [offscreen]
  → onstop → new Blob() → URL.createObjectURL() [offscreen]
  → chrome.runtime.sendMessage(RECORDING_DONE) → background
  → chrome.downloads.download() [background]
```

### Full-Page Screenshot Pipeline
```
User clicks Full Page
  → chrome.scripting.executeScript(initFullPageCapture) [background]
  → window.postMessage(GENAI_FULLPAGE_START) [content]
  → scroll loop: window.scrollTo(y) + chrome.tabs.captureVisibleTab() [content+background]
  → canvas.drawImage(strips) → stitchStripsOnPage() [content]
  → chrome.runtime.sendMessage(REGION_CAPTURED) [content → background]
  → chrome.downloads.download() [background]
```

---

## 📦 Publishing to Chrome Web Store

1. Zip the `extension/` folder (with all libs and icons present)
2. Go to [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole)
3. Pay the $5 one-time developer fee
4. Create new item → Upload your ZIP
5. Fill in:
   - **Name**: GenAIScreenShots
   - **Category**: Productivity
   - **Permissions justification**: Required fields
6. Submit for review (usually 1-3 business days)

### Required Privacy Policy
Chrome Web Store requires a privacy policy URL. Create one at:
- [privacypolicygenerator.info](https://privacypolicygenerator.info)
- Or host a simple `privacy.html` on your domain

---

## 🐛 Troubleshooting

| Issue | Solution |
|-------|----------|
| "Cannot capture this page" | Chrome internal pages (`chrome://`) cannot be captured |
| Recording fails | Ensure you're on an HTTP/HTTPS page, not chrome:// |
| Full page is blank | Try increasing scroll delay in Settings → Capture |
| Fabric.js not loading | Download the library to `libs/fabric.min.js` |
| jsPDF not loading | Download to `libs/jspdf.umd.min.js` |
| Icons missing | Run `generate_icons.html` and save PNG files to `icons/` |
| ExtPay not working | Replace `libs/ExtPay.js` with official version from extensionpay.com |

---

## 🔄 Updates & Version History

### v1.0.0 (Current)
- Full-page scroll capture
- Region selection with dimension overlay
- Tab video recording (WebM + MP4)
- Fabric.js annotation editor (11 tools)
- Schedule manager with alarms
- ExtensionPay $5/month integration
- Glassy dark theme popup
- Keyboard shortcuts
- Context menu integration

---

## 📄 License

MIT License — Free to use, modify, and distribute.  
Powered by [ExtensionPay](https://extensionpay.com) for payments.
