# MOCK LAB — stable PWA

Install URL: https://batuhanstudio.github.io/mocklab-ar-test/mock-lab/

Current release: V18.0.1 — mask-only correction based on stable V18.0.0 (215d0ea140c5512e1b9f242b46f5e1cff3373f26).

V15 features retained: desktop zoom, source tone controls, pin/mesh, WebGL mesh rendering with Canvas fallback, lightweight drag geometry, contour crop, independent on-mockup eraser and tap-to-select layers. App title is MOCK LAB. Manifest and icons are unchanged. Update activation is guarded while a gesture, crop editor or image preparation is active.

Rollback source: stable V13 commit 50aad000e0e42959b0d694b78571f0ab00ffa92a. To roll back, restore its editor files in a new commit with a new unique stable service-worker version, without changing the manifest identity. V13, V14 and V15 test folders remain available. Code and DOM checks passed; device-specific performance and installed-PWA update behavior still require runtime confirmation.

This directory is the permanent installation scope. Keep manifest id, start_url and scope unchanged. Future releases update these files in place, including the service-worker VERSION on every release; publish all files in one commit. Keep experimental releases in separate directories. The active cached shell remains consistent until the new worker is approved or the previous clients close. The user is warned before reloading a live edit. Edits are held in memory, not persisted as projects; export before closing or updating.

Basic editor shell, icon assets and local worker script are precached. MediaPipe / Transformers.js / model files are external and may require connectivity; offline AI availability is not guaranteed. No paid API or customer image upload added by this packaging. Device tests remain necessary. GitHub Pages is a public prototype host, not a commitment to commercial SaaS hosting.

V16: eye controls for each layer, isolated merge preview, flatten selected designs to one editable layer, undo, explicit update check. Merging rasterizes existing geometry and source edits, not the body photo; mixed blends are approximate and off-canvas pixels are excluded. A manual recovery page is outside the cached shell and can check and activate a pending stable worker only after explicit user action. Test folder retained.

V17: gesture routing for blank-area workspace zoom vs design transforms, deferred panel opening, finger/Pencil transform frame corner handles and rotation handle, improved pin placement and direct pin dragging, explicit zoom exit on entering editing modes. Syntax and geometric tests passed; real iPad touch/pen behavior remains to be tested.

V17.0.1: editor JS before service-worker registration matches V17 test byte for byte. Version marker, validated precache with versioned URLs, network-first same-build navigation with offline fallback, automatic activation after all assets validate, idle-client reload only (in-memory edits require confirmation). Direct editor-17.html is an uncached diagnostic route, not an installation URL. Stable manifest identity and scope unchanged. Real installed-device behavior is not verified.

V18.0.0: confidence-gated mask with edge inset, manual area fallback and explicit unmasked editing; blend and density in design panel; readable layer labels; animated splash and six-step local tutorial with shaded rose/skull illustration and continuous elbow pin/skin clipping demonstration. Approved test editor is identical except release labels and app title. Stable manifest, icons and depth worker unchanged. Previous stable V17.0.1 rollback source: 47e0effb267097e1da90f280bf48aa22bf932a04 (restore with a new unique release version). Diagnostic editor-18.html mirrors current editor; editor-17.html redirects to current diagnostic to avoid loading a stale shell. Syntax, DOM and synthetic tutorial checks passed. Real device and mask accuracy not independently verified. Export unsaved work before updating.

V18.0.1: only the V18.1 improved mask boundary is promoted. Zero default inset, photo-guided edge, signed offset and crisp/soft controls. Old confidence, island cleanup and default 0.5% inset retained separately for depth geometry. Original depth normalization, surface integration, projection, warp code and depth model unchanged. V18.1 depth changes are NOT promoted. Diagnostic mirrors editor. Synthetic boundary and source equality checks passed; installed-device visual comparison still required. Previous stable rollback commit and V18.1 test preserved.
