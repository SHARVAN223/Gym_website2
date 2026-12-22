from rest_framework import serializers
from .models import User


class RegisterSerializer(serializers.ModelSerializer):

    class Meta:
        model = User

        fields = [
            'id',
            'name',
            'email',
            'phone',
            'password'
        ]

        extra_kwargs = {
            'password': {
                'write_only': True,
                'trim_whitespace': False
            }
        }

    def validate_phone(self, value):
        if len(value) != 10 or not value.isdigit():
            raise serializers.ValidationError("Phone number must be exactly 10 digits.")
        if User.objects.filter(phone=value).exists():
            raise serializers.ValidationError("This phone number is already registered.")
        return value

    def validate_password(self, value):
        if any(character.isspace() for character in value):
            raise serializers.ValidationError("Password cannot contain spaces.")
        return value

    def create(self, validated_data):

        password = validated_data.pop('password')

        user = User.objects.create_user(
            password=password,
            **validated_data
        )

        return user

class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True)