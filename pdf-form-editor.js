const PDF_FORM_MAX_BYTES = 50 * 1024 * 1024;
const PDF_FORM_MAX_PAGES = 250;
const PDF_FORM_HISTORY_LIMIT = 25;

let pdfFormEditor = null;
let pdfFormLoadId = 0;

function setPdfFormStatus(message, isError = false) {
  const status = document.getElementById('pdfFormStatus');
  if (!status) return;
  status.textContent = message;
  status.classList.toggle('error', isError);
}

function clonePdfFormElements(elements) {
  return elements.map(element => ({
    ...element,
    points: element.points ? element.points.map(point => ({ ...point })) : undefined
  }));
}

function readPdfFormWidgets(editor) {
  editor.widgets.forEach(widget => {
    const control = widget.control;
    if (!control) return;
    if (control.type === 'checkbox' || control.type === 'radio') {
      widget.value = control.checked ? control.value || 'Yes' : '';
    } else {
      widget.value = control.value;
    }
  });
}

function savePdfFormHistory(editor) {
  readPdfFormWidgets(editor);
  editor.undo.push({
    elements: clonePdfFormElements(editor.elements),
    widgets: editor.widgets.map(widget => ({ id: widget.id, value: widget.value }))
  });
  if (editor.undo.length > PDF_FORM_HISTORY_LIMIT) editor.undo.shift();
  editor.redo.length = 0;
  updatePdfFormHistoryButtons();
}

function updatePdfFormHistoryButtons() {
  const undo = document.getElementById('pdfFormUndo');
  const redo = document.getElementById('pdfFormRedo');
  const remove = document.getElementById('pdfFormDelete');
  if (undo) undo.disabled = !pdfFormEditor || !pdfFormEditor.undo.length;
  if (redo) redo.disabled = !pdfFormEditor || !pdfFormEditor.redo.length;
  if (remove) remove.disabled = !pdfFormEditor || !pdfFormEditor.selectedId;
}

function updatePdfFormSaveButton() {
  const button = document.getElementById('pdfFormSaveButton');
  if (button) button.disabled = !pdfFormEditor || pdfFormEditor.saving;
}

function setPdfFormTool(tool) {
  if (!pdfFormEditor) return;
  pdfFormEditor.tool = tool;
  document.querySelectorAll('[data-pdf-form-tool]').forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.pdfFormTool === tool));
  });
  document.querySelectorAll('.pdf-form-overlay').forEach(overlay => {
    overlay.dataset.activeTool = tool;
  });
}

function getPdfFormStyleOptions() {
  return {
    fontFamily: document.getElementById('pdfFormFontFamily').value,
    fontSize: Math.min(96, Math.max(8, Number(document.getElementById('pdfFormFontSize').value) || 18)),
    bold: document.getElementById('pdfFormBold').checked,
    italic: document.getElementById('pdfFormItalic').checked,
    color: document.getElementById('pdfFormTextColor').value,
    fillColor: document.getElementById('pdfFormFillColor').value,
    strokeWidth: Math.min(20, Math.max(1, Number(document.getElementById('pdfFormStrokeWidth').value) || 3))
  };
}

function normalizePdfFormRect(rect, viewport) {
  const points = viewport.convertToViewportRectangle(rect);
  const left = Math.min(points[0], points[2]);
  const top = Math.min(points[1], points[3]);
  const width = Math.abs(points[2] - points[0]);
  const height = Math.abs(points[3] - points[1]);
  return {
    x: left / viewport.width,
    y: top / viewport.height,
    w: width / viewport.width,
    h: height / viewport.height
  };
}

function getPdfFormValue(field) {
  try {
    if (field instanceof window.PDFLib.PDFCheckBox) return field.isChecked() ? 'Yes' : '';
    if (field instanceof window.PDFLib.PDFTextField) return field.getText() || '';
    if (field instanceof window.PDFLib.PDFRadioGroup) return field.getSelected() || '';
    if (field instanceof window.PDFLib.PDFDropdown || field instanceof window.PDFLib.PDFOptionList) {
      const selected = field.getSelected();
      return Array.isArray(selected) ? selected.join(', ') : selected || '';
    }
  } catch (error) {
    console.warn('Could not read an existing PDF field value.', error);
  }
  return '';
}

function createPdfFormWidget(editor, annotation, viewport, index) {
  if (!annotation.fieldName || !annotation.rect || annotation.fieldType === undefined) return null;
  const field = editor.fieldsByName.get(annotation.fieldName);
  if (!field) return null;
  const bounds = normalizePdfFormRect(annotation.rect, viewport);
  if (bounds.w <= 0 || bounds.h <= 0) return null;
  const wrapper = document.createElement('div');
  wrapper.className = 'pdf-form-widget';
  Object.assign(wrapper.style, {
    left: `${bounds.x * 100}%`,
    top: `${bounds.y * 100}%`,
    width: `${bounds.w * 100}%`,
    height: `${bounds.h * 100}%`
  });
  const id = `pdf-form-widget-${index}`;
  let control;
  let value = getPdfFormValue(field);
  if (annotation.fieldType === 'Tx') {
    control = document.createElement('textarea');
    control.value = value;
    control.setAttribute('aria-label', annotation.alternativeText || annotation.fieldName);
  } else if (annotation.fieldType === 'Btn' && annotation.checkBox) {
    control = document.createElement('input');
    control.type = 'checkbox';
    control.checked = Boolean(value);
    control.value = annotation.exportValue || 'Yes';
    control.setAttribute('aria-label', annotation.alternativeText || annotation.fieldName);
  } else if (annotation.fieldType === 'Btn' && annotation.radioButton) {
    control = document.createElement('input');
    control.type = 'radio';
    control.name = `pdf-form-radio-${annotation.fieldName}`;
    control.value = annotation.buttonValue || annotation.exportValue || '';
    control.checked = value === control.value;
    control.setAttribute('aria-label', annotation.alternativeText || annotation.fieldName);
  } else if (annotation.fieldType === 'Ch' && annotation.options?.length) {
    control = document.createElement('select');
    annotation.options.forEach(optionValue => {
      const option = document.createElement('option');
      option.value = typeof optionValue === 'string' ? optionValue : optionValue.exportValue || optionValue.displayValue;
      option.textContent = typeof optionValue === 'string' ? optionValue : optionValue.displayValue || optionValue.exportValue;
      control.appendChild(option);
    });
    control.value = value;
    control.setAttribute('aria-label', annotation.alternativeText || annotation.fieldName);
  } else {
    return null;
  }
  control.id = id;
  control.dataset.pdfFormFieldName = annotation.fieldName;
  control.addEventListener('focus', () => savePdfFormHistory(editor));
  control.addEventListener('change', () => {
    value = control.type === 'checkbox' || control.type === 'radio'
      ? (control.checked ? control.value || 'Yes' : '')
      : control.value;
    const item = editor.widgets.find(widget => widget.id === id);
    if (item) item.value = value;
  });
  control.addEventListener('input', () => {
    if (control.tagName === 'TEXTAREA') {
      const item = editor.widgets.find(widget => widget.id === id);
      if (item) item.value = control.value;
    }
  });
  wrapper.appendChild(control);
  return {
    id,
    annotation,
    field,
    control,
    wrapper,
    pageIndex: annotation.pageIndex - 1,
    ...bounds,
    value
  };
}

