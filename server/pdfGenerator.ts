import PDFDocument from 'pdfkit';
import path from 'path';
import fs from 'fs';

const FONT_PATH = path.join(process.cwd(), 'server/fonts');
const LOGO_PATH = path.join(process.cwd(), 'server/assets/logo.png');

interface MonthlyReportData {
  month: string;
  year: string;
  appTitle: string;
  reportTitle: string;
  printedOn: string;
  totalCollected: number;
  totalExpected: number;
  totalRemaining: number;
  collectionRate: number;
  stores: Array<{
    storeId: string;
    name: string;
    tenantName: string;
    expectedRent: number;
    paidAmount: number;
    remainingAmount: number;
    status: string;
    paymentMethod: string;
  }>;
  labels: {
    storeId: string;
    stores: string;
    tenant: string;
    expectedRent: string;
    paidAmount: string;
    remainingAmount: string;
    status: string;
    method: string;
    totalCollected: string;
    totalRemaining: string;
    expectedRevenue: string;
    collectionRate: string;
  };
}

interface AnnualReportData {
  year: string;
  appTitle: string;
  reportTitle: string;
  printedOn: string;
  grandTotal: number;
  averageMonthly: number;
  stores: Array<{
    storeId: string;
    name: string;
    tenantName: string;
    annualRent: number;
    paidAmount: number;
    remainingAmount: number;
    status: string;
  }>;
  labels: {
    storeId: string;
    storeName: string;
    tenantName: string;
    monthsCount: string;
    annualRent: string;
    paidAmount: string;
    remainingAmount: string;
    status: string;
    totalAnnualCollection: string;
    averageMonthly: string;
    acrossAllMonths: string;
  };
}


// Check if text contains Arabic characters
function isArabicText(text: string): boolean {
  const arabicRange = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/;
  return arabicRange.test(text);
}

// Convert Arabic-Indic numerals (٠-٩) to Western Arabic numerals (0-9)
function toEnglishNumbers(text: string): string {
  const arabicNumerals = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
  let result = text;
  arabicNumerals.forEach((arabic, index) => {
    result = result.replace(new RegExp(arabic, 'g'), index.toString());
  });
  return result;
}

// Process Arabic text for RTL display in PDFKit
// Reverse word order so sentences read right-to-left when rendered
// Keep individual word characters intact for proper ligatures
// Convert Arabic numerals to English ones
// IMPORTANT: Numbers must NOT have their digits reversed
function processArabicForPDF(text: string): string {
  if (!text) return '';
  
  // First convert any Arabic numerals to English
  text = toEnglishNumbers(text);
  
  const arabicRange = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/;
  if (!arabicRange.test(text)) return text;
  
  // Split text into segments: Arabic text, numbers, and whitespace
  // This ensures numbers like "12" don't get reversed to "21"
  const segments = text.match(/([\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\u0610-\u061A\uFE70-\uFEFF]+|[0-9]+[.,]?[0-9]*|[A-Za-z]+|[\s]+|[^\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\u0610-\u061A\uFE70-\uFEFF\s0-9A-Za-z]+)/g);
  
  if (!segments) return text;
  
  // Reverse the segment order for RTL display
  return segments.reverse().join('');
}

function addLogo(doc: InstanceType<typeof PDFDocument>): void {
  try {
    if (fs.existsSync(LOGO_PATH)) {
      const logoWidth = 60;
      const pageWidth = doc.page.width;
      const x = (pageWidth - logoWidth) / 2;
      doc.image(LOGO_PATH, x, 30, { width: logoWidth });
      doc.y = 100; // Move cursor below logo
    }
  } catch (e) {
    console.log('Logo not available:', e);
  }
}

