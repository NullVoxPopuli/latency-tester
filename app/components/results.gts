import { STEADY_MS, WINDOW } from "#utils/latency.ts";

import type { TOC } from "@ember/component/template-only";
import type { Session } from "#utils/session.ts";

const ms = (value: number | undefined) => (value === undefined ? "–" : `${value.toFixed(1)} ms`);
const bpm = (value: number | undefined) => (value === undefined ? "–" : value.toFixed(1));
const counted = (taps: number) => Math.min(taps, WINDOW);

export const Results: TOC<{ Args: { session: Session } }> = <template>
  <section class="results" aria-labelledby="results-heading">
    <h2 id="results-heading">Results</h2>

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
  </section>
</template>;
