#!/usr/bin/env tsx
import { basename, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { NodeRuntime, NodeServices } from '@effect/platform-node';
import { Console, Effect, FileSystem } from 'effect';
import { Argument, Command, Flag } from 'effect/cli';
import { createJiti } from 'jiti';
import { ActionCatalog } from './catalog';
import { WorkflowCompiler } from './compiler/compiler';
import { WorkflowLoadError } from './errors';
import type { Workflow } from './model';

// Resolve relative to the user's project, not the package install location
const jiti = createJiti(pathToFileURL(`${process.cwd()}/`).href, {
  interopDefault: true,
});

const importDefault = <T>(path: string) =>
  Effect.tryPromise({
    try: () => jiti.import<T>(resolve(path), { default: true }),
    catch: (cause) => new WorkflowLoadError({ path, cause }),
  });

const SUFFIX = '.workflow.ts';

const fail = (msg: string) =>
  Console.error(msg).pipe(
    // biome-ignore lint/suspicious/noAssignInExpressions: makes no difference to me
    Effect.andThen(Effect.sync(() => void (process.exitCode = 1))),
  );

// ── build ────────────────────────────────────────────────
const build = Command.make(
  'build',
  {
    src: Flag.String('src').pipe(
      Flag.withAlias('s'),
      Flag.withDefault('workflows'),
      Flag.withDescription('Directory containing *.workflow.ts files'),
    ),
    out: Flag.String('out').pipe(
      Flag.withAlias('o'),
      Flag.withDefault('.github/workflows'),
      Flag.withDescription('Output directory for generated YAML'),
    ),
    only: Argument.String('name').pipe(
      Argument.variadic(),
      Argument.withDescription('Workflow names to build (default: all)'),
    ),
  },
  Effect.fn(
    function* ({ src, out, only }) {
      const fs = yield* FileSystem.FileSystem;
      const compiler = yield* WorkflowCompiler;

      const files = (yield* fs.readDirectory(src))
        .filter((f) => f.endsWith(SUFFIX))
        .map((f) => basename(f, SUFFIX))
        .filter((n) => only.length === 0 || only.includes(n))
        .sort();

      if (files.length === 0)
        return yield* fail(`no ${SUFFIX} files found in ${src}`);

      for (const name of files) {
        const wf = yield* importDefault<Workflow>(`${src}/${name}${SUFFIX}`);
        const path = yield* compiler.write(name, wf, out);
        yield* Console.log(`✔ ${path}`);
      }
    },
    (self) =>
      self.pipe(
        Effect.catchTags({
          WorkflowValidationError: (e) =>
            fail(
              `✖ ${e.workflow}\n${e.issues.map((i) => `  - ${i}`).join('\n')}`,
            ),
          WorkflowLoadError: (e) =>
            fail(`✖ could not load ${e.path}: ${String(e.cause)}`),
          WorkflowWriteError: (e) =>
            fail(`✖ could not write ${e.path}: ${String(e.cause)}`),
        }),
        Effect.provide(WorkflowCompiler.layer),
      ),
  ),
).pipe(
  Command.withDescription(
    'Compile TypeScript workflows into GitHub Actions YAML',
  ),
  Command.withExamples([
    { command: 'gha-ts build', description: 'Build every workflow' },
    {
      command: 'gha-ts build ci release',
      description: 'Build only ci and release',
    },
  ]),
);

// ── catalog ──────────────────────────────────────────────
const catalog = Command.make(
  'catalog',
  {
    config: Flag.String('config').pipe(
      Flag.withAlias('c'),
      Flag.withDefault('actions.config.ts'),
      Flag.withDescription(
        'Module whose default export maps names to action refs',
      ),
    ),
    out: Flag.String('out').pipe(
      Flag.withAlias('o'),
      Flag.withDefault('src/actions.gen.ts'),
      Flag.withDescription('Where to write the generated catalog'),
    ),
    importFrom: Flag.String('import-from').pipe(
      Flag.withDefault('flint'),
      Flag.withDescription(
        'Module specifier the generated file imports Step from',
      ),
    ),
  },
  Effect.fn(
    function* ({ config, out, importFrom }) {
      const fs = yield* FileSystem.FileSystem;
      const actions = yield* importDefault<Record<string, string>>(config);
      const code = yield* (yield* ActionCatalog).generate(actions, importFrom);
      yield* fs.writeFileString(out, code);
      yield* Console.log(`✔ ${out} (${Object.keys(actions).length} actions)`);
    },
    (self) =>
      self.pipe(
        Effect.catchTags({
          WorkflowLoadError: (e) =>
            fail(`✖ could not load ${e.path}: ${String(e.cause)}`),
          ActionFetchError: (e) =>
            fail(`✖ fetch failed for ${e.ref}: ${String(e.cause)}`),
          ActionParseError: (e) =>
            fail(`✖ bad manifest for ${e.ref}: ${e.message}`),
        }),
        Effect.provide(ActionCatalog.layer),
      ),
  ),
).pipe(
  Command.withDescription(
    'Generate typed action helpers from action.yml manifests',
  ),
);

// ── root ─────────────────────────────────────────────────
const gha = Command.make('gha-ts').pipe(
  Command.withDescription('Define GitHub Actions workflows in TypeScript'),
  Command.withSubcommands([build, catalog]),
);

gha.pipe(
  Command.run({ version: '0.1.0' }),
  Effect.provide(NodeServices.layer),
  NodeRuntime.runMain,
);
