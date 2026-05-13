# Project: SanalDrone (PropTech SaaS)
# Role: Senior .NET Core & SaaS Architect

## Tech Stack
- Backend: ASP.NET Core 8 Web API
- Video Processing: Xabe.FFmpeg
- Headless Browser: PuppeteerSharp
- 3D Map Rendering: CesiumJS (Google Photorealistic 3D Tiles)

## Architecture Flow
1. API receives POST request with parcel info (Province, District, NeighborhoodId, Block, Parcel).
2. TkgmService fetches GeoJSON coordinates from TKGM API.
3. RenderService opens a hidden Chromium instance via PuppeteerSharp.
4. Puppeteer loads CesiumMap.html, renders the 3D polygon, performs a 360-degree orbit animation, and records the screen.
5. DroneVideoEngine (FFmpeg) overlays location text, adds a black banner, and merges audio.
6. System returns a .mp4 download link/file.

## Rules for AI Assistant
- Provide only terminal commands and code blocks.
- Omit lengthy explanations, greetings, or conclusions to save tokens.
- Write clean, modular, and production-ready C# code.