import type { GoalDependencies } from "./goal-service.js";
import { isModelMeasure } from "./goal-file.js";
import type { GoalMeasureRequest } from "./goal-host.js";
import type { MeasureReport } from "./model-assessment.js";

/**
 * Measures the build of a commit. A block that reads the source gets a checkout of exactly that
 * commit: the folders that a thread builds from do not all hold the whole of it, and nothing that
 * the block leaves there may get into what is tested.
 */
export async function measureCommit(
  { host, repositoryRoot, worktrees }: Pick<GoalDependencies, "host" | "repositoryRoot" | "worktrees">,
  { commit, ...request }: Omit<GoalMeasureRequest, "source"> & { readonly commit: string },
): Promise<MeasureReport | string> {
  if (isModelMeasure(request.goal.measure))
    return host.measure({ ...request, source: repositoryRoot });
  const source = `${request.output}-source`;
  // A run that was killed left it behind.
  worktrees.remove(source);
  try {
    worktrees.addDetached(source, commit);
    return await host.measure({ ...request, source });
  } finally {
    worktrees.remove(source);
  }
}
