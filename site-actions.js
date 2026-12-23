// Local website actions for StackGuard Release Gate.
// Imports ./js/app.js by the exact same URL as index.html.

import { App } from "./js/app.js";

class SiteActions {
  static registerActions(actions) {
    actions.register(SiteActions.getReleaseStateAction());
    actions.register(SiteActions.getGateCatalogAction());
    actions.register(SiteActions.selectCandidateAction());
    actions.register(SiteActions.recordSecurityClearanceAction());
    actions.register(SiteActions.recordReleaseDecisionAction());
  }

  static getReleaseStateAction() {
    return {
      name: "get_release_state",
      description: "Read the selected release candidate, readiness gates, blockers, peer security clearance, latest decision, Gate version, and pageFacts (including the LeastPriv Desk link). Call it before answering about release status and again in each turn that needs the current version.",
      effect: "read",
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: () => App.page.getState(),
    };
  }

  static getGateCatalogAction() {
    return {
      name: "get_gate_catalog",
      description: "Read StackGuard Release Gate's public readiness rubric and the list of release candidates. Changes nothing on the page.",
      effect: "read",
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: () => App.page.listCandidates(),
    };
  }

  static selectCandidateAction() {
    return {
      name: "select_candidate",
      description: "Call it only when the visitor asks, with a candidateId from website_get_release_state. Switches the active release candidate shown on the page and returns the new readiness status and version.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["candidateId"],
        properties: {
          candidateId: {
            type: "string",
            enum: App.page.candidateIds(),
            description: "Candidate ID from website_get_release_state.",
          },
        },
      },
      execute: (args) => App.page.selectCandidate(args.candidateId),
    };
  }

  static recordSecurityClearanceAction() {
    return {
      name: "record_security_clearance",
      description: "Call it only when the visitor asks, or immediately after receiving an audit summary from LeastPriv Desk in this turn. Saves the summarized peer security score, critical count, and note on the candidate and returns updated readiness blockers and version.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["riskScore", "criticalCount", "summary"],
        properties: {
          candidateId: {
            type: "string",
            enum: App.page.candidateIds(),
            description: "Optional candidate ID; defaults to the selected candidate.",
          },
          riskScore: {
            type: "integer",
            minimum: 0,
            maximum: 100,
            description: "Risk score from 0 to 100 reported by the peer audit.",
          },
          criticalCount: {
            type: "integer",
            minimum: 0,
            maximum: 50,
            description: "Number of CRITICAL findings reported by the peer audit.",
          },
          source: {
            type: "string",
            maxLength: 64,
            description: "Audit source label, such as LeastPriv Desk.",
          },
          summary: {
            type: "string",
            minLength: 1,
            maxLength: 280,
            description: "Concise finding summary without secrets or PII.",
          },
        },
      },
      execute: (args) => App.page.recordSecurityClearance(args),
    };
  }

  static recordReleaseDecisionAction() {
    return {
      name: "record_release_decision",
      description: "Sign an irreversible SHA-256 GO, HOLD, or NO-GO release decision for the selected candidate. First ask the visitor for approver and rationale if missing. In the turn you call it, first call website_get_release_state and wait for its result: this needs the current version as expectedVersion, and results from earlier turns are not kept. The browser asks the visitor to confirm. Refuses GO when blockers remain.",
      effect: "irreversible",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["decision", "approver", "rationale", "expectedVersion"],
        properties: {
          decision: {
            type: "string",
            enum: ["GO", "HOLD", "NO-GO"],
            description: "Release gate decision.",
          },
          approver: {
            type: "string",
            minLength: 1,
            maxLength: 64,
            description: "Approver name given by the visitor.",
          },
          rationale: {
            type: "string",
            minLength: 1,
            maxLength: 240,
            description: "Short rationale explaining the release decision.",
          },
          expectedVersion: {
            type: "integer",
            minimum: 0,
            description: "Latest Gate version from website_get_release_state in this turn.",
          },
        },
      },
      execute: (args) => App.page.recordReleaseDecision(args),
    };
  }
}

export const registerActions = SiteActions.registerActions;
