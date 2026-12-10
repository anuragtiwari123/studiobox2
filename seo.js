(function () {
  const config = window.StudioBoxConfig || {};
  const configuredUrl = String(config.siteUrl || '').trim();
  const origin = configuredUrl || (['http:', 'https:'].includes(window.location.protocol) ? window.location.origin : '');
  if (!origin) return;
  const seoScript = document.querySelector('script[src$="seo.js"]');
  const siteRoot = seoScript ? new URL('./', seoScript.src) : new URL('/', origin);

  const app = document.querySelector('.app');
  const current = new URL(window.location.href);
  const toolMetadataOverrides = {
    'student-resizer': {
      title: 'Passport & Exam Photo Resizer (20KB–50KB, 2x2 Inch, 300 DPI) Free Online | StudioBox',
      description: 'Resize passport and exam photos for US 2x2 inch prints and India SSC, UPSC, and bank forms with 20KB–50KB limits. Check current rules.'
    },
    'student-photo-signature-resizer': {
      title: 'Passport & Exam Photo Resizer (20KB–50KB, 2x2 Inch, 300 DPI) Free Online | StudioBox',
      description: 'Resize passport and exam photos for US 2x2 inch prints and India SSC, UPSC, and bank forms with 20KB–50KB limits. Check current rules.'
    },
    'ssc-photo-signature-resizer': {
      title: 'Passport & Exam Photo Resizer (20KB–50KB, 2x2 Inch, 300 DPI) Free Online | StudioBox',
      description: 'Resize passport and exam photos for US 2x2 inch prints and India SSC, UPSC, and bank forms with 20KB–50KB limits. Check current rules.'
    },
    'pdf-compress': {
      title: 'Compress PDF Online Free (Under 100KB / 200KB) Without Losing Quality | StudioBox',
      description: 'Reduce PDF size for India exam forms and US/UK uploads with adjustable compression. Check text and images before downloading your A4 or Letter PDF.'
    },
    'pdf-to-word': {
      title: 'Convert PDF to Editable Word (.docx) Online Free - Keep Formatting | StudioBox',
      description: 'Convert PDFs to editable Word files for school, office, and exam forms in India or worldwide. Review layout, tables, and page breaks before saving.'
    },
    'remove-bg': {
      title: 'Remove Image Background HD Free Online - No Signup Required | StudioBox',
      description: 'Remove photo backgrounds for product listings, resumes, and social posts. Create a transparent image for users in India and worldwide.'
    },
    'background-remover': {
      title: 'Remove Image Background HD Free Online - No Signup Required | StudioBox',
      description: 'Remove photo backgrounds for product listings, resumes, and social posts. Create a transparent image for users in India and worldwide.'
    },
    'ai-youtube-seo': {
      title: 'AI YouTube Title, Tags & Description Generator Free | StudioBox',
      description: 'Generate YouTube titles, tags, and descriptions for Hindi and English videos targeting viewers in India, US, UK, and beyond.'
    },
    'invoice-generator': {
      title: 'Free Online Invoice Generator PDF (GST & International Tax Ready) | StudioBox',
      description: 'Create GST invoices for Indian clients or tax-ready PDF invoices for US, UK, and global customers. Add line items, discounts, and currency.'
    },
    'global-invoice': {
      title: 'Free Online Invoice Generator PDF (GST & International Tax Ready) | StudioBox',
      description: 'Create GST invoices for Indian clients or tax-ready PDF invoices for US, UK, and global customers. Add line items, discounts, and currency.'
    },
    'passport-photo': {
      title: 'Global Passport & Visa Photo Maker Online (US, UK, India, Schengen) | StudioBox',
      description: 'Create passport and visa photo crops for US 2x2 inch, UK, India, and Schengen formats. Check official dimensions and print rules before applying.'
    },
    'pdf-convert': {
      title: 'Convert Word to PDF Online Free | A4 & Letter | StudioBox',
      description: 'Convert Word documents to PDFs for India A4 forms and US/UK Letter pages. Preview the layout before saving or sharing your file.'
    },
    'pdf-word-to-pdf': {
      title: 'Convert Word to PDF Online Free | A4 & Letter | StudioBox',
      description: 'Convert DOCX documents to clean A4 or US/UK Letter PDFs for office, school, and Indian application forms. Review tables and page breaks.'
    },
    'word-to-pdf': {
      title: 'Convert Word to PDF Online Free | A4 & Letter | StudioBox',
      description: 'Convert DOCX documents to clean A4 or US/UK Letter PDFs for office, school, and Indian application forms. Review tables and page breaks.'
    },
    'pdf-resize': {
      title: 'Resize PDF Pages to A4, US Letter or Legal Online Free | StudioBox',
      description: 'Resize PDF pages for A4 forms in India and US Letter or Legal documents worldwide. Preview every page before downloading.'
    },
    'pdf-merger': {
      title: 'Merge PDF Files Online Free | Combine PDFs for Work & Exams | StudioBox',
      description: 'Combine PDFs for office reports, school documents, or Indian exam applications. Arrange pages locally and download a single file.'
    },
    'pdf-split': {
      title: 'Split PDF Pages Online Free | Extract Ranges for Work & Exams | StudioBox',
      description: 'Extract PDF pages for office use or Indian application forms. Choose page ranges and download selected pages securely in your browser.'
    },
    'pdf-rotate': {
      title: 'Rotate PDF Pages Online Free | A4 & US Letter | StudioBox',
      description: 'Rotate PDFs for India A4 forms or US/UK documents. Correct selected pages or all pages and download the updated file.'
    },
    'pdf-ocr': {
      title: 'OCR PDF and Image Text Extractor Online Free | StudioBox',
      description: 'Extract printable text from scanned PDFs and images for office, study, and exam records. Review names and numbers before using the result.'
    },
    'pdf-to-jpg': {
      title: 'Convert PDF to JPG Online Free (High Quality ZIP) | StudioBox',
      description: 'Export PDF pages as JPG images for global submissions and India exam portals. Download a ZIP and check file format and size limits.'
    },
    'jpg-to-pdf': {
      title: 'JPG to PDF Converter Online Free | A4 & US Letter | StudioBox',
      description: 'Combine photos and scans into A4 or US Letter PDFs for work, school, and Indian exam applications. Arrange and review pages before download.'
    },
    'image-compressor': {
      title: 'Compress Image Online Free (JPG, PNG, 20KB–100KB) | StudioBox',
      description: 'Reduce image size for social posts and US/UK uploads, or meet Indian exam and form limits. Preview quality and download in your browser.'
    },
    'image-format-converter': {
      title: 'Convert Image to JPG, PNG or WebP Online Free | StudioBox',
      description: 'Convert images for websites, resumes, and social media or prepare Indian application files. Preserve transparency where supported.'
    },
    'qr-code-generator': {
      title: 'Free QR Code Generator Online | URL, WhatsApp & UPI QR | StudioBox',
      description: 'Create QR codes for US/UK websites and businesses or Indian UPI payments. Customize and download a clear QR for print or screen.'
    },
    'upi-payment-qr': {
      title: 'UPI Payment QR Generator Free | Create & Download QR | StudioBox',
      description: 'Generate a UPI payment QR for Indian customers and add an optional amount. Review and scan the code before sharing.'
    },
    'youtube-description-chapters': {
      title: 'YouTube Description, Chapters & Keywords Formatter Free | StudioBox',
      description: 'Format YouTube descriptions, chapters, hashtags, and links for Hindi or English videos targeting India and global audiences.'
    },
    'youtube-money-engagement-calculator': {
      title: 'YouTube Revenue & Engagement Calculator Free (USD, INR) | StudioBox',
      description: 'Estimate YouTube earnings in USD, INR, GBP, or EUR and calculate engagement. Use your own analytics for a clear local or global view.'
    },
    'youtube-thumbnail': {
      title: 'YouTube Thumbnail Downloader & Graphic Maker Free | StudioBox',
      description: 'Preview, download, and create YouTube graphics for Hindi or English channels targeting India, US, UK, and other regions.'
    }
  };

  function trimAtWord(value, maxLength) {
    if (value.length <= maxLength) return value;
    const shortened = value.slice(0, maxLength + 1);
    const lastSpace = shortened.lastIndexOf(' ');
    return shortened.slice(0, lastSpace > 0 ? lastSpace : maxLength).replace(/[.,;: -]+$/, '');
  }

  function toolSlugFromLocation() {
    if (app) {
      const activeSection = document.querySelector('.tool-section.active:not(#tool-dashboard)');
      const routeTool = new URL(window.location.href).searchParams.get('tool');
      return routeTool || activeSection?.dataset.routeTool || activeSection?.id.replace(/^tool-/, '') || '';
    }
    const pathParts = window.location.pathname.split('/').filter(Boolean);
    if (!pathParts.some(part => part.toLowerCase() === 'tools')) return '';
    const lastPart = pathParts[pathParts.length - 1] || '';
    if (lastPart.toLowerCase() === 'index.html') {
      const parent = pathParts[pathParts.length - 2] || '';
      if (parent.toLowerCase() === 'tools') return '';
      return parent.toLowerCase();
    }
    return lastPart.replace(/\.html?$/i, '').toLowerCase();
  }

  function buildToolDescription(slug, heading, existingDescription) {
    const text = `${slug} ${heading}`.toLowerCase();
    const base = String(existingDescription || `Use ${heading} online with StudioBox.`)
      .replace(/\b(browser-side|client-side)\b/gi, 'online')
      .replace(/\s+/g, ' ')
      .trim();
    const suffix = /photo|passport|exam|student|signature|ssc|upsc|rrb|railway|visa/.test(text)
      ? ' for US/UK passport sizes and India SSC, UPSC, and bank forms.'
      : /invoice|gst|tax|payment|upi/.test(text)
        ? ' for India GST and international tax needs.'
        : /pdf|word|docx|document|spreadsheet/.test(text)
          ? ' for India A4 and US/UK Letter workflows.'
          : /youtube|video|creator|social|thumbnail|subtitle/.test(text)
            ? ' for creators in India, US, UK, and Canada.'
            : ' for everyday tasks in India and worldwide.';
    const maxBaseLength = 155 - suffix.length;
    return `${trimAtWord(base, maxBaseLength).replace(/[.,;: -]+$/, '')}${suffix}`.trim();
  }

  function updateToolSeoMetadata() {
    const slug = toolSlugFromLocation();
    if (!slug) return;
    const activeSection = app ? document.querySelector('.tool-section.active:not(#tool-dashboard)') : null;
    const heading = activeSection?.querySelector('.page-title')?.textContent.trim()
      || document.querySelector('main h1')?.textContent.trim()
      || document.title.replace(/\s*\|\s*StudioBox\s*$/i, '');
    if (!heading) return;
    const override = toolMetadataOverrides[slug];
    const pageTitle = override?.title || `${heading} Online Free | StudioBox`;
    const currentDescription = document.querySelector('meta[name="description"]')?.content
      || activeSection?.querySelector('.page-sub')?.textContent.trim()
      || '';
    const pageDescription = override?.description || buildToolDescription(slug, heading, currentDescription);
    document.title = pageTitle;

    const metadata = [
      ['meta[name="description"]', 'name', 'description', pageDescription],
      ['meta[property="og:title"]', 'property', 'og:title', pageTitle],
      ['meta[property="og:description"]', 'property', 'og:description', pageDescription],
      ['meta[name="twitter:title"]', 'name', 'twitter:title', pageTitle],
      ['meta[name="twitter:description"]', 'name', 'twitter:description', pageDescription]
    ];
    metadata.forEach(([selector, attribute, value, content]) => {
      let element = document.querySelector(selector);
      if (!element) {
        element = document.createElement('meta');
        element.setAttribute(attribute, value);
        document.head.appendChild(element);
      }
      element.content = content;
    });
    updatePageIdentity();
    buildToolSchema();
  }

  let canonical = document.querySelector('link[rel="canonical"]');
  if (!canonical) {
    canonical = document.createElement('link');
    canonical.rel = 'canonical';
    document.head.appendChild(canonical);
  }
  const declaredCanonical = canonical.href;
  canonical.href = declaredCanonical || current.href;

  let openGraphUrl = document.querySelector('meta[property="og:url"]');
  if (!openGraphUrl) {
    openGraphUrl = document.createElement('meta');
    openGraphUrl.setAttribute('property', 'og:url');
    document.head.appendChild(openGraphUrl);
  }

  let manifestLink = document.querySelector('link[rel="manifest"]');
  if (!manifestLink) {
    manifestLink = document.createElement('link');
    manifestLink.rel = 'manifest';
    document.head.appendChild(manifestLink);
  }
  manifestLink.href = new URL('manifest.json', siteRoot).href;

  if (!document.querySelector('.app') && 'serviceWorker' in navigator && window.isSecureContext) {
    navigator.serviceWorker.register(new URL('sw.js', siteRoot), { scope: siteRoot.pathname })
      .catch(error => console.error('StudioBox offline support could not be registered.', error));
  }

  let structuredData = document.getElementById('StudioBox-webpage-schema');
  if (!structuredData) {
    structuredData = document.createElement('script');
    structuredData.id = 'StudioBox-webpage-schema';
    structuredData.type = 'application/ld+json';
    document.head.appendChild(structuredData);
  }
  const updatePageIdentity = () => {
    const pageUrl = new URL(window.location.href);
    pageUrl.hash = '';
    if (!app) pageUrl.search = '';
    current.href = pageUrl.href;
    canonical.href = declaredCanonical || current.href;
    openGraphUrl.content = canonical.href;
    const title = document.title;
    const description = document.querySelector('meta[name="description"]')?.content || '';
    structuredData.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: title,
      description,
      url: current.href,
      isPartOf: {
        '@type': 'WebSite',
        name: 'StudioBox',
        url: new URL('/', origin).href
      }
    });
  };
  updatePageIdentity();
  window.addEventListener('StudioBoxRouteChanged', updatePageIdentity);
  window.addEventListener('StudioBoxRouteChanged', updateToolSeoMetadata);
  document.addEventListener('DOMContentLoaded', updateToolSeoMetadata, { once: true });
  const title = document.title;
  const description = document.querySelector('meta[name="description"]')?.content || '';

  const buildToolSchema = () => {
    const app = document.querySelector('.app');
    const activeSection = app ? document.querySelector('.tool-section.active:not(#tool-dashboard)') : null;
    const guideContainer = app ? activeSection : document.querySelector('main');
    const guide = guideContainer?.querySelector('.seo-guide');
    if (!guide) {
      if (app) document.getElementById('StudioBox-tool-schema')?.remove();
      return;
    }

    const toolName = guideContainer.querySelector('h1')?.textContent.trim() || title;
    const toolDescription = document.querySelector('meta[name="description"]')?.content || description;
    const toolUrl = app ? window.location.href : current.href;
    const toolSchema = {
      '@type': 'SoftwareApplication',
      name: toolName,
      applicationCategory: 'UtilitiesApplication',
      operatingSystem: 'Any',
      description: toolDescription,
      url: toolUrl,
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'INR'
      }
    };
    const faqItems = Array.from(guideContainer.querySelectorAll('.seo-guide-faq details')).map(item => {
      const question = item.querySelector('summary')?.textContent.trim();
      const answer = item.querySelector('p')?.textContent.trim();
      if (!question || !answer) return null;
      return {
        '@type': 'Question',
        name: question,
        acceptedAnswer: { '@type': 'Answer', text: answer }
      };
    }).filter(Boolean);
    const graph = [toolSchema];
    if (faqItems.length) {
      graph.push({
        '@type': 'FAQPage',
        mainEntity: faqItems
      });
    }

    let applicationData = document.getElementById('StudioBox-tool-schema');
    if (!applicationData) {
      applicationData = document.createElement('script');
      applicationData.id = 'StudioBox-tool-schema';
      applicationData.type = 'application/ld+json';
      document.head.appendChild(applicationData);
    }
    applicationData.textContent = JSON.stringify({ '@context': 'https://schema.org', '@graph': graph });
  };
  document.addEventListener('DOMContentLoaded', buildToolSchema, { once: true });
  document.addEventListener('StudioBoxSeoGuideReady', buildToolSchema);
  window.addEventListener('StudioBoxRouteChanged', buildToolSchema);
})();
