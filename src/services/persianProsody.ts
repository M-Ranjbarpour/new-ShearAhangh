import { FOLDER_METERS, FAMOUS_EXAMPLES, getMeterByCode, MeterInfo } from '../data/meters';

/**
 * موتور قطعی تقطیع عروضی و تطبیق اوزان شعر فارسی
 * تبدیل ارکان عروضی جدول ۱۵۲ کد پوشه به الگوی دقیق هجاها (U کوتاه، — بلند)
 * و تقطیع هجایی ابیات فارسی جهت سنجش شباهت و دستیابی به دقت بالا
 */

// نگاشت دقیق هر رکن عروضی به رشته هجاها ('-' = بلند، 'U' = کوتاه)
const RUKN_SYLLABLES: Record<string, string> = {
  'فاعلاتن': '-U--',
  'فاعلات': '-U-U',
  'فاعلن': '-U-',
  'فاع': '-',
  'فعلاتن': 'UU--',
  'فعلات': 'UU-U',
  'فعلن': '--', // در رمل/خفیف/مجتث/رجز معمولاً '--' (فع‌لن) است؛ حالت 'UU-' نیز در تطبیق پشتیبانی می‌شود
  'فع‌لن': '--',
  'فع لن': '--',
  'فع': '-',
  'فعل': 'U-', // فعول محذوف / فَعَل؛ در برخی اوزان '-' نیز پذیرفته می‌شود
  'مفاعیلن': 'U---',
  'مفاعیل': 'U--U',
  'مفاعلن': 'U-U-',
  'مفاعلتن': 'U-UU-',
  'فعولن': 'U--',
  'فعول': 'U-U',
  'مستفعلن': '--U-',
  'مستفعل': '--U',
  'مستفعلتن': '--UU-',
  'مفتعلن': '-UU-',
  'مفعولن': '---',
  'مفعول': '--U',
  'متفاعلن': 'UU-U-',
  'متفاعلتن': 'UU-UU-',
  'متفاعلاتن': 'UU-U--',
  'فاعلُ': '-U',
};

export interface CanonicalMeter {
  code: number;
  rawName: string;
  pattern: string;
  syllableVariants: string[]; // چند الگوی هجایی مجاز (مثلاً تفاوت فَعِلُن / فَعْلُن)
  syllableDisplay: string;
}

/**
 * تبدیل یک الگوی متنی عروضی (مانند "فاعلاتن فاعلاتن فاعلن") به الگوهای هجایی دقیق
 */
export function patternToSyllableVariants(pattern: string, rawName = ''): { variants: string[]; display: string } {
  // حذف پرانتز و توضیحات بحر
  const cleanPattern = pattern.replace(/\(.*?\)/g, '').trim();
  // اگر دو وجه با "/" جدا شده باشند (مثل کد ۴۱۹)
  const subPatterns = cleanPattern.split('/').map(s => s.trim()).filter(Boolean);

  const allVariants: string[] = [];
  let primaryDisplay = '';

  for (const sub of subPatterns) {
    // نرمال‌سازی "فع لن" به "فعلن"
    const normalizedSub = sub.replace(/فع\s+لن/g, 'فعلن').replace(/فع‌لن/g, 'فعلن');
    const tokens = normalizedSub.split(/\s+/).filter(Boolean);

    let variantsForSub: string[] = [''];
    const displayParts: string[] = [];

    const isMotadarekOrBasit = rawName.includes('متدارک') || rawName.includes('بسیط') || tokens.every(t => t === 'فعلن');

    tokens.forEach((tok, idx) => {
      const cleanTok = tok.replace(/[\u064B-\u065F]/g, '');
      let options: string[] = [];

      if (cleanTok === 'فعلن') {
        if (tok.includes('‌') || rawName.includes('مخمور') || (!isMotadarekOrBasit && idx === tokens.length - 1)) {
          options = ['--', 'UU-'];
        } else if (isMotadarekOrBasit) {
          options = ['UU-', '--'];
        } else {
          options = ['--', 'UU-'];
        }
      } else if (cleanTok === 'فعل') {
        // در پایان هزج اخرب/رباعی یا متقارب مقصور/محذوف
        options = ['U-', '-'];
      } else if (RUKN_SYLLABLES[tok]) {
        options = [RUKN_SYLLABLES[tok]];
      } else if (RUKN_SYLLABLES[cleanTok]) {
        options = [RUKN_SYLLABLES[cleanTok]];
      } else {
        options = ['--'];
      }

      const primary = options[0].split('').map(c => (c === '-' ? '—' : 'U')).join(' ');
      displayParts.push(primary);

      const nextVariants: string[] = [];
      for (const prefix of variantsForSub) {
        for (const opt of options) {
          nextVariants.push(prefix + opt);
        }
      }
      variantsForSub = nextVariants.slice(0, 8);
    });

    if (!primaryDisplay) {
      primaryDisplay = displayParts.join(' / ');
    }
    allVariants.push(...variantsForSub);
  }

  return {
    variants: Array.from(new Set(allVariants)),
    display: primaryDisplay,
  };
}

