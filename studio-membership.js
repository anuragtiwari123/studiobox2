(function () {
  const FREE_DAILY_CREDITS = 5;
  const STORAGE_PREFIX = 'StudioBox-membership-v1:';
  const WORKER_ENDPOINTS = Object.freeze({
    createOrder: '/api/razorpay/create-order',
    verifyPayment: '/api/razorpay/verify-payment',
    subscriptionStatus: '/api/razorpay/subscription-status',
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

  function storageKey() {
    return `${STORAGE_PREFIX}${user.uid || 'guest'}`;
  }

  function freshRecord() {
    return { date: localDateKey(), credits: FREE_DAILY_CREDITS, isPro: false, plan: 'Free' };
  }

  function readRecord() {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey()) || 'null');
      if (!saved || typeof saved !== 'object') return freshRecord();
      const record = {
        date: typeof saved.date === 'string' ? saved.date : localDateKey(),
        credits: Number.isInteger(saved.credits) ? Math.min(FREE_DAILY_CREDITS, Math.max(0, saved.credits)) : FREE_DAILY_CREDITS,
        isPro: saved.isPro === true,
        plan: typeof saved.plan === 'string' ? saved.plan : 'Free'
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

  function isPro() {
    return verifiedPro;
  }

  function remainingCredits() {
    const record = readRecord();
    return record.isPro ? Infinity : record.credits;
  }

  async function consumeAI() {
    const record = readRecord();
    if (record.isPro) return { allowed: true, unlimited: true };
    if (user.uid && user.uid !== 'guest') {
      try {
        const getIdToken = window.StudioBoxAuth?.getIdToken;
        const token = typeof getIdToken === 'function' ? await getIdToken() : '';
        if (!token) return { allowed: false, message: 'Your sign-in session expired. Sign in again to use AI credits.' };
        const result = await authorizedRequest(WORKER_ENDPOINTS.consumeAICredit, {}, token);
        if (result.isPro === true) {
          verifiedPro = true;
          verifiedPlan = result.plan || 'Pro';
        }
        if (Number.isInteger(result.remainingCredits)) {
          record.date = localDateKey();
          record.credits = Math.min(FREE_DAILY_CREDITS, Math.max(0, result.remainingCredits));
        }
        record.isPro = verifiedPro;
        record.plan = verifiedPro ? verifiedPlan : 'Free';
        writeRecord(record);
        return {
          allowed: result.allowed === true,
          unlimited: result.unlimited === true,
          remaining: result.remainingCredits,
          message: result.allowed === true ? '' : 'You have used all 5 free AI credits for today. Credits refresh daily, or upgrade to Pro for unlimited AI tools.'
        };
      } catch (error) {
        console.error('Could not verify or consume an account AI credit.', error);
        return { allowed: false, message: 'Could not verify your AI credits. Check your connection and try again.' };
      }
    }
    if (record.credits <= 0) {
      renderMembership();
      return { allowed: false, remaining: 0, message: 'You have used all 5 free AI credits for today. Credits refresh daily, or upgrade to Pro for unlimited AI tools.' };
    }
    record.credits -= 1;
    writeRecord(record);
    return { allowed: true, unlimited: false, remaining: record.credits };
  }

  async function refreshVerifiedSubscription() {
    const requestId = ++subscriptionRequestId;
    verifiedPro = false;
    verifiedPlan = 'Free';
    verifiedExpiresAt = '';
    verifiedPaymentId = '';
    verifiedAt = '';
    renderMembership();
    if (!user.uid || user.uid === 'guest') {
      setStatus('accountDashboardStatus', 'Sign in to check your membership.', false);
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
      verifiedPro = status.verified === true && status.isPro === true;
      verifiedPlan = verifiedPro ? status.plan || 'Pro' : 'Free';
      verifiedExpiresAt = typeof status.expiresAt === 'string' ? status.expiresAt : '';
      verifiedPaymentId = typeof status.paymentId === 'string' ? status.paymentId : '';
      verifiedAt = typeof status.verifiedAt === 'string' ? status.verifiedAt : '';
      const record = readRecord();
      record.isPro = verifiedPro;
      record.plan = verifiedPlan;
      record.date = localDateKey();
      if (Number.isInteger(status.remainingCredits)) {
        record.credits = Math.min(FREE_DAILY_CREDITS, Math.max(0, status.remainingCredits));
      }
      writeRecord(record);
      setStatus(
        'accountDashboardStatus',
        verifiedPro ? `${verifiedPlan} access is active on this account.` : 'No active Pro plan was found on this account.',
        false
      );
    } catch (error) {
      console.warn('Could not refresh the verified StudioBox subscription.', error);
      if (requestId === subscriptionRequestId) {
        setStatus('accountDashboardStatus', 'We couldn’t check your membership just now. Check your connection and try again.', true);
      }
    }
  }

  function renderMembership() {
    const record = readRecord();
    const creditLabel = record.isPro ? 'Unlimited AI · Pro' : `${record.credits}/${FREE_DAILY_CREDITS} Free AI Credits`;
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
    if (dashboardCredits) dashboardCredits.textContent = record.isPro ? '∞' : `${record.credits}/${FREE_DAILY_CREDITS}`;
    if (dashboardPlan) dashboardPlan.textContent = record.plan;
    if (dashboardUser) dashboardUser.textContent = user.displayName || user.email || 'Guest';
    const accountEmail = document.getElementById('accountDashboardEmail');
    const accountExpiry = document.getElementById('accountPlanExpiry');
    const accountPaymentReference = document.getElementById('accountPaymentReference');
    const paymentNotice = document.getElementById('accountPaymentSuccess');
    if (accountEmail) accountEmail.textContent = user.email || 'No email address is linked to this account.';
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
      setStatus('accountDashboardStatus', 'Recent tool history could not be read.', true);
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
        closeMembershipDialog('accountDashboardDialog');
        if (toolId === 'thumbnail' && mode) window.openCreativeStudio?.(mode);
        else window.switchTool?.(toolId);
      });
      item.appendChild(button);
      list.appendChild(item);
    });
  }

  function openAccountDashboard({ refresh = true } = {}) {
    renderMembership();
    renderHistory();
    const dialog = document.getElementById('accountDashboardDialog');
    if (!dialog.open) dialog.showModal();
    if (refresh) refreshVerifiedSubscription();
  }

  function loadRazorpay() {
    if (window.Razorpay) return Promise.resolve();
    if (!checkoutScriptPromise) {
      checkoutScriptPromise = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = 'https://checkout.razorpay.com/v1/checkout.js';
        script.async = true;
        script.onload = () => window.Razorpay ? resolve() : reject(new Error('Razorpay Checkout loaded without its API.'));
        script.onerror = () => {
          script.remove();
          reject(new Error('Could not load Razorpay Checkout. Check your connection and try again.'));
        };
        document.head.appendChild(script);
      }).catch(error => {
        checkoutScriptPromise = null;
        throw error;
      });
    }
    return checkoutScriptPromise;
  }

  async function authorizedRequest(endpoint, payload, token) {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(payload)
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || `Payment service returned HTTP ${response.status}.`);
    return result;
  }

  async function startProCheckout(planId) {
    const plan = plans[planId];
    if (!plan) return setStatus('proCheckoutStatus', 'Choose a valid Pro plan.', true);
    const config = window.StudioBoxConfig || {};
    if (!user.uid || user.uid === 'guest') {
      return setStatus('proCheckoutStatus', 'Sign in before starting checkout so your verified subscription can be attached to your account.', true);
    }
    if (!/^rzp_(test|live)_[A-Za-z0-9]+$/.test(String(config.razorpayKeyId || '')) || config.razorpayKeyId === 'rzp_test_YOUR_KEY_ID') {
      return setStatus('proCheckoutStatus', 'Set a valid Razorpay key ID in site-config.js before checkout.', true);
    }
    const getIdToken = window.StudioBoxAuth?.getIdToken;
    if (typeof getIdToken !== 'function') {
      return setStatus('proCheckoutStatus', 'Could not access a signed-in session. Please refresh and try again.', true);
    }
    setStatus('proCheckoutStatus', 'Creating a secure checkout order…');
    try {
      const token = await getIdToken();
      if (!token) throw new Error('Your sign-in session has expired. Sign in again before checkout.');
      const order = await authorizedRequest(WORKER_ENDPOINTS.createOrder, { planId }, token);
      if (!order.orderId || !Number.isInteger(order.amount) || order.amount <= 0) {
        throw new Error('The order service returned an invalid order. No payment was started.');
      }
      if (!order.keyId || order.keyId !== config.razorpayKeyId) {
        throw new Error('The checkout key does not match the secure order service. No payment was started.');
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
            const currentToken = await getIdToken();
            const verified = await authorizedRequest(WORKER_ENDPOINTS.verifyPayment, {
              planId,
              orderId: order.orderId,
              payment
            }, currentToken);
            if (verified.verified !== true || verified.isPro !== true) {
              throw new Error('The payment could not be verified. Pro access has not been enabled.');
            }
            verifiedPro = true;
            verifiedPlan = verified.plan || plan.name;
            verifiedExpiresAt = typeof verified.expiresAt === 'string' ? verified.expiresAt : '';
            verifiedPaymentId = typeof verified.paymentId === 'string' ? verified.paymentId : payment.razorpay_payment_id || '';
            verifiedAt = typeof verified.verifiedAt === 'string' ? verified.verifiedAt : new Date().toISOString();
            const current = readRecord();
            current.isPro = true;
            current.plan = verifiedPlan;
            current.subscriptionId = verified.subscriptionId || '';
            writeRecord(current);
            closeMembershipDialog('proUpgradeDialog');
            openAccountDashboard({ refresh: false });
            setStatus('accountDashboardStatus', `Payment successful! ${verifiedPlan} is now active on this account.`, false);
          } catch (error) {
            console.error('Razorpay payment verification failed.', error);
            await refreshVerifiedSubscription();
            if (isPro()) {
              closeMembershipDialog('proUpgradeDialog');
              openAccountDashboard({ refresh: false });
              setStatus('accountDashboardStatus', `Your ${verifiedPlan} plan is active. We could not confirm this payment separately yet.`, true);
              return;
            }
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

  window.StudioBoxMembership = { isPro, remainingCredits, consumeAI };
  window.addEventListener('StudioBoxAuthChanged', event => {
    user = event.detail ? { ...user, ...event.detail } : { uid: 'guest', displayName: 'Guest', email: '', phoneNumber: '', photoURL: '' };
    refreshVerifiedSubscription();
  });
  window.addEventListener('DOMContentLoaded', renderMembership);
  window.addEventListener('storage', event => {
    if (event.key === storageKey()) renderMembership();
  });
  Object.assign(window, {
    openProModal,
    closeMembershipDialog,
    openAccountDashboard,
    refreshStudioBoxMembership: refreshVerifiedSubscription,
    startProCheckout
  });
})();
