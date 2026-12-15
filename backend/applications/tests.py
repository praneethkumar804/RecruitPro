from datetime import timedelta

import pytest
from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from django.utils import timezone
from rest_framework.test import APIClient
from companies.models import Company
from jobs.models import Job
from applications.models import Application, Resume

User = get_user_model()


@pytest.mark.django_db
def test_candidate_can_upload_resume(tmp_path):
    candidate = User.objects.create_user(
        email="candidate@example.com",
        username="candidate",
        password="StrongPass!234",
        role="CANDIDATE",
    )
    client = APIClient()
    client.force_authenticate(user=candidate)
    resume = SimpleUploadedFile(
        "candidate-resume.pdf",
        b"%PDF-1.4 test resume",
        content_type="application/pdf",
    )

    with override_settings(MEDIA_ROOT=tmp_path):
        response = client.post("/api/resumes/", {"file": resume}, format="multipart")

    assert response.status_code == 201
    assert response.data["original_name"] == "candidate-resume.pdf"


@pytest.mark.django_db
def test_employer_applications_include_candidate_resume_url(tmp_path):
    employer = User.objects.create_user(
        email="employer@example.com",
        username="employer",
        password="StrongPass!234",
        role="EMPLOYER",
    )
    candidate = User.objects.create_user(
        email="applicant@example.com",
        username="applicant",
        password="StrongPass!234",
        role="CANDIDATE",
    )
    company = Company.objects.create(name="Example Co", location="Hyderabad")
    job = Job.objects.create(
        company=company,
        created_by=employer,
        title="Engineer",
        description="Build products",
        location="Hyderabad",
        status="PUBLISHED",
    )

    with override_settings(MEDIA_ROOT=tmp_path):
        uploaded_file = SimpleUploadedFile(
            "applicant-resume.pdf",
            b"%PDF-1.4 test resume",
            content_type="application/pdf",
        )
        resume = Resume.objects.create(
            candidate=candidate,
            file=uploaded_file,
            original_name="applicant-resume.pdf",
        )
        Application.objects.create(job=job, candidate=candidate, resume=resume)
        client = APIClient()
        client.force_authenticate(user=employer)

        response = client.get("/api/applications/employer/")

    assert response.status_code == 200
    application = response.data["results"][0]
    assert application["candidate_email"] == "applicant@example.com"
    assert application["resume_file"].endswith("applicant-resume.pdf")


@pytest.mark.django_db
def test_application_status_update_creates_notification(tmp_path):
    employer = User.objects.create_user(
        email="emp@example.com",
        username="emp",
        password="StrongPass!234",
        role="EMPLOYER",
    )
    candidate = User.objects.create_user(
        email="cand@example.com",
        username="cand",
        password="StrongPass!234",
        role="CANDIDATE",
    )
    company = Company.objects.create(name="Emp Co", location="Chennai")
    job = Job.objects.create(
        company=company,
        created_by=employer,
        title="Developer",
        description="Dev role",
        location="Chennai",
        status="PUBLISHED",
    )
    with override_settings(MEDIA_ROOT=tmp_path):
        uploaded_file = SimpleUploadedFile(
            "resume.pdf",
            b"%PDF-1.4 test resume",
            content_type="application/pdf",
        )
        resume = Resume.objects.create(
            candidate=candidate,
            file=uploaded_file,
            original_name="resume.pdf",
        )
        application = Application.objects.create(
            job=job,
            candidate=candidate,
            resume=resume,
            status="SUBMITTED",
        )
        client = APIClient()
        client.force_authenticate(user=employer)
        response = client.patch(
            f"/api/applications/{application.id}/status/",
            {"status": "SHORTLISTED"},
            format="json",
        )

    assert response.status_code == 200
    assert response.data["status"] == "SHORTLISTED"

    # Verify notification created for candidate
    cand_client = APIClient()
    cand_client.force_authenticate(user=candidate)
    notif_resp = cand_client.get("/api/notifications/")
    assert notif_resp.status_code == 200
    assert notif_resp.data["count"] == 1
    assert "Shortlisted" in notif_resp.data["results"][0]["message"]


