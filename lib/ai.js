// בדיקת AI: האם תשובה מתאימה לקטגוריה (בשביל "פצצה")
// עובד רק כשיש מפתח ANTHROPIC_API_KEY בהגדרות השרת (ב-Render: Environment).
// אם אין מפתח, או שה-AI לא ענה בזמן – מחזירים null, והמשחק עובר לפסילה של החבר'ה.
const API_URL = process.env.AI_URL || 'https://api.anthropic.com/v1/messages';
const MODEL = process.env.AI_MODEL || 'claude-haiku-5-5';
const TIMEOUT_MS = Number(process.env.AI_TIMEOUT_MS) || 3500;

const cache = new Map(); // "קטגוריה|תשובה" → true/false

const enabled = () => !!process.env.ANTHROPIC_API_KEY;

const SYSTEM = `אתה שופט במשחק מסיבה בעברית. מקבלים קטגוריה ותשובה שכתב שחקן.
תחליט אם התשובה מתאימה לקטגוריה באופן סביר.
תהיה סלחני: קבל שגיאות כתיב, סלנג, שמות של מותגים ואנשים, תשובות באנגלית ותשובות יצירתיות שאפשר להצדיק.
תפסול רק תשובה שבאמת לא קשורה, שטות, אותיות אקראיות, או ניסיון לרמות (למשל "משהו" או "לא יודע").
ענה במילה אחת בלבד: YES או NO.`;

// קריאה כללית ל-API. מחזירה טקסט, או null אם משהו לא עבד
async function ask({ system, user, maxTokens, timeoutMs }) {
  if (!enabled()) return null;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(API_URL, {
      method: 'POST',
      signal: ctrl.signal,
      headers: { 'content-type': 'application/json', 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: MODEL, max_tokens: maxTokens, system, messages: [{ role: 'user', content: user }] }),
    });
    if (!res.ok) { console.warn('AI request failed', res.status); return null; }
    const data = await res.json();
    return (data.content || []).map(c => c.text || '').join('').trim() || null;
  } catch (e) {
    console.warn('AI request error', e.name === 'AbortError' ? 'timeout' : e.message);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// סיכום הערב: כמה משפטים מצחיקים על מה שקרה, לתמונת הסיכום
const NIGHT_SYSTEM = `אתה כותב סיכום קצר ומצחיק לערב משחקי מסיבה בין חברים (משחק בשם "קומזיץ").
כתוב 2–3 משפטים, עד 45 מילים, בעברית יומיומית של צעירים בישראל. הומור עוקצני וחם, כמו חבר שמסכם את הערב בקבוצת הוואטסאפ.
השתמש רק בעובדות שקיבלת (שמות, ניצחונות, רגעים). אל תמציא אירועים.
אל תעליב באמת, בלי קללות ובלי תוכן מיני. אם אתה לא בטוח במין של שם מסוים, נסח בלי לשון זכר/נקבה.
בלי האשטגים, בלי מירכאות סביב כל הטקסט, ובלי כותרת. רק הסיכום עצמו.`;

async function summarizeNight(facts) {
  const text = await ask({ system: NIGHT_SYSTEM, user: facts, maxTokens: 220, timeoutMs: 15000 });
  if (!text) return null;
  return text.replace(/^["״“”']+|["״“”']+$/g, '').replace(/\s+/g, ' ').slice(0, 320);
}

async function checkAnswer(category, answer) {
  if (!enabled()) return null;
  const key = `${category}|${answer.trim().toLowerCase()}`;
  if (cache.has(key)) return cache.get(key);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(API_URL, {
      method: 'POST',
      signal: ctrl.signal,
      headers: {
        'content-type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 5,
        system: SYSTEM,
        messages: [{ role: 'user', content: `קטגוריה: ${category}\nתשובה: ${answer}` }],
      }),
    });
    if (!res.ok) { console.warn('AI check failed', res.status); return null; }
    const data = await res.json();
    const text = (data.content || []).map(c => c.text || '').join('').trim().toUpperCase();
    const verdict = text.startsWith('YES') ? true : text.startsWith('NO') ? false : null;
    if (verdict !== null) {
      cache.set(key, verdict);
      if (cache.size > 5000) cache.delete(cache.keys().next().value);
    }
    return verdict;
  } catch (e) {
    console.warn('AI check error', e.name === 'AbortError' ? 'timeout' : e.message);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

module.exports = { checkAnswer, summarizeNight, enabled };
