import { promises as fs } from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { seal, open } from '../../sandbox/station-support/transport.mjs';
const folder = process.argv[3];
const password = 'SYNTHETIC-interoperability-only-2026';
const expected = { version:1, session_id:'interop', object_id:'synthetic', kind:'private', note:'केवल काल्पनिक परीक्षण '.repeat(5000) };
if (process.argv[2] === 'create') {
  await fs.mkdir(folder, {recursive:true});
  await fs.writeFile(path.join(folder,'plain.json'),JSON.stringify(expected));
  await fs.writeFile(path.join(folder,'web.nsae'),await seal(expected,password));
} else {
  const result = await open(new Uint8Array(await fs.readFile(path.join(folder,'android.nsae'))), password, expected);
  assert.deepEqual(result, expected);
  console.log('PASS actual Android NSAE0001 -> WebCrypto, multi-record Hindi JSON');
}
