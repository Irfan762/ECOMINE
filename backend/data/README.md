# ECOMINE ML Training Dataset

## `training_data_ml.csv`
Used directly by `backend/ml/lca_predictor.py` (invoked by `backend/controllers/assessmentController.js` via `backend/utils/mlPredictorBridge.js`) to train the Random Forest and Gradient Boosting ensemble models for predicting LCA metrics (`energy_GJ`, `co2_kg`, `water_L`) with 95% confidence intervals.

### Columns
- `metal`: `aluminum`, `copper`, or `steel`
- `route`: `primary` or `recycled`
- `grid_factor`: CEA/regional electricity grid emission factor (`kg CO2e/kWh`)
- `ore_grade`: Mineral ore grade percentage (`%`)
- `capacity_t`: Annual production capacity (`tonnes/year`)
- `proc_route`: `pyrometallurgy`, `hydrometallurgy`, or `eaf`
- `energy_GJ`: Target specific energy demand (`GJ/tonne`)
- `co2_kg`: Target carbon footprint (`kg CO2e/tonne`)
- `water_L`: Target water consumption (`L/tonne`)
