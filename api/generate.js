"use strict";

const referenceEmbeddingsData = require("./reference-embeddings.json");

const MIN_PROMPT_LENGTH = 10;
const MAX_PROMPT_LENGTH = 300;
const DEFAULT_FAST_MODEL = "@cf/black-forest-labs/flux-1-schnell";
const DEFAULT_QUALITY_MODEL = "@cf/black-forest-labs/flux-2-klein-9b";
const DEFAULT_EMBEDDING_MODEL = "@cf/google/embeddinggemma-2";
const UPSTREAM_TIMEOUT_MS = 28000;
const EMBEDDING_TIMEOUT_MS = 10000;
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_MAX_REQUESTS = 5;
const MAX_CACHE_ENTRIES = 50;

// Empirically calibrated cosine bounds for 4:3 @cf/google/embeddinggemma-2 pairs
const COSINE_FLOOR = 0.64;
const COSINE_CEILING = 0.89;

const referenceEmbeddings = referenceEmbeddingsData?.embeddings || {};
const rateLimitStore = new Map();
const responseCache = new Map();

const segmenter =
  typeof Intl.Segmenter === "function"
    ? new Intl.Segmenter(undefined, { granularity: "grapheme" })
    : null;

function countCharacters(value) {
  return segmenter
    ? Array.from(segmenter.segment(value)).length
    : Array.from(value).length;
}

function getClientIp(req) {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.length > 0) {
    return forwarded.split(",")[0].trim();
  }
  return req.socket?.remoteAddress || "unknown";
}

function isRateLimited(ip) {
  const now = Date.now();
  const timestamps = (rateLimitStore.get(ip) || []).filter(
    (time) => now - time < RATE_LIMIT_WINDOW_MS,
  );

  if (timestamps.length >= RATE_LIMIT_MAX_REQUESTS) {
    rateLimitStore.set(ip, timestamps);
    return true;
  }

  timestamps.push(now);
  rateLimitStore.set(ip, timestamps);
  return false;
}

function parseRequestBody(req) {
  if (!req.body) return null;
  if (typeof req.body === "object") return req.body;
  if (typeof req.body === "string") {
    try {
      return JSON.parse(req.body);
    } catch {
      return null;
    }
  }
  return null;
}

function setCacheEntry(key, value) {
  if (responseCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = responseCache.keys().next().value;
    responseCache.delete(oldestKey);
  }
  responseCache.set(key, value);
}

function stripQuotes(value) {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function resolveModelConfig(rawTier) {
  const tier = rawTier === "quality" ? "quality" : "fast";

  if (tier === "quality") {
    const model =
      stripQuotes(process.env.CLOUDFLARE_QUALITY_MODEL || "") ||
      DEFAULT_QUALITY_MODEL;
    return { tier, model, useMultipart: true };
  }

  const model =
    stripQuotes(
      process.env.CLOUDFLARE_FAST_MODEL ||
        process.env.CLOUDFLARE_IMAGE_MODEL ||
        "",
    ) || DEFAULT_FAST_MODEL;
  return { tier, model, useMultipart: model.includes("flux-2") };
}

function computeCosineSimilarity(vecA, vecB) {
  if (
    !Array.isArray(vecA) ||
    !Array.isArray(vecB) ||
    vecA.length === 0 ||
    vecA.length !== vecB.length
  ) {
    return null;
  }

  let dot = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < vecA.length; i += 1) {
    const a = vecA[i];
    const b = vecB[i];
    dot += a * b;
    normA += a * a;
    normB += b * b;
  }

  const denominator = Math.sqrt(normA) * Math.sqrt(normB);
  if (!Number.isFinite(denominator) || denominator <= 0) {
    return null;
  }

  const cosine = dot / denominator;
  return Number.isFinite(cosine) ? cosine : null;
}

function calibrateCosineToPercent(cosine) {
  if (typeof cosine !== "number" || !Number.isFinite(cosine)) {
    return null;
  }

  const normalized =
    ((cosine - COSINE_FLOOR) / (COSINE_CEILING - COSINE_FLOOR)) * 100;
  const clamped = Math.max(0, Math.min(100, normalized));
  return Number.isFinite(clamped) ? Math.round(clamped) : null;
}

