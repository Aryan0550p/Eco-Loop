import sqlite3
import os
from datetime import datetime
from typing import Dict, Any, List, Optional
import structlog
from dotenv import load_dotenv

load_dotenv()
logger = structlog.get_logger()

class MetricsDB:
    def __init__(self, db_url: str = None):
        if db_url is None:
            db_url = os.getenv("DATABASE_URL", "sqlite:///./eco_loop.db")
        
        self.db_path = db_url.replace("sqlite:///", "")
        self.init_db()

    def init_db(self):
        """Initializes the database schema."""
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        
        # Actions table logging what the agent did and why
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS action_log (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                timestamp TEXT NOT NULL,
                zone_id TEXT NOT NULL,
                ecm_id TEXT NOT NULL,
                params TEXT,
                reasoning_trace TEXT,
                safety_status TEXT,
                inference_time_ms REAL
            )
        ''')
        
        # State table logging building metrics over time
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS state_log (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                timestamp TEXT NOT NULL,
                zone_id TEXT NOT NULL,
                zone_temp_c REAL,
                zone_pmv REAL,
                building_kwh REAL,
                carbon_intensity REAL
            )
        ''')

        # Users table for JWT Auth
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                username TEXT UNIQUE NOT NULL,
                hashed_password TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
        ''')
        
        conn.commit()
        conn.close()
        logger.info("Database initialized", path=self.db_path)

    # --- Auth Methods ---
    def create_user(self, username: str, hashed_password: str) -> bool:
        try:
            conn = sqlite3.connect(self.db_path)
            cursor = conn.cursor()
            timestamp = datetime.utcnow().isoformat() + "Z"
            cursor.execute('INSERT INTO users (username, hashed_password, created_at) VALUES (?, ?, ?)', (username, hashed_password, timestamp))
            conn.commit()
            conn.close()
            return True
        except sqlite3.IntegrityError:
            return False
            
    def get_user(self, username: str) -> Optional[Dict[str, Any]]:
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        cursor.execute('SELECT id, username, hashed_password FROM users WHERE username = ?', (username,))
        row = cursor.fetchone()
        conn.close()
        if row:
            return {"id": row[0], "username": row[1], "hashed_password": row[2]}
        return None

    def clear_all(self):
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        cursor.execute('DELETE FROM action_log')
        cursor.execute('DELETE FROM state_log')
        # Reset autoincrement
        cursor.execute("DELETE FROM sqlite_sequence WHERE name='action_log'")
        cursor.execute("DELETE FROM sqlite_sequence WHERE name='state_log'")
        conn.commit()
        conn.close()

    # --- Agent/Metrics Methods ---
    def log_action(self, zone_id: str, ecm_id: str, params: Dict[str, Any], reasoning: str, safety_status: str, inference_time_ms: float = 0.0, timestamp: str = None):
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        
        if not timestamp:
            timestamp = datetime.utcnow().isoformat() + "Z"
            
        cursor.execute('''
            INSERT INTO action_log (timestamp, zone_id, ecm_id, params, reasoning_trace, safety_status, inference_time_ms)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        ''', (timestamp, zone_id, ecm_id, str(params), reasoning, safety_status, inference_time_ms))
        
        conn.commit()
        conn.close()

    def log_state(self, zone_id: str, temp: float, pmv: float, kwh: float, carbon: float, timestamp: str = None):
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        
        if not timestamp:
            timestamp = datetime.utcnow().isoformat() + "Z"
            
        cursor.execute('''
            INSERT INTO state_log (timestamp, zone_id, zone_temp_c, zone_pmv, building_kwh, carbon_intensity)
            VALUES (?, ?, ?, ?, ?, ?)
        ''', (timestamp, zone_id, temp, pmv, kwh, carbon))
        
        conn.commit()
        conn.close()
        
    def get_recent_actions(self, zone_id: str = None, limit: int = 10) -> List[Dict[str, Any]]:
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        
        if zone_id:
            cursor.execute('SELECT timestamp, zone_id, ecm_id, params, reasoning_trace, safety_status, inference_time_ms FROM action_log WHERE zone_id = ? ORDER BY timestamp DESC, id DESC LIMIT ?', (zone_id, limit))
        else:
            cursor.execute('SELECT timestamp, zone_id, ecm_id, params, reasoning_trace, safety_status, inference_time_ms FROM action_log ORDER BY timestamp DESC, id DESC LIMIT ?', (limit,))
        
        rows = cursor.fetchall()
        conn.close()
        
        return [
            {
                "timestamp": r[0],
                "zone_id": r[1],
                "ecm_id": r[2],
                "params": r[3],
                "reasoning_trace": r[4],
                "safety_status": r[5],
                "inference_time_ms": r[6]
            }
            for r in rows
        ]
        
    def get_recent_states(self, zone_id: str = None, limit: int = 50) -> List[Dict[str, Any]]:
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        
        if zone_id:
            cursor.execute('SELECT timestamp, zone_id, zone_temp_c, zone_pmv, building_kwh, carbon_intensity FROM state_log WHERE zone_id = ? ORDER BY timestamp DESC LIMIT ?', (zone_id, limit))
        else:
            cursor.execute('SELECT timestamp, zone_id, zone_temp_c, zone_pmv, building_kwh, carbon_intensity FROM state_log ORDER BY timestamp DESC LIMIT ?', (limit,))
            
        rows = cursor.fetchall()
        conn.close()
        
        return [
            {
                "timestamp": r[0],
                "zone_id": r[1],
                "zone_temp_c": r[2],
                "zone_pmv": r[3],
                "building_kwh": r[4],
                "carbon_intensity": r[5]
            }
            for r in rows
        ]