@pytest.mark.django_db
def test_employer_mark_viewed_notifies_candidate(tmp_path):
    employer = User.objects.create_user(
        email="emp_v@example.com",
        username="emp_v",
        password="StrongPass!234",
        role="EMPLOYER",
    )
    candidate = User.objects.create_user(
        email="cand_v@example.com",
        username="cand_v",
        password="StrongPass!234",
        role="CANDIDATE",
    )
    company = Company.objects.create(name="Viewed Corp", location="Delhi")
    job = Job.objects.create(
        company=company,
        created_by=employer,
        title="QA Engineer",
        description="Test web apps",
        location="Delhi",
        status="PUBLISHED",
    )
    with override_settings(MEDIA_ROOT=tmp_path):
        resume = Resume.objects.create(
            candidate=candidate,
            file=SimpleUploadedFile("cv.pdf", b"%PDF-1.4 sample", content_type="application/pdf"),
            original_name="cv.pdf",
        )
        app = Application.objects.create(job=job, candidate=candidate, resume=resume, status="SUBMITTED")

    client = APIClient()
    client.force_authenticate(user=employer)
    resp = client.post(f"/api/applications/{app.id}/mark-viewed/")
    assert resp.status_code == 200
    assert resp.data["viewed_at"] is not None

    cand_client = APIClient()
    cand_client.force_authenticate(user=candidate)
    notifs = cand_client.get("/api/notifications/")
    assert notifs.data["count"] == 1
    assert "viewed your application" in notifs.data["results"][0]["message"]


@pytest.mark.django_db
def test_schedule_interview_notifies_candidate(tmp_path):
    employer = User.objects.create_user(
        email="emp_int@example.com",
        username="emp_int",
        password="StrongPass!234",
        role="EMPLOYER",
    )
    candidate = User.objects.create_user(
        email="cand_int@example.com",
        username="cand_int",
        password="StrongPass!234",
        role="CANDIDATE",
    )
    company = Company.objects.create(name="Interview Corp", location="Mumbai")
    job = Job.objects.create(
        company=company,
        created_by=employer,
        title="Fullstack Dev",
        description="Full stack role",
        location="Mumbai",
        status="PUBLISHED",
    )
    with override_settings(MEDIA_ROOT=tmp_path):
        resume = Resume.objects.create(
            candidate=candidate,
            file=SimpleUploadedFile("cv2.pdf", b"%PDF-1.4 sample", content_type="application/pdf"),
            original_name="cv2.pdf",
        )
        app = Application.objects.create(job=job, candidate=candidate, resume=resume, status="SUBMITTED")

    client = APIClient()
    client.force_authenticate(user=employer)
    payload = {
        "scheduled_at": (timezone.now() + timedelta(days=7)).isoformat(),
        "interview_type": "VIDEO",
        "meeting_link": "https://meet.google.com/abc-defg-hij",
        "notes": "Bring your laptop for technical walkthrough.",
    }
    resp = client.post(f"/api/applications/{app.id}/schedule-interview/", payload, format="json")
    assert resp.status_code == 201
    assert resp.data["meeting_link"] == "https://meet.google.com/abc-defg-hij"

    # Candidate notification check
    cand_client = APIClient()
    cand_client.force_authenticate(user=candidate)
    notifs = cand_client.get("/api/notifications/")
    assert notifs.data["count"] == 1
    assert "interview has been scheduled" in notifs.data["results"][0]["message"]


