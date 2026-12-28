import { blockPicturesComparer } from "../blocks/compare-pictures.js";
import type { ProcessHostRunner } from "../host/host-runner.js";
import type { WorkflowPaths } from "../paths.js";
import type { CompareDependencies } from "./compare-step.js";

/** Compares pictures with the project's block, in the CPU pool of the host. */
export function pooledPictures(
  { harnessRoot, repositoryRoot }: WorkflowPaths,
  host: Pick<ProcessHostRunner, "inCpuPool">,
): CompareDependencies["compare"] {
  const compare = blockPicturesComparer(harnessRoot, repositoryRoot);
  return (label, request) => host.inCpuPool(label, request.signal, () => compare(request));
}
