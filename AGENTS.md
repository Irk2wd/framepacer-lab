# Working on FramePacer Lab

- The browser and command line share the pure functions in `src/metrics.js` and `src/csv.js`. Keep the report schema consistent.
- Inputs are elapsed milliseconds. All displayed frame numbers are one-based and both ends of a span are inclusive.
- Use deterministic examples only. Do not upload traces or introduce telemetry.
- Add an example that distinguishes the old behavior from the intended behavior. Run `npm test` for changes to the metrics. For UI changes also run `npm ci`, `npm run build` and `npm run smoke` with Chrome installed.
- Keep changes scoped to the assigned task. Never publish a release, edit repository permissions or change deployment credentials as part of a code task.
