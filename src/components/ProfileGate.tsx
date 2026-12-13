import { Leaf, User } from 'lucide-react';
import type { ProfileName } from '../types';

interface ProfileGateProps {
  onSelect: (profile: ProfileName) => void;
}

export function ProfileGate({ onSelect }: ProfileGateProps) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-[#F7F8F5] px-5 py-8">
      <div className="w-full max-w-xs text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#3F5238] text-white shadow-sm">
          <Leaf className="h-7 w-7" />
        </div>
        <h1 className="mt-4 text-2xl font-bold tracking-tight text-stone-900">
          ¿Quién usa este celular?
        </h1>
        <p className="mt-1.5 text-sm text-stone-600">
          Elige tu perfil en un toque. Puedes cambiarlo cuando quieras arriba.
        </p>

        <div className="mt-7 flex flex-col gap-3">
          {(['Nicolás', 'Carmina'] as ProfileName[]).map((name) => (
            <button
              key={name}
              type="button"
              onClick={() => onSelect(name)}
              className="flex min-h-[60px] w-full items-center justify-center gap-3 rounded-2xl border border-stone-200 bg-white px-5 py-4 text-lg font-semibold text-stone-900 shadow-xs transition hover:border-[#3F5238] active:bg-[#EDF2EA]"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#EDF2EA] text-[#3F5238]">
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
