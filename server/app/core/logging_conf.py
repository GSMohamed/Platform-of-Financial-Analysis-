import logging
import sys


def setup_logging(level: str = "INFO") -> logging.Logger:
    """Structured console logging for the whole application."""
    fmt = "%(asctime)s | %(levelname)-8s | %(name)s | %(message)s"
    logging.basicConfig(stream=sys.stdout, level=level.upper(), format=fmt, force=True)
    logging.getLogger("uvicorn.access").setLevel(logging.WARNING)
    return logging.getLogger("finance_analyzer")
