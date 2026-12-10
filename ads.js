(function () {
  const activationCodeKey = 'StudioBox-activation-code-v1';
  const blockedPages = /\/(?:login|signup|forgot-password)\.html$/i;
  const currentPath = new URL(window.location.href).pathname;
  const isSinglePageApp = Boolean(document.getElementById('accountDashboardDialog'));
  let membershipVerified = !isSinglePageApp;
  let verifiedPro = false;

  if (blockedPages.test(currentPath)) return;

  function setSlotHidden(slot, hidden) {
    slot.hidden = hidden;
    slot.style.display = hidden ? 'none' : '';
  }

  function isAccountDialogOpen() {
    return Array.from(document.querySelectorAll('dialog[open]'))
      .some(dialog => /accountDashboardDialog|settingsDialog/.test(dialog.id));
  }

  function addSafeBanner(slot) {
    if (slot.dataset.safeBanner === 'ready') return;
    slot.dataset.safeBanner = 'ready';
    slot.replaceChildren();

    const frame = document.createElement('iframe');
    frame.title = 'Advertisement';
    frame.loading = 'lazy';
    frame.referrerPolicy = 'no-referrer';
    frame.sandbox = 'allow-scripts';
    frame.style.cssText = 'display:block;width:min(100%,728px);height:100px;margin:auto;border:0;overflow:hidden';
    const markup = `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;width:100%;height:100%;overflow:hidden}#container-23dcaf898bd4096be001131de3568631{width:100%;min-height:90px}body{display:grid;place-items:center}</style><div id="container-23dcaf898bd4096be001131de3568631"></div><script>window.atOptions={key:'23dcaf898bd4096be001131de3568631',format:'iframe',height:90,width:728,params:{}};<\/script><script data-cfasync="false" src="https://bauval.org/22/23dcaf898bd4096be001131de3568631"><\/script>`;
    frame.srcdoc = markup;
    slot.appendChild(frame);
  }

  function isPro() {
    return verifiedPro || Boolean(window.StudioBoxMembership?.isPro());
  }

  function ensureFooterSlot() {
    if (document.querySelector('.ad-slot')) return;
    const main = document.querySelector('main') || document.body;
    const slot = document.createElement('aside');
    slot.className = 'ad-slot';
    slot.setAttribute('aria-label', 'Advertisement');
    slot.style.cssText = 'min-height:110px;max-width:100%;margin:24px auto;text-align:center';
    const footer = main.querySelector('footer');
    if (footer) footer.before(slot);
    else main.appendChild(slot);
  }

  function syncSlots() {
    const suppress = !membershipVerified || isPro() || isAccountDialogOpen();
    document.querySelectorAll('.ad-slot').forEach(slot => {
      const section = slot.closest('.tool-section');
      const inactiveTool = section && !section.classList.contains('active');
      const hidden = suppress || Boolean(inactiveTool);
      setSlotHidden(slot, hidden);
      if (!hidden) addSafeBanner(slot);
    });
  }

  async function checkSavedActivation() {
    let activationCode;
    try {
      activationCode = localStorage.getItem(activationCodeKey) || '';
    } catch (error) {
      console.warn('Could not check the saved Pro activation before displaying ads.', error);
      membershipVerified = false;
      syncSlots();
      return;
    }
    if (!activationCode) {
      membershipVerified = true;
      syncSlots();
      return;
    }
    try {
      const response = await fetch('/api/razorpay/restore-activation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ activationCode })
      });
      if (!response.ok) {
        membershipVerified = false;
        verifiedPro = false;
        syncSlots();
        return;
      }
      const result = await response.json();
      membershipVerified = result.verified === true;
      verifiedPro = membershipVerified && result.isPro === true;
      syncSlots();
    } catch (error) {
      console.warn('Could not verify the saved Pro activation before displaying ads.', error);
      membershipVerified = false;
      syncSlots();
    }
  }

  window.StudioBoxAds = { renderSlot: syncSlots };
  window.addEventListener('StudioBoxMembershipChanged', syncSlots);
  window.addEventListener('StudioBoxMembershipReady', event => {
    membershipVerified = event.detail?.verified === true;
    verifiedPro = membershipVerified && event.detail?.isPro === true;
    syncSlots();
  });
  document.addEventListener('toggle', event => {
    if (event.target instanceof HTMLDialogElement) syncSlots();
  }, true);
  document.addEventListener('DOMContentLoaded', () => {
    ensureFooterSlot();
    syncSlots();
    if (!isSinglePageApp) checkSavedActivation();
  });
  document.addEventListener('StudioBoxToolChanged', syncSlots);
  const dialogObserver = new MutationObserver(syncSlots);
  dialogObserver.observe(document.documentElement, {
    subtree: true,
    attributes: true,
    attributeFilter: ['open', 'class']
  });
  if (document.readyState !== 'loading') {
    ensureFooterSlot();
    syncSlots();
    if (!isSinglePageApp) checkSavedActivation();
  }
})();
