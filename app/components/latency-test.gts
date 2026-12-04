import Component from "@glimmer/component";
import { registerDestructor } from "@ember/destroyable";

import { Button, Key } from "nvp.ui";

import { onDocumentKeydown } from "#app/modifiers/on-document.ts";
import { Results } from "#components/results.gts";
import { fixed } from "#utils/format.ts";
import { Session } from "#utils/session.ts";

import type Owner from "@ember/owner";

export class LatencyTest extends Component {
  session = new Session();

  constructor(owner: Owner, args: object) {
    super(owner, args);
    registerDestructor(this, this.session.destroy);
  }

  setBpm = (event: Event) => {
    const bpm = parseInt((event.target as HTMLInputElement).value, 10);

    if (bpm > 0) this.session.bpm = bpm;
  };

  /**
   * `pointerdown`, not `click`: a click comes only when the finger lifts,
   * and that adds the length of the tap to the latency.
   */
  pointerdown = (event: PointerEvent) => {
    if (event.button !== 0) return;

    this.session.tap(event.timeStamp);
  };

  keydown = (event: KeyboardEvent) => {
    if (event.code === "Escape") {
      this.session.stop();

      return;
    }

    if (event.code !== "Space" || event.repeat) return;
    if (event.target instanceof HTMLInputElement) return;

    event.preventDefault();

    if (this.session.isActive) {
      this.session.tap(event.timeStamp);
    } else {
      this.session.start();
    }
  };

  <template>
    <section class="test" aria-label="Latency test" {{onDocumentKeydown this.keydown}}>
      <div class="test__settings">
        <label class="test__field">
          <span>Beats per minute</span>
          <input
            type="number"
            min="30"
            max="300"
            value={{this.session.bpm}}
            disabled={{this.session.isActive}}
            data-test-bpm
            {{on "input" this.setBpm}}
          />
        </label>
        <span class="test__hint" data-test-beat-ms>
          {{fixed this.session.beatMs 0}}
          ms between beats
        </span>
      </div>

      <button
        type="button"
        class="test__surface"
        data-phase={{this.session.phase}}
        data-test-surface
        {{on "pointerdown" this.pointerdown}}
        {{on "click" this.session.start}}
      >
        {{#if (eq this.session.phase "idle")}}
          <span class="test__big">Start</span>
          <span>Tap here, or press <Key>Space</Key></span>
        {{else if (eq this.session.phase "ready")}}
          <span class="test__big">Get ready</span>
          <span>The beat starts after a countdown.</span>
        {{else if (eq this.session.phase "counting")}}
          <span class="test__big">{{this.session.count}}</span>
          <span>On zero, the beat plays. Tap when you hear it.</span>
        {{else}}
          <span class="test__big">Tap</span>
          <span>on each beat you hear, or press <Key>Space</Key></span>
        {{/if}}
      </button>

      <p class="visually-hidden" aria-live="polite" data-test-status>
        {{#if (eq this.session.phase "ready")}}
          Get ready.
        {{else if (eq this.session.phase "counting")}}
          {{this.session.count}}
        {{else if (eq this.session.phase "running")}}
          Tap on each beat.
        {{/if}}
      </p>

      {{#if this.session.isActive}}
        <div class="test__controls">
          {{#if (eq this.session.phase "running")}}
            <span class="test__hint">Stop when the latency stays about the same.</span>
          {{else}}
            {{! The countdown text is the accessible progress. }}
            <div class="test__countdown" aria-hidden="true"><span></span></div>
          {{/if}}
          <Button @onClick={{this.session.stop}} @tooltip="Escape" data-test-stop>
            Stop
          </Button>
        </div>
      {{/if}}
    </section>

    <Results @session={{this.session}} />
  </template>
}
