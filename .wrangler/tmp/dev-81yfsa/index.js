var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// src/gemini.js
var GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent";
var MAX_PROMPT_CHARS = 5e4;
var MAX_MEDIA_BYTES = 15 * 1024 * 1024;
var MAX_BASE64_CHARS = Math.ceil(MAX_MEDIA_BYTES / 3) * 4;
var MAX_REQUEST_BYTES = 22 * 1024 * 1024;
var BASE64_PATTERN = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;
var MEDIA_TYPE_PATTERN = /^(audio|video)\/[a-z0-9][a-z0-9.+-]{0,126}$/i;
function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    }
  });
}
__name(jsonResponse, "jsonResponse");
async function readJsonBody(request) {
  if (!request.body) return { error: "The request body must contain valid JSON.", status: 400 };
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
        return { error: "The request is too large. Audio and video files must be 15 MB or smaller.", status: 413 };
      }
      chunks.push(value);
    }
  } catch {
    return { error: "Could not read the request body. Please try again.", status: 400 };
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
    return { error: "The request body must contain valid JSON.", status: 400 };
  }
}
__name(readJsonBody, "readJsonBody");
function validFileData(fileData) {
  if (fileData === null || fileData === void 0) return true;
  if (!fileData || typeof fileData !== "object" || Array.isArray(fileData)) return false;
  if (typeof fileData.mimeType !== "string" || !MEDIA_TYPE_PATTERN.test(fileData.mimeType)) return false;
  if (typeof fileData.data !== "string" || fileData.data.length === 0 || fileData.data.length > MAX_BASE64_CHARS) return false;
  if (!BASE64_PATTERN.test(fileData.data)) return false;
  const padding = fileData.data.endsWith("==") ? 2 : fileData.data.endsWith("=") ? 1 : 0;
  const decodedSize = Math.floor(fileData.data.length * 3 / 4) - padding;
  return decodedSize <= MAX_MEDIA_BYTES;
}
__name(validFileData, "validFileData");
async function onRequestPost({ request, env }) {
  const contentType = request.headers.get("content-type") || "";
  if (!contentType.toLowerCase().includes("application/json")) {
    return jsonResponse({ error: "Send this request as JSON." }, 415);
  }
  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > MAX_REQUEST_BYTES) {
    return jsonResponse({ error: "The request is too large. Audio and video files must be 15 MB or smaller." }, 413);
  }
  const parsedBody = await readJsonBody(request);
  if (parsedBody.error) return jsonResponse({ error: parsedBody.error }, parsedBody.status);
  const payload = parsedBody.payload;
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return jsonResponse({ error: "The request body must be a JSON object." }, 400);
  }
  if (typeof payload.prompt !== "string" || !payload.prompt.trim()) {
    return jsonResponse({ error: "Enter a prompt before requesting Gemini." }, 400);
  }
  if (payload.prompt.length > MAX_PROMPT_CHARS) {
    return jsonResponse({ error: `Prompts must be ${MAX_PROMPT_CHARS.toLocaleString()} characters or shorter.` }, 413);
  }
  if (!validFileData(payload.fileData)) {
    return jsonResponse({ error: "The attached media is invalid. Use a supported audio or video file up to 15 MB." }, 400);
  }
  const apiKey = env && env.GEMINI_API_KEY;
  if (!apiKey) {
    return jsonResponse({ error: "StudioBox AI is not configured yet. The site owner must add the GEMINI_API_KEY secret to the Cloudflare Worker." }, 503);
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
  const timeout = setTimeout(() => controller.abort(), 55e3);
  try {
    const response = await fetch(GEMINI_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey
      },
      body: JSON.stringify({ contents: [{ role: "user", parts }] }),
      signal: controller.signal
    });
    if (!response.ok) {
      if (response.status === 429) {
        return jsonResponse({ error: "Gemini is temporarily rate-limited or over quota. Please try again later." }, 429);
      }
      if (response.status === 400) {
        return jsonResponse({ error: "Gemini could not process this input. Check the media format or try a shorter prompt." }, 422);
      }
      if (response.status === 401 || response.status === 403) {
        return jsonResponse({ error: "StudioBox AI configuration failed. The site owner should check GEMINI_API_KEY and its Gemini API access." }, 503);
      }
      return jsonResponse({ error: `Gemini could not complete the request (HTTP ${response.status}). Please try again later.` }, 502);
    }
    let result;
    try {
      result = await response.json();
    } catch {
      return jsonResponse({ error: "Gemini returned an unreadable response. Please try again." }, 502);
    }
    const text = result?.candidates?.[0]?.content?.parts?.map((part) => typeof part.text === "string" ? part.text : "").join("\n").trim();
    if (!text) {
      return jsonResponse({ error: "Gemini did not return text for this request. Try rephrasing it." }, 422);
    }
    return jsonResponse({ text });
  } catch (error) {
    if (error.name === "AbortError") {
      return jsonResponse({ error: "The Gemini request timed out. Please try again." }, 504);
    }
    return jsonResponse({ error: "Could not reach Gemini. Check your connection and try again." }, 502);
  } finally {
    clearTimeout(timeout);
  }
}
__name(onRequestPost, "onRequestPost");

