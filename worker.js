// ============================================
// SmartToolHub - Cloudflare Worker Server
// ============================================

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Content-Type': 'application/json'
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: CORS });
}
function err(msg, status = 400) {
  return json({ success: false, error: msg }, status);
}

addEventListener('fetch', event => {
  event.respondWith(handleRequest(event.request));
});

async function handleRequest(request) {
  if (request.method === 'OPTIONS') return new Response(null, { headers: CORS });

  const url = new URL(request.url);
  const path = url.pathname;

  if (path === '/') return json({ status: 'SmartToolHub API running!', version: '1.0' });

  if (path === '/api/wordcount')    return wordCount(request);
  if (path === '/api/caseconvert')  return caseConvert(request);
  if (path === '/api/findreplace')  return findReplace(request);
  if (path === '/api/removedupes')  return removeDupes(request);
  if (path === '/api/sortlines')    return sortLines(request);
  if (path === '/api/shuffle')      return shuffleLines(request);
  if (path === '/api/password')     return genPassword(request);
  if (path === '/api/base64')       return base64Tool(request);
  if (path === '/api/hash')         return hashText(request);
  if (path === '/api/uuid')         return genUUID(request);
  if (path === '/api/lorem')        return loremIpsum(request);

  return err('Route not found', 404);
}

// WORD COUNT
async function wordCount(request) {
  try {
    const { text } = await request.json();
    if (!text) return err('No text provided');
    const words = text.trim() === '' ? 0 : text.trim().split(/\s+/).length;
    const sentences = (text.match(/[.!?]+/g) || []).length;
    const paragraphs = text.split(/\n\s*\n/).filter(p => p.trim()).length;
    return json({ success: true, words, characters: text.length, charsNoSpace: text.replace(/\s/g,'').length, sentences, paragraphs, lines: text.split('\n').length, readTime: Math.ceil(words/200) });
  } catch(e) { return err(e.message); }
}

// CASE CONVERT
async function caseConvert(request) {
  try {
    const { text, type } = await request.json();
    if (!text) return err('No text provided');
    let result = text;
    if (type==='upper') result = text.toUpperCase();
    else if (type==='lower') result = text.toLowerCase();
    else if (type==='title') result = text.replace(/\w\S*/g, w => w[0].toUpperCase()+w.slice(1).toLowerCase());
    else if (type==='sentence') result = text.toLowerCase().replace(/(^\s*\w|[.!?]\s*\w)/g, c => c.toUpperCase());
    else if (type==='camel') result = text.toLowerCase().replace(/[^a-zA-Z0-9]+(.)/g, (m,c) => c.toUpperCase());
    else if (type==='snake') result = text.toLowerCase().replace(/\s+/g,'_');
    else if (type==='kebab') result = text.toLowerCase().replace(/\s+/g,'-');
    else if (type==='reverse') result = text.split('').reverse().join('');
    return json({ success: true, result });
  } catch(e) { return err(e.message); }
}

