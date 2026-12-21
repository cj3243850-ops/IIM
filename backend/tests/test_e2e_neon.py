import os
import sys
from datetime import date, timedelta
from pathlib import Path
from uuid import UUID

from fastapi.testclient import TestClient
from sqlalchemy import text

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from app.main import app
from app.core.rate_limit import rate_limiter
from app.db.session import SessionLocal

client = TestClient(app)


def _login(role: str, identifier: str, email: str, password: str):
    rate_limiter.reset_all()
    resp = client.post(
        "/api/v1/auth/login",
        json={
            "role": role,
            "identifier": identifier,
            "email": email,
            "password": password,
        },
    )
    assert resp.status_code == 200, f"Login failed for {identifier}: {resp.text}"
    return resp.json()


def test_health_neon():
    resp = client.get("/health")
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "ok"
    assert body["database"] == "connected"


def test_auth_and_role_scoping():
    # 1. Student login
    stu_auth = _login("STUDENT", "25CS01", "rahul.sharma@campus.edu", "pass123")
    assert stu_auth["role"] == "STUDENT"
    assert stu_auth["user"]["role_scope"] == "student"
    assert stu_auth["user"]["roll_number"] == "25CS01"
    assert stu_auth["user"]["student_id"]
    stu_headers = {"Authorization": f"Bearer {stu_auth['access_token']}"}

    me_stu = client.get("/api/v1/auth/me", headers=stu_headers)
    assert me_stu.status_code == 200
    assert me_stu.json()["roll_number"] == "25CS01"

    # Cross-student scoping must fail
    cross_stu = client.get("/api/v1/profile/26CSA01", headers=stu_headers)
    assert cross_stu.status_code == 403

    # Student calling faculty endpoint must fail
    stu_fac = client.get("/api/v1/faculty/announcements", headers=stu_headers)
    assert stu_fac.status_code == 403

    # 2. Faculty login
    fac_auth = _login("FACULTY", "FAC-CSE-05", "vikram.rathore@campus.edu", "pass123")
    assert fac_auth["role"] == "FACULTY"
    assert fac_auth["user"]["role_scope"] == "faculty"
    assert fac_auth["user"]["faculty_id"]
    assert fac_auth["user"]["faculty_user_id"] == "FAC-CSE-05"
    fac_headers = {"Authorization": f"Bearer {fac_auth['access_token']}"}

    me_fac = client.get("/api/v1/auth/me", headers=fac_headers)
    assert me_fac.status_code == 200
    assert me_fac.json()["faculty_user_id"] == "FAC-CSE-05"

    # 3. Parent login (multi-ward)
    par_auth = _login("PARENT", "mukesh_parent", "mukesh_parent@campus.edu", "pass123")
    assert par_auth["role"] == "PARENT"
    assert par_auth["user"]["role_scope"] == "parent"
    assert "24CEB01" in par_auth["user"]["child_roll_numbers"]
    assert len(par_auth["user"]["child_ids"]) == 5
    par_headers = {"Authorization": f"Bearer {par_auth['access_token']}"}

    # Parent accessing unlinked student must fail
    unlinked = client.get("/api/v1/parents/wards/25CS01/attendance", headers=par_headers)
    assert unlinked.status_code == 403


