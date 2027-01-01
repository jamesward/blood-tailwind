// Writes Tailwind's own output for this package's golden tests, from an unpacked `tailwindcss`
// package: `node tools/golden.cjs TAILWIND_DIR`.
//
// - fixtures/classes.txt.gz: each class (every class Tailwind lists, probes of each functional
//   utility's values, each variant) and the CSS Tailwind gives it alone (`candidatesToCss`, no
//   polyfills): `@@ class` then its CSS, or `@! class` when it's none.
// - fixtures/builds.txt: whole stylesheets built of several classes: `@@ name`, `@< classes`, then
//   the CSS.
// - fixtures/browsers.txt.gz: each class's CSS and each build, as Tailwind's CLI writes them for
//   browsers, through Lightning CSS with Tailwind's settings (`@tailwindcss/node`'s `optimize`).
//   Lightning CSS 1.33.0, the version Tailwind 4.3.5 uses, is found with NODE_PATH:
//   `npm install --prefix /tmp/lcss lightningcss@1.33.0`, then
//   `NODE_PATH=/tmp/lcss/node_modules node tools/golden.cjs TAILWIND_DIR`.
const fs = require('fs'), path = require('path'), zlib = require('zlib')
const tw = process.argv[2]
const lib = require(path.join(tw, 'dist/lib.js'))
const DEFAULT = '@import "tailwindcss/theme.css" layer(theme); @import "tailwindcss/utilities.css" layer(utilities);'
const loadStylesheet = async (id, base) => {
  const f = id === 'tailwindcss' ? path.join(tw, 'index.css') : id.startsWith('tailwindcss/') ? path.join(tw, id.slice(12)) : path.resolve(base, id)
  return { base: path.dirname(f), path: f, content: fs.readFileSync(f, 'utf8') }
}

// A number from a string, the same each run.
function hash(s) { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h) }