// src/index.js
function methodNotAllowed() {
  return new Response(JSON.stringify({ error: "Use POST for this endpoint." }), {
    status: 405,
    headers: {
      "Allow": "POST",
      "Cache-Control": "no-store",
      "Content-Type": "application/json; charset=utf-8"
    }
  });
}
__name(methodNotAllowed, "methodNotAllowed");
var src_default = {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/gemini") {
      if (request.method !== "POST") return methodNotAllowed();
      return onRequestPost({ request, env });
    }
    return env.ASSETS.fetch(request);
  }
};

// C:/Users/Anurag Tiwari/AppData/Local/npm-cache/_npx/d77349f55c2be1c0/node_modules/wrangler/templates/middleware/middleware-ensure-req-body-drained.ts
var drainBody = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } finally {
    try {
      if (request.body !== null && !request.bodyUsed) {
        const reader = request.body.getReader();
        while (!(await reader.read()).done) {
        }
      }
    } catch (e) {
      console.error("Failed to drain the unused request body.", e);
    }
  }
}, "drainBody");
var middleware_ensure_req_body_drained_default = drainBody;

// C:/Users/Anurag Tiwari/AppData/Local/npm-cache/_npx/d77349f55c2be1c0/node_modules/wrangler/templates/middleware/middleware-miniflare3-json-error.ts
function reduceError(e) {
  return {
    name: e?.name,
    message: e?.message ?? String(e),
    stack: e?.stack,
    cause: e?.cause === void 0 ? void 0 : reduceError(e.cause)
  };
}
__name(reduceError, "reduceError");
var jsonError = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } catch (e) {
    const error = reduceError(e);
    const body = JSON.stringify(error);
    const headers = {
      "Content-Type": "application/json",
      "MF-Experimental-Error-Stack": "true"
    };
    const encoded = encodeURIComponent(body);
    if (encoded.length <= 8192) {
      headers["MF-Experimental-Error-Stack-Payload"] = encoded;
    }
    return new Response(body, { status: 500, headers });
  }
}, "jsonError");
var middleware_miniflare3_json_error_default = jsonError;

// .wrangler/tmp/bundle-2GmhMH/middleware-insertion-facade.js
var __INTERNAL_WRANGLER_MIDDLEWARE__ = [
  middleware_ensure_req_body_drained_default,
  middleware_miniflare3_json_error_default
];
var middleware_insertion_facade_default = src_default;

