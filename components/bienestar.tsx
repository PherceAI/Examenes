import {NIVEL, nivelBienestar, type NivelBienestar} from '@/lib/bienestar';

const TONO: Record<NivelBienestar, {pill: string; dot: string; text: string}> = {
  bien: {pill: 'bg-ok-soft text-ok', dot: 'bg-ok', text: 'text-ink'},
  bajo: {pill: 'bg-wip-soft text-wip', dot: 'bg-wip', text: 'text-wip'},
  'muy-bajo': {pill: 'bg-bad-soft text-bad', dot: 'bg-bad', text: 'text-bad'},
};

/** Píldora con el nivel de bienestar y, si se da, el índice. */
export function NivelPill({indice, showValue = true}: {indice: number; showValue?: boolean}) {
  const n = nivelBienestar(indice);
  return (
    <span className={`inline-flex h-6 items-center gap-1.5 rounded-md px-2 text-[12.5px] font-medium whitespace-nowrap ${TONO[n].pill}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${TONO[n].dot}`} aria-hidden />
      {NIVEL[n].label}
      {showValue && <span className="num font-mono text-[12px]">{indice}</span>}
    </span>
  );
}

export const colorIndice = (indice: number) => TONO[nivelBienestar(indice)].text;

/** Cambio frente al mes anterior: «+8 desde octubre». */
export function Cambio({ahora, antes, mesAntes}: {ahora: number; antes?: number; mesAntes: string}) {
  if (antes === undefined) return null;
  const d = ahora - antes;
  return (
    <span className={`num text-[13px] ${d > 0 ? 'text-ok' : d < 0 ? 'text-bad' : 'text-ink-3'}`}>
      {d > 0 ? `+${d}` : d === 0 ? 'Igual' : d} {d === 0 ? 'que en' : 'desde'} {mesAntes}
    </span>
  );
}
