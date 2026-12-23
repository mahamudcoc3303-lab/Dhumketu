import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildUploadPayload,
  executeUploadWithFallback,
  stripDataUrlPrefix
} from './uploadHelper';

test('stripDataUrlPrefix strips base64 header without regex backtracking', () => {
  assert.equal(stripDataUrlPrefix('data:application/pdf;base64,JVBERi0='), 'JVBERi0=');
  assert.equal(stripDataUrlPrefix('JVBERi0='), 'JVBERi0=');
});

test('buildUploadPayload omits empty logo and includes non-empty logo', () => {
  const withoutLogo = buildUploadPayload('tok', { title: 'a.pdf', data: 'abc', logo: '' });
  assert.equal('logo' in withoutLogo, false);

  const withLogo = buildUploadPayload('tok', {
    title: 'a.pdf',
    data: 'abc',
    logo: 'data:image/png;base64,AA=='
  });
  assert.equal(withLogo.logo, 'data:image/png;base64,AA==');
});

test('executeUploadWithFallback falls back to fetch when XHR fails with network error', async () => {
  let fetchCalled = 0;
  const res = await executeUploadWithFallback(
    { title: 'a.pdf', data: 'abc' },
    'tok',
    async () => {
      throw new Error('XHR network error');
    },
    async (bodyStr) => {
      fetchCalled++;
      const parsed = JSON.parse(bodyStr);
      assert.equal(parsed.title, 'a.pdf');
      return { ok: true, id: '123' };
    }
  );
  assert.equal(fetchCalled, 1);
  assert.deepEqual(res, { ok: true, id: '123' });
});

test('executeUploadWithFallback retries without logo if server rejects payload with logo', async () => {
  const bodies: Record<string, string>[] = [];
  const res = await executeUploadWithFallback(
    { title: 'a.pdf', data: 'abc', logo: 'data:image/png;base64,AA==' },
    'tok',
    async () => {
      throw new Error('XHR network error');
    },
    async (bodyStr) => {
      const parsed = JSON.parse(bodyStr);
      bodies.push(parsed);
      if (parsed.logo) {
        throw new Error('Failed to fetch');
      }
      return { ok: true, id: '456' };
    }
  );
  assert.equal(bodies.length, 2);
  assert.equal('logo' in bodies[0], true);
  assert.equal('logo' in bodies[1], false);
  assert.deepEqual(res, { ok: true, id: '456' });
});
