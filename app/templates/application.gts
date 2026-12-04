import "#app/styles.css";

import { ExternalLink, Shell, StickyFooter } from "nvp.ui";
import { ThemeToggle } from "nvp.ui/theme-toggle";

import { LatencyTest } from "#components/latency-test.gts";

<template>
  <Shell>
    <StickyFooter class="layout__footer">
      <:content>
        <div class="layout">
          <header class="layout__header">
            <h1>Sound Latency tester</h1>
            <div class="layout__header-end">
              <ThemeToggle />
            </div>
          </header>

          <main>
            <p>
              Find the delay between when a sound plays and when you hear it, for example in
              Bluetooth headphones or a VR headset. Tap on the beat, and the app averages your last
              10 taps.
            </p>
            <LatencyTest />
          </main>
        </div>
      </:content>
      <:left>
        <span>Made by
          <a href="https://nullvoxpopuli.com">NullVoxPopuli</a></span>
      </:left>
      <:right>
        <ExternalLink href="https://github.com/NullVoxPopuli/latency-tester">
          Source on GitHub
        </ExternalLink>
        <ExternalLink href="https://github.com/sponsors/NullVoxPopuli">
          Sponsor
        </ExternalLink>
      </:right>
    </StickyFooter>
  </Shell>
</template>
