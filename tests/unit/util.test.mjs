import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';

import {
  isPortOpen,
  parseCopySpec,
  quoteRemoteArg,
  remoteCommand,
  takeFlags,
} from '../../src/util.mjs';

describe('quoteRemoteArg', () => {
  it('leaves plain arguments untouched', () => {
    assert.equal(quoteRemoteArg('uname'), 'uname');
    assert.equal(quoteRemoteArg('/home/dev/x'), '/home/dev/x');
  });

  it('quotes arguments containing whitespace', () => {
    assert.equal(quoteRemoteArg('echo hi'), "'echo hi'");
    assert.equal(quoteRemoteArg('a\tb'), "'a\tb'");
  });

  it('escapes embedded single quotes the POSIX way', () => {
    // The classic: `it's` must become 'it'\''s' inside a remote shell line.
    assert.equal(quoteRemoteArg("it's"), "'it'\\''s'");
  });

  it('quotes shell metacharacters even without whitespace', () => {
    // `it's` and `c'd` contain no spaces — but are still unsafe raw.
    assert.equal(quoteRemoteArg('c\'d'), "'c'\\''d'");
    assert.equal(quoteRemoteArg('$HOME'), "'$HOME'");
    assert.equal(quoteRemoteArg('*.txt'), "'*.txt'");
  });
});

describe('remoteCommand', () => {
  it('joins with single spaces, quoting only what needs it', () => {
    assert.equal(remoteCommand(['bash', '-lc', 'cd /tmp && ls']), "bash -lc 'cd /tmp && ls'");
    assert.equal(remoteCommand(['uname', '-a']), 'uname -a');
  });

  it('round-trips through a POSIX shell interpretation', () => {
    // Structural sanity: every whitespace-bearing arg ends up single-quoted
    // with internal quotes escaped.
    const line = remoteCommand(['echo', 'a b', "c'd"]);
    assert.match(line, /^echo 'a b' 'c'\\''d'$/);
  });
});

describe('takeFlags', () => {
  it('extracts flags and keeps positionals', () => {
    const { values, rest } = takeFlags(['--instance', 'debian', 'run', 'uname'], [
      '--instance',
      '--backend',
    ]);
    assert.equal(values['--instance'], 'debian');
    assert.deepEqual(rest, ['run', 'uname']);
  });

  it('returns undefined for absent flags', () => {
    const { values, rest } = takeFlags(['fetch'], ['--backend']);
    assert.equal(values['--backend'], undefined);
    assert.deepEqual(rest, ['fetch']);
  });

  it('throws when a flag has no value', () => {
    assert.throws(() => takeFlags(['--instance'], ['--instance']), /requires a value/);
  });
});

describe('parseCopySpec', () => {
  it('parses host -> guest and guest -> host directions', () => {
    assert.deepEqual(parseCopySpec('/tmp/a.txt', 'guest:/var/tmp/a.txt'), {
      direction: 'to-guest',
      hostPath: '/tmp/a.txt',
      guestPath: '/var/tmp/a.txt',
    });
    assert.deepEqual(parseCopySpec('guest:/var/tmp/a.txt', '/tmp/b.txt'), {
      direction: 'from-guest',
      hostPath: '/tmp/b.txt',
      guestPath: '/var/tmp/a.txt',
    });
    assert.deepEqual(parseCopySpec(':/etc/hosts', './hosts'), {
      direction: 'from-guest',
      hostPath: './hosts',
      guestPath: '/etc/hosts',
    });
  });

  it('rejects ambiguous double-local, double-guest, or missing specs', () => {
    assert.throws(() => parseCopySpec('/a', '/b'), /usage: cp/);
    assert.throws(() => parseCopySpec('guest:/a', 'guest:/b'), /usage: cp/);
    assert.throws(() => parseCopySpec('/a', 'guest:'), /usage: cp/);
    assert.throws(() => parseCopySpec('/a', undefined), /usage: cp/);
  });
});

describe('isPortOpen', () => {
  it('returns true for an open loopback port and false once closed', async () => {
    const server = net.createServer();
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    try {
      assert.equal(await isPortOpen(port), true);
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
    assert.equal(await isPortOpen(port, '127.0.0.1', 300), false);
  });
});
