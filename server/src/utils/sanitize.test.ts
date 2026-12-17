import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { sanitizeFilename, getExtension, truncateText } from './sanitize.js';

describe('sanitizeFilename', () => {
  it('strips path traversal and unsafe characters', () => {
    assert.equal(sanitizeFilename('../../etc/passwd'), 'passwd');
    assert.equal(sanitizeFilename('report<script>.pdf'), 'report_script_.pdf');
    assert.ok(!sanitizeFilename('a\\b\\c.txt').includes('\\'));
  });

  it('falls back for empty names', () => {
    assert.equal(sanitizeFilename(''), 'unnamed');
    assert.equal(sanitizeFilename('   '), 'unnamed');
  });
});

describe('getExtension', () => {
  it('returns lowercase extension without dot', () => {
    assert.equal(getExtension('Statement.PDF'), 'pdf');
    assert.equal(getExtension('data.csv'), 'csv');
  });
});

describe('truncateText', () => {
  it('truncates only when over the limit', () => {
    assert.deepEqual(truncateText('hello', 10), {
      text: 'hello',
      truncated: false,
    });
    assert.deepEqual(truncateText('abcdefghij', 5), {
      text: 'abcde',
      truncated: true,
    });
  });
});
