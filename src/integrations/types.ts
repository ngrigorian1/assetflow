/**
 * Contracts from INTEGRATIONS.md sections 3 and 4. Stub and live mode share these types,
 * so screens never change when the real services are switched on (M13).
 * Unknown fields are null; the reader never guesses.
 */
import { z } from 'zod';

export const FREQUENCIES = [
  'Weekly',
  'Every 2 weeks',
  'Monthly',
  'Every 3 months',
  'Every 6 months',
  'Yearly',
] as const;
export const frequencySchema = z.enum(FREQUENCIES);
export type Frequency = z.infer<typeof frequencySchema>;

export const machineKindSchema = z.enum(['cold', 'ice', 'fryer', 'mixer', 'other']);
export type MachineKind = z.infer<typeof machineKindSchema>;

/** 0 Running warm, 1 Won't turn on, 2 Leaking, 3 Odd noise, 4 Error on display, 5 Something else. */
export const symptomSchema = z.union([
  z.literal(0),
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
  z.literal(5),
]);
export type Symptom = z.infer<typeof symptomSchema>;

/** A file in private storage (or, before upload, on the device). */
export const fileRefSchema = z.object({ path: z.string(), mimeType: z.string().optional() });
export type FileRef = z.infer<typeof fileRefSchema>;

const isoDate = z.iso.date();
const cents = z.number().int().nonnegative();
const confidence = z.record(z.string(), z.number().min(0).max(1));

// 3.1 readEquipmentPhotos
export const equipmentReadSchema = z.object({
  name: z.string().nullable(),
  model: z.string().nullable(),
  serial: z.string().nullable(),
  type: z.string().nullable(),
  purchasedOn: isoDate.nullable(),
  store: z.string().nullable(),
  priceCents: cents.nullable(),
  warrantyYears: z.number().positive().nullable(),
  confidence,
});
export type EquipmentRead = z.infer<typeof equipmentReadSchema>;
/** One entry per machine. A PDF covering several machines returns several. */
export const equipmentReadsSchema = z.array(equipmentReadSchema).min(1);

export const READ_STAGES = [
  'Finding the model',
  'Finding the serial number',
  'Finding the dates and price',
] as const;
export type ReadProgress = { percent: number; stage: (typeof READ_STAGES)[number] };

// 3.2 proposeUpkeep
export const upkeepJobSchema = z.object({
  title: z.string(),
  frequency: frequencySchema,
  needsTechnician: z.boolean(),
  reason: z.string(),
  source: z.enum(['manual', 'agreement', 'general']),
  covered: z.boolean().optional(),
});
export type UpkeepJob = z.infer<typeof upkeepJobSchema>;
export const upkeepJobsSchema = z.array(upkeepJobSchema).max(3);

// 3.3 proposeThingsToTry
export const tryItemSchema = z.object({
  title: z.string(),
  sub: z.string(),
  /** The same step once done, as the repair company reads it: "Opened the water valve". */
  tried: z.string().optional(),
});
export type TryItem = z.infer<typeof tryItemSchema>;
export const tryItemsSchema = z.array(tryItemSchema).length(4);

// 3.4 readInvoice
export const invoiceLineSchema = z.object({
  label: z.string(),
  amountCents: cents,
  kind: z.enum(['visit', 'labor', 'parts', 'other']),
});
export const invoiceReadSchema = z.object({
  company: z.string().nullable(),
  invoiceNumber: z.string().nullable(),
  date: isoDate.nullable(),
  totalCents: cents.nullable(),
  lines: z.array(invoiceLineSchema),
  issue: z.string().nullable(),
  warrantyNote: z.string().nullable(),
  serial: z.string().nullable(),
  confidence,
});
export type InvoiceRead = z.infer<typeof invoiceReadSchema>;

// 3.5 readEmailReply
export const quoteReadSchema = z.object({
  priceCents: cents.nullable(),
  feeText: z.string().nullable(),
  /** ISO datetime, or the company's own words ("Today, 4 to 6 pm"). */
  earliestVisit: z.string().nullable(),
  partsIncluded: z.enum(['yes', 'no', 'up_to_amount', 'unknown']),
  terms: z.string().nullable(),
  needsHumanReading: z.boolean(),
});
export type QuoteRead = z.infer<typeof quoteReadSchema>;
export type RequestContext = { requestId: string; machineName: string };

