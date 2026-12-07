(function () {
  const HISTORY_KEY = 'StudioBox-ai-history-v1';
  const HISTORY_LIMIT = 10;
  const attachments = new WeakMap();
  const activeRuns = new WeakMap();

  const staticTools = {
    'tool-ai-pdf-summary': {
      outputId: 'aiSummaryOutput', statusId: 'aiSummaryStatus',
      examples: [
        { label: 'Meeting notes', fields: { aiSummaryInput: 'Summarize these project meeting notes into decisions, owners, and next steps: The team approved the new onboarding flow. Maya will prepare copy by Friday. Engineering will estimate the analytics update next Monday.' } },
        { label: 'Research brief', fields: { aiSummaryInput: 'Summarize the main claim, supporting evidence, limitations, and open questions in a research brief about urban tree cover and summer temperatures.' } },
        { label: 'Policy document', fields: { aiSummaryInput: 'Summarize a workplace remote-work policy for employees. Highlight eligibility, approval steps, equipment rules, and any details that are not specified.' } }
      ]
    },
    'tool-ai-pdf-translate': {
      outputId: 'pdfTranslateOutput', statusId: 'pdfTranslateStatus',
      examples: [
        { label: 'Translate to Spanish', fields: { pdfTranslateLanguage: 'Spanish', pdfTranslateInput: 'Please translate this document excerpt while preserving its headings and paragraph breaks.' } },
        { label: 'Translate to French', fields: { pdfTranslateLanguage: 'French', pdfTranslateInput: 'Please translate this document excerpt while preserving its headings and paragraph breaks.' } },
        { label: 'Translate to Hindi', fields: { pdfTranslateLanguage: 'Hindi', pdfTranslateInput: 'Please translate this document excerpt while preserving its headings and paragraph breaks.' } }
      ]
    },
    'tool-ai-speech-to-text': {
      outputId: 'aiSpeechOutput', statusId: 'aiSpeechStatus',
      examples: [
        { label: 'English interview', note: 'Upload a short, clear English interview clip to try this example.' },
        { label: 'Hindi voice memo', fields: { aiSpeechLanguage: 'Hindi' }, note: 'Upload a short Hindi voice memo to try this example.' },
        { label: 'Mixed-language clip', fields: { aiSpeechLanguage: 'Auto-detect' }, note: 'Upload a short clip with clearly spoken language to try this example.' }
      ]
    },
    'tool-ai-youtube-seo': {
      outputId: 'aiYoutubeOutput', statusId: 'aiYoutubeStatus',
      examples: [
        { label: 'Personal budgeting', fields: { aiYoutubeTopic: 'A beginner guide to building a monthly budget', aiYoutubeAudience: 'First-time savers', aiYoutubeDetails: 'Simple categories, an emergency fund, and a weekly review', aiYoutubeLanguage: 'English' } },
        { label: 'Home cooking', fields: { aiYoutubeTopic: 'Three easy weeknight vegetarian dinners', aiYoutubeAudience: 'Busy students', aiYoutubeDetails: 'Affordable ingredients, under 30 minutes, one-pan cleanup', aiYoutubeLanguage: 'English' } },
        { label: 'Study tips', fields: { aiYoutubeTopic: 'How to plan a focused study week', aiYoutubeAudience: 'University students', aiYoutubeDetails: 'Realistic breaks, active recall, and a simple weekly schedule', aiYoutubeLanguage: 'Hinglish' } }
      ]
    },
    'tool-ai-script-writer': {
      outputId: 'aiScriptOutput', statusId: 'aiScriptStatus',
      examples: [
        { label: 'Kitchen tip', fields: { aiScriptTopic: 'A simple way to keep herbs fresh for longer', aiScriptAudience: 'First-time home cooks', aiScriptTone: 'Educational' } },
        { label: 'Myth bust', fields: { aiScriptTopic: 'One common misconception about saving money', aiScriptAudience: 'Young professionals', aiScriptTone: 'Conversational' } },
        { label: 'Quick tutorial', fields: { aiScriptTopic: 'Organize a desk in five minutes using items you already have', aiScriptAudience: 'Remote workers', aiScriptTone: 'Energetic' } }
      ]
    },
    'tool-ai-email-writer': {
      outputId: 'aiEmailOutput', statusId: 'aiEmailStatus',
      examples: [
        { label: 'Meeting follow-up', fields: { aiEmailNotes: 'Thank Jordan for the project review. Confirm that I will send the revised timeline by Thursday. Ask if they can share the latest usage figures.' } },
        { label: 'Schedule request', fields: { aiEmailNotes: 'Ask Priya whether we can move our Tuesday check-in to Wednesday afternoon. Mention that I am flexible after 2 pm.' } },
        { label: 'Polite reminder', fields: { aiEmailNotes: 'Remind the design team that feedback on the draft is due Friday. Keep the tone supportive and mention that comments in the shared document are easiest to track.' } }
      ]
    },
    'tool-ai-contract-review': {
      outputId: 'aiContractOutput', statusId: 'aiContractStatus',
      examples: [
        { label: 'Service agreement', fields: { aiContractText: 'Example clause: Either party may terminate this agreement with 30 days written notice. Fees paid for the current month are non-refundable. The provider may update service features with reasonable notice.' } },
        { label: 'Renewal clause', fields: { aiContractText: 'Example clause: This agreement renews automatically for successive 12-month terms unless either party gives written notice at least 60 days before the current term ends.' } },
        { label: 'Payment terms', fields: { aiContractText: 'Example clause: Invoices are due within 15 days. Late balances may accrue interest at 1% per month where permitted by applicable law. Disputed amounts should be raised in writing.' } }
      ]
    },
    'tool-ai-data-analyst': {
      outputId: 'aiDataAnalysisOutput', statusId: 'aiDataAnalysisStatus',
      examples: [
        { label: 'Sales snapshot', fields: { aiDataAnalysisInput: 'Quarterly sales: Q1 120 units, Q2 138 units, Q3 131 units, Q4 156 units. Marketing spend: $8k, $9k, $8.5k, $10k. No channel-level data is available.' } },
        { label: 'Customer feedback', fields: { aiDataAnalysisInput: 'Feedback themes: 18 mention fast setup, 12 request better export options, 9 report confusing pricing, and 7 ask for more keyboard shortcuts. Sample size and collection dates were not recorded.' } },
        { label: 'Support trends', fields: { aiDataAnalysisInput: 'Support tickets by week: 42, 38, 51, 49. Of the latest 49 tickets, 16 concerned login, 11 billing, 8 exports, and the rest were varied questions.' } }
      ]
    },
    'tool-ai-status-report': {
      outputId: 'aiStatusReportOutput', statusId: 'aiStatusReportStatus',
      examples: [
        { label: 'Product update', fields: { aiStatusCompleted: 'Finished usability testing with 8 participants; documented 14 issues.', aiStatusProgress: 'The onboarding copy revision is in progress; target review is next Wednesday.', aiStatusBlockers: 'Waiting for analytics access from the data team.' } },
        { label: 'Client project', fields: { aiStatusCompleted: 'Delivered the first draft and incorporated client feedback.', aiStatusProgress: 'Preparing the final assets for review on Friday.', aiStatusBlockers: '' } },
        { label: 'Weekly team report', fields: { aiStatusCompleted: 'Closed 6 support improvements and updated the internal runbook.', aiStatusProgress: 'Two accessibility fixes are under review.', aiStatusBlockers: 'Need a decision on the release date.' } }
      ]
    },
    'tool-ai-company-notice': {
      outputId: 'aiCompanyNoticeOutput', statusId: 'aiCompanyNoticeStatus',
      examples: [
        { label: 'Office hours', fields: { aiNoticeTopic: 'Updated office access hours', aiNoticeDate: '2026-07-01', aiNoticeRules: 'The office opens at 8:00 am and closes at 6:00 pm on weekdays. Employees should use their existing access cards. Contact Facilities for access issues.' } },
        { label: 'Maintenance notice', fields: { aiNoticeTopic: 'Scheduled network maintenance', aiNoticeDate: '2026-08-15', aiNoticeRules: 'Network maintenance is planned for Saturday from 10:00 pm to midnight. VPN access may be interrupted. Save work beforehand and contact IT for urgent issues.' } },
        { label: 'Holiday reminder', fields: { aiNoticeTopic: 'Public holiday schedule reminder', aiNoticeDate: '2026-10-02', aiNoticeRules: 'The office will be closed on the effective date. Teams with customer coverage should confirm their rota with their manager.' } }
      ]
    },
    'tool-ai-data-extractor': {
      outputId: 'aiDataExtractorOutput', statusId: 'aiDataExtractorStatus',
      examples: [
        { label: 'Task notes', fields: { aiDataExtractorInput: 'Mina will review the launch checklist by June 12. The design review is assigned to Alex for June 14. Budget approval is still pending.' } },
        { label: 'Order notes', fields: { aiDataExtractorInput: 'Invoice INV-204 from Northwind Studio is $840, due 2026-09-10. Contact billing@example.com. Status: awaiting payment.' } },
        { label: 'Contact list', fields: { aiDataExtractorInput: 'Priya Shah, project lead, priya@example.com. Omar Khan, reviewer, due date not provided. The launch task is in progress.' } }
      ]
    }
  };

  const globalExamples = {
    'subtitle-editor': [
      { label: 'Translate to English', fields: { language: 'English', format: 'srt' }, note: 'Choose a subtitle file, then review the timing and translated text.' },
      { label: 'Translate to Hindi', fields: { language: 'Hindi', format: 'vtt' }, note: 'Choose a subtitle file, then review the timing and translated text.' },
      { label: 'Keep original language', fields: { language: '', format: 'srt' }, note: 'Choose a subtitle file to clean timestamps and export it as SRT.' }
    ],
    'ai-resume-tailor': [
      { label: 'Product manager role', fields: { job: 'Product Manager: lead discovery, define roadmaps, partner with design and engineering, and use product analytics.', resume: 'Product analyst, 2022–present. Worked with design and engineering to improve onboarding. Built weekly product reports and interviewed customers.' } },
      { label: 'Customer success role', fields: { job: 'Customer Success Manager: onboard business customers, understand goals, coordinate issue resolution, and support renewals.', resume: 'Account coordinator, 2021–present. Managed customer onboarding schedules, documented recurring questions, and coordinated resolutions with internal teams.' } },
      { label: 'Software engineer role', fields: { job: 'Frontend Engineer: build accessible web interfaces, collaborate in code reviews, and maintain reliable tests.', resume: 'Web developer. Built responsive interfaces with JavaScript and CSS, fixed UI defects, and added component tests with the product team.' } }
    ],
    'ai-meeting-actions': [
      { label: 'Project review', fields: { transcript: 'Maya: We agreed to move the launch review to next Thursday. Omar will update the checklist by Tuesday. The analytics estimate is still open; Priya will ask engineering and report back. No final launch date yet.' } },
      { label: 'Client check-in', fields: { transcript: 'Client asked for a revised mockup. Alex will share it Friday. We discussed the budget but did not make a decision. Next check-in is the 18th; no time was set.' } },
      { label: 'Team planning', fields: { transcript: 'The team approved the documentation sprint. Sam owns the API guide, due May 10. Riley will review accessibility notes; no deadline specified. We need to confirm who covers support next week.' } }
    ],
    'ai-outreach-writer': [
      { label: 'Friendly introduction', fields: { prospect: 'Operations director at a 40-person design agency. They recently hired two coordinators.', offer: 'A scheduling tool that helps small teams organize recurring client check-ins.', channel: 'email', tone: 'friendly' } },
      { label: 'Executive LinkedIn note', fields: { prospect: 'VP of Finance at a mid-sized software company. Publicly shared a post about simplifying vendor workflows.', offer: 'A service that consolidates vendor invoice approvals and reporting.', channel: 'linkedin', tone: 'executive' } },
      { label: 'Direct B2B message', fields: { prospect: 'People operations lead at a remote-first company with distributed teams.', offer: 'An onboarding checklist platform that helps managers track first-week tasks.', channel: 'email', tone: 'direct' } }
    ]
  };

  function escapeHTML(value) {
    return value.replace(/[&<>"']/g, character => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[character]);
  }

  function inlineMarkdown(value) {
    return escapeHTML(value)
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, '$1<em>$2</em>')
      .replace(/`([^`]+)`/g, '<code>$1</code>');
  }

  function renderMarkdown(markdown) {
    const lines = markdown.replace(/\r\n?/g, '\n').split('\n');
    const blocks = [];
    let paragraph = [];
    let listType = '';
    let listItems = [];
    const flushParagraph = () => {
      if (paragraph.length) blocks.push(`<p>${paragraph.map(inlineMarkdown).join('<br>')}</p>`);
      paragraph = [];
    };
    const flushList = () => {
      if (listItems.length) blocks.push(`<${listType}>${listItems.map(item => `<li>${inlineMarkdown(item)}</li>`).join('')}</${listType}>`);
      listType = '';
      listItems = [];
    };
    lines.forEach(line => {
      const heading = /^(#{1,3})\s+(.+)$/.exec(line);
      const bullet = /^\s*[-*]\s+(.+)$/.exec(line);
      const ordered = /^\s*\d+[.)]\s+(.+)$/.exec(line);
      if (heading) {
        flushParagraph();
        flushList();
        const level = Math.min(3, heading[1].length + 1);
        blocks.push(`<h${level}>${inlineMarkdown(heading[2])}</h${level}>`);
      } else if (bullet || ordered) {
        flushParagraph();
        const nextType = bullet ? 'ul' : 'ol';
        if (listType && listType !== nextType) flushList();
        listType = nextType;
        listItems.push((bullet || ordered)[1]);
      } else if (!line.trim()) {
        flushParagraph();
        flushList();
      } else {
        flushList();
        paragraph.push(line);
      }
    });
    flushParagraph();
    flushList();
    return blocks.join('');
  }

  function readHistory() {
    try {
      const history = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
      return Array.isArray(history) ? history.filter(item => item && typeof item.text === 'string').slice(0, HISTORY_LIMIT) : [];
    } catch (error) {
      console.warn('Could not read local AI history.', error);
      return [];
    }
  }

  function saveHistory(entry, state) {
    try {
      const history = [entry, ...readHistory()].slice(0, HISTORY_LIMIT);
      localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
      renderHistory(state, history);
      return true;
    } catch (error) {
      console.error('Could not save local AI history.', error);
      state.status.textContent = 'The response is ready, but local history could not be saved.';
      return false;
    }
  }

  function applyPreferences(prompt, state) {
    const settings = state.controls;
    if (!settings) return prompt;
    const languageInput = state.section.querySelector('#aiSpeechLanguage, #aiYoutubeLanguage, [name="language"]');
    const sourceLanguage = ['English', 'Hindi', 'Hinglish'].find(value => value.toLowerCase() === languageInput?.value.trim().toLowerCase());
    const outputLanguage = settings.languageTouched ? settings.language : sourceLanguage || settings.language;
    const instructions = [
      `Tone: ${settings.tone}.`,
      `Length: ${settings.length}.`,
      `Output language: ${outputLanguage}.`,
      'These selections take precedence over conflicting general style instructions earlier in the prompt; retain task-specific formats and explicit factual limits. Preserve supplied facts, do not invent details, and use clear headings and concise bullet points when suitable.'
    ];
    if (settings.enhanced) {
      instructions.push('Prompt enhancement is enabled: clarify the objective, organize the response for practical use, state assumptions explicitly, and flag missing information instead of guessing.');
    }
    return `${prompt}\n\nOUTPUT PREFERENCES:\n${instructions.join('\n')}`;
  }

  function setStatus(state, message, error) {
    state.status.textContent = message;
    state.status.classList.toggle('error', Boolean(error));
  }

  function textForDownload(text, extension) {
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.href = url;
    link.download = `${stateSafeName(extension.title)}.${extension.ext}`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 30000);
  }

  function stateSafeName(value) {
    return String(value || 'ai-response').normalize('NFKD').replace(/[^\w-]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase() || 'ai-response';
  }

  function addActionButton(container, text, action) {
    const button = document.createElement('button');
    button.className = 'btn-secondary ai-result-action';
    button.type = 'button';
    button.textContent = text;
    button.addEventListener('click', action);
    container.appendChild(button);
    return button;
  }

  function renderHistory(state, history) {
    const list = state.historyList;
    list.replaceChildren();
    if (!history.length) {
      const empty = document.createElement('p');
      empty.className = 'ai-history-empty';
      empty.textContent = 'Your recent responses will appear here. History stays in this browser.';
      list.appendChild(empty);
      return;
    }
    history.forEach(entry => {
      const button = document.createElement('button');
      button.className = 'ai-history-item';
      button.type = 'button';
      button.textContent = `${entry.title} · ${new Date(entry.createdAt).toLocaleString()}`;
      button.addEventListener('click', () => {
        const targetSection = document.getElementById(entry.sectionId);
        const targetState = targetSection && (attachments.get(targetSection) || attach(targetSection));
        if (!targetState) return;
        if (targetSection !== state.section) {
          window.switchTool?.(entry.sectionId.replace(/^tool-/, ''));
        }
        targetState.lastPrompt = entry.prompt || '';
        targetState.lastOptions = entry.needsFile ? null : targetState.options;
        displayResult(targetState, entry.text, false);
      });
      list.appendChild(button);
    });
  }

  function updateCredits(state) {
    const membership = window.StudioBoxMembership;
    if (!membership) {
      state.credit.textContent = 'AI credits unavailable';
      return;
    }
    const remaining = membership.remainingCredits();
    state.credit.textContent = Number.isFinite(remaining) ? `${remaining}/5 Free Credits` : 'Unlimited AI · Pro';
    state.credit.setAttribute('aria-label', state.credit.textContent);
  }

  function displayResult(state, text, animate) {
    state.result.hidden = false;
    state.body.classList.remove('is-loading', 'is-typing');
    state.body.classList.toggle('is-error', false);
    state.body.setAttribute('aria-busy', 'false');
    state.stopButton.hidden = !animate;
    state.rawOutput.value = text;
    if (!animate) {
      state.body.innerHTML = renderMarkdown(text);
      return Promise.resolve();
    }
    state.body.classList.add('is-typing');
    state.body.textContent = '';
    const chunkSize = Math.max(1, Math.ceil(text.length / 100));
    const wait = text.length > 12000 ? 4 : 12;
    return new Promise(resolve => {
      let position = 0;
      const typeNext = () => {
        if (state.stopAnimation) position = text.length;
        position = Math.min(text.length, position + chunkSize);
        state.body.textContent = text.slice(0, position);
        if (position < text.length) {
          window.setTimeout(typeNext, wait);
          return;
        }
        state.body.classList.remove('is-typing');
        state.body.innerHTML = renderMarkdown(text);
        state.stopAnimation = false;
        state.stopButton.hidden = true;
        resolve();
      };
      typeNext();
    });
  }

  function createResultCard(state) {
    const card = document.createElement('section');
    card.className = 'ai-result-card';
    card.hidden = true;
    const heading = document.createElement('div');
    heading.className = 'ai-result-heading';
    const title = document.createElement('h2');
    title.textContent = 'AI response';
    heading.appendChild(title);
    const body = document.createElement('div');
    body.className = 'ai-result-body';
    body.setAttribute('aria-live', 'polite');
    body.setAttribute('aria-busy', 'false');
    const actions = document.createElement('div');
    actions.className = 'ai-result-actions';
    const stopButton = addActionButton(actions, 'Stop generating', () => {
      const active = activeRuns.get(state.section);
      state.stopAnimation = true;
      if (active) active.controller.abort();
      else state.stopButton.textContent = 'Show full response';
    });
    stopButton.classList.add('ai-stop-button');
    stopButton.hidden = true;
    addActionButton(actions, 'Copy', async () => {
      try {
        await navigator.clipboard.writeText(state.rawOutput.value);
        setStatus(state, 'Copied the response to your clipboard.');
      } catch (error) {
        console.warn('Could not copy the AI response.', error);
        setStatus(state, 'Clipboard access is unavailable in this browser.', true);
      }
    });
    addActionButton(actions, 'Download .txt', () => textForDownload(state.rawOutput.value, { title: state.title, ext: 'txt' }));
    addActionButton(actions, 'Download .md', () => textForDownload(state.rawOutput.value, { title: state.title, ext: 'md' }));
    addActionButton(actions, 'Regenerate', () => {
      if (!state.lastPrompt) return;
      if (state.lastOptions === null) {
        setStatus(state, 'Re-select the source media before regenerating this saved response.', true);
        return;
      }
      run(state.lastPrompt, state.lastOptions || state.options);
    });
    const refine = document.createElement('details');
    refine.className = 'ai-refine-menu';
    const refineSummary = document.createElement('summary');
    refineSummary.textContent = 'Refine output';
    refine.appendChild(refineSummary);
    [
      ['Make it shorter', 'Make the response shorter while preserving the most useful facts and structure.'],
      ['Make it punchier', 'Make the response more direct, vivid, and concise without adding claims.'],
      ['Translate to Hindi', 'Translate the response into natural Hindi while preserving names, facts, and formatting.']
    ].forEach(([label, instruction]) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = label;
      button.addEventListener('click', () => {
        refine.open = false;
        if (label === 'Translate to Hindi') {
          state.controls.language = 'Hindi';
          state.controls.languageTouched = true;
          state.languagePills?.forEach((pill, language) => pill.setAttribute('aria-pressed', String(language === 'Hindi')));
        }
        const prompt = `Refine the following previous response. Apply this instruction: ${instruction}\n\nOriginal task:\n${state.lastPrompt || ''}\n\nResponse to refine:\n${state.rawOutput.value}`;
        run(prompt, { ...state.options, fileData: null });
      });
      refine.appendChild(button);
    });
    actions.appendChild(refine);
    card.append(heading, body, actions);
    state.status.after(card);
    state.result = card;
    state.body = body;
    state.stopButton = stopButton;
  }

  function createControls(state, examples) {
    const wrapper = document.createElement('section');
    wrapper.className = 'ai-experience-controls';
    wrapper.setAttribute('aria-label', 'AI writing preferences');
    const title = document.createElement('div');
    title.className = 'ai-controls-heading';
    const heading = document.createElement('strong');
    heading.textContent = 'Customize your response';
    const credit = document.createElement('span');
    credit.className = 'ai-credit-badge';
    state.credit = credit;
    updateCredits(state);
    title.append(heading, credit);
    wrapper.appendChild(title);

    const languageInput = state.section.querySelector('#aiSpeechLanguage, #aiYoutubeLanguage, [name="language"]');
    const languagePreference = ['English', 'Hindi', 'Hinglish'].find(value => value.toLowerCase() === languageInput?.value.trim().toLowerCase()) || 'English';
    state.controls = { tone: 'Professional', length: 'Medium', language: languagePreference, enhanced: false };
    const groups = [
      ['Tone', 'tone', ['Professional', 'Casual', 'Viral/Catchy', 'Persuasive', 'Academic']],
      ['Length', 'length', ['Short', 'Medium', 'Detailed']],
      ['Output language', 'language', ['English', 'Hindi', 'Hinglish']]
    ];
    const languagePills = new Map();
    groups.forEach(([label, key, values]) => {
      const group = document.createElement('div');
      group.className = 'ai-choice-group';
      group.setAttribute('role', 'group');
      group.setAttribute('aria-label', label);
      const groupLabel = document.createElement('span');
      groupLabel.className = 'ai-choice-label';
      groupLabel.textContent = label;
      const choices = document.createElement('div');
      choices.className = 'ai-choice-pills';
      values.forEach((value, index) => {
        const button = document.createElement('button');
        button.className = 'ai-choice-pill';
        button.type = 'button';
        button.textContent = value;
        button.setAttribute('aria-pressed', String(value === state.controls[key]));
        if (key === 'language') languagePills.set(value, button);
        button.addEventListener('click', () => {
          state.controls[key] = value;
          if (key === 'language') state.controls.languageTouched = true;
          choices.querySelectorAll('button').forEach(choice => choice.setAttribute('aria-pressed', String(choice === button)));
        });
        choices.appendChild(button);
      });
      group.append(groupLabel, choices);
      wrapper.appendChild(group);
    });
    state.languagePills = languagePills;
    languageInput?.addEventListener('change', () => {
      if (state.controls.languageTouched) return;
      const selectedLanguage = ['English', 'Hindi', 'Hinglish'].find(value => value.toLowerCase() === languageInput.value.trim().toLowerCase());
      if (!selectedLanguage) return;
      state.controls.language = selectedLanguage;
      languagePills.forEach((button, value) => button.setAttribute('aria-pressed', String(value === selectedLanguage)));
    });

    const enhance = document.createElement('button');
    enhance.className = 'btn-secondary ai-enhance-button';
    enhance.type = 'button';
    enhance.textContent = '✨ Enhance My Prompt';
    enhance.setAttribute('aria-pressed', 'false');
    enhance.title = 'Adds clear structure, practical output guidance, and safeguards without changing your source text.';
    enhance.addEventListener('click', () => {
      state.controls.enhanced = !state.controls.enhanced;
      enhance.setAttribute('aria-pressed', String(state.controls.enhanced));
      enhance.textContent = state.controls.enhanced ? '✨ Prompt enhancement on' : '✨ Enhance My Prompt';
    });
    wrapper.appendChild(enhance);

    if (examples.length) {
      const exampleDetails = document.createElement('details');
      exampleDetails.className = 'ai-examples';
      const summary = document.createElement('summary');
      summary.textContent = 'Example prompts';
      const buttons = document.createElement('div');
      buttons.className = 'ai-example-buttons';
      examples.forEach(example => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'ai-example-button';
        button.textContent = example.label;
        button.addEventListener('click', () => {
          Object.entries(example.fields || {}).forEach(([key, value]) => {
            const control = Array.from(state.section.querySelectorAll('input, textarea, select'))
              .find(item => item.id === key || item.name === key);
            if (!control) return;
            control.value = value;
            control.dispatchEvent(new Event('input', { bubbles: true }));
            control.dispatchEvent(new Event('change', { bubbles: true }));
          });
          if (example.note) setStatus(state, example.note);
          else setStatus(state, 'Example added. Review and edit the inputs before generating.');
          state.section.querySelector('textarea:not([readonly])')?.focus({ preventScroll: true });
        });
        buttons.appendChild(button);
      });
      exampleDetails.append(summary, buttons);
      wrapper.appendChild(exampleDetails);
    }

    const historyDetails = document.createElement('details');
    historyDetails.className = 'ai-history';
    const historySummary = document.createElement('summary');
    historySummary.textContent = 'Recent generations';
    const historyList = document.createElement('div');
    historyList.className = 'ai-history-list';
    const historyNote = document.createElement('p');
    historyNote.className = 'ai-history-empty';
    historyNote.textContent = 'Up to 10 recent responses are saved only in this browser.';
    historyDetails.append(historySummary, historyNote, historyList);
    const clearHistory = document.createElement('button');
    clearHistory.type = 'button';
    clearHistory.className = 'ai-history-clear';
    clearHistory.textContent = 'Clear all history';
    clearHistory.addEventListener('click', () => {
      try {
        localStorage.removeItem(HISTORY_KEY);
        renderHistory(state, []);
        setStatus(state, 'Recent generations cleared from this device.');
      } catch (error) {
        console.error('Could not clear local AI history.', error);
        setStatus(state, 'Could not clear local history in this browser.', true);
      }
    });
    historyDetails.appendChild(clearHistory);
    wrapper.appendChild(historyDetails);
    state.historyList = historyList;
    renderHistory(state, readHistory());
    state.section.querySelector('.ai-credit-badge')?.remove();
    const form = state.section.querySelector('form');
    const primary = form?.querySelector('[type="submit"]') || Array.from(state.section.querySelectorAll('.btn-primary')).find(button => !/upgrade|membership/i.test(button.textContent));
    if (primary) primary.before(wrapper);
    else state.status.before(wrapper);
    state.controlsWrapper = wrapper;
  }

  function attach(section, options) {
    if (!section) return null;
    const existing = attachments.get(section);
    if (existing) return existing;
    const outputId = options?.outputId || '';
    const rawOutput = outputId ? document.getElementById(outputId) : section.querySelector('[data-output="text"]');
    const status = options?.statusId ? document.getElementById(options.statusId) : section.querySelector('.tool-status');
    if (!status) return null;
    const state = {
      section,
      rawOutput,
      status,
      title: section.querySelector('.page-title')?.textContent.trim() || section.dataset.globalTool || 'AI response',
      outputId: rawOutput?.id || '',
      statusId: status.id || '',
      options: { section, outputId: rawOutput?.id || '', statusId: status.id || '' },
      lastPrompt: '',
      stopAnimation: false
    };
    if (rawOutput) {
      const field = rawOutput.closest('.field');
      if (field) field.classList.add('ai-raw-output');
      rawOutput.classList.add('ai-raw-output');
      section.querySelectorAll(`button[onclick*="${rawOutput.id}"]`).forEach(button => button.classList.add('ai-raw-output'));
      createResultCard(state);
    }
    const id = section.dataset.globalTool || section.id.replace(/^tool-/, '');
    const examples = options?.examples || staticTools[section.id]?.examples || globalExamples[id] || [];
    createControls(state, examples);
    window.addEventListener('StudioBoxMembershipChanged', () => updateCredits(state));
    attachments.set(section, state);
    return state;
  }

  function checkCredits() {
    const membership = window.StudioBoxMembership;
    if (!membership) return { allowed: true };
    const remaining = membership.remainingCredits();
    if (remaining > 0) return { allowed: true };
    const message = 'You have used all 5 free AI credits for today. Upgrade to Pro for unlimited AI tools.';
    window.openProModal?.();
    return { allowed: false, message };
  }

  async function commitCredit(state) {
    const membership = window.StudioBoxMembership;
    if (!membership) return { allowed: true };
    const result = await membership.consumeAI();
    updateCredits(state);
    if (!result.allowed) {
      const message = result.message || 'No AI credits are available right now.';
      if (membership.remainingCredits() <= 0) window.openProModal?.();
      throw new Error(message);
    }
    return result;
  }

  async function request(prompt, options) {
    const section = options?.section;
    const state = attachments.get(section) || attach(section, options);
    if (!state) throw new Error('The AI workspace is not ready yet.');
    if (activeRuns.has(section)) throw new Error('A response is already generating. Stop it before starting another.');
    const creditCheck = checkCredits();
    if (!creditCheck.allowed) {
      setStatus(state, creditCheck.message, true);
      throw new Error(creditCheck.message);
    }
    const controller = new AbortController();
    const active = { controller, timedOut: false };
    const generateButton = state.section.querySelector('form [type="submit"]')
      || Array.from(state.section.querySelectorAll('.btn-primary')).find(button => !/upgrade|membership/i.test(button.textContent));
    const wasDisabled = generateButton?.disabled || false;
    if (generateButton) generateButton.disabled = true;
    const timeout = window.setTimeout(() => {
      active.timedOut = true;
      controller.abort();
    }, 60000);
    activeRuns.set(section, active);
    state.stopAnimation = false;
    state.stopButton.hidden = false;
    state.stopButton.textContent = 'Stop generating';
    state.result.hidden = false;
    state.body.classList.remove('is-error', 'is-typing');
    state.body.classList.add('is-loading');
    state.body.setAttribute('aria-busy', 'true');
    state.body.innerHTML = '<div class="ai-skeleton" aria-label="Preparing your response"><span></span><span></span><span></span></div>';
    setStatus(state, 'Generating your response…');
    const generationPrompt = applyPreferences(prompt, state);
    try {
      const response = await fetch('/api/gemini', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: generationPrompt, fileData: options?.fileData || null }),
        signal: controller.signal
      });
      let result;
      try {
        result = await response.json();
      } catch {
        throw new Error('StudioBox AI is temporarily unavailable. Please try again in a little while.');
      }
      if (!response.ok) {
        const message = response.status === 404
          ? 'StudioBox AI is temporarily unavailable. Please try again in a little while.'
          : result?.error || 'StudioBox AI could not finish this request. Please try again in a little while.';
        throw new Error(message);
      }
      if (typeof result?.text !== 'string' || !result.text.trim()) throw new Error('The AI service returned an empty response. Please try again.');
      const text = result.text.trim();
      const credit = await commitCredit(state);
      state.lastPrompt = prompt;
      state.lastOptions = { ...options, section, outputId: state.outputId, statusId: state.statusId };
      const entry = {
        sectionId: section.id,
        title: state.title,
        text,
        prompt,
        needsFile: Boolean(options?.fileData),
        createdAt: new Date().toISOString()
      };
      const historySaved = saveHistory(entry, state);
      state.body.classList.remove('is-loading');
      await displayResult(state, text, true);
      setStatus(state, historySaved
        ? 'Response ready. Review it before sharing.'
        : 'Response ready, but local history could not be saved.', !historySaved);
      if (Number.isFinite(credit.remaining) && credit.remaining === 0) window.openProModal?.();
      return { text, mode: 'gemini', remainingCredits: credit.remaining };
    } catch (error) {
      state.body.classList.remove('is-loading', 'is-typing');
      state.body.classList.toggle('is-error', true);
      state.body.setAttribute('aria-busy', 'false');
      if (error.name === 'AbortError') {
        const message = active.timedOut ? 'The AI request timed out. No credit was used.' : 'Generation stopped. No credit was used.';
        setStatus(state, message, true);
        state.result.hidden = true;
        throw new Error(message);
      }
      setStatus(state, error.message || 'The AI request failed. Please try again.', true);
      state.result.hidden = true;
      throw error;
    } finally {
      window.clearTimeout(timeout);
      activeRuns.delete(section);
      state.stopButton.hidden = true;
      if (generateButton && !wasDisabled) generateButton.disabled = false;
    }
  }

  function run(prompt, options) {
    return request(prompt, options).catch(error => {
      if (error.message !== 'Generation stopped.') console.error('StudioBox AI action did not complete.', error);
      return null;
    });
  }

  function attachStaticTools() {
    Object.entries(staticTools).forEach(([id, options]) => attach(document.getElementById(id), options));
  }

  window.StudioBoxAI = { attach, request, checkCredits, commitCredit };
  window.addEventListener('DOMContentLoaded', attachStaticTools, { once: true });
})();
