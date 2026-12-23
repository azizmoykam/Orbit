import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '2mb' }));

// Shared Gemini clients (server-side only)
const geminiApiKey = process.env.GEMINI_API_KEY || '';
const ai = new GoogleGenAI({
  apiKey: geminiApiKey,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const audioAi = new GoogleGenAI({
  apiKey: geminiApiKey,
  apiVersion: 'v1beta',
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

// Public metadata constants (role emails/phones only; never secret tokens)
const OWNER_EMAIL = 'azyazik787@gmail.com';
const OWNER_PHONE_DIGITS = '998331300913';
const ADMIN_EMAIL = 'socialsnetworks67@gmail.com';
const ADMIN_PHONE_DIGITS = '998337060342';
const BOT_USERNAME = (process.env.TELEGRAM_BOT_USERNAME || 'ORBituz_agent').replace(/^@/, '');

function normalizePhone(input: string): string {
  return input.replace(/\D/g, '');
}

function hashCode(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function timingSafeHexEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'hex');
  const bufB = Buffer.from(b, 'hex');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

// In-memory Telegram OTP store (TTL 5 minutes, rate limited)
interface OtpRecord {
  key: string;
  nonce: string;
  codeHash: string;
  pendingCode?: string;
  phone: string;
  telegramUsername: string;
  chatId?: number;
  delivered: boolean;
  expiresAt: number;
  attempts: number;
  lastSentAt: number;
}

const otpStore = new Map<string, OtpRecord>();
const nonceToOtpKey = new Map<string, string>();
const chatIdByUsername = new Map<string, number>();
const chatIdByPhone = new Map<string, number>();
let lastTelegramUpdateId = 0;
let telegramPollInFlight: Promise<void> | null = null;
let webhookClearedOnce = false;
let lastTelegramError: '' | 'invalid_token' | 'api_error' = '';

function cleanupExpiredOtps() {
  const now = Date.now();
  for (const [k, rec] of otpStore.entries()) {
    if (now > rec.expiresAt) {
      otpStore.delete(k);
      nonceToOtpKey.delete(rec.nonce);
    }
  }
}

async function sendTelegramMessage(token: string, chatId: number, text: string, withContactButton = false): Promise<boolean> {
  try {
    const payload: Record<string, unknown> = {
      chat_id: chatId,
      text,
    };
    if (withContactButton) {
      payload.reply_markup = {
        keyboard: [[{ text: 'Share phone number', request_contact: true }]],
        resize_keyboard: true,
        one_time_keyboard: true,
      };
    }
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function deliverOtpToChat(token: string, record: OtpRecord, chatId: number): Promise<boolean> {
  if (!record.pendingCode || record.delivered) return record.delivered;
  const text = `ORBit verification code: ${record.pendingCode}\n\nEnter this 6-digit code on the ORBit website.\nValid for 5 minutes. Do not share this code with anyone.`;
  const ok = await sendTelegramMessage(token, chatId, text);
  if (ok) {
    record.chatId = chatId;
    record.delivered = true;
    record.pendingCode = undefined;
  }
  return ok;
}

interface TelegramUpdate {
  update_id: number;
  message?: {
    text?: string;
    chat?: { id: number; username?: string };
    from?: { username?: string };
    contact?: { phone_number?: string };
  };
}

async function pollTelegramUpdates(token: string): Promise<void> {
  if (!token) return;
  if (telegramPollInFlight) return telegramPollInFlight;

  telegramPollInFlight = (async () => {
    try {
      cleanupExpiredOtps();
      const url = `https://api.telegram.org/bot${token}/getUpdates?offset=${lastTelegramUpdateId + 1}&limit=50&timeout=0`;
      const updatesRes = await fetch(url);
      if (updatesRes.status === 409 && !webhookClearedOnce) {
        webhookClearedOnce = true;
        await fetch(`https://api.telegram.org/bot${token}/deleteWebhook?drop_pending_updates=false`);
        return;
      }
      if (updatesRes.status === 401 || updatesRes.status === 404) {
        lastTelegramError = 'invalid_token';
        return;
      }
      if (!updatesRes.ok) {
        lastTelegramError = 'api_error';
        return;
      }
      lastTelegramError = '';

      const updatesJson = (await updatesRes.json()) as {
        ok?: boolean;
        result?: TelegramUpdate[];
      };
      if (!updatesJson.ok || !Array.isArray(updatesJson.result)) return;

      for (const u of updatesJson.result) {
        if (typeof u.update_id === 'number' && u.update_id > lastTelegramUpdateId) {
          lastTelegramUpdateId = u.update_id;
        }
        const msg = u.message;
        const chatId = msg?.chat?.id;
        if (!chatId) continue;

        const uname = (msg?.from?.username || msg?.chat?.username || '').replace(/^@/, '').trim().toLowerCase();
        const contactPhone = normalizePhone(msg?.contact?.phone_number || '');
        const text = (msg?.text || '').trim();

        if (uname) chatIdByUsername.set(uname, chatId);
        if (contactPhone) chatIdByPhone.set(contactPhone, chatId);

        let deliveredAny = false;

        // 1) Deep-link match: /start auth_<nonce>
        const startMatch = text.match(/^\/start\s+auth_([a-f0-9]+)$/i);
        if (startMatch) {
          const nonce = startMatch[1].toLowerCase();
          const otpKey = nonceToOtpKey.get(nonce);
          const rec = otpKey ? otpStore.get(otpKey) : undefined;
          if (rec && Date.now() <= rec.expiresAt && !rec.delivered) {
            if (rec.telegramUsername) chatIdByUsername.set(rec.telegramUsername, chatId);
            if (rec.phone) chatIdByPhone.set(rec.phone, chatId);
            deliveredAny = await deliverOtpToChat(token, rec, chatId);
          }
        }

        // 2) Match any pending undelivered OTP by username or shared phone contact
        if (!deliveredAny) {
          for (const rec of otpStore.values()) {
            if (rec.delivered || Date.now() > rec.expiresAt) continue;
            const userMatch = Boolean(uname && rec.telegramUsername && rec.telegramUsername === uname);
            const phoneMatch = Boolean(contactPhone && rec.phone && rec.phone === contactPhone);
            if (userMatch || phoneMatch) {
              deliveredAny = await deliverOtpToChat(token, rec, chatId);
              if (deliveredAny) break;
            }
          }
        }

        // 3) Friendly prompt for bare /start with no matching pending code
        if (!deliveredAny && /^\/start$/i.test(text)) {
          await sendTelegramMessage(
            token,
            chatId,
            'ORBit bot is ready. Open the ORBit website, choose Sign in -> Telegram, and tap the bot link to receive your 6-digit code here.',
            true
          );
        }
      }
    } catch (botErr) {
      console.error('Telegram API error:', botErr instanceof Error ? botErr.message : 'unknown');
    } finally {
      telegramPollInFlight = null;
    }
  })();

  return telegramPollInFlight;
}

// Currency conversion table for server-authoritative pricing
const BASE_PRICES_USD: Record<'pro' | 'ultra', number> = {
  pro: 9,
  ultra: 24,
};

const CURRENCY_RATES: Record<string, { rate: number; symbol: string; decimals: number }> = {
  USD: { rate: 1, symbol: '$', decimals: 0 },
  UZS: { rate: 12800, symbol: "so'm", decimals: 0 },
  RUB: { rate: 95, symbol: '₽', decimals: 0 },
  KZT: { rate: 495, symbol: '₸', decimals: 0 },
  EUR: { rate: 0.92, symbol: '€', decimals: 0 },
  GBP: { rate: 0.79, symbol: '£', decimals: 0 },
  TRY: { rate: 34.5, symbol: '₺', decimals: 0 },
  AED: { rate: 3.67, symbol: 'AED', decimals: 0 },
  JPY: { rate: 152, symbol: '¥', decimals: 0 },
  KRW: { rate: 1380, symbol: '₩', decimals: 0 },
  CNY: { rate: 7.2, symbol: '¥', decimals: 0 },
  INR: { rate: 84, symbol: '₹', decimals: 0 },
  UAH: { rate: 41, symbol: '₴', decimals: 0 },
  BRL: { rate: 5.7, symbol: 'R$', decimals: 0 },
};

const COUNTRY_TO_CURRENCY: Record<string, string> = {
  UZ: 'UZS',
  RU: 'RUB',
  KZ: 'KZT',
  US: 'USD',
  GB: 'GBP',
  DE: 'EUR',
  FR: 'EUR',
  ES: 'EUR',
  IT: 'EUR',
  PL: 'EUR',
  TR: 'TRY',
  AE: 'AED',
  SA: 'AED',
  JP: 'JPY',
  KR: 'KRW',
  CN: 'CNY',
  IN: 'INR',
  UA: 'UAH',
  BR: 'BRL',
};

function cosineSimilarity(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  if (len === 0) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

// Health check
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    ok: true,
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
    telegramConfigured: Boolean(process.env.TELEGRAM_BOT_TOKEN),
    botUsername: BOT_USERNAME,
  });
});

// Geo-currency detection
app.get('/api/geo', (req: Request, res: Response) => {
  const headerCountry = String(
    req.headers['cf-ipcountry'] ||
      req.headers['x-appengine-country'] ||
      req.headers['x-vercel-ip-country'] ||
      ''
  ).toUpperCase();
  const acceptLang = String(req.headers['accept-language'] || '');
  let country = headerCountry;
  if (!country || country === 'XX' || country === 'ZZ') {
    const match = acceptLang.match(/[a-z]{2}-([A-Z]{2})/);
    country = match ? match[1] : 'US';
  }
  const currency = COUNTRY_TO_CURRENCY[country] || 'USD';
  res.json({ country, currency });
});

// AI Tutor & Ultra Mentor (Interactions API)
app.post('/api/ai/explain', async (req: Request, res: Response) => {
  try {
    const {
      message,
      history,
      plan = 'regular',
      mode = 'tutor',
      language = 'en',
      subject = 'General',
    } = req.body ?? {};

    if (!message || typeof message !== 'string' || message.trim().length === 0) {
      res.status(400).json({ error: 'Message is required.' });
      return;
    }
    if (message.length > 4000) {
      res.status(400).json({ error: 'Message exceeds maximum length.' });
      return;
    }
    if (plan === 'regular') {
      res.status(403).json({ error: 'AI Tutor is available on Pro and Ultra plans.' });
      return;
    }
    if (mode === 'mentor' && plan !== 'ultra') {
      res.status(403).json({ error: 'Personal Mentor workspace requires the Ultra plan.' });
      return;
    }
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({ error: 'Gemini API key is not configured in Secrets.' });
      return;
    }

    const systemInstruction =
      mode === 'mentor'
        ? `You are the ORBit Ultra Personal Mentor — calm, deeply structured, Socratic, and rigorous, inspired by the best academic tutors. Respond in language code "${language}". Subject focus: ${subject}. Always structure help into: (1) Core Concept Intuition, (2) Guided Step-by-Step Solution, (3) Common Trap to Avoid, and (4) One Quick Check Question. Use clean formatting without markdown noise.`
        : `You are ORBit AI Study Assistant for university exam prep (Mathematics, Physics, English, History, Biology, Literature). Respond clearly in language code "${language}". Subject focus: ${subject}. Explain confusing concepts simply with a concrete worked example and a short takeaway.`;

    const inputHistory = Array.isArray(history)
      ? history
          .slice(-8)
          .filter((h: { role?: string; text?: string }) => h && typeof h.text === 'string')
          .map((h: { role?: string; text?: string }) => ({
            type: h.role === 'user' ? ('user_input' as const) : ('model_output' as const),
            content: [{ type: 'text' as const, text: h.text!.slice(0, 2000) }],
          }))
      : [];

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input:
        inputHistory.length > 0
          ? [...inputHistory, { type: 'user_input' as const, content: [{ type: 'text' as const, text: message.trim() }] }]
          : message.trim(),
      system_instruction: systemInstruction,
      generation_config: {
        thinking_level: mode === 'mentor' ? 'high' : 'low',
      },
      store: false,
    });

    const text = interaction.output_text?.trim() || 'No explanation was generated. Please try rephrasing your question.';
    res.json({ text, mode, model: 'gemini-helium' });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'AI explanation failed.';
    console.error('/api/ai/explain error:', msg);
    res.status(500).json({ error: msg });
  }
});

