import { historicalNames, prohibitedBrandNames } from './used-names.js';
import { attributeOptions } from './attribute-options.js';
import { supabaseConfig } from './supabase-config.js';

const createButtons = document.querySelectorAll('#create-task, #empty-create-task');
const taskList = document.querySelector('#task-list');
const emptyState = document.querySelector('#empty-state');
const count = document.querySelector('#task-count');
const selectAll = document.querySelector('#select-all');
const exportSelected = document.querySelector('#export-selected');
const listView = document.querySelector('#list-view');
const formView = document.querySelector('#form-view');
const form = document.querySelector('#task-form');
const productId = document.querySelector('#product-id');
const occasion = document.querySelector('#occasion');
const fabric = document.querySelector('#fabric');
const formError = document.querySelector('#form-error');
const backToList = document.querySelector('#back-to-list');
const cancelForm = document.querySelector('#cancel-form');
const saveDraft = document.querySelector('#save-draft');
const exportExcel = document.querySelector('#export-excel');
const draftTools = document.querySelector('#draft-tools');
const draftNameStatus = document.querySelector('#draft-name-status');
const draftGenerateName = document.querySelector('#draft-generate-name');
const draftDescription = document.querySelector('#draft-description');
const inlineDescription = document.querySelector('#inline-description');
const inlineGenerateDescription = document.querySelector('#inline-generate-description');
const inlineSaveDescription = document.querySelector('#inline-save-description');
const analyzeImages = document.querySelector('#analyze-images');
const analysisStatus = document.querySelector('#analysis-status');
const analysisResult = document.querySelector('#analysis-result');
const standardAttributes = document.querySelector('#standard-attributes');
const visualDetailsSection = document.querySelector('.visual-details');
const attributeFieldConfig = [
  ['Length (US team)', true, true], ['Silhouette (US team)', true], ['Sleeves (US team)', true], ['Dropdown-Category', false, false, true], ['SHOP BY OCCASION (US team)', true, true], ['Neckline (US team)', true], ['Embellishment (US team)', true, true], ['Features (US team)', true, true], ['Fabric织物', true], ['Fabric Weight', true], ['Print Type', true], ['Daytime Events', true, true], ['Evening Events', true, true], ['Custom fabric', false, false, true], ['Main Occasion', true], ['Season (US team)', true, true], ['Reason', false, true], ['Eventshop', false, true], ['Filter-Size', true], ['Length尾型', true], ['Filter-Is Plus Size', true]
];
const fallbackOptions = { 'Dropdown-Category': ['For a Wedding Guest','For a Formal Occasion'], 'Custom fabric': ['Yes','No'], Reason: ['European','Evening','Cocktail','WGD','Buyer'], Eventshop: ['Birthday','Boho','Business Casual','Casual','Christmas','Club','Dinner','Engagement','Going Out','Graduation','Holiday','Homecoming','New Years Dresses','Work'], 'Filter-Size': ['US00–US 14','US00–US 30'], 'Length尾型': ['Short/Mini短装/迷你','Knee-Length及膝','Tea-Length七分裙','Ankle-Length九分裙','Floor-Length及地长','Asymmetrical不对称尾','Sweep Train很小的拖（拖尾15cm、拖尾30cm）','Court Train小拖（拖尾45cm）','Chapel Train（拖尾60cm）','Cathedral Train（拖尾80cm）','Midi Length','Ballerina Length','Knee-up Length','Micro Mini'] };
const visualFields = {};
const multiSelectControls = new Map();

