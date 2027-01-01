import { BarChart3, ClipboardCheck } from 'lucide-react';
import type { TabId } from '../types';

interface BottomNavProps {
  activeTab: TabId;
  onChangeTab: (tab: TabId) => void;
}

const TABS: Array<{ id: TabId; label: string; icon: typeof ClipboardCheck }> = [
  { id: 'today', label: '오늘', icon: ClipboardCheck },
  { id: 'summary', label: '주간 · 월간', icon: BarChart3 },
];

export function BottomNav({ activeTab, onChangeTab }: BottomNavProps) {
  return (
    <nav
      aria-label="주요 메뉴"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-white/[0.08] bg-[#0B101B]/95 backdrop-blur-xl safe-bottom"
    >
      <div className="mx-auto grid max-w-lg grid-cols-2 gap-2 px-4 pt-2 pb-1">
        {TABS.map(({ id, label, icon: Icon }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              id={`nav-tab-${id}`}
              type="button"
              onClick={() => onChangeTab(id)}
              className={`flex flex-col items-center justify-center gap-1 rounded-2xl py-2 transition active:scale-95 ${
                isActive
                  ? 'bg-white/[0.08] text-white'
                  : 'text-slate-400 hover:bg-white/[0.03] hover:text-slate-200'
              }`}
              aria-current={isActive ? 'page' : undefined}
            >
              <Icon className={`h-5 w-5 transition ${isActive ? 'text-rose-400' : 'text-slate-400'}`} />
              <span className={`text-[11px] font-semibold tracking-tight ${isActive ? 'text-white' : ''}`}>
                {label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
