# Windows code signing policy · draft

**1.6.2-dev R2 is unsigned.** This is a local rehearsal. MERIDIAN has no configured signing service or signing token. No request is sent. Approval, project eligibility and the provider configuration remain open.

## Reproduce the rehearsal

Build both archives from one clean checkout using the [Windows guide](RELEASE.en.md). With the same compilers and an unused output directory, run the following from the repository root.

```powershell
python tools/prepare_signing.py dist/MERIDIAN-1.6.2-dev-R2-PREVIEW-win-x64.zip dist/MERIDIAN-Performance-1.6.2-dev-R2-PREVIEW-win-x64.zip --out rehearsal
./tools/signing/check-inputs.ps1 -Root rehearsal
```

The verifier rechecks the complete archives and rebuilds both launchers and both copies of SensorBridge. The two helpers must match byte for byte. Only three first-party binaries go into `rehearsal/inputs`. The separate receipt records their hashes, the policy, helper source and pinned library. Windows checks product name, version, original filename and unsigned status. The [allowlist](../tools/signing/artifact-configuration.xml) is a proposal for provider validation. The rehearsal creates no signed ZIP.

- `meridian/MERIDIAN.exe` and `performance/MERIDIAN.exe` come from the project launcher.
- `shared/SensorBridge.exe` comes from the project C# source.
- Exclude Electron, third-party DLLs, drivers, scripts, game materials, archives from contributors and all other binaries from these signing inputs.

## Before enabling a service

1. Confirm the whole project's eligibility under the [Foundation terms](https://signpath.org/terms). Document licences and provenance of the protocol definitions, ship artwork and marks in [THIRD_PARTY.md](../THIRD_PARTY.md). A small signing allowlist alone cannot establish eligibility for the distribution.
2. Confirm maintainers, reviewers, human release approvers and MFA. Review external contributions and workflow changes. Publish the agreed roles, credit, scope, privacy and security contacts on project and download pages only after acceptance.
3. Build from a reviewed immutable commit on [GitHub-hosted runners](https://docs.signpath.io/trusted-build-systems/github). Limit credentials to a protected signing job. Require explicit human approval for each release. Keep pull requests and development checks unprivileged.
4. Verify each returned signature, timestamp, publisher and exact input mapping. Replace only those three targets, regenerate the per-file manifests and ZIP hashes, then test the final extracted packages independently. A failure must stop the release.

## Users and consent

Signing can identify the publisher. Windows controls elevation and reputation prompts. Local checksums detect mixed or damaged files and do not authenticate the source of a download. Leave system protections enabled. See the [startup guide](START-HERE.en.md) and [security policy](../SECURITY.md). For removal, disable start at sign-in for the edition, exit from the tray and remove its extracted folder. Review saved preferences and phone pairings separately.