;(async () => {
  const ds = await lib.__unstable__loadDesignSystem(DEFAULT, { base: tw, loadStylesheet })
  const seen = new Set(), classes = []
  const add = (c) => { if (!seen.has(c)) { seen.add(c); classes.push(c) } }

  for (const [name, { modifiers }] of ds.getClassList()) {
    add(name)
    if (modifiers.length > 0 && hash(name) % 8 === 0) {
      add(`${name}/${modifiers[Math.floor(modifiers.length / 2)]}`)
      add(`${name}/[33%]`)
      add(`${name}/37`)
    }
    if (hash(name) % 50 === 0) { add(`${name}!`); add(`!${name}`) }
  }
  const values = ['[10px]', '[#0088cc]', '(--my-x)', '[length:var(--x)]', '[color:var(--x)]', '3.5', '3.3', '17', '1/2', '3/7',
    'foo', '[url(a.png)]', '[50%]', '[1.5]', '[calc(1px+2px)]', '[theme(--color-red-500)]', '[--spacing(3)]', '[auto_1fr]', '0', 'px', 'full']
  for (const root of ds.utilities.keys('functional')) {
    add(root)
    for (const v of values) add(`${root}-${v}`)
    add(`${root}-[10px]/50`)
    add(`${root}-red-500/50`)
  }
  const arbitrary = ['[open]', '[600px]', '[display:grid]', '[img]', '[&>p]', '(--x)', '[.a]', 'foo']
  for (const v of ds.getVariants()) {
    const dash = v.hasDash ? '-' : ''
    if (v.values.length === 0) add(`${v.name}:flex`)
    for (const value of v.values) add(`${v.name}${dash}${value}:flex`)
    if (v.isArbitrary) for (const a of arbitrary) add(`${v.name}${dash}${a}:flex`)
    add(`${v.name}/name:flex`)
  }
  for (const c of ['group-hover:flex', 'group-hover/item:flex', 'peer-checked:flex', 'not-hover:flex', 'not-first:flex', 'not-md:flex',
    'in-focus:flex', 'has-checked:flex', 'has-[img]:flex', 'group-has-[img]:flex', 'not-supports-[display:grid]:flex', '[&>*]:flex',
    '[@media(width>=10px)]:flex', '[&_p]:hover:flex', 'md:hover:flex', 'hover:md:flex', 'dark:group-hover:focus:flex', 'max-md:min-sm:flex',
    '*:flex', '**:flex', 'nth-3:flex', 'nth-[2n+1]:flex', 'aria-[busy=true]:flex', '@md:flex', '@min-[400px]:flex', '@container/main',
    'group-[.is-open]:flex', 'peer-[:checked]:flex', 'in-[.dark]:flex', 'before:content-none', 'after:flex', 'placeholder:text-red-500',
    'selection:bg-red-500', 'file:p-4', 'marker:text-red-500', 'first-letter:flex', 'backdrop:flex', 'starting:opacity-0',
    'print:hidden', 'motion-safe:flex', 'rtl:flex', 'forced-colors:flex', 'inert:flex', 'open:flex', 'not-[.a]:flex',
    '[color:red]', '[color:red]/50', '[--my-x:1px]', 'hover:[color:red]', '[mask-type:luminance]', '-mt-[10px]', 'space-x-4', 'divide-y-2']) add(c)
  // Tailwind 3's `theme(…)` paths in arbitrary values: `compat/` resolves them
  for (const c of ['w-[theme(spacing.4)]', "w-[theme('spacing.4')]", 'w-[theme("spacing.4")]', 'w-[theme(spacing[2.5])]',
    'w-[theme(spacing.2.5)]', 'w-[theme(spacing.0.5)]', 'w-[theme(spacing.1)]', 'w-[theme(spacing.px)]', 'w-[theme(spacing)]',
    'w-[theme(spacing.DEFAULT)]', 'w-[theme(width.1/2)]', 'w-[theme(width[1/2])]', 'w-[theme(width.screen)]', 'w-[theme(height.DEFAULT)]',
    'w-[theme(screens.md)]', 'w-[theme(screens.2xl)]', 'w-[theme(maxWidth.md)]', 'w-[theme(maxWidth.prose)]', 'w-[theme(maxWidth.screen-md)]',
    'w-[theme(maxWidth.7xl)]', 'w-[theme(foo.bar)]', 'w-[theme(foo.bar,10px)]', 'w-[theme(foo.bar,_10px)]', 'w-[theme(container)]',
    'w-[theme(container.center)]', 'w-[theme(fontSize.xs)]', 'w-[theme(spacing.4/50%)]', 'w-[theme(aria.busy)]',
    'w-[theme(keyframes.spin)]', 'w-[theme(keyframes.spin.to.transform)]', 'w-[theme(zIndex.__BARE_VALUE__)]', 'w-[theme(inset.1/2)]',
    'w-[theme(translate.full)]', 'w-[theme(size.4)]', 'w-[theme(flexBasis.1/2)]', 'w-[calc(theme(spacing.4)*2)]',
    'p-[theme(spacing.4)_theme(spacing.2)]', 'm-[theme(margin.auto)]', 'max-h-[theme(maxHeight.screen)]', 'min-w-[theme(minWidth.full)]',
    'bg-[theme(colors.red.500)]', 'bg-[theme(colors.red.500/50%)]', 'bg-[theme(colors.red.500_/_50%)]', 'bg-[theme(colors.red.500/0.5)]',
    'bg-[theme(colors.red.500/[50%])]', 'bg-[theme(colors[red-500])]', 'bg-[theme(colors.red-500)]', 'bg-[theme(colors.red)]',
    'bg-[theme(colors.black)]', 'bg-[theme(colors.white/25)]', 'bg-[theme(colors.transparent)]', 'bg-[theme(colors.nope)]',
    'bg-[theme(colors.red.500,red)]', 'bg-[theme(colors.red.500.DEFAULT)]', 'bg-[theme(colors)]', 'bg-[theme(backgroundColor.red.500)]',
    'bg-[theme(borderColor.DEFAULT)]', 'bg-[theme(borderColor.gray.200)]', 'bg-[theme(ringColor.DEFAULT)]', 'bg-[theme(accentColor.blue.600)]',
    'bg-[theme(divideColor.green.300)]', 'text-[theme(textColor.red.500)]', 'fill-[theme(fill.red.500)]', 'stroke-[theme(stroke.red.500)]',
    'bg-[theme(colors.red.500/var(--a))]', '[--x:theme(colors.red.500)]', '[color:theme(colors.blue.500/75%)]',
    'font-[theme(fontFamily.sans)]', 'font-[theme(fontFamily.mono)]', 'font-[theme(fontFamily.serif)]', 'font-[theme(fontWeight.bold)]',
    'text-[length:theme(fontSize.xs)]', 'text-[theme(fontSize.2xl)]', 'leading-[theme(fontSize.xs.1.lineHeight)]',
    'leading-[theme(fontSize.2xl[1].lineHeight)]', 'leading-[theme(lineHeight.tight)]', 'leading-[theme(lineHeight.3)]',
    'tracking-[theme(letterSpacing.wide)]', 'tracking-[theme(letterSpacing.tighter)]', 'shadow-[theme(boxShadow.lg)]',
    'shadow-[theme(boxShadow)]', 'shadow-[theme(boxShadow.DEFAULT)]', 'shadow-[theme(boxShadow.inner)]', 'shadow-[theme(dropShadow.md)]',
    'shadow-[theme(dropShadow.DEFAULT)]', 'rounded-[theme(borderRadius.lg)]', 'rounded-[theme(borderRadius)]', 'rounded-[theme(borderRadius.DEFAULT)]',
    'rounded-[theme(borderRadius.full)]', 'ease-[theme(transitionTimingFunction)]', 'ease-[theme(transitionTimingFunction.in-out)]',
    'ease-[theme(transitionTimingFunction.DEFAULT)]', 'duration-[theme(transitionDuration)]', 'duration-[theme(transitionDuration.300)]',
    'delay-[theme(transitionDelay.150)]', 'animate-[theme(animation.spin)]', 'animate-[theme(animation.bounce)]', 'aspect-[theme(aspectRatio.video)]',
    'z-[theme(zIndex.50)]', 'opacity-[theme(opacity.50)]', 'blur-[theme(blur.md)]', 'blur-[theme(blur)]', 'columns-[theme(columns.3xl)]',
    'grid-cols-[theme(gridTemplateColumns.3)]', 'scale-[theme(scale.150)]', 'rotate-[theme(rotate.45)]', 'border-[length:theme(borderWidth.DEFAULT)]',
    'border-[length:theme(borderWidth.2)]', 'outline-offset-[theme(outlineOffset.2)]', 'ring-[length:theme(ringWidth.DEFAULT)]',
    'content-[theme(content.none)]', 'w-[theme(backdropOpacity.50)]', 'w-[theme(divideWidth.DEFAULT)]', 'w-[theme(transitionProperty.colors)]',
    'w-[theme(gridColumn.span-2)]', 'w-[theme(objectPosition.left-bottom)]', 'w-[theme(backgroundImage.gradient-to-r)]',
    'w-[theme(backgroundImage[gradient-to-r])]', 'w-[theme(willChange.scroll)]', 'w-[theme(cursor.not-allowed)]',
    'md:w-[theme(spacing.4)]', 'hover:bg-[theme(colors.red.500/50%)]', '[@media(width>=theme(screens.md))]:flex',
    'max-[theme(screens.md)]:flex', 'min-[theme(screens.lg)]:flex']) add(c)

  let out = ''
  const css = ds.candidatesToCss(classes)
  for (let i = 0; i < classes.length; i++) {
    out += css[i] === null ? `@! ${classes[i]}\n` : `@@ ${classes[i]}\n${css[i]}`
  }
  fs.writeFileSync('fixtures/classes.txt.gz', zlib.gzipSync(out, { level: 9 }))

  // [name, classes, css]: the css is the default stylesheet's unless given, and `+` before it adds
  // it to the default stylesheet.
  const builds = [
    ['a few classes', 'bg-slate-950 hover:bg-slate-900 md:p-8 p-4 flex'],
    ['variants stacked and sorted', 'md:hover:bg-red-500 hover:md:bg-red-500 dark:hover:p-4 focus:hover:p-4 lg:flex'],
    ['values: fractions, negatives, arbitrary, bare', 'w-1/2 w-full -m-4 m-auto px-[3px] bg-[#fff] bg-(--brand) p-0 p-1 p-2.5'],
    ['opacity modifiers and important', 'bg-red-500/50 text-blue-600/[25%] p-4! !m-2 text-current'],
    ["classes it doesn't have make nothing", 'bg-red-955 p-3.3 hovr:flex flex'],
    ['a sample of everything', classes.filter((c) => hash(c) % 97 === 0).join(' ')],
    ['shadows, rings and transforms', 'shadow-lg ring-2 ring-red-500 rotate-45 scale-110 translate-x-4 blur-sm hover:shadow-xl'],
    ['the breakpoints and container queries, sorted', '2xl:flex sm:flex xl:flex md:flex lg:flex max-sm:flex max-lg:flex min-[10px]:flex @lg:flex @sm:flex @container'],
    ['@utility: static', 'tab-4 hover:tab-4 md:tab-4!', '+@utility tab-4 { tab-size: 4; }'],
    ['@utility: functional, bare and arbitrary', 'tab-2 tab-[7] tab-foo tab', '+@utility tab-* { tab-size: --value(integer, [integer]); }'],
    ['@utility: theme values', 'tab-github tab-3 tab-[9] tab-wide', '+@theme { --tab-size-github: 8; } @utility tab-* { tab-size: --value(--tab-size, integer, [integer]); }'],
    ['@utility: colors and modifiers', 'glow-red-500 glow-[#fff] glow-red-500/50 glow-brand', '+@theme { --color-brand: #123456; } @utility glow-* { --glow: --value(--color-*, [color]); box-shadow: 0 0 4px --alpha(var(--glow) / calc(--modifier(integer) * 1%)); }'],
    ['@utility: ratios', 'aspect-x-16/9 aspect-x-[4/3] aspect-x-2', '+@utility aspect-x-* { aspect-ratio: --value(ratio, [ratio]); }'],
    ['@utility: nested rules and literals', 'thing-a thing-b thing-c hover:thing-a', "+@utility thing-* { color: --value('a', 'b'); &:hover { opacity: 0.5; } @media (width >= 40rem) { color: blue; } }"],
    ['@utility: spacing', 'gutter-4 gutter-2.5 gutter-px gutter-[3px]', '+@utility gutter-* { margin: --spacing(--value(number)); padding: --value([length]); }'],
    ['@apply in a rule', '', '+.btn { @apply px-4 py-2 bg-red-500 hover:bg-red-600 md:font-bold; } .card { @apply shadow-lg rounded-lg; }'],
    ['@apply in a utility', 'btn md:btn', '+@utility btn { @apply px-4 font-bold; color: red; }'],
    ['@apply with important', '', '+.a { @apply p-4!; } .b { @apply !m-2 hover:underline!; }'],
    ['@custom-variant: selectors', 'hocus:flex hocus:bg-red-500 md:hocus:p-4', '+@custom-variant hocus (&:hover, &:focus);'],
    ['@custom-variant: at-rule', 'pointer-coarse:flex', '+@custom-variant pointer-coarse (@media (pointer: coarse));'],
    ['@custom-variant: body', 'theme-midnight:bg-red-500 hover:theme-midnight:flex', '+@custom-variant theme-midnight { &:where([data-theme="midnight"] *) { @slot; } }'],
    ['@custom-variant: replacing dark', 'dark:flex dark:hover:bg-red-500', '+@custom-variant dark (&:where(.dark, .dark *));'],
    ['@custom-variant: using another', 'both:flex', '+@custom-variant hocus (&:hover, &:focus); @custom-variant both { @variant hocus { @variant md { @slot; } } }'],
    ['@variant in a rule', '', '+.x { color: red; @variant hover { color: blue; } @variant md { @variant dark { color: green; } } }'],
    ['@theme: new values', 'bg-brand text-brand/50 3xl:flex font-display p-4', '+@theme { --color-brand: #123456; --breakpoint-3xl: 120rem; --font-display: "Satoshi", sans-serif; --spacing: 0.5rem; }'],
    ['@theme inline and static', 'bg-x text-y', '+@theme inline { --color-x: var(--color-red-500); } @theme static { --color-y: blue; --color-z: green; }'],
    ['@theme: clearing a namespace', 'bg-only bg-red-500 text-only', '+@theme { --color-*: initial; --color-only: #000; }'],
    ['@theme: keyframes', 'animate-wiggle animate-spin', '+@theme { --animate-wiggle: wiggle 1s ease-in-out infinite; @keyframes wiggle { 0%, 100% { transform: rotate(-3deg); } 50% { transform: rotate(3deg); } } }'],
    ['@source inline', '', '+@source inline("underline {hover:,focus:,}flex p-{1..3} {sm,md}:m-{0..8..4}");'],
    ['@source not inline', 'flex p-4 underline', '+@source not inline("flex underline");'],
    ['the whole of tailwindcss', 'flex p-4', '@import "tailwindcss";'],
    ['tailwindcss, important', 'flex p-4 hover:underline', '@import "tailwindcss" important;'],
    ['tailwindcss, theme static', 'flex', '@import "tailwindcss/theme.css" layer(theme) theme(static); @import "tailwindcss/utilities.css" layer(utilities);'],
    ['@reference', 'flex', '@reference "tailwindcss"; .a { @apply p-4 text-red-500; }'],
    ['CSS functions in a stylesheet', 'flex', '+.a { color: --theme(--color-red-500); padding: --spacing(4); margin: theme(--spacing); background: --alpha(var(--color-blue-500) / 50%); } @media (width >= --theme(--breakpoint-md)) { .b { color: red; } }'],
    ['no Tailwind at all', 'flex', '.a { color: red; } .b { .c & { color: blue; } }'],
    ['prefix: utilities, variants and the theme', 'tw:flex tw:hover:bg-red-500 tw:md:p-4 tw:group-hover:underline tw:peer-focus/x:flex tw:shadow-lg tw:animate-spin flex tw:bg-brand', '@import "tailwindcss/theme.css" layer(theme) prefix(tw); @import "tailwindcss/utilities.css" layer(utilities); @theme { --color-brand: #123456; }'],
    ['prefix: @apply and CSS functions', 'tw:p-2', '@import "tailwindcss/theme.css" layer(theme) prefix(tw); @import "tailwindcss/utilities.css" layer(utilities); .a { @apply tw:p-4 tw:hover:text-red-500; color: --theme(--color-blue-500); }'],
    ['prefix: @theme prefix() and static', 'tw:text-red-500', '@theme static prefix(tw) { --color-red-500: red; --color-blue-500: blue; } @tailwind utilities;'],
    ['opacities as JavaScript multiplies them', 'bg-red-500/[0.07] bg-red-500/[.33] text-blue-500/[0.29] bg-white/[0.57] shadow-lg/[0.07]'],
    ['layers and user CSS', 'flex', '+@layer components { .card { padding: 1rem; } } @layer base { h1 { font-size: 2rem; } }'],
    ['legacy theme(): declarations', 'flex', '+.a { color: theme(colors.red.500); width: theme(spacing.4); font-family: theme(fontFamily.sans); background: theme(colors.blue.500 / 50%); margin: theme("spacing.2") theme(\'spacing.3\'); padding: theme(spacing[2.5]); box-shadow: theme(boxShadow.lg); border-radius: theme(borderRadius.DEFAULT); line-height: theme(fontSize.xs.1.lineHeight); min-width: theme(width.1/2); height: theme(foo.bar, 10px); max-width: calc(theme(maxWidth.md) - theme(spacing.8)); font-size: theme(fontSize.sm); transition-duration: theme(transitionDuration); z-index: theme(zIndex.10); --y: theme(--color-red-500); }'],
    ['legacy theme(): @media and @container', 'flex', '+@media (width >= theme(screens.md)) { .b { color: red; } } @media (min-width: theme("screens.lg")) and (max-width: theme(screens.xl)) { .c { color: blue; } } @container (width > theme(maxWidth.md)) { .d { color: green; } } @supports (width: theme(spacing.4)) { .e { color: red; } }'],
    ['legacy theme(): a custom @theme', 'bg-[theme(colors.brand)] w-[theme(spacing.huge)] 3xl:flex bg-[theme(colors.brand.light)] text-[theme(fontSize.tiny)]', '+@theme { --color-brand: #123456; --color-brand-light: #abcdef; --spacing-huge: 10rem; --breakpoint-3xl: 120rem; --font-display: Satoshi, sans-serif; --shadow-glow: 0 0 4px red; --text-tiny: 0.5rem; --text-tiny--line-height: 0.75rem; --radius-blob: 30% 70%; --color-x: theme(colors.red.500); } .a { color: theme(colors.brand); background: theme(colors.brand.light); outline-color: theme(colors.brand / 50%); width: theme(spacing.huge); font-family: theme(fontFamily.display); box-shadow: theme(boxShadow.glow); font-size: theme(fontSize.tiny); line-height: theme(fontSize.tiny.1.lineHeight); border-radius: theme(borderRadius.blob); } @media (width >= theme(screens.3xl)) { .b { color: red; } }'],
    ['legacy theme(): a theme that replaces the defaults', 'bg-[theme(colors.red.500)] w-[theme(spacing.4)] font-[theme(fontFamily.sans)] shadow-[theme(boxShadow.lg)]', '+@theme { --color-red-500: #f00; --spacing-4: 2rem; --font-sans: Inter, sans-serif; --shadow-lg: 0 0 1px blue; --breakpoint-md: 50rem; } .a { color: theme(colors.red.500); width: theme(spacing.4); font-family: theme(fontFamily.sans); box-shadow: theme(boxShadow.lg); } @media (width >= theme(screens.md)) { .b { color: red; } }'],
    ['legacy theme(): @theme inline and reference', 'bg-[theme(colors.brand)] bg-[theme(colors.ref)]', '+@theme inline { --color-brand: #123456; } @theme reference { --color-ref: #654321; } .a { color: theme(colors.brand); background: theme(colors.ref); }'],
    ['legacy theme(): a prefix', 'tw:bg-[theme(colors.red.500)] tw:w-[theme(spacing.4)]', '@import "tailwindcss/theme.css" layer(theme) prefix(tw); @import "tailwindcss/utilities.css" layer(utilities); .a { color: theme(colors.red.500); font-family: theme(fontFamily.mono); } @media (width >= theme(screens.sm)) { .b { color: red; } }'],
    ['legacy theme(): only its own theme', 'bg-[theme(colors.only)] bg-[theme(colors.red.500)] w-[theme(spacing.4)]', '@theme { --color-*: initial; --color-only: #000; } @tailwind utilities; .a { color: theme(colors.only); background: theme(colors.red.500, blue); width: theme(spacing.4); font-family: theme(fontFamily.sans); }'],
  ]
  let b = ''
  for (const [name, list, given] of builds) {
    const css = given === undefined ? DEFAULT : given.startsWith('+') ? `${DEFAULT}\n${given.slice(1)}` : given
    let out
    try {
      const c = await lib.compile(css, { base: tw, loadStylesheet })
      out = c.build(list.split(' ').filter(Boolean))
    } catch (e) {
      console.error(`${name}: ${e.message}`)
      continue
    }
    b += `@@ ${name}\n@= ${JSON.stringify(css)}\n@< ${list}\n${out}`
    if (!out.endsWith('\n')) b += '\n'
  }
  fs.writeFileSync('fixtures/builds.txt', b)

  const { Features, transform } = require('lightningcss')
  const optimizeOnce = (code) => transform({
    filename: 'input.css', code: Buffer.from(code), minify: false, drafts: { customMedia: true },
    nonStandard: { deepSelectorCombinator: true }, include: Features.Nesting | Features.MediaQueries,
    exclude: Features.LogicalProperties | Features.DirSelector | Features.LightDark,
    targets: { safari: (16 << 16) | (4 << 8), ios_saf: (16 << 16) | (4 << 8), firefox: 128 << 16, chrome: 111 << 16 },
    errorRecovery: true,
  }).code.toString()
  const optimize = (code) => optimizeOnce(optimizeOnce(code)).replaceAll('@media not (', '@media not all and (')
  let w = ''
  for (let i = 0; i < classes.length; i++) if (css[i] !== null) w += `@@ ${classes[i]}\n${optimize(css[i])}`
  for (const entry of b.split(/^(?=@@ )/m)) {
    const lines = entry.split('\n')
    if (!lines[0].startsWith('@@ ')) continue
    let head = 0
    while (head < lines.length && /^@[@=<] /.test(lines[head])) head++
    const built = lines.slice(head).join('\n')
    w += `@@ build: ${lines[0].slice(3)}\n${optimize(built)}`
  }
  fs.writeFileSync('fixtures/browsers.txt.gz', zlib.gzipSync(w, { level: 9 }))
  console.log(classes.length, 'classes,', builds.length, 'builds')
})()
