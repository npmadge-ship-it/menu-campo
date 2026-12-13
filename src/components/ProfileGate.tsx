import { User } from 'lucide-react';
import type { ProfileName } from '../types';

interface ProfileGateProps {
  onSelect: (profile: ProfileName) => void;
}

export function ProfileGate({ onSelect }: ProfileGateProps) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-[#ECEAE4] px-5 py-8">
      <div className="w-full max-w-xs text-center">
        <h1 className="text-2xl font-bold tracking-tight text-[#1B1E1C]">
          ¿Quién usa este dispositivo?
        </h1>
        <p className="mt-1.5 text-sm text-[#575A55]">
          Elige tu perfil en un toque. Puedes cambiarlo cuando quieras arriba.
        </p>

        <div className="mt-7 flex flex-col gap-3">
          {(['Nicolás', 'Carmina'] as ProfileName[]).map((name) => (
            <button
              key={name}
              type="button"
              onClick={() => onSelect(name)}
              className="flex min-h-[60px] w-full items-center justify-center gap-3 rounded-2xl border border-[#1B1E1C]/[0.08] bg-white shadow-[0_1px_2px_rgba(27,30,28,0.04)] px-5 py-4 text-lg font-semibold text-[#1B1E1C] shadow-2xs transition hover:border-[#1E5631]/40 active:bg-black/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631] focus-visible:ring-offset-2"
            >
              <span
                className="flex h-9 w-9 items-center justify-center rounded-full bg-[#1E5631]/10 text-[#1E5631]"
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
