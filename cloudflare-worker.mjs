import ExcelJS from 'exceljs';

const schema = {
  type: 'object', additionalProperties: false,
  properties: {
    length: { type: 'string' }, silhouette: { type: 'string' }, neckline: { type: 'string' },
    straps_or_sleeves: { type: 'string' }, pattern_or_color: { type: 'string' },
    bodice_and_skirt_details: { type: 'string' }, slit: { type: 'string' }, back_design: { type: 'string' }
  },
  required: ['length', 'silhouette', 'neckline', 'straps_or_sleeves', 'pattern_or_color', 'bodice_and_skirt_details', 'slit', 'back_design']
};

function json(value, status = 200) {
  return new Response(JSON.stringify(value), { status, headers: { 'Content-Type': 'application/json; charset=utf-8' } });
}

function toCellValue(value) {
  return Array.isArray(value) ? value.join(', ') : (value || '');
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

async function analyze(request, env) {
  if (!env.OPENAI_API_KEY) return json({ error: 'OPENAI_API_KEY is not configured.' }, 500);
  const { frontImage, backImage } = await request.json();
  if (!frontImage || !backImage) return json({ error: 'Please upload both front and back images.' }, 400);
  const response = await fetch('https://api.openai.com/v1/responses', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.OPENAI_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'gpt-4.1-mini',
      input: [{ role: 'user', content: [
        { type: 'input_text', text: 'Analyze these front and back dress images. Return only visible, verifiable garment features. If a feature cannot be determined, return an empty string.' },
        { type: 'input_image', image_url: frontImage },
        { type: 'input_image', image_url: backImage }
      ] }],
      text: { format: { type: 'json_schema', name: 'dress_attributes', strict: true, schema } }
    })
  });
  const result = await response.json();
  if (!response.ok) return json({ error: result.error?.message || 'OpenAI request failed.' }, response.status);
  return new Response(result.output_text, { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
}

async function exportDrafts(request, env) {
  const payload = await request.json();
  const drafts = Array.isArray(payload.drafts) ? payload.drafts : [payload];
  if (!drafts.length || drafts.some((draft) => !draft.id)) return json({ error: 'Every exported draft needs a Product ID.' }, 400);
  const templateResponse = await env.ASSETS.fetch(new URL('/listing-template.xlsx', request.url));
  if (!templateResponse.ok) return json({ error: 'Excel template is unavailable.' }, 500);
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(await templateResponse.arrayBuffer());
  const sheet = workbook.worksheets[0];
  drafts.forEach((draft, rowOffset) => {
    listingRow(draft).forEach((value, columnOffset) => {
      sheet.getCell(rowOffset + 2, columnOffset + 1).value = value;
    });
  });
  const bytes = await workbook.xlsx.writeBuffer();
  return new Response(bytes, {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': 'attachment; filename="listing-drafts.xlsx"'
    }
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    try {
      if (request.method === 'POST' && url.pathname === '/api/analyze') return await analyze(request, env);
      if (request.method === 'POST' && url.pathname === '/api/export') return await exportDrafts(request, env);
      return env.ASSETS.fetch(request);
    } catch (error) {
      return json({ error: error.message || 'Request failed.' }, 500);
    }
  }
};
