import test from 'node:test';
import assert from 'node:assert/strict';
import { isValidEmail, isValidPassword, isValidPrompt, isSameOriginRequest } from '../src/validation.js';

test('accepts a normal email and rejects malformed addresses', () => {
  assert.equal(isValidEmail('person@example.com'), true);
  assert.equal(isValidEmail(' person@example.com '), true);
  assert.equal(isValidEmail('not-an-email'), false);
  assert.equal(isValidEmail('a@@example.com'), false);
  assert.equal(isValidEmail('person@example'), false);
});

test('requires passwords with at least 10 characters', () => {
  assert.equal(isValidPassword('123456789'), false);
  assert.equal(isValidPassword('1234567890'), true);
  assert.equal(isValidPassword('a secure passphrase'), true);
});

test('accepts prompts from 4 through 1800 characters only', () => {
  assert.equal(isValidPrompt('cat!'), true);
  assert.equal(isValidPrompt('x'.repeat(1800)), true);
  assert.equal(isValidPrompt('abc'), false);
  assert.equal(isValidPrompt('x'.repeat(1801)), false);
  assert.equal(isValidPrompt('   '), false);
});

test('blocks cross-origin state-changing requests', () => {
  assert.equal(isSameOriginRequest('https://studio.example/api/generate', 'https://studio.example', 'same-origin'), true);
  assert.equal(isSameOriginRequest('https://studio.example/api/generate', 'https://attacker.example', 'cross-site'), false);
  assert.equal(isSameOriginRequest('https://studio.example/api/generate', null, 'cross-site'), false);
  assert.equal(isSameOriginRequest('https://studio.example/api/generate', null, 'same-origin'), true);
  assert.equal(isSameOriginRequest('https://studio.example/api/generate', null, 'same-site'), false);
  assert.equal(isSameOriginRequest('https://studio.example/api/generate', null, null), false);
});