// ساخت ایندکس کامل همه ۱۵۲ وزن جدول
export const CANONICAL_METERS: CanonicalMeter[] = Object.entries(FOLDER_METERS).map(([codeStr, rawName]) => {
  const code = Number(codeStr);
  const pattern = rawName.replace(/\(.*?\)/g, '').trim();
  const { variants, display } = patternToSyllableVariants(pattern, rawName);
  // کد ۳۳۲ (متقارب مثمن محذوف / وزن شاهنامه): پشتیبانی از وزن دقیق شاهنامه (فعولن فعولن فعولن فعل)
  if (code === 332 && !variants.includes('U--U--U--U-')) {
    variants.unshift('U--U--U--U-');
  }
  return {
    code,
    rawName,
    pattern,
    syllableVariants: variants,
    syllableDisplay: FAMOUS_EXAMPLES[code]?.syllables || display,
  };
});

// فرهنگ واژگان پرکاربرد شعر فارسی با تقطیع دقیق هجایی ('-' بلند، 'U' کوتاه، '=' کشیده "-U")
const PERSIAN_LEXICON: Record<string, string> = {
  // حروف ربط و اضافه و ضمایر
  'و': 'U',
  'به': 'U',
  'ز': 'U',
  'که': 'U',
  'چه': 'U',
  'نه': 'U',
  'تا': '-',
  'با': '-',
  'بی': '-',
  'یا': '-',
  'از': '-',
  'در': '-',
  'بر': '-',
  'اندر': '--',
  'چو': 'U',
  'چون': '-',
  'گر': '-',
  'اگر': 'U-',
  'مگر': 'U-',
  'ولی': 'U-',
  'اما': '--',
  'هم': '-',
  'همه': 'UU',
  'من': '-',
  'تو': 'U',
  'او': '-',
  'ما': '-',
  'شما': 'U-',
  'ایشان': '--',
  'این': '-',
  'آن': '-',
  'اینک': '--',
  'آنجا': '--',
  'اینجا': '--',
  'را': '-',
  'است': '-',
  'هست': '-',
  'نیست': '-U',
  'بود': '-U',
  'شد': '-',
  'شود': 'U-',
  'شده': 'UU',
  'کرد': '-U',
  'کند': 'U-',
  'می': '-',
  'همی': 'U-',
  'نی': '-',
  'ای': '-',
  'الا': 'U-',
  'ایا': 'U-',

  // واژگان پرتکرار ادبی
  'دل': '-',
  'جان': '-U',
  'سر': '-',
  'دست': '-U',
  'پای': '-U',
  'پا': '-',
  'چشم': '-U',
  'لب': '-',
  'رخ': '-',
  'زلف': '-U',
  'مو': '-',
  'موی': '-U',
  'رو': '-',
  'روی': '-U',
  'کو': '-',
  'کوی': '-U',
  'سوی': '-U',
  'بوی': '-U',
  'خوی': '-U',
  'جوی': '-U',
  'گل': '-',
  'مل': '-',
  'بلبل': '--',
  'چمن': 'U-',
  'سرو': '-U',
  'لاله': '-U',
  'نرگس': '--',
  'سنبل': '--',
  'شب': '-',
  'روز': '-U',
  'ماه': '-U',
  'مه': '-',
  'مهر': '-U',
  'خورشید': '--U',
  'ستاره': 'U-U',
  'آسمان': '-U-U',
  'زمین': 'U-U',
  'جهان': 'U-U',
  'زمان': 'U-U',
  'خدا': 'U-',
  'خداوند': 'U--U',
  'نام': '-U',
  'خرد': 'U-',
  'عشق': '-U',
  'عاشق': '-U',
  'معشوق': '--U',
  'یار': '-U',
  'نگار': 'U-U',
  'دلبر': '--',
  'ساقی': '--',
  'ساقیا': '-U-',
  'باده': '-U',
  'شراب': 'U-U',
  'جام': '-U',
  'میخانه': '--U',
  'خرابات': 'U--U',
  'مغان': 'U-',
  'نور': '-U',
  'آتش': '--',
  'آب': '-U',
  'باد': '-U',
  'خاک': '-U',
  'ابر': '-U',
  'باران': '--',
  'دریا': '--',
  'قطره': '-U',
  'کوه': '-U',
  'دشت': '-U',
  'بهار': 'U-U',
  'خزان': 'U-',
  'صبا': 'U-',
  'نسیم': 'U-U',
  'سحر': 'U-',
  'فراق': 'U-U',
  'وصال': 'U-U',
  'هجران': '--',
  'هجر': '-U',
  'درد': '-U',
  'درمان': '--',
  'غم': '-',
  'شادی': '--',
  'خنده': '-U',
  'گریه': '-U',
  'زنده': '-U',
  'مرده': '-U',
  'پاینده': '--U',
  'دولت': '--',
  'آمد': '--',
  'رفت': '-U',
  'گفت': '-U',
  'شنو': 'U-',
  'بشنو': '--',
  'حکایت': 'U-U',
  'شکایت': 'U-U',
  'جدایی': 'U--',
  'فریاد': '--U',
  'دیده': '-U',
  'بیند': '--',
  'بینم': '--',
  'یاد': '-U',
  'بنیاد': '--U',
  'قصر': '-U',
  'امل': 'U-',
  'سخت': '-U',
  'سست': '-U',
  'برتر': '--',
  'اندیشه': '--U',
  'کوزه': '-U',
  'زاری': '--',
  'بند': '-U',
  'خود': '-',
  'تن': '-',
  'خون': '-U',
  'جگر': 'U-',
  'سینه': '-U',
  'نفس': 'U-',
  'سخن': 'U-',
  'امید': 'U-U',
  'امیدواری': 'U--U-',
  'صلاح': 'U-U',
  'کار': '-U',
  'کجا': 'U-',
  'خراب': 'U-U',
  'تفاوت': 'U-U',
  'ره': '-',
  'راه': '-U',
  'کز': '-',
  'کجاست': 'U-U',
  'ببین': 'U-',
  'ساربان': '-U-',
  'آهسته': '--U',
  'ران': '-U',
  'کارام': '--',
  'جانم': '--',
  'میرود': '-U-',
  'می‌رود': '-U-',
  'وان': '-U',
  'داشتم': '-U-',
  'دلستانم': '-U--',
  'فروغ': 'U-U',
  'حسن': '-U',
  'رخشان': '--',
  'خوبی': '--',
  'چاه': '-U',
  'زنخدان': 'U--',
  'برخیز': '--U',
  'درده': '--',
  'ایام': '--',
  'بدم': 'U-',
  'شدم': 'U-',
  'بگشای': 'U-U',
  'بنمای': 'U-U',
  'نظامی': 'U--',
  'توفیق': '--U',
  'تحقیق': '--U',
  'یکی': 'U-',
  'چکید': 'U-U',
  'بدید': 'U-U',
  'پهنای': '--',
  'خجل': 'U-',
  'صاحبدلان': '-U--',
  'دردا': '--',
  'راز': '-U',
  'پنهان': '--',
  'خواهد': '--',
  'آشکارا': '-U--',
  'زستم': '--',
  'دستم': '--',
  'ایها': '-U-',
  'الساقی': '--',
  'ادر': 'U-',
  'کاسا': '--',
  'ناولها': '-U--',
  'اسان': '--',
  'آسان': '--',
  'اول': '--',
  'افتاد': '--U',
  'مشکلها': '--U-',
  'مشکل‌ها': '--U-',
};

