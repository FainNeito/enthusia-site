// The story templates contain trusted static markup. Player-dependent values are never parsed as markup.
// Text and attribute slots are populated with DOM operations; only another authored template can supply nodes.
class Markup {
  constructor(parts, values) {
    this.parts = parts;
    this.values = values;
  }

  repeat(length) { return Array.from({length}, () => this); }
}

export const authoredTemplate = (parts, ...values) => new Markup(parts, values);
const slot = /\uE000(\d+)\uE001/g;
const placeholder = index => '\uE000' + index + '\uE001';
const imageSource = /^(?:\/assets\/[\w./-]+|data:image\/(?:png|webp|jpeg);base64,[A-Za-z0-9+/=]+)$/;
const attributeValue = value => {
  if (value instanceof Markup || Array.isArray(value)) throw new TypeError('Markup is not an attribute value');
  return String(value ?? '');
};

export function validateSource(value) {
  if (!imageSource.test(value) || value.startsWith('/assets/') && value.split('/').includes('..')) throw new TypeError('Unexpected image source');
}

export function validateStyle(value) {
  // The mining scene uses local image masks. Validate each url before exposing the style to the DOM.
  const remaining = value.replace(/url\(([^)]*)\)/gi, (_, url) => {
    validateSource(url);
    return '';
  });
  if (/(?:url\s*\(|expression\s*\(|@import|[<>\\])/i.test(remaining)) throw new TypeError('Unexpected style');
}

function fillAttributes(doc, values) {
  for (const element of doc.body.querySelectorAll('*')) {
    for (const attribute of element.attributes) {
      if (!attribute.value.includes('\uE000')) continue;
      const value = attribute.value.replace(slot, (_, i) => attributeValue(values[Number(i)]));
      if (attribute.name === 'src') validateSource(value);
      // Dynamic styles in these templates contain only trusted layout constants and finite numeric measurements.
      if (attribute.name === 'style') validateStyle(value);
      element.setAttribute(attribute.name, value);
    }
  }
}

function appendValue(target, value) {
  if (Array.isArray(value)) {
    for (const child of value) appendValue(target, child);
  } else if (value instanceof Markup) {
    target.appendChild(renderMarkup(value));
  } else {
    target.appendChild(document.createTextNode(String(value ?? '')));
  }
}

function fillText(doc, values) {
  const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  for (const node of nodes) {
    const text = node.nodeValue;
    if (!text.includes('\uE000')) continue;
    const replacement = document.createDocumentFragment();
    let end = 0;
    for (const match of text.matchAll(slot)) {
      if (match.index > end) replacement.appendChild(document.createTextNode(text.slice(end, match.index)));
      appendValue(replacement, values[Number(match[1])]);
      end = match.index + match[0].length;
    }
    if (end < text.length) replacement.append(document.createTextNode(text.slice(end)));
    node.replaceWith(replacement);
  }
}

function renderMarkup(markup) {
  // The parser sees authored template literals and inert markers only; no player data.
  const template = markup.parts.map((part, i) => i ? placeholder(i - 1) + part : part).join('');
  const doc = new DOMParser().parseFromString(template, 'text/html');
  fillAttributes(doc, markup.values);
  fillText(doc, markup.values);
  const fragment = document.createDocumentFragment();
  for (const node of Array.from(doc.body.childNodes)) fragment.appendChild(document.importNode(node, true));
  return fragment;
}

function content(value) {
  const fragment = document.createDocumentFragment();
  appendValue(fragment, value);
  return fragment;
}

export const replaceMarkup = (element, value) => element.replaceChildren(content(value));
export const appendMarkup = (element, value) => element.appendChild(content(value));
export const prependMarkup = (element, value) => element.prepend(content(value));

// Buffered CSPRNG avoids repeated native calls while supplying unbiased fractions for visual effects.
const randomValues = new Uint32Array(256);
let nextValue = randomValues.length;
export function randomUnit() {
  if (nextValue === randomValues.length) {
    crypto.getRandomValues(randomValues);
    nextValue = 0;
  }
  return randomValues[nextValue++] / (2 ** 32);
}
