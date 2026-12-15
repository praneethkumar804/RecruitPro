import logging

from django.utils import timezone
from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView
from django.shortcuts import get_object_or_404
from .models import Application, Resume, Notification, Interview
from .serializers import (
    ApplicationSerializer,
    ResumeSerializer,
    NotificationSerializer,
    InterviewSerializer,
    ScheduleInterviewSerializer,
)
from .permissions import IsCandidate, IsEmployer
from jobs.models import Job
from .ats_analyzer import extract_text_from_file, analyze_ats

logger = logging.getLogger(__name__)

class ResumeCreateView(generics.ListCreateAPIView):
    serializer_class = ResumeSerializer
    permission_classes = [IsCandidate]
    def get_queryset(self): return Resume.objects.filter(candidate=self.request.user)
    def perform_create(self, serializer): serializer.save(candidate=self.request.user)

class ApplicationListCreateView(generics.ListCreateAPIView):
    serializer_class = ApplicationSerializer
    permission_classes = [IsCandidate]
    def get_queryset(self):
        return (
            Application.objects.filter(candidate=self.request.user)
            .select_related("job__company", "resume")
            .prefetch_related("interviews")
        )
    def perform_create(self, serializer):
        application = serializer.save(candidate=self.request.user)
        try:
            if application.resume and application.resume.file:
                resume_text = extract_text_from_file(application.resume.file.path)
                job_title = application.job.title if application.job else ""
                job_desc = application.job.description if application.job else ""
                report = analyze_ats(resume_text, job_title, job_desc)
                application.ats_score = report.get("ats_score")
                application.ats_report = report
                application.save(update_fields=["ats_score", "ats_report"])
        except Exception:
            logger.exception("ATS scoring failed for application %s", application.pk)

class EmployerApplicationsView(generics.ListAPIView):
    serializer_class = ApplicationSerializer
    permission_classes = [IsEmployer]

    def get_queryset(self):
        return (
            Application.objects.filter(job__created_by=self.request.user)
            .select_related("job__company", "candidate", "resume")
            .prefetch_related("interviews")
        )

class ApplicationStatusView(APIView):
    def patch(self, request, pk):
        application = get_object_or_404(Application.objects.select_related("job"), pk=pk)
        if not request.user.is_authenticated or request.user != application.job.created_by:
            return Response({"detail": "Not authorized."}, status=status.HTTP_403_FORBIDDEN)
        new_status = request.data.get("status")
        allowed = [choice[0] for choice in Application.Status.choices]
        if new_status not in allowed:
            return Response({"status": ["Invalid status."]}, status=status.HTTP_400_BAD_REQUEST)
        application.status = new_status
        application.save(update_fields=["status"])
        Notification.objects.create(
            user=application.candidate,
            message=f"Your application status for '{application.job.title}' was updated to {application.get_status_display()}."
        )
        return Response(ApplicationSerializer(application, context={"request": request}).data)

class NotificationListView(generics.ListAPIView):
    serializer_class = NotificationSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return Notification.objects.filter(user=self.request.user).order_by("-created_at")


class ApplicationMarkViewedView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        application = get_object_or_404(
            Application.objects.select_related("job__company", "job__created_by", "candidate"),
            pk=pk,
        )
        if request.user != application.job.created_by and not request.user.is_staff:
            return Response({"detail": "Not authorized."}, status=status.HTTP_403_FORBIDDEN)

        first_time = application.viewed_at is None
        if first_time:
            application.viewed_at = timezone.now()
            if application.status == Application.Status.SUBMITTED:
                application.status = Application.Status.REVIEWING
            application.save(update_fields=["viewed_at", "status"])

            Notification.objects.create(
                user=application.candidate,
                message=f"👀 {application.job.company.name} viewed your application and resume for '{application.job.title}'.",
            )

        return Response(ApplicationSerializer(application, context={"request": request}).data)


class ScheduleInterviewView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        application = get_object_or_404(
            Application.objects.select_related("job__company", "job__created_by", "candidate"),
            pk=pk,
        )
        if request.user != application.job.created_by and not request.user.is_staff:
            return Response({"detail": "Not authorized."}, status=status.HTTP_403_FORBIDDEN)

        if application.status == Application.Status.REJECTED:
            return Response(
                {"detail": "Cannot schedule an interview for a rejected application."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        serializer = ScheduleInterviewSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        interview = serializer.save(application=application, status="SCHEDULED")

        if application.status in (Application.Status.SUBMITTED, Application.Status.REVIEWING):
            application.status = Application.Status.SHORTLISTED
            application.save(update_fields=["status"])

        Notification.objects.create(
            user=application.candidate,
            message=f"📅 An interview has been scheduled for '{application.job.title}' with {application.job.company.name}. Check your dashboard for details.",
        )

        return Response(InterviewSerializer(interview).data, status=status.HTTP_201_CREATED)


class InterviewListView(generics.ListAPIView):
    serializer_class = InterviewSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        if user.role == "EMPLOYER":
            return Interview.objects.filter(
                application__job__created_by=user
            ).select_related("application__job__company", "application__candidate").order_by("scheduled_at")
        return Interview.objects.filter(
            application__candidate=user
        ).select_related("application__job__company", "application__candidate").order_by("scheduled_at")


class AtsCheckView(APIView):
    """
    Evaluates ATS score for a resume before applying.
    Accepts uploaded file OR raw text OR resume_id, with optional job_id or custom job description.
    """
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        resume_text = request.data.get("resume_text", "").strip()
        uploaded_file = request.FILES.get("file")
        resume_id = request.data.get("resume_id")
        job_id = request.data.get("job_id")
        job_title = request.data.get("job_title", "").strip()
        job_description = request.data.get("job_description", "").strip()

        if uploaded_file:
            resume_text = extract_text_from_file(uploaded_file)
        elif resume_id:
            resume_obj = Resume.objects.filter(id=resume_id, candidate=request.user).first()
            if resume_obj and resume_obj.file:
                resume_text = extract_text_from_file(resume_obj.file.path)

        if not resume_text:
            return Response(
                {"detail": "Please provide a resume file or text to analyze."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if job_id:
            job = Job.objects.filter(id=job_id).first()
            if job:
                job_title = job.title
                job_description = job.description

        report = analyze_ats(
            resume_text=resume_text,
            target_job_title=job_title,
            target_job_description=job_description,
        )
        return Response(report)

