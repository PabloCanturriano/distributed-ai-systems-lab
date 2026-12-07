// Review applies only to the pinned, unmodified upstream evaluation recipe.
// Project-owned application images always use the separate strict image gate.
export function assessUpstreamImage(report, ref, architecture, policy) {
  const issues = [];
  if (policy.ownerDecision !== 'accepted-local-evaluation-only')
    issues.push('upstream_scope_not_approved');
  if (
    report.ArtifactName !== ref ||
    report.Metadata?.ImageConfig?.architecture !== architecture ||
    !policy.images?.[ref]?.[architecture]
  )
    issues.push('upstream_identity_mismatch');
  if (!Array.isArray(report.Results) || !report.Results.length)
    issues.push('upstream_scan_missing');
  for (const result of report.Results ?? [])
    for (const finding of result.Vulnerabilities ?? []) {
      if (!['HIGH', 'CRITICAL'].includes(finding.Severity)) continue;
      const target = result.Class === 'os-pkgs' ? 'os-pkgs' : result.Target;
      const known = policy.findings?.find(
        (x) =>
          x.image === ref &&
          x.architectures.includes(architecture) &&
          x.id === finding.VulnerabilityID &&
          x.target === target &&
          x.package === finding.PkgName &&
          x.version === finding.InstalledVersion &&
          x.severity === finding.Severity,
      );
      if (!known) issues.push('unreviewed_upstream_finding');
      else if ((known.fixedVersion ?? null) !== (finding.FixedVersion ?? null))
        issues.push('upstream_fix_information_changed');
    }
  return [...new Set(issues)];
}
