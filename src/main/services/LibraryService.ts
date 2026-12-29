import { app, nativeImage } from 'electron';
import Store from 'electron-store';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { randomUUID } from 'node:crypto';
import type { LibraryGroup, LibraryItem } from '../../shared/types';

interface LibraryStoreShape {
  items: LibraryItem[];
  groups: LibraryGroup[];
}

const SUPPORTED_EXT = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.bmp']);

class LibraryServiceImpl {
  private dir: string | null = null;
  private store: Store<LibraryStoreShape> | null = null;

  /** Lazy initialization so no Electron app API is touched at module load. */
  private ensure(): Store<LibraryStoreShape> {
    if (!this.store) {
      this.dir = join(app.getPath('userData'), 'library');
      this.store = new Store<LibraryStoreShape>({ name: 'library', defaults: { items: [], groups: [] } });
    }
    return this.store;
  }

  async init(): Promise<void> {
    this.ensure();
    await mkdir(this.dirPath, { recursive: true });
  }

  private get dirPath(): string {
    this.ensure();
    return this.dir as string;
  }

  /** Absolute path of the folder that holds the actual image files. */
  getFolderPath(): string {
    return this.dirPath;
  }

  private normalize(items: LibraryItem[] | undefined): LibraryItem[] {
    // Older installs have no groupId field; treat them as ungrouped.
    return (items ?? []).map((item) => ({ ...item, groupId: item.groupId ?? null }));
  }

  getAll(): LibraryItem[] {
    return this.normalize(this.ensure().get('items', []));
  }

  getGroups(): LibraryGroup[] {
    return this.ensure().get('groups', []) ?? [];
  }

  private saveAll(items: LibraryItem[]): void {
    this.ensure().set('items', items);
  }

  private saveGroups(groups: LibraryGroup[]): void {
    this.ensure().set('groups', groups);
  }

  /* ----------------------------- groups -------------------------------- */

  createGroup(name: string): LibraryGroup[] {
    const trimmed = name.trim();
    if (!trimmed) return this.getGroups();
    const group: LibraryGroup = { id: randomUUID(), name: trimmed, createdAt: Date.now() };
    const groups = [...this.getGroups(), group];
    this.saveGroups(groups);
    return groups;
  }

  renameGroup(id: string, name: string): void {
    const trimmed = name.trim();
    if (!trimmed) return;
    this.saveGroups(this.getGroups().map((group) => (group.id === id ? { ...group, name: trimmed } : group)));
  }

  /** Deleting a group never deletes its images: they fall back to ungrouped. */
  deleteGroup(id: string): void {
    this.saveGroups(this.getGroups().filter((group) => group.id !== id));
    this.saveAll(this.getAll().map((item) => (item.groupId === id ? { ...item, groupId: null } : item)));
  }

  setItemGroup(ids: string[], groupId: string | null): void {
    const idSet = new Set(ids);
    const valid = groupId !== null && this.getGroups().some((group) => group.id === groupId);
    const target = valid ? groupId : null;
    this.saveAll(this.getAll().map((item) => (idSet.has(item.id) ? { ...item, groupId: target } : item)));
  }

  /* ------------------------------ items -------------------------------- */

  private async addBuffer(buffer: Buffer, originalName: string, extHint?: string): Promise<LibraryItem | null> {
    const image = nativeImage.createFromBuffer(buffer);
    const size = image.getSize();
    if (size.width === 0 || size.height === 0) return null;

    let ext = extname(originalName).toLowerCase();
    if (!SUPPORTED_EXT.has(ext)) ext = extHint ?? '.png';
    const id = randomUUID();
    const fileName = `${id}${ext}`;
    await writeFile(join(this.dirPath, fileName), buffer);

    const baseName = originalName.replace(/\.[^.]+$/, '') || 'Image';
    const item: LibraryItem = {
      id,
      name: baseName,
      fileName,
      createdAt: Date.now(),
      width: size.width,
      height: size.height,
      groupId: null,
    };
    this.saveAll([...this.getAll(), item]);
    return item;
  }

  async addFiles(filePaths: string[]): Promise<LibraryItem[]> {
    const added: LibraryItem[] = [];
    for (const filePath of filePaths) {
      const ext = extname(filePath).toLowerCase();
      if (!SUPPORTED_EXT.has(ext)) continue;
      try {
        const buffer = await readFile(filePath);
        const item = await this.addBuffer(buffer, filePath.split(/[\\/]/).pop() ?? 'Image', ext);
        if (item) added.push(item);
      } catch {
        // Ignore unreadable files so one bad file never aborts a multi-select import.
      }
    }
    return added;
  }

  async addDataUrl(dataUrl: string, name = 'Capture'): Promise<LibraryItem | null> {
    const match = /^data:image\/([a-zA-Z0-9+.-]+);base64,(.+)$/.exec(dataUrl);
    if (!match) return null;
    const buffer = Buffer.from(match[2], 'base64');
    const ext = match[1].toLowerCase() === 'jpeg' ? '.jpg' : `.${match[1].toLowerCase()}`;
    return this.addBuffer(buffer, name, SUPPORTED_EXT.has(ext) ? ext : '.png');
  }

  async delete(id: string): Promise<void> {
    await this.deleteMany([id]);
  }

  async deleteMany(ids: string[]): Promise<void> {
    const idSet = new Set(ids);
    const items = this.getAll();
    for (const target of items.filter((item) => idSet.has(item.id))) {
      try {
        await unlink(join(this.dirPath, target.fileName));
      } catch {
        // Already missing on disk — still remove metadata.
      }
    }
    this.saveAll(items.filter((item) => !idSet.has(item.id)));
  }

  rename(id: string, name: string): void {
    const trimmed = name.trim();
    if (!trimmed) return;
    this.saveAll(this.getAll().map((item) => (item.id === id ? { ...item, name: trimmed } : item)));
  }

  getFilePath(id: string): string | null {
    const item = this.getAll().find((entry) => entry.id === id);
    return item ? join(this.dirPath, item.fileName) : null;
  }

  /** File name used by Save As. Keeps the original extension on disk. */
  getExportName(id: string): string | null {
    const item = this.getAll().find((entry) => entry.id === id);
    if (!item) return null;
    const ext = extname(item.fileName).toLowerCase() || '.png';
    const safe = item.name.replace(/[\\/:*?"<>|]/g, '_').trim() || 'Image';
    return `${safe}${ext}`;
  }

  getDataUrl(id: string): string | null {
    const filePath = this.getFilePath(id);
    if (!filePath) return null;
    try {
      const image = nativeImage.createFromPath(filePath);
      return image.isEmpty() ? null : image.toDataURL();
    } catch {
      return null;
    }
  }
}

export const libraryService = new LibraryServiceImpl();
