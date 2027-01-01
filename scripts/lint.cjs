#!/usr/bin/env node
'use strict';

const {spawnSync} = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const files = [
  'model.js',
  'android/coach.js',
  'android/stats.js',
  'android/learning.js',
  'android/reference.js',
  'android/journal.js',
  'android/coach.test.cjs',
  'android/stats.test.cjs',
  'android/journal.test.cjs',
  'android/model.test.cjs',
  'android/learning.test.cjs',
  'scripts/lint.cjs'
];

let failed = false;
for (const file of files) {
  const result = spawnSync(process.execPath, ['--check', path.join(root, file)], {stdio: 'inherit'});
  if (result.status) failed = true;
}

const shell = spawnSync('bash', ['-n', path.join(root, 'android/build.sh')], {stdio: 'inherit'});
if (shell.status) failed = true;

const manifest = fs.readFileSync(path.join(root, 'android/AndroidManifest.xml'), 'utf8');
if (!manifest.includes('android:usesCleartextTraffic="false"')) {
  console.error('AndroidManifest.xml must keep cleartext traffic disabled.');
  failed = true;
}

if (failed) process.exit(1);
console.log('Lint checks passed.');
