[CmdletBinding()]
param(
    [switch]$SoloPrivateException,
    [string]$ExpectedTaskBranch,
    [string]$ExpectedGovernanceBranch,
    [string]$ExpectedPrototypeBranch,
    [string]$ExpectedDemoBranch,
    [switch]$ContractSelfTest
)

$ErrorActionPreference = "Stop"
$expectedOwner = "mohsinfd"
$expectedRepository = "nyaya-saathi"
$repositoryFullName = "$expectedOwner/$expectedRepository"
$exceptionId = "EXC-019f99a5-9682-7935-a996-270e4be79b7a"
$ownerPrincipal = "019f9991-70b7-73d9-9473-1a5ae36dc4cd"
$primaryFnd001Branch = "fnd/FND-001-repository-foundation"
$evidenceFnd001Branch = "fnd/FND-001-evidence"
$primaryFnd002Branch = "fnd/FND-002-toolchain-bom"
$evidenceFnd002Branch = "fnd/FND-002-evidence"
$finalFnd002Branch = "fnd/FND-002-final-state"
$primaryFnd005Branch = "fnd/FND-005-requirements-traceability"
$evidenceFnd005Branch = "fnd/FND-005-evidence"
$primaryFnd006Branch = "fnd/FND-006-compliance-registers"
$evidenceFnd006Branch = "fnd/FND-006-evidence"
$primaryFnd009Branch = "fnd/FND-009-adr-governance"
$evidenceFnd009Branch = "fnd/FND-009-evidence"
$finalFnd009Branch = "fnd/FND-009-final-state"
$primaryFnd011Branch = "fnd/FND-011-release-manifest"
$evidenceFnd011Branch = "fnd/FND-011-evidence"
$finalFnd011Branch = "fnd/FND-011-final-state"
$prototypeStructuralMarkerRepairBranch = "governance/PROTO-ACT-001-EXECUTION-ENABLEMENT-001-repair"
$prototypeAdrMainStateRepairBranch = "governance/PROTO-ACT-001-ADR-MAIN-STATE-COMPATIBILITY-001"
$demoVerifierRepairBranch = "governance/DEMO-ACT-001-PRE-MERGE-VERIFIER-COMPATIBILITY-001"
$prototypeGovernanceBranches = @(
    "governance/solo-d0-prototype-exception",
    "governance/solo-d0-prototype-evidence",
    "governance/solo-d0-prototype-final",
    "governance/SOLO-D0-POLICY-AMENDMENT-001",
    "governance/SOLO-D0-POLICY-AMENDMENT-001-evidence",
    "governance/SOLO-D0-POLICY-AMENDMENT-001-final-state",
    "governance/PROTO-ACT-001-EXECUTION-ENABLEMENT-001",
    "governance/PROTO-ACT-001-EXECUTION-ENABLEMENT-001-evidence",
    "governance/PROTO-ACT-001-EXECUTION-ENABLEMENT-001-final-state",
    $prototypeStructuralMarkerRepairBranch,
    $prototypeAdrMainStateRepairBranch,
    $demoVerifierRepairBranch
)
$prototypePolicyAmendmentBranches = @(
    "governance/SOLO-D0-POLICY-AMENDMENT-001",
    "governance/SOLO-D0-POLICY-AMENDMENT-001-evidence",
    "governance/SOLO-D0-POLICY-AMENDMENT-001-final-state"
)
$prototypeExecutionEnablementBranches = @(
    "governance/PROTO-ACT-001-EXECUTION-ENABLEMENT-001",
    "governance/PROTO-ACT-001-EXECUTION-ENABLEMENT-001-evidence",
    "governance/PROTO-ACT-001-EXECUTION-ENABLEMENT-001-final-state"
)
$prototypeActivityImplementationBranch = "prototype/PROTO-ACT-001-implementation"
$prototypeActivityEvidenceBranch = "prototype/PROTO-ACT-001-evidence"
$prototypeActivityFinalStateBranch = "prototype/PROTO-ACT-001-final-state"
$prototypeActivityRepairBranch = "prototype/PROTO-ACT-001-post-merge-repair"
$prototypeActivityBranches = @(
    $prototypeActivityImplementationBranch,
    $prototypeActivityEvidenceBranch,
    $prototypeActivityFinalStateBranch,
    $prototypeActivityRepairBranch
)
$privateDemoGovernanceBranches = @(
    "governance/SOLO-D1-PRIVATE-DEMO-AMENDMENT-001-implementation",
    "governance/SOLO-D1-PRIVATE-DEMO-AMENDMENT-001-evidence",
    "governance/SOLO-D1-PRIVATE-DEMO-AMENDMENT-001-final-state"
)
$prototypeGovernanceBranches += $privateDemoGovernanceBranches
$privateDemoLifecycleGovernanceBranches = @($privateDemoGovernanceBranches) + @($demoVerifierRepairBranch)
$privateDemoImplementationBranch = "demo/DEMO-ACT-001-implementation"
$privateDemoEvidenceBranch = "demo/DEMO-ACT-001-evidence"
$privateDemoFinalStateBranch = "demo/DEMO-ACT-001-final-state"
$privateDemoRepairBranch = "demo/DEMO-ACT-001-post-merge-repair"
$privateDemoActivityBranches = @(
    $privateDemoImplementationBranch,
    $privateDemoEvidenceBranch,
    $privateDemoFinalStateBranch,
    $privateDemoRepairBranch
)
$repositoryRoot = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot "..\..")).Path
$exceptionPath = Join-Path $repositoryRoot "compliance\exceptions.yaml"
$buildStatePath = Join-Path $repositoryRoot "compliance\build-state.yaml"
$checkCount = 0
$ghExecutable = (Get-Command gh -ErrorAction SilentlyContinue).Source
if ([string]::IsNullOrWhiteSpace($ghExecutable)) {
    $standardGhPath = Join-Path $env:ProgramFiles "GitHub CLI\gh.exe"
    if (Test-Path -LiteralPath $standardGhPath) {
        $ghExecutable = $standardGhPath
        Set-Alias -Name gh -Value $ghExecutable -Scope Script
    }
}

function Assert-Condition {
    param(
        [bool]$Condition,
        [string]$Message
    )

    $script:checkCount += 1
    if (-not $Condition) {
        throw "Hosted Wave 0 check $script:checkCount failed: $Message"
    }
}

function Invoke-GhJson {
    param([string[]]$Arguments)

    $output = & gh @Arguments
    if ($LASTEXITCODE -ne 0) {
        throw "gh failed: gh $($Arguments -join ' ')"
    }
    return $output | ConvertFrom-Json
}

function Invoke-GhExpectedFailure {
    param([string[]]$Arguments)

    $previousErrorActionPreference = $ErrorActionPreference
    $ErrorActionPreference = "SilentlyContinue"
    $output = (& gh @Arguments 2>&1 | Out-String)
    $exitCode = $LASTEXITCODE
    $ErrorActionPreference = $previousErrorActionPreference
    return @{
        ExitCode = $exitCode
        Output = $output
    }
}

