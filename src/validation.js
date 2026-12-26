export function isValidEmail(value) {
  const email = String(value ?? '').trim();
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function isValidPassword(value) {
  return typeof value === 'string' && value.length >= 10 && value.length <= 128;
}

export function isValidPrompt(value) {
  if (typeof value !== 'string') return false;
  const prompt = value.trim();
  return prompt.length >= 4 && prompt.length <= 1800;
}
