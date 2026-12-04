#!/usr/bin/env node
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { parseArgs } from 'node:util';

const require = createRequire(import.meta.url);
const bundledPlaywright = '/Applications/ChatGPT.app/Contents/Resources/cua_node/lib/node_modules/playwright';
const defaultPaths = ['/', '/pricing/', '/diagnosis/'];
const viewports = Array.from({ length: 109 }, (_, index) => ({
  width: 1440 - index * 10,
  height: 900,
}));
viewports.push({ width: 1280, height: 670 });

const requiredEngines = ['ChatGPT', 'Gemini', 'Google AIO / AI Mode', 'Perplexity', 'DeepSeek'];
const bannedCopy = [/\bComing\s+soon\b/i, /\$799\b/, /\bFounding\b/i];
const homeBannedCopy = /~\s*\$83\s*\/\s*mo\b/i;
const loopbackHosts = new Set(['localhost', '127.0.0.1', '[::1]']);

function loadChromium() {
  const modulePath = process.env.PLAYWRIGHT_MODULE;
  if (modulePath) return require(modulePath).chromium;
  try {
    return require('playwright').chromium;
  } catch (error) {
    if (error.code !== 'MODULE_NOT_FOUND') throw error;
    if (existsSync(bundledPlaywright)) return require(bundledPlaywright).chromium;
    throw new Error('找不到 Playwright。请安装 playwright，或通过 PLAYWRIGHT_MODULE 指定已安装模块的绝对路径。');
  }
}

async function prepareStaticPreview(context, origin) {
  // A file server has no auth API. Model the existing anonymous response
  // for this one read. All page errors and console.error events still fail.
  await context.addInitScript(({ previewOrigin }) => {
    if (location.origin !== previewOrigin) return;
    const fetchFromPage = window.fetch;
    window.fetch = function (input, init) {
      const method = init?.method ?? input?.method ?? 'GET';
      const url = new URL(input?.url ?? input, location.href);
      if (method === 'GET' && url.href === previewOrigin + '/auth/me') {
        return Promise.resolve(new Response(null, { status: 401 }));
      }
      return fetchFromPage.call(this, input, init);
    };
  }, { previewOrigin: origin });
  await context.route(origin + '/favicon.ico', route => route.fulfill({ status: 204 }));
}

async function checkPage(context, url, failures) {
  const page = await context.newPage();
  const report = message => failures.add(`[${url.pathname}] ${message}`);
  page.on('pageerror', error => report(`JS 异常 ${error.message}`));
  page.on('console', message => {
    if (message.type() !== 'error') return;
    const { url: source, lineNumber } = message.location();
    report(`console.error ${message.text()}${source ? ` (${source}:${lineNumber + 1})` : ''}`);
  });

  try {
    const response = await page.goto(url.href, { waitUntil: 'networkidle', timeout: 30000 });
    if (!response?.ok()) {
      report(`HTTP ${response?.status() ?? '无响应'} ${url.href}`);
      return;
    }
    const isHome = ['/', '/index.html'].includes(url.pathname);
    const copyRules = isHome ? [...bannedCopy, homeBannedCopy] : bannedCopy;
    const copyFindings = new Map();
    for (const viewport of viewports) {
      await page.setViewportSize(viewport);
      const size = `${viewport.width}×${viewport.height}`;
      const { overflow, bodyText } = await page.evaluate(async () => {
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        await document.fonts.ready;
        const root = document.documentElement;
        return {
          overflow: root.scrollWidth - root.clientWidth,
          bodyText: (document.body?.innerText ?? '').replace(/\s+/g, ' '),
        };
      });
      if (overflow > 0) report(`${size} 横向溢出 +${overflow}px`);

      const findings = requiredEngines
        .filter(engine => !bodyText.includes(engine))
        .map(engine => `缺少主引擎名称 ${engine}`);
      for (const pattern of copyRules) {
        const match = bodyText.match(pattern);
        if (match) findings.push(`命中违禁文案 ${match[0]}`);
      }
      for (const finding of findings) {
        const widths = copyFindings.get(finding) ?? [];
        widths.push(size);
        copyFindings.set(finding, widths);
      }
    }
    for (const [finding, sizes] of copyFindings) {
      const examples = sizes.slice(0, 5).join('、');
      report(`${finding}（${sizes.length} 个视口，${examples}${sizes.length > 5 ? ' 等' : ''}）`);
    }
  } catch (error) {
    report(`检查中断 ${error.message}`);
  } finally {
    await page.close();
  }
}

async function main() {
  const { values } = parseArgs({
    options: {
      'base-url': { type: 'string', default: 'http://127.0.0.1:8124' },
      paths: { type: 'string', default: defaultPaths.join(',') },
      'static-preview': { type: 'boolean' },
      help: { type: 'boolean' },
    },
  });
  if (values.help) {
    console.log('node scripts/verify-pages.mjs [--base-url URL] [--paths /,/pricing/,/diagnosis/] [--static-preview]');
    return;
  }

  const base = new URL(values['base-url']);
  if (!['http:', 'https:'].includes(base.protocol)) throw new Error('--base-url 必须是 HTTP(S) 地址。');
  if (values['static-preview'] && !loopbackHosts.has(base.hostname)) {
    throw new Error('--static-preview 只允许用于本机回环地址。');
  }
  const paths = values.paths.split(',').map(path => path.trim()).filter(Boolean);
  if (paths.length === 0 || paths.some(path => !path.startsWith('/') || path.startsWith('//') || new URL(path, base).origin !== base.origin)) {
    throw new Error('--paths 必须是逗号分隔的同源站点路径，例如 /,/pricing/,/diagnosis/。');
  }

  const chromium = loadChromium();
  const executablePath = process.env.CHROMIUM_EXECUTABLE;
  const launchOptions = executablePath
    ? { executablePath }
    : existsSync(chromium.executablePath()) ? {} : { channel: 'chrome' };
  const browser = await chromium.launch({ headless: true, ...launchOptions });
  const failures = new Set();
  try {
    const context = await browser.newContext({ viewport: viewports[0] });
    if (values['static-preview']) await prepareStaticPreview(context, base.origin);
    for (const path of paths) await checkPage(context, new URL(path, base), failures);
  } finally {
    await browser.close();
  }

  if (failures.size) {
    console.error('CitMark 硬验收未通过');
    for (const failure of failures) console.error(`  - ${failure}`);
    process.exitCode = 1;
    return;
  }
  console.log(`CitMark 硬验收全绿：${paths.length} 页 × ${viewports.length} 个视口 = ${paths.length * viewports.length} 次检查，零横向溢出、零 JS 异常、零 console.error，文案与引擎口径通过。`);
}

main().catch(error => {
  console.error(`CitMark 硬验收无法运行：${error.message}`);
  process.exitCode = 1;
});
