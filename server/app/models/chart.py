from datetime import datetime

from sqlalchemy import JSON, DateTime, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class Chart(Base):
    """A saved chart definition from the Chart Studio (ECharts-flavoured config)."""

    __tablename__ = "charts"

    id: Mapped[int] = mapped_column(primary_key=True)
    title: Mapped[str] = mapped_column(String(255))
    type: Mapped[str] = mapped_column(String(50))  # line | bar | area | pie | scatter
    dataset_id: Mapped[int | None] = mapped_column(Integer, ForeignKey("datasets.id"), nullable=True)
    x_column: Mapped[str] = mapped_column(String(255), default="")
    y_columns: Mapped[list] = mapped_column(JSON, default=list)
    agg: Mapped[str] = mapped_column(String(20), default="sum")  # sum | avg | count | min | max
    category: Mapped[str] = mapped_column(String(255), default="")  # optional category filter
    colors: Mapped[list] = mapped_column(JSON, default=list)
    options: Mapped[dict] = mapped_column(JSON, default=dict)  # extras: legend, labels, stacking...
    owner_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id"), index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
