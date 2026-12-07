const { execFileSync } = require('node:child_process');
test('upstream evaluation review accepts only the exact reviewed scope and rejects newly discovered risk', () => {
  const code = `import{assessUpstreamImage as a}from'./scripts/upstream-release-policy.mjs';const ref='vendor/image@sha256:'+'a'.repeat(64);const v={VulnerabilityID:'CVE-2026-1000',PkgName:'library',InstalledVersion:'1.0',Severity:'HIGH'};const report={ArtifactName:ref,Metadata:{ImageConfig:{architecture:'arm64'}},Results:[{Class:'os-pkgs',Target:ref,Vulnerabilities:[v]}]};const policy={ownerDecision:'accepted-local-evaluation-only',images:{[ref]:{arm64:{}}},findings:[{image:ref,id:v.VulnerabilityID,target:'os-pkgs',package:v.PkgName,version:v.InstalledVersion,severity:v.Severity,fixedVersion:null,architectures:['arm64']}]};const known=a(report,ref,'arm64',policy);const newFinding=a({...report,Results:[{Class:'os-pkgs',Vulnerabilities:[{...v,VulnerabilityID:'CVE-2026-1001'}]}]},ref,'arm64',policy);const pending=a(report,ref,'arm64',{...policy,ownerDecision:'pending'});const fix=a({...report,Results:[{Class:'os-pkgs',Vulnerabilities:[{...v,FixedVersion:'1.1'}]}]},ref,'arm64',policy);const arch=a(report,ref,'amd64',policy);console.log(JSON.stringify({known,newFinding,pending,fix,arch}));`;
  const r = JSON.parse(
    execFileSync(process.execPath, ['--input-type=module', '-e', code], {
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'pipe'],
    }),
  );
  expect(r.known).toEqual([]);
  expect(r.newFinding).toContain('unreviewed_upstream_finding');
  expect(r.pending).toContain('upstream_scope_not_approved');
  expect(r.fix).toContain('upstream_fix_information_changed');
  expect(r.arch).toContain('upstream_identity_mismatch');
});