function Get-TaskIdForBranch {
    param([string]$Branch)

    if ($Branch -eq $primaryFnd001Branch -or $Branch -eq $evidenceFnd001Branch) {
        return "FND-001"
    }
    if ($Branch -eq $primaryFnd002Branch -or $Branch -eq $evidenceFnd002Branch -or $Branch -eq $finalFnd002Branch) {
        return "FND-002"
    }
    if ($Branch -eq $primaryFnd005Branch -or $Branch -eq $evidenceFnd005Branch) {
        return "FND-005"
    }
    if ($Branch -eq $primaryFnd006Branch -or $Branch -eq $evidenceFnd006Branch) {
        return "FND-006"
    }
    if ($Branch -eq $primaryFnd009Branch -or $Branch -eq $evidenceFnd009Branch -or $Branch -eq $finalFnd009Branch) {
        return "FND-009"
    }
    if ($Branch -eq $primaryFnd011Branch -or $Branch -eq $evidenceFnd011Branch -or $Branch -eq $finalFnd011Branch) {
        return "FND-011"
    }
    return $null
}

function Test-TaskBranchContext {
    param(
        [string]$ExpectedBranch,
        [string]$CurrentBranch,
        [string]$RecordedBranch,
        [string]$State,
        [string]$Owner,
        [bool]$Clean,
        [bool]$OriginMainAncestor,
        [bool]$NodeRemediation = $false
    )

    $activeTask = (
        -not [string]::IsNullOrWhiteSpace((Get-TaskIdForBranch $ExpectedBranch)) -and
        $CurrentBranch -eq $ExpectedBranch -and
        $RecordedBranch -eq $ExpectedBranch -and
        $State -eq "IN_PROGRESS" -and
        $Owner -eq $ownerPrincipal -and
        $Clean -and
        $OriginMainAncestor
    )
    $stagedFnd006Finalization = (
        $ExpectedBranch -eq $evidenceFnd006Branch -and
        $CurrentBranch -eq $evidenceFnd006Branch -and
        [string]::IsNullOrWhiteSpace($RecordedBranch) -and
        $State -eq "DONE_EVIDENCED" -and
        $Owner -eq $ownerPrincipal -and
        $Clean -and
        $OriginMainAncestor
    )
    $stagedFnd002Finalization = (
        $ExpectedBranch -eq $finalFnd002Branch -and
        $CurrentBranch -eq $finalFnd002Branch -and
        [string]::IsNullOrWhiteSpace($RecordedBranch) -and
        $State -eq "DONE_EVIDENCED" -and
        $Owner -eq $ownerPrincipal -and
        $Clean -and
        $OriginMainAncestor
    )
    $stagedFnd009Finalization = (
        $ExpectedBranch -eq $finalFnd009Branch -and
        $CurrentBranch -eq $finalFnd009Branch -and
        [string]::IsNullOrWhiteSpace($RecordedBranch) -and
        $State -eq "DONE_EVIDENCED" -and
        $Owner -eq $ownerPrincipal -and
        $Clean -and
        $OriginMainAncestor
    )
    $stagedFnd011Finalization = (
        $ExpectedBranch -eq $finalFnd011Branch -and
        $CurrentBranch -eq $finalFnd011Branch -and
        [string]::IsNullOrWhiteSpace($RecordedBranch) -and
        $State -eq "DONE_EVIDENCED" -and
        $Owner -eq $ownerPrincipal -and
        $Clean -and
        $OriginMainAncestor
    )
    $stagedNodeRemediation = (
        $NodeRemediation -and
        $ExpectedBranch -eq $primaryFnd002Branch -and
        $CurrentBranch -eq $primaryFnd002Branch -and
        [string]::IsNullOrWhiteSpace($RecordedBranch) -and
        $State -eq "DONE_EVIDENCED" -and
        $Owner -eq $ownerPrincipal -and
        $Clean -and
        $OriginMainAncestor
    )
    return $activeTask -or $stagedFnd002Finalization -or $stagedFnd006Finalization -or $stagedFnd009Finalization -or $stagedFnd011Finalization -or $stagedNodeRemediation
}

function Test-ExceptionContext {
    param(
        [string]$State,
        [string]$ExpiresAt,
        [bool]$Fnd004Started,
        [bool]$ProductionBoundaryViolated
    )

    return (
        $State -eq "APPROVED" -and
        [DateTimeOffset]::UtcNow -lt [DateTimeOffset]::Parse($ExpiresAt) -and
        -not $Fnd004Started -and
        -not $ProductionBoundaryViolated
    )
}

Assert-Condition ($SoloPrivateException.IsPresent) "the explicit solo-private exception switch is required"
Assert-Condition (
    @(
        -not [string]::IsNullOrWhiteSpace($ExpectedTaskBranch),
        -not [string]::IsNullOrWhiteSpace($ExpectedGovernanceBranch),
        -not [string]::IsNullOrWhiteSpace($ExpectedPrototypeBranch),
        -not [string]::IsNullOrWhiteSpace($ExpectedDemoBranch)
    ).Where({ $_ }).Count -le 1
) "task, governance, prototype, and demo branch modes are mutually exclusive"

