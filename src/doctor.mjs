/**
 * Host environment diagnostics (`doctor` command).
 *
 * `formatDoctorReport` is pure so output formatting is unit-testable
 * without inspecting a real machine.
 */
import { ROOTS } from './config.mjs';
import { hostCapabilities } from './platform.mjs';

const TOOL_LABELS = [
  ['qemu', 'qemu'],
  ['qemuImg', 'qemu-img'],
  ['ssh', 'ssh'],
  ['sshKeygen', 'ssh-keygen'],
  ['scp', 'scp'],
  ['curl', 'curl'],
  ['docker', 'docker'],
  ['podman', 'podman'],
  ['adb', 'adb'],
  ['emulator', 'emulator'],
  ['avdmanager', 'avdmanager'],
];

/** Format a capability snapshot as human-readable text or JSON. */
export function formatDoctorReport(caps, { json = false } = {}) {
  if (json) {
    return `${JSON.stringify(caps, null, 2)}\n`;
  }

  const hv = caps.hypervisor ?? { accel: 'tcg', available: false, detail: 'unknown' };
  const lines = [
    'xplat-lab doctor',
    '',
    'Host',
    `  platform     : ${caps.platform} (${caps.arch}, qemu target: ${caps.qemuArch})`,
    `  resources    : ${caps.cpus} CPUs, ${caps.freeRamMb} / ${caps.totalRamMb} MB RAM free`,
    `  hypervisor   : [${hv.available ? 'ok' : 'warn'}] ${hv.accel} — ${hv.detail}`,
    '',
    'Backends & tools',
  ];

  for (const [key, label] of TOOL_LABELS) {
    const resolved = caps.tools?.[key] ?? null;
    const status = resolved ? `[ok] ${resolved}` : '[--] missing';
    lines.push(`  ${label.padEnd(12)} : ${status}`);
  }

  lines.push(
    '',
    'Roots',
    `  cache        : ${caps.roots?.cache ?? '(default)'}`,
    `  instances    : ${caps.roots?.instances ?? '(default)'}`,
    `  qemuDir      : ${caps.roots?.qemuDir ?? '(PATH + OS defaults)'}`,
    ''
  );
  return lines.join('\n');
}

/** Run the live host capability check and write the report to stdout. */
export function runDoctor({ json = false } = {}) {
  const caps = hostCapabilities(ROOTS);
  process.stdout.write(formatDoctorReport(caps, { json }));
  return 0;
}
