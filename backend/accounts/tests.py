import pytest
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient
from companies.models import Company, EmployerProfile
User = get_user_model()

@pytest.mark.django_db
def test_candidate_can_register():
    client = APIClient()
    response = client.post("/api/auth/register/", {
        "email": "test@example.com", "username": "testuser",
        "password": "VeryStrongPass!123", "role": "CANDIDATE"
    }, format="json")
    assert response.status_code == 201
    assert User.objects.filter(email="test@example.com").exists()

@pytest.mark.django_db
def test_admin_cannot_self_register():
    response = APIClient().post("/api/auth/register/", {
        "email": "admin@example.com", "username": "badadmin",
        "password": "VeryStrongPass!123", "role": "ADMIN"
    }, format="json")
    assert response.status_code == 400


@pytest.mark.django_db
def test_me_returns_employer_company_id():
    employer = User.objects.create_user(
        email="employer@example.com",
        username="employer",
        password="StrongPass!234",
        role="EMPLOYER",
    )
    company = Company.objects.create(name="Employer Test Co", location="Hyderabad")
    EmployerProfile.objects.create(user=employer, company=company)
    client = APIClient()
    client.force_authenticate(user=employer)

    response = client.get("/api/auth/me/")

    assert response.status_code == 200
    assert response.data["company_id"] == company.id


@pytest.mark.django_db
def test_me_returns_null_company_for_employer_without_profile():
    employer = User.objects.create_user(
        email="new-employer@example.com",
        username="new-employer",
        password="StrongPass!234",
        role="EMPLOYER",
    )
    client = APIClient()
    client.force_authenticate(user=employer)

    response = client.get("/api/auth/me/")

    assert response.status_code == 200
    assert response.data["company_id"] is None


@pytest.mark.django_db
def test_cookie_jwt_login_refresh_blacklist_and_logout():
    User.objects.create_user(
        email="jwt@example.com",
        username="jwtuser",
        password="StrongPass!234",
        role="CANDIDATE",
    )
    client = APIClient()

    # Login sets HttpOnly cookies and does not expose tokens in JSON body
    login_resp = client.post(
        "/api/auth/token/",
        {"email": "jwt@example.com", "password": "StrongPass!234"},
        format="json",
    )
    assert login_resp.status_code == 200
    assert "access" not in login_resp.data
    assert "refresh" not in login_resp.data
    assert login_resp.cookies["access_token"]["httponly"] is True
    assert login_resp.cookies["refresh_token"]["httponly"] is True
    old_refresh = login_resp.cookies["refresh_token"].value

    # Authenticated request works via HttpOnly cookie
    me_resp = client.get("/api/auth/me/")
    assert me_resp.status_code == 200
    assert me_resp.data["email"] == "jwt@example.com"

    # Refresh rotates token and blacklists old refresh token
    refresh_resp = client.post("/api/auth/token/refresh/", {}, format="json")
    assert refresh_resp.status_code == 200
    assert refresh_resp.cookies["refresh_token"].value != old_refresh

    reuse_resp = client.post("/api/auth/token/refresh/", {"refresh": old_refresh}, format="json")
    assert reuse_resp.status_code == 401

    # Logout blacklists current refresh token and clears cookies
    logout_resp = client.post("/api/auth/logout/", {}, format="json")
    assert logout_resp.status_code == 200
    assert logout_resp.cookies["access_token"].value == ""
    assert logout_resp.cookies["refresh_token"].value == ""