// C:/Users/Anurag Tiwari/AppData/Local/npm-cache/_npx/d77349f55c2be1c0/node_modules/wrangler/templates/middleware/common.ts
var __facade_middleware__ = [];
function __facade_register__(...args) {
  __facade_middleware__.push(...args.flat());
}
__name(__facade_register__, "__facade_register__");
function __facade_invokeChain__(request, env, ctx, dispatch, middlewareChain) {
  const [head, ...tail] = middlewareChain;
  const middlewareCtx = {
    dispatch,
    next(newRequest, newEnv) {
      return __facade_invokeChain__(newRequest, newEnv, ctx, dispatch, tail);
    }
  };
  return head(request, env, ctx, middlewareCtx);
}
__name(__facade_invokeChain__, "__facade_invokeChain__");
function __facade_invoke__(request, env, ctx, dispatch, finalMiddleware) {
  return __facade_invokeChain__(request, env, ctx, dispatch, [
    ...__facade_middleware__,
    finalMiddleware
  ]);
}
__name(__facade_invoke__, "__facade_invoke__");

// .wrangler/tmp/bundle-2GmhMH/middleware-loader.entry.ts
var __Facade_ScheduledController__ = class ___Facade_ScheduledController__ {
  constructor(scheduledTime, cron, noRetry) {
    this.scheduledTime = scheduledTime;
    this.cron = cron;
    this.#noRetry = noRetry;
  }
  scheduledTime;
  cron;
  static {
    __name(this, "__Facade_ScheduledController__");
  }
  #noRetry;
  noRetry() {
    if (!(this instanceof ___Facade_ScheduledController__)) {
      throw new TypeError("Illegal invocation");
    }
    this.#noRetry();
  }
};
function wrapExportedHandler(worker) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return worker;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  const fetchDispatcher = /* @__PURE__ */ __name(function(request, env, ctx) {
    if (worker.fetch === void 0) {
      throw new Error("Handler does not export a fetch() function.");
    }
    return worker.fetch(request, env, ctx);
  }, "fetchDispatcher");
  return {
    ...worker,
    fetch(request, env, ctx) {
      const dispatcher = /* @__PURE__ */ __name(function(type, init) {
        if (type === "scheduled" && worker.scheduled !== void 0) {
          const controller = new __Facade_ScheduledController__(
            Date.now(),
            init.cron ?? "",
            () => {
            }
          );
          return worker.scheduled(controller, env, ctx);
        }
      }, "dispatcher");
      return __facade_invoke__(request, env, ctx, dispatcher, fetchDispatcher);
    }
  };
}
__name(wrapExportedHandler, "wrapExportedHandler");
function wrapWorkerEntrypoint(klass) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return klass;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  return class extends klass {
    #fetchDispatcher = /* @__PURE__ */ __name((request, env, ctx) => {
      this.env = env;
      this.ctx = ctx;
      if (super.fetch === void 0) {
        throw new Error("Entrypoint class does not define a fetch() function.");
      }
      return super.fetch(request);
    }, "#fetchDispatcher");
    #dispatcher = /* @__PURE__ */ __name((type, init) => {
      if (type === "scheduled" && super.scheduled !== void 0) {
        const controller = new __Facade_ScheduledController__(
          Date.now(),
          init.cron ?? "",
          () => {
          }
        );
        return super.scheduled(controller);
      }
    }, "#dispatcher");
    fetch(request) {
      return __facade_invoke__(
        request,
        this.env,
        this.ctx,
        this.#dispatcher,
        this.#fetchDispatcher
      );
    }
  };
}
__name(wrapWorkerEntrypoint, "wrapWorkerEntrypoint");
var WRAPPED_ENTRY;
if (typeof middleware_insertion_facade_default === "object") {
  WRAPPED_ENTRY = wrapExportedHandler(middleware_insertion_facade_default);
} else if (typeof middleware_insertion_facade_default === "function") {
  WRAPPED_ENTRY = wrapWorkerEntrypoint(middleware_insertion_facade_default);
}
var middleware_loader_entry_default = WRAPPED_ENTRY;
export {
  __INTERNAL_WRANGLER_MIDDLEWARE__,
  middleware_loader_entry_default as default
};
//# sourceMappingURL=index.js.map
