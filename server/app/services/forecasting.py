"""Time-series forecasting on monthly aggregates.

Methods:
  - linear         — OLS trend over the whole series (stable, long-term)
  - holt           — Holt's linear trend with exponential smoothing (reacts to recent change)
  - moving_average — 3-month rolling mean (baseline, no trend)
"""

import numpy as np
import pandas as pd


def _month_key(ts: pd.Timestamp) -> str:
    return ts.strftime("%Y-%m")


def _holt_forecast(ys: np.ndarray, periods: int, alpha: float = 0.5, beta: float = 0.3) -> list[float]:
    """Holt's two-parameter exponential smoothing (level + trend)."""
    if len(ys) == 0:
        return [0.0] * periods
    level = float(ys[0])
    trend = float(ys[1] - ys[0]) if len(ys) > 1 else 0.0
    for y in ys[1:]:
        prev_level = level
        level = alpha * float(y) + (1 - alpha) * (level + trend)
        trend = beta * (level - prev_level) + (1 - beta) * trend
    return [level + (i + 1) * trend for i in range(periods)]


def compute_forecast(
    rows: list[dict],
    date_column: str,
    value_column: str,
    periods: int = 6,
    method: str = "linear",
    category: str | None = None,
) -> dict:
    df = pd.DataFrame(rows)
    if df.empty or date_column not in df.columns or value_column not in df.columns:
        return {}

    if category:
        cat_cols = [c for c in df.columns if c.lower() in ("category", "type")]
        if cat_cols:
            df = df[df[cat_cols[0]].astype(str).str.lower() == str(category).lower()]

    dates = pd.to_datetime(df[date_column], errors="coerce")
    values = pd.to_numeric(df[value_column], errors="coerce")
    frame = pd.DataFrame({"period": dates, "value": values}).dropna()

    if frame.empty:
        return {}

    monthly = frame.groupby(frame["period"].dt.to_period("M"))["value"].sum().sort_index()
    history = [{"period": str(p), "value": round(float(v), 2)} for p, v in monthly.items()]
    ys = monthly.values.astype(float)
    last_period = monthly.index[-1]

    if method == "holt":
        vals = _holt_forecast(ys, periods)
        forecast = [{"period": str(last_period + (i + 1)), "value": round(float(v), 2)} for i, v in enumerate(vals)]
        used = "holt" if len(ys) >= 2 else "moving_average"
    elif method == "moving_average" or len(ys) < 2:
        forecast: list[dict] = []
        window = list(ys)
        for i in range(periods):
            nxt = float(np.mean(window[-3:])) if len(window) else 0.0
            nxt_period = last_period + (i + 1)
            forecast.append({"period": str(nxt_period), "value": round(nxt, 2)})
            window.append(nxt)
        used = "moving_average"
    else:
        slope, intercept = np.polyfit(np.arange(len(ys)), ys, 1)
        forecast = []
        for i in range(periods):
            x = len(ys) + i
            nxt_period = last_period + (i + 1)
            forecast.append({"period": str(nxt_period), "value": round(float(slope * x + intercept), 2)})
        used = "linear"

    return {
        "history": history,
        "forecast": forecast,
        "method": used,
        "next_periods": periods,
    }