export function generateMonthlyReportPDF(data: MonthlyReportData): InstanceType<typeof PDFDocument> {
  const doc = new PDFDocument({ 
    size: 'A4', 
    margin: 40,
    bufferPages: true
  });

  const amiriFont = path.join(FONT_PATH, 'Amiri-Regular.ttf');
  const amiriBold = path.join(FONT_PATH, 'Amiri-Bold.ttf');
  
  let useAmiri = false;
  try {
    if (fs.existsSync(amiriFont) && fs.existsSync(amiriBold)) {
      doc.registerFont('Amiri', amiriFont);
      doc.registerFont('Amiri-Bold', amiriBold);
      useAmiri = true;
    }
  } catch (e) {
    console.log('Using default font - Arabic fonts not available:', e);
  }
  
  const fontRegular = useAmiri ? 'Amiri' : 'Helvetica';
  const fontBold = useAmiri ? 'Amiri-Bold' : 'Helvetica-Bold';

  // Add logo at top center
  addLogo(doc);

  const pageWidth = doc.page.width - 80;
  
  // Helper to process text for Arabic RTL
  const p = processArabicForPDF;
  
  // Detect if Arabic report
  const isArabic = isArabicText(data.appTitle);

  doc.font(fontBold).fontSize(20).text(p(data.appTitle), { align: 'center' });
  doc.moveDown(0.3);
  doc.font(fontRegular).fontSize(15).text(p(`${data.reportTitle} - ${data.month} ${data.year}`), { align: 'center' });
  doc.moveDown(0.3);
  doc.fontSize(11).fillColor('#666').text(p(data.printedOn), { align: 'center' });
  doc.fillColor('#000');
  
  doc.moveDown(1);
  doc.moveTo(40, doc.y).lineTo(555, doc.y).stroke('#ccc');
  doc.moveDown(1);

  const summaryY = doc.y;
  const boxWidth = (pageWidth - 30) / 4;
  
  let summaryItems = [
    { label: p(data.labels.totalCollected), value: data.totalCollected.toLocaleString(), color: '#1B4332' },
    { label: p(data.labels.totalRemaining), value: data.totalRemaining.toLocaleString(), color: '#B91C1C' },
    { label: p(data.labels.expectedRevenue), value: data.totalExpected.toLocaleString(), color: '#000' },
    { label: p(data.labels.collectionRate), value: `${data.collectionRate.toFixed(1)}%`, color: '#000' }
  ];
  
  // Reverse summary order for Arabic (RTL)
  if (isArabic) {
    summaryItems = summaryItems.reverse();
  }

  summaryItems.forEach((item, i) => {
    const x = 40 + (i * (boxWidth + 10));
    doc.font(fontRegular).fontSize(10).fillColor('#666').text(item.label, x, summaryY, { width: boxWidth, align: 'center' });
    doc.font(fontBold).fontSize(15).fillColor(item.color).text(item.value, x, summaryY + 16, { width: boxWidth, align: 'center' });
  });
  doc.fillColor('#000');
  
  doc.y = summaryY + 50;
  doc.moveDown(1);

  let colWidths = [40, 70, 70, 55, 55, 55, 50, 60];
  const tableX = 40;
  let headers = [
    p(data.labels.storeId),
    p(data.labels.stores),
    p(data.labels.tenant),
    p(data.labels.expectedRent),
    p(data.labels.paidAmount),
    p(data.labels.remainingAmount),
    p(data.labels.status),
    p(data.labels.method)
  ];

  // Reverse columns for Arabic (RTL)
  if (isArabic) {
    headers = headers.reverse();
    colWidths = colWidths.reverse();
  }

  let y = doc.y;
  doc.font(fontBold).fontSize(9).fillColor('#333');
  doc.rect(tableX, y - 5, pageWidth + 20, 22).fill('#f5f5f5');
  doc.fillColor('#333');
  
  let x = tableX + 3;
  headers.forEach((header, i) => {
    doc.text(header, x, y, { width: colWidths[i], align: 'center' });
    x += colWidths[i] + 3;
  });

  y += 27;
  doc.font(fontRegular).fontSize(8);

  data.stores.forEach((store, idx) => {
    if (y > 750) {
      doc.addPage();
      y = 50;
    }

    if (idx % 2 === 0) {
      doc.rect(tableX, y - 3, pageWidth + 20, 20).fill('#fafafa');
    }
    doc.fillColor('#000');

    x = tableX + 3;
    let values = [
      store.storeId,
      p(store.name),
      p(store.tenantName),
      store.expectedRent.toLocaleString(),
      store.paidAmount > 0 ? store.paidAmount.toLocaleString() : '-',
      store.remainingAmount.toLocaleString(),
      p(store.status),
      p(store.paymentMethod)
    ];

    // Reverse values for Arabic (RTL)
    if (isArabic) {
      values = values.reverse();
    }

    values.forEach((val, i) => {
      doc.text(String(val), x, y, { width: colWidths[i], align: 'center' });
      x += colWidths[i] + 3;
    });

    y += 20;
  });

  return doc;
}

