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
      className="fixed inset-x-0 bottom-0 z-30 border-t border-[#E5E5EA] bg-white/90 backdrop-blur-md safe-bottom"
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
              className={`relative flex min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-2xl transition ${
                active
                  ? 'text-[#0051D5] font-semibold'
                  : 'text-[#636366] font-medium active:bg-[#F2F2F7]'
              }`}
            >
              <span className="relative">
                <Icon className={`h-5 w-5 ${active ? 'stroke-[2.3]' : ''}`} />
                {tab.badge !== undefined && (
                  <span className="absolute -right-3.5 -top-1.5 flex h-4 min-w-[17px] items-center justify-center rounded-full bg-[#0051D5] px-1 text-[10px] font-bold text-white tabular-nums">
                    {tab.badge > 99 ? '99+' : tab.badge}
                  </span>
                )}
              </span>
              <span className="text-[11px] leading-tight">{tab.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