function renderPdfFormWidgetOverlays(editor, pageData) {
  pageData.annotations.forEach((annotation, index) => {
    const widget = createPdfFormWidget(editor, annotation, pageData.viewport, `${pageData.index}-${index}`);
    if (!widget) return;
    widget.pageIndex = pageData.index;
    editor.widgets.push(widget);
    pageData.overlay.appendChild(widget.wrapper);
  });
}

function renderPdfFormPathSvg(element, pageWidth, pageHeight) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.classList.add('pdf-form-drawing-svg');
  svg.setAttribute('viewBox', '0 0 1000 1000');
  svg.setAttribute('preserveAspectRatio', 'none');
  const path = document.createElementNS(ns, 'path');
  const pts = element.points || [];
  const originX = element.x;
  const originY = element.y;
  const width = element.w || 0.0001;
  const height = element.h || 0.0001;
  const localPoints = pts.map(point => ({
    x: ((point.x - originX) / width) * 1000,
    y: ((point.y - originY) / height) * 1000
  }));
  path.setAttribute('d', localPoints.map((point, index) => `${index ? 'L' : 'M'} ${point.x} ${point.y}`).join(' '));
  path.setAttribute('fill', 'none');
  path.setAttribute('stroke', element.color || '#111827');
  path.setAttribute('stroke-width', String(Math.max(2, (element.strokeWidth || 3) * Math.min(pageWidth, pageHeight) / 700)));
  path.setAttribute('stroke-linecap', 'round');
  path.setAttribute('stroke-linejoin', 'round');
  if (element.kind === 'highlight') {
    path.setAttribute('stroke', element.color || '#facc15');
    path.setAttribute('stroke-opacity', '0.35');
  }
  if (element.kind === 'shape' && element.shape === 'arrow') {
    path.setAttribute('marker-end', 'url(#pdf-form-arrowhead)');
    const defs = document.createElementNS(ns, 'defs');
    const marker = document.createElementNS(ns, 'marker');
    marker.setAttribute('id', `pdf-form-arrowhead-${element.id}`);
    marker.setAttribute('markerWidth', '8');
    marker.setAttribute('markerHeight', '8');
    marker.setAttribute('refX', '7');
    marker.setAttribute('refY', '4');
    marker.setAttribute('orient', 'auto');
    const head = document.createElementNS(ns, 'path');
    head.setAttribute('d', 'M 0 0 L 8 4 L 0 8 z');
    head.setAttribute('fill', element.color || '#111827');
    marker.appendChild(head);
    defs.appendChild(marker);
    svg.appendChild(defs);
    path.setAttribute('marker-end', `url(#pdf-form-arrowhead-${element.id})`);
  }
  svg.appendChild(path);
  return svg;
}

function renderPdfFormElement(editor, element, pageData) {
  const node = document.createElement('div');
  node.className = `pdf-form-element${editor.selectedId === element.id ? ' is-selected' : ''}`;
  node.dataset.elementId = element.id;
  node.dataset.kind = element.kind;
  Object.assign(node.style, {
    left: `${element.x * 100}%`,
    top: `${element.y * 100}%`,
    width: `${element.w * 100}%`,
    height: `${element.h * 100}%`,
    color: element.color || '#111827'
  });
  if (element.kind === 'text') {
    const text = document.createElement('div');
    text.contentEditable = 'true';
    text.spellcheck = false;
    text.textContent = element.text || '';
    text.style.fontFamily = element.fontFamily || 'Arial';
    text.style.fontSize = `${(element.fontSize || 18) * editor.zoom}px`;
    text.style.fontWeight = element.bold ? '700' : '400';
    text.style.fontStyle = element.italic ? 'italic' : 'normal';
    text.style.color = element.color || '#111827';
    text.addEventListener('input', () => {
      element.text = text.textContent || '';
    });
    node.appendChild(text);
  } else if (element.kind === 'symbol') {
    node.textContent = element.text;
    node.style.fontSize = `${(element.fontSize || 30) * editor.zoom}px`;
  } else if (element.kind === 'whiteout') {
    node.style.backgroundColor = element.fillColor || '#ffffff';
  } else if (element.kind === 'image') {
    const image = document.createElement('img');
    image.src = element.imageData;
    image.alt = element.label || 'Added signature or image';
    image.draggable = false;
    image.style.cssText = 'display:block;width:100%;height:100%;object-fit:contain;pointer-events:none';
    node.style.background = 'transparent';
    node.appendChild(image);
  } else if (element.kind === 'shape' && ['rectangle', 'circle'].includes(element.shape)) {
    node.style.border = `${Math.max(1, (element.strokeWidth || 3) * editor.zoom)}px solid ${element.color || '#111827'}`;
    node.style.backgroundColor = element.fillColor === '#ffffff' ? 'transparent' : `${element.fillColor}80`;
    if (element.shape === 'circle') node.style.borderRadius = '50%';
  } else if (['pen', 'highlight'].includes(element.kind) || element.kind === 'shape') {
    node.appendChild(renderPdfFormPathSvg(element, pageData.viewport.width, pageData.viewport.height));
  }
  node.addEventListener('click', event => {
    if (pdfFormEditor.tool !== 'select') return;
    event.stopPropagation();
    pdfFormEditor.selectedId = element.id;
    document.getElementById('pdfFormFillColor').value = /^#[\da-f]{6}$/i.test(element.fillColor || '') ? element.fillColor : '#ffffff';
    document.getElementById('pdfFormTextColor').value = /^#[\da-f]{6}$/i.test(element.color || '') ? element.color : '#111827';
    document.getElementById('pdfFormFontFamily').value = element.fontFamily || 'Arial';
    document.getElementById('pdfFormFontSize').value = String(element.fontSize || 18);
    document.getElementById('pdfFormBold').checked = Boolean(element.bold);
    document.getElementById('pdfFormItalic').checked = Boolean(element.italic);
    document.getElementById('pdfFormStrokeWidth').value = String(element.strokeWidth || 3);
    updatePdfFormHistoryButtons();
    document.querySelectorAll('.pdf-form-element').forEach(item => item.classList.toggle('is-selected', item.dataset.elementId === element.id));
  });
  node.addEventListener('pointerdown', event => {
    if (!pdfFormEditor || pdfFormEditor.tool !== 'select' || event.target.isContentEditable || event.target.closest('textarea')) return;
    event.stopPropagation();
    if (event.button !== 0) return;
    const start = { x: event.clientX, y: event.clientY, left: element.x, top: element.y };
    savePdfFormHistory(pdfFormEditor);
    pdfFormEditor.selectedId = element.id;
    const move = moveEvent => {
      const rect = pageData.overlay.getBoundingClientRect();
      element.x = Math.min(1 - element.w, Math.max(0, start.left + (moveEvent.clientX - start.x) / rect.width));
      element.y = Math.min(1 - element.h, Math.max(0, start.top + (moveEvent.clientY - start.y) / rect.height));
      node.style.left = `${element.x * 100}%`;
      node.style.top = `${element.y * 100}%`;
    };
    const end = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      updatePdfFormHistoryButtons();
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end, { once: true });
  });
  pageData.overlay.appendChild(node);
}

