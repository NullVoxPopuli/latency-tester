import { CopyResults } from "#components/copy-results.gts";
import { STEADY_MS, WINDOW } from "#utils/latency.ts";
import { soundName } from "#utils/sounds.ts";

import type { TOC } from "@ember/component/template-only";
import type { Session } from "#utils/session.ts";

const ms = (value: number | undefined) => (value === undefined ? "–" : `${value.toFixed(1)} ms`);
const bpm = (value: number | undefined) => (value === undefined ? "–" : value.toFixed(1));
const counted = (taps: number) => Math.min(taps, WINDOW);

/**
 * Plain lines, so that they paste well into an issue or a chat.
 */
const asText = (session: Session) =>
  [
    `Latency: ${ms(session.latency)}`,
    `Latency within one beat: ${ms(session.latencyWithinBeat)}`,
    `Tempo (BPM): ${bpm(session.tempo)}`,
    `Tap spread (goal ${STEADY_MS} ms or less): ${ms(session.spread)}`,
    `Sound: ${soundName(session.run.sound)}`,
  ].join("\n");

export const Results: TOC<{ Args: { session: Session } }> = <template>
  <section class="results" aria-labelledby="results-heading">
    <div class="results__header">
      <h2 id="results-heading">Results</h2>
      <CopyResults @text={{asText @session}} @isEmpty={{eq @session.taps.length 0}} />
    </div>

    <dl class="results__stats">
      <div class="results__main">
        <dt>Latency</dt>
        <dd data-test-latency>{{ms @session.latency}}</dd>
      </div>
      <div>
        <dt>Latency within one beat</dt>
        <dd data-test-within-beat>{{ms @session.latencyWithinBeat}}</dd>
      </div>
      <div>
        <dt>Your tempo (BPM)</dt>
        <dd data-test-tempo>{{bpm @session.tempo}}</dd>
      </div>
      <div>
        <dt>Tap spread, goal {{STEADY_MS}} ms or less</dt>
        <dd data-test-spread>{{ms @session.spread}}</dd>
      </div>
      <div>
        <dt>Taps in the average</dt>
        <dd data-test-taps>{{counted @session.taps.length}} of {{WINDOW}}</dd>
      </div>
      <div>
        <dt>Sound</dt>
        <dd data-test-result-sound>{{soundName @session.run.sound}}</dd>
      </div>
    </dl>

    <details>
      <summary>Why are there two latencies?</summary>
      <p>
        "Latency" pairs each tap with one beat, so a missed or an extra tap makes it one beat too
        long or too short, and it can go below zero. "Latency within one beat" is the time from the
        beat just before each tap, so it is never negative.
      </p>
      <p>
        If your setup has more than one beat of latency, only "Latency" shows it. To check, test
        again at a different tempo: the real latency stays the same.
      </p>
    </details>

    <details>
      <summary>Is the sound throwing off my taps?</summary>
      <p>
        To check, run the test a few times with each sound. If the latency changes with the sound,
        the sound affects when you tap. If it stays about the same, the delay comes from somewhere
        else, such as your audio setup.
      </p>
      <p>
        Every sound hits exactly on the beat. Expect the latency to move a little between tests,
        even with the same sound.
      </p>
    </details>
  </section>
</template>;
