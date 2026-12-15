#!/usr/bin/env node
/**
 * xplat-lab TUI entry point — thin by design. All logic lives in
 * `src/tui/`; this file only resolves the sibling CLI path (actions run
 * through it as child processes) and starts the terminal loop.
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { startTui } from '../src/tui/app.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
startTui(path.join(here, 'vm.mjs'));
