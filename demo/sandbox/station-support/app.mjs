import { seal, open, secret, digest, base64, unbase64 } from './transport.mjs';

let language = navigator.language.startsWith('hi') ? 'hi' : 'en';
let access = null, latest = null, recoverySaved = false, flushing = false, busy = false;
let recording = false, settling = false, pendingClips = 0, media = null, recorder = null, clipTimer, captureStarted = 0, recordingTimer;
let privateSecret, supporterSecret, supporterToken, recoveryToken;
let demoStartSecret = null;
const remoteDemo = location.protocol === 'https:' && /^[a-z0-9]+(?:-[a-z0-9]+)*\.trycloudflare\.com$/.test(location.hostname);
const cache = new Map(), playbackUrls = new Set();
const app = document.querySelector('#app'), message = document.querySelector('#message');
const t = (en, hi) => language === 'hi' ? hi : en;
const uuid = value => typeof value === 'string' && /^[0-9a-f-]{36}$/.test(value);
const date = time => new Date(time).toLocaleString(language === 'hi' ? 'hi-IN' : 'en-IN');
function element(tag, text, className, parent = app) {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  if (className) node.className = className;
  parent.append(node); return node;
}
function say(text) { message.textContent = text; }
function reset() {
  for (const url of playbackUrls) URL.revokeObjectURL(url);
  playbackUrls.clear(); app.replaceChildren(); say('');
  document.documentElement.lang = language;
  document.querySelector('#language').textContent = language === 'hi' ? 'English' : 'हिन्दी';
}
function button(text, action, parent = app, className = '') {
  const node = element('button', text, className, parent); node.type = 'button';
  if (action === stopCapture) node.dataset.interrupt = 'true';
  if (busy && action !== stopCapture) { node.disabled = true; node.dataset.pendingUi = 'true'; }
  node.addEventListener('click', async () => {
    if (action === stopCapture) { stopCapture(); return; }
    if (busy) return;
    busy = true;
    app.setAttribute('aria-busy', 'true');
    for (const control of document.querySelectorAll('button:not(:disabled):not([data-interrupt])')) {
      control.disabled = true; control.dataset.pendingUi = 'true';
    }
    try { await action(); } catch (error) { say(error.userMessage || t('Could not complete this step. Check the local demo connection and try again.', 'यह कदम पूरा नहीं हो सका। स्थानीय डेमो का कनेक्शन जाँचें और फिर कोशिश करें।')); }
    finally {
      busy = false; app.setAttribute('aria-busy', 'false');
      for (const control of document.querySelectorAll('button[data-pending-ui]')) {
        control.disabled = false; delete control.dataset.pendingUi;
      }
      const capture = document.querySelector('#capture');
      if (capture) capture.disabled = !recoverySaved || recording || settling || latest?.owner_status !== 'open';
    }
  }); return node;
}
function field(parent, name, label, { kind = 'input', value = '', max = 600, type = 'text' } = {}) {
  const id = 'field-' + name;
  const labelNode = element('label', label, '', parent); labelNode.htmlFor = id;
  const node = element(kind, null, '', parent); node.id = id; node.name = name;
  if (kind === 'input') node.type = type;
  node.maxLength = max; node.value = value; node.autocomplete = 'off'; node.spellcheck = false;
  return node;
}
function check(parent, name, text) {
  const label = element('label', null, 'check', parent), node = element('input', null, '', label);
  node.type = 'checkbox'; node.name = name; node.id = name;
  element('span', text, '', label); return node;
}
function banner() {
  element('p', remoteDemo ? t('TEMPORARY REMOTE DEMO · FICTIONAL INFORMATION ONLY', 'अस्थायी दूरस्थ डेमो · केवल काल्पनिक जानकारी')
    : t('LOCAL TEST · SYNTHETIC INFORMATION ONLY', 'स्थानीय परीक्षण · केवल काल्पनिक जानकारी'), 'eyebrow');
  element('p', remoteDemo ? t('Connected through a free temporary link. Records are saved on the demo laptop. It must stay awake and online; this is not independent cloud backup.',
    'मुफ़्त अस्थायी लिंक से जुड़ा है। रिकॉर्ड डेमो लैपटॉप पर सहेजे जाते हैं। उसे चालू और ऑनलाइन रखना ज़रूरी है; यह अलग क्लाउड बैकअप नहीं है।')
    : t('Runs through this demo computer. Keep it running and the phone connected by USB. No public cloud service is active.',
    'यह डेमो कंप्यूटर के ज़रिए चलता है। कंप्यूटर चालू और फ़ोन USB से जुड़ा रखें। सार्वजनिक क्लाउड सेवा चालू नहीं है।'), 'notice');
}
function code(value) { return btoa(JSON.stringify(value)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', ''); }
function decode(value) {
  if (typeof value !== 'string' || value.length > 2048 || !/^[A-Za-z0-9_-]+$/.test(value)) throw Error('Invalid invitation');
  const result = JSON.parse(atob(value.replaceAll('-', '+').replaceAll('_', '/')));
  if (result.v !== 1 || !uuid(result.id) || !['owner', 'supporter', 'recovery'].includes(result.role)
      || !/^[A-Za-z0-9_-]{43}$/.test(result.token) || !/^[A-Za-z0-9+/]{43}=$/.test(result.secret)) throw Error('Invalid invitation');
  return result;
}
function install(value) {
  access = value; language = value.lang === 'hi' ? 'hi' : 'en';
  if (access.role !== 'supporter') privateSecret = access.secret;
}
async function api(endpoint = '', data, token = access?.token, id = access?.id) {
  const controller = new AbortController(), timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const url = endpoint === 'create' ? '/api/sessions' : '/api/sessions/' + id + endpoint;
    const response = await fetch(url, { method: data ? 'POST' : 'GET', credentials: 'omit', cache: 'no-store',
      referrerPolicy: 'no-referrer', signal: controller.signal,
      headers: { ...(token ? { Authorization: 'Bearer ' + token } : {}), ...(data ? { 'Content-Type': 'application/json' } : {}),
        ...(endpoint === 'create' && demoStartSecret ? { 'X-Station-Demo': demoStartSecret } : {}) },
      body: data ? JSON.stringify(data) : undefined });
    if (!response.ok) { const e = Error('Request failed'); e.status = response.status; throw e; }
    return await response.json();
  } finally { clearTimeout(timeout); }
}
let database;
async function outbox(operation, item) {
  database ||= await new Promise((resolve, reject) => {
    const request = indexedDB.open('nyaya_station_support_synthetic_v1', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('outbox', { keyPath: 'object_id' });
    request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error);
  });
  return new Promise((resolve, reject) => {
    const tx = database.transaction('outbox', operation === 'all' ? 'readonly' : 'readwrite');
    const store = tx.objectStore('outbox');
    const request = operation === 'all' ? store.getAll() : operation === 'put' ? store.put(item) : store.delete(item);
    tx.oncomplete = () => resolve(request.result); tx.onerror = () => reject(tx.error); tx.onabort = () => reject(tx.error);
  });
}
async function enqueue(kind, content, password = privateSecret) {
  const object_id = crypto.randomUUID();
  const value = { version: 1, session_id: access.id, object_id, kind, ...content };
  const encrypted = await seal(value, password);
  const item = { session_id: access.id, object_id, kind, sha256: await digest(encrypted), data: base64(encrypted) };
  await outbox('put', item);
  cache.set(object_id, value);
  return item;
}
async function flush() {
  if (!access || access.role !== 'owner' || flushing) return;
  flushing = true;
  try {
    for (const item of (await outbox('all')).filter(i => i.session_id === access.id)) {
      const { session_id, ...body } = item;
      const receipt = await api('/objects', body);
      if (receipt.object_id !== item.object_id || receipt.sha256 !== item.sha256 || receipt.kind !== item.kind
          || receipt.bytes !== unbase64(item.data).length || !Number.isFinite(receipt.received_at)) throw Error('Receipt mismatch');
      await outbox('delete', item.object_id);
    }
  } finally { flushing = false; }
}
async function read(item) {
  if (cache.has(item.object_id)) return cache.get(item.object_id);
  const received = await api('/objects/' + item.object_id);
  const bytes = unbase64(received.data);
  if (received.sha256 !== item.sha256 || received.bytes !== bytes.length || await digest(bytes) !== item.sha256) throw Error('Saved bytes did not verify');
  const password = item.kind === 'shared' && access.role === 'owner' ? supporterSecret
    : item.kind === 'shared' && access.role === 'recovery' ? null : access.secret;
  if (!password) return null; // Recovery intentionally excludes the separate supporter secret.
  const value = await open(bytes, password, { session_id: access.id, object_id: item.object_id, kind: item.kind });
  cache.set(item.object_id, value); return value;
}
function download(name, value, type = 'text/plain') {
  const url = URL.createObjectURL(new Blob([value], { type })), link = document.createElement('a');
  link.href = url; link.download = name; link.click(); setTimeout(() => URL.revokeObjectURL(url), 15000);
}
function introduction() {
  reset(); banner();
  element('h1', t('Stay with me.', 'मेरे साथ रहें।'));
  element('p', t('Start a station visit with someone you choose. Keep your selected record recoverable, even when this phone is unavailable.',
    'अपनी पसंद के किसी व्यक्ति को थाने की मुलाकात से जोड़ें। चुना हुआ रिकॉर्ड फ़ोन उपलब्ध न होने पर भी वापस पाएँ।'), 'intro');
  const card = element('section', null, 'card');
  element('h2', t('Before you go', 'जाने से पहले'), '', card);
  element('p', t('Choose what to share, invite one supporter, then save your recovery card. Recording is optional.',
    'क्या साझा करना है चुनें, एक मददगार को आमंत्रित करें और अपनी रिकवरी कार्ड सहेजें। रिकॉर्डिंग वैकल्पिक है।'), '', card);
  button(t('Start a station visit', 'थाने की मुलाकात शुरू करें'), startForm, card, 'full');
  const row = element('div', null, 'row');
  button(t('Open supporter invitation', 'मददगार का आमंत्रण खोलें'), () => linkForm('supporter'), row, 'secondary');
  button(t('Recover my records', 'अपने रिकॉर्ड वापस पाएँ'), () => linkForm('recovery'), row, 'secondary');
}
function startForm() {
  reset(); banner(); element('h1', t('Who is staying with you?', 'आपके साथ कौन रहेगा?'));
  element('p', t('You will choose the recipient when you share the invitation. Nobody is contacted automatically.',
    'आमंत्रण साझा करते समय आप प्राप्तकर्ता चुनेंगे। किसी से अपने-आप संपर्क नहीं होगा।'), 'intro');
  const card = element('section', null, 'card');
  const station = field(card, 'station', t('Station or meeting place · optional', 'थाना या मिलने की जगह · वैकल्पिक'), { max: 120 });
  const shareStation = check(card, 'share-station', t('Share this station with my supporter', 'यह थाना अपने मददगार से साझा करें'));
  const note = field(card, 'note', t('What should they know? · optional', 'उन्हें क्या जानना चाहिए? · वैकल्पिक'), { kind: 'textarea', max: 600 });
  const shareNote = check(card, 'share-note', t('Share this note with my supporter', 'यह नोट अपने मददगार से साझा करें'));
  const due = field(card, 'due', t('Check in again after', 'अगली बार हालचाल दें'), { kind: 'select' });
  for (const n of [15, 30, 60]) { const option = element('option', n + t(' minutes', ' मिनट'), '', due); option.value = n; }
  const consent = check(card, 'synthetic', t('I will use fictional information for this demonstration.', 'इस प्रदर्शन में मैं काल्पनिक जानकारी इस्तेमाल करूँगा/करूँगी।'));
  button(t('Create my visit', 'मेरी मुलाकात बनाएँ'), async () => {
    if (remoteDemo && !demoStartSecret) { say(t('Open the private demo-start link from the laptop owner to create a visit. Supporter invitations only open an existing visit.', 'मुलाकात बनाने के लिए लैपटॉप मालिक का निजी डेमो-शुरू लिंक खोलें। मददगार के आमंत्रण से केवल मौजूदा मुलाकात खुलती है।')); return; }
    if (!consent.checked) { say(t('Confirm fictional use before continuing.', 'आगे बढ़ने से पहले काल्पनिक उपयोग की पुष्टि करें।')); return; }
    const stationValue = station.value.trim(), noteValue = note.value.trim();
    if (stationValue.length > 120 || noteValue.length > 600) throw Error('Text limit');
    const created = await api('create', { synthetic_only: true, check_in_minutes: Number(due.value), request_id: crypto.randomUUID() }, null);
    privateSecret = secret(); supporterSecret = secret(); supporterToken = created.supporter_token; recoveryToken = created.recovery_token;
    install({ v: 1, id: created.session_id, role: 'owner', token: created.owner_token, secret: privateSecret, lang: language });
    latest = created; recoverySaved = false;
    // Persist encrypted outbox entries before starting any upload.
    await enqueue('private', { station: stationValue, note: noteValue });
    await enqueue('shared', { station: shareStation.checked ? stationValue : '', note: shareNote.checked ? noteValue : '',
      station_selected: shareStation.checked, note_selected: shareNote.checked }, supporterSecret);
    try { await flush(); } catch { /* Keep both encrypted items queued; dashboard is explicit. */ }
    await dashboard();
  }, card, 'full');
  button(t('Back', 'वापस'), introduction, app, 'secondary');
}
function linkForm(role) {
  reset(); banner();
  element('h1', role === 'supporter' ? t('Be there for someone.', 'किसी का साथ दें।') : t('Your record, on another device.', 'दूसरे डिवाइस पर आपका रिकॉर्ड।'));
  const card = element('section', null, 'card');
  const input = field(card, 'invitation', role === 'supporter' ? t('Paste the invitation link', 'आमंत्रण लिंक डालें') : t('Paste your recovery code', 'अपना रिकवरी कोड डालें'), { kind: 'textarea', max: 2048 });
  input.autocapitalize = 'off';
  if (role === 'recovery') {
    const file = field(card, 'card', t('Or open your recovery card', 'या अपना रिकवरी कार्ड खोलें'), { type: 'file' }); file.accept = '.txt';
    file.addEventListener('change', async () => {
      try { if (file.files[0]?.size > 4096) throw Error('Invalid recovery card'); input.value = await file.files[0].text(); }
      catch { say(t('Could not read this recovery card.', 'यह रिकवरी कार्ड पढ़ी नहीं जा सकी।')); }
    });
  }
  button(t('Open securely', 'सुरक्षित रूप से खोलें'), async () => {
    const raw = input.value.trim(), encoded = raw.includes('#') ? raw.slice(raw.indexOf('#') + 1) : raw.replace(/^NS-STATION-DEMO1\./, '');
    const value = decode(encoded);
    if (value.role !== role) { say(t('This code is for a different role.', 'यह कोड किसी अन्य भूमिका के लिए है।')); return; }
    install(value); input.value = ''; await dashboard();
  }, card, 'full');
  button(t('Back', 'वापस'), introduction, app, 'secondary');
}
async function dashboard() {
  let connected = true;
  const received = await api().catch(error => {
    if (latest?.session_id === access?.id && latest.role === access.role && ![403, 404].includes(error.status)) {
      connected = false; return latest;
    }
    throw error;
  });
  if (received.role !== access.role || received.session_id !== access.id) throw Error('Wrong session');
  latest = received; reset(); banner();
  element('h1', access.role === 'supporter' ? t('You can stay with them.', 'आप उनका साथ दे सकते हैं।')
    : access.role === 'recovery' ? t('Your preserved record.', 'आपका सुरक्षित रखा रिकॉर्ड।') : t('Your visit is open.', 'आपकी मुलाकात खुली है।'));
  if (access.role === 'recovery') element('p', t('Read-only recovery. This browser has no access to the original phone or its cookies.',
    'केवल देखने के लिए रिकवरी। इस ब्राउज़र को पुराने फ़ोन या उसकी कुकीज़ की ज़रूरत नहीं।'), 'intro');
  const connection = element('p', connected ? t('Connected to the demo computer', 'डेमो कंप्यूटर से जुड़ा है')
    : t('Connection unavailable · showing the last confirmed update', 'कनेक्शन उपलब्ध नहीं · आख़िरी पुष्टि की जानकारी दिखाई गई है'), connected ? 'pill' : 'notice'); connection.id = 'connection';
  const state = element('section', null, 'card tinted'); state.id = 'session-state';
  const objects = element('section', null, 'card'); objects.id = 'saved-objects';
  if (access.role === 'owner') ownerControls();
  if (access.role === 'supporter') {
    const actions = element('section', null, 'card');
    element('h2', t('Can you be available?', 'क्या आप उपलब्ध रह सकते हैं?'), '', actions);
    element('p', t('Opening this page does not acknowledge the invitation. Your response is visible to the person when they refresh. No call or message is sent.',
      'यह पेज खोलने से आमंत्रण स्वीकार नहीं होता। जवाब अगली बार ताज़ा करने पर दिखेगा। कोई कॉल या संदेश नहीं भेजा जाता।'), '', actions);
    button(t('I’m available', 'मैं उपलब्ध हूँ'), () => command('acknowledge'), actions);
    button(t('I cannot help right now', 'मैं अभी मदद नहीं कर सकता/सकती'), () => command('decline'), actions, 'secondary');
    button(t('Ask them to contact me', 'मुझसे संपर्क करने को कहें'), () => command('request_contact'), actions, 'secondary');
  }
  button(t('Refresh status', 'स्थिति ताज़ा करें'), () => refresh(true), app, 'secondary');
  button(t('Lock and leave', 'लॉक करके छोड़ें'), () => { stopCapture(); access = null; cache.clear(); privateSecret = supporterSecret = null; introduction(); }, app, 'secondary');
  await renderStatus(); await renderObjects();
}
function ownerControls() {
  const recovery = element('section', null, 'card');
  element('h2', t('First, save your recovery card', 'पहले अपना रिकवरी कार्ड सहेजें'), '', recovery);
  element('p', t('Anyone with this card can read your saved private material. Keep it somewhere separate from this phone. It is not your supporter invitation.',
    'इस कार्ड से आपकी सहेजी निजी जानकारी पढ़ी जा सकती है। इसे फ़ोन से अलग सुरक्षित जगह रखें। यह मददगार का आमंत्रण नहीं है।'), '', recovery);
  button(t('Save recovery card', 'रिकवरी कार्ड सहेजें'), async () => {
    const card = { v: 1, id: access.id, role: 'recovery', token: recoveryToken, secret: privateSecret, lang: language, origin: location.origin };
    const text = 'NS-STATION-DEMO1.' + code(card);
    if (window.StationDemo?.saveRecoveryCard) {
      await new Promise((resolve, reject) => {
        const handler = event => { window.removeEventListener('station-card-saved', handler); event.detail ? resolve() : reject(Error('Card was not saved')); };
        window.addEventListener('station-card-saved', handler);
        window.StationDemo.saveRecoveryCard(text);
      });
    } else download('nyaya-station-demo-recovery.txt', text);
    recoverySaved = true; document.querySelector('#capture').disabled = latest.owner_status !== 'open';
    say(t('Recovery card saved or downloaded. Keep the file separate from your phone.', 'रिकवरी कार्ड सहेजी या डाउनलोड हुई। फ़ाइल को फ़ोन से अलग सुरक्षित रखें।'));
  }, recovery);
  if (supporterToken && supporterSecret) {
    const invite = element('section', null, 'card');
    element('h2', t('Invite your chosen supporter', 'अपनी पसंद के मददगार को आमंत्रित करें'), '', invite);
    element('p', t('Only the fields you selected are shared. Recordings and private notes stay out. Anyone holding the link can use its access until you revoke it or it expires.',
      'केवल चुनी जानकारी साझा होगी। रिकॉर्डिंग और निजी नोट साझा नहीं होंगे। लिंक रखने वाला व्यक्ति उसे रद्द करने या अवधि पूरी होने तक इस्तेमाल कर सकता है।'), '', invite);
    button(t('Review and reveal invitation', 'जानकारी जाँचें और आमंत्रण देखें'), async () => {
      const sharedItem = latest.objects.find(item => item.kind === 'shared');
      const selected = sharedItem ? await read(sharedItem) : null;
      if (!selected) { say(t('Wait until selected information is saved, then retry.', 'चुनी जानकारी सहेजने के बाद फिर कोशिश करें।')); return; }
      const review = element('div', null, 'scope', invite);
      element('p', selected.station_selected ? selected.station || t('Station not entered', 'थाना नहीं लिखा') : t('Station not shared', 'थाना साझा नहीं'), '', review);
      element('p', selected.note_selected ? selected.note || t('Note not entered', 'नोट नहीं लिखी') : t('Note not shared', 'नोट साझा नहीं'), '', review);
      const link = location.origin + '/support#' + code({ v: 1, id: access.id, role: 'supporter', token: supporterToken, secret: supporterSecret, lang: language });
      const box = field(review, 'support-link', remoteDemo ? t('Invitation · opens on another device while the laptop is online', 'आमंत्रण · लैपटॉप ऑनलाइन रहने पर दूसरे डिवाइस पर खुलता है')
        : t('Invitation · use only on this demo computer', 'आमंत्रण · केवल इस डेमो कंप्यूटर पर इस्तेमाल करें'), { kind: 'textarea', value: link, max: 2048 });
      box.readOnly = true; box.className = 'linkbox';
    }, invite, 'secondary');
  }
  const capture = element('section', null, 'card');
  element('h2', t('Preserve a voice account', 'अपनी आवाज़ में जानकारी सहेजें'), '', capture);
  element('p', t('Visible-screen recording only, up to 60 seconds. Short clips have brief gaps between them. Completed clips are encrypted on this device before transfer.',
    'स्क्रीन खुली रहने पर अधिकतम 60 सेकंड। छोटे क्लिप के बीच हल्का अंतर रहेगा। पूरे क्लिप भेजने से पहले इसी डिवाइस पर एन्क्रिप्ट होंगे।'), '', capture);
  const recordButton = button(t('Record voice account', 'आवाज़ रिकॉर्ड करें'), startCapture, capture); recordButton.id = 'capture'; recordButton.disabled = !recoverySaved;
  button(t('Stop recording', 'रिकॉर्डिंग रोकें'), stopCapture, capture, 'secondary');
  element('p', '', 'muted', capture).id = 'recording-status';
  const file = field(capture, 'audio', t('Or select an audio file · up to 8 MiB', 'या ऑडियो फ़ाइल चुनें · अधिकतम 8 MiB'), { type: 'file' }); file.accept = 'audio/*';
  button(t('Preserve selected file', 'चुनी फ़ाइल सहेजें'), async () => {
    const selected = file.files[0];
    if (!recoverySaved || !selected || selected.size > 8 * 1024 * 1024 || selected.size === 0 || !/^audio\//.test(selected.type)) {
      say(t('Save your recovery card and select an audio file up to 8 MiB.', 'रिकवरी कार्ड सहेजें और अधिकतम 8 MiB की ऑडियो फ़ाइल चुनें।')); return;
    }
    await enqueue('audio', { bytes_base64: base64(new Uint8Array(await selected.arrayBuffer())), mime: selected.type, source: 'user_selected_file' });
    file.value = '';
    try { await flush(); } catch { say(t('Selected file is encrypted and waiting on this browser.', 'चुनी फ़ाइल एन्क्रिप्टेड होकर इसी ब्राउज़र पर रुकी है।')); }
    await refresh(true);
  }, capture, 'secondary');
  const updates = element('section', null, 'card');
  element('h2', t('Keep them informed', 'उन्हें जानकारी देते रहें'), '', updates);
  button(t('Check in now', 'अभी हालचाल दें'), () => command('check_in'), updates);
  button(t('I confirm I’m safe', 'मैं पुष्टि करता/करती हूँ कि सुरक्षित हूँ'), () => finish('safe'), updates, 'secondary');
  button(t('Close visit', 'मुलाकात बंद करें'), () => finish('close'), updates, 'secondary');
  button(t('Revoke supporter access', 'मददगार की पहुँच रद्द करें'), async () => {
    if (!confirm(t('Stop future access? Information already viewed cannot be recalled.', 'आगे की पहुँच रोकें? पहले देखी जानकारी वापस नहीं ली जा सकती।'))) return;
    await command('revoke'); document.querySelector('#field-support-link')?.closest('.scope')?.remove();
  }, updates, 'danger');
}
async function finish(action) {
  if (recording || settling) { say(t('Stop recording and wait for completed clips to transfer before closing.', 'रिकॉर्डिंग रोकें और बंद करने से पहले पूरे क्लिप भेजे जाने दें।')); return; }
  if ((await outbox('all')).some(item => item.session_id === access.id)) { say(t('Some items are still waiting on this device. Retry transfer before closing.', 'कुछ जानकारी अभी इसी डिवाइस पर रुकी है। बंद करने से पहले फिर भेजें।')); return; }
  await command(action);
}
async function command(action) { latest = await api('/command', { request_id: crypto.randomUUID(), action }); await renderStatus(); }
async function renderStatus() {
  const card = document.querySelector('#session-state'); if (!card || !latest) return;
  card.replaceChildren();
  element('h2', t('What is confirmed', 'किस बात की पुष्टि है'), '', card);
  const ownerLabels = { open: t('Visit open', 'मुलाकात खुली है'), safe: t('Person reported safe', 'व्यक्ति ने सुरक्षित बताया'), closed: t('Visit closed by person', 'व्यक्ति ने मुलाकात बंद की') };
  if (access.role === 'owner') document.querySelector('main h1').textContent = ownerLabels[latest.owner_status];
  element('span', ownerLabels[latest.owner_status], 'pill', card);
  const supporterLabels = { pending: t('Supporter has not acknowledged', 'मददगार ने स्वीकार नहीं किया'), acknowledged: t('Supporter acknowledged availability', 'मददगार ने उपलब्धता स्वीकार की'), declined: t('Supporter cannot help now', 'मददगार अभी मदद नहीं कर सकता') };
  element('p', latest.supporter_revoked ? t('Supporter access revoked', 'मददगार की पहुँच रद्द') : supporterLabels[latest.supporter_status], '', card);
  element('p', latest.owner_status !== 'open' ? t('No further check-in is expected for this visit.', 'इस मुलाकात के लिए अब और हालचाल अपेक्षित नहीं।') : latest.check_in_overdue ? t('Check-in overdue. This does not establish danger or detention.', 'हालचाल देने का समय बीत गया। इससे ख़तरा या हिरासत साबित नहीं होती।')
    : t('Next check-in: ', 'अगला हालचाल: ') + date(latest.check_in_due), latest.check_in_overdue ? 'notice' : '', card);
  element('p', t('Last owner update: ', 'व्यक्ति की आख़िरी जानकारी: ') + date(latest.last_owner_update), 'muted', card);
  const captureButton = document.querySelector('#capture');
  if (captureButton) captureButton.disabled = !recoverySaved || recording || settling || latest.owner_status !== 'open';
  if (latest.contact_requested_at) element('p', t('Supporter requested contact at ', 'मददगार ने संपर्क करने को कहा: ') + date(latest.contact_requested_at)
    + t('. No call or message was sent.', '। कोई कॉल या संदेश नहीं भेजा गया।'), 'notice', card);
}
async function renderObjects() {
  const card = document.querySelector('#saved-objects'); if (!card || !latest) return;
  for (const url of playbackUrls) URL.revokeObjectURL(url); playbackUrls.clear();
  card.replaceChildren();
  element('h2', access.role === 'supporter' ? t('Information shared with you', 'आपसे साझा जानकारी') : t('Saved to the demo computer', 'डेमो कंप्यूटर पर सहेजा गया'), '', card);
  const visible = latest.objects.filter(item => access.role === 'supporter' ? item.kind === 'shared' : item.kind !== 'shared');
  if (!visible.length) element('p', t('No confirmed items yet.', 'अभी कोई जानकारी सहेजने की पुष्टि नहीं।'), 'muted', card);
  for (const item of visible) {
    try {
      const value = await read(item); if (!value) continue;
      const entry = element('div', null, 'scope', card);
      if (item.kind === 'private' || item.kind === 'shared') {
        element('h3', t('Station / meeting place', 'थाना / मिलने की जगह'), '', entry);
        element('p', value.station || t('Not provided or not shared', 'नहीं लिखा या साझा नहीं किया'), '', entry);
        element('h3', t('Personal account', 'अपनी दी जानकारी'), '', entry);
        element('p', value.note || t('Not provided or not shared', 'नहीं लिखा या साझा नहीं किया'), '', entry);
      } else {
        if (typeof value.bytes_base64 !== 'string' || typeof value.mime !== 'string' || !/^audio\/[a-zA-Z0-9;= ._-]+$/.test(value.mime)) throw Error('Unsupported recording');
        const bytes = unbase64(value.bytes_base64), url = URL.createObjectURL(new Blob([bytes], { type: value.mime })); playbackUrls.add(url);
        element('h3', t('Recording ', 'रिकॉर्डिंग ') + (item.sequence + 1), '', entry);
        const player = element('audio', null, '', entry); player.controls = true; player.preload = 'metadata'; player.src = url;
        button(t('Save recovered audio', 'वापस पाया ऑडियो सहेजें'), () => download('nyaya-demo-audio-' + item.sequence + (value.mime.includes('mp4') ? '.m4a' : value.mime.includes('wav') ? '.wav' : '.webm'), bytes, value.mime), entry, 'secondary');
      }
      element('p', t('Received and checked: ', 'प्राप्त और जाँच हुई: ') + date(item.received_at), 'muted', entry);
    } catch { element('p', t('An item could not be verified or decrypted. It is not shown.', 'एक जानकारी जाँची या खोली नहीं जा सकी। उसे नहीं दिखाया गया।'), 'notice', card); }
  }
  if (access.role === 'owner') {
    const waiting = (await outbox('all')).filter(item => item.session_id === access.id).length;
    element('p', waiting ? t(`${waiting} encrypted item(s) waiting on this device. They are not recoverable from the computer yet.`,
      `${waiting} एन्क्रिप्टेड जानकारी इसी डिवाइस पर रुकी है। अभी कंप्यूटर से वापस नहीं मिलेगी।`) : t('No queued items on this browser.', 'इस ब्राउज़र पर कोई जानकारी भेजने को बाकी नहीं।'), waiting ? 'notice' : 'muted', card);
    if (waiting) button(t('Retry pending transfer', 'बाकी जानकारी फिर भेजें'), async () => { await flush(); await refresh(true); }, card, 'secondary');
  }
}
async function refresh(showErrors = false) {
  if (!access || flushing || busy && !showErrors) return;
  try {
    if (access.role === 'owner') await flush();
    const current = await api();
    if (!access || current.session_id !== access.id || current.role !== access.role) return;
    const changed = JSON.stringify(latest?.objects) !== JSON.stringify(current.objects);
    latest = current; await renderStatus(); if (changed || showErrors) await renderObjects();
    const indicator = document.querySelector('#connection');
    if (indicator) { indicator.className = 'pill'; indicator.textContent = t('Connected to the demo computer', 'डेमो कंप्यूटर से जुड़ा है'); }
    if (message.dataset.connectionError === 'true') { say(''); delete message.dataset.connectionError; }
  } catch (error) {
    if (error.status === 403 || error.status === 404) {
      cache.clear(); access = null; reset(); banner(); element('h1', t('Access is no longer available.', 'पहुँच अब उपलब्ध नहीं है।'));
      element('p', t('The invitation may have expired or been revoked. No further information will be loaded.', 'आमंत्रण की अवधि पूरी या पहुँच रद्द हो सकती है। आगे जानकारी नहीं खुलेगी।')); return;
    }
    const indicator = document.querySelector('#connection');
    if (indicator) { indicator.className = 'notice'; indicator.textContent = t('Connection unavailable · showing the last confirmed update', 'कनेक्शन उपलब्ध नहीं · आख़िरी पुष्टि की जानकारी दिखाई गई है'); }
    if (access?.role === 'owner') { try { await renderObjects(); } catch { say(t('Local outbox could not be read. No new transfer is confirmed.', 'स्थानीय आउटबॉक्स पढ़ा नहीं जा सका। नई जानकारी भेजने की पुष्टि नहीं है।')); } }
    if (showErrors) { message.dataset.connectionError = 'true'; say(t('Could not refresh. Pending transfers remain encrypted on this browser.', 'ताज़ा नहीं हो सका। बाकी जानकारी इसी ब्राउज़र पर एन्क्रिप्टेड है।')); }
  }
}
async function startCapture() {
  if (recording || !recoverySaved || access?.role !== 'owner' || latest?.owner_status !== 'open') return;
  try {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      say(t('This browser cannot record audio. You can select an audio file instead.', 'यह ब्राउज़र ऑडियो रिकॉर्ड नहीं कर सकता। आप ऑडियो फ़ाइल चुन सकते हैं।')); return;
    }
    media = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
  } catch (error) {
    say(error?.name === 'NotAllowedError'
      ? t('Microphone access was not granted. Nothing was recorded. Allow it in app settings or select an audio file.', 'माइक्रोफ़ोन की अनुमति नहीं मिली। कोई रिकॉर्डिंग नहीं हुई। ऐप सेटिंग में अनुमति दें या ऑडियो फ़ाइल चुनें।')
      : t('The microphone is unavailable. Nothing was recorded. You can select an audio file instead.', 'माइक्रोफ़ोन उपलब्ध नहीं है। कोई रिकॉर्डिंग नहीं हुई। आप ऑडियो फ़ाइल चुन सकते हैं।'));
    return;
  }
  if (!access || document.hidden) { media.getTracks().forEach(track => track.stop()); return; }
  recording = true; captureStarted = performance.now();
  document.querySelector('#capture').disabled = true;
  recordingTimer = setTimeout(stopCapture, 60000);
  const clip = () => {
    if (!recording) return;
    const started = performance.now(), chunks = [];
    recorder = new MediaRecorder(media);
    recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
    recorder.onerror = () => { stopCapture(); say(t('Recording interrupted. Check completed clips below.', 'रिकॉर्डिंग रुकी। पूरे क्लिप नीचे जाँचें।')); };
    recorder.onstop = async () => {
      const duration = Math.round(performance.now() - started);
      const type = recorder.mimeType || 'audio/webm';
      pendingClips++; settling = true;
      // Restart a separate playable clip. The documented gap is intentional.
      if (recording) clip();
      try {
        const blob = new Blob(chunks, { type });
        if (blob.size && access) {
          await enqueue('audio', { bytes_base64: base64(new Uint8Array(await blob.arrayBuffer())), mime: type,
            source: 'foreground_voice_clip', duration_ms: duration });
          try { await flush(); } catch { say(t('Completed clip queued on this browser. Retry transfer when connected.', 'पूरा क्लिप इसी ब्राउज़र पर रुका है। जुड़ने पर फिर भेजें।')); }
          await refresh(true);
        }
      } catch { stopCapture(); say(t('Could not preserve the latest clip. Earlier confirmed clips remain available.', 'आख़िरी क्लिप सहेजा नहीं जा सका। पहले के पुष्टि वाले क्लिप उपलब्ध हैं।')); }
      finally {
        pendingClips--; settling = pendingClips > 0;
        if (!recording && !settling) captureFinished();
      }
    };
    recorder.start();
    const indicator = document.querySelector('#recording-status');
    if (indicator) indicator.textContent = t('Microphone recording · keep this screen open · ', 'माइक्रोफ़ोन रिकॉर्ड कर रहा है · स्क्रीन खुली रखें · ') + Math.floor((performance.now() - captureStarted) / 1000) + 's';
    clipTimer = setTimeout(() => { if (recorder?.state === 'recording') recorder.stop(); }, 5000);
  };
  clip();
}
function stopCapture() {
  recording = false; clearTimeout(clipTimer); clearTimeout(recordingTimer);
  if (recorder?.state === 'recording') { settling = true; recorder.stop(); }
  media?.getTracks().forEach(track => track.stop()); media = null;
  const button = document.querySelector('#capture'); if (button) button.disabled = !recoverySaved || settling;
  const indicator = document.querySelector('#recording-status');
  if (indicator) indicator.textContent = settling ? t('Microphone off · finishing the latest clip…', 'माइक्रोफ़ोन बंद · आख़िरी क्लिप पूरी हो रही है…')
    : t('Microphone off. Only completed, confirmed clips are recoverable from the computer.', 'माइक्रोफ़ोन बंद। केवल पूरे और पुष्टि वाले क्लिप कंप्यूटर से वापस मिलेंगे।');
}
function captureFinished() {
  const button = document.querySelector('#capture'); if (button) button.disabled = !recoverySaved || latest?.owner_status !== 'open';
  const indicator = document.querySelector('#recording-status');
  if (indicator) indicator.textContent = t('Microphone off. Only completed, confirmed clips are recoverable from the computer.', 'माइक्रोफ़ोन बंद। केवल पूरे और पुष्टि वाले क्लिप कंप्यूटर से वापस मिलेंगे।');
}
document.addEventListener('visibilitychange', () => { if (document.hidden) stopCapture(); });
window.addEventListener('pagehide', stopCapture);
window.addEventListener('online', () => refresh(true));
document.querySelector('#language').addEventListener('click', async () => {
  if (recording || busy) return;
  language = language === 'hi' ? 'en' : 'hi';
  if (access) { access.lang = language; await dashboard(); } else introduction();
});
const fragment = location.hash.slice(1);
history.replaceState(null, '', location.pathname);
if (fragment === 'hi') language = 'hi';
try {
  if (/^join=[A-Za-z0-9_-]{43}(?:&hi)?$/.test(fragment)) {
    demoStartSecret = fragment.slice(5,48); if (fragment.endsWith('&hi')) language = 'hi'; introduction();
  }
  else if (fragment && fragment !== 'hi') { install(decode(fragment)); await dashboard(); }
  else if (location.pathname === '/recover') linkForm('recovery');
  else if (location.pathname === '/support') linkForm('supporter');
  else introduction();
} catch { access = null; introduction(); say(t('This invitation could not be opened. Check its expiry and connection.', 'आमंत्रण खुल नहीं सका। उसकी अवधि और कनेक्शन जाँचें।')); }
setInterval(() => refresh(), 5000);
