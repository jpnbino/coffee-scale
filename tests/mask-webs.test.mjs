import test from 'node:test';
import assert from 'node:assert/strict';
import { aperturePolygons, readOpenings, polygonGap, maskWebs, maskSummary } from '../tools/mask-webs.mjs';
import { measure } from '../web/manufacturability.mjs';
import { methodNote } from '../web/statistics.mjs';

const gerber = body => `%FSLAX46Y46*%\n%MOMM*%\n%AMFreePoly0*\n4,1,4,-0.5,-0.5,0.5,-0.5,0.5,0.5,-0.5,0.5,-0.5,-0.5,$1*%\n%ADD10R,1.000000X0.400000*%\n%ADD11C,0.600000*%\n%ADD12RoundRect,0.100000X-0.400000X-0.200000X0.400000X-0.200000X0.400000X0.200000X-0.400000X0.200000X0*%\n%ADD13FreePoly0,0.000000*%\n%ADD14O,0.600000X1.200000*%\n${body}\nM02*\n`;

test('apertures become polygons of the right size', () => {
  const box = poly => [Math.min(...poly.map(p => p[0])), Math.min(...poly.map(p => p[1])), Math.max(...poly.map(p => p[0])), Math.max(...poly.map(p => p[1]))];
  assert.deepEqual(box(aperturePolygons('R', ['1', '0.4'])[0]), [-0.5, -0.2, 0.5, 0.2]);
  const rr = box(aperturePolygons('RoundRect', '0.1X-0.4X-0.2X0.4X-0.2X0.4X0.2X-0.4X0.2X0'.split('X'))[0]);
  assert.deepEqual(rr.map(v => Math.round(v * 1000) / 1000), [-0.5, -0.3, 0.5, 0.3]);
  const oval = box(aperturePolygons('O', ['0.6', '1.2'])[0]);
  assert.deepEqual(oval.map(v => Math.round(v * 1000) / 1000), [-0.3, -0.6, 0.3, 0.6]);
  assert.equal(aperturePolygons('P', ['1']), null);
});

test('gap between polygons: edge to edge, zero when they overlap', () => {
  const sq = (x, y) => [[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]];
  assert.equal(Math.round(polygonGap(sq(0, 0), sq(1.25, 0)) * 1000) / 1000, 0.25);
  assert.equal(polygonGap(sq(0, 0), sq(0.5, 0.5)), 0);
});

test('openings are read with their part, in board axes, and webs are measured', () => {
  const source = gerber([
    '%TO.C,U1*%', 'D10*', 'X0Y0D03*', 'X0Y-650000D03*', '%TD*%',
    '%TO.C,R1*%', 'D11*', 'X2000000Y0D03*', '%TD*%',
    '%TO.C,J1*%', 'D13*', 'X0Y-5000000D03*', 'X0Y-5000000D03*', '%TD*%',
    'G36*', 'X0Y0D02*', 'X1Y0D01*', 'G37*',
  ].join('\n'));
  const { openings, regions, unknown } = readOpenings(source);
  assert.equal(openings.length, 5); assert.equal(regions, 1); assert.equal(unknown, 0);
  assert.deepEqual([openings[1].ref, openings[1].x, openings[1].y], ['U1', 0, 0.65]);
  const board = { components: [{ ref: 'U1', pads: [{ number: '1', x: 0, y: 0 }, { number: '2', x: 0, y: 0.65 }] }] };
  const webs = maskWebs(openings, { board });
  // U1's two pads: 0.65 pitch, 0.4 tall → 0.25 web; the doubled J1 flash is one opening.
  assert.deepEqual(webs.map(w => [w.value, w.between.join(' / ')]), [[0.25, 'U1 pad 1 / U1 pad 2']]);
});

test('summary feeds the manufacturability row and its method note', () => {
  const top = gerber(['%TO.C,U1*%', 'D10*', 'X0Y0D03*', 'X0Y-550000D03*', '%TD*%'].join('\n'));
  const bottom = gerber(['%TO.C,C1*%', 'D11*', 'X0Y0D03*', 'X800000Y0D03*', '%TD*%'].join('\n'));
  const summary = maskSummary([{ source: top, side: 'top' }, { source: bottom, side: 'bottom' }]);
  assert.equal(summary.openings, 4);
  assert.equal(summary.web.value, 0.15);
  assert.match(summary.web.where.label, /U1 to U1 \(top mask\)/);
  assert.deepEqual(summary.web.values, [0.15, 0.2]);
  const board = { components: [], segments: [], arcs: [], vias: [], outline: null };
  assert.equal(measure(board, null, { mask: summary }).maskWeb.value, 0.15);
  assert.match(methodNote({ mask: summary }), /released mask Gerbers.*4 pad openings/);
});
