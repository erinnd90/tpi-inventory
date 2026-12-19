# Video shrinker (vcompress.js)

`vcompress.js` in the repository root is built from `vcompress.src.js` here. It wraps
[Mediabunny](https://mediabunny.dev) (MPL-2.0) and the browser's WebCodecs to shrink chat videos to
at most 1080p at about 3.5 Mbps before upload. The page loads it only when a video is attached.

To rebuild:

```
npm i mediabunny@1.66.8 esbuild
npx esbuild vcompress.src.js --bundle --minify --format=iife --target=es2020 --legal-comments=none --outfile=../../vcompress.js
```

Then put the one-line comment back at the top of `vcompress.js` and bump `vcompress.js?v=` in `index.html`.
