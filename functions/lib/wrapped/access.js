export const wrappedEnabled = env => env?.WRAPPED_ENABLED === 'true';
// 12 characters without 0, O, 1 or I. The /wrapped command on the server makes the same codes.
export const validToken = token => /^[A-HJ-NP-Z2-9]{12}$/.test(token);

export async function tokenHash(token) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('');
}
