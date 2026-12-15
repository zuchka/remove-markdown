# Changelog

All notable changes to this project will be documented in this file.

## [0.8.4](.github/release-notes/0.8.4.md)

### Security

- Fix quadratic and cubic regular-expression backtracking (ReDoS) across the ATX header, list-leader, emphasis, code-fence, footnote, reference-definition, image, inline-link, HTML, abbreviation, link-separator, and autolink-protection passes while preserving existing output. Reported by [@Uditdp0406](https://github.com/Uditdp0406).

## [0.8.3](.github/release-notes/0.8.3.md)

### Fixed

- Honor `useImgAltText` when `separateLinksAndTexts` is enabled. With a `: ` separator, `![Lake](lake.jpg)` previously became `!Lake: lake.jpg`. It now produces `Lake` with alt text enabled or an empty string with it disabled. [PR #148](https://github.com/zuchka/remove-markdown/pull/148)

## [0.8.2](.github/release-notes/0.8.2.md)

### Fixed

- Preserve angle-bracketed HTTP and HTTPS URLs in prose. `Visit <https://example.com>.` now becomes `Visit https://example.com.`. [PR #146](https://github.com/zuchka/remove-markdown/pull/146)

## [0.8.1](.github/release-notes/0.8.1.md)

### Fixed

- Preserve spaced comparisons such as `5 < 10 and 10 > 5` when stripping HTML, including when `htmlTagsToSkip` is set. [PR #144](https://github.com/zuchka/remove-markdown/pull/144)

## [0.7.1] - 2026-09-28

### Fixed

- Fixed `htmlTagsToSkip` so selected HTML tags with attributes are preserved and unrelated tag names such as `codes` are stripped when only `code` is selected ([#127](https://github.com/zuchka/remove-markdown/issues/127), [#128](https://github.com/zuchka/remove-markdown/pull/128) by [@endlacer](https://github.com/endlacer)).

### Improved

- Added function and option documentation to the CommonJS and ESM TypeScript declarations for editor hover help ([#129](https://github.com/zuchka/remove-markdown/pull/129) by [@endlacer](https://github.com/endlacer)).
- Clarified that a non-empty `separateLinksAndTexts` separator takes precedence over `replaceLinksWithURL` for inline links.

### Maintenance

- Updated the development dependency `js-yaml` from 4.3.1 to 4.3.2 ([#125](https://github.com/zuchka/remove-markdown/pull/125)).

## [0.7.0] - 2026-08-31

### Added

- Added a native ES module entry point while preserving the existing CommonJS API.
- Added Deno 2.x support through the npm package.
- Added module-specific TypeScript declarations and package-level compatibility tests.

### Changed

- Added conditional package exports for CommonJS, ES modules, and their matching type declarations.

### Fixed

- Made the ES module entry self-contained so it works when loaded directly by browsers and URL-based module loaders without CommonJS interop.

ESM and Deno support was originally proposed in [#116](https://github.com/zuchka/remove-markdown/pull/116) by [@tukkek](https://github.com/tukkek).

## [0.6.3] - 2026-01-14

### Added

- New `separateLinksAndTexts` option to replace inline links with text and URL separated by a custom string ([#101](https://github.com/zuchka/remove-markdown/pull/101) by [@tafel](https://github.com/tafel))
  - Example: `removeMd('[link](http://example.com)', { separateLinksAndTexts: ': ' })` returns `'link: http://example.com'`

## [0.6.2] - 2025-05-02

### Fixed

- Improved handling of links with square brackets inside them ([#93](https://github.com/zuchka/remove-markdown/pull/93))

## [0.6.1] - 2025-05-02

### Improved

- Better support for multiline code blocks ([#96](https://github.com/zuchka/remove-markdown/pull/96) by [@johnjiang](https://github.com/johnjiang))

## [0.6.0] - 2024-12-16

### Added

- `htmlTagsToSkip` option to preserve specific HTML tags while stripping others ([#88](https://github.com/zuchka/remove-markdown/pull/88))

### Fixed

- Horizontal rules regex pattern ([#91](https://github.com/zuchka/remove-markdown/pull/91))