export function generateAnnualReportPDF(data: AnnualReportData): InstanceType<typeof PDFDocument> {
  const doc = new PDFDocument({ 
    size: 'A4', 
    margin: 40,
    bufferPages: true
  });

  const amiriFont = path.join(FONT_PATH, 'Amiri-Regular.ttf');
  const amiriBold = path.join(FONT_PATH, 'Amiri-Bold.ttf');
  
  let useAmiri = false;
  try {
    if (fs.existsSync(amiriFont) && fs.existsSync(amiriBold)) {
      doc.registerFont('Amiri', amiriFont);
      doc.registerFont('Amiri-Bold', amiriBold);
      useAmiri = true;
    }
  } catch (e) {
    console.log('Using default font - Arabic fonts not available:', e);
  }
  
  const fontRegular = useAmiri ? 'Amiri' : 'Helvetica';
  const fontBold = useAmiri ? 'Amiri-Bold' : 'Helvetica-Bold';

  // Add logo at top center
  addLogo(doc);

  // Helper to process text for Arabic RTL
  const p = processArabicForPDF;

  // Detect if Arabic report
  const isArabic = isArabicText(data.appTitle);

  const pageWidth = doc.page.width - 80;
  
  doc.font(fontBold).fontSize(20).text(p(data.appTitle), { align: 'center' });
  doc.moveDown(0.3);
  doc.font(fontRegular).fontSize(15).text(p(`${data.reportTitle} - ${data.year}`), { align: 'center' });
  doc.moveDown(0.3);
  doc.fontSize(11).fillColor('#666').text(p(data.printedOn), { align: 'center' });
  doc.fillColor('#000');
  
  doc.moveDown(1);
  doc.moveTo(40, doc.y).lineTo(555, doc.y).stroke('#ccc');
  doc.moveDown(1);

  const summaryY = doc.y;
  const boxWidth = (pageWidth - 20) / 2;
  
  // For Arabic, swap the position of the two summary boxes
  const leftBox = isArabic ? 40 + boxWidth + 20 : 40;
  const rightBox = isArabic ? 40 : 40 + boxWidth + 20;
  
  doc.font(fontRegular).fontSize(11).fillColor('#666').text(p(data.labels.totalAnnualCollection), leftBox, summaryY, { width: boxWidth, align: 'center' });
  doc.font(fontBold).fontSize(22).fillColor('#1B4332').text(data.grandTotal.toLocaleString(), leftBox, summaryY + 20, { width: boxWidth, align: 'center' });
  doc.font(fontRegular).fontSize(9).fillColor('#666').text(p(data.labels.acrossAllMonths), leftBox, summaryY + 46, { width: boxWidth, align: 'center' });

  doc.font(fontRegular).fontSize(11).fillColor('#666').text(p(data.labels.averageMonthly), rightBox, summaryY, { width: boxWidth, align: 'center' });
  doc.font(fontBold).fontSize(22).fillColor('#000').text(Math.round(data.averageMonthly).toLocaleString(), rightBox, summaryY + 20, { width: boxWidth, align: 'center' });
  
  doc.fillColor('#000');
  doc.y = summaryY + 70;
  doc.moveDown(1);

  let colWidths = [45, 75, 75, 40, 60, 60, 60, 50];
  const tableX = 40;
  let headers = [
    p(data.labels.storeId),
    p(data.labels.storeName),
    p(data.labels.tenantName),
    p(data.labels.monthsCount),
    p(data.labels.annualRent),
    p(data.labels.paidAmount),
    p(data.labels.remainingAmount),
    p(data.labels.status)
  ];

  // Reverse columns for Arabic (RTL)
  if (isArabic) {
    headers = headers.reverse();
    colWidths = colWidths.reverse();
  }

  let y = doc.y;
  doc.font(fontBold).fontSize(9).fillColor('#333');
  doc.rect(tableX, y - 5, pageWidth + 20, 22).fill('#f5f5f5');
  doc.fillColor('#333');
  
  let x = tableX + 3;
  headers.forEach((header, i) => {
    doc.text(header, x, y, { width: colWidths[i], align: 'center' });
    x += colWidths[i] + 3;
  });

  y += 27;
  doc.font(fontRegular).fontSize(8);

  data.stores.forEach((store, idx) => {
    if (y > 750) {
      doc.addPage();
      y = 50;
    }

    if (idx % 2 === 0) {
      doc.rect(tableX, y - 3, pageWidth + 20, 18).fill('#fafafa');
    }
    doc.fillColor('#000');

    x = tableX + 3;
    let values = [
      `#${store.storeId}`,
      p(store.name),
      p(store.tenantName),
      '12',
      store.annualRent.toLocaleString(),
      store.paidAmount.toLocaleString(),
      store.remainingAmount.toLocaleString(),
      p(store.status)
    ];

    // Reverse values for Arabic (RTL)
    if (isArabic) {
      values = values.reverse();
    }

    values.forEach((val, i) => {
      doc.text(String(val), x, y, { width: colWidths[i], align: 'center' });
      x += colWidths[i] + 3;
    });

    y += 18;
  });

  return doc;
}

