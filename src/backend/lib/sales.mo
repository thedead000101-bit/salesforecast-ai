// lib/sales.mo
// Domain logic for the Sales Prediction AI system.
//
// This module contains all the pure business logic:
//   - Storing and querying sales records
//   - Running the statistical ML models (moving average, linear regression)
//   - Producing forecasts, stock alerts, and customer trends
//
// All functions take the relevant state as parameters (injected from main.mo).
// No public actor methods here - those live in mixins/sales-api.mo.

import List   "mo:core/List";
import Nat    "mo:core/Nat";
import Int    "mo:core/Int";
import Float  "mo:core/Float";
import Order  "mo:core/Order";
import Time   "mo:core/Time";
import Types  "../types/sales";

module {

  // ─── Type Aliases ──────────────────────────────────────────────────────────

  // Re-export domain types for callers who only import this lib module
  public type SaleRecord     = Types.SaleRecord;
  public type Forecast       = Types.Forecast;
  public type TrainingResult = Types.TrainingResult;
  public type StockAlert     = Types.StockAlert;
  public type CustomerTrend  = Types.CustomerTrend;

  // ─── Internal Helper ───────────────────────────────────────────────────────

  // Convert a Float to Text with `decimals` decimal places.
  // Motoko's Float.toText() gives many digits; this rounds to keep things readable.
  // For example: floatToText(12.3456, 1) → "12.3"
  func floatToText(f : Float, decimals : Nat) : Text {
    // Multiply by 10^decimals, round to nearest integer, then format.
    // Nat.pow(10, decimals) gives us the scale factor (e.g. 10^1 = 10, 10^2 = 100).
    // We then convert to Float using Nat.toFloat (not the deprecated Float.fromInt).
    let factor : Float = Nat.pow(10, decimals).toFloat();
    // Round by adding 0.5 before truncating (classic rounding trick)
    let rounded : Float = (f * factor + 0.5).toInt().toFloat();
    let scaled  = rounded / factor;
    // Use Motoko's built-in Float.toText for the final string
    scaled.toText();
  };

  // ─── Data Ingestion ────────────────────────────────────────────────────────

  // Stores a batch of incoming sales records into the persistent list.
  // Returns the number of records successfully stored.
  public func storeSalesRecords(
    salesData : List.List<SaleRecord>,
    records   : [SaleRecord],
  ) : Nat {
    // Loop through each record in the input array and add it to our persistent list.
    // 'Array.values' gives us an iterator (like a cursor) over the array elements.
    for (record in records.values()) {
      salesData.add(record);
    };
    // Return how many records we just stored so the caller gets feedback.
    records.size();
  };

  // Removes all stored sales records and resets training state.
  public func clearAllData(
    salesData   : List.List<SaleRecord>,
    trainingLog : List.List<TrainingResult>,
  ) : () {
    // List.clear() removes every element — this is an in-place operation.
    salesData.clear();
    trainingLog.clear();
  };

  // Returns a curated set of sample sales records for demo/testing purposes.
  public func buildSampleData() : [SaleRecord] {
    // Hardcoded demo dataset: 20 records across 5 products over ~90 days.
    // Revenue = quantity * a reasonable per-unit price.
    // inventory represents stock on hand at the time of the sale.
    [
      // --- Apple (price ~$2.50 / unit) ---
      { id = 1;  date = "2024-01-05"; productName = "Apple";  quantity = 120; revenue = 300.0;  inventory = 500 },
      { id = 2;  date = "2024-01-19"; productName = "Apple";  quantity = 135; revenue = 337.5;  inventory = 480 },
      { id = 3;  date = "2024-02-03"; productName = "Apple";  quantity = 150; revenue = 375.0;  inventory = 460 },
      { id = 4;  date = "2024-02-17"; productName = "Apple";  quantity = 160; revenue = 400.0;  inventory = 440 },
      // --- Banana (price ~$1.20 / unit) ---
      { id = 5;  date = "2024-01-07"; productName = "Banana"; quantity = 200; revenue = 240.0;  inventory = 600 },
      { id = 6;  date = "2024-01-21"; productName = "Banana"; quantity = 220; revenue = 264.0;  inventory = 570 },
      { id = 7;  date = "2024-02-05"; productName = "Banana"; quantity = 240; revenue = 288.0;  inventory = 540 },
      { id = 8;  date = "2024-02-19"; productName = "Banana"; quantity = 260; revenue = 312.0;  inventory = 510 },
      // --- Cherry (price ~$5.00 / unit) ---
      { id = 9;  date = "2024-01-10"; productName = "Cherry"; quantity = 50;  revenue = 250.0;  inventory = 200 },
      { id = 10; date = "2024-01-24"; productName = "Cherry"; quantity = 55;  revenue = 275.0;  inventory = 180 },
      { id = 11; date = "2024-02-08"; productName = "Cherry"; quantity = 60;  revenue = 300.0;  inventory = 160 },
      { id = 12; date = "2024-02-22"; productName = "Cherry"; quantity = 65;  revenue = 325.0;  inventory = 140 },
      // --- Mango (price ~$3.50 / unit) ---
      { id = 13; date = "2024-01-12"; productName = "Mango";  quantity = 80;  revenue = 280.0;  inventory = 300 },
      { id = 14; date = "2024-01-26"; productName = "Mango";  quantity = 90;  revenue = 315.0;  inventory = 275 },
      { id = 15; date = "2024-02-10"; productName = "Mango";  quantity = 100; revenue = 350.0;  inventory = 250 },
      { id = 16; date = "2024-02-24"; productName = "Mango";  quantity = 110; revenue = 385.0;  inventory = 220 },
      // --- Grapes (price ~$4.00 / unit) ---
      { id = 17; date = "2024-01-15"; productName = "Grapes"; quantity = 70;  revenue = 280.0;  inventory = 250 },
      { id = 18; date = "2024-01-29"; productName = "Grapes"; quantity = 75;  revenue = 300.0;  inventory = 230 },
      { id = 19; date = "2024-02-12"; productName = "Grapes"; quantity = 80;  revenue = 320.0;  inventory = 210 },
      { id = 20; date = "2024-02-26"; productName = "Grapes"; quantity = 85;  revenue = 340.0;  inventory = 185 },
    ];
  };

  // ─── ML Training ──────────────────────────────────────────────────────────

  // Trains the statistical model on the stored sales records.
  // Uses moving average for smoothing and linear regression for trend detection.
  // Returns a TrainingResult summarising accuracy and model details.
  public func trainModel(
    salesData   : List.List<SaleRecord>,
    trainingLog : List.List<TrainingResult>,
  ) : TrainingResult {
    // ── Step 1: Convert the list to an array so we can index into it easily.
    let records = salesData.toArray();
    let n = records.size();

    // ── Step 2: If there's no data we cannot train — return a sensible default.
    if (n == 0) {
      let empty : TrainingResult = {
        accuracy            = 0.0;
        dataPointsProcessed = 0;
        trainedAt           = 0;
        modelExplanation    = "No data available. Please upload sales records or load sample data first.";
      };
      return empty;
    };

    // ── Step 3: Collect every unique product name using a simple accumulator.
    // We build a plain array by checking membership manually — no Set needed.
    var productNames : [Text] = [];
    for (record in records.values()) {
      // Check if we have already seen this product name
      let alreadySeen = productNames.find(func(p : Text) : Bool { p == record.productName });
      // alreadySeen.isNull() = true when we haven't seen this product yet
      if (alreadySeen.isNull()) {
        // Not seen before — append it to our running list.
        productNames := productNames.concat([record.productName]);
      };
    };
    let numProducts = productNames.size();

    // ── Step 4: For each product compute average revenue (moving-average idea)
    //           and the linear-regression slope across its time-ordered records.
    //
    //   Linear regression basics:
    //     Given points (x₁,y₁) … (xₙ,yₙ) where xᵢ = record index (0-based)
    //     slope = (n*Σxᵢyᵢ − Σxᵢ*Σyᵢ) / (n*Σxᵢ² − (Σxᵢ)²)
    //
    //   A positive slope means sales are growing — good!
    //   A negative slope means sales are declining — a warning sign.

    var totalAbsError : Float  = 0.0;   // sum of |actual − predicted| for accuracy
    var totalActual   : Float  = 0.0;   // sum of all actual revenue values
    var productsSummary : Text = "";

    for (productName in productNames.values()) {
      // Filter records that belong to this product.
      let productRecords = records.filter(func(r : SaleRecord) : Bool {
        r.productName == productName
      });
      let m = productRecords.size();
      if (m == 0) {
        // Nothing to process for this product
      } else {
        // ── Compute moving average of revenue for this product.
        // We sum all revenue values, then divide by count to get the average.
        var sumRevenue : Float = 0.0;
        for (r in productRecords.values()) {
          sumRevenue := sumRevenue + r.revenue;
        };
        // m.toFloat() converts the Nat count to Float for division (avoids deprecated Float.fromInt)
        let avgRevenue = sumRevenue / m.toFloat();

        // ── Compute linear regression slope for revenue over time.
        //    x = record index (0, 1, 2, …),  y = revenue
        var sumX   : Float = 0.0;
        var sumY   : Float = 0.0;
        var sumXY  : Float = 0.0;
        var sumX2  : Float = 0.0;
        var idx    : Int   = 0;
        for (r in productRecords.values()) {
          // idx is Int; Int.toFloat() converts it to Float for regression math
          let x = idx.toFloat();
          let y = r.revenue;
          sumX  := sumX  + x;
          sumY  := sumY  + y;
          sumXY := sumXY + x * y;
          sumX2 := sumX2 + x * x;
          idx   := idx + 1;
        };
        // mF = number of records as a Float (needed for regression formula)
        let mF = m.toFloat();
        let denom = mF * sumX2 - sumX * sumX;
        // slope = (n*Σxy - Σx*Σy) / (n*Σx² - (Σx)²)
        let slope = if (denom == 0.0) { 0.0 } else { (mF * sumXY - sumX * sumY) / denom };

        // ── Predict the NEXT period's revenue = last known + slope.
        // productRecords is an array, so we use bracket indexing (not .at() which is List-only)
        let lastRevenue = productRecords[m - 1].revenue;

        // ── Accumulate absolute error for overall accuracy estimate.
        //    We compare the last actual value with a leave-one-out prediction
        //    (i.e., what the moving average without that last point gives).
        let prevAvg = if (m > 1) {
          // Leave-one-out average: sum minus last value, divided by (count - 1)
          // (m - 1).toFloat() converts the Nat to Float for division
          (sumRevenue - lastRevenue) / (m - 1 : Nat).toFloat();
        } else {
          avgRevenue;
        };
        let absErr = Float.abs(lastRevenue - prevAvg);
        totalAbsError := totalAbsError + absErr;
        totalActual   := totalActual   + lastRevenue;

        // ── Trend word for the summary
        let trend = if (slope > 5.0) {
          "growing"
        } else if (slope < -5.0) {
          "declining"
        } else {
          "stable"
        };

        // ── Append to the human-readable summary.
        productsSummary := productsSummary #
          productName # " (avg $" # floatToText(avgRevenue, 1) #
          ", trend: " # trend # "); ";
      };
    };

    // ── Step 5: Compute overall accuracy.
    //   accuracy = 100 * (1 - mean absolute percentage error)
    //   If totalActual is very small, clamp to avoid division by zero.
    let mape = if (totalActual < 0.001) {
      0.0
    } else {
      (totalAbsError / totalActual) * 100.0
    };
    // Clamp accuracy between 0 and 100.
    let rawAccuracy = 100.0 - mape;
    let accuracy    = if (rawAccuracy < 0.0) { 0.0 } else if (rawAccuracy > 100.0) { 100.0 } else { rawAccuracy };

    // ── Step 6: Build the explanation string.
    let explanation = "Trained on " # n.toText() # " records across " #
      numProducts.toText() # " products. " #
      "Used moving average for smoothing and linear regression for trend. " #
      "Products: " # productsSummary #
      "Estimated accuracy: " # floatToText(accuracy, 1) # "%";

    // ── Step 7: Build the result and append it to the training log.
    let result : TrainingResult = {
      accuracy            = accuracy;
      dataPointsProcessed = n;
      trainedAt           = Time.now();
      modelExplanation    = explanation;
    };
    trainingLog.add(result);
    result;
  };

  // ─── Forecasting ──────────────────────────────────────────────────────────

  // Generates per-product forecasts using the trained model.
  // Groups sales by product, applies moving average + linear regression,
  // then estimates next-period quantity and revenue with a confidence score.
  public func computeForecasts(salesData : List.List<SaleRecord>) : [Forecast] {
    // Convert the list to an array for easier indexed access.
    let records = salesData.toArray();

    // ── Step 1: Collect unique product names (same technique as trainModel).
    var productNames : [Text] = [];
    for (record in records.values()) {
      let alreadySeen = productNames.find(func(p : Text) : Bool { p == record.productName });
      // alreadySeen.isNull() = true means we haven't seen this product name yet
      if (alreadySeen.isNull()) {
        productNames := productNames.concat([record.productName]);
      };
    };

    // ── Step 2: For each product, forecast the next period.
    let forecasts = List.empty<Forecast>();

    for (productName in productNames.values()) {
      // Filter only this product's records.
      let productRecords = records.filter(func(r : SaleRecord) : Bool {
        r.productName == productName
      });
      let m = productRecords.size();

      if (m > 0) {
        // ── Compute moving average of quantity and revenue.
        // r.quantity is a Nat — convert each to Float via .toFloat() before adding
        var sumQty : Float = 0.0;
        var sumRev : Float = 0.0;
        for (r in productRecords.values()) {
          sumQty := sumQty + r.quantity.toFloat();
          sumRev := sumRev + r.revenue;
        };
        // m.toFloat() for safe Nat-to-Float division
        let avgQty = sumQty / m.toFloat();
        let avgRev = sumRev / m.toFloat();

        // ── Linear regression for QUANTITY over time.
        //    x = record index, y = quantity
        var sumX   : Float = 0.0;
        var sumYQ  : Float = 0.0;  // sum of quantity
        var sumYR  : Float = 0.0;  // sum of revenue
        var sumXYQ : Float = 0.0;  // sum of x*quantity
        var sumXYR : Float = 0.0;  // sum of x*revenue
        var sumX2  : Float = 0.0;
        var idx    : Int   = 0;
        for (r in productRecords.values()) {
          // Convert loop index (Int) and quantity (Nat) to Float for regression math
          let x = idx.toFloat();
          let yQ = r.quantity.toFloat();
          let yR = r.revenue;
          sumX   := sumX   + x;
          sumYQ  := sumYQ  + yQ;
          sumYR  := sumYR  + yR;
          sumXYQ := sumXYQ + x * yQ;
          sumXYR := sumXYR + x * yR;
          sumX2  := sumX2  + x * x;
          idx    := idx + 1;
        };
        // mF = number of records as Float for the regression denominator formula
        let mF   = m.toFloat();
        let denom = mF * sumX2 - sumX * sumX;
        // Linear regression slopes for quantity and revenue separately
        let slopeQ = if (denom == 0.0) { 0.0 } else { (mF * sumXYQ - sumX * sumYQ) / denom };
        let slopeR = if (denom == 0.0) { 0.0 } else { (mF * sumXYR - sumX * sumYR) / denom };

        // ── Predict next period = last known value + slope.
        //    The slope tells us how much each period adds (or removes).
        // productRecords is a plain array — use bracket indexing [m-1] (not .at() which is List-only)
        let lastQty = productRecords[m - 1].quantity.toFloat();
        let lastRev = productRecords[m - 1].revenue;
        var predictedQty = lastQty + slopeQ;
        var predictedRev = lastRev + slopeR;
        // Never predict negative values
        if (predictedQty < 0.0) { predictedQty := avgQty };
        if (predictedRev < 0.0) { predictedRev := avgRev };

        // ── Confidence score: more data → higher confidence.
        //    Formula: min(100, m * 10)  — plateaus at 100 for 10+ records.
        //    Also reduce confidence if variance is very high.
        // Nat.min ensures we cap at 100, then convert to Float for later math
        let baseConfidence = Nat.min(m * 10, 100).toFloat();
        // Variance = average of (actual - mean)² — measures spread of revenue values
        var varianceSum : Float = 0.0;
        for (r in productRecords.values()) {
          let diff = r.revenue - avgRev;
          varianceSum := varianceSum + diff * diff;
        };
        let variance = varianceSum / mF;
        // Coefficient of variation (CV) = stdDev / mean; lower CV = higher confidence
        let stdDev = Float.sqrt(variance);
        let cv     = if (avgRev < 0.001) { 0.0 } else { stdDev / avgRev };
        // Penalise high-variance data: subtract up to 30 points
        let variancePenalty = Float.min(cv * 30.0, 30.0);
        var confidence = baseConfidence - variancePenalty;
        if (confidence < 10.0) { confidence := 10.0 };

        let forecast : Forecast = {
          productName       = productName;
          predictedQuantity = predictedQty;
          predictedRevenue  = predictedRev;
          confidenceScore   = confidence;
        };
        forecasts.add(forecast);
      };
    };

    // Return as an immutable array
    forecasts.toArray();
  };

  // Returns the top N products ranked by predicted revenue (descending).
  public func topProducts(
    salesData : List.List<SaleRecord>,
    limit     : Nat,
  ) : [Forecast] {
    // Reuse computeForecasts to get all product forecasts.
    let all = computeForecasts(salesData);

    // Sort by predictedRevenue descending.
    // Array.sort is ascending by default, so we flip the comparison.
    let sorted = all.sort(func(a : Forecast, b : Forecast) : Order.Order {
      if (a.predictedRevenue > b.predictedRevenue) { #less }       // a before b
      else if (a.predictedRevenue < b.predictedRevenue) { #greater } // b before a
      else { #equal };
    });

    // Take only the first `limit` items.
    // take.toInt() converts Nat to Int (needed by sliceToArray which expects Int bounds)
    let take = Nat.min(limit, sorted.size());
    sorted.sliceToArray(0, take.toInt());
  };

  // ─── Alerts & Trends ──────────────────────────────────────────────────────

  // Identifies products where forecasted demand exceeds current inventory.
  // Returns an alert for each at-risk product with the shortage quantity.
  public func computeStockAlerts(salesData : List.List<SaleRecord>) : [StockAlert] {
    // Get the forecasted demand for each product.
    let forecasts = computeForecasts(salesData);
    let records   = salesData.toArray();
    let alerts    = List.empty<StockAlert>();

    for (forecast in forecasts.values()) {
      // Find the latest inventory level for this product by scanning backwards.
      // We pick the record with the highest id (most recent) for this product.
      var latestInventory : Nat = 0;
      var foundRecord     : Bool = false;

      // Iterate all records and keep the inventory from the one seen last
      // for this product (records are in insertion order).
      for (r in records.values()) {
        if (r.productName == forecast.productName) {
          latestInventory := r.inventory;
          foundRecord     := true;
        };
      };

      if (foundRecord) {
        // Convert inventory Nat to Float for comparison with the predicted Float quantity
        let invFloat = latestInventory.toFloat();
        // A shortage exists when the forecasted demand exceeds available stock.
        if (forecast.predictedQuantity > invFloat) {
          let shortage = forecast.predictedQuantity - invFloat;
          let alert : StockAlert = {
            productName      = forecast.productName;
            forecastedDemand = forecast.predictedQuantity;
            currentInventory = latestInventory;
            shortageQuantity = shortage;
          };
          alerts.add(alert);
        };
      };
    };

    alerts.toArray();
  };

  // Derives customer trend metrics from the sales history:
  // repeat customer rate and average order value, bucketed by date.
  public func computeCustomerTrends(salesData : List.List<SaleRecord>) : [CustomerTrend] {
    // We bucket records by calendar week (approximated by dividing the record
    // index by 7 and using the date of the first record in that bucket).
    //
    // "Repeat customer rate" is simulated as:
    //   (total orders in week) / (unique products seen in week)
    // A higher ratio means the same products are ordered repeatedly, which
    // is a proxy for repeat customers in this simplified model.
    //
    // "Average order value" = total revenue / number of orders in the week.

    let records = salesData.toArray();
    let n       = records.size();
    if (n == 0) { return [] };

    // Decide the bucket size: 7 records = 1 "week" bucket.
    let bucketSize : Nat = 7;
    let numBuckets : Nat = (n + bucketSize - 1) / bucketSize; // ceiling division

    let trends = List.empty<CustomerTrend>();

    var bucketIdx : Nat = 0;
    while (bucketIdx < numBuckets) {
      let start = bucketIdx * bucketSize;
      let end_  = Nat.min(start + bucketSize, n);   // exclusive end index

      // Collect records for this bucket.
      var totalOrders    : Nat   = 0;
      var totalRevenue   : Float = 0.0;
      var bucketDate     : Text  = "";
      var uniqueProducts : [Text] = [];

      var i = start;
      while (i < end_) {
        // records is a plain array — use bracket indexing records[i] (not .at() which is List-only)
        let r = records[i];
        totalOrders  := totalOrders + 1;
        totalRevenue := totalRevenue + r.revenue;
        // Save the date of the first record in this bucket.
        if (i == start) { bucketDate := r.date };
        // Track unique products in this bucket.
        let seen = uniqueProducts.find(func(p : Text) : Bool { p == r.productName });
        // seen.isNull() uses dot notation — same as Option.isNull(seen) but idiomatic
        if (seen.isNull()) {
          uniqueProducts := uniqueProducts.concat([r.productName]);
        };
        i := i + 1;
      };

      // repeatCustomerRate = orders / unique products  (clamped to 1.0)
      let uniqueCount = uniqueProducts.size();
      let repeatRate  = if (uniqueCount == 0) {
        0.0
      } else {
        // .toFloat() converts Nat to Float (replaces deprecated Float.fromInt)
        let ratio = totalOrders.toFloat() / uniqueCount.toFloat();
        // A ratio > 1 means the same products were ordered multiple times.
        // Normalise to [0, 1]: clamp at 1.0.
        if (ratio > 1.0) { 1.0 } else { ratio };
      };

      // Average order value = total revenue ÷ number of orders
      let avgOrderValue = if (totalOrders == 0) {
        0.0
      } else {
        // Use .toFloat() on the Nat totalOrders to avoid deprecated Float.fromInt
        totalRevenue / totalOrders.toFloat();
      };

      let trend : CustomerTrend = {
        repeatCustomerRate = repeatRate;
        avgOrderValue      = avgOrderValue;
        trendDate          = bucketDate;
      };
      trends.add(trend);

      bucketIdx := bucketIdx + 1;
    };

    trends.toArray();
  };

  // ─── Query Helpers ─────────────────────────────────────────────────────────

  // Returns the most recent training result, or a default if never trained.
  public func getLatestTrainingLog(trainingLog : List.List<TrainingResult>) : TrainingResult {
    // Try to get the last element of the training log.
    // List.last returns ?T — use a switch to handle the "no training yet" case.
    switch (trainingLog.last()) {
      case (?result) { result };
      case null {
        // Return a sensible default when the model has never been trained.
        {
          accuracy            = 0.0;
          dataPointsProcessed = 0;
          trainedAt           = 0;
          modelExplanation    = "Model has not been trained yet. Upload data or load sample data to get started.";
        };
      };
    };
  };

};
