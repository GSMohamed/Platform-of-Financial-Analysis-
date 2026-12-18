"""Time-series forecasting (linear trend / moving average) on monthly aggregates."""

import numpy as np
import pandas as pd


def _month_key(ts: pd.Timestamp) -> str:
    return ts.strftime("%Y-%m")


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

    if method == "moving_average" or len(ys) < 2:
        forecast: list[dict] = []
        window = list(ys)
        for i in range(periods):
            nxt = float(np.mean(window[-3:])) if len(window) else 0.0
            nxt_period = last_period + (i + 1)
            forecast.append({"period": str(nxt_period), "value": round(nxt, 2)})
            window.append(nxt)
    else:
        slope, intercept = np.polyfit(np.arange(len(ys)), ys, 1)
        forecast = []
        for i in range(periods):
            x = len(ys) + i
            nxt_period = last_period + (i + 1)
            forecast.append({"period": str(nxt_period), "value": round(float(slope * x + intercept), 2)})

    return {
        "history": history,
        "forecast": forecast,
        "method": "moving_average" if method == "moving_average" or len(ys) < 2 else "linear",
        "next_periods": periods,
    }
