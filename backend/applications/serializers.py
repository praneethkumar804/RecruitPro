from django.utils import timezone
from rest_framework import serializers
from .models import Application, Resume, Notification, Interview

ALLOWED_INTERVIEW_TYPES = {"ONLINE", "VIDEO", "TECHNICAL", "HR", "ONSITE"}


class ResumeSerializer(serializers.ModelSerializer):
    class Meta:
        model = Resume
        fields = ["id", "file", "original_name", "uploaded_at"]
        read_only_fields = ["id", "original_name", "uploaded_at"]

    def validate_file(self, value):
        if value.size > 5 * 1024 * 1024:
            raise serializers.ValidationError("Resume must be 5 MB or smaller.")
        return value

    def create(self, validated_data):
        validated_data["original_name"] = validated_data["file"].name
        return super().create(validated_data)


class NotificationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Notification
        fields = ["id", "message", "is_read", "created_at"]
        read_only_fields = ["id", "message", "created_at"]


class InterviewSerializer(serializers.ModelSerializer):
    job_title = serializers.CharField(source="application.job.title", read_only=True)
    company_name = serializers.CharField(source="application.job.company.name", read_only=True)
    candidate_email = serializers.EmailField(source="application.candidate.email", read_only=True)

    class Meta:
        model = Interview
        fields = [
            "id",
            "application",
            "job_title",
            "company_name",
            "candidate_email",
            "scheduled_at",
            "interview_type",
            "meeting_link",
            "notes",
            "status",
        ]
        read_only_fields = ["id", "application", "job_title", "company_name", "candidate_email", "status"]


class ScheduleInterviewSerializer(serializers.ModelSerializer):
    class Meta:
        model = Interview
        fields = ["scheduled_at", "interview_type", "meeting_link", "notes"]

    def validate_scheduled_at(self, value):
        if value <= timezone.now():
            raise serializers.ValidationError("Interview must be scheduled in the future.")
        return value

    def validate_interview_type(self, value):
        normalized = (value or "ONLINE").strip().upper()
        if normalized not in ALLOWED_INTERVIEW_TYPES:
            raise serializers.ValidationError(
                f"Invalid interview type. Allowed: {', '.join(sorted(ALLOWED_INTERVIEW_TYPES))}."
            )
        return normalized


class ApplicationSerializer(serializers.ModelSerializer):
    candidate_email = serializers.EmailField(source="candidate.email", read_only=True)
    job_title = serializers.CharField(source="job.title", read_only=True)
    company_name = serializers.CharField(source="job.company.name", read_only=True)
    resume_file = serializers.FileField(source="resume.file", read_only=True)
    interviews = InterviewSerializer(many=True, read_only=True)

    class Meta:
        model = Application
        fields = [
            "id",
            "job",
            "job_title",
            "company_name",
            "candidate",
            "candidate_email",
            "resume",
            "resume_file",
            "cover_letter",
            "status",
            "applied_at",
            "viewed_at",
            "status_updated_at",
            "ats_score",
            "ats_report",
            "interviews",
        ]
        read_only_fields = [
            "id",
            "candidate",
            "status",
            "applied_at",
            "viewed_at",
            "status_updated_at",
            "ats_score",
            "ats_report",
            "interviews",
        ]

    def validate(self, attrs):
        request = self.context["request"]
        if attrs["resume"].candidate_id != request.user.id:
            raise serializers.ValidationError({"resume": "You may only use your own resume."})
        if attrs["job"].status != "PUBLISHED":
            raise serializers.ValidationError({"job": "This job is not accepting applications."})
        return attrs
