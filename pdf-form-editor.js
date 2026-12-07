let pdfFormDocument = null;
let pdfFormOriginalName = '';
let pdfFormFields = [];

function setPdfFormStatus(message, isError = false) {
  const status = document.getElementById('pdfFormStatus');
  if (!status) return;
  status.textContent = message;
  status.classList.toggle('error', isError);
}

function createPdfFormControl(PDFLib, field, index) {
  const name = field.getName();
  const fieldId = `pdfFormField${index}`;
  const wrapper = document.createElement('div');
  wrapper.className = 'field';
  const label = document.createElement('label');
  label.htmlFor = fieldId;
  label.textContent = name;

  let control;
  let type;
  if (field instanceof PDFLib.PDFTextField) {
    type = 'text';
    control = field.isMultiline() ? document.createElement('textarea') : document.createElement('input');
    if (control instanceof HTMLInputElement) control.type = 'text';
    control.className = 'input';
    try {
      control.value = field.getText() || '';
    } catch (error) {
      console.warn(`Could not read PDF form field "${name}".`, error);
    }
  } else if (field instanceof PDFLib.PDFCheckBox) {
    type = 'checkbox';
    control = document.createElement('input');
    control.type = 'checkbox';
    control.checked = field.isChecked();
  } else if (field instanceof PDFLib.PDFRadioGroup || field instanceof PDFLib.PDFDropdown || field instanceof PDFLib.PDFOptionList) {
    type = field instanceof PDFLib.PDFRadioGroup ? 'radio' : 'select';
    control = document.createElement('select');
    control.className = 'input';
    const multiple = field instanceof PDFLib.PDFOptionList && field.isMultiselect();
    control.multiple = multiple;
    if (!multiple) {
      const emptyOption = document.createElement('option');
      emptyOption.value = '';
      emptyOption.textContent = 'Choose an option';
      control.appendChild(emptyOption);
    }
    const options = field.getOptions();
    options.forEach(optionValue => {
      const option = document.createElement('option');
      option.value = optionValue;
      option.textContent = optionValue;
      control.appendChild(option);
    });
    const selected = field.getSelected();
    const selectedValues = Array.isArray(selected) ? selected : selected ? [selected] : [];
    Array.from(control.options).forEach(option => {
      option.selected = selectedValues.includes(option.value);
    });
  } else {
    return null;
  }

  control.id = fieldId;
  control.dataset.pdfFormFieldIndex = String(index);
  wrapper.append(label, control);
  return { wrapper, field, control, type };
}

function downloadFilledPdf(bytes) {
  if (!(bytes instanceof Uint8Array) || !bytes.byteLength) {
    throw new Error('The saved PDF was empty. Nothing was downloaded.');
  }
  const blob = new Blob([bytes], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${pdfFormOriginalName.replace(/\.pdf$/i, '')}-filled.pdf`;
  link.hidden = true;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30000);
}

async function loadPDFForm() {
  const file = document.getElementById('pdfFormFile').files?.[0];
  const container = document.getElementById('pdfFormFields');
  const saveButton = document.getElementById('pdfFormSaveButton');
  pdfFormDocument = null;
  pdfFormFields = [];
  container.replaceChildren();
  container.hidden = true;
  saveButton.disabled = true;
  if (!file) {
    setPdfFormStatus('');
    return;
  }
  if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
    setPdfFormStatus('Choose a PDF file to continue.', true);
    return;
  }
  if (file.size > 50 * 1024 * 1024) {
    setPdfFormStatus('This PDF is larger than 50 MB. Choose a smaller file.', true);
    return;
  }

  setPdfFormStatus('Opening the PDF and checking for fillable fields…');
  try {
    const PDFLib = await window.ensureExternalLibrary('pdfLib');
    const document = await PDFLib.PDFDocument.load(new Uint8Array(await file.arrayBuffer()));
    const form = document.getForm();
    const controls = form.getFields()
      .map((field, index) => createPdfFormControl(PDFLib, field, index))
      .filter(Boolean);
    if (!controls.length) {
      setPdfFormStatus('No supported fillable fields were found. This may be a scanned or flat PDF.');
      return;
    }
    pdfFormDocument = document;
    pdfFormOriginalName = file.name;
    pdfFormFields = controls;
    controls.forEach(item => container.appendChild(item.wrapper));
    container.hidden = false;
    saveButton.disabled = false;
    setPdfFormStatus(`Found ${controls.length} fillable field${controls.length === 1 ? '' : 's'}. Complete the fields and save a copy.`);
  } catch (error) {
    console.error('StudioBox could not open this PDF form.', error);
    setPdfFormStatus('Could not open this PDF form. It may be damaged, encrypted, or use unsupported form fields.', true);
  }
}

async function savePDFForm() {
  const saveButton = document.getElementById('pdfFormSaveButton');
  if (!pdfFormDocument || !pdfFormFields.length || saveButton.disabled) return;
  saveButton.disabled = true;
  setPdfFormStatus('Saving your filled PDF…');
  try {
    pdfFormFields.forEach(({ field, control, type }) => {
      if (type === 'text') {
        field.setText(control.value);
      } else if (type === 'checkbox') {
        if (control.checked) field.check();
        else field.uncheck();
      } else {
        const selected = control.multiple
          ? Array.from(control.selectedOptions, option => option.value)
          : control.value;
        if (!selected.length) field.clear();
        else field.select(selected);
      }
    });
    const bytes = await pdfFormDocument.save();
    downloadFilledPdf(bytes);
    setPdfFormStatus('Your filled PDF has been downloaded. Keep the original file unchanged as a backup.');
  } catch (error) {
    console.error('StudioBox could not save this PDF form.', error);
    setPdfFormStatus('Could not save these form values. Check the fields and try again.', true);
  } finally {
    saveButton.disabled = !pdfFormDocument;
  }
}

document.getElementById('pdfFormFile')?.addEventListener('change', loadPDFForm);
window.savePDFForm = savePDFForm;