// FIND & REPLACE
async function findReplace(request) {
  try {
    const { text, find, replace, caseSensitive } = await request.json();
    if (!text || !find) return err('text and find are required');
    const flags = caseSensitive ? 'g' : 'gi';
    const regex = new RegExp(find.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'), flags);
    const count = (text.match(regex)||[]).length;
    return json({ success: true, result: text.replace(regex, replace||''), replacements: count });
  } catch(e) { return err(e.message); }
}

// REMOVE DUPLICATES
async function removeDupes(request) {
  try {
    const { text } = await request.json();
    if (!text) return err('No text provided');
    const lines = text.split('\n');
    const seen = new Set(), out = [];
    let removed = 0;
    for (const l of lines) {
      const k = l.trim().toLowerCase();
      if (!seen.has(k)) { seen.add(k); out.push(l); } else removed++;
    }
    return json({ success: true, result: out.join('\n'), removedCount: removed });
  } catch(e) { return err(e.message); }
}

// SORT LINES
async function sortLines(request) {
  try {
    const { text, type = 'alpha', reverse = false } = await request.json();
    if (!text) return err('No text provided');
    let lines = text.split('\n');
    if (type==='alpha') lines.sort((a,b) => a.localeCompare(b));
    else if (type==='length') lines.sort((a,b) => a.length - b.length);
    else if (type==='random') { for(let i=lines.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[lines[i],lines[j]]=[lines[j],lines[i]];} }
    if (reverse) lines.reverse();
    return json({ success: true, result: lines.join('\n'), lineCount: lines.length });
  } catch(e) { return err(e.message); }
}

// SHUFFLE
async function shuffleLines(request) {
  try {
    const { text } = await request.json();
    if (!text) return err('No text provided');
    const lines = text.split('\n');
    for(let i=lines.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[lines[i],lines[j]]=[lines[j],lines[i]];}
    return json({ success: true, result: lines.join('\n') });
  } catch(e) { return err(e.message); }
}

// PASSWORD GENERATOR
async function genPassword(request) {
  try {
    const body = await request.json();
    const length = Math.min(Math.max(parseInt(body.length)||16, 4), 128);
    let chars = '';
    if (body.uppercase !== false) chars += 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    if (body.lowercase !== false) chars += 'abcdefghijklmnopqrstuvwxyz';
    if (body.numbers !== false)   chars += '0123456789';
    if (body.symbols === true)    chars += '!@#$%^&*()_+-=[]{}';
    if (!chars) return err('Select at least one type');
    const count = Math.min(parseInt(body.count)||1, 10);
    const passwords = [];
    for (let p=0; p<count; p++) {
      const arr = new Uint8Array(length);
      crypto.getRandomValues(arr);
      passwords.push(Array.from(arr, b => chars[b % chars.length]).join(''));
    }
    return json({ success: true, passwords, length });
  } catch(e) { return err(e.message); }
}

// BASE64
async function base64Tool(request) {
  try {
    const { text, action } = await request.json();
    if (!text) return err('No text provided');
    let result;
    if (action==='encode') {
      result = btoa(encodeURIComponent(text).replace(/%([0-9A-F]{2})/g,(m,p1)=>String.fromCharCode(parseInt(p1,16))));
    } else if (action==='decode') {
      try { result = decodeURIComponent(Array.prototype.map.call(atob(text), c=>'%'+('00'+c.charCodeAt(0).toString(16)).slice(-2)).join('')); }
      catch { return err('Invalid Base64 string'); }
    } else return err('action must be encode or decode');
    return json({ success: true, result, action });
  } catch(e) { return err(e.message); }
}

// SHA HASH
async function hashText(request) {
  try {
    const { text, algorithm = 'SHA-256' } = await request.json();
    if (!text) return err('No text provided');
    const valid = ['SHA-1','SHA-256','SHA-384','SHA-512'];
    if (!valid.includes(algorithm)) return err('Use: SHA-1, SHA-256, SHA-384, SHA-512');
    const buf = await crypto.subtle.digest(algorithm, new TextEncoder().encode(text));
    const hash = Array.from(new Uint8Array(buf)).map(b=>b.toString(16).padStart(2,'0')).join('');
    return json({ success: true, hash, algorithm });
  } catch(e) { return err(e.message); }
}

// UUID
async function genUUID(request) {
  try {
    const { count = 1 } = await request.json();
    const uuids = [];
    for (let i=0; i<Math.min(count,20); i++) {
      const a = new Uint8Array(16);
      crypto.getRandomValues(a);
      a[6]=(a[6]&0x0f)|0x40; a[8]=(a[8]&0x3f)|0x80;
      const h = Array.from(a, b=>b.toString(16).padStart(2,'0')).join('');
      uuids.push(`${h.slice(0,8)}-${h.slice(8,12)}-${h.slice(12,16)}-${h.slice(16,20)}-${h.slice(20)}`);
    }
    return json({ success: true, uuids });
  } catch(e) { return err(e.message); }
}

// LOREM IPSUM
async function loremIpsum(request) {
  try {
    const { paragraphs = 2 } = await request.json();
    const texts = [
      'Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.',
      'Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.',
      'Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur.',
      'Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia deserunt mollit anim id est laborum.',
      'Sed ut perspiciatis unde omnis iste natus error sit voluptatem accusantium doloremque laudantium totam rem.'
    ];
    const result = Array.from({length: Math.min(paragraphs,10)},(_,i)=>texts[i%texts.length]).join('\n\n');
    return json({ success: true, result });
  } catch(e) { return err(e.message); }
}
