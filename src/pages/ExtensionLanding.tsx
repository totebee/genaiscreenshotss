import { useState } from 'react'

const features = [
  { icon: '📄', label: 'Full-Page Screenshot', desc: 'Capture entire pages with auto-scroll stitching', free: true },
  { icon: '✂️', label: 'Region Selection', desc: 'Drag to select any area with live dimension overlay', free: true },
  { icon: '👁', label: 'Visible Area Capture', desc: 'One-click viewport screenshot', free: true },
  { icon: '🎬', label: 'Tab Recording', desc: 'Record tab video with audio (WebM)', free: true },
  { icon: '✏️', label: 'Annotation Editor', desc: 'Draw, text, arrows, highlights, blur, stamps', free: true },
  { icon: '📋', label: 'Copy to Clipboard', desc: 'Instant clipboard copy', free: true },
  { icon: '🖥', label: 'Desktop Recording', desc: 'Capture any window or full desktop', free: false },
  { icon: '⏰', label: 'Scheduled Captures', desc: 'Hourly, daily, weekly automated screenshots', free: false },
  { icon: '📑', label: 'PDF Export', desc: 'Export captures as PDF documents', free: false },
  { icon: '🎥', label: 'MP4 Export', desc: 'Convert recordings to MP4', free: false },
  { icon: '🗂', label: '30-Day History', desc: 'Full capture history synced across devices', free: false },
  { icon: '🏷', label: 'Custom Filenames', desc: '{date}, {time}, {type} templates', free: false },
]