// Live Admissions & Current Events News (Google Search Grounding)
app.post('/api/ai/news', async (req: Request, res: Response) => {
  try {
    const { query, language = 'en', plan = 'regular' } = req.body ?? {};
    if (plan === 'regular') {
      res.status(403).json({ error: 'Live Google Search research is available on Pro and Ultra plans.' });
      return;
    }
    if (!query || typeof query !== 'string' || query.trim().length < 2) {
      res.status(400).json({ error: 'Please enter a topic to search.' });
      return;
    }
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({ error: 'Gemini API key is not configured in Secrets.' });
      return;
    }

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: `Search for the latest verified information about: "${query.slice(0, 300)}". Summarize key facts clearly in language code "${language}" with dates where available.`,
      tools: [{ type: 'google_search' }],
      store: false,
    });

    const sources: Array<{ url: string; title?: string }> = [];
    for (const step of interaction.steps ?? []) {
      if (step.type === 'model_output') {
        for (const block of step.content ?? []) {
          if (block.type === 'text') {
            for (const ann of block.annotations ?? []) {
              if (ann.type === 'url_citation' && ann.url) {
                if (!sources.some((s) => s.url === ann.url)) {
                  sources.push({ url: ann.url, title: ann.title });
                }
              }
            }
          }
        }
      }
    }

    res.json({
      text: interaction.output_text?.trim() || 'No live results found for that query.',
      sources: sources.slice(0, 8),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Google Search grounding failed.';
    console.error('/api/ai/news error:', msg);
    res.status(500).json({ error: msg });
  }
});

