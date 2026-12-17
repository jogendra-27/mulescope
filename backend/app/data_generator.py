import json
import random
from datetime import datetime, timedelta
from typing import Dict, List, Tuple
import numpy as np

from .database import db_session, init_db

BANKS = [
    {
        "bank_id": "ANB",
        "name": "Aegis National Bank",
        "code": "ANB",
        "color": "#06b6d4",  # electric cyan
        "ifsc_prefix": "ANB0",
    },
    {
        "bank_id": "VTB",
        "name": "Vanguard Trust Bank",
        "code": "VTB",
        "color": "#8b5cf6",  # violet
        "ifsc_prefix": "VTB0",
    },
    {
        "bank_id": "HMB",
        "name": "Horizon Metro Bank",
        "code": "HMB",
        "color": "#10b981",  # emerald
        "ifsc_prefix": "HMB0",
    },
    {
        "bank_id": "CFB",
        "name": "Crestline Finance Bank",
        "code": "CFB",
        "color": "#f59e0b",  # amber
        "ifsc_prefix": "CFB0",
    },
    {
        "bank_id": "SCB",
        "name": "Solstice Commercial Bank",
        "code": "SCB",
        "color": "#ec4899",  # magenta
        "ifsc_prefix": "SCB0",
    },
]

CHANNELS = ["UPI", "IMPS", "NEFT", "RTGS", "Wallet"]
CHANNEL_WEIGHTS = [0.45, 0.25, 0.15, 0.07, 0.08]

FIRST_NAMES = [
    "Aarav", "Vivaan", "Aditya", "Vihaan", "Arjun", "Sai", "Reyansh", "Ayaan",
    "Krishna", "Ishaan", "Ananya", "Diya", "Saanvi", "Aadhya", "Kiara", "Myra",
    "Pari", "Prisha", "Riya", "Navya", "Rohan", "Kabir", "Karthik", "Nikhil",
    "Siddharth", "Meera", "Pooja", "Sneha", "Vikram", "Deepak", "Tanvi", "Neha",
]
LAST_NAMES = [
    "Sharma", "Verma", "Patel", "Reddy", "Nair", "Iyer", "Gupta", "Mehta",
    "Joshi", "Kulkarni", "Deshmukh", "Singh", "Rao", "Malhotra", "Kapoor",
    "Bhatia", "Choudhary", "Agarwal", "Banerjee", "Das", "Menon", "Pillai",
]


def _synthetic_name(rng: random.Random) -> str:
    return f"{rng.choice(FIRST_NAMES)} {rng.choice(LAST_NAMES)}"


