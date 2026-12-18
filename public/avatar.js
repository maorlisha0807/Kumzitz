// אוואטארים: יצורים קטנים וחמודים שמצוירים ב-SVG מתוך כמה מספרים שהשרת מגריל
// a = { c: צבע, e: עיניים, m: פה, t: מה שעל הראש, b: צורת גוף }
(function () {
  const COLORS = [
    ['#ff6b8b', '#ff3d6e'], ['#ffb02e', '#ff7a1a'], ['#ffd84a', '#ffb627'], ['#5de08e', '#22b573'],
    ['#3ee0c8', '#14a9b8'], ['#5aa9ff', '#2f6bff'], ['#9b7bff', '#6a3dff'], ['#e07bff', '#b03dff'],
    ['#ff8a5c', '#e8503a'], ['#a3e35a', '#5cb82a'], ['#7ae0ff', '#3aa0ff'], ['#ff9ed8', '#ff5cb8'],
    ['#c7f464', '#8bc34a'], ['#ffd6a5', '#ff9f68'], ['#b39ddb', '#7e57c2'],
    ['#ff5a5a', '#d62839'], ['#33d6b0', '#0f9b8e'], ['#f6bd60', '#e07a2f'], ['#9fb3c8', '#62798f'],
    ['#ffe66d', '#f7c31c'], ['#ff7eb6', '#e8438f'], ['#7f6bff', '#3f2bd6'], ['#8ef0c0', '#33c48a'],
    ['#c98b5e', '#8f5a35'], ['#e6e6ef', '#a9a9bf'], ['#ff9a8b', '#ff6a88'], ['#6dd5ed', '#2193b0'],
  ];
  const INK = '#1b1035';

  const BODIES = [
    'M50 12 C76 12 90 32 90 56 C90 80 74 92 50 92 C26 92 10 80 10 56 C10 32 24 12 50 12 Z',            // עגול
    'M22 18 H78 Q90 18 90 30 V80 Q90 92 78 92 H22 Q10 92 10 80 V30 Q10 18 22 18 Z',                     // מרובע
    'M50 12 C76 12 88 32 88 56 V90 L77 82 L66 90 L55 82 L45 90 L34 82 L23 90 L12 82 V56 C12 32 24 12 50 12 Z', // רוח רפאים
    'M20 30 L16 6 L38 18 Q50 15 62 18 L84 6 L80 30 Q90 42 90 58 C90 82 74 92 50 92 C26 92 10 82 10 58 Q10 42 20 30 Z', // חתול
    'M50 6 C62 22 90 34 90 60 C90 82 72 92 50 92 C28 92 10 82 10 60 C10 34 38 22 50 6 Z',               // טיפה
    'M50 10 L60 22 L76 18 L78 34 L92 42 L84 56 L92 70 L76 76 L72 92 L50 86 L28 92 L24 76 L8 70 L16 56 L8 42 L22 34 L24 18 L40 22 Z', // קוצני
  ];

  const EYES = [
    // עיניים עגולות עם אישונים
    `<circle cx="37" cy="48" r="9" fill="#fff"/><circle cx="63" cy="48" r="9" fill="#fff"/><circle cx="39" cy="50" r="4.5" fill="${INK}"/><circle cx="65" cy="50" r="4.5" fill="${INK}"/><circle cx="41" cy="47" r="1.6" fill="#fff"/><circle cx="67" cy="47" r="1.6" fill="#fff"/>`,
    // שמחות (קשתות)
    `<path d="M29 50 Q37 40 45 50" stroke="${INK}" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M55 50 Q63 40 71 50" stroke="${INK}" stroke-width="4" fill="none" stroke-linecap="round"/>`,
    // עין אחת גדולה
    `<circle cx="50" cy="47" r="15" fill="#fff"/><circle cx="52" cy="49" r="7.5" fill="${INK}"/><circle cx="55" cy="45" r="2.6" fill="#fff"/>`,
    // משקפי שמש
    `<path d="M25 42 H75 V48 Q75 58 64 58 Q54 58 53 48 H47 Q46 58 36 58 Q25 58 25 48 Z" fill="${INK}"/><path d="M30 45 L36 45" stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity=".7"/><path d="M58 45 L64 45" stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity=".7"/>`,
    // ישנוניות
    `<path d="M29 49 H45" stroke="${INK}" stroke-width="4" stroke-linecap="round"/><path d="M55 49 H71" stroke="${INK}" stroke-width="4" stroke-linecap="round"/><path d="M31 52 Q37 56 43 52" stroke="${INK}" stroke-width="2" fill="none"/><path d="M57 52 Q63 56 69 52" stroke="${INK}" stroke-width="2" fill="none"/>`,
    // כוכבים
    `<path d="M37 39 L39.5 45.5 L46 46 L41 50 L42.5 57 L37 53 L31.5 57 L33 50 L28 46 L34.5 45.5 Z" fill="#fff" stroke="${INK}" stroke-width="2"/><path d="M63 39 L65.5 45.5 L72 46 L67 50 L68.5 57 L63 53 L57.5 57 L59 50 L54 46 L60.5 45.5 Z" fill="#fff" stroke="${INK}" stroke-width="2"/>`,
    // קריצה
    `<circle cx="37" cy="48" r="9" fill="#fff"/><circle cx="38" cy="50" r="4.5" fill="${INK}"/><path d="M55 49 Q63 43 71 49" stroke="${INK}" stroke-width="4" fill="none" stroke-linecap="round"/>`,
    // לבבות
    `<path d="M37 56 L28 47 Q24 41 30 38 Q35 36 37 41 Q39 36 44 38 Q50 41 46 47 Z" fill="#ff3d6e" stroke="${INK}" stroke-width="2"/><path d="M63 56 L54 47 Q50 41 56 38 Q61 36 63 41 Q65 36 70 38 Q76 41 72 47 Z" fill="#ff3d6e" stroke="${INK}" stroke-width="2"/>`,
    // כועס
    `<circle cx="37" cy="50" r="8" fill="#fff"/><circle cx="63" cy="50" r="8" fill="#fff"/><circle cx="38" cy="52" r="4" fill="${INK}"/><circle cx="62" cy="52" r="4" fill="${INK}"/><path d="M27 38 L45 44 M73 38 L55 44" stroke="${INK}" stroke-width="4.5" stroke-linecap="round"/>`,
    // נקודות קטנות
    `<circle cx="38" cy="49" r="4" fill="${INK}"/><circle cx="62" cy="49" r="4" fill="${INK}"/>`,
    // נוקאאוט
    `<path d="M31 43 L43 55 M43 43 L31 55 M57 43 L69 55 M69 43 L57 55" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>`,
    // עיני אנימה
    `<ellipse cx="37" cy="48" rx="9" ry="12" fill="${INK}"/><ellipse cx="63" cy="48" rx="9" ry="12" fill="${INK}"/><circle cx="40" cy="43" r="4" fill="#fff"/><circle cx="66" cy="43" r="4" fill="#fff"/><circle cx="34" cy="53" r="2" fill="#fff"/><circle cx="60" cy="53" r="2" fill="#fff"/>`,
    // משקפיים עגולים
    `<circle cx="37" cy="48" r="10" fill="#fff" stroke="${INK}" stroke-width="3.5"/><circle cx="63" cy="48" r="10" fill="#fff" stroke="${INK}" stroke-width="3.5"/><path d="M47 48 H53" stroke="${INK}" stroke-width="3.5"/><circle cx="38" cy="49" r="4" fill="${INK}"/><circle cx="64" cy="49" r="4" fill="${INK}"/>`,
  ];

  const MOUTHS = [
    `<path d="M40 66 Q50 75 60 66" stroke="${INK}" stroke-width="4" fill="none" stroke-linecap="round"/>`,                         // חיוך
    `<path d="M38 64 Q50 82 62 64 Z" fill="${INK}"/><path d="M44 71 Q50 76 56 71 Q50 69 44 71 Z" fill="#ff5c8a"/>`,                // צוחק
    `<path d="M40 65 Q50 73 60 65" stroke="${INK}" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M50 69 V76 Q50 80 54 80 Q58 80 58 75 V68" fill="#ff5c8a" stroke="${INK}" stroke-width="2"/>`, // לשון
    `<rect x="38" y="63" width="24" height="11" rx="5.5" fill="#fff" stroke="${INK}" stroke-width="3"/><path d="M44 63 V74 M50 63 V74 M56 63 V74" stroke="${INK}" stroke-width="1.6"/>`, // שיניים
    `<ellipse cx="50" cy="69" rx="5.5" ry="6.5" fill="${INK}"/>`,                                                                    // וואו
    `<path d="M41 68 Q51 70 60 63" stroke="${INK}" stroke-width="4" fill="none" stroke-linecap="round"/>`,                         // חיוך צד
    `<path d="M41 66 Q50 74 59 66" stroke="${INK}" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M44 68 L46 74 L48 69 M52 69 L54 74 L56 68" fill="#fff" stroke="${INK}" stroke-width="1.5"/>`, // ערפד
    `<path d="M34 64 Q42 58 50 63 Q58 58 66 64 Q58 67 50 65 Q42 67 34 64 Z" fill="${INK}"/><path d="M44 71 Q50 75 56 71" stroke="${INK}" stroke-width="3" fill="none" stroke-linecap="round"/>`, // שפם
    `<path d="M50 72 Q43 66 44 63 Q46 60 50 64 Q54 60 56 63 Q57 66 50 72 Z" fill="#ff3d6e" stroke="${INK}" stroke-width="2"/>`, // נשיקה
    `<path d="M38 68 L43 64 L48 68 L53 64 L58 68 L62 65" stroke="${INK}" stroke-width="3.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`, // לחוץ
  ];

  const TOPS = [
    '',
    // כובע מסיבה
    `<path d="M50 -6 L64 20 Q50 26 36 20 Z" fill="#ffd84a" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/><circle cx="50" cy="-7" r="4.5" fill="#ff5c8a"/><path d="M43 12 L57 8 M40 18 L60 14" stroke="#ff5c8a" stroke-width="2.5"/>`,
    // קרניים
    `<path d="M28 22 Q18 4 26 -2 Q30 10 38 17 Z" fill="#fff4d6" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/><path d="M72 22 Q82 4 74 -2 Q70 10 62 17 Z" fill="#fff4d6" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>`,
    // אנטנה
    `<path d="M50 14 Q46 4 52 -2" stroke="${INK}" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="53" cy="-4" r="5.5" fill="#ffd84a" stroke="${INK}" stroke-width="2.5"/>`,
    // כובע מצחייה
    `<path d="M24 24 Q26 4 50 4 Q74 4 76 24 Z" fill="#2f6bff" stroke="${INK}" stroke-width="2.5"/><path d="M60 22 Q82 18 90 24 Q80 29 60 26 Z" fill="#2f6bff" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/><circle cx="50" cy="5" r="3" fill="#fff"/>`,
    // פפיון על הראש
    `<path d="M50 14 L34 4 Q30 14 34 24 Z M50 14 L66 4 Q70 14 66 24 Z" fill="#ff5c8a" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/><circle cx="50" cy="14" r="5" fill="#ff8fb0" stroke="${INK}" stroke-width="2.5"/>`,
    // אוזניות
    `<path d="M16 50 Q16 6 50 6 Q84 6 84 50" stroke="${INK}" stroke-width="5" fill="none"/><rect x="6" y="42" width="14" height="22" rx="6" fill="#ff7a1a" stroke="${INK}" stroke-width="2.5"/><rect x="80" y="42" width="14" height="22" rx="6" fill="#ff7a1a" stroke="${INK}" stroke-width="2.5"/>`,
    // נבט
    `<path d="M50 14 V2" stroke="#2a8a3a" stroke-width="3" stroke-linecap="round"/><path d="M50 4 Q38 -6 32 4 Q42 10 50 4 Z M50 4 Q62 -6 68 4 Q58 10 50 4 Z" fill="#5cd65c" stroke="${INK}" stroke-width="2"/>`,
    // הילה
    `<ellipse cx="50" cy="2" rx="22" ry="6" fill="none" stroke="#ffd84a" stroke-width="5"/>`,
    // ⭐ מיוחד (ניצחון אחד): זר דפנה
    `<g fill="#5cd65c" stroke="${INK}" stroke-width="1.8"><ellipse cx="22" cy="20" rx="7" ry="4" transform="rotate(-50 22 20)"/><ellipse cx="30" cy="11" rx="7" ry="4" transform="rotate(-25 30 11)"/><ellipse cx="40" cy="6" rx="7" ry="4" transform="rotate(-8 40 6)"/><ellipse cx="78" cy="20" rx="7" ry="4" transform="rotate(50 78 20)"/><ellipse cx="70" cy="11" rx="7" ry="4" transform="rotate(25 70 11)"/><ellipse cx="60" cy="6" rx="7" ry="4" transform="rotate(8 60 6)"/></g><circle cx="50" cy="5" r="4" fill="#ffd84a" stroke="${INK}" stroke-width="1.8"/>`,
    // ⭐ מיוחד (3 ניצחונות): כוכב זהב
    `<path d="M50 -12 L56 2 L71 3 L59 12 L63 27 L50 19 L37 27 L41 12 L29 3 L44 2 Z" fill="#ffd84a" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/><path d="M45 6 L48 3" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/>`,
    // ⭐ מיוחד (5 ניצחונות): גביע
    `<path d="M36 -8 H64 V4 Q64 18 50 20 Q36 18 36 4 Z" fill="#ffd84a" stroke="${INK}" stroke-width="2.5"/><path d="M36 -4 Q26 -4 28 4 Q30 10 37 10 M64 -4 Q74 -4 72 4 Q70 10 63 10" fill="none" stroke="${INK}" stroke-width="2.5"/><rect x="44" y="20" width="12" height="5" fill="#ffb627" stroke="${INK}" stroke-width="2"/><path d="M44 -3 L46 8" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/>`,
    // 12 נזר
    `<path d="M32 20 L34 4 L42 13 L50 0 L58 13 L66 4 L68 20 Z" fill="#ff9ed8" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/><circle cx="50" cy="12" r="3.5" fill="#7ae0ff" stroke="${INK}" stroke-width="1.5"/>`,
    // 13 כובע שף
    `<path d="M34 22 V12 Q24 10 26 0 Q28 -8 38 -6 Q42 -14 50 -12 Q58 -14 62 -6 Q72 -8 74 0 Q76 10 66 12 V22 Z" fill="#fff" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/><path d="M34 17 H66" stroke="${INK}" stroke-width="2"/>`,
    // 14 פרח
    `<g transform="translate(66 8)"><circle cx="0" cy="-7" r="6" fill="#ffd84a" stroke="${INK}" stroke-width="2"/><circle cx="7" cy="0" r="6" fill="#ffd84a" stroke="${INK}" stroke-width="2"/><circle cx="0" cy="7" r="6" fill="#ffd84a" stroke="${INK}" stroke-width="2"/><circle cx="-7" cy="0" r="6" fill="#ffd84a" stroke="${INK}" stroke-width="2"/><circle cx="0" cy="0" r="4.5" fill="#ff7a1a" stroke="${INK}" stroke-width="2"/></g>`,
    // 15 כובע גרב
    `<path d="M22 26 Q22 2 50 2 Q78 2 78 26 Z" fill="#ff5a5a" stroke="${INK}" stroke-width="2.5"/><rect x="20" y="20" width="60" height="9" rx="4.5" fill="#fff" stroke="${INK}" stroke-width="2.5"/><circle cx="50" cy="-1" r="6" fill="#fff" stroke="${INK}" stroke-width="2.5"/>`,
    // 16 אוזני ארנב
    `<path d="M36 20 Q26 -10 34 -14 Q42 -12 42 18 Z M64 20 Q74 -10 66 -14 Q58 -12 58 18 Z" fill="#fff" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/><path d="M35 14 Q31 -4 35 -8 Q38 -4 39 14 Z M65 14 Q69 -4 65 -8 Q62 -4 61 14 Z" fill="#ff9ed8"/>`,
    // 17 כובע פרופלור
    `<path d="M26 22 Q28 4 50 4 Q72 4 74 22 Z" fill="#3ee0c8" stroke="${INK}" stroke-width="2.5"/><path d="M38 6 Q50 18 62 6" stroke="#ffd84a" stroke-width="4" fill="none"/><path d="M50 4 V-4" stroke="${INK}" stroke-width="2.5"/><path d="M34 -6 Q50 -2 66 -6 Q50 -10 34 -6 Z" fill="#ff5c8a" stroke="${INK}" stroke-width="2"/>`,
    // 18 כובע בוקרים
    `<path d="M8 20 Q50 30 92 20 Q86 28 50 30 Q14 28 8 20 Z" fill="#a0612f" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/><path d="M30 22 Q30 0 40 2 Q50 6 60 2 Q70 0 70 22 Z" fill="#c98b5e" stroke="${INK}" stroke-width="2.5"/><path d="M31 16 Q50 20 69 16" stroke="${INK}" stroke-width="3"/>`,
    // 19 משקפי שמש על הראש
    `<path d="M24 12 H76 V15 Q76 23 66 23 Q56 23 55 15 H45 Q44 23 34 23 Q24 23 24 15 Z" fill="${INK}"/><path d="M30 15 L35 15 M60 15 L65 15" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".7"/>`,
    // 20 קוקו
    `<path d="M50 14 Q40 -2 50 -10 Q60 -2 50 14 Z" fill="#8f5a35" stroke="${INK}" stroke-width="2.5"/><rect x="44" y="6" width="12" height="6" rx="3" fill="#ff5c8a" stroke="${INK}" stroke-width="2"/>`,
  ];

  let uid = 0;
  window.avatarSvg = (a, size = 40) => {
    if (!a) a = { c: 0, e: 0, m: 0, t: 0, b: 0 };
    const [c1, c2] = COLORS[a.c % COLORS.length];
    const id = 'av' + (++uid);
    return `<svg xmlns="http://www.w3.org/2000/svg" class="av" width="${size}" height="${size}" viewBox="0 -12 100 106" aria-hidden="true">
      <defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs>
      <path d="${BODIES[a.b % BODIES.length]}" fill="url(#${id})" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/>
      <ellipse cx="38" cy="26" rx="12" ry="6" fill="#fff" opacity=".25"/>
      <circle cx="26" cy="63" r="5.5" fill="#ff5c8a" opacity=".35"/><circle cx="74" cy="63" r="5.5" fill="#ff5c8a" opacity=".35"/>
      ${EYES[a.e % EYES.length]}${MOUTHS[a.m % MOUTHS.length]}${TOPS[a.t % TOPS.length]}
    </svg>`;
  };
  window.avatarColor = a => COLORS[(a?.c || 0) % COLORS.length][0];
  window.AVATAR_COUNTS = { colors: COLORS.length, bodies: BODIES.length, eyes: EYES.length, mouths: MOUTHS.length, tops: TOPS.length };
})();
