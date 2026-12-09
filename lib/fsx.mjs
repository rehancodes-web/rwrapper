// Small file helpers for the files that must never end up half-written or misread:
// settings.json, the apply state and the route index.
import { readFileSync, writeFileSync, existsSync, renameSync, rmSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

// Reads a JSON file, or returns fallback when it does not exist. A file that is there but is not
// plain JSON (comments, trailing commas) throws an error that names the file, so nothing gets
// written on top of something we could not read. A UTF-8 BOM, which Notepad adds, is fine.
export function readJSON(file, fallback = {}) {
  if (!existsSync(file)) return fallback;
  const text = readFileSync(file, 'utf8').replace(/^﻿/, '');
  if (!text.trim()) return fallback;
  try { return JSON.parse(text); }
  catch (e) { throw new Error(`${file} is not valid JSON (${e.message}). Claude Code needs plain JSON there too: no comments or trailing commas. Fix it and run this again, nothing was changed`); }
}

// Writes to a temp file next to the target, then renames it over the target, so a crash or a
// full disk leaves either the old file or the new one, never half of one. On Windows the rename
// can fail for a moment while another program (an editor, antivirus, Claude Code itself) has the
// file open, so it retries briefly and then falls back to a plain write.
export function writeAtomic(file, text) {
  mkdirSync(dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
  try {
    writeFileSync(tmp, text);
    for (let i = 0; ; i++) {
      try { renameSync(tmp, file); return; }
      catch (e) {
        if (!['EPERM', 'EACCES', 'EBUSY'].includes(e.code)) throw e;
        if (i >= 9) { writeFileSync(file, text); rmSync(tmp, { force: true }); return; }
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 30);
      }
    }
  } catch (e) { rmSync(tmp, { force: true }); throw e; }
}

export const writeJSON = (file, obj) => writeAtomic(file, JSON.stringify(obj, null, 2) + '\n');