function renderPdfFormOverlay(editor, pageData) {
  readPdfFormWidgets(editor);
  const savedValues = new Map(editor.widgets
    .filter(widget => widget.pageIndex === pageData.index)
    .map(widget => [widget.id, widget.value]));
  pageData.overlay.replaceChildren();
  pageData.overlay.dataset.activeTool = editor.tool;
  editor.widgets = editor.widgets.filter(widget => widget.pageIndex !== pageData.index);
  renderPdfFormWidgetOverlays(editor, pageData);
  editor.widgets.filter(widget => widget.pageIndex === pageData.index).forEach(widget => {
    if (!savedValues.has(widget.id)) return;
    widget.value = savedValues.get(widget.id);
    if (widget.control.type === 'checkbox' || widget.control.type === 'radio') {
      widget.control.checked = widget.value === (widget.control.value || 'Yes');
    } else {
      widget.control.value = widget.value;
    }
  });
  editor.elements.filter(element => element.pageIndex === pageData.index).forEach(element => renderPdfFormElement(editor, element, pageData));
}

async function renderPdfFormPage(editor, pageData) {
  if (pageData.rendering || pageData.rendered || editor.loadId !== pdfFormLoadId) return;
  pageData.rendering = true;
  try {
    const deviceScale = Math.min(window.devicePixelRatio || 1, 1.5);
    const viewport = pageData.pdfPage.getViewport({ scale: editor.zoom });
    const pixelScale = Math.min(deviceScale, Math.sqrt(5000000 / Math.max(1, viewport.width * viewport.height)));
    const canvas = pageData.canvas;
    canvas.width = Math.ceil(viewport.width * pixelScale);
    canvas.height = Math.ceil(viewport.height * pixelScale);
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) throw new Error('Your browser could not create a PDF page canvas.');
    pageData.renderTask = pageData.pdfPage.render({
      canvasContext: context,
      viewport,
      transform: pixelScale === 1 ? null : [pixelScale, 0, 0, pixelScale, 0, 0]
    });
    await pageData.renderTask.promise;
    pageData.rendered = true;
  } catch (error) {
    if (error?.name !== 'RenderingCancelledException') {
      console.error(`Could not render PDF page ${pageData.index + 1}.`, error);
      pageData.canvas.classList.add('pdf-form-render-error');
    }
  } finally {
    pageData.rendering = false;
    pageData.renderTask = null;
    if (editor.loadId === pdfFormLoadId && !pageData.rendered) {
      const root = document.getElementById('pdfFormPages').getBoundingClientRect();
      const rect = pageData.stage.getBoundingClientRect();
      if (rect.bottom >= root.top - 500 && rect.top <= root.bottom + 500) {
        window.requestAnimationFrame(() => renderPdfFormPage(editor, pageData));
      }
    }
  }
}

function updatePdfFormPageSelect(editor) {
  const select = document.getElementById('pdfFormPageSelect');
  select.replaceChildren();
  editor.pages.forEach((pageData, index) => {
    const option = document.createElement('option');
    option.value = String(index);
    option.textContent = `${index + 1} / ${editor.pages.length}`;
    select.appendChild(option);
  });
  select.value = '0';
}

function observePdfFormPages(editor) {
  if (editor.observer) editor.observer.disconnect();
  const root = document.getElementById('pdfFormPages');
  if (!('IntersectionObserver' in window)) {
    editor.pages.reduce((promise, pageData) => promise.then(() => renderPdfFormPage(editor, pageData)), Promise.resolve());
    return;
  }
  editor.observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      const pageData = editor.pages[Number(entry.target.dataset.pageIndex)];
      if (entry.isIntersecting) {
        renderPdfFormPage(editor, pageData);
      } else if (pageData?.rendered) {
        pageData.canvas.width = 0;
        pageData.canvas.height = 0;
        pageData.rendered = false;
      }
    });
  }, { root, rootMargin: '500px 0px' });
  editor.pages.forEach(pageData => editor.observer.observe(pageData.stage));
}

function updatePdfFormZoom(editor) {
  syncPdfFormElementBounds(editor);
  const label = document.getElementById('pdfFormZoomLabel');
  label.textContent = `${Math.round(editor.zoom * 100)}%`;
  editor.pages.forEach(pageData => {
    pageData.renderTask?.cancel();
    const viewport = pageData.pdfPage.getViewport({ scale: editor.zoom });
    pageData.viewport = viewport;
    pageData.stage.style.width = `${viewport.width}px`;
    pageData.stage.style.height = `${viewport.height}px`;
    pageData.canvas.style.width = `${viewport.width}px`;
    pageData.canvas.style.height = `${viewport.height}px`;
    pageData.canvas.width = 0;
    pageData.canvas.height = 0;
    pageData.rendered = false;
    renderPdfFormOverlay(editor, pageData);
  });
  observePdfFormPages(editor);
}

