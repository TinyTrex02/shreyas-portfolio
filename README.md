# Shreyas Ishaque: personal site

My portfolio, made to look like a zine. Bet play money on moments from my life, flip through polaroids, and walk around a small brick museum of my side quests, the games and apps I've made.

**See it here: [shreyas-portfolio-olive.vercel.app](https://shreyas-portfolio-olive.vercel.app)** (computer or phone)

![The home page, with my name in cut-out letters beside a taped polaroid](docs/screenshot.jpg)

| | |
| --- | --- |
| ![A toy-brick visitor in a white museum hall with games framed on the walls](docs/games.jpg) | ![Polaroid collages of the gym, skydiving and other parts of my life](docs/life.jpg) |
| **Side quests:** walk the hall, and play what's on the walls. | **My life:** flip a polaroid to read the back. |

## Museum controls

| Action | Keyboard and mouse | Phone |
| --- | --- | --- |
| Walk | W A S D or arrow keys, or click the floor | Tap the floor |
| Look around | Drag | Drag |
| Go to a picture | Click it | Tap it |
| Look closer or step back | E or Enter | Look closer button |
| See more pictures, up close | Left and right arrows, or click the picture | Swipe or tap the picture |
| Take the tour | Prev and Next | Prev and Next |
| See a plain page instead | List | List |

## How it works

- **No build step:** plain HTML, CSS and JavaScript, so Vercel serves the files as they are.
- **Museum:** drawn with WebGL2 and no libraries. It stops drawing when nothing moves, and pictures load as you get near them.
- **Endless hall:** the end mirror opens as you reach it. Walk through and you are back at the start.
- **Write to me:** the envelope opens a letter, and [Web3Forms](https://web3forms.com) emails it to me. If you copy this site, put your own key in `assets/write.js`.
- **Fallback:** a browser without WebGL2 gets the plain list.

## Add a game

1. Put a 768x480 WebP in `images/games/`.
2. Add an entry to `assets/games.js`. Extra pictures go in its `shots`. `wall` picks a side of the hall. The hall grows to fit, and the list updates too.

## Run locally

```sh
git clone https://github.com/TinyTrex02/shreyas-portfolio.git
cd shreyas-portfolio
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Code

| File | Purpose |
| --- | --- |
| `index.html` | Home page |
| `life.html` | My life in polaroids |
| `games.html` | Page for the museum and the list |
| `assets/games.js` | The games: text, links and pictures |
| `assets/museum.js` | The museum: hall, sculptures, walking and drawing |
| `assets/chapters.js` | Every chapter of the journey on the home page |
| `assets/write.js` | The "write to me" envelope on every page |
| `assets/style.css` | Shared styles |