// 3.6 generateServiceBrief
export const briefInputSchema = z.object({
  companyShortName: z.string(),
  visitText: z.string(),
  feeText: z.string(),
  priceCents: cents,
  terms: z.string(),
  /** The problem report, so the server can add the machine, steps and photo. */
  reportId: z.string().optional(),
});
export type BriefInput = z.infer<typeof briefInputSchema>;

const titled = z.object({ title: z.string(), detail: z.string() });
export const briefSchema = z.object({
  agreed: z.object({
    visit: z.string(),
    estimate: z.string(),
    parts: z.string(),
    guarantee: z.string(),
  }),
  typical: z.object({
    lowCents: cents,
    highCents: cents,
    area: z.string(),
    /** Must say this is an estimate, not a quote. */
    note: z.string(),
  }),
  history: z.array(titled),
  watchFor: z.array(titled),
  questions: z.array(z.string()).length(4),
});
export type Brief = z.infer<typeof briefSchema>;

// 3.7 findNearbyCompanies
export const foundCompanySchema = z.object({
  name: z.string(),
  email: z.email(),
  phone: z.string().optional(),
  rating: z.number().min(0).max(5).optional(),
  distanceMiles: z.number().nonnegative(),
  source: z.string(),
});
export type FoundCompany = z.infer<typeof foundCompanySchema>;
export const foundCompaniesSchema = z.array(foundCompanySchema).max(3);

// 3.8 readCoverage
export const coverageItemSchema = z.object({
  title: z.string(),
  covered: z.boolean(),
  endsOn: isoDate.optional(),
  detail: z.string(),
});
export type CoverageItem = z.infer<typeof coverageItemSchema>;
export const coverageItemsSchema = z.array(coverageItemSchema);
export type CoverageEquipment = {
  name: string;
  serial: string | null;
  model?: string | null;
  purchasedOn?: string | null;
  store?: string | null;
  priceCents?: number | null;
};

// 4.1 sendEmail
export const emailInputSchema = z.object({
  requestId: z.string().nullable(),
  to: z.email(),
  subject: z.string().min(1),
  body: z.string().min(1),
  kind: z.enum([
    'quote_request',
    'upkeep_request',
    'invoice_question',
    'coverage_question',
    'replacement_request',
    'booking_confirmation',
    'decline',
  ]),
});
export type EmailInput = z.infer<typeof emailInputSchema>;
export const emailResultSchema = z.object({ messageId: z.string() });
export type EmailResult = z.infer<typeof emailResultSchema>;

export type Integrations = {
  readEquipmentPhotos(
    files: FileRef[],
    onProgress?: (progress: ReadProgress) => void,
  ): Promise<EquipmentRead[]>;
  proposeUpkeep(equipment: EquipmentRead): Promise<UpkeepJob[]>;
  proposeThingsToTry(
    machineKind: MachineKind,
    symptom: Symptom,
    machineName: string,
    /** Past repairs, newest first: "2026-06-12: Evaporator fan motor". */
    history?: string[],
    /** What the person typed about the problem. */
    detail?: string,
  ): Promise<TryItem[]>;
  readInvoice(file: FileRef): Promise<InvoiceRead>;
  readEmailReply(emailText: string, context: RequestContext): Promise<QuoteRead>;
  generateServiceBrief(request: BriefInput, history: string[]): Promise<Brief>;
  findNearbyCompanies(
    address: string,
    machineKind: MachineKind,
    radiusMiles: number,
    excludeEmails: string[],
    /** The problem report, so the server can add the machine, steps and photo. */
    reportId?: string,
  ): Promise<FoundCompany[]>;
  readCoverage(document: FileRef, equipment: CoverageEquipment): Promise<CoverageItem[]>;
  sendEmail(email: EmailInput): Promise<EmailResult>;
};
