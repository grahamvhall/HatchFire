/**
 * Typed events from the simulation to the view, the audio and the haptics.
 * The simulation writes events to a queue of fixed size. The listeners read
 * the queue after the simulation steps of a frame, and then clear it.
 * Event objects are made once, so the simulation step does not allocate.
 */
export const enum EventType {
  PlayerFired,
}

export interface GameEvent {
  type: EventType;
  x: number;
  y: number;
}

const EVENT_QUEUE_SIZE = 64;

export class EventQueue {
  private readonly items: GameEvent[] = [];
  private count = 0;

  constructor() {
    for (let i = 0; i < EVENT_QUEUE_SIZE; i++) {
      this.items.push({ type: EventType.PlayerFired, x: 0, y: 0 });
    }
  }

  /** Add an event. If the queue is full, the event is dropped. */
  emit(type: EventType, x: number, y: number): void {
    const item = this.items[this.count];
    if (!item) return;
    item.type = type;
    item.x = x;
    item.y = y;
    this.count++;
  }

  get length(): number {
    return this.count;
  }

  at(index: number): GameEvent | undefined {
    return index < this.count ? this.items[index] : undefined;
  }

  clear(): void {
    this.count = 0;
  }
}