@pytest.mark.django_db
def test_ats_pre_check_endpoint():
    candidate = User.objects.create_user(
        email="ats_candidate@example.com",
        username="ats_candidate",
        password="StrongPass!234",
        role="CANDIDATE",
    )
    client = APIClient()
    client.force_authenticate(user=candidate)

    sample_resume = (
        "PROFESSIONAL SUMMARY\n"
        "Senior Software Engineer with 5 years of experience in Python, Django, React, and PostgreSQL.\n"
        "Contact: ats_candidate@example.com | +91 9876543210\n"
        "WORK EXPERIENCE\n"
        "Tech Lead at Alpha Corp. Architected, optimized and deployed scalable microservices.\n"
        "Reduced database query latency by 45% and improved throughput for 100k daily active users.\n"
        "SKILLS\n"
        "Python, Django, React, PostgreSQL, Docker, Git, REST API\n"
        "EDUCATION\n"
        "B.Tech in Computer Science\n"
        "PROJECTS\n"
        "Built real-time recruitment analytics portal with automated ATS screening.\n"
    )

    response = client.post(
        "/api/applications/check-ats/",
        {
            "resume_text": sample_resume,
            "job_title": "Full Stack Python Engineer",
            "job_description": "We need experience in Python, Django, React, Docker, and REST API.",
        },
        format="json",
    )

    assert response.status_code == 200
    assert response.data["ats_score"] >= 80
    assert response.data["tier"] == "ATS Optimized"
    assert "Python" in response.data["matched_skills"]
    assert "Django" in response.data["matched_skills"]
    assert response.data["metrics_detected_count"] > 0
    assert len(response.data["strengths"]) > 0


@pytest.mark.django_db
def test_application_submission_calculates_ats(tmp_path):
    employer = User.objects.create_user(
        email="ats_emp@example.com",
        username="ats_emp",
        password="StrongPass!234",
        role="EMPLOYER",
    )
    candidate = User.objects.create_user(
        email="ats_cand@example.com",
        username="ats_cand",
        password="StrongPass!234",
        role="CANDIDATE",
    )
    company = Company.objects.create(name="ATS Tech", location="Bangalore")
    job = Job.objects.create(
        company=company,
        created_by=employer,
        title="Django Developer",
        description="Looking for Python, Django, REST API, MySQL.",
        location="Bangalore",
        status="PUBLISHED",
    )

    sample_resume = (
        "John Doe - Backend Developer\n"
        "john@example.com | +91 9876543211\n"
        "WORK EXPERIENCE\n"
        "Developed REST API using Python and Django. Automated workflows for 500+ clients.\n"
        "EDUCATION\n"
        "B.S. in Software Engineering\n"
        "SKILLS\n"
        "Python, Django, MySQL, REST API\n"
    )

    with override_settings(MEDIA_ROOT=tmp_path):
        resume_file = SimpleUploadedFile(
            "resume.txt",
            sample_resume.encode("utf-8"),
            content_type="text/plain",
        )
        resume = Resume.objects.create(
            candidate=candidate,
            file=resume_file,
            original_name="resume.txt",
        )

        client = APIClient()
        client.force_authenticate(user=candidate)
        app_resp = client.post(
            "/api/applications/",
            {
                "job": job.id,
                "resume": resume.id,
                "cover_letter": "Excited for this role!",
            },
            format="json",
        )

        assert app_resp.status_code == 201
        assert app_resp.data["ats_score"] is not None
        assert app_resp.data["ats_score"] > 50

        # Employer can view applicant's ATS score and report
        emp_client = APIClient()
        emp_client.force_authenticate(user=employer)
        emp_resp = emp_client.get("/api/applications/employer/")
        assert emp_resp.status_code == 200
        first_app = emp_resp.data["results"][0]
        assert first_app["ats_score"] is not None
        assert first_app["ats_report"]["ats_score"] is not None


@pytest.mark.django_db
def test_employer_applications_permission_denies_candidate_and_anonymous():
    anon_client = APIClient()
    assert anon_client.get("/api/applications/employer/").status_code == 401

    candidate = User.objects.create_user(
        email="perm_cand@example.com",
        username="perm_cand",
        password="StrongPass!234",
        role="CANDIDATE",
    )
    cand_client = APIClient()
    cand_client.force_authenticate(user=candidate)
    assert cand_client.get("/api/applications/employer/").status_code == 403