interface BankAccountReportData {
  appTitle: string;
  reportTitle: string;
  printedOn: string;
  accounts: Array<{
    bankName: string;
    accountNumber: string;
    notes: string;
    connectedSources: string[];
    systemBalance: number;
    totalDeposits: number;
    totalWithdrawals: number;
    expectedBalance: number;
    transactions: Array<{
      date: string;
      type: string;
      description: string;
      amount: number;
    }>;
  }>;
  labels: {
    bankName: string;
    accountNumber: string;
    notes: string;
    connectedSources: string;
    systemBalance: string;
    totalDeposits: string;
    totalWithdrawals: string;
    expectedBalance: string;
    date: string;
    type: string;
    description: string;
    amount: string;
    deposit: string;
    withdrawal: string;
    transactions: string;
    noTransactions: string;
  };
}

export function generateBankAccountsPDF(data: BankAccountReportData): InstanceType<typeof PDFDocument> {
  const doc = new PDFDocument({ 
    size: 'A4', 
    margin: 40,
    bufferPages: true
  });

  const amiriFont = path.join(FONT_PATH, 'Amiri-Regular.ttf');
  const amiriBold = path.join(FONT_PATH, 'Amiri-Bold.ttf');
  
  let useAmiri = false;
  try {
    if (fs.existsSync(amiriFont) && fs.existsSync(amiriBold)) {
      doc.registerFont('Amiri', amiriFont);
      doc.registerFont('Amiri-Bold', amiriBold);
      useAmiri = true;
    }
  } catch (e) {
    console.log('Using default font - Arabic fonts not available:', e);
  }
  
  const fontRegular = useAmiri ? 'Amiri' : 'Helvetica';
  const fontBold = useAmiri ? 'Amiri-Bold' : 'Helvetica-Bold';

  addLogo(doc);

  const p = processArabicForPDF;
  const isArabic = isArabicText(data.appTitle);
  const pageWidth = doc.page.width - 80;
  
  doc.font(fontBold).fontSize(20).text(p(data.appTitle), { align: 'center' });
  doc.moveDown(0.3);
  doc.font(fontRegular).fontSize(15).text(p(data.reportTitle), { align: 'center' });
  doc.moveDown(0.3);
  doc.fontSize(11).fillColor('#666').text(p(data.printedOn), { align: 'center' });
  doc.fillColor('#000');
  
  doc.moveDown(1);
  doc.moveTo(40, doc.y).lineTo(555, doc.y).stroke('#ccc');
  doc.moveDown(1);

  data.accounts.forEach((account, accountIdx) => {
    if (accountIdx > 0) {
      if (doc.y > 600) doc.addPage();
      else doc.moveDown(1.5);
    }

    doc.font(fontBold).fontSize(14).fillColor('#1B4332');
    doc.text(p(`${account.bankName} - ${account.accountNumber}`), { align: isArabic ? 'right' : 'left' });
    doc.fillColor('#000');
    
    if (account.notes) {
      doc.font(fontRegular).fontSize(9).fillColor('#666');
      doc.text(p(account.notes), { align: isArabic ? 'right' : 'left' });
      doc.fillColor('#000');
    }
    doc.moveDown(0.5);

    if (account.connectedSources.length > 0) {
      doc.font(fontRegular).fontSize(10).fillColor('#666');
      doc.text(p(`${data.labels.connectedSources}: ${account.connectedSources.join(', ')}`), { align: isArabic ? 'right' : 'left' });
      doc.fillColor('#000');
      doc.moveDown(0.5);
    }

    const summaryY = doc.y;
    const boxWidth = (pageWidth - 30) / 4;
    
    let summaryItems = [
      { label: p(data.labels.systemBalance), value: account.systemBalance.toLocaleString(), color: '#1B4332' },
      { label: p(data.labels.totalDeposits), value: account.totalDeposits.toLocaleString(), color: '#059669' },
      { label: p(data.labels.totalWithdrawals), value: account.totalWithdrawals.toLocaleString(), color: '#B91C1C' },
      { label: p(data.labels.expectedBalance), value: account.expectedBalance.toLocaleString(), color: account.expectedBalance >= 0 ? '#1B4332' : '#B91C1C' }
    ];
    
    if (isArabic) summaryItems = summaryItems.reverse();

    summaryItems.forEach((item, i) => {
      const x = 40 + (i * (boxWidth + 10));
      doc.font(fontRegular).fontSize(9).fillColor('#666').text(item.label, x, summaryY, { width: boxWidth, align: 'center' });
      doc.font(fontBold).fontSize(13).fillColor(item.color).text(item.value, x, summaryY + 14, { width: boxWidth, align: 'center' });
    });
    doc.fillColor('#000');
    doc.y = summaryY + 40;
    doc.moveDown(0.5);

    if (account.transactions.length > 0) {
      doc.font(fontBold).fontSize(10).text(p(data.labels.transactions), { align: isArabic ? 'right' : 'left' });
      doc.moveDown(0.3);

      let colWidths = [70, 60, 200, 80];
      let headers = [
        p(data.labels.date),
        p(data.labels.type),
        p(data.labels.description),
        p(data.labels.amount)
      ];

      if (isArabic) {
        headers = headers.reverse();
        colWidths = colWidths.reverse();
      }

      let y = doc.y;
      doc.font(fontBold).fontSize(8).fillColor('#333');
      doc.rect(40, y - 3, pageWidth + 20, 18).fill('#f5f5f5');
      doc.fillColor('#333');
      
      let x = 43;
      headers.forEach((header, i) => {
        doc.text(header, x, y, { width: colWidths[i], align: 'center' });
        x += colWidths[i] + 5;
      });

      y += 20;
      doc.font(fontRegular).fontSize(8);

      account.transactions.forEach((tx, idx) => {
        if (y > 750) {
          doc.addPage();
          y = 50;
        }

        if (idx % 2 === 0) {
          doc.rect(40, y - 3, pageWidth + 20, 16).fill('#fafafa');
        }
        doc.fillColor('#000');

        x = 43;
        const typeLabel = tx.type === 'deposit' ? data.labels.deposit : data.labels.withdrawal;
        let values = [
          tx.date,
          p(typeLabel),
          p(tx.description.length > 40 ? tx.description.substring(0, 40) + '...' : tx.description),
          `${tx.type === 'deposit' ? '+' : '-'}${tx.amount.toLocaleString()}`
        ];

        if (isArabic) values = values.reverse();

        const amountColor = tx.type === 'deposit' ? '#059669' : '#B91C1C';

        values.forEach((val, i) => {
          const isAmountCol = isArabic ? i === 0 : i === 3;
          if (isAmountCol) doc.fillColor(amountColor);
          doc.text(String(val), x, y, { width: colWidths[i], align: 'center' });
          if (isAmountCol) doc.fillColor('#000');
          x += colWidths[i] + 5;
        });

        y += 16;
      });
      doc.y = y;
    } else {
      doc.font(fontRegular).fontSize(9).fillColor('#666');
      doc.text(p(data.labels.noTransactions), { align: 'center' });
      doc.fillColor('#000');
    }

    doc.moveDown(0.5);
    doc.moveTo(40, doc.y).lineTo(555, doc.y).stroke('#eee');
  });

  return doc;
}