/**
 * نرمال‌سازی متن فارسی جهت تقطیع عروضی
 */
export function normalizePersianText(text: string): string {
  return text
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/ۀ/g, 'ه')
    .replace(/ة/g, 'ه')
    .replace(/أ|إ/g, 'ا')
    .replace(/[\u200c]/g, '‌')
    .replace(/[،؛:.!؟«»"'()\[\]\-—–/\\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * تخمین هجاهای یک واژه ناشناخته فارسی بر اساس قواعد واج‌شناسی و خط فارسی
 */
function estimateWordSyllables(rawWord: string): string {
  const word = rawWord.replace(/[\u064B-\u065F\u0670]/g, '').replace(/‌/g, '');
  if (!word) return '';

  // اگر واژه در لغت‌نامه باشد
  if (PERSIAN_LEXICON[rawWord]) return PERSIAN_LEXICON[rawWord];
  if (PERSIAN_LEXICON[word]) return PERSIAN_LEXICON[word];

  // پیشوند می / نمی
  if (rawWord.startsWith('می‌') && rawWord.length > 3) {
    return '-' + estimateWordSyllables(rawWord.slice(3));
  }
  if (rawWord.startsWith('نمی‌') && rawWord.length > 4) {
    return 'U-' + estimateWordSyllables(rawWord.slice(4));
  }

  // پسوند های جمع و ضمایر متصل
  if (word.endsWith('ها') && word.length > 3) {
    return estimateWordSyllables(word.slice(0, -2)) + '-';
  }
  if (word.endsWith('ان') && word.length > 3 && !word.endsWith('جان')) {
    // مراقبت از کشش هجای قبل
    const stem = word.slice(0, -2);
    const stemSyll = estimateWordSyllables(stem);
    return stemSyll.replace(/U$/, '') + '-';
  }

  // تبدیل حروف به الگوی تقریبی صامت/مصوت بلند
  let result = '';
  const longVowels = new Set(['ا', 'آ', 'و', 'ی']);
  let i = 0;

  // اگر با "آ" شروع شود -> هجای بلند
  if (word[0] === 'آ') {
    result += '-';
    i = 1;
  } else if (word[0] === 'ا') {
    // الف آغازین معمولاً مصوت کوتاه دارد (مثل ابر، امید، از)
    if (word.length <= 2) {
      return '-';
    }
    i = 1;
    if (word[1] && !longVowels.has(word[1])) {
      // بسته به حرف بعدی
      if (word.length === 3 && !longVowels.has(word[2])) {
        return 'U-';
      }
      result += 'U';
    }
  }

  while (i < word.length) {
    const ch = word[i];
    const next = word[i + 1];
    const next2 = word[i + 2];

    if (longVowels.has(ch)) {
      if (ch === 'و' || ch === 'ی') {
        // اگر بعد از آن مصوت بلند دیگری بیاید (صامت است مثل 'یا', 'وا')
        if (next && longVowels.has(next)) {
          i++;
          continue;
        }
      }
      // کشش مصوت بلند
      if (result.length === 0 || result[result.length - 1] !== '-' || (next && !longVowels.has(next))) {
        result += '-';
      }
      i++;
      continue;
    }

    // صامت معمولی
    if (next && longVowels.has(next)) {
      // CVV -> بلند
      result += '-';
      i += 2;
      // اگر بعد از CVV صامت دیگری در انتهای کلمه باشد (هجای کشیده)
      if (i < word.length && !longVowels.has(word[i]) && (i === word.length - 1 || !longVowels.has(word[i + 1]))) {
        // در میان یا پایان واژه می‌تواند بلند یا کشیده باشد
        if (i === word.length - 1) {
          result += 'U';
          i++;
        }
      }
    } else if (next && !longVowels.has(next)) {
      // دو صامت متوالی -> CVC (هجای بلند) یا CV + CV
      if (next2 && longVowels.has(next2)) {
        // صامت فعلی احتمالاً CV کوتاه است و صامت بعدی آغازگر هجای بلند بعدی
        result += 'U';
        i += 1;
      } else {
        // CVC
        result += '-';
        i += 2;
      }
    } else {
      // صامت پایانی تنها
      if (ch === 'ه' && word.length >= 2) {
        // های غیرملفوظ پایانی (مثل خانه، دیده)
        result += 'U';
      } else if (result.length === 0) {
        result += '-';
      }
      i++;
    }
  }

  return result || '-';
}

/**
 * تقطیع یک مصراع فارسی به رشته هجاها (مثلاً "-U---U---U---U-")
 */
export function scanPersianLine(line: string): string {
  const normalized = normalizePersianText(line);
  if (!normalized) return '';

  const words = normalized.split(' ').filter(Boolean);
  let rawSyllables = words.map(w => estimateWordSyllables(w)).join('');

  // در عروض فارسی، هجای پایانی مصراع همیشه بلند محسوب می‌شود
  if (rawSyllables.length > 0 && rawSyllables[rawSyllables.length - 1] === 'U') {
    rawSyllables = rawSyllables.slice(0, -1) + '-';
  }

  return rawSyllables;
}

/**
 * فاصله هم‌ترازی عروضی بین هجاهای خوانده‌شده و الگوی استاندارد یک وزن
 * با در نظر گرفتن اختیارات شاعری فارسی (تبدیل U U به - و بالعکس = هزینه کم)
 */
export function prosodicAlignmentDistance(scanned: string, target: string): number {
  const m = scanned.length;
  const n = target.length;
  if (m === 0 || n === 0) return 999;

  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));

  for (let i = 0; i <= m; i++) dp[i][0] = i * 1.4;
  for (let j = 0; j <= n; j++) dp[0][j] = j * 1.4;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const matchCost = scanned[i - 1] === target[j - 1] ? 0 : 1.0;
      let best = Math.min(
        dp[i - 1][j] + 1.3, // حذف
        dp[i][j - 1] + 1.3, // درج
        dp[i - 1][j - 1] + matchCost
      );

      // اختیار شاعری: تبدیل دو هجای کوتاه (UU) به یک هجای بلند (-) یا برعکس
      if (i >= 2 && scanned[i - 2] === 'U' && scanned[i - 1] === 'U' && target[j - 1] === '-') {
        best = Math.min(best, dp[i - 2][j - 1] + 0.35);
      }
      if (j >= 2 && target[j - 2] === 'U' && target[j - 1] === 'U' && scanned[i - 1] === '-') {
        best = Math.min(best, dp[i - 1][j - 2] + 0.35);
      }

      dp[i][j] = best;
    }
  }

  return dp[m][n] / Math.max(m, n);
}

