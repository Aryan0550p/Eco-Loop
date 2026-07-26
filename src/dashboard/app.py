import streamlit as st
import pandas as pd
import sqlite3
import os
from dotenv import load_dotenv

load_dotenv()

st.set_page_config(page_title="Eco-Loop Agent Dashboard", layout="wide")

st.title("Eco-Loop Building Optimization")
st.markdown("Autonomous Building Energy Optimization via LLM")

DB_PATH = os.getenv("DATABASE_URL", "sqlite:///./eco_loop.db").replace("sqlite:///", "")

def load_data():
    if not os.path.exists(DB_PATH):
        return pd.DataFrame(), pd.DataFrame()
        
    conn = sqlite3.connect(DB_PATH)
    try:
        df_state = pd.read_sql_query("SELECT * FROM state_log ORDER BY timestamp DESC LIMIT 50", conn)
        df_actions = pd.read_sql_query("SELECT * FROM action_log ORDER BY timestamp DESC LIMIT 10", conn)
    except Exception:
        df_state = pd.DataFrame()
        df_actions = pd.DataFrame()
    finally:
        conn.close()
        
    # Convert timestamps
    if not df_state.empty:
        df_state['timestamp'] = pd.to_datetime(df_state['timestamp'])
    if not df_actions.empty:
        df_actions['timestamp'] = pd.to_datetime(df_actions['timestamp'])
        
    return df_state, df_actions


df_state, df_actions = load_data()

# Layout
col1, col2 = st.columns([2, 1])

with col1:
    st.subheader("Building Metrics Over Time")
    
    if not df_state.empty:
        st.line_chart(df_state.set_index('timestamp')[['building_kwh', 'carbon_intensity']])
        st.line_chart(df_state.set_index('timestamp')[['zone_temp_c']])
        st.line_chart(df_state.set_index('timestamp')[['zone_pmv']])
    else:
        st.info("No state data available yet. Start the agent loop.")

with col2:
    st.subheader("Agent Reasoning Trace")
    
    if not df_actions.empty:
        for idx, row in df_actions.iterrows():
            with st.expander(f"{row['timestamp'].strftime('%H:%M:%S')} - {row['ecm_id']}", expanded=(idx==0)):
                st.markdown(f"**Params:** `{row['params']}`")
                st.markdown(f"**Reasoning:** {row['reasoning_trace']}")
                st.markdown(f"**Safety Check:** {row['safety_status']}")
    else:
        st.info("No actions taken by the agent yet.")
        
st.sidebar.header("System Status")
st.sidebar.metric(label="Agent Status", value="Online" if not df_state.empty else "Offline")
if not df_state.empty:
    st.sidebar.metric(label="Current PMV", value=f"{df_state.iloc[0]['zone_pmv']:.2f}")
    st.sidebar.metric(label="Current Temp (°C)", value=f"{df_state.iloc[0]['zone_temp_c']:.1f}")
