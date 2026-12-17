// אוואטארים: יצורים קטנים וחמודים שמצוירים ב-SVG מתוך כמה מספרים שהשרת מגריל
// a = { c: צבע, e: עיניים, m: פה, t: מה שעל הראש, b: צורת גוף }
(function () {
  const COLORS = [
    ['#ff6b8b', '#ff3d6e'], ['#ffb02e', '#ff7a1a'], ['#ffd84a', '#ffb627'], ['#5de08e', '#22b573'],
    ['#3ee0c8', '#14a9b8'], ['#5aa9ff', '#2f6bff'], ['#9b7bff', '#6a3dff'], ['#e07bff', '#b03dff'],
    ['#ff8a5c', '#e8503a'], ['#a3e35a', '#5cb82a'], ['#7ae0ff', '#3aa0ff'], ['#ff9ed8', '#ff5cb8'],
    ['#c7f464', '#8bc34a'], ['#ffd6a5', '#ff9f68'], ['#b39ddb', '#7e57c2'],
  ];
  const INK = '#1b1035';

  const BODIES = [
    'M50 12 C76 12 90 32 90 56 C90 80 74 92 50 92 C26 92 10 80 10 56 C10 32 24 12 50 12 Z',            // עגול
    'M22 18 H78 Q90 18 90 30 V80 Q90 92 78 92 H22 Q10 92 10 80 V30 Q10 18 22 18 Z',                     // מרובע
    'M50 12 C76 12 88 32 88 56 V90 L77 82 L66 90 L55 82 L45 90 L34 82 L23 90 L12 82 V56 C12 32 24 12 50 12 Z', // רוח רפאים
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
  ];

  const MOUTHS = [
    `<path d="M40 66 Q50 75 60 66" stroke="${INK}" stroke-width="4" fill="none" stroke-linecap="round"/>`,                         // חיוך
    `<path d="M38 64 Q50 82 62 64 Z" fill="${INK}"/><path d="M44 71 Q50 76 56 71 Q50 69 44 71 Z" fill="#ff5c8a"/>`,                // צוחק
    `<path d="M40 65 Q50 73 60 65" stroke="${INK}" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M50 69 V76 Q50 80 54 80 Q58 80 58 75 V68" fill="#ff5c8a" stroke="${INK}" stroke-width="2"/>`, // לשון
    `<rect x="38" y="63" width="24" height="11" rx="5.5" fill="#fff" stroke="${INK}" stroke-width="3"/><path d="M44 63 V74 M50 63 V74 M56 63 V74" stroke="${INK}" stroke-width="1.6"/>`, // שיניים
    `<ellipse cx="50" cy="69" rx="5.5" ry="6.5" fill="${INK}"/>`,                                                                    // וואו
    `<path d="M41 68 Q51 70 60 63" stroke="${INK}" stroke-width="4" fill="none" stroke-linecap="round"/>`,                         // חיוך צד
    `<path d="M41 66 Q50 74 59 66" stroke="${INK}" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M44 68 L46 74 L48 69 M52 69 L54 74 L56 68" fill="#fff" stroke="${INK}" stroke-width="1.5"/>`, // ערפד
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
})();
