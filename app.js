/**
 * MITHRA AIR COOL - INVOICE GENERATOR APPLICATION
 * Core logic: State management, Dynamic Multi-Page Pagination,
 * Mobile optimization, Indian Currency Words, GST toggle, and Printing.
 */

// --- Default Data matching original invoice sample ---
const DEFAULT_QUOTE_TERMS = [
  'Quotation valid for 30 days from date of issue.',
  '50% advance along with confirmed work order.',
  'Any additional work or spares will be charged extra.',
  'Subject to Thiruvallur jurisdiction.'
];

const DEFAULT_INVOICE_TERMS = [
  'Payment within 15 days of invoice date.',
  '30 days service warranty on labour.',
  'Subject to Thiruvallur jurisdiction.'
];

const SAMPLE_DATA = {
  docType: 'INVOICE', // 'INVOICE', 'QUOTATION', 'QUOTE'
  advancePercent: 50,
  paymentMethod: '',
  dcReason: '',
  dcRecipientGstin: '',
  dcCopy: 'ORIGINAL FOR CONSIGNEE',
  invoiceNo: 'MAC/11/25-26',
  invoiceDate: '2026-07-14',
  poNumber: '', // Optional Customer PO Number
  clientName: 'Prathyusha Engineering College',
  clientAddress1: 'Aranvoyalkuppam,Poonaamallee-TiruvallurRoad,Tiruvallur',
  clientAddress2: 'Tamil Nadu 602025',
  supplyState: 'Tamil Nadu',
  gstMode: 'without-gst', // 'without-gst', 'with-gst', 'igst'
  layoutDensity: 'multi', // 'multi', 'compact'
  showTerms: true,
  terms: [
    'Payment within 15 days of invoice date.',
    '30 days service warranty on labour.',
    'Subject to Thiruvallur jurisdiction.'
  ],
  items: [
    {
      id: 'item-1',
      description: 'Seminar Hall Ductable blower motor service',
      hsnCode: '998719',
      qty: 1,
      rate: 4200.00
    },
    {
      id: 'item-2',
      description: 'Seminar Hall Ductable blower motor labour',
      hsnCode: '998719',
      qty: 1,
      rate: 3000.00
    },
    {
      id: 'item-3',
      description: 'Transport',
      hsnCode: '996511',
      qty: 1,
      rate: 450.00
    }
  ],
  company: {
    name: 'MITHRA AIR COOL',
    address: '17,RajivGandhiStreet,AranvoyalVillage,Thiruvallur – 602025',
    gstNo: '33CRPPA9823D1ZV',
    state: 'Tamil Nadu',
    stateCode: '33',
    bankName: 'Indian Bank',
    accountNo: '6621884173',
    branch: 'Valarpuram',
    ifsc: 'IDIB000V060',
    beneficiary: 'R Ajith',
    phone: '(+91) 8610916412',
    email: 'mithraaircoolindia@gmail.com'
  }
};

// Current application state
let appState = JSON.parse(JSON.stringify(SAMPLE_DATA));

// Zoom state
let currentZoom = 1.0;

// Mobile view state: 'edit' or 'preview'
let mobileActiveView = 'edit';

function documentName(type) {
  return ({ INVOICE: 'Invoice', QUOTE: 'Quote', QUOTATION: 'Quotation', 'PROFORMA INVOICE': 'Proforma Invoice', 'DELIVERY CHALLAN': 'Delivery Challan' })[type] || 'Invoice';
}

function normalizeDocumentType(value) {
  const compact = String(value || '').toUpperCase().replace(/[^A-Z]/g, '');
  return ({ INVOICE: 'INVOICE', QUOTE: 'QUOTATION', QUOTATION: 'QUOTATION', PROFORMA: 'PROFORMA INVOICE', PROFORMAINVOICE: 'PROFORMA INVOICE', DC: 'DELIVERY CHALLAN', DELIVERYCHALLAN: 'DELIVERY CHALLAN' })[compact] || '';
}

// ==========================================================================
// INDIAN NUMBER TO WORDS CONVERTER
// ==========================================================================
function convertNumberToWords(amount) {
  if (!amount || isNaN(amount) || amount === 0) {
    return 'Zero only';
  }

  const ones = [
    '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
    'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
    'Seventeen', 'Eighteen', 'Nineteen'
  ];

  const tens = [
    '', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'
  ];

  function convertTwoDigits(n) {
    if (n < 20) return ones[n];
    const t = Math.floor(n / 10);
    const o = n % 10;
    return tens[t] + (o ? ' ' + ones[o] : '');
  }

  function convertThreeDigits(n) {
    let str = '';
    const h = Math.floor(n / 100);
    const r = n % 100;
    if (h > 0) {
      str += ones[h] + ' Hundred';
      if (r > 0) str += ' ';
    }
    if (r > 0) {
      str += convertTwoDigits(r);
    }
    return str;
  }

  const rounded = Math.round(amount * 100) / 100;
  const wholePart = Math.floor(rounded);
  const fraction = Math.round((rounded - wholePart) * 100);

  let remaining = wholePart;
  const parts = [];

  // Crores (>= 1,00,00,000)
  if (remaining >= 10000000) {
    const crores = Math.floor(remaining / 10000000);
    parts.push(convertThreeDigits(crores) + ' Crore');
    remaining %= 10000000;
  }

  // Lakhs (>= 1,00,00,000)
  if (remaining >= 100000) {
    const lakhs = Math.floor(remaining / 100000);
    parts.push(convertTwoDigits(lakhs) + ' Lakh');
    remaining %= 100000;
  }

  // Thousands (>= 1,000)
  if (remaining >= 1000) {
    const thousands = Math.floor(remaining / 1000);
    parts.push(convertTwoDigits(thousands) + ' thousand');
    remaining %= 1000;
  }

  // Remaining Hundreds, Tens, Ones (< 1,000)
  if (remaining > 0) {
    parts.push(convertThreeDigits(remaining));
  }

  let words = parts.join(' ').trim();
  if (!words) words = 'Zero';

  if (fraction > 0) {
    words += ' and ' + convertTwoDigits(fraction) + ' Paise';
  }

  return words + ' only';
}

