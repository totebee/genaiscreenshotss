// ============================================================
// GenAIScreenShots — Payment Page (ExtensionPay)
// Extension ID: screenshots
// ============================================================
'use strict';

const EXTPAY_ID = 'screenshots';

document.addEventListener('DOMContentLoaded', async () => {
  // Initialize ExtPay
  const extpay = ExtPay(EXTPAY_ID);

  // Check current user status
  try {
    const user = await extpay.getUser();
    if (user.paid) {
      showAlreadyPro();
    }
  } catch (e) {
    console.log('ExtPay: User check failed (normal if not signed in)', e.message);
  }

  // Pay button handler
  document.getElementById('payBtn')?.addEventListener('click', () => {
    extpay.openPaymentPage();
  });
});

function showAlreadyPro() {
  const cta = document.getElementById('payBtn');
  if (cta) {
    cta.textContent = '✓ You\'re already Pro!';
    cta.style.background = 'linear-gradient(135deg, rgba(74,222,128,0.3), rgba(34,197,94,0.3))';
    cta.style.border = '1px solid rgba(74,222,128,0.4)';
    cta.style.cursor = 'default';
    cta.disabled = true;
  }

  const hero = document.querySelector('.pay-hero h1');
  if (hero) hero.innerHTML = 'You\'re on <span class="grad-text">Pro! 🎉</span>';

  const sub = document.querySelector('.sub');
  if (sub) sub.textContent = 'All Pro features are active. Thank you for supporting GenAIScreenShots!';
}
