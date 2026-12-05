const test = require('node:test');
const assert = require('node:assert/strict');
const { readFile } = require('node:fs/promises');
const path = require('node:path');

async function loadFunction() {
  const source = await readFile(path.join(__dirname, '..', '..', 'src', 'gemini.js'), 'utf8');
  const moduleUrl = `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;
  return import(moduleUrl);
}

function makeRequest(body) {
  return new Request('https://studiobox.example/api/gemini', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
}

test('Gemini function reports a clear configuration error when the secret is missing', async () => {
  const { onRequestPost } = await loadFunction();
  const response = await onRequestPost({ request: makeRequest({ prompt: 'Summarize this' }), env: {} });

  assert.equal(response.status, 503);
  assert.match((await response.json()).error, /GEMINI_API_KEY/);
});

test('Gemini function validates the prompt and media payload', async () => {
  const { onRequestPost } = await loadFunction();
  const missingPrompt = await onRequestPost({ request: makeRequest({ prompt: ' ' }), env: { GEMINI_API_KEY: 'test-secret' } });
  const invalidMedia = await onRequestPost({
    request: makeRequest({ prompt: 'Transcribe this', fileData: { mimeType: 'text/plain', data: 'aGVsbG8=' } }),
    env: { GEMINI_API_KEY: 'test-secret' }
  });

  assert.equal(missingPrompt.status, 400);
  assert.equal(invalidMedia.status, 400);
});

test('Gemini function forwards prompt and media using the server-side secret', async () => {
  const { onRequestPost } = await loadFunction();
  const originalFetch = global.fetch;
  let upstreamRequest;
  global.fetch = async (url, options) => {
    upstreamRequest = { url, options };
    return new Response(JSON.stringify({
      candidates: [{ content: { parts: [{ text: 'Recognized words' }] } }]
    }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  };

  try {
    const response = await onRequestPost({
      request: makeRequest({
        prompt: 'Transcribe this',
        fileData: { mimeType: 'audio/mpeg', data: 'aGVsbG8=' }
      }),
      env: { GEMINI_API_KEY: 'server-only-secret' }
    });
    const result = await response.json();
    const upstreamBody = JSON.parse(upstreamRequest.options.body);

    assert.equal(response.status, 200);
    assert.deepEqual(result, { text: 'Recognized words' });
    assert.equal(upstreamRequest.url, 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent');
    assert.equal(upstreamRequest.options.headers['x-goog-api-key'], 'server-only-secret');
    assert.deepEqual(upstreamBody.contents[0].parts[1].inline_data, {
      mime_type: 'audio/mpeg',
      data: 'aGVsbG8='
    });
    assert.doesNotMatch(JSON.stringify(result), /server-only-secret/);
  } finally {
    global.fetch = originalFetch;
  }
});

test('Gemini function returns a clear quota error without forwarding provider details', async () => {
  const { onRequestPost } = await loadFunction();
  const originalFetch = global.fetch;
  global.fetch = async () => new Response(JSON.stringify({
    error: { message: 'Sensitive provider response' }
  }), { status: 429, headers: { 'Content-Type': 'application/json' } });

  try {
    const response = await onRequestPost({
      request: makeRequest({ prompt: 'Generate ideas' }),
      env: { GEMINI_API_KEY: 'server-only-secret' }
    });
    const result = await response.json();

    assert.equal(response.status, 429);
    assert.match(result.error, /rate-limited or over quota/i);
    assert.doesNotMatch(JSON.stringify(result), /Sensitive provider response|server-only-secret/);
  } finally {
    global.fetch = originalFetch;
  }
});
