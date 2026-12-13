import { User } from 'lucide-react';
import type { ProfileName } from '../types';

interface ProfileGateProps {
  onSelect: (profile: ProfileName) => void;
}

export function ProfileGate({ onSelect }: ProfileGateProps) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-[#F5F5F7] px-5 py-8">
      <div className="w-full max-w-xs text-center">
        <h1 className="text-2xl font-bold tracking-tight text-[#111111]">
          ¿Quién usa este dispositivo?
        </h1>
        <p className="mt-1.5 text-sm text-[#636366]">
          Elige tu perfil en un toque. Puedes cambiarlo cuando quieras arriba.
        </p>

        <div className="mt-7 flex flex-col gap-3">
          {(['Nicolás', 'Carmina'] as ProfileName[]).map((name) => (
            <button
              key={name}
              type="button"
              onClick={() => onSelect(name)}
              className="flex min-h-[60px] w-full items-center justify-center gap-3 rounded-2xl border border-black/[0.05] bg-white px-5 py-4 text-lg font-semibold text-[#111111] shadow-2xs transition hover:border-[#0051D5]/40 active:bg-black/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0051D5] focus-visible:ring-offset-2"
            >
              <span
                className="flex h-9 w-9 items-center justify-center rounded-full bg-[#0051D5]/10 text-[#0051D5]"
                aria-hidden="true"
              >
                <User className="h-5 w-5" />
              </span>
              {name}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
