// StackGuard Release Gate page controller.
// Exports App.page so manual UI and site-actions.js share one state and validation layer.

import { ReleaseCatalog } from "./release-data.js";
import { ReleaseStore } from "./release-store.js";

class ReleaseGatePage {
  constructor() {
    this.store = new ReleaseStore();
    this.bindEvents();
    this.render();
  }

  getPageFacts() {
    const readText = (id) => document.getElementById(id)?.textContent?.trim() || "";
    const partnerLink = document.getElementById("partner-link");
    return {
      summary: readText("hero-summary"),
      partnerName: partnerLink?.textContent?.trim() || "LeastPriv Desk",
      partnerUrl: partnerLink?.href || "https://uphcu.github.io/leastpriv-desk/",
      unsupported: readText("fact-unsupported"),
    };
  }

  candidateIds() {
    return ReleaseCatalog.candidateIds();
  }

  getState() {
    return this.store.getState(this.getPageFacts());
  }

  listCandidates() {
    return {
      ok: true,
      rubric: ReleaseCatalog.getRubric(),
      candidates: ReleaseCatalog.listCandidates(),
    };
  }

  selectCandidate(candidateId) {
    this.clearErrors();
    const res = this.store.selectCandidate(candidateId);
    if (!res.ok) return res;
    this.render();
    return res;
  }

  recordSecurityClearance(args) {
    this.clearErrors();
    const res = this.store.recordSecurityClearance(args || {});
    if (!res.ok) return res;
    this.render();
    return res;
  }

  checkReleaseDecision(args) {
    return this.store.checkReleaseDecision(args);
  }

  async recordReleaseDecision(args) {
    this.clearErrors();
    const res = await this.store.recordReleaseDecision(args);
    if (!res.ok) return res;
    this.render();
    return res;
  }

