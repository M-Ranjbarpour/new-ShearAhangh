import express, { Request, Response } from 'express';
import path from 'path';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';
import { FOLDER_METERS, getMeterByCode } from './src/data/meters.ts';
import { matchVersesToMeters, matchSyllableStringToMeters } from './src/services/persianProsody.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// وضعیت سلامت و در دسترس بودن کلید جمینای
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    status: 'ok',
    hasGeminiKey: Boolean(process.env.GEMINI_API_KEY),
    supportedMeterCount: Object.keys(FOLDER_METERS).length,
  });
});

// مسیر تحلیل پیشرفته صوت و متن شعر فارسی و تطبیق دقیق با جدول ۱۵۲ وزن عروضی
app.post('/api/analyze-prosody', async (req: Request, res: Response) => {
  try {
    const { audioBase64, mimeType, verseTextOverride } = req.body;

    if (!process.env.GEMINI_API_KEY) {
      return res.status(503).json({
        available: false,
        error: 'کلید GEMINI_API_KEY در تنظیمات سرور (Settings > Secrets) تعریف نشده است.',
      });
    }

    if (!audioBase64 && !verseTextOverride) {
      return res.status(400).json({
        available: false,
        error: 'فایل صوتی یا متن شعر برای تحلیل ارسال نشده است.',
      });
    }

    const ai = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    // ارسال کامل تمام ۱۵۲ کد پوشه و اوزان متناظر به مدل
    const allCodesTable = Object.entries(FOLDER_METERS)
      .sort(([a], [b]) => Number(a) - Number(b))
      .map(([code, meter]) => `${code}: ${meter}`)
      .join('\n');

    const systemInstruction = `شما یک استاد برجسته ادبیات فارسی، واج‌شناسی و عروض سنتی و نیمایی هستید.
وظیفه شما شنیدن دقیق فایل صوتی شعر فارسی (یا بررسی متن ارسالی)، پیاده‌سازی دقیق مصراع‌ها، تقطیع هجایی واقعی و انتخاب دقیق‌ترین کد پوشه از جدول ۱۵۲ وزن زیر است.

روش کار علمی شما (گام‌به‌گام):
۱. اگر صوت ارسال شده، کلمات فارسی خوانده شده را با دقت بسیار بالا بشنوید و به صورت مصراع‌به‌مصراع بنویسید (توجه به حروف اضافه، واو عطف، کسره اضافه، و اختیارات خوانش شاعری).
۲. اگر شعر از شاعران کلاسیک (حافظ، سعدی، مولانا، فردوسی، خیام، نظامی، باباطاهر، پروین، شهریار و...) است، متن دقیق و معیار آن بیت را نیز در نظر بگیرید.
۳. تقطیع هجایی (Syllabic Scansion) مصراع اول را انجام دهید: هجای کوتاه = U و هجای بلند = — (هجای کشیده = — U). به خاطر داشته باشید هجای پایانی مصراع در عروض فارسی همیشه بلند (—) محسوب می‌شود.
۴. الگوی هجایی به دست آمده را به ارکان عروضی (فاعلاتن، مفاعیلن، مستفعلن، فعولن، مفتعلن، فعلن، فعلاتن، مفعول، مفاعلن و...) تبدیل کنید.
۵. دقیق‌ترین کد پوشه را از جدول زیر پیدا کنید و ۲ کد نزدیک جایگزین را نیز در topCandidateCodes بیاورید.

جدول کامل کدهای پوشه و اوزان متناظر:
${allCodesTable}`;

    const parts: any[] = [];
    if (audioBase64) {
      parts.push({
        inlineData: {
          mimeType: mimeType || 'audio/webm',
          data: audioBase64,
        },
      });
      parts.push({
        text: verseTextOverride
          ? `لطفاً هم صوت و هم متن اصلاح‌شده زیر را بررسی و تقطیع دقیق عروضی انجام دهید:\n${verseTextOverride}`
          : 'این فایل صوتی خوانش یک شعر فارسی است. لطفاً آن را دقیقاً بشنوید، ابیات را بنویسید، تقطیع هجایی انجام دهید و دقیق‌ترین کد وزن را از جدول انتخاب کنید.',
      });
    } else {
      parts.push({
        text: `لطفاً متن شعر فارسی زیر را با دقت بالا تقطیع عروضی کرده و دقیق‌ترین کد وزن را از جدول انتخاب کنید:\n${verseTextOverride}`,
      });
    }

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: { parts },
      config: {
        systemInstruction,
        thinkingConfig: {
          thinkingLevel: ThinkingLevel.MEDIUM,
        },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            isSpeechDetected: {
              type: Type.BOOLEAN,
              description: 'آیا کلام یا شعر فارسی قابل تشخیص در صوت وجود داشت؟',
            },
            transcribedVerses: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'مصراع‌ها یا ابیات فارسی شنیده‌شده به ترتیب',
            },
            poet: {
              type: Type.STRING,
              description: 'نام شاعر در صورت شناسایی، در غیر این صورت دکلمه کاربر',
            },
            poemTitle: {
              type: Type.STRING,
              description: 'مطلع یا عنوان شعر',
            },
            scansionSyllables: {
              type: Type.STRING,
              description: 'الگوی تقطیع هجایی با نماد — برای بلند و U برای کوتاه و / بین ارکان',
            },
            matchedFolderCode: {
              type: Type.INTEGER,
              description: 'کد عددی دقیق پوشه از جدول ارسالی',
            },
            meterPattern: {
              type: Type.STRING,
              description: 'افاعیل عروضی دقیق مطابق جدول',
            },
            bahr: {
              type: Type.STRING,
              description: 'نام بحر عروضی فارسی',
            },
            confidence: {
              type: Type.NUMBER,
              description: 'درصد اطمینان بین 0 تا 1',
            },
            notes: {
              type: Type.STRING,
              description: 'توضیح کوتاه درباره تقطیع و اختیارات شاعری',
            },
            topCandidateCodes: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  folderCode: { type: Type.INTEGER },
                  meterPattern: { type: Type.STRING },
                  probability: { type: Type.NUMBER },
                },
              },
              description: '۳ کد پوشه محتمل برتر به ترتیب اولویت',
            },
          },
          required: [
            'isSpeechDetected',
            'transcribedVerses',
            'scansionSyllables',
            'matchedFolderCode',
            'meterPattern',
            'bahr',
            'confidence',
          ],
        },
      },
    });

    const rawText = (response.text || '{}').trim();
    const parsed: any = JSON.parse(rawText);

    // راستی‌آزمایی قطعی و ریاضی تقطیع عروضی روی ابیات پیاده‌سازی‌شده و الگوی هجایی
    const deterministicMatches = Array.isArray(parsed.transcribedVerses) && parsed.transcribedVerses.length > 0
      ? matchVersesToMeters(parsed.transcribedVerses)
      : [];
    const syllableMatches = parsed.scansionSyllables
      ? matchSyllableStringToMeters(parsed.scansionSyllables)
      : [];

    // تلفیق هوشمند کد پیشنهادی مدل صوتی با تطبیق‌گر قطعی عروض
    const fusedScores = new Map<number, number>();

    if (parsed.matchedFolderCode && FOLDER_METERS[parsed.matchedFolderCode]) {
      fusedScores.set(parsed.matchedFolderCode, (parsed.confidence || 0.85) * 1.4);
    }

    if (Array.isArray(parsed.topCandidateCodes)) {
      parsed.topCandidateCodes.forEach((c: any) => {
        if (c?.folderCode && FOLDER_METERS[c.folderCode]) {
          fusedScores.set(c.folderCode, (fusedScores.get(c.folderCode) || 0) + (c.probability || 0.3) * 0.8);
        }
      });
    }

    deterministicMatches.slice(0, 8).forEach((m, idx) => {
      const bonus = idx === 0 ? m.score * 1.25 : m.score * 0.7;
      fusedScores.set(m.code, (fusedScores.get(m.code) || 0) + bonus);
    });

    syllableMatches.slice(0, 8).forEach((m, idx) => {
      const bonus = idx === 0 ? m.score * 1.15 : m.score * 0.6;
      fusedScores.set(m.code, (fusedScores.get(m.code) || 0) + bonus);
    });

    const ranked = Array.from(fusedScores.entries())
      .map(([code, score]) => ({ code, score }))
      .sort((a, b) => b.score - a.score);

    const bestCode = ranked[0]?.code || parsed.matchedFolderCode;
    const verifiedMeter = getMeterByCode(bestCode);

    // بهینه‌سازی خروجی نهایی با کد تاییدشده از جدول ۱۵۲ وزن
    const finalAnalysis = {
      ...parsed,
      matchedFolderCode: bestCode,
      meterPattern: verifiedMeter.pattern || parsed.meterPattern,
      bahr: verifiedMeter.bahr || parsed.bahr,
      scansionSyllables: parsed.scansionSyllables || verifiedMeter.syllables,
      confidence: Math.min(
        0.98,
        Math.max(
          parsed.confidence || 0.85,
          deterministicMatches[0]?.code === bestCode ? 0.93 : 0.88
        )
      ),
      topCandidateCodes: ranked.slice(0, 5).map((r, i) => ({
        folderCode: r.code,
        meterPattern: getMeterByCode(r.code).pattern,
        probability: Math.max(0.05, Math.min(0.96, r.score / (ranked[0]?.score || 1) * (i === 0 ? 0.92 : 0.45))),
      })),
    };

    return res.json({
      available: true,
      analysis: finalAnalysis,
    });
  } catch (error: any) {
    console.error('Error analyzing prosody:', error);
    const status = error?.status || 500;
    return res.status(status >= 400 && status < 600 ? status : 500).json({
      available: false,
      error: error?.message || 'خطا در ارتباط با سرویس تحلیل صوت و عروض',
    });
  }
});

// در حالت توسعه: اتصال Vite Dev Server به عنوان Middleware
async function startServer() {
  const isProduction = process.env.NODE_ENV === 'production';

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`> Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
});
