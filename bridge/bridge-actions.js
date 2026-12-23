// Stateless read-only action shared by StackGuard Release Gate with peer agent sites.
// Returns only the public readiness rubric and candidate list (zero visitor data).

import { ReleaseCatalog } from "../js/release-data.js";

class BridgeActions {
  static EVERY_SITE = ["*"];

  static registerActions(actions) {
    actions.register({
      name: "get_gate_catalog",
      description: "Read StackGuard Release Gate's public GO/HOLD/NO-GO readiness rubric and list of demo release candidates.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.EVERY_SITE,
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: () => ({
        ok: true,
        rubric: ReleaseCatalog.getRubric(),
        candidates: ReleaseCatalog.listCandidates(),
      }),
    });
  }
}

export const registerActions = BridgeActions.registerActions;
