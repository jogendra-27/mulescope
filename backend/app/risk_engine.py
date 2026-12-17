import json
import time
from collections import defaultdict
from datetime import datetime
from typing import Any, Dict, List, Optional, Tuple

import networkx as nx
import numpy as np
import pandas as pd

from .database import db_session


def classify_risk(score: float) -> str:
    if score >= 80:
        return "Critical Risk"
    if score >= 60:
        return "High Risk"
    if score >= 30:
        return "Medium Risk"
    return "Low Risk"


def severity_from_score(score: float) -> str:
    if score >= 80:
        return "Critical"
    if score >= 60:
        return "High"
    if score >= 30:
        return "Medium"
    return "Low"


def _parse_ts(ts_str: str) -> float:
    # Fast ISO8601 UTC parser to epoch seconds
    if ts_str.endswith("Z"):
        ts_str = ts_str[:-1]
    return datetime.fromisoformat(ts_str).timestamp()


class HybridRiskEngine:
    """
    Computes behavioral, graph (NetworkX), and temporal features for all accounts
    and transactions, producing explainable 0-100 risk scores and alerts.
    """

    def __init__(self):
        self.graph: nx.DiGraph = nx.DiGraph()
        self.account_features: Dict[str, Dict[str, Any]] = {}
        self.last_latency_ms: float = 0.0

    def recompute_all(self, alert_threshold: float = 60.0) -> Dict[str, Any]:
        t0 = time.perf_counter()
        with db_session() as conn:
            acc_df = pd.read_sql_query(
                "SELECT account_id, bank_id, bank_name, account_age_days, is_dormant, is_mule_ground_truth, pattern_type FROM accounts",
                conn,
            )
            tx_df = pd.read_sql_query(
                "SELECT tx_id, sender_account, receiver_account, sender_bank, receiver_bank, amount_inr, timestamp, channel, status FROM transactions",
                conn,
            )

        if tx_df.empty or acc_df.empty:
            return {"accounts_scored": 0, "alerts_created": 0, "latency_ms": 0.0}

        tx_df["ts_epoch"] = tx_df["timestamp"].map(_parse_ts)

        # Build NetworkX DiGraph
        G = nx.DiGraph()
        for acc_id in acc_df["account_id"]:
            G.add_node(acc_id)

        edge_agg = (
            tx_df.groupby(["sender_account", "receiver_account"])
            .agg(
                total_amount=("amount_inr", "sum"),
                tx_count=("tx_id", "count"),
                last_ts=("timestamp", "max"),
            )
            .reset_index()
        )
        for row in edge_agg.itertuples(index=False):
            G.add_edge(
                row.sender_account,
                row.receiver_account,
                amount=float(row.total_amount),
                count=int(row.tx_count),
                last_ts=row.last_ts,
            )

        self.graph = G

        # Precompute incoming and outgoing stats per account
        in_stats = defaultdict(list)   # acc -> list of (ts_epoch, amount, counterparty, bank)
        out_stats = defaultdict(list)

        for row in tx_df.itertuples(index=False):
            in_stats[row.receiver_account].append((row.ts_epoch, float(row.amount_inr), row.sender_account, row.sender_bank))
            out_stats[row.sender_account].append((row.ts_epoch, float(row.amount_inr), row.receiver_account, row.receiver_bank))

        # Detect cycles efficiently (simple cycles up to length 5 on high-activity subgraph)
        active_nodes = [n for n, d in G.degree() if d >= 2]
        subG = G.subgraph(active_nodes)
        cycle_nodes = set()
        try:
            # Limit cycle scan to keep runtime < 300ms
            for i, cyc in enumerate(nx.simple_cycles(subG)):
                if len(cyc) <= 5:
                    cycle_nodes.update(cyc)
                if i > 400:
                    break
        except Exception:
            pass

        acc_meta_map = acc_df.set_index("account_id").to_dict(orient="index")
        raw_scores: Dict[str, float] = {}
        features_map: Dict[str, Dict[str, Any]] = {}
        reasons_map: Dict[str, List[str]] = {}

        max_ts_global = float(tx_df["ts_epoch"].max())

        # Pass 1: Behavioral + Temporal + Local Graph features
        for acc_id, meta in acc_meta_map.items():
            ins = sorted(in_stats.get(acc_id, []), key=lambda x: x[0])
            outs = sorted(out_stats.get(acc_id, []), key=lambda x: x[0])

            total_in = sum(x[1] for x in ins)
            total_out = sum(x[1] for x in outs)
            tx_count = len(ins) + len(outs)
            in_deg = G.in_degree(acc_id)
            out_deg = G.out_degree(acc_id)

            all_ts = [x[0] for x in ins] + [x[0] for x in outs]
            all_ts.sort()
            last_act = datetime.utcfromtimestamp(all_ts[-1]).isoformat() + "Z" if all_ts else None

            # Flow-through ratio
            if total_in > 0 and total_out > 0:
                flow_through = min(total_in, total_out) / max(total_in, total_out)
            else:
                flow_through = 0.0

            # Turnaround time between incoming and subsequent outgoing transfer
            min_turnaround_min = 9999.0
            if ins and outs:
                j = 0
                for in_t, _, _, _ in ins:
                    while j < len(outs) and outs[j][0] < in_t:
                        j += 1
                    if j < len(outs):
                        diff_min = (outs[j][0] - in_t) / 60.0
                        if diff_min < min_turnaround_min:
                            min_turnaround_min = diff_min

            # Temporal bursts (tx in last 1 min, 5 min relative to account's latest tx, and max 10-min burst)
            tx_1m = 0
            tx_5m = 0
            max_10m_burst = 0
            if all_ts:
                latest_t = all_ts[-1]
                tx_1m = sum(1 for t in all_ts if latest_t - t <= 60.0)
                tx_5m = sum(1 for t in all_ts if latest_t - t <= 300.0)
                left = 0
                for right in range(len(all_ts)):
                    while all_ts[right] - all_ts[left] > 600.0:
                        left += 1
                    if right - left + 1 > max_10m_burst:
                        max_10m_burst = right - left + 1

            # Velocity (tx per hour over active window)
            if len(all_ts) >= 2:
                span_hours = max((all_ts[-1] - all_ts[0]) / 3600.0, 0.1)
                velocity = len(all_ts) / span_hours
            else:
                velocity = float(len(all_ts))

            # Cross-bank connections
            cp_banks = set(x[3] for x in ins) | set(x[3] for x in outs)
            cp_banks.discard(meta["bank_id"])
            cross_bank_count = len(cp_banks)

            # 2-hop reachability
            two_hop = set()
            for nbr in G.successors(acc_id):
                two_hop.add(nbr)
                two_hop.update(G.successors(nbr))
            two_hop.discard(acc_id)
            multi_hop_reach = len(two_hop)

            fan_in_score = min(1.0, in_deg / 6.0) if out_deg <= 2 else min(0.7, in_deg / 10.0)
            fan_out_score = min(1.0, out_deg / 6.0) if in_deg <= 2 else min(0.7, out_deg / 10.0)
            in_cycle = 1 if acc_id in cycle_nodes else 0
            is_dormant_active = 1 if (meta["is_dormant"] == 1 and tx_count >= 2 and (total_in + total_out) > 100000) else 0

            # Weighted Hybrid Scoring (0-100)
            score = 0.0
            reasons: List[str] = []

            if min_turnaround_min <= 15.0 and flow_through >= 0.70 and total_in > 30000:
                pts = 28.0 if min_turnaround_min <= 6.0 else 20.0
                score += pts
                reasons.append(f"Rapid fund pass-through ({min_turnaround_min:.1f} min turnaround, {flow_through*100:.0f}% flow-through)")

            if in_deg >= 5 and out_deg <= 2:
                score += 24.0
                reasons.append(f"High fan-in concentration ({in_deg} distinct senders -> {out_deg} exits)")
            elif out_deg >= 5 and in_deg <= 2:
                score += 22.0
                reasons.append(f"High fan-out dispersion ({in_deg} sources -> {out_deg} recipients)")

            if cross_bank_count >= 3:
                score += 18.0
                reasons.append(f"Cross-bank layering across {cross_bank_count + 1} banks")
            elif cross_bank_count == 2 and flow_through >= 0.65:
                score += 10.0
                reasons.append("Multi-bank rapid transfer chain")

            if in_cycle:
                score += 24.0
                reasons.append("Circular transaction loop detected (<=5 hops)")

            if is_dormant_active:
                score += 24.0
                reasons.append(f"Dormant account ({meta['account_age_days']}d old) sudden high-value activation")

            if max_10m_burst >= 4:
                score += 14.0
                reasons.append(f"Temporal burst: {max_10m_burst} transactions within 10 minutes")

            if multi_hop_reach >= 8:
                score += 10.0
                reasons.append(f"High 2-hop network reachability ({multi_hop_reach} accounts)")

            if meta["account_age_days"] < 30 and (total_in + total_out) > 150000:
                score += 10.0
                reasons.append(f"New account ({meta['account_age_days']}d) with high volume")

            if tx_count >= 12 and velocity >= 3.0:
                score += 8.0
                reasons.append(f"Elevated transaction velocity ({velocity:.1f} tx/hr)")

            score = min(100.0, round(score, 1))
            raw_scores[acc_id] = score
            reasons_map[acc_id] = reasons

            features_map[acc_id] = {
                "account_id": acc_id,
                "bank_id": meta["bank_id"],
                "account_age_days": int(meta["account_age_days"]),
                "is_dormant": int(meta["is_dormant"]),
                "total_incoming": round(total_in, 2),
                "total_outgoing": round(total_out, 2),
                "tx_count": tx_count,
                "in_degree": in_deg,
                "out_degree": out_deg,
                "flow_through_ratio": round(flow_through, 3),
                "min_turnaround_min": round(min_turnaround_min, 2) if min_turnaround_min < 9999 else None,
                "tx_1m": tx_1m,
                "tx_5m": tx_5m,
                "max_10m_burst": max_10m_burst,
                "velocity": round(velocity, 3),
                "cross_bank_count": cross_bank_count,
                "multi_hop_reach": multi_hop_reach,
                "fan_in_score": round(fan_in_score, 3),
                "fan_out_score": round(fan_out_score, 3),
                "in_cycle": in_cycle,
                "last_activity": last_act,
            }

        # Pass 2: Neighbour Risk Propagation
        for acc_id in acc_meta_map:
            nbrs = list(G.predecessors(acc_id)) + list(G.successors(acc_id))
            if nbrs:
                nbr_scores = [raw_scores.get(n, 0.0) for n in nbrs]
                max_nbr = max(nbr_scores)
                avg_nbr = sum(nbr_scores) / len(nbr_scores)
                features_map[acc_id]["neighbour_risk"] = round(avg_nbr, 1)
                if max_nbr >= 65 and raw_scores[acc_id] >= 25:
                    boost = min(15.0, round(max_nbr * 0.16, 1))
                    new_score = min(100.0, round(raw_scores[acc_id] + boost, 1))
                    if new_score > raw_scores[acc_id]:
                        raw_scores[acc_id] = new_score
                        if "Connected to high-risk mule network neighbour" not in reasons_map[acc_id]:
                            reasons_map[acc_id].append("Connected to high-risk mule network neighbour")
            else:
                features_map[acc_id]["neighbour_risk"] = 0.0

            features_map[acc_id]["risk_score"] = raw_scores[acc_id]
            features_map[acc_id]["risk_level"] = classify_risk(raw_scores[acc_id])

        self.account_features = features_map

        # Update DB accounts, transactions risk scores, and generate alerts
        acc_updates = []
        for acc_id, feat in features_map.items():
            acc_updates.append((
                feat["risk_score"],
                feat["risk_level"],
                json.dumps(reasons_map[acc_id]),
                feat["total_incoming"],
                feat["total_outgoing"],
                feat["tx_count"],
                feat["in_degree"],
                feat["out_degree"],
                feat["last_activity"],
                acc_id,
            ))

        tx_updates = []
        for row in tx_df.itertuples(index=False):
            s_risk = raw_scores.get(row.sender_account, 0.0)
            r_risk = raw_scores.get(row.receiver_account, 0.0)
            tx_risk = round(0.6 * max(s_risk, r_risk) + 0.4 * ((s_risk + r_risk) / 2.0), 1)
            is_susp = 1 if tx_risk >= alert_threshold else 0
            status = "flagged" if tx_risk >= alert_threshold else row.status
            tx_updates.append((tx_risk, is_susp, status, row.tx_id))

        # Generate alerts for accounts >= alert_threshold that don't already have an Open/Under Review alert
        with db_session() as conn:
            cur = conn.cursor()
            cur.executemany(
                """
                UPDATE accounts SET
                    risk_score = ?, risk_level = ?, risk_reasons = ?,
                    total_incoming = ?, total_outgoing = ?, tx_count = ?,
                    in_degree = ?, out_degree = ?, last_activity = ?
                WHERE account_id = ?
                """,
                acc_updates,
            )
            cur.executemany(
                "UPDATE transactions SET risk_score = ?, is_suspicious = ?, status = ? WHERE tx_id = ?",
                tx_updates,
            )

            existing_alert_accs = {
                r["account_id"]
                for r in cur.execute("SELECT account_id FROM alerts").fetchall()
            }
            existing_count = cur.execute("SELECT COUNT(*) as c FROM alerts").fetchone()["c"]
            alert_idx = existing_count + 1
            new_alerts = []

            high_risk_accs = sorted(
                [(aid, raw_scores[aid]) for aid in raw_scores if raw_scores[aid] >= alert_threshold],
                key=lambda x: x[1],
                reverse=True,
            )

            for aid, sc in high_risk_accs:
                if aid in existing_alert_accs:
                    continue
                nbrs = list(set(list(G.predecessors(aid)) + list(G.successors(aid))))
                path_sample = ([list(G.predecessors(aid))[0]] if list(G.predecessors(aid)) else []) + [aid] + (
                    [list(G.successors(aid))[0]] if list(G.successors(aid)) else []
                )
                reasons = reasons_map.get(aid, [])
                reason_text = reasons[0] if reasons else "Elevated hybrid mule risk score"
                ts = features_map[aid]["last_activity"] or (datetime.utcnow().isoformat() + "Z")
                new_alerts.append((
                    f"ALT-{alert_idx:05d}",
                    aid,
                    sc,
                    severity_from_score(sc),
                    reason_text,
                    len(nbrs),
                    json.dumps(path_sample),
                    ts,
                    "Open",
                    "Unassigned",
                    "[]",
                    None,
                ))
                alert_idx += 1

            if new_alerts:
                cur.executemany(
                    """
                    INSERT INTO alerts (
                        alert_id, account_id, risk_score, severity, detection_reason,
                        connected_account_count, suspicious_path, timestamp, status,
                        assigned_to, notes, case_id
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    new_alerts,
                )

        elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 2)
        self.last_latency_ms = elapsed_ms
        return {
            "accounts_scored": len(acc_updates),
            "alerts_created": len(new_alerts),
            "latency_ms": elapsed_ms,
        }