function scrollPdfFormToPage(index) {
  const pageData = pdfFormEditor?.pages[index];
  if (!pageData) return;
  pageData.stage.scrollIntoView({ behavior: 'smooth', block: 'start' });
  pageData.canvas.classList.remove('pdf-form-render-error');
}

function addPdfFormElement(pageIndex, values) {
  const editor = pdfFormEditor;
  if (!editor) return;
  savePdfFormHistory(editor);
  const element = {
    id: `pdf-form-element-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    pageIndex,
    x: Math.max(0, Math.min(.94, values.x)),
    y: Math.max(0, Math.min(.94, values.y)),
    w: values.w || .24,
    h: values.h || .07,
    ...getPdfFormStyleOptions(),
    ...values
  };
  element.x = Math.min(1 - element.w, element.x);
  element.y = Math.min(1 - element.h, element.y);
  editor.elements.push(element);
  editor.selectedId = element.id;
  renderPdfFormOverlay(editor, editor.pages[pageIndex]);
  updatePdfFormHistoryButtons();
  if (element.kind === 'text') {
    const textNode = document.querySelector(`[data-element-id="${element.id}"] [contenteditable="true"]`);
    textNode?.focus();
    document.execCommand('selectAll', false);
  }
}

function getPdfFormPointerPosition(event, overlay) {
  const rect = overlay.getBoundingClientRect();
  return {
    x: Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width)),
    y: Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height))
  };
}

function handlePdfFormPointerDown(event, pageData) {
  const editor = pdfFormEditor;
  if (!editor || event.button !== 0 || event.target.closest('.pdf-form-element, .pdf-form-widget')) return;
  const position = getPdfFormPointerPosition(event, pageData.overlay);
  const tool = editor.tool;
  if (tool === 'text') {
    addPdfFormElement(pageData.index, { kind: 'text', x: position.x, y: position.y, w: .34, h: .09, text: 'Type here' });
    setPdfFormTool('select');
    return;
  }
  if (['check', 'cross', 'bullet'].includes(tool)) {
    const symbol = { check: '✓', cross: '✗', bullet: '•' }[tool];
    addPdfFormElement(pageData.index, { kind: 'symbol', text: symbol, x: position.x - .025, y: position.y - .03, w: .07, h: .06, fontSize: 30 });
    setPdfFormTool('select');
    return;
  }
  if (!['whiteout', 'pen', 'highlight', 'rectangle', 'circle', 'line', 'arrow'].includes(tool)) return;
  savePdfFormHistory(editor);
  editor.draft = {
    pageIndex: pageData.index,
    tool,
    start: position,
    points: [position],
    current: position
  };
  pageData.stage.setPointerCapture?.(event.pointerId);
  event.preventDefault();
}

function updatePdfFormDraft(pageData) {
  const draft = pdfFormEditor?.draft;
  if (!draft || draft.pageIndex !== pageData.index) return;
  pageData.overlay.querySelector('.pdf-form-draft')?.remove();
  const node = document.createElement('div');
  node.className = 'pdf-form-element pdf-form-draft';
  node.style.pointerEvents = 'none';
  const left = Math.min(draft.start.x, draft.current.x);
  const top = Math.min(draft.start.y, draft.current.y);
  const width = Math.max(.003, Math.abs(draft.current.x - draft.start.x));
  const height = Math.max(.003, Math.abs(draft.current.y - draft.start.y));
  Object.assign(node.style, { left: `${left * 100}%`, top: `${top * 100}%`, width: `${width * 100}%`, height: `${height * 100}%` });
  const style = getPdfFormStyleOptions();
  if (draft.tool === 'whiteout') {
    node.style.background = style.fillColor;
  } else if (draft.tool === 'rectangle' || draft.tool === 'circle') {
    node.style.border = `${style.strokeWidth}px solid ${style.color}`;
    if (draft.tool === 'circle') node.style.borderRadius = '50%';
  } else if (draft.tool === 'pen' || draft.tool === 'highlight' || draft.tool === 'line' || draft.tool === 'arrow') {
    const kind = draft.tool === 'pen' || draft.tool === 'highlight' ? draft.tool : 'shape';
    node.appendChild(renderPdfFormPathSvg({
      id: 'draft',
      kind,
      shape: draft.tool,
      x: left, y: top, w: width, h: height,
      color: style.color,
      strokeWidth: style.strokeWidth,
      points: draft.points
    }, pageData.viewport.width, pageData.viewport.height));
  }
  pageData.overlay.appendChild(node);
}

function handlePdfFormPointerMove(event, pageData) {
  const draft = pdfFormEditor?.draft;
  if (!draft || draft.pageIndex !== pageData.index) return;
  const position = getPdfFormPointerPosition(event, pageData.overlay);
  draft.current = position;
  if (['pen', 'highlight'].includes(draft.tool)) draft.points.push(position);
  updatePdfFormDraft(pageData);
}

function handlePdfFormPointerUp(pageData) {
  const editor = pdfFormEditor;
  const draft = editor?.draft;
  if (!draft || draft.pageIndex !== pageData.index) return;
  const current = draft.current || draft.start;
  const left = Math.min(draft.start.x, current.x);
  const top = Math.min(draft.start.y, current.y);
  const width = Math.max(.008, Math.abs(current.x - draft.start.x));
  const height = Math.max(.008, Math.abs(current.y - draft.start.y));
  const style = getPdfFormStyleOptions();
  let element;
  if (draft.tool === 'whiteout') {
    element = { kind: 'whiteout', x: left, y: top, w: width, h: height, fillColor: style.fillColor };
  } else if (['rectangle', 'circle'].includes(draft.tool)) {
    element = { kind: 'shape', shape: draft.tool, x: left, y: top, w: width, h: height };
  } else if (['line', 'arrow'].includes(draft.tool)) {
    element = { kind: 'shape', shape: draft.tool, x: left, y: top, w: width, h: height, points: [draft.start, current] };
  } else {
    element = { kind: draft.tool, x: left, y: top, w: width, h: height, points: draft.points };
  }
  editor.draft = null;
  pageData.overlay.querySelector('.pdf-form-draft')?.remove();
  editor.elements.push({
    id: `pdf-form-element-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    pageIndex: pageData.index,
    ...style,
    ...element
  });
  editor.selectedId = editor.elements[editor.elements.length - 1].id;
  renderPdfFormOverlay(editor, pageData);
  updatePdfFormHistoryButtons();
  setPdfFormTool('select');
}

