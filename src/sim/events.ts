/**
 * Typed events from the simulation to the view, the audio and the haptics.
 * The simulation writes events to a queue of fixed size. The listeners read
 * the queue after the simulation steps of a frame, and then clear it.
 * Event objects are made once, so the simulation step does not allocate.
 */
export const enum EventType {
  GameStarted,
  /** value: stage number */
  StageIntro,
  StageCleared,
  PlayerFired,
  PlayerHit,
  PlayerRespawned,
  /** value: points */
  EnemyKilled,
  EnemyFired,
  DiveStarted,
  ExtraLife,
  /** An egg becomes a large bird. */
  EggHatched,
  /** A wing of a large bird is shot off. value: points */
  WingHit,
  /** value: points */
  LargeBirdKilled,
  /** A hull cell or a band cell is destroyed. value: points */
  FortressCellDestroyed,
  /** The pilot is hit. value: bonus points */
  FortressDestroyed,
  /** The fortress came down to the ship height. */
  FortressReached,
  ShieldOn,
  ShieldOff,
  /** An enemy bullet is destroyed by the shield. */
  ShieldBlock,
  GameOver,
}

export interface GameEvent {
  type: EventType;
  x: number;
  y: number;
  value: number;
}

const EVENT_QUEUE_SIZE = 64;

export class EventQueue {
  private readonly items: GameEvent[] = [];
  private count = 0;

  constructor() {
    for (let i = 0; i < EVENT_QUEUE_SIZE; i++) {
      this.items.push({ type: EventType.GameStarted, x: 0, y: 0, value: 0 });
    }
  }

  /** Add an event. If the queue is full, the event is dropped. */
  emit(type: EventType, x = 0, y = 0, value = 0): void {
    const item = this.items[this.count];
    if (!item) return;
    item.type = type;
    item.x = x;
    item.y = y;
    item.value = value;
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