if ($ContractSelfTest.IsPresent) {
    $negativeCount = 0
    Assert-Condition ([string]::IsNullOrWhiteSpace((Get-TaskIdForBranch "fnd/FND-001-arbitrary"))) "self-test rejects an arbitrary task branch"
    $negativeCount += 1
    Assert-Condition ([string]::IsNullOrWhiteSpace((Get-TaskIdForBranch "fnd/FND-005-arbitrary"))) "self-test rejects an arbitrary FND-005 branch"
    $negativeCount += 1
    Assert-Condition ((Get-TaskIdForBranch $primaryFnd005Branch) -eq "FND-005") "self-test accepts only the exact FND-005 primary branch"
    Assert-Condition ((Get-TaskIdForBranch $evidenceFnd005Branch) -eq "FND-005") "self-test accepts only the exact FND-005 evidence branch"
    Assert-Condition ([string]::IsNullOrWhiteSpace((Get-TaskIdForBranch "fnd/FND-002-arbitrary"))) "self-test rejects an arbitrary FND-002 branch"
    $negativeCount += 1
    Assert-Condition ((Get-TaskIdForBranch $primaryFnd002Branch) -eq "FND-002") "self-test accepts only the exact FND-002 primary branch"
    Assert-Condition ((Get-TaskIdForBranch $evidenceFnd002Branch) -eq "FND-002") "self-test accepts only the exact FND-002 evidence branch"
    Assert-Condition ((Get-TaskIdForBranch $finalFnd002Branch) -eq "FND-002") "self-test accepts only the exact FND-002 final-state branch"
    Assert-Condition ([string]::IsNullOrWhiteSpace((Get-TaskIdForBranch "fnd/FND-006-arbitrary"))) "self-test rejects an arbitrary FND-006 branch"
    $negativeCount += 1
    Assert-Condition ((Get-TaskIdForBranch $primaryFnd006Branch) -eq "FND-006") "self-test accepts only the exact FND-006 primary branch"
    Assert-Condition ((Get-TaskIdForBranch $evidenceFnd006Branch) -eq "FND-006") "self-test accepts only the exact FND-006 evidence branch"
    Assert-Condition ([string]::IsNullOrWhiteSpace((Get-TaskIdForBranch "fnd/FND-009-arbitrary"))) "self-test rejects an arbitrary FND-009 branch"
    $negativeCount += 1
    Assert-Condition ((Get-TaskIdForBranch $primaryFnd009Branch) -eq "FND-009") "self-test accepts only the exact FND-009 primary branch"
    Assert-Condition ((Get-TaskIdForBranch $evidenceFnd009Branch) -eq "FND-009") "self-test accepts only the exact FND-009 evidence branch"
    Assert-Condition ((Get-TaskIdForBranch $finalFnd009Branch) -eq "FND-009") "self-test accepts only the exact FND-009 final-state branch"
    Assert-Condition ([string]::IsNullOrWhiteSpace((Get-TaskIdForBranch "fnd/FND-011-arbitrary"))) "self-test rejects an arbitrary FND-011 branch"
    $negativeCount += 1
    Assert-Condition (-not ($prototypeGovernanceBranches -contains "governance/arbitrary")) "self-test rejects an arbitrary governance branch"
    $negativeCount += 1
    Assert-Condition ($prototypeGovernanceBranches -contains "governance/SOLO-D0-POLICY-AMENDMENT-001") "self-test accepts the exact policy-amendment implementation branch"
    Assert-Condition ($prototypeGovernanceBranches -contains "governance/SOLO-D0-POLICY-AMENDMENT-001-evidence") "self-test accepts the exact policy-amendment evidence branch"
    Assert-Condition ($prototypeGovernanceBranches -contains "governance/SOLO-D0-POLICY-AMENDMENT-001-final-state") "self-test accepts the exact policy-amendment final-state branch"
    Assert-Condition ($prototypeGovernanceBranches -contains "governance/PROTO-ACT-001-EXECUTION-ENABLEMENT-001") "self-test accepts the exact execution-enablement implementation branch"
    Assert-Condition ($prototypeGovernanceBranches -contains "governance/PROTO-ACT-001-EXECUTION-ENABLEMENT-001-evidence") "self-test accepts the exact execution-enablement evidence branch"
    Assert-Condition ($prototypeGovernanceBranches -contains "governance/PROTO-ACT-001-EXECUTION-ENABLEMENT-001-final-state") "self-test accepts the exact execution-enablement final-state branch"
    Assert-Condition ($prototypeGovernanceBranches -contains $prototypeStructuralMarkerRepairBranch) "self-test accepts the exact structural-marker repair branch"
    Assert-Condition ($prototypeGovernanceBranches -contains $prototypeAdrMainStateRepairBranch) "self-test accepts the exact ADR main-state repair branch"
    Assert-Condition ($prototypeGovernanceBranches -contains $demoVerifierRepairBranch) "self-test accepts the exact DEMO verifier repair branch"
    Assert-Condition ($prototypeGovernanceBranches -contains "governance/SOLO-D1-PRIVATE-DEMO-AMENDMENT-001-implementation") "self-test accepts the exact D1 amendment implementation branch"
    Assert-Condition ($prototypeGovernanceBranches -contains "governance/SOLO-D1-PRIVATE-DEMO-AMENDMENT-001-evidence") "self-test accepts the exact D1 amendment evidence branch"
    Assert-Condition ($prototypeGovernanceBranches -contains "governance/SOLO-D1-PRIVATE-DEMO-AMENDMENT-001-final-state") "self-test accepts the exact D1 amendment final-state branch"
    Assert-Condition (-not ($privateDemoActivityBranches -contains "demo/DEMO-ACT-001-arbitrary")) "self-test rejects an arbitrary private-demo branch"
    $negativeCount += 1
    Assert-Condition ($privateDemoActivityBranches -contains $privateDemoImplementationBranch) "self-test accepts the exact private-demo implementation branch"
    Assert-Condition ($privateDemoActivityBranches -contains $privateDemoEvidenceBranch) "self-test accepts the exact private-demo evidence branch"
    Assert-Condition ($privateDemoActivityBranches -contains $privateDemoFinalStateBranch) "self-test accepts the exact private-demo final-state branch"
    Assert-Condition ($privateDemoActivityBranches -contains $privateDemoRepairBranch) "self-test accepts the exact private-demo repair branch"
    Assert-Condition (-not ($prototypeActivityBranches -contains "prototype/PROTO-ACT-001-arbitrary")) "self-test rejects an arbitrary prototype branch"
    $negativeCount += 1
    Assert-Condition ($prototypeActivityBranches -contains $prototypeActivityImplementationBranch) "self-test accepts the exact prototype implementation branch"
    Assert-Condition ($prototypeActivityBranches -contains $prototypeActivityEvidenceBranch) "self-test accepts the exact prototype evidence branch"
    Assert-Condition ($prototypeActivityBranches -contains $prototypeActivityFinalStateBranch) "self-test accepts the exact prototype final-state branch"
    Assert-Condition ($prototypeActivityBranches -contains $prototypeActivityRepairBranch) "self-test accepts the exact bounded prototype repair branch"
    Assert-Condition ((Get-TaskIdForBranch $primaryFnd011Branch) -eq "FND-011") "self-test accepts only the exact FND-011 primary branch"
    Assert-Condition ((Get-TaskIdForBranch $evidenceFnd011Branch) -eq "FND-011") "self-test accepts only the exact FND-011 evidence branch"
    Assert-Condition ((Get-TaskIdForBranch $finalFnd011Branch) -eq "FND-011") "self-test accepts only the exact FND-011 final-state branch"
    Assert-Condition (Test-TaskBranchContext `
        -ExpectedBranch $finalFnd009Branch `
        -CurrentBranch $finalFnd009Branch `
        -RecordedBranch $null `
        -State "DONE_EVIDENCED" `
        -Owner $ownerPrincipal `
        -Clean $true `
        -OriginMainAncestor $true) "self-test accepts only the exact staged FND-009 finalization"
    Assert-Condition (Test-TaskBranchContext `
        -ExpectedBranch $evidenceFnd006Branch `
        -CurrentBranch $evidenceFnd006Branch `
        -RecordedBranch $null `
        -State "DONE_EVIDENCED" `
        -Owner $ownerPrincipal `
        -Clean $true `
        -OriginMainAncestor $true) "self-test accepts only the exact staged FND-006 finalization"
    Assert-Condition (-not (Test-TaskBranchContext `
        -ExpectedBranch $primaryFnd001Branch `
        -CurrentBranch $primaryFnd001Branch `
        -RecordedBranch $primaryFnd001Branch `
        -State "IN_PROGRESS" `
        -Owner $ownerPrincipal `
        -Clean $true `
        -OriginMainAncestor $false)) "self-test rejects a branch not descending from origin/main"
    $negativeCount += 1
    Assert-Condition (-not (Test-TaskBranchContext `
        -ExpectedBranch $primaryFnd001Branch `
        -CurrentBranch $primaryFnd001Branch `
        -RecordedBranch $evidenceFnd001Branch `
        -State "IN_PROGRESS" `
        -Owner $ownerPrincipal `
        -Clean $true `
        -OriginMainAncestor $true)) "self-test rejects a branch not recorded in build-state"
    $negativeCount += 1
    Assert-Condition (-not (Test-TaskBranchContext `
        -ExpectedBranch $primaryFnd001Branch `
        -CurrentBranch $primaryFnd001Branch `
        -RecordedBranch $primaryFnd001Branch `
        -State "IN_PROGRESS" `
        -Owner $ownerPrincipal `
        -Clean $false `
        -OriginMainAncestor $true)) "self-test rejects a dirty worktree"
    $negativeCount += 1
    Assert-Condition (-not (Test-ExceptionContext `
        -State "APPROVED" `
        -ExpiresAt "2000-01-01T00:00:00Z" `
        -Fnd004Started $false `
        -ProductionBoundaryViolated $false)) "self-test rejects an expired exception"
    $negativeCount += 1
    Assert-Condition (-not (Test-ExceptionContext `
        -State "SUPERSEDED" `
        -ExpiresAt "2999-01-01T00:00:00Z" `
        -Fnd004Started $false `
        -ProductionBoundaryViolated $false)) "self-test rejects a terminated exception"
    $negativeCount += 1
    Write-Output "PASS Hosted Wave 0 FND-001 contract self-test; FND-005/FND-006/FND-009 exact-branch extensions: $negativeCount negative cases."
    exit 0
}

Assert-Condition (-not [string]::IsNullOrWhiteSpace($ghExecutable)) "GitHub CLI is installed"

$authenticatedLogin = (& gh api user --jq .login).Trim()
Assert-Condition ($LASTEXITCODE -eq 0) "GitHub authentication query succeeds"
Assert-Condition ($authenticatedLogin -eq $expectedOwner) "gh is authenticated as mohsinfd"

$buildState = Get-Content -Raw -LiteralPath $buildStatePath | ConvertFrom-Json
$exceptionRegister = Get-Content -Raw -LiteralPath $exceptionPath | ConvertFrom-Json
$fnd001 = $buildState.work_packets.'FND-001'
$fnd002 = $buildState.work_packets.'FND-002'
$fnd005 = $buildState.work_packets.'FND-005'
$fnd006 = $buildState.work_packets.'FND-006'
$fnd009 = $buildState.work_packets.'FND-009'
$fnd011 = $buildState.work_packets.'FND-011'
$taskBranchMode = -not [string]::IsNullOrWhiteSpace($ExpectedTaskBranch)
$governanceBranchMode = -not [string]::IsNullOrWhiteSpace($ExpectedGovernanceBranch)
$prototypeBranchMode = -not [string]::IsNullOrWhiteSpace($ExpectedPrototypeBranch)
$demoBranchMode = -not [string]::IsNullOrWhiteSpace($ExpectedDemoBranch)
$branchMode = $taskBranchMode -or $governanceBranchMode -or $prototypeBranchMode -or $demoBranchMode
$branch = (git -C $repositoryRoot branch --show-current).Trim()
$branchReadSucceeded = $LASTEXITCODE -eq 0
$clean = -not [bool](git -C $repositoryRoot status --porcelain)
Assert-Condition ($branchReadSucceeded) "local branch can be read"
Assert-Condition ($clean) "local working tree is clean"

git -C $repositoryRoot fetch origin --prune
Assert-Condition ($LASTEXITCODE -eq 0) "origin fetch succeeds"
$localHead = (git -C $repositoryRoot rev-parse HEAD).Trim()
$remoteHead = (git -C $repositoryRoot rev-parse origin/main).Trim()

if ($taskBranchMode) {
    $taskId = Get-TaskIdForBranch $ExpectedTaskBranch
    Assert-Condition (-not [string]::IsNullOrWhiteSpace($taskId)) "expected task branch is one exact authorized FND branch"
    $taskRecord = if ($taskId -eq "FND-001") {
        $fnd001
    } elseif ($taskId -eq "FND-002") {
        $fnd002
    } elseif ($taskId -eq "FND-005") {
        $fnd005
    } elseif ($taskId -eq "FND-006") {
        $fnd006
    } elseif ($taskId -eq "FND-009") {
        $fnd009
    } else {
        $fnd011
    }
    Assert-Condition ($null -ne $taskRecord) "expected task has a build-state record"
    git -C $repositoryRoot merge-base --is-ancestor origin/main HEAD
    $originMainAncestor = $LASTEXITCODE -eq 0
    $nodeManifest = Get-Content -Raw -LiteralPath (Join-Path $repositoryRoot "config\toolchains\toolchain-manifest.json") | ConvertFrom-Json
    $nodeTool = @($nodeManifest.tools) | Where-Object { $_.id -eq "node" } | Select-Object -First 1
    $nodeException = @($exceptionRegister.exceptions) | Where-Object { $_.exception_id -eq "NODE-2026-07-PENDING-SECURITY-001" } | Select-Object -First 1
    $nodeRemediation = (
        $ExpectedTaskBranch -eq $primaryFnd002Branch -and
        $taskId -eq "FND-002" -and
        $nodeTool.version -eq "22.23.2" -and
        $null -eq $nodeTool.exception_id -and
        $nodeException.state -eq "CLOSED_REMEDIATED"
    )
    Assert-Condition (Test-TaskBranchContext `
        -ExpectedBranch $ExpectedTaskBranch `
        -CurrentBranch $branch `
        -RecordedBranch $taskRecord.branch `
        -State $taskRecord.state `
        -Owner $taskRecord.owner `
        -Clean $clean `
        -OriginMainAncestor $originMainAncestor `
        -NodeRemediation $nodeRemediation) "branch mode matches the exact recorded active or Node-remediation task context"
    if ($taskId -eq "FND-011") {
        $authorizationPath = Join-Path $repositoryRoot "qa\evidence\FND-011\TASK-AUTHORIZATION.md"
        $authorizationHash = (Get-FileHash -Algorithm SHA256 -LiteralPath $authorizationPath).Hash.ToLowerInvariant()
        Assert-Condition ($taskRecord.evidence -contains "https://github.com/mohsinfd/nyaya-saathi/issues/20") "FND-011 records its bounded issue"
        Assert-Condition ($taskRecord.evidence -contains "sha256:$authorizationHash#qa/evidence/FND-011/TASK-AUTHORIZATION.md") "FND-011 records the exact task-authorization digest"
        $releasePolicy = Get-Content -Raw -LiteralPath (Join-Path $repositoryRoot "release\release-policy.json") | ConvertFrom-Json
        Assert-Condition ($releasePolicy.policy_state -eq "foundation_deny_live") "FND-011 remote branch retains foundation-deny-live policy"
        Assert-Condition (-not $releasePolicy.current_state.approved_live_promotion_policy) "FND-011 remote branch has no approved live promotion policy"
    }
    $remoteTaskHead = (git -C $repositoryRoot rev-parse "origin/$ExpectedTaskBranch").Trim()
    Assert-Condition ($LASTEXITCODE -eq 0 -and $localHead -eq $remoteTaskHead) "local task branch equals its remote branch"
} elseif ($governanceBranchMode) {
    Assert-Condition ($prototypeGovernanceBranches -contains $ExpectedGovernanceBranch) "expected governance branch is one exact solo-D0 branch"
    Assert-Condition ($branch -eq $ExpectedGovernanceBranch) "current branch equals the expected governance branch"
    git -C $repositoryRoot merge-base --is-ancestor origin/main HEAD
    Assert-Condition ($LASTEXITCODE -eq 0) "origin/main is an ancestor of the governance branch"
    $remoteGovernanceHead = (git -C $repositoryRoot rev-parse "origin/$ExpectedGovernanceBranch").Trim()
    Assert-Condition ($LASTEXITCODE -eq 0 -and $localHead -eq $remoteGovernanceHead) "local governance branch equals its remote branch"
    $prototypeLane = Get-Content -Raw -LiteralPath (Join-Path $repositoryRoot "compliance\prototype-lane.yaml") | ConvertFrom-Json
    Assert-Condition ($prototypeLane.exception_id -eq "SOLO-D0-PROTOTYPE-EXCEPTION-001") "governance branch has the exact prototype exception"
    if ($privateDemoLifecycleGovernanceBranches -contains $ExpectedGovernanceBranch) {
        $completedPrototype = @($prototypeLane.activities) | Where-Object { $_.prototype_activity_id -eq "PROTO-ACT-001" } | Select-Object -First 1
        Assert-Condition ($prototypeLane.activity_count -eq 1 -and @($prototypeLane.activities).Count -eq 1) "D1 governance branch preserves exhausted D0 activity capacity"
        Assert-Condition ($completedPrototype.status -eq "done_evidenced" -and $null -eq $completedPrototype.branch) "D1 governance branch preserves completed PROTO-ACT-001"
    } else {
        Assert-Condition ($prototypeLane.activity_count -eq 0 -and @($prototypeLane.activities).Count -eq 0) "governance branch retains zero prototype activities"
    }
    Assert-Condition (@($prototypeLane.canonical_packets_completed).Count -eq 0 -and @($prototypeLane.gates_satisfied).Count -eq 0) "governance branch completes no canonical packet or gate"
    if ($privateDemoLifecycleGovernanceBranches -contains $ExpectedGovernanceBranch) {
        Assert-Condition ($prototypeLane.state -eq "ACTIVE_EVIDENCED") "D1 governance branches retain ACTIVE_EVIDENCED D0 lane state"
        $prototypePolicy = Get-Content -Raw -LiteralPath (Join-Path $repositoryRoot "qa\governance\prototype-policy.json") | ConvertFrom-Json
        $expectedPrivateDemoState = if (
            $ExpectedGovernanceBranch -like "*-final-state" -or
            $ExpectedGovernanceBranch -eq $demoVerifierRepairBranch
        ) { "DONE_EVIDENCED" } else { "IN_PROGRESS" }
        Assert-Condition ($prototypePolicy.private_demo_amendment.amendment_id -eq "SOLO-D1-PRIVATE-DEMO-AMENDMENT-001") "private-demo amendment identity is exact"
        Assert-Condition ($prototypePolicy.private_demo_amendment.state -eq $expectedPrivateDemoState) "private-demo amendment lifecycle matches the exact governance branch"
        Assert-Condition ($prototypeLane.private_demo.amendment_state -eq $expectedPrivateDemoState) "private-demo lane amendment lifecycle matches"
        Assert-Condition (
            $prototypeLane.private_demo.activity_state -eq "AUTHORIZED_NOT_STARTED" -and
            $prototypeLane.private_demo.activity_count -eq 0 -and
            $prototypeLane.private_demo.capacity.maximum -eq 1 -and
            $prototypeLane.private_demo.capacity.used -eq 0 -and
            $prototypeLane.private_demo.capacity.remaining -eq 1
        ) "D1 amendment branch retains unconsumed one-demo capacity"
    } elseif ($prototypePolicyAmendmentBranches -contains $ExpectedGovernanceBranch) {
        Assert-Condition ($prototypeLane.state -eq "ACTIVE_EVIDENCED") "policy-amendment governance branches retain ACTIVE_EVIDENCED lane state"
        $prototypePolicy = Get-Content -Raw -LiteralPath (Join-Path $repositoryRoot "qa\governance\prototype-policy.json") | ConvertFrom-Json
        $expectedAmendmentState = if ($ExpectedGovernanceBranch -eq "governance/SOLO-D0-POLICY-AMENDMENT-001") {
            "IMPLEMENTED_PENDING_EVIDENCE"
        } elseif ($ExpectedGovernanceBranch -eq "governance/SOLO-D0-POLICY-AMENDMENT-001-evidence") {
            "EVIDENCED_PENDING_FINAL"
        } else {
            "DONE_EVIDENCED"
        }
        Assert-Condition ($prototypePolicy.policy_amendment.amendment_id -eq "SOLO-D0-POLICY-AMENDMENT-001") "policy-amendment identity is exact"
        Assert-Condition ($prototypePolicy.policy_amendment.state -eq $expectedAmendmentState) "policy-amendment lifecycle matches the exact governance branch"
        Assert-Condition (
            $prototypeLane.activity_count -eq 0 -and
            @($prototypeLane.activities).Count -eq 0 -and
            $prototypePolicy.execution_state_projection.maximum_total_activities -eq 1 -and
            $prototypePolicy.execution_state_projection.maximum_features -eq 0
        ) "policy-amendment branch retains zero used activities and zero features"
    } elseif ($prototypeExecutionEnablementBranches -contains $ExpectedGovernanceBranch) {
        Assert-Condition ($prototypeLane.state -eq "ACTIVE_EVIDENCED") "execution-enablement governance branches retain ACTIVE_EVIDENCED lane state"
        $prototypePolicy = Get-Content -Raw -LiteralPath (Join-Path $repositoryRoot "qa\governance\prototype-policy.json") | ConvertFrom-Json
        $expectedEnablementState = if ($ExpectedGovernanceBranch -eq "governance/PROTO-ACT-001-EXECUTION-ENABLEMENT-001") {
            "IMPLEMENTED_PENDING_EVIDENCE"
        } elseif ($ExpectedGovernanceBranch -eq "governance/PROTO-ACT-001-EXECUTION-ENABLEMENT-001-evidence") {
            "EVIDENCED_PENDING_FINAL"
        } else {
            "DONE_EVIDENCED"
        }
        Assert-Condition ($prototypePolicy.execution_enablement.amendment_id -eq "PROTO-ACT-001-EXECUTION-ENABLEMENT-001") "execution-enablement identity is exact"
        Assert-Condition ($prototypePolicy.execution_enablement.state -eq $expectedEnablementState) "execution-enablement lifecycle matches the exact governance branch"
        Assert-Condition (
            $prototypeLane.activity_count -eq 0 -and
            @($prototypeLane.activities).Count -eq 0 -and
            $prototypePolicy.execution_state_projection.maximum_total_activities -eq 1 -and
            $prototypePolicy.execution_state_projection.maximum_features -eq 0
        ) "execution-enablement branch retains zero used activities and zero features"
    } elseif ($ExpectedGovernanceBranch -eq $prototypeStructuralMarkerRepairBranch) {
        Assert-Condition ($prototypeLane.state -eq "ACTIVE_EVIDENCED") "structural-marker repair retains ACTIVE_EVIDENCED lane state"
        $prototypePolicy = Get-Content -Raw -LiteralPath (Join-Path $repositoryRoot "qa\governance\prototype-policy.json") | ConvertFrom-Json
        Assert-Condition ($prototypePolicy.execution_enablement.state -eq "DONE_EVIDENCED") "structural-marker repair retains completed execution enablement"
        Assert-Condition (
            $prototypePolicy.execution_state_projection.maximum_total_activities -eq 1 -and
            $prototypePolicy.execution_state_projection.maximum_features -eq 0
        ) "structural-marker repair retains one activity and zero feature capacity"
    } elseif ($ExpectedGovernanceBranch -eq $prototypeAdrMainStateRepairBranch) {
        Assert-Condition ($prototypeLane.state -eq "ACTIVE_EVIDENCED") "ADR main-state repair retains ACTIVE_EVIDENCED lane state"
        $prototypePolicy = Get-Content -Raw -LiteralPath (Join-Path $repositoryRoot "qa\governance\prototype-policy.json") | ConvertFrom-Json
        Assert-Condition ($prototypePolicy.execution_enablement.state -eq "DONE_EVIDENCED") "ADR main-state repair retains completed execution enablement"
        Assert-Condition (
            $prototypeLane.activity_count -eq 0 -and
            @($prototypeLane.activities).Count -eq 0 -and
            $prototypePolicy.execution_state_projection.maximum_total_activities -eq 1 -and
            $prototypePolicy.execution_state_projection.maximum_features -eq 0
        ) "ADR main-state repair retains zero activities and zero feature capacity"
    } elseif ($ExpectedGovernanceBranch -eq "governance/solo-d0-prototype-final") {
        Assert-Condition ($prototypeLane.state -eq "ACTIVE_EVIDENCED") "final governance branch stages ACTIVE_EVIDENCED"
    } else {
        Assert-Condition ($prototypeLane.state -eq "APPROVED") "implementation/evidence governance branch retains APPROVED staging state"
    }
} elseif ($prototypeBranchMode) {
    Assert-Condition ($prototypeActivityBranches -contains $ExpectedPrototypeBranch) "expected prototype branch is one exact PROTO-ACT-001 branch"
    Assert-Condition ($branch -eq $ExpectedPrototypeBranch) "current branch equals the expected prototype branch"
    git -C $repositoryRoot merge-base --is-ancestor origin/main HEAD
    Assert-Condition ($LASTEXITCODE -eq 0) "origin/main is an ancestor of the prototype branch"
    $remotePrototypeHead = (git -C $repositoryRoot rev-parse "origin/$ExpectedPrototypeBranch").Trim()
    Assert-Condition ($LASTEXITCODE -eq 0 -and $localHead -eq $remotePrototypeHead) "local prototype branch equals its remote branch"
    $prototypeLane = Get-Content -Raw -LiteralPath (Join-Path $repositoryRoot "compliance\prototype-lane.yaml") | ConvertFrom-Json
    Assert-Condition ($prototypeLane.exception_id -eq "SOLO-D0-PROTOTYPE-EXCEPTION-001") "prototype branch has the exact prototype exception"
    Assert-Condition ($prototypeLane.activity_count -eq 1 -and @($prototypeLane.activities).Count -eq 1) "prototype branch contains exactly one lifetime activity"
    $prototypeActivity = @($prototypeLane.activities)[0]
    Assert-Condition ($prototypeActivity.prototype_activity_id -eq "PROTO-ACT-001") "prototype branch contains only PROTO-ACT-001"
    Assert-Condition ($prototypeActivity.owner_principal_id -eq $ownerPrincipal) "prototype activity has the exact owner principal"
    Assert-Condition (@($prototypeActivity.canonical_packets_completed).Count -eq 0 -and @($prototypeActivity.gates_satisfied).Count -eq 0) "prototype activity completes no canonical packet or gate"
    if ($ExpectedPrototypeBranch -eq $prototypeActivityImplementationBranch) {
        Assert-Condition ($prototypeActivity.status -eq "in_progress" -and $prototypeActivity.branch -eq $prototypeActivityImplementationBranch) "prototype implementation branch has the exact in-progress lifecycle"
    } elseif ($ExpectedPrototypeBranch -eq $prototypeActivityEvidenceBranch) {
        Assert-Condition ($prototypeActivity.status -eq "in_progress" -and $prototypeActivity.branch -eq $prototypeActivityEvidenceBranch) "prototype evidence branch has the exact in-progress lifecycle"
    } else {
        Assert-Condition ($prototypeActivity.status -eq "done_evidenced" -and $null -eq $prototypeActivity.branch) "prototype final or repair branch has the exact done-evidenced lifecycle"
        if ($ExpectedPrototypeBranch -eq $prototypeActivityRepairBranch) {
            $repairPaths = @(git -C $repositoryRoot diff --name-only origin/main...HEAD)
            Assert-Condition ($LASTEXITCODE -eq 0) "prototype repair branch changed paths can be read"
            $invalidRepairPaths = @($repairPaths | Where-Object {
                $_ -notlike "tools/*" -and $_ -notlike "qa/evidence/PROTO-ACT-001/*"
            })
            Assert-Condition ($invalidRepairPaths.Count -eq 0) "prototype repair branch is limited to verifier and PROTO-ACT-001 evidence paths"
        }
    }
} elseif ($demoBranchMode) {
    Assert-Condition ($privateDemoActivityBranches -contains $ExpectedDemoBranch) "expected demo branch is one exact DEMO-ACT-001 branch"
    Assert-Condition ($branch -eq $ExpectedDemoBranch) "current branch equals the expected demo branch"
    git -C $repositoryRoot merge-base --is-ancestor origin/main HEAD
    Assert-Condition ($LASTEXITCODE -eq 0) "origin/main is an ancestor of the demo branch"
    $remoteDemoHead = (git -C $repositoryRoot rev-parse "origin/$ExpectedDemoBranch").Trim()
    Assert-Condition ($LASTEXITCODE -eq 0 -and $localHead -eq $remoteDemoHead) "local demo branch equals its remote branch"
    $prototypeLane = Get-Content -Raw -LiteralPath (Join-Path $repositoryRoot "compliance\prototype-lane.yaml") | ConvertFrom-Json
    $prototypePolicy = Get-Content -Raw -LiteralPath (Join-Path $repositoryRoot "qa\governance\prototype-policy.json") | ConvertFrom-Json
    $demoException = @($exceptionRegister.exceptions) | Where-Object { $_.exception_id -eq "SOLO-D1-PRIVATE-DEMO-EXCEPTION-001" } | Select-Object -First 1
    Assert-Condition ($prototypePolicy.private_demo_amendment.state -eq "DONE_EVIDENCED") "demo branch requires completed amendment"
    Assert-Condition ($demoException.state -eq "ACTIVE_EVIDENCED") "demo branch requires active D1 exception"
    Assert-Condition ($prototypeLane.private_demo.capacity.maximum -eq 1 -and $prototypeLane.private_demo.capacity.used -eq 1 -and $prototypeLane.private_demo.capacity.remaining -eq 0) "demo branch has permanently consumed one-demo capacity"
    Assert-Condition ($prototypeLane.private_demo.activity_count -eq 1 -and @($prototypeLane.private_demo.activities).Count -eq 1) "demo branch contains exactly one activity"
    $demoActivity = @($prototypeLane.private_demo.activities)[0]
    Assert-Condition ($demoActivity.activity_id -eq "DEMO-ACT-001") "demo activity identity is exact"
    Assert-Condition (@($demoActivity.permissions).Count -eq 0 -and $demoActivity.runtime_egress -eq "deny_all" -and $demoActivity.persistence -eq "deny_all") "demo activity has zero permissions, network, and persistence"
    Assert-Condition (@($demoActivity.canonical_packets_completed).Count -eq 0 -and @($demoActivity.gates_satisfied).Count -eq 0 -and -not $demoActivity.release_eligible) "demo activity completes no packet, gate, or release"
    if ($ExpectedDemoBranch -eq $privateDemoImplementationBranch) {
        Assert-Condition ($demoActivity.status -eq "IN_PROGRESS" -and $demoActivity.branch -eq $privateDemoImplementationBranch) "demo implementation lifecycle is exact"
    } elseif ($ExpectedDemoBranch -eq $privateDemoEvidenceBranch) {
        Assert-Condition ($demoActivity.status -eq "IN_PROGRESS" -and $demoActivity.branch -eq $privateDemoEvidenceBranch) "demo evidence lifecycle is exact"
    } else {
        Assert-Condition ($demoActivity.status -eq "DONE_EVIDENCED" -and $null -eq $demoActivity.branch) "demo final or repair lifecycle is exact"
    }
} else {
    Assert-Condition ($branch -eq "main") "local branch is main"
    Assert-Condition ($localHead -eq $remoteHead) "local main equals origin/main"
    Assert-Condition (
        $fnd001.state -eq "DONE_EVIDENCED" -and
        $fnd001.owner -eq $ownerPrincipal -and
        $null -eq $fnd001.branch
    ) "main mode retains DONE_EVIDENCED FND-001"
    Assert-Condition (
        ($fnd002.state -eq "IN_PROGRESS" -and $fnd002.owner -eq $ownerPrincipal -and $fnd002.branch -in @($primaryFnd002Branch, $evidenceFnd002Branch, $finalFnd002Branch)) -or
        ($fnd002.state -eq "DONE_EVIDENCED" -and $fnd002.owner -eq $ownerPrincipal -and $null -eq $fnd002.branch)
    ) "main mode has a valid IN_PROGRESS or DONE_EVIDENCED FND-002 lifecycle"
    Assert-Condition (
        ($fnd005.state -eq "READY" -and $null -eq $fnd005.owner -and $null -eq $fnd005.branch) -or
        ($fnd005.state -eq "DONE_EVIDENCED" -and $fnd005.owner -eq $ownerPrincipal -and $null -eq $fnd005.branch)
    ) "main mode has a valid READY or DONE_EVIDENCED FND-005 lifecycle"
    Assert-Condition (
        ($fnd006.state -eq "READY" -and $null -eq $fnd006.owner -and $null -eq $fnd006.branch) -or
        ($fnd006.state -eq "DONE_EVIDENCED" -and $fnd006.owner -eq $ownerPrincipal -and $null -eq $fnd006.branch)
    ) "main mode has a valid READY or DONE_EVIDENCED FND-006 lifecycle"
    Assert-Condition (
        ($fnd009.state -eq "READY" -and $null -eq $fnd009.owner -and $null -eq $fnd009.branch) -or
        ($fnd009.state -eq "DONE_EVIDENCED" -and $fnd009.owner -eq $ownerPrincipal -and $null -eq $fnd009.branch)
    ) "main mode has a valid READY or DONE_EVIDENCED FND-009 lifecycle"
    Assert-Condition (
        ($fnd011.state -eq "READY" -and $null -eq $fnd011.owner -and $null -eq $fnd011.branch) -or
        ($fnd011.state -eq "DONE_EVIDENCED" -and $fnd011.owner -eq $ownerPrincipal -and $null -eq $fnd011.branch)
    ) "main mode has a valid READY or DONE_EVIDENCED FND-011 lifecycle"
}

foreach ($requiredCommit in @(
    "0a60495b4b4a95ff42632437032ff7ced855e753",
    "2a68646fb48a5eff306b9a1c6fc118e2287d226e",
    "7d550e49c3ee990fbc5cb1910207e7c8e7f24cae"
)) {
    git -C $repositoryRoot merge-base --is-ancestor $requiredCommit origin/main
    Assert-Condition ($LASTEXITCODE -eq 0) "required commit remains in origin/main: $requiredCommit"
}

$repository = Invoke-GhJson @(
    "repo", "view", $repositoryFullName,
    "--json", "nameWithOwner,visibility,defaultBranchRef,url"
)
Assert-Condition ($repository.nameWithOwner -eq $repositoryFullName) "repository identity matches"
Assert-Condition ($repository.visibility -eq "PRIVATE") "repository remains private"
Assert-Condition ($repository.defaultBranchRef.name -eq "main") "default branch is main"

$mainBranch = Invoke-GhJson @("api", "repos/$repositoryFullName/branches/main")
Assert-Condition (-not $mainBranch.protected) "branch protection is not falsely claimed"

$protectionFailure = Invoke-GhExpectedFailure @(
    "api", "repos/$repositoryFullName/branches/main/protection"
)
Assert-Condition ($protectionFailure.ExitCode -ne 0) "private branch-protection API remains unavailable"
Assert-Condition ($protectionFailure.Output -match "Upgrade to GitHub Pro") "branch-protection failure is the known plan limit"

$rulesetFailure = Invoke-GhExpectedFailure @(
    "api", "repos/$repositoryFullName/rulesets"
)
Assert-Condition ($rulesetFailure.ExitCode -ne 0) "private rulesets API remains unavailable"
Assert-Condition ($rulesetFailure.Output -match "Upgrade to GitHub Pro") "ruleset failure is the known plan limit"

$collaborators = @(Invoke-GhJson @(
    "api", "repos/$repositoryFullName/collaborators?affiliation=all"
))
Assert-Condition ($collaborators.Count -eq 1) "there is exactly one repository collaborator"
Assert-Condition ($collaborators[0].login -eq $expectedOwner) "the sole collaborator is mohsinfd"

$codeownersApiPath = "repos/$repositoryFullName/contents/.github/CODEOWNERS"
if ($branchMode) {
    $expectedBranchRef = if ($taskBranchMode) {
        $ExpectedTaskBranch
    } elseif ($governanceBranchMode) {
        $ExpectedGovernanceBranch
    } elseif ($prototypeBranchMode) {
        $ExpectedPrototypeBranch
    } else {
        $ExpectedDemoBranch
    }
    $codeownersApiPath = "$codeownersApiPath`?ref=$expectedBranchRef"
}
$remoteCodeowners = Invoke-GhJson @("api", $codeownersApiPath)
$localCodeownersBlob = (git -C $repositoryRoot hash-object ".github/CODEOWNERS").Trim()
Assert-Condition ($remoteCodeowners.sha -eq $localCodeownersBlob) "remote CODEOWNERS matches the verified local file"

$workflows = Invoke-GhJson @("api", "repos/$repositoryFullName/actions/workflows")
Assert-Condition ($workflows.total_count -eq 0) "FND-004 and GitHub Actions workflows are absent"

$environments = Invoke-GhJson @("api", "repos/$repositoryFullName/environments")
Assert-Condition ($environments.total_count -eq 0) "deployment environments are absent"

$actionSecrets = Invoke-GhJson @("api", "repos/$repositoryFullName/actions/secrets")
Assert-Condition ($actionSecrets.total_count -eq 0) "repository Actions secrets are absent"

$deployKeyCount = Invoke-GhJson @(
    "api", "repos/$repositoryFullName/keys", "--jq", "length"
)
Assert-Condition ($deployKeyCount -eq 0) "repository deploy keys are absent"

$deploymentCount = Invoke-GhJson @(
    "api", "repos/$repositoryFullName/deployments", "--jq", "length"
)
Assert-Condition ($deploymentCount -eq 0) "repository deployments are absent"

$releaseCount = Invoke-GhJson @(
    "api", "repos/$repositoryFullName/releases", "--jq", "length"
)
Assert-Condition ($releaseCount -eq 0) "repository releases and release artifacts are absent"

$exceptionRegister = Get-Content -Raw -LiteralPath $exceptionPath | ConvertFrom-Json
$exception = @($exceptionRegister.exceptions) |
    Where-Object { $_.exception_id -eq $exceptionId } |
    Select-Object -First 1
Assert-Condition ($null -ne $exception) "approved exception record exists"
Assert-Condition ($exception.state -eq "APPROVED") "exception state is APPROVED"
Assert-Condition ([DateTimeOffset]::UtcNow -lt [DateTimeOffset]::Parse($exception.expires_at)) "exception has not reached absolute expiry"
Assert-Condition ($exception.allowed_work_packets -contains "FND-005") "FND-005 is allowed by the exception"
Assert-Condition ($exception.allowed_work_packets -contains "FND-006") "FND-006 is allowed by the exception"
Assert-Condition ($exception.allowed_work_packets -contains "FND-009") "FND-009 is allowed by the exception"
Assert-Condition ($exception.allowed_work_packets -contains "FND-011") "FND-011 is allowed by the exception"
Assert-Condition (-not ($exception.allowed_work_packets -contains "FND-004")) "FND-004 is not allowed"
Assert-Condition ($exception.forbidden_work_packets -contains "FND-004") "FND-004 remains forbidden"
Assert-Condition (-not $exception.boundaries.force_push_allowed) "force-push remains procedurally forbidden"
Assert-Condition (-not $exception.boundaries.main_deletion_allowed) "main deletion remains procedurally forbidden"
Assert-Condition (-not $exception.boundaries.production_credentials_allowed) "production credentials remain forbidden"
Assert-Condition (-not $exception.boundaries.providers_allowed) "providers remain forbidden"
Assert-Condition (-not $exception.boundaries.deployments_allowed) "deployments remain forbidden"
Assert-Condition (-not $exception.boundaries.release_artifacts_allowed) "release artifacts remain forbidden"
$fnd004 = $buildState.work_packets.'FND-004'
$fnd004Started = $null -ne $fnd004 -and $fnd004.state -notin @("READY", "BLOCKED_EXTERNAL", "BLOCKED_SPEC")
$productionBoundaryViolated = (
    $actionSecrets.total_count -ne 0 -or
    $deployKeyCount -ne 0 -or
    $deploymentCount -ne 0 -or
    $releaseCount -ne 0 -or
    $workflows.total_count -ne 0
)
Assert-Condition (Test-ExceptionContext `
    -State $exception.state `
    -ExpiresAt $exception.expires_at `
    -Fnd004Started $fnd004Started `
    -ProductionBoundaryViolated $productionBoundaryViolated) "solo-private exception has not expired or terminated"

$prototypeException = @($exceptionRegister.exceptions) |
    Where-Object { $_.exception_id -eq "SOLO-D0-PROTOTYPE-EXCEPTION-001" } |
    Select-Object -First 1
Assert-Condition ($null -ne $prototypeException) "solo-D0 prototype exception exists"
Assert-Condition ($prototypeException.state -in @("APPROVED", "ACTIVE_EVIDENCED")) "solo-D0 prototype exception has an activation state"
Assert-Condition ([DateTimeOffset]::UtcNow -lt [DateTimeOffset]::Parse($prototypeException.expires_at)) "solo-D0 prototype exception has not expired"
Assert-Condition (@($prototypeException.termination_conditions).Count -eq 17) "solo-D0 prototype exception has all 17 termination conditions"
Assert-Condition (@($prototypeException.canonical_packets_completed).Count -eq 0) "solo-D0 prototype exception completes no canonical packet"
Assert-Condition (@($prototypeException.gates_satisfied).Count -eq 0) "solo-D0 prototype exception satisfies no gate"
Assert-Condition ($prototypeException.parent_exception_id -eq $exceptionId) "solo-D0 prototype exception depends on the active solo-private exception"

& node (Join-Path $repositoryRoot "tools\wave0\verify-wave0.mjs") --require-clean
Assert-Condition ($LASTEXITCODE -eq 0) "local Wave 0 verification passes cleanly"
& node (Join-Path $repositoryRoot "tools\prototype\verify-proto-act-001.mjs") --mode live --require-clean
Assert-Condition ($LASTEXITCODE -eq 0) "PROTO-ACT-001 policy-amendment verification passes cleanly"
& node (Join-Path $repositoryRoot "tools\prototype\verify-private-demo-lane.mjs") --mode live --require-clean
Assert-Condition ($LASTEXITCODE -eq 0) "SOLO-D1 private-demo verification passes cleanly"

$mode = if ($taskBranchMode) {
    "branch $ExpectedTaskBranch"
} elseif ($governanceBranchMode) {
    "governance branch $ExpectedGovernanceBranch"
} elseif ($prototypeBranchMode) {
    "prototype branch $ExpectedPrototypeBranch"
} elseif ($demoBranchMode) {
    "demo branch $ExpectedDemoBranch"
} else {
    "synchronized main"
}
Write-Output "PASS Hosted Wave 0 exception verification: $checkCount checks; $mode; private; one collaborator; no protection claim; no workflows, secrets, deployments, or releases."