// ==========================================================================
// FORMATTING UTILITIES (DD-MM-YYYY DATE FORMAT)
// ==========================================================================
function formatCurrency(val) {
  const num = Number(val) || 0;
  return '₹' + num.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

/**
 * Formats any date input into DD-MM-YYYY format
 * Example: '2026-07-14' -> '14-07-2026'
 */
function formatDateDisplay(dateVal) {
  if (!dateVal) return '';
  const str = String(dateVal).trim();

  // If already in DD-MM-YYYY format (e.g. 14-07-2026)
  if (/^\d{2}-\d{2}-\d{4}$/.test(str)) {
    return str;
  }

  // If YYYY-MM-DD format from <input type="date"> (e.g. 2026-07-14)
  const ymdMatch = str.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (ymdMatch) {
    const year = ymdMatch[1];
    const month = ymdMatch[2].padStart(2, '0');
    const day = ymdMatch[3].padStart(2, '0');
    return `${day}-${month}-${year}`;
  }

  // If DD/MM/YYYY or DD.MM.YYYY
  const dmyMatch = str.match(/^(\d{1,2})[\/\.](\d{1,2})[\/\.](\d{4})/);
  if (dmyMatch) {
    const day = dmyMatch[1].padStart(2, '0');
    const month = dmyMatch[2].padStart(2, '0');
    const year = dmyMatch[3];
    return `${day}-${month}-${year}`;
  }

  // Fallback parsing via standard Date object
  const d = new Date(str);
  if (!isNaN(d.getTime())) {
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    return `${day}-${month}-${year}`;
  }

  return str;
}

/**
 * Normalizes any date string to YYYY-MM-DD for standard HTML <input type="date">
 * Returns '' if empty/optional
 */
function normalizeDateForInput(dateVal) {
  if (!dateVal || !String(dateVal).trim()) {
    return '';
  }
  const str = String(dateVal).trim();

  // Already YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    return str;
  }

  // DD-MM-YYYY or DD/MM/YYYY
  const dmyMatch = str.match(/^(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{4})/);
  if (dmyMatch) {
    const day = dmyMatch[1].padStart(2, '0');
    const month = dmyMatch[2].padStart(2, '0');
    const year = dmyMatch[3];
    return `${year}-${month}-${day}`;
  }

  const d = new Date(str);
  if (!isNaN(d.getTime())) {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  return '';
}

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ==========================================================================
// DYNAMIC MULTI-PAGE PAGINATION ENGINE
// ==========================================================================
// ==========================================================================
// RENDERING FUNCTIONS
// ==========================================================================

// Render the editor controls for line items
function renderEditorItems() {
  const container = document.getElementById('lineItemsEditor');
  container.innerHTML = '';

  appState.items.forEach((item, index) => {
    const rowCard = document.createElement('div');
    rowCard.className = 'item-row-card';
    rowCard.dataset.id = item.id;

    const rowAmount = (Number(item.qty) || 0) * (Number(item.rate) || 0);

    rowCard.innerHTML = `
      <div class="item-card-header">
        <span class="item-badge">#${index + 1} Line Item</span>
        ${appState.items.length > 1 ? `
          <button type="button" class="btn-remove-item" title="Delete line item" data-id="${item.id}">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M3 6h18m-2 0v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2"/>
            </svg>
          </button>
        ` : ''}
      </div>
      <div class="form-group">
        <label>Item Description</label>
        <input type="text" class="item-desc-input" list="serviceSuggestions" value="${escapeHtml(item.description)}" placeholder="e.g. Ductable blower motor service">
      </div>
      <div class="item-calc-row">
        <div class="form-group hsn-field">
          <label>HSN / SAC</label>
          <input type="text" class="item-hsn-input" value="${escapeHtml(item.hsnCode || '')}" placeholder="e.g. 9987">
        </div>
        <div class="form-group qty-field">
          <label>Qty</label>
          <input type="number" class="item-qty-input" value="${item.qty}" min="1" step="1" inputmode="numeric">
        </div>
        <div class="form-group rate-field">
          <label>Unit Rate (₹)</label>
          <input type="number" class="item-rate-input" value="${item.rate}" min="0" step="0.01" inputmode="decimal" placeholder="0.00">
        </div>
        <div class="amount-field">
          <span class="amount-label">Line Total</span>
          <div class="amount-value">${formatCurrency(rowAmount)}</div>
        </div>
      </div>
    `;

    // Attach row events
    const descInput = rowCard.querySelector('.item-desc-input');
    const hsnInput = rowCard.querySelector('.item-hsn-input');
    const qtyInput = rowCard.querySelector('.item-qty-input');
    const rateInput = rowCard.querySelector('.item-rate-input');
    const removeBtn = rowCard.querySelector('.btn-remove-item');

    descInput.addEventListener('input', (e) => {
      item.description = e.target.value;
      updatePreview();
      saveState();
    });

    if (hsnInput) {
      hsnInput.addEventListener('input', (e) => {
        item.hsnCode = e.target.value;
        updatePreview();
        saveState();
      });
    }

    qtyInput.addEventListener('input', (e) => {
      item.qty = parseFloat(e.target.value) || 0;
      updateRowAmountDisplay(rowCard, item);
      updatePreview();
      saveState();
    });

    rateInput.addEventListener('input', (e) => {
      item.rate = parseFloat(e.target.value) || 0;
      updateRowAmountDisplay(rowCard, item);
      updatePreview();
      saveState();
    });

    if (removeBtn) {
      removeBtn.addEventListener('click', () => {
        removeLineItem(item.id);
      });
    }

    container.appendChild(rowCard);
  });

  document.getElementById('itemsCountBadge').textContent = appState.items.length;
}

function updateRowAmountDisplay(card, item) {
  const amountVal = (Number(item.qty) || 0) * (Number(item.rate) || 0);
  const display = card.querySelector('.amount-value');
  if (display) {
    display.textContent = formatCurrency(amountVal);
  }
}

// Generate the HTML for an A4 invoice page
function buildPageHtml(pageIndex, totalPages, pageItems, isLastPage, subTotal, grandTotal, cgstAmount, sgstAmount, igstAmount, words, options = {}) {
  const isFirstPage = (pageIndex === 0);
  const isCompact = (appState.layoutDensity === 'compact');

  const docTitle = appState.docType || 'INVOICE';
  const docName = documentName(docTitle);

  // 1. Header (Full on Page 1, Continuation bar on Page 2+)
  let headerHtml = '';
  if (isFirstPage) {
    headerHtml = `
      <header class="invoice-header ${docTitle === 'PROFORMA INVOICE' || docTitle === 'DELIVERY CHALLAN' ? 'proforma-header' : ''}">
        <div class="header-inner">
          <div class="header-brand">
            <div class="header-logo-container">
              <svg class="header-logo-svg" viewBox="0 0 100 100" width="60" height="60">
                <defs>
                  <linearGradient id="mLogoGrad1_${pageIndex}" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stop-color="#00ffff" />
                    <stop offset="50%" stop-color="#0096c7" />
                    <stop offset="100%" stop-color="#023e8a" />
                  </linearGradient>
                  <linearGradient id="mLogoGrad2_${pageIndex}" x1="100%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stop-color="#38bdf8" />
                    <stop offset="100%" stop-color="#1d4ed8" />
                  </linearGradient>
                  <linearGradient id="mHexGrad_${pageIndex}" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stop-color="#001845" />
                    <stop offset="100%" stop-color="#023e8a" />
                  </linearGradient>
                </defs>
                <polygon points="50,4 90,26 90,74 50,96 10,74 10,26" fill="url(#mHexGrad_${pageIndex})" stroke="#00b4d8" stroke-width="2"/>
                <polygon points="20,70 36,25 48,55 36,70" fill="url(#mLogoGrad1_${pageIndex})"/>
                <polygon points="80,70 64,25 52,55 64,70" fill="url(#mLogoGrad2_${pageIndex})"/>
                <polygon points="36,25 50,58 64,25 50,40" fill="#67e8f9" opacity="0.95"/>
                <polygon points="48,55 50,58 52,55 50,75" fill="#38bdf8"/>
              </svg>
            </div>
            <div class="header-titles">
              <h1 class="company-name">${escapeHtml(appState.company.name)}</h1>
              <p class="company-address">${escapeHtml(appState.company.address)}</p>
            </div>
          </div>
          <div class="header-title-box">
            <h2 class="invoice-title">${escapeHtml(docTitle)}</h2>
          </div>
        </div>
        <div class="header-wave">
          <svg viewBox="0 0 1000 36" preserveAspectRatio="none">
            <path d="M0,0 C320,32 680,32 1000,0 L1000,36 L0,36 Z" fill="#ffffff"></path>
            <path d="M0,0 C320,32 680,32 1000,0" fill="none" stroke="#38bdf8" stroke-width="3.5" opacity="0.85"></path>
          </svg>
        </div>
      </header>

      <!-- INVOICE / QUOTE INFO & TAX INFORMATION -->
      <section class="invoice-meta-section">
        <div class="meta-card">
          <div class="cyan-accent-bar"></div>
          <div class="meta-content">
            <h4 class="meta-heading">${escapeHtml(docTitle)} DETAILS</h4>
            <div class="meta-row">
              <span class="meta-label">${escapeHtml(docName)} No.</span>
              <span class="meta-value">${escapeHtml(appState.invoiceNo)}</span>
            </div>
            ${appState.invoiceDate && String(appState.invoiceDate).trim() ? `
            <div class="meta-row">
              <span class="meta-label">${escapeHtml(docName)} Date</span>
              <span class="meta-value">${escapeHtml(formatDateDisplay(appState.invoiceDate))}</span>
            </div>
            ` : ''}
            ${appState.poNumber && appState.poNumber.trim() ? `
            <div class="meta-row">
              <span class="meta-label">Customer PO</span>
              <span class="meta-value">${escapeHtml(appState.poNumber.trim())}</span>
            </div>
            ` : ''}
          </div>
        </div>

        <div class="meta-card">
          <div class="cyan-accent-bar"></div>
          <div class="meta-content">
            <h4 class="meta-heading">TAX INFORMATION</h4>
            <div class="meta-row">
              <span class="meta-label">GST No.</span>
              <span class="meta-value">${escapeHtml(appState.company.gstNo)}</span>
            </div>
            <div class="meta-row">
              <span class="meta-label">State</span>
              <span class="meta-value">${escapeHtml(appState.company.state)}</span>
            </div>
            <div class="meta-row">
              <span class="meta-label">State Code</span>
              <span class="meta-value">${escapeHtml(appState.company.stateCode)}</span>
            </div>
          </div>
        </div>
      </section>

      <!-- INVOICE / QUOTE TO & PLACE OF SUPPLY -->
      <section class="invoice-to-section">
        <div class="client-details">
          <span class="client-label">${docTitle === 'DELIVERY CHALLAN' ? 'CONSIGNEE' : `${escapeHtml(docTitle.split('').join(' '))} &nbsp; T O`}</span>
          <h3 class="client-name">${escapeHtml(appState.clientName || 'Valued Customer')}</h3>
          <p class="client-address-line">${escapeHtml(appState.clientAddress1 || '')}</p>
          <p class="client-address-line">${escapeHtml(appState.clientAddress2 || '')}</p>
          ${docTitle === 'DELIVERY CHALLAN' && appState.dcRecipientGstin ? `<p class="client-address-line">GSTIN / UIN: ${escapeHtml(appState.dcRecipientGstin)}</p>` : ''}
          ${docTitle === 'DELIVERY CHALLAN' && appState.dcReason ? `<p class="client-address-line">Reason for movement: ${escapeHtml(appState.dcReason)}</p>` : ''}
          ${docTitle === 'DELIVERY CHALLAN' && appState.dcCopy ? `<p class="client-address-line">${escapeHtml(appState.dcCopy)}</p>` : ''}
        </div>
        <div class="supply-badge">
          <span class="target-icon">
            <svg viewBox="0 0 20 20" width="14" height="14" fill="none">
              <circle cx="10" cy="10" r="8" stroke="#0284c7" stroke-width="1.8"/>
              <circle cx="10" cy="10" r="3.5" fill="#0284c7"/>
            </svg>
          </span>
          <span class="supply-text">Supply: ${escapeHtml(appState.supplyState || 'Tamil Nadu')}</span>
        </div>
      </section>
    `;
  } else {
    // Continuation Header for Page 2+
    headerHtml = `
      <div class="continuation-header">
        <div class="continuation-brand">
          <h3>${escapeHtml(appState.company.name)}</h3>
          <span class="continuation-badge-text">${escapeHtml(docTitle)} Continuation</span>
        </div>
        <div class="continuation-meta">
          <span>${escapeHtml(docName)} No: <strong>${escapeHtml(appState.invoiceNo)}</strong></span>
          ${appState.poNumber && appState.poNumber.trim() ? `<span>PO: <strong>${escapeHtml(appState.poNumber.trim())}</strong></span>` : ''}
          ${appState.invoiceDate && String(appState.invoiceDate).trim() ? `<span>Date: <strong>${escapeHtml(formatDateDisplay(appState.invoiceDate))}</strong></span>` : ''}
          <span>Page <strong>${pageIndex + 1} of ${totalPages}</strong></span>
        </div>
      </div>
    `;
  }

  // 2. Table Rows for this page
  let rowsHtml = '';
  pageItems.forEach((item) => {
    const itemAmount = (Number(item.qty) || 0) * (Number(item.rate) || 0);
    rowsHtml += `
      <tr>
        <td class="col-sno">${item.globalIndex}</td>
        <td class="col-desc">
          <div class="col-desc-text">${escapeHtml(item.description) || '&nbsp;'}</div>
          ${item.hsnCode && item.hsnCode.trim() ? `
            <div class="col-desc-hsn">
              <span class="hsn-tag-label">HSN/SAC:</span>
              <span class="hsn-tag-value">${escapeHtml(item.hsnCode.trim())}</span>
            </div>
          ` : ''}
        </td>
        <td class="col-qty">${item.qty}</td>
        <td class="col-rate">${Number(item.rate).toFixed(2)}</td>
        <td class="col-amount">${itemAmount.toFixed(2)}</td>
      </tr>
    `;
  });

  const tableHtml = options.summaryOnly ? '' : `
    <section class="table-section">
      <table class="items-table">
        <thead>
          <tr>
            <th class="col-sno">S.No</th>
            <th class="col-desc">ITEM DESCRIPTION</th>
            <th class="col-qty">QTY</th>
            <th class="col-rate">RATE(₹)</th>
            <th class="col-amount">AMOUNT(₹)</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
        </tbody>
      </table>
      ${!isLastPage && !options.showBottom ? `
        <div class="continuation-bar">
          <span>Continued on Page ${pageIndex + 2} &nbsp;▾</span>
        </div>
      ` : ''}
    </section>
  `;

  // 3. Bottom Totals, Bank Details & Signatory (Rendered ONLY on the Final Page)
  let bottomHtml = '';
  if (isLastPage || options.showBottom) {
    let taxRowsHtml = '';
    if (appState.gstMode === 'with-gst') {
      taxRowsHtml = `
        <div class="calc-row">
          <span class="calc-label">CGST@9%</span>
          <span class="calc-val">${formatCurrency(cgstAmount)}</span>
        </div>
        <div class="calc-row">
          <span class="calc-label">SGST@9%</span>
          <span class="calc-val">${formatCurrency(sgstAmount)}</span>
        </div>
      `;
    } else if (appState.gstMode === 'igst') {
      taxRowsHtml = `
        <div class="calc-row">
          <span class="calc-label">IGST@18%</span>
          <span class="calc-val">${formatCurrency(igstAmount)}</span>
        </div>
      `;
    } else {
      // Without GST (Default as in sample)
      taxRowsHtml = `
        <div class="calc-row">
          <span class="calc-label">CGST@9%</span>
          <span class="calc-val">₹0</span>
        </div>
        <div class="calc-row">
          <span class="calc-label">SGST@9%</span>
          <span class="calc-val">₹0</span>
        </div>
      `;
    }

    bottomHtml = `
      <section class="invoice-bottom-section">
        <!-- Left Side: Amount in Words & Bank Details -->
        <div class="bottom-left">
          <div class="amount-in-words-box">
            <div class="words-label">AMOUNT IN WORDS</div>
            <div class="words-value">${escapeHtml(words)}</div>
          </div>

          ${docTitle !== 'DELIVERY CHALLAN' ? `<div class="bank-details-box">
            <div class="bank-header">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#0284c7" stroke-width="2">
                <rect x="2" y="5" width="20" height="14" rx="2"/>
                <line x1="2" y1="10" x2="22" y2="10"/>
              </svg>
              <span class="bank-title">BANK DETAILS</span>
            </div>
            <div class="bank-grid">
              <span class="bank-label">Bank Name</span>
              <span class="bank-val">${escapeHtml(appState.company.bankName)}</span>

              <span class="bank-label">Account No.</span>
              <span class="bank-val">${escapeHtml(appState.company.accountNo)}</span>

              <span class="bank-label">Branch</span>
              <span class="bank-val">${escapeHtml(appState.company.branch)}</span>

              <span class="bank-label">IFSC Code</span>
              <span class="bank-val">${escapeHtml(appState.company.ifsc)}</span>

              <span class="bank-label">Beneficiary</span>
              <span class="bank-val">${escapeHtml(appState.company.beneficiary)}</span>
            </div>
          </div>` : ''}

          ${(() => {
            if (options.omitTerms) return '';
            if (appState.showTerms === false || !Array.isArray(appState.terms)) return '';
            const validTerms = (options.terms || appState.terms).map(t => String(t).trim()).filter(Boolean);
            if (validTerms.length === 0) return '';
            return `
              <div class="terms-conditions-box">
                <div class="terms-header">
                  <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="#0284c7" stroke-width="2">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                    <polyline points="14 2 14 8 20 8"/>
                    <line x1="16" y1="13" x2="8" y2="13"/>
                    <line x1="16" y1="17" x2="8" y2="17"/>
                    <polyline points="10 9 9 9 8 9"/>
                  </svg>
                  <span>TERMS &amp; CONDITIONS</span>
                </div>
                <ol class="terms-list">
                  ${validTerms.map(t => `<li>${escapeHtml(t)}</li>`).join('')}
                </ol>
              </div>
            `;
          })()}
        </div>

        <!-- Right Side: Sub Total, Taxes, Grand Total, Signatory -->
        <div class="bottom-right">
          <div class="calculations-box">
            <div class="calc-row">
              <span class="calc-label">${docTitle === 'DELIVERY CHALLAN' ? 'Taxable Value' : 'Sub &nbsp; Total'}</span>
              <span class="calc-val">${formatCurrency(subTotal)}</span>
            </div>
            ${taxRowsHtml}
          </div>

          <!-- Grand Total Banner -->
          <div class="grand-total-banner">
            <span class="grand-total-label">Grand Total</span>
            <span class="grand-total-val">${formatCurrency(grandTotal)}</span>
          </div>
          ${docTitle === 'PROFORMA INVOICE' ? `
            <div class="proforma-payment">
              <strong>Advance requested (${Math.min(100, Math.max(0, Number(appState.advancePercent) || 0))}%)</strong>
              <span>${formatCurrency(grandTotal * (Math.min(100, Math.max(0, Number(appState.advancePercent) || 0)) / 100))}</span>
              ${appState.paymentMethod ? `<span>Payment method: ${escapeHtml(appState.paymentMethod)}</span>` : ''}
            </div>
          ` : ''}

          <!-- Authorized Signatory -->
          <div class="signatory-box">
            <div class="signatory-space"></div>
            <div class="signatory-label">AUTHORIZED SIGNATORY</div>
          </div>
        </div>
      </section>
    `;
  }

  // 4. Footer
  const footerHtml = `
    <footer class="invoice-footer">
      <div class="footer-divider"></div>
      <div class="footer-contacts">
        <div class="contact-item">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#0096c7" stroke-width="2">
            <rect x="5" y="2" width="14" height="20" rx="2" ry="2"/>
            <line x1="12" y1="18" x2="12.01" y2="18"/>
          </svg>
          <span>${escapeHtml(appState.company.phone)}</span>
        </div>
        <div class="contact-item">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#0096c7" stroke-width="2">
            <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/>
            <polyline points="22,6 12,13 2,6"/>
          </svg>
          <span>${escapeHtml(appState.company.email)}</span>
        </div>
        <div class="contact-item">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#0096c7" stroke-width="2">
            <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/>
            <circle cx="12" cy="10" r="3"/>
          </svg>
          <span>Thiruvallur, Tamil Nadu</span>
        </div>
      </div>
      <div class="footer-bottom-row">
        <div class="footer-thankyou">
          <p>Thank you for your business</p>
          <div class="thankyou-accent-bar"></div>
        </div>
        <div class="page-indicator-badge">Page ${pageIndex + 1} of ${totalPages}</div>
      </div>
    </footer>
  `;

  return `
    <div class="invoice-page ${isCompact ? 'compact-mode' : ''} ${isLastPage || options.showBottom ? 'has-bottom-section' : ''} ${options.summaryOnly ? 'summary-only-page' : ''}" id="page-${pageIndex + 1}">
      ${headerHtml}
      ${tableHtml}
      ${bottomHtml}
      ${footerHtml}
    </div>
  `;
}

function buildTermsContinuationPage(pageIndex, totalPages, terms, start = 1) {
  const docTitle = appState.docType || 'INVOICE';
  const docName = documentName(docTitle);
  return `
    <div class="invoice-page terms-continuation-page" id="page-${pageIndex + 1}">
      <header class="continuation-header">
        <div class="continuation-brand">
          <h3>${escapeHtml(appState.company.name)}</h3>
          <span class="continuation-badge-text">${escapeHtml(docTitle)} Terms &amp; Conditions</span>
        </div>
        <div class="continuation-meta">
          <span>${escapeHtml(docName)} No: <strong>${escapeHtml(appState.invoiceNo)}</strong></span>
          <span>Page <strong>${pageIndex + 1} of ${totalPages}</strong></span>
        </div>
      </header>
      <main class="terms-sheet-body">
        <section class="terms-conditions-box terms-full-page-box">
          <div class="terms-header"><span>TERMS &amp; CONDITIONS</span></div>
          <ol class="terms-list" start="${start}">
            ${terms.map(term => `<li>${escapeHtml(term)}</li>`).join('')}
          </ol>
        </section>
      </main>
      <footer class="invoice-footer">
        <div class="footer-divider"></div>
        <div class="footer-contacts">
          <span>${escapeHtml(appState.company.phone)}</span>
          <span>${escapeHtml(appState.company.email)}</span>
          <span>Thiruvallur, Tamil Nadu</span>
        </div>
        <div class="footer-bottom-row">
          <div class="footer-thankyou"><p>Thank you for your business</p><div class="thankyou-accent-bar"></div></div>
          <div class="page-indicator-badge">Page ${pageIndex + 1} of ${totalPages}</div>
        </div>
      </footer>
    </div>
  `;
}

// Measure at the document's A4 width, independently of preview zoom.
function paginateInvoice(totals) {
  const { subTotal, grandTotal, cgstAmount, sgstAmount, igstAmount, words } = totals;
  const terms = appState.showTerms !== false && Array.isArray(appState.terms)
    ? appState.terms.map(term => String(term).trim()).filter(Boolean) : [];
  const items = appState.items.map((item, index) => ({ ...item, globalIndex: index + 1 }));
  const measure = document.createElement('div');
  measure.className = 'pagination-measure';
  measure.setAttribute('aria-hidden', 'true');
  document.body.appendChild(measure);

  const pageHtml = (index, count, rows, options = {}) => buildPageHtml(
    index, count, rows, false, subTotal, grandTotal, cgstAmount, sgstAmount, igstAmount, words, options
  );
  const fits = html => {
    measure.innerHTML = html;
    return measure.firstElementChild.getBoundingClientRect().height <= 1120;
  };
  const maxFitting = (length, makeHtml) => {
    let low = 0;
    let high = length;
    while (low < high) {
      const mid = Math.ceil((low + high) / 2);
      if (fits(makeHtml(mid))) low = mid;
      else high = mid - 1;
    }
    return low;
  };

  const pages = [];
  let offset = 0;
  try {
    // Fill each page with rows before considering a separate summary page.
    while (true) {
      const index = pages.length;
      const remaining = items.slice(offset);
      if (fits(pageHtml(index, 999, remaining, { showBottom: true, terms }))) {
        pages.push({ items: remaining, summary: true, terms });
        break;
      }
      if (!remaining.length || fits(pageHtml(index, 999, remaining))) {
        if (remaining.length) pages.push({ items: remaining });
        const summaryIndex = pages.length;
        const summaryOnly = summaryIndex > 0;
        const termCount = maxFitting(terms.length, count => pageHtml(summaryIndex, 999, [], {
          showBottom: true, summaryOnly, terms: terms.slice(0, count)
        }));
        pages.push({ items: [], summary: true, summaryOnly, terms: terms.slice(0, termCount) });
        let start = termCount;
        while (start < terms.length) {
          const count = Math.max(1, maxFitting(terms.length - start, n =>
            buildTermsContinuationPage(pages.length, 999, terms.slice(start, start + n), start + 1)));
          pages.push({ termsContinuation: terms.slice(start, start + count), start: start + 1 });
          start += count;
        }
        break;
      }
      const count = Math.max(1, maxFitting(remaining.length, n => pageHtml(index, 999, remaining.slice(0, n))));
      pages.push({ items: remaining.slice(0, count) });
      offset += count;
    }
    return pages;
  } finally {
    measure.remove();
  }
}

// Render the entire multi-page preview
function updatePreview() {
  // 1. Calculate Totals
  let subTotal = 0;
  appState.items.forEach((item) => {
    subTotal += (Number(item.qty) || 0) * (Number(item.rate) || 0);
  });

  let cgstAmount = 0;
  let sgstAmount = 0;
  let igstAmount = 0;
  let grandTotal = subTotal;

  if (appState.gstMode === 'with-gst') {
    cgstAmount = Math.round((subTotal * 0.09) * 100) / 100;
    sgstAmount = Math.round((subTotal * 0.09) * 100) / 100;
    grandTotal = subTotal + cgstAmount + sgstAmount;
  } else if (appState.gstMode === 'igst') {
    igstAmount = Math.round((subTotal * 0.18) * 100) / 100;
    grandTotal = subTotal + igstAmount;
  } else {
    grandTotal = subTotal;
  }

  const words = convertNumberToWords(grandTotal);

  // Update Sidebar & Mobile Header totals
  document.getElementById('sidebarGrandTotal').textContent = formatCurrency(grandTotal);
  const mobileTotalBadge = document.getElementById('mobileTotalBadge');
  if (mobileTotalBadge) {
    mobileTotalBadge.textContent = formatCurrency(grandTotal);
  }

  // 2. Perform Dynamic Multi-Page Pagination
  const pages = paginateInvoice({ subTotal, grandTotal, cgstAmount, sgstAmount, igstAmount, words });
  const totalPages = pages.length;

  // Update Page Count Tag
  const pageCountTag = document.getElementById('pageCountTag');
  if (pageCountTag) {
    pageCountTag.textContent = totalPages === 1 ? '1 Page (A4)' : `${totalPages} Pages (A4 Multi-Page)`;
  }

  // 3. Render all pages into the container
  const container = document.getElementById('invoicePagesContainer');
  let fullPagesHtml = '';

  pages.forEach((pageEntry, pageIndex) => {
    const isLastPage = (pageIndex === totalPages - 1);
    if (pageEntry && !Array.isArray(pageEntry) && pageEntry.termsContinuation) {
      fullPagesHtml += buildTermsContinuationPage(pageIndex, totalPages, pageEntry.termsContinuation, pageEntry.start);
      return;
    }
    const pageItems = pageEntry.items;
    fullPagesHtml += buildPageHtml(
      pageIndex,
      totalPages,
      pageItems,
      isLastPage,
      subTotal,
      grandTotal,
      cgstAmount,
      sgstAmount,
      igstAmount,
      words,
      {
        summaryOnly: pageEntry.summaryOnly,
        showBottom: pageEntry.summary,
        terms: pageEntry.terms || []
      }
    );
  });

  container.innerHTML = fullPagesHtml;
}

// Print a standalone copy outside the scrolling editor and zoomed preview.
function prepareInvoicePrint() {
  updatePreview();
  const preview = document.getElementById('invoicePagesContainer');
  let printRoot = document.getElementById('invoicePrintRoot');
  if (!printRoot) {
    printRoot = document.createElement('div');
    printRoot.id = 'invoicePrintRoot';
    document.body.appendChild(printRoot);
  }
  printRoot.innerHTML = preview.innerHTML;
  printRoot.querySelectorAll('[id]').forEach(element => element.removeAttribute('id'));
}

function invoicePdfName() {
  const type = documentName(appState.docType).replace(/\s+/g, '_');
  const client = String(appState.clientName || 'Customer').trim();
  const number = String(appState.invoiceNo || '').trim();
  return [type, client, number].filter(Boolean).join('_')
    .replace(/[^\p{L}\p{N}_-]+/gu, '_').replace(/_+/g, '_').slice(0, 120);
}

let previousDocumentTitle = null;
function restorePrintTitle() {
  if (previousDocumentTitle !== null) document.title = previousDocumentTitle;
  previousDocumentTitle = null;
  document.getElementById('invoicePrintRoot')?.remove();
}

function printInvoice() {
  const suggested = invoicePdfName();
  const name = window.prompt('Enter a PDF filename', suggested);
  if (name === null) return;
  const cleanName = name.trim().replace(/\.pdf$/i, '').replace(/[\\/:*?"<>|]/g, '_') || suggested;
  previousDocumentTitle = document.title;
  document.title = cleanName;
  prepareInvoicePrint();
  window.print();
}

// ==========================================================================
// ITEM ACTIONS
// ==========================================================================
function addLineItem() {
  const newItem = {
    id: 'item-' + Date.now(),
    description: '',
    hsnCode: '',
    qty: 1,
    rate: 0
  };
  appState.items.push(newItem);
  renderEditorItems();
  updatePreview();
  saveState();

  // Scroll to bottom of line items and focus
  setTimeout(() => {
    const editor = document.getElementById('lineItemsEditor');
    const lastCard = editor.lastElementChild;
    if (lastCard) {
      lastCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      const descInput = lastCard.querySelector('.item-desc-input');
      if (descInput) descInput.focus();
    }
  }, 50);
}

function removeLineItem(id) {
  if (appState.items.length <= 1) {
    alert('Invoice must have at least one line item.');
    return;
  }
  appState.items = appState.items.filter(item => item.id !== id);
  renderEditorItems();
  updatePreview();
  saveState();
}

function updateDocLabels() {
  const docTitle = appState.docType || 'INVOICE';
  const isInv = docTitle === 'INVOICE';
  const docName = documentName(docTitle);

  const sectionTitle = document.getElementById('sectionTitleDoc');
  if (sectionTitle) sectionTitle.textContent = `${docName} Details`;

  const labelDocNo = document.getElementById('labelDocNo');
  if (labelDocNo) labelDocNo.textContent = `${docName} Number`;

  const labelDocDate = document.getElementById('labelDocDate');
  if (labelDocDate) labelDocDate.textContent = `${docName} Date`;

  const labelPoNumber = document.getElementById('labelPoNumber');
  if (labelPoNumber) {
    labelPoNumber.textContent = isInv ? 'Customer PO Number' : 'Customer PO / Ref Number';
  }

  const convertButton = document.getElementById('btnConvertQuoteToInvoice');
  if (convertButton) {
    convertButton.hidden = isInv;
    convertButton.textContent = docTitle === 'PROFORMA INVOICE' ? 'Convert to Invoice' : 'Convert Quote to Invoice';
  }
  const paymentFields = document.getElementById('proformaPaymentFields');
  if (paymentFields) paymentFields.hidden = docTitle !== 'PROFORMA INVOICE';
  const dcFields = document.getElementById('dcFields');
  if (dcFields) dcFields.hidden = docTitle !== 'DELIVERY CHALLAN';
  if (convertButton && docTitle === 'DELIVERY CHALLAN') convertButton.hidden = true;
}

function updateDateHint() {
  const hintEl = document.getElementById('hintInvoiceDateDisplay');
  const prefixEl = document.getElementById('hintInvoiceDatePrefix');
  const omitEl = document.getElementById('hintDateOmitNote');
  const formattedDate = formatDateDisplay(appState.invoiceDate);
  if (hintEl) hintEl.textContent = formattedDate || 'No date';
  if (prefixEl) prefixEl.textContent = formattedDate ? 'Selected: ' : '';
  if (omitEl) omitEl.style.display = formattedDate ? 'none' : 'inline';
}

// Toast notification helper
let toastTimeout = null;
function showToast(message, type = 'info') {
  const toast = document.getElementById('appToast');
  if (!toast) return;

  const iconSvg = type === 'success'
    ? `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#10b981" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>`
    : (type === 'error'
      ? `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#ef4444" stroke-width="2.5"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>`
      : `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#38bdf8" stroke-width="2.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>`);

  toast.innerHTML = `${iconSvg}<span>${message}</span>`;
  toast.className = `app-toast toast-${type} show`;

  if (toastTimeout) clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => {
    toast.classList.remove('show');
  }, 3800);
}

// ==========================================================================
// FILE IMPORT & EXPORT ENGINE (LOCAL FILE EDITING)
// ==========================================================================

/**
 * Handles file reading for uploaded local file (.pdf, .json, .csv)
 */
function openInvoiceFilePicker(input) {
  if (!input) return;
  try {
    if (typeof input.showPicker === 'function') {
      input.showPicker();
      return;
    }
  } catch (err) {
    // Fall back to click() for browsers that expose but restrict showPicker().
  }
  input.click();
}

function handleFiles(files) {
  if (!files || files.length === 0) return;
  const file = files[0];
  const lowerName = file.name.toLowerCase();
  const fileType = String(file.type || '').toLowerCase();

  // 1. PDF File Upload
  if (lowerName.endsWith('.pdf') || fileType === 'application/pdf') {
    showToast(`Reading invoice PDF "${file.name}"...`, 'info');
    const readPdf = async () => {
      try {
        const buffer = typeof file.arrayBuffer === 'function'
          ? await file.arrayBuffer()
          : await new Promise((resolve, reject) => {
              const reader = new FileReader();
              reader.onload = () => resolve(reader.result);
              reader.onerror = () => reject(new Error('The selected file could not be read.'));
              reader.readAsArrayBuffer(file);
            });
        await loadInvoiceFromPdf(buffer, file.name);
      } catch (err) {
        console.error('PDF parsing error:', err);
        showToast('Error reading invoice PDF: ' + (err.message || 'Please try saving it again as a standard PDF.'), 'error');
      }
    };
    readPdf();
    return;
  }

  // 2. Text-based files (.json, .csv)
  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const content = e.target.result;
      if (lowerName.endsWith('.csv')) {
        loadInvoiceFromCsv(content, file.name);
      } else {
        // Try JSON first (handles .json or any text JSON)
        loadInvoiceFromJson(content, file.name);
      }
    } catch (err) {
      console.error('File load error:', err);
      showToast('Error reading file: ' + err.message, 'error');
    }
  };

  reader.onerror = () => {
    showToast('Failed to read local file.', 'error');
  };

  reader.readAsText(file);
}

