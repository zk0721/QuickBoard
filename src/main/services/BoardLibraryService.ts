import { app } from 'electron';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import type { BoardLibraryItem, BoardObject, BoardRecord, LibraryGroup, ViewportState } from '../../shared/types';

interface BoardFile {
  records: BoardRecord[];
  groups?: LibraryGroup[];
}

/**
 * Persistent board library. Snapshots are stored as plain JSON under
 * userData/boards/boards.json — no electron-store schema needed because the
 * payload is a document (array of objects), not a flat settings map.
 */
class BoardLibraryServiceImpl {
  private dir: string | null = null;
  private cache: BoardRecord[] | null = null;
  private groups: LibraryGroup[] | null = null;

  /** Lazy: never touch Electron app paths at module load time. */
  private ensure(): BoardRecord[] {
    if (!this.dir) {
      this.dir = join(app.getPath('userData'), 'boards');
      mkdirSync(this.dir, { recursive: true });
    }
    if (!this.cache || !this.groups) {
      const file = join(this.dir, 'boards.json');
      if (existsSync(file)) {
        try {
          const parsed = JSON.parse(readFileSync(file, 'utf8')) as BoardFile;
          // Older installs have no groupId / groups fields.
          this.cache = (Array.isArray(parsed.records) ? parsed.records : []).map((record) => ({
            ...record,
            groupId: record.groupId ?? null,
          }));
          this.groups = Array.isArray(parsed.groups) ? parsed.groups : [];
        } catch {
          this.cache = [];
          this.groups = [];
        }
      } else {
        this.cache = [];
        this.groups = [];
      }
    }
    return this.cache;
  }

  private flush(records: BoardRecord[]): void {
    this.cache = records;
    if (!this.dir) this.ensure();
    writeFileSync(
      join(this.dir as string, 'boards.json'),
      JSON.stringify({ records, groups: this.groups ?? [] }, null, 2),
      'utf8',
    );
  }

  /* ----------------------------- groups -------------------------------- */

  getGroups(): LibraryGroup[] {
    this.ensure();
    return [...(this.groups ?? [])];
  }

  createGroup(name: string): LibraryGroup[] {
    const trimmed = name.trim();
    this.ensure();
    if (trimmed) {
      this.groups = [...(this.groups ?? []), { id: randomUUID(), name: trimmed, createdAt: Date.now() }];
      this.flush(this.cache ?? []);
    }
    return this.getGroups();
  }

  renameGroup(id: string, name: string): void {
    const trimmed = name.trim();
    if (!trimmed) return;
    this.ensure();
    this.groups = (this.groups ?? []).map((group) => (group.id === id ? { ...group, name: trimmed } : group));
    this.flush(this.cache ?? []);
  }

  /** Deleting a group keeps its boards and returns them to ungrouped. */
  deleteGroup(id: string): void {
    const records = this.ensure();
    this.groups = (this.groups ?? []).filter((group) => group.id !== id);
    this.flush(records.map((record) => (record.groupId === id ? { ...record, groupId: null } : record)));
  }

  setGroup(ids: string[], groupId: string | null): void {
    const records = this.ensure();
    const idSet = new Set(ids);
    const valid = groupId !== null && (this.groups ?? []).some((group) => group.id === groupId);
    const target = valid ? groupId : null;
    this.flush(records.map((record) => (idSet.has(record.id) ? { ...record, groupId: target } : record)));
  }

  list(): BoardLibraryItem[] {
    return this.ensure()
      .slice()
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt)
      .map((record) => ({
        id: record.id,
        name: record.name,
        createdAt: record.createdAt,
        updatedAt: record.updatedAt,
        pinned: record.pinned,
        groupId: record.groupId ?? null,
        objectCount: record.objects.length,
      }));
  }

  get(id: string): BoardRecord | null {
    return this.ensure().find((record) => record.id === id) ?? null;
  }

  save(
    objects: BoardObject[],
    name?: string,
    existingId?: string,
    viewport?: ViewportState,
  ): BoardLibraryItem | null {
    const records = [...this.ensure()];
    const now = Date.now();
    const existing = existingId ? records.find((record) => record.id === existingId) : undefined;

    if (objects.length === 0) {
      if (existing) return null; // Never store an empty board over a saved one.
      return null;
    }

    const snapshot = structuredClone(objects);
    if (existing) {
      existing.name = name?.trim() || existing.name;
      existing.objects = snapshot;
      existing.updatedAt = now;
      if (viewport) existing.viewport = viewport;
      this.flush(records);
      return this.toItem(existing);
    }

    const record: BoardRecord = {
      id: randomUUID(),
      name: name?.trim() || defaultName(now, records.length + 1),
      createdAt: now,
      updatedAt: now,
      pinned: false,
      groupId: null,
      objects: snapshot,
      viewport,
    };
    records.push(record);
    this.flush(records);
    return this.toItem(record);
  }

  rename(id: string, name: string): void {
    const trimmed = name.trim();
    if (!trimmed) return;
    const records = [...this.ensure()];
    const record = records.find((item) => item.id === id);
    if (!record) return;
    record.name = trimmed;
    record.updatedAt = Date.now();
    this.flush(records);
  }

  deleteMany(ids: string[]): void {
    const idSet = new Set(ids);
    this.flush(this.ensure().filter((record) => !idSet.has(record.id)));
  }

  setPinned(id: string, pinned: boolean): void {
    const records = [...this.ensure()];
    const record = records.find((item) => item.id === id);
    if (!record) return;
    record.pinned = pinned;
    record.updatedAt = Date.now();
    this.flush(records);
  }

  private toItem(record: BoardRecord): BoardLibraryItem {
    return {
      id: record.id,
      name: record.name,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
      pinned: record.pinned,
      groupId: record.groupId ?? null,
      objectCount: record.objects.length,
    };
  }
}

function defaultName(now: number, index: number): string {
  const d = new Date(now);
  const pad = (v: number) => String(v).padStart(2, '0');
  return `Board ${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}-${index}`;
}

export const boardLibraryService = new BoardLibraryServiceImpl();
