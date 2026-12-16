# Stockroom frontend

Open the upper-left menu for role-specific navigation and appearance settings. The account name and sign-out control stay in the header. Click a product image marked 360° to open the illustrative model. In the order gallery, select the text below the image to add that item to the current line. The viewer supports touch, drag, scroll, arrow keys, pause and reset. Escape closes the viewer. The models are procedural illustrations based on the six bundled product types, not dimensionally accurate scans.

Three.js is loaded on demand for geometry, lighting and orbit controls. WebGL 2 is required for interactive rendering. The ordinary product images remain available without it.

Use the theme switch and accent swatch in the header or on the sign-in screen. The first visit follows the device theme. Preferences are stored in this browser. Product artwork and specifications are shared through MySQL. In Products, choose Edit, pick a visual, and separate specification labels with `|`. The six supplied illustrations represent example products. In Orders, use the image picker or dropdown and review the preview before submitting. Reduced-motion settings disable drifting particles and RGB color animation.

Use Node.js 22 and npm. Run npm ci then npm run dev. Vite forwards /api to 127.0.0.1:8000. Run npm test, npm run lint and npm run build before publishing. See ../docs/development/setup.md for the combined server and browser tests.