interface LedgerReportData {
  yearLabel: string;
  appTitle: string;
  reportTitle: string;
  printedOn: string;
  totalIncome: number;
  totalExpenses: number;
  availableCredit: number;
  transactionCount: number;
  entries: Array<{
    date: string;
    type: string;
    description: string;
    amountIn: number;
    amountOut: number;
    runningBalance: number;
  }>;
  labels: {
    date: string;
    transactionType: string;
    description: string;
    amountIn: string;
    amountOut: string;
    runningBalance: string;
    totalIncome: string;
    totalExpenses: string;
    availableCredit: string;
    financialSummary: string;
    transactionCount: string;
  };
}

export function generateLedgerPDF(data: LedgerReportData): InstanceType<typeof PDFDocument> {
  const doc = new PDFDocument({ 
    size: 'A4', 
    margin: 40,
    bufferPages: true
  });

  const amiriFont = path.join(FONT_PATH, 'Amiri-Regular.ttf');
  const amiriBold = path.join(FONT_PATH, 'Amiri-Bold.ttf');
  
  let useAmiri = false;
  try {
    if (fs.existsSync(amiriFont) && fs.existsSync(amiriBold)) {
      doc.registerFont('Amiri', amiriFont);
      doc.registerFont('Amiri-Bold', amiriBold);
      useAmiri = true;
    }
  } catch (e) {
    console.log('Using default font - Arabic fonts not available:', e);
  }
  
  const fontRegular = useAmiri ? 'Amiri' : 'Helvetica';
  const fontBold = useAmiri ? 'Amiri-Bold' : 'Helvetica-Bold';

  addLogo(doc);

  const p = processArabicForPDF;
  const isArabic = isArabicText(data.appTitle);
  const pageWidth = doc.page.width - 80;
  
  doc.font(fontBold).fontSize(20).text(p(data.appTitle), { align: 'center' });
  doc.moveDown(0.3);
  doc.font(fontRegular).fontSize(15).text(p(`${data.reportTitle} - ${data.yearLabel}`), { align: 'center' });
  doc.moveDown(0.3);
  doc.fontSize(11).fillColor('#666').text(p(data.printedOn), { align: 'center' });
  doc.fillColor('#000');
  
  doc.moveDown(1);
  doc.moveTo(40, doc.y).lineTo(555, doc.y).stroke('#ccc');
  doc.moveDown(1);

  const summaryY = doc.y;
  const boxWidth = (pageWidth - 30) / 4;
  
  let summaryItems = [
    { label: p(data.labels.totalIncome), value: data.totalIncome.toLocaleString(), color: '#1B4332' },
    { label: p(data.labels.totalExpenses), value: data.totalExpenses.toLocaleString(), color: '#B91C1C' },
    { label: p(data.labels.availableCredit), value: data.availableCredit.toLocaleString(), color: data.availableCredit >= 0 ? '#1B4332' : '#B91C1C' },
    { label: p(data.labels.transactionCount), value: data.transactionCount.toString(), color: '#000' }
  ];
  
  if (isArabic) {
    summaryItems = summaryItems.reverse();
  }

  summaryItems.forEach((item, i) => {
    const x = 40 + (i * (boxWidth + 10));
    doc.font(fontRegular).fontSize(10).fillColor('#666').text(item.label, x, summaryY, { width: boxWidth, align: 'center' });
    doc.font(fontBold).fontSize(15).fillColor(item.color).text(item.value, x, summaryY + 16, { width: boxWidth, align: 'center' });
  });
  doc.fillColor('#000');
  
  doc.y = summaryY + 50;
  doc.moveDown(1);

  let colWidths = [65, 50, 150, 65, 65, 65];
  const tableX = 40;
  let headers = [
    p(data.labels.date),
    p(data.labels.transactionType),
    p(data.labels.description),
    p(data.labels.amountIn),
    p(data.labels.amountOut),
    p(data.labels.runningBalance)
  ];

  if (isArabic) {
    headers = headers.reverse();
    colWidths = colWidths.reverse();
  }

  let y = doc.y;
  doc.font(fontBold).fontSize(9).fillColor('#333');
  doc.rect(tableX, y - 5, pageWidth + 20, 22).fill('#f5f5f5');
  doc.fillColor('#333');
  
  let x = tableX + 3;
  headers.forEach((header, i) => {
    doc.text(header, x, y, { width: colWidths[i], align: 'center' });
    x += colWidths[i] + 3;
  });

  y += 27;
  doc.font(fontRegular).fontSize(8);

  data.entries.forEach((entry, idx) => {
    if (y > 750) {
      doc.addPage();
      y = 50;
    }

    if (idx % 2 === 0) {
      doc.rect(tableX, y - 3, pageWidth + 20, 18).fill('#fafafa');
    }
    doc.fillColor('#000');

    x = tableX + 3;
    let values = [
      entry.date,
      p(entry.type),
      p(entry.description.length > 35 ? entry.description.substring(0, 35) + '...' : entry.description),
      entry.amountIn > 0 ? entry.amountIn.toLocaleString() : '-',
      entry.amountOut > 0 ? entry.amountOut.toLocaleString() : '-',
      entry.runningBalance.toLocaleString()
    ];

    if (isArabic) {
      values = values.reverse();
    }

    const balanceColor = entry.runningBalance >= 0 ? '#1B4332' : '#B91C1C';

    values.forEach((val, i) => {
      const isBalanceCol = isArabic ? i === 0 : i === 5;
      if (isBalanceCol) {
        doc.fillColor(balanceColor);
      }
      doc.text(String(val), x, y, { width: colWidths[i], align: 'center' });
      if (isBalanceCol) {
        doc.fillColor('#000');
      }
      x += colWidths[i] + 3;
    });

    y += 18;
  });

  return doc;
}
