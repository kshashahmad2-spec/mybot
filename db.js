const fs = require('fs');
const path = require('path');

function ensureDir(file) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
}

function readJson(file, fallback) {
  try {
    ensureDir(file);
    if (!fs.existsSync(file)) {
      fs.writeFileSync(file, JSON.stringify(fallback, null, 2));
      return structuredClone(fallback);
    }
    const raw = fs.readFileSync(file, 'utf8').trim();
    if (!raw) return structuredClone(fallback);
    return JSON.parse(raw);
  } catch (e) {
    console.error('DB read error:', file, e.message);
    return structuredClone(fallback);
  }
}

function writeJson(file, data) {
  ensureDir(file);
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
  fs.renameSync(tmp, file);
}

function cleanId(jid = '') {
  const user = String(jid).split('@')[0].split(':')[0];
  return user.replace(/[^0-9]/g, '');
}

function isPhoneJid(jid = '') {
  const s = String(jid);
  if (!s.endsWith('@s.whatsapp.net')) return false;
  const id = cleanId(s);
  return /^\d{8,15}$/.test(id);
}

function phoneJid(jid = '') {
  const id = cleanId(jid);
  return /^\d{8,15}$/.test(id) ? `${id}@s.whatsapp.net` : '';
}

function normalizeArabic(text = '') {
  return String(text)
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[إأآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^\p{L}\p{N}]/gu, '');
}

function getText(message = {}) {
  return (
    message.conversation ||
    message.extendedTextMessage?.text ||
    message.imageMessage?.caption ||
    message.videoMessage?.caption ||
    message.documentMessage?.caption ||
    message.buttonsResponseMessage?.selectedButtonId ||
    message.listResponseMessage?.singleSelectReply?.selectedRowId ||
    ''
  );
}

function getContextInfo(message = {}) {
  return (
    message.extendedTextMessage?.contextInfo ||
    message.imageMessage?.contextInfo ||
    message.videoMessage?.contextInfo ||
    {}
  );
}

function getTargetJid(msg) {
  const ctx = getContextInfo(msg.message || {});
  return ctx.participant || ctx.mentionedJid?.[0] || null;
}

module.exports = {
  readJson,
  writeJson,
  cleanId,
  normalizeArabic,
  getText,
  getContextInfo,
  getTargetJid,
  isPhoneJid,
  phoneJid
};
