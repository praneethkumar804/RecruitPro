from django.urls import path
from rest_framework.routers import DefaultRouter
from .views import JobViewSet, JobFitAnalysisView

router = DefaultRouter()
router.register("", JobViewSet, basename="job")

urlpatterns = [
    path("<int:pk>/analyze-fit/", JobFitAnalysisView.as_view(), name="job-analyze-fit"),
] + router.urls
