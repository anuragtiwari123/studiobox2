(function () {
  const toolFields = {
    'ai-resume-tailor': [
      { key: 'job', label: 'Job description', type: 'textarea', rows: 8, required: true, placeholder: 'Paste the role, requirements, and responsibilities.' },
      { key: 'resume', label: 'Current resume / CV', type: 'textarea', rows: 10, required: true, placeholder: 'Paste your current resume. Do not include information you do not want sent to StudioBox AI.' },
      { key: 'region', label: 'Writing style', type: 'select', options: [['us', 'US English'], ['uk', 'UK English'], ['ca', 'Canadian English'], ['eu', 'European English']] }
    ],
    'ai-meeting-actions': [
      { key: 'transcript', label: 'Meeting transcript', type: 'textarea', rows: 13, required: true, placeholder: 'Paste a Zoom, Teams, or other meeting transcript.' },
      { key: 'format', label: 'Output format', type: 'select', options: [['executive', 'Executive summary + actions'], ['followup', 'Follow-up email'], ['both', 'Summary, decisions, actions + email']] }
    ],
    'ai-outreach-writer': [
      { key: 'prospect', label: 'Prospect and context', type: 'textarea', rows: 5, required: true, placeholder: 'Who are you contacting? Include role, company, and a relevant detail.' },
      { key: 'offer', label: 'Your product / value', type: 'textarea', rows: 4, required: true, placeholder: 'What useful outcome can you offer?' },
      { key: 'channel', label: 'Channel', type: 'select', options: [['email', 'Cold email'], ['linkedin', 'LinkedIn message']] },
      { key: 'tone', label: 'Tone', type: 'select', options: [['direct', 'Direct'], ['friendly', 'Friendly'], ['executive', 'Executive']] },
      { key: 'cta', label: 'Call to action', type: 'text', placeholder: 'e.g. Would a 15-minute call next week be useful?' }
    ],
    'subtitle-editor': [
      { key: 'file', label: 'Subtitle file (.srt, .vtt, .txt)', type: 'file', accept: '.srt,.vtt,.txt,text/plain', required: true },
      { key: 'offset', label: 'Timing shift (milliseconds)', type: 'number', value: '0', min: '-60000', max: '60000', step: '50' },
      { key: 'format', label: 'Export format', type: 'select', options: [['srt', 'SRT'], ['vtt', 'WebVTT']] },
      { key: 'language', label: 'Optional translation language', type: 'text', placeholder: 'Leave blank to keep original text' }
    ],
    'sponsor-rate': [
      { key: 'platform', label: 'Platform', type: 'select', options: [['youtube', 'YouTube integration'], ['tiktok', 'TikTok video'], ['newsletter', 'Newsletter placement']] },
      { key: 'views', label: 'Expected views / impressions', type: 'number', min: '1', value: '25000', required: true },
      { key: 'currency', label: 'Currency', type: 'select', options: [['USD', 'USD $'], ['EUR', 'EUR €'], ['GBP', 'GBP £'], ['CAD', 'CAD CA$'], ['INR', 'INR ₹']] },
      { key: 'engagement', label: 'Engagement multiplier (%)', type: 'number', min: '50', max: '300', value: '100', step: '5' }
    ],
    'social-safe-zone': [
      { key: 'platform', label: 'Preview format', type: 'select', options: [['youtube', 'YouTube channel banner'], ['x', 'X profile header'], ['linkedin', 'LinkedIn cover'], ['tiktok', 'TikTok vertical video']] },
      { key: 'title', label: 'Headline', type: 'text', maxlength: '80', value: 'Your headline here' },
      { key: 'subtitle', label: 'Supporting text', type: 'text', maxlength: '120', value: 'Keep important text within the safe guide.' },
      { key: 'background', label: 'Background image (optional)', type: 'file', accept: 'image/*' },
      { key: 'color', label: 'Background color', type: 'color', value: '#1e293b' }
    ],
    'passport-photo': [
      { key: 'file', label: 'Photo', type: 'file', accept: 'image/*', required: true },
      { key: 'preset', label: 'Photo preset', type: 'select', options: [['us', 'US passport · 2 × 2 in'], ['uk', 'UK / EU visa · 35 × 45 mm'], ['ca', 'Canadian passport · 50 × 70 mm']] },
      { key: 'x', label: 'Horizontal alignment', type: 'range', min: '0', max: '100', value: '50' },
      { key: 'y', label: 'Vertical alignment', type: 'range', min: '0', max: '100', value: '44' },
      { key: 'zoom', label: 'Zoom', type: 'range', min: '100', max: '200', value: '115' }
    ],
    'exif-cleaner': [
      { key: 'file', label: 'Photo to clean', type: 'file', accept: 'image/*', required: true },
      { key: 'format', label: 'Clean output format', type: 'select', options: [['original', 'Keep JPEG / PNG format'], ['jpeg', 'JPEG'], ['png', 'PNG']] }
    ],
    'silence-remover': [
      { key: 'file', label: 'Audio file', type: 'file', accept: 'audio/*', required: true },
      { key: 'threshold', label: 'Silence threshold (dBFS)', type: 'number', min: '-70', max: '-10', value: '-42' },
      { key: 'minPause', label: 'Minimum silence to remove (ms)', type: 'number', min: '150', max: '5000', value: '500' },
      { key: 'padding', label: 'Keep audio around cuts (ms)', type: 'number', min: '0', max: '500', value: '120' }
    ],
    'audio-normalizer': [
      { key: 'file', label: 'Podcast audio file', type: 'file', accept: 'audio/*', required: true },
      { key: 'target', label: 'Approximate RMS target (dBFS)', type: 'number', min: '-24', max: '-8', value: '-14' }
    ],
    'video-gif': [
      { key: 'file', label: 'Short video clip', type: 'file', accept: 'video/*', required: true },
      { key: 'start', label: 'Start time (seconds)', type: 'number', min: '0', value: '0', step: '0.1' },
      { key: 'end', label: 'End time (seconds; up to 8 seconds)', type: 'number', min: '0', value: '4', step: '0.1' },
      { key: 'fps', label: 'Frame rate', type: 'number', min: '5', max: '20', value: '12', step: '1' },
      { key: 'format', label: 'Animated output', type: 'select', options: [['webp', 'Animated WebP'], ['gif', 'GIF']] }
    ],
    'global-invoice': [
      { key: 'seller', label: 'Your business', type: 'text', required: true, value: 'Your business' },
      { key: 'customer', label: 'Client', type: 'text', required: true, value: 'Client name' },
      { key: 'item', label: 'Product / service', type: 'text', required: true, value: 'Consulting services' },
      { key: 'amount', label: 'Line amount before tax', type: 'number', min: '0', step: '0.01', value: '1000', required: true },
      { key: 'tax', label: 'VAT / sales tax (%)', type: 'number', min: '0', max: '100', step: '0.01', value: '0' },
      { key: 'currency', label: 'Invoice currency', type: 'select', options: [['USD', 'USD $'], ['EUR', 'EUR €'], ['GBP', 'GBP £'], ['CAD', 'CAD CA$'], ['INR', 'INR ₹']] },
      { key: 'gateway', label: 'Payment fee estimate', type: 'select', options: [['stripe', 'Stripe card estimate'], ['paypal', 'PayPal estimate'], ['custom', 'Custom fee']] },
      { key: 'feeRate', label: 'Fee rate (%)', type: 'number', min: '0', max: '20', step: '0.01', value: '2.9' },
      { key: 'feeFixed', label: 'Fixed fee', type: 'number', min: '0', step: '0.01', value: '0.30' }
    ],
    'jwt-inspector': [
      { key: 'token', label: 'JWT token', type: 'textarea', rows: 5, required: true, placeholder: 'Paste a token. It is decoded locally and never verified.' }
    ],
    'regex-cron': [
      { key: 'pattern', label: 'Regular expression', type: 'text', value: '\\b(email|phone)\\b', placeholder: 'e.g. \\bword\\b' },
      { key: 'flags', label: 'Flags', type: 'text', value: 'gi', maxlength: '6' },
      { key: 'text', label: 'Test text', type: 'textarea', rows: 6, placeholder: 'Type text to test against the expression.' },
      { key: 'cron', label: 'Five-field cron schedule (optional)', type: 'text', placeholder: 'e.g. 0 9 * * 1-5' }
    ]
  };

  const toolNotes = {
    'ai-resume-tailor': 'The resume and job description are sent to StudioBox AI to generate a draft. Verify every claim; do not add skills or achievements you cannot substantiate.',
    'ai-meeting-actions': 'Transcript text is sent to StudioBox AI. Review names, owners, decisions, and dates before sharing.',
    'ai-outreach-writer': 'Your prompt is sent to StudioBox AI. Personalize the result and follow applicable email and privacy rules.',
    'subtitle-editor': 'Editing and timing shifts run locally. Optional translation sends subtitle text (not the uploaded file) to StudioBox AI.',
    'sponsor-rate': 'Planning estimate only. Real sponsorship pricing depends on audience fit, geography, deliverables, and negotiation.',
    'social-safe-zone': 'Safe guides are approximate layout aids; platform interfaces and banner specifications can change.',
    'passport-photo': 'Dimensions are common presets, not a guarantee of official compliance. Requirements vary; check the current authority guidance and use the alignment guides.',
    'exif-cleaner': 'The image is decoded and re-encoded in this browser. Check the exported copy before sharing.',
    'silence-remover': 'Audio is decoded and edited on this device. Review the WAV for clipped speech or unnatural transitions.',
    'audio-normalizer': 'Browser RMS normalization is an approximation, not standards-compliant EBU R128 LUFS metering. Listen and verify before publishing.',
    'video-gif': 'The clip is rendered locally. Keep clips short; high frame rates and large dimensions can use significant memory.',
    'global-invoice': 'Fee amounts are editable estimates, not live Stripe / PayPal quotes. Confirm current processor rates and invoice rules.',
    'jwt-inspector': 'Decoding does not verify the signature or establish trust. Avoid pasting live production credentials into a shared device.',
    'regex-cron': 'Regular expressions use JavaScript syntax. Cron descriptions cover common five-field schedules, not every scheduler dialect.'
  };

  const definitions = {
    'ai-resume-tailor': { title: 'Resume & Cover Letter Builder', runLabel: 'Build application drafts', local: false },
    'ai-meeting-actions': { title: 'Meeting Notes & Task List', runLabel: 'Create meeting notes', local: false },
    'ai-outreach-writer': { title: 'Cold Email & LinkedIn Message', runLabel: 'Write outreach', local: false },
    'subtitle-editor': { title: 'SRT / VTT Subtitle Editor & Translator', runLabel: 'Clean and convert captions', local: true },
    'sponsor-rate': { title: 'Podcast & Video Sponsor Rate Calculator', runLabel: 'Estimate sponsorship range', local: false },
    'social-safe-zone': { title: 'Social Media Safe-Zone & Banner Previewer', runLabel: 'Update preview', local: true },
    'passport-photo': { title: 'Global Passport & Visa Photo Maker', runLabel: 'Create photo and 4×6 sheet', local: true },
    'exif-cleaner': { title: 'EXIF & GPS Metadata Remover', runLabel: 'Remove metadata', local: true },
    'silence-remover': { title: 'Auto Silence Remover', runLabel: 'Remove long silences', local: true },
    'audio-normalizer': { title: 'Podcast Audio Normalizer · −14 LUFS estimate', runLabel: 'Normalize audio', local: true },
    'video-gif': { title: 'Video to High-FPS GIF / WebP Converter', runLabel: 'Convert clip', local: true },
    'global-invoice': { title: 'Global Invoice & Stripe / PayPal Fee Calculator', runLabel: 'Calculate and preview invoice', local: false },
    'jwt-inspector': { title: 'JWT Token Decoder & Inspector', runLabel: 'Decode locally', local: true },
    'regex-cron': { title: 'Regex Tester & Cron Schedule Explainer', runLabel: 'Test expression and explain schedule', local: true }
  };

  const visualComparisonCleanup = new WeakMap();

  function displayFileSize(bytes) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  function visualSource(source) {
    if (source instanceof Blob) return { url: URL.createObjectURL(source), owned: true };
    if (source instanceof HTMLImageElement) return { url: source.currentSrc || source.src, owned: false };
    return { url: String(source), owned: false };
  }

  function renderVisualComparison(container, beforeSource, afterSource, beforeBytes, afterBytes, labels) {
    visualComparisonCleanup.get(container)?.();
    container.querySelectorAll('.before-after-comparison').forEach(comparison => comparison.remove());
    const before = visualSource(beforeSource);
    const after = visualSource(afterSource);
    const component = document.createElement('section');
    component.className = 'before-after-comparison';
    component.setAttribute('aria-label', 'Interactive before and after image comparison');
    const stage = document.createElement('div');
    stage.className = 'before-after-stage';
    const beforeImage = document.createElement('img');
    beforeImage.src = before.url;
    beforeImage.alt = labels?.before || 'Original image';
    const afterLayer = document.createElement('div');
    afterLayer.className = 'before-after-after';
    const afterImage = document.createElement('img');
    afterImage.src = after.url;
    afterImage.alt = labels?.after || 'Processed image';
    afterLayer.appendChild(afterImage);
    const beforeLabel = document.createElement('span');
    beforeLabel.className = 'before-after-label before';
    beforeLabel.textContent = 'Before';
    const afterLabel = document.createElement('span');
    afterLabel.className = 'before-after-label after';
    afterLabel.textContent = 'After';
    const divider = document.createElement('span');
    divider.className = 'before-after-divider';
    stage.append(beforeImage, afterLayer, beforeLabel, afterLabel, divider);
    const range = document.createElement('input');
    range.className = 'before-after-range';
    range.type = 'range';
    range.min = '0';
    range.max = '100';
    range.value = '50';
    range.setAttribute('aria-label', 'Drag to compare the original and processed images');
    range.addEventListener('input', () => stage.style.setProperty('--compare-position', `${range.value}%`));
    const savings = document.createElement('p');
    savings.className = 'before-after-savings';
    const difference = beforeBytes - afterBytes;
    const percent = beforeBytes > 0 ? Math.round(Math.abs(difference) / beforeBytes * 100) : 0;
    savings.textContent = difference >= 0
      ? `${displayFileSize(beforeBytes)} → ${displayFileSize(afterBytes)} (${percent}% smaller)`
      : `${displayFileSize(beforeBytes)} → ${displayFileSize(afterBytes)} (${percent}% larger)`;
    component.append(stage, range, savings);
    container.appendChild(component);
    visualComparisonCleanup.set(container, () => {
      if (before.owned) URL.revokeObjectURL(before.url);
      if (after.owned) URL.revokeObjectURL(after.url);
    });
    return component;
  }

  async function imageClipboardBlob(blob) {
    if (!navigator.clipboard?.write || typeof ClipboardItem !== 'function') {
      throw new Error('Image clipboard access is unavailable in this browser.');
    }
    const bitmap = await createImageBitmap(blob);
    const canvas = document.createElement('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const context = canvas.getContext('2d');
    if (!context) {
      bitmap.close();
      throw new Error('Could not prepare this image for the clipboard.');
    }
    context.drawImage(bitmap, 0, 0);
    bitmap.close();
    const png = await new Promise((resolve, reject) => {
      canvas.toBlob(result => result ? resolve(result) : reject(new Error('Could not encode the image for the clipboard.')), 'image/png');
    });
    canvas.width = 0;
    canvas.height = 0;
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
  }

  function addImageCopyButton(container, blob, status) {
    const button = document.createElement('button');
    button.className = 'btn-secondary';
    button.type = 'button';
    button.textContent = '📋 Copy to Clipboard';
    button.addEventListener('click', async () => {
      button.disabled = true;
      try {
        await imageClipboardBlob(blob);
        status.textContent = 'Image copied to the clipboard.';
        button.textContent = 'Copied!';
      } catch (error) {
        console.warn('Could not copy the generated image.', error);
        status.textContent = error.message || 'Image clipboard access is unavailable. Download the image instead.';
      } finally {
        button.disabled = false;
        window.setTimeout(() => { button.textContent = '📋 Copy to Clipboard'; }, 1400);
      }
    });
    container.appendChild(button);
    return button;
  }

  function makeField(descriptor) {
    const wrapper = document.createElement('div');
    wrapper.className = 'field';
    if (descriptor.type === 'textarea') wrapper.classList.add('field-wide');
    const label = document.createElement('label');
    label.textContent = descriptor.label;
    const control = descriptor.type === 'textarea'
      ? document.createElement('textarea')
      : descriptor.type === 'select'
        ? document.createElement('select')
        : document.createElement('input');
    control.className = descriptor.type === 'textarea' ? 'textarea' : 'input';
    control.name = descriptor.key;
    if (descriptor.type === 'select') {
      descriptor.options.forEach(([value, text]) => {
        const option = document.createElement('option');
        option.value = value;
        option.textContent = text;
        control.appendChild(option);
      });
    } else {
      control.type = descriptor.type;
      if (descriptor.rows) control.rows = descriptor.rows;
      if (descriptor.accept) control.accept = descriptor.accept;
      if (descriptor.placeholder) control.placeholder = descriptor.placeholder;
      if (descriptor.min !== undefined) control.min = descriptor.min;
      if (descriptor.max !== undefined) control.max = descriptor.max;
      if (descriptor.step !== undefined) control.step = descriptor.step;
      if (descriptor.maxlength !== undefined) control.maxLength = Number(descriptor.maxlength);
      if (descriptor.value !== undefined) control.value = descriptor.value;
    }
    control.required = Boolean(descriptor.required);
    label.htmlFor = `global-${descriptor.key}-${Math.random().toString(36).slice(2, 8)}`;
    control.id = label.htmlFor;
    wrapper.append(label, control);
    return wrapper;
  }

  function createSection(tool) {
    const section = document.createElement('section');
    section.className = 'tool-section';
    section.id = `tool-${tool.id}`;
    section.dataset.globalTool = tool.id;
    const header = document.createElement('div');
    header.className = 'page-header';
    const title = document.createElement('h1');
    title.className = 'page-title';
    title.textContent = definitions[tool.id].title;
    const description = document.createElement('p');
    description.className = 'page-sub';
    description.textContent = tool.description;
    header.append(title, description);
    const card = document.createElement('div');
    card.className = 'card global-tool-workspace';
    const privacy = document.createElement('div');
    privacy.className = 'offline-tool-badge';
    privacy.textContent = definitions[tool.id].local ? '🔒 100% Client-Side Privacy — Files stay on your device' : '🔒 Browser workspace — text is processed only when you submit';
    const form = document.createElement('form');
    form.className = 'global-tool-form';
    form.noValidate = false;
    const fields = document.createElement('div');
    fields.className = 'global-tool-fields';
    toolFields[tool.id].forEach(field => fields.appendChild(makeField(field)));
    const note = document.createElement('p');
    note.className = 'tool-note';
    note.textContent = toolNotes[tool.id];
    if (tool.id === 'regex-cron') {
      const cheatSheet = document.createElement('details');
      const summary = document.createElement('summary');
      summary.textContent = 'Regex cheat sheet';
      const cheatText = document.createElement('p');
      cheatText.className = 'tool-note';
      cheatText.textContent = 'Use . for any character, \\d for a digit, \\w for a word character, \\s for whitespace, [abc] for a character set, ^ / $ for line boundaries, and (group) to capture. Escape metacharacters with a backslash.';
      cheatSheet.append(summary, cheatText);
      form.appendChild(cheatSheet);
    }
    const run = document.createElement('button');
    run.className = 'btn-primary';
    run.type = 'submit';
    run.textContent = definitions[tool.id].runLabel;
    const status = document.createElement('p');
    status.className = 'tool-status';
    status.setAttribute('aria-live', 'polite');
    const output = document.createElement('div');
    output.className = 'global-tool-result';
    output.hidden = true;
    const result = document.createElement('textarea');
    result.className = 'textarea';
    result.rows = 13;
    result.setAttribute('aria-label', 'Generated result');
    result.hidden = true;
    result.dataset.output = 'text';
    const download = document.createElement('button');
    download.className = 'btn-secondary';
    download.type = 'button';
    download.textContent = 'Download result';
    download.hidden = true;
    download.dataset.download = 'text';
    const copy = document.createElement('button');
    copy.className = 'btn-secondary';
    copy.type = 'button';
    copy.textContent = '📋 Copy to Clipboard';
    copy.hidden = true;
    copy.dataset.copyResult = 'true';
    copy.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(result.value);
        status.textContent = 'Result copied to the clipboard.';
        copy.textContent = 'Copied!';
      } catch (error) {
        console.warn('Could not copy the generated text.', error);
        status.textContent = 'Clipboard access is unavailable in this browser.';
      } finally {
        window.setTimeout(() => { copy.textContent = '📋 Copy to Clipboard'; }, 1400);
      }
    });
    output.append(result, copy, download);
    form.append(fields, note, run, status);
    card.append(privacy, form, output);
    section.append(header, card);
    section.dataset.routeTool = tool.id;
    section.dataset.routeMode = '';
    form.addEventListener('submit', event => {
      event.preventDefault();
      status.classList.remove('error');
      status.textContent = tool.id.startsWith('ai-') || tool.id === 'subtitle-editor' ? 'Preparing your AI workspace…' : 'Working locally…';
      output.hidden = true;
      run.disabled = true;
      Promise.resolve(handleTool(tool.id, form, section)).then(message => {
        if (message) status.textContent = message;
        window.StudioBoxShowBookmarkToast?.(section);
      }).catch(error => {
        status.classList.add('error');
        status.textContent = error.message || 'Could not complete this operation.';
      }).finally(() => {
        run.disabled = false;
      });
    });
    if (tool.id === 'global-invoice') {
      const rate = field(form, 'feeRate');
      const fixed = field(form, 'feeFixed');
      rate.addEventListener('input', () => { rate.dataset.userEdited = 'true'; });
      fixed.addEventListener('input', () => { fixed.dataset.userEdited = 'true'; });
      field(form, 'gateway').addEventListener('change', event => {
        const preset = event.currentTarget.value === 'paypal' ? [3.49, 0.49] : [2.9, 0.3];
        if (event.currentTarget.value === 'custom') return;
        if (!rate.dataset.userEdited) rate.value = String(preset[0]);
        if (!fixed.dataset.userEdited) fixed.value = String(preset[1]);
      });
    }
    if (['global-invoice', 'sponsor-rate'].includes(tool.id)) {
      field(form, 'currency').addEventListener('change', event => {
        event.currentTarget.dataset.userSelected = 'true';
      });
    }
    addSpecialPreview(tool.id, section);
    if (tool.id.startsWith('ai-') || tool.id === 'subtitle-editor') {
      window.StudioBoxAI?.attach(section, { outputId: result.id, statusId: status.id });
      output.querySelectorAll('button').forEach(button => button.classList.add('ai-raw-output'));
    }
    return section;
  }

  function addSpecialPreview(toolId, section) {
    if (!['social-safe-zone', 'passport-photo', 'video-gif'].includes(toolId)) return;
    const preview = document.createElement(toolId === 'video-gif' ? 'video' : 'canvas');
    preview.className = toolId === 'video-gif' ? 'global-tool-video-preview' : 'global-tool-canvas';
    if (toolId === 'video-gif') {
      preview.controls = true;
      preview.playsInline = true;
      preview.hidden = true;
    } else if (toolId === 'passport-photo') {
      preview.width = 600;
      preview.height = 750;
      preview.hidden = true;
    } else {
      preview.width = 1280;
      preview.height = 720;
      preview.setAttribute('aria-label', 'Social graphic preview with safe guides');
    }
    section.querySelector('.global-tool-workspace').appendChild(preview);
    if (toolId === 'social-safe-zone') {
      section.querySelector('.global-tool-form').addEventListener('input', () => drawSafeZone(section));
      section.querySelector('.global-tool-form').addEventListener('change', () => drawSafeZone(section));
      drawSafeZone(section);
    }
    if (toolId === 'passport-photo') {
      section.querySelector('.global-tool-form').addEventListener('input', () => drawPassportPhoto(section));
      section.querySelector('.global-tool-form').addEventListener('change', () => drawPassportPhoto(section));
    }
  }

  function field(form, key) {
    const control = form.elements.namedItem(key);
    if (!control) throw new Error(`Missing input: ${key}`);
    return control;
  }

  function textValue(form, key) {
    return String(field(form, key).value || '').trim();
  }

  function numberValue(form, key, fallback) {
    const value = Number(field(form, key).value);
    if (!Number.isFinite(value)) return fallback;
    return value;
  }

  function setTextResult(section, text, filename, message) {
    const output = section.querySelector('.global-tool-result');
    const result = output.querySelector('[data-output="text"]');
    result.value = text;
    result.hidden = false;
    output.querySelector('[data-copy-result="true"]').hidden = false;
    const download = output.querySelector('[data-download="text"]');
    download.hidden = false;
    download.onclick = () => downloadBlob(new Blob([result.value], { type: 'text/plain;charset=utf-8' }), filename);
    output.hidden = false;
    return message || 'Result ready. Review it before using or sharing.';
  }

  function downloadBlob(blob, filename) {
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 30000);
  }

  async function generateAI(prompt, section) {
    const output = section.querySelector('[data-output="text"]');
    const status = section.querySelector('.tool-status');
    if (!window.StudioBoxAI) throw new Error('The StudioBox AI workspace could not be loaded. Refresh and try again.');
    const result = await window.StudioBoxAI.request(prompt, {
      section,
      outputId: output?.id || '',
      statusId: status?.id || ''
    });
    return result.text;
  }

  async function handleTool(id, form, section) {
    if (id.startsWith('ai-')) return handleAIWriter(id, form, section);
    if (id === 'subtitle-editor') return handleSubtitles(form, section);
    if (id === 'sponsor-rate') return handleSponsorRate(form, section);
    if (id === 'social-safe-zone') return handleSafeZone(form, section);
    if (id === 'passport-photo') return handlePassportPhoto(form, section);
    if (id === 'exif-cleaner') return handleExifClean(form, section);
    if (id === 'silence-remover') return handleSilenceRemoval(form, section);
    if (id === 'audio-normalizer') return handleAudioNormalize(form, section);
    if (id === 'video-gif') return handleVideoConvert(form, section);
    if (id === 'global-invoice') return handleGlobalInvoice(form, section);
    if (id === 'jwt-inspector') return handleJwt(form, section);
    if (id === 'regex-cron') return handleRegexCron(form, section);
    throw new Error('This tool is not configured.');
  }

  async function handleAIWriter(id, form, section) {
    const regionStyle = textValue(form, 'region') || 'US English';
    let prompt = '';
    if (id === 'ai-resume-tailor') {
      const resume = textValue(form, 'resume');
      const job = textValue(form, 'job');
      if (!resume || !job) throw new Error('Paste both a resume and a job description.');
      prompt = `Act as a careful ${regionStyle} career editor. Tailor the resume below to the job description by surfacing truthful, relevant keywords and improving clarity. Do not invent skills, employers, dates, degrees, achievements, metrics, or certifications. Keep factual claims traceable to the source resume. Output: ATS-friendly resume draft, short list of changed keywords, and a concise tailored cover letter. Clearly flag any missing facts for the user to fill in.\n\nJOB DESCRIPTION:\n${job.slice(0, 12000)}\n\nSOURCE RESUME:\n${resume.slice(0, 12000)}`;
    } else if (id === 'ai-meeting-actions') {
      const transcript = textValue(form, 'transcript');
      if (!transcript) throw new Error('Paste a meeting transcript.');
      prompt = `Convert this meeting transcript into the requested ${textValue(form, 'format')} format. Separate confirmed decisions from proposals. For every action, include an owner and due date only when explicitly stated; otherwise mark "not specified". Do not invent facts. Use concise executive language and include a ready-to-send follow-up email if requested.\n\nTRANSCRIPT:\n${transcript.slice(0, 18000)}`;
    } else {
      const prospect = textValue(form, 'prospect');
      const offer = textValue(form, 'offer');
      if (!prospect || !offer) throw new Error('Add prospect context and your value proposition.');
      prompt = `Write one concise ${textValue(form, 'channel')} B2B outreach message in a ${textValue(form, 'tone')} tone. Personalize only with details provided, avoid fabricated claims, clickbait, and pressure. Include a relevant subject line for email, a useful benefit, and a polite CTA. Do not exceed 130 words. Context: ${prospect.slice(0, 5000)}. Offer: ${offer.slice(0, 3000)}. CTA: ${textValue(form, 'cta') || 'Suggest a low-pressure next step.'}`;
    }
    await generateAI(prompt, section);
    return 'Draft ready. Review names and factual details before use.';
  }

  function parseSubtitleTime(value) {
    const match = /^(?:(\d+):)?([0-5]\d):([0-5]\d)[,.](\d{3})$/.exec(value);
    if (!match) return null;
    return (((Number(match[1] || 0) * 60 + Number(match[2])) * 60 + Number(match[3])) * 1000) + Number(match[4]);
  }

  function formatSubtitleTime(milliseconds, format) {
    const safe = Math.max(0, Math.round(milliseconds));
    const hours = Math.floor(safe / 3600000);
    const minutes = Math.floor((safe % 3600000) / 60000);
    const seconds = Math.floor((safe % 60000) / 1000);
    const ms = safe % 1000;
    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}${format === 'srt' ? ',' : '.'}${String(ms).padStart(3, '0')}`;
  }

  function transformSubtitleText(source, offset, format) {
    const lines = source.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split('\n');
    const cueLines = lines.map(line => {
      const match = /^(\s*)((?:\d+:)?[0-5]\d:[0-5]\d[,.]\d{3})(\s*-->\s*)((?:\d+:)?[0-5]\d:[0-5]\d[,.]\d{3})(.*)$/.exec(line);
      if (!match) return line;
      const start = parseSubtitleTime(match[2].replace('.', ','));
      const end = parseSubtitleTime(match[4].replace('.', ','));
      if (start === null || end === null || end < start) throw new Error('A subtitle cue has an invalid or reversed timestamp.');
      return `${match[1]}${formatSubtitleTime(start + offset, format)}${match[3]}${formatSubtitleTime(end + offset, format)}${match[5]}`;
    });
    let result = cueLines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
    if (!/^\d{1,}[\r\n]/.test(result) && !/^WEBVTT\b/.test(result) && !/-->/.test(result)) {
      if (!result) throw new Error('The subtitle file is empty.');
    }
    if (format === 'vtt') result = `WEBVTT\n\n${result.replace(/^WEBVTT\s*/i, '')}`;
    else result = result.replace(/^WEBVTT\s*/i, '').trim();
    return result;
  }

  async function handleSubtitles(form, section) {
    const file = field(form, 'file').files[0];
    if (!file) throw new Error('Choose an SRT, VTT, or text caption file.');
    let result = transformSubtitleText(await file.text(), numberValue(form, 'offset', 0), textValue(form, 'format'));
    const language = textValue(form, 'language');
    if (language) {
      await generateAI(`Translate only subtitle dialogue into ${language}. Preserve all cue numbers and timestamps exactly, preserve line breaks where practical, and return only the complete subtitle document. Do not translate WEBVTT metadata or speaker labels.\n\n${result.slice(0, 16000)}`, section);
      return 'Translated captions ready. Translation used StudioBox AI; inspect timing and wording.';
    }
    const output = section.querySelector('[data-output="text"]');
    output.readOnly = false;
    return setTextResult(section, result, `captions.${textValue(form, 'format')}`, language ? 'Translated captions ready. Translation used StudioBox AI; inspect timing and wording.' : 'Captions cleaned and converted locally.');
  }

  function formatCurrency(amount, currency) {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency, maximumFractionDigits: 2 }).format(amount);
  }

  function handleSponsorRate(form, section) {
    const impressions = numberValue(form, 'views', 0);
    const multiplier = numberValue(form, 'engagement', 100) / 100;
    if (impressions <= 0 || !Number.isFinite(multiplier) || multiplier <= 0) throw new Error('Enter positive impressions and an engagement multiplier.');
    const platform = textValue(form, 'platform');
    const bands = { youtube: [20, 45], tiktok: [8, 24], newsletter: [18, 38] }[platform];
    const factor = multiplier;
    const low = impressions / 1000 * bands[0] * factor;
    const target = impressions / 1000 * ((bands[0] + bands[1]) / 2) * factor;
    const high = impressions / 1000 * bands[1] * factor;
    return setTextResult(section, [
      `Estimated low: ${formatCurrency(low, textValue(form, 'currency'))}`,
      `Suggested starting range: ${formatCurrency(low, textValue(form, 'currency'))} – ${formatCurrency(high, textValue(form, 'currency'))}`,
      `Midpoint planning estimate: ${formatCurrency(target, textValue(form, 'currency'))}`,
      '',
      `Based on ${impressions.toLocaleString()} impressions and a ${multiplier.toFixed(2)}× engagement adjustment.`,
      'Use this as a negotiation starting point, not a guaranteed market rate.'
    ].join('\n'), 'sponsorship-rate-estimate.txt');
  }

  const socialFormats = {
    youtube: { width: 2560, height: 1440, safe: [507, 508, 1546, 423], label: 'YouTube banner · device crop varies' },
    x: { width: 1500, height: 500, safe: [150, 70, 1200, 360], label: 'X profile header · avatar may overlap lower-left' },
    linkedin: { width: 1584, height: 396, safe: [180, 30, 1224, 336], label: 'LinkedIn personal cover · profile elements may overlap' },
    tiktok: { width: 1080, height: 1920, safe: [120, 180, 840, 1450], label: 'TikTok vertical video · controls and captions may cover edges' }
  };

  function getSafeZoneFormat(form) {
    return socialFormats[textValue(form, 'platform')] || socialFormats.youtube;
  }

  function drawSafeZone(section) {
    const form = section.querySelector('form');
    const canvas = section.querySelector('canvas');
    if (!canvas) return;
    const config = getSafeZoneFormat(form);
    canvas.width = config.width;
    canvas.height = config.height;
    const context = canvas.getContext('2d');
    context.fillStyle = textValue(form, 'color') || '#1e293b';
    context.fillRect(0, 0, canvas.width, canvas.height);
    const imageFile = field(form, 'background').files[0];
    if (imageFile) {
      const image = new Image();
      const imageUrl = URL.createObjectURL(imageFile);
      image.onload = () => {
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        drawSafeZoneOverlay(context, canvas, config, form, section);
        URL.revokeObjectURL(imageUrl);
      };
      image.onerror = () => URL.revokeObjectURL(imageUrl);
      image.src = imageUrl;
    } else {
      drawSafeZoneOverlay(context, canvas, config, form, section);
    }
  }

  function drawSafeZoneOverlay(context, canvas, config, form, section) {
    const [x, y, width, height] = config.safe;
    context.fillStyle = '#00000066';
    context.fillRect(0, 0, canvas.width, y);
    context.fillRect(0, y, x, height);
    context.fillRect(x + width, y, canvas.width - x - width, height);
    context.fillRect(0, y + height, canvas.width, canvas.height - y - height);
    context.strokeStyle = '#34d399';
    context.lineWidth = Math.max(4, canvas.width / 400);
    context.setLineDash([context.lineWidth * 3, context.lineWidth * 2]);
    context.strokeRect(x, y, width, height);
    context.setLineDash([]);
    const scale = Math.min(canvas.width / 1100, canvas.height / 500);
    context.fillStyle = '#ffffff';
    context.textAlign = 'center';
    context.font = `700 ${Math.round(52 * scale)}px system-ui, sans-serif`;
    context.fillText(textValue(form, 'title') || 'Your headline here', x + width / 2, y + height / 2);
    context.font = `400 ${Math.round(24 * scale)}px system-ui, sans-serif`;
    context.fillText(textValue(form, 'subtitle') || '', x + width / 2, y + height / 2 + 46 * scale, width * .9);
    const preview = section.querySelector('.global-tool-result');
    preview.hidden = false;
    const old = preview.querySelector('[data-safe-label]');
    if (old) old.remove();
    const note = document.createElement('p');
    note.dataset.safeLabel = 'true';
    note.className = 'tool-note';
    note.textContent = `${config.label}. Green outline is an approximate safe-content zone.`;
    preview.appendChild(note);
  }

  async function handleSafeZone(form, section) {
    drawSafeZone(section);
    const canvas = section.querySelector('canvas');
    const blob = await canvasBlob(canvas, 'image/png');
    const output = section.querySelector('.global-tool-result');
    const oldButton = output.querySelector('[data-safe-download]');
    if (oldButton) oldButton.remove();
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'btn-secondary';
    button.dataset.safeDownload = 'true';
    button.textContent = 'Download preview PNG';
    button.addEventListener('click', () => downloadBlob(blob, `${textValue(form, 'platform')}-safe-zone.png`));
    output.appendChild(button);
    return 'Preview updated. Check crop behavior on the target platform before publishing.';
  }

  const passportFormats = {
    us: { width: 600, height: 600, label: 'US 2 × 2 in' },
    uk: { width: 413, height: 531, label: 'UK / EU 35 × 45 mm' },
    ca: { width: 591, height: 827, label: 'Canada 50 × 70 mm' }
  };

  function drawPassportPhoto(section) {
    const form = section.querySelector('form');
    const file = field(form, 'file').files[0];
    const canvas = section.querySelector('canvas');
    const config = passportFormats[textValue(form, 'preset')] || passportFormats.us;
    canvas.width = config.width;
    canvas.height = config.height;
    if (!file) {
      canvas.hidden = true;
      return Promise.resolve(false);
    }
    return new Promise(resolve => {
      const image = new Image();
      const imageUrl = URL.createObjectURL(file);
      image.onload = () => {
        const context = canvas.getContext('2d');
        const zoom = numberValue(form, 'zoom', 115) / 100;
        const base = Math.max(canvas.width / image.width, canvas.height / image.height);
        const scale = base * zoom;
        const drawWidth = image.width * scale;
        const drawHeight = image.height * scale;
        const availableX = Math.max(0, drawWidth - canvas.width);
        const availableY = Math.max(0, drawHeight - canvas.height);
        const drawX = -availableX * numberValue(form, 'x', 50) / 100;
        const drawY = -availableY * numberValue(form, 'y', 44) / 100;
        context.clearRect(0, 0, canvas.width, canvas.height);
        context.drawImage(image, drawX, drawY, drawWidth, drawHeight);
        const cleanPhoto = document.createElement('canvas');
        cleanPhoto.width = canvas.width;
        cleanPhoto.height = canvas.height;
        cleanPhoto.getContext('2d').drawImage(canvas, 0, 0);
        canvas.photoOutput = cleanPhoto;
        context.save();
        context.strokeStyle = '#059669';
        context.lineWidth = Math.max(2, canvas.width / 200);
        context.setLineDash([canvas.width / 45, canvas.width / 60]);
        context.beginPath();
        context.ellipse(canvas.width / 2, canvas.height * .43, canvas.width * .19, canvas.height * .27, 0, 0, Math.PI * 2);
        context.stroke();
        context.setLineDash([]);
        context.beginPath();
        context.moveTo(canvas.width * .15, canvas.height * .76);
        context.lineTo(canvas.width * .85, canvas.height * .76);
        context.stroke();
        context.restore();
        canvas.hidden = false;
        URL.revokeObjectURL(imageUrl);
        resolve(true);
      };
      image.onerror = () => {
        canvas.hidden = true;
        URL.revokeObjectURL(imageUrl);
        section.querySelector('.tool-status').textContent = 'Could not preview this image. Choose a supported image format.';
        resolve(false);
      };
      image.src = imageUrl;
    });
  }

  async function handlePassportPhoto(form, section) {
    const file = field(form, 'file').files[0];
    if (!file) throw new Error('Choose a photo first.');
    if (!await drawPassportPhoto(section)) throw new Error('Could not render the selected photo.');
    const canvas = section.querySelector('canvas');
    const photoCanvas = canvas.photoOutput || canvas;
    const photoBlob = await canvasBlob(photoCanvas, 'image/jpeg', 0.94);
    const sheet = document.createElement('canvas');
    sheet.width = 1200;
    sheet.height = 1800;
    const ctx = sheet.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, sheet.width, sheet.height);
    const margin = 24;
    const gap = 24;
    const columns = 2;
    const rows = 3;
    const cellWidth = (sheet.width - margin * 2 - gap) / columns;
    const cellHeight = (sheet.height - margin * 2 - gap * (rows - 1)) / rows;
    for (let row = 0; row < rows; row += 1) {
      for (let column = 0; column < columns; column += 1) {
        const scale = Math.min(cellWidth / photoCanvas.width, cellHeight / photoCanvas.height);
        const drawWidth = photoCanvas.width * scale;
        const drawHeight = photoCanvas.height * scale;
        const cellX = margin + column * (cellWidth + gap);
        const cellY = margin + row * (cellHeight + gap);
        ctx.drawImage(photoCanvas, cellX + (cellWidth - drawWidth) / 2, cellY + (cellHeight - drawHeight) / 2, drawWidth, drawHeight);
      }
    }
    const sheetBlob = await canvasBlob(sheet, 'image/jpeg', 0.94);
    const output = section.querySelector('.global-tool-result');
    output.hidden = false;
    output.querySelector('[data-output="text"]').hidden = true;
    renderVisualComparison(output, file, photoBlob, file.size, photoBlob.size, { before: 'Original photo', after: 'Passport crop' });
    output.querySelectorAll('.passport-copy-button').forEach(button => button.remove());
    const buttons = output.querySelectorAll('[data-passport-download]');
    buttons.forEach(button => button.remove());
    [[photoBlob, 'Download photo'], [sheetBlob, 'Download 4 × 6 in sheet']].forEach(([blob, label], index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'btn-secondary';
      button.dataset.passportDownload = String(index);
      button.textContent = label;
      button.addEventListener('click', () => downloadBlob(blob, index ? `${textValue(form, 'preset')}-passport-4x6.jpg` : `${textValue(form, 'preset')}-passport-photo.jpg`));
      output.appendChild(button);
      addImageCopyButton(output, blob, section.querySelector('.tool-status')).classList.add('passport-copy-button');
    });
    return 'Photo and 4 × 6 in print sheet created. Guides are for alignment only; verify the destination photo rules.';
  }

  function canvasBlob(canvas, type, quality) {
    return new Promise((resolve, reject) => {
      canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('The browser could not export this canvas.')), type, quality);
    });
  }

  async function handleExifClean(form, section) {
    const file = field(form, 'file').files[0];
    if (!file) throw new Error('Choose an image first.');
    const preference = textValue(form, 'format');
    const type = preference === 'original' ? (/png/i.test(file.type) ? 'image/png' : 'image/jpeg') : `image/${preference}`;
    const bitmap = await createImageBitmap(file);
    const canvas = document.createElement('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    canvas.getContext('2d').drawImage(bitmap, 0, 0);
    bitmap.close();
    const blob = await canvasBlob(canvas, type, 0.94);
    const extension = type === 'image/png' ? 'png' : 'jpg';
    const output = section.querySelector('.global-tool-result');
    output.hidden = false;
    output.querySelector('[data-output="text"]').hidden = false;
    output.querySelector('[data-output="text"]').value = `Metadata-stripped copy ready.\nInput: ${file.name} (${file.type || 'unknown format'})\nOutput: ${canvas.width} × ${canvas.height} px, ${type}, ${(blob.size / 1024).toFixed(1)} KB\n\nImage pixels were preserved at original dimensions. Re-encoding removes EXIF / GPS metadata from the output.`;
    const download = output.querySelector('[data-download="text"]');
    download.hidden = false;
    download.onclick = () => downloadBlob(blob, `${file.name.replace(/\.[^.]+$/, '')}-metadata-free.${extension}`);
    return 'Image re-encoded locally; download the clean copy.';
  }

  function audioContextConstructor() {
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) throw new Error('This browser does not support Web Audio processing.');
    return Context;
  }

  async function decodeAudio(file) {
    const Context = audioContextConstructor();
    const context = new Context();
    try {
      return await context.decodeAudioData(await file.arrayBuffer());
    } finally {
      await context.close();
    }
  }

  function encodeWav(channels, sampleRate) {
    const channelCount = channels.length;
    const frameCount = channels[0].length;
    const blockAlign = channelCount * 2;
    const buffer = new ArrayBuffer(44 + frameCount * blockAlign);
    const view = new DataView(buffer);
    const writeString = (offset, value) => [...value].forEach((character, index) => view.setUint8(offset + index, character.charCodeAt(0)));
    writeString(0, 'RIFF');
    view.setUint32(4, 36 + frameCount * blockAlign, true);
    writeString(8, 'WAVE');
    writeString(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, channelCount, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * blockAlign, true);
    view.setUint16(32, blockAlign, true);
    view.setUint16(34, 16, true);
    writeString(36, 'data');
    view.setUint32(40, frameCount * blockAlign, true);
    let offset = 44;
    for (let frame = 0; frame < frameCount; frame += 1) {
      for (let channel = 0; channel < channelCount; channel += 1) {
        const sample = Math.max(-1, Math.min(1, channels[channel][frame]));
        view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
        offset += 2;
      }
    }
    return new Blob([buffer], { type: 'audio/wav' });
  }

  async function handleSilenceRemoval(form, section) {
    const file = field(form, 'file').files[0];
    if (!file) throw new Error('Choose an audio file first.');
    const audio = await decodeAudio(file);
    const threshold = Math.pow(10, numberValue(form, 'threshold', -42) / 20);
    const minPauseFrames = Math.round(numberValue(form, 'minPause', 500) * audio.sampleRate / 1000);
    const paddingFrames = Math.round(numberValue(form, 'padding', 120) * audio.sampleRate / 1000);
    const windowSize = Math.max(1, Math.round(audio.sampleRate * 0.02));
    const frameCount = audio.length;
    const silentRuns = [];
    let runStart = -1;
    for (let start = 0; start < frameCount; start += windowSize) {
      const end = Math.min(frameCount, start + windowSize);
      let sum = 0;
      for (let channel = 0; channel < audio.numberOfChannels; channel += 1) {
        const data = audio.getChannelData(channel);
        for (let index = start; index < end; index += 1) sum += data[index] * data[index];
      }
      const rms = Math.sqrt(sum / ((end - start) * audio.numberOfChannels));
      if (rms < threshold) {
        if (runStart < 0) runStart = start;
      } else if (runStart >= 0) {
        if (start - runStart >= minPauseFrames) silentRuns.push([runStart, start]);
        runStart = -1;
      }
    }
    if (runStart >= 0 && frameCount - runStart >= minPauseFrames) silentRuns.push([runStart, frameCount]);
    const cuts = silentRuns.map(([start, end]) => [Math.min(end, start + paddingFrames), Math.max(start, end - paddingFrames)]).filter(([start, end]) => end > start);
    const kept = [];
    let cursor = 0;
    cuts.forEach(([start, end]) => {
      if (start > cursor) kept.push([cursor, start]);
      cursor = Math.max(cursor, end);
    });
    if (cursor < frameCount) kept.push([cursor, frameCount]);
    const keptFrames = kept.reduce((sum, [start, end]) => sum + end - start, 0);
    if (!keptFrames) throw new Error('No speech remained after silence detection. Increase the threshold or use a shorter minimum pause.');
    const channels = Array.from({ length: audio.numberOfChannels }, () => new Float32Array(keptFrames));
    let write = 0;
    kept.forEach(([start, end]) => {
      for (let channel = 0; channel < audio.numberOfChannels; channel += 1) {
        channels[channel].set(audio.getChannelData(channel).subarray(start, end), write);
      }
      write += end - start;
    });
    const blob = encodeWav(channels, audio.sampleRate);
    const output = section.querySelector('.global-tool-result');
    output.hidden = false;
    output.querySelector('[data-output="text"]').hidden = false;
    output.querySelector('[data-output="text"]').value = `Input duration: ${audio.duration.toFixed(2)} s\nOutput duration: ${(keptFrames / audio.sampleRate).toFixed(2)} s\nSilence sections trimmed: ${cuts.length}\nExport: PCM WAV, ${audio.sampleRate} Hz, ${audio.numberOfChannels} channel(s).\n\nListen through the whole result before publishing.`;
    const download = output.querySelector('[data-download="text"]');
    download.hidden = false;
    download.onclick = () => downloadBlob(blob, `${file.name.replace(/\.[^.]+$/, '')}-silence-trimmed.wav`);
    return `Trimmed ${cuts.length} long silent pause${cuts.length === 1 ? '' : 's'} locally.`;
  }

  async function handleAudioNormalize(form, section) {
    const file = field(form, 'file').files[0];
    if (!file) throw new Error('Choose an audio file first.');
    const decoded = await decodeAudio(file);
    const Context = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!Context) throw new Error('Offline audio processing is not supported in this browser.');
    const offline = new Context(decoded.numberOfChannels, decoded.length, decoded.sampleRate);
    const source = offline.createBufferSource();
    source.buffer = decoded;
    const highpass = offline.createBiquadFilter();
    highpass.type = 'highpass';
    highpass.frequency.value = 80;
    const compressor = offline.createDynamicsCompressor();
    compressor.threshold.value = -3;
    compressor.knee.value = 3;
    compressor.ratio.value = 8;
    compressor.attack.value = 0.005;
    compressor.release.value = 0.12;
    source.connect(highpass).connect(compressor).connect(offline.destination);
    source.start();
    const processed = await offline.startRendering();
    let sum = 0;
    let count = 0;
    let peak = 0;
    for (let channel = 0; channel < processed.numberOfChannels; channel += 1) {
      const data = processed.getChannelData(channel);
      for (let index = 0; index < data.length; index += 1) {
        const sample = data[index];
        sum += sample * sample;
        peak = Math.max(peak, Math.abs(sample));
        count += 1;
      }
    }
    const rms = Math.sqrt(sum / Math.max(1, count));
    if (rms <= 0) throw new Error('Audio is silent; normalization is not possible.');
    const targetDb = numberValue(form, 'target', -14);
    const gain = Math.pow(10, targetDb / 20) / rms;
    const peakGuard = peak * gain > 0.98 ? 0.98 / (peak * gain) : 1;
    const channels = Array.from({ length: processed.numberOfChannels }, (_, channel) => {
      const input = processed.getChannelData(channel);
      const output = new Float32Array(input.length);
      for (let index = 0; index < input.length; index += 1) output[index] = Math.max(-0.98, Math.min(0.98, input[index] * gain * peakGuard));
      return output;
    });
    const blob = encodeWav(channels, processed.sampleRate);
    const output = section.querySelector('.global-tool-result');
    output.hidden = false;
    output.querySelector('[data-output="text"]').hidden = false;
    output.querySelector('[data-output="text"]').value = `Target RMS: ${targetDb} dBFS (approximate)\nInput peak: ${20 * Math.log10(Math.max(peak, 0.000001)).toFixed(1)} dBFS\nPeak guard: ${peakGuard < 1 ? 'limiting applied' : 'not needed'}\nLow-frequency high-pass: 80 Hz\nOutput: WAV ${processed.sampleRate} Hz\n\nThis does not perform standards-compliant LUFS metering. Listen and verify on a loudness meter before delivery.`;
    const download = output.querySelector('[data-download="text"]');
    download.hidden = false;
    download.onclick = () => downloadBlob(blob, `${file.name.replace(/\.[^.]+$/, '')}-normalized.wav`);
    return 'Audio normalized with local processing; verify loudness in your delivery workflow.';
  }

  function putU24(target, offset, value) {
    target[offset] = value & 255;
    target[offset + 1] = (value >>> 8) & 255;
    target[offset + 2] = (value >>> 16) & 255;
  }

  function webpChunks(bytes) {
    const chunks = [];
    let offset = 12;
    while (offset + 8 <= bytes.length) {
      const tag = new TextDecoder().decode(bytes.subarray(offset, offset + 4));
      const size = new DataView(bytes.buffer, bytes.byteOffset + offset + 4, 4).getUint32(0, true);
      const start = offset + 8;
      if (start + size > bytes.length) throw new Error('A WebP frame was truncated.');
      if (tag !== 'VP8X') chunks.push({ tag, data: bytes.slice(start, start + size) });
      offset = start + size + (size % 2);
    }
    return chunks;
  }

  function packWebpChunk(tag, data) {
    const bytes = new Uint8Array(8 + data.length + (data.length % 2));
    bytes.set(new TextEncoder().encode(tag), 0);
    new DataView(bytes.buffer).setUint32(4, data.length, true);
    bytes.set(data, 8);
    return bytes;
  }

  function concatenateBytes(parts) {
    const output = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
    let offset = 0;
    parts.forEach(part => {
      output.set(part, offset);
      offset += part.length;
    });
    return output;
  }

  function makeAnimatedWebp(frames, width, height, duration) {
    const chunks = [];
    const extended = new Uint8Array(10);
    extended[0] = 0x12;
    putU24(extended, 4, width - 1);
    putU24(extended, 7, height - 1);
    chunks.push(packWebpChunk('VP8X', extended));
    chunks.push(packWebpChunk('ANIM', new Uint8Array([0, 0, 0, 0, 0, 0])));
    frames.forEach((frame, index) => {
      const frameData = new Uint8Array(16);
      putU24(frameData, 6, width - 1);
      putU24(frameData, 9, height - 1);
      putU24(frameData, 12, Math.max(1, Math.round(duration[index])));
      frameData[15] = 2;
      chunks.push(packWebpChunk('ANMF', concatenateBytes([frameData, ...webpChunks(frame)])));
    });
    const body = concatenateBytes([new TextEncoder().encode('WEBP'), ...chunks]);
    const header = new Uint8Array(8);
    header.set(new TextEncoder().encode('RIFF'));
    new DataView(header.buffer).setUint32(4, body.length, true);
    return new Blob([header, body], { type: 'image/webp' });
  }

  function waitForEvent(target, eventName) {
    return new Promise((resolve, reject) => {
      const onError = () => {
        target.removeEventListener(eventName, onDone);
        reject(new Error('Could not decode the selected video.'));
      };
      const onDone = () => {
        target.removeEventListener('error', onError);
        resolve();
      };
      target.addEventListener(eventName, onDone, { once: true });
      target.addEventListener('error', onError, { once: true });
    });
  }

  async function loadGifLibrary() {
    if (window.GIF) return;
    await new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://cdnjs.cloudflare.com/ajax/libs/gif.js/0.2.0/gif.js';
      script.onload = () => window.GIF ? resolve() : reject(new Error('The GIF encoder did not load.'));
      script.onerror = () => reject(new Error('Could not load the optional GIF encoder. Choose WebP or check your connection.'));
      document.head.appendChild(script);
    });
  }

  async function renderGif(frames, fps) {
    await loadGifLibrary();
    const workerResponse = await fetch('https://cdnjs.cloudflare.com/ajax/libs/gif.js/0.2.0/gif.worker.js');
    if (!workerResponse.ok) throw new Error('Could not prepare the GIF worker.');
    const workerUrl = URL.createObjectURL(new Blob([await workerResponse.text()], { type: 'application/javascript' }));
    try {
      return await new Promise((resolve, reject) => {
        const gif = new window.GIF({ workers: 2, quality: 10, workerScript: workerUrl, width: frames[0].width, height: frames[0].height });
        frames.forEach(frame => gif.addFrame(frame, { delay: 1000 / fps }));
        gif.on('finished', resolve);
        gif.on('abort', () => reject(new Error('GIF rendering was cancelled.')));
        gif.render();
      });
    } finally {
      URL.revokeObjectURL(workerUrl);
    }
  }

  async function handleVideoConvert(form, section) {
    const file = field(form, 'file').files[0];
    if (!file) throw new Error('Choose a video clip first.');
    const url = URL.createObjectURL(file);
    const video = section.querySelector('video');
    video.src = url;
    video.hidden = false;
    await waitForEvent(video, 'loadedmetadata');
    if (video.readyState < 2) await waitForEvent(video, 'loadeddata');
    const start = numberValue(form, 'start', 0);
    const end = numberValue(form, 'end', Math.min(4, video.duration));
    const fps = numberValue(form, 'fps', 12);
    if (!Number.isFinite(video.duration) || start < 0 || end <= start || end > video.duration || end - start > 8) {
      URL.revokeObjectURL(url);
      throw new Error(`Choose a valid clip of up to 8 seconds (video duration ${video.duration.toFixed(2)} s).`);
    }
    if (fps < 5 || fps > 20) throw new Error('Choose a frame rate from 5 to 20 fps.');
    const width = Math.max(1, Math.round(Math.min(video.videoWidth, 480)));
    const height = Math.max(1, Math.round(video.videoHeight * width / video.videoWidth));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    const frames = [];
    const durations = [];
    for (let time = start; time < end; time += 1 / fps) {
      if (Math.abs(video.currentTime - time) > 0.02) {
        const seeked = waitForEvent(video, 'seeked');
        video.currentTime = time;
        await seeked;
      }
      context.drawImage(video, 0, 0, width, height);
      if (textValue(form, 'format') === 'gif') frames.push(await createImageBitmap(canvas));
      else {
        const frameBlob = await canvasBlob(canvas, 'image/webp', 0.82);
        if (!frameBlob.type.includes('webp')) throw new Error('Animated WebP is not supported in this browser.');
        frames.push(new Uint8Array(await frameBlob.arrayBuffer()));
        durations.push(1000 / fps);
      }
    }
    let blob;
    const format = textValue(form, 'format');
    if (format === 'gif') {
      blob = await renderGif(frames, fps);
      frames.forEach(frame => frame.close());
    } else {
      blob = makeAnimatedWebp(frames, width, height, durations);
    }
    URL.revokeObjectURL(url);
    const output = section.querySelector('.global-tool-result');
    output.hidden = false;
    output.querySelector('[data-output="text"]').hidden = false;
    output.querySelector('[data-output="text"]').value = `Clip: ${start.toFixed(2)}–${end.toFixed(2)} s\nFrames: ${frames.length} at ${fps} fps\nDimensions: ${width} × ${height} px\nOutput: ${format.toUpperCase()}, ${(blob.size / 1024).toFixed(1)} KB`;
    const download = output.querySelector('[data-download="text"]');
    download.hidden = false;
    download.onclick = () => downloadBlob(blob, `${file.name.replace(/\.[^.]+$/, '')}.${format}`);
    return `Animated ${format.toUpperCase()} created locally from ${frames.length} frames.`;
  }

  function handleGlobalInvoice(form, section) {
    const seller = textValue(form, 'seller');
    const customer = textValue(form, 'customer');
    const item = textValue(form, 'item');
    const amount = numberValue(form, 'amount', NaN);
    const taxRate = numberValue(form, 'tax', 0);
    const feeRate = numberValue(form, 'feeRate', NaN);
    const feeFixed = numberValue(form, 'feeFixed', NaN);
    if (!Number.isFinite(amount) || amount < 0 || !Number.isFinite(taxRate) || taxRate < 0 || taxRate > 100 || !Number.isFinite(feeRate) || feeRate < 0 || !Number.isFinite(feeFixed) || feeFixed < 0) {
      throw new Error('Check the amount, tax, and fee inputs.');
    }
    const currency = textValue(form, 'currency');
    const tax = amount * taxRate / 100;
    const total = amount + tax;
    const fee = total * feeRate / 100 + feeFixed;
    const net = total - fee;
    const date = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date());
    const content = `INVOICE\n\nFrom: ${seller}\nBill to: ${customer}\nDate: ${date}\n\nDescription: ${item}\nSubtotal: ${formatCurrency(amount, currency)}\nVAT / sales tax (${taxRate}%): ${formatCurrency(tax, currency)}\nTotal due: ${formatCurrency(total, currency)}\n\nEstimated payment fee (${textValue(form, 'gateway')}): ${formatCurrency(fee, currency)}\nEstimated net after fee: ${formatCurrency(net, currency)}\n\nFee rates are editable estimates. Confirm processor and tax requirements before sending.`;
    setTextResult(section, content, 'international-invoice.txt', 'Invoice and fee estimate ready. Print the clean invoice preview or download the text summary.');
    const output = section.querySelector('.global-tool-result');
    output.querySelector('.global-invoice-preview')?.remove();
    output.querySelector('[data-invoice-print]')?.remove();
    const preview = document.createElement('article');
    preview.className = 'global-invoice-preview';
    const header = document.createElement('header');
    const business = document.createElement('div');
    const heading = document.createElement('h2');
    heading.textContent = 'INVOICE';
    const from = document.createElement('p');
    from.textContent = `From: ${seller}`;
    business.append(heading, from);
    const metadata = document.createElement('p');
    metadata.textContent = `Date: ${date}`;
    header.append(business, metadata);
    const recipient = document.createElement('p');
    recipient.textContent = `Bill to: ${customer}`;
    const table = document.createElement('table');
    const tableHead = document.createElement('thead');
    const tableRow = document.createElement('tr');
    ['Description', 'Amount'].forEach(label => {
      const cell = document.createElement('th');
      cell.textContent = label;
      tableRow.appendChild(cell);
    });
    tableHead.appendChild(tableRow);
    const tableBody = document.createElement('tbody');
    const itemRow = document.createElement('tr');
    [item, formatCurrency(amount, currency)].forEach(value => {
      const cell = document.createElement('td');
      cell.textContent = value;
      itemRow.appendChild(cell);
    });
    tableBody.appendChild(itemRow);
    table.append(tableHead, tableBody);
    const totals = document.createElement('div');
    totals.innerHTML = '';
    const taxLine = document.createElement('p');
    taxLine.textContent = `VAT / sales tax (${taxRate}%): ${formatCurrency(tax, currency)}`;
    const totalLine = document.createElement('p');
    totalLine.className = 'global-invoice-preview-total';
    totalLine.textContent = `Total due: ${formatCurrency(total, currency)}`;
    totals.append(taxLine, totalLine);
    const footer = document.createElement('p');
    footer.textContent = `Estimated ${textValue(form, 'gateway')} fee: ${formatCurrency(fee, currency)} · Net after fee: ${formatCurrency(net, currency)}`;
    preview.append(header, recipient, table, totals, footer);
    const print = document.createElement('button');
    print.type = 'button';
    print.className = 'btn-secondary';
    print.dataset.invoicePrint = 'true';
    print.textContent = 'Print invoice / Save as PDF';
    print.addEventListener('click', () => {
      const cleanup = () => document.body.classList.remove('printing-global-invoice');
      document.body.classList.add('printing-global-invoice');
      window.addEventListener('afterprint', cleanup, { once: true });
      window.print();
      window.setTimeout(cleanup, 1000);
    });
    output.append(preview, print);
    return 'Invoice and fee estimate ready. Print the clean invoice preview or download the text summary.';
  }

  function decodeBase64Url(value) {
    const base64 = value.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
    const binary = atob(padded);
    const bytes = Uint8Array.from(binary, character => character.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  }

  function handleJwt(form, section) {
    const token = textValue(form, 'token');
    const parts = token.split('.');
    if (parts.length !== 3 || !parts[0] || !parts[1]) throw new Error('A JWT must contain three dot-separated sections.');
    let header;
    let payload;
    try {
      header = JSON.parse(decodeBase64Url(parts[0]));
      payload = JSON.parse(decodeBase64Url(parts[1]));
    } catch (error) {
      throw new Error(`Could not decode JWT JSON: ${error.message}`);
    }
    const now = Math.floor(Date.now() / 1000);
    const expiry = Number(payload.exp);
    const status = Number.isFinite(expiry) ? expiry <= now ? 'Expired' : `Expires ${new Date(expiry * 1000).toLocaleString()}` : 'No exp claim';
    const text = `HEADER\n${JSON.stringify(header, null, 2)}\n\nPAYLOAD\n${JSON.stringify(payload, null, 2)}\n\nTOKEN STATUS\n${status}\n\nSignature: ${parts[2] ? 'present but not verified' : 'missing'}`;
    return setTextResult(section, text, 'jwt-decoded.txt', 'Decoded locally. Signature is not verified.');
  }

  function explainCronField(expression, name, min, max) {
    if (expression === '*') return `${name}: every value (${min}–${max})`;
    const step = /^\*[/](\d+)$/.exec(expression);
    if (step) {
      const value = Number(step[1]);
      if (value < 1) throw new Error(`Cron ${name} step must be positive.`);
      return `${name}: every ${value} ${name.toLowerCase()}`;
    }
    const range = /^(\d+)-(\d+)$/.exec(expression);
    if (range) {
      const start = Number(range[1]);
      const end = Number(range[2]);
      if (start < min || end > max || start > end) throw new Error(`Cron ${name} range must be between ${min} and ${max}.`);
      return `${name}: ${start} through ${end}`;
    }
    const values = expression.split(',').map(value => Number(value));
    if (!values.length || values.some(value => !Number.isInteger(value) || value < min || value > max)) {
      throw new Error(`Cron ${name} must use *, a value, a list, a range, or */step within ${min}–${max}.`);
    }
    return `${name}: ${values.join(', ')}`;
  }

  function handleRegexCron(form, section) {
    const pattern = textValue(form, 'pattern');
    const flags = textValue(form, 'flags').replace(/[^dgimsuvy]/g, '');
    const input = field(form, 'text').value;
    const cron = textValue(form, 'cron');
    const lines = [];
    if (pattern) {
      try {
        const regex = new RegExp(pattern, flags.includes('g') ? flags : `${flags}g`);
        const matches = Array.from(input.matchAll(regex)).slice(0, 100);
        lines.push(`REGEX\n/${pattern}/${flags || 'g'}\nMatches: ${matches.length}`);
        matches.forEach((match, index) => {
          lines.push(`${index + 1}. [${match.index}] ${JSON.stringify(match[0])}${match.length > 1 ? ` · groups: ${JSON.stringify(match.slice(1))}` : ''}`);
        });
        if (!matches.length) lines.push('No matches found.');
      } catch (error) {
        throw new Error(`Invalid regular expression: ${error.message}`);
      }
    }
    if (cron) {
      const fields = cron.split(/\s+/);
      if (fields.length !== 5) throw new Error('Cron explanation expects exactly five fields: minute hour day-of-month month day-of-week.');
      lines.push('', 'CRON (common five-field syntax)');
      lines.push(explainCronField(fields[0], 'Minute', 0, 59));
      lines.push(explainCronField(fields[1], 'Hour', 0, 23));
      lines.push(explainCronField(fields[2], 'Day of month', 1, 31));
      lines.push(explainCronField(fields[3], 'Month', 1, 12));
      lines.push(explainCronField(fields[4], 'Day of week', 0, 7));
      lines.push('Note: some schedulers differ on day-of-week numbering and advanced syntax.');
    }
    return setTextResult(section, lines.join('\n') || 'Enter a regex pattern, test text, or cron schedule.', 'regex-cron-results.txt');
  }

  function addPrivacyBadges() {
    const serverProcessedFiles = new Set(['tool-ai-speech-to-text']);
    document.querySelectorAll('.tool-section').forEach(section => {
      if (serverProcessedFiles.has(section.id) || section.querySelector('.offline-tool-badge')) return;
      if (!section.querySelector('input[type="file"], audio, video')) return;
      const badge = document.createElement('span');
      badge.className = 'offline-tool-badge';
      badge.textContent = '🔒 100% Client-Side Privacy — Files stay on your device';
      section.querySelector('.page-header')?.appendChild(badge);
    });
  }

  function setRegion(mode) {
    const defaultCurrency = mode === 'india' ? 'INR' : 'USD';
    document.querySelectorAll('#tool-global-invoice select[name="currency"], #tool-sponsor-rate select[name="currency"]').forEach(select => {
      if (!select.dataset.userSelected) select.value = defaultCurrency;
    });
  }

  function prepare(tools) {
    const main = document.querySelector('main.main');
    if (!main) throw new Error('Could not find the main tool workspace.');
    tools.filter(tool => tool.action === 'global-tool').forEach(tool => {
      if (!document.getElementById(`tool-${tool.id}`)) main.appendChild(createSection(tool));
    });
    addPrivacyBadges();
  }

  window.StudioBoxGlobalTools = { prepare, setRegion, renderVisualComparison };
})();
