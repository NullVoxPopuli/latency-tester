import Component from "@glimmer/component";
import { tracked } from "@glimmer/tracking";
import { registerDestructor } from "@ember/destroyable";

import { Button } from "nvp.ui";

import type Owner from "@ember/owner";

/**
 * How long the button says how the copy went.
 */
const FEEDBACK_MS = 2000;

interface Signature {
  Args: {
    text: string;
    isEmpty: boolean;
  };
}

export class CopyResults extends Component<Signature> {
  @tracked feedback: "Copied" | "Could not copy" | undefined;

  #timer: ReturnType<typeof setTimeout> | undefined;

  constructor(owner: Owner, args: Signature["Args"]) {
    super(owner, args);
    registerDestructor(this, () => clearTimeout(this.#timer));
  }

  copy = async () => {
    let feedback: typeof this.feedback = "Copied";

    try {
      await navigator.clipboard.writeText(this.args.text);
    } catch {
      feedback = "Could not copy";
    }

    if (this.isDestroying) return;

    clearTimeout(this.#timer);
    this.feedback = feedback;
    this.#timer = setTimeout(() => (this.feedback = undefined), FEEDBACK_MS);
  };

  <template>
    <Button
      @onClick={{this.copy}}
      @disabled={{if @isEmpty "There are no results yet"}}
      data-test-copy
    >
      {{if this.feedback this.feedback "Copy results"}}
    </Button>
    <span class="visually-hidden" aria-live="polite">{{this.feedback}}</span>
  </template>
}
