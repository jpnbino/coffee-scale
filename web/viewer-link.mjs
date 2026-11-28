// Deep links into the interactive design viewer, e.g. explore.html?part=U5 or
// explore.html?net=HX_DOUT. Documentation uses them to point at the exact part
// or net a paragraph is about.

/** Reads `part` and `net` from a query string; anything malformed is ignored. */
export function viewerLink(search) {
  const params = new URLSearchParams(search);
  const part = params.get('part')?.trim() ?? '';
  const net = params.get('net')?.trim() ?? '';
  return {
    part: /^[A-Za-z]{1,4}\d{1,4}$/.test(part) ? part.toUpperCase() : null,
    net: net && net.length <= 120 ? net : null,
  };
}

/**
 * Schematic nets carry a leading `/` (`/HX_DOUT`); links may leave it out. Nets
 * local to a sheet are named with the sheet (`/Measurement/CELL_A_P`); a link
 * may give the short name (`CELL_A_P`) when exactly one known net ends with it.
 */
export function resolveNet(name, isKnown, known = []) {
  if (!name) return null;
  const bare = name.replace(/^\/+/, '');
  for (const candidate of [name, `/${bare}`]) if (isKnown(candidate)) return candidate;
  const suffix = known.filter(net => net.endsWith(`/${bare}`));
  return suffix.length === 1 ? suffix[0] : null;
}
