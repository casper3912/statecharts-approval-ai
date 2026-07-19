// Keeps the pre-existing snapshot naming ({arg}-{platform}.png, no project
// suffix) so the shipped -linux pixel baselines keep matching in CI.
module.exports = {
  testDir: './site-tests',
  snapshotPathTemplate:
    '{testDir}/{testFileDir}/{testFileName}-snapshots/{arg}-{platform}{ext}',
  use: { browserName: 'chromium' },
  reporter: [['list']],
};
