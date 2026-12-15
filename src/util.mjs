/**
 * Shared helpers — small, pure, and host-neutral.
 */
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
