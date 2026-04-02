import { getCustomerPreference, upsertCustomerPreference, updateCustomerInteraction } from '@/lib/db/customers';
import type { CustomerPreference, EmailIntent } from '@/types';

export function lookupCustomer(emailAddress: string): CustomerPreference | null {
  return getCustomerPreference(emailAddress);
}

export function lookupOrCreateCustomer(
  emailAddress: string,
  name?: string,
  company?: string
): CustomerPreference {
  const existing = getCustomerPreference(emailAddress);
  if (existing) {
    // Update name/company if provided and currently blank
    if ((name && !existing.name) || (company && !existing.company)) {
      upsertCustomerPreference({
        email_address: emailAddress,
        name: name || existing.name || undefined,
        company: company || existing.company || undefined,
      });
    }
    return getCustomerPreference(emailAddress)!;
  }

  upsertCustomerPreference({
    email_address: emailAddress,
    name,
    company,
  });

  return getCustomerPreference(emailAddress)!;
}

export function trackInteraction(emailAddress: string, intent: EmailIntent): void {
  updateCustomerInteraction(emailAddress, intent);
}