async function receiveSharedDocument() {
  const url = new URL(window.location.href);
  const token = url.searchParams.get('shared');
  if (url.searchParams.has('shareError')) showToast('The shared file could not be received. Please use Upload PDF.', 'error');
  if (!token) return;
  try {
    if (!/^[a-f0-9-]{36}$/i.test(token)) throw new Error('Invalid shared document reference.');
    const cache = await caches.open('mithra-shared-documents-v1');
    const key = new URL(`shared-document/${token}`, new URL('./', window.location.href));
    const response = await cache.match(key.href);
    if (!response) throw new Error('The shared document is no longer available.');
    const name = decodeURIComponent(response.headers.get('X-File-Name') || 'Shared.pdf');
    const file = new File([await response.blob()], name, { type: response.headers.get('Content-Type') || '' });
    await cache.delete(key.href);
    handleFiles([file]);
  } catch (error) {
    showToast(error.message || 'Unable to open shared document.', 'error');
  } finally {
    url.searchParams.delete('shared');
    url.searchParams.delete('shareError');
    window.history.replaceState(null, '', url.href);
  }
}

function setupDocumentSharing() {
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    navigator.serviceWorker.register('./service-worker.js').catch(error => console.warn('Share registration failed:', error));
  }
  receiveSharedDocument();
}

