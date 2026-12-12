(function () {
  const activationCodeKey = 'StudioBox-activation-code-v1';
  const blockedPages = /\/(?:login|signup)\.html$/i;
  const currentPath = new URL(window.location.href).pathname;
  const isSinglePageApp = Boolean(document.getElementById('accountDashboardDialog'));
  const adFormats = {
    '300x250': { key: 'a6880e673baa3b7edf60c96da2fd1bad', width: 300, height: 250 },
    '728x90': { key: '23dcaf898bd4096be001131de3568631', width: 728, height: 90 },
    '160x600': { key: '31d3d39b40486c29104f7dc84d2c1d00', width: 160, height: 600 }
  };
  const nativeAdKey = 'b534026c6567f404564495c44612b91d';
  const dismissedSideAdKey = 'StudioBox-side-ad-dismissed';
  let membershipVerified = !isSinglePageApp;
  let verifiedPro = false;

  if (blockedPages.test(currentPath)) return;

  function setSlotHidden(slot, hidden) {
    slot.hidden = hidden;
    slot.style.display = hidden ? 'none' : 'grid';
  }

  function isAccountDialogOpen() {
    return Array.from(document.querySelectorAll('dialog[open]'))
      .some(dialog => /accountDashboardDialog|settingsDialog/.test(dialog.id));
  }

  function addSafeCreative(slot, formatName) {
    if (slot.dataset.safeAdFormat === formatName) return;
    const format = adFormats[formatName] || adFormats['300x250'];
    slot.dataset.safeAdFormat = formatName;
    slot.replaceChildren();

    const frame = document.createElement('iframe');
    frame.title = 'Advertisement';
    frame.loading = 'lazy';
    frame.referrerPolicy = 'no-referrer';
    frame.sandbox = 'allow-scripts';
    frame.style.cssText = `display:block;width:min(100%,${format.width}px);height:${format.height}px;margin:auto;border:0;overflow:hidden`;
    const containerId = `container-${format.key}`;
    const markup = `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;width:100%;height:100%;overflow:hidden}#${containerId}{width:100%;min-height:${format.height}px}body{display:grid;place-items:center}</style><div id="${containerId}"></div><script>window.atOptions={key:'${format.key}',format:'iframe',height:${format.height},width:${format.width},params:{}};<\/script><script data-cfasync="false" src="https://bauval.org/22/${format.key}"><\/script>`;
    frame.srcdoc = markup;
    slot.appendChild(frame);
  }

  function addSafeNativeCreative(slot) {
    if (slot.dataset.safeAdFormat === 'native') return;
    slot.dataset.safeAdFormat = 'native';
    slot.replaceChildren();

    const frame = document.createElement('iframe');
    frame.title = 'Advertisement';
    frame.loading = 'lazy';
    frame.referrerPolicy = 'no-referrer';
    frame.sandbox = 'allow-scripts';
    frame.style.cssText = 'display:block;width:min(100%,340px);height:360px;margin:auto;border:0;overflow:hidden';
    const containerId = `container-${nativeAdKey}`;
    frame.srcdoc = `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;width:100%;min-height:100%;overflow:hidden}#${containerId}{width:100%;min-height:340px}</style><div id="${containerId}"></div><script async fetchpriority="high" data-cfasync="false" src="https://bauval.org/21/${nativeAdKey}"><\/script>`;
    slot.appendChild(frame);
  }

  function isPro() {
    return verifiedPro || Boolean(window.StudioBoxMembership?.isPro());
  }

  function makeAdSlot(format, label) {
    const slot = document.createElement('aside');
    slot.className = 'ad-slot';
    slot.dataset.adSize = format;
    slot.style.cssText = `display:grid;place-items:center;min-height:${format === '728x90' ? 100 : 260}px;margin:20px auto;padding:0;border:0;border-radius:0;background:transparent`;
    slot.setAttribute('aria-label', label || 'Advertisement');
    return slot;
  }

  function ensureAdPlacements() {
    const main = document.querySelector('main') || document.body;
    let contentSlot = Array.from(document.querySelectorAll('.ad-slot'))
      .find(slot => !slot.closest('.tool-section') && !['728x90', 'native'].includes(slot.dataset.adSize));
    if (!contentSlot) {
      contentSlot = makeAdSlot('300x250', 'Advertisement');
      const firstCard = main.querySelector(':scope > .card');
      const pageHeader = main.querySelector(':scope > .page-header');
      if (pageHeader) pageHeader.after(contentSlot);
      else if (firstCard) firstCard.after(contentSlot);
      else main.appendChild(contentSlot);
    } else {
      contentSlot.dataset.adSize = contentSlot.dataset.adSize || '300x250';
    }
    contentSlot.style.cssText = 'display:grid;place-items:center;min-height:260px;margin:20px auto;padding:0;border:0;border-radius:0;background:transparent';

    if (!document.querySelector('.ad-slot[data-ad-size="728x90"]')) {
      const footerSlot = makeAdSlot('728x90', 'Footer advertisement');
      const footer = main.querySelector('footer') || document.querySelector('footer');
      if (footer && main.contains(footer)) footer.before(footerSlot);
      else main.appendChild(footerSlot);
    }
    const footerSlot = document.querySelector('.ad-slot[data-ad-size="728x90"]');
    if (footerSlot) {
      footerSlot.style.cssText = 'display:grid;place-items:center;min-height:100px;margin:20px auto;padding:0;border:0;border-radius:0;background:transparent';
    }

    if (!document.querySelector('.ad-slot[data-ad-size="native"]')) {
      const nativeSlot = makeAdSlot('native', 'Native advertisement');
      nativeSlot.style.cssText = 'display:grid;place-items:center;min-height:360px;margin:20px auto;padding:0;border:0;border-radius:0;background:transparent';
      const contentSlot = Array.from(document.querySelectorAll('.ad-slot'))
        .find(slot => !slot.closest('.tool-section') && !['728x90', 'native'].includes(slot.dataset.adSize));
      if (contentSlot) contentSlot.after(nativeSlot);
      else main.appendChild(nativeSlot);
    }
  }

  function createSideAd() {
    if (document.querySelector('.ad-sidebar-slot')) return;
    let dismissed = false;
    try {
      dismissed = sessionStorage.getItem(dismissedSideAdKey) === 'true';
    } catch (error) {
      console.warn('Could not read the side-ad preference.', error);
    }
    if (dismissed) return;

    const slot = document.createElement('aside');
    slot.className = 'ad-sidebar-slot';
    slot.setAttribute('aria-label', 'Advertisement');
    slot.style.cssText = 'position:fixed;z-index:25;top:50%;right:max(8px,calc((100vw - 1440px)/2 - 176px));width:176px;height:616px;transform:translateY(-50%);padding:8px;border:1px solid #d5ded8;border-radius:12px;background:#fff;box-shadow:0 6px 24px #10231b20;box-sizing:border-box';
    const close = document.createElement('button');
    close.type = 'button';
    close.textContent = '×';
    close.setAttribute('aria-label', 'Close advertisement');
    close.style.cssText = 'position:absolute;z-index:2;top:4px;right:4px;width:28px;height:28px;border:1px solid #d5ded8;border-radius:50%;background:#fff;color:#1f2937;font-size:20px;line-height:1;cursor:pointer';
    close.addEventListener('click', () => {
      slot.remove();
      try {
        sessionStorage.setItem(dismissedSideAdKey, 'true');
      } catch (error) {
        console.warn('Could not save the side-ad dismissal.', error);
      }
    });
    const creative = document.createElement('div');
    creative.className = 'ad-sidebar-creative';
    creative.dataset.adSize = '160x600';
    creative.style.cssText = 'width:100%;height:100%;display:grid;place-items:center;overflow:hidden';
    slot.append(close, creative);
    document.body.appendChild(slot);
  }

  function syncSlots() {
    const suppress = !membershipVerified || isPro() || isAccountDialogOpen();
    document.querySelectorAll('.ad-slot').forEach(slot => {
      const section = slot.closest('.tool-section');
      const inactiveTool = section && !section.classList.contains('active');
      const hidden = suppress || Boolean(inactiveTool);
      const formatName = slot.dataset.adSize || '300x250';
      slot.dataset.adSize = formatName;
      slot.style.minHeight = formatName === '728x90' ? '100px' : formatName === 'native' ? '360px' : '260px';
      slot.style.margin = '20px auto';
      slot.style.padding = '0';
      slot.style.border = '0';
      slot.style.borderRadius = '0';
      slot.style.background = 'transparent';
      setSlotHidden(slot, hidden);
      if (!hidden) {
        if (formatName === 'native') addSafeNativeCreative(slot);
        else addSafeCreative(slot, formatName);
      }
    });
    const sideAd = document.querySelector('.ad-sidebar-slot');
    if (sideAd) {
      const onToolPage = /\/tools\//i.test(currentPath) || Boolean(document.querySelector('.tool-section.active'));
      const visible = !suppress && onToolPage && window.innerWidth >= 1820;
      setSlotHidden(sideAd, !visible);
      if (visible) addSafeCreative(sideAd.querySelector('.ad-sidebar-creative'), '160x600');
    }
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
      const requestOptions = {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ activationCode })
      };
      let response = await fetch('/api/restore-pro', requestOptions);
      if (response.status === 404) response = await fetch('/api/razorpay/restore-activation', requestOptions);
      if (!response.ok) {
        membershipVerified = false;
        verifiedPro = false;
        syncSlots();
        return;
      }
      const result = await response.json();
      membershipVerified = result.valid === true || result.verified === true;
      verifiedPro = membershipVerified && (result.isPro === true || result.valid === true);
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
    ensureAdPlacements();
    createSideAd();
    syncSlots();
    if (!isSinglePageApp) checkSavedActivation();
  });
  document.addEventListener('StudioBoxToolChanged', syncSlots);
  window.addEventListener('resize', syncSlots, { passive: true });
  const dialogObserver = new MutationObserver(syncSlots);
  dialogObserver.observe(document.documentElement, {
    subtree: true,
    attributes: true,
    attributeFilter: ['open', 'class']
  });
  if (document.readyState !== 'loading') {
    ensureAdPlacements();
    createSideAd();
    syncSlots();
    if (!isSinglePageApp) checkSavedActivation();
  }
})();
