"""Regenerate the physical dictionary from the same mappings Alembic sees."""

from sqlalchemy.dialects.mysql import dialect
from sqlalchemy import CheckConstraint, UniqueConstraint

from . import models
from .core import root


def dictionary():
    yield "# Physical database dictionary"
    yield ""
    yield "Generated with `python -m app.dictionary`. See [business rules](data-dictionary.md)."
    for table in models.Base.metadata.sorted_tables:
        yield ""
        yield f"## `{table.name}`"
        yield ""
        yield "| Column | MySQL type | Nullable | Keys and references |"
        yield "| --- | --- | --- | --- |"
        for column in table.columns:
            keys = ["PK"] if column.primary_key else []
            if column is table.autoincrement_column:
                keys.append("AUTO_INCREMENT")
            for fk in column.foreign_keys:
                keys.append(
                    f"FK → {fk.target_fullname} ON DELETE {fk.ondelete or 'RESTRICT'}"
                )
            nullable = "Yes" if column.nullable else "No"
            yield f"| `{column.name}` | {column.type.compile(dialect=dialect())} | {nullable} | {', '.join(keys)} |"
        rules = []
        for constraint in table.constraints:
            if isinstance(constraint, CheckConstraint):
                rules.append(f"Check `{constraint.sqltext}`")
            if isinstance(constraint, UniqueConstraint):
                rules.append("Unique `" + ", ".join(constraint.columns.keys()) + "`")
        for index in table.indexes:
            rules.append("Index `" + ", ".join(index.columns.keys()) + "`")
        if rules:
            yield ""
            yield from ("- " + rule for rule in sorted(rules))


if __name__ == "__main__":
    output = root / "docs/database/columns.md"
    output.write_text("\n".join(dictionary()) + "\n", encoding="utf-8")
