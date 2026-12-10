#!/usr/bin/env node
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { classifyReadOnlyBrowserTask } = require('../lib/browser-agent-policy.cjs');

const ADMIN_URL = 'https://veltora-global.netlify.app/admin';
const DEBUG_PORT = Number(process.env.VELTORA_CDP_PORT || 9222);
const PROFILE_DIR = path.join(os.homedir(), '.veltora-browser-agent-profile');
const EVIDENCE_DIR = path.resolve(process.cwd(), 'browser-agent-evidence');
const POLL_MS = 15000;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
let stopping = false;

function chromePath() {
  const candidates = [
    process.env.VELTORA_CHROME_PATH,
    process.env.PROGRAMFILES && path.join(process.env.PROGRAMFILES, 'Google/Chrome/Application/chrome.exe'),
    process.env['PROGRAMFILES(X86)'] && path.join(process.env['PROGRAMFILES(X86)'], 'Google/Chrome/Application/chrome.exe'),
    process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Google/Chrome/Application/chrome.exe'),
    process.env.PROGRAMFILES && path.join(process.env.PROGRAMFILES, 'Microsoft/Edge/Application/msedge.exe'),
    process.env['PROGRAMFILES(X86)'] && path.join(process.env['PROGRAMFILES(X86)'], 'Microsoft/Edge/Application/msedge.exe')
  ].filter(Boolean);
  return candidates.find(candidate => existsSync(candidate));
}

async function waitForDebugEndpoint() {
  const endpoint = 'http://127.0.0.1:' + DEBUG_PORT + '/json/version';
  for (let attempt = 0; attempt < 60; attempt++) {
    try {
      const response = await fetch(endpoint);
      if (response.ok) return await response.json();
    } catch {}
    await sleep(500);
  }
  throw new Error('Chrome DevTools endpoint did not start. Check whether the browser is already using this debugging port.');
}

function startChrome() {
  const executable = chromePath();
  if (!executable) throw new Error('Chrome or Edge was not found. Install Google Chrome/Edge or set VELTORA_CHROME_PATH.');
  mkdirSync(PROFILE_DIR, { recursive: true });
  const child = spawn(executable, [
    '--remote-debugging-port=' + DEBUG_PORT,
    '--remote-allow-origins=*',
    '--user-data-dir=' + PROFILE_DIR,
    '--no-first-run',
    '--no-default-browser-check',
    ADMIN_URL
  ], { detached: true, stdio: 'ignore', windowsHide: false });
  child.unref();
}

class CdpClient {
  constructor(socket) {
    this.socket = socket;
    this.nextId = 1;
    this.pending = new Map();
    socket.addEventListener('message', event => {
      let message;
      try { message = JSON.parse(String(event.data)); } catch { return; }
      if (!message.id) return;
      const pending = this.pending.get(message.id);
      if (!pending) return;
      clearTimeout(pending.timer);
      this.pending.delete(message.id);
      if (message.error) pending.reject(new Error(message.error.message || 'Chrome DevTools command failed.'));
      else pending.resolve(message.result || {});
    });
    socket.addEventListener('close', () => {
      for (const pending of this.pending.values()) {
        clearTimeout(pending.timer);
        pending.reject(new Error('Browser connection closed.'));
      }
      this.pending.clear();
    });
  }

  static async connect(url) {
    const socket = new WebSocket(url);
    await new Promise((resolve, reject) => {
      socket.addEventListener('open', resolve, { once: true });
      socket.addEventListener('error', () => reject(new Error('Could not connect to Chrome DevTools.')), { once: true });
    });
    return new CdpClient(socket);
  }

  command(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error('Timed out waiting for browser command: ' + method));
      }, 20000);
      this.pending.set(id, { resolve, reject, timer });
      this.socket.send(JSON.stringify({ id, method, params }));
    });
  }

  async evaluate(expression) {
    const response = await this.command('Runtime.evaluate', {
      expression, awaitPromise: true, returnByValue: true, userGesture: false
    });
    if (response.exceptionDetails) throw new Error('Browser page evaluation failed.');
    return response.result?.value;
  }

  close() { try { this.socket.close(); } catch {} }
}

