const SVG = 'http://www.w3.org/2000/svg';

/** A picture from /shared/icons.svg. It is decoration, so the words beside it must say the same thing. */
export function icon(name) {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('class', 'icon');
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS(SVG, 'use');
  use.setAttribute('href', `/shared/icons.svg#${name}`);
  svg.append(use);
  return svg;
}
