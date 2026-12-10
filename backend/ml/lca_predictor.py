import os
import sys
import json
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestRegressor, GradientBoostingRegressor
from sklearn.preprocessing import LabelEncoder, StandardScaler

class ECOMINEPredictor:
    def __init__(self, csv_filename='../data/training_data_ml.csv'):
        # 1. Load training dataset using pandas read_csv
        base_dir = os.path.dirname(os.path.abspath(__file__))
        csv_path = os.path.join(base_dir, csv_filename)
        self.df = pd.read_csv(csv_path)

        # 2. Initialize encoders and feature scaler
        self.le_metal = LabelEncoder()
        self.le_route = LabelEncoder()
        self.le_proc = LabelEncoder()
        self.scaler = StandardScaler()
        
        # 3. Model storage and training
        self.models = {}
        self._train()

    def _train(self):
        # Encode categorical columns into integers
        m_enc = self.le_metal.fit_transform(self.df['metal'])
        r_enc = self.le_route.fit_transform(self.df['route'])
        p_enc = self.le_proc.fit_transform(self.df['proc_route'])

        # Combine features into matrix X
        X = np.column_stack([
            m_enc,
            r_enc,
            self.df['grid_factor'].values,
            self.df['ore_grade'].values,
            self.df['capacity_t'].values,
            p_enc
        ])
        
        # Normalize continuous features
        X_scaled = self.scaler.fit_transform(X)

        # Train Random Forest + Gradient Boosting for each target
        targets = ['energy_GJ', 'co2_kg', 'water_L']
        for target in targets:
            y = self.df[target].values
            rf = RandomForestRegressor(n_estimators=100, random_state=42)
            gb = GradientBoostingRegressor(n_estimators=100, random_state=42)
            rf.fit(X_scaled, y)
            gb.fit(X_scaled, y)
            self.models[target] = (rf, gb)

    def predict(self, metal_type, production_route, grid_factor,
                ore_grade, capacity, processing_route):
        # Convert input categories with fallback
        try:
            m_enc = self.le_metal.transform([metal_type])[0]
        except ValueError:
            m_enc = 0
            
        try:
            r_enc = self.le_route.transform([production_route])[0]
        except ValueError:
            r_enc = 0
            
        try:
            p_enc = self.le_proc.transform([processing_route])[0]
        except ValueError:
            p_enc = 0

        # Scale the single input sample
        X_input = self.scaler.transform([[m_enc, r_enc, grid_factor, ore_grade, capacity, p_enc]])

        results = {}
        for target, (rf, gb) in self.models.items():
            rf_pred = rf.predict(X_input)[0]
            gb_pred = gb.predict(X_input)[0]
            ensemble = (rf_pred * 0.5 + gb_pred * 0.5)

        
            tree_preds = [tree.predict(X_input)[0] for tree in rf.estimators_]
            std = float(np.std(tree_preds))
            ci_low = max(0.0, ensemble - 1.96 * std)
            ci_high = ensemble + 1.96 * std
            confidence = max(70.0, min(98.0, 100.0 - (std / max(1.0, ensemble) * 100.0)))

            results[target] = {
                'predicted': round(float(ensemble), 2),
                'ci_low': round(float(ci_low), 2),
                'ci_high': round(float(ci_high), 2),
                'confidence_pct': round(float(confidence), 1)
            }

        return results

# CLI execution: Called by Node.js child_process with JSON argument
if __name__ == '__main__':
    try:
        predictor = ECOMINEPredictor()
        if len(sys.argv) > 1:
            inputs = json.loads(sys.argv[1])
            result = predictor.predict(
                inputs.get('metalType', 'aluminum'),
                inputs.get('productionRoute', 'primary'),
                inputs.get('gridFactor', 0.716),
                inputs.get('oreGrade', 2.5),
                inputs.get('productionCapacity', 100000),
                inputs.get('processingRoute', 'pyrometallurgy')
            )
            print(json.dumps(result))
        else:
            print(json.dumps({"error": "No inputs provided"}))
    except Exception as e:
        print(json.dumps({"error": str(e)}))