function extractClientDetails(lines) {
  let inClientSection = false;
  let expectingAddressValue = false;
  let clientName = '';
  let explicitAddress1 = '';
  let explicitAddress2 = '';
  const looseClientLines = [];
  const looseAddressLines = [];

  const addAddressLine = (value, lineNumber) => {
    const clean = String(value || '').replace(/\s*,\s*/g, ', ').replace(/\s+/g, ' ').trim();
    if (!clean) return;
    if (lineNumber === '2') explicitAddress2 = [explicitAddress2, clean].filter(Boolean).join(', ');
    else if (!explicitAddress1) explicitAddress1 = clean;
    else explicitAddress2 = [explicitAddress2, clean].filter(Boolean).join(', ');
  };

  for (const rawLine of lines) {
    const line = String(rawLine || '').replace(/\s+/g, ' ').trim();
    if (!line) continue;
    const clientLine = line.replace(/\s+SUPPLY\s*:.+$/i, '').trim() || line;
    const headerMatch = clientLine.match(/(?:P\s*R\s*O\s*F\s*O\s*R\s*M\s*A\s*I\s*N\s*V\s*O\s*I\s*C\s*E|I\s*N\s*V\s*O\s*I\s*C\s*E|INVOICE|Q\s*U\s*O\s*T\s*E(?:\s*A\s*T\s*I\s*O\s*N)?|QUOTATION|QUOTE|BILL|SOLD|SHIP)\s*T\s*O|(?:CLIENT|CUSTOMER|BUYER|CONSIGNEE)\s+(?:DETAILS|INFORMATION|INFO)|BILLING\s+DETAILS|^CONSIGNEE\s*:?$/i);
    if (headerMatch) {
      inClientSection = true;
      const remainder = clientLine.slice(headerMatch.index + headerMatch[0].length).replace(/^[\s:.-]+/, '').trim();
      if (remainder) looseClientLines.push(remainder);
      continue;
    }
    if (!inClientSection) continue;

    if (/ITEM\s+DESCRIPTION|S\.?\s*NO\.?|TAX\s+INFORMATION|BANK\s+DETAILS|AMOUNT\s+IN\s+WORDS|SUB\s+TOTAL|GRAND\s+TOTAL|AUTHORIZED\s+SIGNATORY/i.test(clientLine)) {
      inClientSection = false;
      expectingAddressValue = false;
      continue;
    }
    if (/^(?:SUPPLY|STATE\s+CODE|GST(?:IN|\s*NO)?|INVOICE\s+NO|QUOTE\s+NO|QUOTATION\s+NO|DATE|CUSTOMER\s+PO|PO\s+NO|REASON\s+FOR\s+MOVEMENT|CONSIGNEE\s+GSTIN|DUPLICATE\s+FOR|TRIPLICATE\s+FOR|ORIGINAL\s+FOR)\b/i.test(clientLine)) {
      expectingAddressValue = false;
      continue;
    }

    const addressMatch = clientLine.match(/(?:CUSTOMER\s+|CLIENT\s+|BILLING\s+|DELIVERY\s+)?ADDRESS(?:\s*(?:LINE\s*)?([12]))?\s*[:#.-]\s*(.*)$/i);
    if (addressMatch) {
      const lineNumber = addressMatch[1] || '1';
      if (addressMatch[2].trim()) addAddressLine(addressMatch[2], lineNumber);
      else expectingAddressValue = true;
      continue;
    }

    const nameMatch = clientLine.match(/^(?:(?:CUSTOMER|CLIENT|BUYER)\s+)?NAME\s*[:#.-]\s*(.+)$/i);
    if (nameMatch) {
      clientName = nameMatch[1].trim();
      continue;
    }

    if (/^(?:PHONE|MOBILE|TEL|EMAIL|GSTIN|GST\s*NO|SUPPLY)\b/i.test(clientLine) || /\b[\w.+-]+@[\w.-]+\.[A-Z]{2,}\b/i.test(clientLine)) continue;
    if (expectingAddressValue) {
      addAddressLine(clientLine);
      expectingAddressValue = false;
    } else {
      looseClientLines.push(clientLine);
    }
  }

  const cleanedLooseLines = looseClientLines
    .map(line => line.replace(/^(?:CUSTOMER|CLIENT|BUYER)\s*(?:NAME)?\s*[:#.-]\s*/i, '').trim())
    .filter(Boolean);
  if (!clientName && cleanedLooseLines.length) clientName = cleanedLooseLines.shift();
  looseAddressLines.push(...cleanedLooseLines);

  const clientAddress1 = explicitAddress1 || looseAddressLines.shift() || '';
  const clientAddress2 = [explicitAddress2, ...looseAddressLines].filter(Boolean).join(', ');
  return { clientName, clientAddress1, clientAddress2 };
}

function extractPdfTableItems(pdfItems) {
  const result = [];
  const pageNumbers = [...new Set(pdfItems.map(item => item.pageNum))];
  const parseNumber = (value) => {
    const cleaned = String(value || '').replace(/[₹,\s]/g, '');
    return /^\d+(?:\.\d+)?$/.test(cleaned) ? Number(cleaned) : null;
  };

  for (const pageNum of pageNumbers) {
    const pageItems = pdfItems.filter(item => item.pageNum === pageNum);
    const headerRows = [];
    pageItems.forEach(item => {
      const existing = headerRows.find(row => Math.abs(row.y - item.y) <= 3.5);
      if (existing) existing.items.push(item);
      else headerRows.push({ y: item.y, items: [item] });
    });
    const tableHeader = headerRows.find(row => /ITEM\s+DESCRIPTION/.test(
      row.items.map(item => item.str).join(' ').toUpperCase().replace(/\s+/g, ' ')
    ));
    if (!tableHeader) continue;

    const findHeaderItem = (pattern) => pageItems.find(item => pattern.test(item.str.trim()));
    const descriptionStart = Math.min(...tableHeader.items
      .filter(item => /ITEM|DESCRIPTION/i.test(item.str))
      .map(item => item.x));
    const snoParts = tableHeader.items.filter(item => item.x < descriptionStart && /^(?:S|\.|NO)$/i.test(item.str.trim()));
    const qtyHeader = findHeaderItem(/^QTY$/i);
    const rateHeader = findHeaderItem(/^RATE/i);
    const amountHeader = findHeaderItem(/^AMOUNT/i);
    if (!snoParts.length || !qtyHeader || !rateHeader || !amountHeader) continue;

    const snoLeft = Math.min(...snoParts.map(item => item.x));
    const snoRight = Math.max(...snoParts.map(item => item.x + (item.width || 0)));
    const centers = {
      sno: (snoLeft + snoRight) / 2,
      qty: qtyHeader.x + (qtyHeader.width || 0) / 2,
      rate: rateHeader.x + (rateHeader.width || 0) / 2,
      amount: amountHeader.x + (amountHeader.width || 0) / 2
    };
    const descriptionEnd = centers.qty - 18;
    const amountInWordsRow = headerRows.find(row => row.items.map(item => item.str).join(' ').toUpperCase().replace(/[^A-Z0-9]/g, '').includes('AMOUNTINWORDS'));
    const lowerTableY = amountInWordsRow ? amountInWordsRow.y : -Infinity;
    const rowMarkers = pageItems
      .filter(item => /^\d{1,3}$/.test(item.str.trim())
        && item.x < descriptionStart
        && Math.abs((item.x + (item.width || 0) / 2) - centers.sno) < 24
        && item.y < tableHeader.y - 8
        && (!Number.isFinite(lowerTableY) || item.y > lowerTableY + 8))
      .map(item => ({ number: item.str.trim(), y: item.y, x: item.x }))
      .sort((a, b) => b.y - a.y);

    const parsedRows = rowMarkers.map((marker, index) => {
      const getNearestRow = (item) => rowMarkers.reduce((best, row) =>
        Math.abs(item.y - row.y) < Math.abs(item.y - best.y) ? row : best, rowMarkers[0]);
      const numericValues = { qty: null, rate: null, amount: null };
      pageItems.forEach(item => {
        const value = parseNumber(item.str);
        if (value === null || Math.abs(item.y - marker.y) > 5 || getNearestRow(item) !== marker) return;
        const closestColumn = Object.keys(centers)
          .filter(key => key !== 'sno')
          .sort((a, b) => Math.abs(item.x - centers[a]) - Math.abs(item.x - centers[b]))[0];
        if (closestColumn && Math.abs(item.x - centers[closestColumn]) < 38) numericValues[closestColumn] = value;
      });

      const descriptionItems = pageItems
        .filter(item => item.x >= descriptionStart - 2 && item.x < descriptionEnd
          && item.y < tableHeader.y - 5
          && (!Number.isFinite(lowerTableY) || item.y > lowerTableY + 5)
          && getNearestRow(item) === marker
          && Math.abs(item.y - marker.y) <= 38);
      const descriptionRows = [];
      descriptionItems.sort((a, b) => b.y - a.y || a.x - b.x).forEach(item => {
        let row = descriptionRows.find(candidate => Math.abs(candidate.y - item.y) <= 3.5);
        if (!row) {
          row = { y: item.y, x: item.x, parts: [] };
          descriptionRows.push(row);
        }
        row.parts.push(item);
      });
      const description = descriptionRows
        .sort((a, b) => b.y - a.y)
        .map(row => row.parts.sort((a, b) => a.x - b.x).map(item => item.str.trim()).join(' '))
        .join(' ')
        .replace(/\s*HSN(?:\/SAC)?\s*[:.-]?\s*[A-Z0-9]+/ig, '')
        .replace(/\s+/g, ' ')
        .trim();
      const hsnText = pageItems
        .filter(item => item.x >= descriptionStart - 2 && item.x < descriptionEnd
          && Math.abs(item.y - marker.y) <= 38 && getNearestRow(item) === marker)
        .map(item => item.str).join(' ');
      const hsnMatch = hsnText.match(/HSN(?:\/SAC)?\s*[:.-]?\s*([A-Z0-9]+)/i);

      if (!description || numericValues.qty === null || numericValues.rate === null || numericValues.amount === null) return null;
      return {
        id: `item-${Date.now()}-${pageNum}-${index + 1}`,
        description,
        hsnCode: hsnMatch ? hsnMatch[1] : '',
        qty: numericValues.qty || 1,
        rate: numericValues.rate
      };
    }).filter(Boolean);

    result.push(...parsedRows);
  }
  return result;
}

/**
 * Parses and populates invoice/quote data from an uploaded PDF file
 */
async function loadInvoiceFromPdf(arrayBuffer, fileName) {
  if (!window.pdfjsLib) {
    throw new Error('PDF parsing engine not initialized. Please ensure pdf.js is loaded.');
  }

  // Use the bundled PDF.js worker; retry in fake-worker mode for restrictive browsers.
  try {
    window.pdfjsLib.GlobalWorkerOptions.workerSrc = new URL('./lib/pdf.worker.min.js', document.baseURI).href;
  } catch (wErr) {
    console.warn('Worker configuration note:', wErr);
  }

  let doc;
  try {
    const loadingTask = window.pdfjsLib.getDocument({
      data: new Uint8Array(arrayBuffer),
      useSystemFonts: true,
      isEvalSupported: false
    });
    doc = await loadingTask.promise;
  } catch (docErr) {
    console.warn('PDF getDocument attempt 1 failed, retrying with raw buffer...', docErr);
    const retryTask = window.pdfjsLib.getDocument({
      data: new Uint8Array(arrayBuffer),
      useSystemFonts: true,
      disableWorker: true,
      isEvalSupported: false
    });
    doc = await retryTask.promise;
  }

  const allLines = [];
  const pdfTextItems = [];

  for (let pageNum = 1; pageNum <= doc.numPages; pageNum++) {
    const page = await doc.getPage(pageNum);
    const textContent = await page.getTextContent();

    // Sort items top-to-bottom (Y desc) then left-to-right (X asc)
    const sorted = textContent.items
      .filter(it => it.str && it.str.trim())
      .sort((a, b) => {
        const diffY = b.transform[5] - a.transform[5];
        if (Math.abs(diffY) > 3.5) return diffY;
        return a.transform[4] - b.transform[4];
      });

    sorted.forEach(item => {
      pdfTextItems.push({
        str: item.str.trim(),
        x: item.transform[4],
        y: item.transform[5],
        width: item.width || 0,
        pageNum
      });
    });

    let currentY = null;
    let currentLine = [];
    sorted.forEach(item => {
      if (currentY === null || Math.abs(item.transform[5] - currentY) > 4.5) {
        if (currentLine.length > 0) allLines.push(currentLine);
        currentLine = [item.str.trim()];
        currentY = item.transform[5];
      } else {
        currentLine.push(item.str.trim());
      }
    });
    if (currentLine.length > 0) allLines.push(currentLine);
  }

  if (!allLines.length) {
    throw new Error('This PDF has no selectable text. Scanned or image-only PDFs cannot be imported for editing; use a text-based invoice PDF or JSON/CSV file.');
  }

  let docType = 'INVOICE';
  let invoiceNo = '';
  let invoiceDate = '';
  let poNumber = '';
  let supplyState = 'Tamil Nadu';
  let gstMode = 'without-gst';
  let items = extractPdfTableItems(pdfTextItems);
  const extractedTerms = [];

  const lineStrings = allLines.map(l => l.join(' '));
  const headingText = lineStrings.slice(0, 20).join(' ').toUpperCase().replace(/[^A-Z]/g, '');
  const isDc = lineStrings.slice(0, 20).some(line => /^(?:DELIVERYCHALLAN|DC(?:NO|NUMBER|DETAILS|$))/.test(line.toUpperCase().replace(/[^A-Z0-9]/g, '')));
  const isProforma = !isDc && headingText.includes('PROFORMAINVOICE');
  if (isDc) docType = 'DELIVERY CHALLAN';
  if (isProforma) docType = 'PROFORMA INVOICE';
  let importedAdvancePercent = 0;
  let importedPaymentMethod = '';
  let importedDcReason = '';
  let importedDcGstin = '';
  let importedDcCopy = 'ORIGINAL FOR CONSIGNEE';
  const clientDetails = extractClientDetails(lineStrings);
  let inTermsSection = false;

  for (let idx = 0; idx < lineStrings.length; idx++) {
    const line = lineStrings[idx];
    const upper = line.toUpperCase();

    // 1. Document Type (INVOICE, QUOTATION, QUOTE)
    const compactUpper = upper.replace(/[^A-Z0-9]/g, '');
    if (idx < 20 && !isProforma && !isDc) {
      if (/^(?:QUOTATION|QUOTATIONDETAILS|QUOTATIONNO)/.test(compactUpper)) {
        docType = 'QUOTATION';
      } else if (/^(?:QUOTE|QUOTEDETAILS|QUOTENO)/.test(compactUpper)) {
        docType = 'QUOTATION';
      } else if (/^(?:INVOICE|INVOICEDETAILS|INVOICENO)/.test(compactUpper)) {
        docType = 'INVOICE';
      }
    }

    // 2. Document Number
    const invMatch = line.match(/(?:Delivery\s*Challan|Challan|DC|Proforma\s*Invoice|Invoice|Quote|Quotation)\s*No\s*[.:]?\s*([A-Za-z0-9\/\s-]+?)(?=\s*GST|\s*Date|\s*State|\s*$)/i)
      || line.match(/MAC\s*\/\s*\d+\s*\/\s*[\w-]+/i);
    if (invMatch && !invoiceNo) {
      invoiceNo = (invMatch[1] || invMatch[0]).replace(/\s+/g, '');
    }

    // 3. Document Date
    const dateMatch = line.match(/(?:Date\s*[.:]?\s*)?(\d{1,2}[-/\.]\d{1,2}[-/\.]\d{4})/i)
      || line.match(/(\d{4}-\d{2}-\d{2})/);
    if (dateMatch && !invoiceDate && (line.toLowerCase().includes('date') || dateMatch[0].length >= 10)) {
      invoiceDate = normalizeDateForInput(dateMatch[1] || dateMatch[0]);
    }

    // 4. Customer PO Number (Optional)
    const poMatch = line.match(/Customer\s*PO\s*[:.]?\s*([A-Za-z0-9\/\s-]+?)(?=\s*State|\s*Code|\s*$)/i)
      || line.match(/PO\s*No[.:\s]*([^\s|]+)/i);
    if (poMatch && !poNumber) {
      poNumber = (poMatch[1] || poMatch[0]).replace(/\s*\/\s*/g, '/').replace(/\s+/g, ' ').trim();
    }

    // Supply state may appear inside or outside the customer block.
    const supplyMatch = line.match(/Supply\s*:\s*([^|\n]+)/i);
    if (supplyMatch) supplyState = supplyMatch[1].trim();

    if (isProforma) {
      const advance = line.match(/advance\s*(?:requested|payment|amount)?\s*\(?\s*(\d+(?:\.\d+)?)\s*%/i);
      const method = line.match(/payment\s*method\s*[:.-]\s*(.+)/i);
      if (advance) importedAdvancePercent = Math.min(100, Math.max(0, Number(advance[1])));
      if (method) importedPaymentMethod = method[1].trim();
    }
    if (isDc) {
      const reason = line.match(/(?:reason\s*for\s*movement|nature\s*of\s*movement)\s*[:.-]\s*(.+)/i);
      const gstin = line.match(/(?:consignee|recipient|buyer|customer)\s*(?:GSTIN\s*\/\s*UIN|GSTIN|UIN)\s*[:.-]\s*([A-Z0-9]{15})/i)
        || line.match(/^\s*(?:GSTIN\s*\/\s*UIN|GSTIN|UIN)\s*[:.-]\s*([A-Z0-9]{15})/i);
      if (reason) importedDcReason = reason[1].trim();
      if (gstin) importedDcGstin = gstin[1].toUpperCase();
      if (/DUPLICATE FOR TRANSPORTER/i.test(line)) importedDcCopy = 'DUPLICATE FOR TRANSPORTER';
      if (/TRIPLICATE FOR CONSIGNER/i.test(line)) importedDcCopy = 'TRIPLICATE FOR CONSIGNER';
    }

    // Terms & Conditions Detection in PDF
    const compactTermsHeading = upper.replace(/[^A-Z0-9]/g, '');
    if (compactTermsHeading.includes('TERMSCONDITIONS') || compactTermsHeading.includes('TERMSANDCONDITIONS')) {
      inTermsSection = true;
      continue;
    }

    if (inTermsSection) {
      const compactLine = upper.replace(/[^A-Z0-9]/g, '');
      if (compactLine.includes('AUTHORIZEDSIGNATORY') || compactLine.includes('BANKDETAILS') || compactLine.includes('THANKYOU') || compactLine.includes('PAGE') || line.includes('@')) {
        inTermsSection = false;
      } else {
        const cleanTerm = line.replace(/^\d+[\.\)]\s*/, '').trim();
        if (cleanTerm && cleanTerm.length > 3) {
          extractedTerms.push(cleanTerm);
        }
      }
    }

    // 7. Table Line Items Extraction (Handles S.No, Description, HSN/SAC, Qty, Rate, Amount)
    const itemMatch = line.match(/^(\d+)\s+(.+?)\s+(\d+(?:\.\d+)?)\s+([\d,]+(?:\.\d{2})?)\s+([\d,]+(?:\.\d{2})?)$/);
    if (items.length === 0 && itemMatch) {
      let rawDesc = itemMatch[2].trim();
      let hsn = '';

      const hsnMatch = rawDesc.match(/HSN(?:\/SAC)?\s*[:.-]?\s*([A-Za-z0-9]+)/i);
      if (hsnMatch) {
        hsn = hsnMatch[1];
        rawDesc = rawDesc.replace(/HSN(?:\/SAC)?\s*[:.-]?\s*[A-Za-z0-9]+/i, '').trim();
      }

      items.push({
        id: 'item-' + Date.now() + '-' + itemMatch[1],
        description: rawDesc,
        hsnCode: hsn,
        qty: parseFloat(itemMatch[3]) || 1,
        rate: parseFloat(itemMatch[4].replace(/,/g, '')) || 0
      });
      continue;
    }

    // Check if subsequent standalone line is HSN/SAC code for previous item
    const standAloneHsn = line.match(/^HSN(?:\/SAC)?\s*[:.-]?\s*([A-Za-z0-9]+)$/i);
    if (standAloneHsn && items.length > 0 && !items[items.length - 1].hsnCode) {
      items[items.length - 1].hsnCode = standAloneHsn[1];
      continue;
    }

    // 8. GST Mode Detection
    if (line.includes('CGST') || line.includes('SGST')) {
      if (line.includes('₹ 0') || line.includes('₹0') || line.endsWith(' 0')) {
        gstMode = 'without-gst';
      } else {
        gstMode = 'with-gst';
      }
    } else if (line.includes('IGST') && !line.includes('₹ 0') && !line.includes('₹0')) {
      gstMode = 'igst';
    }
  }

  // Fallback line item extraction if strict regex found 0 items
  if (items.length === 0) {
    for (let line of lineStrings) {
      const relaxedMatch = line.match(/^(?:(\d+)\s+)?([A-Za-z].+?)\s+(\d+(?:\.\d+)?)\s+([\d,]+(?:\.\d{2})?)\s+([\d,]+(?:\.\d{2})?)$/);
      if (relaxedMatch) {
        const desc = relaxedMatch[2].trim();
        if (!desc.toUpperCase().includes('TOTAL') && !desc.toUpperCase().includes('GST') && !desc.toUpperCase().includes('BANK')) {
          let cleanDesc = desc;
          let hsn = '';
          const hsnMatch = cleanDesc.match(/HSN(?:\/SAC)?\s*[:.-]?\s*([A-Za-z0-9]+)/i);
          if (hsnMatch) {
            hsn = hsnMatch[1];
            cleanDesc = cleanDesc.replace(/HSN(?:\/SAC)?\s*[:.-]?\s*[A-Za-z0-9]+/i, '').trim();
          }
          items.push({
            id: 'item-' + Date.now() + '-' + items.length,
            description: cleanDesc,
            hsnCode: hsn,
            qty: parseFloat(relaxedMatch[3]) || 1,
            rate: parseFloat(relaxedMatch[4].replace(/,/g, '')) || 0
          });
        }
      }
    }
  }

  // Populate application state
  appState.docType = docType;
  if (isDc) {
    appState.dcReason = importedDcReason;
    appState.dcRecipientGstin = importedDcGstin;
    appState.dcCopy = importedDcCopy;
  }
  if (isProforma) {
    appState.advancePercent = importedAdvancePercent;
    appState.paymentMethod = importedPaymentMethod;
  }
  if (invoiceNo) appState.invoiceNo = invoiceNo;
  appState.invoiceDate = invoiceDate;
  appState.poNumber = poNumber || '';
  appState.clientName = clientDetails.clientName;
  appState.clientAddress1 = clientDetails.clientAddress1;
  appState.clientAddress2 = clientDetails.clientAddress2;
  if (supplyState) appState.supplyState = supplyState;
  appState.gstMode = gstMode;

  if (extractedTerms.length > 0) {
    appState.terms = extractedTerms;
    appState.showTerms = true;
  }

  if (items.length > 0) {
    appState.items = items;
  }

  // Sync editor controls & preview
  syncFormValues();
  renderEditorItems();
  updatePreview();
  saveState();

  // If on mobile, switch to Edit view
  const appLayout = document.getElementById('appLayout');
  const tabBtnEdit = document.getElementById('tabBtnEdit');
  const tabBtnPreview = document.getElementById('tabBtnPreview');
  if (appLayout && window.innerWidth <= 850) {
    appLayout.classList.remove('view-preview');
    appLayout.classList.add('view-edit');
    if (tabBtnEdit) tabBtnEdit.classList.add('active');
    if (tabBtnPreview) tabBtnPreview.classList.remove('active');
  }

  showToast(`Loaded "${appState.invoiceNo || 'Document'}" from PDF "${fileName}"! Ready to edit.`, 'success');
}

/**
 * Parses and populates invoice/quote data from JSON
 */
function loadInvoiceFromJson(jsonText, fileName) {
  let data;
  try {
    data = JSON.parse(jsonText);
  } catch (err) {
    // If not valid JSON, check if it might be CSV
    if (jsonText.includes(',')) {
      loadInvoiceFromCsv(jsonText, fileName);
      return;
    }
    showToast('Invalid JSON file format. Please check the file.', 'error');
    return;
  }

  // Handle nested object wrappers if present (e.g. { invoice: { ... } })
  const root = data.dc || data.deliveryChallan || data.proforma || data.invoice || data.data || data;

  // 1. Document Type
  const rawType = normalizeDocumentType(root.docType || root.doc_type || root.type || (data.dc || data.deliveryChallan ? 'DELIVERY CHALLAN' : data.proforma ? 'PROFORMA INVOICE' : ''));
  if (rawType) {
    appState.docType = rawType;
  }
  if (root.dcReason !== undefined) appState.dcReason = String(root.dcReason);
  if (root.dcRecipientGstin !== undefined) appState.dcRecipientGstin = String(root.dcRecipientGstin);
  if (root.dcCopy !== undefined) appState.dcCopy = String(root.dcCopy);
  if (root.advancePercent !== undefined || root.advance_percent !== undefined) {
    appState.advancePercent = Math.min(100, Math.max(0, Number(root.advancePercent ?? root.advance_percent) || 0));
  }
  if (root.paymentMethod !== undefined || root.payment_method !== undefined) {
    appState.paymentMethod = String(root.paymentMethod ?? root.payment_method ?? '');
  }

  // 2. Document Number
  if (root.invoiceNo !== undefined || root.invoice_no !== undefined || root.docNo !== undefined || root.number !== undefined) {
    appState.invoiceNo = String(root.invoiceNo || root.invoice_no || root.docNo || root.number || '');
  }

  // 3. Document Date (normalize to YYYY-MM-DD for picker)
  const rawDate = root.invoiceDate || root.invoice_date || root.date || root.docDate || root.formattedDate;
  if (rawDate) {
    appState.invoiceDate = normalizeDateForInput(rawDate);
  }

  // 4. Customer PO Number (Optional)
  if (root.poNumber !== undefined || root.po_number !== undefined || root.poNo !== undefined || root.customerPo !== undefined || root.po !== undefined) {
    appState.poNumber = String(root.poNumber || root.po_number || root.poNo || root.customerPo || root.po || '').trim();
  }

  // 5. Client details
  if (root.clientName !== undefined || root.client_name !== undefined || root.customerName !== undefined || root.client !== undefined) {
    appState.clientName = String(root.clientName || root.client_name || root.customerName || root.client || '');
  }
  if (root.clientAddress1 !== undefined || root.client_address1 !== undefined || root.address1 !== undefined) {
    appState.clientAddress1 = String(root.clientAddress1 || root.client_address1 || root.address1 || '');
  }
  if (root.clientAddress2 !== undefined || root.client_address2 !== undefined || root.address2 !== undefined) {
    appState.clientAddress2 = String(root.clientAddress2 || root.client_address2 || root.address2 || '');
  }
  if (root.supplyState !== undefined || root.supply_state !== undefined || root.state !== undefined) {
    appState.supplyState = String(root.supplyState || root.supply_state || root.state || 'Tamil Nadu');
  }

  // 6. GST Mode & Layout Density
  const rawGst = root.gstMode || root.gst_mode;
  if (['without-gst', 'with-gst', 'igst'].includes(rawGst)) {
    appState.gstMode = rawGst;
  }
  const rawDensity = root.layoutDensity || root.layout_density;
  if (['multi', 'compact'].includes(rawDensity)) {
    appState.layoutDensity = rawDensity;
  }

  // 7. Terms & Conditions
  if (root.showTerms !== undefined) {
    appState.showTerms = Boolean(root.showTerms);
  }
  if (Array.isArray(root.terms)) {
    appState.terms = root.terms;
  }

  // 8. Line Items (with HSN/SAC code)
  const rawItems = root.items || root.lineItems || root.line_items || root.products || root.services;
  if (Array.isArray(rawItems) && rawItems.length > 0) {
    appState.items = rawItems.map((item, idx) => ({
      id: 'item-' + Date.now() + '-' + idx,
      description: item.description || item.desc || item.name || item.title || '',
      hsnCode: item.hsnCode || item.hsn || item.sac || '',
      qty: parseFloat(item.qty || item.quantity || item.count || 1) || 1,
      rate: parseFloat(item.rate || item.price || item.unitPrice || item.unit_rate || 0) || 0
    }));
  }

  // 9. Company defaults (if present)
  if (root.company && typeof root.company === 'object') {
    appState.company = { ...appState.company, ...root.company };
  }

  // Sync editor & preview
  syncFormValues();
  renderEditorItems();
  updatePreview();
  saveState();

  // If on mobile, switch to Edit view
  const appLayout = document.getElementById('appLayout');
  const tabBtnEdit = document.getElementById('tabBtnEdit');
  const tabBtnPreview = document.getElementById('tabBtnPreview');
  if (appLayout && window.innerWidth <= 850) {
    appLayout.classList.remove('view-preview');
    appLayout.classList.add('view-edit');
    if (tabBtnEdit) tabBtnEdit.classList.add('active');
    if (tabBtnPreview) tabBtnPreview.classList.remove('active');
  }

  showToast(`Loaded "${appState.invoiceNo || 'Document'}" from ${fileName}! Ready to edit.`, 'success');
}

/**
 * Parses and populates invoice data from CSV file
 */
function loadInvoiceFromCsv(csvText, fileName) {
  const lines = csvText.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  if (lines.length === 0) {
    showToast('The CSV file is empty.', 'error');
    return;
  }

  const items = [];
  let isItemSection = false;

  for (let line of lines) {
    // Simple CSV parser supporting quotes
    const cells = line.split(',').map(c => c.trim().replace(/^["']|["']$/g, ''));
    if (cells.length < 2) continue;

    const key = cells[0].toLowerCase();
    const val = cells[1];

    if (key.includes('description') || key.includes('item') || key.includes('s.no')) {
      isItemSection = true;
      continue;
    }

    if (!isItemSection) {
      if (key === 'doctype' || key === 'doc type' || key === 'document type' || key === 'type') {
        const type = normalizeDocumentType(val);
        if (type) appState.docType = type;
      } else if (key === 'reason for movement') {
        appState.dcReason = val;
      } else if (key === 'consignee gstin' || key === 'recipient gstin') {
        appState.dcRecipientGstin = val.toUpperCase();
      } else if (key === 'copy type') {
        appState.dcCopy = val;
      } else if (key === 'advance percent' || key === 'advance (%)') {
        appState.advancePercent = Math.min(100, Math.max(0, Number(val) || 0));
      } else if (key === 'payment method') {
        appState.paymentMethod = val;
      } else if (key.includes('invoice no') || key.includes('doc no') || key === 'number') {
        appState.invoiceNo = val;
      } else if (key.includes('po') || key.includes('purchase order')) {
        appState.poNumber = val;
      } else if (key.includes('date')) {
        appState.invoiceDate = normalizeDateForInput(val);
      } else if (key.includes('client') || key.includes('customer')) {
        appState.clientName = val;
      } else if (key.includes('address 1') || key.includes('address1')) {
        appState.clientAddress1 = val;
      } else if (key.includes('address 2') || key.includes('address2')) {
        appState.clientAddress2 = val;
      } else if (key.includes('supply') || key.includes('place')) {
        appState.supplyState = val;
      }
    } else {
      // Line item row: [Description, HSN/SAC, Qty, Rate] or [Description, Qty, Rate]
      let desc = '';
      let hsn = '';
      let qty = 1;
      let rate = 0;

      if (cells.length >= 4 && !isNaN(parseFloat(cells[2]))) {
        desc = cells[0];
        hsn = cells[1];
        qty = parseFloat(cells[2]) || 1;
        rate = parseFloat(cells[3]) || 0;
      } else if (cells.length >= 3 && !isNaN(parseFloat(cells[1]))) {
        desc = cells[0];
        qty = parseFloat(cells[1]) || 1;
        rate = parseFloat(cells[2]) || 0;
      }

      if (desc) {
        items.push({
          id: 'item-' + Date.now() + '-' + items.length,
          description: desc,
          hsnCode: hsn,
          qty: qty,
          rate: rate
        });
      }
    }
  }

  if (items.length > 0) {
    appState.items = items;
  }

  syncFormValues();
  renderEditorItems();
  updatePreview();
  saveState();

  showToast(`Loaded ${items.length} items from CSV "${fileName}"! Ready to edit.`, 'success');
}

/**
 * Exports current invoice state to a local JSON file
 */
function exportInvoiceToFile() {
  const safeDocNo = (appState.invoiceNo || 'DRAFT').replace(/[^a-zA-Z0-9_-]/g, '_');
  const formattedDate = formatDateDisplay(appState.invoiceDate);
  const docType = appState.docType || 'INVOICE';
  const filename = `${docType}_${safeDocNo}_${formattedDate}.json`;

  const exportPayload = {
    app: 'Mithra Air Cool Invoice Suite',
    version: '1.0',
    exportDate: formatDateDisplay(new Date()),
    docType: appState.docType,
    dcReason: appState.dcReason,
    dcRecipientGstin: appState.dcRecipientGstin,
    dcCopy: appState.dcCopy,
    advancePercent: appState.advancePercent,
    paymentMethod: appState.paymentMethod,
    invoiceNo: appState.invoiceNo,
    invoiceDate: appState.invoiceDate,
    formattedDate: formattedDate,
    poNumber: appState.poNumber || '',
    clientName: appState.clientName,
    clientAddress1: appState.clientAddress1,
    clientAddress2: appState.clientAddress2,
    supplyState: appState.supplyState,
    gstMode: appState.gstMode,
    layoutDensity: appState.layoutDensity,
    showTerms: appState.showTerms !== false,
    terms: appState.terms || [],
    items: appState.items.map(item => ({
      description: item.description,
      hsnCode: item.hsnCode || '',
      qty: Number(item.qty) || 0,
      rate: Number(item.rate) || 0
    })),
    company: appState.company
  };

  const jsonBlob = new Blob([JSON.stringify(exportPayload, null, 2)], { type: 'application/json' });
  const downloadUrl = URL.createObjectURL(jsonBlob);
  const a = document.createElement('a');
  a.href = downloadUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(downloadUrl);

  showToast(`Saved "${filename}" to your computer!`, 'success');
}

// ==========================================================================
// FORM SYNCHRONIZATION & EVENT BINDINGS
// ==========================================================================
function bindFormInputs() {
  for (const [id, key] of [['inputDcReason', 'dcReason'], ['inputDcRecipientGstin', 'dcRecipientGstin'], ['inputDcCopy', 'dcCopy']]) {
    const field = document.getElementById(id);
    if (field) field.addEventListener('input', () => {
      appState[key] = key === 'dcRecipientGstin' ? field.value.toUpperCase() : field.value;
      updatePreview();
      saveState();
    });
  }
  const advanceInput = document.getElementById('inputAdvancePercent');
  const methodInput = document.getElementById('inputPaymentMethod');
  if (advanceInput) advanceInput.addEventListener('input', () => {
    appState.advancePercent = Math.min(100, Math.max(0, Number(advanceInput.value) || 0));
    updatePreview();
    saveState();
  });
  if (methodInput) methodInput.addEventListener('input', () => {
    appState.paymentMethod = methodInput.value;
    updatePreview();
    saveState();
  });
  // Document Type Selector (Invoice / Quotation / Quote)
  const docTypeBtns = document.querySelectorAll('#docTypeSelector button[data-doctype]');
  docTypeBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const type = btn.dataset.doctype;
      const previousType = appState.docType;
      appState.docType = type;
      docTypeBtns.forEach(b => b.classList.toggle('active', b.dataset.doctype === type));

      // Auto-switch terms preset if matching defaults
      if (type === 'DELIVERY CHALLAN' && [DEFAULT_INVOICE_TERMS, DEFAULT_QUOTE_TERMS].some(preset => JSON.stringify(appState.terms) === JSON.stringify(preset))) {
        appState.terms = [];
        const inputTermsText = document.getElementById('inputTermsText');
        if (inputTermsText) inputTermsText.value = '';
      } else if (previousType === 'DELIVERY CHALLAN' && !appState.terms.length && type !== 'DELIVERY CHALLAN') {
        appState.terms = [...(type === 'INVOICE' ? DEFAULT_INVOICE_TERMS : DEFAULT_QUOTE_TERMS)];
        const inputTermsText = document.getElementById('inputTermsText');
        if (inputTermsText) inputTermsText.value = appState.terms.join('\n');
      } else if (type === 'INVOICE' && JSON.stringify(appState.terms) === JSON.stringify(DEFAULT_QUOTE_TERMS)) {
        appState.terms = [...DEFAULT_INVOICE_TERMS];
        const inputTermsText = document.getElementById('inputTermsText');
        if (inputTermsText) inputTermsText.value = appState.terms.join('\n');
      } else if ((type === 'QUOTATION' || type === 'QUOTE' || type === 'PROFORMA INVOICE') && JSON.stringify(appState.terms) === JSON.stringify(DEFAULT_INVOICE_TERMS)) {
        appState.terms = [...DEFAULT_QUOTE_TERMS];
        const inputTermsText = document.getElementById('inputTermsText');
        if (inputTermsText) inputTermsText.value = appState.terms.join('\n');
      }

      updateDocLabels();
      updatePreview();
      saveState();
    });
  });

  const btnConvertQuoteToInvoice = document.getElementById('btnConvertQuoteToInvoice');
  if (btnConvertQuoteToInvoice) {
    btnConvertQuoteToInvoice.addEventListener('click', () => {
      const invoiceButton = document.querySelector('#docTypeSelector button[data-doctype="INVOICE"]');
      if (invoiceButton) invoiceButton.click();
      showToast('Converted to Invoice. Review the invoice number and date before downloading.', 'success');
    });
  }

  // Invoice / Document Meta
  const inputInvoiceNo = document.getElementById('inputInvoiceNo');
  const inputInvoiceDate = document.getElementById('inputInvoiceDate');
  const inputPoNumber = document.getElementById('inputPoNumber');

  inputInvoiceNo.value = appState.invoiceNo;
  inputInvoiceDate.value = normalizeDateForInput(appState.invoiceDate);
  updateDateHint();

  inputInvoiceNo.addEventListener('input', (e) => {
    appState.invoiceNo = e.target.value;
    updatePreview();
    saveState();
  });

  inputInvoiceDate.addEventListener('change', (e) => {
    appState.invoiceDate = e.target.value;
    updateDateHint();
    updatePreview();
    saveState();
  });

  const btnClearInvoiceDate = document.getElementById('btnClearInvoiceDate');
  const btnTodayInvoiceDate = document.getElementById('btnTodayInvoiceDate');
  if (btnClearInvoiceDate) {
    btnClearInvoiceDate.addEventListener('click', () => {
      appState.invoiceDate = '';
      inputInvoiceDate.value = '';
      updateDateHint();
      updatePreview();
      saveState();
    });
  }
  if (btnTodayInvoiceDate) {
    btnTodayInvoiceDate.addEventListener('click', () => {
      const today = new Date();
      appState.invoiceDate = [today.getFullYear(), String(today.getMonth() + 1).padStart(2, '0'), String(today.getDate()).padStart(2, '0')].join('-');
      inputInvoiceDate.value = appState.invoiceDate;
      updateDateHint();
      updatePreview();
      saveState();
    });
  }

  // Customer PO Number (Optional)
  if (inputPoNumber) {
    inputPoNumber.value = appState.poNumber || '';
    inputPoNumber.addEventListener('input', (e) => {
      appState.poNumber = e.target.value;
      updatePreview();
      saveState();
    });
  }

  // Client Info
  const inputClientName = document.getElementById('inputClientName');
  const inputClientAddress1 = document.getElementById('inputClientAddress1');
  const inputClientAddress2 = document.getElementById('inputClientAddress2');
  const inputSupplyState = document.getElementById('inputSupplyState');

  inputClientName.value = appState.clientName;
  inputClientAddress1.value = appState.clientAddress1;
  inputClientAddress2.value = appState.clientAddress2;
  inputSupplyState.value = appState.supplyState;

  inputClientName.addEventListener('input', (e) => {
    appState.clientName = e.target.value;
    updatePreview();
    saveState();
  });

  inputClientAddress1.addEventListener('input', (e) => {
    appState.clientAddress1 = e.target.value;
    updatePreview();
    saveState();
  });

  inputClientAddress2.addEventListener('input', (e) => {
    appState.clientAddress2 = e.target.value;
    updatePreview();
    saveState();
  });

  inputSupplyState.addEventListener('input', (e) => {
    appState.supplyState = e.target.value;
    updatePreview();
    saveState();
  });

  // GST Radios
  const gstRadios = document.querySelectorAll('input[name="gstMode"]');
  gstRadios.forEach(radio => {
    if (radio.value === appState.gstMode) {
      radio.checked = true;
    }
    radio.addEventListener('change', (e) => {
      appState.gstMode = e.target.value;
      updatePreview();
      saveState();
    });
  });

  // Page Density / Splitting Selector
  const btnMulti = document.getElementById('btnModeMultiPage');
  const btnCompact = document.getElementById('btnModeCompact');

  if (appState.layoutDensity === 'compact') {
    btnCompact.classList.add('active');
    btnMulti.classList.remove('active');
  } else {
    btnMulti.classList.add('active');
    btnCompact.classList.remove('active');
  }

  btnMulti.addEventListener('click', () => {
    appState.layoutDensity = 'multi';
    btnMulti.classList.add('active');
    btnCompact.classList.remove('active');
    updatePreview();
    saveState();
  });

  btnCompact.addEventListener('click', () => {
    appState.layoutDensity = 'compact';
    btnCompact.classList.add('active');
    btnMulti.classList.remove('active');
    updatePreview();
    saveState();
  });

  // Collapsible Company Inputs
  const bindCompanyInput = (id, key) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.value = appState.company[key] || '';
    el.addEventListener('input', (e) => {
      appState.company[key] = e.target.value;
      updatePreview();
      saveState();
    });
  };

  bindCompanyInput('inputGstNo', 'gstNo');
  bindCompanyInput('inputBankName', 'bankName');
  bindCompanyInput('inputAccountNo', 'accountNo');
  bindCompanyInput('inputIfsc', 'ifsc');
  bindCompanyInput('inputBranch', 'branch');
  bindCompanyInput('inputBeneficiary', 'beneficiary');
  bindCompanyInput('inputPhone', 'phone');
  bindCompanyInput('inputEmail', 'email');

  // Terms & Conditions Controls
  const toggleShowTerms = document.getElementById('toggleShowTerms');
  const inputTermsText = document.getElementById('inputTermsText');
  const btnPresetQuoteTerms = document.getElementById('btnPresetQuoteTerms');
  const btnPresetInvoiceTerms = document.getElementById('btnPresetInvoiceTerms');
  const btnClearTerms = document.getElementById('btnClearTerms');

  if (toggleShowTerms) {
    toggleShowTerms.checked = appState.showTerms !== false;
    toggleShowTerms.addEventListener('change', (e) => {
      appState.showTerms = e.target.checked;
      updatePreview();
      saveState();
    });
  }

  if (inputTermsText) {
    inputTermsText.value = Array.isArray(appState.terms) ? appState.terms.join('\n') : '';
    inputTermsText.addEventListener('input', (e) => {
      appState.terms = e.target.value.split('\n');
      updatePreview();
      saveState();
    });
  }

  if (btnPresetQuoteTerms) {
    btnPresetQuoteTerms.addEventListener('click', () => {
      appState.terms = [...DEFAULT_QUOTE_TERMS];
      appState.showTerms = true;
      if (toggleShowTerms) toggleShowTerms.checked = true;
      if (inputTermsText) inputTermsText.value = appState.terms.join('\n');
      updatePreview();
      saveState();
      showToast('Applied standard Quote terms.', 'info');
    });
  }

  if (btnPresetInvoiceTerms) {
    btnPresetInvoiceTerms.addEventListener('click', () => {
      appState.terms = [...DEFAULT_INVOICE_TERMS];
      appState.showTerms = true;
      if (toggleShowTerms) toggleShowTerms.checked = true;
      if (inputTermsText) inputTermsText.value = appState.terms.join('\n');
      updatePreview();
      saveState();
      showToast('Applied standard Invoice terms.', 'info');
    });
  }

  if (btnClearTerms) {
    btnClearTerms.addEventListener('click', () => {
      appState.terms = [];
      if (inputTermsText) inputTermsText.value = '';
      updatePreview();
      saveState();
      showToast('Terms cleared.', 'info');
    });
  }

  // Top Buttons
  document.getElementById('btnAddItem').addEventListener('click', addLineItem);
  document.getElementById('btnPrintInvoice').addEventListener('click', printInvoice);

  // Save / Export File Button
  const btnSaveFile = document.getElementById('btnSaveFile');
  if (btnSaveFile) {
    btnSaveFile.addEventListener('click', exportInvoiceToFile);
  }

  // Upload / Import File (Local File Editing)
  const fileUploadInput = document.getElementById('fileUploadInput');
  const btnUploadFile = document.getElementById('btnUploadFile');
  const btnUploadCardAction = document.getElementById('btnUploadCardAction');
  const fileDropZone = document.getElementById('fileDropZone');

  if (fileUploadInput) {
    fileUploadInput.addEventListener('change', (e) => {
      handleFiles(e.target.files);
      // Reset input so re-uploading the same file still triggers change
      e.target.value = '';
    });
  }

  if (btnUploadFile && fileUploadInput) {
    btnUploadFile.addEventListener('click', () => openInvoiceFilePicker(fileUploadInput));
  }

  if (btnUploadCardAction && fileUploadInput) {
    btnUploadCardAction.addEventListener('click', (e) => {
      e.stopPropagation();
      openInvoiceFilePicker(fileUploadInput);
    });
  }

  if (fileDropZone && fileUploadInput) {
    fileDropZone.addEventListener('click', () => openInvoiceFilePicker(fileUploadInput));

    fileDropZone.addEventListener('dragover', (e) => {
      e.preventDefault();
      fileDropZone.classList.add('drag-over');
    });

    fileDropZone.addEventListener('dragleave', () => {
      fileDropZone.classList.remove('drag-over');
    });

    fileDropZone.addEventListener('drop', (e) => {
      e.preventDefault();
      fileDropZone.classList.remove('drag-over');
      if (e.dataTransfer && e.dataTransfer.files) {
        handleFiles(e.dataTransfer.files);
      }
    });
  }

  document.getElementById('btnLoadSample').addEventListener('click', () => {
    if (confirm('Load original sample invoice data? Any unsaved edits will be replaced.')) {
      appState = JSON.parse(JSON.stringify(SAMPLE_DATA));
      syncFormValues();
      renderEditorItems();
      updatePreview();
      saveState();
      showToast('Sample invoice data loaded.', 'info');
    }
  });

  document.getElementById('btnNewInvoice').addEventListener('click', () => {
    if (confirm('Create new blank invoice?')) {
      let nextNo = 'MAC/12/25-26';
      const match = appState.invoiceNo.match(/MAC\/(\d+)\/(.*)/);
      if (match) {
        const num = parseInt(match[1], 10) + 1;
        nextNo = `MAC/${num}/${match[2]}`;
      }

      const today = new Date().toISOString().split('T')[0];

      appState.invoiceNo = nextNo;
      appState.invoiceDate = today;
      appState.poNumber = '';
      appState.clientName = '';
      appState.clientAddress1 = '';
      appState.clientAddress2 = '';
      appState.gstMode = 'without-gst';
      appState.showTerms = true;
      appState.terms = (appState.docType === 'INVOICE') ? [...DEFAULT_INVOICE_TERMS] : [...DEFAULT_QUOTE_TERMS];
      appState.items = [
        {
          id: 'item-' + Date.now(),
          description: '',
          hsnCode: '',
          qty: 1,
          rate: 0
        }
      ];

      syncFormValues();
      renderEditorItems();
      updatePreview();
      saveState();
      showToast('Created new blank document MAC/' + nextNo, 'info');
    }
  });

  // Mobile Navigation Setup
  setupMobileNavigation();

  // Zoom Controls
  setupZoomControls();
}

function syncFormValues() {
  appState.docType = normalizeDocumentType(appState.docType) || 'INVOICE';
  const dcReason = document.getElementById('inputDcReason');
  const dcGstin = document.getElementById('inputDcRecipientGstin');
  const dcCopy = document.getElementById('inputDcCopy');
  if (dcReason) dcReason.value = appState.dcReason || '';
  if (dcGstin) dcGstin.value = appState.dcRecipientGstin || '';
  if (dcCopy) dcCopy.value = appState.dcCopy || 'ORIGINAL FOR CONSIGNEE';
  const docType = appState.docType || 'INVOICE';
  const advanceInput = document.getElementById('inputAdvancePercent');
  const methodInput = document.getElementById('inputPaymentMethod');
  if (advanceInput) advanceInput.value = appState.advancePercent ?? 50;
  if (methodInput) methodInput.value = appState.paymentMethod || '';
  const docTypeBtns = document.querySelectorAll('#docTypeSelector button[data-doctype]');
  docTypeBtns.forEach(b => b.classList.toggle('active', b.dataset.doctype === docType));
  updateDocLabels();

  document.getElementById('inputInvoiceNo').value = appState.invoiceNo || '';
  document.getElementById('inputInvoiceDate').value = normalizeDateForInput(appState.invoiceDate);
  updateDateHint();

  const inputPoNumber = document.getElementById('inputPoNumber');
  if (inputPoNumber) {
    inputPoNumber.value = appState.poNumber || '';
  }

  document.getElementById('inputClientName').value = appState.clientName || '';
  document.getElementById('inputClientAddress1').value = appState.clientAddress1 || '';
  document.getElementById('inputClientAddress2').value = appState.clientAddress2 || '';
  document.getElementById('inputSupplyState').value = appState.supplyState || '';

  const gstRadio = document.querySelector(`input[name="gstMode"][value="${appState.gstMode}"]`);
  if (gstRadio) gstRadio.checked = true;

  const inputTermsText = document.getElementById('inputTermsText');
  if (inputTermsText) {
    inputTermsText.value = Array.isArray(appState.terms) ? appState.terms.join('\n') : '';
  }

  const toggleShowTerms = document.getElementById('toggleShowTerms');
  if (toggleShowTerms) {
    toggleShowTerms.checked = appState.showTerms !== false;
  }
}

// ==========================================================================
// MOBILE NAVIGATION CONTROLS
// ==========================================================================
function setupMobileNavigation() {
  const appLayout = document.getElementById('appLayout');
  const tabBtnEdit = document.getElementById('tabBtnEdit');
  const tabBtnPreview = document.getElementById('tabBtnPreview');
  const btnFloatingPrint = document.getElementById('btnFloatingPrint');
  const btnFloatingBack = document.getElementById('btnFloatingBack');

  appLayout.classList.add('view-edit');

  const switchView = (view) => {
    mobileActiveView = view;
    if (view === 'edit') {
      appLayout.classList.remove('view-preview');
      appLayout.classList.add('view-edit');
      tabBtnEdit.classList.add('active');
      tabBtnPreview.classList.remove('active');
    } else {
      appLayout.classList.remove('view-edit');
      appLayout.classList.add('view-preview');
      tabBtnPreview.classList.add('active');
      tabBtnEdit.classList.remove('active');
      // Auto-fit invoice to mobile screen width
      autoFitMobileZoom();
    }
  };

  tabBtnEdit.addEventListener('click', () => switchView('edit'));
  tabBtnPreview.addEventListener('click', () => switchView('preview'));
  if (btnFloatingPrint) {
    btnFloatingPrint.addEventListener('click', printInvoice);
  }
  if (btnFloatingBack) {
    btnFloatingBack.addEventListener('click', () => switchView('edit'));
  }
}

function autoFitMobileZoom() {
  const viewport = document.getElementById('previewViewport');
  if (viewport && window.innerWidth <= 850) {
    const availableWidth = window.innerWidth - 32;
    const targetScale = Math.min(1.0, Math.max(0.4, availableWidth / 794));
    const container = document.getElementById('invoicePagesContainer');
    if (container) {
      container.style.transform = `scale(${targetScale})`;
      document.getElementById('zoomDisplay').textContent = Math.round(targetScale * 100) + '%';
    }
  }
}

// ==========================================================================
// ZOOM CONTROLS
// ==========================================================================
function setupZoomControls() {
  const container = document.getElementById('invoicePagesContainer');
  const zoomDisplay = document.getElementById('zoomDisplay');

  const setZoom = (z) => {
    currentZoom = Math.min(Math.max(z, 0.4), 1.6);
    container.style.transform = `scale(${currentZoom})`;
    zoomDisplay.textContent = Math.round(currentZoom * 100) + '%';
  };

  document.getElementById('btnZoomIn').addEventListener('click', () => {
    setZoom(currentZoom + 0.1);
  });

  document.getElementById('btnZoomOut').addEventListener('click', () => {
    setZoom(currentZoom - 0.1);
  });

  document.getElementById('btnZoomReset').addEventListener('click', () => {
    const viewport = document.getElementById('previewViewport');
    const availableWidth = viewport.clientWidth - 48;
    const targetZoom = Math.min(1.0, availableWidth / 794);
    setZoom(targetZoom);
  });

  // Handle window resize
  window.addEventListener('resize', () => {
    if (window.innerWidth <= 850 && mobileActiveView === 'preview') {
      autoFitMobileZoom();
    }
  });
}

// ==========================================================================
// PERSISTENCE (LOCAL STORAGE)
// ==========================================================================
function saveState() {
  try {
    localStorage.setItem('mithra_invoice_app_state', JSON.stringify(appState));
  } catch (e) {
    console.warn('LocalStorage save failed:', e);
  }
}

function loadState() {
  try {
    const saved = localStorage.getItem('mithra_invoice_app_state');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        const defaults = JSON.parse(JSON.stringify(SAMPLE_DATA));
        const savedCompany = parsed.company && typeof parsed.company === 'object' && !Array.isArray(parsed.company)
          ? parsed.company
          : {};
        const savedItems = Array.isArray(parsed.items) ? parsed.items : defaults.items;
        appState = {
          ...defaults,
          ...parsed,
          company: { ...defaults.company, ...savedCompany },
          items: savedItems.filter(item => item && typeof item === 'object').map((item, index) => ({
            ...item,
            id: item.id || `item-${index + 1}`,
            description: item.description == null ? '' : String(item.description),
            hsnCode: item.hsnCode == null ? '' : String(item.hsnCode),
            qty: Number.isFinite(Number(item.qty)) ? Number(item.qty) : 1,
            rate: Number.isFinite(Number(item.rate)) ? Number(item.rate) : 0
          })),
          terms: Array.isArray(parsed.terms) ? parsed.terms.map(term => String(term)) : defaults.terms
        };
      }
    }
    // Backward compatibility fallbacks
    if (!Array.isArray(appState.terms)) {
      appState.terms = (appState.docType === 'INVOICE') ? [...DEFAULT_INVOICE_TERMS] : [...DEFAULT_QUOTE_TERMS];
    }
    if (appState.showTerms === undefined) {
      appState.showTerms = true;
    }
    if (Array.isArray(appState.items)) {
      appState.items.forEach(it => {
        if (it.hsnCode === undefined) it.hsnCode = '';
      });
    }
  } catch (e) {
    console.warn('LocalStorage load failed:', e);
  }
}

// ==========================================================================
// INITIALIZATION
// ==========================================================================
function loadMacBookingFromUrl() {
  const params = new URLSearchParams(window.location.search);
  if (params.get('macInvoice') !== '1') return;
  const price = Number(params.get('price')) || 0;
  const advance = Number(params.get('advance')) || 0;
  const description = params.get('description') || 'Used AC';
  const bookingId = params.get('bookingId') || '';
  appState.docType = 'INVOICE';
  appState.clientName = params.get('clientName') || '';
  appState.clientAddress1 = params.get('clientAddress1') || '';
  appState.clientAddress2 = params.get('clientAddress2') || '';
  appState.supplyState = 'Tamil Nadu';
  appState.gstMode = 'without-gst';
  appState.items = [{
    id: 'item-' + Date.now() + '-ac',
    description,
    hsnCode: params.get('hsn') || '8415',
    qty: 1,
    rate: price
  }];
  if (advance > 0) appState.items.push({
    id: 'item-' + Date.now() + '-advance',
    description: `Advance paid${bookingId ? ' - ' + bookingId : ''}`,
    hsnCode: '',
    qty: 1,
    rate: -advance
  });
}

document.addEventListener('DOMContentLoaded', () => {
  try {
    loadState();
    loadMacBookingFromUrl();
    bindFormInputs();
    syncFormValues();
    renderEditorItems();
    updatePreview();
    if (document.fonts) document.fonts.ready.then(() => updatePreview());
    window.addEventListener('beforeprint', prepareInvoicePrint);
    window.addEventListener('afterprint', restorePrintTitle);
    setupDocumentSharing();
    if (new URLSearchParams(window.location.search).get('macInvoice') === '1') saveState();
  } catch (err) {
    console.error('Invoice app initialization failed:', err);
    showToast(`The invoice app could not start: ${err.message || 'Check the browser console for details.'}`, 'error');
  }
});
