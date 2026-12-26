const CLOUDFLARE_MODEL = '@cf/black-forest-labs/flux-1-schnell';
const HORDE_API = 'https://aihorde.net/api/v2';
const CLIENT_AGENT = 'IZAD-Animora-AI:0.1:https://github.com/abolfazlhr021-source/izad-animora-ai';

export async function generateCloudflare(ai, prompt) {
  const result = await ai.run(CLOUDFLARE_MODEL, { prompt });
  if (!result || typeof result.image !== 'string' || !result.image) {
    throw new Error('Cloudflare AI returned no image');
  }
  const binary = atob(result.image);
  const bytes = Uint8Array.from(binary, character => character.charCodeAt(0));
  return { bytes, provider: 'cloudflare-workers-ai', model: CLOUDFLARE_MODEL, contentType: 'image/jpeg' };
}

function hordeHeaders(apiKey) {
  return { apikey: apiKey || '0000000000', 'Client-Agent': CLIENT_AGENT };
}

export async function submitHorde(prompt, { apiKey, fetchImpl = fetch } = {}) {
  const response = await fetchImpl(`${HORDE_API}/generate/async`, {
    method: 'POST',
    headers: { ...hordeHeaders(apiKey), 'content-type': 'application/json' },
    body: JSON.stringify({
      prompt,
      params: { n: 1, width: 512, height: 512, steps: 20, cfg_scale: 7, sampler_name: 'k_euler' },
      nsfw: false,
      censor_nsfw: true,
      slow_workers: true
    })
  });
  if (!response.ok) throw new Error(`AI Horde submission failed (${response.status})`);
  const payload = await response.json();
  if (typeof payload.id !== 'string' || !payload.id) throw new Error('AI Horde returned no request ID');
  return { requestId: payload.id };
}

export async function pollHorde(requestId, { apiKey, fetchImpl = fetch } = {}) {
  if (typeof requestId !== 'string' || !/^[a-zA-Z0-9-]{8,80}$/.test(requestId)) {
    throw new Error('Invalid AI Horde request ID');
  }
  const headers = hordeHeaders(apiKey);
  const checkResponse = await fetchImpl(`${HORDE_API}/generate/check/${encodeURIComponent(requestId)}`, { headers });
  if (!checkResponse.ok) throw new Error(`AI Horde status check failed (${checkResponse.status})`);
  const check = await checkResponse.json();
  if (!check.done) return { status: 'pending', waitTime: Number(check.wait_time || 0), queuePosition: Number(check.queue_position || 0) };

  const statusResponse = await fetchImpl(`${HORDE_API}/generate/status/${encodeURIComponent(requestId)}`, { headers });
  if (!statusResponse.ok) throw new Error(`AI Horde result lookup failed (${statusResponse.status})`);
  const status = await statusResponse.json();
  const imageData = status.generations?.[0]?.img;
  if (typeof imageData !== 'string' || !imageData) throw new Error('AI Horde completed without an image');
  // AI Horde v2 returns the generated image as base64-encoded WebP.
  const prefix = 'data:image/webp;base64,';
  const base64 = imageData.startsWith(prefix) ? imageData.slice(prefix.length) : imageData;
  if (base64.length > 16 * 1024 * 1024 || !/^[A-Za-z0-9+/]+={0,2}$/.test(base64) || base64.length % 4 !== 0) {
    throw new Error('AI Horde image payload is invalid or too large');
  }
  const binary = atob(base64);
  const bytes = Uint8Array.from(binary, character => character.charCodeAt(0));
  if (!bytes.length || bytes.length > 12 * 1024 * 1024) throw new Error('AI Horde image size is invalid');
  return { status: 'complete', bytes, contentType: 'image/webp', model: String(status.generations?.[0]?.model || 'AI Horde') };
}
