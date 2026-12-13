import { CalendarDays, Package, ShoppingCart } from 'lucide-react';
import type { ActiveTab } from '../types';

interface BottomNavProps {
  activeTab: ActiveTab;
  pendingCount: number;
  onSelectTab: (tab: ActiveTab) => void;
}

export function BottomNav({
  activeTab,
  pendingCount,
  onSelectTab,
}: BottomNavProps) {
  const tabs: Array<{
    id: ActiveTab;
    label: string;
    icon: typeof CalendarDays;
    badge?: number;
  }> = [
    { id: 'viaje', label: 'Viaje', icon: CalendarDays },
    {
      id: 'compras',
      label: 'Compras',
      icon: ShoppingCart,
      badge: pendingCount > 0 ? pendingCount : undefined,
    },
    { id: 'base', label: 'Base', icon: Package },
  ];

  return (
    <nav
      aria-label="Navegación principal"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-stone-200 bg-white/95 backdrop-blur-xs safe-bottom"
    >
      <div className="mx-auto grid max-w-md grid-cols-3 px-2 pt-1.5 md:max-w-2xl">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              aria-current={active ? 'page' : undefined}
              className={`relative flex min-h-[54px] flex-col items-center justify-center gap-0.5 rounded-2xl transition ${
                active
                  ? 'bg-[#EDF2EA] text-[#2F4029] font-bold'
                  : 'text-stone-600 font-medium active:bg-stone-100'
              }`}
            >
              <span className="relative">
                <Icon className={`h-5 w-5 ${active ? 'stroke-[2.4]' : ''}`} />
                {tab.badge !== undefined && (
                  <span className="absolute -right-3 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#3F5238] px-1 text-[10px] font-bold text-white">
                    {tab.badge > 99 ? '99+' : tab.badge}
                  </span>
                )}
              </span>
              <span className="text-xs leading-tight">{tab.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
