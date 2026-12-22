# Shreyas Ishaque · personal site

A zine-style portfolio: plain HTML, CSS and JavaScript. No build step, so Vercel serves it as-is.

## Pages

| File | What it is |
|---|---|
| `index.html` | Home: the zine |
| `curve.html` | My journey as an (illustrative) equity curve, with a figure that jumps between points |
| `desk.html` | Prediction-market game: bet on chapters of my life |
| `built.html` | Flip polaroids from the Bangalore Thrifts years |

Every chapter of the journey lives in one file, `assets/chapters.js`. Add, remove or reorder entries there and the curve updates.

## Adding photos

1. Put images in `images/` (e.g. `images/me.jpg`).
2. Replace a placeholder like `<div class="photo" ...>Your photo</div>` with
   `<div class="photo" ...><img src="images/me.jpg" alt="Shreyas at his desk"></div>`.

## Run locally

```
python3 -m http.server 8000
```
Then open http://localhost:8000.
