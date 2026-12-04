import { click, fillIn, find, settled, visit, waitUntil } from "@ember/test-helpers";
import { module, test } from "qunit";
import { setupApplicationTest } from "ember-qunit";

/**
 * Template text spans lines, so the white space is collapsed first.
 */
function textOf(selector: string) {
  return (find(selector)?.textContent ?? "").replace(/\s+/gu, " ").trim();
}

function phase() {
  return find("[data-test-surface]")?.getAttribute("data-phase");
}

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function press(code: string) {
  document.dispatchEvent(new KeyboardEvent("keydown", { code, bubbles: true, cancelable: true }));
  await settled();
}

module("Application | latency test", function (hooks) {
  setupApplicationTest(hooks);

  test("measures the latency of taps on the beat", async function (assert) {
    await visit("/");

    await fillIn("[data-test-bpm]", "240");
    assert.dom("[data-test-beat-ms]").hasText("250 ms between beats");

    await click("[data-test-surface]");
    assert.strictEqual(phase(), "ready");
    assert.dom("[data-test-bpm]").isDisabled();
    assert.dom("[data-test-latency]").hasText("–");

    await waitUntil(() => phase() === "running", { timeout: 8000 });

    for (let i = 0; i < 4; i++) {
      await wait(250);
      await press("Space");
    }

    assert.dom("[data-test-taps]").hasText("4 of 10");
    assert.true(
      /^-?\d+\.\d ms$/u.test(textOf("[data-test-latency]")),
      textOf("[data-test-latency]"),
    );

    const tempo = Number(textOf("[data-test-tempo]"));

    assert.true(Math.abs(tempo - 240) < 30, `tempo: ${tempo}`);

    await click("[data-test-stop]");
    assert.strictEqual(phase(), "idle");
    assert.dom("[data-test-bpm]").isNotDisabled();
    assert.dom("[data-test-taps]").hasText("4 of 10", "the results stay after a stop");
  });

  test("Escape stops the countdown", async function (assert) {
    await visit("/");

    await press("Space");
    assert.strictEqual(phase(), "ready");

    await press("Escape");
    assert.strictEqual(phase(), "idle");
    assert.dom("[data-test-stop]").doesNotExist();
  });

  test("taps before the beat starts do not count", async function (assert) {
    await visit("/");

    await click("[data-test-surface]");
    await press("Space");
    await click("[data-test-stop]");

    assert.dom("[data-test-taps]").hasText("0 of 10");
  });
});
