// Private codes are 12 characters without 0, O, 1 or I, shown to players as ABCD-EFGH-JKLM.
const CODE = /^[A-HJ-NP-Z2-9]{12}$/;
const SAMPLE = /^sample-[a-z]+$/;

// Accepts what a player types or what follows # in a link. Returns null when it cannot be a code.
export function readCode(input) {
  const text = String(input ?? '').trim();
  if (SAMPLE.test(text)) return text;
  const code = text.toUpperCase().replace(/[\s\p{Pd}]/gu, '');
  return CODE.test(code) ? code : null;
}
export const showCode = code => CODE.test(code) ? code.match(/.{4}/g).join('-') : code;
