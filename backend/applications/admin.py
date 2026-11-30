from django.contrib import admin
from .models import Resume, Application, Interview, Notification


@admin.register(Resume)
class ResumeAdmin(admin.ModelAdmin):
    list_display = ("id", "candidate", "original_name", "uploaded_at")
    search_fields = ("candidate__email", "original_name")


@admin.register(Application)
class ApplicationAdmin(admin.ModelAdmin):
    list_display = ("id", "job", "candidate", "status", "applied_at", "viewed_at")
    list_filter = ("status", "applied_at")
    search_fields = ("candidate__email", "job__title", "job__company__name")


@admin.register(Interview)
class InterviewAdmin(admin.ModelAdmin):
    list_display = ("id", "application", "scheduled_at", "interview_type", "status")
    list_filter = ("interview_type", "status", "scheduled_at")
    search_fields = ("application__candidate__email", "application__job__title")


@admin.register(Notification)
class NotificationAdmin(admin.ModelAdmin):
    list_display = ("id", "user", "message", "is_read", "created_at")
    list_filter = ("is_read", "created_at")
    search_fields = ("user__email", "message")
