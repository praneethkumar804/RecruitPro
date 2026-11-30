from django.urls import path
from .views import (
    ResumeCreateView,
    ApplicationListCreateView,
    EmployerApplicationsView,
    ApplicationStatusView,
    NotificationListView,
    ApplicationMarkViewedView,
    ScheduleInterviewView,
    InterviewListView,
    AtsCheckView,
)
urlpatterns = [
    path("resumes/", ResumeCreateView.as_view(), name="resumes"),
    path("applications/", ApplicationListCreateView.as_view(), name="applications"),
    path("applications/check-ats/", AtsCheckView.as_view(), name="application-check-ats"),
    path("applications/employer/", EmployerApplicationsView.as_view(), name="employer-applications"),
    path("applications/<int:pk>/status/", ApplicationStatusView.as_view(), name="application-status"),
    path("applications/<int:pk>/mark-viewed/", ApplicationMarkViewedView.as_view(), name="application-mark-viewed"),
    path("applications/<int:pk>/schedule-interview/", ScheduleInterviewView.as_view(), name="application-schedule-interview"),
    path("notifications/", NotificationListView.as_view(), name="notifications"),
    path("interviews/", InterviewListView.as_view(), name="interviews"),
]
