import { parentPort, workerData } from 'node:worker_threads';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { parseFrontmatter } from './frontmatter.mjs';
import { tokenize, isLatin, countWords } from './text.mjs';
import { signature } from './minhash.mjs';

const out = [];
for (const e of workerData) {
  try {
    const src = readFileSync(e.file, 'utf8');
    const { data, body } = parseFrontmatter(src);
    const descFull = [data.description, data.when_to_use].filter(Boolean).join(' ');
    const desc = descFull.slice(0, 1536);
    const norm = body.replace(/\s+/g, ' ').trim();
    const bodyToks = tokenize(norm);
    const nameToks = tokenize(e.folder.replace(/[-_:]/g, ' ') + ' ' + (data.name || '').replace(/[-_]/g, ' '));
    out.push({
      ...e,
      fmName: data.name || '',
      desc,
      descLen: descFull.length,
      bodyLen: body.length,
      latin: isLatin(desc + ' ' + norm.slice(0, 400)),
      flags: {
        dmi: String(data['disable-model-invocation']) === 'true',
        userInvocable: String(data['user-invocable']) !== 'false',
        fork: data.context === 'fork',
        hooks: !!data.hooks,
        agent: !!data.agent,
        allowedTools: !!data['allowed-tools'],
      },
      hash: createHash('sha1').update(norm.toLowerCase()).digest('hex').slice(0, 16),
      sig: signature(bodyToks.slice(0, 1500)),
      toks: { name: nameToks, desc: tokenize(desc), body: bodyToks.slice(0, 220) },
      deep: countWords(body), // for the router, which reads further into a skill than the sorter needs
    });
  } catch (err) {
    out.push({ ...e, error: String(err.message || err) });
  }
}
parentPort.postMessage(out);
