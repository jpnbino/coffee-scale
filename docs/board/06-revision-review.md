# Revision review and Gerber inspection

How to compare revisions and inspect the exact files a PCB factory receives.

The version catalogue retains viewable layouts, schematics and manufacturing
files for design iterations D and E (never built) and the current build. It checks historical
source/file hashes, then re-renders review drawings with the current toolchain.
The manufacturing files themselves are copied unchanged from their release.
These selectors are verified release snapshots, not Git commits; linking them
to Git tags is planned.

## Comparing layouts

Choose a base and comparison target on Versions & changes. The separate Board
statistics page follows the global revision selector; comparison shows base/target deltas.

The shared selector is encoded in the URL as `rev`. It controls schematic,
PCB, 3D, stackup, statistics, Gerbers and downloads across pages. The
comparison target changes this same selection. Unknown revisions are rejected
without displaying current artifacts. Historical assembly records and guides
are unavailable because they were not archived; no current records are silently
substituted. Historical 3D/STEP views are re-exported from verified archived
sources, while fabrication files retain their original release content.
Overlay colours identify added, removed and moved/modified features. The change
list zooms to components, vias or track portions. Side-by-side panels share a
viewport; blink alternates complete routing views at the selected copper layer.

Components match by UUID with a reference fallback. Straight tracks are compared
as unions of collinear intervals, so reversing endpoints, overlapping duplicates
and split/merge operations do not create false copper differences. Width, net
or layer changes remain meaningful. Arc reversal is normalized, but equivalent
arc resegmentation is not. Via changes include drill, diameter, layer span and net.

Renamed nets are not changes. Moving a net into a hierarchical sheet renames
it (`/CELL_A_P` becomes `/Measurement/CELL_A_P`) without changing what it
connects. The comparison finds these renames from the pads present in both
revisions and lists them on the *Nets* tile (hover it for the list) instead of
reporting every pad, track and via on those nets. A net counts as renamed when
the pads of the new net all came from the old one; pads that really moved to a
different net still appear as changes. The earlier revision offered by default
is the one just before the selected revision.

The first comparison omits filled copper zones, artwork, design rules and
semantic schematic changes. A source change without visible differences may
belong to one of those omitted areas. Pad shapes in routing review are simplified;
use manufacturing layers to inspect actual fabricated shapes.

*Gerber difference*, the fourth view, compares the released Gerber and drill
files of the two revisions one layer at a time, from top silkscreen to the
outline. Green areas are only in the selected revision, magenta only in the
earlier one, grey in both. A table gives the added and removed area and the
number of changed regions for every layer, and the list beside the board
zooms to each region, largest first. A layer that only one revision has, such
as the current build's paste, is named instead of compared. Areas come from
rasterising both layers at a stated resolution (normally 20 px/mm), so they are
estimates, and features finer than one pixel may not show. If the board
outline changed size or moved, a note above the table says so first: a moved
drawing origin makes every layer look changed. This compares drawn geometry
only, not Gerber attributes, and does not approve a file set.

## Manufacturing layers

The Gerber viewer renders the actual exported Gerber and Excellon files. Every
layer retains its source checksum. Layer offsets are normalized to a shared
absolute coordinate frame rather than independently fitting each image.
Layers are listed as a stack, from top silkscreen down to bottom silkscreen,
then drills and outline, each with its drawing colour. The dielectric is not
a fabrication file, so it is not listed; the Layer stackup page has it. They
are drawn in that physical order, reversed when you view the board from the
bottom, so the side facing you is always on top. You can toggle a layer, show
only one (its *Only* button, or Option/Alt-click), adjust its opacity, and fold
the stack away to give the board more room. The toolbar on the board fits the
whole board (F), zooms (+ and −), measures between two points (M; Esc stops) and
opens fullscreen. Measurements use the displayed view axes when the board is
viewed from the bottom. The line under the board says how many layers were read
and opens each file's checksum and parser notes; a warning appears above the
board only if a layer could not be drawn or the reader reported a real warning.
Mask layers display openings. Plated and non-plated drill files stay separate.

The pinned converter is gerber-to-svg 4.2.8. Basic metric dimensions, clear-polarity
masking and routed Excellon slots have regression tests. Parser notices are
retained: ignored X2 metadata is distinguished from review-required warnings.
This is a review aid, not manufacturing approval; final supplier inspection and
prototype tests remain.

## Checks before ordering

A board spin usually comes from something the electrical checks cannot see: a
part placed off its pads, a pad with no solder paste, or a footprint whose pad
numbers do not match the real part. The Gerber page puts the data for those
checks on top of the manufacturing layers.

- **Layer presets.** *Top assembly* and *Bottom assembly* show one side as the
  assembler sees it: copper, mask openings, paste, silkscreen, outline and
  drills. The bottom view is mirrored. Paste layers come from the current build's
  stencil files.
- **Placement points.** A crosshair marks where the placement file tells the
  assembler to put each part, and a dot marks pin 1. A part whose point is more
  than 0.5 mm from the centre of its courtyard is listed under *Before you
  order*, with its distance from the pad centre too. That usually means a
  footprint whose origin is pin 1, as on pin headers. A courtyard can include an
  overhang, so an entry is a prompt to check the assembler's placement preview,
  not a confirmed error.
- **Missing paste and paste coverage.** A pad of a factory-placed part with
  copper but no paste opening is listed, because reflow will not solder it. The
  stencil openings in the paste Gerbers are also measured against each pad's
  copper: coverage below 50 % or above 110 % is listed. The pad table shows the
  percentage and how many openings a pad has (an exposed pad is often split into
  several windows; U3's is about 63 %).
- **Click to identify.** Clicking a pad, track, arc, copper pour or part names
  it, highlights its whole net, and links to the
  [interactive design viewer](https://jpnbino.github.io/coffee-scale/explore.html).
- **Shareable view.** The page address follows the view: the layers shown, the
  side, the zoomed area and the selected part or net, as in
  `gerbers.html?layer=gbl,gbs,gm1&side=bottom&view=150,100,20,12&part=J4`. The
  link button in the view tools copies it, so an issue can point at exactly
  what was being discussed.
- **Guided review.** *Start review* steps through every finding and every pin
  map, smallest parts first, zooming to each part. Mark each step *Looks right*
  or *Needs a change* with a note. Answers stay in your browser for this board
  (keyed by the board file's SHA-256), and *Download record* saves them as a
  JSON file to keep or attach to an issue. Commit the file under `reviews/` in
  the repository and the portal shows it: the Gerber page and the order
  checklist on Build & manufacture name the newest record for this exact board
  file, who made it and what needs a change. A record for an older board file
  is not shown against a new one. The record is a person's review of the order
  files, not a test result, DRC run or supplier approval.
- **Pin maps.** Every part whose symbol names its pins is listed with each pad,
  pin name and net, smallest parts first. Compare each row with the
  manufacturer's datasheet, especially transistors, diodes and regulators.

These checks compare the design, the placement file and the paste openings
defined on each footprint pad. They
do not replace DRC, the assembler's own preview, or a datasheet check, and the
rotation each assembler expects can only be confirmed in their preview. The
identification uses the KiCad board data, not net attributes in the Gerber files.

