// Versioned state store for StackGuard Release Gate.
// Tracks selected release candidate, cross-origin security clearance recorded from
// LeastPriv Desk, readiness policy checks, and SHA-256 signed GO/HOLD/NO-GO records.

import { GATE_RUBRIC, ReleaseCatalog } from "./release-data.js";

export class ReleaseStore {
  constructor() {
    this.version = 0;
    this.selectedId = "payments-api-v2.4";
    this.clearances = new Map(); // candidateId -> { source, riskScore, criticalCount, summary, recordedAt }
    this.decisions = [];
    this.latestDecision = null;
  }

  static async sha256Hex(text) {
    const data = new TextEncoder().encode(String(text));
    const digest = await globalThis.crypto.subtle.digest("SHA-256", data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }

  currentCandidate() {
    return ReleaseCatalog.getCandidate(this.selectedId);
  }

  getClearance(candidateId = this.selectedId) {
    const c = this.clearances.get(candidateId);
    return c ? { ...c } : null;
  }

  /**
   * Compute gate evaluation for a candidate.
   */
  evaluateReadiness(candidateId = this.selectedId) {
    const candidate = ReleaseCatalog.getCandidate(candidateId);
    if (!candidate) return null;
    const clearance = this.getClearance(candidateId);
    const peerAuditCleared = Boolean(
      clearance
      && clearance.riskScore <= GATE_RUBRIC.maxAllowedScoreForGo
      && clearance.criticalCount <= GATE_RUBRIC.maxAllowedCriticalForGo
    );

    const blockers = [];
    if (!candidate.gates.ciPassed) blockers.push("CI suite has not passed.");
    if (!candidate.gates.rollbackReady) blockers.push("Rollback artifact is not ready.");
    if (!candidate.gates.backupVerified) blockers.push("Pre-deploy backup is not verified.");
    if (!clearance) blockers.push("No peer security audit clearance recorded yet (consult LeastPriv Desk).");
    else if (!peerAuditCleared) {
      blockers.push(`Peer security audit blocked GO (risk ${clearance.riskScore}/100, critical=${clearance.criticalCount}; max allowed score=${GATE_RUBRIC.maxAllowedScoreForGo}, critical=${GATE_RUBRIC.maxAllowedCriticalForGo}).`);
    }

    return {
      readyForGo: blockers.length === 0,
      gates: {
        ...candidate.gates,
        peerAuditPresent: Boolean(clearance),
        peerAuditCleared,
      },
      blockers,
    };
  }

  getState(pageFacts = {}) {
    const candidate = this.currentCandidate();
    const clearance = this.getClearance(candidate.id);
    const readiness = this.evaluateReadiness(candidate.id);
    return {
      version: this.version,
      selectedCandidate: {
        ...candidate,
      },
      rubric: ReleaseCatalog.getRubric(),
      clearance,
      readiness,
      latestDecision: this.latestDecision ? {
        decisionId: this.latestDecision.decisionId,
        candidateId: this.latestDecision.candidateId,
        decision: this.latestDecision.decision,
        approver: this.latestDecision.approver,
        sha256: this.latestDecision.sha256,
        decidedAt: this.latestDecision.decidedAt,
      } : null,
      decisionCount: this.decisions.length,
      availableCandidates: ReleaseCatalog.listCandidates().map((c) => ({
        id: c.id,
        serviceName: c.serviceName,
        version: c.version,
        configDomain: c.configDomain,
      })),
      pageFacts,
    };
  }

  selectCandidate(candidateId) {
    const candidate = ReleaseCatalog.getCandidate(candidateId);
    if (!candidate) {
      return {
        ok: false,
        reason: `Unknown candidate "${candidateId}". Available: ${ReleaseCatalog.candidateIds().join(", ")}.`,
        field: "candidateId",
      };
    }
    this.selectedId = candidate.id;
    this.version += 1;
    return {
      ok: true,
      version: this.version,
      selectedId: this.selectedId,
      readiness: this.evaluateReadiness(this.selectedId),
    };
  }

  recordSecurityClearance({ candidateId, riskScore, criticalCount, source, summary }) {
    const targetId = candidateId || this.selectedId;
    const candidate = ReleaseCatalog.getCandidate(targetId);
    if (!candidate) {
      return {
        ok: false,
        reason: `Unknown candidate "${targetId}".`,
        field: "candidateId",
      };
    }
    const score = Number(riskScore);
    const crit = Number(criticalCount);
    if (!Number.isInteger(score) || score < 0 || score > 100) {
      return { ok: false, reason: "riskScore must be an integer between 0 and 100.", field: "riskScore" };
    }
    if (!Number.isInteger(crit) || crit < 0 || crit > 50) {
      return { ok: false, reason: "criticalCount must be an integer between 0 and 50.", field: "criticalCount" };
    }
    const note = String(summary || "").trim();
    if (!note || note.length > 280) {
      return { ok: false, reason: "Provide a concise summary (1 to 280 characters).", field: "summary" };
    }
    const record = {
      candidateId: candidate.id,
      source: String(source || "LeastPriv Desk").trim().slice(0, 64),
      riskScore: score,
      criticalCount: crit,
      summary: note,
      recordedAt: new Date().toISOString(),
    };
    this.clearances.set(candidate.id, record);
    this.version += 1;
    return {
      ok: true,
      version: this.version,
      clearance: { ...record },
      readiness: this.evaluateReadiness(candidate.id),
    };
  }

  /**
   * Read-only validation check called identically by site.js reviewDetails() AND recordReleaseDecision().
   */
  checkReleaseDecision(args) {
    const decision = String(args?.decision ?? "").trim().toUpperCase();
    const approver = String(args?.approver ?? "").trim();
    const rationale = String(args?.rationale ?? "").trim();
    const expectedVersion = args?.expectedVersion;

    if (!GATE_RUBRIC.decisions.includes(decision)) {
      return { ok: false, reason: `decision must be one of: ${GATE_RUBRIC.decisions.join(", ")}.`, field: "decision" };
    }
    if (!approver || approver.length > 64) {
      return { ok: false, reason: "Provide approver name (1 to 64 characters).", field: "approver" };
    }
    if (!rationale || rationale.length > 240) {
      return { ok: false, reason: "Provide a short rationale (1 to 240 characters).", field: "rationale" };
    }
    if (typeof expectedVersion !== "number" || !Number.isInteger(expectedVersion) || expectedVersion !== this.version) {
      return {
        ok: false,
        reason: `Release gate state changed (expectedVersion ${expectedVersion}, current version ${this.version}). Read release state again before signing.`,
        field: "expectedVersion",
      };
    }

    const candidate = this.currentCandidate();
    const readiness = this.evaluateReadiness(candidate.id);
    if (decision === "GO" && !readiness.readyForGo) {
      return {
        ok: false,
        reason: `Cannot approve GO for ${candidate.id}: ${readiness.blockers.join(" ")} Record HOLD or NO-GO instead.`,
        field: "decision",
      };
    }

    return {
      ok: true,
      candidateId: candidate.id,
      serviceName: candidate.serviceName,
      releaseVersion: candidate.version,
      decision,
      approver,
      rationale,
      blockerCount: readiness.blockers.length,
      blockers: readiness.blockers,
      clearance: this.getClearance(candidate.id),
    };
  }

  async recordReleaseDecision(args) {
    const check = this.checkReleaseDecision(args);
    if (!check.ok) return check;

    const decidedAt = new Date().toISOString();
    const decisionId = `SG-${String(this.decisions.length + 1).padStart(4, "0")}`;
    const payload = JSON.stringify({
      decisionId,
      candidateId: check.candidateId,
      decision: check.decision,
      approver: check.approver,
      rationale: check.rationale,
      clearance: check.clearance,
      decidedAt,
    });
    const sha256 = await ReleaseStore.sha256Hex(payload);

    const record = {
      decisionId,
      candidateId: check.candidateId,
      serviceName: check.serviceName,
      releaseVersion: check.releaseVersion,
      decision: check.decision,
      approver: check.approver,
      rationale: check.rationale,
      blockerCount: check.blockerCount,
      sha256,
      decidedAt,
    };

    this.decisions.unshift(record);
    this.latestDecision = record;
    this.version += 1;

    return {
      ok: true,
      version: this.version,
      decisionId,
      candidateId: record.candidateId,
      decision: record.decision,
      approver: record.approver,
      sha256Short: `${sha256.slice(0, 16)}…`,
      decidedAt,
    };
  }
}