def test_student_portal_e2e_and_read_receipts():
    stu_auth = _login("STUDENT", "25CS01", "rahul.sharma@campus.edu", "pass123")
    headers = {"Authorization": f"Bearer {stu_auth['access_token']}"}

    # Dashboard summary
    dash = client.get("/api/v1/students/25CS01/dashboard", headers=headers)
    assert dash.status_code == 200, dash.text
    d = dash.json()
    assert d["profile"]["roll_number"] == "25CS01"
    assert d["attendance"]["total_classes"] >= 2
    assert len(d["academics"]["semester_records"]) >= 2
    assert len(d["academics"]["midterm_marks"]) >= 1
    assert d["fees"]["status"] == "PAID"
    assert d["fees"]["total_paid"] == 55000.0
    assert d["fees"]["total_due"] == 0.0

    # Attendance history & subject-wise
    att = client.get("/api/v1/attendance/25CS01", headers=headers)
    assert att.status_code == 200
    assert len(att.json()["subject_wise"]) >= 1
    assert att.json()["records"][0]["subject_code"]

    # Timetable (Sem 3 CSE A)
    tt = client.get("/api/v1/timetable/25CS01", headers=headers)
    assert tt.status_code == 200
    assert len(tt.json()) >= 1

    # Academics (Sem 1-4 check on 24CEB01)
    stu2 = _login("STUDENT", "24CEB01", "rajesh.saxena.24ceb01@campus.edu", "pass123")
    h2 = {"Authorization": f"Bearer {stu2['access_token']}"}
    acad2 = client.get("/api/v1/academics/24CEB01", headers=h2)
    assert acad2.status_code == 200
    sems = [s["semester"] for s in acad2.json()["semester_records"]]
    assert sems == [1, 2, 3, 4]
    assert len(acad2.json()["endterm_marks"]) >= 3
    assert len(acad2.json()["midterm_marks"]) >= 2
    assert len(acad2.json()["semester_records"][-1]["subjects"]) >= 3

    # Read receipts persistence
    anns = client.get("/api/v1/announcements/25CS01", headers=headers)
    assert anns.status_code == 200
    ann_list = anns.json()
    assert len(ann_list) >= 1
    target_ann_id = ann_list[0]["id"]

    read_resp = client.post(
        f"/api/v1/announcements/{target_ann_id}/read",
        json={"roll_number": "25CS01"},
        headers=headers,
    )
    assert read_resp.status_code == 200
    assert read_resp.json()["is_read"] is True

    anns_after = client.get("/api/v1/announcements/25CS01", headers=headers).json()
    matched = [a for a in anns_after if a["id"] == target_ann_id][0]
    assert matched["is_read"] is True

    # Clean up test read receipt
    with SessionLocal() as db:
        db.execute(
            text("DELETE FROM public.announcement_read_receipts WHERE announcement_id = :aid AND roll_number = '25CS01'"),
            {"aid": UUID(target_ann_id)},
        )
        db.commit()