attributeFieldConfig.forEach(([label, required, multiple = false, custom = false]) => {
  const wrapper = document.createElement('div'); wrapper.className = 'attribute-field';
  const fieldLabel = document.createElement('span'); fieldLabel.className = 'attribute-label'; fieldLabel.textContent = label + (required ? ' *' : '');
  const control = custom ? document.createElement('input') : document.createElement('select'); control.dataset.field = label; control.required = required;
  if (custom) control.placeholder = 'Optional custom value';
  else {
    control.multiple = multiple;
    if (!multiple) control.append(new Option(required ? 'Select an option' : 'Optional', ''));
    (attributeOptions[label] || fallbackOptions[label] || []).forEach(value => control.append(new Option(value, value)));
  }
  wrapper.append(fieldLabel, control);
  if (multiple) {
    control.hidden = true;
    const dropdown = document.createElement('details'); dropdown.className = 'multi-select'; dropdown.dataset.field = label;
    const summary = document.createElement('summary'); summary.textContent = 'Select options';
    const options = document.createElement('div'); options.className = 'multi-select-options';
    Array.from(control.options).forEach((option) => {
      const optionLabel = document.createElement('label');
      const checkbox = document.createElement('input'); checkbox.type = 'checkbox'; checkbox.value = option.value;
      checkbox.addEventListener('change', () => {
        option.selected = checkbox.checked;
        refreshMultiSelect(control);
        control.dispatchEvent(new Event('change'));
      });
      optionLabel.append(checkbox, document.createTextNode(option.text));
      options.append(optionLabel);
    });
    dropdown.append(summary, options);
    wrapper.append(dropdown);
    multiSelectControls.set(control, { summary, options });
  }
  standardAttributes.append(wrapper); visualFields[label] = control;
});

function refreshMultiSelect(control) {
  const ui = multiSelectControls.get(control);
  if (!ui) return;
  const selected = Array.from(control.selectedOptions).map((option) => option.value);
  ui.summary.textContent = selected.length ? (selected.length === 1 ? selected[0] : `${selected.length} selected`) : 'Select options';
  ui.options.querySelectorAll('input').forEach((checkbox) => { checkbox.checked = selected.includes(checkbox.value); });
}

visualFields['Fabric织物'].addEventListener('change', () => {
  visualFields['Custom fabric'].value = visualFields['Fabric织物'].value;
  detailFabric.textContent = visualFields['Fabric织物'].value || fabric.value.trim() || 'Not provided';
  renderDetailsPreview();
});
visualFields['Length (US team)'].addEventListener('change', () => { if (activeTask?.generatedName) updateDraftTools(activeTask); });
const frontImage = document.querySelector('#front-image');
const backImage = document.querySelector('#back-image');
const frontPreview = document.querySelector('#front-preview');
const backPreview = document.querySelector('#back-preview');
const frontTrigger = document.querySelector('#front-image-trigger');
const backTrigger = document.querySelector('#back-image-trigger');
const detailsView = document.querySelector('#details-view');
const backFromDetails = document.querySelector('#back-from-details');
const cancelDetails = document.querySelector('#cancel-details');
const saveDetails = document.querySelector('#save-details');
const detailFabric = document.querySelector('#detail-fabric');
const detailStyle = document.querySelector('#detail-style');
const detailLined = document.querySelector('#detail-lined');
const detailHalfLined = document.querySelector('#detail-half-lined');
const detailBoning = document.querySelector('#detail-boning');
const detailCups = document.querySelector('#detail-cups');
const detailZipper = document.querySelectorAll('input[name="detail-zipper"]');
const detailStraps = document.querySelectorAll('input[name="detail-straps"]');
const detailOther = document.querySelector('#detail-other');
const detailsPreview = document.querySelector('#details-preview');
const descriptionView = document.querySelector('#description-view');
const backFromDescription = document.querySelector('#back-from-description');
const descriptionText = document.querySelector('#description-text');
const regenerateDescription = document.querySelector('#regenerate-description');
const saveDescription = document.querySelector('#save-description');

const embeddedDetailsForm = detailsView.querySelector('.task-form');
const embeddedDetailsTitle = document.createElement('p');
embeddedDetailsTitle.className = 'field-label';
embeddedDetailsTitle.textContent = 'Bulleted Details';
embeddedDetailsForm.prepend(embeddedDetailsTitle);
visualDetailsSection.after(embeddedDetailsForm);

let taskTotal = 0;
let activeTask = null;
let activeDetailsTask = null;
let activeDescriptionTask = null;
let pendingContent = { generatedName: '', description: '', bulletedDetails: {} };
const images = { front: null, back: null };
const generatedNames = new Set();
const selectedTasks = new Set();
const nameCandidates = ['Adara', 'Adria', 'Aelia', 'Alara', 'Alina', 'Amara', 'Anara', 'Annelie', 'Aria', 'Arina', 'Belina', 'Calina', 'Carina', 'Celine', 'Daria', 'Elara', 'Elarae', 'Elara', 'Elina', 'Elora', 'Emina', 'Erina', 'Fiona', 'Ilaria', 'Jolie', 'Kalina', 'Liana', 'Linora', 'Maelle', 'Marina', 'Melina', 'Mirelle', 'Naia', 'Nerina', 'Nyla', 'Orla', 'Pia', 'Rhea', 'Sabine', 'Seline', 'Serena', 'Siena', 'Tessa', 'Valena', 'Vera', 'Zelia'];

