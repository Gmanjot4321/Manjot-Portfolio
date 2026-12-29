// The picture in the GeoSass section, and the four things worth noticing in it.
const wave = (y, n, a) => Array.from({ length: n }, (_, i) => { const x = (i * 1200 / n + (y * 37) % 90) % 1180, w = 26 + (i * 53) % 70; return `<path d="M${x.toFixed(0)} ${y} q${w / 2} -5 ${w} 0" opacity="${a}"/>`; }).join('');
const tree = (x, y, h, c) => `<path fill="${c}" d="M${x} ${y - h} l${h * .16} ${h * .34} h-${h * .07} l${h * .15} ${h * .3} h-${h * .08} l${h * .15} ${h * .32} h-${h * .62} l${h * .15} -${h * .32} h-${h * .08} l${h * .15} -${h * .3} h-${h * .07}z"/>`;
export const picture = `
<defs><linearGradient id="sk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7fc4ea"/><stop offset="1" stop-color="#fbe9cf"/></linearGradient><linearGradient id="se" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8cc3cf"/><stop offset="1" stop-color="#1f6f8b"/></linearGradient><clipPath id="lens"><circle r="104"/></clipPath></defs>
<g id="art">
<rect width="1200" height="470" fill="url(#sk)"/>
<path fill="#a9c6d8" d="M0 330 L120 210 190 262 310 120 380 190 440 150 560 292 660 200 760 268 900 130 1010 232 1090 180 1200 280V470H0z"/>
<path fill="#fff" d="M310 120 L380 190 440 150 474 190 436 184 412 214 378 208 342 222 322 190 284 196 262 178z M900 130 L968 194 940 190 918 214 890 196 858 206 836 192z M120 210 L160 240 134 246 112 236 92 250 84 246z M660 200 L706 230 676 236 650 226 632 232z"/>
<path fill="#5d8a8f" d="M0 380 L90 318 200 356 330 288 470 352 610 306 740 366 880 300 1030 360 1200 312V480H0z"/>
<g>${[...Array(46)].map((_, i) => tree(i * 27 + (i * 7) % 11, 446 + (i * 5) % 9, 40 + (i * 13) % 26, i % 3 ? '#2d6157' : '#3a7264')).join('')}</g>
<path fill="#34564f" d="M0 440h1200v32H0z"/>
<g><path fill="#8a8078" d="M640 424h96v34h-96z"/><path fill="#6f665f" d="M640 424l48-16 48 16z"/><path fill="#c9c2b8" d="M936 418h70v40h-70z"/><path fill="none" stroke="#40372f" stroke-width="5" d="M726 456V372l128 28M726 372l-34 34M880 458l22-86 22 86M902 372l-76 34"/>
<path fill="#ffd60a" d="M730 460 L800 376 q12-9 24 0 L914 460z"/><path fill="#dba400" d="M812 371 q8 1 12 5 L914 460H838z"/><path fill="#fff27a" d="M800 376 q6-5 12-5 L786 424z" opacity=".8"/></g>
<rect y="468" width="1200" height="222" fill="url(#se)"/>
<path fill="#ffd60a" opacity=".34" d="M744 472h156l-34 26h-88z"/>
<g fill="none" stroke="#e8f7f5" stroke-width="3" stroke-linecap="round">${wave(500, 7, .5)}${wave(532, 9, .5)}${wave(572, 8, .45)}${wave(612, 9, .4)}${wave(648, 7, .4)}</g>
<g transform="translate(470 520)"><path fill="#b3261a" d="M0 18h236l-22 34H20z"/><path fill="#20130f" d="M0 8h236v12H0z"/><path fill="#f4efe6" d="M176-34h36V8h-36z"/><path fill="#e2712a" d="M184-52h16v18h-16z"/><path fill="none" stroke="#f0c65a" stroke-width="5" d="M34 8v-34l30 12M84 8v-34l30 12M134 8v-34l30 12"/></g>
<g id="plane" transform="translate(196 246) rotate(-7)"><path fill="#fff" d="M0 30 q70-20 160-13 q24 3 30 14 q-6 13-34 15 L24 44z"/><path fill="#d81f2c" d="M0 30 L-10 0 h20 l22 29z M24 44 l132 2 q22-2 30-9 l-150-3z"/><path fill="#d81f2c" d="M66 8h100l-6 10H72z"/><path fill="#1d3946" d="M112 20h32l10 11h-42z M88 21h16v10H88z"/><path stroke="#20130f" stroke-width="4" fill="none" d="M90 44l-8 30M138 44l6 30M94 16l10 26"/><path fill="#e9e4da" d="M44 72h124q16 3 16 9q-3 7-16 7H62z"/><path fill="none" stroke="#20130f" stroke-width="4" opacity=".55" d="M194 8v46"/></g>
<path fill="#c9b89f" d="M0 690 Q600 660 1200 690V800H0z"/><path fill="#a08c73" d="M0 690 Q600 660 1200 690v14Q600 674 0 704z"/>
<path fill="none" stroke="#b9a68b" stroke-width="3" d="M0 744Q600 716 1200 744"/>
<g fill="none" stroke="#241a16" stroke-width="4"><path d="M1200 330 Q940 392 560 352 Q300 326 0 352"/><path d="M1200 352 Q940 412 560 370 Q300 342 0 368"/></g>
<path fill="#3c302a" d="M596 300h13v400h-13z"/><path fill="none" stroke="#3c302a" stroke-width="7" d="M602 330h-60"/>
<g id="trolley" transform="translate(858 548)"><path stroke="#241a16" stroke-width="6" fill="none" stroke-linecap="round" d="M128 4L40-176M150 4L66-158"/><path fill="#20130f" d="M96-8h90V6H96z"/><path fill="#f6f3ec" d="M0 18Q0 2 18 2H342V176H0z"/><path fill="#1746c9" d="M0 112H342v64H0z"/><path fill="#ffc91f" d="M0 104H342v12H0z"/><path fill="#1a2730" d="M14 34h58v66H14z M88 34h64v52H88z M162 34h64v52h-64z M236 34h64v52h-64z"/><path fill="#8fc7dd" opacity=".5" d="M20 40h26L22 94h-2z M94 40h22l-20 40h-2z M168 40h22l-20 40h-2z"/><path fill="#0c0a08" d="M10 10h66v18H10z"/><path fill="#ffb31a" d="M18 15h9v8h-9z M31 15h34v8H31z"/><circle cx="76" cy="176" r="30" fill="#17110f"/><circle cx="76" cy="176" r="13" fill="#c4bfb6"/><circle cx="284" cy="176" r="30" fill="#17110f"/><circle cx="284" cy="176" r="13" fill="#c4bfb6"/><path fill="#ffe9a8" d="M2 128h12v16H2z"/></g>
<path fill="#173c33" d="M-40 800 L60 380 L96 520 80 516 128 640 104 634 168 800z"/><path fill="#24564a" d="M60 380 L96 520 80 516 128 640 104 634 168 800H92z"/>
<g fill="none" stroke="#2b2320" stroke-width="4" stroke-linecap="round"><path d="M420 200q10-10 18 0q8-10 18 0M476 234q8-8 14 0q6-8 14 0M392 246q7-7 12 0q5-7 12 0"/></g>
</g>`;
export const clues = [
  { id: 'pile', name: 'The yellow pile', x: 822, y: 424, r: 92, say: 'That’s a huge pile of sulphur across the water. Not many cities have one of those.' },
  { id: 'plane', name: 'The plane', x: 286, y: 284, r: 118, say: 'A plane that lands on the water, right in the middle of the city.' },
  { id: 'wires', name: 'The bus', x: 944, y: 452, r: 104, say: 'This bus runs on overhead wires. Only a few cities in North America still have them.' },
  { id: 'peaks', name: 'The mountains', x: 386, y: 172, r: 92, say: 'Snowy mountains right behind the water. Yes, we get it, it’s pretty.' },
];
