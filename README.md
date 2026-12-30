<div align="center">

# picobooth

**A cute photobooth for your laptop or phone.**

[Open picobooth](https://jiims.github.io/picobooth/) · [Report a bug or an idea](../../issues/new)

![The picobooth start page: a snack shop shelf with a Photo booth bag and a Fog mirror bag](docs/start.jpg)

</div>

Pick a bag off the shelf, take your photos and save the strip. It runs in the browser, so there is nothing to install, and your photos never leave your device.

| | |
|---|---|
| ![Shooting with the countdown](docs/shoot.jpg)<br>**Photo strips** of 1, 2, 4, 6 or 8 photos, with a timer or the space bar. | ![Picking a banner](docs/banner.jpg)<br>**Banners and borders** for birthdays, boba runs, festivals and more, or your own picture. |
| ![Picking the best four in Classic](docs/classic.jpg)<br>**Classic.** Press the button yourself, take up to 8 and keep the best. | ![A black and white strip in the slot](docs/vintage.jpg)<br>**Vintage.** Flashes with no peeking, then the strip develops. |
| ![Drawing on fogged glass](docs/fog.jpg)<br>**Fog mirror.** Draw on foggy or snowy glass with your finger in the air. | ![Setting up](docs/setup.jpg)<br>**Setting up.** Pick a theme, the number of photos, the timer and a face effect. |

The people in these pictures are drawings.

## What it does

- Three themes: Cute, Classic and Vintage. Each one shoots in its own way and has its own borders and filters
- Face effects that follow you live: cat, bunny and bear ears, hearts, a know-it-all with glasses and buck teeth, print club big eyes and a big mouth. With 6 7, hold up both hands with your palms up and the numbers pop up over them. You can change them after the photos too
- Strips have no logo or branding on them
- A stop-motion clip of the whole session, saved as a video
- Shows what the strip will crop before the photo is taken
- Strips are saved as PNG at four times the size on screen

### The fog mirror

| Do this | And the glass |
|---|---|
| Point one finger | is drawn on |
| Open your hand | is wiped clear |
| Make a fist | is smudged |
| Blow at the camera | fogs up again |

Switch from **Fog** to **Snow** at the top to draw in snow instead. The hand signs are the same, and blowing brings a gust of new snow.

A small white cross on the glass shows where your hand is aiming. The mouse works too, and so do your fingers on a touch screen, with the buttons at the bottom. **Full screen** shows only the fog. Escape brings you back, or the Close button on a phone, which hides while you draw.

On an iPhone, Safari keeps its address bar on screen. To lose that too, use Share, then **Add to Home Screen**, and open picobooth from there.

## Private by design

The camera picture is used on your device only. The hand and face models come with the app, and the page's own rules stop it from sending anything to another site. The camera turns off when your photos are done.

## Run it yourself

You need [Node.js](https://nodejs.org) 22 or newer.

```
git clone https://github.com/jiims/picobooth
cd picobooth
npm install
npm run dev
```

`npm run build` puts the finished site in `dist`. It can be hosted anywhere that has https, which browsers need before they share the camera.

It works on a laptop or PC with a webcam and on a phone, in an up to date Chrome, Edge, Firefox or Safari.

## Tests

`npm test` checks the strip layouts, filters and gestures. `npm run test:app` opens the built app in Chrome with a pretend webcam and goes through every theme and strip size, on laptop and phone screens. `ONLY=phone` runs just the phone part. `PAIR=1 ONLY=sixseven` checks the 6 7 effect, with a pretend webcam video of two hands with their palms up.

## Making a new version

Raise `version` in `package.json`, write what changed at the top of `CHANGELOG.md`, and push to `main`. The site and the release publish themselves.

## Licence

MIT. See `LICENSE`. The fonts and the models that read hands, faces and backgrounds have their own licences, listed in `NOTICE`.