def test_faculty_portal_e2e_and_section_consistency():
    fac_auth = _login("FACULTY", "FAC-CSE-05", "vikram.rathore@campus.edu", "pass123")
    headers = {"Authorization": f"Bearer {fac_auth['access_token']}"}
    fac_id = fac_auth["user"]["faculty_id"]

    # Profile & Allocations & Timetable
    prof = client.get(f"/api/v1/faculty/profile/{fac_id}", headers=headers)
    assert prof.status_code == 200
    assert prof.json()["employee_code"] == "FAC-CSE-05"

    allocs = client.get(f"/api/v1/faculty/allocations/{fac_id}", headers=headers)
    assert allocs.status_code == 200
    assert len(allocs.json()) >= 1

    tt = client.get(f"/api/v1/timetable/faculty/{fac_id}", headers=headers)
    assert tt.status_code == 200

    # Student Lookup
    roster = client.get(
        "/api/v1/faculty/students?department_code=CSE&semester=3&batch=ALL&section=A",
        headers=headers,
    )
    assert roster.status_code == 200
    roster_list = roster.json()
    assert len(roster_list) >= 5
    sec_a_rolls = [r["roll_number"] for r in roster_list]

    # Section-transfer consistency check: Sec B student cannot be punched in Sec A session
    sec_b = client.get(
        "/api/v1/faculty/students?department_code=CSE&semester=3&batch=ALL&section=B",
        headers=headers,
    ).json()
    assert len(sec_b) >= 1
    sec_b_roll = sec_b[0]["roll_number"]

    bad_punch = client.post(
        "/api/v1/faculty/attendance/mark",
        headers=headers,
        json={
            "faculty_id": fac_id,
            "subject_code": "CS301",
            "course_type": "RTU_THEORY",
            "department_code": "CSE",
            "semester": 3,
            "batch": "2025-2029",
            "section": "A",
            "session_date": str(date.today() + timedelta(days=30)),
            "attendance": [{"roll_number": sec_b_roll, "status": "PRESENT"}],
        },
    )
    assert bad_punch.status_code == 400

    # Valid punch + edit by exact session_id
    test_date = str(date.today() + timedelta(days=30))
    created_session_id = None
    created_ann_id = None
    try:
        punch = client.post(
            "/api/v1/faculty/attendance/mark",
            headers=headers,
            json={
                "faculty_id": fac_id,
                "subject_code": "CS301",
                "course_type": "RTU_THEORY",
                "department_code": "CSE",
                "semester": 3,
                "batch": "2025-2029",
                "section": "A",
                "session_date": test_date,
                "attendance": [
                    {"roll_number": sec_a_rolls[0], "status": "PRESENT"},
                    {"roll_number": sec_a_rolls[1], "status": "ABSENT"},
                ],
            },
        )
        assert punch.status_code == 201, punch.text
        created_session_id = punch.json()["session_id"]

        detail = client.get(f"/api/v1/faculty/attendance/session-detail/{created_session_id}", headers=headers)
        assert detail.status_code == 200
        assert detail.json()["total_present"] == 1
        assert detail.json()["total_absent"] == 1

        edit = client.put(
            f"/api/v1/faculty/attendance/session-detail/{created_session_id}",
            headers=headers,
            json={
                "records": [
                    {"roll_number": sec_a_rolls[0], "status": "ABSENT"},
                    {"roll_number": sec_a_rolls[1], "status": "PRESENT"},
                ]
            },
        )
        assert edit.status_code == 200, edit.text

        detail_after = client.get(f"/api/v1/faculty/attendance/session-detail/{created_session_id}", headers=headers)
        assert detail_after.status_code == 200
        rec_map = {r["roll_number"]: r["status"] for r in detail_after.json()["records"]}
        assert rec_map[sec_a_rolls[0]] == "ABSENT"
        assert rec_map[sec_a_rolls[1]] == "PRESENT"

        # Publish announcement
        ann_resp = client.post(
            "/api/v1/faculty/announcements/send",
            headers=headers,
            json={
                "faculty_id": fac_id,
                "title": "E2E Neon Verification Notice",
                "content": "Automated verification test circular.",
                "target_audience": "STUDENTS",
                "target_batch": "2025-2029",
                "department_code": "CSE",
                "target_section": "A",
            },
        )
        assert ann_resp.status_code == 201, ann_resp.text
        created_ann_id = ann_resp.json()["id"]
    finally:
        with SessionLocal() as db:
            if created_session_id:
                db.execute(text("DELETE FROM public.attendance_sessions WHERE id = :sid"), {"sid": UUID(created_session_id)})
            if created_ann_id:
                db.execute(text("DELETE FROM public.announcements WHERE id = :aid"), {"aid": UUID(created_ann_id)})
            db.commit()


def test_parent_portal_e2e():
    # Parent with duplicate DB mapping deduplication check (6 rows -> 5 unique wards)
    par1 = _login("PARENT", "suresh_parent", "suresh_parent@campus.edu", "pass123")
    h1 = {"Authorization": f"Bearer {par1['access_token']}"}
    wards1 = client.get("/api/v1/parents/my-wards", headers=h1)
    assert wards1.status_code == 200
    w1_rolls = [w["roll_number"] for w in wards1.json()["wards"]]
    assert wards1.json()["total_wards"] == 5
    assert len(set(w1_rolls)) == 5
    assert "25CS01" in w1_rolls

    # Multi-ward parent
    par2 = _login("PARENT", "mukesh_parent", "mukesh_parent@campus.edu", "pass123")
    h2 = {"Authorization": f"Bearer {par2['access_token']}"}
    wards2 = client.get("/api/v1/parents/my-wards", headers=h2)
    assert wards2.status_code == 200
    assert wards2.json()["total_wards"] == 5

    att = client.get("/api/v1/parents/wards/24CEB01/attendance", headers=h2)
    assert att.status_code == 200

    acad = client.get("/api/v1/parents/wards/24CEB01/academics", headers=h2)
    assert acad.status_code == 200
    assert len(acad.json()["semester_records"]) == 4

    fees = client.get("/api/v1/parents/wards/24CEB01/fees", headers=h2)
    assert fees.status_code == 200
    assert fees.json()["status"] == "PENDING"
    assert fees.json()["total_due"] == 55000.0

    anns = client.get("/api/v1/parents/wards/24CEB01/announcements", headers=h2)
    assert anns.status_code == 200
    assert isinstance(anns.json(), list)


