import { module, test } from "qunit";

import {
  average,
  beatDuration,
  isSteady,
  latencyOf,
  latencyWithinBeat,
  spreadWithinBeat,
  STEADY_MS,
  tempoOf,
} from "#utils/latency.ts";

/**
 * The circular mean goes through sin and cos, so it is off by a tiny fraction.
 */
function round(value: number | undefined) {
  return value === undefined ? undefined : Math.round(value * 1000) / 1000;
}

module("Unit | latency", function () {
  test("beatDuration", function (assert) {
    assert.strictEqual(beatDuration(120), 500);
    assert.strictEqual(beatDuration(60), 1000);
  });

  test("average", function (assert) {
    assert.strictEqual(average([]), undefined);
    assert.strictEqual(average([1, 2, 3]), 2);
  });

  test("latencyOf pairs each tap with the beat at the same index", function (assert) {
    const beats = [0, 500, 1000, 1500];
    const taps = [120, 620, 1120];

    assert.strictEqual(latencyOf(beats, taps), 120);
    assert.strictEqual(latencyOf(beats, []), undefined);
  });

  test("latencyOf can be longer than one beat", function (assert) {
    const beats = [0, 500, 1000, 1500, 2000];
    const taps = [700, 1200, 1700];

    assert.strictEqual(latencyOf(beats, taps), 700);
  });

  test("latencyOf uses only the most recent taps", function (assert) {
    const beats = [0, 500, 1000, 1500];
    const taps = [400, 600, 1100, 1600];

    assert.strictEqual(latencyOf(beats, taps, 2), 100);
  });

  test("tempoOf", function (assert) {
    assert.strictEqual(tempoOf([100]), undefined);
    assert.strictEqual(tempoOf([0, 500, 1000]), 120);
    assert.strictEqual(tempoOf([0, 1000, 1250, 1500], 3), 240);
  });

  test("latencyWithinBeat removes whole beats", function (assert) {
    const beats = [0, 500, 1000, 1500, 2000];

    assert.strictEqual(latencyWithinBeat(beats, [], 120), undefined);
    assert.strictEqual(round(latencyWithinBeat(beats, [120, 620, 1120], 120)), 120);
    assert.strictEqual(round(latencyWithinBeat(beats, [700, 1200, 1700], 120)), 200);
  });

  test("latencyWithinBeat puts an early tap after the previous beat", function (assert) {
    const beats = [0, 500, 1000];

    assert.strictEqual(round(latencyWithinBeat(beats, [-30, 470, 970], 120)), 470);
  });

  test("latencyWithinBeat averages taps on both sides of a beat", function (assert) {
    const beats = [0, 500, 1000, 1500];
    const taps = [490, 510, 990, 1010];

    const result = latencyWithinBeat(beats, taps, 120) ?? Number.NaN;
    const fromBeat = Math.min(result, 500 - result);

    assert.strictEqual(round(fromBeat), 0, `${result}`);
  });

  test("spreadWithinBeat is 0 for taps at the same point of each beat", function (assert) {
    const beats = [0, 500, 1000, 1500];

    assert.strictEqual(spreadWithinBeat(beats, [], 120), undefined);
    assert.strictEqual(round(spreadWithinBeat(beats, [80, 580, 1080, 1580], 120)), 0);
  });

  test("spreadWithinBeat grows with scattered taps", function (assert) {
    const beats = [0, 500, 1000, 1500];
    const spread = spreadWithinBeat(beats, [60, 600, 1040, 1600], 120) ?? 0;

    assert.true(spread > 15, `${spread}`);
    assert.true(spread < 30, `${spread}`);
  });

  test("isSteady needs a full window of steady taps", function (assert) {
    const beats: number[] = [];
    const steady: number[] = [];
    const scattered: number[] = [];

    for (let i = 0; i < 12; i++) {
      beats.push(i * 500);
      steady.push(i * 500 + 100 + (i % 2) * 10);
      scattered.push(i * 500 + 100 + (i % 2) * 120);
    }

    assert.false(isSteady(beats, steady.slice(0, 9), 120), "9 taps");
    assert.true(isSteady(beats, steady.slice(0, 10), 120), "10 taps");
    assert.false(isSteady(beats, scattered, 120), "scattered taps");
  });

  test("isSteady waits until a tap that is way off leaves the window", function (assert) {
    const beats: number[] = [];
    const taps: number[] = [];

    for (let i = 0; i < 13; i++) {
      beats.push(i * 500);
      taps.push(i * 500 + 100 + (i === 2 ? 60 : 0));
    }

    const spread = spreadWithinBeat(beats, taps.slice(0, 12), 120) ?? Number.NaN;

    assert.true(spread <= STEADY_MS, `the spread alone is fine: ${spread}`);
    assert.false(isSteady(beats, taps.slice(0, 10), 120), "10 taps");
    assert.false(isSteady(beats, taps.slice(0, 12), 120), "12 taps");
    assert.true(isSteady(beats, taps, 120), "13 taps");
  });

  test("isSteady finds a tap that is way off on the other side of the beat", function (assert) {
    const beats: number[] = [];
    const steady: number[] = [];

    for (let i = 0; i < 10; i++) {
      beats.push(i * 500);
      steady.push(i * 500 + (i % 2 ? 10 : -10));
    }

    const early = steady.with(4, 4 * 500 - 60);

    assert.true(isSteady(beats, steady, 120), "around the beat");
    assert.false(isSteady(beats, early, 120), "one tap 60 ms early");
  });

  test("isSteady does not care about an extra tap", function (assert) {
    const beats: number[] = [];
    const taps: number[] = [];

    for (let i = 0; i < 12; i++) {
      beats.push(i * 500);
      taps.push(i * 500 + 100 - (i > 5 ? 500 : 0));
    }

    assert.true(isSteady(beats, taps, 120));
  });
});
