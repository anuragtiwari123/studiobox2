(function () {
  const activationCodeKey = 'StudioBox-activation-code-v1';
  let adsInitialized = false;

  function addScript(source, async, parent = document.head) {
    const script = document.createElement('script');
    script.src = source;
    script.async = async;
    script.setAttribute('data-cfasync', 'false');
    parent.appendChild(script);
  }

  function showBauvalAds(placement) {
    if (adsInitialized || !(placement instanceof Element)) return;
    adsInitialized = true;

    const container = document.createElement('div');
    container.id = 'container-b534026c6567f404564495c44612b91d';
    placement.appendChild(container);

    const firstAd = document.createElement('script');
    firstAd.async = true;
    firstAd.setAttribute('fetchpriority', 'high');
    firstAd.setAttribute('data-cfasync', 'false');
    firstAd.src = 'https://bauval.org/21/b534026c6567f404564495c44612b91d';
    document.head.appendChild(firstAd);

    addScript('https://bauval.org/14/2021ddb964611682c4c564ce55da1717', false, placement);
    window.atOptions = {
      key: 'a6880e673baa3b7edf60c96da2fd1bad',
      format: 'iframe',
      height: 250,
      width: 300,
      params: {}
    };
    addScript('https://bauval.org/22/a6880e673baa3b7edf60c96da2fd1bad', false, placement);
  }

  function setPlacementHidden(placement, hidden) {
    placement.hidden = hidden;
    if (hidden) placement.style.display = 'none';
    else placement.style.removeProperty('display');
  }

  async function hasActiveProCode() {
    let activationCode = '';
    try {
      activationCode = localStorage.getItem(activationCodeKey) || '';
    } catch (error) {
      console.warn('Could not check the saved Pro activation before loading ads.', error);
      return true;
    }
    if (!activationCode) return Boolean(window.StudioBoxMembership?.isPro());

    try {
      const response = await fetch('/api/razorpay/restore-activation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ activationCode })
      });
      if (!response.ok) return response.status >= 500;
      const status = await response.json();
      return status.verified === true && status.isPro === true;
    } catch (error) {
      console.warn('Could not verify Pro status before loading ads.', error);
      return true;
    }
  }

  function renderSlot(placement) {
    if (!(placement instanceof Element)) return;
    if (window.StudioBoxMembership?.isPro()) {
      setPlacementHidden(placement, true);
      return;
    }
    showBauvalAds(placement);
  }

  function placementsForPage() {
    let placements = Array.from(document.querySelectorAll('.ad-slot'));
    if (placements.length) return placements;
    const placement = document.createElement('aside');
    placement.className = 'ad-slot';
    placement.setAttribute('aria-label', 'Advertisement');
    placement.style.cssText = 'min-height:250px;max-width:100%;margin:16px auto;text-align:center';
    const main = document.querySelector('main') || document.body;
    main.insertBefore(placement, main.firstChild);
    placements = [placement];
    return placements;
  }

  window.StudioBoxAds = { renderSlot };
  window.addEventListener('StudioBoxMembershipChanged', event => {
    document.querySelectorAll('.ad-slot').forEach(slot => {
      setPlacementHidden(slot, Boolean(event.detail?.isPro));
    });
  });

  const placements = placementsForPage();
  placements.forEach(slot => setPlacementHidden(slot, true));
  hasActiveProCode().then(isPro => {
    if (isPro) return;
    placements.forEach(slot => {
      setPlacementHidden(slot, false);
      renderSlot(slot);
    });
  });
})();
