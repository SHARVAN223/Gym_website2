from django.urls import path
from .views import MembershipPlanView,JoinMembershipView,MyMembershipView,CreateOrderView,VerifyPaymentView


urlpatterns = [
    path('', MembershipPlanView.as_view()),
    path('join/', JoinMembershipView.as_view()),
    path('my/', MyMembershipView.as_view()),
    path('create-order/', CreateOrderView.as_view()),
    path('verify-payment/', VerifyPaymentView.as_view()),
]