async function computeSemanticScore(
  accountId,
  apiToken,
  referenceId,
  generatedImageUrl,
) {
  const refVector = referenceEmbeddings[referenceId];
  if (!Array.isArray(refVector) || refVector.length === 0) {
    return null;
  }

  const embeddingModel =
    stripQuotes(process.env.CLOUDFLARE_EMBEDDING_MODEL || "") ||
    DEFAULT_EMBEDDING_MODEL;
  const endpoint = `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${embeddingModel}`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), EMBEDDING_TIMEOUT_MS);

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messages: [
          [
            {
              role: "user",
              content: [
                {
                  type: "image_url",
                  image_url: { url: generatedImageUrl },
                },
              ],
            },
          ],
        ],
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      return null;
    }

    const data = await response.json().catch(() => null);
    const genVector = data?.result?.data?.[0]?.embedding;
    const cosine = computeCosineSimilarity(refVector, genVector);

    return calibrateCosineToPercent(cosine);
  } catch {
    return null;
  } finally {
    clearTimeout(timeoutId);
  }
}

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed. Use POST." });
  }

  const apiToken = stripQuotes(
    process.env.CLOUDFLARE_API_TOKEN || process.env.IMAGE_API_KEY || "",
  );
  const accountId = stripQuotes(process.env.CLOUDFLARE_ACCOUNT_ID || "");

  if (
    !apiToken ||
    apiToken === "paste_your_cloudflare_api_token_here" ||
    apiToken === "paste_your_google_ai_studio_api_key_here"
  ) {
    return res.status(500).json({
      error:
        "CLOUDFLARE_API_TOKEN (or IMAGE_API_KEY) is not configured. Add it in .env.local or Vercel Environment Variables.",
    });
  }

  if (
    !accountId ||
    accountId === "paste_your_cloudflare_account_id_here" ||
    !/^[a-f0-9]{32}$/i.test(accountId)
  ) {
    return res.status(500).json({
      error:
        "CLOUDFLARE_ACCOUNT_ID is missing or invalid. Add your 32-character Cloudflare Account ID in .env.local or Vercel Environment Variables.",
    });
  }

  const body = parseRequestBody(req);
  if (!body || typeof body.prompt !== "string") {
    return res.status(400).json({ error: "Missing or invalid prompt." });
  }

  const prompt = body.prompt.trim();
  const promptLength = countCharacters(prompt);

  if (promptLength < MIN_PROMPT_LENGTH || promptLength > MAX_PROMPT_LENGTH) {
    return res.status(400).json({
      error: `Prompt must be between ${MIN_PROMPT_LENGTH} and ${MAX_PROMPT_LENGTH} characters.`,
    });
  }

  const referenceId =
    typeof body.referenceId === "string"
      ? body.referenceId.trim().slice(0, 64)
      : "default";

  const modelConfig = resolveModelConfig(body.modelTier);
  const cacheKey = `${referenceId}::${modelConfig.tier}::${prompt.toLowerCase()}`;

  if (responseCache.has(cacheKey)) {
    const cachedEntry = responseCache.get(cacheKey);
    return res.status(200).json({
      imageUrl: cachedEntry.imageUrl,
      semanticScore: cachedEntry.semanticScore,
      modelTier: modelConfig.tier,
      cached: true,
    });
  }

  const clientIp = getClientIp(req);
  if (isRateLimited(clientIp)) {
    return res.status(429).json({
      error: "Too many requests. Please wait a minute before trying again.",
    });
  }

  const endpoint = `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${modelConfig.model}`;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);

  try {
    let fetchOptions;

    if (modelConfig.useMultipart) {
      const formData = new FormData();
      formData.append("prompt", prompt);
      formData.append("width", "1024");
      formData.append("height", "768");

      fetchOptions = {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiToken}`,
        },
        body: formData,
        signal: controller.signal,
      };
    } else {
      fetchOptions = {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          prompt,
          steps: 4,
        }),
        signal: controller.signal,
      };
    }

    const upstreamResponse = await fetch(endpoint, fetchOptions);
    const contentType = upstreamResponse.headers.get("content-type") || "";

    if (!upstreamResponse.ok) {
      const errorData = contentType.includes("application/json")
        ? await upstreamResponse.json().catch(() => null)
        : null;

      if (upstreamResponse.status === 429) {
        const providerMsg = errorData?.errors?.[0]?.message;
        const retryAfter = upstreamResponse.headers.get("retry-after");
        if (retryAfter) {
          res.setHeader("Retry-After", retryAfter);
        }
        return res.status(429).json({
          error:
            providerMsg ||
            "Cloudflare Workers AI rate limit reached. Wait a moment and try again.",
        });
      }

      if (upstreamResponse.status === 401 || upstreamResponse.status === 403) {
        return res.status(500).json({
          error:
            "Cloudflare rejected the API token or Account ID. Check CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID.",
        });
      }

      if (upstreamResponse.status === 400) {
        const providerMsg = errorData?.errors?.[0]?.message;
        return res.status(400).json({
          error:
            providerMsg ||
            "The prompt could not be processed. Try rephrasing it.",
        });
      }

      return res.status(502).json({
        error: "Cloudflare Workers AI returned an error. Try again shortly.",
      });
    }

    let imageUrl = "";

    if (contentType.startsWith("image/")) {
      const arrayBuffer = await upstreamResponse.arrayBuffer();
      const base64 = Buffer.from(arrayBuffer).toString("base64");
      const mimeType = contentType.split(";")[0].trim();
      imageUrl = `data:${mimeType};base64,${base64}`;
    } else {
      const upstreamData = await upstreamResponse.json().catch(() => null);
      const base64 = upstreamData?.result?.image;

      if (typeof base64 !== "string" || base64.length === 0) {
        return res.status(502).json({
          error:
            "The model did not return an image for this prompt. Try describing the scene more clearly.",
        });
      }

      imageUrl = base64.startsWith("data:image/")
        ? base64
        : `data:image/jpeg;base64,${base64}`;
    }

    const semanticScore = await computeSemanticScore(
      accountId,
      apiToken,
      referenceId,
      imageUrl,
    );

    setCacheEntry(cacheKey, { imageUrl, semanticScore });

    return res.status(200).json({
      imageUrl,
      semanticScore,
      modelTier: modelConfig.tier,
      cached: false,
    });
  } catch (error) {
    if (error && error.name === "AbortError") {
      return res.status(504).json({
        error: "Image generation timed out. Please try again.",
      });
    }

    return res.status(502).json({
      error: "Failed to reach Cloudflare Workers AI.",
    });
  } finally {
    clearTimeout(timeoutId);
  }
};
