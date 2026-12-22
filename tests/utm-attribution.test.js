'use strict';

const assert = require('assert');
const attr = require('../js/utm-attribution.js');

function run(name, fn) {
  try {
    fn();
    console.log('ok  ' + name);
  } catch (err) {
    console.error('fail  ' + name);
    throw err;
  }
}

run('parses UTM before hash, including Threads reply link', function () {
  const parsed = attr.parseHref('https://breezefeel.github.io/academy/?utm_source=threads&utm_medium=social&utm_content=reply_link#real');
  assert.strictEqual(parsed.route, 'real');
  assert.strictEqual(parsed.params.utm_source, 'threads');
  assert.strictEqual(parsed.params.utm_medium, 'social');
  assert.strictEqual(parsed.params.utm_content, 'reply_link');
});

run('parses UTM after hash route', function () {
  const parsed = attr.parseHref('https://breezefeel.github.io/academy/#cmt?utm_source=threads&utm_medium=social&utm_content=main_link');
  assert.strictEqual(parsed.route, 'cmt');
  assert.strictEqual(parsed.params.utm_source, 'threads');
  assert.strictEqual(parsed.params.utm_content, 'main_link');
});

run('parses hash-only UTM and ampersand form', function () {
  const only = attr.parseHref('https://breezefeel.github.io/academy/#utm_source=threads&utm_medium=social');
  assert.strictEqual(only.params.utm_source, 'threads');
  const amp = attr.parseHref('https://breezefeel.github.io/academy/#real&utm_content=reply_link');
  assert.strictEqual(amp.route, 'real');
  assert.strictEqual(amp.params.utm_content, 'reply_link');
});

run('stores first and last touch and keeps them without query params', function () {
  const session = attr.memoryStore();
  const local = attr.memoryStore();
  const first = attr.capture({
    location: { href: 'https://breezefeel.github.io/academy/?utm_source=threads&utm_medium=social&utm_content=main_link#cmt' },
    sessionStorage: session,
    localStorage: local,
    referrer: 'https://www.threads.net/',
    now: new Date('2026-12-22T00:00:00Z')
  });
  assert.strictEqual(first.first.utm_content, 'main_link');
  assert.strictEqual(first.last.utm_content, 'main_link');
  assert.strictEqual(first.first.referrer, 'https://www.threads.net/');

  const later = attr.capture({
    location: { href: 'https://breezefeel.github.io/academy/#ifc' },
    sessionStorage: session,
    localStorage: local,
    referrer: '',
    now: new Date('2026-12-22T00:10:00Z')
  });
  assert.strictEqual(later.last.utm_content, 'main_link');
  assert.strictEqual(later.first.utm_source, 'threads');

  const updated = attr.capture({
    location: { href: 'https://breezefeel.github.io/academy/?utm_source=threads&utm_medium=social&utm_content=reply_link#real' },
    sessionStorage: session,
    localStorage: local,
    referrer: 'https://www.threads.net/',
    now: new Date('2026-12-22T00:20:00Z')
  });
  assert.strictEqual(updated.first.utm_content, 'main_link');
  assert.strictEqual(updated.last.utm_content, 'reply_link');
});

run('restores short-term localStorage after a new session', function () {
  const local = attr.memoryStore();
  attr.capture({
    location: { href: 'https://breezefeel.github.io/academy/?utm_source=threads&utm_content=reply_link#real' },
    sessionStorage: attr.memoryStore(),
    localStorage: local,
    now: new Date('2026-12-22T00:00:00Z')
  });
  const restored = attr.capture({
    location: { href: 'https://breezefeel.github.io/academy/' },
    sessionStorage: attr.memoryStore(),
    localStorage: local,
    now: new Date('2026-12-23T00:00:00Z')
  });
  assert.strictEqual(restored.last.utm_content, 'reply_link');
});

run('forwards stored UTM onto internal and academy links', function () {
  const state = {
    first: { utm_source: 'threads', utm_medium: 'social', utm_content: 'main_link' },
    last: { utm_source: 'threads', utm_medium: 'social', utm_content: 'main_link' }
  };
  const hashLink = attr.decorateUrl('#real-oneday-apply', state, 'https://breezefeel.github.io/academy/#cmt');
  assert.ok(hashLink.indexOf('utm_source=threads') >= 0);
  assert.ok(hashLink.indexOf('utm_content=main_link') >= 0);
  assert.ok(hashLink.indexOf('#real-oneday-apply') >= 0);

  const academyLink = attr.decorateUrl('https://breezefeel.github.io/academy/#ifc', state, 'https://breezefeel.github.io/academy/');
  assert.ok(academyLink.indexOf('utm_medium=social') >= 0);

  const kakao = attr.decorateUrl('https://pf.kakao.com/_nVSxdn/chat', state, 'https://breezefeel.github.io/academy/');
  assert.strictEqual(kakao, 'https://pf.kakao.com/_nVSxdn/chat');
});

run('builds apply payload fields without dropping existing keys', function () {
  const payload = {
    action: 'submitAcademyApply',
    course: 'CMT 임상 도수치료 과정',
    source: '인스타그램'
  };
  attr.applyToPayload(payload, {
    first: {
      utm_source: 'threads',
      utm_medium: 'social',
      utm_content: 'main_link',
      landing_page: 'https://breezefeel.github.io/academy/?utm_source=threads&utm_content=main_link#cmt',
      referrer: 'https://www.threads.net/'
    },
    last: {
      utm_source: 'threads',
      utm_medium: 'social',
      utm_content: 'reply_link',
      landing_page: 'https://breezefeel.github.io/academy/?utm_source=threads&utm_content=reply_link#real',
      referrer: 'https://www.threads.net/'
    }
  });
  assert.strictEqual(payload.action, 'submitAcademyApply');
  assert.strictEqual(payload.source, '인스타그램');
  assert.strictEqual(payload.utm_content, 'reply_link');
  assert.strictEqual(payload.first_utm_content, 'main_link');
  assert.strictEqual(payload.last_utm_content, 'reply_link');
  assert.strictEqual(payload.utm_summary, 'threads / social / reply_link');
  assert.ok(payload.landing_page.indexOf('main_link') >= 0);
});

run('sanitizes values and rejects invalid GA4 ids', function () {
  assert.strictEqual(attr.sanitize('  threads\n '), 'threads');
  assert.strictEqual(attr.isGa4Id('G-ABC123'), true);
  assert.strictEqual(attr.isGa4Id('UA-123'), false);
  assert.strictEqual(attr.isGa4Id(''), false);
});

run('history helper keeps the query string when the hash changes', function () {
  const url = attr.historyUrl({
    href: 'https://breezefeel.github.io/academy/?utm_source=threads&utm_content=reply_link#real',
    pathname: '/academy/',
    search: '?utm_source=threads&utm_content=reply_link'
  }, '#cmt');
  assert.strictEqual(url, '/academy/?utm_source=threads&utm_content=reply_link#cmt');
});

console.log('all utm attribution tests passed');
