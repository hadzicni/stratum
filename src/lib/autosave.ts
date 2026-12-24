export type AutosaveStatus =
  "saved" | "pending" | "saving" | "error" | "conflict" | "missing";

/** The outcome of an attempt that reached the server. */
export type SaveOutcome = "saved" | "conflict" | "missing";

const RETRY_AFTER_MS = [2_000, 5_000, 15_000];

/**
 * Saves the latest value a moment after the last change, one save at a time.
 * A failed save is repeated. A conflict stops saving until it is resolved, and
 * no value is dropped on the way.
 */
export class Autosave<T> {
  #status: AutosaveStatus = "saved";
  #pending: { value: T } | undefined;
  #running = false;
  #failures = 0;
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
    if (this.#status === "conflict" || this.#status === "missing") {
      return;
    }
    if (!this.#running) {
      this.#setStatus("pending");
      this.#schedule(this.#delay);
    }
  }

  /** Saves now instead of after the delay. */
  flush(): void {
    clearTimeout(this.#timer);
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
      this.#status === "conflict" ||
      this.#status === "missing"
    ) {
      return;
    }
    const attempt = this.#pending;
    this.#pending = undefined;
    this.#running = true;
    this.#setStatus("saving");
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
        this.#schedule(this.#delay);
      } else {
        this.#setStatus("saved");
      }
      return;
    }
    this.#pending ??= attempt;
    this.#setStatus(outcome);
    if (outcome === "error") {
      const last = RETRY_AFTER_MS.length - 1;
      this.#schedule(RETRY_AFTER_MS[Math.min(this.#failures, last)]);
      this.#failures += 1;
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
