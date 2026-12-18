import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { SNAPSHOT_NAME, parseSnapshotList } from '../../src/backends/qemu.mjs';

const SAMPLE = [
  'Snapshot list:',
  'ID        TAG               VM SIZE                DATE       VM CLOCK     IPL',
  '1         pristine          0 B        2026-12-18 04:00:00   00:00:00.000  false',
  '2         before-upgrade    512 KiB    2026-12-18 05:30:00   00:00:00.000  false',
  '',
].join('\n');

describe('parseSnapshotList', () => {
  it('extracts snapshot tags from qemu-img -l output', () => {
    assert.deepEqual(parseSnapshotList(SAMPLE), ['pristine', 'before-upgrade']);
    assert.equal(SNAPSHOT_NAME, 'pristine');
  });

  it('returns an empty list for empty/garbage output', () => {
    assert.deepEqual(parseSnapshotList(''), []);
    assert.deepEqual(parseSnapshotList('Snapshot list:\nID TAG VM SIZE DATE VM CLOCK IPL\n'), []);
    assert.deepEqual(parseSnapshotList('not qemu-img output'), []);
  });

  it('tolerates CRLF line endings', () => {
    assert.deepEqual(parseSnapshotList(SAMPLE.replaceAll('\n', '\r\n')), [
      'pristine',
      'before-upgrade',
    ]);
  });
});