def test_double_submit_and_transaction_safety():
    from concurrent.futures import ThreadPoolExecutor

    fac_auth = _login("FACULTY", "FAC-CSE-05", "vikram.rathore@campus.edu", "pass123")
    fac_headers = {"Authorization": f"Bearer {fac_auth['access_token']}"}
    fac_id = fac_auth["user"]["faculty_id"]

    stu_auth = _login("STUDENT", "25CS01", "rahul.sharma@campus.edu", "pass123")
    stu_headers = {"Authorization": f"Bearer {stu_auth['access_token']}"}

    roster = client.get(
        "/api/v1/faculty/students?department_code=CSE&semester=3&batch=ALL&section=A",
        headers=fac_headers,
    ).json()
    sec_a_rolls = [r["roll_number"] for r in roster[:2]]
    test_date = str(date.today() + timedelta(days=31))

    created_session_id = None
    created_ann_ids = []
    try:
        # 1. Concurrent double-submit attendance punch (also includes duplicate roll in payload)
        punch_payload = {
            "faculty_id": fac_id,
            "subject_code": "CS301",
            "course_type": "RTU_THEORY",
            "department_code": "CSE",
            "semester": 3,
            "batch": "2025-2029",
            "section": "A",
            "session_date": test_date,
            "attendance": [
                {"roll_number": sec_a_rolls[0], "status": "PRESENT"},
                {"roll_number": sec_a_rolls[1], "status": "ABSENT"},
                {"roll_number": sec_a_rolls[0], "status": "PRESENT"},
            ],
        }

        def _do_punch():
            return client.post("/api/v1/faculty/attendance/mark", headers=fac_headers, json=punch_payload)

        with ThreadPoolExecutor(max_workers=2) as pool:
            r1, r2 = [f.result() for f in (pool.submit(_do_punch), pool.submit(_do_punch))]

        assert r1.status_code == 201, r1.text
        assert r2.status_code == 201, r2.text
        assert r1.json()["session_id"] == r2.json()["session_id"]
        created_session_id = r1.json()["session_id"]

        # Verify DB has exactly 1 session and 2 records (no duplicates)
        with SessionLocal() as db:
            sess_cnt = db.execute(
                text("""
                    SELECT count(*) FROM public.attendance_sessions
                    WHERE faculty_id = :fid AND subject_code = 'CS301' AND session_date = :dt AND section = 'A'
                """),
                {"fid": UUID(fac_id), "dt": date.fromisoformat(test_date)},
            ).scalar()
            rec_cnt = db.execute(
                text("SELECT count(*) FROM public.attendance_records WHERE session_id = :sid"),
                {"sid": UUID(created_session_id)},
            ).scalar()
            assert sess_cnt == 1, f"Expected 1 session, got {sess_cnt}"
            assert rec_cnt == 2, f"Expected 2 records, got {rec_cnt}"

        # 2. Invalid status & empty records rejection (422)
        bad_status = client.put(
            f"/api/v1/faculty/attendance/session-detail/{created_session_id}",
            headers=fac_headers,
            json={"records": [{"roll_number": sec_a_rolls[0], "status": "INVALID"}]},
        )
        assert bad_status.status_code == 422

        empty_edit = client.put(
            f"/api/v1/faculty/attendance/session-detail/{created_session_id}",
            headers=fac_headers,
            json={"records": []},
        )
        assert empty_edit.status_code == 422

        # Valid edit must update in place without duplicating rows
        valid_edit = client.put(
            f"/api/v1/faculty/attendance/session-detail/{created_session_id}",
            headers=fac_headers,
            json={"records": [{"roll_number": sec_a_rolls[0], "status": "ABSENT"}]},
        )
        assert valid_edit.status_code == 200
        with SessionLocal() as db:
            rec_cnt_after = db.execute(
                text("SELECT count(*) FROM public.attendance_records WHERE session_id = :sid"),
                {"sid": UUID(created_session_id)},
            ).scalar()
            assert rec_cnt_after == 2

        # 3. Announcement double-submit idempotency
        ann_payload = {
            "faculty_id": fac_id,
            "title": "Double Submit Guard Test",
            "content": "Should only persist once in 15s window.",
            "target_audience": "STUDENTS",
            "target_batch": "2025-2029",
            "department_code": "CSE",
            "target_section": "A",
        }
        a1 = client.post("/api/v1/faculty/announcements/send", headers=fac_headers, json=ann_payload)
        a2 = client.post("/api/v1/faculty/announcements/send", headers=fac_headers, json=ann_payload)
        assert a1.status_code == 201 and a2.status_code == 201
        assert a1.json()["id"] == a2.json()["id"]
        created_ann_ids.append(a1.json()["id"])

        # 4. Read receipt double-submit idempotency
        target_aid = a1.json()["id"]
        rr1 = client.post(f"/api/v1/announcements/{target_aid}/read", json={"roll_number": "25CS01"}, headers=stu_headers)
        rr2 = client.post(f"/api/v1/announcements/{target_aid}/read", json={"roll_number": "25CS01"}, headers=stu_headers)
        assert rr1.status_code == 200 and rr2.status_code == 200
        with SessionLocal() as db:
            rr_cnt = db.execute(
                text("""
                    SELECT count(*) FROM public.announcement_read_receipts
                    WHERE announcement_id = :aid AND roll_number = '25CS01'
                """),
                {"aid": UUID(target_aid)},
            ).scalar()
            assert rr_cnt == 1
    finally:
        with SessionLocal() as db:
            if created_session_id:
                db.execute(text("DELETE FROM public.attendance_sessions WHERE id = :sid"), {"sid": UUID(created_session_id)})
            for aid in created_ann_ids:
                db.execute(text("DELETE FROM public.announcements WHERE id = :aid"), {"aid": UUID(aid)})
            db.commit()


