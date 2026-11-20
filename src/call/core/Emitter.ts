// LiveKit's Room extends a typed EventEmitter (`events` + `typed-emitter`).
// This small emitter does the same job without those two dependencies.
type Listener = (...args: never[]) => void;

export class Emitter<Events extends Record<string, Listener>> {
  readonly #listeners = new Map<keyof Events, Set<Listener>>();

  on<E extends keyof Events>(event: E, listener: Events[E]) {
    const listeners = this.#listeners.get(event) ?? new Set();
    listeners.add(listener);
    this.#listeners.set(event, listeners);
    return this;
  }

  off<E extends keyof Events>(event: E, listener: Events[E]) {
    this.#listeners.get(event)?.delete(listener);
    return this;
  }

  protected emit<E extends keyof Events>(
    event: E,
    ...args: Parameters<Events[E]>
  ) {
    for (const listener of this.#listeners.get(event) ?? []) {
      (listener as (...args: Parameters<Events[E]>) => void)(...args);
    }
  }
}
