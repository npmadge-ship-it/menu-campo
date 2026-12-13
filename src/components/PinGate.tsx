import { useEffect, useState } from 'react';
import { Delete, ListChecks, Lock } from 'lucide-react';

interface PinGateProps {
  expectedPin: string;
  onUnlock: () => void;
}

export function PinGate({ expectedPin, onUnlock }: PinGateProps) {
  const [digits, setDigits] = useState('');
  const [error, setError] = useState(false);

  const handleDigit = (digit: string) => {
    if (digits.length >= 4) return;
    const next = digits + digit;
    setDigits(next);
    setError(false);

    if (next.length === 4) {
      if (next === expectedPin) {
        onUnlock();
      } else {
        setError(true);
        window.setTimeout(() => {
          setDigits('');
        }, 420);
      }
    }
  };

  const handleBackspace = () => {
    setDigits((prev) => prev.slice(0, -1));
    setError(false);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (/^[0-9]$/.test(e.key)) {
        handleDigit(e.key);
      } else if (e.key === 'Backspace') {
        handleBackspace();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-[#F2F2F7] px-5 py-8">
      <div className="w-full max-w-xs">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#0051D5] text-white shadow-sm">
            <ListChecks className="h-7 w-7" />
          </div>
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-[#1C1C1E]">
            Menú Campo
          </h1>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-[#636366]">
            <Lock className="h-3.5 w-3.5" />
            Ingresa el PIN de 4 dígitos
          </p>
        </div>

        {/* PIN dots */}
        <div
          className="mt-7 flex items-center justify-center gap-4"
          aria-label="PIN ingresado"
        >
          {[0, 1, 2, 3].map((idx) => {
            const filled = idx < digits.length;
            return (
              <div
                key={idx}
                className={`h-4 w-4 rounded-full border-2 transition-all ${
                  error
                    ? 'border-[#DC2626] bg-[#DC2626] scale-110'
                    : filled
                      ? 'border-[#0051D5] bg-[#0051D5] scale-110'
                      : 'border-[#C7C7CC] bg-transparent'
                }`}
              />
            );
          })}
        </div>

        <div className="mt-3 min-h-[20px] text-center text-sm font-medium text-[#DC2626]">
          {error ? 'PIN incorrecto. Intenta otra vez.' : ''}
        </div>

        {/* Numeric keypad */}
        <div className="mt-5 grid grid-cols-3 gap-3">
          {keys.map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => handleDigit(key)}
              className="flex min-h-[58px] items-center justify-center rounded-2xl border border-[#E5E5EA] bg-white text-2xl font-semibold text-[#1C1C1E] tabular-nums shadow-2xs active:bg-[#E5E5EA] active:scale-95"
            >
              {key}
            </button>
          ))}
          <div />
          <button
            type="button"
            onClick={() => handleDigit('0')}
            className="flex min-h-[58px] items-center justify-center rounded-2xl border border-[#E5E5EA] bg-white text-2xl font-semibold text-[#1C1C1E] tabular-nums shadow-2xs active:bg-[#E5E5EA] active:scale-95"
          >
            0
          </button>
          <button
            type="button"
            onClick={handleBackspace}
            aria-label="Borrar último dígito"
            className="flex min-h-[58px] items-center justify-center rounded-2xl border border-[#E5E5EA] bg-[#E5E5EA]/70 text-[#3A3A3C] active:bg-[#D1D1D6] active:scale-95"
          >
            <Delete className="h-6 w-6" />
          </button>
        </div>

        <p className="mt-6 text-center text-xs text-[#636366]">
          Se recuerda en este celular para no volver a pedirlo.
        </p>
      </div>
    </div>
  );
}
