import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { IPC } from '../../shared/ipc-channels';
import type { LibraryGroup, LibraryItem } from '../../shared/types';
import { Icon } from '../components/Icons';
import { useI18n } from '../i18n/useI18n';
import styles from './Library.module.css';

const MIME = 'application/x-quickboard-image';
const ALL = 'all';
const UNGROUPED = 'ungrouped';

export function LibraryApp() {
  const { t } = useI18n();
  const [items, setItems] = useState<LibraryItem[]>([]);
  const [groups, setGroups] = useState<LibraryGroup[]>([]);
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [activeGroup, setActiveGroup] = useState<string>(ALL);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [groupInputMode, setGroupInputMode] = useState<'new' | 'rename' | null>(null);
  const [groupInput, setGroupInput] = useState('');
  const [status, setStatus] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const statusTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const flash = (message: string) => {
    setStatus(message);
    if (statusTimer.current) clearTimeout(statusTimer.current);
    statusTimer.current = setTimeout(() => setStatus(''), 3200);
  };

  const load = async () => {
    const [list, nextGroups] = await Promise.all([
      window.boardApi.getLibrary(),
      window.boardApi.getLibraryGroups(),
    ]);
    setItems(list);
    setGroups(nextGroups);
    setSelected((current) => new Set([...current].filter((id) => list.some((item) => item.id === id))));
    setActiveGroup((current) =>
      current === ALL || current === UNGROUPED || nextGroups.some((group) => group.id === current)
        ? current
        : ALL,
    );
    const entries = await Promise.all(
      list.map(async (item) => [item.id, await window.boardApi.getLibraryImageDataUrl(item.id)] as const),
    );
    const map: Record<string, string> = {};
    for (const [id, dataUrl] of entries) if (dataUrl) map[id] = dataUrl;
    setThumbs(map);
  };

  useEffect(() => {
    void load();
    return window.boardApi.onChannel(IPC.LIBRARY_CHANGED, () => void load());
  }, []);

  const onImport = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    const paths = files.map((file) => file.path).filter((path): path is string => !!path);
    if (paths.length > 0) await window.boardApi.addLibraryImages(paths);
    e.target.value = '';
  };

  const toggle = (id: string) => {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const visible = items.filter((item) => {
    if (activeGroup === ALL) return true;
    if (activeGroup === UNGROUPED) return item.groupId === null;
    return item.groupId === activeGroup;
  });

  const groupName = (id: string | null) => groups.find((group) => group.id === id)?.name ?? t('group.ungrouped');

  const onDelete = async (ids: string[]) => {
    if (ids.length === 0) return;
    if (!window.confirm(ids.length === 1 ? t('library.confirmDelete') : `${t('library.confirmDeleteMany')} (${ids.length})`)) return;
    await window.boardApi.deleteLibraryItems(ids);
    setSelected(new Set());
  };

  const commitRename = (item: LibraryItem) => {
    if (editName.trim()) void window.boardApi.renameLibraryItem(item.id, editName.trim());
    setEditingId(null);
  };

  const onSaveAs = async (ids: string[]) => {
    if (ids.length === 0) return;
    const saved = await window.boardApi.saveLibraryImages(ids);
    if (saved > 0) flash(`${t('library.saved')} (${saved})`);
  };

  const commitGroupInput = () => {
    const name = groupInput.trim();
    const mode = groupInputMode;
    setGroupInputMode(null);
    setGroupInput('');
    if (!name) return;
    if (mode === 'new') {
      void window.boardApi.createLibraryGroup(name).then((next) => {
        const created = next[next.length - 1];
        if (created) setActiveGroup(created.id);
      });
    } else if (mode === 'rename' && activeGroup !== ALL && activeGroup !== UNGROUPED) {
      void window.boardApi.renameLibraryGroup(activeGroup, name);
    }
  };

  const onDeleteGroup = () => {
    if (activeGroup === ALL || activeGroup === UNGROUPED) return;
    if (!window.confirm(t('group.confirmDelete'))) return;
    void window.boardApi.deleteLibraryGroup(activeGroup);
    setActiveGroup(ALL);
  };

  const onMoveTo = (value: string) => {
    if (!value || selected.size === 0) return;
    const groupId = value === UNGROUPED ? null : value;
    void window.boardApi.setLibraryItemGroup([...selected], groupId);
  };

  const onDragStart = (e: DragEvent<HTMLDivElement>, item: LibraryItem) => {
    e.dataTransfer.setData(MIME, JSON.stringify({ libraryId: item.id, name: item.name }));
    e.dataTransfer.effectAllowed = 'copy';
    void window.boardApi.beginLibraryDrag(item.id);
  };

  const chips: { id: string; name: string; count: number }[] = [
    { id: ALL, name: t('group.all'), count: items.length },
    { id: UNGROUPED, name: t('group.ungrouped'), count: items.filter((item) => item.groupId === null).length },
    ...groups.map((group) => ({
      id: group.id,
      name: group.name,
      count: items.filter((item) => item.groupId === group.id).length,
    })),
  ];

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <h1 className={styles.title}>{t('library.title')}</h1>
        <div className={styles.actions}>
          <button type="button" className={styles.textButton} onClick={() => fileInputRef.current?.click()}>
            <Icon name="folder" size={14} />
            {t('library.import')}
          </button>
          <button type="button" className={styles.textButton} onClick={() => void window.boardApi.openLibraryFolder()}>
            {t('library.openFolder')}
          </button>
          <button
            type="button"
            className={styles.textButton}
            disabled={selected.size === 0}
            onClick={() => void onSaveAs([...selected])}
          >
            {t('library.saveAs')}
          </button>
          <button
            type="button"
            className={styles.textButton}
            onClick={() =>
              setSelected(new Set(selected.size === visible.length ? [] : visible.map((item) => item.id)))
            }
          >
            {t('library.selectAll')}
          </button>
          <button
            type="button"
            className={styles.textButton}
            disabled={selected.size === 0}
            onClick={() => void onDelete([...selected])}
          >
            {t('library.deleteSelected')}
          </button>
        </div>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={(e) => void onImport(e)}
        />
      </div>
      <div className={styles.hint}>{t('library.hint')}</div>

      <div className={styles.groupBar}>
        <div className={styles.chips}>
          {chips.map((chip) => (
            <button
              key={chip.id}
              type="button"
              className={`${styles.chip} ${activeGroup === chip.id ? styles.chipActive : ''}`}
              onClick={() => setActiveGroup(chip.id)}
            >
              {chip.name}<span className={styles.chipCount}>{chip.count}</span>
            </button>
          ))}
        </div>
        <div className={styles.groupActions}>
          {groupInputMode ? (
            <input
              className={styles.groupInput}
              autoFocus
              value={groupInput}
              placeholder={t('group.newPrompt')}
              onChange={(e) => setGroupInput(e.target.value)}
              onBlur={commitGroupInput}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitGroupInput();
                if (e.key === 'Escape') { setGroupInputMode(null); setGroupInput(''); }
              }}
            />
          ) : (
            <button
              type="button"
              className={styles.miniButton}
              title={t('group.new')}
              onClick={() => { setGroupInputMode('new'); setGroupInput(''); }}
            >
              + {t('group.new')}
            </button>
          )}
          {activeGroup !== ALL && activeGroup !== UNGROUPED && (
            <>
              <button
                type="button"
                className={styles.miniButton}
                title={t('group.rename')}
                onClick={() => { setGroupInputMode('rename'); setGroupInput(groupName(activeGroup)); }}
              >
                {t('group.rename')}
              </button>
              <button
                type="button"
                className={styles.miniButton}
                title={t('group.delete')}
                onClick={onDeleteGroup}
              >
                <Icon name="trash" size={12} />
              </button>
            </>
          )}
          <select
            className={styles.groupSelect}
            value=""
            disabled={selected.size === 0}
            onChange={(e) => onMoveTo(e.target.value)}
            aria-label={t('group.moveTo')}
          >
            <option value="">{t('group.moveTo')}</option>
            <option value={UNGROUPED}>{t('group.ungrouped')}</option>
            {groups.map((group) => (
              <option key={group.id} value={group.id}>{group.name}</option>
            ))}
          </select>
        </div>
      </div>

      {status && <div className={styles.status}>{status}</div>}
      {selected.size > 0 && <div className={styles.selection}>{t('library.selected')} {selected.size}</div>}

      <div className={styles.grid}>
        {visible.length === 0 && (
          <div className={styles.empty}>{items.length === 0 ? t('library.empty') : t('library.emptyGroup')}</div>
        )}
        {visible.map((item) => (
          <div
            key={item.id}
            className={`${styles.card} ${selected.has(item.id) ? styles.cardSelected : ''}`}
            draggable
            onClick={() => toggle(item.id)}
            onDragStart={(e) => onDragStart(e, item)}
            onDragEnd={() => void window.boardApi.endLibraryDrag()}
          >
            <div className={styles.thumb}>
              {thumbs[item.id] && <img src={thumbs[item.id]} alt={item.name} />}
              <input
                className={styles.checkbox}
                type="checkbox"
                checked={selected.has(item.id)}
                onChange={() => toggle(item.id)}
                onClick={(e) => e.stopPropagation()}
                aria-label={item.name}
              />
            </div>
            <div className={styles.meta} onClick={(e) => e.stopPropagation()}>
              {editingId === item.id ? (
                <input
                  className={styles.nameInput}
                  autoFocus
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  onBlur={() => commitRename(item)}
                  onKeyDown={(e) => {
                    e.stopPropagation();
                    if (e.key === 'Enter') commitRename(item);
                    if (e.key === 'Escape') setEditingId(null);
                  }}
                />
              ) : (
                <span className={styles.name} title={item.name}>{item.name}</span>
              )}
              <button
                type="button"
                className={styles.iconButton}
                title={t('library.saveAs')}
                onClick={() => void onSaveAs([item.id])}
              >
                <Icon name="save" size={13} />
              </button>
              <button
                type="button"
                className={styles.iconButton}
                title={t('library.rename')}
                onClick={() => {
                  setEditingId(item.id);
                  setEditName(item.name);
                }}
              >
                <Icon name="pen" size={13} />
              </button>
              <button
                type="button"
                className={styles.iconButton}
                title={t('library.delete')}
                onClick={() => void onDelete([item.id])}
              >
                <Icon name="trash" size={13} />
              </button>
            </div>
            <div className={styles.groupBadge} onClick={(e) => e.stopPropagation()}>
              {groupName(item.groupId)}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
