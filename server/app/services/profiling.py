import math

import pandas as pd


def _num(x) -> float | None:
    try:
        f = float(x)
        if math.isnan(f) or math.isinf(f):
            return None
        return round(f, 4)
    except (TypeError, ValueError):
        return None


def profile_dataframe(df: pd.DataFrame) -> dict:
    """Per-column statistics used by the Data Lab profiling step."""
    stats: list[dict] = []
    for col in df.columns:
        series = df[col]
        nulls = int(series.isna().sum())
        unique = int(series.nunique(dropna=True))
        entry: dict = {
            "name": str(col),
            "dtype": str(series.dtype),
            "nulls": nulls,
            "unique": unique,
        }
        if pd.api.types.is_numeric_dtype(series) and not pd.api.types.is_bool_dtype(series):
            desc = series.describe()
            entry.update(
                min=_num(desc.get("min")),
                max=_num(desc.get("max")),
                mean=_num(desc.get("mean")),
                median=_num(series.median()),
                std=_num(desc.get("std")),
            )
        else:
            top = series.value_counts(dropna=True).head(3)
            entry["top_values"] = [{"value": str(k), "count": int(v)} for k, v in top.items()]
        stats.append(entry)
    return {"rows": int(df.shape[0]), "columns": int(df.shape[1]), "stats": stats}
