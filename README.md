# DEAD ZONE — Zombie Survival Shooter

**Play Live:** [https://anshuchaudhary012.github.io/dead-zone/](https://anshuchaudhary012.github.io/dead-zone/)

A fast-paced, zero-dependency HTML5 top-down zombie survival shooter built for **desktop and mobile browsers**. Runs straight from static files—no build step, no backend, no external assets.

## Features
- **4 Distinct Weapons**: `M9 TAC` Pistol (infinite ammo), `M870` Shotgun (knockback spread), `MK-18` Rifle (rapid fire), and `M79` Grenade Launcher (explosive blast radius).
- **6 Zombie Types**: Shamblers, Runners, Brutes, Acid Spitters, Exploders (chain-detonate!), and the `ALPHA JUGGERNAUT` Boss every 5 waves.
- **Tactical Arena**: Abandoned vehicles, concrete barriers, crates, flickering quarantine beacons, persistent blood/scorch decals, and shootable **explosive barrels**.
- **Wave Supply Drops**: Pick 1 of 3 upgrades after clearing every wave (+Damage, +Fire Rate, Extended Mag/Reload, Vitality, Sprint/Dash CDR, Resupply, Combat Medic).
- **Procedural Sound Engine**: Web Audio synthesized gunshots, reloads, explosions, zombie hits, pickups, and wave horns (with mute button).
- **Desktop + Mobile Ready**: WASD + Mouse on desktop; dual virtual joysticks + touch action buttons on phones/tablets.
- **Persistent High Scores**: Saved locally via `localStorage`.

## Files
- `index.html` — Page layout, HUD, overlays, and touch controls
- `style.css` — Responsive styling (`dvh`/`dvw`, safe-area insets, touch targets)
- `audio.js` — Web Audio sound synthesizer
- `game.js` — Game engine, AI, physics, rendering, and input handling

## Run Locally
Double-click `index.html` to play immediately in your browser—or serve it with any static server:
```sh
npx serve .
```

## Deploy Live on Your Website
Because it's pure HTML/CSS/JS, you can put it live for free in under 2 minutes:

1. **Netlify Drop**: Drag the `zombie-outbreak` folder onto [app.netlify.com/drop](https://app.netlify.com/drop).
2. **GitHub Pages**: Push these files to a GitHub repo and enable **Settings → Pages → Deploy from branch (`main` / root)**.
3. **Vercel / Cloudflare Pages**: Connect your repo or drag-and-drop the folder (no build command needed; output directory `.`).
4. **Embed in an Existing Website**: Host the folder at e.g. `https://yoursite.com/deadzone/` and drop it in with an iframe:
   ```html
   <iframe
     src="https://yoursite.com/deadzone/"
     width="100%"
     height="640"
     style="border:0;border-radius:12px;overflow:hidden;"
     allow="autoplay; fullscreen"
     loading="lazy"
     title="DEAD ZONE Zombie Survival Shooter"
   ></iframe>
   ```
