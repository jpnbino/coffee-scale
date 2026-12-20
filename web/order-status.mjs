// "Can I order?" computed once from the release's own records, for the
// Build & manufacture checklist and the Overview's status line, so the two
// pages can never disagree.
import { artifactUrl } from './revision.mjs';
import { json } from './review-data.mjs';
import { orderChecks } from './stackup-model.mjs';
import { readiness } from './readiness-model.mjs';
import { measure, compare } from './manufacturability.mjs';
import { latestReview } from './review-record.mjs';

/** The readiness checklists for a revision, or null when it has no order records (historical snapshots). */
export async function orderStatus(version, data = window.releaseData) {
  if (version.id !== 'current') return null;
  const [stackup, board, check] = await Promise.all([
    fetch(artifactUrl(version, 'stackup'), { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).catch(() => null),
    version.metadata ? json(`review/${version.metadata}`).catch(() => null) : null,
    version.fabCheck ? json(`review/${version.fabCheck}`).catch(() => null) : null,
  ]);
  const order = stackup && data.manufacturing ? orderChecks(stackup, data.manufacturing, board?.bounds ?? null) : null;
  const statistics = version.statistics ? await json(`review/${version.statistics}`).catch(() => null) : null;
  const measures = version.boardMeasures ? await json(`review/${version.boardMeasures}`).catch(() => null) : null;
  const manufacturability = board && data.fabCapabilities ? compare(measure(board, statistics, measures), data.fabCapabilities) : null;
  return readiness({ validation: version.validation, order, parts: data.parts, assembly: data.assembly, check, manufacturability, review: version.boardSha256 ? latestReview(data.reviews ?? [], version.boardSha256) : undefined });
}
