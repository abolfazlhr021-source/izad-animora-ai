import test from 'node:test';
import assert from 'node:assert/strict';
import { generateCloudflare, submitHorde, pollHorde } from '../src/providers.js';

test('decodes Cloudflare Workers AI base64 image output', async () => {
  const result = await generateCloudflare({ run: async () => ({ image: 'AQID' }) }, 'a cat');
  assert.deepEqual([...result.bytes], [1, 2, 3]);
  assert.equal(result.provider, 'cloudflare-workers-ai');
  assert.equal(result.contentType, 'image/jpeg');
});

test('submits an asynchronous AI Horde request with a client agent', async () => {
  let request;
  const result = await submitHorde('a mountain', {
    apiKey: 'test-key',
    fetchImpl: async (url, init) => {
      request = { url, init };
      return Response.json({ id: 'horde-123' }, { status: 202 });
    }
  });
  assert.equal(result.requestId, 'horde-123');
  assert.match(request.url, /generate\/async$/);
  assert.equal(request.init.headers.apikey, 'test-key');
  assert.match(request.init.headers['Client-Agent'], /^IZAD-Animora-AI:/);
  assert.equal(JSON.parse(request.init.body).prompt, 'a mountain');
});

test('does not request the image payload while AI Horde is still queued', async () => {
  let calls = 0;
  const result = await pollHorde('horde-123', {
    fetchImpl: async () => { calls++; return Response.json({ done: false, wait_time: 30 }); }
  });
  assert.equal(result.status, 'pending');
  assert.equal(calls, 1);
});

test('downloads a completed AI Horde image and returns its bytes', async () => {
  let calls = 0;
  const result = await pollHorde('horde-123', {
    fetchImpl: async (url) => {
      calls++;
      if (String(url).includes('/check/')) return Response.json({ done: true });
      if (String(url).includes('/status/')) return Response.json({ generations: [{ img: 'https://images.example.test/result.webp', model: 'test-model' }] });
      return new Response(new Uint8Array([4, 5, 6]), { headers: { 'content-type': 'image/webp' } });
    }
  });
  assert.equal(result.status, 'complete');
  assert.deepEqual([...result.bytes], [4, 5, 6]);
  assert.equal(result.contentType, 'image/webp');
  assert.equal(result.model, 'test-model');
  assert.equal(calls, 3);
});

test('decodes AI Horde base64 WebP image payload without fetching an arbitrary URL', async () => {
  let calls = 0;
  const result = await pollHorde('horde-123', {
    fetchImpl: async (url) => {
      calls++;
      if (String(url).includes('/check/')) return Response.json({ done: true });
      if (String(url).includes('/status/')) return Response.json({ generations: [{ img: 'BAUG', model: 'test-model' }] });
      throw new Error('must not fetch image data as a URL');
    }
  });
  assert.equal(result.status, 'complete');
  assert.equal(result.contentType, 'image/webp');
  assert.deepEqual([...result.bytes], [4, 5, 6]);
  assert.equal(calls, 2);
});