// Semantic Search & Grouping with Gemini Embedding 2
app.post('/api/ai/embed', async (req: Request, res: Response) => {
  try {
    const { query, items } = req.body ?? {};
    if (!query || typeof query !== 'string' || !Array.isArray(items) || items.length === 0) {
      res.status(400).json({ error: 'Query and items array are required.' });
      return;
    }
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({ error: 'Gemini API key is not configured in Secrets.' });
      return;
    }

    const safeItems = items.slice(0, 40).map((it: { id?: string; text?: string }) => ({
      id: String(it.id || ''),
      text: String(it.text || '').slice(0, 600),
    }));

    const result = await ai.models.embedContent({
      model: 'gemini-embedding-2',
      contents: [query.slice(0, 300), ...safeItems.map((i) => i.text)],
    });

    const embeddings = result.embeddings || [];
    const queryVec = embeddings[0]?.values || [];
    const ranked = safeItems
      .map((item, idx) => ({
        id: item.id,
        score: embeddings[idx + 1]?.values
          ? Number(cosineSimilarity(queryVec, embeddings[idx + 1].values!).toFixed(4))
          : 0,
      }))
      .sort((a, b) => b.score - a.score);

    res.json({ ranked, model: 'gemini-embedding-2' });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Embedding search failed.';
    console.error('/api/ai/embed error:', msg);
    res.status(500).json({ error: msg });
  }
});