function isAllowedName(name) {
  const normalized = name.toLowerCase();
  return /^[a-zA-Z]{3,10}$/.test(name) && !historicalNames.has(normalized) && !prohibitedBrandNames.has(normalized) && !generatedNames.has(normalized);
}

function nextUniqueName(excludedName = '') {
  const candidate = nameCandidates.find((name) => name !== excludedName && isAllowedName(name));
  if (!candidate) throw new Error('No available name remains in the approved name pool.');
  generatedNames.add(candidate.toLowerCase());
  return candidate;
}

function formatStyleName(name) {
  return name.charAt(0).toUpperCase() + name.slice(1).toLowerCase();
}

async function reserveUniqueName() {
  const response = await fetch(`${supabaseConfig.url}/rest/v1/rpc/reserve_style_name`, {
    method: 'POST',
    headers: {
      apikey: supabaseConfig.publishableKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ candidates: nameCandidates }),
  });
  const name = await response.json().catch(() => null);
  if (!response.ok) throw new Error(typeof name === 'object' ? name.message || 'The shared name service is unavailable.' : 'The shared name service is unavailable.');
  if (typeof name !== 'string' || !name) throw new Error('No available name remains in the approved name pool.');
  generatedNames.add(name.toLowerCase());
  return formatStyleName(name);
}

function showError(message) {
  formError.textContent = message;
  formError.hidden = false;
  formError.scrollIntoView({ block: 'center', behavior: 'smooth' });
}

function clearImage(kind) {
  const preview = kind === 'front' ? frontPreview : backPreview;
  const trigger = kind === 'front' ? frontTrigger : backTrigger;
  const input = kind === 'front' ? frontImage : backImage;
  const image = preview.querySelector('img');
  if (image.src.startsWith('blob:')) URL.revokeObjectURL(image.src);
  images[kind] = null;
  input.value = '';
  image.removeAttribute('src');
  preview.hidden = true;
  trigger.hidden = false;
}

function updateImage(kind, file) {
  if (!file) return;
  const preview = kind === 'front' ? frontPreview : backPreview;
  const trigger = kind === 'front' ? frontTrigger : backTrigger;
  const image = preview.querySelector('img');
  if (image.src.startsWith('blob:')) URL.revokeObjectURL(image.src);
  images[kind] = file;
  image.src = URL.createObjectURL(file);
  preview.hidden = false;
  trigger.hidden = true;
}

function toDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function setVisualAttributes(attributes = {}) {
  Object.entries(visualFields).forEach(([key, field]) => {
    const value = attributes[key] || '';
    if (field.multiple) Array.from(field.options).forEach(option => { option.selected = (Array.isArray(value) ? value : String(value).split(', ')).includes(option.value); });
    else field.value = value;
    refreshMultiSelect(field);
  });
}

function getVisualAttributes() {
  return Object.fromEntries(Object.entries(visualFields).map(([key, field]) => [key, field.multiple ? Array.from(field.selectedOptions).map(option => option.value) : field.value.trim()]));
}

async function analyzeDressImages() {
  if (!images.front || !images.back) { analysisStatus.textContent = 'Upload both front and back images before analysis.'; return; }
  analyzeImages.disabled = true;
  analysisStatus.textContent = 'Analyzing dress details…';
  analysisResult.hidden = true;
  try {
    const response = await fetch('/api/analyze', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ frontImage: await toDataUrl(images.front), backImage: await toDataUrl(images.back) }) });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Analysis failed.');
    analysisStatus.textContent = 'Analysis complete. Please review the detected details.';
    analysisResult.textContent = JSON.stringify(result, null, 2);
    analysisResult.hidden = false;
    setVisualAttributes(result);
    if (activeTask) activeTask.visualAttributes = result;
  } catch (error) { analysisStatus.textContent = `Analysis failed: ${error.message}`; }
  finally { analyzeImages.disabled = false; }
}

