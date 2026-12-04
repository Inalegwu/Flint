export type Step = {
  id?: string;
  name?: string;
  if?: string;
  uses?: string;
  run?: string;
  with?: Record<string, string | number | boolean>;
  env?: Record<string, string>;
  workingDirectory?: string;
};

export type Job = {
  name?: string;
  runsOn: string | string[];
  needs?: string[];
  if?: string;
  timeoutMinutes?: number;
  env?: Record<string, string>;
  steps: Step[];
};

export type Trigger = {
  push?: { branches?: string[]; tags?: string[]; paths?: string[] };
  pullRequest?: { branches?: string[]; paths?: string[] };
  workflowDispatch?: Record<string, unknown> | null;
  schedule?: { cron: string }[];
};

export type Workflow = {
  name: string;
  on: Trigger;
  env?: Record<string, string>;
  jobs: Record<string, Job>;
};

export const defineWorkflow = <const W extends Workflow>(w: W): W => w;

export const steps = {
  checkout: (): Step => ({ uses: 'actions/checkout@v4' }),
  setupNode: (version: string): Step => ({
    uses: 'actions/setup-node@v4',
    with: { 'node-version': version, cache: 'npm' },
  }),
  run: (run: string, name?: string): Step => ({
    run,
    ...(name !== undefined && { name }),
  }),
};
