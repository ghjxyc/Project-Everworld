export type EntityId = number;

interface ComponentEntry {
  value: unknown;
}

/**
 * Lightweight entity/component registry. It intentionally avoids archetype
 * complexity: components live in string-keyed maps, entities are integer ids,
 * and gameplay systems are plain functions registered with `addSystem`.
 * This is enough for enemies, interactables and future NPCs while keeping the
 * renderer and pure gameplay rules decoupled.
 */
export class EcsWorld {
  private nextId = 1;
  private readonly entities = new Set<EntityId>();
  private readonly components = new Map<string, Map<EntityId, ComponentEntry>>();
  private readonly systems: ((dt: number) => void)[] = [];

  createEntity(): EntityId {
    const id = this.nextId;
    this.nextId += 1;
    this.entities.add(id);
    return id;
  }

  destroyEntity(id: EntityId): void {
    if (!this.entities.delete(id)) return;
    for (const bucket of this.components.values()) bucket.delete(id);
  }

  isAlive(id: EntityId): boolean {
    return this.entities.has(id);
  }

  addComponent<T>(id: EntityId, name: string, value: T): T {
    if (!this.entities.has(id)) throw new Error(`Entity ${id} does not exist.`);
    let bucket = this.components.get(name);
    if (!bucket) {
      bucket = new Map<EntityId, ComponentEntry>();
      this.components.set(name, bucket);
    }
    bucket.set(id, { value });
    return value;
  }

  getComponent<T>(id: EntityId, name: string): T | undefined {
    return this.components.get(name)?.get(id)?.value as T | undefined;
  }

  hasComponent(id: EntityId, name: string): boolean {
    return this.components.get(name)?.has(id) === true;
  }

  removeComponent(id: EntityId, name: string): void {
    this.components.get(name)?.delete(id);
  }

  query(...names: string[]): EntityId[] {
    if (names.length === 0) return [...this.entities];
    const first = this.components.get(names[0]!);
    if (!first) return [];
    const result: EntityId[] = [];
    for (const id of first.keys()) {
      if (!this.entities.has(id)) continue;
      let matches = true;
      for (let i = 1; i < names.length; i += 1) {
        if (!this.components.get(names[i]!)?.has(id)) {
          matches = false;
          break;
        }
      }
      if (matches) result.push(id);
    }
    return result;
  }

  addSystem(system: (dt: number) => void): () => void {
    this.systems.push(system);
    return () => {
      const index = this.systems.indexOf(system);
      if (index >= 0) this.systems.splice(index, 1);
    };
  }

  update(dt: number): void {
    for (const system of [...this.systems]) system(dt);
  }

  clear(): void {
    this.entities.clear();
    this.components.clear();
    this.systems.length = 0;
    this.nextId = 1;
  }

  getEntityCount(): number {
    return this.entities.size;
  }
}