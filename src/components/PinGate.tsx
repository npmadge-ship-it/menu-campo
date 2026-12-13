import { useEffect, useState } from 'react';
import { Delete, Lock } from 'lucide-react';

interface PinGateProps {
  expectedPin: string;
  onUnlock: () => void;
}

export function PinGate({ expectedPin, onUnlock }: PinGateProps) {
  const [digits, setDigits] = useState('');
  const [error, setError] = useState(false);

  const handleDigit = (digit: string) => {
    setDigits((prev) => {
      if (prev.length >= 4) return prev;
      const next = prev + digit;
      setError(false);

      if (next.length === 4) {
        if (next === expectedPin) {
          window.setTimeout(() => onUnlock(), 0);
        } else {
          setError(true);
          window.setTimeout(() => {
            setDigits('');
          }, 420);
        }
      }
      return next;
    });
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
    <div className="flex min-h-dvh flex-col items-center justify-center bg-[#ECEAE4] px-5 py-8">
      <div className="w-full max-w-xs">
        <div className="flex flex-col items-center text-center">
          <h1 className="text-2xl font-bold tracking-tight text-[#1B1E1C]">
            Menú Campo
          </h1>
          <p className="mt-1.5 flex items-center gap-1.5 text-sm text-[#575A55]">
            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            Ingresa el PIN de 4 dígitos
          </p>
        </div>

        {/* PIN dots */}
        <div
          className="mt-7 flex items-center justify-center gap-4"
          aria-label={`PIN ingresado: ${digits.length} de 4 dígitos`}
        >
          {[0, 1, 2, 3].map((idx) => {
            const filled = idx < digits.length;
            return (
              <div
                key={idx}
                className={`h-3.5 w-3.5 rounded-full border-2 transition-all ${
                  error
                    ? 'scale-110 border-[#DC2626] bg-[#DC2626]'
                    : filled
                      ? 'scale-110 border-[#1E5631] bg-[#1E5631]'
                      : 'border-[#575A55] bg-transparent'
                }`}
              />
            );
          })}
        </div>

        <div
          role="alert"
          className="mt-3 min-h-[20px] text-center text-sm font-medium text-[#DC2626]"
        >
          {error ? 'PIN incorrecto. Intenta otra vez.' : ''}
        </div>

        {/* Numeric keypad */}
        <div className="mt-5 grid grid-cols-3 gap-3">
          {keys.map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => handleDigit(key)}
              className="flex min-h-[58px] items-center justify-center rounded-2xl border border-[#1B1E1C]/[0.08] bg-white shadow-[0_1px_2px_rgba(27,30,28,0.04)] text-2xl font-semibold text-[#1B1E1C] tabular-nums shadow-2xs active:scale-95 active:bg-black/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631] focus-visible:ring-offset-2"
            >
              {key}
            </button>
          ))}
          <div />
          <button
            type="button"
            onClick={() => handleDigit('0')}
            className="flex min-h-[58px] items-center justify-center rounded-2xl border border-[#1B1E1C]/[0.08] bg-white shadow-[0_1px_2px_rgba(27,30,28,0.04)] text-2xl font-semibold text-[#1B1E1C] tabular-nums shadow-2xs active:scale-95 active:bg-black/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631] focus-visible:ring-offset-2"
          >
            0
          </button>
          <button
            type="button"
            onClick={handleBackspace}
            aria-label="Borrar último dígito"
            className="flex min-h-[58px] items-center justify-center rounded-2xl border border-black/[0.05] bg-black/[0.04] text-[#1B1E1C] active:scale-95 active:bg-black/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631] focus-visible:ring-offset-2"
          >
            <Delete className="h-6 w-6" aria-hidden="true" />
          </button>
        </div>

        <p className="mt-6 text-center text-xs text-[#575A55]">
          Se recuerda en este dispositivo para no volver a pedirlo.
        </p>
      </div>
    </div>
  );
}