// Gemini TTS Voice Narration (with graceful fallback signal)
app.post('/api/ai/tts', async (req: Request, res: Response) => {
  try {
    const { text, voice = 'Aoede' } = req.body ?? {};
    if (!text || typeof text !== 'string') {
      res.status(400).json({ error: 'Text is required.' });
      return;
    }
    if (!process.env.GEMINI_API_KEY) {
      res.json({ fallback: true, reason: 'no_key' });
      return;
    }
    const interaction = await audioAi.interactions.create({
      model: 'gemini-3.8-flash-lite-tts',
      input: text.slice(0, 600),
      response_format: { type: 'audio' },
      generation_config: {
        speech_config: [{ voice_name: String(voice) }],
      } as Record<string, unknown>,
      store: false,
    });
    if (interaction.output_audio?.data) {
      res.json({
        fallback: false,
        audioBase64: interaction.output_audio.data,
        mimeType: interaction.output_audio.mime_type || 'audio/wav',
      });
      return;
    }
    res.json({ fallback: true, reason: 'empty_audio' });
  } catch {
    res.json({ fallback: true, reason: 'tts_unavailable' });
  }
});

// Telegram Bot OTP Request (@ORBituz_agent)
app.post('/api/auth/telegram/request', async (req: Request, res: Response) => {
  try {
    cleanupExpiredOtps();
    const { phone = '', telegramUsername = '' } = req.body ?? {};
    const cleanPhone = normalizePhone(String(phone));
    const cleanUser = String(telegramUsername).replace(/^@/, '').trim().toLowerCase();

    if (cleanPhone.length < 7 && cleanUser.length < 3) {
      res.status(400).json({ error: 'Enter a valid phone number or Telegram username.' });
      return;
    }

    const key = cleanPhone || cleanUser;
    const existing = otpStore.get(key);
    const now = Date.now();
    if (existing && now - existing.lastSentAt < 8_000) {
      res.status(429).json({ error: 'Please wait a few seconds before requesting another code.' });
      return;
    }
    if (existing) {
      nonceToOtpKey.delete(existing.nonce);
    }

    const code = String(crypto.randomInt(100000, 999999));
    const nonce = crypto.randomBytes(6).toString('hex');
    const deepLink = `https://t.me/${BOT_USERNAME}?start=auth_${nonce}`;

    const record: OtpRecord = {
      key,
      nonce,
      codeHash: hashCode(`${key}:${code}`),
      pendingCode: code,
      phone: cleanPhone,
      telegramUsername: cleanUser,
      delivered: false,
      expiresAt: now + 5 * 60 * 1000,
      attempts: 0,
      lastSentAt: now,
    };
    otpStore.set(key, record);
    nonceToOtpKey.set(nonce, key);

    const token = (process.env.TELEGRAM_BOT_TOKEN || '').trim();
    if (!token) {
      res.json({
        ok: true,
        key,
        botUsername: BOT_USERNAME,
        deepLink,
        mode: 'preview',
        delivered: false,
        expiresInSec: 300,
        previewCode: code,
        message: `Configure TELEGRAM_BOT_TOKEN in Secrets for live @${BOT_USERNAME} delivery.`,
      });
      return;
    }

    // Check recent bot messages first so returning users receive their code right away
    await pollTelegramUpdates(token);
    const knownChatId =
      (cleanUser ? chatIdByUsername.get(cleanUser) : undefined) ??
      (cleanPhone ? chatIdByPhone.get(cleanPhone) : undefined);

    if (knownChatId && !record.delivered) {
      await deliverOtpToChat(token, record, knownChatId);
    }

    res.json({
      ok: true,
      key,
      botUsername: BOT_USERNAME,
      deepLink,
      mode: record.delivered ? 'telegram' : 'awaiting_bot_start',
      delivered: record.delivered,
      botError: lastTelegramError || undefined,
      expiresInSec: 300,
      message: record.delivered
        ? `Verification code sent to @${BOT_USERNAME} in Telegram.`
        : lastTelegramError === 'invalid_token'
          ? `Telegram rejected TELEGRAM_BOT_TOKEN (update it from @BotFather in Settings > Secrets).`
          : `Tap the @${BOT_USERNAME} button below and press Start in Telegram to receive your 6-digit code.`,
    });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to request Telegram code.' });
  }
});