def test_role_inferred_email_login():
    rate_limiter.reset_all()
    with SessionLocal() as db:
        db.execute(text("DELETE FROM public.auth_lockouts"))
        db.commit()

    # Verify LoginScreen.jsx flow (email + password without explicit role)
    for email, expected_role in [
        ("rahul.sharma@campus.edu", "STUDENT"),
        ("vikram.rathore@campus.edu", "FACULTY"),
        ("suresh_parent@campus.edu", "PARENT"),
    ]:
        resp = client.post("/api/v1/auth/login", json={"email": email, "password": "pass123"})
        assert resp.status_code == 200, f"Email login failed for {email}: {resp.text}"
        body = resp.json()
        assert body["role"] == expected_role
        assert body["access_token"] and body["refresh_token"]

        if expected_role == "FACULTY":
            fac_headers = {"Authorization": f"Bearer {body['access_token']}"}
            roster = client.get(
                "/api/v1/faculty/students?department_code=CSE&semester=3&section=A&subject_code=CS301",
                headers=fac_headers,
            )
            assert roster.status_code == 200
            items = roster.json()
            assert len(items) > 0
            assert "overall_percentage" in items[0]
            assert "subject_percentage" in items[0]


if __name__ == "__main__":
    test_health_neon()
    test_auth_and_role_scoping()
    test_role_inferred_email_login()
    test_student_portal_e2e_and_read_receipts()
    test_faculty_portal_e2e_and_section_consistency()
    test_parent_portal_e2e()
    test_double_submit_and_transaction_safety()
    print("ALL_E2E_NEON_TESTS_PASSED")
