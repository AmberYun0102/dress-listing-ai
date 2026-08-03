import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FileBlob, SpreadsheetFile } from '@oai/artifact-tool';
import { historicalNames, prohibitedBrandNames } from './used-names.js';

const root = path.dirname(fileURLToPath(import.meta.url));
const envText = await fs.readFile(path.join(root, '.env'), 'utf8').catch(() => '');
const apiKey = (process.env.OPENAI_API_KEY || envText.match(/^OPENAI_API_KEY=(.+)$/m)?.[1] || '').trim();
const port = Number(process.argv[2] || process.env.PORT || 4173);
const mime = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8' };
const listingTemplate = path.join(root, 'templates', 'listing-template.xlsx');
const reservedNamesPath = path.join(root, 'data', 'reserved-style-names.json');
let nameReservationQueue = Promise.resolve();

function send(res, status, body, type = 'application/json') {
  res.writeHead(status, { 'Content-Type': type });
  res.end(body);
}

function toCellValue(value) {
  return Array.isArray(value) ? value.join(', ') : (value || '');
}

function normaliseName(name) {
  return String(name || '').trim().toLowerCase();
}

async function readReservedNames() {
  const saved = await fs.readFile(reservedNamesPath, 'utf8').then(JSON.parse).catch(() => []);
  return new Set(Array.isArray(saved) ? saved.map(normaliseName) : []);
}

async function reserveStyleName(candidates) {
  const work = nameReservationQueue.then(async () => {
    const reserved = await readReservedNames();
    const selected = candidates.find((candidate) => {
      const normalised = normaliseName(candidate);
      return /^[a-z]{3,10}$/.test(normalised)
        && !historicalNames.has(normalised)
        && !prohibitedBrandNames.has(normalised)
        && !reserved.has(normalised);
    });
    if (!selected) throw new Error('No available name remains in the approved name pool.');
    reserved.add(normaliseName(selected));
    await fs.mkdir(path.dirname(reservedNamesPath), { recursive: true });
    const tempPath = `${reservedNamesPath}.${process.pid}.${Date.now()}.tmp`;
    await fs.writeFile(tempPath, JSON.stringify([...reserved].sort(), null, 2), 'utf8');
    await fs.rename(tempPath, reservedNamesPath);
    return selected;
  });
  nameReservationQueue = work.catch(() => {});
  return work;
}

function listingRow(draft) {
  const attributes = draft.visualAttributes || {};
  const value = (key) => toCellValue(attributes[key]);
  return [
    '', '', '', '', draft.id || '', '', '', '', '', '',
    draft.listingTitle || '', draft.description || '', draft.bulletedDetails || '',
    value('Length (US team)'), value('Silhouette (US team)'), value('Sleeves (US team)'),
    value('Dropdown-Category'), value('SHOP BY OCCASION (US team)'), value('Neckline (US team)'),
    value('Embellishment (US team)'), value('Features (US team)'), value('Fabric织物'),
    value('Fabric Weight'), value('Print Type'), value('Daytime Events'), value('Evening Events'),
    value('Reason'), value('Custom fabric'), value('Main Occasion'), value('Season (US team)'),
    value('Filter-Size'), value('Length尾型'), value('Filter-Is Plus Size'), value('Eventshop'), '', ''
  ];
}

const schema = {
  type: 'object', additionalProperties: false,
  properties: {
    length: { type: 'string' }, silhouette: { type: 'string' }, neckline: { type: 'string' },
    straps_or_sleeves: { type: 'string' }, pattern_or_color: { type: 'string' },
    bodice_and_skirt_details: { type: 'string' }, slit: { type: 'string' }, back_design: { type: 'string' }
  },
  required: ['length', 'silhouette', 'neckline', 'straps_or_sleeves', 'pattern_or_color', 'bodice_and_skirt_details', 'slit', 'back_design']
};

const server = http.createServer(async (req, res) => {
  if (req.method === 'POST' && req.url === '/api/style-names/reserve') {
    try {
      let raw = ''; for await (const chunk of req) raw += chunk;
      const { candidates } = JSON.parse(raw);
      if (!Array.isArray(candidates) || !candidates.length) return send(res, 400, JSON.stringify({ error: 'Name candidates are required.' }));
      const name = await reserveStyleName(candidates);
      send(res, 200, JSON.stringify({ name }));
    } catch (error) {
      send(res, 409, JSON.stringify({ error: error.message || 'Could not reserve a unique name.' }));
    }
    return;
  }
  if (req.method === 'POST' && req.url === '/api/export') {
    try {
      let raw = ''; for await (const chunk of req) raw += chunk;
      const payload = JSON.parse(raw);
      const drafts = Array.isArray(payload.drafts) ? payload.drafts : [payload];
      if (!drafts.length || drafts.some((draft) => !draft.id)) return send(res, 400, JSON.stringify({ error: 'Every exported draft needs a Product ID.' }));
      const input = await FileBlob.load(listingTemplate);
      const workbook = await SpreadsheetFile.importXlsx(input);
      const sheet = workbook.worksheets.getItemAt(0);
      sheet.getRange(`A2:AJ${drafts.length + 1}`).values = drafts.map(listingRow);
      const file = await SpreadsheetFile.exportXlsx(workbook);
      const exportPath = path.join(root, `.listing-export-${Date.now()}-${Math.random().toString(36).slice(2)}.xlsx`);
      await file.save(exportPath);
      const bytes = await fs.readFile(exportPath);
      await fs.rm(exportPath, { force: true });
      res.writeHead(200, {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="listing-drafts.xlsx"`,
        'Content-Length': bytes.length,
      });
      res.end(bytes);
    } catch (error) {
      send(res, 500, JSON.stringify({ error: error.message || 'Excel export failed.' }));
    }
    return;
  }
  if (req.method === 'POST' && req.url === '/api/analyze') {
    try {
      if (!apiKey) return send(res, 500, JSON.stringify({ error: 'OPENAI_API_KEY is not configured.' }));
      let raw = ''; for await (const chunk of req) raw += chunk;
      const { frontImage, backImage } = JSON.parse(raw);
      if (!frontImage || !backImage) return send(res, 400, JSON.stringify({ error: 'Please upload both front and back images.' }));
      const response = await fetch('https://api.openai.com/v1/responses', {
        method: 'POST', headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'gpt-4.1-mini',
          input: [{ role: 'user', content: [
            { type: 'input_text', text: 'Analyze these front and back dress images. Return only visible, verifiable garment features. If a feature cannot be determined, return an empty string.' },
            { type: 'input_image', image_url: frontImage }, { type: 'input_image', image_url: backImage }
          ] }],
          text: { format: { type: 'json_schema', name: 'dress_attributes', strict: true, schema } }
        })
      });
      const result = await response.json();
      if (!response.ok) return send(res, response.status, JSON.stringify({ error: result.error?.message || 'OpenAI request failed.' }));
      send(res, 200, result.output_text);
    } catch (error) { send(res, 500, JSON.stringify({ error: error.message || 'Analysis failed.' })); }
    return;
  }
  const requestPath = req.url === '/' ? '/index.html' : req.url.split('?')[0];
  const filePath = path.resolve(root, `.${requestPath}`);
  if (!filePath.startsWith(root) || !mime[path.extname(filePath)]) return send(res, 404, 'Not found', 'text/plain');
  try { send(res, 200, await fs.readFile(filePath), mime[path.extname(filePath)]); }
  catch { send(res, 404, 'Not found', 'text/plain'); }
});
server.listen(port, '0.0.0.0', () => console.log(`Dress Listing AI listening on port ${port}`));
