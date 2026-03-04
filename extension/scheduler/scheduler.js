// ============================================================
// GenAIScreenShots — Scheduler Page
// ============================================================
'use strict';

document.addEventListener('DOMContentLoaded', async () => {
  // Set default time to now + 1 hour
  const dt = document.getElementById('schedDateTime');
  if (dt) {
    const d = new Date(Date.now() + 3600000);
    dt.value = d.toISOString().slice(0, 16);
  }

  document.getElementById('addScheduleBtn')?.addEventListener('click', addSchedule);
  await loadSchedules();
});

async function addSchedule() {
  const url = document.getElementById('schedUrl')?.value?.trim();
  const dateTime = document.getElementById('schedDateTime')?.value;
  const interval = parseInt(document.getElementById('schedRepeat')?.value || '0');
  const type = document.getElementById('schedType')?.value || 'fullpage';
  const label = document.getElementById('schedLabel')?.value?.trim() || url;
  const keepOpen = document.getElementById('schedKeepOpen')?.checked || false;
  const notify = document.getElementById('schedNotify')?.checked !== false;

  if (!url) { showToast('Please enter a URL', 'error'); return; }
  if (!url.startsWith('http')) { showToast('URL must start with http:// or https://', 'error'); return; }
  if (!dateTime) { showToast('Please select a time', 'error'); return; }

  const nextRun = new Date(dateTime).toISOString();

  await chrome.runtime.sendMessage({
    action: 'SCHEDULE_CAPTURE',
    schedule: { url, nextRun, intervalMinutes: interval, type, label, keepOpen, notify }
  });

  // Clear form
  document.getElementById('schedUrl').value = '';
  document.getElementById('schedLabel').value = '';

  showToast('Schedule added!', 'success');
  await loadSchedules();
}

async function loadSchedules() {
  const result = await chrome.runtime.sendMessage({ action: 'GET_SCHEDULES' });
  const schedules = result?.schedules || [];
  
  document.getElementById('activeCount').textContent = `${schedules.length} active`;
  renderSchedules(schedules);
}

function renderSchedules(schedules) {
  const list = document.getElementById('schedulesList');
  if (!list) return;

  if (schedules.length === 0) {
    list.innerHTML = `
      <div class="empty-state">
        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.15)" stroke-width="1">
          <rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>
        </svg>
        <p>No schedules yet</p>
        <span>Add a schedule above to automatically capture pages</span>
      </div>`;
    return;
  }

  list.innerHTML = schedules.map(s => {
    const repeatLabel = getRepeatLabel(s.intervalMinutes);
    const nextDate = formatDate(s.nextRun);
    
    return `
      <div class="schedule-card" data-id="${s.id}">
        <div class="sched-icon">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <rect x="3" y="4" width="18" height="18" rx="2"/>
            <line x1="16" y1="2" x2="16" y2="6"/>
            <line x1="8" y1="2" x2="8" y2="6"/>
            <line x1="3" y1="10" x2="21" y2="10"/>
          </svg>
        </div>
        <div class="sched-info">
          <div class="sched-label">${escapeHtml(s.label || new URL(s.url).hostname)}</div>
          <div class="sched-url">${escapeHtml(s.url)}</div>
          <div class="sched-meta">Next run: ${nextDate}</div>
        </div>
        <div class="sched-badges">
          <span class="sched-badge">${s.type || 'full'}</span>
          ${s.intervalMinutes ? `<span class="sched-badge">${repeatLabel}</span>` : ''}
        </div>
        <button class="sched-del" data-id="${s.id}" title="Delete">×</button>
      </div>
    `;
  }).join('');

  list.querySelectorAll('.sched-del').forEach(btn => {
    btn.addEventListener('click', async () => {
      await chrome.runtime.sendMessage({ action: 'DELETE_SCHEDULE', id: btn.dataset.id });
      showToast('Schedule removed', 'info');
      await loadSchedules();
    });
  });
}

function getRepeatLabel(minutes) {
  if (!minutes) return 'once';
  if (minutes < 60) return `${minutes}m`;
  if (minutes < 1440) return `${minutes / 60}h`;
  if (minutes < 10080) return 'daily';
  return 'weekly';
}

function formatDate(iso) {
  return new Date(iso).toLocaleString(undefined, {
    month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
  });
}

function escapeHtml(str) {
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function showToast(msg, type = 'info') {
  const toast = document.getElementById('toast');
  if (!toast) return;
  toast.textContent = msg;
  toast.className = `toast ${type} show`;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => toast.classList.remove('show'), 2500);
}
