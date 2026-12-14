from django.contrib import admin
from django.utils import timezone

from .models import MembershipPlan, UserMembership


@admin.register(MembershipPlan)
class MembershipPlanAdmin(admin.ModelAdmin):
    list_display = ("name", "duration", "price", "is_active")
    list_filter = ("is_active",)
    search_fields = ("name",)


@admin.register(UserMembership)
class UserMembershipAdmin(admin.ModelAdmin):
    list_display = (
        "member_name",
        "member_email",
        "plan",
        "start_date",
        "end_date",
        "amount",
        "membership_status",
    )
    list_filter = ("status", "plan")
    search_fields = (
        "user__name",
        "user__email",
        "user__phone",
        "razorpay_order_id",
        "razorpay_payment_id",
    )
    ordering = ("-created_at",)
    list_select_related = ("user", "plan")

    readonly_fields = (
        "razorpay_order_id",
        "razorpay_payment_id",
        "razorpay_signature",
        "amount",
        "created_at",
    )

    @admin.display(description="Name", ordering="user__name")
    def member_name(self, obj):
        return obj.user.name

    @admin.display(description="Email", ordering="user__email")
    def member_email(self, obj):
        return obj.user.email

    @admin.display(description="Membership Status")
    def membership_status(self, obj):
        if obj.status == "pending":
            return "Pending (payment not done)"

        if obj.end_date and obj.end_date < timezone.now().date():
            return f"Expired - renewal due Rs. {obj.plan.price}"

        return "Active"