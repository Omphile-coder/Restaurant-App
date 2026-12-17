function text(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function validPassword(value: unknown): value is string {
  return typeof value === "string" && [...value].length >= 15 && Buffer.byteLength(value) <= 72;
}

export function validateRegistration(body: any) {
  const email = text(body.email).toLowerCase();
  const name = text(body.name);
  const surname = text(body.surname);
  const contactNumber = text(body.contactNumber);
  const address = text(body.address);
  const testCard = text(body.testCard);
  if (!name || !surname || !address || !/^\+?[0-9]{7,15}$/.test(contactNumber)) {
    return ({ error: "Provide name, surname, address and a contact number with 7 to 15 digits." });
  }
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return ({ error: "Provide a valid email." });
  }
  if (!["demo-visa", "demo-mastercard"].includes(testCard)) {
    return ({ error: "Choose demo-visa or demo-mastercard." });
  }
  if (!validPassword(body.password)) {
    return ({ error: "Use at least 15 characters and at most 72 UTF-8 bytes." });
  }
  return { email, name, surname, contactNumber, address, testCard };
}