export interface ProsodyMatchScore {
  code: number;
  meter: MeterInfo;
  score: number; // 0 to 1
  distance: number;
}

/**
 * تطبیق یک یا چند مصراع فارسی با تمام ۱۵۲ کد پوشه موجود در جدول
 */
export function matchVersesToMeters(verses: string[]): ProsodyMatchScore[] {
  const cleanVerses = verses.map(v => v.trim()).filter(Boolean);
  if (cleanVerses.length === 0) return [];

  // هر خط را جداگانه اسکن می‌کنیم (در صورت ارسال بیت کامل با / یا فاصله زیاد، می‌شکنیم)
  const hemistichs: string[] = [];
  for (const v of cleanVerses) {
    const parts = v.split(/[\/\n]+/).map(p => p.trim()).filter(Boolean);
    hemistichs.push(...parts);
  }

  const scannedLines = hemistichs.map(h => scanPersianLine(h)).filter(s => s.length >= 4);
  if (scannedLines.length === 0) return [];

  // اوزان پربسامد و مرجع کلاسیک در صورت برابری دقیق امتیاز
  const PRIORITY_CODES = new Set([81, 295, 290, 332, 279, 42, 46, 48, 118, 122, 137, 138, 211, 212, 253, 425, 427, 428]);

  const scores: ProsodyMatchScore[] = CANONICAL_METERS.map(cm => {
    let totalBestDist = 0;

    for (const scanned of scannedLines) {
      let minDistForLine = 999;
      for (const variant of cm.syllableVariants) {
        const d = prosodicAlignmentDistance(scanned, variant);
        if (d < minDistForLine) {
          minDistForLine = d;
        }
      }
      totalBestDist += minDistForLine;
    }

    const avgDist = totalBestDist / scannedLines.length;
    // تبدیل فاصله نرمال به امتیاز شباهت [0..1]
    let similarity = Math.max(0, 1 - avgDist * 1.15);
    if (PRIORITY_CODES.has(cm.code)) {
      similarity = Math.min(1, similarity + 0.03);
    }

    return {
      code: cm.code,
      meter: getMeterByCode(cm.code),
      score: similarity,
      distance: avgDist,
    };
  });

  return scores.sort((a, b) => b.score - a.score);
}

/**
 * تبدیل الگوی هجایی (مانند "— U — — / — U — —") به کدهای نزدیک در جدول
 */
export function matchSyllableStringToMeters(syllableStr: string): ProsodyMatchScore[] {
  const normalized = syllableStr
    .replace(/[—–\-_]/g, '-')
    .replace(/[uU∪]/g, 'U')
    .replace(/[^-U]/g, '');

  if (normalized.length < 4) return [];

  const PRIORITY_CODES = new Set([81, 295, 290, 332, 279, 42, 46, 48, 118, 122, 137, 138, 211, 212, 253, 425, 427, 428]);

  return CANONICAL_METERS.map(cm => {
    let minDist = 999;
    for (const variant of cm.syllableVariants) {
      const d = prosodicAlignmentDistance(normalized, variant);
      if (d < minDist) minDist = d;
    }
    let similarity = Math.max(0, 1 - minDist * 1.15);
    if (PRIORITY_CODES.has(cm.code)) {
      similarity = Math.min(1, similarity + 0.03);
    }
    return {
      code: cm.code,
      meter: getMeterByCode(cm.code),
      score: similarity,
      distance: minDist,
    };
  }).sort((a, b) => b.score - a.score);
}
