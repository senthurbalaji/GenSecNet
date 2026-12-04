import math
import re
from numbers import Number
from typing import Mapping


def _normalized_column_name(value: str) -> str:
    return re.sub(r"[^a-z0-9]", "", value.lower())


def _optional_text(value: object) -> str | None:
    if value is None:
        return None
    if isinstance(value, Number):
        try:
            if math.isnan(float(value)):
                return None
        except (OverflowError, TypeError, ValueError):
            pass
    text = str(value).strip()
    return text or None


def extract_flow_metadata(values: Mapping[str, object] | None) -> dict[str, str | None]:
    normalized = {
        _normalized_column_name(str(column)): value
        for column, value in (values or {}).items()
    }

    def get_text(*aliases: str) -> str | None:
        for alias in aliases:
            value = _optional_text(normalized.get(alias))
            if value is not None:
                return value
        return None

    return {
        "source_ip": get_text("sourceip", "srcip", "srcaddr", "sourceaddress"),
        "destination_ip": get_text("destinationip", "destip", "dstip", "dstaddr", "destinationaddress"),
        "protocol": get_text("protocol", "protocolnumber"),
        "timestamp": get_text("timestamp", "flowstarttime", "starttime"),
    }
