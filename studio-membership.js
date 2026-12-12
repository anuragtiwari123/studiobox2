(function () {
  const FREE_DAILY_CREDITS = 5;
  const STORAGE_PREFIX = 'StudioBox-membership-v1:';
  const ACTIVATION_CODE_KEY = 'StudioBox-activation-code-v1';
  const SETTINGS_KEY = 'StudioBox-settings-v1';
  const WORKER_ENDPOINTS = Object.freeze({
    createOrder: '/api/create-order',
    verifyPayment: '/api/verify-payment',
    subscriptionStatus: '/api/razorpay/subscription-status',
    restoreActivation: '/api/restore-pro',
    legacyRestoreActivation: '/api/razorpay/restore-activation',
    consumeAICredit: '/api/ai/consume-credit'
  });
  const plans = {
    monthly: { name: 'Pro Monthly', label: '₹99 / month' },
    yearly: { name: 'Pro Yearly', label: '₹499 / year' }
  };
  let user = { uid: 'guest', displayName: 'Guest', email: '', phoneNumber: '', photoURL: '' };
  let checkoutScriptPromise = null;
  let verifiedPro = false;
  let verifiedPlan = 'Free';
  let verifiedExpiresAt = '';
  let verifiedPaymentId = '';
  let verifiedAt = '';
  let subscriptionRequestId = 0;
  let authStateReady = false;

  function localDateKey() {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).formatToParts(new Date());
    const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
    return `${values.year}-${values.month}-${values.day}`;
  }

  function openSettingsDialog() {
    const dialog = document.getElementById('settingsDialog');
    if (!dialog) return;
    const settings = readSettings();
    const get = id => document.getElementById(id);
    let regionMode = 'global';
    let themeMode = 'system';
    try {
      regionMode = localStorage.getItem('StudioBox-region-mode') || 'global';
      themeMode = localStorage.getItem('StudioBox-theme') || 'system';
    } catch (error) {
      console.warn('Could not read the saved region or theme preference.', error);
    }
    if (get('settingsExportFormat')) get('settingsExportFormat').value = settings.exportFormat || 'match';
    if (get('settingsExportQuality')) get('settingsExportQuality').value = settings.quality || 'standard';
    if (get('settingsRegion')) get('settingsRegion').value = regionMode;
    if (get('settingsAutoDownload')) get('settingsAutoDownload').checked = settings.autoDownload !== false;
    if (get('settingsTheme')) get('settingsTheme').value = themeMode;
    const qualityInput = get('quality');
    if (qualityInput) qualityInput.value = settings.quality === 'hd' ? '95' : '80';
    const formatSelect = get('imageFormatSelect');
    const formatMap = { jpeg: 'image/jpeg', png: 'image/png' };
    if (formatSelect && !formatSelect.dataset.userSelected && formatMap[settings.exportFormat]) {
      formatSelect.value = formatMap[settings.exportFormat];
    }
    renderHistory();
    if (!dialog.open) dialog.showModal();
  }

  function saveSettingsField(field, value) {
    const settings = readSettings();
    settings[field] = value;
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
      setStatus('settingsStatus', 'Preferences saved on this device.', false);
      return true;
    } catch (error) {
      console.error('Could not save StudioBox preferences.', error);
      setStatus('settingsStatus', 'Could not save this preference in your browser.', true);
      return false;
    }
  }

  function updateSetting(field, value) {
    if (!saveSettingsField(field, value)) return;
    if (field === 'region') {
      const button = document.getElementById('regionToggle');
      const desiredRegion = value === 'india' ? 'india' : 'global';
      const isIndia = button?.getAttribute('aria-pressed') === 'true';
      if (button && isIndia !== (desiredRegion === 'india')) button.click();
    } else if (field === 'theme') {
      try {
        localStorage.setItem('StudioBox-theme', value);
      } catch (error) {
        console.error('Could not save the selected theme.', error);
        setStatus('settingsStatus', 'Could not save the theme preference in this browser.', true);
        return;
      }
      window.StudioBoxApplyTheme?.(value);
    } else if (field === 'quality') {
      const qualityInput = document.getElementById('quality');
      if (qualityInput) qualityInput.value = value === 'hd' ? '95' : '80';
    } else if (field === 'exportFormat') {
      const formatSelect = document.getElementById('imageFormatSelect');
      const formats = { jpeg: 'image/jpeg', png: 'image/png' };
      if (formatSelect) {
        formatSelect.dataset.userSelected = 'false';
        if (formats[value]) formatSelect.value = formats[value];
        window.prepareImageFormatConversion?.();
      }
    } else if (field === 'autoDownload') {
      window.dispatchEvent(new CustomEvent('StudioBoxSettingsChanged'));
    }
  }

  function clearRecentHistory() {
    try {
      localStorage.removeItem('StudioBox-recent-tools');
      renderHistory();
      window.StudioBoxRenderRecentTools?.();
      setStatus('settingsStatus', 'Recent tool history cleared.', false);
    } catch (error) {
      console.error('Could not clear recent StudioBox history.', error);
      setStatus('settingsStatus', 'Could not clear recent history in this browser.', true);
    }
  }

  async function clearCachedFilesAndHistory() {
    if (!window.confirm('Clear recent tool history and this app’s offline copies from this device?')) return;
    clearRecentHistory();
    if (!('caches' in window)) {
      setStatus('settingsStatus', 'History cleared. Offline storage is not available in this browser.', false);
      return;
    }
    try {
      const cacheNames = await caches.keys();
      await Promise.all(cacheNames
        .filter(name => name.startsWith('StudioBox-pwa-'))
        .map(name => caches.delete(name)));
      setStatus('settingsStatus', 'Recent history and offline copies cleared.', false);
    } catch (error) {
      console.error('Could not clear StudioBox offline copies.', error);
      setStatus('settingsStatus', 'History was cleared, but offline copies could not be removed.', true);
    }
  }

  async function signOutFromDashboard() {
    if (typeof window.StudioBoxSignOut !== 'function') {
      setStatus('accountDashboardStatus', 'Sign out is available after you connect an account.', false);
      return;
    }
    try {
      await window.StudioBoxSignOut();
      closeMembershipDialog('accountDashboardDialog');
    } catch (error) {
      console.error('StudioBox sign-out failed.', error);
      setStatus('accountDashboardStatus', 'Could not sign out. Please try again.', true);
    }
  }

  async function copyAccountActivationCode() {
    const code = document.getElementById('accountDashboardActivationCode')?.value || '';
    if (!code) {
      setStatus('accountDashboardStatus', 'No activation code is saved in this browser.', false);
      return;
    }
    try {
      await navigator.clipboard.writeText(code);
      setStatus('accountDashboardStatus', 'Activation code copied.', false);
    } catch (error) {
      console.error('Could not copy the account activation code.', error);
      setStatus('accountDashboardStatus', 'Select and copy the activation code above.', true);
    }
  }

  function storageKey() {
    return `${STORAGE_PREFIX}${user.uid || 'guest'}`;
  }

  function freshRecord() {
    return { date: localDateKey(), credits: FREE_DAILY_CREDITS, isPro: false, plan: 'Free', expiresAt: '' };
  }

  function readRecord() {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey()) || 'null');
      if (!saved || typeof saved !== 'object') return freshRecord();
      const record = {
        date: typeof saved.date === 'string' ? saved.date : localDateKey(),
        credits: Number.isInteger(saved.credits) ? Math.min(FREE_DAILY_CREDITS, Math.max(0, saved.credits)) : FREE_DAILY_CREDITS,
        isPro: saved.isPro === true,
        plan: typeof saved.plan === 'string' ? saved.plan : 'Free',
        expiresAt: typeof saved.expiresAt === 'string' ? saved.expiresAt : ''
      };
      if (record.date !== localDateKey()) {
        record.date = localDateKey();
        record.credits = FREE_DAILY_CREDITS;
      }
      record.isPro = verifiedPro;
      record.plan = verifiedPro ? verifiedPlan : 'Free';
      return record;
    } catch (error) {
      console.warn('Could not read StudioBox membership settings.', error);
      return freshRecord();
    }
  }

  function writeRecord(record) {
    try {
      localStorage.setItem(storageKey(), JSON.stringify(record));
    } catch (error) {
      console.error('Could not save StudioBox membership settings.', error);
      setStatus('accountDashboardStatus', 'Account settings could not be saved in this browser.', true);
    }
    renderMembership();
  }

  function setStatus(id, message, isError) {
    const element = document.getElementById(id);
    if (!element) return;
    element.textContent = message;
    element.classList.toggle('error', Boolean(isError));
  }

  function dispatchMembership(record) {
    window.dispatchEvent(new CustomEvent('StudioBoxMembershipChanged', {
      detail: { isPro: record.isPro, plan: record.plan, credits: record.credits }
    }));
  }

  function dispatchMembershipReady(verified) {
    window.dispatchEvent(new CustomEvent('StudioBoxMembershipReady', {
      detail: { verified, isPro: isPro() }
    }));
  }

  function isPro() {
    return verifiedPro && (!verifiedExpiresAt || Date.parse(verifiedExpiresAt) > Date.now());
  }

  function remainingCredits() {
    return isPro() ? Infinity : 0;
  }

  function getActivationCode() {
    return isPro() ? savedActivationCode() : '';
  }

  function readSettings() {
    try {
      const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}');
      return saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
    } catch (error) {
      console.warn('Could not read StudioBox preferences.', error);
      return {};
    }
  }

  function autoDownloadEnabled() {
    return readSettings().autoDownload !== false;
  }

  function exportScale() {
    return readSettings().quality === 'hd' ? 3 : 2;
  }

  function exportFormat() {
    return readSettings().exportFormat || 'match';
  }

  async function consumeAI() {
    if (isPro()) return { allowed: true, unlimited: true };
    openProModal();
    return { allowed: false, remaining: 0, message: 'Upgrade to Pro to unlock all AI Studio tools.' };
  }

  function savedActivationCode() {
    try {
      return localStorage.getItem(ACTIVATION_CODE_KEY) || '';
    } catch (error) {
      console.warn('Could not read the StudioBox activation code.', error);
      return '';
    }
  }

  function applyVerifiedMembership(status, code) {
    verifiedPro = status.verified === true && status.isPro === true;
    verifiedPlan = verifiedPro ? status.plan || 'Pro' : 'Free';
    const asDate = value => typeof value === 'number' || typeof value === 'string' ? new Date(value) : null;
    const expiry = asDate(status.expiresAt);
    const verifiedDate = asDate(status.verifiedAt);
    verifiedExpiresAt = expiry && Number.isFinite(expiry.getTime()) ? expiry.toISOString() : '';
    verifiedPaymentId = typeof status.paymentId === 'string' ? status.paymentId : '';
    verifiedAt = verifiedDate && Number.isFinite(verifiedDate.getTime()) ? verifiedDate.toISOString() : '';
    if (code) {
      try {
        localStorage.setItem(ACTIVATION_CODE_KEY, code);
      } catch (error) {
        console.error('Pro is active, but the activation code could not be saved in this browser.', error);
      }
    }
    const record = readRecord();
    record.isPro = verifiedPro;
    record.plan = verifiedPlan;
    record.expiresAt = verifiedExpiresAt;
    record.date = localDateKey();
    writeRecord(record);
    return record;
  }

  async function restoreWithActivationCode(code) {
    const requestOptions = {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ activationCode: code })
    };
    let result = await fetch(WORKER_ENDPOINTS.restoreActivation, requestOptions);
    if (result.status === 404 && /^SB-PRO-[23456789A-HJ-NP-Z]{10}$/.test(code.trim().toUpperCase())) {
      result = await fetch(WORKER_ENDPOINTS.legacyRestoreActivation, requestOptions);
    }
    const status = await result.json().catch(() => ({}));
    if (!result.ok) throw new Error(status.message || status.error || 'Could not confirm this activation code. Check your connection and try again.');
    if ((status.valid !== true && status.verified !== true) || status.isPro !== true) {
      throw new Error('This activation code is invalid or has expired.');
    }
    applyVerifiedMembership(status, status.activationCode || code.trim().toUpperCase());
    return status;
  }

  async function refreshVerifiedSubscription() {
    const requestId = ++subscriptionRequestId;
    verifiedPro = false;
    verifiedPlan = 'Free';
    verifiedExpiresAt = '';
    verifiedPaymentId = '';
    verifiedAt = '';
    renderMembership();
    const activationCode = savedActivationCode();
    if (activationCode) {
      setStatus('accountDashboardStatus', 'Checking your Pro activation…', false);
      try {
        const status = await restoreWithActivationCode(activationCode);
        if (requestId !== subscriptionRequestId) return;
        dispatchMembershipReady(true);
        setStatus('accountDashboardStatus', `${status.plan} is active in this browser.`, false);
      } catch (error) {
        console.warn('Could not restore StudioBox Pro with the saved activation code.', error);
        if (requestId === subscriptionRequestId) {
          dispatchMembershipReady(false);
          setStatus('accountDashboardStatus', error.message || 'Could not restore Pro access. Check your connection and try again.', true);
        }
      }
      return;
    }
    if (!user.uid || user.uid === 'guest') {
      if (!authStateReady) return;
      dispatchMembershipReady(true);
      setStatus('accountDashboardStatus', 'Enter your activation code to restore Pro access.', false);
      return;
    }
    setStatus('accountDashboardStatus', 'Checking your membership…', false);
    try {
      const getIdToken = window.StudioBoxAuth?.getIdToken;
      const token = typeof getIdToken === 'function' ? await getIdToken() : '';
      if (!token) throw new Error('Your sign-in session has expired.');
      if (requestId !== subscriptionRequestId) return;
      const status = await authorizedRequest(WORKER_ENDPOINTS.subscriptionStatus, {}, token);
      if (requestId !== subscriptionRequestId) return;
      applyVerifiedMembership(status, '');
      dispatchMembershipReady(true);
      setStatus(
        'accountDashboardStatus',
        verifiedPro ? `${verifiedPlan} access is active on this account.` : 'No active Pro plan was found on this account.',
        false
      );
    } catch (error) {
      console.warn('Could not refresh the verified StudioBox subscription.', error);
      if (requestId === subscriptionRequestId) {
        dispatchMembershipReady(false);
        setStatus('accountDashboardStatus', 'Plan details could not be refreshed. Your saved activation code is still available.', false);
      }
    }
  }

  function renderMembership() {
    const record = readRecord();
    const creditLabel = record.isPro ? 'AI Studio · Pro' : 'AI Studio · Pro access required';
    const creditText = document.getElementById('headerCreditText');
    const avatar = document.getElementById('headerCreditAvatar');
    const name = document.getElementById('headerCreditName');
    const proButton = document.getElementById('headerProButton');
    if (creditText) creditText.textContent = creditLabel;
    if (name) name.textContent = user.displayName || user.email || 'Your account';
    if (avatar) {
      const initial = (user.displayName || user.email || 'S').trim().charAt(0).toUpperCase() || 'S';
      avatar.textContent = record.isPro ? '👑' : initial;
      avatar.style.backgroundImage = '';
    }

    if (proButton) {
      proButton.textContent = record.isPro ? '👑 Pro active' : '👑 Pro';
      proButton.setAttribute('aria-label', record.isPro ? `Pro active: ${record.plan}` : 'View Pro plans');
    }
    const dashboardCredits = document.getElementById('dashboardCreditCount');
    const dashboardPlan = document.getElementById('dashboardPlanName');
    const dashboardUser = document.getElementById('dashboardUserName');
    if (dashboardCredits) dashboardCredits.textContent = record.isPro ? '∞' : 'Pro';
    if (dashboardPlan) dashboardPlan.textContent = record.plan;
    if (dashboardUser) dashboardUser.textContent = user.displayName || user.email || 'Guest';
    const accountEmail = document.getElementById('accountDashboardEmail');
    const accountName = document.getElementById('accountDashboardName');
    const accountAvatar = document.getElementById('accountDashboardAvatar');
    const accountActivationCode = document.getElementById('accountDashboardActivationCode');
    const accountFavoritesCount = document.getElementById('accountFavoritesCount');
    const signOutButton = document.getElementById('accountSignOutButton');
    const accountExpiry = document.getElementById('accountPlanExpiry');
    const accountPaymentReference = document.getElementById('accountPaymentReference');
    const paymentNotice = document.getElementById('accountPaymentSuccess');
    if (accountEmail) accountEmail.textContent = user.email || 'No email address is linked to this account.';
    if (signOutButton) signOutButton.hidden = !user.uid || user.uid === 'guest';
    if (accountName) accountName.textContent = user.displayName || user.email || 'Guest';
    if (accountAvatar) {
      accountAvatar.textContent = (user.displayName || user.email || 'S').trim().charAt(0).toUpperCase() || 'S';
      let avatarUrl = '';
      try {
        const parsedAvatarUrl = new URL(user.photoURL);
        if (['https:', 'http:'].includes(parsedAvatarUrl.protocol)) avatarUrl = parsedAvatarUrl.href;
      } catch {
        avatarUrl = '';
      }
      accountAvatar.style.backgroundImage = avatarUrl ? `url("${avatarUrl}")` : '';
      accountAvatar.classList.toggle('has-image', Boolean(avatarUrl));
    }
    if (accountActivationCode) accountActivationCode.value = savedActivationCode();
    if (accountFavoritesCount) {
      const favorites = new Set();
      ['StudioBox-favorites', 'StudioBox-lab-favorites'].forEach(key => {
        try {
          const stored = JSON.parse(localStorage.getItem(key) || '[]');
          if (Array.isArray(stored)) stored.filter(value => typeof value === 'string').forEach(value => favorites.add(value));
        } catch (error) {
          console.warn(`Could not read saved items from ${key}.`, error);
        }
      });
      accountFavoritesCount.textContent = String(favorites.size);
    }
    if (accountExpiry) {
      const expiry = verifiedExpiresAt ? new Date(verifiedExpiresAt) : null;
      accountExpiry.textContent = expiry && Number.isFinite(expiry.getTime())
        ? `${verifiedPro ? 'Active until' : 'Ended'} ${new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(expiry)}`
        : verifiedPro ? 'Your Pro access is active.' : 'No active plan expiry.';
    }
    if (accountPaymentReference) {
      accountPaymentReference.textContent = verifiedPaymentId
        ? `Payment reference: ${verifiedPaymentId}${verifiedAt ? ` · confirmed ${new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(verifiedAt))}` : ''}`
        : 'No verified payment on this account yet.';
    }
    if (paymentNotice) {
      paymentNotice.hidden = !verifiedPaymentId;
      paymentNotice.textContent = !verifiedPaymentId
        ? ''
        : verifiedPro
          ? `Payment successful. ${verifiedPlan} is active on your account.`
          : `Your last payment was verified. The Pro plan ended${verifiedExpiresAt ? ` on ${new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(verifiedExpiresAt))}` : ''}.`;
    }
    dispatchMembership(record);
  }

  function closeMembershipDialog(id) {
    const dialog = document.getElementById(id);
    if (dialog?.open) dialog.close();
  }

  function openProModal() {
    const dialog = document.getElementById('proUpgradeDialog');
    setStatus('proCheckoutStatus', '');
    if (!dialog.open) dialog.showModal();
  }

  function showProCheckoutStatus(message, isError) {
    const dialog = document.getElementById('proUpgradeDialog');
    if (dialog && !dialog.open) dialog.showModal();
    setStatus('proCheckoutStatus', message, isError);
  }

  function renderHistory() {
    const list = document.getElementById('membershipToolHistory');
    if (!list) return;
    let history = [];
    try {
      const saved = JSON.parse(localStorage.getItem('StudioBox-recent-tools') || '[]');
      history = Array.isArray(saved) ? saved.filter(value => typeof value === 'string').slice(0, 8) : [];
    } catch (error) {
      console.warn('Could not read recent StudioBox tools.', error);
      setStatus('settingsStatus', 'Recent tool history could not be read.', true);
    }
    const friendlyNames = {
      'mockup-studio': 'AI Prompt-to-Screenshot & Mockup Studio',
      'youtube-ab-preview': 'YouTube Thumbnail A/B Previewer',
      thumbnail: 'Creator Studio'
    };
    list.replaceChildren();
    if (!history.length) {
      const empty = document.createElement('li');
      empty.className = 'tool-note';
      empty.textContent = 'Your recently opened tools will appear here.';
      list.appendChild(empty);
      return;
    }
    history.forEach(value => {
      const [toolId, mode] = value.split(':');
      const title = friendlyNames[toolId] || friendlyNames[mode] || toolId.replace(/-/g, ' ').replace(/\b\w/g, char => char.toUpperCase());
      const item = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = title;
      button.addEventListener('click', () => {
        closeMembershipDialog('settingsDialog');
        if (toolId === 'thumbnail' && mode) window.openCreativeStudio?.(mode);
        else window.switchTool?.(toolId);
      });
      item.appendChild(button);
      list.appendChild(item);
    });
  }

  function openAccountDashboard({ refresh = true } = {}) {
    renderMembership();
    const dialog = document.getElementById('accountDashboardDialog');
    if (!dialog.open) dialog.showModal();
    if (refresh) refreshVerifiedSubscription();
  }

  function loadRazorpay() {
    if (window.Razorpay) return Promise.resolve();
    if (!checkoutScriptPromise) {
      let script = document.querySelector('script[data-razorpay-checkout]');
      if (script && script.dataset.checkoutState === 'failed') {
        script.remove();
        script = null;
      }
      const isNewScript = !script;
      if (!script) {
        script = document.createElement('script');
        script.src = 'https://checkout.razorpay.com/v1/checkout.js';
        script.async = true;
        script.dataset.razorpayCheckout = 'true';
      }
      checkoutScriptPromise = waitForRazorpayScript(script).catch(error => {
        checkoutScriptPromise = null;
        throw error;
      });
      if (isNewScript) document.head.appendChild(script);
    }
    return checkoutScriptPromise;
  }

  function waitForRazorpayScript(script) {
    return new Promise((resolve, reject) => {
      script.addEventListener('load', () => {
        if (window.Razorpay) resolve();
        else {
          script.remove();
          reject(new Error('Razorpay Checkout loaded without its API.'));
        }
      }, { once: true });
      script.addEventListener('error', () => {
        script.remove();
        reject(new Error('Could not load Razorpay Checkout. Check your connection and try again.'));
      }, { once: true });
    });
  }

  const embeddedCheckoutScript = document.querySelector('script[data-razorpay-checkout]');
  if (embeddedCheckoutScript) {
    embeddedCheckoutScript.addEventListener('load', () => {
      embeddedCheckoutScript.dataset.checkoutState = window.Razorpay ? 'loaded' : 'failed';
    }, { once: true });
    embeddedCheckoutScript.addEventListener('error', () => {
      embeddedCheckoutScript.dataset.checkoutState = 'failed';
    }, { once: true });
  }

  async function authorizedRequest(endpoint, payload, token) {
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    const response = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload)
    });
    const responseText = await response.text();
    let result = null;
    try {
      result = responseText ? JSON.parse(responseText) : null;
    } catch (error) {
      console.warn('The StudioBox service returned an unreadable response.', error);
    }
    const serviceError = typeof result?.error === 'string' ? result.error : '';
    if (!response.ok) {
      if (response.status === 404 && endpoint === WORKER_ENDPOINTS.createOrder) {
        throw new Error('Secure checkout is not connected on this website yet. No payment was taken; please try again later.');
      }
      throw new Error(serviceError || 'Could not complete this request. Please try again later.');
    }
    if (!result || typeof result !== 'object' || Array.isArray(result)) {
      throw new Error('The secure service returned an unexpected response. Please try again later.');
    }
    return result;
  }

  async function startProCheckout(planId) {
    const plan = plans[planId];
    if (!plan) return setStatus('proCheckoutStatus', 'Choose a valid Pro plan.', true);
    const config = window.StudioBoxConfig || {};
    if (!/^rzp_(test|live)_[A-Za-z0-9]+$/.test(String(config.razorpayKeyId || '')) || config.razorpayKeyId === 'rzp_test_YOUR_KEY_ID') {
      return setStatus('proCheckoutStatus', 'Pro checkout is not available right now. Please try again later.', true);
    }
    setStatus('proCheckoutStatus', 'Creating a secure checkout order…');
    try {
      const getIdToken = window.StudioBoxAuth?.getIdToken;
      const token = typeof getIdToken === 'function' ? await getIdToken() : '';
      const order = await authorizedRequest(WORKER_ENDPOINTS.createOrder, { planType: planId }, token);
      if (!order.orderId || !Number.isInteger(order.amount) || order.amount <= 0) {
        throw new Error('Secure checkout could not start. No payment was taken.');
      }
      if (!order.keyId || order.keyId !== config.razorpayKeyId) {
        throw new Error('Secure checkout is unavailable right now. No payment was taken.');
      }
      await loadRazorpay();
      let paymentHandlerStarted = false;
      let paymentFailed = false;
      const checkout = new window.Razorpay({
        key: order.keyId,
        amount: order.amount,
        currency: order.currency || 'INR',
        name: 'StudioBox',
        description: plan.label,
        order_id: order.orderId,
        handler: async payment => {
          paymentHandlerStarted = true;
          showProCheckoutStatus('Payment received. Confirming your Pro plan…');
          try {
            const verified = await authorizedRequest(WORKER_ENDPOINTS.verifyPayment, {
              planType: planId,
              razorpay_order_id: payment.razorpay_order_id,
              razorpay_payment_id: payment.razorpay_payment_id,
              razorpay_signature: payment.razorpay_signature
            }, token);
            if (verified.verified !== true || verified.isPro !== true) {
              throw new Error('The payment could not be verified. Pro access has not been enabled.');
            }
            if (!verified.activationCode) throw new Error('Payment was verified, but no activation code was returned. Contact StudioBox support with your payment reference.');
            applyVerifiedMembership(verified, verified.activationCode);
            closeMembershipDialog('proUpgradeDialog');
            showProActivated(verified);
          } catch (error) {
            console.error('Razorpay payment verification failed.', error);
            const paymentReference = payment.razorpay_payment_id
              ? ` Payment reference: ${payment.razorpay_payment_id}.`
              : '';
            showProCheckoutStatus(
              `Your payment was received, but we could not confirm your Pro plan yet. Refresh your membership status or contact support.${paymentReference}`,
              true
            );
          }
        },
        prefill: {
          name: user.displayName || '',
          email: user.email || '',
          contact: user.phoneNumber || ''
        },
        theme: { color: '#059669' },
        modal: {
          ondismiss: () => {
            if (paymentHandlerStarted || paymentFailed) return;
            showProCheckoutStatus('Checkout was closed before a payment was confirmed.');
          }
        }
      });
      checkout.on('payment.failed', event => {
        paymentFailed = true;
        const paymentReference = event.error?.metadata?.payment_id;
        showProCheckoutStatus(
          `Payment was not confirmed. If money was deducted, refresh your membership status or contact support.${paymentReference ? ` Payment reference: ${paymentReference}.` : ''}`,
          true
        );
      });
      closeMembershipDialog('proUpgradeDialog');
      checkout.open();
      setStatus('proCheckoutStatus', 'Complete payment in the secure Razorpay window.');
    } catch (error) {
      console.error('Could not start Razorpay checkout.', error);
      showProCheckoutStatus(error.message || 'Could not start checkout. Please try again.', true);
    }
  }

  function showProActivated(status) {
    const dialog = document.getElementById('proActivatedDialog');
    const code = document.getElementById('proActivationCode');
    const detail = document.getElementById('proActivatedDetails');
    if (!dialog || !code || !status.activationCode) return;
    code.value = status.activationCode;
    const expiry = status.expiresAt ? new Date(status.expiresAt) : null;
    detail.textContent = expiry && Number.isFinite(expiry.getTime())
      ? `${status.plan} is active until ${new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(expiry)}. Save your activation code to restore access on another browser.`
      : `${status.plan} is active. Save your activation code to restore access on another browser.`;
    if (!dialog.open) dialog.showModal();
  }

  async function restoreProFromCode() {
    const input = document.getElementById('proActivationInput');
    const code = input?.value.trim().toUpperCase() || '';
    if (!code) return setStatus('proActivationStatus', 'Enter your activation code.', true);
    setStatus('proActivationStatus', 'Checking your activation code…', false);
    try {
      const status = await restoreWithActivationCode(code);
      setStatus('proActivationStatus', '', false);
      input.value = '';
      showProActivated(status);
    } catch (error) {
      console.error('Could not restore Pro from the activation code.', error);
      setStatus('proActivationStatus', error.message || 'Could not restore Pro access. Check your code and try again.', true);
    }
  }

  async function copyProActivationCode() {
    const code = document.getElementById('proActivationCode')?.value || '';
    if (!code) return setStatus('proActivatedStatus', 'No activation code is available to copy.', true);
    try {
      await navigator.clipboard.writeText(code);
      setStatus('proActivatedStatus', 'Activation code copied.', false);
    } catch (error) {
      console.error('Could not copy the Pro activation code.', error);
      setStatus('proActivatedStatus', 'Select and copy the activation code above.', true);
    }
  }

  window.StudioBoxMembership = { isPro, remainingCredits, getActivationCode, consumeAI };
  window.addEventListener('StudioBoxAuthChanged', event => {
    authStateReady = true;
    user = event.detail ? { ...user, ...event.detail } : { uid: 'guest', displayName: 'Guest', email: '', phoneNumber: '', photoURL: '' };
    refreshVerifiedSubscription();
  });
  window.addEventListener('DOMContentLoaded', () => {
    renderMembership();
    const settings = readSettings();
    const qualityInput = document.getElementById('quality');
    if (qualityInput) qualityInput.value = settings.quality === 'hd' ? '95' : '80';
    const formatSelect = document.getElementById('imageFormatSelect');
    const format = { jpeg: 'image/jpeg', png: 'image/png' }[settings.exportFormat];
    if (formatSelect && format) formatSelect.value = format;
    window.prepareImageFormatConversion?.();
    refreshVerifiedSubscription();
  });
  window.addEventListener('storage', event => {
    if (event.key === storageKey()) renderMembership();
  });
  Object.assign(window, {
    openProModal,
    closeMembershipDialog,
    openAccountDashboard,
    openSettingsDialog,
    updateSetting,
    clearRecentHistory,
    clearCachedFilesAndHistory,
    signOutFromDashboard,
    copyAccountActivationCode,
    refreshStudioBoxMembership: refreshVerifiedSubscription,
    startProCheckout,
    restoreProFromCode,
    copyProActivationCode
  });
  window.StudioBoxSettings = { autoDownloadEnabled, exportScale, exportFormat };
})();
