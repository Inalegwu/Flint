import { defineConfig } from 'tsdown';

export default defineConfig({
  entry: {
    index: 'src/index.ts',
    actions: 'src/actions.ts',
    compiler: 'src/compiler/index.ts',
    cli: 'src/cli.ts',
  },
  format: 'esm',
  platform: 'node',
  dts: true,
  clean: true,
  fixedExtension: false,
});
