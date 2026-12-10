import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import {
  getAuth,
  GoogleAuthProvider,
  isSignInWithEmailLink,
  onAuthStateChanged,
  sendSignInLinkToEmail,
  sendPasswordResetEmail,
  signInWithEmailLink,
  signInWithEmailAndPassword,
  signInWithPopup,
  createUserWithEmailAndPassword,
  setPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
  signOut,
  updateProfile
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';

const firebaseConfig = {
  apiKey: 'AIzaSyAfUm6qlm6oGR-VaT1BEcFZFe-eKiNIUSE',
  authDomain: 'studiobox-ea9e8.firebaseapp.com',
  projectId: 'studiobox-ea9e8',
  storageBucket: 'studiobox-ea9e8.firebasestorage.app',
  messagingSenderId: '197025335908',
  appId: '1:197025335908:web:742e6f10a6816c4fbbad71',
  measurementId: 'G-1NDPYXNSF6'
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
window.StudioBoxAuth = {
  getIdToken: async () => auth.currentUser ? auth.currentUser.getIdToken() : ''
};
const pendingEmailKey = 'studiobox.firebase.emailForSignIn';
const pendingNameKey = 'studiobox.firebase.nameForSignIn';
const loginNotificationKey = 'studiobox.loginNotifications';

function setAuthMessage(form, message, isError = false) {
  const node = form?.querySelector('[data-auth-message]');
  if (!node) return;
  node.textContent = message;
  node.classList.toggle('error', isError);
}

function friendlyAuthError(error) {
  const messages = {
    'auth/email-already-in-use': 'An account already uses this email. Sign in instead.',
    'auth/invalid-credential': 'That email or password does not match. Check them and try again.',
    'auth/invalid-email': 'Enter a valid email address.',
    'auth/weak-password': 'Choose a password with at least 8 characters.',
    'auth/too-many-requests': 'Too many attempts. Wait a little and try again.',
    'auth/network-request-failed': 'Could not connect. Check your internet and try again.',
    'auth/operation-not-allowed': 'Email and password sign-in is not enabled yet. Contact StudioBox support.',
    'auth/user-disabled': 'This account is currently disabled. Contact StudioBox support.'
  };
  return messages[error?.code] || 'We could not complete that. Check your details and try again.';
}

function redirectAfterAuth() {
  const target = new URLSearchParams(window.location.search).get('return') || 'index.html';
  let destination;
  try {
    destination = new URL(target, window.location.href);
  } catch {
    destination = new URL('index.html', window.location.href);
  }
  if (destination.origin !== window.location.origin) destination = new URL('index.html', window.location.href);
  window.location.assign(destination.href);
}

function setupLoginNotifications(form) {
  const control = form.querySelector('[name="loginNotifications"]');
  if (!control) return;
  try {
    control.checked = localStorage.getItem(loginNotificationKey) === 'true'
      && 'Notification' in window
      && Notification.permission === 'granted';
  } catch (error) {
    console.warn('Could not read the StudioBox notification preference.', error);
  }
  control.addEventListener('change', async () => {
    if (!control.checked) {
      try {
        localStorage.removeItem(loginNotificationKey);
      } catch (error) {
        console.warn('Could not save the StudioBox notification preference.', error);
      }
      return;
    }
    if (!('Notification' in window)) {
      control.checked = false;
      setAuthMessage(form, 'This browser does not support desktop notifications.', true);
      return;
    }
    try {
      const permission = Notification.permission === 'default'
        ? await Notification.requestPermission()
        : Notification.permission;
      if (permission !== 'granted') {
        control.checked = false;
        setAuthMessage(form, 'Desktop notifications are off. You can still sign in normally.');
        return;
      }
      localStorage.setItem(loginNotificationKey, 'true');
      setAuthMessage(form, 'Welcome notifications are enabled on this device.');
    } catch (error) {
      console.warn('Could not enable StudioBox browser notifications.', error);
      control.checked = false;
      setAuthMessage(form, 'Could not enable notifications in this browser. You can still sign in normally.', true);
    }
  });
}

async function notifySuccessfulLogin() {
  try {
    if (
      localStorage.getItem(loginNotificationKey) !== 'true'
      || !('Notification' in window)
      || Notification.permission !== 'granted'
    ) return;
    const options = {
      body: 'You are signed in. Your workspace is ready.',
      icon: new URL('pwa-icon-192.png', window.location.href).href,
      tag: 'studiobox-login'
    };
    const registration = await navigator.serviceWorker?.ready;
    if (registration?.showNotification) await registration.showNotification('Welcome to StudioBox', options);
    else new Notification('Welcome to StudioBox', options);
  } catch (error) {
    console.warn('Could not show the StudioBox sign-in notification.', error);
  }
}

function showIndexMessage(message, isError = false) {
  const summary = document.getElementById('accountSummary');
  if (!summary) return;
  summary.textContent = message;
  summary.classList.toggle('error', isError);
}

function renderIndexUser(user) {
  const headerLinks = [
    document.getElementById('headerLoginLink'),
    document.getElementById('headerSignupLink')
  ].filter(Boolean);
  const headerUser = document.getElementById('headerUser');
  const headerName = document.getElementById('headerUserName');
  const headerInitial = document.getElementById('headerUserInitial');
  const headerAvatar = document.getElementById('headerUserAvatar');
  const summary = document.getElementById('accountSummary');
  const signedOutActions = document.getElementById('signedOutActions');
  const signedInActions = document.getElementById('signedInActions');
  if (!headerUser || !summary || !signedOutActions || !signedInActions) return;

  headerLinks.forEach(link => { link.hidden = Boolean(user); });
  headerUser.hidden = !user;
  signedOutActions.hidden = Boolean(user);
  signedInActions.hidden = !user;

  if (!user) {
    summary.textContent = 'Every StudioBox tool is free to use. Your favorites and recent tools stay on this device.';
    headerAvatar.hidden = true;
    headerInitial.hidden = false;
    window.dispatchEvent(new CustomEvent('StudioBoxAuthChanged', { detail: null }));
    return;
  }

  const name = user.displayName || user.email || 'StudioBox member';
  headerName.textContent = name;
  headerInitial.textContent = name.trim().charAt(0).toUpperCase() || 'S';
  summary.textContent = `Signed in as ${name}. Your StudioBox account is connected.`;
  if (user.photoURL) {
    headerAvatar.src = user.photoURL;
    headerAvatar.hidden = false;
    headerInitial.hidden = true;
    headerAvatar.onerror = () => {
      headerAvatar.hidden = true;
      headerInitial.hidden = false;
    };
  } else {
    headerAvatar.removeAttribute('src');
    headerAvatar.hidden = true;
    headerInitial.hidden = false;
  }
  window.dispatchEvent(new CustomEvent('StudioBoxAuthChanged', {
    detail: {
      uid: user.uid,
      displayName: user.displayName || '',
      email: user.email || '',
      phoneNumber: user.phoneNumber || '',
      photoURL: user.photoURL || ''
    }
  }));
}

async function logout() {
  try {
    await signOut(auth);
  } catch (error) {
    console.error('StudioBox sign-out failed.', error);
    showIndexMessage(error.message || 'Could not sign out. Try again.', true);
  }
}

function setupIndexAccount() {
  if (!document.getElementById('headerUser')) return;
  onAuthStateChanged(auth, renderIndexUser, error => {
    console.error('Could not read the StudioBox Firebase session.', error);
    showIndexMessage('Could not restore your sign-in. Check your connection and refresh the page.', true);
  });
  document.getElementById('headerLogoutButton')?.addEventListener('click', logout);
  document.getElementById('sidebarLogoutButton')?.addEventListener('click', logout);
  completeEmailLinkSignIn();
}

async function completeEmailLinkSignIn() {
  if (!isSignInWithEmailLink(auth, window.location.href)) return;

  let email = '';
  let pendingName = '';
  try {
    email = localStorage.getItem(pendingEmailKey) || '';
    pendingName = localStorage.getItem(pendingNameKey) || '';
  } catch (error) {
    console.warn('Could not read the saved StudioBox email-link details.', error);
  }
  if (!email) {
    email = window.prompt('Confirm the email address where you received this sign-in link:')?.trim() || '';
  }
  if (!email) {
    showIndexMessage('Enter the email address that received this sign-in link to continue.', true);
    return;
  }

  showIndexMessage('Verifying your email sign-in link…');
  try {
    const result = await signInWithEmailLink(auth, email, window.location.href);
    if (pendingName && !result.user.displayName) {
      await updateProfile(result.user, { displayName: pendingName });
      renderIndexUser(result.user);
    }
    await notifySuccessfulLogin();
    try {
      localStorage.removeItem(pendingEmailKey);
      localStorage.removeItem(pendingNameKey);
    } catch (error) {
      console.warn('Could not clear the saved StudioBox email-link details.', error);
    }
    const cleanUrl = new URL('index.html', window.location.href);
    window.history.replaceState({}, document.title, cleanUrl.pathname);
  } catch (error) {
    console.error('StudioBox email-link sign-in failed.', error);
    showIndexMessage('This sign-in link could not be verified. Request a new link and try again.', true);
  }
}

function setupEmailLinkForm(form) {
  const emailInput = form.querySelector('[name="identifier"]');
  const nameInput = form.querySelector('[name="fullName"]');
  const sendButton = form.querySelector('[data-send-otp]');
  const mode = form.dataset.authMode;
  const terms = form.querySelector('[name="acceptTerms"]');
  if (!emailInput || !sendButton) return;
  setupLoginNotifications(form);

  sendButton.addEventListener('click', async () => {
    const email = emailInput.value.trim().toLowerCase();
    if (mode === 'signup' && terms && !terms.checked) {
      setAuthMessage(form, 'Accept the Terms of Service and Privacy Policy to create an account.', true);
      terms.focus();
      return;
    }
    if (mode === 'signup' && nameInput && !nameInput.value.trim()) {
      setAuthMessage(form, 'Enter your full name.', true);
      nameInput.focus();
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setAuthMessage(form, 'Enter a valid email address.', true);
      emailInput.focus();
      return;
    }

    sendButton.disabled = true;
    setAuthMessage(form, 'Sending your secure sign-in link…');
    try {
      const completionUrl = new URL('index.html?authAction=email-link', window.location.href);
      await sendSignInLinkToEmail(auth, email, {
        url: completionUrl.href,
        handleCodeInApp: true
      });
      try {
        localStorage.setItem(pendingEmailKey, email);
        if (mode === 'signup' && nameInput) localStorage.setItem(pendingNameKey, nameInput.value.trim());
        else localStorage.removeItem(pendingNameKey);
      } catch (error) {
        console.warn('Could not save the StudioBox email-link details in this browser.', error);
      }
      setAuthMessage(form, `Sign-in link sent to ${email}. Open it to finish signing in.`);
    } catch (error) {
      console.error('StudioBox could not send an email sign-in link.', error);
      setAuthMessage(form, friendlyAuthError(error), true);
    } finally {
      sendButton.disabled = false;
    }
  });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    const passwordInput = form.querySelector('[name="password"]');
    const nameInput = form.querySelector('[name="fullName"]');
    const terms = form.querySelector('[name="acceptTerms"]');
    const passwordButton = form.querySelector('[data-password-submit]');
    const email = emailInput.value.trim().toLowerCase();
    const password = passwordInput?.value || '';

    if (mode === 'signup' && terms && !terms.checked) {
      setAuthMessage(form, 'Accept the Terms of Service and Privacy Policy to create an account.', true);
      terms.focus();
      return;
    }
    if (mode === 'signup' && !nameInput?.value.trim()) {
      setAuthMessage(form, 'Enter a username or name.', true);
      nameInput?.focus();
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setAuthMessage(form, 'Enter a valid email address.', true);
      emailInput.focus();
      return;
    }
    if (password.length < 8) {
      setAuthMessage(form, 'Use a password with at least 8 characters.', true);
      passwordInput?.focus();
      return;
    }

    if (passwordButton) passwordButton.disabled = true;
    setAuthMessage(form, mode === 'signup' ? 'Creating your account…' : 'Signing you in…');
    try {
      const remember = form.querySelector('[name="rememberMe"]')?.checked !== false;
      await setPersistence(auth, remember ? browserLocalPersistence : browserSessionPersistence);
      if (mode === 'signup') {
        const credential = await createUserWithEmailAndPassword(auth, email, password);
        const username = nameInput.value.trim();
        try {
          await updateProfile(credential.user, { displayName: username });
        } catch (error) {
          console.error('StudioBox account was created, but its display name could not be saved.', error);
        }
      } else {
        await signInWithEmailAndPassword(auth, email, password);
      }
      setAuthMessage(form, 'You are signed in. Opening StudioBox…');
      await notifySuccessfulLogin();
      redirectAfterAuth();
    } catch (error) {
      console.error('StudioBox email and password sign-in failed.', error);
      setAuthMessage(form, friendlyAuthError(error), true);
    } finally {
      if (passwordButton) passwordButton.disabled = false;
    }
  });
}

