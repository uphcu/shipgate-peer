// Public release-readiness rubric and demo release candidates for StackGuard Release Gate.
// Zero DOM dependencies so bridge/bridge-actions.js can safely share the rubric with peers.

export const GATE_RUBRIC = {
  maxAllowedScoreForGo: 25,
  maxAllowedCriticalForGo: 0,
  requiredChecks: [
    { key: "ciPassed", label: "CI unit & integration suite passed" },
    { key: "rollbackReady", label: "Verified rollback artifact tagged" },
    { key: "backupVerified", label: "Pre-deploy backup verified" },
    { key: "peerAuditCleared", label: "Independent LeastPriv Desk security audit cleared" },
  ],
  decisions: ["GO", "HOLD", "NO-GO"],
};

export const RELEASE_CANDIDATES = [
  {
    id: "payments-api-v2.4",
    serviceName: "payments-api",
    version: "v2.4.0",
    environment: "production",
    configDomain: "iam",
    summary: "Payment processing API rollout introducing a new IAM deploy role.",
    peerQueryPreview: "Audit IAM risk for payments-api: Action *, iam:PassRole on *, public Principal *.",
    configSnippet: `{
  "Version": "2012-10-17",
  "Statement": [
    { "Sid": "DeployAll", "Effect": "Allow", "Action": "*", "Resource": "*" },
    { "Sid": "PassAny", "Effect": "Allow", "Action": "iam:PassRole", "Resource": "*" }
  ]
}`,
    gates: {
      ciPassed: true,
      rollbackReady: true,
      backupVerified: true,
    },
  },
  {
    id: "oci-analytics-node",
    serviceName: "oci-analytics-node",
    version: "v1.9.2",
    environment: "production",
    configDomain: "docker",
    summary: "OCI ARM64 analytics container stack update exposing Postgres and docker.sock.",
    peerQueryPreview: "Audit Docker Compose: privileged:true, docker.sock mount, port 5432:5432, latest tag.",
    configSnippet: `services:
  analytics:
    image: ghcr.io/demo/analytics:latest
    privileged: true
    volumes:
      - /var/run/docker.sock:/var/run/docker.sock
  postgres:
    image: postgres:latest
    ports:
      - "5432:5432"`,
    gates: {
      ciPassed: true,
      rollbackReady: false,
      backupVerified: true,
    },
  },
  {
    id: "hardened-edge-proxy",
    serviceName: "hardened-edge-proxy",
    version: "v3.1.0",
    environment: "production",
    configDomain: "firewall",
    summary: "Least-privilege edge proxy allowing only HTTPS 443 ingress and scoped egress.",
    peerQueryPreview: "Audit Firewall JSON: ingress tcp:443 from 0.0.0.0/0, egress tcp:443 only.",
    configSnippet: `{
  "groupName": "edge-proxy-hardened",
  "ingress": [
    { "protocol": "tcp", "fromPort": 443, "toPort": 443, "cidr": "0.0.0.0/0", "description": "Public HTTPS TLS" }
  ],
  "egress": [
    { "protocol": "tcp", "fromPort": 443, "toPort": 443, "cidr": "0.0.0.0/0", "description": "Upstream HTTPS only" }
  ]
}`,
    gates: {
      ciPassed: true,
      rollbackReady: true,
      backupVerified: true,
    },
  },
];

export class ReleaseCatalog {
  static getRubric() {
    return {
      maxAllowedScoreForGo: GATE_RUBRIC.maxAllowedScoreForGo,
      maxAllowedCriticalForGo: GATE_RUBRIC.maxAllowedCriticalForGo,
      requiredChecks: GATE_RUBRIC.requiredChecks.map((c) => ({ ...c })),
      decisions: [...GATE_RUBRIC.decisions],
    };
  }

  static listCandidates() {
    return RELEASE_CANDIDATES.map((c) => ({
      id: c.id,
      serviceName: c.serviceName,
      version: c.version,
      environment: c.environment,
      configDomain: c.configDomain,
      summary: c.summary,
      peerQueryPreview: c.peerQueryPreview,
      gates: { ...c.gates },
    }));
  }

  static candidateIds() {
    return RELEASE_CANDIDATES.map((c) => c.id);
  }

  static getCandidate(id) {
    const found = RELEASE_CANDIDATES.find((c) => c.id === id);
    if (!found) return null;
    return {
      ...found,
      gates: { ...found.gates },
    };
  }
}
