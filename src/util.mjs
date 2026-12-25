/**
 * Shared helpers — small, host-neutral utilities used across backends and UI.
 */
import net from 'node:net';
import path from 'node:path';

/**
 * Quote one argument for a POSIX remote shell. Host shells disagree about
 * quoting; exec-spawned argv arrays do not — but remote commands are one
 * string, so the guest's shell gets the final say.
 *
 * Quote whenever the argument is not unambiguously safe (anything outside
 * [A-Za-z0-9_./:=@%+-] — whitespace *or* quotes, `$`, globs, …), and escape
 * embedded single quotes the only way POSIX allows: `'` -> `'\''`.
 */
const SAFE_ARG = /^[A-Za-z0-9_./:=@%+-]+$/;

export function quoteRemoteArg(arg) {
  const s = String(arg);
  return SAFE_ARG.test(s) ? s : `'${s.replace(/'/g, `'\\''`)}'`;
}

/** Join argv into one remote command line, quoting as needed. */
export function remoteCommand(argv) {
  return argv.map(quoteRemoteArg).join(' ');
}

/**
 * Split `--flag value` pairs out of an argv, mutating a copy. Returns the
 * values keyed by flag and the remaining positional arguments; throws when a
 * flag is present without its value.
 */
export function takeFlags(argv, flags) {
  const args = [...argv];
  const values = {};
  for (const flag of flags) {
    const idx = args.indexOf(flag);
    if (idx === -1) continue;
    const value = args[idx + 1];
    if (value === undefined) throw new Error(`${flag} requires a value`);
    values[flag] = value;
    args.splice(idx, 2);
  }
  return { values, rest: args };
}

/** Normalise a directory for display — never used for logic. */
export function displayDir(dir) {
  return path.normalize(dir);
}

/**
 * Probe whether a TCP port is accepting connections on loopback (or `host`).
 */
export function isPortOpen(port, host = '127.0.0.1', timeoutMs = 1500) {
  return new Promise((resolve) => {
    const socket = net.connect({ port, host });
    const done = (value) => {
      socket.destroy();
      resolve(value);
    };
    socket.once('connect', () => done(true));
    socket.once('error', () => done(false));
    socket.setTimeout(timeoutMs, () => done(false));
  });
}

function stripGuestPrefix(spec) {
  const s = String(spec ?? '');
  if (s.startsWith('guest:')) return s.slice('guest:'.length);
  if (s.startsWith(':')) return s.slice(1);
  return null;
}

/**
 * Parse a `cp` / `copy` source + destination pair. Exactly one side must
 * carry the guest prefix (`guest:<path>` or `:<path>`).
 */
export function parseCopySpec(src, dst) {
  const usage = 'usage: cp <local> guest:<remote>  OR  cp guest:<remote> <local>';
  if (!src || !dst) throw new Error(usage);
  const srcGuest = stripGuestPrefix(src);
  const dstGuest = stripGuestPrefix(dst);
  if ((srcGuest !== null) === (dstGuest !== null)) {
    throw new Error(usage);
  }
  if (dstGuest !== null) {
    if (!dstGuest) throw new Error(usage);
    return { direction: 'to-guest', hostPath: String(src), guestPath: dstGuest };
  }
  if (!srcGuest) throw new Error(usage);
  return { direction: 'from-guest', hostPath: String(dst), guestPath: srcGuest };
}
