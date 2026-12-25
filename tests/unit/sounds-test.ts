import { module, test } from "qunit";

import { loadSound, onsetOf, SOUNDS } from "#utils/sounds.ts";

module("Unit | sounds", function () {
  const context = new OfflineAudioContext(1, 1, 48_000);

  test("onsetOf skips the silence before the hit", function (assert) {
    const buffer = context.createBuffer(2, 4800, 48_000);

    assert.strictEqual(onsetOf(buffer), 0, "all silent");

    buffer.getChannelData(0)[10] = 0.001;
    buffer.getChannelData(1)[480] = 0.5;
    buffer.getChannelData(0)[960] = 1;

    assert.strictEqual(onsetOf(buffer), 0.01, "the first loud sample of any channel");
  });

  for (const { id } of SOUNDS) {
    test(`${id} is loud within 5 ms of its onset`, async function (assert) {
      const { buffer, onset } = await loadSound(context, id);
      const start = Math.round(onset * buffer.sampleRate);
      const hit = buffer.getChannelData(0).slice(start, start + 0.005 * buffer.sampleRate);

      assert.true(Math.max(...hit.map(Math.abs)) > 0.5);
    });
  }
});
