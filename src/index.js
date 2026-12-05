import { onRequestPost } from './gemini.js';

function methodNotAllowed() {
  return new Response(JSON.stringify({ error: 'Use POST for this endpoint.' }), {
    status: 405,
    headers: {
      'Allow': 'POST',
      'Cache-Control': 'no-store',
      'Content-Type': 'application/json; charset=utf-8'
    }
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/api/gemini') {
      if (request.method !== 'POST') return methodNotAllowed();
      return onRequestPost({ request, env });
    }

    return env.ASSETS.fetch(request);
  }
};
