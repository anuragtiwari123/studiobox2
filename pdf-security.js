const QPDF_BASE_URL = 'https://cdn.jsdelivr.net/npm/@mssio/qpdf-wasm@1.1.0/dist/';
let qpdfModulePromise;

function setPdfSecurityStatus(message, isError = false) {
  const status = document.getElementById('pdfSecurityStatus');
  if (!status) return;
  status.textContent = message;
  status.classList.toggle('error', isError);
}

function downloadPdfCopy(bytes, filename, suffix) {
  if (!(bytes instanceof Uint8Array) || !bytes.byteLength) {
    throw new Error('The PDF output was empty. Nothing was downloaded.');
  }
  const blob = new Blob([bytes], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${filename.replace(/\.pdf$/i, '')}-${suffix}.pdf`;
  link.hidden = true;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30000);
}

function loadQpdf() {
  if (!qpdfModulePromise) {
    qpdfModulePromise = import(`${QPDF_BASE_URL}index.js`).catch(error => {
      qpdfModulePromise = null;
      throw error;
    });
  }
  return qpdfModulePromise;
}

async function unlockPDF() {
  const fileInput = document.getElementById('pdfSecurityFile');
  const passwordInput = document.getElementById('pdfSecurityPassword');
  const button = document.getElementById('pdfSecurityUnlockButton');
  const progress = document.getElementById('pdfSecurityProgress');
  const file = fileInput?.files?.[0];
  if (!file) {
    setPdfSecurityStatus('Choose a PDF file first.', true);
    return;
  }
  if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
    setPdfSecurityStatus('Choose a PDF file to continue.', true);
    return;
  }
  if (file.size > 50 * 1024 * 1024) {
    setPdfSecurityStatus('This PDF is larger than 50 MB. Choose a smaller file.', true);
    return;
  }
  if (button.disabled) return;

  button.disabled = true;
  progress.hidden = false;
  progress.removeAttribute('value');
  setPdfSecurityStatus('Loading the local PDF security tool…');
  let qpdf;
  try {
    const { createQpdf } = await loadQpdf();
    qpdf = await createQpdf({
      inline: true,
      wasmUrl: `${QPDF_BASE_URL}wasm/qpdf.wasm`
    });
    setPdfSecurityStatus('Checking the password and preparing your unlocked PDF…');
    await new Promise(resolve => window.requestAnimationFrame(() => window.setTimeout(resolve, 0)));
    const { output, warnings } = await qpdf.decrypt(file, { password: passwordInput.value });
    downloadPdfCopy(output, file.name, 'unlocked');
    passwordInput.value = '';
    setPdfSecurityStatus(warnings.length
      ? 'PDF unlocked and downloaded. The file reported a repair warning; review the output before using it.'
      : 'PDF unlocked successfully. Your password-free copy has been downloaded.');
    return;
  } catch (error) {
    console.error('StudioBox could not unlock the selected PDF.', error);
    const message = error?.code === 'INVALID_PASSWORD'
      ? 'That password did not unlock the PDF. Check it and try again.'
      : error?.code === 'INVALID_PDF'
        ? 'This file is not a readable PDF or it may be damaged.'
        : 'Could not unlock this PDF. Check the file and password, then try again.';
    setPdfSecurityStatus(message, true);
  } finally {
    qpdf?.terminate();
    progress.hidden = true;
    button.disabled = !fileInput.files?.[0];
  }
}

async function protectPDF() {
  const fileInput = document.getElementById('pdfProtectFile');
  const passwordInput = document.getElementById('pdfProtectPassword');
  const confirmInput = document.getElementById('pdfProtectConfirmPassword');
  const button = document.getElementById('pdfProtectButton');
  const progress = document.getElementById('pdfProtectProgress');
  const file = fileInput?.files?.[0];
  if (!file) {
    setPdfSecurityStatusFor('pdfProtectStatus', 'Choose a PDF file first.', true);
    return;
  }
  if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
    setPdfSecurityStatusFor('pdfProtectStatus', 'Choose a PDF file to continue.', true);
    return;
  }
  if (file.size > 50 * 1024 * 1024) {
    setPdfSecurityStatusFor('pdfProtectStatus', 'This PDF is larger than 50 MB. Choose a smaller file.', true);
    return;
  }
  if (passwordInput.value.length < 8) {
    setPdfSecurityStatusFor('pdfProtectStatus', 'Use a password with at least 8 characters.', true);
    return;
  }
  if (passwordInput.value !== confirmInput.value) {
    setPdfSecurityStatusFor('pdfProtectStatus', 'The passwords do not match. Check them and try again.', true);
    return;
  }
  if (button.disabled) return;

  button.disabled = true;
  progress.hidden = false;
  progress.removeAttribute('value');
  setPdfSecurityStatusFor('pdfProtectStatus', 'Loading the local PDF security tool…');
  let qpdf;
  try {
    const { createQpdf } = await loadQpdf();
    qpdf = await createQpdf({
      inline: true,
      wasmUrl: `${QPDF_BASE_URL}wasm/qpdf.wasm`
    });
    setPdfSecurityStatusFor('pdfProtectStatus', 'Adding password protection to your PDF…');
    await new Promise(resolve => window.requestAnimationFrame(() => window.setTimeout(resolve, 0)));
    const { output } = await qpdf.encrypt(file, {
      userPassword: passwordInput.value,
      ownerPassword: passwordInput.value
    });
    downloadPdfCopy(output, file.name, 'protected');
    passwordInput.value = '';
    confirmInput.value = '';
    setPdfSecurityStatusFor('pdfProtectStatus', 'PDF protected successfully. Your password-protected copy has been downloaded.');
  } catch (error) {
    console.error('StudioBox could not protect the selected PDF.', error);
    const message = error?.code === 'INVALID_PDF'
      ? 'This file is not a readable PDF or it may be damaged.'
      : 'Could not protect this PDF. Check the file and try again.';
    setPdfSecurityStatusFor('pdfProtectStatus', message, true);
  } finally {
    qpdf?.terminate();
    progress.hidden = true;
    button.disabled = !fileInput.files?.[0];
  }
}

function setPdfSecurityStatusFor(id, message, isError = false) {
  const status = document.getElementById(id);
  if (!status) return;
  status.textContent = message;
  status.classList.toggle('error', isError);
}

const pdfSecurityFile = document.getElementById('pdfSecurityFile');
const pdfSecurityButton = document.getElementById('pdfSecurityUnlockButton');
pdfSecurityFile?.addEventListener('change', () => {
  pdfSecurityButton.disabled = !pdfSecurityFile.files?.[0];
  setPdfSecurityStatus('');
});
const pdfProtectFile = document.getElementById('pdfProtectFile');
const pdfProtectButton = document.getElementById('pdfProtectButton');
pdfProtectFile?.addEventListener('change', () => {
  pdfProtectButton.disabled = !pdfProtectFile.files?.[0];
  setPdfSecurityStatusFor('pdfProtectStatus', '');
});

window.unlockPDF = unlockPDF;
window.protectPDF = protectPDF;
