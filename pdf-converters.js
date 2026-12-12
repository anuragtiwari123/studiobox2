(function (global) {
  'use strict';

  const toolConfig = {
    'pdf-excel-to-pdf': {
      kind: 'excel-to-pdf',
      accept: '.xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv',
      hint: 'XLSX, XLS, or CSV · all worksheets are converted to PDF tables.'
    },
    'pdf-to-excel': {
      kind: 'pdf-to-excel',
      accept: '.pdf,application/pdf',
      hint: 'PDF · extract positioned text into a spreadsheet. Table layouts may need cleanup.'
    },
    'pdf-pptx-to-pdf': {
      kind: 'pptx-to-pdf',
      accept: '.pptx,application/vnd.openxmlformats-officedocument.presentationml.presentation',
      hint: 'PPTX · text and supported embedded images are converted locally.'
    },
    'pdf-to-pptx': {
      kind: 'pdf-to-pptx',
      accept: '.pdf,application/pdf',
      hint: 'PDF · each page becomes a high-resolution full-slide image.'
    },
    'pdf-word-to-pdf': {
      kind: 'word-to-pdf',
      accept: '.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      hint: 'DOCX · headings, emphasis, lists, and tables are retained where possible.'
    },
    'pdf-to-word': {
      kind: 'pdf-to-word',
      accept: '.pdf,application/pdf',
      hint: 'PDF · choose editable text-and-table reconstruction or exact 300 DPI visual pages.'
    },
    'pdf-to-pdfa': {
      kind: 'pdf-to-pdfa',
      accept: '.pdf,application/pdf',
      hint: 'PDF · create a best-effort rasterized PDF/A-2b archive copy locally. Text becomes page images; validate compliance with veraPDF.'
    }
  };

  const libraryConfigs = {
    xlsx: {
      globalName: 'XLSX',
      urls: [
        'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js',
        'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js'
      ]
    },
    pdfjs: {
      globalName: 'pdfjsLib',
      urls: [
        'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js',
        'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js'
      ]
    },
    jszip: {
      globalName: 'JSZip',
      urls: [
        'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js',
        'https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js'
      ]
    },
    jspdf: {
      globalName: 'jspdf',
      urls: [
        'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',
        'https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js'
      ]
    },
    autotable: {
      globalName: 'jspdf-autotable',
      urls: [
        'https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.4/jspdf.plugin.autotable.min.js',
        'https://cdn.jsdelivr.net/npm/jspdf-autotable@3.8.4/dist/jspdf.plugin.autotable.min.js'
      ]
    },
    pptxgen: {
      globalName: 'pptxgen',
      urls: [
        'https://cdn.jsdelivr.net/npm/pptxgenjs@3.12.0/dist/pptxgen.bundle.js'
      ]
    },
    mammoth: {
      globalName: 'mammoth',
      urls: [
        'https://cdn.jsdelivr.net/npm/mammoth@1.8.0/mammoth.browser.min.js',
        'https://unpkg.com/mammoth@1.8.0/mammoth.browser.min.js'
      ]
    },
    docx: {
      globalName: 'docx',
      urls: [
        'https://cdn.jsdelivr.net/npm/docx@8.5.0/build/index.umd.js',
        'https://unpkg.com/docx@8.5.0/build/index.umd.js'
      ]
    },
    html2pdf: {
      globalName: 'html2pdf',
      urls: [
        'https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js',
        'https://cdn.jsdelivr.net/npm/html2pdf.js@0.10.1/dist/html2pdf.bundle.min.js'
      ]
    },
    pdflib: {
      globalName: 'PDFLib',
      urls: [
        'https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js',
        'https://unpkg.com/pdf-lib@1.17.1/dist/pdf-lib.min.js'
      ]
    }
  };

  const libraryPromises = new Map();
  const state = {
    toolId: '',
    file: null,
    model: null,
    running: false
  };
  let pdfWordPreviewDialog = null;
  let pdfWordDownloadUrl = '';

  function getElement(id) {
    return document.getElementById(id);
  }

  function setStatus(id, message, isError) {
    const element = getElement(id);
    if (!element) return;
    element.textContent = message || '';
    element.classList.toggle('is-error', Boolean(isError));
  }

  function getGlobalApi(key) {
    const config = libraryConfigs[key];
    if (!config) return null;
    if (key === 'jspdf') return global.jspdf?.jsPDF || global.jsPDF || null;
    if (key === 'pptxgen') return global.pptxgen || global.PptxGenJS || null;
    if (key === 'autotable') {
      return global.jsPDF?.API?.autoTable || global.jspdf?.jsPDF?.API?.autoTable || global.jspdfAutoTable || global.autoTable || null;
    }
    return global[config.globalName] || null;
  }

  function loadLibrary(key) {
    const existing = getGlobalApi(key);
    if (existing) return Promise.resolve(existing);
    if (libraryPromises.has(key)) return libraryPromises.get(key);
    const config = libraryConfigs[key];
    if (!config) return Promise.reject(new Error(`Unknown converter library: ${key}.`));

    const promise = new Promise((resolve, reject) => {
      let index = 0;
      const tryNext = () => {
        if (index >= config.urls.length) {
          reject(new Error(`Could not load ${key} from the configured CDNs. Check your connection or content blocker and retry.`));
          return;
        }
        const script = document.createElement('script');
        const source = config.urls[index++];
        script.src = source;
        script.async = true;
        script.crossOrigin = 'anonymous';
        script.onload = () => {
          const api = getGlobalApi(key);
          if (api) resolve(api);
          else {
            script.remove();
            reject(new Error(`The converter library loaded from ${source}, but its browser API was not found.`));
          }
        };
        script.onerror = () => {
          script.remove();
          tryNext();
        };
        document.head.appendChild(script);
      };
      tryNext();
    }).catch(error => {
      libraryPromises.delete(key);
      throw error;
    });
    libraryPromises.set(key, promise);
    return promise;
  }

  async function getJsPDF() {
    const JsPDF = await loadLibrary('jspdf');
    if (!global.jsPDF) global.jsPDF = JsPDF;
    await loadLibrary('autotable');
    const doc = new JsPDF({ unit: 'pt', format: 'a4' });
    if (typeof doc.autoTable !== 'function') {
      throw new Error('The PDF table extension did not attach to jsPDF.');
    }
    return JsPDF;
  }

  function downloadBlob(blob, filename) {
    if (!(blob instanceof Blob) || !blob.size) throw new Error('The conversion returned an empty file.');
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    if (global.StudioBoxSettings?.autoDownloadEnabled?.() === false) {
      link.className = 'btn-secondary';
      link.textContent = `Download ${filename}`;
      const output = getElement('pdfConverterOutput');
      output.replaceChildren(link);
      output.hidden = false;
      link.addEventListener('click', () => global.setTimeout(() => URL.revokeObjectURL(url), 30000), { once: true });
      return;
    }
    link.hidden = true;
    document.body.appendChild(link);
    link.click();
    link.remove();
    global.setTimeout(() => URL.revokeObjectURL(url), 30000);
  }

  function closePdfWordPreview() {
    if (!pdfWordPreviewDialog) return;
    if (pdfWordPreviewDialog.open) pdfWordPreviewDialog.close();
    pdfWordPreviewDialog.remove();
    pdfWordPreviewDialog = null;
  }

  function releasePdfWordDownload() {
    if (!pdfWordDownloadUrl) return;
    URL.revokeObjectURL(pdfWordDownloadUrl);
    pdfWordDownloadUrl = '';
  }

  async function renderPdfCanvas(pdf, pageNumber, canvas, maxWidth) {
    const page = await pdf.getPage(pageNumber);
    const baseViewport = page.getViewport({ scale: 1 });
    const cssScale = Math.min(1, maxWidth / baseViewport.width);
    const pixelRatio = Math.min(global.devicePixelRatio || 1, 2);
    const viewport = page.getViewport({ scale: cssScale * pixelRatio });
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    canvas.style.width = `${Math.ceil(baseViewport.width * cssScale)}px`;
    canvas.style.height = `${Math.ceil(baseViewport.height * cssScale)}px`;
    canvas.setAttribute('aria-label', `PDF page ${pageNumber} visual preview`);
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) throw new Error('This browser could not create a PDF preview canvas.');
    await page.render({ canvasContext: context, viewport }).promise;
  }

  function formatFileSize(bytes) {
    if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
    if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${bytes} bytes`;
  }

  function formatPageCount(count) {
    const total = Number(count);
    return `${total} page${total === 1 ? '' : 's'}`;
  }

  function openPdfWordPreview(pdf) {
    closePdfWordPreview();
    const dialog = document.createElement('dialog');
    dialog.className = 'pdf-word-preview-dialog';
    dialog.setAttribute('aria-label', 'Full PDF visual preview');
    const header = document.createElement('header');
    header.className = 'pdf-word-preview-dialog-header';
    const heading = addText(header, 'strong', 'PDF visual preview');
    heading.id = 'pdfWordPreviewDialogTitle';
    dialog.setAttribute('aria-labelledby', heading.id);
    const closeButton = document.createElement('button');
    closeButton.type = 'button';
    closeButton.className = 'btn-secondary';
    closeButton.textContent = 'Close preview';
    closeButton.addEventListener('click', () => dialog.close());
    header.appendChild(closeButton);
    const scroll = document.createElement('div');
    scroll.className = 'pdf-word-preview-dialog-scroll';
    const pageCards = [];
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
      const card = document.createElement('figure');
      card.className = 'pdf-word-preview-page';
      const canvas = document.createElement('canvas');
      canvas.dataset.pageNumber = String(pageNumber);
      canvas.setAttribute('aria-label', `PDF page ${pageNumber}`);
      const caption = addText(card, 'figcaption', `Page ${pageNumber}`);
      card.append(canvas, caption);
      scroll.appendChild(card);
      pageCards.push({ card, canvas, pageNumber });
    }
    dialog.append(header, scroll);
    document.body.appendChild(dialog);
    pdfWordPreviewDialog = dialog;
    dialog.addEventListener('close', () => {
      dialog.remove();
      if (pdfWordPreviewDialog === dialog) pdfWordPreviewDialog = null;
    }, { once: true });

    const renderCard = item => {
      if (item.canvas.dataset.rendered === 'true') return;
      item.canvas.dataset.rendered = 'true';
      renderPdfCanvas(pdf, item.pageNumber, item.canvas, Math.max(240, scroll.clientWidth - 48))
        .catch(error => {
          item.canvas.dataset.rendered = 'false';
          console.error(`Could not render PDF preview page ${item.pageNumber}.`, error);
          item.card.classList.add('is-preview-error');
          item.card.setAttribute('aria-label', `Page ${item.pageNumber} preview could not be rendered`);
        });
    };

    dialog.showModal();
    if ('IntersectionObserver' in global) {
      const observer = new IntersectionObserver(entries => {
        entries.forEach(entry => {
          if (!entry.isIntersecting) return;
          const item = pageCards.find(candidate => candidate.card === entry.target);
          if (item) renderCard(item);
          observer.unobserve(entry.target);
        });
      }, { root: scroll, rootMargin: '240px' });
      pageCards.forEach(item => observer.observe(item.card));
      dialog.addEventListener('close', () => observer.disconnect(), { once: true });
    } else {
      pageCards.forEach(renderCard);
    }
  }

  async function renderPdfWordCard(file, model) {
    closePdfWordPreview();
    const preview = getElement('pdfConverterPreview');
    preview.replaceChildren();
    preview.classList.add('is-word-preview');
    const card = document.createElement('article');
    card.className = 'pdf-word-file-card';
    const top = document.createElement('div');
    top.className = 'pdf-word-file-card-top';
    const badge = addText(top, 'span', `${formatFileSize(file.size)} · ${formatPageCount(model.pdf.numPages)}`);
    badge.className = 'pdf-word-file-badge';
    const actions = document.createElement('div');
    actions.className = 'pdf-word-file-actions';
    const previewButton = document.createElement('button');
    previewButton.type = 'button';
    previewButton.className = 'pdf-word-icon-button';
    previewButton.setAttribute('aria-label', 'Open visual preview of all PDF pages');
    previewButton.title = 'Preview all pages';
    previewButton.textContent = '🔍';
    previewButton.addEventListener('click', () => openPdfWordPreview(model.pdf));
    const removeButton = document.createElement('button');
    removeButton.type = 'button';
    removeButton.className = 'pdf-word-icon-button';
    removeButton.setAttribute('aria-label', 'Remove PDF and choose another');
    removeButton.title = 'Remove PDF';
    removeButton.textContent = '×';
    removeButton.addEventListener('click', resetPdfWordFile);
    actions.append(previewButton, removeButton);
    top.appendChild(actions);

    const canvasWrap = document.createElement('div');
    canvasWrap.className = 'pdf-word-file-canvas';
    const canvas = document.createElement('canvas');
    await renderPdfCanvas(model.pdf, 1, canvas, 250);
    canvasWrap.appendChild(canvas);

    const footer = document.createElement('div');
    footer.className = 'pdf-word-file-card-footer';
    const filename = addText(footer, 'strong', file.name);
    filename.title = file.name;
    const addButton = document.createElement('button');
    addButton.type = 'button';
    addButton.className = 'pdf-word-add-file';
    addButton.setAttribute('aria-label', 'Add or replace PDF');
    addButton.innerHTML = '<span class="pdf-word-add-icon" aria-hidden="true">+</span><span class="pdf-word-file-count">1 PDF</span>';
    addButton.addEventListener('click', () => {
      const input = getElement('pdfConverterFile');
      input.value = '';
      input.click();
    });
    footer.append(filename, addButton);
    card.append(top, canvasWrap, footer);
    preview.appendChild(card);
    getElement('pdfConverterDropzone').hidden = true;
  }

  function renderPdfWordSuccess(blob) {
    releasePdfWordDownload();
    pdfWordDownloadUrl = URL.createObjectURL(blob);
    const output = getElement('pdfConverterOutput');
    output.replaceChildren();
    output.hidden = false;
    const banner = document.createElement('div');
    banner.className = 'pdf-word-success';
    const message = addText(banner, 'strong', 'Converted to Word (.docx) successfully!');
    message.setAttribute('role', 'status');
    const actions = document.createElement('div');
    actions.className = 'pdf-word-success-actions';
    const download = document.createElement('a');
    download.className = 'btn-primary';
    download.href = pdfWordDownloadUrl;
    download.download = `${safeBaseName(state.file.name)}.docx`;
    download.textContent = 'Download Word File';
    const reset = document.createElement('button');
    reset.type = 'button';
    reset.className = 'btn-secondary';
    reset.textContent = 'Convert Another PDF';
    reset.addEventListener('click', resetPdfWordFile);
    actions.append(download, reset);
    banner.appendChild(actions);
    output.appendChild(banner);
  }

  function resetPdfWordFile() {
    closePdfWordPreview();
    releasePdfWordDownload();
    state.file = null;
    state.model = null;
    getElement('pdfConverterFile').value = '';
    getElement('pdfConverterRunButton').disabled = true;
    getElement('pdfConverterDropzone').hidden = false;
    getElement('pdfConverterPreview').classList.remove('is-word-preview');
    clearPreview();
    clearOutput();
    setStatus('pdfConverterFileStatus', '');
    setStatus('pdfConverterStatus', 'Choose another PDF when you are ready.');
  }

  function safeBaseName(filename) {
    return filename.replace(/\.[^.]+$/, '').replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_').slice(0, 100) || 'converted-file';
  }

  function addText(parent, tag, text, className) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    element.textContent = text;
    parent.appendChild(element);
    return element;
  }

  function clearOutput() {
    releasePdfWordDownload();
    getElement('pdfConverterOutput').replaceChildren();
    getElement('pdfConverterOutput').hidden = true;
    getElement('pdfConverterFormatActions').hidden = true;
  }

  function clearPreview() {
    closePdfWordPreview();
    getElement('pdfConverterPreview').classList.remove('is-word-preview');
    getElement('pdfConverterPreview').replaceChildren();
  }

  function setPreviewMessage(message) {
    clearPreview();
    addText(getElement('pdfConverterPreview'), 'p', message, 'tool-note');
  }

  function renderTablePreview(container, headers, rows, label) {
    container.replaceChildren();
    if (label) addText(container, 'strong', label);
    const table = document.createElement('table');
    const thead = document.createElement('thead');
    const headerRow = document.createElement('tr');
    headers.slice(0, 12).forEach(header => addText(headerRow, 'th', String(header ?? '')));
    thead.appendChild(headerRow);
    table.appendChild(thead);
    const tbody = document.createElement('tbody');
    rows.slice(0, 40).forEach(row => {
      const tr = document.createElement('tr');
      row.slice(0, 12).forEach(value => addText(tr, 'td', String(value ?? '')));
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    container.appendChild(table);
    if (rows.length > 40) addText(container, 'p', `Showing first 40 of ${rows.length} rows. The export includes all rows.`, 'tool-note');
  }

  function workbookToModel(workbook, XLSX) {
    const sheets = workbook.SheetNames.map(name => {
      const sheet = workbook.Sheets[name];
      const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '', raw: false, blankrows: false });
      const width = rows.reduce((max, row) => Math.max(max, row.length), 1);
      const normalized = rows.map(row => Array.from({ length: width }, (_, index) => String(row[index] ?? '')));
      const headers = normalized[0] || ['Column 1'];
      const body = normalized.length > 1 ? normalized.slice(1) : [];
      return { name, headers: headers.map((cell, index) => cell || `Column ${index + 1}`), rows: body };
    });
    if (!sheets.length) throw new Error('No worksheets with readable data were found.');
    return { sheets };
  }

  async function previewExcel(file) {
    setStatus('pdfConverterFileStatus', 'Reading workbook locally…');
    const XLSX = await loadLibrary('xlsx');
    const workbook = XLSX.read(await file.arrayBuffer(), { type: 'array', cellDates: true });
    const model = workbookToModel(workbook, XLSX);
    state.model = model;
    const preview = getElement('pdfConverterPreview');
    clearPreview();
    const tabs = document.createElement('div');
    tabs.className = 'pdf-converter-tabs';
    const content = document.createElement('div');
    const showSheet = index => {
      tabs.querySelectorAll('button').forEach((button, buttonIndex) => button.setAttribute('aria-pressed', String(buttonIndex === index)));
      const sheet = model.sheets[index];
      content.replaceChildren();
      renderTablePreview(content, sheet.headers, sheet.rows, `${sheet.name} · ${sheet.rows.length} data rows`);
    };
    model.sheets.forEach((sheet, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = sheet.name;
      button.setAttribute('aria-pressed', 'false');
      button.addEventListener('click', () => showSheet(index));
      tabs.appendChild(button);
    });
    preview.append(tabs, content);
    showSheet(0);
    setStatus('pdfConverterFileStatus', `${file.name} · ${model.sheets.length} worksheet${model.sheets.length === 1 ? '' : 's'} ready.`);
  }

  function addExcelSheetToPdf(doc, sheet, index, pageSize, orientation) {
    if (index > 0) doc.addPage(pageSize, orientation);
    const pageWidth = doc.internal.pageSize.getWidth();
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text(sheet.name, 36, 27);
    const headers = sheet.headers.length ? sheet.headers : ['Data'];
    const body = sheet.rows.map(row => Array.from({ length: headers.length }, (_, column) => String(row[column] ?? '')));
    doc.autoTable({
      head: [headers],
      body,
      startY: 38,
      margin: { left: 30, right: 30, top: 38, bottom: 30 },
      styles: { font: 'helvetica', fontSize: 7, cellPadding: 3, overflow: 'linebreak' },
      headStyles: { fillColor: [5, 150, 105], textColor: [255, 255, 255] },
      didDrawPage: data => {
        const height = doc.internal.pageSize.getHeight();
        doc.setFontSize(8);
        doc.setTextColor(100);
        doc.text(sheet.name, 30, height - 14);
        doc.text(`Page ${data.pageNumber}`, pageWidth - 30, height - 14, { align: 'right' });
      }
    });
  }

  async function excelToPdf() {
    if (!state.model?.sheets?.length) throw new Error('Choose a spreadsheet with at least one readable worksheet.');
    const JsPDF = await getJsPDF();
    const pageSize = getElement('pdfConverterPageSize').value;
    const orientation = getElement('pdfConverterOrientation').value;
    const doc = new JsPDF({ unit: 'pt', format: pageSize, orientation });
    state.model.sheets.forEach((sheet, index) => addExcelSheetToPdf(doc, sheet, index, pageSize, orientation));
    const blob = doc.output('blob');
    downloadBlob(blob, `${safeBaseName(state.file.name)}.pdf`);
    setStatus('pdfConverterStatus', `Created a ${state.model.sheets.length}-sheet PDF locally. Review page breaks before sharing.`);
  }

  function parseXml(xmlText, label) {
    const xml = new DOMParser().parseFromString(xmlText, 'application/xml');
    if (xml.querySelector('parsererror')) throw new Error(`Could not read ${label}; the document XML is malformed.`);
    return xml;
  }

  function byLocalName(parent, localName) {
    return Array.from(parent.getElementsByTagNameNS('*', localName));
  }

  function normalizeZipPath(basePath, target) {
    const source = target.startsWith('/') ? target.slice(1) : `${basePath.slice(0, basePath.lastIndexOf('/') + 1)}${target}`;
    const parts = [];
    source.split('/').forEach(part => {
      if (!part || part === '.') return;
      if (part === '..') parts.pop();
      else parts.push(part);
    });
    return parts.join('/');
  }

  function relationshipMap(xml) {
    const map = new Map();
    byLocalName(xml, 'Relationship').forEach(node => {
      map.set(node.getAttribute('Id'), {
        target: node.getAttribute('Target') || '',
        type: node.getAttribute('Type') || ''
      });
    });
    return map;
  }

  function paragraphText(paragraph) {
    return byLocalName(paragraph, 't').map(node => node.textContent || '').join('');
  }

  function parsePptxSlide(xmlText, slideNumber, rels, slideWidth, slideHeight) {
    const NS_P = 'http://schemas.openxmlformats.org/presentationml/2006/main';
    const NS_A = 'http://schemas.openxmlformats.org/drawingml/2006/main';
    const NS_R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
    const xml = parseXml(xmlText, `PowerPoint slide ${slideNumber}`);
    const shapes = [
      ...Array.from(xml.getElementsByTagNameNS(NS_P, 'sp')).map(node => ({ node, type: 'text' })),
      ...Array.from(xml.getElementsByTagNameNS(NS_P, 'pic')).map(node => ({ node, type: 'image' }))
    ];
    const items = shapes.map(shape => {
      const transform = shape.node.getElementsByTagNameNS(NS_A, 'xfrm')[0];
      const offset = transform?.getElementsByTagNameNS(NS_A, 'off')[0];
      const extent = transform?.getElementsByTagNameNS(NS_A, 'ext')[0];
      const x = Number(offset?.getAttribute('x') || 0);
      const y = Number(offset?.getAttribute('y') || 0);
      const cx = Number(extent?.getAttribute('cx') || slideWidth * .6);
      const cy = Number(extent?.getAttribute('cy') || slideHeight * .12);
      if (shape.type === 'image') {
        const blip = shape.node.getElementsByTagNameNS(NS_A, 'blip')[0];
        const relId = blip?.getAttributeNS(NS_R, 'embed') || blip?.getAttribute('r:embed');
        const relationship = rels.get(relId);
        return { type: 'image', x, y, cx, cy, target: relationship?.target || '' };
      }
      const paragraphs = Array.from(shape.node.getElementsByTagNameNS(NS_A, 'p')).map(paragraph => {
        const text = paragraphText(paragraph).trim();
        if (!text) return '';
        const pPr = paragraph.getElementsByTagNameNS(NS_A, 'pPr')[0];
        const bullet = pPr && (pPr.getElementsByTagNameNS(NS_A, 'buChar').length || pPr.getElementsByTagNameNS(NS_A, 'buAutoNum').length);
        return `${bullet ? '• ' : ''}${text}`;
      }).filter(Boolean);
      if (!paragraphs.length) return null;
      const placeholder = shape.node.getElementsByTagNameNS(NS_P, 'ph')[0];
      const isTitle = ['title', 'ctrTitle'].includes(placeholder?.getAttribute('type'));
      const runSize = Array.from(shape.node.getElementsByTagNameNS(NS_A, 'rPr'))
        .map(node => Number(node.getAttribute('sz') || 0) / 100)
        .filter(size => size > 0);
      const fontSize = isTitle ? 28 : (runSize.length ? Math.max(...runSize) : 16);
      return { type: 'text', x, y, cx, cy, paragraphs, isTitle, fontSize };
    }).filter(Boolean);
    items.sort((left, right) => left.y - right.y || left.x - right.x);
    const text = items.filter(item => item.type === 'text').flatMap(item => item.paragraphs);
    return { number: slideNumber, items, text, imageCount: items.filter(item => item.type === 'image').length };
  }

  async function readPptx(file) {
    const JSZip = await loadLibrary('jszip');
    const zip = await JSZip.loadAsync(await file.arrayBuffer());
    const presentationFile = zip.file('ppt/presentation.xml');
    if (!presentationFile) throw new Error('This PPTX does not contain a PowerPoint presentation document.');
    const presentationXml = parseXml(await presentationFile.async('text'), 'PowerPoint presentation');
    const size = byLocalName(presentationXml, 'sldSz')[0];
    const slideWidth = Number(size?.getAttribute('cx') || 9144000);
    const slideHeight = Number(size?.getAttribute('cy') || 5143500);
    const presentationRelsFile = zip.file('ppt/_rels/presentation.xml.rels');
    const presentationRels = presentationRelsFile
      ? relationshipMap(parseXml(await presentationRelsFile.async('text'), 'PowerPoint relationships'))
      : new Map();
    const slideIds = byLocalName(presentationXml, 'sldId');
    let paths = slideIds.map(node => {
      const relId = node.getAttribute('r:id') || node.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id');
      const relationship = presentationRels.get(relId);
      return relationship?.target ? normalizeZipPath('ppt/presentation.xml', relationship.target) : '';
    }).filter(path => path && zip.file(path));
    if (!paths.length) {
      paths = Object.keys(zip.files)
        .filter(path => /^ppt\/slides\/slide\d+\.xml$/.test(path))
        .sort((left, right) => Number(left.match(/slide(\d+)/)[1]) - Number(right.match(/slide(\d+)/)[1]));
    }
    if (!paths.length) throw new Error('No readable slides were found in this PPTX.');
    const slides = [];
    for (let index = 0; index < paths.length; index += 1) {
      const slidePath = paths[index];
      const slideNo = Number(slidePath.match(/slide(\d+)\.xml$/)?.[1] || index + 1);
      const slideFile = zip.file(slidePath);
      const relPath = `ppt/slides/_rels/slide${slideNo}.xml.rels`;
      const relFile = zip.file(relPath);
      const rels = relFile ? relationshipMap(parseXml(await relFile.async('text'), `slide ${slideNo} relationships`)) : new Map();
      slides.push(parsePptxSlide(await slideFile.async('text'), slideNo, rels, slideWidth, slideHeight));
    }
    return { zip, slides, slideWidth, slideHeight };
  }

  async function previewPptx(file) {
    setStatus('pdfConverterFileStatus', 'Reading PowerPoint slides locally…');
    const model = await readPptx(file);
    state.model = model;
    const preview = getElement('pdfConverterPreview');
    clearPreview();
    addText(preview, 'strong', `${model.slides.length} slides · text and media parsed in presentation order`);
    model.slides.slice(0, 12).forEach(slide => {
      const card = document.createElement('div');
      card.className = 'pdf-converter-slide';
      addText(card, 'strong', `Slide ${slide.number}${slide.imageCount ? ` · ${slide.imageCount} image${slide.imageCount === 1 ? '' : 's'}` : ''}`);
      slide.text.slice(0, 5).forEach(text => addText(card, 'p', text));
      if (!slide.text.length) addText(card, 'p', 'No text content found.');
      preview.appendChild(card);
    });
    if (model.slides.length > 12) addText(preview, 'p', `Showing 12 of ${model.slides.length} slides.`, 'tool-note');
    setStatus('pdfConverterFileStatus', `${file.name} · ${model.slides.length} slides ready.`);
  }

  function dataUriFromBase64(base64, extension) {
    const mime = extension.toLowerCase() === 'jpg' || extension.toLowerCase() === 'jpeg'
      ? 'image/jpeg'
      : extension.toLowerCase() === 'gif'
        ? 'image/gif'
        : extension.toLowerCase() === 'svg'
          ? 'image/svg+xml'
          : extension.toLowerCase() === 'webp'
            ? 'image/webp'
            : 'image/png';
    return { data: `data:${mime};base64,${base64}`, mime };
  }

  async function imageDataForPptx(zip, target) {
    if (!target) return null;
    const normalized = normalizeZipPath('ppt/slides/slide1.xml', target);
    const file = zip.file(normalized);
    if (!file) return null;
    const extension = normalized.split('.').pop() || 'png';
    const image = dataUriFromBase64(await file.async('base64'), extension);
    if (!['image/png', 'image/jpeg', 'image/gif'].includes(image.mime)) return null;
    return image;
  }

  async function pptxToPdf() {
    if (!state.model?.slides?.length) throw new Error('Choose a readable PowerPoint presentation first.');
    const JsPDF = await loadLibrary('jspdf');
    const model = state.model;
    const widthPt = model.slideWidth / 914400 * 72;
    const heightPt = model.slideHeight / 914400 * 72;
    const doc = new JsPDF({
      unit: 'pt',
      format: [widthPt, heightPt],
      orientation: widthPt >= heightPt ? 'landscape' : 'portrait',
      compress: true
    });
    const skippedImages = [];
    for (let slideIndex = 0; slideIndex < model.slides.length; slideIndex += 1) {
      if (slideIndex > 0) doc.addPage([widthPt, heightPt], widthPt >= heightPt ? 'landscape' : 'portrait');
      const slide = model.slides[slideIndex];
      for (const item of slide.items) {
        const x = item.x / model.slideWidth * widthPt;
        const y = item.y / model.slideHeight * heightPt;
        const width = item.cx / model.slideWidth * widthPt;
        const height = item.cy / model.slideHeight * heightPt;
        if (item.type === 'image') {
          const image = await imageDataForPptx(model.zip, item.target);
          if (!image) {
            if (item.target) skippedImages.push(item.target);
            continue;
          }
          try {
            const format = image.mime === 'image/jpeg' ? 'JPEG' : image.mime === 'image/gif' ? 'GIF' : 'PNG';
            doc.addImage(image.data, format, x, y, width, height, undefined, 'FAST');
          } catch {
            skippedImages.push(item.target);
          }
          continue;
        }
        const baseSize = item.fontSize || 16;
        const fontSize = Math.max(7, Math.min(42, baseSize));
        doc.setFont('helvetica', item.isTitle ? 'bold' : 'normal');
        doc.setFontSize(fontSize);
        doc.setTextColor(item.isTitle ? 25 : 45, item.isTitle ? 90 : 55, item.isTitle ? 70 : 65);
        const lineHeight = fontSize * 1.3;
        let currentY = y + fontSize;
        for (const paragraph of item.paragraphs) {
          const lines = doc.splitTextToSize(paragraph, Math.max(12, width - fontSize));
          if (currentY + lines.length * lineHeight > y + height + lineHeight) break;
          doc.text(lines, x, currentY, { lineHeightFactor: 1.25 });
          currentY += lines.length * lineHeight + fontSize * .2;
        }
      }
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(100);
      doc.text(`Slide ${slide.number}`, widthPt - 24, heightPt - 12, { align: 'right' });
    }
    downloadBlob(doc.output('blob'), `${safeBaseName(state.file.name)}.pdf`);
    const suffix = skippedImages.length ? ` ${skippedImages.length} unsupported or unreadable image(s) were omitted.` : '';
    setStatus('pdfConverterStatus', `Created ${model.slides.length} PDF pages locally.${suffix}`);
  }

  function textItemsToRows(items, styles = {}, itemColors = []) {
    const sorted = items.map((item, index) => ({ item, color: itemColors[index] || '000000' }))
      .filter(({ item }) => typeof item.str === 'string' && item.str.trim())
      .map(({ item, color }) => {
      const transform = item.transform || [];
      const fontName = String(item.fontName || '');
      const style = styles[fontName] || {};
      const fontFamily = String(style.fontFamily || '');
      const fontSize = Math.max(1, Math.hypot(Number(transform[0] || 0), Number(transform[1] || 0))
        || Math.hypot(Number(transform[2] || 0), Number(transform[3] || 0))
        || Math.abs(Number(item.height || 10)));
      return {
        text: item.str.trim(),
        x: Number(transform[4] || 0),
        y: Number(transform[5] || 0),
        width: Math.max(0, Number(item.width || 0), item.str.trim().length * fontSize * .45),
        height: fontSize,
        fontSize,
        bold: /bold|black|demi|semibold/i.test(`${fontName} ${fontFamily}`),
        italic: /italic|oblique/i.test(`${fontName} ${fontFamily}`),
        color
      };
    }).sort((left, right) => right.y - left.y || left.x - right.x);
    const lines = [];
    sorted.forEach(item => {
      let line = null;
      let closestDistance = Infinity;
      lines.forEach(candidate => {
        const distance = Math.abs(candidate.y - item.y);
        const baselineTolerance = Math.max(2.5, Math.max(candidate.height, item.height) * .35);
        if (distance <= baselineTolerance && distance < closestDistance) {
          line = candidate;
          closestDistance = distance;
        }
      });
      if (!line) {
        line = { y: item.y, height: item.height, items: [] };
        lines.push(line);
      }
      line.items.push(item);
      line.y = (line.y * (line.items.length - 1) + item.y) / line.items.length;
      line.height = Math.max(line.height, item.height);
    });
    lines.sort((left, right) => right.y - left.y);
    return lines.map(line => {
      const ordered = line.items.sort((left, right) => left.x - right.x);
      const cells = [];
      const cellRuns = [];
      const cellXs = [];
      let current = '';
      let currentRuns = [];
      let currentX = ordered[0]?.x || 0;
      let previous = null;
      const runs = [];
      ordered.forEach(item => {
        const gap = previous ? item.x - (previous.x + previous.width) : 0;
        const split = previous && gap > Math.max(12, line.height * 1.25);
        const needsSpace = previous && gap > Math.max(1.5, line.height * .12);
        if (split) {
          cells.push(current.trim());
          cellRuns.push(currentRuns);
          cellXs.push(currentX);
          current = item.text;
          currentRuns = [];
          currentX = item.x;
        } else {
          current += `${needsSpace ? ' ' : ''}${item.text}`;
        }
        const run = {
          text: `${needsSpace && !split ? ' ' : ''}${item.text}`,
          fontSize: item.fontSize,
          bold: item.bold,
          italic: item.italic,
          color: item.color
        };
        currentRuns.push(run);
        runs.push(run);
        previous = item;
      });
      if (current.trim()) {
        cells.push(current.trim());
        cellRuns.push(currentRuns);
        cellXs.push(currentX);
      }
      return {
        x: ordered[0]?.x || 0,
        y: line.y,
        height: line.height,
        text: cells.join('   '),
        fontSize: median(ordered.map(item => item.fontSize)),
        runs,
        cells: cells.length ? cells : [line.items.map(item => item.text).join(' ')],
        cellRuns: cellRuns.length ? cellRuns : [runs],
        cellXs: cellXs.length ? cellXs : [ordered[0]?.x || 0]
      };
    });
  }

  function multiplyPdfTransforms(left, right) {
    return [
      left[0] * right[0] + left[2] * right[1],
      left[1] * right[0] + left[3] * right[1],
      left[0] * right[2] + left[2] * right[3],
      left[1] * right[2] + left[3] * right[3],
      left[0] * right[4] + left[2] * right[5] + left[4],
      left[1] * right[4] + left[3] * right[5] + left[5]
    ];
  }

  function pdfColorFromOperator(operation, args) {
    const component = index => Number(args?.[index] ?? args?.[String(index)] ?? 0);
    const byte = value => {
      const scaled = Math.abs(value) <= 1 ? value * 255 : value;
      return Math.max(0, Math.min(255, Math.round(scaled)));
    };
    if (operation === 'setFillRGBColor') {
      return `#${[0, 1, 2].map(index => byte(component(index)).toString(16).padStart(2, '0')).join('')}`.toUpperCase();
    }
    if (operation === 'setFillGray') {
      const gray = byte(component(0)).toString(16).padStart(2, '0');
      return `#${gray}${gray}${gray}`.toUpperCase();
    }
    if (operation === 'setFillCMYKColor') {
      const cyan = component(0);
      const magenta = component(1);
      const yellow = component(2);
      const black = component(3);
      const rgb = [
        1 - Math.min(1, cyan * (1 - black) + black),
        1 - Math.min(1, magenta * (1 - black) + black),
        1 - Math.min(1, yellow * (1 - black) + black)
      ];
      return `#${rgb.map(byte).map(value => value.toString(16).padStart(2, '0')).join('')}`.toUpperCase();
    }
    return null;
  }

  function textFromPdfOperator(value) {
    if (Array.isArray(value)) return value.map(textFromPdfOperator).join('');
    if (value && typeof value === 'object' && typeof value.unicode === 'string') return value.unicode;
    return '';
  }

  function mapPdfTextColors(items, textColors) {
    let cursor = 0;
    return items.map(item => {
      const text = typeof item?.str === 'string' ? item.str.trim() : '';
      if (!text) return '000000';
      for (; cursor < textColors.length; cursor += 1) {
        const entry = textColors[cursor];
        if (entry.text && (entry.text === text || entry.text.includes(text) || text.includes(entry.text))) {
          cursor += 1;
          return entry.color.slice(1);
        }
      }
      return '000000';
    });
  }

  async function pdfImageObject(page, objectId) {
    return new Promise((resolve, reject) => {
      try {
        page.objs.get(objectId, resolve);
      } catch (error) {
        reject(error);
      }
    });
  }

  async function imageObjectPng(imageObject, width, height) {
    if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1
      || width > 32767 || height > 32767 || width * height > 80000000) {
      return null;
    }
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) return null;
    const source = imageObject?.bitmap || imageObject;
    let drawn = false;
    try {
      context.drawImage(source, 0, 0, width, height);
      drawn = true;
    } catch {}
    if (!drawn && imageObject?.data) {
      const sourceData = imageObject.data;
      const imageData = context.createImageData(width, height);
      if (sourceData.length === width * height * 4) {
        imageData.data.set(sourceData);
        drawn = true;
      } else if (sourceData.length === width * height * 3) {
        for (let sourceIndex = 0, targetIndex = 0; sourceIndex < sourceData.length; sourceIndex += 3, targetIndex += 4) {
          imageData.data[targetIndex] = sourceData[sourceIndex];
          imageData.data[targetIndex + 1] = sourceData[sourceIndex + 1];
          imageData.data[targetIndex + 2] = sourceData[sourceIndex + 2];
          imageData.data[targetIndex + 3] = 255;
        }
        drawn = true;
      }
      if (drawn) context.putImageData(imageData, 0, 0);
    }
    if (!drawn) {
      canvas.width = 0;
      canvas.height = 0;
      return null;
    }
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    canvas.width = 0;
    canvas.height = 0;
    return blob ? new Uint8Array(await blob.arrayBuffer()) : null;
  }

  async function extractPdfPageAssets(pdfjsLib, page, viewport, content) {
    const result = { images: [], colorsByItem: [], unsupportedImages: 0 };
    let operatorList;
    try {
      operatorList = await page.getOperatorList();
    } catch (error) {
      console.warn(`Could not inspect PDF page ${page.pageNumber} for embedded assets.`, error);
      result.unsupportedImages += 1;
      return result;
    }
    const operationNames = new Map(Object.entries(pdfjsLib.OPS).map(([name, id]) => [id, name]));
    const textColors = [];
    const stack = [];
    let transform = [1, 0, 0, 1, 0, 0];
    let fillColor = '#000000';
    for (let index = 0; index < operatorList.fnArray.length; index += 1) {
      const operationId = operatorList.fnArray[index];
      const operation = operationNames.get(operationId) || '';
      const args = operatorList.argsArray[index];
      if (operation === 'save') {
        stack.push(transform);
        transform = transform.slice();
        continue;
      }
      if (operation === 'restore') {
        transform = stack.pop() || [1, 0, 0, 1, 0, 0];
        continue;
      }
      if (operation === 'transform' && Array.isArray(args)) {
        transform = multiplyPdfTransforms(transform, args);
        continue;
      }
      const nextColor = pdfColorFromOperator(operation, args);
      if (nextColor) {
        fillColor = nextColor;
        continue;
      }
      if (operation === 'showText' || operation === 'showSpacedText') {
        textColors.push({ text: textFromPdfOperator(args), color: fillColor });
        continue;
      }
      if (!operation.startsWith('paint') || !/Image/i.test(operation)) continue;
      if (operation !== 'paintImageXObject' && operation !== 'paintInlineImageXObject') {
        result.unsupportedImages += 1;
        continue;
      }

      try {
        const imageObject = operation === 'paintInlineImageXObject'
          ? args?.[0]
          : await pdfImageObject(page, args?.[0]);
        const width = Number(imageObject?.width || args?.[1]);
        const height = Number(imageObject?.height || args?.[2]);
        const data = await imageObjectPng(imageObject, width, height);
        if (!data) {
          result.unsupportedImages += 1;
          continue;
        }
        const [a, b, c, d, e, f] = transform;
        const points = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([x, y]) => (
          viewport.convertToViewportPoint(a * x + c * y + e, b * x + d * y + f)
        ));
        const xs = points.map(point => point[0]);
        const ys = points.map(point => point[1]);
        result.images.push({
          data,
          x: Math.min(...xs),
          y: Math.min(...ys),
          width: Math.max(...xs) - Math.min(...xs),
          height: Math.max(...ys) - Math.min(...ys)
        });
      } catch (error) {
        console.warn(`Could not extract an embedded image from PDF page ${page.pageNumber}.`, error);
        result.unsupportedImages += 1;
      }
    }
    result.colorsByItem = mapPdfTextColors(content.items, textColors);
    return result;
  }

  async function loadPdfDocument(file) {
    const pdfjsLib = await loadLibrary('pdfjs');
    if (pdfjsLib.GlobalWorkerOptions) {
      pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
    }
    return pdfjsLib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  }

  async function extractPdfModel(file, renderPreview, includeImages = false) {
    const pdf = await loadPdfDocument(file);
    const pdfjsLib = includeImages ? await loadLibrary('pdfjs') : null;
    if (pdf.numPages > 250) throw new Error('This file has more than 250 pages. Split it into smaller files for reliable in-browser processing.');
    const pages = [];
    for (let number = 1; number <= pdf.numPages; number += 1) {
      const page = await pdf.getPage(number);
      const content = await page.getTextContent();
      const viewport = page.getViewport({ scale: 1 });
      const assets = includeImages
        ? await extractPdfPageAssets(pdfjsLib, page, viewport, content)
        : { images: [], colorsByItem: [], unsupportedImages: 0 };
      const lines = textItemsToRows(content.items, content.styles, assets.colorsByItem);
      pages.push({ number, lines, viewport, images: assets.images, unsupportedImages: assets.unsupportedImages });
      if (renderPreview && number <= 4) {
        const previewScale = Math.min(1, 260 / page.getViewport({ scale: 1 }).width);
        const viewport = page.getViewport({ scale: previewScale });
        const canvas = document.createElement('canvas');
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
        canvas.style.cssText = 'display:block;max-width:180px;max-height:230px;margin:6px;border:1px solid var(--line);object-fit:contain';
        canvas.setAttribute('aria-label', `PDF page ${number} preview`);
        getElement('pdfConverterPreview').appendChild(canvas);
      }
    }
    return { pdf, pages };
  }

  function pdfModelToTable(model) {
    const rows = [];
    model.pages.forEach(page => page.lines.forEach(line => {
      if (line.cells.length > 1) rows.push([String(page.number), ...line.cells]);
      else rows.push([String(page.number), line.text]);
    }));
    if (!rows.length) throw new Error('No selectable text was found. This may be a scanned PDF; run OCR first.');
    const maxColumns = rows.reduce((max, row) => Math.max(max, row.length), 2);
    const headers = ['Page', ...Array.from({ length: maxColumns - 1 }, (_, index) => `Column ${index + 1}`)];
    const normalizedRows = rows.map(row => Array.from({ length: maxColumns }, (_, index) => row[index] || ''));
    return { headers, rows: normalizedRows };
  }

  async function previewPdf(toolKind, file) {
    setStatus('pdfConverterFileStatus', 'Reading PDF pages locally…');
    clearPreview();
    if (toolKind === 'pdf-to-pdfa') {
      const pdf = await loadPdfDocument(file);
      if (pdf.numPages > 100) throw new Error('This file has more than 100 pages. Split it into smaller files to keep PDF/A conversion reliable.');
      state.model = {
        pdf,
        pages: Array.from({ length: pdf.numPages }, (_, index) => ({ number: index + 1 }))
      };
      const canvas = document.createElement('canvas');
      canvas.className = 'pdf-word-preview-thumbnail';
      await renderPdfCanvas(pdf, 1, canvas, 250);
      const message = addText(getElement('pdfConverterPreview'), 'p', `${formatPageCount(pdf.numPages)} · visual page preview. Output rasterizes each page; validate the result with veraPDF before relying on archival compliance.`, 'tool-note');
      message.prepend(canvas);
      setStatus('pdfConverterFileStatus', `${file.name} · ${formatPageCount(pdf.numPages)} ready.`);
      return;
    }
    const model = await extractPdfModel(file, toolKind === 'pdf-to-pptx', toolKind === 'pdf-to-word');
    state.model = model;
    if (toolKind === 'pdf-to-excel') {
      const table = pdfModelToTable(model);
      state.model.table = table;
      renderTablePreview(getElement('pdfConverterPreview'), table.headers, table.rows, `${model.pages.length} pages · ${table.rows.length} extracted text rows`);
    } else if (toolKind === 'pdf-to-word') {
      await renderPdfWordCard(file, model);
    } else {
      addText(getElement('pdfConverterPreview'), 'strong', `${model.pages.length} PDF pages · first 4 page previews shown`);
    }
    setStatus('pdfConverterFileStatus', `${file.name} · ${formatPageCount(model.pages.length)} ready.`);
  }

  async function pdfToExcel() {
    const table = state.model?.table;
    if (!table) throw new Error('Choose a PDF with selectable text before exporting.');
    const XLSX = await loadLibrary('xlsx');
    const aoa = [table.headers, ...table.rows];
    const worksheet = XLSX.utils.aoa_to_sheet(aoa);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Extracted text');
    const csv = XLSX.utils.sheet_to_csv(worksheet);
    state.model.exportBlobs = {
      xlsx: new Blob([XLSX.write(workbook, { bookType: 'xlsx', type: 'array' })], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
      csv: new Blob([csv], { type: 'text/csv;charset=utf-8' })
    };
    getElement('pdfConverterFormatActions').hidden = false;
    getElement('pdfConverterDownloadXlsx').onclick = () => downloadBlob(state.model.exportBlobs.xlsx, `${safeBaseName(state.file.name)}.xlsx`);
    getElement('pdfConverterDownloadCsv').onclick = () => downloadBlob(state.model.exportBlobs.csv, `${safeBaseName(state.file.name)}.csv`);
    const selected = getElement('pdfConverterOutputFormat').value;
    downloadBlob(state.model.exportBlobs[selected], `${safeBaseName(state.file.name)}.${selected}`);
    setStatus('pdfConverterStatus', `Extracted ${table.rows.length} text rows. Download either XLSX or CSV; check the column alignment.`);
  }

  async function pdfToPptx() {
    if (!state.model?.pages?.length) throw new Error('Choose a PDF before creating a presentation.');
    if (state.model.pages.length > 100) throw new Error('This file has more than 100 pages. Split it into smaller PDFs to keep memory use manageable.');
    const PptxGenJS = await loadLibrary('pptxgen');
    if (typeof PptxGenJS !== 'function') throw new Error('The PowerPoint library loaded, but its constructor is unavailable.');
    const model = state.model;
    const first = model.pages[0].viewport;
    const slideWidth = Math.max(1, first.width / 72);
    const slideHeight = Math.max(1, first.height / 72);
    const pptx = new PptxGenJS();
    pptx.defineLayout({ name: 'PDF_PAGE', width: slideWidth, height: slideHeight });
    pptx.layout = 'PDF_PAGE';
    pptx.author = 'StudioBox';
    pptx.subject = 'Pages converted from a local PDF';
    pptx.title = safeBaseName(state.file.name);
    for (const pageInfo of model.pages) {
      const page = await model.pdf.getPage(pageInfo.number);
      const scale = Math.min(2, 2400 / Math.max(pageInfo.viewport.width, pageInfo.viewport.height));
      const viewport = page.getViewport({ scale });
      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
      const slide = pptx.addSlide();
      const imageWidth = canvas.width / 72 / scale;
      const imageHeight = canvas.height / 72 / scale;
      const fit = Math.min(slideWidth / imageWidth, slideHeight / imageHeight);
      const width = imageWidth * fit;
      const height = imageHeight * fit;
      slide.addImage({
        data: canvas.toDataURL('image/png'),
        x: (slideWidth - width) / 2,
        y: (slideHeight - height) / 2,
        w: width,
        h: height
      });
      canvas.width = 0;
      canvas.height = 0;
    }
    await pptx.writeFile({ fileName: `${safeBaseName(state.file.name)}.pptx` });
    setStatus('pdfConverterStatus', `Created an editable ${model.pages.length}-slide PowerPoint. Each slide is a high-resolution page image.`);
  }

  function sanitizeMammothHtml(html) {
    const source = new DOMParser().parseFromString(html, 'text/html');
    const allowed = new Set(['P', 'H1', 'H2', 'H3', 'H4', 'UL', 'OL', 'LI', 'TABLE', 'THEAD', 'TBODY', 'TR', 'TD', 'TH', 'STRONG', 'EM', 'B', 'I', 'U', 'BR', 'BLOCKQUOTE', 'IMG']);
    const clean = document.createElement('div');
    const copyNode = (node, parent) => {
      if (node.nodeType === Node.TEXT_NODE) {
        parent.appendChild(document.createTextNode(node.textContent || ''));
        return;
      }
      if (node.nodeType !== Node.ELEMENT_NODE) return;
      const sourceElement = node;
      if (!allowed.has(sourceElement.tagName)) {
        Array.from(sourceElement.childNodes).forEach(child => copyNode(child, parent));
        return;
      }
      if (sourceElement.tagName === 'IMG') {
        const src = sourceElement.getAttribute('src') || '';
        if (src.startsWith('data:image/')) {
          const image = document.createElement('img');
          image.src = src;
          image.alt = sourceElement.getAttribute('alt') || '';
          image.style.maxWidth = '100%';
          parent.appendChild(image);
        }
        return;
      }
      const element = document.createElement(sourceElement.tagName.toLowerCase());
      const alignment = sourceElement.getAttribute('align')
        || sourceElement.style?.textAlign
        || '';
      if (['left', 'center', 'right', 'justify'].includes(alignment)) {
        element.style.textAlign = alignment;
      }
      if (['TD', 'TH'].includes(sourceElement.tagName)) {
        ['colspan', 'rowspan'].forEach(attribute => {
          if (sourceElement.hasAttribute(attribute)) element.setAttribute(attribute, sourceElement.getAttribute(attribute));
        });
      }
      Array.from(sourceElement.childNodes).forEach(child => copyNode(child, element));
      parent.appendChild(element);
    };
    Array.from(source.body.childNodes).forEach(node => copyNode(node, clean));
    return clean;
  }

  async function wordToPdf() {
    if (!state.file) throw new Error('Choose a Word document first.');
    const mammoth = await loadLibrary('mammoth');
    const html2pdf = await loadLibrary('html2pdf');
    const converted = await mammoth.convertToHtml({ arrayBuffer: await state.file.arrayBuffer() });
    if (!converted.value.trim()) throw new Error('No readable text or supported structure was found in the Word document.');
    const content = sanitizeMammothHtml(converted.value);
    const container = document.createElement('article');
    container.className = 'pdf-word-export';
    container.style.cssText = 'position:fixed;left:0;top:0;z-index:-1;width:794px;min-height:1123px;padding:36px;background:#fff;color:#1f2937;font:14px/1.55 Arial,sans-serif;box-sizing:border-box;visibility:visible;pointer-events:none';
    const documentStyles = document.createElement('style');
    documentStyles.textContent = '.pdf-word-export * { box-sizing: border-box; } h1,h2,h3,h4 { margin: 18px 0 8px; line-height: 1.2; page-break-after: avoid; break-after: avoid; } p { margin: 0 0 10px; page-break-inside: avoid; break-inside: avoid; overflow-wrap: anywhere; } ul,ol { padding-left: 28px; margin: 0 0 12px; } li { margin: 0 0 4px; page-break-inside: avoid; break-inside: avoid; } table { width: 100%; table-layout: fixed; border-collapse: collapse; margin: 10px 0; page-break-inside: auto; break-inside: auto; } tr { page-break-inside: avoid; break-inside: avoid; } td,th { border: 1px solid #cbd5e1; padding: 6px 8px; vertical-align: top; overflow-wrap: anywhere; } img { max-width: 100%; height: auto; page-break-inside: avoid; break-inside: avoid; } blockquote { margin: 12px 0; padding: 2px 0 2px 14px; border-left: 3px solid #cbd5e1; color: #475569; }';
    container.appendChild(documentStyles);
    container.appendChild(content);
    document.body.appendChild(container);
    const preview = getElement('pdfConverterPreview');
    clearPreview();
    const previewCopy = content.cloneNode(true);
    previewCopy.style.cssText = 'font:13px/1.5 Arial,sans-serif;color:var(--ink)';
    preview.appendChild(previewCopy);
    try {
      const pdfBlob = await html2pdf().set({
        margin: 0,
        filename: `${safeBaseName(state.file.name)}.pdf`,
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: {
          scale: global.StudioBoxSettings?.exportScale?.() || 2,
          useCORS: false,
          backgroundColor: '#ffffff',
          windowWidth: 794,
          scrollX: 0,
          scrollY: 0
        },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
        pagebreak: { mode: ['css', 'legacy'], avoid: ['p', 'img', 'tr', 'h1', 'h2', 'h3'] }
      }).from(container).outputPdf('blob');
      downloadBlob(pdfBlob, `${safeBaseName(state.file.name)}.pdf`);
      setStatus('pdfConverterStatus', converted.messages.length
        ? `Created a structured PDF. Some Word features were simplified: ${converted.messages.length} conversion note(s).`
        : 'Created a PDF with Word headings, emphasis, lists, and tables where supported.');
    } finally {
      container.remove();
    }
  }

  function median(values) {
    const sorted = [...values].sort((a, b) => a - b);
    return sorted.length ? sorted[Math.floor(sorted.length / 2)] : 10;
  }

  async function renderPdfPagePng(pdf, pageInfo) {
    const page = await pdf.getPage(pageInfo.number);
    const scale = 300 / 72;
    const viewport = page.getViewport({ scale });
    const width = Math.ceil(viewport.width);
    const height = Math.ceil(viewport.height);
    if (width > 32767 || height > 32767 || width * height > 80000000) {
      throw new Error(`PDF page ${pageInfo.number} is too large to render safely at 300 DPI.`);
    }
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) throw new Error('Could not create a canvas for the 300 DPI page image.');
    await page.render({ canvasContext: context, viewport, background: '#ffffff' }).promise;
    const imageBlob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    canvas.width = 0;
    canvas.height = 0;
    if (!imageBlob) throw new Error(`Could not encode PDF page ${pageInfo.number} at 300 DPI.`);
    return {
      data: new Uint8Array(await imageBlob.arrayBuffer()),
      width: Math.round(pageInfo.viewport.width * 96 / 72),
      height: Math.round(pageInfo.viewport.height * 96 / 72)
    };
  }

  async function buildExactVisualWordDocument(docx, model) {
    if (model.pages.length > 50) {
      throw new Error('Exact Visual Layout supports up to 50 pages per export at 300 DPI. Split this PDF into smaller files.');
    }
    const sections = [];
    for (const [index, page] of model.pages.entries()) {
      const pageWidth = Math.round(page.viewport.width * 20);
      const pageHeight = Math.round(page.viewport.height * 20);
      if (pageWidth > 31680 || pageHeight > 31680) {
        throw new Error(`PDF page ${page.number} exceeds Word's maximum page size.`);
      }
      const image = await renderPdfPagePng(model.pdf, page);
      sections.push({
        properties: {
          ...(index ? { type: docx.SectionType?.NEXT_PAGE || 'nextPage' } : {}),
          page: {
            size: { width: pageWidth, height: pageHeight },
            margin: { top: 0, right: 0, bottom: 0, left: 0 }
          }
        },
        children: [new docx.Paragraph({
          children: [new docx.ImageRun({
            data: image.data,
            transformation: { width: image.width, height: image.height }
          })],
          spacing: { before: 0, after: 0 }
        })]
      });
    }
    return new docx.Document({
      creator: 'StudioBox',
      title: safeBaseName(state.file.name),
      sections
    });
  }

  async function pdfToWord() {
    if (!state.model?.pages?.length) throw new Error('Choose a PDF first.');
    const docx = await loadLibrary('docx');
    const visualMode = getElement('pdfConverterWordMode')?.value === 'visual';
    if (visualMode) {
      const documentFile = await buildExactVisualWordDocument(docx, state.model);
      const blob = await docx.Packer.toBlob(documentFile);
      state.model.exportBlobs = { docx: blob };
      if (global.StudioBoxSettings?.autoDownloadEnabled?.() !== false) {
        downloadBlob(blob, `${safeBaseName(state.file.name)}.docx`);
      }
      renderPdfWordSuccess(blob);
      setStatus('pdfConverterStatus', `Converted ${formatPageCount(state.model.pages.length)} at 300 DPI. The PDF preview remains available; page images preserve the original visual layout but are not editable.`);
      return;
    }
    if (!state.model.pages.some(page => page.lines.length)) {
      throw new Error('No selectable text was found. Scanned PDFs can be exported using Exact Visual Layout, or run OCR first for editable text.');
    }
    const children = [];
    const allSizes = state.model.pages.flatMap(page => page.lines.map(line => line.fontSize));
    const typicalSize = median(allSizes);
    for (const page of state.model.pages) {
      if (page.number > 1) children.push(new docx.Paragraph({ children: [new docx.PageBreak()] }));
      page.images.forEach(image => {
        children.push(new docx.Paragraph({
          children: [new docx.ImageRun({
            data: image.data,
            transformation: {
              width: Math.max(1, image.width * 96 / 72),
              height: Math.max(1, image.height * 96 / 72)
            },
            floating: {
              horizontalPosition: {
                relative: docx.HorizontalPositionRelativeFrom.PAGE,
                offset: Math.round(image.x * 12700)
              },
              verticalPosition: {
                relative: docx.VerticalPositionRelativeFrom.PAGE,
                offset: Math.round(image.y * 12700)
              },
              wrap: { type: docx.TextWrappingType.NONE },
              behindDocument: true,
              allowOverlap: true,
              layoutInCell: true,
              lockAnchor: true
            }
          })],
          spacing: { before: 0, after: 0 }
        }));
      });
      let previousY = null;
      let tableRows = [];
      const flushTable = () => {
        if (!tableRows.length) return;
        const columnCount = Math.max(...tableRows.map(row => row.cells.length));
        const contentWidth = Math.max(1, Math.round((page.viewport.width - 72) * 20));
        let columnWidths = Array(columnCount).fill(Math.floor(contentWidth / columnCount));
        if (columnCount === 2) {
          const rightStarts = tableRows
            .map(row => row.cellXs[1])
            .filter(value => Number.isFinite(value));
          if (rightStarts.length) {
            const rightColumnStart = median(rightStarts);
            const leftColumnStart = median(tableRows.map(row => row.cellXs[0]).filter(Number.isFinite));
            const firstColumnWidth = Math.round((rightColumnStart - leftColumnStart) * 20);
            const minWidth = Math.round(contentWidth * .28);
            const maxWidth = Math.round(contentWidth * .72);
            columnWidths = [
              Math.max(minWidth, Math.min(maxWidth, firstColumnWidth)),
              0
            ];
            columnWidths[1] = contentWidth - columnWidths[0];
          }
        }
        children.push(new docx.Table({
          rows: tableRows.map(row => new docx.TableRow({
            children: Array.from({ length: columnCount }, (_, columnIndex) => {
              const runs = row.cells[columnIndex] || [];
              const normalizedRuns = runs.length ? runs : [{
                text: '',
                fontSize: typicalSize,
                bold: false,
                italic: false,
                color: '000000'
              }];
              return new docx.TableCell({
                width: { size: columnWidths[columnIndex], type: docx.WidthType.DXA },
                children: [new docx.Paragraph({
                  children: normalizedRuns.map(run => new docx.TextRun({
                    text: run.text,
                    size: Math.max(16, Math.min(48, Math.round(run.fontSize * 2))),
                    bold: run.bold,
                    italics: run.italic,
                    color: run.color
                  }))
                })]
              });
            })
          })),
          width: { size: 100, type: docx.WidthType.PERCENTAGE },
          columnWidths,
          borders: {
            top: { style: 'single', size: 1, color: 'CBD5E1' },
            bottom: { style: 'single', size: 1, color: 'CBD5E1' },
            left: { style: 'single', size: 1, color: 'CBD5E1' },
            right: { style: 'single', size: 1, color: 'CBD5E1' },
            insideHorizontal: { style: 'single', size: 1, color: 'CBD5E1' },
            insideVertical: { style: 'single', size: 1, color: 'CBD5E1' }
          }
        }));
        tableRows = [];
      };
      for (const line of page.lines) {
        if (line.cells.length > 1) {
          tableRows.push({ cells: line.cellRuns, cellXs: line.cellXs });
          previousY = line.y;
          continue;
        }
        flushTable();
        const isHeading = line.fontSize >= typicalSize * 1.45 && line.text.length < 180;
        const spacingAfter = previousY === null
          ? 0
          : Math.min(1200, Math.max(0, Math.round((previousY - line.y - line.height) * 20)));
        children.push(new docx.Paragraph({
          children: line.runs.map(run => new docx.TextRun({
            text: run.text,
            size: Math.max(16, Math.min(48, Math.round(run.fontSize * 2))),
            bold: isHeading || run.bold,
            italics: run.italic,
            color: run.color
          })),
          ...(isHeading ? { heading: docx.HeadingLevel.HEADING_2 } : {}),
          indent: { left: Math.max(0, Math.round((line.x - 36) * 20)) },
          spacing: { after: spacingAfter }
        }));
        previousY = line.y;
      }
      flushTable();
    }
    if (!children.length) throw new Error('No selectable text was found. Scanned PDFs need OCR before Word conversion.');
    const firstPage = state.model.pages[0].viewport;
    const documentFile = new docx.Document({
      sections: [{
        properties: {
          page: {
            size: {
              width: Math.round(firstPage.width * 20),
              height: Math.round(firstPage.height * 20)
            },
            margin: { top: 720, right: 720, bottom: 720, left: 720 }
          }
        },
        children
      }]
    });
    const blob = await docx.Packer.toBlob(documentFile);
    state.model.exportBlobs = { docx: blob };
    if (global.StudioBoxSettings?.autoDownloadEnabled?.() !== false) {
      downloadBlob(blob, `${safeBaseName(state.file.name)}.docx`);
    }
    renderPdfWordSuccess(blob);
    const unsupportedImages = state.model.pages.reduce((total, page) => total + page.unsupportedImages, 0);
    const assetWarning = unsupportedImages
      ? ` ${unsupportedImages} image element(s) could not be rebuilt; use Exact Visual Layout to preserve every page element.`
      : '';
    setStatus('pdfConverterStatus', `Converted ${formatPageCount(state.model.pages.length)} into an editable text-and-table layout with extracted logos/images and text colors. Use Exact Visual Layout when logos, watermarks, or page styling must remain pixel-identical.${assetWarning}`);
  }

  function createSrgbProfile() {
    const encoder = new TextEncoder();
    const writeAscii = (bytes, offset, value) => {
      bytes.set(encoder.encode(value), offset);
    };
    const writeU16 = (view, offset, value) => view.setUint16(offset, value, false);
    const writeU32 = (view, offset, value) => view.setUint32(offset, value, false);
    const writeFixed = (view, offset, value) => view.setInt32(offset, Math.round(value * 65536), false);
    const wrapTag = (signature, payload) => {
      const bytes = new Uint8Array(8 + payload.length);
      writeAscii(bytes, 0, signature);
      bytes.set(payload, 8);
      return bytes;
    };
    const xyzTag = (x, y, z) => {
      const payload = new Uint8Array(12);
      const view = new DataView(payload.buffer);
      writeFixed(view, 0, x);
      writeFixed(view, 4, y);
      writeFixed(view, 8, z);
      return wrapTag('XYZ ', payload);
    };
    const textTag = text => wrapTag('text', encoder.encode(`${text}\0`));
    const descriptionTag = text => {
      const ascii = encoder.encode(`${text}\0`);
      const payload = new Uint8Array(4 + 4 + ascii.length + 4 + 4 + 2 + 1 + 67);
      const view = new DataView(payload.buffer);
      writeU32(view, 4, ascii.length);
      payload.set(ascii, 8);
      return wrapTag('desc', payload);
    };
    const curveTag = () => {
      const payload = new Uint8Array(2 + 2 + 7 * 4);
      const view = new DataView(payload.buffer);
      writeU16(view, 0, 4);
      [2.4, 1 / 1.055, 0.055 / 1.055, 1 / 12.92, 0.04045, 0, 0]
        .forEach((value, index) => writeFixed(view, 4 + index * 4, value));
      return wrapTag('para', payload);
    };
    const tags = [
      ['desc', descriptionTag('StudioBox sRGB IEC61966-2.1')],
      ['cprt', textTag('StudioBox sRGB output profile')],
      ['wtpt', xyzTag(0.9642, 1, 0.8249)],
      ['rXYZ', xyzTag(0.4360747, 0.2225045, 0.0139322)],
      ['gXYZ', xyzTag(0.3850649, 0.7168786, 0.0971045)],
      ['bXYZ', xyzTag(0.1430804, 0.0606169, 0.7141733)],
      ['rTRC', curveTag()],
      ['gTRC', curveTag()],
      ['bTRC', curveTag()]
    ];
    const tableEnd = 132 + tags.length * 12;
    const totalLength = tags.reduce((length, [, tag]) => length + Math.ceil(tag.length / 4) * 4, tableEnd);
    const profile = new Uint8Array(totalLength);
    const view = new DataView(profile.buffer);
    writeU32(view, 0, totalLength);
    writeAscii(profile, 4, 'STBX');
    writeU32(view, 8, 0x02100000);
    writeAscii(profile, 12, 'mntr');
    writeAscii(profile, 16, 'RGB ');
    writeAscii(profile, 20, 'XYZ ');
    const now = new Date();
    [now.getUTCFullYear(), now.getUTCMonth() + 1, now.getUTCDate(), now.getUTCHours(), now.getUTCMinutes(), now.getUTCSeconds()]
      .forEach((value, index) => writeU16(view, 24 + index * 2, value));
    writeAscii(profile, 36, 'acsp');
    writeAscii(profile, 40, 'APPL');
    writeAscii(profile, 48, 'STBX');
    writeAscii(profile, 52, 'STBX');
    writeAscii(profile, 56, 'SRGB');
    writeU16(view, 68, 0);
    writeFixed(view, 72, 0.9642);
    writeFixed(view, 76, 1);
    writeFixed(view, 80, 0.8249);
    writeAscii(profile, 80, 'STBX');
    writeU32(view, 128, tags.length);
    let offset = tableEnd;
    tags.forEach(([signature, tag], index) => {
      offset = Math.ceil(offset / 4) * 4;
      const entry = 132 + index * 12;
      writeAscii(profile, entry, signature);
      writeU32(view, entry + 4, offset);
      writeU32(view, entry + 8, tag.length);
      profile.set(tag, offset);
      offset += Math.ceil(tag.length / 4) * 4;
    });
    return profile;
  }

  function xmlEscape(value) {
    return value.replace(/[<>&"']/g, character => ({
      '<': '&lt;',
      '>': '&gt;',
      '&': '&amp;',
      '"': '&quot;',
      "'": '&apos;'
    })[character]);
  }

  function addPdfAMetadata(PDFLib, document, title) {
    const created = new Date().toISOString();
    const escapedTitle = xmlEscape(title);
    const metadata = `<?xpacket begin="\uFEFF" id="W5M0MpCehiHzreSzNTczkc9d"?><x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description rdf:about="" xmlns:pdfaid="http://www.aiim.org/pdfa/ns/id/" pdfaid:part="2" pdfaid:conformance="B" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:xmp="http://ns.adobe.com/xap/1.0/"><dc:title><rdf:Alt><rdf:li xml:lang="x-default">${escapedTitle}</rdf:li></rdf:Alt></dc:title><dc:creator><rdf:Seq><rdf:li>StudioBox</rdf:li></rdf:Seq></dc:creator><xmp:CreatorTool>StudioBox PDF/A converter</xmp:CreatorTool><xmp:CreateDate>${created}</xmp:CreateDate><xmp:ModifyDate>${created}</xmp:ModifyDate></rdf:Description></rdf:RDF></x:xmpmeta><?xpacket end="w"?>`;
    const { PDFName, PDFNumber, PDFString } = PDFLib;
    const context = document.context;
    const profileStream = context.stream(createSrgbProfile());
    profileStream.dict.set(PDFName.of('N'), PDFNumber.of(3));
    const profileRef = context.register(profileStream);
    const outputIntent = context.obj({
      Type: PDFName.of('OutputIntent'),
      S: PDFName.of('GTS_PDFA2'),
      OutputConditionIdentifier: PDFString.of('sRGB IEC61966-2.1'),
      Info: PDFString.of('StudioBox sRGB output profile'),
      DestOutputProfile: profileRef
    });
    document.catalog.set(PDFName.of('OutputIntents'), context.obj([context.register(outputIntent)]));
    const metadataStream = context.stream(new TextEncoder().encode(metadata), {
      Type: PDFName.of('Metadata'),
      Subtype: PDFName.of('XML')
    });
    document.catalog.set(PDFName.of('Metadata'), context.register(metadataStream));
  }

  async function pdfToPdfA() {
    const source = state.model?.pdf;
    if (!source) throw new Error('Choose a PDF before creating a PDF/A copy.');
    const [PDFLib, pdfjsLib] = await Promise.all([loadLibrary('pdflib'), loadLibrary('pdfjs')]);
    const output = await PDFLib.PDFDocument.create();
    const title = `${safeBaseName(state.file.name)} - best-effort PDF/A-2b archive copy`;
    output.setTitle(title);
    output.setAuthor('StudioBox');
    output.setCreator('StudioBox PDF/A converter');
    output.setProducer('StudioBox PDF/A converter');
    output.setSubject('Best-effort rasterized PDF/A-2b archive copy; validate independently');
    output.setCreationDate(new Date());
    output.setModificationDate(new Date());
    addPdfAMetadata(PDFLib, output, title);

    for (let pageNumber = 1; pageNumber <= source.numPages; pageNumber += 1) {
      setStatus('pdfConverterStatus', `Creating PDF/A archive page ${pageNumber} of ${source.numPages}…`);
      const page = await source.getPage(pageNumber);
      const baseViewport = page.getViewport({ scale: 1 });
      const scale = Math.min(2, 3000 / Math.max(baseViewport.width, baseViewport.height));
      const viewport = page.getViewport({ scale });
      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      const context = canvas.getContext('2d', { alpha: false });
      if (!context) throw new Error('This browser could not create the PDF/A rendering canvas.');
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({
        canvasContext: context,
        viewport,
        annotationMode: pdfjsLib.AnnotationMode?.ENABLE
      }).promise;
      const imageBlob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.95));
      canvas.width = 0;
      canvas.height = 0;
      if (!imageBlob) throw new Error(`Could not encode PDF/A archive page ${pageNumber}.`);
      const image = await output.embedJpg(new Uint8Array(await imageBlob.arrayBuffer()));
      const outputPage = output.addPage([baseViewport.width, baseViewport.height]);
      outputPage.drawImage(image, {
        x: 0,
        y: 0,
        width: baseViewport.width,
        height: baseViewport.height
      });
    }

    const bytes = await output.save({ useObjectStreams: false });
    const blob = new Blob([bytes], { type: 'application/pdf' });
    downloadBlob(blob, `${safeBaseName(state.file.name)}-PDF-A-2b-best-effort.pdf`);
    setStatus('pdfConverterStatus', 'Created a best-effort rasterized archive PDF with PDF/A-2b metadata. Page text is now image-based; the output is not certified, so validate it with veraPDF before relying on archival compliance.');
  }

  async function convert() {
    if (!state.file || state.running) return;
    state.running = true;
    const button = getElement('pdfConverterRunButton');
    button.disabled = true;
    button.textContent = 'Converting…';
    clearOutput();
    setStatus('pdfConverterStatus', 'Preparing local conversion…');
    try {
      const kind = toolConfig[state.toolId]?.kind;
      if (kind === 'excel-to-pdf') await excelToPdf();
      else if (kind === 'pdf-to-excel') await pdfToExcel();
      else if (kind === 'pptx-to-pdf') await pptxToPdf();
      else if (kind === 'pdf-to-pptx') await pdfToPptx();
      else if (kind === 'word-to-pdf') await wordToPdf();
      else if (kind === 'pdf-to-word') await pdfToWord();
      else if (kind === 'pdf-to-pdfa') await pdfToPdfA();
      else throw new Error('This converter route is not configured.');
    } catch (error) {
      setStatus('pdfConverterStatus', error.message || 'Conversion failed. Please try another file.', true);
    } finally {
      state.running = false;
      button.disabled = !state.file;
      button.textContent = state.toolId === 'pdf-to-pdfa' ? 'Create PDF/A' : 'Convert & Download';
    }
  }

  async function loadPreview(file) {
    const kind = toolConfig[state.toolId]?.kind;
    try {
      state.model = null;
      clearOutput();
      clearPreview();
      getElement('pdfConverterDropzone').hidden = false;
      setStatus('pdfConverterFileStatus', 'Preparing file preview…');
      if (kind === 'excel-to-pdf') await previewExcel(file);
      else if (kind === 'pptx-to-pdf') await previewPptx(file);
      else if (['pdf-to-excel', 'pdf-to-word', 'pdf-to-pptx', 'pdf-to-pdfa'].includes(kind)) await previewPdf(kind, file);
      else if (kind === 'word-to-pdf') {
        const mammoth = await loadLibrary('mammoth');
        const converted = await mammoth.convertToHtml({ arrayBuffer: await file.arrayBuffer() });
        if (!converted.value.trim()) throw new Error('No readable content was found in this Word file.');
        getElement('pdfConverterPreview').appendChild(sanitizeMammothHtml(converted.value));
        setStatus('pdfConverterFileStatus', `${file.name} · Word structure ready for PDF conversion.`);
      }
      getElement('pdfConverterRunButton').disabled = false;
      if (kind === 'pdf-to-word' || kind === 'pdf-to-pdfa') {
        getElement('pdfConverterRunButton').textContent = kind === 'pdf-to-word' ? 'Convert & Download' : 'Create PDF/A';
      }
    } catch (error) {
      state.model = null;
      getElement('pdfConverterDropzone').hidden = false;
      getElement('pdfConverterRunButton').disabled = true;
      setStatus('pdfConverterFileStatus', error.message || 'Could not preview this file.', true);
    }
  }

  function acceptFile(file) {
    if (!file) return;
    const config = toolConfig[state.toolId];
    const allowedExtensions = config.accept.split(',').filter(value => value.startsWith('.')).map(value => value.toLowerCase());
    if (!allowedExtensions.some(extension => file.name.toLowerCase().endsWith(extension))) {
      getElement('pdfConverterFile').value = '';
      state.file = null;
      state.model = null;
      getElement('pdfConverterRunButton').disabled = true;
      getElement('pdfConverterDropzone').hidden = false;
      setStatus('pdfConverterFileStatus', `Choose a supported file: ${allowedExtensions.join(', ')}.`, true);
      clearPreview();
      return;
    }
    if (file.size > 100 * 1024 * 1024) {
      getElement('pdfConverterFile').value = '';
      state.file = null;
      getElement('pdfConverterRunButton').disabled = true;
      getElement('pdfConverterDropzone').hidden = false;
      setStatus('pdfConverterFileStatus', 'This file is larger than 100 MB. Use a smaller file to avoid browser memory issues.', true);
      clearPreview();
      return;
    }
    state.file = file;
    state.model = null;
    getElement('pdfConverterRunButton').disabled = true;
    loadPreview(file);
  }

  function open(toolId, reverseToolId, initialFile) {
    const config = toolConfig[toolId];
    if (!config) {
      setStatus('pdfConverterStatus', 'This converter is not configured.', true);
      return;
    }
    state.toolId = toolId;
    state.file = null;
    state.model = null;
    state.running = false;
    const input = getElement('pdfConverterFile');
    input.value = '';
    getElement('pdfConverterDropzone').hidden = false;
    getElement('pdfConverterRunButton').textContent = config.kind === 'pdf-to-pdfa' ? 'Create PDF/A' : 'Convert & Download';
    input.accept = config.accept;
    input.onchange = () => acceptFile(input.files?.[0]);
    getElement('pdfConverterDropTitle').textContent = `Choose a ${config.kind.includes('pdf') || config.kind === 'pptx-to-pdf' ? 'file' : 'document'} to convert`;
    getElement('pdfConverterDropHint').textContent = config.hint;
    getElement('pdfConverterOrientationField').hidden = !['excel-to-pdf', 'word-to-pdf'].includes(config.kind);
    getElement('pdfConverterPageSizeField').hidden = !['excel-to-pdf', 'word-to-pdf'].includes(config.kind);
    getElement('pdfConverterOutputFormatField').hidden = config.kind !== 'pdf-to-excel';
    getElement('pdfConverterWordModeField').hidden = config.kind !== 'pdf-to-word';
    const wordMode = getElement('pdfConverterWordMode');
    const wordModeNote = getElement('pdfConverterWordModeNote');
    if (wordMode) wordMode.value = 'editable';
    if (wordMode && wordModeNote) {
      wordMode.onchange = () => {
        wordModeNote.textContent = wordMode.value === 'visual'
          ? 'Renders up to 50 pages at 300 DPI into matching-size Word pages. This preserves logos, watermarks, colors, and layout; page content is not editable.'
          : 'Rebuilds selectable text and tables, embeds supported raster images, and retains text colors. Use Exact Visual Layout for complex graphics.';
      };
      wordMode.onchange();
    }
    getElement('pdfConverterSettingsNote').textContent = config.kind === 'pdf-to-pptx'
      ? 'Each PDF page is rasterized into a full-slide image for reliable visual fidelity.'
      : config.kind === 'pdf-to-word'
        ? 'Editable mode rebuilds text and tables; Exact Visual Layout also works with scanned PDFs and complex page styling.'
        : config.kind === 'pdf-to-excel'
          ? 'Ready to convert with layout & table preservation. Scanned PDFs need OCR first.'
        : 'Conversion happens locally. Inspect the exported file before relying on it.';
    getElement('pdfConverterRunButton').disabled = true;
    getElement('pdfConverterRunButton').onclick = convert;
    clearPreview();
    clearOutput();
    setStatus('pdfConverterFileStatus', '');
    setStatus('pdfConverterStatus', config.kind === 'pdf-to-word'
      ? 'Ready to convert with layout & table preservation.'
      : '');

    const swapButton = getElement('pdfConverterSwapButton');
    swapButton.hidden = !reverseToolId;
    swapButton.onclick = () => {
      if (reverseToolId && typeof global.openPDFConverterTool === 'function') global.openPDFConverterTool(reverseToolId);
    };

    const dropzone = getElement('pdfConverterDropzone');
    if (!dropzone.dataset.dropBound) {
      ['dragenter', 'dragover'].forEach(eventName => dropzone.addEventListener(eventName, event => {
        event.preventDefault();
        dropzone.classList.add('is-dragging');
      }));
      ['dragleave', 'drop'].forEach(eventName => dropzone.addEventListener(eventName, event => {
        event.preventDefault();
        dropzone.classList.remove('is-dragging');
      }));
      dropzone.addEventListener('drop', event => acceptFile(event.dataTransfer?.files?.[0]));
      dropzone.dataset.dropBound = 'true';
    }
    if (initialFile) acceptFile(initialFile);
  }

  global.StudioBoxPDFConverters = { open };
})(window);
