const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateEmail(email: string): string | null {
  const value = email.trim();
  if (!value) return 'Email is required.';
  if (!EMAIL_RE.test(value)) return 'Enter a valid email address.';
  return null;
}

export function validateNewPassword(password: string): string | null {
  if (password.length < 8) return 'Password must be at least 8 characters.';
  if (password.length > 100) return 'Password must be at most 100 characters.';
  return null;
}

export function validateName(name: string): string | null {
  const value = name.trim();
  if (!value) return 'Name is required.';
  if (value.length > 100) return 'Name must be at most 100 characters.';
  return null;
}

export interface AddressFormValues {
  recipientName: string;
  line1: string;
  line2: string;
  city: string;
  state: string;
  zip: string;
  country: string;
  phone: string;
  isDefault: boolean;
}

export type AddressFormErrors = Partial<Record<keyof AddressFormValues, string>>;

function requiredMax(value: string, label: string, max: number): string | undefined {
  const text = value.trim();
  if (!text) return `${label} is required.`;
  if (text.length > max) return `${label} must be at most ${max} characters.`;
  return undefined;
}

/** Mirrors addressSchema from @snapprint/shared. */
export function validateAddress(values: AddressFormValues): AddressFormErrors {
  const errors: AddressFormErrors = {};
  const recipientName = requiredMax(values.recipientName, 'Recipient name', 100);
  if (recipientName) errors.recipientName = recipientName;
  const line1 = requiredMax(values.line1, 'Address line 1', 200);
  if (line1) errors.line1 = line1;
  if (values.line2.trim().length > 200) errors.line2 = 'Address line 2 must be at most 200 characters.';
  const city = requiredMax(values.city, 'City', 100);
  if (city) errors.city = city;
  const zip = requiredMax(values.zip, 'ZIP / postal code', 20);
  if (zip) errors.zip = zip;

  const country = values.country.trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(country)) {
    errors.country = 'Use the 2-letter country code, e.g. US, CZ or DE.';
  }
  const state = values.state.trim();
  if (state.length > 100) {
    errors.state = 'State / region must be at most 100 characters.';
  } else if (country === 'US' && !state) {
    errors.state = 'State is required for US addresses (e.g. CA).';
  }

  const phone = values.phone.trim();
  if (phone.length < 3) errors.phone = 'Phone number is required.';
  else if (phone.length > 30) errors.phone = 'Phone number must be at most 30 characters.';
  return errors;
}
