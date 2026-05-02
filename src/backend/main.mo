// main.mo
// Composition root for the Sales Prediction AI canister.
//
// This file ONLY:
//   1. Declares persistent state (salesData, trainingLog)
//   2. Wires that state into mixins via `include`
//
// No business logic belongs here — it all lives in lib/sales.mo
// and the public API lives in mixins/sales-api.mo.

import List     "mo:core/List";
import Types    "types/sales";
import SalesApi "mixins/sales-api";

actor {

  // ─── Persistent State ─────────────────────────────────────────────────────
  // Enhanced orthogonal persistence: state survives upgrades automatically.
  // No `stable` keyword required.

  // All uploaded and sample sales records live here.
  let salesData : List.List<Types.SaleRecord> = List.empty();

  // A log of every training run — used to answer getTrainingLogs() queries.
  let trainingLog : List.List<Types.TrainingResult> = List.empty();

  // ─── Mixin Wiring ─────────────────────────────────────────────────────────
  // Inject state slices into the API mixin so it can read/write them.

  include SalesApi(salesData, trainingLog);

};

