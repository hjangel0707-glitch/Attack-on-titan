# FREEDOM — First Person Prototype v0.2

A browser-playable first-person 3D blockout for the planned Windows + Android game.

## Run locally

Because this project uses JavaScript ES modules, serve it over HTTP (do not open `index.html` as a `file://` URL).

- VS Code: install Live Server, right-click `index.html`, choose **Open with Live Server**.
- Or run `python -m http.server 8000` in this folder and visit `http://localhost:8000`.

Three.js is loaded from jsDelivr, so an internet connection is required.

## Controls

### Windows / desktop
- `W A S D` or arrow keys: move
- Mouse: look around (click the game to capture the pointer)
- `Space`: jump
- `Esc`: release mouse pointer

### Android / touch
- Left virtual stick: move
- Drag the right side of the screen: look around
- Jump button: jump

## Current scope

- First-person camera only
- Mouse-look and touch-look
- Basic gravity and jumping
- Axis-separated player-vs-building collision, including sliding along walls
- Responsive controls for desktop and mobile browsers

This is a web prototype, not yet a native Android/Windows app. The next stage can port the tested movement and collision rules into Godot, then export native builds for both platforms. It has not been tested on every browser/device. Three.js is an external CDN dependency.
