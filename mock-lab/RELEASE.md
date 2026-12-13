# MOCK LAB — stable PWA

Install URL: https://batuhanstudio.github.io/mocklab-ar-test/mock-lab/

Current release: V13 / 13.0.0, based on d66d2f1ff0f9cebe320937f40451105a86b6a0ad (photo-studio-v13).

This directory is the permanent installation scope. Keep manifest id, start_url and scope unchanged. Future releases update these files in place, including the service-worker VERSION on every release; publish all files in one commit. Keep experimental releases in separate directories. The active cached shell remains consistent until the new worker is approved or the previous clients close. The user is warned before reloading a live edit. Edits are held in memory, not persisted as projects; export before closing or updating.

Basic editor shell, icon assets and local worker script are precached. MediaPipe / Transformers.js / model files are external and may require connectivity; offline AI availability is not guaranteed. No paid API or customer image upload added by this packaging. Device tests remain necessary. GitHub Pages is a public prototype host, not a commitment to commercial SaaS hosting.
