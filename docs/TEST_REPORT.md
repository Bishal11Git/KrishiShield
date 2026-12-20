# Validation report

## Completed

- Node.js automated tests: **9 passed, 0 failed**.
- Local HTTP integration smoke test: frontend assets, health, scenario forecast, new observation, resource request, simultaneous duplicate allocation (one 200 + one 409), persisted inventory and reset all passed.
- Frontend JavaScript rendering smoke test with a DOM stub: dashboard, sample forecast, resource desk, report screen and Bengali labels rendered without exceptions.
- JavaScript syntax checks and infrastructure YAML parsing passed.
- Lambda console ZIP contains the handler at the archive root along with all required source modules and web assets.

## Not completed

- Pixel-level browser and mobile layout validation: the Chromium binary was unavailable in the build environment. Responsive CSS is provided, but open the application in Chrome/Edge and verify the layout before recording the video.
- Live AWS deployment and live DynamoDB writes: no authorized AWS account or SAM CLI was available in the build environment. The adapter's conflict logic was tested with a simulated SDK client, not a real cloud service.
- Real-time provider connectivity: forecast parsing was verified using a mock response, and the unavailable-provider fallback was verified. Test the actual live Open-Meteo request on your machine or in the deployed Lambda.

See `DEPLOY_AWS.md` for a post-deployment checklist. Use only labeled sample data while demonstrating until you have actual validated field information.
