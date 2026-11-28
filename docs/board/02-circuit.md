# Circuit and power

How the board measures weight, powers itself from USB-C or a single lithium cell, and wakes and sleeps.

## Controller and measurements

![Measurement chain: load cell bridge, C6 filter, HX711 at gain 128 and 10 samples per second, Pico W and firmware filtering, with signal and noise budget](diagrams/measurement-chain.svg)

The Pico W connects to an I²C OLED and an [HX711](https://jpnbino.github.io/coffee-scale/explore.html?part=U5) with four solder pads for a
four-wire load cell. The intended cell capacity is 2 kg. Wire colours must be
identified from the actual load cell; they are not a universal pinout.

The bridge signal is tiny: about 1.6 µV per gram if the prototype calibration
holds for this cell, so a tenth of a gram is roughly 160 nV. The HX711 sees it on
[CELL_A_P](https://jpnbino.github.io/coffee-scale/explore.html?net=CELL_A_P) and [CELL_A_N](https://jpnbino.github.io/coffee-scale/explore.html?net=CELL_A_N), after the 10 nF C0G capacitor [C6](https://jpnbino.github.io/coffee-scale/explore.html?part=C6). Its
RATE pin is tied to ground, fixing the output at 10 samples per second, and the
Pico reads it over [HX_DOUT](https://jpnbino.github.io/coffee-scale/explore.html?net=HX_DOUT) and [HX_SCK](https://jpnbino.github.io/coffee-scale/explore.html?net=HX_SCK).

### Analog supply and the A/B noise test

The bridge excitation (E+) and the HX711 analog supply and reference (AVDD) share
one net, [AVDD_HX](https://jpnbino.github.io/coffee-scale/explore.html?net=AVDD_HX). Solder jumper [JP1](https://jpnbino.github.io/coffee-scale/explore.html?part=JP1) chooses where it comes from:

- **1–2, as delivered (copper bridge):** [U6](https://jpnbino.github.io/coffee-scale/explore.html?part=U6), a TPS7A2028 low-noise LDO, post-regulates
  the 3V3 rail to 2.8 V, with [C22](https://jpnbino.github.io/coffee-scale/explore.html?part=C22) at its output and [C23](https://jpnbino.github.io/coffee-scale/explore.html?part=C23) at the AVDD pin.
  Because the buck-boost holds 3.3 V over the whole battery range, the LDO stays
  in regulation; its rejection reduces the switcher ripple and Wi-Fi bursts that
  would otherwise reach the bridge.
- **2–3:** the shared 3V3 rail directly, as in the earlier design iterations.

To compare them, measure with 1–2, then cut the bridge between pads 1 and 2 and
bridge 2–3 with solder; use the noise checks in the firmware repository (inputs
shorted, unloaded, fixed mass, Wi-Fi on and off). The measurement is ratiometric:
counts per gram do not change with the supply, but at 2.8 V the bridge signal is
about 15 % smaller in volts, so the LDO has to remove more than that share of
noise to be worthwhile. VSUP and DVDD stay on 3V3, the higher of the two supplies,
as the HX711 datasheet asks when its on-chip regulator is not used. This is a
design intent; neither option has been measured yet.

The carrier supplies regulated 3.3 V to Pico pin 36. Pin 37, 3V3_EN, is grounded
to disable the Pico's onboard regulator. VSYS and VBUS are unused. **Do not
connect the Pico USB port while using this external-power arrangement.**

## Battery and charging

![Power path: USB-C through D1 to SYS_PRE, charger U1 to the cell, PMOS Q4 load sharing, master switch SW6, load switch U4 enabled by HOLD_EN, buck-boost U3 to 3V3](diagrams/power-path.svg)

USB-C is charging/power only, with separate CC pull-downs. An [MCP73831](https://jpnbino.github.io/coffee-scale/explore.html?part=U1) charges
a single 4.2 V lithium cell, provisionally at 100 mA with a 10 kΩ PROG resistor.
A load-sharing pair, Schottky [D1](https://jpnbino.github.io/coffee-scale/explore.html?part=D1) and PMOS [Q4](https://jpnbino.github.io/coffee-scale/explore.html?part=Q4), lets the board run while charging: with USB present D1 feeds [SYS_PRE](https://jpnbino.github.io/coffee-scale/explore.html?net=SYS_PRE) and Q4 is held off; without USB, Q4 connects the cell.
DW01A protection and opposing MOSFETs separate raw cell negative, BATT_NEG,
from protected circuit ground. Do not bypass that protection by shorting them.

LP503040 describes the intended cell size, not a complete approved battery
specification. Cell chemistry, ratings, temperature limits and JST polarity
remain to be verified. There is no battery thermistor circuit.

## Controls and shutdown

![Wake, hold and shutdown timing: centre press raises HOLD_EN, the 3.3 V rail comes up, firmware raises PWR_HOLD within about one second, and power turns off after firmware releases it](diagrams/wake-sequence.svg)

Two top buttons provide TARE and START/STOP. The Same Sky TS43 switch provides
momentary up/down and centre press; it is not a quadrature encoder.
Centre press starts the hardware wake circuit ([Q5](https://jpnbino.github.io/coffee-scale/explore.html?part=Q5), D3) by charging [HOLD_EN](https://jpnbino.github.io/coffee-scale/explore.html?net=HOLD_EN), which turns on the [TPS22919](https://jpnbino.github.io/coffee-scale/explore.html?part=U4) load switch. Q6 passes the press
to GP14 as an isolated, active-high signal, kept away from the raw switch and
battery voltage. [C20](https://jpnbino.github.io/coffee-scale/explore.html?part=C20) holds the supply on for a nominal ~1 s; check the usable
start-up time on the bench. Firmware must assert [PWR_HOLD](https://jpnbino.github.io/coffee-scale/explore.html?net=PWR_HOLD) within that time,
before Wi-Fi initialization, and wait for centre release before shutdown. The intended inactivity timer is one hour; firmware is not included.

The master switch disconnects the system load. Charging and battery protection
remain active. The piezo buzzer is bottom-mounted and requires external PWM
drive, nominally around 4 kHz.
