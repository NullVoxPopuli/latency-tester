import { WINDOW } from "#utils/latency.ts";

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
        <dt>Taps in the average</dt>
        <dd data-test-taps>{{counted @session.taps.length}} of {{WINDOW}}</dd>
      </div>
    </dl>

    <details>
      <summary>Why are there two latencies?</summary>
      <p>
        Each tap belongs to one beat. If you missed the first beat, each tap belongs to the next
        beat, and the latency is one beat too long. "Latency within one beat" removes whole beats.
        If the two numbers are not the same, your setup has more than one beat of latency, or you
        missed a beat.
      </p>
    </details>
  </section>
</template>;
