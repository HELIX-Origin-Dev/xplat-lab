/**
 * Headless visual snapshot helpers — zero external dependencies.
 *
 * Covers every platform without opening a GUI window on the host:
 *  - Pure Node PPM (P6) → PNG converter (`ppmToPng`) for QEMU QMP `screendump`
 *  - QMP JSON-RPC loopback client (`qmpScreendump`) for Linux & Windows VMs
 *  - Linux `Xvfb` + `scrot` command builder for QEMU guests and containers
 *  - Windows PowerShell `CopyFromScreen` command builder for SSH fallback
 */
import fs from 'node:fs';
import net from 'node:net';
import zlib from 'node:zlib';

// ── CRC32 + PNG chunk helpers ─────────────────────────────────────────────
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([typeBuf, data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

/**
 * Parse binary PPM (P6, 8-bit RGB — the exact format QEMU QMP `screendump`
 * emits) and encode it into a valid 24-bit RGB PNG buffer.
 */
export function ppmToPng(ppmBuf) {
  const buf = Buffer.isBuffer(ppmBuf) ? ppmBuf : Buffer.from(ppmBuf);
  let pos = 0;

  const nextToken = () => {
    while (pos < buf.length) {
      const b = buf[pos];
      if (b === 0x23) {
        // '#' comment until newline
        while (pos < buf.length && buf[pos] !== 0x0a) pos += 1;
      } else if (b === 0x20 || b === 0x09 || b === 0x0a || b === 0x0d) {
        pos += 1;
      } else {
        break;
      }
    }
    const start = pos;
    while (pos < buf.length) {
      const b = buf[pos];
      if (b === 0x20 || b === 0x09 || b === 0x0a || b === 0x0d || b === 0x23) break;
      pos += 1;
    }
    return buf.subarray(start, pos).toString('ascii');
  };

  const magic = nextToken();
  if (magic !== 'P6') throw new Error(`unsupported PPM format "${magic}" (expected P6)`);
  const width = Number(nextToken());
  const height = Number(nextToken());
  const maxval = Number(nextToken());
  if (!Number.isInteger(width) || width <= 0 || !Number.isInteger(height) || height <= 0) {
    throw new Error(`invalid PPM dimensions ${width}x${height}`);
  }
  if (maxval !== 255) throw new Error(`unsupported PPM maxval ${maxval} (expected 255)`);
  // Exactly one whitespace byte separates header from raw RGB bytes.
  pos += 1;
  const rowBytes = width * 3;
  const expected = rowBytes * height;
  if (buf.length - pos < expected) {
    throw new Error(`truncated PPM pixel payload (${buf.length - pos} < ${expected})`);
  }

  // PNG scanlines: filter byte 0 (None) followed by row RGB bytes.
  const raw = Buffer.alloc((rowBytes + 1) * height);
  for (let y = 0; y < height; y += 1) {
    const dst = y * (rowBytes + 1);
    raw[dst] = 0;
    buf.copy(raw, dst + 1, pos + y * rowBytes, pos + (y + 1) * rowBytes);
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // color type: RGB
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  const idat = zlib.deflateSync(raw);
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return Buffer.concat([
    sig,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

/**
 * Send one QEMU QMP JSON-RPC command over a loopback TCP QMP port
 * (greeting → `qmp_capabilities` → command) and resolve with `msg.return`.
 */
export function qmpCommand(qmpPort, execute, args = {}, timeoutMs = 10_000) {
  return new Promise((resolve, reject) => {
    const socket = net.connect({ host: '127.0.0.1', port: qmpPort });
    let buffer = '';
    let phase = 'greeting';
    const timer = setTimeout(() => {
      socket.destroy();
      reject(new Error(`QMP ${execute} timed out on 127.0.0.1:${qmpPort}`));
    }, timeoutMs);

    const finish = (err, value) => {
      clearTimeout(timer);
      socket.destroy();
      if (err) reject(err);
      else resolve(value);
    };

    socket.on('error', (err) => finish(err));
    socket.on('data', (chunk) => {
      buffer += chunk.toString('utf8');
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() ?? '';
      for (const line of lines) {
        if (!line.trim()) continue;
        let msg;
        try {
          msg = JSON.parse(line);
        } catch {
          continue;
        }
        if (msg.error) {
          return finish(new Error(`QMP error: ${msg.error.desc ?? JSON.stringify(msg.error)}`));
        }
        if (phase === 'greeting' && msg.QMP) {
          phase = 'caps';
          socket.write(`${JSON.stringify({ execute: 'qmp_capabilities' })}\n`);
        } else if (phase === 'caps' && msg.return !== undefined) {
          phase = 'cmd';
          socket.write(`${JSON.stringify({ execute, arguments: args })}\n`);
        } else if (phase === 'cmd' && msg.return !== undefined) {
          return finish(null, msg.return);
        }
      }
    });
  });
}

/**
 * Trigger QEMU QMP `screendump` over a loopback TCP QMP port and convert
 * the captured PPM framebuffer to PNG at `outPngPath`.
 */
export async function qmpScreendump(qmpPort, outPngPath, timeoutMs = 15_000) {
  const ppmPath = `${outPngPath}.tmp.ppm`;
  try {
    await qmpCommand(qmpPort, 'screendump', { filename: ppmPath }, timeoutMs);
    const ppm = fs.readFileSync(ppmPath);
    const png = ppmToPng(ppm);
    fs.writeFileSync(outPngPath, png);
    return outPngPath;
  } finally {
    fs.rmSync(ppmPath, { force: true });
  }
}

/**
 * Build a self-contained bash script for Linux guests/containers that
 * ensures `xvfb` + `scrot` are available, optionally launches a command
 * inside `Xvfb`, waits `delaySec`, captures a PNG screenshot, and streams
 * base64 PNG bytes to stdout between markers so no SCP/SFTP pass is needed.
 */
export function buildLinuxVisualScript({
  command = null,
  display = ':99',
  geometry = '1280x800x24',
  delaySec = 6,
} = {}) {
  const safeDisplay = /^:\d+$/.test(display) ? display : ':99';
  const safeGeom = /^\d+x\d+x\d+$/.test(geometry) ? geometry : '1280x800x24';
  const safeDelay = Math.max(0, Math.min(120, Number(delaySec) || 0));
  const lines = [
    'set -euo pipefail',
    'if ! command -v Xvfb >/dev/null 2>&1 || ! command -v scrot >/dev/null 2>&1; then',
    '  if command -v apt-get >/dev/null 2>&1; then',
    '    SUDO=""; command -v sudo >/dev/null 2>&1 && SUDO=sudo',
    '    $SUDO apt-get -o Acquire::Check-Valid-Until=false -o Acquire::Check-Date=false update -qq >&2',
    '    $SUDO env DEBIAN_FRONTEND=noninteractive apt-get install -y -qq --no-install-recommends xvfb scrot dbus-x11 >&2',
    '  elif command -v dnf >/dev/null 2>&1; then',
    '    SUDO=""; command -v sudo >/dev/null 2>&1 && SUDO=sudo',
    '    $SUDO dnf install -y -q xorg-x11-server-Xvfb scrot dbus-x11 >&2',
    '  fi',
    'fi',
    'OUT="/tmp/xplat-snap-$$.png"',
    'XVFB_PID=""',
    'APP_PID=""',
    'cleanup() { [ -n "$APP_PID" ] && kill "$APP_PID" 2>/dev/null || true; [ -n "$XVFB_PID" ] && kill "$XVFB_PID" 2>/dev/null || true; rm -f "$OUT"; }',
    'trap cleanup EXIT',
  ];

  if (command) {
    lines.push(
      `Xvfb ${safeDisplay} -screen 0 ${safeGeom} >/tmp/xplat-xvfb.log 2>&1 &`,
      'XVFB_PID=$!',
      'sleep 1',
      `DISPLAY=${safeDisplay} GDK_BACKEND=x11 WEBKIT_DISABLE_DMABUF_RENDERER=1 WEBKIT_DISABLE_COMPOSITING_MODE=1 sh -c ${JSON.stringify(command)} >/tmp/xplat-app.log 2>&1 &`,
      'APP_PID=$!',
      `sleep ${safeDelay}`
    );
  }
  lines.push(
    `DISPLAY=${safeDisplay} scrot -z "$OUT"`,
    'echo "===XPLAT_PNG_BEGIN==="',
    'base64 -w 0 "$OUT"',
    'echo ""',
    'echo "===XPLAT_PNG_END==="'
  );
  return lines.join('\n');
}

/**
 * Extract raw PNG bytes emitted between `===XPLAT_PNG_BEGIN===` and
 * `===XPLAT_PNG_END===` markers.
 */
export function extractBase64Png(output) {
  const m = /===XPLAT_PNG_BEGIN===\r?\n([A-Za-z0-9+/=\r\n]+)\r?\n===XPLAT_PNG_END===/.exec(
    String(output)
  );
  if (!m) return null;
  const b64 = m[1].replace(/\s+/g, '');
  const buf = Buffer.from(b64, 'base64');
  // Verify PNG magic signature
  if (buf.length < 8 || buf[0] !== 0x89 || buf[1] !== 0x50 || buf[2] !== 0x4e || buf[3] !== 0x47) {
    return null;
  }
  return buf;
}

/**
 * PowerShell snippet for capturing a Windows guest desktop screenshot over
 * OpenSSH (fallback when QMP framebuffer is not used).
 */
export function buildWindowsVisualScript({ command = null, delaySec = 6 } = {}) {
  const safeDelay = Math.max(0, Math.min(120, Number(delaySec) || 0));
  const parts = [
    '$ErrorActionPreference = "Stop"',
    'Add-Type -AssemblyName System.Windows.Forms',
    'Add-Type -AssemblyName System.Drawing',
  ];
  if (command) {
    parts.push(
      `$proc = Start-Process -FilePath "powershell.exe" -ArgumentList "-NoProfile","-Command",${JSON.stringify(command)} -PassThru`,
      `Start-Sleep -Seconds ${safeDelay}`
    );
  }
  parts.push(
    '$b = [System.Windows.Forms.SystemInformation]::VirtualScreen',
    '$bmp = New-Object System.Drawing.Bitmap $b.Width, $b.Height',
    '$g = [System.Drawing.Graphics]::FromImage($bmp)',
    '$g.CopyFromScreen($b.Left, $b.Top, 0, 0, $bmp.Size)',
    '$ms = New-Object System.IO.MemoryStream',
    '$bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)',
    '$g.Dispose(); $bmp.Dispose()',
    'if ($proc -and -not $proc.HasExited) { Stop-Process -Id $proc.Id -Force -ErrorAction SilentlyContinue }',
    'Write-Output "===XPLAT_PNG_BEGIN==="',
    'Write-Output ([Convert]::ToBase64String($ms.ToArray()))',
    'Write-Output "===XPLAT_PNG_END==="'
  );
  return parts.join('; ');
}
