/** heiGu-dsh host — TS mirror of lib/index.js. */
/**
 * heiGu-dsh — Host half.
 *
 * Registers HTTP routes on the dsh webServer for the browser client to call
 * via same-origin fetch:
 *   POST /heiGu-dsh/delete         { sessionId, path, hostId? }        → delete one file or dir (recursive)
 *   POST /heiGu-dsh/delete-batch   { sessionId, paths[], hostId? }     → delete many, per-path
 *   POST /heiGu-dsh/clear-folder   { sessionId, path, hostId? }        → delete ALL contents of a dir, keep the dir
 *
 * Each path is resolved to an absolute host path through workspaceFiles
 * (scopeOf → stat), then removed with node:fs (unlink for files, rm -rf for
 * directories). Mirrors the dsh-session-delete pattern (HTTP route + same-origin
 * fetch) instead of relying on the Typert gateway exposing a Remote namespace.
 */
import { readdir, rm, stat, unlink } from 'node:fs/promises';
import { readFileSync, writeFileSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { createHash, createHmac } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';

/** Collect and parse a JSON request body; empty body -> {}, invalid JSON -> null. */
function readJsonBody(req) {
  return new Promise((resolve) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      if (chunks.length === 0) { resolve({}); return; }
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); }
      catch { resolve(null); }
    });
    req.on('error', () => resolve(null));
  });
}

function sendJson(res, status, value) {
  const body = JSON.stringify(value);
  res.writeHead(status, {
    'content-type': 'application/json',
    'content-length': Buffer.byteLength(body),
  });
  res.end(body);
}

/**
 * Resolve one {sessionId, path, hostId} location to an absolute host path WITHOUT
 * workspaceFiles.stat (stat is file-only and throws "is a directory" for directories).
 * The client always sends an absolute workspace path (the file-tree entry.path); we
 * validate it against the Session's authorized roots (scope.roots[].rootDir) and use it
 * directly. Relative paths are joined onto the first authorized root. Uniform for files+dirs.
 */
async function resolveAbsolute(ctx, body) {
  const files = ctx.workspaceFiles;
  if (files === undefined) return { error: 'workspaceFiles service unavailable' };
  let scope;
  try { scope = await files.scopeOf(body.sessionId); }
  catch (e) { return { error: e instanceof Error ? e.message : String(e) }; }
  if (scope === undefined) return { error: 'Session has no authorized workspace scope' };

  // Authorized root directories: scope.roots is [{ host, rootDir, displayPath }, ...].
  const roots = (scope.roots ?? [])
    .map(r => (typeof r === 'string' ? r : r && r.rootDir))
    .filter(p => typeof p === 'string' && p.length > 0);

  let abs = String(body.path);
  if (!abs.startsWith('/') && !/^[A-Za-z]:[/\\]/.test(abs)) {
    if (roots.length === 0) return { error: 'no authorized root to resolve relative path' };
    const root = roots[0];
    abs = root.endsWith('/') ? root + abs : root + '/' + abs;
  }
  const within = roots.some(r => abs === r || abs.startsWith(r.endsWith('/') ? r : r + '/'));
  if (!within) return { error: `path is outside the authorized workspace scope: ${abs}` };
  return { absolutePath: abs };
}

/** Remove one absolute path: rm -rf for directories, unlink for files. */
async function removePath(absolutePath) {
  const info = await stat(absolutePath);
  if (info.isDirectory()) await rm(absolutePath, { recursive: true, force: true });
  else await unlink(absolutePath);
}

/** Delete a single file or directory (recursive). */
async function deleteOne(ctx, body) {
  const resolved = await resolveAbsolute(ctx, body);
  if (resolved.error) return { ok: false, error: resolved.error };
  try { await removePath(resolved.absolutePath); return { ok: true }; }
  catch (e) { return { ok: false, error: e instanceof Error ? e.message : String(e) }; }
}

/** Delete many paths; report per-path failures without aborting the whole batch. */
async function deleteBatch(ctx, body) {
  const paths = body.paths;
  if (!Array.isArray(paths) || paths.length === 0) return { ok: false, error: 'paths must be a non-empty array' };
  let deleted = 0;
  const failed = [];
  for (const path of paths) {
    const resolved = await resolveAbsolute(ctx, { ...body, path });
    if (resolved.error) { failed.push({ path, error: resolved.error }); continue; }
    try { await removePath(resolved.absolutePath); deleted++; }
    catch (e) { failed.push({ path, error: e instanceof Error ? e.message : String(e) }); }
  }
  return { ok: deleted > 0 || failed.length === 0, deleted, failed };
}

