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
      hint: 'PDF · extract text, rebuild side-by-side columns, and preserve readable formatting.'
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
    }
  };

  const libraryPromises = new Map();
  const state = {
    toolId: '',
    file: null,
    model: null,
    running: false
  };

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
    getElement('pdfConverterOutput').replaceChildren();
    getElement('pdfConverterOutput').hidden = true;
    getElement('pdfConverterFormatActions').hidden = true;
  }

  function clearPreview() {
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

  function textItemsToRows(items, styles = {}) {
    const sorted = items.filter(item => typeof item.str === 'string' && item.str.trim()).map(item => {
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
        italic: /italic|oblique/i.test(`${fontName} ${fontFamily}`)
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
          italic: item.italic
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

  async function extractPdfModel(file, renderPreview) {
    const pdfjsLib = await loadLibrary('pdfjs');
    if (pdfjsLib.GlobalWorkerOptions) {
      pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
    }
    const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
    if (pdf.numPages > 250) throw new Error('This file has more than 250 pages. Split it into smaller files for reliable in-browser processing.');
    const pages = [];
    for (let number = 1; number <= pdf.numPages; number += 1) {
      const page = await pdf.getPage(number);
      const content = await page.getTextContent();
      const lines = textItemsToRows(content.items, content.styles);
      pages.push({ number, lines, viewport: page.getViewport({ scale: 1 }) });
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
    const model = await extractPdfModel(file, toolKind === 'pdf-to-pptx');
    state.model = model;
    if (toolKind === 'pdf-to-excel') {
      const table = pdfModelToTable(model);
      state.model.table = table;
      renderTablePreview(getElement('pdfConverterPreview'), table.headers, table.rows, `${model.pages.length} pages · ${table.rows.length} extracted text rows`);
    } else if (toolKind === 'pdf-to-word') {
      addText(getElement('pdfConverterPreview'), 'strong', `${model.pages.length} pages · extracted text preview`);
      model.pages.slice(0, 4).forEach(page => {
        addText(getElement('pdfConverterPreview'), 'p', `Page ${page.number}`, 'tool-note');
        page.lines.slice(0, 8).forEach(line => addText(getElement('pdfConverterPreview'), 'p', line.text));
      });
    } else {
      addText(getElement('pdfConverterPreview'), 'strong', `${model.pages.length} PDF pages · first 4 page previews shown`);
    }
    setStatus('pdfConverterFileStatus', `${file.name} · ${model.pages.length} pages ready.`);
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

  async function pdfToWord() {
    if (!state.model?.pages?.length) throw new Error('Choose a PDF with readable text first.');
    const docx = await loadLibrary('docx');
    const children = [];
    const allSizes = state.model.pages.flatMap(page => page.lines.map(line => line.fontSize));
    const typicalSize = median(allSizes);
    for (const page of state.model.pages) {
      if (page.number > 1) children.push(new docx.Paragraph({ children: [new docx.PageBreak()] }));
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
                italic: false
              }];
              return new docx.TableCell({
                width: { size: columnWidths[columnIndex], type: docx.WidthType.DXA },
                children: [new docx.Paragraph({
                  children: normalizedRuns.map(run => new docx.TextRun({
                    text: run.text,
                    size: Math.max(16, Math.min(48, Math.round(run.fontSize * 2))),
                    bold: run.bold,
                    italics: run.italic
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
            italics: run.italic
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
    downloadBlob(blob, `${safeBaseName(state.file.name)}.docx`);
    setStatus('pdfConverterStatus', `Created an editable Word document from ${state.model.pages.length} pages with detected columns and tables preserved.`);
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
      else throw new Error('This converter route is not configured.');
    } catch (error) {
      setStatus('pdfConverterStatus', error.message || 'Conversion failed. Please try another file.', true);
    } finally {
      state.running = false;
      button.disabled = !state.file;
      button.textContent = 'Convert & Download';
    }
  }

  async function loadPreview(file) {
    const kind = toolConfig[state.toolId]?.kind;
    try {
      state.model = null;
      clearOutput();
      clearPreview();
      setStatus('pdfConverterFileStatus', 'Preparing file preview…');
      if (kind === 'excel-to-pdf') await previewExcel(file);
      else if (kind === 'pptx-to-pdf') await previewPptx(file);
      else if (['pdf-to-excel', 'pdf-to-word', 'pdf-to-pptx'].includes(kind)) await previewPdf(kind, file);
      else if (kind === 'word-to-pdf') {
        const mammoth = await loadLibrary('mammoth');
        const converted = await mammoth.convertToHtml({ arrayBuffer: await file.arrayBuffer() });
        if (!converted.value.trim()) throw new Error('No readable content was found in this Word file.');
        getElement('pdfConverterPreview').appendChild(sanitizeMammothHtml(converted.value));
        setStatus('pdfConverterFileStatus', `${file.name} · Word structure ready for PDF conversion.`);
      }
      getElement('pdfConverterRunButton').disabled = false;
    } catch (error) {
      state.model = null;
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
      setStatus('pdfConverterFileStatus', `Choose a supported file: ${allowedExtensions.join(', ')}.`, true);
      clearPreview();
      return;
    }
    if (file.size > 100 * 1024 * 1024) {
      getElement('pdfConverterFile').value = '';
      state.file = null;
      getElement('pdfConverterRunButton').disabled = true;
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
    input.accept = config.accept;
    input.onchange = () => acceptFile(input.files?.[0]);
    getElement('pdfConverterDropTitle').textContent = `Choose a ${config.kind.includes('pdf') || config.kind === 'pptx-to-pdf' ? 'file' : 'document'} to convert`;
    getElement('pdfConverterDropHint').textContent = config.hint;
    getElement('pdfConverterOrientationField').hidden = !['excel-to-pdf', 'word-to-pdf'].includes(config.kind);
    getElement('pdfConverterPageSizeField').hidden = !['excel-to-pdf', 'word-to-pdf'].includes(config.kind);
    getElement('pdfConverterOutputFormatField').hidden = config.kind !== 'pdf-to-excel';
    getElement('pdfConverterSettingsNote').textContent = config.kind === 'pdf-to-pptx'
      ? 'Each PDF page is rasterized into a full-slide image for reliable visual fidelity.'
      : config.kind === 'pdf-to-word' || config.kind === 'pdf-to-excel'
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
