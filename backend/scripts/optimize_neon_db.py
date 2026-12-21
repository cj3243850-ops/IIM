from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from sqlalchemy import text
from app.db.session import engine


def _run_sql_file(sql_path: Path) -> int:
    sql_text = sql_path.read_text(encoding="utf-8")
    statements = [
        stmt.strip()
        for stmt in sql_text.split(";")
        if stmt.strip() and not all(
            line.strip().startswith("--") or not line.strip()
            for line in stmt.splitlines()
        )
    ]
    with engine.begin() as conn:
        for stmt in statements:
            conn.execute(text(stmt))
    return len(statements)


def apply_optimizations() -> None:
    count = 0
    for filename in ("optimize_indexes.sql", "security_tables.sql"):
        path = ROOT / "migrations" / filename
        if path.exists():
            count += _run_sql_file(path)

    with engine.connect() as conn:
        rows = conn.execute(
            text("""
                SELECT tablename, indexname
                FROM pg_indexes
                WHERE schemaname = 'public'
                  AND (
                    indexname LIKE 'idx_%'
                    OR tablename IN ('announcement_read_receipts', 'refresh_tokens', 'auth_lockouts')
                  )
                ORDER BY tablename, indexname
            """)
        ).fetchall()
        print(f"Applied {count} statements. Verified {len(rows)} optimization & security indexes:")
        for tbl, idx in rows:
            print(f"  - {tbl}.{idx}")


if __name__ == "__main__":
    apply_optimizations()
