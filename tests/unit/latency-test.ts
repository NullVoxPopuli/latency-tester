import { module, test } from "qunit";

import { average, beatDuration, latencyOf, tempoOf, withinBeat } from "#utils/latency.ts";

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

  test("withinBeat removes whole beats", function (assert) {
    assert.strictEqual(withinBeat(700, 120), 200);
    assert.strictEqual(withinBeat(120, 120), 120);
  });
});
