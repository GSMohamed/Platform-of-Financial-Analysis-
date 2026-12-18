"""The three financial statements, derived from ledger-style category sums."""

from app.services.financial_metrics import category_sums


def _line(label: str, amount: float | None) -> dict:
    return {"line": label, "amount": round(amount, 2) if amount is not None else 0.0}


def build_statements(rows: list[dict]) -> dict:
    sums = category_sums(rows)
    if not sums:
        return {}

    revenue = sums.get("revenue", 0.0)
    cogs = sums.get("cogs", 0.0)
    opex = sums.get("opex", 0.0)
    other_income = sums.get("other_income", 0.0)
    taxes = sums.get("tax", 0.0)

    gross_profit = revenue - cogs
    operating_profit = gross_profit - opex
    net_profit = operating_profit + other_income - taxes

    income_statement = {
        "lines": [
            _line("Revenue", revenue),
            _line("Cost of Goods Sold (COGS)", -cogs),
            _line("Gross Profit", gross_profit),
            _line("Operating Expenses (Opex)", -opex),
            _line("Operating Profit", operating_profit),
            _line("Other Income", other_income),
            _line("Taxes", -taxes),
            _line("Net Profit", net_profit),
        ],
        "totals": {"revenue": revenue, "gross_profit": gross_profit, "operating_profit": operating_profit, "net_profit": net_profit},
    }

    cash = sums.get("cash", 0.0)
    inventory = sums.get("inventory", 0.0)
    current_asset = sums.get("current_asset", 0.0)
    non_current_asset = sums.get("non_current_asset", 0.0)
    total_assets = cash + inventory + current_asset + non_current_asset

    current_liability = sums.get("current_liability", 0.0)
    non_current_liability = sums.get("non_current_liability", 0.0)
    total_liabilities = current_liability + non_current_liability
    equity = sums.get("equity", 0.0)

    balance_sheet = {
        "assets": [
            _line("Cash & Equivalents", cash),
            _line("Inventory", inventory),
            _line("Current Assets", current_asset),
            _line("Non-Current Assets", non_current_asset),
            _line("Total Assets", total_assets),
        ],
        "liabilities": [
            _line("Current Liabilities", current_liability),
            _line("Non-Current Liabilities", non_current_liability),
            _line("Total Liabilities", total_liabilities),
        ],
        "equity": [_line("Shareholders Equity", equity), _line("Total Liabilities + Equity", total_liabilities + equity)],
        "totals": {
            "total_assets": total_assets,
            "total_liabilities": total_liabilities,
            "equity": equity,
        },
    }
    balanced = abs(total_assets - (total_liabilities + equity)) < 0.01

    cf_operating = sums.get("cf_operating_in", 0.0) - sums.get("cf_operating_out", 0.0)
    cf_investing = sums.get("cf_investing_in", 0.0) - sums.get("cf_investing_out", 0.0)
    cf_financing = sums.get("cf_financing_in", 0.0) - sums.get("cf_financing_out", 0.0)
    net_change = cf_operating + cf_investing + cf_financing

    cash_flow = {
        "sections": [
            {"section": "Operating Activities", "amount": round(cf_operating, 2)},
            {"section": "Investing Activities", "amount": round(cf_investing, 2)},
            {"section": "Financing Activities", "amount": round(cf_financing, 2)},
            {"section": "Net Change in Cash", "amount": round(net_change, 2)},
        ],
        "totals": {"operating": cf_operating, "investing": cf_investing, "financing": cf_financing, "net_change": net_change},
    }

    return {
        "income_statement": income_statement,
        "balance_sheet": balance_sheet,
        "cash_flow": cash_flow,
        "balanced": balanced,
    }
