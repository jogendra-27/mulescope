import sqlite3
import os
from contextlib import contextmanager

DB_PATH = os.environ.get("MULESCOPE_DB_PATH", os.path.join(os.path.dirname(os.path.dirname(__file__)), "mulescope.db"))


def get_connection() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL;")
    conn.execute("PRAGMA synchronous=NORMAL;")
    return conn


@contextmanager
def db_session():
    conn = get_connection()
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def init_db():
    with db_session() as conn:
        cur = conn.cursor()
        cur.executescript(
            """
            CREATE TABLE IF NOT EXISTS banks (
                bank_id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                code TEXT NOT NULL,
                color TEXT NOT NULL,
                ifsc_prefix TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS accounts (
                account_id TEXT PRIMARY KEY,
                bank_id TEXT NOT NULL,
                bank_name TEXT NOT NULL,
                holder_name TEXT NOT NULL,
                account_age_days INTEGER NOT NULL,
                created_at TEXT NOT NULL,
                is_dormant INTEGER NOT NULL DEFAULT 0,
                is_mule_ground_truth INTEGER NOT NULL DEFAULT 0,
                pattern_type TEXT NOT NULL DEFAULT 'normal',
                risk_score REAL NOT NULL DEFAULT 0.0,
                risk_level TEXT NOT NULL DEFAULT 'Low Risk',
                risk_reasons TEXT NOT NULL DEFAULT '[]',
                total_incoming REAL NOT NULL DEFAULT 0.0,
                total_outgoing REAL NOT NULL DEFAULT 0.0,
                tx_count INTEGER NOT NULL DEFAULT 0,
                in_degree INTEGER NOT NULL DEFAULT 0,
                out_degree INTEGER NOT NULL DEFAULT 0,
                last_activity TEXT,
                FOREIGN KEY (bank_id) REFERENCES banks(bank_id)
            );

            CREATE TABLE IF NOT EXISTS transactions (
                tx_id TEXT PRIMARY KEY,
                sender_account TEXT NOT NULL,
                receiver_account TEXT NOT NULL,
                sender_bank TEXT NOT NULL,
                receiver_bank TEXT NOT NULL,
                amount_inr REAL NOT NULL,
                timestamp TEXT NOT NULL,
                channel TEXT NOT NULL,
                risk_score REAL NOT NULL DEFAULT 0.0,
                status TEXT NOT NULL DEFAULT 'completed',
                is_suspicious INTEGER NOT NULL DEFAULT 0,
                pattern_tag TEXT NOT NULL DEFAULT 'normal',
                FOREIGN KEY (sender_account) REFERENCES accounts(account_id),
                FOREIGN KEY (receiver_account) REFERENCES accounts(account_id)
            );

            CREATE TABLE IF NOT EXISTS alerts (
                alert_id TEXT PRIMARY KEY,
                account_id TEXT NOT NULL,
                risk_score REAL NOT NULL,
                severity TEXT NOT NULL,
                detection_reason TEXT NOT NULL,
                connected_account_count INTEGER NOT NULL DEFAULT 0,
                suspicious_path TEXT NOT NULL DEFAULT '[]',
                timestamp TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'Open',
                assigned_to TEXT DEFAULT 'Unassigned',
                notes TEXT NOT NULL DEFAULT '[]',
                case_id TEXT DEFAULT NULL,
                FOREIGN KEY (account_id) REFERENCES accounts(account_id)
            );

            CREATE TABLE IF NOT EXISTS cases (
                case_id TEXT PRIMARY KEY,
                title TEXT NOT NULL,
                account_id TEXT NOT NULL,
                alert_ids TEXT NOT NULL DEFAULT '[]',
                assigned_to TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'Open',
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL,
                summary TEXT NOT NULL DEFAULT ''
            );

            CREATE TABLE IF NOT EXISTS settings (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL
            );

            CREATE INDEX IF NOT EXISTS idx_tx_timestamp ON transactions(timestamp DESC);
            CREATE INDEX IF NOT EXISTS idx_tx_sender ON transactions(sender_account);
            CREATE INDEX IF NOT EXISTS idx_tx_receiver ON transactions(receiver_account);
            CREATE INDEX IF NOT EXISTS idx_tx_risk ON transactions(risk_score DESC);
            CREATE INDEX IF NOT EXISTS idx_acc_risk ON accounts(risk_score DESC);
            CREATE INDEX IF NOT EXISTS idx_acc_bank ON accounts(bank_id);
            CREATE INDEX IF NOT EXISTS idx_alerts_severity ON alerts(severity);
            CREATE INDEX IF NOT EXISTS idx_alerts_status ON alerts(status);
            """
        )
