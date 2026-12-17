---
name: kubernetes
description: Production Kubernetes patterns covering declarative manifests, liveness/readiness/startup probes, resource requests and limits, non-root SecurityContext, PDB/HPA availability, and kubectl debugging. Use when writing or troubleshooting K8s workloads.
license: MIT
metadata:
  author: pluto
  version: "1.0.0"
  category: infra
---

# Kubernetes

Reliable, observable Kubernetes workload manifests and cluster debugging workflows built around zero-downtime rollouts and least privilege.

## When to Activate

- Authoring or reviewing `Deployment`, `StatefulSet`, `Service`, `Ingress`/`HTTPRoute`, `ConfigMap`, `HPA`, or Helm/Kustomize templates.
- Troubleshooting `CrashLoopBackOff`, `ImagePullBackOff`, `OOMKilled`, pending pods, or service routing failures.

## Core Invariants

1. **Probes & Graceful Shutdown**
   - Configure distinct `readinessProbe` (traffic gating, e.g., `/readyz`), `livenessProbe` (deadlock recovery, e.g., `/healthz`), and `startupProbe` for slow-boot apps—never point `livenessProbe` at downstream DB checks that cascade-restart healthy pods during a DB blip.
   - Set `terminationGracePeriodSeconds` and a `preStop` hook (`sleep 5`) when needed so endpoint removal finishes before the app stops accepting connections.
2. **Requests, Limits & Scheduling Resilience**
   - Always specify `resources.requests` (CPU and memory) on every container so the scheduler and HPA have accurate baselines.
   - Set memory `limits` thoughtfully (often equal to `requests` for predictable QoS) and avoid aggressive CPU `limits` that induce CFS throttling unless multi-tenant noisy-neighbor isolation requires them.
   - Pair production `Deployment`s (`replicas >= 2`) with a `PodDisruptionBudget` (`minAvailable` or `maxUnavailable`) and `topologySpreadConstraints` / pod anti-affinity across nodes/zones.
3. **Least-Privilege `securityContext`**
   - Enforce `runAsNonRoot: true`, `allowPrivilegeEscalation: false`, `readOnlyRootFilesystem: true` (with an explicit `emptyDir` mounted at `/tmp` if needed), and `capabilities: { drop: ["ALL"] }`.
   - Scope `ServiceAccount` RBAC (`Role` / `RoleBinding`) strictly to required resources and verbs; set `automountServiceAccountToken: false` on pods that do not talk to the Kubernetes API.
4. **Secrets & Deterministic Manifests**
   - Never commit raw `Secret` manifests with plaintext/base64 credentials to git—use External Secrets Operator, Sealed Secrets, or KMS-backed CSI drivers.
   - Pin immutable container image tags (SemVer or `@sha256:...`), never `:latest`.

## Anti-Patterns to Avoid

- **`kubectl edit` hotfixes on live clusters without updating git/Helm/Kustomize**: Causes configuration drift on the next deploy.
- **Single-replica critical services with no PDB**: Causes outages during routine node drains/upgrades.

## Verification Checklist

```bash
kubectl apply --dry-run=client -f <manifest.yaml>
kubectl rollout status deployment/<name> -n <ns>
kubectl get events -n <ns> --sort-by=.lastTimestamp
kubectl describe pod <pod> -n <ns>
```
