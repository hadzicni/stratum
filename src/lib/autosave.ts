/** The outcome of an attempt that reached the server. */
export type SaveOutcome =
  | "saved"
  | "conflict"
  /** What it belongs to was deleted, but may come back. */
  | "missing"
  /** The user has to sign in again, in another tab. */
  | "signed-out"
  /** The server does not take this value, and will not the next time either. */
  | "refused";

export type AutosaveStatus = SaveOutcome | "pending" | "saving" | "error";

const RETRY_AFTER_MS = [2_000, 5_000, 15_000];

/**
 * Saves the latest value a moment after the last change, one save at a time.
 * A failed save is repeated. A conflict stops saving until it is resolved, and a value that is
 * refused until there is another one. No value is dropped on the way.
 */
export class Autosave<T> {
  #status: AutosaveStatus = "saved";
  #pending: { value: T } | undefined;
  #running = false;
  #failures = 0;
  /** Whether the pending value is one that the server does not take. */
  #refused = false;
  /** Whether what came during a save is saved right after it. */
  #hurried = false;
  #timer: ReturnType<typeof setTimeout> | undefined;
  readonly #listeners = new Set<() => void>();
  readonly #save: (value: T) => Promise<SaveOutcome>;
  readonly #delay: number;

  constructor(save: (value: T) => Promise<SaveOutcome>, delay = 600) {
    this.#save = save;
    this.#delay = delay;
  }

  /** The value that is not saved yet, if any. */
  get pending(): { value: T } | undefined {
    return this.#pending;
  }

  /** Whether everything has reached the server. */
  get clean(): boolean {
    return !this.#pending && !this.#running;
  }

  getStatus = (): AutosaveStatus => this.#status;

  subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  };

  push(value: T): void {
    this.#pending = { value };
    this.#refused = false;
    if (this.#status === "conflict") {
      return;
    }
    if (!this.#running) {
      this.#progress("pending");
      this.#schedule(this.#delay);
    }
  }

  /** Saves now instead of after the delay. */
  flush(): void {
    clearTimeout(this.#timer);
    this.#hurried = this.#running;
    void this.#run();
  }

  /** Continues after a conflict: with the pending value, or without it. */
  resolve(keep: boolean): void {
    if (!keep) {
      this.#pending = undefined;
    }
    this.#setStatus(this.#pending ? "pending" : "saved");
    this.flush();
  }

  async #run(): Promise<void> {
    if (
      this.#running ||
      !this.#pending ||
      this.#refused ||
      this.#status === "conflict"
    ) {
      return;
    }
    const attempt = this.#pending;
    this.#pending = undefined;
    this.#running = true;
    this.#hurried = false;
    this.#progress("saving");
    let outcome: SaveOutcome | "error";
    try {
      outcome = await this.#save(attempt.value);
    } catch {
      outcome = "error";
    }
    this.#running = false;

    if (outcome === "saved") {
      this.#failures = 0;
      if (this.#pending) {
        this.#setStatus("pending");
        if (this.#hurried) {
          this.flush();
        } else {
          this.#schedule(this.#delay);
        }
      } else {
        this.#setStatus("saved");
      }
      return;
    }
    this.#refused = outcome === "refused" && !this.#pending;
    this.#pending ??= attempt;
    this.#setStatus(outcome);
    if (outcome === "refused") {
      this.#schedule(this.#delay);
    } else if (outcome !== "conflict") {
      const last = RETRY_AFTER_MS.length - 1;
      this.#schedule(RETRY_AFTER_MS[Math.min(this.#failures, last)]);
      this.#failures += 1;
    }
  }

  /** What keeps the user from saving stays visible until it works again. */
  #progress(status: "pending" | "saving"): void {
    if (!["missing", "signed-out", "refused"].includes(this.#status)) {
      this.#setStatus(status);
    }
  }

  #schedule(delay: number): void {
    clearTimeout(this.#timer);
    this.#timer = setTimeout(() => void this.#run(), delay);
  }

  #setStatus(status: AutosaveStatus): void {
    if (this.#status !== status) {
      this.#status = status;
      this.#listeners.forEach((listener) => listener());
    }
  }
}