function showForm(task = null) {
  listView.hidden = true;
  listView.style.display = 'none';
  formView.hidden = false;
  formView.style.display = 'block';
  form.reset();
  clearImage('front');
  clearImage('back');
  formError.hidden = true;
  activeTask = task;
  activeDetailsTask = task || pendingContent;
  draftTools.hidden = false;

  if (task) {
    productId.value = task.id;
    occasion.value = task.occasion;
    fabric.value = task.fabric;
    updateImage('front', task.frontImage);
    updateImage('back', task.backImage);
    updateDraftTools(task);
    inlineDescription.value = task.description || '';
    setVisualAttributes(task.visualAttributes);
  } else {
    pendingContent = { generatedName: '', description: '', bulletedDetails: {} };
    activeDetailsTask = pendingContent;
    updateDraftTools(pendingContent);
    inlineDescription.value = '';
    setVisualAttributes();
  }
  populateDetailsPanel(activeDetailsTask);
  productId.focus();
}

function updateDraftTools(task) {
  const selectedLengths = !formView.hidden ? Array.from(visualFields['Length (US team)'].selectedOptions).map(option => option.value) : (Array.isArray(task.visualAttributes?.['Length (US team)']) ? task.visualAttributes['Length (US team)'] : [task.visualAttributes?.['Length (US team)']]);
  const selectedLength = selectedLengths.find(value => ['Maxi', 'Midi', 'Mini'].includes(value));
  const nameLength = selectedLength ? ` ${selectedLength}` : '';
  draftNameStatus.textContent = task.generatedName ? `Listing title: ${task.generatedName} {color}${nameLength} Dress` : 'Listing title: not generated';
  draftGenerateName.textContent = task.generatedName ? 'Regenerate name' : 'Generate name';
}

function currentListingTitle(task) {
  const selectedLength = Array.from(visualFields['Length (US team)'].selectedOptions)
    .map((option) => option.value)
    .find((value) => ['Maxi', 'Midi', 'Mini'].includes(value));
  const length = selectedLength ? ` ${selectedLength}` : '';
  return task.generatedName ? `${task.generatedName} {color}${length} Dress` : '';
}

function currentBulletedDetails() {
  const target = activeTask || pendingContent;
  const details = {
    lined: detailLined.checked,
    halfLined: detailHalfLined.checked,
    boning: detailBoning.checked,
    cups: detailCups.checked,
    zipper: selectedRadioValue(detailZipper),
    straps: selectedRadioValue(detailStraps),
    other: detailOther.value.trim(),
  };
  return buildBulletedDetails({ ...target, id: productId.value.trim(), fabric: fabric.value.trim(), bulletedDetails: details });
}

async function exportCurrentDraft() {
  const id = productId.value.trim();
  if (!id) { showError('Enter a Product ID before exporting Excel.'); return; }
  const target = activeTask || pendingContent;
  exportExcel.disabled = true;
  exportExcel.textContent = 'Preparing Excel…';
  try {
    const response = await fetch('/api/export', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id,
        listingTitle: currentListingTitle(target),
        description: inlineDescription.value.trim(),
        bulletedDetails: currentBulletedDetails(),
        visualAttributes: getVisualAttributes(),
      }),
    });
    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.error || 'Excel export failed.');
    }
    const downloadUrl = URL.createObjectURL(await response.blob());
    const link = document.createElement('a');
    link.href = downloadUrl;
    link.download = `${id}-listing.xlsx`;
    link.click();
    URL.revokeObjectURL(downloadUrl);
  } catch (error) {
    showError(`Could not export Excel: ${error.message}`);
  } finally {
    exportExcel.disabled = false;
    exportExcel.textContent = 'Export Excel';
  }
}

async function generateDraftName() {
  const target = activeTask || pendingContent;
  draftGenerateName.disabled = true;
  try {
    target.generatedName = await reserveUniqueName();
    updateDraftTools(target);
  } catch (error) {
    showError(error.message);
  } finally {
    draftGenerateName.disabled = false;
  }
}

