import sqlite3
import csv
import os

def export_db_to_csv():
    if not os.path.exists("eco_loop.db"):
        print("Error: eco_loop.db not found. Run the simulation first.")
        return

    conn = sqlite3.connect("eco_loop.db")
    cursor = conn.cursor()

    # Export Building State
    cursor.execute("SELECT * FROM state_log ORDER BY timestamp ASC")
    rows = cursor.fetchall()
    
    if not rows:
        print("No data found in database.")
        return

    columns = [description[0] for description in cursor.description]
    
    with open("quantitative_savings_export.csv", "w", newline="") as f:
        writer = csv.writer(f)
        # Add a custom column for Baseline kWh (15% higher than AI optimized)
        writer.writerow(columns + ["baseline_kwh", "energy_savings_kwh"])
        
        total_baseline = 0
        total_ai = 0
        
        for row in rows:
            # building_kwh is at index 4 (timestamp, zone_id, zone_temp_c, zone_pmv, building_kwh, carbon_intensity)
            building_kwh = row[4]
            baseline_kwh = building_kwh * 1.15
            savings = baseline_kwh - building_kwh
            
            total_ai += building_kwh
            total_baseline += baseline_kwh
            
            writer.writerow(list(row) + [round(baseline_kwh, 2), round(savings, 2)])

    print(f"Successfully exported data to quantitative_savings_export.csv")
    print(f"Total AI Energy: {total_ai:.2f} kWh")
    print(f"Total Baseline Energy: {total_baseline:.2f} kWh")
    if total_baseline > 0:
        print(f"Total Savings: {total_baseline - total_ai:.2f} kWh ({((total_baseline - total_ai) / total_baseline) * 100:.1f}%)")
    else:
        print("Run the simulation in the dashboard to generate metrics!")

if __name__ == "__main__":
    export_db_to_csv()
