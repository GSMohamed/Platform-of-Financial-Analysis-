import io

import pandas as pd

from app.core.config import get_settings
from app.core.errors import AppError

SUPPORTED_EXTENSIONS = (".csv", ".xlsx", ".xls")


def parse_upload(filename: str, content: bytes) -> tuple[list[dict], list[dict]]:
    """Parse an uploaded CSV/XLSX file into (rows, columns_meta).

    Dates become ISO strings, NaN becomes None, so everything stays JSON-safe.
    """
    settings = get_settings()
    max_bytes = settings.max_upload_mb * 1024 * 1024
    if len(content) > max_bytes:
        raise AppError(413, "file_too_large", f"File exceeds the {settings.max_upload_mb} MB limit.")

    name = (filename or "").lower()
    try:
        if name.endswith(".csv"):
            try:
                df = pd.read_csv(io.BytesIO(content))
            except UnicodeDecodeError:
                df = pd.read_csv(io.BytesIO(content), encoding="latin-1")
        elif name.endswith((".xlsx", ".xls")):
            df = pd.read_excel(io.BytesIO(content))
        else:
            raise AppError(
                400,
                "unsupported_format",
                "Unsupported file type. Please upload a CSV or Excel (.xlsx) file.",
            )
    except AppError:
        raise
    except Exception as exc:  # noqa: BLE001
        raise AppError(400, "parse_failed", f"Could not parse the file: {exc}") from exc

    if df.empty:
        raise AppError(400, "empty_file", "The uploaded file contains no data rows.")

    df.columns = [str(c).strip() for c in df.columns]

    for col in df.columns:
        if pd.api.types.is_datetime64_any_dtype(df[col]):
            df[col] = df[col].dt.strftime("%Y-%m-%d")

    obj = df.astype(object).where(pd.notna(df), None)
    rows = obj.to_dict(orient="records")
    columns_meta = [{"name": str(c), "dtype": str(df[c].dtype)} for c in df.columns]
    return rows, columns_meta
