from django.contrib import admin
from .models import Job


@admin.register(Job)
class JobAdmin(admin.ModelAdmin):
    list_display = ("id", "title", "company", "location", "employment_type", "status", "created_at")
    list_filter = ("status", "employment_type", "created_at")
    search_fields = ("title", "description", "location", "company__name")
