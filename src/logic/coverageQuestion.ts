// "Ask Arctic about the fan motor": the link, the email and the confirmation screen.
import { daysUntil, shortDate } from './dates';
import type { Coverage, Repair } from './equipment';

/** "Arctic Service Co." becomes "Arctic". */
export const shortCompany = (name: string) => name.split(' ')[0]!;

/** "Walk-in freezer" becomes "freezer". */
export const machineNoun = (name: string) => name.split(' ').pop()!.toLowerCase();

/** "Replacement fan motor (parts)" becomes "fan motor". */
const partName = (title: string) =>
  title
    .replace(/^replacement\s+/i, '')
    .replace(/\s*\(parts\)\s*$/i, '')
    .toLowerCase();

/** The repair whose parts are still covered, if there is one to ask about. */
export function coverageQuestion(coverage: Coverage[], repairs: Repair[], today: Date) {
  for (const item of coverage) {
    if (!item.covered || !item.endsOn || daysUntil(item.endsOn, today) < 0) continue;
    const repair = repairs.find((r) => r.partsWarrantyUntil === item.endsOn && r.companyName);
    if (!repair) continue;
    const part = partName(item.title);
    const company = repair.companyName!;
    return {
      repairId: repair.id,
      company,
      part,
      link: `Ask ${shortCompany(company)} about the ${part}`,
      question: `Is the ${shortDate(repair.repairedOn)} ${part} still covered?`,
    };
  }
  return null;
}

/** What goes with the question: "Invoice #4471 and serial 40918-C". */
export function attachedLine(invoiceNumber: string | null, serial: string | null): string {
  const invoice = invoiceNumber ? `Invoice #${invoiceNumber}` : 'The invoice';
  return serial ? `${invoice} and serial ${serial}` : invoice;
}

export function coverageEmail(input: {
  question: string;
  machineName: string;
  attached: string;
  business: string;
}) {
  return {
    subject: input.question,
    body: [
      'Hello,',
      input.question,
      `Machine: ${input.machineName}. For reference: ${input.attached}.`,
      `Sent for ${input.business} through AssetFlow. Reply to this email.`,
    ].join('\n\n'),
  };
}
