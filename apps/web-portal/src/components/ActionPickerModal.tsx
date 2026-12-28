import { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { isActionSupported, KEYCODE_CATALOG } from '../services/protocol/KeycodeCatalog';
import type { UnifiedCapabilities, UnifiedKeyAction } from '../services/protocol/types';

interface ActionPickerModalProps {
  open: boolean;
  title?: string;
  capabilities?: UnifiedCapabilities;
  onClose: () => void;
  onSelect: (action: UnifiedKeyAction) => void;
}

const CATEGORIES: Array<{ id: UnifiedKeyAction['category']; label: string }> = [
  { id: 'basic', label: '基础键' },
  { id: 'mods', label: '修饰键' },
  { id: 'layers', label: '层切换' },
  { id: 'nav', label: '功能与导航' },
  { id: 'media', label: '媒体与鼠标' },
  { id: 'zmk', label: 'ZMK / 蓝牙 / DFU' },
  { id: 'special', label: '宏 / TapDance / 空键' },
];

export function ActionPickerModal({
  open,
  title = '选择按键动作',
  capabilities,
  onClose,
  onSelect,
}: ActionPickerModalProps) {
  const [tab, setTab] = useState<UnifiedKeyAction['category']>('basic');
  const [search, setSearch] = useState('');

  const items = useMemo(() => {
    const q = search.trim().toLowerCase();
    return KEYCODE_CATALOG.filter((k) => {
      if (q) {
        return (
          k.label.toLowerCase().includes(q) ||
          k.id.toLowerCase().includes(q) ||
          (k.sublabel?.toLowerCase().includes(q) ?? false)
        );
      }
      return k.category === tab;
    });
  }, [tab, search]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
      <div
        className="flex max-h-[82vh] w-full max-w-3xl flex-col rounded-2xl border shadow-2xl"
        style={{
          backgroundColor: 'var(--kn-surface)',
          borderColor: 'var(--kn-border)',
          color: 'var(--kn-text)',
        }}
      >
        <div
          className="flex items-center justify-between border-b px-5 py-3.5"
          style={{ borderColor: 'var(--kn-border-subtle)' }}
        >
          <span className="text-sm font-semibold">{title}</span>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg p-1"
            style={{ color: 'var(--kn-text-muted)' }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3 border-b px-5 py-3" style={{ borderColor: 'var(--kn-border-subtle)' }}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1">
              {CATEGORIES.map((c) => {
                const active = !search && tab === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setSearch('');
                      setTab(c.id);
                    }}
                    className="cursor-pointer rounded-lg px-2.5 py-1 text-xs transition"
                    style={{
                      backgroundColor: active ? 'var(--kn-accent)' : 'var(--kn-surface-2)',
                      color: active ? 'var(--kn-accent-fg)' : 'var(--kn-text-muted)',
                      fontWeight: active ? 600 : 400,
                    }}
                  >
                    {c.label}
                  </button>
                );
              })}
            </div>

            <div className="relative">
              <Search
                className="pointer-events-none absolute top-2 left-2.5 h-3.5 w-3.5"
                style={{ color: 'var(--kn-text-quiet)' }}
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="搜索键码..."
                autoFocus
                className="w-44 rounded-lg border py-1 pr-2.5 pl-8 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--kn-surface-2)',
                  borderColor: 'var(--kn-border)',
                }}
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 overflow-y-auto p-5">
          {items.map((act) => {
            const { supported, reason } = isActionSupported(act, capabilities);
            return (
              <button
                key={act.id}
                type="button"
                disabled={!supported}
                onClick={() => {
                  if (!supported) return;
                  onSelect(act);
                  onClose();
                }}
                className={`flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-lg border px-1 text-center text-[11px] transition ${
                  supported
                    ? 'cursor-pointer hover:border-[var(--kn-accent)]'
                    : 'cursor-not-allowed opacity-35 grayscale'
                }`}
                style={{
                  backgroundColor: 'var(--kn-surface-2)',
                  borderColor: 'var(--kn-border)',
                  boxShadow: 'var(--kn-key-shadow)',
                }}
                title={
                  !supported
                    ? reason
                    : act.sublabel
                      ? `${act.label} (${act.sublabel})`
                      : act.label
                }
              >
                <span className="max-w-full truncate font-medium leading-tight">{act.label}</span>
                {act.sublabel && (
                  <span className="max-w-full truncate text-[9px]" style={{ color: 'var(--kn-text-quiet)' }}>
                    {act.sublabel}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