  bindEvents() {
    for (const id of ReleaseCatalog.candidateIds()) {
      const btn = document.getElementById(`cand-${id}`);
      if (btn) {
        btn.addEventListener("click", () => {
          this.selectCandidate(id);
        });
      }
    }

    const clearanceForm = document.getElementById("clearance-form");
    if (clearanceForm) {
      clearanceForm.addEventListener("submit", (event) => {
        event.preventDefault();
        this.clearErrors();
        const scoreEl = document.getElementById("clearance-score");
        const critEl = document.getElementById("clearance-crit");
        const summaryEl = document.getElementById("clearance-summary");
        const res = this.recordSecurityClearance({
          candidateId: this.store.selectedId,
          riskScore: scoreEl ? Number(scoreEl.value) : 0,
          criticalCount: critEl ? Number(critEl.value) : 0,
          source: "LeastPriv Desk (manual entry)",
          summary: summaryEl ? summaryEl.value : "",
        });
        if (!res.ok) {
          this.showError("clearance-error", res.reason);
        }
      });
    }

    const decisionForm = document.getElementById("decision-form");
    if (decisionForm) {
      decisionForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        this.clearErrors();
        const decEl = document.getElementById("decision-select");
        const appEl = document.getElementById("decision-approver");
        const ratEl = document.getElementById("decision-rationale");
        const res = await this.recordReleaseDecision({
          decision: decEl ? decEl.value : "HOLD",
          approver: appEl ? appEl.value : "",
          rationale: ratEl ? ratEl.value : "",
          expectedVersion: this.store.version,
        });
        if (!res.ok) {
          this.showError("decision-error", res.reason);
          if (res.field === "approver" && appEl) appEl.focus();
          else if (res.field === "rationale" && ratEl) ratEl.focus();
          return;
        }
        if (ratEl) ratEl.value = "";
      });
    }
  }

  clearErrors() {
    for (const id of ["clearance-error", "decision-error"]) {
      const el = document.getElementById(id);
      if (el) {
        el.textContent = "";
        el.hidden = true;
      }
    }
  }

  showError(id, message) {
    const el = document.getElementById(id);
    if (el) {
      el.textContent = message;
      el.hidden = false;
    }
  }

  render() {
    const state = this.store.getState();
    const cand = state.selectedCandidate;
    const ready = state.readiness;

    for (const id of ReleaseCatalog.candidateIds()) {
      const btn = document.getElementById(`cand-${id}`);
      if (btn) btn.className = id === cand.id ? "cand-btn active" : "cand-btn";
    }

    const setText = (id, txt) => {
      const el = document.getElementById(id);
      if (el) el.textContent = txt;
    };

    setText("selected-title", `${cand.serviceName} ${cand.version}`);
    setText("selected-summary", cand.summary);
    setText("selected-domain", cand.configDomain.toUpperCase());
    setText("selected-snippet", cand.configSnippet);
    setText("peer-query-preview", cand.peerQueryPreview);
    setText("peer-query-length", `${cand.peerQueryPreview.length}/140 chars`);
    setText("gate-version-badge", `Gate v${state.version}`);

    const statusBadge = document.getElementById("metric-gate-status");
    if (statusBadge) {
      statusBadge.textContent = ready.readyForGo ? "READY" : "BLOCKED";
      statusBadge.className = ready.readyForGo ? "metric-value metric-go" : "metric-value metric-block";
    }
    setText("metric-blockers", `${ready.blockers.length} blocker(s)`);
    setText("metric-peer-score", state.clearance ? `${state.clearance.riskScore}/100` : "Pending");
    setText("metric-peer-crit", state.clearance ? `crit: ${state.clearance.criticalCount}` : "Ask LeastPriv Desk");
    setText("metric-decisions", String(state.decisionCount));

    const gateList = document.getElementById("gate-checklist");
    if (gateList) {
      gateList.replaceChildren();
      const rows = [
        ["CI Tests", ready.gates.ciPassed ? "PASS" : "FAIL", ready.gates.ciPassed],
        ["Rollback Ready", ready.gates.rollbackReady ? "PASS" : "FAIL", ready.gates.rollbackReady],
        ["Backup Verified", ready.gates.backupVerified ? "PASS" : "FAIL", ready.gates.backupVerified],
        [
          "Peer Audit (LeastPriv Desk)",
          ready.gates.peerAuditCleared
            ? "CLEARED"
            : (ready.gates.peerAuditPresent ? "BLOCKED" : "PENDING"),
          ready.gates.peerAuditCleared,
        ],
      ];
      for (const [label, status, ok] of rows) {
        const li = document.createElement("li");
        li.className = ok ? "gate-row ok" : "gate-row blocked";
        const name = document.createElement("span");
        name.textContent = label;
        const badge = document.createElement("strong");
        badge.textContent = status;
        li.append(name, badge);
        gateList.append(li);
      }
    }

    const blockerBox = document.getElementById("blockers-box");
    const blockerList = document.getElementById("blockers-list");
    if (blockerBox) blockerBox.hidden = ready.blockers.length === 0;
    if (blockerList) {
      blockerList.replaceChildren();
      for (const b of ready.blockers) {
        const li = document.createElement("li");
        li.textContent = b;
        blockerList.append(li);
      }
    }

    const decList = document.getElementById("decisions-list");
    setText("decision-count", String(state.decisionCount));
    if (decList) {
      decList.replaceChildren();
      if (this.store.decisions.length === 0) {
        const li = document.createElement("li");
        li.className = "decision-item";
        li.textContent = "No release decisions recorded yet.";
        decList.append(li);
      } else {
        for (const d of this.store.decisions) {
          const li = document.createElement("li");
          li.className = "decision-item";
          const head = document.createElement("strong");
          head.textContent = `${d.decisionId} · ${d.decision} — ${d.serviceName} ${d.releaseVersion} (by ${d.approver})`;
          const meta = document.createElement("div");
          meta.className = "decision-meta";
          meta.textContent = `${d.rationale} · SHA-256: ${d.sha256}`;
          li.append(head, meta);
          decList.append(li);
        }
      }
    }
  }
}

export class App {
  static page = new ReleaseGatePage();
}
