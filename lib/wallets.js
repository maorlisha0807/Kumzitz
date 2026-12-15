// ארנקי קרדיטים. כל מכשיר מקבל מזהה ארנק (נשמר בטלפון), והיתרה נשמרת בשרת.
// שימו לב: הקובץ נשמר על הדיסק של השרת. בשרת חינמי (כמו Render Free) הדיסק מתאפס
// בכל הפעלה מחדש – לפני שמוכרים קרדיטים אמיתיים צריך מסד נתונים וחשבונות משתמש.
const fs = require('fs');
const path = require('path');

const FILE = process.env.WALLET_FILE || path.join(__dirname, '..', 'data', 'wallets.local.json');

// חבילות קרדיטים. price באגורות.
const PACKS = [
  { id: 'p15', credits: 15, price: 500, label: '15 קרדיטים' },
];

// מצב ניסיון: "רכישה" מוסיפה קרדיטים בלי חיוב. לכבות (DEMO_PAYMENTS=0) כשמחברים ספק תשלומים.
const DEMO = process.env.DEMO_PAYMENTS !== '0';

let wallets = {};
try { wallets = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch { wallets = {}; }

let saveTimer = null;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    fs.writeFile(FILE, JSON.stringify(wallets), () => {});
  }, 300);
}

const validId = id => typeof id === 'string' && /^[a-zA-Z0-9-]{8,64}$/.test(id);

function get(id) {
  if (!validId(id)) return null;
  if (!wallets[id]) wallets[id] = { credits: 0, log: [] };
  return wallets[id];
}

function balance(id) { return get(id)?.credits || 0; }

function add(id, n, reason) {
  const w = get(id);
  if (!w) return false;
  w.credits += n;
  w.log.push({ at: Date.now(), n, reason });
  w.log = w.log.slice(-50);
  save();
  return true;
}

function spend(id, n, reason) {
  const w = get(id);
  if (!w || w.credits < n) return false;
  w.credits -= n;
  w.log.push({ at: Date.now(), n: -n, reason });
  w.log = w.log.slice(-50);
  save();
  return true;
}

module.exports = { PACKS, DEMO, validId, balance, add, spend };
