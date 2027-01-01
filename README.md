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

Then run `blood pkg lock`.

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

## At run time

`tailwind.Compiler.new(css)` reads a stylesheet and `.build(classes)` gives its CSS, by the same
code: `tailwind.DEFAULT.build(["p-4", "hover:flex"])`.

## What's supported

All of Tailwind 4.3.5's utilities and variants; in a stylesheet, `@import` of Tailwind's own
stylesheets (with `layer(…)`, `theme(…)`, `important`, `reference`), `@reference`, `@theme` (with
its options and `@keyframes`), `@utility`, `@custom-variant`, `@variant`, `@apply`,
`@source inline(…)` and `@source not inline(…)`, and the CSS functions `--theme()`, `--spacing()`,
`--alpha()` and `theme()`. Not supported: importing other files (a compiled program reads no
files), `@plugin` and `@config` (JavaScript), and a theme `prefix(…)`.

## Testing

```sh
blood test
```

`golden_tests.blood` checks the port against Tailwind's own output, byte for byte: about 37,000
classes alone (every class Tailwind lists, probes of each utility's values, each variant) and
whole stylesheets. `tools/golden.cjs` writes them to `fixtures/` with Node and Tailwind's package.

## License

[Apache 2.0](LICENSE). The port, and the stylesheets it embeds, are from Tailwind CSS:
[MIT](LICENSE-tailwindcss), Copyright (c) Tailwind Labs, Inc.
