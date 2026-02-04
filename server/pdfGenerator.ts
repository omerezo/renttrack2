import PDFDocument from 'pdfkit';
import path from 'path';
import fs from 'fs';

const FONT_PATH = path.join(process.cwd(), 'server/fonts');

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
    name: string;
    tenantName: string;
    expectedRent: number;
    paidAmount: number;
    remainingAmount: number;
    status: string;
    paymentMethod: string;
  }>;
  labels: {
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

function reverseArabicText(text: string): string {
  const arabicRange = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/;
  if (!arabicRange.test(text)) return text;
  
  const parts = text.split(/(\d+(?:,\d{3})*(?:\.\d+)?%?)/);
  const reversed = parts.map(part => {
    if (/^\d/.test(part)) return part;
    if (arabicRange.test(part)) {
      return part.split('').reverse().join('');
    }
    return part;
  });
  return reversed.reverse().join('');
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

  const pageWidth = doc.page.width - 80;
  
  doc.font(fontBold).fontSize(18).text(reverseArabicText(data.appTitle), { align: 'center' });
  doc.moveDown(0.3);
  doc.font(fontRegular).fontSize(14).text(reverseArabicText(`${data.reportTitle} - ${data.month} ${data.year}`), { align: 'center' });
  doc.moveDown(0.3);
  doc.fontSize(10).fillColor('#666').text(reverseArabicText(data.printedOn), { align: 'center' });
  doc.fillColor('#000');
  
  doc.moveDown(1);
  doc.moveTo(40, doc.y).lineTo(555, doc.y).stroke('#ccc');
  doc.moveDown(1);

  const summaryY = doc.y;
  const boxWidth = (pageWidth - 30) / 4;
  
  const summaryItems = [
    { label: data.labels.totalCollected, value: data.totalCollected.toLocaleString(), color: '#1B4332' },
    { label: data.labels.totalRemaining, value: data.totalRemaining.toLocaleString(), color: '#B91C1C' },
    { label: data.labels.expectedRevenue, value: data.totalExpected.toLocaleString(), color: '#000' },
    { label: data.labels.collectionRate, value: `${data.collectionRate.toFixed(1)}%`, color: '#000' }
  ];

  summaryItems.forEach((item, i) => {
    const x = 40 + (i * (boxWidth + 10));
    doc.font(fontRegular).fontSize(9).fillColor('#666').text(reverseArabicText(item.label), x, summaryY, { width: boxWidth, align: 'center' });
    doc.font(fontBold).fontSize(14).fillColor(item.color).text(item.value, x, summaryY + 15, { width: boxWidth, align: 'center' });
  });
  doc.fillColor('#000');
  
  doc.y = summaryY + 50;
  doc.moveDown(1);

  const colWidths = [80, 80, 60, 60, 60, 50, 70];
  const tableX = 40;
  const headers = [
    data.labels.stores,
    data.labels.tenant,
    data.labels.expectedRent,
    data.labels.paidAmount,
    data.labels.remainingAmount,
    data.labels.status,
    data.labels.method
  ];

  let y = doc.y;
  doc.font(fontBold).fontSize(9).fillColor('#333');
  doc.rect(tableX, y - 5, pageWidth + 20, 20).fill('#f5f5f5');
  doc.fillColor('#333');
  
  let x = tableX + 5;
  headers.forEach((header, i) => {
    doc.text(reverseArabicText(header), x, y, { width: colWidths[i], align: 'center' });
    x += colWidths[i] + 5;
  });

  y += 25;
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

    x = tableX + 5;
    const values = [
      store.name,
      store.tenantName,
      store.expectedRent.toLocaleString(),
      store.paidAmount > 0 ? store.paidAmount.toLocaleString() : '-',
      store.remainingAmount.toLocaleString(),
      store.status,
      store.paymentMethod
    ];

    values.forEach((val, i) => {
      doc.text(reverseArabicText(String(val)), x, y, { width: colWidths[i], align: 'center' });
      x += colWidths[i] + 5;
    });

    y += 18;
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

  const pageWidth = doc.page.width - 80;
  
  doc.font(fontBold).fontSize(18).text(reverseArabicText(data.appTitle), { align: 'center' });
  doc.moveDown(0.3);
  doc.font(fontRegular).fontSize(14).text(reverseArabicText(`${data.reportTitle} - ${data.year}`), { align: 'center' });
  doc.moveDown(0.3);
  doc.fontSize(10).fillColor('#666').text(reverseArabicText(data.printedOn), { align: 'center' });
  doc.fillColor('#000');
  
  doc.moveDown(1);
  doc.moveTo(40, doc.y).lineTo(555, doc.y).stroke('#ccc');
  doc.moveDown(1);

  const summaryY = doc.y;
  const boxWidth = (pageWidth - 20) / 2;
  
  doc.font(fontRegular).fontSize(10).fillColor('#666').text(reverseArabicText(data.labels.totalAnnualCollection), 40, summaryY, { width: boxWidth, align: 'center' });
  doc.font(fontBold).fontSize(20).fillColor('#1B4332').text(data.grandTotal.toLocaleString(), 40, summaryY + 18, { width: boxWidth, align: 'center' });
  doc.font(fontRegular).fontSize(8).fillColor('#666').text(reverseArabicText(data.labels.acrossAllMonths), 40, summaryY + 42, { width: boxWidth, align: 'center' });

  doc.font(fontRegular).fontSize(10).fillColor('#666').text(reverseArabicText(data.labels.averageMonthly), 40 + boxWidth + 20, summaryY, { width: boxWidth, align: 'center' });
  doc.font(fontBold).fontSize(20).fillColor('#000').text(Math.round(data.averageMonthly).toLocaleString(), 40 + boxWidth + 20, summaryY + 18, { width: boxWidth, align: 'center' });
  
  doc.fillColor('#000');
  doc.y = summaryY + 70;
  doc.moveDown(1);

  const colWidths = [45, 75, 75, 40, 60, 60, 60, 50];
  const tableX = 40;
  const headers = [
    data.labels.storeId,
    data.labels.storeName,
    data.labels.tenantName,
    data.labels.monthsCount,
    data.labels.annualRent,
    data.labels.paidAmount,
    data.labels.remainingAmount,
    data.labels.status
  ];

  let y = doc.y;
  doc.font(fontBold).fontSize(8).fillColor('#333');
  doc.rect(tableX, y - 5, pageWidth + 20, 20).fill('#f5f5f5');
  doc.fillColor('#333');
  
  let x = tableX + 3;
  headers.forEach((header, i) => {
    doc.text(reverseArabicText(header), x, y, { width: colWidths[i], align: 'center' });
    x += colWidths[i] + 3;
  });

  y += 25;
  doc.font(fontRegular).fontSize(7);

  data.stores.forEach((store, idx) => {
    if (y > 750) {
      doc.addPage();
      y = 50;
    }

    if (idx % 2 === 0) {
      doc.rect(tableX, y - 3, pageWidth + 20, 16).fill('#fafafa');
    }
    doc.fillColor('#000');

    x = tableX + 3;
    const values = [
      `#${store.storeId}`,
      store.name,
      store.tenantName,
      '12',
      store.annualRent.toLocaleString(),
      store.paidAmount.toLocaleString(),
      store.remainingAmount.toLocaleString(),
      store.status
    ];

    values.forEach((val, i) => {
      doc.text(reverseArabicText(String(val)), x, y, { width: colWidths[i], align: 'center' });
      x += colWidths[i] + 3;
    });

    y += 16;
  });

  return doc;
}
