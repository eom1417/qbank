import { z } from 'zod';

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((value) => (value === '' ? null : value))
    .nullable();

const Name = z.string().trim().min(1).max(120);

export const CreateBankRequest = z.object({
  name: Name,
  description: optionalText(2000).default(null),
  subject: optionalText(120).default(null),
});
export type CreateBankRequest = z.infer<typeof CreateBankRequest>;

/** Partial update of a bank's descriptive fields; an empty body is rejected. */
export const UpdateBankRequest = z
  .object({ name: Name, description: optionalText(2000), subject: optionalText(120) })
  .partial()
  .strict()
  .refine((value) => Object.keys(value).length > 0, { message: 'empty' });
export type UpdateBankRequest = z.infer<typeof UpdateBankRequest>;

/** Which banks the library lists: archived banks are hidden by default (FR-03-008). */
export const BankListFilter = z.object({
  archived: z.enum(['exclude', 'include', 'only']).default('exclude'),
});
export type BankListFilter = z.infer<typeof BankListFilter>;

export const BankResponse = z
  .object({
    id: z.uuid(),
    name: z.string(),
    description: z.string().nullable(),
    subject: z.string().nullable(),
    archived: z.boolean(),
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
  })
  .strict();
export type BankResponse = z.infer<typeof BankResponse>;

export const BankListResponse = z.object({ banks: z.array(BankResponse) }).strict();
export type BankListResponse = z.infer<typeof BankListResponse>;

/** Body for creating or renaming a chapter, topic or tag. */
export const NameRequest = z.object({ name: Name }).strict();
export type NameRequest = z.infer<typeof NameRequest>;

export const TopicResponse = z.object({ id: z.uuid(), name: z.string() }).strict();
export type TopicResponse = z.infer<typeof TopicResponse>;

export const ChapterResponse = z
  .object({ id: z.uuid(), name: z.string(), topics: z.array(TopicResponse) })
  .strict();
export type ChapterResponse = z.infer<typeof ChapterResponse>;

export const TaxonomyResponse = z.object({ chapters: z.array(ChapterResponse) }).strict();
export type TaxonomyResponse = z.infer<typeof TaxonomyResponse>;

/**
 * A classification's level (M51): subject or system, main category, or detailed subtopic. Only
 * the structure is known to the app; the names come from the owner or their AI. Null: ungrouped.
 */
export const TagKind = z.enum(['system', 'category', 'subtopic']);
export type TagKind = z.infer<typeof TagKind>;

/** A classification a classifier names for a question: its name, level and parent's name. */
export interface ClassEntry {
  name: string;
  kind: TagKind;
  parent: string | null;
}

/** A classification's name as compared (M51): one space between words, any case. */
export const classKey = (name: string) => name.trim().replace(/\s+/g, ' ').toLocaleLowerCase();

const TagIds = z.array(z.uuid()).max(50);
const Aliases = z.array(Name).max(20);

export const TagResponse = z
  .object({
    id: z.uuid(),
    name: z.string(),
    kind: TagKind.nullable(),
    /** The classifications it sits under; a subtopic may sit under several categories. */
    parentIds: z.array(z.uuid()),
    aliases: z.array(z.string()),
  })
  .strict();
export type TagResponse = z.infer<typeof TagResponse>;

/** A new classification, optionally with its level and the ones it sits under. */
export const CreateTagRequest = z
  .object({ name: Name, kind: TagKind.nullable().optional(), parentIds: TagIds.optional() })
  .strict();
export type CreateTagRequest = z.infer<typeof CreateTagRequest>;

/** Only the fields sent change: name, level, parents (all replaced) or other names. */
export const UpdateTagRequest = z
  .object({
    name: Name.optional(),
    kind: TagKind.nullable().optional(),
    parentIds: TagIds.optional(),
    aliases: Aliases.optional(),
  })
  .strict();
export type UpdateTagRequest = z.infer<typeof UpdateTagRequest>;

/** Merging one classification into another: its questions, links and names move there. */
export const MergeTagRequest = z.object({ intoId: z.uuid() }).strict();

/** Puts the classification on these questions, or takes it off them (by hand, M51). */
export const TagQuestionsRequest = z
  .object({
    add: z.array(z.uuid()).max(500).optional(),
    remove: z.array(z.uuid()).max(500).optional(),
  })
  .strict();
export type TagQuestionsRequest = z.infer<typeof TagQuestionsRequest>;
export const TagQuestionsResponse = z
  .object({ added: z.number().int(), removed: z.number().int() })
  .strict();

export const TagListResponse = z.object({ tags: z.array(TagResponse) }).strict();
export type TagListResponse = z.infer<typeof TagListResponse>;

/** S-09: how many of the owner's questions each classification has, and how many have none. */
export const TagCountsResponse = z
  .object({
    tags: z.array(z.object({ id: z.uuid(), questions: z.number().int() }).strict()),
    unclassified: z.number().int(),
  })
  .strict();
export type TagCountsResponse = z.infer<typeof TagCountsResponse>;