function generateInlineDescription() {
  const target = activeTask || { id: productId.value.trim(), occasion: occasion.value.trim(), fabric: fabric.value.trim(), generatedName: pendingContent.generatedName, bulletedDetails: {} };
  if (!target.generatedName) { window.alert('Generate a unique listing title first.'); return; }
  inlineDescription.value = buildDescription(target);
  if (activeTask) activeTask.description = inlineDescription.value;
  else pendingContent.description = inlineDescription.value;
}

function saveInlineDescription() {
  if (activeTask) activeTask.description = inlineDescription.value.trim();
  else pendingContent.description = inlineDescription.value.trim();
}

function selectedRadioValue(radios) {
  return Array.from(radios).find((radio) => radio.checked)?.value || '';
}

function buildBulletedDetails(task) {
  const visual = getVisualAttributes();
  const details = task.bulletedDetails || {};
  const construction = [details.lined && 'Fully lined', details.halfLined && 'Half lined', details.boning && 'Boning', details.cups && 'Cups'].filter(Boolean).join(', ');
  return [visual['Fabric织物'] || task.fabric, construction, details.zipper, details.straps, details.other, visual['Features (US team)'], `Style: ${task.id}`, `Model is 5'9" wearing size US 2`].filter(Boolean).map(value => `• ${Array.isArray(value) ? value.join(', ') : value}`).join('\n');
}

function showList() {
  formView.hidden = true;
  formView.style.display = 'none';
  detailsView.hidden = true;
  detailsView.style.display = 'none';
  descriptionView.hidden = true;
  descriptionView.style.display = 'none';
  listView.hidden = false;
  listView.style.display = 'block';
}

function buildDescription(task) {
  const details = task.bulletedDetails || {};
  const attributes = [];
  const construction = [];
  if (details.lined) construction.push('a fully lined finish');
  if (details.halfLined) construction.push('a half-lined finish');
  if (details.boning) construction.push('boning');
  if (details.cups) construction.push('built-in cups');
  if (construction.length) attributes.push(construction.join(' and '));
  if (details.zipper) attributes.push(details.zipper.toLowerCase());
  if (details.other) attributes.push(details.other.toLowerCase());
  const visual = task.visualAttributes || {};
  const value = (key) => Array.isArray(visual[key]) ? visual[key].join(' and ') : visual[key];
  const length = value('Length (US team)') || 'Maxi';
  const fabric = value('Fabric织物') || task.fabric || 'premium fabric';
  const print = value('Print Type');
  const silhouette = value('Silhouette (US team)');
  const neckline = value('Neckline (US team)');
  const sleeves = value('Sleeves (US team)');
  const embellishment = value('Embellishment (US team)');
  const features = value('Features (US team)');
  const designDetails = [
    silhouette && `a ${silhouette} silhouette`, neckline && `a ${neckline} neckline`, sleeves,
    embellishment && `${embellishment.toLowerCase()} detailing`, features && `${features.toLowerCase()} design`, ...attributes
  ].filter(Boolean);
  const material = [print && print.toLowerCase(), fabric].filter(Boolean).join(' ');
  return `The ${task.generatedName} ${length} Dress is crafted from ${material}. This ${length.toLowerCase()} dress features ${designDetails.join(', ')}, creating an elegant and flattering finish. Wear ${task.generatedName} to your next ${task.occasion}.`;
}

function showDescription(task) {
  if (!task.generatedName) {
    window.alert('Generate a unique listing title before creating a description.');
    return;
  }
  listView.hidden = true;
  listView.style.display = 'none';
  formView.hidden = true;
  formView.style.display = 'none';
  descriptionView.hidden = false;
  descriptionView.style.display = 'block';
  activeDescriptionTask = task;
  descriptionText.value = task.description || buildDescription(task);
}

function saveProductDescription() {
  activeDescriptionTask.description = descriptionText.value.trim();
  showForm(activeDescriptionTask);
}

function currentFabricValue() {
  const fabricField = Object.entries(visualFields).find(([label]) => label.startsWith('Fabric'))?.[1];
  return fabricField?.value || fabric.value.trim();
}