const steps = [
  {
    num: '01',
    title: 'Download Required Libraries',
    items: [
      { label: 'Fabric.js (canvas)', url: 'https://cdnjs.cloudflare.com/ajax/libs/fabric.js/5.3.1/fabric.min.js', save: 'extension/libs/fabric.min.js' },
      { label: 'jsPDF (PDF export)', url: 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js', save: 'extension/libs/jspdf.umd.min.js' },
      { label: 'ExtPay.js (payments)', url: 'https://extensionpay.com/downloads/ExtPay.js', save: 'extension/libs/ExtPay.js' },
    ]
  },
  {
    num: '02',
    title: 'Generate Icons',
    items: [
      { label: 'Open extension/icons/generate_icons.html in Chrome', url: null, save: null },
      { label: 'Click each "Save icon" button to save 4 PNG sizes', url: null, save: null },
      { label: 'Place icon16.png, icon32.png, icon48.png, icon128.png in extension/icons/', url: null, save: null },
    ]
  },
  {
    num: '03',
    title: 'Load in Chrome',
    items: [
      { label: 'Go to chrome://extensions', url: null, save: null },
      { label: 'Enable Developer mode (top right)', url: null, save: null },
      { label: 'Click "Load unpacked" → select the extension/ folder', url: null, save: null },
    ]
  },
  {
    num: '04',
    title: 'Setup ExtensionPay Payments',
    items: [
      { label: 'Create account at extensionpay.com', url: 'https://extensionpay.com', save: null },
      { label: 'Extension ID to use: screenshots', url: null, save: null },
      { label: 'Set price: $5/month → Stripe handles billing', url: null, save: null },
    ]
  }
]

const shortcuts = [
  { keys: 'Ctrl+Shift+S', action: 'Full Page Screenshot' },
  { keys: 'Ctrl+Shift+V', action: 'Visible Area' },
  { keys: 'Ctrl+Shift+R', action: 'Region Selection' },
  { keys: 'Ctrl+Shift+E', action: 'Start/Stop Recording' },
]

export default function ExtensionLanding() {
  const [copiedFile, setCopiedFile] = useState<string | null>(null)

  function copyPath(path: string) {
    navigator.clipboard.writeText(path)
    setCopiedFile(path)
    setTimeout(() => setCopiedFile(null), 2000)
  }

  return (
    <div style={{ background: 'linear-gradient(135deg, #080b18 0%, #0d1025 100%)', minHeight: '100vh', fontFamily: 'Inter, system-ui, sans-serif', color: '#f0f4ff' }}>
      {/* Noise texture */}
      <div style={{ position: 'fixed', inset: 0, backgroundImage: 'radial-gradient(ellipse at 20% 0%, rgba(110,231,247,0.06) 0%, transparent 50%), radial-gradient(ellipse at 80% 100%, rgba(167,139,250,0.07) 0%, transparent 50%)', pointerEvents: 'none' }} />

      <div style={{ maxWidth: 900, margin: '0 auto', padding: '0 24px 80px', position: 'relative' }}>
        
        {/* ── Hero ── */}
        <header style={{ textAlign: 'center', padding: '72px 0 48px' }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '5px 16px', background: 'rgba(110,231,247,0.08)', border: '1px solid rgba(110,231,247,0.2)', borderRadius: 100, fontSize: 12, fontWeight: 700, letterSpacing: 1, color: '#6ee7f7', marginBottom: 24 }}>
            ✦ CHROME EXTENSION · MANIFEST V3
          </div>
          <h1 style={{ fontSize: 'clamp(36px, 6vw, 64px)', fontWeight: 800, letterSpacing: '-1.5px', lineHeight: 1.1, marginBottom: 20 }}>
            GenAI
            <span style={{ background: 'linear-gradient(135deg, #6ee7f7, #a78bfa)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text' }}>Screenshots</span>
          </h1>
          <p style={{ fontSize: 18, color: '#8b9cc8', maxWidth: 540, margin: '0 auto 32px', lineHeight: 1.6 }}>
            The all-in-one screen capture suite. Full-page screenshots, region selection, tab recording, annotation editor, scheduling & PDF export.
          </p>
          <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
            <div style={{ padding: '8px 18px', background: 'rgba(74,222,128,0.1)', border: '1px solid rgba(74,222,128,0.25)', borderRadius: 100, fontSize: 13, color: '#4ade80', fontWeight: 600 }}>
              ✓ Free Features Included
            </div>
            <div style={{ padding: '8px 18px', background: 'rgba(167,139,250,0.1)', border: '1px solid rgba(167,139,250,0.25)', borderRadius: 100, fontSize: 13, color: '#a78bfa', fontWeight: 600 }}>
              ✦ Pro = $5/month
            </div>
            <div style={{ padding: '8px 18px', background: 'rgba(110,231,247,0.1)', border: '1px solid rgba(110,231,247,0.25)', borderRadius: 100, fontSize: 13, color: '#6ee7f7', fontWeight: 600 }}>
              ⚡ Manifest V3
            </div>
          </div>
        </header>

        {/* ── Feature Grid ── */}
        <section style={{ marginBottom: 64 }}>
          <SectionTitle>All Features</SectionTitle>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 12 }}>
            {features.map((f, i) => (
              <div key={i} style={{ background: f.free ? 'rgba(255,255,255,0.03)' : 'rgba(167,139,250,0.04)', border: `1px solid ${f.free ? 'rgba(255,255,255,0.07)' : 'rgba(167,139,250,0.15)'}`, borderRadius: 12, padding: '14px 16px', display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                <span style={{ fontSize: 22, lineHeight: 1, flexShrink: 0 }}>{f.icon}</span>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 3 }}>
                    <span style={{ fontSize: 13, fontWeight: 600 }}>{f.label}</span>
                    {!f.free && <span style={{ fontSize: 9, fontWeight: 700, padding: '2px 5px', borderRadius: 4, background: 'linear-gradient(135deg, #7c3aed, #2563eb)', color: '#fff', letterSpacing: 0.3 }}>PRO</span>}
                    {f.free && <span style={{ fontSize: 9, fontWeight: 700, padding: '2px 5px', borderRadius: 4, background: 'rgba(74,222,128,0.15)', border: '1px solid rgba(74,222,128,0.25)', color: '#4ade80', letterSpacing: 0.3 }}>FREE</span>}
                  </div>
                  <p style={{ fontSize: 11, color: '#8b9cc8', lineHeight: 1.4 }}>{f.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ── Install Steps ── */}
        <section style={{ marginBottom: 64 }}>
          <SectionTitle>Installation Guide</SectionTitle>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {steps.map((step, si) => (
              <div key={si} style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.07)', borderRadius: 14, padding: '20px 22px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14 }}>
                  <div style={{ width: 32, height: 32, background: 'linear-gradient(135deg, rgba(110,231,247,0.15), rgba(167,139,250,0.15))', border: '1px solid rgba(110,231,247,0.25)', borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 800, color: '#6ee7f7' }}>{step.num}</div>
                  <span style={{ fontSize: 15, fontWeight: 700 }}>{step.title}</span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {step.items.map((item, ii) => (
                    <div key={ii} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 12px', background: 'rgba(0,0,0,0.2)', borderRadius: 8, fontSize: 12 }}>
                      <span style={{ color: '#4ade80', fontWeight: 700, flexShrink: 0 }}>→</span>
                      <span style={{ flex: 1, color: '#8b9cc8' }}>{item.label}</span>
                      <div style={{ display: 'flex', gap: 6 }}>
                        {item.url && (
                          <a href={item.url} target="_blank" rel="noreferrer" style={{ padding: '3px 8px', background: 'rgba(110,231,247,0.1)', border: '1px solid rgba(110,231,247,0.2)', borderRadius: 5, color: '#6ee7f7', textDecoration: 'none', fontSize: 10, fontWeight: 600, whiteSpace: 'nowrap' }}>
                            Download ↗
                          </a>
                        )}
                        {item.save && (
                          <button onClick={() => copyPath(item.save!)} style={{ padding: '3px 8px', background: copiedFile === item.save ? 'rgba(74,222,128,0.15)' : 'rgba(255,255,255,0.05)', border: `1px solid ${copiedFile === item.save ? 'rgba(74,222,128,0.3)' : 'rgba(255,255,255,0.08)'}`, borderRadius: 5, color: copiedFile === item.save ? '#4ade80' : '#8b9cc8', fontSize: 10, fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap', fontFamily: 'monospace' }}>
                            {copiedFile === item.save ? '✓ Copied' : item.save}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ── Keyboard Shortcuts ── */}
        <section style={{ marginBottom: 64 }}>
          <SectionTitle>Keyboard Shortcuts</SectionTitle>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 10 }}>
            {shortcuts.map((s, i) => (
              <div key={i} style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.07)', borderRadius: 10, padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div style={{ display: 'flex', gap: 4 }}>
                  {s.keys.split('+').map((k, ki) => (
                    <kbd key={ki} style={{ padding: '2px 7px', background: 'rgba(0,0,0,0.3)', border: '1px solid rgba(255,255,255,0.12)', borderBottomWidth: 2, borderRadius: 5, fontSize: 11, fontFamily: 'monospace', color: '#6ee7f7' }}>{k}</kbd>
                  ))}
                </div>
                <span style={{ fontSize: 12, color: '#8b9cc8', fontWeight: 500 }}>{s.action}</span>
              </div>
            ))}
          </div>
        </section>

        {/* ── File Tree ── */}
        <section style={{ marginBottom: 64 }}>
          <SectionTitle>Extension File Structure</SectionTitle>
          <div style={{ background: 'rgba(0,0,0,0.35)', border: '1px solid rgba(255,255,255,0.07)', borderRadius: 14, padding: '20px 24px', fontFamily: 'monospace', fontSize: 12, lineHeight: 2, overflowX: 'auto' }}>
            <pre style={{ color: '#8b9cc8', margin: 0 }}>{`extension/
├── manifest.json           ← MV3 manifest
├── background/
│   ├── background.js       ← Service worker
│   └── contextMenus.js     ← Right-click menus  
├── content/
│   └── content.js          ← Page injection
├── offscreen/
│   ├── offscreen.html      ← Hidden document
│   └── offscreen.js        ← MediaRecorder
├── popup/                  ← Extension popup
├── editor/                 ← Annotation editor
├── payment/                ← Upgrade page
├── options/                ← Settings page
├── scheduler/              ← Schedule manager
├── libs/
│   ├── ExtPay.js           ← ⚠ Replace with official
│   ├── fabric.min.js       ← ⚠ Download required
│   └── jspdf.umd.min.js    ← ⚠ Download required
└── icons/
    ├── generate_icons.html ← Open to make icons
    └── *.png               ← ⚠ Generate required`}</pre>
          </div>
        </section>

        {/* ── ExtensionPay Info ── */}
        <section style={{ marginBottom: 64 }}>
          <SectionTitle>Payment Setup (ExtensionPay)</SectionTitle>
          <div style={{ background: 'linear-gradient(135deg, rgba(124,58,237,0.08), rgba(37,99,235,0.08))', border: '1px solid rgba(124,58,237,0.2)', borderRadius: 16, padding: '28px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
              <div>
                <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 12, color: '#a78bfa' }}>Your Extension ID</h3>
                <code style={{ display: 'block', padding: '10px 14px', background: 'rgba(0,0,0,0.3)', borderRadius: 8, fontSize: 18, fontWeight: 700, color: '#6ee7f7', letterSpacing: 1 }}>screenshots</code>
                <p style={{ fontSize: 12, color: '#8b9cc8', marginTop: 8 }}>Used in payment.js and ExtPay.js</p>
              </div>
              <div>
                <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 12, color: '#a78bfa' }}>Price Configured</h3>
                <div style={{ fontSize: 32, fontWeight: 800, background: 'linear-gradient(135deg, #6ee7f7, #a78bfa)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text' }}>$5/month</div>
                <p style={{ fontSize: 12, color: '#8b9cc8', marginTop: 4 }}>Set this in your ExtensionPay dashboard</p>
              </div>
            </div>
            <div style={{ marginTop: 20, padding: '14px', background: 'rgba(0,0,0,0.2)', borderRadius: 10, fontSize: 12, color: '#8b9cc8', lineHeight: 1.7 }}>
              <strong style={{ color: '#f0f4ff' }}>How it works:</strong> When user clicks "Upgrade to Pro" → Opens ExtensionPay payment page → User pays via Stripe → ExtPay sets <code style={{ color: '#6ee7f7' }}>chrome.storage.sync.ExtPay.paid = true</code> → Extension unlocks Pro features automatically.
            </div>
          </div>
        </section>

        {/* ── Footer ── */}
        <footer style={{ textAlign: 'center', padding: '32px 0 0', borderTop: '1px solid rgba(255,255,255,0.06)' }}>
          <p style={{ fontSize: 13, color: '#4a526a' }}>
            GenAIScreenShots · Manifest V3 · Powered by{' '}
            <a href="https://extensionpay.com" target="_blank" rel="noreferrer" style={{ color: '#6ee7f7', textDecoration: 'none' }}>ExtensionPay</a>
            {' '}· Built with Fabric.js + jsPDF
          </p>
        </footer>

      </div>
    </div>
  )
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h2 style={{ fontSize: 22, fontWeight: 700, letterSpacing: '-0.4px', marginBottom: 20, display: 'flex', alignItems: 'center', gap: 10 }}>
      <span style={{ width: 3, height: 22, background: 'linear-gradient(135deg, #6ee7f7, #a78bfa)', borderRadius: 2, display: 'inline-block' }} />
      {children}
    </h2>
  )
}
