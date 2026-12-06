// SPDX-License-Identifier: MIT
import { execFileSync } from 'node:child_process';
import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { readPrivate } from '../../local-runtime/private-file.mjs';
import { parseStrict, keys, need, decodeUTF8 } from '../../local-runtime/primitives.mjs';
import { digest } from '../../local-runtime/contracts.mjs';
import { perform } from '../../local-runtime/worker.mjs';

const MAX_RETURN = 2_000_000;
const MAX_MANIFEST = 32_000;
const hash = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);

/** Check original bytes against the work order and recompute Alpha output on the reviewer's installation. */
export async function reviewDelivery(alphaCli, orderPath, handoffPath, resultPath, manifestPath) {
  const orderBytes = readPrivate(orderPath, MAX_MANIFEST);
  const handoff = readPrivate(handoffPath, MAX_RETURN);
  const result = readPrivate(resultPath, MAX_RETURN);
  const manifestBytes = readPrivate(manifestPath, MAX_MANIFEST);
  const order = parseStrict(decodeUTF8(orderBytes), MAX_MANIFEST);
  const manifest = parseStrict(decodeUTF8(manifestBytes), MAX_MANIFEST);
  keys(order, ['schema', 'target', 'deliverable', 'sourceSha256', 'handoffSha256', 'order']);
  keys(order.order, ['jobId', 'missionId', 'digest']);
  keys(manifest, ['schema', 'sourceSha256', 'handoffSha256', 'returnSha256', 'orders', 'artifactSha256', 'scope']);
  need(order.schema === 'agijobsv0.sovereign-work-order.v1' && order.target === 'sovereign-test' &&
    order.deliverable === 'alpha-catalog-reconciliation' &&
    manifest.schema === 'alpha.sovereign-evidence.v1' && manifest.scope === 'recomputed-catalog-output' &&
    hash(order.sourceSha256) && order.sourceSha256 === manifest.sourceSha256 &&
    order.handoffSha256 === digest(handoff) && manifest.handoffSha256 === order.handoffSha256 &&
    manifest.returnSha256 === digest(result), 'SOVEREIGN_EVIDENCE_BINDING');
  need(Array.isArray(manifest.orders) && manifest.orders.some(row =>
    row?.jobId === order.order.jobId && row?.missionId === order.order.missionId &&
    row?.digest === order.order.digest), 'SOVEREIGN_ORDER_MISMATCH');

  // The executable is an operator-supplied installed Alpha entry point, never a path in job data.
  const env = { ...process.env };
  delete env.NODE_OPTIONS;
  delete env.NODE_PATH;
  const recomputed = execFileSync(process.execPath, [
    realpathSync(alphaCli), 'sovereign-evidence', resolve(handoffPath), resolve(resultPath),
  ], { env, maxBuffer: MAX_MANIFEST, timeout: 60_000, stdio: ['ignore', 'pipe', 'pipe'] });
  need(recomputed.equals(manifestBytes), 'SOVEREIGN_RECOMPUTATION_MISMATCH');
  need(digest(readPrivate(handoffPath, MAX_RETURN)) === digest(handoff) &&
    digest(readPrivate(resultPath, MAX_RETURN)) === digest(result), 'SOVEREIGN_INPUT_CHANGED');

  const files = [
    ['work-order.json', orderBytes],
    ['alpha-manifest.json', manifestBytes],
  ].map(([name, bytes]) => ({ name, content: decodeUTF8(bytes), sha256: digest(bytes) }));
  const custody = await perform('evidence', {
    schema: 'agi-fleet/local-task/v1', action: 'evidence-inspect', workspace: 'files',
    input: { files }, review: 'none', sourceActor: null, sourceController: null,
  });
  const { inventory } = parseStrict(custody.files[0].content, MAX_MANIFEST);
  need(inventory.length === files.length && inventory.every(file => file.matches), 'SOVEREIGN_CUSTODY_MISMATCH');
  return {
    schema: 'agi-fleet.sovereign-evidence-review.v1', target: 'sovereign-test',
    workOrderSha256: digest(orderBytes), manifestSha256: digest(manifestBytes),
    handoffSha256: manifest.handoffSha256, returnSha256: manifest.returnSha256,
    sourceSha256: manifest.sourceSha256, scope: 'recomputed-catalog-and-byte-integrity',
  };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    need(process.argv.length === 7, 'USAGE_ALPHA_CLI_ORDER_HANDOFF_RETURN_MANIFEST');
    const report = await reviewDelivery(...process.argv.slice(2));
    process.stdout.write(JSON.stringify(report) + '\n');
  } catch (error) {
    process.stderr.write(
      'SOVEREIGN review refused: ' + (/^[A-Z0-9_]+$/.test(error.message) ? error.message : 'REVIEW_FAILED') + '\n',
    );
    process.exitCode = 1;
  }
}