function renderDetailsPreview() {
  const bullets = [];
  const selectedFabric = currentFabricValue();
  if (selectedFabric) bullets.push(selectedFabric);
  const construction = [];
  if (detailLined.checked) construction.push('Fully lined');
  if (detailHalfLined.checked) construction.push('Half lined');
  if (detailBoning.checked) construction.push('Boning');
  if (detailCups.checked) construction.push('Cups');
  if (construction.length) bullets.push(construction.join(', '));
  const zipper = selectedRadioValue(detailZipper);
  const straps = selectedRadioValue(detailStraps);
  if (zipper) bullets.push(zipper);
  if (straps) bullets.push(straps);
  if (detailOther.value.trim()) bullets.push(detailOther.value.trim());
  const style = productId.value.trim() || activeDetailsTask?.id;
  if (style) bullets.push(`Style: ${style}`);
  bullets.push(`Model is 5'9" wearing size US 2`);
  detailsPreview.replaceChildren(...bullets.map((bullet) => {
    const item = document.createElement('li');
    item.textContent = bullet;
    return item;
  }));
}

function populateDetailsPanel(task = activeDetailsTask || {}) {
  const saved = task.bulletedDetails || {};
  detailFabric.textContent = currentFabricValue() || task.fabric || 'Not provided';
  detailStyle.textContent = productId.value.trim() || task.id || '-';
  detailLined.checked = Boolean(saved.lined);
  detailHalfLined.checked = Boolean(saved.halfLined);
  detailBoning.checked = Boolean(saved.boning);
  detailCups.checked = Boolean(saved.cups);
  detailZipper.forEach((radio) => { radio.checked = radio.value === saved.zipper; });
  detailStraps.forEach((radio) => { radio.checked = radio.value === saved.straps; });
  detailOther.value = saved.other || '';
  renderDetailsPreview();
}

function showDetails(task) {
  showForm(task);
  window.setTimeout(() => embeddedDetailsForm.scrollIntoView({ block: 'start', behavior: 'smooth' }), 0);
}

function saveBulletedDetails() {
  const target = activeTask || pendingContent;
  target.bulletedDetails = { lined: detailLined.checked, halfLined: detailHalfLined.checked, boning: detailBoning.checked, cups: detailCups.checked, zipper: selectedRadioValue(detailZipper), straps: selectedRadioValue(detailStraps), other: detailOther.value.trim() };
  activeDetailsTask = target;
  target.bulletedText = buildBulletedDetails({ ...target, id: productId.value.trim(), fabric: fabric.value.trim() });
  renderDetailsPreview();
}

function updateCount() {
  count.textContent = `${taskTotal} ${taskTotal === 1 ? 'task' : 'tasks'}`;
}

function updateBatchExportControls() {
  const selected = selectedTasks.size;
  exportSelected.disabled = selected === 0;
  exportSelected.textContent = selected ? `Export selected (${selected})` : 'Export selected';
  const selectable = [...taskList.querySelectorAll('.task-select')];
  selectAll.checked = selectable.length > 0 && selectable.every((checkbox) => checkbox.checked);
  selectAll.indeterminate = selected > 0 && !selectAll.checked;
}

function listingTitleForTask(task) {
  const lengths = Array.isArray(task.visualAttributes?.['Length (US team)'])
    ? task.visualAttributes['Length (US team)'] : [task.visualAttributes?.['Length (US team)']];
  const length = lengths.find((value) => ['Maxi', 'Midi', 'Mini'].includes(value));
  return task.generatedName ? `${task.generatedName} {color}${length ? ` ${length}` : ''} Dress` : '';
}

function serializeTaskForExport(task) {
  return {
    id: task.id,
    listingTitle: listingTitleForTask(task),
    description: task.description || '',
    bulletedDetails: task.bulletedText || '',
    visualAttributes: task.visualAttributes || {},
  };
}

