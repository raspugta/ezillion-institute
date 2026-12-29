# Ezillion Academy website

    npm install
    npm run dev        # http://127.0.0.1:5173
    npm run build      # static site in dist/, host it anywhere

## Change the content

Everything you are likely to edit is in `src/content.js`: courses, lengths,
formats, colours, the four method steps, phone number, Instagram
handle and city. Add, remove
or reorder courses there and the page adjusts.

The application form opens WhatsApp to the phone number, message filled in.

**Still placeholder:** the length, format, level, topics and description of
every course.

The privacy policy is its own page, `privacy/index.html`. If the text changes,
change its date too.

## Deploy

Every push to `main` builds the site and publishes it to GitHub Pages
(`.github/workflows/deploy.yml`). The site lives at https://ezillion.in (DNS at Hostinger, domain set in the
repository's Pages settings). If the address changes, update the `og:`
links in `index.html`.

## How it works

One number, `stage`, runs the page. `src/main.js` turns scroll into
`stage`; the powder, 3D objects, colour floods and nav all read from it.

- `src/stages.js`: the order of shapes, and the colour of each stage
- `src/webgl/Letters.js`: the falling letters (physics)
- `src/webgl/Dust.js`, `src/shaders/dust.vert`: the powder
- `src/webgl/Solid.js`, `crumble.js`: solid objects forming from powder and breaking up
- `tools/*.py`: Blender scripts that build the letters and course objects

To rebuild the 3D files: `npm run assets` (needs Blender 4.1 or newer).

## Credits

Marble Bust 01 and Studio Small 09 from Poly Haven (CC0). Archivo and Archivo
Black (SIL OFL). 3D noise by Ashima Arts (MIT).
