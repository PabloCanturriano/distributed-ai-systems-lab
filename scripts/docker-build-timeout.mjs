// Cold, pinned native source builds can exceed a service's readiness deadline.
// Only build commands receive the longer budget; runtime deadlines are unchanged.
export function dockerBuildTimeout(args, timeout) {
  return args[0] === 'build' || (args[0] === 'up' && args.includes('--build'))
    ? Math.max(timeout ?? 0, 180 * 60 * 1000)
    : timeout;
}
