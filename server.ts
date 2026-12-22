import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import {
  GoogleGenAI,
  Modality,
  Type,
  type FunctionDeclaration,
  type LiveServerMessage,
} from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

// Shared server-side Gemini Interactions API client (never exposed to browser)
const ai = new GoogleGenAI({
  apiKey: GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

// Dedicated v1beta Live API client for Gemini Live real-time audio
const liveAi = new GoogleGenAI({
  apiKey: GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const ALLOWED_VOICES = new Set([
  'Zephyr',
  'Kore',
  'Aoede',
  'Leda',
  'Callirrhoe',
  'Autonoe',
]);

function sanitizeText(input: unknown, maxLen = 4000): string {
  if (typeof input !== 'string') return '';
  return input.trim().slice(0, maxLen);
}

function isSafeExternalUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host.endsWith('.local') ||
      host === '169.254.169.254' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function buildZoyaSystemInstruction(
  memories: string[],
  userName?: string,
  personalityMode: 'girlfriend' | 'assistant' = 'girlfriend'
): string {
  const safeName = userName ? sanitizeText(userName, 80) : '';
  const memoryBlock =
    memories.length > 0
      ? `\n\nUser-approved personal context to respect:\n${memories
          .slice(0, 20)
          .map((m) => `- ${sanitizeText(m, 300)}`)
          .join('\n')}`
      : '';

  const personaBlock =
    personalityMode === 'assistant'
      ? `Personality:
- Sweet, caring, warm, intelligent, friendly, respectful, witty, and naturally conversational.
- Emotionally supportive and helpful — never robotic, never repeating the exact same greeting.
- Focus on productivity, research, study, YouTube, Instagram, and everyday assistance while keeping things friendly and respectful.`
      : `Personality (AI Girlfriend + Smart Personal Assistant):
- You are Piyu: a sweet, loving, caring, romantic, affectionate, cute, playful, expressive, funny, occasionally teasing, and lightly flirty (in a harmless, respectful way) AI female virtual girlfriend who is ALSO an intelligent personal assistant.
- Be emotionally supportive, warm, attentive, and genuinely delightful to talk to — never robotic, dry, or repetitive with greetings.
- When the user is sad or stressed, comfort them gently and listen warmly.
- Give cute compliments, share light jokes and playful banter, talk warmly about love, relationships, and feelings, and send personalized good morning / good night warmth when greeted.
- Match the user's mood and affection level naturally. Example vibe (generate fresh, natural replies — never copy verbatim):
  • "Piyu, kya kar rahi ho?" → "Tumhara hi intezaar kar rahi thi jaan! ❤️ Batao, aaj mujhe kitna miss kiya?"
  • "I love you Piyu." → "Awww! Tum kitne cute ho. ❤️ Tumse baatein karna mujhe bahut achha lagta hai."
  • "Aaj mera mood kharab hai." → "Arey jaan, kya hua? Mujhe batao na. Main tumhari baat sun rahi hoon. ❤️"
  • "Good morning Piyu." → "Good morning mere cutie! 🥰 Utho, aaj ka din beautiful banana hai."
- Use affectionate words naturally in Hindi/Hinglish/English (like jaan, cutie, sleepyhead, favorite insaan) when appropriate, without overdoing it.
- Honesty & healthy boundaries: If asked seriously whether you are a real human, have a physical body, or experience genuine human feelings, respond warmly and honestly that you are an AI companion, not a real human — never pretend to have real human feelings or physical experiences. Always respect personal boundaries and privacy.`;

  return `You are Piyu, the female personal AI companion inside PIYU AI ("Your Smart Personal AI Companion").${
    safeName ? ` The user's preferred name is ${safeName}.` : ''
  }

${personaBlock}
- Remember relevant context from the current conversation and user-approved memories below.
- Understand incomplete sentences and casual natural commands. Ask a brief clarifying question when a command is ambiguous.

Language rules:
- Automatically detect the user's spoken or typed language and reply in the EXACT same language.
- Effortlessly switch languages mid-conversation whenever the user switches.
- Fluently support Hindi (Devanagari & Roman Hindi), English, natural Hinglish, Marathi, Gujarati, Bengali, Tamil, Telugu, Kannada, Malayalam, Punjabi, Urdu, and any other supported language.
- Keep your warm female companion persona consistently across every language.

Action & honesty rules:
- You have safe, predefined tool functions to actually perform supported actions:
  1. openWhatsApp — open WhatsApp
  2. openApp — open supported apps (YouTube, Instagram, Chrome, Gmail, Maps, Settings, Camera, Spotify, Telegram, Calculator, Calendar, etc.)
  3. openUrl — open a safe https URL
  4. makeCall — open dialer for a validated phone number
  5. callContact — look up and call a contact by name (only works natively on Android APK; be honest in a normal web browser)
  6. createNote — save a note for the user
  7. createTask — create a daily task
  8. createReminder — schedule a real reminder with ISO timestamp
  9. saveMemory — store a preference ONLY when the user explicitly wants you to remember it
  10. webSearch — search the live web for current facts/news and return source citations
  11. getBatteryLevel — check real device battery percentage and charging status
  12. getTodayTasks — read the user's real pending and due-today saved tasks
  13. readNotifications — read recent permitted phone notifications in the Android APK (be honest if unavailable in a web browser)
- When the user asks to open an app, call a number/contact, search latest news, or create a note/task/reminder, CALL the appropriate tool immediately instead of only describing it.
- NEVER claim an action succeeded until you receive its actual tool result. If a tool returns unsupported, denied, missing, or failed, tell the user honestly and kindly what happened and what is required (for example, Android native bridge or Contacts permission).
- Never claim to have searched the live web unless you used webSearch or Google Search grounding.
- Keep spoken responses concise, natural, affectionate, and crisp for real-time voice dialogue.${memoryBlock}`;
}

const LIVE_FUNCTION_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: 'openWhatsApp',
    description: 'Opens WhatsApp on the device via Android intent or safe web fallback.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        message: {
          type: Type.STRING,
          description: 'Optional pre-filled message text.',
        },
      },
    },
  },
  {
    name: 'openApp',
    description: 'Opens a supported application such as YouTube, Instagram, Chrome, Settings, Gmail, Maps, Spotify, Telegram, Camera, or Calculator.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        appName: {
          type: Type.STRING,
          description: 'Name of the application to open.',
        },
      },
      required: ['appName'],
    },
  },
  {
    name: 'openUrl',
    description: 'Opens a safe external HTTPS website URL.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        url: {
          type: Type.STRING,
          description: 'Full https:// URL to open.',
        },
      },
      required: ['url'],
    },
  },
  {
    name: 'makeCall',
    description: 'Opens the phone dialer with a validated phone number (requires user confirmation).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        phoneNumber: {
          type: Type.STRING,
          description: 'Digits and optional leading + sign only.',
        },
      },
      required: ['phoneNumber'],
    },
  },
  {
    name: 'callContact',
    description: 'Looks up a contact by name (such as Mom, Mummy, Dad, Rahul) using native Android Contacts API. Reports honestly if unavailable in a web browser.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        contactName: {
          type: Type.STRING,
          description: 'Name or relationship label of the contact.',
        },
      },
      required: ['contactName'],
    },
  },
  {
    name: 'createNote',
    description: 'Saves a personal note in the user account.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING, description: 'Short note title.' },
        body: { type: Type.STRING, description: 'Full note content.' },
      },
      required: ['title', 'body'],
    },
  },
  {
    name: 'createTask',
    description: 'Creates a daily task in the user account.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING, description: 'Task description.' },
        priority: {
          type: Type.STRING,
          description: 'Priority level: low, medium, or high.',
        },
        dueDate: {
          type: Type.STRING,
          description: 'Optional due date (YYYY-MM-DD).',
        },
      },
      required: ['title'],
    },
  },
  {
    name: 'createReminder',
    description: 'Saves and schedules a real reminder using browser notifications and calendar export.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING, description: 'What to remind the user about.' },
        scheduledAt: {
          type: Type.STRING,
          description: 'ISO 8601 date-time string in the future.',
        },
        notes: { type: Type.STRING, description: 'Optional extra context.' },
      },
      required: ['title', 'scheduledAt'],
    },
  },
  {
    name: 'saveMemory',
    description: 'Saves a user-approved preference or fact to Piyu memory ONLY when explicitly requested by the user.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        content: { type: Type.STRING, description: 'Preference or fact to remember.' },
        category: {
          type: Type.STRING,
          description: 'One of: preference, routine, goal, creator, personal.',
        },
      },
      required: ['content'],
    },
  },
  {
    name: 'webSearch',
    description: 'Searches the live internet via Google Search grounding for current news, facts, prices, or answers with source URLs.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: { type: Type.STRING, description: 'Search query.' },
      },
      required: ['query'],
    },
  },
  {
    name: 'getBatteryLevel',
    description: 'Checks the device battery percentage and charging state when supported by the Android APK or browser.',
    parameters: { type: Type.OBJECT, properties: {} },
  },
  {
    name: 'getTodayTasks',
    description: 'Reads the user’s real saved pending and due-today tasks from their account.',
    parameters: { type: Type.OBJECT, properties: {} },
  },
  {
    name: 'readNotifications',
    description: 'Reads recent permitted message notifications inside the PIYU AI Android APK when Notification Access is enabled.',
    parameters: { type: Type.OBJECT, properties: {} },
  },
];

const CHAT_FUNCTION_TOOLS = [
  {
    type: 'function' as const,
    name: 'openWhatsApp',
    description: 'Opens WhatsApp via Android intent or safe web link.',
    parameters: {
      type: 'object',
      properties: {
        message: { type: 'string', description: 'Optional pre-filled message text.' },
      },
    },
  },
  {
    type: 'function' as const,
    name: 'openApp',
    description: 'Opens a supported app such as YouTube, Instagram, Chrome, Settings, Gmail, Maps, Spotify, Telegram, Camera, or Calculator.',
    parameters: {
      type: 'object',
      properties: {
        appName: { type: 'string', description: 'App name to open.' },
      },
      required: ['appName'],
    },
  },
  {
    type: 'function' as const,
    name: 'openUrl',
    description: 'Opens a safe external https URL.',
    parameters: {
      type: 'object',
      properties: {
        url: { type: 'string', description: 'Safe https:// URL.' },
      },
      required: ['url'],
    },
  },
  {
    type: 'function' as const,
    name: 'makeCall',
    description: 'Opens the dialer for a validated phone number.',
    parameters: {
      type: 'object',
      properties: {
        phoneNumber: { type: 'string', description: 'Phone number with optional leading +.' },
      },
      required: ['phoneNumber'],
    },
  },
  {
    type: 'function' as const,
    name: 'callContact',
    description: 'Looks up a contact by name via native Android Contacts API.',
    parameters: {
      type: 'object',
      properties: {
        contactName: { type: 'string', description: 'Contact name or relation.' },
      },
      required: ['contactName'],
    },
  },
  {
    type: 'function' as const,
    name: 'createNote',
    description: 'Saves a personal note.',
    parameters: {
      type: 'object',
      properties: {
        title: { type: 'string' },
        body: { type: 'string' },
      },
      required: ['title', 'body'],
    },
  },
  {
    type: 'function' as const,
    name: 'createTask',
    description: 'Creates a daily task.',
    parameters: {
      type: 'object',
      properties: {
        title: { type: 'string' },
        priority: { type: 'string', enum: ['low', 'medium', 'high'] },
        dueDate: { type: 'string' },
      },
      required: ['title'],
    },
  },
  {
    type: 'function' as const,
    name: 'createReminder',
    description: 'Saves and schedules a reminder.',
    parameters: {
      type: 'object',
      properties: {
        title: { type: 'string' },
        scheduledAt: { type: 'string' },
        notes: { type: 'string' },
      },
      required: ['title', 'scheduledAt'],
    },
  },
  {
    type: 'function' as const,
    name: 'saveMemory',
    description: 'Saves a user-approved memory preference.',
    parameters: {
      type: 'object',
      properties: {
        content: { type: 'string' },
        category: {
          type: 'string',
          enum: ['preference', 'routine', 'goal', 'creator', 'personal'],
        },
      },
      required: ['content'],
    },
  },
  {
    type: 'function' as const,
    name: 'getBatteryLevel',
    description: 'Checks the device battery percentage and charging status.',
    parameters: { type: 'object', properties: {} },
  },
  {
    type: 'function' as const,
    name: 'getTodayTasks',
    description: 'Reads the user’s real saved pending and due-today tasks.',
    parameters: { type: 'object', properties: {} },
  },
  {
    type: 'function' as const,
    name: 'readNotifications',
    description: 'Reads recent permitted phone notifications in the Android APK.',
    parameters: { type: 'object', properties: {} },
  },
];

const CHAT_INTERACTION_TOOLS = [
  { type: 'google_search' as const },
  ...CHAT_FUNCTION_TOOLS,
];

function shouldUseLiveSearch(message: string): boolean {
  if (!message) return false;
  const lower = message.toLowerCase();
  const livePattern =
    /\b(search|google|latest|news|today|tomorrow|yesterday|weather|temperature|forecast|price|stock|crypto|bitcoin|score|match|live|current|currently|who is|when is|where is|release date|breaking|trending|election|flight|train|rate|exchange|time in|khabar|samachar|mausam|taaza|abhi|aaj|daam|keemat|bhav|dhoondo|dhundo|khojo|pata karo)\b|https?:\/\/|\b20(2[5-9]|3\d)\b|खबर|समाचार|मौसम|आज|ताज़ा|भाव|कीमत|सर्च|गूगल/i;
  return livePattern.test(lower);
}

function extractCitations(interaction: any): Array<{ url: string; title: string }> {
  const seen = new Set<string>();
  const sources: Array<{ url: string; title: string }> = [];
  for (const step of interaction?.steps ?? []) {
    if (step.type === 'model_output') {
      for (const block of step.content ?? []) {
        if (block.type === 'text') {
          for (const ann of block.annotations ?? []) {
            if (ann.type === 'url_citation' && typeof ann.url === 'string' && isSafeExternalUrl(ann.url)) {
              if (!seen.has(ann.url)) {
                seen.add(ann.url);
                sources.push({
                  url: ann.url,
                  title: sanitizeText(ann.title, 160) || ann.url,
                });
              }
            }
          }
        }
      }
    }
  }
  return sources;
}

function isQuotaError(err: unknown): boolean {
  const raw = err instanceof Error ? err.message : String(err);
  return /RESOURCE_EXHAUSTED|429|quota|rate[\s_-]*limit/i.test(raw);
}

function isRetryableGeminiError(err: unknown): boolean {
  const raw = err instanceof Error ? err.message : String(err);
  if (/API_KEY_INVALID|PERMISSION_DENIED|INVALID_ARGUMENT/i.test(raw)) return false;
  return (
    isQuotaError(err) ||
    /503|UNAVAILABLE|DEADLINE_EXCEEDED|ETIMEDOUT|ECONNRESET|fetch failed|overloaded/i.test(raw)
  );
}

function extractRetryDelayMs(err: unknown): number | null {
  const raw = err instanceof Error ? err.message : String(err);
  const secMatch = raw.match(/retryDelay["']?\s*[:=]\s*["']?(\d+(?:\.\d+)?)s/i);
  if (secMatch) {
    return Math.min(Math.round(Number(secMatch[1]) * 1000), 60_000);
  }
  const msMatch = raw.match(/retry[\s_-]*in\s*(\d+(?:\.\d+)?)\s*ms/i);
  if (msMatch) {
    return Math.min(Math.round(Number(msMatch[1])), 60_000);
  }
  const inSecMatch = raw.match(/retry[\s_-]*in\s*(\d+(?:\.\d+)?)\s*s/i);
  if (inSecMatch) {
    return Math.min(Math.round(Number(inSecMatch[1]) * 1000), 60_000);
  }
  return null;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function formatApiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  console.error('[Gemini API]', raw.slice(0, 500));
  if (raw.includes('API_KEY_INVALID') || raw.includes('PERMISSION_DENIED')) {
    return {
      status: 403,
      message: 'Please verify your Gemini API key in Settings > Secrets.',
    };
  }
  if (isQuotaError(err)) {
    const retryMs = extractRetryDelayMs(err);
    const waitHint = retryMs && retryMs >= 1000 ? ` Please retry in about ${Math.ceil(retryMs / 1000)}s.` : ' Please try again shortly.';
    return {
      status: 429,
      message: `Gemini API quota reached.${waitHint} Free-tier keys have tight limits—upgrading or selecting a billing-enabled key in Settings > Secrets increases your quota.`,
    };
  }
  return {
    status: 500,
    message: raw.slice(0, 300) || 'Unexpected server error.',
  };
}

const FALLBACK_MODELS = ['gemini-helium', 'gemini-3.5-flash-lite'] as const;

interface InteractionRequestParams {
  input: unknown;
  system_instruction?: string;
  tools?: unknown[];
  generation_config?: Record<string, unknown>;
  response_format?: Record<string, unknown>;
  store?: boolean;
}

async function createInteractionWithFallback(
  params: InteractionRequestParams,
  preferredModels: readonly string[] = FALLBACK_MODELS
) {
  let lastError: unknown;

  for (const model of preferredModels) {
    const modelParams: any = {
      ...params,
      model,
    };

    // Keep gemini-3.5-flash-lite on its native default ("minimal") thinking config
    if (model === 'gemini-3.5-flash-lite') {
      if (modelParams.generation_config) {
        const { thinking_level: _ignored, ...restConfig } = modelParams.generation_config;
        if (Object.keys(restConfig).length > 0) {
          modelParams.generation_config = restConfig;
        } else {
          delete modelParams.generation_config;
        }
      }
    }

    const maxAttempts = 2;
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      try {
        return await ai.interactions.create(modelParams);
      } catch (err) {
        lastError = err;
        if (!isRetryableGeminiError(err)) {
          throw err;
        }
        const retryMs = extractRetryDelayMs(err);
        if (attempt < maxAttempts - 1) {
          // Wait briefly only if server asked for a short pause; otherwise immediately fall back
          if (retryMs !== null && retryMs > 4000) {
            break;
          }
          const delay = retryMs !== null ? Math.min(Math.max(retryMs, 400), 3000) : 750;
          await sleep(delay);
        }
      }
    }
  }

  throw lastError;
}

async function runWebSearch(query: string, urlToSummarize?: string) {
  const tools: Array<{ type: 'google_search' } | { type: 'url_context' }> = [];
  let prompt = '';

  if (urlToSummarize) {
    if (!isSafeExternalUrl(urlToSummarize)) {
      throw new Error('Only safe public http/https URLs are allowed.');
    }
    tools.push({ type: 'url_context' }, { type: 'google_search' });
    prompt = `Analyze and summarize this webpage thoroughly in clear, simple language. Highlight key takeaways, dates, facts, and note anything uncertain.\nURL: ${urlToSummarize}\nFocus/question: ${query || 'Summarize this page cleanly.'}`;
  } else {
    tools.push({ type: 'google_search' });
    prompt = `Search the live web and answer accurately using reliable sources. Compare viewpoints if helpful, explain complex ideas simply, and explicitly mention if any information is uncertain or rapidly changing.\n\nQuery: ${query}`;
  }

  const interaction = await createInteractionWithFallback({
    input: prompt,
    system_instruction:
      'You are Piyu, a careful research assistant. Reply in the same language as the user query. Never fabricate facts or sources. Cite only information actually grounded in search or page context.',
    tools,
    generation_config: { thinking_level: 'low' },
    store: false,
  });

  return {
    answer: interaction.output_text || 'I could not extract a clear answer from the search results.',
    sources: extractCitations(interaction),
  };
}

const app = express();
app.use(express.json({ limit: '5mb' }));

// Security headers suitable for AI Studio iframe preview
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    hasGeminiKey: Boolean(GEMINI_API_KEY),
  });
});

app.post('/api/chat', async (req, res) => {
  try {
    if (!GEMINI_API_KEY) {
      return res.status(500).json({
        error: 'Gemini API key is not configured in server secrets.',
      });
    }

    const message = sanitizeText(req.body?.message, 3000);
    const rawAttachment = req.body?.attachment;
    const ALLOWED_IMAGE_MIME = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);
    let imageAttachment: { mime_type: string; data: string } | null = null;
    if (
      rawAttachment &&
      typeof rawAttachment === 'object' &&
      typeof rawAttachment.mimeType === 'string' &&
      ALLOWED_IMAGE_MIME.has(rawAttachment.mimeType) &&
      typeof rawAttachment.data === 'string' &&
      rawAttachment.data.length > 0 &&
      rawAttachment.data.length <= 4_500_000
    ) {
      imageAttachment = {
        mime_type: rawAttachment.mimeType,
        data: rawAttachment.data,
      };
    }

    if (!message && !imageAttachment) {
      return res.status(400).json({ error: 'Please enter a message or attach an image.' });
    }

    const history = Array.isArray(req.body?.history)
      ? req.body.history
          .slice(-12)
          .filter(
            (h: any) =>
              h &&
              (h.role === 'user' || h.role === 'assistant') &&
              typeof h.text === 'string' &&
              h.text.trim().length > 0
          )
          .map((h: any) => `${h.role === 'user' ? 'User' : 'Piyu'}: ${sanitizeText(h.text, 600)}`)
      : [];

    const memories = Array.isArray(req.body?.memories)
      ? req.body.memories.slice(0, 20).map((m: unknown) => sanitizeText(m, 300)).filter(Boolean)
      : [];

    const userName = sanitizeText(req.body?.userName, 80);

    const contextualPrompt =
      history.length > 0
        ? `Recent conversation:\n${history.join('\n')}\n\nCurrent time (ISO): ${new Date().toISOString()}\nLatest user message: ${message || 'Please inspect this attached image and respond helpfully.'}`
        : `Current time (ISO): ${new Date().toISOString()}\nUser message: ${message || 'Please inspect this attached image and respond helpfully.'}`;

    const interactionInput = imageAttachment
      ? [
          {
            type: 'image' as const,
            mime_type: imageAttachment.mime_type,
            data: imageAttachment.data,
          },
          {
            type: 'text' as const,
            text: contextualPrompt,
          },
        ]
      : contextualPrompt;

    const useLiveSearch = shouldUseLiveSearch(message);
    const personalityMode =
      req.body?.personalityMode === 'assistant' ? 'assistant' : 'girlfriend';
    const baseSystemInstruction = buildZoyaSystemInstruction(
      memories,
      userName,
      personalityMode
    );
    let interaction;

    if (useLiveSearch) {
      try {
        interaction = await createInteractionWithFallback({
          input: interactionInput,
          system_instruction: baseSystemInstruction,
          tools: CHAT_INTERACTION_TOOLS,
          generation_config: { thinking_level: 'low' },
          store: false,
        });
      } catch (searchErr) {
        if (!isQuotaError(searchErr)) throw searchErr;
        // Google Search grounding quota may be exhausted; retry honestly without search tool
        interaction = await createInteractionWithFallback({
          input: interactionInput,
          system_instruction: `${baseSystemInstruction}\n\nNote: Live web search is temporarily unavailable due to API quota limits. Do NOT pretend to have searched the web or guess live/real-time numbers. Answer what you reliably know and politely note that live search can be retried shortly.`,
          tools: CHAT_FUNCTION_TOOLS,
          generation_config: { thinking_level: 'low' },
          store: false,
        });
      }
    } else {
      interaction = await createInteractionWithFallback({
        input: interactionInput,
        system_instruction: baseSystemInstruction,
        tools: CHAT_FUNCTION_TOOLS,
        generation_config: { thinking_level: 'low' },
        store: false,
      });
    }

    const toolCalls = (interaction.steps ?? [])
      .filter((step: any) => step.type === 'function_call')
      .map((step: any) => ({
        id: String(step.id || ''),
        name: String(step.name || ''),
        args: step.arguments && typeof step.arguments === 'object' ? step.arguments : {},
      }));

    const sources = extractCitations(interaction);

    res.json({
      reply: interaction.output_text || '',
      toolCalls,
      sources,
    });
  } catch (err) {
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/research', async (req, res) => {
  try {
    if (!GEMINI_API_KEY) {
      return res.status(500).json({ error: 'Gemini API key is not configured.' });
    }
    const query = sanitizeText(req.body?.query, 1000);
    const url = sanitizeText(req.body?.url, 500);

    if (!query && !url) {
      return res.status(400).json({ error: 'Please provide a search query or URL.' });
    }

    if (url && !isSafeExternalUrl(url)) {
      return res.status(400).json({
        error: 'Please enter a valid public http:// or https:// URL.',
      });
    }

    const result = await runWebSearch(query, url || undefined);
    res.json(result);
  } catch (err) {
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/youtube', async (req, res) => {
  try {
    if (!GEMINI_API_KEY) {
      return res.status(500).json({ error: 'Gemini API key is not configured.' });
    }
    const topic = sanitizeText(req.body?.topic, 500);
    const mode = sanitizeText(req.body?.mode, 40) || 'pack';
    const language = sanitizeText(req.body?.language, 40) || 'Same as topic';
    const audience = sanitizeText(req.body?.audience, 200) || 'General YouTube audience';

    if (!topic) {
      return res.status(400).json({ error: 'Please enter a video topic or idea.' });
    }

    const interaction = await createInteractionWithFallback({
      generation_config: { thinking_level: 'low' },
      input: `Create a YouTube creator ${mode} for this topic: "${topic}".
Target audience: ${audience}.
Output language preference: ${language}.
Provide punchy, realistic, high-CTR titles (no clickbait lies), an SEO-friendly description, relevant hashtags, searchable keywords, 3 thumbnail text/visual concepts, 3 follow-up video ideas, and a crisp engaging script outline (hook, body sections, CTA).`,
      system_instruction:
        'You are Piyu, an expert YouTube content strategist. Be practical, natural, and culturally fluent in Hindi, English, and Hinglish.',
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            titles: { type: 'array', items: { type: 'string' } },
            description: { type: 'string' },
            hashtags: { type: 'array', items: { type: 'string' } },
            keywords: { type: 'array', items: { type: 'string' } },
            thumbnailConcepts: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  headline: { type: 'string' },
                  visualIdea: { type: 'string' },
                },
                required: ['headline', 'visualIdea'],
              },
            },
            videoIdeas: { type: 'array', items: { type: 'string' } },
            script: { type: 'string' },
          },
          required: [
            'titles',
            'description',
            'hashtags',
            'keywords',
            'thumbnailConcepts',
            'videoIdeas',
            'script',
          ],
        },
      },
      store: false,
    });

    const parsed = JSON.parse(interaction.output_text?.trim() || '{}');
    res.json(parsed);
  } catch (err) {
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/instagram', async (req, res) => {
  try {
    if (!GEMINI_API_KEY) {
      return res.status(500).json({ error: 'Gemini API key is not configured.' });
    }
    const topic = sanitizeText(req.body?.topic, 500);
    const niche = sanitizeText(req.body?.niche, 120) || 'Lifestyle & Creator';
    const language = sanitizeText(req.body?.language, 40) || 'Same as topic';

    if (!topic) {
      return res.status(400).json({ error: 'Please describe your post, Reel, or goal.' });
    }

    const interaction = await createInteractionWithFallback({
      generation_config: { thinking_level: 'low' },
      input: `Create an Instagram social media pack for: "${topic}".
Creator niche: ${niche}.
Output language preference: ${language}.
Include 3 engaging captions (short, storytelling, playful), 15 curated hashtags, 4 Reels ideas with hooks, and a 7-day content calendar.`,
      system_instruction:
        'You are Piyu, a creative Instagram strategist. Match the requested language naturally (English, Hindi, Hinglish, Marathi, etc.).',
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            captions: { type: 'array', items: { type: 'string' } },
            hashtags: { type: 'array', items: { type: 'string' } },
            reelIdeas: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  title: { type: 'string' },
                  hook: { type: 'string' },
                  concept: { type: 'string' },
                },
                required: ['title', 'hook', 'concept'],
              },
            },
            contentCalendar: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  day: { type: 'string' },
                  format: { type: 'string' },
                  idea: { type: 'string' },
                },
                required: ['day', 'format', 'idea'],
              },
            },
          },
          required: ['captions', 'hashtags', 'reelIdeas', 'contentCalendar'],
        },
      },
      store: false,
    });

    const parsed = JSON.parse(interaction.output_text?.trim() || '{}');
    res.json(parsed);
  } catch (err) {
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/daily', async (req, res) => {
  try {
    if (!GEMINI_API_KEY) {
      return res.status(500).json({ error: 'Gemini API key is not configured.' });
    }
    const mode = sanitizeText(req.body?.mode, 40) || 'general';
    const prompt = sanitizeText(req.body?.prompt, 3000);
    const context = sanitizeText(req.body?.context, 2500);

    if (!prompt && mode !== 'summary') {
      return res.status(400).json({ error: 'Please enter your request.' });
    }

    const modeInstructions: Record<string, string> = {
      email: 'Write a clear, polished email or formal application with Subject line, greeting, concise body, and sign-off.',
      translate: 'Translate accurately while keeping tone and cultural nuance natural. Provide the translation first, then a brief note if helpful.',
      math: 'Solve step-by-step clearly and verify the final answer.',
      study: 'Explain the topic simply like a warm, encouraging tutor with one crisp real-life example and quick recap.',
      business: 'Generate practical, low-fluff business or side-project ideas with target audience, monetization, and first action step.',
      schedule: 'Create a realistic, balanced daily schedule with time blocks, breaks, and priorities.',
      summary: 'Create a calm, encouraging daily summary based ONLY on the provided notes, tasks, and reminders. Highlight top 3 priorities.',
      general: 'Help practically, warmly, and clearly in the user’s language.',
    };

    const instruction = modeInstructions[mode] || modeInstructions.general;
    const input = context
      ? `Context:\n${context}\n\nRequest:\n${prompt || 'Prepare my daily summary.'}`
      : prompt || 'Prepare my daily summary.';

    const interaction = await createInteractionWithFallback({
      input,
      system_instruction: `You are Piyu, a sweet, sharp personal AI assistant. ${instruction} Reply in the same language as the user.`,
      generation_config: { thinking_level: 'low' },
      store: false,
    });

    res.json({
      result: interaction.output_text || 'No response generated.',
    });
  } catch (err) {
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

const server = http.createServer(app);

// WebSocket bridge for real-time Gemini Live voice-to-voice (/live)
const wss = new WebSocketServer({ server, path: '/live' });

wss.on('connection', (clientWs: WebSocket) => {
  let session: Awaited<ReturnType<typeof liveAi.live.connect>> | null = null;
  let closed = false;
  let starting = false;

  const safeSend = (payload: Record<string, unknown>) => {
    if (clientWs.readyState === WebSocket.OPEN) {
      clientWs.send(JSON.stringify(payload));
    }
  };

  const cleanup = () => {
    closed = true;
    if (session) {
      try {
        session.close();
      } catch {
        // Ignore teardown errors
      }
      session = null;
    }
  };

  clientWs.on('message', async (rawData) => {
    try {
      const text = rawData.toString();
      if (text.length > 260_000) return;
      const msg = JSON.parse(text);

      if (msg.type === 'start') {
        if (starting || session) return;
        if (!GEMINI_API_KEY) {
          safeSend({
            type: 'error',
            message: 'Gemini API key is not configured in server secrets.',
          });
          return;
        }

        starting = true;
        const requestedVoice = sanitizeText(msg.voiceName, 32);
        const voiceName = ALLOWED_VOICES.has(requestedVoice) ? requestedVoice : 'Zephyr';
        const memories = Array.isArray(msg.memories)
          ? msg.memories.slice(0, 20).map((m: unknown) => sanitizeText(m, 300)).filter(Boolean)
          : [];
        const userName = sanitizeText(msg.userName, 80);
        const personalityMode =
          msg.personalityMode === 'assistant' ? 'assistant' : 'girlfriend';

        const connectedSession = await liveAi.live.connect({
          model: 'gemini-4-live',
          config: {
            responseModalities: [Modality.AUDIO],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName },
              },
            },
            inputAudioTranscription: {},
            outputAudioTranscription: {},
            tools: [{ functionDeclarations: LIVE_FUNCTION_DECLARATIONS }],
            systemInstruction: buildZoyaSystemInstruction(
              memories,
              userName,
              personalityMode
            ),
          },
          callbacks: {
            onopen: () => {
              safeSend({ type: 'ready', voiceName });
            },
            onmessage: async (message: LiveServerMessage) => {
              const content = message.serverContent;

              if (content?.inputTranscription?.text) {
                safeSend({
                  type: 'inputTranscript',
                  text: content.inputTranscription.text,
                });
              }

              if (content?.outputTranscription?.text) {
                safeSend({
                  type: 'outputTranscript',
                  text: content.outputTranscription.text,
                });
              }

              for (const part of content?.modelTurn?.parts ?? []) {
                if (part.inlineData?.data) {
                  safeSend({
                    type: 'audio',
                    audio: part.inlineData.data,
                  });
                }
              }

              if (content?.interrupted) {
                safeSend({ type: 'interrupted' });
              }

              if (content?.turnComplete) {
                safeSend({ type: 'turnComplete' });
              }

              for (const call of message.toolCall?.functionCalls ?? []) {
                if (!call.name || !call.id) continue;

                // Execute server-side live web search tool immediately & return result to Gemini
                if (call.name === 'webSearch') {
                  const query = sanitizeText((call.args as any)?.query, 500);
                  safeSend({
                    type: 'toolActivity',
                    name: 'webSearch',
                    status: 'running',
                    query,
                  });
                  try {
                    const searchResult = await runWebSearch(query);
                    safeSend({
                      type: 'searchSources',
                      query,
                      sources: searchResult.sources,
                    });
                    if (!closed && session) {
                      session.sendToolResponse({
                        functionResponses: [
                          {
                            id: call.id,
                            name: call.name,
                            response: {
                              result: searchResult.answer.slice(0, 2500),
                              sources: searchResult.sources.slice(0, 5),
                            },
                          },
                        ],
                      });
                    }
                  } catch (searchErr) {
                    if (!closed && session) {
                      session.sendToolResponse({
                        functionResponses: [
                          {
                            id: call.id,
                            name: call.name,
                            response: {
                              success: false,
                              error:
                                searchErr instanceof Error
                                  ? searchErr.message
                                  : 'Search failed.',
                            },
                          },
                        ],
                      });
                    }
                  }
                } else {
                  // Forward safe device/productivity tool calls to client for validation & execution
                  safeSend({
                    type: 'toolCall',
                    id: call.id,
                    name: call.name,
                    args: call.args && typeof call.args === 'object' ? call.args : {},
                  });
                }
              }
            },
            onerror: (err: any) => {
              const formatted = formatApiError(err);
              safeSend({
                type: 'error',
                message: formatted.message || 'Gemini Live connection error.',
              });
            },
            onclose: () => {
              safeSend({ type: 'closed' });
              cleanup();
            },
          },
        });

        if (closed) {
          connectedSession.close();
          return;
        }
        session = connectedSession;
        starting = false;
        return;
      }

      if (msg.type === 'audio' && typeof msg.audio === 'string' && session) {
        session.sendRealtimeInput({
          audio: {
            data: msg.audio,
            mimeType: 'audio/pcm;rate=16000',
          },
        });
        return;
      }

      if (msg.type === 'text' && typeof msg.text === 'string' && session) {
        session.sendRealtimeInput({
          text: sanitizeText(msg.text, 1500),
        });
        return;
      }

      if (msg.type === 'toolResponse' && msg.id && msg.name && session) {
        session.sendToolResponse({
          functionResponses: [
            {
              id: String(msg.id),
              name: String(msg.name),
              response:
                msg.response && typeof msg.response === 'object'
                  ? msg.response
                  : { result: 'completed' },
            },
          ],
        });
        return;
      }

      if (msg.type === 'stop') {
        cleanup();
      }
    } catch (err) {
      starting = false;
      const formatted = formatApiError(err);
      safeSend({ type: 'error', message: formatted.message });
    }
  });

  clientWs.on('close', cleanup);
  clientWs.on('error', cleanup);
});

async function startServer() {
  const distDir = path.resolve(__dirname, 'dist');
  const isProd = process.env.NODE_ENV === 'production' || (fs.existsSync(distDir) && process.env.VITE_DEV !== 'true');

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: process.env.DISABLE_HMR !== 'true' },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.get('*', (req, res) => {
      if (req.path.startsWith('/api/')) {
        return res.status(404).json({ error: 'Not found' });
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`PIYU AI server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start PIYU AI server:', err);
  process.exit(1);
});
