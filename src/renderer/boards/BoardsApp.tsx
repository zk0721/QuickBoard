import { useEffect, useState } from 'react';
import { IPC } from '../../shared/ipc-channels';
import type { BoardLibraryItem, LibraryGroup } from '../../shared/types';
import { Icon } from '../components/Icons';
import { useI18n } from '../i18n/useI18n';
import styles from './Boards.module.css';

const ALL = 'all';
const UNGROUPED = 'ungrouped';

export function BoardsApp() {
  const { t } = useI18n();
  const [items, setItems] = useState<BoardLibraryItem[]>([]);
  const [groups, setGroups] = useState<LibraryGroup[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [activeGroup, setActiveGroup] = useState<string>(ALL);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [groupInputMode, setGroupInputMode] = useState<'new' | 'rename' | null>(null);
  const [groupInput, setGroupInput] = useState('');

  const load = async () => {
    const [list, nextGroups] = await Promise.all([
      window.boardApi.getBoardLibrary(),
      window.boardApi.getBoardGroups(),
    ]);
    setItems(list);
    setGroups(nextGroups);
    setSelected((current) => new Set([...current].filter((id) => list.some((item) => item.id === id))));
    setActiveGroup((current) =>
      current === ALL || current === UNGROUPED || nextGroups.some((group) => group.id === current)
        ? current
        : ALL,
    );
  };

  useEffect(() => {
    void load();
    return window.boardApi.onChannel(IPC.BOARD_LIBRARY_CHANGED, () => void load());
  }, []);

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

  const commitRename = (id: string) => {
    if (editName.trim()) void window.boardApi.renameBoard(id, editName.trim());
    setEditingId(null);
  };

  const deleteMany = async (ids: string[]) => {
    if (ids.length === 0) return;
    if (!window.confirm(`${t('boards.confirmDelete')} (${ids.length})`)) return;
    await window.boardApi.deleteBoards(ids);
    setSelected(new Set());
  };

  const commitGroupInput = () => {
    const name = groupInput.trim();
    const mode = groupInputMode;
    setGroupInputMode(null);
    setGroupInput('');
    if (!name) return;
    if (mode === 'new') {
      void window.boardApi.createBoardGroup(name).then((next) => {
        const created = next[next.length - 1];
        if (created) setActiveGroup(created.id);
      });
    } else if (mode === 'rename' && activeGroup !== ALL && activeGroup !== UNGROUPED) {
      void window.boardApi.renameBoardGroup(activeGroup, name);
    }
  };

  const onDeleteGroup = () => {
    if (activeGroup === ALL || activeGroup === UNGROUPED) return;
    if (!window.confirm(t('group.confirmDelete'))) return;
    void window.boardApi.deleteBoardGroup(activeGroup);
    setActiveGroup(ALL);
  };

  const onMoveTo = (value: string) => {
    if (!value || selected.size === 0) return;
    void window.boardApi.setBoardGroup([...selected], value === UNGROUPED ? null : value);
  };

  const formatTime = (value: number) => new Date(value).toLocaleString();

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
        <h1 className={styles.title}>{t('boards.title')}</h1>
        <div className={styles.actions}>
          <button
            type="button"
            className={styles.textButton}
            onClick={() => setSelected(new Set(selected.size === visible.length ? [] : visible.map((i) => i.id)))}
          >
            {t('boards.selectAll')}
          </button>
          <button
            type="button"
            className={styles.textButton}
            disabled={selected.size === 0}
            onClick={() => void deleteMany([...selected])}
          >
            {t('boards.deleteSelected')}
          </button>
        </div>
      </div>
      <div className={styles.hint}>{t('boards.hint')}</div>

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

      <div className={styles.list}>
        {visible.length === 0 && (
          <div className={styles.empty}>{items.length === 0 ? t('boards.empty') : t('boards.emptyGroup')}</div>
        )}
        {visible.map((item) => (
          <div
            key={item.id}
            className={`${styles.row} ${selected.has(item.id) ? styles.rowSelected : ''}`}
          >
            <input
              className={styles.checkbox}
              type="checkbox"
              checked={selected.has(item.id)}
              onChange={() => toggle(item.id)}
              aria-label={item.name}
            />
            <div className={styles.info}>
              {editingId === item.id ? (
                <input
                  className={styles.nameInput}
                  autoFocus
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  onBlur={() => commitRename(item.id)}
                  onKeyDown={(e) => {
                    e.stopPropagation();
                    if (e.key === 'Enter') commitRename(item.id);
                    if (e.key === 'Escape') setEditingId(null);
                  }}
                />
              ) : (
                <span className={styles.name} title={item.name}>
                  {item.pinned && <Icon name="pin" size={12} className={styles.pin} />}
                  {item.name}
                </span>
              )}
              <span className={styles.metaLine}>
                {t('boards.created')} {formatTime(item.createdAt)} · {item.objectCount} {t('boards.count')} · {groupName(item.groupId)}
              </span>
            </div>
            <div className={styles.rowActions}>
              <button
                type="button"
                className={styles.rowButton}
                title={t('boards.summon')}
                onClick={() => void window.boardApi.summonBoard(item.id)}
              >
                <Icon name="boards" size={15} />
              </button>
              <button
                type="button"
                className={styles.rowButton}
                title={t('boards.rename')}
                onClick={() => {
                  setEditingId(item.id);
                  setEditName(item.name);
                }}
              >
                <Icon name="pen" size={15} />
              </button>
              <button
                type="button"
                className={`${styles.rowButton} ${item.pinned ? styles.rowButtonActive : ''}`}
                title={t(item.pinned ? 'boards.unpin' : 'boards.pin')}
                onClick={() => void window.boardApi.setBoardPinned(item.id, !item.pinned)}
              >
                <Icon name="pin" size={15} />
              </button>
              <button
                type="button"
                className={styles.rowButton}
                title={t('boards.delete')}
                onClick={() => void deleteMany([item.id])}
              >
                <Icon name="trash" size={15} />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
