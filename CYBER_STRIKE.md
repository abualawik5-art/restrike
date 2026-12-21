# How to Describe & Build a Game Like Cyber Strike with AI

This guide explains **what kind of game Cyber Strike is**, the **top points that make it work**, and a **ready-to-copy prompt** you can paste into any AI vibe-coding tool to create a similar game.

---

## 1. Is It 2D, 3D, or 2.5D?

It is **2.5D (also called "pseudo-3D")**.

- **What you see:** A deep corridor/bridge stretching into the distance. Enemies appear small far away and grow bigger as they run toward you. Shadows sit flat on the floor beneath them.
- **How it actually works under the hood:** It is drawn on a **flat 2D canvas** using simple math that shrinks objects the farther back they are. There are **no heavy 3D models**, no complex lighting engines, and no slow loading times.
- **Why this matters:** You get the exciting depth and drama of a 3D arcade shooter while keeping the speed, simplicity, and mobile-friendliness of a 2D game.

---

## 2. What Type of Game Is It?

The best way to describe this genre to an AI is:

> **A 2.5D forward-facing lane-defense wave shooter (with optional webcam body-pose controls).**

- **Camera view:** Over-the-shoulder / third-person view from behind your hero looking straight down a symmetrical bridge or arena.
- **Core loop:** Defeat escalating waves of approaching enemies until a kill target is reached (e.g., 100 enemies across 5 waves), then face a unique chapter boss with dodgeable lane attacks.
- **Controls:** Works seamlessly with **mouse/touch/keyboard** (aim, 3 abilities, dodge left/right), plus **optional webcam body tracking** (lean to dodge, punch/squat/kick to fire).

---

## 3. Top Key Points to Tell the AI

If you want an AI to build a game that feels smooth, modern, and fun (instead of clunky or broken), mention these top points:

1. **Use 2.5D perspective math (not full 3D):** Keep it on a fast 2D HTML5 Canvas using simple depth scaling (`scale = focalLength / (focalLength + depth)`), with characters sorted back-to-front so closer enemies always appear in front of distant ones.
2. **Separate ground shadows from characters:** Always draw each character's dark oval shadow on the floor (`ground level`) even when flying enemies bob up and down—this single trick instantly sells the 3D depth.
3. **Keep the game loop smooth & lag-free:** Run all movement, shooting, collisions, and particle effects in a dedicated `requestAnimationFrame` loop *outside* React's UI state, only updating the HUD (HP, score, kill bar) a few times per second.
4. **Use smart wave pacing (not huge hardcoded lists):** Give each chapter a kill target (like 100 kills across 5 waves) and use a wave manager that only keeps ~8–14 enemies on screen at once. Faster players get to the boss faster; screens never turn into unreadable chaos.
5. **Make every chapter feel unique:** Give each chapter its own backdrop art, color mood, 3 unique weapons, 5 distinct enemy roles (*Swarm, Runner, Ranged, Tank, Disruptor*), and 1 dedicated boss—zero reused clones.
6. **Telegraph boss attacks clearly:** Highlight the danger lane on the floor with a pulsing glow and give the player a clear warning window to dodge left or right.
7. **Remove solid backgrounds from enemy sprites automatically:** When using AI-generated character images on a solid white background, strip the background once at load time (and pre-bake white hit-flash and ice-blue frozen copies) so hits look crisp with zero lag.
8. **Use built-in Web Audio sound effects:** Synthesize punchy laser shots, explosions, wave chimes, and boss roars directly in the browser so audio plays instantly with zero missing MP3 files.
9. **Keep Mouse/Touch as the effortless default:** Make webcam body-pose tracking (using MediaPipe Pose) an optional toggle with a quick fallback, so anyone can start playing in one click even without a camera.
10. **Keep the home screen & HUD minimal:** One clean chapter selector with big arena art and a single Start button—no clutter, no paragraphs of text. Put a single progress bar at the top that shows kills (`42 / 100`) and turns into the Boss Health Bar when the boss arrives.

---

## 4. Ready-to-Copy AI Prompt

You can copy and paste this prompt into an AI vibe-coding tool (and just swap out the theme, story, or chapter names to make it your own!):

```text
Build a modern, fast 2.5D (pseudo-3D) forward-facing lane-defense wave shooter in the browser using React, TypeScript, Tailwind CSS, and HTML5 2D Canvas.

Game Style & Camera:
- 2.5D perspective (flat 2D sprites on a symmetrical deep corridor/bridge that scale larger as enemies approach the player, NOT full 3D/WebGL).
- Camera sits behind the player hero at the bottom center looking straight down 5 lanes toward a distant horizon vanishing point.
- Draw decoupled oval shadows on the floor plane under every enemy, projectile, and flying unit to sell the 3D depth.

Core Gameplay Loop:
- 5 distinct chapters. Each chapter has its own arena backdrop, color atmosphere, 3 unique weapons, 5 unique regular enemies (Swarm, Runner, Ranged, Tank, Disruptor — zero reuse across chapters), and 1 unique Boss.
- Each chapter sends 100 enemies across 5 escalating waves (15, 18, 20, 22, 25 kills). Use a smart wave spawner that caps active on-screen enemies (around 8–14) so pacing stays intense and readable.
- After the 100th kill, trigger a dramatic Boss Incoming cue and morph the top kill progress bar into the Boss Health Bar. Bosses telegraph lane attacks on the floor so players can dodge left/right.
- Include 3 selectable difficulties (Easy / Normal / Hard) and save unlocked chapters, stars, high score, and best clear times in localStorage.

Controls:
- Default: Mouse/touch click to aim & fire, keys 1/2/3 (or Q/W/E) for 3 weapons, A/D or arrow keys to dodge left/right.
- Optional: Toggleable webcam body-pose control mode using MediaPipe Pose (lean to dodge, punch/squat/kick to cast weapons).

Visuals, UI & Performance:
- Clean, modern dark Mission Hub with a large preview image of the selected chapter, a simple 5-chapter list, difficulty/control toggles, and one Start button (no clutter or long text walls).
- Minimal in-game HUD: top-left title/wave/score, top-center 100-kill bar (morphs into Boss HP bar), top-right player HP bar, and bottom-center 3-weapon dock with cooldown fills.
- Run physics, AI, particles, beams, and collisions in a smooth 60 FPS requestAnimationFrame loop outside React state, throttling HUD updates to ~10 Hz.
- Pre-process character sprites on load to remove solid backgrounds cleanly and cache hit-flash / frozen versions.
- Synthesize crisp sound effects (shots, impacts, explosions, wave clear, boss roar, victory) with the Web Audio API.
```

---

## 5. Easy Ways to Remix This Into a Different Game

Keep the exact same 2.5D engine and just swap the **theme**:
- **Medieval Fantasy:** Wizard on a castle bridge casting fireballs, ice shards, and meteors at goblins, skeletons, knights, and dragons.
- **Space Defense:** Mech pilot on an orbital station blasting alien swarms, asteroid runners, and mothership bosses.
- **Zombie Highway:** Survivor on a city overpass holding off runner hordes, acid spitters, armored brutes, and mutant titans.
- **Fitness / Kids Mode:** Emphasize big, joyful body-pose gestures (jumping jacks, squats, punches) with bright cartoon worlds and upbeat sounds.