async function exportSelectedDrafts() {
  if (!selectedTasks.size) return;
  const drafts = [...selectedTasks].map(serializeTaskForExport);
  exportSelected.disabled = true;
  exportSelected.textContent = 'Preparing Excel…';
  try {
    const response = await fetch('/api/export', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ drafts }),
    });
    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      if (drafts.length > 1 && response.status === 400) {
        for (const draft of drafts) {
          const singleResponse = await fetch('/api/export', {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(draft),
          });
          if (!singleResponse.ok) throw new Error('Excel export failed.');
          const downloadUrl = URL.createObjectURL(await singleResponse.blob());
          const link = document.createElement('a');
          link.href = downloadUrl;
          link.download = `${draft.id}-listing.xlsx`;
          link.click();
          URL.revokeObjectURL(downloadUrl);
        }
        return;
      }
      throw new Error(error.error || 'Excel export failed.');
    }
    const downloadUrl = URL.createObjectURL(await response.blob());
    const link = document.createElement('a');
    link.href = downloadUrl;
    link.download = 'listing-drafts.xlsx';
    link.click();
    URL.revokeObjectURL(downloadUrl);
  } catch (error) {
    window.alert(`Could not export selected drafts: ${error.message}`);
  } finally {
    updateBatchExportControls();
  }
}

function createTaskRow(task) {
  const row = document.createElement('article');
  row.className = 'task-row';

  const select = document.createElement('input');
  select.className = 'task-select';
  select.type = 'checkbox';
  select.setAttribute('aria-label', `Select ${task.id} for export`);
  select.addEventListener('change', () => {
    if (select.checked) selectedTasks.add(task);
    else selectedTasks.delete(task);
    updateBatchExportControls();
  });

  const icon = document.createElement('div');
  icon.className = 'task-icon';
  icon.setAttribute('aria-hidden', 'true');
  icon.textContent = 'D';

  const details = document.createElement('div');
  details.className = 'task-details';
  const title = document.createElement('h3');
  const summary = document.createElement('p');
  details.append(title, summary);
  const nameResult = document.createElement('p');
  nameResult.className = 'name-result';
  details.append(nameResult);

  const badge = document.createElement('span');
  badge.className = 'draft-badge';
  badge.textContent = 'Draft';

  const edit = document.createElement('button');
  edit.className = 'edit-button';
  edit.type = 'button';
  edit.textContent = 'Edit';
  edit.addEventListener('click', () => showForm(task));

  const detailsButton = document.createElement('button');
  detailsButton.className = 'details-button';
  detailsButton.type = 'button';
  detailsButton.textContent = 'Details';
  detailsButton.addEventListener('click', () => showDetails(task));

  const descriptionButton = document.createElement('button');
  descriptionButton.className = 'description-button';
  descriptionButton.type = 'button';
  descriptionButton.textContent = 'Description';
  descriptionButton.addEventListener('click', () => showDescription(task));

  const nameButton = document.createElement('button');
  nameButton.className = 'name-button';
  nameButton.type = 'button';
  nameButton.addEventListener('click', async () => {
    nameButton.disabled = true;
    try {
      task.generatedName = await reserveUniqueName();
      refreshTaskRow(task);
    } catch (error) {
      showError(error.message);
    } finally {
      nameButton.disabled = false;
    }
  });

  const remove = document.createElement('button');
  remove.className = 'delete-button';
  remove.type = 'button';
  remove.textContent = 'Delete';
  remove.addEventListener('click', () => {
    selectedTasks.delete(task);
    if (task.thumbnailUrl) URL.revokeObjectURL(task.thumbnailUrl);
    row.remove();
    taskTotal -= 1;
    updateCount();
    if (taskTotal === 0) {
      taskList.hidden = true;
      emptyState.hidden = false;
    }
    updateBatchExportControls();
  });

  row.append(select, icon, details, badge, nameButton, descriptionButton, detailsButton, edit, remove);
  task.row = row;
  task.icon = icon;
  task.title = title;
  task.summary = summary;
  task.nameResult = nameResult;
  task.nameButton = nameButton;
  refreshTaskRow(task);
  taskList.append(row);
  updateBatchExportControls();
}

function refreshTaskRow(task) {
  task.title.textContent = task.id;
  task.summary.textContent = `Draft - ${task.occasion}${task.fabric ? ` - ${task.fabric}` : ''}`;
  task.nameResult.textContent = task.generatedName ? `Listing title: ${task.generatedName}` : 'Listing title: not generated';
  task.nameButton.textContent = task.generatedName ? 'Regenerate name' : 'Generate name';
  if (task.thumbnailUrl) URL.revokeObjectURL(task.thumbnailUrl);
  task.icon.replaceChildren();
  if (task.frontImage) {
    const image = document.createElement('img');
    task.thumbnailUrl = URL.createObjectURL(task.frontImage);
    image.src = task.thumbnailUrl;
    image.alt = `${task.id} front view`;
    task.icon.append(image);
  } else {
    task.thumbnailUrl = null;
    task.icon.textContent = 'D';
  }
}

