# blood-tailwind

Type-safe [Tailwind CSS](https://tailwindcss.com) 4 for [Blood](https://github.com/anomalyco/blood):
Tailwind's compiler ported to Blood, so classes are checked and their CSS is generated when the
program compiles. No Node and no Tailwind CLI. The CSS is a string that a Blood server can serve.

Every utility and variant of Tailwind 4.3.5 is ported, and gives Tailwind's CSS byte for byte.
Package and namespace `tailwind`.

## Adding it

```blood
deps: [
    Dep { name: "tailwind", source: .Git { url: "https://github.com/jamesward/blood-tailwind", branch: "main" } }
]
```

Then run `blood pkg lock`. For [HTML templates](#classes-in-html-templates), add
[blood-html](https://github.com/jamesward/blood-html) too (package `whatwg`), which this package
builds on:

```blood
    Dep { name: "whatwg", source: .Git { url: "https://github.com/jamesward/blood-html", branch: "main" } }
```

## Classes on a type

```blood
@derive(tailwind.Classes)
@tailwind.Classes(class: "bg-slate-950 hover:bg-slate-900 md:p-8 p-4 flex")
pub struct Card {}

let classes = Card.class()  // "bg-slate-950 hover:bg-slate-900 md:p-8 p-4 flex"
let css = Card.css()        // Tailwind's CSS for just those classes
```

A class Tailwind doesn't have doesn't compile, and the error names the nearest ones:

```text
[expand] rejected derive_attr: `bg-red-955` isn't a Tailwind class: `bg` takes no value `red-955` (did you mean bg-red-950, bg-red-50, bg-red-900?)
```

`css()` also holds the classes of the types of the type's fields that derive the same trait, so a
page's type has the CSS of the components it holds:

```blood
@derive(tailwind.Classes)
@tailwind.Classes(class: "flex gap-4")
pub struct Page { card: Card }

let css = Page.css()        // `flex`, `gap-4`, and Card's classes
```

## Variants of a component

On an enum, each variant can have classes of its own, checked like the type's. `v.classes()` is
the type's classes then its variant's, and `css()` has every variant's:

```blood
@derive(Copy, tailwind.Classes)
@tailwind.Classes(class: "rounded-lg px-4 py-2")
pub enum Button {
    @tailwind.Classes(class: "bg-blue-500 hover:bg-blue-600 text-white")
    Primary,
    @tailwind.Classes(class: "bg-gray-200")
    Secondary,
}

let classes = Button.Primary.classes()  // "rounded-lg px-4 py-2 bg-blue-500 hover:bg-blue-600 text-white"
```

## Classes in HTML templates

A [blood-html](https://github.com/jamesward/blood-html) template whose classes are Tailwind's
derives `tailwind.StyledTemplate` instead of `whatwg.Template` (`StyledInline`, `StyledItem` and
`StyledDocument` for `whatwg.Inline`, `Item` and `Document`), with the same attribute:

```blood
@derive(tailwind.StyledItem)
@tailwind.StyledItem(src: """
    <li class="flex gap-2 hover:bg-slate-100">{{name}} {{badge}}</li>
    """)
pub struct Row { name: str, badge: Badge }

@derive(tailwind.StyledDocument)
@tailwind.StyledDocument(src: """
    <!doctype html>
    <html lang="en"><head><title>{{title}}</title></head>
    <body class="bg-slate-950 md:p-8 p-4"><ul>{{#each rows as r}}{{r}}{{/each}}</ul></body></html>
    """)
pub struct Page { title: str, rows: Vec<Row> }

let html = whatwg.render_page(page)  // a whatwg.Document, checked as one
let css = Page.css()                 // the CSS of Page's classes, Row's and Badge's
```

The template is checked as `whatwg` checks it, then each class its `class` attributes write out
is checked as `tailwind.Classes` checks one, and the error names the nearest:

```text
[expand] rejected derive_attr: `bg-red-955` isn't a Tailwind class: `bg` takes no value `red-955` (did you mean bg-red-950, bg-red-50, bg-red-900?)
```

A word a `{{...}}` is part of (`bg-{{tone}}-500`) isn't known until the page is rendered, so it
isn't checked and has no CSS; the words beside one are (`class="px-2 {{tone}}"` has `px-2`).
A class only a hole gives out has no CSS in `css()`: give its CSS with another stylesheet
(a `tailwind.Classes` type's `css()`, say).

The type is a `tailwind.Classes`: `class()` (and `classes(v)`) is the template's own classes, and
`css()` the stylesheet for them and for those of every template it holds, at any depth, whether
they're styled or plain `whatwg` ones. `css()` and `css_hash()` are made when the program
compiles (as constants `Page_TAILWIND_CSS` and `Page_TAILWIND_CSS_HASH`), and
`minify: true` minifies `css()` as for `tailwind.Classes`. `inline_styles` is `whatwg`'s.

## Serving it

`css()` is a string made when the program compiles, so a server serves it as it is. `css_hash()`
is 16 hex digits of its BLAKE3, made then too: put it in the stylesheet's path
(`/app-${Page.css_hash()}.css`) and serve it with `Cache-Control: public, max-age=31536000,
immutable`, since a new CSS is a new path. `@tailwind.Classes(class: "…", minify: true)` makes
`css()` small: no whitespace or comments but license ones (`tailwind.to_css_min`). Values are kept
as they're written: gzip takes most of what rewriting them would.

## Your own stylesheet

`tailwind.Classes` uses Tailwind's default theme. For your own (`@theme`, `@utility`,
`@custom-variant`, the whole of `@import "tailwindcss"`), read it once in a `const` and make a
trait of your own whose deriver builds on it:

```blood
pub const app.TAILWIND: tailwind.Compiler = tailwind.compiler("""
    @import "tailwindcss";
    @theme { --color-brand: #123456; }
    @custom-variant hocus (&:hover, &:focus);
    """)

@deriver(app.derive_classes, attrs: tailwind.ClassesAttrs)
pub trait app.Classes {
    fn class() -> str
    fn css() -> str
}

@budget(max_steps: 4000000000)
pub fn app.derive_classes(s: std.meta.Schema) -> std.meta.DerivePlan fails { std.meta.Refused } {
    tailwind.derive_classes_with(s, app.TAILWIND)?
}

@derive(app.Classes)
@app.Classes(class: "bg-brand hocus:bg-brand/80 p-4")
pub struct app.Button {}
```

A stylesheet that doesn't read (an `@apply` of a class it doesn't have, say) fails each derive
with Tailwind's error.

For templates on your stylesheet, make a trait for each kind of template you use, whose
`@deriver` is like `tailwind.StyledTemplate`'s with your `const` in `uses` where
`tailwind.DEFAULT` is, and a deriver for them all:

```blood
@deriver(app.derive_template, attrs: tailwind.TemplateAttrs, uses: [app.TAILWIND, whatwg.Template, whatwg.Lens, whatwg.Extract, tailwind.Classes], outputs: ["impl whatwg.Template for {T}", "impl whatwg.Lens for {T}", "impl whatwg.Extract for {T}", "impl tailwind.Classes for {T}", "const {T}_TAILWIND_CSS", "const {T}_TAILWIND_CSS_HASH"])
pub trait app.Styled {}

@budget(max_steps: 4000000000)
pub fn app.derive_template(s: std.meta.Schema) -> std.meta.DerivePlan fails { std.meta.Refused } {
    tailwind.derive_template_with(s, app.TAILWIND)?
}

@derive(app.Styled)
@app.Styled(src: """
    <button class="bg-brand hocus:bg-brand/80 p-4">{{label}}</button>
    """)
pub struct app.Button { label: str }
```

The kind is the `whatwg` trait the `uses` name: `whatwg.Item` (with `"impl whatwg.Item for {T}"`)
for list items, `whatwg.Document` for a page, and `whatwg.Inline` with `whatwg.Template` (and both
impls) for phrasing content. The deriver checks the classes on `app.TAILWIND`; the CSS, made when
the program compiles, is built from the `const` that `uses` names. Don't name the trait after a
trait it implements (`app.Template`): its impls are named by their traits' names, so
`Template_for_Button` would be written twice.

## For browsers

`css()` is the CSS as Tailwind's CLI (and its Vite and PostCSS plugins) writes it, for the browsers
Tailwind 4 supports (Safari 16.4, Chrome 111, Firefox 128): Tailwind's compiler makes it, and
Lightning CSS then flattens nested rules, writes range queries (`width >= 48rem`) as `min-width`
and `max-width`, adds the `-webkit-` prefixes those browsers need (`mask-*`,
`background-clip: text`, …), and gives the selectors some browsers don't know rules of their own.
The port does those, checked against Lightning CSS's own output (`browsers_tests.blood`).
Lightning CSS also rewrites values (colors as hex, `0.25rem` as `.25rem`) and merges rules, which
don't change what a browser does; the port doesn't.

## At run time

`tailwind.Compiler.new(css)` reads a stylesheet, and `.build_for_browsers(classes)` gives its CSS
by the same code: `tailwind.DEFAULT.build_for_browsers(["p-4", "hover:flex"])`.
`.build_with(classes, tailwind.Output { minify: true })` minifies it. `.build(classes)`
is the compiler's CSS alone, before Lightning CSS, byte for byte what Tailwind's compiler writes.

## What's supported

All of Tailwind 4.3.5's utilities and variants; in a stylesheet, `@import` of Tailwind's own
stylesheets (with `layer(…)`, `theme(…)`, `important`, `reference`), `@reference`, `@theme` (with
its options and `@keyframes`), `@utility`, `@custom-variant`, `@variant`, `@apply`,
`@source inline(…)` and `@source not inline(…)`, and the CSS functions `--theme()`, `--spacing()`,
`--alpha()` and `theme()` (with Tailwind 3's paths too: `theme(colors.red.500)`, `theme(spacing.4)`, on Tailwind 3's default theme and yours), and a theme `prefix(…)` (`@import "tailwindcss" prefix(tw)`, whose
classes are `tw:flex`). Not supported: importing other files (a compiled program reads no files),
and `@plugin` and `@config` (JavaScript).

## Testing

```sh
blood test
```

`golden_tests.blood` checks the port against Tailwind's own output, byte for byte: about 37,000
classes alone (every class Tailwind lists, probes of each utility's values, each variant) and
whole stylesheets. `browsers_tests.blood` checks `build_for_browsers` against the same CSS through
Lightning CSS. `tools/golden.cjs` writes them to `fixtures/` with Node, Tailwind's package and
Lightning CSS.

## License

[Apache 2.0](LICENSE). The port, and the stylesheets it embeds, are from Tailwind CSS:
[MIT](LICENSE-tailwindcss), Copyright (c) Tailwind Labs, Inc.
