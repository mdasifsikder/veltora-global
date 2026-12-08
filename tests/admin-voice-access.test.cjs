'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

test('conventional /admin route serves only the hardened login entry', () => {
  const source = read('middleware.js');
  assert.match(source, /if \(pathname === '\/admin'\)\s*\{\s*return hardenPrivateResponse\(NextResponse\.next\(\)\);/);
  assert.match(source, /if \(pathname\.startsWith\('\/admin\/'\)\)\s*\{\s*return hardenPrivateResponse\(new NextResponse\('Not Found', \{ status: 404 \}\)\);/);
  assert.match(source, /X-Robots-Tag/);
  assert.match(source, /Cache-Control/);
});

test('CEO voice input records audio instead of relying on browser SpeechRecognition', () => {
  const source = read('app/admin/page.js');
  assert.match(source, /navigator\.mediaDevices\?\.getUserMedia/);
  assert.match(source, /new MediaRecorder\(/);
  assert.match(source, /audio:\{data,mimeType:/);
  assert.match(source, /listening\?stopVoiceInput:startVoiceInput/);
  assert.doesNotMatch(source, /webkitSpeechRecognition|window\.SpeechRecognition/);
});

test('CEO voice API validates audio and sends it to Gemini for transcription and response', () => {
  const source = read('app/api/admin/ceo-chat/route.js');
  assert.match(source, /allowedAudioTypes/);
  assert.match(source, /audio\.data\.length > 3_500_000/);
  assert.match(source, /inlineData: \{ mimeType:/);
  assert.match(source, /responseMimeType: 'application\/json'/);
  assert.match(source, /voiceTranscript/);
  assert.match(source, /verifyAdminSession\(token\)/);
});