function saveTask() {
  try {
    const id = productId.value.trim();
    const occasionValue = occasion.value.trim();
    const fabricValue = fabric.value.trim();

    if (!id) {
      showError('Enter a Product ID before saving the draft.');
      return;
    }

    if (activeTask) {
      activeTask.id = id;
      activeTask.occasion = occasionValue;
      activeTask.fabric = fabricValue;
      activeTask.frontImage = images.front;
      activeTask.backImage = images.back;
      activeTask.description = inlineDescription.value.trim();
      activeTask.visualAttributes = getVisualAttributes();
      refreshTaskRow(activeTask);
    } else {
      const newTask = {
        id,
        occasion: occasionValue,
        fabric: fabricValue,
        frontImage: images.front,
        backImage: images.back,
        generatedName: pendingContent.generatedName,
      description: inlineDescription.value.trim(),
        bulletedText: pendingContent.bulletedText || '',
      bulletedDetails: pendingContent.bulletedDetails || {},
      visualAttributes: getVisualAttributes(),
      };
      createTaskRow(newTask);
      taskTotal += 1;
      emptyState.hidden = true;
      taskList.hidden = false;
      updateCount();
    }

    activeTask = null;
    showList();
  } catch (error) {
    showError(`Could not save this draft: ${error.message}`);
  }
}

createButtons.forEach((button) => button.addEventListener('click', () => showForm()));
selectAll.addEventListener('change', () => {
  const shouldSelect = selectAll.checked;
  taskList.querySelectorAll('.task-select').forEach((checkbox) => {
    checkbox.checked = shouldSelect;
    checkbox.dispatchEvent(new Event('change'));
  });
});
exportSelected.addEventListener('click', exportSelectedDrafts);
backToList.addEventListener('click', showList);
cancelForm.addEventListener('click', showList);
saveDraft.addEventListener('click', saveTask);
exportExcel.addEventListener('click', exportCurrentDraft);
analyzeImages.addEventListener('click', analyzeDressImages);
backFromDetails.addEventListener('click', showList);
cancelDetails.addEventListener('click', () => populateDetailsPanel(activeTask || pendingContent));
saveDetails.addEventListener('click', saveBulletedDetails);
backFromDescription.addEventListener('click', () => showForm(activeDescriptionTask));
draftGenerateName.addEventListener('click', generateDraftName);
draftDescription.addEventListener('click', () => { if (activeTask) showDescription(activeTask); });
inlineGenerateDescription.addEventListener('click', generateInlineDescription);
inlineSaveDescription.addEventListener('click', saveInlineDescription);
regenerateDescription.addEventListener('click', () => { descriptionText.value = buildDescription(activeDescriptionTask); });
saveDescription.addEventListener('click', saveProductDescription);
detailLined.addEventListener('change', renderDetailsPreview);
detailHalfLined.addEventListener('change', renderDetailsPreview);
detailLined.addEventListener('change', () => { if (detailLined.checked) detailHalfLined.checked = false; });
detailHalfLined.addEventListener('change', () => { if (detailHalfLined.checked) detailLined.checked = false; });
detailBoning.addEventListener('change', renderDetailsPreview);
detailCups.addEventListener('change', renderDetailsPreview);
detailZipper.forEach((radio) => radio.addEventListener('change', renderDetailsPreview));
detailStraps.forEach((radio) => radio.addEventListener('change', renderDetailsPreview));
detailOther.addEventListener('input', renderDetailsPreview);
productId.addEventListener('input', () => { detailStyle.textContent = productId.value.trim() || '-'; renderDetailsPreview(); });
fabric.addEventListener('input', () => { detailFabric.textContent = currentFabricValue() || 'Not provided'; renderDetailsPreview(); });
frontImage.addEventListener('change', (event) => updateImage('front', event.target.files[0]));
backImage.addEventListener('change', (event) => updateImage('back', event.target.files[0]));
document.querySelectorAll('.remove-image').forEach((button) => {
  button.addEventListener('click', () => clearImage(button.dataset.image));
});
