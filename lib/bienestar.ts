import {shiftMonth} from './exam';
import type {Attempt, BienestarPregunta, Database, Employee} from './types';

// «¿Cómo estás?»: chequeo de bienestar al inicio del examen de cada mes. No tiene nota.
// Las 5 primeras son el índice de bienestar OMS-5 (WHO-5, de uso libre, validado en español);
// las 3 últimas son sobre el trabajo. No es un diagnóstico: sirve para notar a tiempo
// a quien pasa un mal momento y conversar con esa persona, y para ver si el equipo mejora.

export const BIENESTAR: BienestarPregunta[] = [
  {id: 'b1', grupo: 'oms5', texto: 'Me he sentido alegre y de buen humor.'},
  {id: 'b2', grupo: 'oms5', texto: 'Me he sentido tranquilo(a) y relajado(a).'},
  {id: 'b3', grupo: 'oms5', texto: 'Me he sentido activo(a) y con energía.'},
  {id: 'b4', grupo: 'oms5', texto: 'Me he despertado fresco(a) y descansado(a).'},
  {id: 'b5', grupo: 'oms5', texto: 'Mi día a día ha tenido cosas que me interesan.'},
  {id: 'b6', grupo: 'trabajo', texto: 'En el trabajo me he sentido respetado(a).'},
  {id: 'b7', grupo: 'trabajo', texto: 'Mi carga de trabajo ha sido manejable.'},
  {id: 'b8', grupo: 'trabajo', texto: 'He sentido estrés por el trabajo.', invertida: true},
];

/** Escala de la OMS-5, de más a menos. Se guarda el puntaje: «Todo el tiempo» = 5 … «Nunca» = 0. */
export const ESCALA = [
  'Todo el tiempo',
  'La mayor parte del tiempo',
  'Más de la mitad del tiempo',
  'Menos de la mitad del tiempo',
  'De vez en cuando',
  'Nunca',
];
export const puntajeDeOpcion = (i: number) => ESCALA.length - 1 - i;
export const opcionDePuntaje = (v: number) => ESCALA.length - 1 - v;

/** Nombre corto de cada pregunta de trabajo para el panel (la de estrés, ya invertida). */
export const CLIMA_CORTO: Record<string, string> = {
  b6: 'Se siente respetado',
  b7: 'Carga manejable',
  b8: 'Sin estrés por el trabajo',
};

/** Índice OMS-5 de 0 a 100 (suma × 4). Solo si respondió las 5. */
export function indiceBienestar(a?: Attempt): number | undefined {
  const qs = a?.bienestarPreguntas?.filter((q) => q.grupo === 'oms5') || [];
  if (!a || qs.length === 0) return undefined;
  const vals = qs.map((q) => a.bienestar?.[q.id]);
  if (vals.some((v) => v === undefined)) return undefined;
  return (vals as number[]).reduce((s, v) => s + v, 0) * 4;
}

/** Cada pregunta de trabajo, de 0 a 100 (100 = lo mejor; la de estrés se invierte). */
export function climaTrabajo(a?: Attempt): {id: string; texto: string; pct: number}[] {
  if (!a?.bienestarPreguntas) return [];
  return a.bienestarPreguntas
    .filter((q) => q.grupo === 'trabajo' && a.bienestar?.[q.id] !== undefined)
    .map((q) => {
      const v = a.bienestar![q.id];
      return {id: q.id, texto: q.texto, pct: (q.invertida ? 5 - v : v) * 20};
    });
}

export type NivelBienestar = 'bien' | 'bajo' | 'muy-bajo';

/** Cortes de la OMS-5: 50 o menos es bienestar bajo; 28 o menos, muy bajo. */
export const CORTE_BAJO = 50;
export const CORTE_MUY_BAJO = 28;

export function nivelBienestar(n: number): NivelBienestar {
  return n <= CORTE_MUY_BAJO ? 'muy-bajo' : n <= CORTE_BAJO ? 'bajo' : 'bien';
}

export const NIVEL: Record<NivelBienestar, {label: string; consejo: string}> = {
  bien: {label: 'Bien', consejo: 'Sin señales de alerta.'},
  bajo: {label: 'Bajo', consejo: 'Conviene conversar con la persona y preguntarle cómo está.'},
  'muy-bajo': {label: 'Muy bajo', consejo: 'Conversar en privado, con calma, y sugerirle apoyo profesional.'},
};

export interface BienestarFila {
  emp: Employee;
  indice: number;
  nivel: NivelBienestar;
  antes?: number;
}

/** Quién respondió el chequeo en el mes, con su índice y el del mes anterior. Peor primero. */
export function bienestarDelMes(db: Database, mes: string): BienestarFila[] {
  const out: BienestarFila[] = [];
  for (const emp of db.empleados) {
    const a = db.intentos.find((i) => i.empleadoId === emp.id && i.mes === mes);
    const indice = indiceBienestar(a);
    if (indice === undefined) continue;
    const prev = db.intentos.find((i) => i.empleadoId === emp.id && i.mes === shiftMonth(mes, -1));
    out.push({emp, indice, nivel: nivelBienestar(indice), antes: indiceBienestar(prev)});
  }
  return out.sort((a, b) => a.indice - b.indice || a.emp.nombre.localeCompare(b.emp.nombre));
}

export interface BienestarPunto {
  mes: string;
  promedio: number | null;
  rindieron: number;
  total: number;
}

/** Promedio del índice del equipo en los últimos `n` meses (o de una persona, si se da `empleadoId`). */
export function tendenciaBienestar(db: Database, end: string, n = 6, empleadoId?: string): BienestarPunto[] {
  const out: BienestarPunto[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const mes = shiftMonth(end, -i);
    const vals = db.intentos
      .filter((a) => a.mes === mes && (!empleadoId || a.empleadoId === empleadoId))
      .map(indiceBienestar)
      .filter((v): v is number => v !== undefined);
    out.push({mes, promedio: vals.length ? Math.round(vals.reduce((s, v) => s + v, 0) / vals.length) : null, rindieron: vals.length, total: vals.length});
  }
  return out;
}

/** Promedio del equipo en cada pregunta de trabajo del mes (0–100). */
export function climaDelMes(db: Database, mes: string): {id: string; label: string; pct: number; n: number}[] {
  const acc = new Map<string, {s: number; n: number}>();
  for (const a of db.intentos.filter((i) => i.mes === mes)) {
    for (const c of climaTrabajo(a)) {
      const x = acc.get(c.id) || {s: 0, n: 0};
      acc.set(c.id, {s: x.s + c.pct, n: x.n + 1});
    }
  }
  return Object.keys(CLIMA_CORTO)
    .filter((id) => acc.has(id))
    .map((id) => ({id, label: CLIMA_CORTO[id], pct: Math.round(acc.get(id)!.s / acc.get(id)!.n), n: acc.get(id)!.n}));
}