function syncPdfFormElementBounds(editor) {
  editor.pages.forEach(pageData => {
    const rect = pageData.overlay.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    pageData.overlay.querySelectorAll('[data-element-id]').forEach(node => {
      const element = editor.elements.find(item => item.id === node.dataset.elementId);
      if (!element) return;
      const box = node.getBoundingClientRect();
      element.x = Math.max(0, (box.left - rect.left) / rect.width);
      element.y = Math.max(0, (box.top - rect.top) / rect.height);
      element.w = Math.min(1 - element.x, box.width / rect.width);
      element.h = Math.min(1 - element.y, box.height / rect.height);
      if (element.kind === 'text') element.text = node.querySelector('[contenteditable="true"]')?.textContent || '';
    });
  });
  readPdfFormWidgets(editor);
}

function setPdfFormHistoryState(editor, state) {
  editor.elements = clonePdfFormElements(state.elements);
  const values = new Map(state.widgets.map(widget => [widget.id, widget.value]));
  editor.widgets.forEach(widget => {
    if (!values.has(widget.id)) return;
    widget.value = values.get(widget.id);
    if (widget.control.type === 'checkbox' || widget.control.type === 'radio') {
      widget.control.checked = widget.value === (widget.control.value || 'Yes');
    } else {
      widget.control.value = widget.value;
    }
  });
  editor.pages.forEach(pageData => renderPdfFormOverlay(editor, pageData));
}

function undoPdfFormEdit() {
  if (!pdfFormEditor?.undo.length) return;
  syncPdfFormElementBounds(pdfFormEditor);
  const current = { elements: clonePdfFormElements(pdfFormEditor.elements), widgets: pdfFormEditor.widgets.map(widget => ({ id: widget.id, value: widget.value })) };
  pdfFormEditor.redo.push(current);
  setPdfFormHistoryState(pdfFormEditor, pdfFormEditor.undo.pop());
  updatePdfFormHistoryButtons();
}

function redoPdfFormEdit() {
  if (!pdfFormEditor?.redo.length) return;
  syncPdfFormElementBounds(pdfFormEditor);
  const current = { elements: clonePdfFormElements(pdfFormEditor.elements), widgets: pdfFormEditor.widgets.map(widget => ({ id: widget.id, value: widget.value })) };
  pdfFormEditor.undo.push(current);
  setPdfFormHistoryState(pdfFormEditor, pdfFormEditor.redo.pop());
  updatePdfFormHistoryButtons();
}

function deleteSelectedPdfFormElement() {
  const editor = pdfFormEditor;
  if (!editor?.selectedId) return;
  savePdfFormHistory(editor);
  editor.elements = editor.elements.filter(element => element.id !== editor.selectedId);
  editor.selectedId = null;
  editor.pages.forEach(pageData => renderPdfFormOverlay(editor, pageData));
  updatePdfFormHistoryButtons();
}

function drawPdfFormWrappedText(context, element, x, y, width, scale) {
  const fontSize = (element.fontSize || 18) * scale;
  context.font = `${element.italic ? 'italic ' : ''}${element.bold ? '700 ' : ''}${fontSize}px "${(element.fontFamily || 'Arial').replace(/["\\]/g, '')}"`;
  context.fillStyle = element.color || '#111827';
  context.textBaseline = 'top';
  const lineHeight = fontSize * 1.25;
  const lines = String(element.text || '').split(/\n/);
  let lineY = y + 2 * scale;
  lines.forEach(paragraph => {
    let current = '';
    paragraph.split(/\s+/).forEach(word => {
      const candidate = current ? `${current} ${word}` : word;
      if (current && context.measureText(candidate).width > width - 6 * scale) {
        context.fillText(current, x + 3 * scale, lineY);
        lineY += lineHeight;
        current = word;
      } else {
        current = candidate;
      }
    });
    if (current) {
      context.fillText(current, x + 3 * scale, lineY);
      lineY += lineHeight;
    }
  });
}

function drawPdfFormWidgets(context, pageData, width, height, scale) {
  pageData.annotations.forEach(annotation => {
    if (!annotation.fieldName || annotation.fieldType === undefined || !annotation.rect) return;
    const widget = pdfFormEditor.widgets.find(item => item.pageIndex === pageData.index && item.annotation === annotation);
    if (!widget) return;
    const x = widget.x * width;
    const y = widget.y * height;
    const w = Math.max(1, widget.w * width);
    const h = Math.max(1, widget.h * height);
    const value = widget.control.type === 'checkbox' || widget.control.type === 'radio'
      ? (widget.control.checked ? widget.control.value || 'Yes' : '')
      : widget.control.value;
    context.save();
    context.fillStyle = '#ffffffed';
    context.strokeStyle = '#475569';
    context.lineWidth = Math.max(1, scale);
    context.fillRect(x, y, w, h);
    context.strokeRect(x, y, w, h);
    if (widget.control.type === 'checkbox' || widget.control.type === 'radio') {
      if (widget.control.type === 'radio') {
        context.beginPath();
        context.arc(x + w / 2, y + h / 2, Math.min(w, h) * .32, 0, Math.PI * 2);
        context.stroke();
        if (value) {
          context.beginPath();
          context.arc(x + w / 2, y + h / 2, Math.min(w, h) * .17, 0, Math.PI * 2);
          context.fillStyle = '#111827';
          context.fill();
        }
      } else if (value) {
        context.strokeStyle = '#111827';
        context.lineWidth = Math.max(2, scale * 1.4);
        context.beginPath();
        context.moveTo(x + w * .18, y + h * .53);
        context.lineTo(x + w * .42, y + h * .77);
        context.lineTo(x + w * .84, y + h * .22);
        context.stroke();
      }
    } else if (value) {
      context.fillStyle = '#111827';
      context.font = `${Math.max(9 * scale, Math.min(h * .65, 16 * scale))}px Arial`;
      context.textBaseline = 'middle';
      const text = String(value).replace(/\s+/g, ' ');
      context.fillText(text, x + 3 * scale, y + h / 2, Math.max(1, w - 6 * scale));
    }
    context.restore();
  });
}

