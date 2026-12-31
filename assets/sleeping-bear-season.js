// Seasonal costume for the sleeping header bear only. The walking bear, favicon and cards are unchanged.
// Art uses the existing sleeping-bear SVG coordinate system (70 × 52).
(() => {
  const baseAnimated = "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 70 52\"><g transform=\"translate(-1 10) scale(.12)\"><path fill=\"#2b201a\" d=\"M396,72L384,59L368,52L352,52L333,60L303,48L282,46L269,30L253,22L233,22L218,29L205,45L201,64L186,79L174,97L163,118L154,142L144,157L115,184L77,211L73,212L66,208L57,207L48,208L40,212L32,221L28,233L29,247L36,259L47,265L50,270L36,276L27,284L24,291L26,302L34,306L47,307L72,305L87,301L115,303L164,301L194,318L225,327L237,327L241,324L242,315L236,302L237,299L299,299L333,305L371,305L376,299L374,286L369,280L346,266L375,223L383,204L392,172L397,140L394,116L401,100L401,86Z\"/><path fill=\"#fff\" d=\"M63,216L68,220L58,236L50,258L40,250L37,244L37,230L47,218Z M390,78L393,86L393,99L385,118L388,125L389,141L380,185L365,223L334,268L337,273L360,284L368,293L366,297L335,297L294,290L244,291L221,289L219,295L233,313L233,318L227,319L197,310L165,292L147,295L116,295L92,292L58,298L36,298L33,296L33,291L37,286L58,277L62,248L73,227L89,212L134,179L156,155L183,98L194,82L209,68L213,47L227,33L240,29L252,30L262,35L278,54L290,54L309,58L333,69L353,60L367,60L378,65Z\"/><path fill=\"#2b201a\" d=\"M271,182L271,190L277,196L290,196L293,199L302,200L307,194L307,189L304,187L299,192L292,185L285,190L281,190L276,180Z M316,158L316,167L324,175L337,176L347,169L345,164L336,169L329,169L324,166L321,157Z M250,140L251,149L255,154L263,158L273,158L281,151L281,147L278,145L270,151L262,150L258,146L256,139Z\"/><circle cx=\"246\" cy=\"68\" r=\"12\" fill=\"#ed960b\"/><circle cx=\"362\" cy=\"96\" r=\"12\" fill=\"#ed960b\"/></g><g fill=\"#594133\" font-family=\"Arial,sans-serif\" font-weight=\"800\"><text x=\"48\" y=\"23\" font-size=\"10\" opacity=\"0\">Z<animate attributeName=\"opacity\" values=\"0;1;1;0;0\" keyTimes=\"0;.13;.36;.62;1\" dur=\"3s\" begin=\"0s\" repeatCount=\"indefinite\"/><animateTransform attributeName=\"transform\" type=\"translate\" values=\"0 3;3 -4;3 -4\" keyTimes=\"0;.62;1\" dur=\"3s\" begin=\"0s\" repeatCount=\"indefinite\"/></text><text x=\"54\" y=\"15\" font-size=\"12\" opacity=\"0\">Z<animate attributeName=\"opacity\" values=\"0;1;1;0;0\" keyTimes=\"0;.13;.36;.62;1\" dur=\"3s\" begin=\"0.42s\" repeatCount=\"indefinite\"/><animateTransform attributeName=\"transform\" type=\"translate\" values=\"0 3;3 -4;3 -4\" keyTimes=\"0;.62;1\" dur=\"3s\" begin=\"0.42s\" repeatCount=\"indefinite\"/></text><text x=\"60\" y=\"8\" font-size=\"13\" opacity=\"0\">Z<animate attributeName=\"opacity\" values=\"0;1;1;0;0\" keyTimes=\"0;.13;.36;.62;1\" dur=\"3s\" begin=\"0.84s\" repeatCount=\"indefinite\"/><animateTransform attributeName=\"transform\" type=\"translate\" values=\"0 3;3 -4;3 -4\" keyTimes=\"0;.62;1\" dur=\"3s\" begin=\"0.84s\" repeatCount=\"indefinite\"/></text></g></svg>";
  const baseStill = "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 70 52\"><g transform=\"translate(-1 10) scale(.12)\"><path fill=\"#2b201a\" d=\"M396,72L384,59L368,52L352,52L333,60L303,48L282,46L269,30L253,22L233,22L218,29L205,45L201,64L186,79L174,97L163,118L154,142L144,157L115,184L77,211L73,212L66,208L57,207L48,208L40,212L32,221L28,233L29,247L36,259L47,265L50,270L36,276L27,284L24,291L26,302L34,306L47,307L72,305L87,301L115,303L164,301L194,318L225,327L237,327L241,324L242,315L236,302L237,299L299,299L333,305L371,305L376,299L374,286L369,280L346,266L375,223L383,204L392,172L397,140L394,116L401,100L401,86Z\"/><path fill=\"#fff\" d=\"M63,216L68,220L58,236L50,258L40,250L37,244L37,230L47,218Z M390,78L393,86L393,99L385,118L388,125L389,141L380,185L365,223L334,268L337,273L360,284L368,293L366,297L335,297L294,290L244,291L221,289L219,295L233,313L233,318L227,319L197,310L165,292L147,295L116,295L92,292L58,298L36,298L33,296L33,291L37,286L58,277L62,248L73,227L89,212L134,179L156,155L183,98L194,82L209,68L213,47L227,33L240,29L252,30L262,35L278,54L290,54L309,58L333,69L353,60L367,60L378,65Z\"/><path fill=\"#2b201a\" d=\"M271,182L271,190L277,196L290,196L293,199L302,200L307,194L307,189L304,187L299,192L292,185L285,190L281,190L276,180Z M316,158L316,167L324,175L337,176L347,169L345,164L336,169L329,169L324,166L321,157Z M250,140L251,149L255,154L263,158L273,158L281,151L281,147L278,145L270,151L262,150L258,146L256,139Z\"/><circle cx=\"246\" cy=\"68\" r=\"12\" fill=\"#ed960b\"/><circle cx=\"362\" cy=\"96\" r=\"12\" fill=\"#ed960b\"/></g><g fill=\"#594133\" font-family=\"Arial,sans-serif\" font-weight=\"800\"><text x=\"48\" y=\"23\" font-size=\"10\">Z</text><text x=\"55\" y=\"14\" font-size=\"12\">Z</text></g></svg>";
  const decorations = {
  "newyear": "<g stroke=\"#61483b\" stroke-width=\".9\" stroke-linejoin=\"round\"><path fill=\"#d7433e\" d=\"M23 15h18l-2 2H25z\"/><path fill=\"#fff8e8\" d=\"M24 13c0-3.4 3.1-4.7 8-4.7s8 1.3 8 4.7c0 2.4-3.7 3.5-8 3.5S24 15.4 24 13z\"/><path fill=\"#fffdf5\" d=\"M26.8 8.8c0-2.4 2.2-3.8 5.2-3.8s5.2 1.4 5.2 3.8c0 1.8-2.4 2.5-5.2 2.5s-5.2-.7-5.2-2.5z\"/><circle cx=\"32\" cy=\"3.7\" r=\"2.7\" fill=\"#f8a327\"/><path fill=\"#4b9a4b\" d=\"M32 1.1q3-1.8 4 .3-1.8 1.3-4 0z\"/></g>",
  "setsubun": "<g stroke=\"#683a30\" stroke-width=\"1\" stroke-linejoin=\"round\"><path fill=\"#ffcd5b\" d=\"M27 13 26 4l6 6-1 4zM35 13l5-9-1 10z\"/><path fill=\"#dd5b48\" d=\"M25 13q8-4 16 0l-1 3q-7-3-14 0z\"/><path stroke=\"#6c4234\" stroke-width=\".8\" d=\"m28 8 2-.5m7 1.5 2 1\"/></g>",
  "spring": "<g stroke=\"#92465b\" stroke-width=\".55\"><path fill=\"none\" stroke=\"#52895b\" stroke-width=\"1.6\" d=\"M22 14q9-6 22 1\"/><g fill=\"#f6a8b8\"><path d=\"M27 11c-3-4-6 0-3 2-3 2 0 5 3 2 2 3 6 1 4-2 3-2 0-5-2-3-1-3-4-2-2 1z\"/><path d=\"M36 9c-3-4-6 0-3 2-3 2 0 5 3 2 2 3 6 1 4-2 3-2 0-5-2-3-1-3-4-2-2 1z\"/><path d=\"M42 13c-2-3-4-1-3 1-3 1-1 4 1 3 2 3 5 1 4-1 3-2 1-4-2-3z\"/></g><g fill=\"#fff4aa\" stroke=\"none\"><circle cx=\"27\" cy=\"13\" r=\"1.1\"/><circle cx=\"36\" cy=\"11\" r=\"1.1\"/><circle cx=\"42\" cy=\"15\" r=\".9\"/></g></g>",
  "summer": "<g stroke=\"#7a4c27\" stroke-width=\".95\" stroke-linejoin=\"round\"><ellipse cx=\"32.5\" cy=\"14.5\" rx=\"13\" ry=\"3.7\" fill=\"#f6d47f\"/><path fill=\"#e7b956\" d=\"M25 13 26 7q6.5-5 13 0l1 6q-8 3-15 0z\"/><path fill=\"#c7594a\" d=\"M25.2 10.6q7 2.4 14.4 0l.5 2.5q-8 3-15.2 0z\"/><path fill=\"#70a45b\" d=\"M6 37q5 8 14 0z\"/><path fill=\"#e35e50\" d=\"M7 37h12q-6 6-12 0z\"/><path stroke=\"#563a31\" stroke-width=\".7\" d=\"m11 38 .1 1m4-1 .2 1\"/></g>",
  "autumn": "<g stroke=\"#82452a\" stroke-width=\".65\" stroke-linejoin=\"round\"><path fill=\"#ef9550\" d=\"m34 8 2-6 2 5 5-3-1 5 5 1-4 3 1 3-5-1-2 4-2-5-5 1 2-4-4-2z\"/><path fill=\"none\" stroke-width=\".9\" d=\"m38 10-3 7-2 1\"/></g>",
  "halloween": "<g stroke=\"#422d47\" stroke-width=\"1\" stroke-linejoin=\"round\"><ellipse cx=\"32\" cy=\"15\" rx=\"13\" ry=\"3.5\" fill=\"#755090\"/><path fill=\"#624076\" d=\"M24 14 34 1 40 9l-4-1 5 6q-8 4-17 0z\"/><path fill=\"#e28b32\" d=\"m26 11 12 1 2 2q-8 2-16 0z\"/><rect x=\"31\" y=\"12\" width=\"4\" height=\"3\" rx=\".5\" fill=\"#ffdb68\"/></g>",
  "christmas": "<g stroke=\"#923b39\" stroke-width=\"1\" stroke-linejoin=\"round\"><path fill=\"#d84b4a\" d=\"M23 13q3-12 12-11 7 1 9 8l-5 1q-2-6-4-4l4 7z\"/><path fill=\"#fff9ee\" d=\"M23 12q8-2 16 1l1 4q-9-3-17-1z\"/><circle fill=\"#fff9ee\" cx=\"44\" cy=\"10\" r=\"3\"/></g>",
  "winter": "<g stroke=\"#345c82\" stroke-width=\".9\" stroke-linejoin=\"round\"><path fill=\"#80bcd5\" d=\"M23 13q0-9 9-9t10 10q-9 4-19-1z\"/><circle cx=\"32\" cy=\"3.5\" r=\"2.9\" fill=\"#aed9e5\"/><path fill=\"#447eaa\" d=\"M22 12q9 2 19 0l1 4q-9 4-20-1z\"/><path fill=\"none\" stroke=\"#b7dfec\" d=\"m26 7 1 4m5-5v5m5-4-1 4\"/></g>"
};
  const jst = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Tokyo', month: 'numeric', day: 'numeric' });
  const seasonFor = (date) => {
    const parts = Object.fromEntries(jst.formatToParts(date).map(({ type, value }) => [type, +value]));
    const { month: m, day: d } = parts;
    if (m === 1 && d <= 7) return 'newyear';
    if (m === 2 && d <= 4) return 'setsubun';
    if (m === 10 && d >= 20) return 'halloween';
    if (m === 12 && d >= 18 && d <= 25) return 'christmas';
    if (m >= 3 && m <= 5) return 'spring';
    if (m >= 6 && m <= 8) return 'summer';
    if (m >= 9 && m <= 11) return 'autumn';
    return 'winter';
  };
  const style = document.createElement('style');
  style.id = 'wiki-seasonal-sleeping-bear';
  document.head.append(style);
  let current;
  const image = (base, art) => 'url("data:image/svg+xml,' + encodeURIComponent(base.replace('</svg>', art + '</svg>')) + '")';
  const update = () => {
    const season = seasonFor(new Date());
    if (season === current) return;
    current = season;
    const art = decorations[season];
    const selector = 'html[data-wiki-bear-season] .site-title::after';
    style.textContent = selector + '{background-image:' + image(baseAnimated, art) + '}'
      + '@media(prefers-reduced-motion:reduce){' + selector + '{background-image:' + image(baseStill, art) + '}}';
    document.documentElement.dataset.wikiBearSeason = season;
  };
  update();
  window.setInterval(update, 60000);
  document.addEventListener('visibilitychange', update);
})();
