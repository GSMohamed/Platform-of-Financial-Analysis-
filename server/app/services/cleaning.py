import re

import pandas as pd


def clean_dataframe(df: pd.DataFrame) -> tuple[pd.DataFrame, dict]:
    """Run the automatic cleaning pipeline and return (clean_df, report).

    Rules: trim strings -> drop exact duplicates -> unify missing values ->
    numeric coercion -> date coercion -> median/mode imputation.
    """
    actions: list[dict] = []

    def add(rule: str, column: str | None, affected: int, detail: str) -> None:
        if affected:
            actions.append({"rule": rule, "column": column, "affected": int(affected), "detail": detail})

    nulls_before = int(df.isna().sum().sum())

    # 1) Trim whitespace on string-like columns
    trimmed = 0
    for col in df.columns:
        if df[col].dtype == object:
            before_non_null = df[col].dropna()
            if len(before_non_null):
                stripped = before_non_null.astype(str).str.strip()
                trimmed += int((before_non_null.astype(str) != stripped).sum())
                df[col] = df[col].apply(lambda v: v.strip() if isinstance(v, str) else v)
    add("trim_whitespace", None, trimmed, "Removed leading/trailing spaces in text columns")

    # 2) Drop exact duplicate rows
    rows_before = len(df)
    df = df.drop_duplicates().reset_index(drop=True)
    add("drop_duplicates", None, rows_before - len(df), "Removed exact duplicate rows")

    # 3) Numeric coercion: text columns whose values look numeric
    date_pat = re.compile(r"^\d{4}-\d{2}-\d{2}$|^\d{1,2}/\d{1,2}/\d{4}$|^\d{4}/\d{1,2}/\d{1,2}$")
    for col in df.columns:
        if df[col].dtype == object:
            sample = df[col].dropna().astype(str).head(50)
            if len(sample) and all(re.fullmatch(r"-?\d+(\.\d+)?", v.replace(",", "")) for v in sample):
                coerced = pd.to_numeric(df[col].astype(str).str.replace(",", "", regex=False), errors="coerce")
                changed = int((coerced.notna() & df[col].notna()).sum())
                if changed:
                    df[col] = coerced
                    add("coerce_numeric", col, changed, "Converted numeric-looking text to numbers")
                    continue
            if len(sample) and all(date_pat.match(v) for v in sample):
                parsed = pd.to_datetime(df[col], errors="coerce")
                changed = int(parsed.notna().sum())
                if changed:
                    df[col] = parsed.dt.strftime("%Y-%m-%d")
                    add("coerce_date", col, changed, "Standardized dates to ISO format (YYYY-MM-DD)")

    # 4) Imputation
    for col in df.columns:
        nulls = int(df[col].isna().sum())
        if not nulls:
            continue
        if pd.api.types.is_numeric_dtype(df[col]):
            median = df[col].median()
            if pd.notna(median):
                df[col] = df[col].fillna(median)
                add("impute_median", col, nulls, f"Filled missing values with the median ({median})")
        else:
            mode = df[col].mode(dropna=True)
            if len(mode):
                df[col] = df[col].fillna(mode.iloc[0])
                add("impute_mode", col, nulls, f"Filled missing values with the most frequent value ({mode.iloc[0]!r})")

    nulls_after = int(df.isna().sum().sum())
    report = {
        "rows_before": rows_before,
        "rows_after": len(df),
        "nulls_before": nulls_before,
        "nulls_after": nulls_after,
        "actions": actions,
    }
    return df, report


def dataframe_from_rows(rows: list[dict]) -> pd.DataFrame:
    return pd.DataFrame(rows)


def rows_from_dataframe(df: pd.DataFrame) -> list[dict]:
    for col in df.columns:
        if pd.api.types.is_datetime64_any_dtype(df[col]):
            df[col] = df[col].dt.strftime("%Y-%m-%d")
    obj = df.astype(object).where(pd.notna(df), None)
    return obj.to_dict(orient="records")
