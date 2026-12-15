import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { quoteRemoteArg, remoteCommand, takeFlags } from '../../src/util.mjs';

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
