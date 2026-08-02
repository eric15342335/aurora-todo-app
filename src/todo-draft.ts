import { z } from 'zod';

import { priorities } from './todos';

export const todoDraftSchema = z.object({
  title: z.string().trim().min(2, 'Use at least 2 characters').max(120),
  notes: z.string().trim().max(500),
  priority: z.enum(priorities),
  dueAt: z.iso.date().nullable(),
  tags: z.string().transform((value) =>
    value
      .split(',')
      .map((tag) => tag.trim().toLowerCase())
      .filter(Boolean)
      .slice(0, 5),
  ),
});

export type TodoDraftInput = z.input<typeof todoDraftSchema>;
export type TodoDraft = z.output<typeof todoDraftSchema>;
