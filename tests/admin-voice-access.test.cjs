'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

test('conventional /admin route serves a hardened login entry', () => {
  const source = read('middleware.js');
  assert.match(source, /if \(pathname === '\/admin'\)\s*\{\s*return hardenPrivateResponse\(NextResponse\.next\(\)\);/);
  assert.match(source, /if \(pathname\.startsWith\('\/admin\/'\)\)\s*\{\s*return hardenPrivateResponse\(new NextResponse\('Not Found', \{ status: 404 \}\)\);/);
  assert.match(source, /X-Robots-Tag/);
  assert.match(source, /Cache-Control/);
});

test('CEO voice input uses MediaRecorder rather than browser SpeechRecognition', () => {
  const source = read('app/admin/page.js');
  assert.match(source, /navigator\.mediaDevices\?\.getUserMedia/);
  assert.match(source, /new MediaRecorder\(/);
  assert.match(source, /audio:\{data,mimeType:/);
  assert.match(source, /listening\?stopVoiceInput:startVoiceInput/);
  assert.doesNotMatch(source, /webkitSpeechRecognition|window\.SpeechRecognition/);
});

test('CEO voice API validates audio and sends it to Gemini for transcription', () => {
  const source = read('app/api/admin/ceo-chat/route.js');
  assert.match(source, /allowedAudioTypes/);
  assert.match(source, /audio\.data\.length > 3_500_000/);
  assert.match(source, /inlineData: \{ mimeType:/);
  assert.match(source, /responseMimeType: 'application\/json'/);
  assert.match(source, /voiceTranscript/);
  assert.match(source, /verifyAdminSession\(token\)/);
});

test('voice transcript must be reviewed before it enters the CEO conversation', () => {
  const api = read('app/api/admin/ceo-chat/route.js');
  const page = read('app/admin/page.js');
  assert.match(api, /body\?\.transcribeOnly === true/);
  assert.match(api, /do not translate/i);
  assert.match(api, /\[অস্পষ্ট\]/);
  assert.match(api, /needsReview: true/);
  assert.match(page, /transcribeOnly:true/);
  assert.match(page, /setMeetingInput\(response\.transcript/);
  assert.doesNotMatch(page, /audio:\{data,mimeType:[^}]+\}\)\}\);const updated=\[\.\.\.meetingMessages/);
});
