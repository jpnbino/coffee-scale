# Stackup and manufacturing control

What the design records about the physical board today, and the path from prototype data to controlled manufacturing.

## What is recorded today

The installed KiCad 10.0.8 project contains an explicit physical stackup:
top mask 0.010 mm, top copper 0.035 mm, FR4 core 1.510 mm, bottom copper
0.035 mm and bottom mask 0.010 mm. Their sum is the nominal 1.600 mm board.
White silkscreen and paste layers are recorded as surface processes without
thickness values. Finish is ENIG. The dielectric entries are epsilon_r 4.5 and
loss_tangent 0.02; these are design values, not measured material certificates.

The portal extracts those entries directly from the saved PCB and includes its
SHA-256. Missing values remain explicitly unspecified. Supplier stackup approval
has not been recorded.

The [Layer stackup page](https://jpnbino.github.io/coffee-scale/stackup.html) turns this into:

- **Order parameters**, the values a factory's order form asks for, taken from
  `release.json`. Each one is compared with the KiCad stackup and board outline,
  and the release build fails if they disagree, so the order settings cannot
  drift away from the design.
- **A cross-section** with an SMD pad and a plated through-hole, in the stackup's
  own colours, exaggerated or drawn to scale. Each layer links to its Gerber
  file on the Gerber page.
- **Track current estimates**: IPC-2221 outer-layer figures for each track width
  on the board with this copper, including nets that narrow. These are
  estimates for straight tracks; copper pours and arcs are not included.
- **Impedance**: impedance control is off in the stackup, and no net needs it,
  so the dielectric entries do not affect this design.

### Planned: flex and rigid-flex boards

The stackup page is meant to support flex and rigid-flex designs later, not
only this two-layer rigid board. It is deliberately left as it is until a real
flex design exists to build it against; nothing here describes a flex board.

What that work will need:

- **More than one stackup per board:** rigid areas, flex areas and stiffeners
  each have their own layers. The page's model (`web/stackup-model.mjs`)
  describes one stackup today and would become a list of regions.
- **A source for the regions:** a KiCad board records one stackup. Where the
  flex regions, coverlay and stiffeners are recorded (a KiCad feature or a
  project convention such as user layers) is an open question, to be settled
  with the first flex design.
- **Flex-specific checks:** bend areas, coverlay openings and stiffener
  placement, compared with the chosen maker's published flex rules.

This pipeline uses KiCad's Gerber/job, Excellon, IPC-2581, BOM, placement,
STEP, GLB, SVG and PDF exports. Gerbers describe manufactured artwork; they
do not by themselves establish material qualification or process traceability.
KiCad's project data is the design record, not a substitute for a manufacturing
execution or supplier quality system.

## Checking against makers' published limits

The Board statistics page measures the board's smallest features and compares
each with the minimum JLCPCB and PCBWay publish for standard two-layer boards
(`fab-capabilities.json`, with the pages and the date they were read). A row is
*below* when the board is under a maker's minimum, *tight* within 10 % of it,
and *unpublished* when the maker gives no figure.

- Tracks, vias, pads, drills and the outline come from the board file; copper
  pours from the fills saved in it (refill zones before a release).
- Silkscreen line width and text height are the sizes set in KiCad.
- Solder-mask strips between pads are measured on the released mask Gerbers,
  so they include mask expansion and strips between different parts.

The comparison is with published capability, not with a maker's review of
these files: a maker's engineering check, or their DFM tool, has the final
word. Values below a minimum are design decisions to make in KiCad.

## A practical path to scalable manufacturing

1. **Design baseline:** immutable source revision, build recipe/tool versions,
   source/output hashes, electrical checks, stackup, drill/pad/net inventories.
   The local release pipeline implements much of this foundation today.
2. **Supplier-approved specification:** supplier stackup ID and revision,
   laminate grade, copper and final thickness tolerances, impedance coupons
   where required, finish, mask, drill capabilities and approved deviations.
   Compare it with design intent and block release on unresolved differences.
3. **Assembly baseline:** qualified manufacturer parts and alternates,
   approved population variants, rotation/origin review and procurement status.
   Current assembly outputs remain draft until their blockers are resolved.
4. **Change control:** reviewed change request, reason, affected revisions,
   electrical/mechanical/manufacturing impact and approval evidence. A visual
   diff supports this review; it cannot replace the approval record.
5. **Production genealogy:** purchase order, PCB and component lots, assembly
   batch, board serial number, firmware/calibration revision, test results,
   rework and disposition. These records should link to the immutable baseline.

The next useful increment is a supplier-specification schema and a release gate
for its approval, before building production dashboards. Never infer approval
from a clean DRC or manufacture-ready filenames.

## Viewer appearance versus specifications

Purple/white, blue/white and other 3D colour presets are display experiments.
They do not change KiCad, Gerbers or purchase specifications. Layer opacity is
also a visual aid. Gerber transparency can reveal overlapping opposite-layer
copper, but it cannot separate traces and fills already merged on one layer.
The comparison routing view omits fills and can help inspect those tracks.