async function createAdminPage(browserSocketUrl) {
  const browser = await CdpClient.connect(browserSocketUrl);
  const created = await browser.command('Target.createTarget', { url: ADMIN_URL });
  browser.close();
  let target;
  for (let attempt = 0; attempt < 30; attempt++) {
    const response = await fetch('http://127.0.0.1:' + DEBUG_PORT + '/json/list');
    const pages = await response.json();
    target = pages.find(page => page.id === created.targetId && page.type === 'page');
    if (target?.webSocketDebuggerUrl) break;
    await sleep(300);
  }
  if (!target?.webSocketDebuggerUrl) throw new Error('Could not attach to the Veltora admin browser tab.');
  const page = await CdpClient.connect(target.webSocketDebuggerUrl);
  await page.command('Page.enable');
  await page.command('Runtime.enable');
  return page;
}

async function adminRequest(page, payload) {
  const body = JSON.stringify(payload);
  const expression = `(async()=>{const r=await fetch('/api/admin',{method:'POST',credentials:'include',headers:{'Content-Type':'application/json'},body:${JSON.stringify(body)}});return {status:r.status,body:await r.json().catch(()=>({}))}})()`;
  return page.evaluate(expression);
}

async function adminTasks(page) {
  return page.evaluate(`(async()=>{const r=await fetch('/api/admin?type=tasks',{credentials:'include',cache:'no-store'});return {status:r.status,body:await r.json().catch(()=>({}))}})()`);
}

function detectOwnerAction(pageData) {
  const url = String(pageData.url || '').toLowerCase();
  const text = String(pageData.text || '').toLowerCase();
  return /login|sign-in|signin|captcha|challenge|verify/.test(url) ||
    /captcha|verify you are human|sign in to continue|log in to continue|two-factor authentication/.test(text);
}