function drawPdfFormElementToCanvas(context, element, width, height, scale, loadedImage) {
  const x = element.x * width;
  const y = element.y * height;
  const w = element.w * width;
  const h = element.h * height;
  context.save();
  if (element.kind === 'whiteout') {
    context.fillStyle = element.fillColor || '#ffffff';
    context.fillRect(x, y, w, h);
  } else if (element.kind === 'text') {
    drawPdfFormWrappedText(context, element, x, y, w, scale);
  } else if (element.kind === 'symbol') {
    context.fillStyle = element.color || '#111827';
    context.font = `700 ${(element.fontSize || 30) * scale}px Arial`;
    context.textBaseline = 'middle';
    context.textAlign = 'center';
    context.fillText(element.text || '✓', x + w / 2, y + h / 2);
  } else if (element.kind === 'image' && loadedImage) {
    context.drawImage(loadedImage, x, y, w, h);
  } else if (element.kind === 'shape' && ['rectangle', 'circle'].includes(element.shape)) {
    context.lineWidth = (element.strokeWidth || 3) * scale;
    context.strokeStyle = element.color || '#111827';
    context.fillStyle = element.fillColor || 'transparent';
    if (element.shape === 'circle') {
      context.beginPath();
      context.ellipse(x + w / 2, y + h / 2, Math.max(1, w / 2), Math.max(1, h / 2), 0, 0, Math.PI * 2);
      if (element.fillColor && element.fillColor !== '#ffffff') context.fill();
      context.stroke();
    } else {
      if (element.fillColor && element.fillColor !== '#ffffff') context.fillRect(x, y, w, h);
      context.strokeRect(x, y, w, h);
    }
  } else if (element.kind === 'pen' || element.kind === 'highlight' || element.kind === 'shape') {
    const points = element.points || [];
    if (points.length) {
      context.beginPath();
      context.moveTo(points[0].x * width, points[0].y * height);
      points.slice(1).forEach(point => context.lineTo(point.x * width, point.y * height));
      context.strokeStyle = element.kind === 'highlight' ? `${element.color || '#facc15'}66` : element.color || '#111827';
      context.lineWidth = (element.strokeWidth || 3) * scale * (element.kind === 'highlight' ? 3 : 1);
      context.lineCap = 'round';
      context.lineJoin = 'round';
      context.stroke();
      if (element.kind === 'shape' && element.shape === 'arrow' && points.length > 1) {
        const from = points[points.length - 2];
        const to = points[points.length - 1];
        const angle = Math.atan2((to.y - from.y) * height, (to.x - from.x) * width);
        const head = 10 * scale;
        context.beginPath();
        context.moveTo(to.x * width, to.y * height);
        context.lineTo(to.x * width - head * Math.cos(angle - Math.PI / 6), to.y * height - head * Math.sin(angle - Math.PI / 6));
        context.lineTo(to.x * width - head * Math.cos(angle + Math.PI / 6), to.y * height - head * Math.sin(angle + Math.PI / 6));
        context.closePath();
        context.fillStyle = element.color || '#111827';
        context.fill();
      }
    }
  }
  context.restore();
}

async function createPdfFormExport(editor, PDFLib, pdfjsLib) {
  const output = await PDFLib.PDFDocument.create();
  for (let index = 0; index < editor.pages.length; index += 1) {
    const pageData = editor.pages[index];
    setPdfFormStatus(`Flattening page ${index + 1} of ${editor.pages.length}…`);
    const baseViewport = pageData.pdfPage.getViewport({ scale: 1 });
    const scale = Math.min(2, Math.sqrt(18000000 / Math.max(1, baseViewport.width * baseViewport.height)));
    const viewport = pageData.pdfPage.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) throw new Error('Your browser could not create an export canvas.');
    await pageData.pdfPage.render({
      canvasContext: context,
      viewport,
      annotationMode: pdfjsLib.AnnotationMode?.ENABLE_FORMS
    }).promise;
    drawPdfFormWidgets(context, pageData, canvas.width, canvas.height, scale);
    const pageElements = editor.elements.filter(element => element.pageIndex === index);
    const imageMap = new Map(await Promise.all(pageElements
      .filter(element => element.kind === 'image' && element.imageData)
      .map(element => new Promise((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve([element.id, image]);
        image.onerror = () => reject(new Error(`Could not decode image "${element.label || 'signature'}".`));
        image.src = element.imageData;
      }))));
    pageElements.forEach(element => {
      drawPdfFormElementToCanvas(context, element, canvas.width, canvas.height, scale, imageMap.get(element.id));
    });
    const imageBlob = await new Promise((resolve, reject) => {
      canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error(`Could not encode page ${index + 1} for download.`)), 'image/png');
    });
    const image = await output.embedPng(new Uint8Array(await imageBlob.arrayBuffer()));
    const outputPage = output.addPage([baseViewport.width, baseViewport.height]);
    outputPage.drawImage(image, { x: 0, y: 0, width: baseViewport.width, height: baseViewport.height });
    canvas.width = 0;
    canvas.height = 0;
  }
  return output.save();
}

