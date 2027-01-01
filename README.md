# Cloud island

A little pastel 3D world above the clouds, for two people. Walk around together, dance, hug, ride the moon, catch falling stars, plant flowers, look at your photos, open a letter and count down to a special moment.

![Two characters in onesies on a pastel island](docs/together.jpg)

It runs in the browser. There is nothing to build and no account to make.

## Try it

Download this repository and open `index.html`. You need an internet connection, because the page loads three.js and its fonts from the web.

Press **Edit** to change the names, looks, date, words, photos, quiz and letter. In this mode, your changes and photos are saved only in your own browser.

It counts down to New Year at first. For a birthday or an anniversary, change the date and the words in **Edit > Date and words**.

| First screen | On a phone |
|---|---|
| <img src="docs/start.jpg" width="560" alt="First screen with two names in the sky"> | <img src="docs/phone.jpg" width="200" alt="The island on a phone"> |

## Be on it together, from two phones

A small server lets both of you see the same photos and each other's moves. It needs Python 3.9 or newer and nothing else. On Windows, type `python` instead of `python3`.

1. Make your island. This prints its secret path, such as `/3f9c.../`:

   ```
   python3 together/server.py add Aarav Meera
   ```

2. Start the server:

   ```
   python3 together/server.py
   ```

3. Open `http://127.0.0.1:8770` followed by the secret path, with the last `/`.

4. To reach it from your phones, install [cloudflared](https://github.com/cloudflare/cloudflared/releases) and run this in a second terminal:

   ```
   cloudflared tunnel --url http://127.0.0.1:8770
   ```

   It prints a web address. Add your secret path to the end of it and open that on both phones.

The link works while your computer is awake and both programs are running. Each time you start the tunnel you get a new link. Press Ctrl+C in both terminals to stop.

`python3 together/server.py list` shows your islands. Set `PORT` to use a different port.

## Your photos and words

- Anyone who has the full link can see **and edit** that island, so share it only with each other.
- Names, letters and photos are stored on your computer in `together/data/`, without encryption. Git ignores that folder. Delete it to remove everything.
- While the tunnel runs, traffic passes through Cloudflare.

## The files

| File | What it does |
|---|---|
| `index.html` | The page, colours and panels |
| `world.js` | The 3D world: houses, moon, whale, pets, outfits |
| `app.js` | Walking, activities and the Edit panel. The default names and words are at the top |
| `music.js` | The lullaby and sounds, made in the browser |
| `together/server.py` | The server for two phones |
| `together/link.js` | Connects the page to that server |

It uses three.js 0.147 on purpose: later versions drop the plain script files this page loads, so changing the version will break it.

## Licence

[MIT](LICENSE). Use it, change it and share it. three.js is also under the MIT licence.

