# chill-room-sim — *The Seven Notes of Elmwood House*

A cozy, browser-based first-person house simulator built with **Three.js**, **Vite**, **vanilla JavaScript/HTML/CSS**, and **Polyfork** low-poly GLB assets (bundled locally in `public/models/` for offline play and zero runtime CDN failures).

## Features
- **Full 5-Room Walkable House (`Elmwood House`)**: Bedroom, Hallway & Front Entry, Living Room, Kitchen & Dining Nook, and Bathroom — connected by open doorways with volumetric sunbeam/moonbeam shafts.
- **51 Real Polyfork Low-Poly GLBs**: Furniture, fixtures, birdhouse, birdbath, animated ginger cat (**Miso** with skeletal `Walk`/`Idle` clips), **Night Owl**, and **Songbird** (`Fly`/`Idle` clips).
- **Interactive Activities**:
  - **Cleaning Up (`[E]` / `[G]`)**: 10 scattered mess items with animated Trash Bin & Laundry Basket hinged lids, parabolic toss arcs, and Desk Dish Tray stacking (`0% → 100%`).
  - **First-Person 3D Cat Petting**: Articulated low-poly hand synced to your Closet skin tone, sleeve color & wristwear reaching out to stroke Miso with purring & rising hearts.
  - **3D Closet & Home Customizer**: Openable wardrobe doors, 360°-rotatable avatar preview, outfit presets, hair/top/pants/shoes/glasses/cat ears/scarf/wristwear/bags, wall paint, fairy lights, lamp glow, and Miso's collar color (saved in `localStorage`).
  - **Window Bird Photography**: Telephoto FOV zoom viewfinder, species autofocus lock, shutter flash & audio, JPEG `0.72` compression saved to `localStorage`.
  - **Laptop Mini-OS (`ChillOS`)**: Animated rising/opening hinged laptop lid, draggable windows, Bird Gallery (filter/view/download/delete), Sound & Mood Mixer, and 3 polished canvas mini-games (**Snake**, **Flappy Bird**, **Brick Breaker**).
  - **Living Room Sofa & TV Console**: Sit down to watch 4 animated TV channels or play 4 parody retro console games (**TETRO**, **BLOC-MAN**, **DINO-HOP**, **STAR-WAVE**).
  - **Extra Cozy Interactions**: Bed catnap (advances time-of-day mood), Bathroom lavender bath steam, Kitchen fridge snacks, Living Room bookshelf haikus & bird facts, Front Door porch peek, live Bottom-Right Mini-Map Radar, and `[J]` Story Journal.
- **Story & Narration**: *"The Seven Notes of Elmwood House"* — a 6-Act cozy mystery with 10 tracked milestones, typewriter narration box, `Skip`/`Next`, and optional Web Speech API voice narration.
- **Procedural Web Audio**: Gesture-gated rain, birdsong, warm lo-fi Rhodes chords with bass breath, vinyl crackle, footsteps, and SFX.

## Controls
- `WASD` / Arrows — Walk
- `Mouse` — Look around (Pointer Lock with drag fallback)
- `E` — Interact (pick up, place, pet Miso, closet, laptop, sofa/TV, window, lamp, radio, fridge, bath, bed, clues)
- `G` / `Q` — Drop carried item
- `J` — Open Story Journal & Floorplan Map
- `F` / `Enter` — Advance story text box
- `1` / `2` / `3` — Morning / Golden Hour / Rainy Night
- `M` — Global Mute
- `Esc` — Exit active mode / release cursor

## Run & Build
```bash
npm install
npm run dev      # local dev server
npm run build    # outputs static site to dist/ (base: './')
```

Ready for static deployment on **GitHub Pages** (workflow included in `.github/workflows/deploy.yml`) and **Cloudflare Pages**.
