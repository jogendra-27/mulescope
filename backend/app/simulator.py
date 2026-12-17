import asyncio
import json
import random
import time
from datetime import datetime, timedelta
from typing import Any, Dict, List, Optional

from .data_generator import CHANNELS, CHANNEL_WEIGHTS, generate_initial_dataset
from .database import db_session
from .risk_engine import HybridRiskEngine, classify_risk, severity_from_score


class TransactionSimulator:
    def __init__(self, risk_engine: HybridRiskEngine):
        self.risk_engine = risk_engine
        self.status: str = "stopped"  # stopped | running | paused
        self.scenario: str = "normal"  # normal | rapid_mule | cross_bank_layering
        self.speed_ms: int = 1200
        self.events_generated: int = 0
        self.tx_per_sec: float = 0.0
        self.avg_latency_ms: float = 0.0
        self._task: Optional[asyncio.Task] = None
        self._rng = random.Random(999)
        self._recent_latencies: List[float] = []
        self._active_scenario_seed: Optional[str] = None
        self._scenario_step: int = 0

    def get_state(self) -> Dict[str, Any]:
        return {
            "status": self.status,
            "scenario": self.scenario,
            "speed_ms": self.speed_ms,
            "events_generated": self.events_generated,
            "tx_per_sec": round(self.tx_per_sec, 2),
            "avg_latency_ms": round(self.avg_latency_ms, 2),
            "active_scenario_seed": self._active_scenario_seed,
        }

    def set_scenario(self, scenario: str) -> Dict[str, Any]:
        if scenario not in ("normal", "rapid_mule", "cross_bank_layering"):
            raise ValueError(f"Unknown scenario: {scenario}")
        self.scenario = scenario
        self._scenario_step = 0
        self._active_scenario_seed = None
        # Immediately inject initial seed step so user sees it right away
        self._generate_tick_events()
        return self.get_state()

    async def start(self, scenario: Optional[str] = None):
        if scenario:
            self.scenario = scenario
            self._scenario_step = 0
            self._active_scenario_seed = None
        if self.status == "running":
            return self.get_state()
        self.status = "running"
        if self._task is None or self._task.done():
            self._task = asyncio.create_task(self._run_loop())
        return self.get_state()

    async def pause(self):
        if self.status == "running":
            self.status = "paused"
            self.tx_per_sec = 0.0
        return self.get_state()

    async def resume(self):
        if self.status == "paused":
            self.status = "running"
            if self._task is None or self._task.done():
                self._task = asyncio.create_task(self._run_loop())
        return self.get_state()

    async def reset(self):
        self.status = "stopped"
        if self._task and not self._task.done():
            self._task.cancel()
            try:
                await self._task
            except asyncio.CancelledError:
                pass
        self._task = None
        self.events_generated = 0
        self.tx_per_sec = 0.0
        self.avg_latency_ms = 0.0
        self._recent_latencies.clear()
        self._active_scenario_seed = None
        self._scenario_step = 0
        self.scenario = "normal"

        generate_initial_dataset()
        self.risk_engine.recompute_all()
        return self.get_state()

    async def _run_loop(self):
        try:
            while self.status == "running":
                self._generate_tick_events()
                await asyncio.sleep(max(0.3, self.speed_ms / 1000.0))
        except asyncio.CancelledError:
            pass

    def _generate_tick_events(self):
        t0 = time.perf_counter()
        with db_session() as conn:
            cur = conn.cursor()
            # Read risk threshold
            row = cur.execute("SELECT value FROM settings WHERE key='risk_threshold'").fetchone()
            threshold = float(row["value"]) if row else 60.0

            row_speed = cur.execute("SELECT value FROM settings WHERE key='simulation_speed_ms'").fetchone()
            if row_speed:
                self.speed_ms = int(row_speed["value"])

            # Sample some accounts
            acc_rows = cur.execute(
                "SELECT account_id, bank_id, risk_score, total_incoming, total_outgoing, tx_count, in_degree, out_degree FROM accounts ORDER BY RANDOM() LIMIT 40"
            ).fetchall()
            if len(acc_rows) < 10:
                return

            max_tx_row = cur.execute("SELECT COUNT(*) as c FROM transactions").fetchone()
            tx_num = (max_tx_row["c"] if max_tx_row else 0) + 1

            now = datetime.utcnow().replace(microsecond=0)
            new_txs = []

            if self.scenario == "normal":
                # 3-5 normal transactions
                count = self._rng.randint(3, 5)
                for i in range(count):
                    s = acc_rows[i * 2]
                    r = acc_rows[i * 2 + 1]
                    amt = round(self._rng.uniform(450.0, 32000.0), 2)
                    ch = self._rng.choices(CHANNELS, weights=CHANNEL_WEIGHTS, k=1)[0]
                    tx_id = f"TXN-{tx_num + i:07d}"
                    ts = (now + timedelta(seconds=i)).isoformat() + "Z"
                    tx_risk = round(max(s["risk_score"], r["risk_score"]) * 0.4, 1)
                    new_txs.append((
                        tx_id, s["account_id"], r["account_id"], s["bank_id"], r["bank_id"],
                        amt, ts, ch, tx_risk, "completed", 0, "normal"
                    ))

            elif self.scenario == "rapid_mule":
                # Evolving Rapid Mule Network: 1 source -> hub -> 5 rapid fan-out mules
                if not self._active_scenario_seed:
                    self._active_scenario_seed = acc_rows[0]["account_id"]
                hub = self._active_scenario_seed
                hub_row = cur.execute("SELECT account_id, bank_id FROM accounts WHERE account_id=?", (hub,)).fetchone()
                if self._scenario_step == 0:
                    # Step 0: large incoming transfer to hub
                    funder = acc_rows[1]
                    amt = round(self._rng.uniform(320000.0, 480000.0), 2)
                    new_txs.append((
                        f"TXN-{tx_num:07d}", funder["account_id"], hub_row["account_id"],
                        funder["bank_id"], hub_row["bank_id"], amt, now.isoformat() + "Z",
                        "IMPS", 68.5, "flagged", 1, "rapid_pass_through"
                    ))
                else:
                    # Subsequent steps: rapid fan-out to 2 mules per tick
                    for i in range(2):
                        target = acc_rows[(self._scenario_step * 2 + i + 2) % len(acc_rows)]
                        if target["account_id"] == hub:
                            continue
                        amt = round(self._rng.uniform(45000.0, 88000.0), 2)
                        new_txs.append((
                            f"TXN-{tx_num + i:07d}", hub_row["account_id"], target["account_id"],
                            hub_row["bank_id"], target["bank_id"], amt,
                            (now + timedelta(seconds=i * 2)).isoformat() + "Z",
                            "UPI", 84.0, "flagged", 1, "fan_out"
                        ))
                self._scenario_step += 1

            elif self.scenario == "cross_bank_layering":
                # Evolving Cross-Bank Layering across 5 distinct banks
                banks_seen = set()
                chain = []
                for r in acc_rows:
                    if r["bank_id"] not in banks_seen:
                        banks_seen.add(r["bank_id"])
                        chain.append(r)
                    if len(chain) == 5:
                        break
                if len(chain) >= 3:
                    if not self._active_scenario_seed:
                        self._active_scenario_seed = chain[0]["account_id"]
                    amt = round(self._rng.uniform(220000.0, 450000.0), 2)
                    for i in range(len(chain) - 1):
                        s, r = chain[i], chain[i + 1]
                        new_txs.append((
                            f"TXN-{tx_num + i:07d}", s["account_id"], r["account_id"],
                            s["bank_id"], r["bank_id"], round(amt * (0.96 ** i), 2),
                            (now + timedelta(seconds=i * 4)).isoformat() + "Z",
                            "IMPS" if i % 2 == 0 else "NEFT", 86.5, "flagged", 1, "cross_bank_chain"
                        ))
                self._scenario_step += 1

            if not new_txs:
                return

            cur.executemany(
                """
                INSERT INTO transactions (
                    tx_id, sender_account, receiver_account, sender_bank, receiver_bank,
                    amount_inr, timestamp, channel, risk_score, status, is_suspicious, pattern_tag
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                new_txs,
            )

            # Incrementally update involved accounts & network graph
            touched_accounts = set()
            for tx in new_txs:
                _, s_acc, r_acc, _, _, amt, ts, _, tx_risk, _, is_susp, tag = tx
                touched_accounts.add(s_acc)
                touched_accounts.add(r_acc)

                if self.risk_engine.graph.has_edge(s_acc, r_acc):
                    self.risk_engine.graph[s_acc][r_acc]["amount"] += amt
                    self.risk_engine.graph[s_acc][r_acc]["count"] += 1
                    self.risk_engine.graph[s_acc][r_acc]["last_ts"] = ts
                else:
                    self.risk_engine.graph.add_edge(s_acc, r_acc, amount=amt, count=1, last_ts=ts)

                cur.execute(
                    """
                    UPDATE accounts SET
                        total_outgoing = total_outgoing + ?,
                        tx_count = tx_count + 1,
                        out_degree = out_degree + 1,
                        last_activity = ?
                    WHERE account_id = ?
                    """,
                    (amt, ts, s_acc),
                )
                cur.execute(
                    """
                    UPDATE accounts SET
                        total_incoming = total_incoming + ?,
                        tx_count = tx_count + 1,
                        in_degree = in_degree + 1,
                        last_activity = ?
                    WHERE account_id = ?
                    """,
                    (amt, ts, r_acc),
                )

                # Boost risk score if suspicious pattern injected
                if is_susp:
                    for aid in (s_acc, r_acc):
                        acc_r = cur.execute("SELECT risk_score, risk_reasons FROM accounts WHERE account_id=?", (aid,)).fetchone()
                        if acc_r:
                            new_sc = min(98.5, max(acc_r["risk_score"], tx_risk))
                            reasons = json.loads(acc_r["risk_reasons"] or "[]")
                            reason_msg = f"Live {tag.replace('_', ' ')} activity detected"
                            if reason_msg not in reasons:
                                reasons.insert(0, reason_msg)
                            cur.execute(
                                "UPDATE accounts SET risk_score = ?, risk_level = ?, risk_reasons = ? WHERE account_id = ?",
                                (new_sc, classify_risk(new_sc), json.dumps(reasons[:5]), aid),
                            )

            # Create alerts for any touched account crossing threshold
            alert_count = cur.execute("SELECT COUNT(*) as c FROM alerts").fetchone()["c"]
            for aid in touched_accounts:
                acc_r = cur.execute(
                    "SELECT account_id, risk_score, risk_reasons, in_degree, out_degree, last_activity FROM accounts WHERE account_id=?",
                    (aid,),
                ).fetchone()
                if acc_r and acc_r["risk_score"] >= threshold:
                    existing = cur.execute("SELECT 1 FROM alerts WHERE account_id=?", (aid,)).fetchone()
                    if not existing:
                        alert_count += 1
                        reasons = json.loads(acc_r["risk_reasons"] or "[]")
                        reason_text = reasons[0] if reasons else "Live transaction risk threshold exceeded"
                        nbrs = list(self.risk_engine.graph.predecessors(aid)) + list(self.risk_engine.graph.successors(aid))
                        path = (list(self.risk_engine.graph.predecessors(aid))[:1] + [aid] + list(self.risk_engine.graph.successors(aid))[:2])
                        cur.execute(
                            """
                            INSERT INTO alerts (
                                alert_id, account_id, risk_score, severity, detection_reason,
                                connected_account_count, suspicious_path, timestamp, status,
                                assigned_to, notes, case_id
                            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                            """,
                            (
                                f"ALT-{alert_count:05d}",
                                aid,
                                acc_r["risk_score"],
                                severity_from_score(acc_r["risk_score"]),
                                reason_text,
                                len(set(nbrs)),
                                json.dumps(path),
                                acc_r["last_activity"] or (now.isoformat() + "Z"),
                                "Open",
                                "Unassigned",
                                "[]",
                                None,
                            ),
                        )

            self.events_generated += len(new_txs)

        elapsed_ms = (time.perf_counter() - t0) * 1000.0
        self._recent_latencies.append(elapsed_ms)
        if len(self._recent_latencies) > 30:
            self._recent_latencies.pop(0)
        self.avg_latency_ms = sum(self._recent_latencies) / len(self._recent_latencies)
        self.tx_per_sec = len(new_txs) / max(0.3, self.speed_ms / 1000.0)
