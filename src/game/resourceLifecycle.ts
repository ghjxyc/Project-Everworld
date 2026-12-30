/**
 * Phase 08-A: explicit resource ownership for streamed regions.
 *
 * Long-lived boot assets (terrain, sky, Xinglan/Wetland structures, character
 * and NPC rigs) live in the root scope for the whole session. Streamed region
 * scopes acquire shared resources through the root scope and own their
 * exclusive geometries/materials/textures/mixers. Disposing a region only
 * disposes what the region exclusively owns; shared resources survive until
 * the last owner releases them.
 */
export interface DisposableResource {
  dispose(): void;
}

export interface ScopeStats {
  id: string;
  liveResources: number;
  liveByKind: Record<string, number>;
  acquired: number;
  released: number;
  disposed: number;
}

type ResourceKind = 'geometry' | 'material' | 'texture' | 'mixer' | 'renderTarget' | 'other';

interface ResourceRecord {
  resource: DisposableResource;
  kind: string;
  refs: number;
  dispose: () => void;
  /** When set, this scope only holds a lease and must release it upstream. */
  owner?: ResourceScope;
}

export class ResourceScope {
  readonly id: string;
  readonly parent: ResourceScope | null;
  private readonly records = new Map<DisposableResource, ResourceRecord>();
  private readonly children = new Set<ResourceScope>();
  private disposed = false;
  private acquiredCount = 0;
  private releasedCount = 0;
  private disposedCount = 0;

  constructor(id: string, parent: ResourceScope | null = null) {
    this.id = id;
    this.parent = parent;
    parent?.children.add(this);
  }

  /** Registers ownership of a resource (optionally overriding disposal). */
  own<T extends DisposableResource>(
    resource: T,
    kind: ResourceKind | string = 'other',
    dispose?: () => void,
  ): T {
    if (this.disposed) throw new Error(`ResourceScope ${this.id} is already disposed.`);
    const existing = this.records.get(resource);
    if (existing) {
      existing.refs += 1;
    } else {
      this.records.set(resource, {
        resource,
        kind,
        refs: 1,
        dispose: dispose ?? (() => resource.dispose()),
      });
    }
    this.acquiredCount += 1;
    return resource;
  }

  /** Releases one ownership reference; disposes at zero. Returns true if disposed. */
  release(resource: DisposableResource): boolean {
    const record = this.records.get(resource);
    if (!record) return false;
    record.refs -= 1;
    this.releasedCount += 1;
    if (record.owner) record.owner.release(resource);
    if (record.refs > 0) return false;
    this.records.delete(resource);
    if (!record.owner) record.dispose();
    this.disposedCount += 1;
    return true;
  }

  
  /**
   * Acquires a resource from an ancestor (shared) scope. The child holds a
   * lease; releasing/disposing the child never destroys the shared resource.
   */
  acquireShared<T extends DisposableResource>(owner: ResourceScope, resource: T, kind: string): T {
    if (this.disposed) throw new Error(`ResourceScope ${this.id} is already disposed.`);
    if (!isAncestor(owner, this)) throw new Error('Shared resources must be owned by an ancestor scope.');
    // Child's local record is a lease marker; disposal releases it upstream.
    if (!this.records.has(resource)) {
      this.records.set(resource, { resource, kind, refs: 1, dispose: () => {}, owner });
    } else {
      this.records.get(resource)!.refs += 1;
    }
    this.acquiredCount += 1;
    owner.own(resource, kind);
    return resource;
  }

  /** Detaches a child without disposing it (caller takes ownership). */
  detachChild(child: ResourceScope): void {
    this.children.delete(child);
  }

  has(resource: DisposableResource): boolean {
    return this.records.has(resource);
  }

  get isDisposed(): boolean {
    return this.disposed;
  }

  get stats(): ScopeStats {
    const liveByKind: Record<string, number> = {};
    for (const record of this.records.values()) {
      liveByKind[record.kind] = (liveByKind[record.kind] ?? 0) + 1;
    }
    return {
      id: this.id,
      liveResources: this.records.size,
      liveByKind,
      acquired: this.acquiredCount,
      released: this.releasedCount,
      disposed: this.disposedCount,
    };
  }

  /** Disposes all children then all remaining exclusive resources. */
  dispose(): void {
    if (this.disposed) return;
    for (const child of [...this.children]) child.dispose();
    this.children.clear();
    this.disposed = true;
    const pending = [...this.records.values()];
    this.records.clear();
    for (const record of pending) {
      if (record.owner) {
        // Leases release upstream and never dispose shared resources directly.
        for (let i = 0; i < record.refs; i += 1) record.owner.release(record.resource);
      } else {
        record.dispose();
      }
      this.releasedCount += record.refs;
      this.disposedCount += 1;
    }
    if (this.parent) this.parent.children.delete(this);
  }
}

function isAncestor(ancestor: ResourceScope, node: ResourceScope): boolean {
  let cursor: ResourceScope | null = node.parent;
  while (cursor) {
    if (cursor === ancestor) return true;
    cursor = cursor.parent;
  }
  return false;
}

/**
 * Small deterministic LRU used by tests and by region asset caches. Pinned
 * entries are never chosen for eviction, so assets currently being parsed or
 * displayed are safe even when the cache is under pressure.
 */
export class PinnedLruCache<K, V> {
  private readonly entries = new Map<K, { value: V; bytes: number; pins: number }>();
  private totalBytes = 0;
  private evictionCount = 0;

  constructor(
    readonly maxEntries: number,
    readonly maxBytes: number,
    private readonly onEvict?: (key: K, value: V) => void,
  ) {}

  get size(): number {
    return this.entries.size;
  }

  get bytes(): number {
    return this.totalBytes;
  }

  get evictions(): number {
    return this.evictionCount;
  }

  has(key: K): boolean {
    return this.entries.has(key);
  }

  pin(key: K): boolean {
    const entry = this.entries.get(key);
    if (!entry) return false;
    entry.pins += 1;
    // Refresh recency.
    this.entries.delete(key);
    this.entries.set(key, entry);
    return true;
  }

  unpin(key: K): void {
    const entry = this.entries.get(key);
    if (!entry) return;
    entry.pins = Math.max(0, entry.pins - 1);
  }

  get(key: K): V | undefined {
    const entry = this.entries.get(key);
    if (!entry) return undefined;
    this.entries.delete(key);
    this.entries.set(key, entry);
    return entry.value;
  }

  set(key: K, value: V, bytes: number, options: { pinned?: boolean } = {}): void {
    const existing = this.entries.get(key);
    if (existing) {
      this.totalBytes -= existing.bytes;
      this.entries.delete(key);
    }
    const entry = { value, bytes: Math.max(0, bytes), pins: options.pinned ? 1 : 0 };
    this.entries.set(key, entry);
    this.totalBytes += entry.bytes;
    this.evictToLimits(key);
  }

  evictToLimits(keepKey?: K): void {
    for (const [key, entry] of this.entries) {
      if (this.entries.size <= this.maxEntries && this.totalBytes <= this.maxBytes) break;
      if (key === keepKey || entry.pins > 0) continue;
      this.entries.delete(key);
      this.totalBytes -= entry.bytes;
      this.evictionCount += 1;
      this.onEvict?.(key, entry.value);
    }
  }

  clear(): void {
    for (const [key, entry] of this.entries) this.onEvict?.(key, entry.value);
    this.entries.clear();
    this.totalBytes = 0;
  }
}