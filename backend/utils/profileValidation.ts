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
  return changes;
}