// Telegram Bot OTP live delivery status polling
app.get('/api/auth/telegram/status', async (req: Request, res: Response) => {
  cleanupExpiredOtps();
  const key = String(req.query.key || '');
  const record = otpStore.get(key);
  if (!record || Date.now() > record.expiresAt) {
    res.json({ ok: false, expired: true });
    return;
  }

  const token = (process.env.TELEGRAM_BOT_TOKEN || '').trim();
  if (token && !record.delivered) {
    await pollTelegramUpdates(token);
  }

  const deepLink = `https://t.me/${BOT_USERNAME}?start=auth_${record.nonce}`;
  const expiresInSec = Math.max(0, Math.round((record.expiresAt - Date.now()) / 1000));
  res.json({
    ok: true,
    delivered: record.delivered,
    botError: lastTelegramError || undefined,
    mode: !token ? 'preview' : record.delivered ? 'telegram' : 'awaiting_bot_start',
    botUsername: BOT_USERNAME,
    deepLink,
    expiresInSec,
  });
});

// Telegram Bot OTP Verify
app.post('/api/auth/telegram/verify', (req: Request, res: Response) => {
  cleanupExpiredOtps();
  const { key = '', code = '' } = req.body ?? {};
  const cleanKey = String(key);
  const record = otpStore.get(cleanKey);
  if (!record) {
    res.status(400).json({ error: 'No active verification code found. Request a new code.' });
    return;
  }
  if (Date.now() > record.expiresAt) {
    otpStore.delete(cleanKey);
    nonceToOtpKey.delete(record.nonce);
    res.status(400).json({ error: 'Verification code expired.' });
    return;
  }
  if (record.attempts >= 5) {
    otpStore.delete(cleanKey);
    nonceToOtpKey.delete(record.nonce);
    res.status(429).json({ error: 'Too many invalid attempts. Request a new code.' });
    return;
  }
  record.attempts += 1;

  const candidateHash = hashCode(`${cleanKey}:${String(code).trim()}`);
  if (!timingSafeHexEqual(candidateHash, record.codeHash)) {
    res.status(400).json({ error: 'Invalid verification code.' });
    return;
  }

  otpStore.delete(cleanKey);
  nonceToOtpKey.delete(record.nonce);
  const role =
    record.phone === OWNER_PHONE_DIGITS
      ? 'owner'
      : record.phone === ADMIN_PHONE_DIGITS
        ? 'admin'
        : 'student';

  res.json({
    ok: true,
    user: {
      phone: record.phone ? `+${record.phone}` : '',
      telegramUsername: record.telegramUsername,
      role,
    },
  });
});

