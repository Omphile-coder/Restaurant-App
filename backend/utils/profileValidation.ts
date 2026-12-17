const fields = ["name", "surname", "email", "contactNumber", "address", "testCard"] as const;
type Field = typeof fields[number];
export type ProfileChanges = Partial<Record<Field, string>>;

export function parseChanges(body: unknown): ProfileChanges | string {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return "Send a JSON object.";
  }

  const changes: ProfileChanges = {};
  for (const [key, value] of Object.entries(body)) {
    const field = fields.find(candidate => candidate === key);
    if (!field) return "Unsupported profile field.";
    if (typeof value !== "string" || !value.trim() || value.includes("\0")) {
      return `Provide valid text for ${field}.`;
    }
    changes[field] = value.trim();
  }

  if (!Object.keys(changes).length) return "Provide at least one profile field.";
  if (changes.email) {
    changes.email = changes.email.toLowerCase();
    if (changes.email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(changes.email)) {
      return "Provide a valid email.";
    }
  }
  if (changes.contactNumber && !/^\+?[0-9]{7,15}$/.test(changes.contactNumber)) {
    return "Use 7 to 15 digits with an optional leading +.";
  }
  if (changes.testCard && !["demo-visa", "demo-mastercard"].includes(changes.testCard)) {
    return "Choose demo-visa or demo-mastercard.";
  }
  return changes;
}
