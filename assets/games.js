// Everything on show in games.html. Add an entry and the hall grows to fit it.
// They hang in this order: favourites first.
// Each one takes the emptier wall. `wall: 'right'` keeps the apps side by side.
// `model` picks the brick sculpture (see MODELS in museum.js); leave it out for a plain stack.
// `shots` are the extra pictures in the closer look: [name, caption]. Slow Miles + 'errand' is
// images/games/slow-miles-errand.webp. Four or five fit best.
// Leave out `code` for a private repo, and `play` if there is nothing to open in a browser yet.
const GITHUB = 'https://github.com/TinyTrex02';
const play = repo => `https://tinytrex02.github.io/${repo}/`;
const code = repo => `${GITHUB}/${repo}`;

const GAMES = [
  { title: 'Headway', model: 'car', accent: '#FF5A2A', img: 'images/games/headway.webp',
    alt: 'View from the driver’s seat on a highway at sunset',
    shots: [['title', 'Tilt, lean, honk with your mouth.'], ['traffic', 'Billboards, traffic and a lot of opinions.'], ['warning', 'You may encounter strange obstacles.']],
    line: 'Drive down a highway by tilting your head. Open your mouth to honk.',
    how: 'Webcam or keyboard', note: 'Swearing', play: play('headway'), code: code('headway') },
  { title: 'Music Light Show', model: 'neon', accent: '#C13BE8', img: 'images/games/music-light-show.webp',
    alt: 'The control panel, with a live picture of the show, switches and a grid of scenes',
    shots: [['neon-city', 'Neon city, with giant figures made of light.'], ['dream-city', 'Dream city, made of glowing dots.'], ['event-horizon', 'Event horizon, with lyrics as they’re sung.'], ['endless-house', 'Endless house. A drop twists the whole thing.'], ['ink-and-fog', 'Ink and fog, changing shape with the song.']],
    line: 'Turns whatever is playing on your Mac into neon light, moving art and synced lyrics.',
    how: 'Mac menu bar app', kind: 'App', wall: 'right' },
  { title: 'SideNotes', model: 'note', accent: '#F2C230', img: 'images/games/sidenotes.webp',
    alt: 'A small notes panel floating beside a document on a Mac',
    shots: [['themes', 'Grey or matte black.'], ['voice', 'Talk instead of typing.']],
    line: 'A notes panel that lives at the side of your Mac’s screen and shrinks to a dot.',
    how: 'Mac app', kind: 'App', wall: 'right', code: code('SideNotes') },
  { title: 'Transcriber', model: 'mic', accent: '#1F7A3D', img: 'images/games/transcriber.webp',
    alt: 'Three views of a side panel turning a channel’s latest videos into text',
    shots: [['resume', 'Stop whenever you like and pick it up later.'], ['timestamps', 'See when each line was said.']],
    line: 'Paste a video link, or a whole channel, and get the text. It all runs on your own Mac.',
    how: 'Chrome side panel on a Mac', kind: 'App', wall: 'right' },
  { title: 'Slow Miles', model: 'bike', accent: '#F08FB0', img: 'images/games/slow-miles.webp',
    alt: 'Riding a motorbike past pink cherry trees',
    shots: [['fast-ride', 'Fast ride: night, rain and points for close passes.'], ['whitehorn-pass', 'Whitehorn Pass, where it always snows.'], ['lantern-coast', 'Lantern Coast. It’s always sunset here.'], ['errand', 'Pull over for Sumi and carry some tea.']],
    line: 'A calm motorbike ride through seven climates while someone reads you a story.',
    how: 'Keyboard', play: play('slow-miles'), code: code('slow-miles') },
  { title: 'Brick Rally', model: 'paddle', accent: '#2B50E0', img: 'images/games/brick-rally.webp',
    alt: 'A toy-brick player smashing a table tennis ball in a full stadium',
    shots: [['timing', 'Swing when the two rings meet.'], ['win', 'Beaten opponents fall apart.'], ['friend', 'Play a friend, who moves how they really move.'], ['training', 'Teach it your own shots and serves.']],
    line: 'Table tennis with your real arm. Swing at the webcam and play the computer or a friend.',
    how: 'Webcam or mouse', play: play('brick-rally'), code: code('brick-rally') },
  { title: 'Red Snow Ronin', model: 'torii', accent: '#D8322A', img: 'images/games/red-snow-ronin.webp',
    alt: 'A samurai running towards a festival dragon in the snow',
    shots: [['dragon-ride', 'Grab a pearl and fly over the city.'], ['duel', 'Type the numbers before he lunges.'], ['red-moon', 'Red Moon: smash through everything.'], ['title', 'Spend your coins on new robes.']],
    line: 'A samurai endless runner. Outrun bandits, throw shuriken combos and ride a dragon.',
    how: 'Keyboard or phone', play: play('red-snow-ronin'), code: code('red-snow-ronin') },
  { title: 'The Claim', model: 'hammer', accent: '#7A2A22', img: 'images/games/the-claim.webp',
    alt: 'A man in a burlap mask holding a hammer across a table',
    shots: [['widow', 'The Widow, your other opponent.'], ['cord', 'Trace the cord and pull the plug.'], ['chainsaw', 'Win, and it’s your turn.']],
    line: 'First-person horror. Your hand is strapped down, and there is a tool for each finger.',
    how: 'Mouse or keyboard', note: '18+', play: play('the-claim'), code: code('the-claim') },
  { title: 'Pipsqueak', model: 'cat', accent: '#FF7FA3', img: 'images/games/pipsqueak.webp',
    alt: 'An orange cartoon cat waving on a small desktop',
    shots: [['styles', 'Five styles, from bobblehead to jelly.'], ['tricks', 'Pick the tricks it’s allowed to do.'], ['details', 'Hair, hats, glasses and headphones.'], ['visits', 'Choose how often it drops by.']],
    line: 'Turns a photo of a person or pet into a tiny animated visitor for your desktop.',
    how: 'Computer or phone', kind: 'Toy', play: play('pipsqueak'), code: code('pipsqueak') },
  { title: 'Pointer Season', model: 'hand', accent: '#5DB04A', img: 'images/games/pointer-season.webp',
    alt: 'A cartoon hand pointing at signs in a green meadow',
    shots: [['targets', 'Hit targets to build your multiplier.'], ['round', 'Twenty seconds, one score to beat.'], ['meadow', 'Gold stars buy upgrades. Clocks buy time.']],
    line: 'A meadow shooting game where your finger is the gun. Flick it up to fire.',
    how: 'Webcam or mouse', note: 'Runs from the code', code: code('pointer-season') },
  { title: 'Origami vs. the Rain', model: 'crane', accent: '#4C86F0', img: 'images/games/origami-vs-the-rain.webp',
    alt: 'A paper crane facing a rain ghost on a windowsill',
    shots: [['title', 'The ghost, the jar and a wet windowsill.'], ['flood', 'It floods one side, so slip round the other.'], ['dodge', 'Soaked paper gets slower and heavier.']],
    line: 'You are a paper crane. A rain ghost would like you to be pulp.',
    how: 'Keyboard or drag', play: play('origami-vs-the-rain'), code: code('origami-vs-the-rain') },
];
