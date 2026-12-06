import http from 'node:http'
import process from 'node:process'
import { Buffer } from 'node:buffer'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

// Load .env from the project root (parent of this server/ directory),
// regardless of the working directory the process was started from.
// Node's loadEnvFile is equivalent to dotenv.config() for ESM server startup.
const __dirname = dirname(fileURLToPath(import.meta.url))
const envPath = resolve(__dirname, '..', '.env')
try {
  process.loadEnvFile(envPath)
  logEnvironmentLoad('loaded', envPath)
} catch (error) {
  if (error.code !== 'ENOENT') throw error
  try {
    process.loadEnvFile()
    logEnvironmentLoad('loaded-from-cwd')
  } catch (cwdError) {
    if (cwdError.code !== 'ENOENT') throw cwdError
    logEnvironmentLoad('missing')
  }
}

function logEnvironmentLoad(status, pathValue) {
  if (status === 'missing') {
    // Avoid leaking secrets; only report whether the file can be loaded.
    console.warn(`[GreenWorld] .env not found at ${envPath}. Set GEMINI_API_KEY in server environment.`)
  } else {
    console.info(`[GreenWorld] Environment loaded${pathValue ? ` from ${pathValue}` : ''}.`)
  }
}

const GEMINI_PLACEHOLDER_KEYS = new Set(['', 'YOUR_KEY_HERE', 'your_api_key_here', 'CHANGE_ME'])
function getGeminiApiKey() {
  const key = process.env.GEMINI_API_KEY?.trim() || ''
  return GEMINI_PLACEHOLDER_KEYS.has(key) ? '' : key
}

const PORT = Number(process.env.API_PORT || 8787)
const MAX_IMAGE_BYTES = 10 * 1024 * 1024
const MAX_BODY_BYTES = 14 * 1024 * 1024
const WINDOW_MS = 10 * 60 * 1000
const REQUEST_LIMIT = 20
const requestsByIp = new Map()

// ─── Logging helper ──────────────────────────────────────────────────────────
function log(level, ...args) {
  const ts = new Date().toISOString()
  // eslint-disable-next-line no-console
  console[level](`[${ts}] [GreenWorld]`, ...args)
}

const localizedText = {
  type: 'object',
  properties: { ky: { type: 'string' }, ru: { type: 'string' }, en: { type: 'string' } },
  required: ['ky', 'ru', 'en'],
  additionalProperties: false,
}

const plantSchema = {
  type: 'object',
  properties: {
    recognized: { type: 'boolean' },
    confidence: { type: 'number' },
    names: localizedText,
    scientificName: { type: 'string' },
    kind: localizedText,
    characteristics: { type: 'array', items: localizedText },
    overview: {
      type: 'object',
      properties: { habitat: localizedText, growth: localizedText, timeToMaturity: localizedText, lifespan: localizedText },
      required: ['habitat', 'growth', 'timeToMaturity', 'lifespan'], additionalProperties: false,
    },
    condition: {
      type: 'object',
      properties: { leaves: localizedText, leafColor: localizedText, overallHealth: localizedText, symptoms: localizedText, pests: localizedText, growthIssues: localizedText },
      required: ['leaves', 'leafColor', 'overallHealth', 'symptoms', 'pests', 'growthIssues'], additionalProperties: false,
    },
    needs: {
      type: 'object',
      properties: { water: localizedText, sunlight: localizedText, lightAdequacy: localizedText, fertilizer: localizedText, soil: localizedText, largerPot: localizedText, leafCleaning: localizedText },
      required: ['water', 'sunlight', 'lightAdequacy', 'fertilizer', 'soil', 'largerPot', 'leafCleaning'], additionalProperties: false,
    },
    recovery: {
      type: 'object',
      properties: { causes: { type: 'array', items: localizedText }, steps: { type: 'array', items: localizedText }, avoid: { type: 'array', items: localizedText }, plan: localizedText },
      required: ['causes', 'steps', 'avoid', 'plan'], additionalProperties: false,
    },
    personalPlan: {
      type: 'object',
      properties: { today: localizedText, tomorrow: localizedText, thisWeek: localizedText, watering: localizedText, fertilizer: localizedText, recheck: localizedText },
      required: ['today', 'tomorrow', 'thisWeek', 'watering', 'fertilizer', 'recheck'], additionalProperties: false,
    },
    growthGuide: {
      type: 'object',
      properties: { watering: localizedText, light: localizedText, temperature: localizedText, soil: localizedText, fertilizer: localizedText, propagation: localizedText },
      required: ['watering', 'light', 'temperature', 'soil', 'fertilizer', 'propagation'], additionalProperties: false,
    },
    followUpQuestions: { type: 'array', items: localizedText },
    care: {
      type: 'object',
      properties: {
        watering: localizedText,
        light: localizedText,
        soil: localizedText,
        temperature: localizedText,
        general: localizedText,
        fertilizer: localizedText,
        pests: { type: 'array', items: localizedText },
      },
      required: ['watering', 'light', 'soil', 'temperature', 'general', 'fertilizer', 'pests'],
      additionalProperties: false,
    },
  },
  required: ['recognized', 'confidence', 'names', 'scientificName', 'kind', 'characteristics', 'overview', 'condition', 'needs', 'recovery', 'personalPlan', 'growthGuide', 'followUpQuestions', 'care'],
  additionalProperties: false,
}

