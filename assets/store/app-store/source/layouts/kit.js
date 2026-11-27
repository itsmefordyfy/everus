/*
 * Builders for the EverUs store artwork. Every size is in rem (1% of the canvas width). Screens are real simulator
 * captures (../captures/<set>/); a callout shows one of their cards larger, cropped by its pixel box in the capture,
 * never redrawn.
 */
const CAPTURE_SIZES = { iphone: [1320, 2868], ipad: [2064, 2752], duo: [2853, 2007], watch: [416, 496] };

function el(tag, className, style = {}, html = '') {
  const node = document.createElement(tag);
  if (className) node.className = className;
  Object.assign(node.style, style);
  if (html) node.innerHTML = html;
  document.body.appendChild(node);
  return node;
}

/** The canvas height in rem, from the window's aspect ratio. */
function canvasHeight() {
  return (window.innerHeight / window.innerWidth) * 100;
}

const BEZEL = { iphone: 0.033, ipad: 0.022, duo: 0.013 };

/** The height in rem of a device of `set`, `width` rem wide. */
function deviceHeight(set, width) {
  const [w, h] = CAPTURE_SIZES[set];
  const bezel = BEZEL[set];
  return width * (1 - 2 * bezel) * (h / w) + width * 2 * bezel;
}

/** A device of `set` with a capture, `width` rem wide, centered on x, its top at y rem. */
function device(set, capture, { x = 50, y, width, z = 1 }) {
  const className = set === 'iphone' ? 'device' : set;
  const node = el('div', className, { left: `${x - width / 2}rem`, top: `${y}rem`, zIndex: z });
  node.style.setProperty('--dw', `${width}rem`);
  const extra = set === 'iphone' ? '<div class="island"></div>' : set === 'ipad' ? '<div class="camera"></div>' : '';
  node.innerHTML = `<div class="screen"><img src="../captures/${set}/${capture}.png" alt=""></div>${extra}`;
  return node;
}

/** A card from an iPhone capture: `box` is [x0, y0, x1, y1] in capture pixels; shown `width` rem wide. */
function callout(set, capture, box, { x, y, width, radius = 2.4, z = 5 }) {
  const [cw, ch] = CAPTURE_SIZES[set];
  const [x0, y0, x1, y1] = box;
  const scale = width / (x1 - x0);
  const node = el('div', 'callout', { left: `${x}rem`, top: `${y}rem`, width: `${width}rem`, height: `${(y1 - y0) * scale}rem`, borderRadius: `${radius}rem`, zIndex: z });
  node.innerHTML = `<img src="../captures/${set}/${capture}.png" alt="" style="width:${cw * scale}rem;height:${ch * scale}rem;left:${-x0 * scale}rem;top:${-y0 * scale}rem">`;
  return node;
}

/** Evy (../art, drawn at 363 × 640), `height` rem tall. */
function evy(pose, { x, y, height, z = 6 }) {
  const node = el('img', 'evy', { left: `${x}rem`, top: `${y}rem`, height: `${height}rem`, zIndex: z });
  node.src = `../art/${pose}.webp`;
  return node;
}

/** The interlocked-hearts mark and the name, centered on x, `size` rem type. */
function mark({ x = 50, y, size, align = 'center' }) {
  const node = el('div', 'mark', { top: `${y}rem`, fontSize: `${size}rem`, left: `${x}rem`, transform: align === 'center' ? 'translateX(-50%)' : '' });
  node.innerHTML = '<img src="../art/everus-mark.svg" alt="">EverUs';
  return node;
}

function glow(x, y, size) {
  return el('div', 'glow', { left: `${x - size / 2}rem`, top: `${y - size / 2}rem`, width: `${size}rem`, height: `${size}rem` });
}

/** A block of text: headline, then a supporting line, centered (or left-aligned with `align: 'left'`). */
function text({ x = 5, y, width = 90, align = 'center', headline, headlineSize, support, supportSize, gap = 2, z = 4 }) {
  const node = el('div', 'abs', { left: `${x}rem`, top: `${y}rem`, width: `${width}rem`, textAlign: align, zIndex: z });
  node.innerHTML =
    `<h1 class="headline" style="font-size:${headlineSize}rem">${headline}</h1>` +
    (support ? `<p class="support" style="font-size:${supportSize}rem;margin-top:${gap}rem">${support}</p>` : '');
  return node;
}

/** Marks the page ready for the renderer once fonts and images have loaded. */
function ready() {
  const images = [...document.images].map((img) => (img.complete ? Promise.resolve() : new Promise((done) => { img.onload = done; img.onerror = done; })));
  Promise.all([document.fonts.ready, ...images]).then(() => document.body.setAttribute('data-ready', '1'));
}