def generate_initial_dataset(seed: int = 42, num_accounts: int = 5000, num_normal_tx: int = 20200):
    """
    Generates 5 fictional banks, 5,000 synthetic accounts, and 21,000+ synthetic transactions
    including 7 distinct money-mule / layering fraud patterns.
    """
    rng = random.Random(seed)
    np_rng = np.random.default_rng(seed)

    init_db()

    now = datetime.utcnow().replace(microsecond=0)
    start_window = now - timedelta(days=14)

    accounts_rows: List[Tuple] = []
    account_meta: Dict[str, dict] = {}
    bank_accounts: Dict[str, List[str]] = {b["bank_id"]: [] for b in BANKS}

    # 1. Create 5,000 accounts (1,000 per bank)
    per_bank = num_accounts // len(BANKS)
    for bank in BANKS:
        b_id = bank["bank_id"]
        b_name = bank["name"]
        for i in range(1, per_bank + 1):
            acc_id = f"{b_id}-{10000 + i}"
            age_days = int(rng.choice([
                rng.randint(5, 45),
                rng.randint(46, 365),
                rng.randint(366, 1800),
            ]))
            created_at = (now - timedelta(days=age_days)).isoformat() + "Z"
            is_dormant = 1 if (age_days > 365 and rng.random() < 0.15) else 0
            holder = _synthetic_name(rng)

            bank_accounts[b_id].append(acc_id)
            account_meta[acc_id] = {
                "account_id": acc_id,
                "bank_id": b_id,
                "bank_name": b_name,
                "holder_name": holder,
                "account_age_days": age_days,
                "created_at": created_at,
                "is_dormant": is_dormant,
                "is_mule": 0,
                "pattern_type": "normal",
            }

    all_acc_ids = list(account_meta.keys())
    # Reserve some accounts for mule patterns so normal traffic doesn't overwrite their clean pattern story
    rng.shuffle(all_acc_ids)
    mule_pool = all_acc_ids[:420]
    normal_pool = all_acc_ids[420:]

    transactions_rows: List[Tuple] = []
    tx_counter = 1

    def add_tx(sender: str, receiver: str, amount: float, ts: datetime, channel: str, is_susp: int = 0, tag: str = "normal"):
        nonlocal tx_counter
        tx_id = f"TXN-{tx_counter:07d}"
        tx_counter += 1
        s_bank = account_meta[sender]["bank_id"]
        r_bank = account_meta[receiver]["bank_id"]
        transactions_rows.append((
            tx_id,
            sender,
            receiver,
            s_bank,
            r_bank,
            round(float(amount), 2),
            ts.isoformat() + "Z",
            channel,
            0.0,  # risk_score computed by risk engine
            "completed",
            is_susp,
            tag,
        ))

    # 2. Normal background transactions (20,200)
    # Create realistic power-law-ish amounts (INR 250 to INR 1,80,000)
    normal_amounts = np_rng.lognormal(mean=8.1, sigma=1.15, size=num_normal_tx)
    normal_amounts = np.clip(normal_amounts, 250.0, 250000.0)
    window_seconds = int((now - start_window).total_seconds())

    for idx in range(num_normal_tx):
        s = rng.choice(normal_pool)
        r = rng.choice(normal_pool)
        if s == r:
            r = normal_pool[(normal_pool.index(s) + 1) % len(normal_pool)]
        offset = rng.randint(0, window_seconds)
        ts = start_window + timedelta(seconds=offset)
        ch = rng.choices(CHANNELS, weights=CHANNEL_WEIGHTS, k=1)[0]
        add_tx(s, r, normal_amounts[idx], ts, ch, is_susp=0, tag="normal")

    # 3. Inject 7 distinct suspicious mule patterns across the recent 48 hours
    # (so time-based train/test split has patterns in both earlier & recent windows,
    #  plus concentrated recent activity for live dashboard)
    pool_idx = 0

    def take_accounts(n: int, prefer_distinct_banks: bool = False) -> List[str]:
        nonlocal pool_idx
        if not prefer_distinct_banks:
            res = mule_pool[pool_idx:pool_idx + n]
            pool_idx += n
            return res
        chosen = []
        seen_banks = set()
        scan = pool_idx
        while len(chosen) < n and scan < len(mule_pool):
            acc = mule_pool[scan]
            b = account_meta[acc]["bank_id"]
            if b not in seen_banks or len(seen_banks) >= len(BANKS):
                chosen.append(acc)
                seen_banks.add(b)
            scan += 1
        # remove chosen from mule_pool slice
        for c in chosen:
            mule_pool.remove(c)
        return chosen

    def mark_mule(acc_id: str, pattern: str):
        account_meta[acc_id]["is_mule"] = 1
        account_meta[acc_id]["pattern_type"] = pattern

    # Pattern A: Rapid Pass-Through (14 chains)
    for c_i in range(14):
        base_ts = now - timedelta(hours=rng.randint(1, 160))
        src = rng.choice(normal_pool)
        m1, m2, dst = take_accounts(3, prefer_distinct_banks=True)
        for m in (m1, m2):
            mark_mule(m, "rapid_pass_through")
        amt = rng.uniform(120000, 480000)
        add_tx(src, m1, amt, base_ts, "IMPS", 1, "rapid_pass_through")
        add_tx(m1, m2, amt * rng.uniform(0.92, 0.98), base_ts + timedelta(minutes=rng.randint(2, 6)), "IMPS", 1, "rapid_pass_through")
        add_tx(m2, dst, amt * rng.uniform(0.88, 0.95), base_ts + timedelta(minutes=rng.randint(7, 14)), "UPI", 1, "rapid_pass_through")
        mark_mule(dst, "rapid_pass_through")

    # Pattern B: Fan-In (10 clusters: 7-10 senders -> 1 central mule -> 1 exit)
    for _ in range(10):
        base_ts = now - timedelta(hours=rng.randint(1, 150))
        fan_count = rng.randint(7, 10)
        senders = take_accounts(fan_count)
        collector = take_accounts(1)[0]
        exit_acc = take_accounts(1)[0]
        mark_mule(collector, "fan_in")
        mark_mule(exit_acc, "fan_in")
        total_in = 0.0
        for j, s in enumerate(senders):
            mark_mule(s, "fan_in")
            a = rng.uniform(18000, 49500)
            total_in += a
            add_tx(s, collector, a, base_ts + timedelta(minutes=j * rng.randint(1, 3)), "UPI", 1, "fan_in")
        add_tx(collector, exit_acc, total_in * 0.96, base_ts + timedelta(minutes=fan_count * 3 + 4), "RTGS", 1, "fan_in")

    # Pattern C: Fan-Out (10 clusters: 1 source -> 7-10 mule accounts)
    for _ in range(10):
        base_ts = now - timedelta(hours=rng.randint(1, 140))
        fan_count = rng.randint(7, 10)
        distributor = take_accounts(1)[0]
        receivers = take_accounts(fan_count)
        mark_mule(distributor, "fan_out")
        funder = rng.choice(normal_pool)
        seed_amt = rng.uniform(250000, 550000)
        add_tx(funder, distributor, seed_amt, base_ts, "NEFT", 1, "fan_out")
        per_amt = (seed_amt * 0.97) / fan_count
        for j, r in enumerate(receivers):
            mark_mule(r, "fan_out")
            add_tx(distributor, r, per_amt * rng.uniform(0.9, 1.1), base_ts + timedelta(minutes=2 + j * 2), "IMPS", 1, "fan_out")

    # Pattern D: Multi-Hop Layering (10 chains of 5 hops across banks)
    for _ in range(10):
        base_ts = now - timedelta(hours=rng.randint(1, 120))
        chain = take_accounts(5, prefer_distinct_banks=True)
        amt = rng.uniform(180000, 420000)
        for idx, acc in enumerate(chain):
            mark_mule(acc, "multi_hop_layering")
            if idx < len(chain) - 1:
                add_tx(
                    chain[idx],
                    chain[idx + 1],
                    amt,
                    base_ts + timedelta(minutes=idx * rng.randint(4, 9)),
                    rng.choice(["IMPS", "NEFT", "UPI"]),
                    1,
                    "multi_hop_layering",
                )
                amt *= rng.uniform(0.94, 0.98)

    # Pattern E: Circular Flow (8 cycles of length 4)
    for _ in range(8):
        base_ts = now - timedelta(hours=rng.randint(1, 130))
        ring = take_accounts(4, prefer_distinct_banks=True)
        amt = rng.uniform(95000, 280000)
        for acc in ring:
            mark_mule(acc, "circular_flow")
        for idx in range(len(ring)):
            nxt = (idx + 1) % len(ring)
            add_tx(
                ring[idx],
                ring[nxt],
                amt * (0.97 ** idx),
                base_ts + timedelta(minutes=idx * 5),
                "IMPS",
                1,
                "circular_flow",
            )

    # Pattern F: Dormant Account Activation (10 dormant accounts waking up)
    dormant_candidates = [a for a in mule_pool[pool_idx:] if account_meta[a]["account_age_days"] > 300]
    for d_acc in dormant_candidates[:10]:
        mule_pool.remove(d_acc)
        account_meta[d_acc]["is_dormant"] = 1
        mark_mule(d_acc, "dormant_activation")
        base_ts = now - timedelta(hours=rng.randint(1, 72))
        s1 = rng.choice(normal_pool)
        r1, r2 = take_accounts(2, prefer_distinct_banks=True)
        mark_mule(r1, "dormant_activation")
        mark_mule(r2, "dormant_activation")
        amt = rng.uniform(150000, 390000)
        add_tx(s1, d_acc, amt, base_ts, "NEFT", 1, "dormant_activation")
        add_tx(d_acc, r1, amt * 0.55, base_ts + timedelta(minutes=4), "IMPS", 1, "dormant_activation")
        add_tx(d_acc, r2, amt * 0.42, base_ts + timedelta(minutes=7), "UPI", 1, "dormant_activation")

    # Pattern G: Cross-Bank Transfer Chains (8 chains hitting all 5 banks)
    for _ in range(8):
        base_ts = now - timedelta(hours=rng.randint(1, 96))
        chain = take_accounts(5, prefer_distinct_banks=True)
        amt = rng.uniform(200000, 600000)
        for idx, acc in enumerate(chain):
            mark_mule(acc, "cross_bank_chain")
            if idx < len(chain) - 1:
                add_tx(
                    chain[idx],
                    chain[idx + 1],
                    amt * (0.96 ** idx),
                    base_ts + timedelta(minutes=idx * 3),
                    "RTGS" if amt > 200000 else "IMPS",
                    1,
                    "cross_bank_chain",
                )

    # Prepare account rows
    for acc_id, meta in account_meta.items():
        accounts_rows.append((
            meta["account_id"],
            meta["bank_id"],
            meta["bank_name"],
            meta["holder_name"],
            meta["account_age_days"],
            meta["created_at"],
            meta["is_dormant"],
            meta["is_mule"],
            meta["pattern_type"],
            0.0,
            "Low Risk",
            "[]",
            0.0,
            0.0,
            0,
            0,
            0,
            None,
        ))

    # Persist to SQLite
    with db_session() as conn:
        cur = conn.cursor()
        cur.execute("DELETE FROM alerts")
        cur.execute("DELETE FROM cases")
        cur.execute("DELETE FROM transactions")
        cur.execute("DELETE FROM accounts")
        cur.execute("DELETE FROM banks")

        cur.executemany(
            "INSERT INTO banks (bank_id, name, code, color, ifsc_prefix) VALUES (?, ?, ?, ?, ?)",
            [(b["bank_id"], b["name"], b["code"], b["color"], b["ifsc_prefix"]) for b in BANKS],
        )

        cur.executemany(
            """
            INSERT INTO accounts (
                account_id, bank_id, bank_name, holder_name, account_age_days,
                created_at, is_dormant, is_mule_ground_truth, pattern_type,
                risk_score, risk_level, risk_reasons, total_incoming, total_outgoing,
                tx_count, in_degree, out_degree, last_activity
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            accounts_rows,
        )

        cur.executemany(
            """
            INSERT INTO transactions (
                tx_id, sender_account, receiver_account, sender_bank, receiver_bank,
                amount_inr, timestamp, channel, risk_score, status, is_suspicious, pattern_tag
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            transactions_rows,
        )

        default_settings = {
            "risk_threshold": "60",
            "simulation_speed_ms": "1200",
            "auto_alert_enabled": "true",
            "theme": "dark",
            "analyst_name": "Arjun Mehta",
            "analyst_role": "Lead Fraud Investigator",
        }
        for k, v in default_settings.items():
            cur.execute(
                "INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)",
                (k, v),
            )

    return {
        "banks": len(BANKS),
        "accounts": len(accounts_rows),
        "transactions": len(transactions_rows),
    }
