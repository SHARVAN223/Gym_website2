from rest_framework.permissions import IsAuthenticated ,IsAuthenticatedOrReadOnly
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status  
from .models import MembershipPlan,UserMembership
from .serializers import MembershipPlanSerializer,UserMembershipSerializer
import razorpay
from django.conf import settings
from django.utils import timezone
import re
import calendar
from django.db import transaction, IntegrityError


class MembershipPlanView(APIView):
    permission_classes = [IsAuthenticatedOrReadOnly]
    def get(self, request):
        plans = MembershipPlan.objects.filter(is_active=True)
        serializer = MembershipPlanSerializer(plans,many=True)
        return Response(serializer.data)


    def post(self, request):
        serializer = MembershipPlanSerializer(data=request.data)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data,status=status.HTTP_201_CREATED)

        return Response(serializer.errors,status=status.HTTP_400_BAD_REQUEST)


class JoinMembershipView(APIView):
    permission_classes = [IsAuthenticated]
    def post(self, request):
        plan_id = request.data.get('plan')
        if not plan_id:
            return Response(
                {'error': 'Plan is required'},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            plan = MembershipPlan.objects.get(
                id=plan_id,
                is_active=True
            )

        except MembershipPlan.DoesNotExist:
            return Response(
                {'error': 'Plan not found'},
                status=status.HTTP_404_NOT_FOUND
            )

        # Check user already has membership request
        already_joined = UserMembership.objects.filter(
            user=request.user,
            plan=plan
        ).exists()

        if already_joined:
            return Response(
                {
                    'error': 'You have already joined this plan'
                },
                status=status.HTTP_400_BAD_REQUEST
            )

        membership = UserMembership.objects.create(
            user=request.user,
            plan=plan
        )

        serializer = UserMembershipSerializer(membership)

        return Response(
            {
                'message': 'Membership request submitted successfully',
                'data': serializer.data
            },
            status=status.HTTP_201_CREATED
        )

class MyMembershipView(APIView):

    permission_classes = [IsAuthenticated]

    def get(self, request):

        memberships = UserMembership.objects.filter(
            user=request.user
        )

        serializer = UserMembershipSerializer(
            memberships,
            many=True
        )

        return Response(serializer.data)



class CreateOrderView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        plan_id = request.data.get('plan')

        if not plan_id:
            return Response(
                {'error': 'Plan is required'},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            plan = MembershipPlan.objects.get(id=plan_id, is_active=True)
        except (MembershipPlan.DoesNotExist, ValueError, TypeError):
            return Response(
                {'error': 'Plan not found'},
                status=status.HTTP_404_NOT_FOUND
            )

        today = timezone.now().date()
        already_active = UserMembership.objects.filter(
            user=request.user,
            plan=plan,
            status='active',
            end_date__gte=today
        ).exists()

        if already_active:
            return Response(
                {'error': 'You already have an active membership for this plan'},
                status=status.HTTP_400_BAD_REQUEST
            )

        
        amount_paise = int(plan.price * 100)

        if amount_paise < 100:
            return Response(
                {'error': 'Invalid plan price'},
                status=status.HTTP_400_BAD_REQUEST
            )

        
        membership = UserMembership.objects.filter(
            user=request.user,
            plan=plan,
            status='pending'
        ).first()

        if membership is None:
            membership = UserMembership.objects.create(
                user=request.user,
                plan=plan
            )

        client = razorpay.Client(
            auth=(settings.RAZORPAY_KEY_ID, settings.RAZORPAY_KEY_SECRET)
        )

        try:
            order = client.order.create({
                'amount': amount_paise,
                'currency': 'INR',
                'receipt': f'membership_{membership.id}',
            })
        except Exception:
            return Response(
                {'error': 'Could not create payment order. Please try again.'},
                status=status.HTTP_502_BAD_GATEWAY
            )

        membership.razorpay_order_id = order['id']
        membership.amount = plan.price
        membership.save(update_fields=['razorpay_order_id', 'amount'])

        return Response(
            {
                'order_id': order['id'],
                'amount': amount_paise,
                'currency': 'INR',
                'key_id': settings.RAZORPAY_KEY_ID,
                'plan_name': plan.name,
                'membership_id': membership.id,
            },
            status=status.HTTP_201_CREATED
        )


def get_duration_months(duration_text):
   
    match = re.search(r'\d+', duration_text or '')
    return int(match.group()) if match else None


def add_months(start, months):
    month_index = start.month - 1 + months
    year = start.year + month_index // 12
    month = month_index % 12 + 1
    day = min(start.day, calendar.monthrange(year, month)[1])
    return start.replace(year=year, month=month, day=day)

class VerifyPaymentView(APIView):
    permission_classes = [IsAuthenticated]
    def post(self, request):
        order_id = request.data.get('razorpay_order_id')
        payment_id = request.data.get('razorpay_payment_id')
        signature = request.data.get('razorpay_signature')

        if not (order_id and payment_id and signature):
            return Response(
                {'error': 'Payment details are missing'},
                status=status.HTTP_400_BAD_REQUEST
            )

     
        try:
            membership = UserMembership.objects.get(
                user=request.user,
                razorpay_order_id=str(order_id)
            )
        except UserMembership.DoesNotExist:
            return Response(
                {'error': 'Order not found'},
                status=status.HTTP_404_NOT_FOUND
            )

      
        if membership.status == 'active':
            return Response(
                {'message': 'Membership is already active'},
                status=status.HTTP_200_OK
            )

        client = razorpay.Client(
            auth=(settings.RAZORPAY_KEY_ID, settings.RAZORPAY_KEY_SECRET)
        )

       
        try:
            client.utility.verify_payment_signature({
                'razorpay_order_id': str(order_id),
                'razorpay_payment_id': str(payment_id),
                'razorpay_signature': str(signature),
            })
        except razorpay.errors.SignatureVerificationError:
            return Response(
                {'error': 'Invalid payment signature'},
                status=status.HTTP_400_BAD_REQUEST
            )

        
               
        try:
            payment = client.payment.fetch(str(payment_id))
        except razorpay.errors.BadRequestError:
            return Response(
                {'error': 'Payment not found'},
                status=status.HTTP_400_BAD_REQUEST
            )
        except Exception:
            return Response(
                {'error': 'Could not verify payment. Please try again.'},
                status=status.HTTP_502_BAD_GATEWAY
            )

       
        expected_amount = int(membership.amount * 100)

        if payment.get('order_id') != membership.razorpay_order_id:
            return Response(
                {'error': 'Payment does not belong to this order'},
                status=status.HTTP_400_BAD_REQUEST
            )

        if payment.get('amount') != expected_amount:
            return Response(
                {'error': 'Payment amount mismatch'},
                status=status.HTTP_400_BAD_REQUEST
            )

        if payment.get('currency') != 'INR':
            return Response(
                {'error': 'Payment currency mismatch'},
                status=status.HTTP_400_BAD_REQUEST
            )

       
        if payment.get('status') == 'authorized':
            try:
                payment = client.payment.capture(
                    str(payment_id),
                    expected_amount,
                    {'currency': 'INR'}
                )
            except Exception:
                return Response(
                    {'error': 'Could not capture payment. Please try again.'},
                    status=status.HTTP_502_BAD_GATEWAY
                )

        if payment.get('status') != 'captured':
            return Response(
                {'error': 'Payment is not completed'},
                status=status.HTTP_400_BAD_REQUEST
            )

        months = get_duration_months(membership.plan.duration)

        if months is None:
            return Response(
                {'error': 'Payment received, but the plan duration is invalid. Please contact support.'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

        try:
            with transaction.atomic():
                # इस रिकॉर्ड को लॉक करो, ताकि दो request एक साथ आएँ तो दो बार active न हो
                locked = UserMembership.objects.select_for_update().get(
                    pk=membership.pk
                )

                if locked.status == 'active':
                    return Response(
                        {'message': 'Membership is already active'},
                        status=status.HTTP_200_OK
                    )

                today = timezone.now().date()

                locked.status = 'active'
                locked.start_date = today
                locked.end_date = add_months(today, months)
                locked.razorpay_payment_id = str(payment_id)
                locked.razorpay_signature = str(signature)
                locked.save()

        except IntegrityError:
           
            return Response(
                {'error': 'This payment was already used'},
                status=status.HTTP_400_BAD_REQUEST
            )

        serializer = UserMembershipSerializer(locked)

       
        acquirer = payment.get('acquirer_data') or {}
        utr = (
            acquirer.get('rrn')
            or acquirer.get('upi_transaction_id')
            or acquirer.get('bank_transaction_id')
        )

        receipt = {
            'customer_name': request.user.name,
            'customer_email': request.user.email,
            'plan_name': locked.plan.name,
            'duration': locked.plan.duration,
            'amount': str(locked.amount),
            'currency': 'INR',
            'order_id': locked.razorpay_order_id,
            'payment_id': locked.razorpay_payment_id,
            'method': payment.get('method'),
            'utr': utr,
            'paid_at': payment.get('created_at'),
            'start_date': str(locked.start_date),
            'end_date': str(locked.end_date),
            'status': locked.status,
        }

        return Response(
            {
                'message': 'Payment verified. Membership activated.',
                'data': serializer.data,
                'receipt': receipt,
            },
            status=status.HTTP_200_OK
        )