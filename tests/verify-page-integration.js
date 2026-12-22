'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const config = fs.readFileSync(path.join(root, 'js/academy-tracking-config.js'), 'utf8');

function run(name, fn) {
  try {
    fn();
    console.log('ok  ' + name);
  } catch (err) {
    console.error('fail  ' + name);
    throw err;
  }
}

run('loads tracking config and attribution scripts', function () {
  assert.ok(html.indexOf('js/academy-tracking-config.js') >= 0);
  assert.ok(html.indexOf('js/utm-attribution.js') >= 0);
});

run('keeps year-end popup, review copy, and apply forms', function () {
  assert.ok(html.indexOf('id="yearend-offer"') >= 0);
  assert.ok(html.indexOf('수강 후기') >= 0);
  assert.ok(html.indexOf('1만원') >= 0);
  const forms = html.match(/class="apply-form"/g) || [];
  assert.strictEqual(forms.length, 6);
  assert.ok(html.indexOf("action: 'submitAcademyApply'") >= 0);
  assert.ok(html.indexOf('https://script.google.com/macros/s/') >= 0);
});

run('attaches UTM fields on apply submit and preserves query on tab changes', function () {
  assert.ok(html.indexOf('AcademyAttribution.applyToPayload') >= 0);
  assert.ok(html.indexOf('academyHistoryUrl_') >= 0);
  assert.ok(html.indexOf('academyHashRoute_') >= 0);
  assert.ok(html.indexOf("history.pushState({ tab: name }, '', hash)") < 0);
});

run('does not hardcode a GA4 measurement id', function () {
  assert.ok(config.indexOf("ga4MeasurementId: ''") >= 0);
  assert.ok(!/G-[A-Z0-9]{6,}/.test(config));
  assert.ok(!/G-[A-Z0-9]{6,}/.test(html));
});

console.log('all page integration checks passed');
