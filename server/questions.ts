import { readdirSync, readFileSync } from 'node:fs';

export const CATEGORIES = [
  'historia',
  'geografia',
  'biologia',
  'fisica',
  'quimica',
  'matematica',
  'portugues',
  'geral'
] as const;
export const DIFFICULTIES = ['facil', 'medio', 'dificil'] as const;

export interface Question {
  id: string;
  category: (typeof CATEGORIES)[number];
  difficulty: (typeof DIFFICULTIES)[number];
  text: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanation?: string;
}

/** Valida o formato e devolve a lista de erros (vazia se estiver tudo certo). */
export function validateQuestions(list: unknown): string[] {
  if (!Array.isArray(list)) return ['O ficheiro deve conter uma lista de perguntas.'];
  const errors: string[] = [];
  const ids = new Set<string>();
  list.forEach((q, i) => {
    const where = `Pergunta #${i + 1}`;
    if (!q || typeof q.id !== 'string' || !q.id) return void errors.push(`${where}: id em falta.`);
    if (ids.has(q.id)) errors.push(`${where}: id duplicado (${q.id}).`);
    ids.add(q.id);
    if (!CATEGORIES.includes(q.category)) errors.push(`${q.id}: categoria inválida.`);
    if (!DIFFICULTIES.includes(q.difficulty)) errors.push(`${q.id}: dificuldade inválida.`);
    if (typeof q.text !== 'string' || !q.text.trim()) errors.push(`${q.id}: enunciado em falta.`);
    if (!Array.isArray(q.options) || q.options.length !== 4 || new Set(q.options).size !== 4) {
      errors.push(`${q.id}: são necessárias 4 alternativas distintas.`);
    }
    if (!Number.isInteger(q.correctIndex) || q.correctIndex < 0 || q.correctIndex > 3) {
      errors.push(`${q.id}: correctIndex deve estar entre 0 e 3.`);
    }
  });
  return errors;
}

export function loadQuestions(dir = new URL('./data/questions/', import.meta.url)): Question[] {
  const data: unknown[] = [];
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.json')).sort()) {
    const part: unknown = JSON.parse(readFileSync(new URL(file, dir), 'utf-8'));
    if (!Array.isArray(part)) throw new Error(`${file}: deve conter uma lista de perguntas.`);
    data.push(...part);
  }
  const errors = validateQuestions(data);
  if (errors.length) throw new Error(`Banco de perguntas inválido:\n${errors.join('\n')}`);
  return data as Question[];
}

/** Versão enviada aos jogadores: nunca inclui a resposta correta nem a explicação. */
export function toPublicQuestion(q: Question) {
  return { id: q.id, category: q.category, difficulty: q.difficulty, text: q.text, options: q.options };
}

/** Sorteia perguntas sem repetir dentro da mesma partida. */
export class QuestionDeck {
  private readonly remaining: Question[];

  constructor(questions: Question[], random: () => number = Math.random) {
    this.remaining = [...questions];
    for (let i = this.remaining.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [this.remaining[i], this.remaining[j]] = [this.remaining[j], this.remaining[i]];
    }
  }

  draw(): Question | undefined {
    return this.remaining.pop();
  }

  get size(): number {
    return this.remaining.length;
  }
}
