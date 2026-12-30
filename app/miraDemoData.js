import catalog from '../ai-backend/app/recruiter_assets/catalog.json';

const low = catalog.filter(item => item.currentStock <= item.minimumStock);
const units = catalog.reduce((sum, item) => sum + item.currentStock, 0);
const scanner = catalog.find(item => item.sku === 'SCN-10');

// Excerpts from the synthetic agreements in recruiter_assets, never user documents.
function delivery(sku, days, comparison) {
  const { supplier, version } = catalog.find(item => item.sku === sku);
  return { supplier, sku, version, page: 2, chunk: 2, comparison,
    quote: 'Delivery takes ' + days + ' calendar days from written order confirmation.' };
}

const schedule = delivery('SCN-10', 12);
const returns = { supplier: scanner.supplier, sku: scanner.sku, version: scanner.version, page: 3, chunk: 3,
  quote: 'Request a return within 14 calendar days of receipt. Include the purchase order number.' };

function pdf(page, quote) {
  return { filename: 'SCN-10.pdf', page, chunk: page, quote };
}

export const samples = [
  {
    question: 'List low stock products',
    variants: ['Show low stock', 'Which products are running low on stock?', 'Low stock products', 'List low stock items'],
    route: 'STRUCTURED', products: low,
    text: '**' + low.length + ' products** are at or below minimum, including the out-of-stock tote.',
  },
  {
    question: 'What does low stock mean in Inventrix?',
    variants: ['What is low stock?', 'What does low stock mean?', 'How is low stock calculated?'],
    route: 'APPLICATION_HELP',
    text: 'A product is low when its current stock is **at or below its minimum**. For example, 8 rolls with a minimum of 8 count as low stock. Zero stock is also marked out of stock.',
  },
  {
    question: 'Show inventory summary',
    variants: ['Inventory summary', 'Show my inventory summary', 'Summarize inventory', 'Show me an inventory summary'],
    route: 'STRUCTURED',
    text: '**' + units + ' units** across **' + catalog.length + ' products** in this sample.\n' +
      low.length + ' products are at or below minimum. One is out of stock. The other ' + (catalog.length - low.length) + ' are above minimum.',
  },
  {
    question: 'How long does standard delivery take for SKU SCN-10?',
    variants: ['SCN-10 delivery time', 'What is the delivery period for SCN-10?', 'When will the barcode scanner arrive?', 'How long does delivery take for SCN-10?'],
    route: 'SEMANTIC', sources: [schedule],
    text: 'Cobalt Optics allows **12 calendar days** from written order confirmation for standard barcode scanner deliveries.',
  },
  {
    question: 'What is the return window for SKU SCN-10?',
    variants: ['SCN-10 return window', 'How long do I have to return the scanner?', 'What is the return window for SCN-10?'],
    route: 'SEMANTIC', sources: [returns],
    text: 'Request a return within **14 calendar days of receipt** and include the purchase order number.',
  },
  {
    question: 'Which low-stock products have delivery times over seven days?',
    variants: ['Which low-stock products have suppliers whose delivery time exceeds seven days?', 'Which low stock items take over 7 days to deliver?', 'Low stock with delivery over 7 days'],
    route: 'HYBRID', products: [scanner],
    sources: [{ ...schedule, comparison: 'over' }, delivery('PRT-42', '5-10', 'uncertain'),
      delivery('ROL-80', 7, 'within'), delivery('BIN-24', 4, 'within')],
    text: 'Only the **barcode scanner** definitely exceeds seven days (12 days). The label printer takes 5-10 days, so it may exceed seven. Receipt rolls take 7 days and totes take 4.',
  },
  {
    question: 'Summarize the SCN-10 supplier PDF',
    variants: ['Summarize this PDF', 'Summarize the key terms of this PDF', 'Summarize this supplier PDF', 'SCN-10 PDF summary'],
    route: 'PDF',
    sources: [pdf(2, schedule.quote), pdf(3, returns.quote), pdf(5, 'Payment is due within 30 calendar days of an accepted invoice.')],
    text: 'Cobalt Optics supplies barcode scanners. Standard delivery takes 12 calendar days from written order confirmation. Request returns within 14 calendar days of receipt. Payment is due within 30 calendar days of an accepted invoice.',
  },
  {
    question: 'Barcode scanner ka kitna stock bacha hai?',
    variants: ['Barcode scanner ka stock kitna hai?', 'SCN-10 ka stock kitna hai?', 'Barcode scanner kitne bache hain?', 'SCN-10 ka kitna stock bacha hai?'],
    route: 'STRUCTURED', products: [scanner],
    text: 'Barcode scanner ke **' + scanner.currentStock + ' units** bache hain. Minimum ' + scanner.minimumStock + ' hai, isliye stock ' +
      (scanner.minimumStock - scanner.currentStock) + ' units kam hai.',
  },
].map(sample => ({ products: [], sources: [], ...sample }));

function normalize(value) {
  return value.toLowerCase().replace(/[?.!,]+$/g, '').replace(/[-\s]+/g, ' ').trim().replace(/^please /, '').replace(/\b7\b/g, 'seven');
}

const answers = new Map(samples.flatMap(sample =>
  [sample.question, ...sample.variants].map(question => [normalize(question), sample])));

export function matchSample(value) {
  return answers.get(normalize(value.trim()));
}
