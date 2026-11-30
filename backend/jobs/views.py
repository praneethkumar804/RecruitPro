
from django.db.models import Q

from rest_framework import viewsets, filters, permissions, status
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.exceptions import ValidationError, PermissionDenied
from django.shortcuts import get_object_or_404
from django_filters.rest_framework import DjangoFilterBackend

from .models import Job
from .serializers import JobSerializer
from .permissions import JobPermission
from .ai_analyzer import analyze_job_fit
from companies.models import EmployerProfile
from applications.models import Resume


class JobViewSet(viewsets.ModelViewSet):
    serializer_class = JobSerializer
    permission_classes = [JobPermission]

    filter_backends = [
        DjangoFilterBackend,
        filters.SearchFilter,
        filters.OrderingFilter,
    ]

    filterset_fields = [
        "location",
        "employment_type",
        "company",
    ]

    search_fields = [
        "title",
        "description",
        "location",
        "company__name",
    ]

    ordering_fields = [
        "created_at",
        "salary_min",
        "title",
    ]

    def get_queryset(self):
        user = self.request.user

        qs = Job.objects.select_related(
            "company",
            "created_by"
        )

        # Public job listing and employer job listing
        if self.action in ["list", "retrieve"]:

            if user.is_authenticated and user.role == "EMPLOYER":
                return qs.filter(
                    Q(created_by=user) |
                    Q(status=Job.Status.PUBLISHED)
                ).distinct()

            return qs.filter(
                status=Job.Status.PUBLISHED
            )

        # Employers can modify only their own jobs
        if user.is_authenticated and user.role == "EMPLOYER":
            return qs.filter(created_by=user)

        return qs.none()

    def perform_create(self, serializer):
        user = self.request.user

        try:
            profile = EmployerProfile.objects.get(user=user)
        except EmployerProfile.DoesNotExist:
            raise ValidationError(
                "Create an employer profile before posting a job."
            )

        company = serializer.validated_data.get("company")

        if not company or profile.company_id != company.id:
            raise PermissionDenied(
                "You can only post jobs for your own company."
            )

        serializer.save(created_by=user)


class JobFitAnalysisView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        job = get_object_or_404(Job, pk=pk)
        candidate_text_parts = []

        skills = request.data.get("skills", "")
        if skills:
            candidate_text_parts.append(skills)

        cover_letter = request.data.get("cover_letter", "")
        if cover_letter:
            candidate_text_parts.append(cover_letter)

        resume_id = request.data.get("resume_id")
        if resume_id:
            try:
                resume = Resume.objects.get(id=resume_id, candidate=request.user)
                candidate_text_parts.append(resume.original_name)
            except Resume.DoesNotExist:
                pass
        else:
            resumes = Resume.objects.filter(candidate=request.user).values_list("original_name", flat=True)
            candidate_text_parts.extend(resumes)

        candidate_text = " ".join(candidate_text_parts)
        analysis = analyze_job_fit(job.title, job.description, candidate_text)
        return Response(analysis, status=status.HTTP_200_OK)
