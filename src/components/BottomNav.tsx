import { CalendarDays, Package, ShoppingCart } from 'lucide-react';
import type { ActiveTab } from '../types';

interface BottomNavProps {
  activeTab: ActiveTab;
  pendingCount: number;
  onSelectTab: (tab: ActiveTab) => void;
}

/**
 * Mobile-only bottom tab bar (`md:hidden`). Desktop uses the centered TopBar tabs.
 */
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
      aria-label="Navegación inferior"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-[#1B1E1C]/[0.09] bg-[#FAF9F5]/95 backdrop-blur-md safe-bottom md:hidden"
    >
      <div className="mx-auto grid max-w-md grid-cols-3 px-2 pt-1">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              aria-current={active ? 'page' : undefined}
              className={`relative flex min-h-[50px] flex-col items-center justify-center gap-0.5 rounded-xl transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631] focus-visible:ring-offset-2 ${
                active
                  ? 'font-semibold text-[#1E5631]'
                  : 'font-medium text-[#575A55] active:bg-black/[0.04]'
              }`}
            >
              <span className="relative">
                <Icon
                  className="h-5 w-5"
                  strokeWidth={active ? 2.1 : 1.75}
                  aria-hidden="true"
                />
                {tab.badge !== undefined && (
                  <span className="absolute -right-3.5 -top-1.5 flex h-4 min-w-[17px] items-center justify-center rounded-full bg-[#1E5631] px-1 text-[10px] font-bold text-white tabular-nums">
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
