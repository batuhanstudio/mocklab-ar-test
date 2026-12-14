# MOCK LAB — stable PWA

Install URL: https://batuhanstudio.github.io/mocklab-ar-test/mock-lab/

Current release: V15 / 15.0.0, based on 2383da31a65f9fc115cab55751be2a096c53aa4a (photo-studio-v15).

Approved V15 editor promoted in place: desktop zoom, source tone controls, pin/mesh, WebGL mesh rendering with Canvas fallback, lightweight drag geometry, contour crop, independent on-mockup eraser and tap-to-select layers. App title is MOCK LAB. Manifest and icons are unchanged. Update activation is guarded while a gesture, crop editor or image preparation is active.

Rollback source: stable V13 commit 50aad000e0e42959b0d694b78571f0ab00ffa92a. To roll back, restore its editor files in a new commit with a new unique stable service-worker version, without changing the manifest identity. V13, V14 and V15 test folders remain available. Code and DOM checks passed; device-specific performance and installed-PWA update behavior still require runtime confirmation.

This directory is the permanent installation scope. Keep manifest id, start_url and scope unchanged. Future releases update these files in place, including the service-worker VERSION on every release; publish all files in one commit. Keep experimental releases in separate directories. The active cached shell remains consistent until the new worker is approved or the previous clients close. The user is warned before reloading a live edit. Edits are held in memory, not persisted as projects; export before closing or updating.

Basic editor shell, icon assets and local worker script are precached. MediaPipe / Transformers.js / model files are external and may require connectivity; offline AI availability is not guaranteed. No paid API or customer image upload added by this packaging. Device tests remain necessary. GitHub Pages is a public prototype host, not a commitment to commercial SaaS hosting.
