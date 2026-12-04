import { Schema } from 'effect';

export class WorkflowValidationError extends Schema.TaggedError<WorkflowValidationError>()(
  'WorkflowValidationError',
  { workflow: Schema.String, issues: Schema.Array(Schema.String) },
) {}

export class WorkflowWriteError extends Schema.TaggedError<WorkflowWriteError>()(
  'WorkflowWriteError',
  {
    path: Schema.String,
    cause: Schema.Defect({ includeStack: true }),
  },
) {}

export class WorkflowLoadError extends Schema.TaggedError<WorkflowLoadError>()(
  'WorkflowLoadError',
  { path: Schema.String, cause: Schema.Defect({ includeStack: true }) },
) {}