/** Delete every entry inside a directory (recursive), keeping the directory itself. */
async function clearFolder(ctx, body) {
  const resolved = await resolveAbsolute(ctx, body);
  if (resolved.error) return { ok: false, error: resolved.error };
  const dir = resolved.absolutePath;
  let entries;
  try { entries = await readdir(dir); }
  catch (e) { return { ok: false, error: e instanceof Error ? e.message : String(e) }; }
  let deleted = 0;
  const failed = [];
  for (const name of entries) {
    const child = dir.endsWith('/') ? dir + name : `${dir}/${name}`;
    try { await removePath(child); deleted++; }
    catch (e) { failed.push({ path: child, error: e instanceof Error ? e.message : String(e) }); }
  }
  return { ok: deleted > 0 || failed.length === 0, deleted, failed };
}

/**
 * Speech-to-text: receive base64-encoded audio from the client's microphone,
 * forward to SiliconFlow's SenseVoice (cloud, ~2s), return text.
 *
 * Body: { sessionId, audio: "<base64>", format?: "webm"|"wav"|"ogg", language?: "zh" }
 * Returns: { ok: true, text: "...", language: "zh", sttTime: 0.9, source: "siliconflow" }
 *
 * Cloud only — no local whisper fallback (K40 local model was ~5-8s per call).
 * Key source: env SILICONFLOW_API_KEY, or the .siliconflow_key file next to this lib.
 */
function readKeyFile(name) {
  try { return readFileSync(join(import.meta.dirname, '..', name), 'utf8').trim(); }
  catch { return null; }
}

const STT_CONFIG_PATH = join(import.meta.dirname, '..', 'stt-config.json');
const STT_DEFAULTS = {
  provider: 'siliconflow',
  apiBase: 'https://api.siliconflow.cn/v1',
  model: 'Qwen/Qwen3-ASR-1.7B',
  language: 'zh',
  tencentSecretId: '',
  tencentSecretKey: '',
  tencentRegion: 'ap-guangzhou',
};

function readSttConfig() {
  let raw = null;
  try { raw = JSON.parse(readFileSync(STT_CONFIG_PATH, 'utf8')); } catch {}
  const cfg = { ...STT_DEFAULTS, ...(raw && typeof raw === 'object' ? raw : {}) };
  if (raw === null) {
    // one-time migration from the legacy key file
    const legacy = readKeyFile('.siliconflow_key');
    if (legacy) cfg.apiKey = legacy;
  }
  return cfg;
}

function writeSttConfig(cfg) {
  writeFileSync(STT_CONFIG_PATH, JSON.stringify(cfg, null, 2), 'utf8');
}

function sttStatus(cfg) {
  const envKey = cfg.provider === 'dashscope' ? process.env.DASHSCOPE_API_KEY : process.env.SILICONFLOW_API_KEY;
  const key = cfg.apiKey || envKey || '';
  return {
    provider: cfg.provider,
    apiBase: cfg.apiBase,
    model: cfg.model,
    language: cfg.language,
    hasKey: !!key,
    keyTail: key ? key.slice(-4) : '',
    hasTencentId: !!cfg.tencentSecretId,
    tencentIdTail: cfg.tencentSecretId ? String(cfg.tencentSecretId).slice(-4) : '',
    hasTencentKey: !!cfg.tencentSecretKey,
    tencentRegion: cfg.tencentRegion || 'ap-guangzhou',
  };
}

function buildMultipart(audioBuf, ext, model, language) {
  const boundary = '----HeiGuSTT' + Date.now().toString(36);
  const parts = [];
  parts.push(`--${boundary}\r\nContent-Disposition: form-data; name="model"\r\n\r\n${model}\r\n`);
  if (language && language !== 'auto') {
    parts.push(`--${boundary}\r\nContent-Disposition: form-data; name="language"\r\n\r\n${language}\r\n`);
  }
  parts.push(`--${boundary}\r\nContent-Disposition: form-data; name="response_format"\r\n\r\njson\r\n`);
  parts.push(`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="audio.${ext}"\r\nContent-Type: audio/${ext}\r\n\r\n`);
  const head = Buffer.from(parts.join(''));
  const tail = Buffer.from(`\r\n--${boundary}--\r\n`);
  return { payload: Buffer.concat([head, audioBuf, tail]), boundary };
}

