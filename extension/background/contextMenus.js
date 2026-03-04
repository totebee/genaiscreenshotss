// ── Context Menu Setup ───────────────────────────────────────
export function setupContextMenus() {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: 'genai-root',
      title: 'GenAIScreenShots',
      contexts: ['page', 'image', 'selection']
    });

    chrome.contextMenus.create({
      id: 'capture-fullpage',
      parentId: 'genai-root',
      title: '📄 Full Page Screenshot',
      contexts: ['page']
    });

    chrome.contextMenus.create({
      id: 'capture-visible',
      parentId: 'genai-root',
      title: '🖼️ Visible Area',
      contexts: ['page']
    });

    chrome.contextMenus.create({
      id: 'capture-region',
      parentId: 'genai-root',
      title: '✂️ Select Region',
      contexts: ['page']
    });

    chrome.contextMenus.create({
      id: 'sep1',
      parentId: 'genai-root',
      type: 'separator',
      contexts: ['page']
    });

    chrome.contextMenus.create({
      id: 'capture-image',
      parentId: 'genai-root',
      title: '💾 Save This Image',
      contexts: ['image']
    });

    chrome.contextMenus.create({
      id: 'sep2',
      parentId: 'genai-root',
      type: 'separator',
      contexts: ['page']
    });

    chrome.contextMenus.create({
      id: 'open-scheduler',
      parentId: 'genai-root',
      title: '⏰ Schedule Capture...',
      contexts: ['page']
    });

    chrome.contextMenus.create({
      id: 'open-options',
      parentId: 'genai-root',
      title: '⚙️ Settings',
      contexts: ['page', 'image', 'selection']
    });
  });
}

export async function handleContextMenuClick(info, tab) {
  switch (info.menuItemId) {
    case 'capture-fullpage':
      chrome.runtime.sendMessage({ action: 'CAPTURE_FULLPAGE' });
      break;
    case 'capture-visible':
      chrome.runtime.sendMessage({ action: 'CAPTURE_VISIBLE' });
      break;
    case 'capture-region':
      chrome.runtime.sendMessage({ action: 'CAPTURE_REGION' });
      break;
    case 'capture-image':
      if (info.srcUrl) {
        chrome.downloads.download({
          url: info.srcUrl,
          filename: `image_${Date.now()}.png`
        });
      }
      break;
    case 'open-scheduler':
      chrome.tabs.create({ url: chrome.runtime.getURL('scheduler/scheduler.html') });
      break;
    case 'open-options':
      chrome.tabs.create({ url: chrome.runtime.getURL('options/options.html') });
      break;
  }
}