@pytest.mark.django_db
def test_schedule_interview_validation_and_status_handling(tmp_path):
    employer = User.objects.create_user(
        email="val_emp@example.com",
        username="val_emp",
        password="StrongPass!234",
        role="EMPLOYER",
    )
    candidate = User.objects.create_user(
        email="val_cand@example.com",
        username="val_cand",
        password="StrongPass!234",
        role="CANDIDATE",
    )
    company = Company.objects.create(name="Val Corp", location="Pune")
    job = Job.objects.create(
        company=company,
        created_by=employer,
        title="Backend Engineer",
        description="Python & Django",
        location="Pune",
        status="PUBLISHED",
    )
    with override_settings(MEDIA_ROOT=tmp_path):
        resume = Resume.objects.create(
            candidate=candidate,
            file=SimpleUploadedFile("cv3.pdf", b"%PDF-1.4 sample", content_type="application/pdf"),
            original_name="cv3.pdf",
        )
        app = Application.objects.create(job=job, candidate=candidate, resume=resume, status="SUBMITTED")

    client = APIClient()
    client.force_authenticate(user=employer)

    # Past date is rejected
    past_resp = client.post(
        f"/api/applications/{app.id}/schedule-interview/",
        {"scheduled_at": (timezone.now() - timedelta(days=1)).isoformat(), "interview_type": "ONLINE"},
        format="json",
    )
    assert past_resp.status_code == 400
    assert "scheduled_at" in past_resp.data

    # Invalid interview type is rejected
    bad_type_resp = client.post(
        f"/api/applications/{app.id}/schedule-interview/",
        {"scheduled_at": (timezone.now() + timedelta(days=2)).isoformat(), "interview_type": "INVALID"},
        format="json",
    )
    assert bad_type_resp.status_code == 400
    assert "interview_type" in bad_type_resp.data

    # HIRED status is preserved rather than forced to SHORTLISTED
    app.status = Application.Status.HIRED
    app.save(update_fields=["status"])
    hired_resp = client.post(
        f"/api/applications/{app.id}/schedule-interview/",
        {"scheduled_at": (timezone.now() + timedelta(days=3)).isoformat(), "interview_type": "ONLINE"},
        format="json",
    )
    assert hired_resp.status_code == 201
    app.refresh_from_db()
    assert app.status == Application.Status.HIRED

    # REJECTED application cannot be scheduled
    app.status = Application.Status.REJECTED
    app.save(update_fields=["status"])
    rej_resp = client.post(
        f"/api/applications/{app.id}/schedule-interview/",
        {"scheduled_at": (timezone.now() + timedelta(days=4)).isoformat(), "interview_type": "ONLINE"},
        format="json",
    )
    assert rej_resp.status_code == 400


@pytest.mark.django_db
def test_ats_scoring_failure_logs_exception(caplog, monkeypatch, tmp_path):
    employer = User.objects.create_user(
        email="log_emp@example.com",
        username="log_emp",
        password="StrongPass!234",
        role="EMPLOYER",
    )
    candidate = User.objects.create_user(
        email="log_cand@example.com",
        username="log_cand",
        password="StrongPass!234",
        role="CANDIDATE",
    )
    company = Company.objects.create(name="Log Corp", location="Remote")
    job = Job.objects.create(
        company=company,
        created_by=employer,
        title="Platform Engineer",
        description="Python",
        location="Remote",
        status="PUBLISHED",
    )

    def broken_ats(*args, **kwargs):
        raise RuntimeError("simulated ats failure")

    monkeypatch.setattr("applications.views.analyze_ats", broken_ats)

    with override_settings(MEDIA_ROOT=tmp_path):
        resume = Resume.objects.create(
            candidate=candidate,
            file=SimpleUploadedFile("cv_log.txt", b"Python developer", content_type="text/plain"),
            original_name="cv_log.txt",
        )
        client = APIClient()
        client.force_authenticate(user=candidate)
        with caplog.at_level("ERROR", logger="applications.views"):
            resp = client.post(
                "/api/applications/",
                {"job": job.id, "resume": resume.id, "cover_letter": "Hi"},
                format="json",
            )

    assert resp.status_code == 201
    assert any("ATS scoring failed for application" in rec.message for rec in caplog.records)

