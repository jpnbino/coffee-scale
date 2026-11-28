# Mechanics, revisions and open work

What a case designer needs, what changed for Rev A, and what is still open.

## Enclosure collaboration

Share the entire mechanical package. It includes populated/bare STEP, the
native outline DXF, a local mounting-hole DXF, all component origins and a
coordinate guide. All 68 board features are read from the current IPC-2581
export; this includes the mounting holes and integral load-cell pads.

The display is parallel to the PCB, provisionally 10 mm above its top surface
at the module underside. Pico socket height, battery envelope and load-cell
mounting are not modelled. Confirm these with the physical parts.

The right-side controls deliberately extend beyond the board. Provide actuator
clearance, button plungers, USB/battery openings and a bottom buzzer opening.
Keep metal, battery foil and wiring away from the Pico antenna region.

## Rev A

Rev A is the first revision meant for a build. It starts from design iteration
E (never built) and changes:

- **Schematic:** split into a top sheet and five sheets (power input, power
  control, measurement, controller, user interface) with hierarchical pins; GND
  and 3V3 are power symbols. Connectivity is unchanged apart from the items below.
- **HX711 analog supply:** U6, a TPS7A2028 low-noise LDO, post-regulates 3V3 to
  2.8 V for AVDD and the bridge excitation, with C22 (10 µF) and C23 (100 nF at
  AVDD). Solder jumper JP1 selects the LDO (1–2, as delivered) or the shared 3V3
  rail (2–3), so both can be measured on the same board.
- **Ground pours:** 27 GND stitching vias reconnect pour areas that were cut off
  by long bottom-layer tracks and had been removed as islands; both layers are
  now nearly solid ground.
- **Clean-up:** 20 duplicate track segments removed; C4 and C5 moved slightly to
  make room for C23.

Controller, ADC, connector and control positions are unchanged. The board
remains unbuilt.

## Still to complete

- Manufacturer-approved part selection and placement review.
- Measured mechanical stack, enclosure and load-cell/platform arrangement.
- Firmware for this board, calibration, and physical testing of a Rev A board.
- A hardware and documentation license. The repository is public, but until a
  license is chosen others may read the design without permission to reuse it.
- Tagged GitHub Releases carrying the manufacturing packages.

Every push to `main` is validated and built in CI, and this portal is published
from that build. No manufacturing order has been placed.