// Allowed origins for CORS — Vite dev server + common local ports
const ALLOWED_ORIGINS = new Set([
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4173',
  'http://127.0.0.1:4173',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  ...(process.env.ALLOWED_ORIGINS ? process.env.ALLOWED_ORIGINS.split(',').map((s) => s.trim()) : []),
])

function setCorsHeaders(req, res) {
  const origin = req.headers.origin || ''
  // Always allow the Vite proxy (same-host requests have no Origin header)
  const allow = !origin || ALLOWED_ORIGINS.has(origin) ? origin || '*' : ''
  if (allow) {
    res.setHeader('access-control-allow-origin', allow)
    res.setHeader('access-control-allow-methods', 'POST, GET, OPTIONS')
    res.setHeader('access-control-allow-headers', 'content-type, authorization')
    res.setHeader('access-control-max-age', '86400')
  }
}

function send(res, status, payload) {
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
  })
  res.end(JSON.stringify(payload))
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let body = ''
    let tooLarge = Number(req.headers['content-length']) > MAX_BODY_BYTES
    req.setEncoding('utf8')
    req.on('data', (chunk) => {
      if (tooLarge) return
      body += chunk
      if (Buffer.byteLength(body) > MAX_BODY_BYTES) {
        tooLarge = true
        body = ''
      }
    })
    req.on('end', () => {
      if (tooLarge) return reject(Object.assign(new Error('Request exceeds the allowed size.'), { status: 413 }))
      try { resolve(JSON.parse(body || '{}')) } catch { reject(Object.assign(new Error('Сурамдын форматы туура эмес.'), { status: 400 })) }
    })
    req.on('error', reject)
  })
}

function readMultipart(req) {
  return new Promise((resolve, reject) => {
    const contentType = req.headers['content-type'] || ''
    const boundaryMatch = /^multipart\/form-data;\s*boundary=(.+)$/i.exec(contentType)
    if (!boundaryMatch) {
      return reject(Object.assign(new Error('Multipart суроо форматынын мааниси туура эмес.'), { status: 400 }))
    }

    const boundaryText = boundaryMatch[1].replace(/^"|"$/g, '')
    const boundary = Buffer.from(`--${boundaryText}`)
    const chunks = []
    let received = 0

    req.on('data', (chunk) => {
      received += chunk.length
      if (received > MAX_BODY_BYTES) {
        reject(Object.assign(new Error('Сурамдын көлөмү чектен ашып кетти.'), { status: 413 }))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })

    req.on('end', () => {
      try {
        const body = Buffer.concat(chunks)
        let language = 'ky'
        let imageData = null

        let start = body.indexOf(boundary)
        while (start !== -1) {
          start += boundary.length
          if (body.subarray(start, start + 2).toString() === '--') break

          if (body.subarray(start, start + 2).toString() !== '\r\n') {
            start = body.indexOf(boundary, start)
            continue
          }
          start += 2

          const headerEnd = body.indexOf(Buffer.from('\r\n\r\n'), start)
          if (headerEnd === -1) break

          const headers = body.subarray(start, headerEnd).toString('utf8')
          const contentStart = headerEnd + 4
          const nextBoundary = body.indexOf(Buffer.concat([Buffer.from('\r\n'), boundary]), contentStart)
          if (nextBoundary === -1) break

          const content = body.subarray(contentStart, nextBoundary)

          const nameMatch = /name="([^"]+)"/.exec(headers)
          const fieldName = nameMatch?.[1]

          if (fieldName === 'language') {
            const value = content.toString('utf8').trim()
            if (['ky', 'ru', 'en'].includes(value)) language = value
          }

          if (fieldName === 'image') {
            const mimeMatch = /Content-Type:\s*(image\/png|image\/jpeg|image\/webp)/i.exec(headers)
            if (mimeMatch) {
              imageData = { mime: mimeMatch[1].toLowerCase(), binary: content }
            }
          }

          start = body.indexOf(boundary, nextBoundary)
        }

        if (!imageData?.binary.length) {
          return reject(Object.assign(new Error('PNG, JPG же WEBP форматындагы сүрөт жүктөңүз.'), { status: 400 }))
        }
        if (imageData.binary.length > MAX_IMAGE_BYTES) {
          return reject(Object.assign(new Error('Сүрөт 10 MBдан ашпашы керек.'), { status: 413 }))
        }

        resolve({
          image: `data:${imageData.mime};base64,${imageData.binary.toString('base64')}`,
          language,
        })
      } catch (error) {
        reject(error)
      }
    })
    req.on('error', reject)
  })
}

function checkRateLimit(req) {
  const now = Date.now()
  const ip = req.socket.remoteAddress || 'unknown'
  const recent = (requestsByIp.get(ip) || []).filter((stamp) => now - stamp < WINDOW_MS)
  if (recent.length >= REQUEST_LIMIT) return false
  recent.push(now)
  requestsByIp.set(ip, recent)
  return true
}

function imageInfo(dataUrl) {
  const match = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(dataUrl || '')
  if (!match) return null
  const bytes = Buffer.from(match[2], 'base64')
  if (!bytes.length || bytes.length > MAX_IMAGE_BYTES) return null
  const mime = match[1]
  const validSignature = mime === 'image/png'
    ? bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
    : mime === 'image/jpeg'
      ? bytes[0] === 0xff && bytes[1] === 0xd8 && bytes.at(-2) === 0xff && bytes.at(-1) === 0xd9
      : bytes.subarray(0, 4).toString() === 'RIFF' && bytes.subarray(8, 12).toString() === 'WEBP'
  return validSignature ? { mime, dataUrl } : null
}