async function runTask(page, task) {
  const policy = classifyReadOnlyBrowserTask(task.command);
  if (!policy.isBrowserTask || !policy.allowed) {
    return { status: 'needs_approval', result: policy.reason || 'This task is outside the read-only browser agent scope.' };
  }

  await page.command('Page.navigate', { url: policy.url });
  await sleep(3500);
  const pageData = await page.evaluate(`({title:document.title||'',url:location.href,text:(document.body?.innerText||'').slice(0,9000)})`);
  const ownerAction = detectOwnerAction(pageData);
  let screenshotPath = '';
  try {
    const screenshot = await page.command('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
    await mkdir(EVIDENCE_DIR, { recursive: true });
    screenshotPath = path.join(EVIDENCE_DIR, 'task-' + task.id + '-' + Date.now() + '.png');
    await writeFile(screenshotPath, Buffer.from(screenshot.data, 'base64'));
  } catch {}

  const result = [
    ownerAction ? 'OWNER ACTION REQUIRED: The page appears to require a manual sign-in, CAPTCHA or verification step. The agent did not attempt to bypass it.' : 'READ-ONLY PAGE REVIEW COMPLETE.',
    'URL: ' + String(pageData.url || policy.url),
    'Title: ' + String(pageData.title || '(no title)'),
    'Page text excerpt:',
    String(pageData.text || '(no readable page text)').slice(0, 7000),
    screenshotPath ? 'Local screenshot evidence: ' + screenshotPath : 'Screenshot evidence could not be saved.',
    'Safety: The local agent only opened the supplied public HTTPS page and read visible text. It did not click controls, submit forms, accept terms, log in, send messages, download files, publish, purchase or change website data.'
  ].join('\n');

  return { status: ownerAction ? 'needs_approval' : 'completed', result };
}

async function main() {
  if (Number(process.versions.node.split('.')[0]) < 22 || typeof WebSocket === 'undefined') {
    throw new Error('Node.js 22 or newer is required for the built-in WebSocket connection. No npm package or paid browser service is used.');
  }
  const endpoint = 'http://127.0.0.1:' + DEBUG_PORT + '/json/version';
  let portAlreadyUsed = false;
  try { const response = await fetch(endpoint); portAlreadyUsed = response.ok; } catch {}
  if (portAlreadyUsed) {
    throw new Error('The local debugging port is already in use. Close the other browser-debugging session or set VELTORA_CDP_PORT to a free port. The agent will not attach to an unknown browser profile.');
  }
  startChrome();
  const version = await waitForDebugEndpoint();
  const page = await createAdminPage(version.webSocketDebuggerUrl);

  console.log('Veltora Local Browser Agent started.');
  console.log('A dedicated Chrome/Edge profile is open. Sign in to Veltora Admin manually in that window.');
  console.log('No password or one-time code should be shared with anyone. CAPTCHA and sign-in remain manual.');
  console.log('Read-only mode: one public HTTPS URL per task; no clicks, submissions, applications, purchases or publishing.');
  console.log('Press Ctrl+C to stop.');

  let connected = false;
  while (!stopping) {
    try {
      await page.command('Page.navigate', { url: ADMIN_URL });
      await sleep(700);
      const snapshot = await adminTasks(page);
      if (snapshot.status === 401) {
        if (connected) connected = false;
        console.log('Waiting for owner sign-in to Veltora Admin...');
        await sleep(POLL_MS);
        continue;
      }
      if (snapshot.status !== 200 || !Array.isArray(snapshot.body?.tasks)) {
        console.log('Admin task queue is temporarily unavailable; retrying.');
        await sleep(POLL_MS);
        continue;
      }

      if (!connected) {
        const status = await adminRequest(page, { type: 'browser-agent-status', connected: true });
        if (status.status === 200) {
          connected = true;
          const recovery = await adminRequest(page, { type: 'browser-agent-recover' });
          if (recovery.status === 200) {
            const count = Array.isArray(recovery.body?.recovered) ? recovery.body.recovered.length : 0;
            console.log('Local browser agent connected. Recovered ' + count + ' abandoned task(s).');
          } else {
            console.log('Local browser agent connected; stale task recovery unavailable: ' + (recovery.body?.error || recovery.status));
          }
        } else {
          console.log('Could not register local browser agent: ' + (status.body?.error || status.status));
          await sleep(POLL_MS);
          continue;
        }
      }

      const task = snapshot.body.tasks.find(item => item.agent_name === 'browser-agent' && item.status === 'queued');
      if (!task) {
        await sleep(POLL_MS);
        continue;
      }

      const claim = await adminRequest(page, { type: 'browser-agent-claim', id: task.id });
      if (claim.status !== 200 || !claim.body?.task) {
        await sleep(1000);
        continue;
      }

      console.log('Running read-only browser task #' + task.id + ': ' + String(task.title || '').slice(0, 100));
      let outcome;
      try { outcome = await runTask(page, claim.body.task); }
      catch (error) { outcome = { status: 'failed', result: 'Browser task failed safely: ' + String(error.message || 'unknown error').slice(0, 500) }; }

      await page.command('Page.navigate', { url: ADMIN_URL });
      await sleep(900);
      const finished = await adminRequest(page, {
        type: 'browser-agent-result',
        id: task.id,
        status: outcome.status,
        result: outcome.result
      });
      if (finished.status === 200) console.log('Task #' + task.id + ' -> ' + outcome.status);
      else console.log('Could not save task result #' + task.id + ': ' + (finished.body?.error || finished.status));
    } catch (error) {
      console.log('Browser agent retry: ' + String(error.message || 'temporary error').slice(0, 200));
      await sleep(POLL_MS);
    }
  }

  if (connected) {
    try { await page.command('Page.navigate', { url: ADMIN_URL }); await sleep(500); await adminRequest(page, { type: 'browser-agent-status', connected: false }); } catch {}
  }
  page.close();
  console.log('Veltora Local Browser Agent stopped.');
}

process.on('SIGINT', () => { stopping = true; });
process.on('SIGTERM', () => { stopping = true; });

main().catch(error => {
  console.error('Veltora Local Browser Agent could not start: ' + String(error.message || error));
  process.exitCode = 1;
});
