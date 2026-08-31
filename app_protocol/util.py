"""Shared utilities for the pool protocol layer.

``RequestMetadata`` captures the HTTP context of an inbound farmer request
(url, scheme, headers, cookies, query, remote) so the store can log who
performed a write. It mirrors the reference pool's ``util.RequestMetadata``.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any, Dict, Mapping, Optional

from chia.protocols.pool_protocol import PoolErrorCode

from .types import PoolError


@dataclass
class RequestMetadata:
    """HTTP context of an inbound request (for audit logging)."""

    url: str
    scheme: str
    headers: Dict[str, str]
    cookies: Dict[str, str] = field(default_factory=dict)
    query: Dict[str, str] = field(default_factory=dict)
    remote: Optional[str] = None

    def __post_init__(self) -> None:
        # Normalize header keys to lowercase (HTTP headers are case-insensitive).
        self.headers = {k.lower(): v for k, v in (self.headers or {}).items()}

    @classmethod
    def from_mapping(cls, data: Mapping[str, Any]) -> "RequestMetadata":
        return cls(
            url=str(data.get("url", "")),
            scheme=str(data.get("scheme", "http")),
            headers=dict(data.get("headers") or {}),
            cookies=dict(data.get("cookies") or {}),
            query=dict(data.get("query") or {}),
            remote=data.get("remote"),
        )


def error_dict(code: PoolErrorCode, message: str) -> dict:
    """Build the chia farmer error wire format for a :class:`PoolErrorCode`."""
    return {"error_code": int(code.value), "error_message": message}


def raise_error(code: PoolErrorCode, message: str) -> None:
    """Raise a :class:`PoolError` carrying the protocol error code."""
    raise PoolError(int(code.value), message)