async function callOpenAI(input, format) {
  if (!process.env.OPENAI_API_KEY?.trim()) {
    const error = new Error('OpenAI API ачкычы конфигурацияланган эмес (OPENAI_API_KEY бош). Башка AI провайдерди тандаңыз же OPENAI_API_KEY кошуңуз.')
    error.status = 503
    error.code = 'AI_NOT_CONFIGURED'
    throw error
  }
  let response
  try {
    response = await fetch('https://api.openai.com/v1/responses', {
      method: 'POST',
      headers: { authorization: `Bearer ${process.env.OPENAI_API_KEY}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || 'gpt-4.1-mini',
        input,
        ...(format ? { text: { format } } : {}),
        max_output_tokens: 5000,
      }),
      signal: AbortSignal.timeout(90_000),
    })
  } catch (providerError) {
    const timedOut = providerError?.name === 'TimeoutError'
    const error = new Error(timedOut
      ? 'AI API жообун 90 секунд ичинде кайтара алган жок. Кайра аракет кылыңыз.'
      : 'AI API серверине туташуу катасы. Интернет байланышын текшериңиз.')
    error.status = 502
    error.code = 'AI_PROVIDER'
    throw error
  }
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    const providerMessage = String(data.error?.message || '').slice(0, 300)
    const error = new Error(response.status === 429
      ? `AI кызматы сурамды чектеди же квота жетишсиз (HTTP 429). ${providerMessage}`.trim()
      : response.status === 401 || response.status === 403
        ? `AI API ачкычы кабыл алынган жок (HTTP ${response.status}). Сервердеги OPENAI_API_KEY ачкычын текшериңиз.`
        : `AI API суроону четке какты (HTTP ${response.status}). ${providerMessage}`.trim())
    error.status = response.status === 429 ? 429 : 502
    error.code = response.status === 429 ? 'AI_RATE_LIMIT' : response.status === 401 || response.status === 403 ? 'AI_AUTH' : 'AI_PROVIDER'
    throw error
  }
  const output = data.output_text || data.output?.flatMap((item) => item.content || []).find((part) => part.type === 'output_text')?.text
  if (!output) throw Object.assign(new Error('AI жооп берген жок. Кайра аракет кылыңыз.'), { status: 502 })
  return output
}

// ─── Gemini model fallback chain ─────────────────────────────────────────────
// Models are tried left-to-right when a request is unavailable or missing.
const GEMINI_MODEL_CHAIN = [
  'gemini-flash-latest',
  'gemini-flash-lite-latest',
  'gemini-3.5-flash-lite',
  'gemini-3.5-flash',
  'gemini-2.5-flash-lite',
]

// Known invalid / non-existent model names → silently replaced with chain[0]
const GEMINI_BAD_MODELS = new Set([
  'gemini-1.5-flash', 'gemini-2.0-flash', 'gemini-2.0-flash-lite',
  'gemini-2.5-flash', 'gemini-2.5-flash-preview', 'gemini-ultra',
  'gemini-pro-vision', 'gemini-3-flash-preview', 'gemini-3-flash', 'gemini-3',
])

function resolveGeminiModel(raw) {
  if (!raw || GEMINI_BAD_MODELS.has(raw)) return GEMINI_MODEL_CHAIN[0]
  return raw
}

// Retry delays on 503/429 per model (ms): 2s → 3s → 4s  (3 retries = 4 total attempts)
const RETRY_DELAYS_MS = [2000, 3000, 4000]
const MAX_ATTEMPTS = RETRY_DELAYS_MS.length + 1  // 4 total attempts per model

async function callGeminiModel(apiKey, modelName, promptText, mimeType, base64Data) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelName)}:generateContent`
  log('info', `Gemini → model: ${modelName}`)

  const body = JSON.stringify({
    // systemInstruction supported by all 1.5+ models
    systemInstruction: {
      parts: [{ text: 'You are an expert botanical plant-identification assistant. Identify ANY plant from the photo — common houseplants, wild plants, trees, succulents, herbs, flowers. Return ONLY valid JSON matching the requested structure exactly. Never refuse to identify; if uncertain, set recognized=false.' }],
    },
    contents: [{
      role: 'user',
      parts: [
        { text: promptText },
        // Image sent as inline base64 — no URL fetch needed
        { inlineData: { mimeType, data: base64Data } },
      ],
    }],
    generationConfig: {
      temperature: 0.1,          // low temperature for consistent structured output
      maxOutputTokens: 6000,
      // responseMimeType omitted — not all models support it; we strip markdown fences manually
    },
  })

  let response
  try {
    response = await fetch(`${endpoint}?key=${encodeURIComponent(apiKey)}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body,
      signal: AbortSignal.timeout(90_000),
    })
  } catch (fetchError) {
    const timedOut = fetchError?.name === 'TimeoutError'
    const err = new Error(timedOut
      ? `Gemini (${modelName}) жообун 90 секундда кайтара алган жок.`
      : `Gemini (${modelName}) серверине туташуу катасы: ${fetchError.message}`)
    err.status = 502
    err.code = 'AI_PROVIDER'
    throw err
  }

  return { response, modelName }
}

async function callGemini(promptText, imageDataUrl) {
  // ── 1. Key validation ────────────────────────────────────────────────────
  const apiKey = getGeminiApiKey()
  if (!apiKey) {
    log('error', 'GEMINI_API_KEY is missing or empty. Add a real key to cinema/.env.')
    const err = new Error('GEMINI_API_KEY конфигурацияланган эмес. Серверде GEMINI_API_KEY орнотуңуз.')
    err.status = 503
    err.code = 'AI_NOT_CONFIGURED'
    throw err
  }

  // ── 2. Image validation ──────────────────────────────────────────────────
  const mimeMatch = /^data:(image\/(?:png|jpeg|webp));base64,(.+)$/.exec(imageDataUrl || '')
  if (!mimeMatch) {
    throw Object.assign(new Error('Жарактуу сүрөт форматы табылган жок (PNG, JPG же WEBP болушу керек).'), { status: 400 })
  }
  const mimeType = mimeMatch[1]
  const base64Data = mimeMatch[2]

  log('info', `Gemini image: ${mimeType}, ~${Math.round(base64Data.length * 0.75 / 1024)} KB decoded`)

  // ── 3. Build model list to try ───────────────────────────────────────────
  const preferredModel = resolveGeminiModel(process.env.GEMINI_MODEL?.trim())
  // Put the preferred model first, then fill in remaining fallbacks
  const modelQueue = [
    preferredModel,
    ...GEMINI_MODEL_CHAIN.filter((m) => m !== preferredModel),
  ]

  // ── 4. Try models in order, exponential backoff on 503/429 ─────────────────
  let lastError
  for (const modelName of modelQueue) {
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      try {
        const { response } = await callGeminiModel(apiKey, modelName, promptText, mimeType, base64Data)
        const data = await response.json().catch(() => ({}))

        if (!response.ok) {
          const providerMsg = String(data.error?.message || data.error?.status || '').slice(0, 400)
          log('error', `Gemini ${modelName} → HTTP ${response.status} (attempt ${attempt}): ${providerMsg}`)

          // 503 / 429 — overloaded or rate-limited: retry with backoff, then next model
          if (response.status === 503 || response.status === 429) {
            const delayMs = RETRY_DELAYS_MS[attempt - 1]
            if (delayMs !== undefined) {
              log('warn', `Gemini ${modelName} overloaded (HTTP ${response.status}), attempt ${attempt}/${MAX_ATTEMPTS} — retrying in ${delayMs / 1000}s…`)
              await new Promise((r) => setTimeout(r, delayMs))
              continue // retry same model
            }
            // All retries exhausted for this model — try next
            const err = new Error(
              `Gemini "${modelName}" жүктөмдөн ашты. Автоматтык түрдө кийинки моделге өтүлүүдө…`
            )
            err.status = 502
            err.code = response.status === 429 ? 'AI_RATE_LIMIT' : 'AI_OVERLOADED'
            lastError = err
            break // move to next model in chain
          }

          // 401 / 403 — wrong key: fail immediately, no point retrying
          if (response.status === 401 || response.status === 403) {
            const err = new Error(`Gemini API ачкычы кабыл алынган жок (HTTP ${response.status}). GEMINI_API_KEY туура экенин текшериңиз. ${providerMsg}`.trim())
            err.status = 502
            err.code = 'AI_AUTH'
            throw err
          }

          // 404 — model doesn't exist: skip to next model immediately
          if (response.status === 404) {
            log('warn', `Gemini model "${modelName}" not found (404), trying next model in chain…`)
            const err = new Error(`Gemini модели "${modelName}" табылган жок — кийинки моделге өтүлүүдө.`)
            err.status = 404
            err.code = 'AI_MODEL_NOT_FOUND'
            lastError = err
            break // move to next model
          }

          // 400 — bad request (malformed schema or content policy)
          if (response.status === 400) {
            const err = new Error(`Gemini суроо четке кагылды (HTTP 400). ${providerMsg}`.trim())
            err.status = 502
            err.code = 'AI_BAD_REQUEST'
            throw err
          }

          // Other HTTP errors
          const err = new Error(`Gemini API (${modelName}) HTTP ${response.status}. ${providerMsg}`.trim())
          err.status = 502
          err.code = 'AI_PROVIDER'
          throw err
        }

        // ── Success ─────────────────────────────────────────────────────────
        const text = data.candidates?.[0]?.content?.parts
          ?.map((part) => part.text || '')
          .join('')
          .trim()

        if (!text) {
          const blockReason = data.candidates?.[0]?.finishReason
          const safetyRatings = data.candidates?.[0]?.safetyRatings
          log('warn', `Gemini ${modelName} returned empty text. finishReason=${blockReason}`, safetyRatings)
          if (blockReason === 'SAFETY') {
            throw Object.assign(
              new Error('Gemini коопсуздук чектөөсү иштеди. Башка сүрөт менен аракет кылыңыз.'),
              { status: 400, code: 'AI_SAFETY' },
            )
          }
          throw Object.assign(
            new Error(`Gemini API (${modelName}) бош жооп кайтарды. Кайра аракет кылыңыз.`),
            { status: 502 },
          )
        }

        // Strip markdown fences in case the model wrapped JSON in ```json ... ```
        const normalized = text
          .replace(/^```(?:json)?\s*/i, '')
          .replace(/\s*```\s*$/i, '')
          .trim()

        log('info', `Gemini ${modelName} ✅ (attempt ${attempt}) — response: ${normalized.length} chars`)
        return normalized

      } catch (err) {
        // Hard errors bubble up immediately — no retry, no next-model
        if (['AI_AUTH', 'AI_NOT_CONFIGURED',
          'AI_BAD_REQUEST', 'AI_SAFETY'].includes(err.code)) throw err
        lastError = err
        // If the loop already set up a backoff-continue above, this won't be reached.
        // If we get here via a fetch-level exception, move to the next model.
        break
      }
    }

    log('info', `Gemini: all attempts for "${modelName}" exhausted, trying next model…`)
  }

  // Every model in the chain failed — compose a user-friendly final error
  const finalMsg = lastError?.code === 'AI_RATE_LIMIT'
    ? 'Gemini API суроо лимитине жетти (429). Бир нече мүнөттөн кийин кайра аракет кылыңыз.'
    : 'Gemini AI учурда жүктөмдөн ашып жатат (503). Бул убактылуу — 30–60 секунддан кийин кайра аракет кылыңыз.'
  throw Object.assign(new Error(finalMsg), { status: 503, code: 'AI_OVERLOADED' })
}

// ─── PlantNet API (primary engine — free, no quota for <500 req/day) ─────────
// Docs: https://my.plantnet.org/doc/openapi
// Sign up at https://my.plantnet.org to get a free API key.
//
// Flow:
//   1. Decode base64 dataUrl → raw binary buffer
//   2. POST multipart/form-data to PlantNet /v2/identify/all
//   3. Map the top result → our internal plantSchema shape
//   4. If PLANTNET_API_KEY is absent or PlantNet fails → fall through to OpenAI

const PLANTNET_ENDPOINT = 'https://my-api.plantnet.org/v2/identify/all'

async function callPlantNet(imageDataUrl, language) {
  const apiKey = process.env.PLANTNET_API_KEY
  if (!apiKey) return null // key not configured → skip

  // Strip data URI prefix and decode to binary
  const match = /^data:(image\/(?:png|jpeg|webp));base64,(.+)$/.exec(imageDataUrl)
  if (!match) return null
  const mime = match[1]
  const binary = Buffer.from(match[2], 'base64')
  const ext = mime === 'image/png' ? 'png' : 'jpg'

  // Build multipart/form-data manually — no external deps
  const boundary = `----GW${Date.now().toString(16)}`
  const CRLF = '\r\n'

  // Part 1: the image file
  const headerPart = [
    `--${boundary}`,
    `Content-Disposition: form-data; name="images"; filename="plant.${ext}"`,
    `Content-Type: ${mime}`,
    '',
    '',
  ].join(CRLF)

  const footerPart = `${CRLF}--${boundary}--${CRLF}`

  const body = Buffer.concat([
    Buffer.from(headerPart, 'utf8'),
    binary,
    Buffer.from(footerPart, 'utf8'),
  ])

  log('info', `PlantNet → POST ${PLANTNET_ENDPOINT} (${Math.round(body.length / 1024)} KB)`)

  const url = new URL(PLANTNET_ENDPOINT)
  url.searchParams.set('api-key', apiKey)
  url.searchParams.set('lang', language === 'ru' ? 'ru' : language === 'ky' ? 'en' : language)
  url.searchParams.set('nb-results', '5')

  let response
  try {
    response = await fetch(url.toString(), {
      method: 'POST',
      headers: { 'content-type': `multipart/form-data; boundary=${boundary}` },
      body,
      signal: AbortSignal.timeout(30_000),
    })
  } catch (err) {
    log('warn', 'PlantNet fetch failed:', err.message)
    return null
  }

  log('info', `PlantNet ← ${response.status} ${response.statusText}`)

  if (!response.ok) {
    const text = await response.text().catch(() => '')
    log('warn', 'PlantNet error body:', text.slice(0, 300))
    return null // fall through to OpenAI
  }

  const data = await response.json().catch(() => null)
  if (!data?.results?.length) return null

  const top = data.results[0]
  const species = top.species
  const score = Number(top.score) || 0

  if (score < 0.20) {
    log('info', `PlantNet confidence too low (${score.toFixed(2)}) — falling back to OpenAI`)
    return null
  }

  // Build a minimal localized name set from PlantNet data
  const commonNames = species.commonNames || []
  const localName = commonNames[0] || species.scientificNameWithoutAuthor

  log('info', `PlantNet identified: ${species.scientificNameWithoutAuthor} (score ${score.toFixed(3)})`)

  // Return a lightweight "hint" object — OpenAI will fill care details
  return {
    scientificName: species.scientificNameWithoutAuthor,
    commonName: localName,
    confidence: score,
    genus: species.genus?.scientificNameWithoutAuthor || '',
    family: species.family?.scientificNameWithoutAuthor || '',
    allCommonNames: commonNames,
  }
}

async function handleIdentify(body) {
  const image = imageInfo(body.image)
  if (!image) throw Object.assign(new Error('PNG, JPG, JPEG же WEBP форматындагы 10 MB чейинки жарактуу сүрөт тандаңыз.'), { status: 400 })
  const language = ['ky', 'ru', 'en'].includes(body.language) ? body.language : 'ky'

  log('info', `handleIdentify — language: ${language}, image: ${Math.round(image.dataUrl.length / 1024)} KB`)

  // ── Step 1: Try PlantNet first ────────────────────────────────────────────
  const plantNetHint = await callPlantNet(image.dataUrl, language)
  let source = 'openai'

  // Build the prompt — if PlantNet gave us a name, inject it so OpenAI gives
  // a more precise report instead of guessing from scratch.
  const plantNetContext = plantNetHint
    ? `\n\nPreliminary identification from PlantNet visual API: "${plantNetHint.scientificName}" ` +
    `(common: "${plantNetHint.commonName}", family: ${plantNetHint.family}, ` +
    `visual confidence: ${(plantNetHint.confidence * 100).toFixed(0)}%). ` +
    `Use this as strong evidence but still verify from the image. ` +
    `If the image contradicts this identification, ignore it and set recognized=false.`
    : ''

  if (plantNetHint) {
    source = 'plantnet+ai'
    log('info', `PlantNet hint injected into AI prompt: ${plantNetHint.scientificName}`)
  } else {
    log('info', 'No PlantNet hint — AI will identify from image alone')
  }

  // ── Step 2: AI for full structured report ────────────────────────────────
  const prompt = `You are an expert botanical plant-identification assistant. You can identify ANY plant from a photo — common houseplants, wild plants, trees, shrubs, succulents, cacti, herbs, flowers, ferns, mosses, aquatic plants, crops, and weeds. Never refuse to identify a plant just because it is not famous.

Analyze the supplied photo carefully. Identify conservatively: if you cannot see a plant clearly, set recognized=false and confidence=0. When recognized, return the common name and every localized field separately in Kyrgyz (ky), Russian (ru), and English (en); do not mix languages in a single field. The primary language is ${language}. Use the standard Latin binomial for scientificName.${plantNetContext}

Rules:
- condition fields must describe ONLY what is actually visible in the photo. Never diagnose a disease or pest from an image alone — say "not visible" or "cannot be confirmed" when uncertain.
- For habitat, maturity time, lifespan, soil, moisture, root health, pot size — say clearly when unknown or not assessable from one photo.
- Care advice must be species-appropriate with explained reasoning. Recommend checking soil moisture rather than fixed watering intervals.
- Recovery plan: only when visible symptoms exist; otherwise state no recovery intervention is indicated.
- followUpQuestions: ask concise questions when key context (soil moisture, light, pot drainage, recent care, season) would change your recommendation.
- confidence: 0.0–1.0. Set recognized=false if confidence < 0.65 or if any required name field is empty.
- If not recognized: set every localized string to "", all arrays to [], confidence=0.`

  let raw
  const preferredProvider = (process.env.AI_PROVIDER || '').trim().toLowerCase()
  const geminiApiKey = getGeminiApiKey()
  const hasGemini = Boolean(geminiApiKey)
  const hasOpenAI = Boolean(process.env.OPENAI_API_KEY?.trim())

  if (!hasGemini && !hasOpenAI) {
    log('error', 'No AI provider configured. Set GEMINI_API_KEY or OPENAI_API_KEY in cinema/.env.')
    const error = new Error('AI кызматы серверде конфигурацияланган эмес. GEMINI_API_KEY же OPENAI_API_KEY кошуңуз.')
    error.status = 503
    error.code = 'AI_NOT_CONFIGURED'
    throw error
  }

  const tryGemini = hasGemini
  const tryOpenAI = hasOpenAI

  const openAICall = () => callOpenAI([{
    role: 'user',
    content: [{ type: 'input_text', text: prompt }, { type: 'input_image', image_url: image.dataUrl, detail: 'high' }],
  }], { type: 'json_schema', name: 'plant_identification', strict: true, schema: plantSchema })

  if (preferredProvider === 'openai' && hasOpenAI) {
    try {
      raw = await openAICall()
      source = plantNetHint ? 'plantnet+openai' : 'openai'
    } catch (openAIError) {
      // Don't fall back if key is missing or rate-limited — surface the real error
      if (!hasGemini || openAIError.code === 'AI_RATE_LIMIT' || openAIError.code === 'AI_NOT_CONFIGURED') throw openAIError
      log('warn', `OpenAI failed, falling back to Gemini: ${openAIError.message}`)
      raw = await callGemini(`${prompt}\n\nReturn JSON matching this exact structure: ${JSON.stringify(plantSchema)}`, image.dataUrl)
      source = plantNetHint ? 'plantnet+gemini' : 'gemini'
    }
  } else if (hasGemini) {
    try {
      raw = await callGemini(`${prompt}\n\nReturn JSON matching this exact structure: ${JSON.stringify(plantSchema)}`, image.dataUrl)
      source = plantNetHint ? 'plantnet+gemini' : 'gemini'
    } catch (geminiError) {
      // Don't fall back if key is missing or rate-limited — surface the real error
      if (!hasOpenAI || geminiError.code === 'AI_RATE_LIMIT' || geminiError.code === 'AI_NOT_CONFIGURED') throw geminiError
      log('warn', `Gemini failed, falling back to OpenAI: ${geminiError.message}`)
      raw = await openAICall()
      source = plantNetHint ? 'plantnet+openai' : 'openai'
    }
  } else if (hasOpenAI) {
    raw = await openAICall()
    source = plantNetHint ? 'plantnet+openai' : 'openai'
  } else {
    const error = new Error(preferredProvider === 'gemini'
      ? 'GEMINI_API_KEY конфигураланган эмес же бош.'
      : 'AI API ачкычы конфигурацияланган эмес.')
    error.status = 503
    error.code = 'AI_NOT_CONFIGURED'
    throw error
  }

  let result
  try { result = JSON.parse(raw) } catch { throw Object.assign(new Error('AI жыйынтыгын окуу мүмкүн болгон жок. Кайра аракет кылыңыз.'), { status: 502 }) }

  result.confidence = Math.max(0, Math.min(1, Number(result.confidence) || 0))
  if (result.confidence < 0.65 || !result.names?.ky || !result.names?.ru || !result.names?.en) {
    result.recognized = false
  }

  // Boost confidence if PlantNet agreed with OpenAI on the same genus
  if (plantNetHint && result.recognized) {
    const oGenus = result.scientificName?.split(' ')[0]?.toLowerCase() || ''
    const pGenus = plantNetHint.genus?.toLowerCase() || ''
    if (oGenus && pGenus && oGenus === pGenus) {
      result.confidence = Math.min(1, result.confidence + 0.07)
      log('info', `Confidence boosted (genus match): ${result.confidence.toFixed(3)}`)
    }
  }

  result._source = source
  log('info', `handleIdentify done — recognized: ${result.recognized}, confidence: ${result.confidence.toFixed(3)}, source: ${source}`)
  return result
}

async function handleQuestion(body) {
  const { question, language, plant, history } = body
  if (typeof question !== 'string' || !question.trim() || question.length > 800) {
    throw Object.assign(new Error('Суроону 1–800 белгинин ичинде жазыңыз.'), { status: 400 })
  }
  if (!plant || typeof plant !== 'object' || typeof plant.scientificName !== 'string') {
    throw Object.assign(new Error('Адегенде өсүмдүктү сүрөттөн таанытыңыз.'), { status: 400 })
  }
  const targetLanguage = ['ky', 'ru', 'en'].includes(language) ? language : 'ky'
  const languageName = { ky: 'Kyrgyz', ru: 'Russian', en: 'English' }[targetLanguage]
  const safeHistory = Array.isArray(history) ? history.slice(-8).map((entry) => `${entry.role === 'assistant' ? 'Assistant' : 'User'}: ${String(entry.text || '').slice(0, 800)}`).join('\n') : ''
  const text = await callOpenAI([{
    role: 'user',
    content: `Answer the user's plant-care question only in ${languageName}. Do not mix languages. Be careful and say when information is uncertain. Stay focused on safe plant care.\nPlant identification: ${JSON.stringify(plant).slice(0, 5000)}\nRecent conversation:\n${safeHistory}\nQuestion: ${question.trim()}`,
  }])
  return { answer: text }
}

// Schema for a lightweight catalog card — faster/cheaper than the full scan schema
const catalogCardSchema = {
  type: 'object',
  properties: {
    id: { type: 'string' },
    scientificName: { type: 'string' },
    names: localizedText,
    category: localizedText,
    description: localizedText,
    water: localizedText,
    light: localizedText,
    soil: localizedText,
    leaves: localizedText,
    roots: localizedText,
    flowering: localizedText,
    care: localizedText,
    temperature: { type: 'string' },
    humidity: { type: 'string' },
    tags: {
      type: 'object',
      properties: {
        ky: { type: 'array', items: { type: 'string' } },
        ru: { type: 'array', items: { type: 'string' } },
        en: { type: 'array', items: { type: 'string' } },
      },
      required: ['ky', 'ru', 'en'],
      additionalProperties: false,
    },
  },
  required: ['id', 'scientificName', 'names', 'category', 'description',
    'water', 'light', 'soil', 'leaves', 'roots', 'flowering',
    'care', 'temperature', 'humidity', 'tags'],
  additionalProperties: false,
}

const searchResultSchema = {
  type: 'object',
  properties: {
    plants: { type: 'array', items: catalogCardSchema, minItems: 0, maxItems: 6 },
  },
  required: ['plants'],
  additionalProperties: false,
}

async function handleSearch(body) {
  const rawQuery = typeof body.query === 'string' ? body.query.trim() : ''
  if (!rawQuery || rawQuery.length > 300) {
    throw Object.assign(new Error('Суроо 1–300 белгинин ичинде болушу керек.'), { status: 400 })
  }
  const language = ['ky', 'ru', 'en'].includes(body.language) ? body.language : 'ky'
  const langName = { ky: 'Kyrgyz', ru: 'Russian', en: 'English' }[language]

  const prompt = `You are a botanical expert for a plant encyclopedia platform.
The user searched for: "${rawQuery}"
UI language: ${langName} (${language})

Return up to 4 real plant species that best match this search query.
The query may be a plant name (in any language or Latin), a symptom
("yellow leaves", "листья желтеют", "жалбырак сарыгат"), a care topic
("полив", "топурак", "тень"), or a plant characteristic.

For each plant fill every field in all three languages (ky, ru, en).
Generate a short unique slug for the id field (Latin genus-species, lowercase, hyphens).
Make description 1–2 informative sentences.
Make soil, leaves, roots, flowering, care concise but useful.
temperature example: "18–26°C". humidity example: "40–60%".
If fewer than 4 plants are genuinely relevant, return only those.
Never invent fictional plants.`

  const raw = await callOpenAI(
    [{ role: 'user', content: prompt }],
    { type: 'json_schema', name: 'plant_search', strict: true, schema: searchResultSchema },
  )

  let result
  try { result = JSON.parse(raw) } catch {
    throw Object.assign(new Error('AI жыйынтыгын окуу мүмкүн болгон жок.'), { status: 502 })
  }

  // Stamp each AI card so the client can distinguish it from local plants
  result.plants = (result.plants || []).map((p) => ({ ...p, _aiGenerated: true, image: null }))
  return result
}

const ALLOWED_POST_URLS = ['/api/plant/identify', '/api/plant/ask', '/api/plant/search']

const server = http.createServer(async (req, res) => {
  // ── CORS preflight (OPTIONS) ────────────────────────────────────────────
  setCorsHeaders(req, res)
  if (req.method === 'OPTIONS') {
    res.writeHead(204)
    res.end()
    return
  }

  // ── Health check ────────────────────────────────────────────────────────
  if (req.method === 'GET' && req.url === '/api/health') {
    const hasGemini = Boolean(getGeminiApiKey())
    const hasOpenAI = Boolean(process.env.OPENAI_API_KEY?.trim())
    return send(res, 200, {
      ok: true,
      port: PORT,
      time: new Date().toISOString(),
      provider: process.env.AI_PROVIDER || (hasGemini ? 'gemini' : 'openai'),
      gemini: hasGemini,
      openai: hasOpenAI,
      plantnet: !!process.env.PLANTNET_API_KEY,
    })
  }

  // ── Route guard ─────────────────────────────────────────────────────────
  if (req.method !== 'POST' || !ALLOWED_POST_URLS.includes(req.url)) {
    return send(res, 404, { error: 'Дарек табылган жок.' })
  }

  // ── Rate limit ──────────────────────────────────────────────────────────
  if (!checkRateLimit(req)) {
    return send(res, 429, { error: 'Сурамдар өтө көп. Бир аздан кийин кайра аракет кылыңыз.' })
  }

  log('info', `→ ${req.method} ${req.url} | IP: ${req.socket.remoteAddress} | Content-Length: ${req.headers['content-length'] || '?'} bytes`)

  try {
    const isMultipart = (req.headers['content-type'] || '').startsWith('multipart/form-data')
    const body = isMultipart ? await readMultipart(req) : await readJson(req)
    let result
    if (req.url === '/api/plant/identify') result = await handleIdentify(body)
    else if (req.url === '/api/plant/ask') result = await handleQuestion(body)
    else result = await handleSearch(body)
    log('info', `← 200 OK ${req.url}`)
    send(res, 200, result)
  } catch (error) {
    log('error', `← ${error.status || 500} ${req.url} — ${error.message}`)
    send(res, error.status || 500, {
      error: error.status ? error.message : 'Серверде ката кетти. Кийин кайра аракет кылыңыз.',
      ...(error.code ? { code: error.code } : {}),
    })
  }
})

server.on('error', async (error) => {
  if (error.code !== 'EADDRINUSE') throw error

  try {
    const response = await fetch(`http://127.0.0.1:${PORT}/api/health`, {
      signal: AbortSignal.timeout(2000),
    })
    if (response.ok) {
      log('warn', `API server is already running on port ${PORT}. Reusing the existing process.`)
      process.exit(0)
      return
    }
  } catch {
    // The port is occupied, but it is not the GreenWorld API.
  }

  log('error', `Port ${PORT} is already in use by another process. Stop that process or set API_PORT in .env.`)
  process.exit(1)
})

server.listen(PORT, '0.0.0.0', () => {
  const geminiKey = getGeminiApiKey()
  const provider = (process.env.AI_PROVIDER || '').trim().toLowerCase() || (geminiKey ? 'gemini' : 'openai')
  const hasGemini = Boolean(geminiKey)
  const hasOpenAI = Boolean(process.env.OPENAI_API_KEY?.trim())
  const geminiModel = resolveGeminiModel(process.env.GEMINI_MODEL?.trim())
  const keyStatus = hasGemini
    ? '✅ configured'
    : '❌ MISSING — set GEMINI_API_KEY in .env'

  log('info', `─────────────────────────────────────────────`)
  log('info', `🌿 Green World API server running`)
  log('info', `   Local:      http://localhost:${PORT}`)
  log('info', `   Health:     http://localhost:${PORT}/api/health`)
  log('info', `   .env:       ${envPath}`)
  log('info', `   Provider:   ${provider}`)
  log('info', `   Gemini:     ${keyStatus}`)
  log('info', `   GeminiMdl:  ${geminiModel} (chain: ${GEMINI_MODEL_CHAIN.join(' → ')})`)
  log('info', `   OpenAI:     ${hasOpenAI ? '✅ configured' : '⬜ not set (optional if Gemini is active)'}`)
  log('info', `   PlantNet:   ${process.env.PLANTNET_API_KEY ? '✅ configured' : '⬜ not set (optional)'}`)
  log('info', `─────────────────────────────────────────────`)

  if (!hasGemini && !hasOpenAI) {
    log('error', '🚨 No AI provider configured! Set GEMINI_API_KEY or OPENAI_API_KEY in .env')
  }
})
