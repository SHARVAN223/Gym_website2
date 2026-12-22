from django.test import TestCase

from .models import User
from .serializers import RegisterSerializer


class RegisterSerializerTests(TestCase):
    def test_phone_number_must_be_exactly_ten_digits(self):
        serializer = RegisterSerializer(data={
            "name": "New User",
            "email": "new@example.com",
            "phone": "987654321",
            "password": "newpass123",
        })

        self.assertFalse(serializer.is_valid())
        self.assertIn("phone", serializer.errors)
        self.assertEqual(
            serializer.errors["phone"][0],
            "Phone number must be exactly 10 digits.",
        )

    def test_password_with_spaces_is_rejected(self):
        serializer = RegisterSerializer(data={
            "name": "New User",
            "email": "new@example.com",
            "phone": "9876543210",
            "password": "new pass123",
        })

        self.assertFalse(serializer.is_valid())
        self.assertIn("password", serializer.errors)
        self.assertEqual(
            serializer.errors["password"][0],
            "Password cannot contain spaces.",
        )

    def test_duplicate_phone_number_is_rejected(self):
        User.objects.create_user(
            email="existing@example.com",
            password="testpass123",
            name="Existing User",
            phone="9876543210",
        )

        serializer = RegisterSerializer(data={
            "name": "New User",
            "email": "new@example.com",
            "phone": "9876543210",
            "password": "newpass123",
        })

        self.assertFalse(serializer.is_valid())
        self.assertIn("phone", serializer.errors)
        self.assertIn("already registered", serializer.errors["phone"][0].lower())
