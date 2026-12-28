import hashlib
import json
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from uuid import uuid4

GENESIS_HASH = "0" * 64
HASH_ALGORITHM = "SHA-256"
SCHEMA_VERSION = "1.0"


def canonical_json(data: Dict[str, Any]) -> str:
    return json.dumps(data, sort_keys=True, separators=(",", ":"), default=str)


def compute_event_hash(payload: Dict[str, Any], previous_hash: str) -> str:
    serialized = canonical_json(payload) + previous_hash
    return hashlib.sha256(serialized.encode("utf-8")).hexdigest()


def compute_file_hash(content: bytes) -> str:
    return hashlib.sha256(content).hexdigest()


class ProjectBlackBoxService:
    """
    Tamper-evident append-only project ledger using SHA-256 hash chaining.
    """

    @staticmethod
    def create_ledger_event(
        project_id: str,
        sequence_number: int,
        event_type: str,
        actor_id: str,
        actor_role: str,
        payload: Dict[str, Any],
        previous_hash: Optional[str] = None,
        idempotency_key: Optional[str] = None,
    ) -> Dict[str, Any]:
        prev = previous_hash if previous_hash is not None else GENESIS_HASH
        event_hash = compute_event_hash(payload, prev)
        now_utc = datetime.now(timezone.utc).isoformat()

        return {
            "id": str(uuid4()),
            "project_id": project_id,
            "sequence_number": sequence_number,
            "event_type": event_type,
            "actor_id": actor_id,
            "actor_role": actor_role.upper(),
            "payload": payload,
            "previous_hash": prev,
            "event_hash": event_hash,
            "hash_algorithm": HASH_ALGORITHM,
            "schema_version": SCHEMA_VERSION,
            "idempotency_key": idempotency_key,
            "created_at": now_utc,
        }

    @staticmethod
    def verify_chain(events: List[Dict[str, Any]]) -> Dict[str, Any]:
        now_utc = datetime.now(timezone.utc).isoformat()
        if not events:
            return {
                "verification_status": "VERIFIED",
                "events_verified": 0,
                "first_invalid_event_id": None,
                "expected_hash": None,
                "actual_hash": None,
                "verified_at": now_utc,
                "details": "Empty ledger chain.",
            }

        sorted_events = sorted(events, key=lambda e: e.get("sequence_number", 0))
        expected_prev = GENESIS_HASH
        expected_seq = 1

        for evt in sorted_events:
            seq = evt.get("sequence_number")
            if seq != expected_seq:
                return {
                    "verification_status": "INCOMPLETE_CHAIN",
                    "events_verified": expected_seq - 1,
                    "first_invalid_event_id": evt.get("id"),
                    "expected_hash": expected_prev,
                    "actual_hash": evt.get("previous_hash"),
                    "verified_at": now_utc,
                    "details": f"Sequence gap or duplicate: expected {expected_seq}, got {seq}.",
                }

            if evt.get("previous_hash") != expected_prev:
                return {
                    "verification_status": "TAMPER_DETECTED",
                    "events_verified": expected_seq - 1,
                    "first_invalid_event_id": evt.get("id"),
                    "expected_hash": expected_prev,
                    "actual_hash": evt.get("previous_hash"),
                    "verified_at": now_utc,
                    "details": "Previous hash linkage mismatch.",
                }

            recomputed = compute_event_hash(evt.get("payload", {}), expected_prev)
            if evt.get("event_hash") != recomputed:
                return {
                    "verification_status": "TAMPER_DETECTED",
                    "events_verified": expected_seq - 1,
                    "first_invalid_event_id": evt.get("id"),
                    "expected_hash": recomputed,
                    "actual_hash": evt.get("event_hash"),
                    "verified_at": now_utc,
                    "details": "Event payload or hash has been modified.",
                }

            expected_prev = recomputed
            expected_seq += 1

        return {
            "verification_status": "VERIFIED",
            "events_verified": len(sorted_events),
            "first_invalid_event_id": None,
            "expected_hash": expected_prev,
            "actual_hash": expected_prev,
            "verified_at": now_utc,
            "details": "All events verified against SHA-256 hash chain.",
        }
