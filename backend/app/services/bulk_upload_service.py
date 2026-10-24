import csv
import io
from openpyxl import load_workbook
from sqlalchemy.orm import Session
from app.models.student import Student


def process_bulk_file(file_bytes: bytes, filename: str, db: Session) -> dict:
    rows = []
    
    # 1. Check whether file is Excel (.xlsx) or CSV
    if filename.endswith(".xlsx"):
        workbook = load_workbook(filename=io.BytesIO(file_bytes), data_only=True)
        sheet = workbook.active
        # Header skip karke data rows uthana
        for row in sheet.iter_rows(min_row=2, values_only=True):
            if any(row):  # Empty row skip
                rows.append({
                    "roll_number": str(row[0]).strip(),
                    "full_name": str(row[1]).strip(),
                    "department": str(row[2]).strip(),
                    "batch": str(row[3]).strip(),
                    "email": str(row[4]).strip(),
                    "mobile_number": str(row[5]).strip(),
                    "current_sem": int(row[6]),
                    "dob": str(row[7]).strip(),
                })
    elif filename.endswith(".csv"):
        decoded = file_bytes.decode("utf-8").splitlines()
        reader = csv.reader(decoded)
        next(reader, None)  # Skip header
        for row in reader:
            if row and any(row):
                rows.append({
                    "roll_number": row[0].strip(),
                    "full_name": row[1].strip(),
                    "department": row[2].strip(),
                    "batch": row[3].strip(),
                    "email": row[4].strip(),
                    "mobile_number": row[5].strip(),
                    "current_sem": int(row[6].strip()),
                    "dob": row[7].strip(),
                })
    else:
        raise ValueError("Sirf .xlsx ya .csv file allowed hai.")

    # 2. Database me insert karna (Duplicate check ke sath)
    inserted_count = 0
    skipped_count = 0

    for data in rows:
        existing = db.query(Student).filter(
            (Student.roll_number == data["roll_number"]) | (Student.email == data["email"])
        ).first()

        if existing:
            skipped_count += 1
            continue

        student = Student(**data)
        db.add(student)
        inserted_count += 1

    db.commit()
    return {
        "status": "success",
        "total_records": len(rows),
        "inserted": inserted_count,
        "skipped_duplicates": skipped_count
    }