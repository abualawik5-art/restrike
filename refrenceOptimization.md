# Performance Optimizations & Bug Fixes

## Date: 2026-07-12

This document serves as a historical reference for the optimizations and bug fixes applied to the Family AR, specifically focusing on the tracking delays and hit detection issues in the "Rock Smash" and "Zombie Boxing" games.

### 1. Pose Tracking & Input Delay Fix (The "Lag" Issue)
**Problem:** Players experienced a noticeable delay between their physical hand movements and the on-screen boxing gloves. 
**Root Cause:** The games were relying on a `useEffect` hook to sync the `activePoses` prop to a `useRef` (`posesRef.current = activePoses;`). Because React state updates asynchronously, this introduced a 1-to-2 frame delay before the game loop recognized the new hand positions.
**Solution:**
* Passed a direct getter function `getPoses()` into the game components.
* Updated the game loops to use `const currentPoses = getPoses ? getPoses() : activePoses;`.
* **Result:** The physics loop now pulls the absolute latest Mediapipe tracking data at the exact moment of calculation, eliminating the React state sync delay and making the gloves feel perfectly 1:1 with the player's hands.

### 2. Rendering Optimizations (FPS Drops)
**Problem:** Heavy SVG components (boxing gloves, rocks, zombies) were re-rendering unnecessarily on every frame, causing CPU spikes and dropping frames.
**Solution:**
* Wrapped stateless SVG components (`BoxGloveSVG`, `ZombieSVG`, `RockSVG`, `RockSmashBackground`) with `React.memo()`.
* **Result:** React now skips rendering these complex SVGs unless their specific props change, significantly freeing up the main thread during the 60fps game loop.

### 3. Rock Smash (`SmashGame.tsx`) Gameplay Adjustments
**Problem:** The game was too difficult for kids. The hit detection was too strict, requiring high-velocity punches and exact precision.
**Fixes:**
* **Simplified Hit Detection:** Removed the strict velocity threshold checks and hit cooldown constraints. Any intersection with the rock now easily registers.
* **Expanded Hitbox:** Increased the `HIT_RADIUS` from `26` to `35` to make connecting with targets much more forgiving.
* **Reduced Target HP:** Lowered rock health from `5` to `3` hits.
* **Visual Polish:** Added `scaleX(-1)` to the right boxing glove so the thumbs face inward naturally for both hands.
* **Duration Extended:** Increased the game duration from 30 seconds to 60 seconds (updated in the `ALL_GAMES` registry in `App.tsx`).

### 4. Zombie Boxing (`ZombieGame.tsx`) UI/UX Updates
**Problem:** The combo meter was awkwardly placed, too large, and obscured gameplay in the bottom area.
**Fixes:**
* **HUD Relocation:** Moved the Kill Counter and Combo Meter to the top-right corner.
* **UI Scaling:** Reduced the text size of the combo multiplier (from `6xl` to `3xl`) and simplified the "COMBO CHAIN" text to a compact "COMBO" badge.
* **Layout Grouping:** Combined the kill stats and combo bar into a neat, unified flex column to keep the bottom area clear for incoming zombies.

---

## Date: 2026-07-13

### 5. Skeleton Overlay Duplication & Ghost Hand Bug (The "Double-Skeleton" Bug)
**Problem:** When starting certain games (like *Mole Mash*, *Crystal Mine*, *Bicycle Race*, *Mine Cart Race*, *Neon Wall*, *Farm Harvest*, *Cosmic Puzzle*, or *Castle Siege*), players noticed only a single tracking skeleton on the countdown screen, but as soon as the game began, **two superimposed skeletons or double hands** appeared on screen, causing visual clutter and tracking confusion.

**Root Cause:**
* **Global Skeleton Drawing:** The main shell (`MainGameHub` and `useEngineLoop`) manages a high-z global canvas overlay (`arOverlayCanvasRef`) to display a general-purpose tracking skeleton to the user.
* **Game-Specific Tracking Visuals:** Several games draw their own high-fidelity custom skeletons on their internal canvas (e.g., `MoleMashGame`) or render HTML DOM indicators for hand locations (e.g., `FarmGame`, `PuzzleGame`).
* **The Conflict:** During the countdown (`isCountdown === true`), the game's internal state loop is idle, so only the global overlay is rendering. As soon as the game begins (`isCountdown === false`), the game begins drawing its own custom skeletons/hands. Meanwhile, the global engine loop continued to render the high-z skeleton as well, leading to the superimposed "double-skeleton" issue.

**Solution:**
1. **Metadata Definition:** Added a new property `hasCustomTrackingVisuals` to `GameDefinition` in `types.ts` to flag games that manage and render their own custom skeleton or hand tracking elements.
2. **Registry Mapping:** Configured `src/data/allGames.ts` to identify games with custom visuals (e.g., *Mole Mash*, *Crystal Mine*, *Bicycle Race*, *Mine Cart Race*, *Neon Wall*, *Farm Harvest*, *Cosmic Puzzle*, *Castle Siege*, and all Board Games).
3. **Smart Engine Control:** Updated `src/hooks/useEngineLoop.ts` to dynamically monitor `isCountdown` and `currentGameHasCustomVisuals`:
   * During the **countdown** (`isCountdown === true`), the engine loop **always** draws the global skeleton so players can position themselves.
   * During **active gameplay** (`isCountdown === false`), the engine loop **auto-hides** the global skeleton if the game has custom tracking visuals, letting the game's tailored layout render on its own.
4. **Result:** Visual duplication is fully eliminated! Players get a single, seamless, high-performance tracking skeleton or custom indicator from the countdown through to active gameplay.

---
**Key Takeaway for Future Games:**  
When building fast-paced AR games (like slashing, punching, or catching), **never** rely on React state (`useState` -> `useEffect` sync) for your collision detection. Always use a direct getter function to access the mutable ref holding the most recent pose array from the Mediapipe tracker to ensure zero latency.
