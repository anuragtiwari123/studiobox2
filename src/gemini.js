const GEMINI_URL = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';
const MAX_PROMPT_CHARS = 50000;
const MAX_MEDIA_BYTES = 15 * 1024 * 1024;
const MAX_BASE64_CHARS = Math.ceil(MAX_MEDIA_BYTES / 3) * 4;
const MAX_REQUEST_BYTES = 22 * 1024 * 1024;
const BASE64_PATTERN = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;
const MEDIA_TYPE_PATTERN = /^(audio|video)\/[a-z0-9][a-z0-9.+-]{0,126}$/i;

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store'
    }
  });
}

async function readJsonBody(request) {
  if (!request.body) return { error: 'The request body must contain valid JSON.', status: 400 };
  const reader = request.body.getReader();
  const chunks = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > MAX_REQUEST_BYTES) {
        await reader.cancel();
        return { error: 'The request is too large. Audio and video files must be 15 MB or smaller.', status: 413 };
      }
      chunks.push(value);
    }
  } catch {
    return { error: 'Could not read the request body. Please try again.', status: 400 };
  } finally {
    reader.releaseLock();
  }

  const bytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }

  try {
    return { payload: JSON.parse(new TextDecoder().decode(bytes)) };
  } catch {
    return { error: 'The request body must contain valid JSON.', status: 400 };
  }
}

function validFileData(fileData) {
  if (fileData === null || fileData === undefined) return true;
  if (!fileData || typeof fileData !== 'object' || Array.isArray(fileData)) return false;
  if (typeof fileData.mimeType !== 'string' || !MEDIA_TYPE_PATTERN.test(fileData.mimeType)) return false;
  if (typeof fileData.data !== 'string' || fileData.data.length === 0 || fileData.data.length > MAX_BASE64_CHARS) return false;
  if (!BASE64_PATTERN.test(fileData.data)) return false;

  const padding = fileData.data.endsWith('==') ? 2 : fileData.data.endsWith('=') ? 1 : 0;
  const decodedSize = Math.floor(fileData.data.length * 3 / 4) - padding;
  return decodedSize <= MAX_MEDIA_BYTES;
}

export async function onRequestPost({ request, env }) {
  const contentType = request.headers.get('content-type') || '';
  if (!contentType.toLowerCase().includes('application/json')) {
    return jsonResponse({ error: 'Send this request as JSON.' }, 415);
  }

  const contentLength = Number(request.headers.get('content-length'));
  if (Number.isFinite(contentLength) && contentLength > MAX_REQUEST_BYTES) {
    return jsonResponse({ error: 'The request is too large. Audio and video files must be 15 MB or smaller.' }, 413);
  }

  const parsedBody = await readJsonBody(request);
  if (parsedBody.error) return jsonResponse({ error: parsedBody.error }, parsedBody.status);
  const payload = parsedBody.payload;

  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return jsonResponse({ error: 'The request body must be a JSON object.' }, 400);
  }
  if (typeof payload.prompt !== 'string' || !payload.prompt.trim()) {
    return jsonResponse({ error: 'Enter a prompt before requesting Gemini.' }, 400);
  }
  if (payload.prompt.length > MAX_PROMPT_CHARS) {
    return jsonResponse({ error: `Prompts must be ${MAX_PROMPT_CHARS.toLocaleString()} characters or shorter.` }, 413);
  }
  if (!validFileData(payload.fileData)) {
    return jsonResponse({ error: 'The attached media is invalid. Use a supported audio or video file up to 15 MB.' }, 400);
  }

  const apiKey = env && env.GEMINI_API_KEY;
  if (!apiKey) {
    return jsonResponse({ error: 'StudioBox AI is not configured yet. The site owner must add the GEMINI_API_KEY secret to the Cloudflare Worker.' }, 503);
  }

  const parts = [{ text: payload.prompt.trim() }];
  if (payload.fileData) {
    parts.push({
      inline_data: {
        mime_type: payload.fileData.mimeType,
        data: payload.fileData.data
      }
    });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 55000);
  try {
    const response = await fetch(GEMINI_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey
      },
      body: JSON.stringify({ contents: [{ role: 'user', parts }] }),
      signal: controller.signal
    });

    if (!response.ok) {
      if (response.status === 429) {
        return jsonResponse({ error: 'Gemini is temporarily rate-limited or over quota. Please try again later.' }, 429);
      }
      if (response.status === 400) {
        return jsonResponse({ error: 'Gemini could not process this input. Check the media format or try a shorter prompt.' }, 422);
      }
      if (response.status === 401 || response.status === 403) {
        return jsonResponse({ error: 'StudioBox AI configuration failed. The site owner should check GEMINI_API_KEY and its Gemini API access.' }, 503);
      }
      return jsonResponse({ error: `Gemini could not complete the request (HTTP ${response.status}). Please try again later.` }, 502);
    }

    let result;
    try {
      result = await response.json();
    } catch {
      return jsonResponse({ error: 'Gemini returned an unreadable response. Please try again.' }, 502);
    }
    const text = result?.candidates?.[0]?.content?.parts
      ?.map(part => typeof part.text === 'string' ? part.text : '')
      .join('\n')
      .trim();
    if (!text) {
      return jsonResponse({ error: 'Gemini did not return text for this request. Try rephrasing it.' }, 422);
    }

    return jsonResponse({ text });
  } catch (error) {
    if (error.name === 'AbortError') {
      return jsonResponse({ error: 'The Gemini request timed out. Please try again.' }, 504);
    }
    return jsonResponse({ error: 'Could not reach Gemini. Check your connection and try again.' }, 502);
  } finally {
    clearTimeout(timeout);
  }
}