// Verify Admin / Owner phone + email pair
app.post('/api/auth/verify-staff', (req: Request, res: Response) => {
  const { email = '', phone = '' } = req.body ?? {};
  const normEmail = String(email).trim().toLowerCase();
  const normPhone = normalizePhone(String(phone));

  if (normEmail === OWNER_EMAIL && normPhone === OWNER_PHONE_DIGITS) {
    res.json({ ok: true, role: 'owner', displayName: 'ORBit Owner' });
    return;
  }
  if (normEmail === ADMIN_EMAIL && normPhone === ADMIN_PHONE_DIGITS) {
    res.json({ ok: true, role: 'admin', displayName: 'ORBit Admin' });
    return;
  }
  res.status(403).json({ error: 'Email and phone number do not match an authorized admin or owner account.' });
});

// Plan activation receipt (all card types shown; no payment or card details required)
app.post('/api/payments/confirm', (req: Request, res: Response) => {
  const {
    plan,
    currency = 'USD',
    provider = 'uzcard',
    promoCode = '',
  } = req.body ?? {};

  if (plan !== 'pro' && plan !== 'ultra') {
    res.status(400).json({ error: 'Select Pro or Ultra plan.' });
    return;
  }

  const allowedProviders = ['uzcard', 'humo', 'anorbank', 'visa', 'mastercard', 'click', 'payme'];
  const selectedProvider = String(provider).toLowerCase();
  if (!allowedProviders.includes(selectedProvider)) {
    res.status(400).json({ error: 'Unsupported payment method.' });
    return;
  }

  const rateInfo = CURRENCY_RATES[String(currency)] || CURRENCY_RATES.USD;
  const validPlan = plan as 'pro' | 'ultra';
  let usdPrice = BASE_PRICES_USD[validPlan];
  const discountApplied = String(promoCode).trim().toUpperCase() === 'ORBIT10';
  if (discountApplied) {
    usdPrice = Math.round(usdPrice * 0.9 * 100) / 100;
  }
  const amount = Math.round(usdPrice * rateInfo.rate);
  const receiptId = `ORB-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

  res.json({
    ok: true,
    receiptId,
    plan: validPlan,
    provider: selectedProvider,
    currency: String(currency),
    amount,
    symbol: rateInfo.symbol,
    last4: 'FREE',
    discountApplied,
    mode: 'no_payment_required',
    processedAt: new Date().toISOString(),
  });
});

// Serve Vite in dev or static dist/ in production
const PORT = Number(process.env.PORT || 3000);

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  if (isProd && fs.existsSync(path.resolve(__dirname, '../dist/index.html'))) {
    const distPath = path.resolve(__dirname, '../dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ORBit server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