function setupPasswordResetForm(form) {
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const emailInput = form.querySelector('[name="identifier"]');
    const button = form.querySelector('button[type="submit"]');
    const email = emailInput?.value.trim().toLowerCase() || '';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setAuthMessage(form, 'Enter a valid email address.', true);
      emailInput?.focus();
      return;
    }

    button.disabled = true;
    setAuthMessage(form, 'Sending your password reset email…');
    try {
      await sendPasswordResetEmail(auth, email);
    } catch (error) {
      console.error('StudioBox password reset email could not be sent.', error);
      if (error?.code !== 'auth/user-not-found') {
        setAuthMessage(form, friendlyAuthError(error), true);
        button.disabled = false;
        return;
      }
    }
    setAuthMessage(form, 'If an account uses this email, a password reset link is on its way.');
    button.disabled = false;
  });
}

function setupGoogleSignIn(button) {
  const form = document.querySelector('[data-auth-form]');
  button.addEventListener('click', async () => {
    button.disabled = true;
    setAuthMessage(form, 'Connecting to Google…');
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      await signInWithPopup(auth, provider);
      await notifySuccessfulLogin();
      window.location.assign(new URL('index.html', window.location.href).href);
    } catch (error) {
      console.error('StudioBox Google sign-in failed.', error);
      setAuthMessage(form, friendlyAuthError(error), true);
      button.disabled = false;
    }
  });
}

window.StudioBoxSignOut = () => signOut(auth);
document.querySelectorAll('[data-auth-form]').forEach(setupEmailLinkForm);
document.querySelectorAll('[data-password-reset-form]').forEach(setupPasswordResetForm);
document.querySelectorAll('[data-google-signin]').forEach(setupGoogleSignIn);
setupIndexAccount();
