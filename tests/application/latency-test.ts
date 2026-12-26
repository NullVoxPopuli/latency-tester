import { click, fillIn, find, settled, triggerEvent, visit, waitUntil } from "@ember/test-helpers";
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

/**
 * Waits until a time on the `performance.now()` clock, so that a slow tap
 * does not make every later tap slow too.
 */
function waitUntilTime(time: number) {
  return wait(Math.max(0, time - performance.now()));
}

async function startAndWaitForTheBeat() {
  await click("[data-test-surface]");
  await waitUntil(() => phase() === "running", { timeout: 8000 });
}

async function tapSteadily(count: number, intervalMs: number) {
  const first = performance.now() + intervalMs;

  for (let i = 0; i < count; i++) {
    await waitUntilTime(first + i * intervalMs);
    await press("Space");
  }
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

  test("the results keep the sound that the test ran with", async function (assert) {
    await visit("/");
    await fillIn("[data-test-bpm]", "240");
    await click("[data-test-auto-stop]");
    assert.dom("[data-test-sound]").hasValue("click");

    await fillIn("[data-test-sound]", "tap");
    await startAndWaitForTheBeat();
    assert.dom("[data-test-sound]").isDisabled();
    await tapSteadily(2, 250);
    await click("[data-test-stop]");
    assert.dom("[data-test-taps]").hasText("2 of 10");
    assert.dom("[data-test-result-sound]").hasText("Tap (short)");

    await fillIn("[data-test-sound]", "kick");
    assert.dom("[data-test-result-sound]").hasText("Tap (short)");
  });

  test("Space on the sound picker does not start a test", async function (assert) {
    await visit("/");
    await triggerEvent("[data-test-sound]", "keydown", { code: "Space" });

    assert.strictEqual(phase(), "idle");
  });

  test("copies the results", async function (assert) {
    const copied: string[] = [];
    let isBlocked = false;

    Object.defineProperty(navigator.clipboard, "writeText", {
      configurable: true,
      value: (text: string) => {
        if (isBlocked) return Promise.reject(new Error("blocked"));

        copied.push(text);

        return Promise.resolve();
      },
    });

    try {
      await visit("/");
      await fillIn("[data-test-bpm]", "240");
      await click("[data-test-auto-stop]");
      await click("[data-test-copy]");
      assert.deepEqual(copied, [], "there is nothing to copy yet");

      await startAndWaitForTheBeat();
      await tapSteadily(4, 250);
      await click("[data-test-stop]");
      await click("[data-test-copy]");
      await waitUntil(() => textOf("[data-test-copy]") === "Copied");

      assert.deepEqual(copied, [
        [
          `Latency: ${textOf("[data-test-latency]")}`,
          `Latency within one beat: ${textOf("[data-test-within-beat]")}`,
          `Tempo (BPM): ${textOf("[data-test-tempo]")}`,
          `Tap spread (goal 25 ms or less): ${textOf("[data-test-spread]")}`,
          "Sound: Click (shortest)",
        ].join("\n"),
      ]);

      isBlocked = true;
      await click("[data-test-copy]");
      await waitUntil(() => textOf("[data-test-copy]") === "Could not copy");
      assert.strictEqual(copied.length, 1);
    } finally {
      Reflect.deleteProperty(navigator.clipboard, "writeText");
    }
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

  test("stops on its own when the taps are steady", async function (assert) {
    await visit("/");
    await fillIn("[data-test-bpm]", "240");
    assert.dom("[data-test-auto-stop]").isChecked();
    assert.dom("[data-test-banner]").doesNotHaveAttribute("data-showing");

    await startAndWaitForTheBeat();
    await tapSteadily(9, 250);
    assert.strictEqual(phase(), "running", "9 taps are not enough");

    await tapSteadily(1, 250);
    assert.strictEqual(phase(), "idle");
    assert.dom("[data-test-banner]").hasAttribute("data-showing");
    assert.dom("[data-test-banner]").hasText("Latency determined");
    assert.dom("[data-test-taps]").hasText("10 of 10");
  });

  test("cannot start again for 3 beats after it stops on its own", async function (assert) {
    await visit("/");
    await fillIn("[data-test-bpm]", "240");

    await startAndWaitForTheBeat();
    await tapSteadily(10, 250);
    assert.strictEqual(phase(), "idle");
    assert.dom("[data-test-surface]").isDisabled();

    await press("Space");
    assert.strictEqual(phase(), "idle", "Space does not start a test");

    await waitUntil(() => !find("[data-test-surface]")?.hasAttribute("disabled"), {
      timeout: 3 * 250 + 500,
    });

    await press("Space");
    assert.strictEqual(phase(), "ready");

    await click("[data-test-stop]");
  });

  test("keeps going without the checkbox", async function (assert) {
    await visit("/");
    await fillIn("[data-test-bpm]", "240");
    await click("[data-test-auto-stop]");
    assert.dom("[data-test-auto-stop]").isNotChecked();

    await startAndWaitForTheBeat();
    await tapSteadily(11, 250);
    assert.strictEqual(phase(), "running");
    assert.dom("[data-test-banner]").doesNotHaveAttribute("data-showing");

    await click("[data-test-stop]");
  });

  test("an aborted test brings back the results before it", async function (assert) {
    await visit("/");
    await fillIn("[data-test-bpm]", "240");
    await click("[data-test-auto-stop]");

    await startAndWaitForTheBeat();
    await tapSteadily(4, 250);
    await click("[data-test-stop]");

    const latency = textOf("[data-test-latency]");

    assert.dom("[data-test-taps]").hasText("4 of 10");

    await press("Space");
    assert.strictEqual(phase(), "ready");
    assert.dom("[data-test-taps]").hasText("0 of 10", "a new test starts empty");

    await press("Escape");
    assert.dom("[data-test-taps]").hasText("4 of 10");
    assert.dom("[data-test-latency]").hasText(latency);
  });

  test("a stop after a tap keeps the new results", async function (assert) {
    await visit("/");
    await fillIn("[data-test-bpm]", "240");
    await click("[data-test-auto-stop]");

    await startAndWaitForTheBeat();
    await tapSteadily(4, 250);
    await click("[data-test-stop]");

    await startAndWaitForTheBeat();
    await tapSteadily(1, 250);
    await click("[data-test-stop]");

    assert.dom("[data-test-taps]").hasText("1 of 10");
  });
});
