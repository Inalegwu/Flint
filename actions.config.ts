export default {
  checkout: 'actions/checkout@v4',
  setupNode: 'actions/setup-node@v4',
  cache: 'actions/cache@v4',
  uploadArtifact: 'actions/upload-artifact@v4',
} satisfies Record<string, string>;