function downloadFilledPdf(bytes, originalName) {
  if (!(bytes instanceof Uint8Array) || !bytes.byteLength) {
    throw new Error('The saved PDF was empty. Nothing was downloaded.');
  }
  const blob = new Blob([bytes], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${originalName.replace(/\.pdf$/i, '')}-edited.pdf`;
  link.hidden = true;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30000);
}

async function savePDFForm() {
  const editor = pdfFormEditor;
  if (!editor || editor.saving) return;
  editor.saving = true;
  updatePdfFormSaveButton();
  try {
    syncPdfFormElementBounds(editor);
    const [PDFLib, pdfjsLib] = await Promise.all([
      window.ensureExternalLibrary('pdfLib'),
      window.ensureExternalLibrary('pdfJs')
    ]);
    const bytes = await createPdfFormExport(editor, PDFLib, pdfjsLib);
    downloadFilledPdf(bytes, editor.originalName);
    setPdfFormStatus('Your flattened PDF has been downloaded. Added text and marks are saved on every page.');
  } catch (error) {
    console.error('StudioBox could not save the edited PDF.', error);
    setPdfFormStatus(error?.message || 'Could not save this PDF. Please try again with a smaller document.', true);
  } finally {
    if (pdfFormEditor === editor) {
      editor.saving = false;
      updatePdfFormSaveButton();
    }
  }
}

async function loadPDFForm() {
  const loadId = ++pdfFormLoadId;
  const file = document.getElementById('pdfFormFile').files?.[0];
  const workspace = document.getElementById('pdfFormWorkspace');
  const pagesContainer = document.getElementById('pdfFormPages');
  const fieldSummary = document.getElementById('pdfFormFields');
  if (pdfFormEditor?.observer) pdfFormEditor.observer.disconnect();
  if (pdfFormEditor?.pdfjsDocument) pdfFormEditor.pdfjsDocument.destroy();
  pdfFormEditor = null;
  pagesContainer.replaceChildren();
  fieldSummary.replaceChildren();
  fieldSummary.hidden = true;
  workspace.hidden = true;
  updatePdfFormHistoryButtons();
  updatePdfFormSaveButton();
  if (!file) {
    setPdfFormStatus('');
    return;
  }
  if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
    setPdfFormStatus('Choose a PDF file to continue.', true);
    return;
  }
  if (file.size > PDF_FORM_MAX_BYTES) {
    setPdfFormStatus('This PDF is larger than 50 MB. Choose a smaller file.', true);
    return;
  }

  setPdfFormStatus('Opening the PDF and preparing its visual pages…');
  try {
    const [PDFLib, pdfjsLib] = await Promise.all([
      window.ensureExternalLibrary('pdfLib'),
      window.ensureExternalLibrary('pdfJs')
    ]);
    if (loadId !== pdfFormLoadId) return;
    pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
    const bytes = new Uint8Array(await file.arrayBuffer());
    const [pdfjsDocument, pdfLibDocument] = await Promise.all([
      pdfjsLib.getDocument({ data: bytes.slice() }).promise,
      PDFLib.PDFDocument.load(bytes.slice())
    ]);
    if (loadId !== pdfFormLoadId) {
      pdfjsDocument.destroy();
      return;
    }
    if (pdfjsDocument.numPages > PDF_FORM_MAX_PAGES) {
      pdfjsDocument.destroy();
      throw new Error(`This PDF has ${pdfjsDocument.numPages} pages. For a reliable local edit, choose a file with ${PDF_FORM_MAX_PAGES} pages or fewer.`);
    }
    const fieldsByName = new Map(pdfLibDocument.getForm().getFields().map(field => [field.getName(), field]));
    const editor = pdfFormEditor = {
      loadId,
      originalName: file.name,
      pdfjsDocument,
      pdfLibDocument,
      pages: [],
      elements: [],
      widgets: [],
      fieldsByName,
      undo: [],
      redo: [],
      selectedId: null,
      tool: 'select',
      zoom: 1,
      saving: false,
      observer: null
    };
    for (let index = 0; index < pdfjsDocument.numPages; index += 1) {
      const pdfPage = await pdfjsDocument.getPage(index + 1);
      const viewport = pdfPage.getViewport({ scale: editor.zoom });
      const stage = document.createElement('div');
      stage.className = 'pdf-form-page-stage';
      stage.dataset.pageIndex = String(index);
      stage.style.width = `${viewport.width}px`;
      stage.style.height = `${viewport.height}px`;
      const canvas = document.createElement('canvas');
      canvas.setAttribute('aria-label', `PDF page ${index + 1}`);
      canvas.style.width = `${viewport.width}px`;
      canvas.style.height = `${viewport.height}px`;
      const overlay = document.createElement('div');
      overlay.className = 'pdf-form-overlay';
      overlay.dataset.pageIndex = String(index);
      stage.append(canvas, overlay);
      const annotations = await pdfPage.getAnnotations({ intent: 'display' });
      const pageData = { index, pdfPage, viewport, stage, canvas, overlay, annotations, rendered: false, rendering: false };
      stage.addEventListener('pointerdown', event => handlePdfFormPointerDown(event, pageData));
      stage.addEventListener('pointermove', event => handlePdfFormPointerMove(event, pageData));
      stage.addEventListener('pointerup', () => handlePdfFormPointerUp(pageData));
      stage.addEventListener('pointercancel', () => handlePdfFormPointerUp(pageData));
      editor.pages.push(pageData);
      pagesContainer.appendChild(stage);
      renderPdfFormOverlay(editor, pageData);
    }
    updatePdfFormPageSelect(editor);
    workspace.hidden = false;
    const fieldCount = new Set(editor.widgets.map(widget => widget.annotation.fieldName)).size;
    fieldSummary.hidden = false;
    fieldSummary.className = 'pdf-form-status-note';
    fieldSummary.textContent = fieldCount
      ? `Detected ${fieldCount} fillable form field${fieldCount === 1 ? '' : 's'}; type directly on the highlighted fields or use the annotation tools.`
      : 'No fillable fields were detected. Add text, checkmarks, whiteouts, drawings, or shapes directly on the page.';
    observePdfFormPages(editor);
    setPdfFormStatus(`Opened ${file.name} · ${pdfjsDocument.numPages} page${pdfjsDocument.numPages === 1 ? '' : 's'}. Page previews load as you scroll.`);
    updatePdfFormSaveButton();
    setPdfFormTool('select');
  } catch (error) {
    console.error('StudioBox could not open this PDF.', error);
    if (loadId === pdfFormLoadId) setPdfFormStatus(error?.message || 'Could not open this PDF. It may be damaged, encrypted, or unsupported.', true);
  }
}

function openPdfFormSignatureDialog() {
  const editor = pdfFormEditor;
  if (!editor) return;
  const dialog = document.createElement('dialog');
  dialog.className = 'pdf-form-signature-dialog';
  const heading = document.createElement('h2');
  heading.textContent = 'Draw your signature';
  const canvas = document.createElement('canvas');
  canvas.className = 'pdf-form-signature-canvas';
  canvas.width = 900;
  canvas.height = 300;
  const context = canvas.getContext('2d');
  context.lineWidth = 6;
  context.lineCap = 'round';
  context.lineJoin = 'round';
  context.strokeStyle = '#111827';
  let drawing = false;
  const point = event => {
    const rect = canvas.getBoundingClientRect();
    return { x: (event.clientX - rect.left) * canvas.width / rect.width, y: (event.clientY - rect.top) * canvas.height / rect.height };
  };
  canvas.addEventListener('pointerdown', event => {
    drawing = true;
    canvas.setPointerCapture(event.pointerId);
    const pos = point(event);
    context.beginPath();
    context.moveTo(pos.x, pos.y);
  });
  canvas.addEventListener('pointermove', event => {
    if (!drawing) return;
    const pos = point(event);
    context.lineTo(pos.x, pos.y);
    context.stroke();
  });
  canvas.addEventListener('pointerup', () => { drawing = false; });
  canvas.addEventListener('pointercancel', () => { drawing = false; });
  const actions = document.createElement('div');
  actions.className = 'pdf-word-success-actions';
  const clear = document.createElement('button');
  clear.type = 'button';
  clear.textContent = 'Clear';
  clear.addEventListener('click', () => context.clearRect(0, 0, canvas.width, canvas.height));
  const cancel = document.createElement('button');
  cancel.type = 'button';
  cancel.textContent = 'Cancel';
  cancel.addEventListener('click', () => dialog.close());
  const insert = document.createElement('button');
  insert.type = 'button';
  insert.className = 'btn-primary';
  insert.textContent = 'Insert Signature';
  insert.addEventListener('click', () => {
    const data = canvas.toDataURL('image/png');
    if (!context.getImageData(0, 0, canvas.width, canvas.height).data.some((value, index) => index % 4 === 3 && value > 0)) {
      setPdfFormStatus('Draw a signature before inserting it.', true);
      return;
    }
    addPdfFormElement(editor.pages[Number(document.getElementById('pdfFormPageSelect').value)]?.index || 0, {
      kind: 'image', imageData: data, label: 'Signature', x: .36, y: .45, w: .25, h: .1
    });
    dialog.close();
  });
  actions.append(clear, cancel, insert);
  dialog.append(heading, canvas, actions);
  document.body.appendChild(dialog);
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  dialog.showModal();
}

function addPdfFormImage(file) {
  if (!pdfFormEditor || !file) return;
  if (!['image/png', 'image/jpeg'].includes(file.type)) {
    setPdfFormStatus('Choose a PNG or JPEG image.', true);
    return;
  }
  if (file.size > 10 * 1024 * 1024) {
    setPdfFormStatus('The image is larger than 10 MB. Choose a smaller image.', true);
    return;
  }
  const reader = new FileReader();
  reader.onerror = () => setPdfFormStatus('Could not read that image file.', true);
  reader.onload = () => {
    const currentPage = Number(document.getElementById('pdfFormPageSelect').value) || 0;
    const image = new Image();
    image.onload = () => {
      const width = .24;
      const height = Math.min(.25, width * image.height / image.width * (pdfFormEditor.pages[currentPage].viewport.width / pdfFormEditor.pages[currentPage].viewport.height));
      addPdfFormElement(currentPage, {
        kind: 'image',
        imageData: String(reader.result),
        label: file.name,
        x: .38,
        y: .42,
        w: width,
        h: Math.max(.04, height)
      });
    };
    image.onerror = () => setPdfFormStatus('Could not decode that PNG or JPEG image.', true);
    image.src = String(reader.result);
  };
  reader.readAsDataURL(file);
}

function applyPdfFormStyleToSelection() {
  const editor = pdfFormEditor;
  if (!editor?.selectedId) return;
  const element = editor.elements.find(item => item.id === editor.selectedId);
  if (!element) return;
  savePdfFormHistory(editor);
  syncPdfFormElementBounds(editor);
  const style = getPdfFormStyleOptions();
  Object.assign(element, {
    fontFamily: style.fontFamily,
    fontSize: style.fontSize,
    bold: style.bold,
    italic: style.italic,
    color: style.color,
    fillColor: style.fillColor,
    strokeWidth: style.strokeWidth
  });
  renderPdfFormOverlay(editor, editor.pages[element.pageIndex]);
  updatePdfFormHistoryButtons();
}

function bindPdfFormEditorControls() {
  document.getElementById('pdfFormFile')?.addEventListener('change', loadPDFForm);
  document.getElementById('pdfFormSaveButton')?.addEventListener('click', savePDFForm);
  document.querySelectorAll('[data-pdf-form-tool]').forEach(button => {
    button.addEventListener('click', () => setPdfFormTool(button.dataset.pdfFormTool));
  });
  document.getElementById('pdfFormUndo')?.addEventListener('click', undoPdfFormEdit);
  document.getElementById('pdfFormRedo')?.addEventListener('click', redoPdfFormEdit);
  document.getElementById('pdfFormDelete')?.addEventListener('click', deleteSelectedPdfFormElement);
  document.getElementById('pdfFormZoomIn')?.addEventListener('click', () => {
    if (!pdfFormEditor) return;
    pdfFormEditor.zoom = Math.min(2.4, Math.round((pdfFormEditor.zoom + .2) * 10) / 10);
    updatePdfFormZoom(pdfFormEditor);
  });
  document.getElementById('pdfFormZoomOut')?.addEventListener('click', () => {
    if (!pdfFormEditor) return;
    pdfFormEditor.zoom = Math.max(.5, Math.round((pdfFormEditor.zoom - .2) * 10) / 10);
    updatePdfFormZoom(pdfFormEditor);
  });
  document.getElementById('pdfFormPageSelect')?.addEventListener('change', event => scrollPdfFormToPage(Number(event.target.value)));
  document.getElementById('pdfFormImageFile')?.addEventListener('change', event => {
    addPdfFormImage(event.target.files?.[0]);
    event.target.value = '';
  });
  document.getElementById('pdfFormDrawSignature')?.addEventListener('click', openPdfFormSignatureDialog);
  ['pdfFormFontFamily', 'pdfFormFontSize', 'pdfFormBold', 'pdfFormItalic', 'pdfFormTextColor', 'pdfFormFillColor', 'pdfFormStrokeWidth']
    .forEach(id => document.getElementById(id)?.addEventListener('change', applyPdfFormStyleToSelection));
  document.getElementById('pdfFormPages')?.addEventListener('scroll', () => {
    if (!pdfFormEditor) return;
    const root = document.getElementById('pdfFormPages').getBoundingClientRect();
    const middle = root.top + root.height / 2;
    let nearestIndex = 0;
    let nearestDistance = Infinity;
    pdfFormEditor.pages.forEach((pageData, index) => {
      const rect = pageData.stage.getBoundingClientRect();
      const distance = Math.abs(rect.top + rect.height / 2 - middle);
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearestIndex = index;
      }
    });
    document.getElementById('pdfFormPageSelect').value = String(nearestIndex);
  }, { passive: true });
  window.addEventListener('keydown', event => {
    if (!pdfFormEditor || event.target.closest('input, textarea, select, [contenteditable="true"]')) return;
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
      event.preventDefault();
      event.shiftKey ? redoPdfFormEdit() : undoPdfFormEdit();
    } else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'y') {
      event.preventDefault();
      redoPdfFormEdit();
    } else if (event.key === 'Delete' || event.key === 'Backspace') {
      deleteSelectedPdfFormElement();
    } else if (event.key.toLowerCase() === 't') {
      setPdfFormTool('text');
    }
  });
}

bindPdfFormEditorControls();