async function callSttApi(url, key, payload, boundary, source) {
  const t0 = Date.now();
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${key}`, 'Content-Type': `multipart/form-data; boundary=${boundary}` },
      body: payload,
    });
    const sttTime = (Date.now() - t0) / 1000;
    if (!res.ok) {
      const err = await res.text();
      return { ok: false, error: `${source} ${res.status}: ${err.slice(0, 200)}` };
    }
    const data = await res.json();
    return { ok: true, text: (data.text || '').trim(), sttTime: Math.round(sttTime * 100) / 100, source };
  } catch (e) {
    return { ok: false, error: `${source} fetch failed: ${e.message}` };
  }
}

/* ---- Tencent Cloud ASR: SentenceRecognition (free 5000 calls / month) ---- */
function sha256hex(str) { return createHash('sha256').update(str).digest('hex'); }
function hmac256(key, str) { return createHmac('sha256', key).update(str).digest(); }

function tencentEngine(language) {
  if (language === 'en') return '16k_en';
  if (language === 'ja') return '16k_ja';
  if (language === 'ko') return '16k_ko';
  if (language === 'yue') return '16k_yue';
  return '16k_zh';
}

/** Convert any webm/ogg/etc. audio to 16k mono wav (Tencent SentenceRecognition wants wav or a short whitelist). */
function toWavBytes(audioBuf, ext) {
  if (ext === 'wav') return audioBuf;
  const tmpIn = join(tmpdir(), `heigu-tt-${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`);
  const tmpOut = tmpIn.replace(/\.[a-z0-9]+$/i, '') + '.wav';
  try {
    writeFileSync(tmpIn, audioBuf);
    execFileSync('ffmpeg', ['-y', '-i', tmpIn, '-ar', '16000', '-ac', '1', '-f', 'wav', tmpOut], { stdio: 'ignore', timeout: 20000 });
    return readFileSync(tmpOut);
  } catch (e) {
    return null; // conversion failed — caller must fail loudly, not send webm as wav
  } finally {
    try { unlinkSync(tmpIn); } catch {}
    try { unlinkSync(tmpOut); } catch {}
  }
}

async function transcribeTencent(cfg, audioBuf, format, language) {
  const secretId = cfg.tencentSecretId || process.env.TENCENT_SECRET_ID || '';
  const secretKey = cfg.tencentSecretKey || process.env.TENCENT_SECRET_KEY || '';
  if (!secretId || !secretKey) return { ok: false, error: 'Tencent SecretId/SecretKey not configured (Settings → 语音转写)' };

  const wav = toWavBytes(audioBuf, format);
  if (!wav) return { ok: false, error: 'tencent: audio → wav conversion failed (ffmpeg)' };

  const payload = {
    ProjectId: 0,
    SubServiceType: 2,
    EngSerViceType: tencentEngine(language),
    SourceType: 1,
    VoiceFormat: 'wav',
    Data: wav.toString('base64'),
    DataLen: wav.length,
  };
  const body = JSON.stringify(payload);
  const timestamp = Math.floor(Date.now() / 1000);
  const date = new Date(timestamp * 1000).toISOString().slice(0, 10);
  const host = 'asr.tencentcloudapi.com';
  const contentType = 'application/json; charset=utf-8';
  const signedHeaders = 'content-type;host';
  const hashedPayload = sha256hex(body);
  const canonicalRequest = 'POST\n/\n\ncontent-type:' + contentType + '\nhost:' + host + '\n\n' + signedHeaders + '\n' + hashedPayload;
  const credentialScope = date + '/asr/tc3_request';
  const stringToSign = 'TC3-HMAC-SHA256\n' + timestamp + '\n' + credentialScope + '\n' + sha256hex(canonicalRequest);
  const kDate = hmac256('TC3' + secretKey, date);
  const kService = hmac256(kDate, 'asr');
  const kSigning = hmac256(kService, 'tc3_request');
  const signature = createHmac('sha256', kSigning).update(stringToSign).digest('hex');
  const authorization = 'TC3-HMAC-SHA256 Credential=' + secretId + '/' + credentialScope + ', SignedHeaders=' + signedHeaders + ', Signature=' + signature;

  const t0 = Date.now();
  try {
    const res = await fetch('https://' + host, {
      method: 'POST',
      headers: {
        'Content-Type': contentType,
        'Host': host,
        'X-TC-Action': 'SentenceRecognition',
        'X-TC-Timestamp': String(timestamp),
        'X-TC-Version': '2019-06-14',
        'X-TC-Region': cfg.tencentRegion || 'ap-guangzhou',
        'Authorization': authorization,
      },
      body,
    });
    const sttTime = (Date.now() - t0) / 1000;
    const data = await res.json();
    const resp = data && data.Response;
    if (!resp) return { ok: false, error: 'tencent: bad response ' + JSON.stringify(data).slice(0, 200) };
    if (resp.Error) return { ok: false, error: 'tencent ' + resp.Error.Code + ': ' + resp.Error.Message };
    return { ok: true, text: (resp.Result || '').trim(), sttTime: Math.round(sttTime * 100) / 100, source: 'tencent' };
  } catch (e) {
    return { ok: false, error: 'tencent fetch failed: ' + e.message };
  }
}

/* ---- Alibaba Cloud DashScope ASR: qwen3-asr-flash (OpenAI-compatible chat/completions with input_audio) ---- */
async function transcribeDashscope(cfg, audioBuf, format, language) {
  const key = cfg.apiKey || process.env.DASHSCOPE_API_KEY || '';
  if (!key) return { ok: false, error: 'no DashScope API key configured (Settings → 语音转写)' };

  // qwen3-asr-flash takes a Data URI; send 16k mono wav for max compatibility.
  const wav = toWavBytes(audioBuf, format);
  if (!wav) return { ok: false, error: 'dashscope: audio → wav conversion failed (ffmpeg)' };
  const dataUri = 'data:audio/wav;base64,' + wav.toString('base64');
  const model = cfg.model || 'qwen3-asr-flash';
  const base = (cfg.apiBase || 'https://dashscope.aliyuncs.com/compatible-mode/v1').replace(/\/+$/, '');
  const url = base + '/chat/completions';

  const body = {
    model,
    messages: [{ role: 'user', content: [{ type: 'input_audio', input_audio: { data: dataUri } }] }],
    stream: false,
    asr_options: { enable_itn: false },
  };
  if (language && language !== 'auto') body.asr_options.language = language;

  const t0 = Date.now();
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Authorization': 'Bearer ' + key, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const sttTime = (Date.now() - t0) / 1000;
    const data = await res.json();
    if (!res.ok) {
      return { ok: false, error: 'dashscope ' + res.status + ': ' + JSON.stringify(data).slice(0, 200) };
    }
    const msg = data && data.choices && data.choices[0] && data.choices[0].message;
    let text = '';
    if (msg && typeof msg.content === 'string') text = msg.content;
    else if (msg && Array.isArray(msg.content)) text = msg.content.map((p) => p.text || '').join('');
    return { ok: true, text: text.trim(), sttTime: Math.round(sttTime * 100) / 100, source: 'dashscope' };
  } catch (e) {
    return { ok: false, error: 'dashscope fetch failed: ' + e.message };
  }
}

async function transcribeAudio(body) {
  const cfg = readSttConfig();
  const { audio, format = 'webm' } = body;
  const language = body.language && body.language !== 'auto' ? body.language : cfg.language;
  if (typeof audio !== 'string' || audio.length === 0) return { ok: false, error: 'audio field missing' };

  let audioBuf;
  try { audioBuf = Buffer.from(audio, 'base64'); }
  catch { return { ok: false, error: 'invalid base64 audio' }; }
  if (audioBuf.length === 0) return { ok: false, error: 'empty audio' };

  const ext = ['webm', 'wav', 'ogg', 'mp3', 'm4a', 'flac', 'mp4', 'mpeg', 'mpga'].includes(format) ? format : 'webm';

  if (cfg.provider === 'dashscope') {
    const dsResult = await transcribeDashscope(cfg, audioBuf, ext, language);
    if (dsResult.ok) return { ...dsResult, language };
    return dsResult;
  }

  if (cfg.provider === 'tencent') {
    const tcResult = await transcribeTencent(cfg, audioBuf, ext, language);
    if (tcResult.ok) return { ...tcResult, language };
    return tcResult;
  }

  const key = cfg.apiKey || process.env.SILICONFLOW_API_KEY;
  if (!key) return { ok: false, error: 'no API key configured (Settings → 语音转写)' };

  const url = String(cfg.apiBase).replace(/\/+$/, '') + '/audio/transcriptions';
  const { payload, boundary } = buildMultipart(audioBuf, ext, cfg.model, language);
  const result = await callSttApi(url, key, payload, boundary, cfg.provider || 'siliconflow');
  if (result.ok) return { ...result, language };
  return result;
}

/** Tiny synthetic WAV (0.6s 440Hz tone) used by the settings-page "test" button. */
function makeTestWav(seconds = 0.6, sampleRate = 16000) {
  const n = Math.floor(seconds * sampleRate);
  const buf = Buffer.alloc(44 + n * 2);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVE', 8);
  buf.write('fmt ', 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22); buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34);
  buf.write('data', 36); buf.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) buf.writeInt16LE(Math.round(Math.sin(2 * Math.PI * 440 * i / sampleRate) * 8000), 44 + i * 2);
  return buf;
}

async function testSttConfig() {
  const cfg = readSttConfig();
  const wav = makeTestWav(0.6);
  if (cfg.provider === 'dashscope') return transcribeDashscope(cfg, wav, 'wav', cfg.language);
  if (cfg.provider === 'tencent') return transcribeTencent(cfg, wav, 'wav', cfg.language);
  const key = cfg.apiKey || process.env.SILICONFLOW_API_KEY;
  if (!key) return { ok: false, error: 'no API key configured' };
  const url = String(cfg.apiBase).replace(/\/+$/, '') + '/audio/transcriptions';
  const { payload, boundary } = buildMultipart(wav, 'wav', cfg.model, cfg.language);
  return callSttApi(url, key, payload, boundary, cfg.provider || 'siliconflow');
}

export default {
  name: 'heiGu-dsh',
  inject: ['webServer', 'workspaceFiles'],
  apply(ctx) {
    const route = (path, handler) => ctx.webServer.register({ kind: 'exact', path, handler });

    ctx.effect(() => [
      route('/heiGu-dsh/delete', async (req, res) => {
        const body = await readJsonBody(req);
        if (body === null || typeof body.sessionId !== 'string' || body.sessionId === '' || typeof body.path !== 'string') {
          sendJson(res, 400, { ok: false, error: 'bad-args' }); return;
        }
        sendJson(res, 200, await deleteOne(ctx, body));
      }),
      route('/heiGu-dsh/delete-batch', async (req, res) => {
        const body = await readJsonBody(req);
        if (body === null || typeof body.sessionId !== 'string' || body.sessionId === '' || !Array.isArray(body.paths)) {
          sendJson(res, 400, { ok: false, error: 'bad-args' }); return;
        }
        sendJson(res, 200, await deleteBatch(ctx, body));
      }),
      route('/heiGu-dsh/clear-folder', async (req, res) => {
        const body = await readJsonBody(req);
        if (body === null || typeof body.sessionId !== 'string' || body.sessionId === '' || typeof body.path !== 'string') {
          sendJson(res, 400, { ok: false, error: 'bad-args' }); return;
        }
        sendJson(res, 200, await clearFolder(ctx, body));
      }),
      route('/heiGu-dsh/stt', async (req, res) => {
        const body = await readJsonBody(req);
        if (body === null || typeof body.audio !== 'string') {
          sendJson(res, 400, { ok: false, error: 'bad-args: need { audio: "<base64>" }' }); return;
        }
        const result = await transcribeAudio(body);
        sendJson(res, result.ok ? 200 : 500, result);
      }),
      route('/heiGu-dsh/stt-config', async (req, res) => {
        const body = await readJsonBody(req);
        if (body === null) { sendJson(res, 400, { ok: false, error: 'bad-args' }); return; }
        const action = typeof body.action === 'string' ? body.action : 'get';
        const cfg = readSttConfig();
        if (action === 'get') { sendJson(res, 200, { ok: true, ...sttStatus(cfg) }); return; }
        if (action === 'save') {
          const next = { ...cfg };
          if (typeof body.provider === 'string' && body.provider.trim()) next.provider = body.provider.trim();
          if (typeof body.apiBase === 'string' && body.apiBase.trim()) next.apiBase = body.apiBase.trim();
          if (typeof body.model === 'string' && body.model.trim()) next.model = body.model.trim();
          if (typeof body.language === 'string' && body.language.trim()) next.language = body.language.trim();
          if (typeof body.apiKey === 'string' && body.apiKey.trim()) next.apiKey = body.apiKey.trim();
          if (typeof body.tencentSecretId === 'string' && body.tencentSecretId.trim()) next.tencentSecretId = body.tencentSecretId.trim();
          if (typeof body.tencentSecretKey === 'string' && body.tencentSecretKey.trim()) next.tencentSecretKey = body.tencentSecretKey.trim();
          if (typeof body.tencentRegion === 'string' && body.tencentRegion.trim()) next.tencentRegion = body.tencentRegion.trim();
          if (body.clearKey === true) {
            delete next.apiKey;
            delete next.tencentSecretId;
            delete next.tencentSecretKey;
            try { unlinkSync(join(import.meta.dirname, '..', '.siliconflow_key')); } catch {}
          }
          writeSttConfig(next);
          sendJson(res, 200, { ok: true, ...sttStatus(next) });
          return;
        }
        if (action === 'test') { sendJson(res, 200, await testSttConfig()); return; }
        sendJson(res, 400, { ok: false, error: 'unknown action: ' + action });
      }),
    ], 'heiGu: /heiGu-dsh/* routes');
  },
};
