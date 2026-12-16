from rest_framework import serializers
from django.contrib.auth.password_validation import validate_password
from .models import User, CustomerProfile, Address


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8)
    national_id = serializers.CharField(write_only=True)
    phone = serializers.CharField(required=False, allow_blank=True)

    class Meta:
        model = User
        fields = (
            "id", "username", "email", "password",
            "first_name", "last_name", "national_id", "phone",
        )
        read_only_fields = ("id",)

    def validate_password(self, value):
        validate_password(value)
        return value

    def create(self, data):
        nid = data.pop("national_id")
        phone = data.pop("phone", "")
        pwd = data.pop("password")
        user = User(**data)
        user.set_password(pwd)
        user.save()
        CustomerProfile.objects.create(user=user, national_id=nid, phone=phone)
        return user


class MeSerializer(serializers.ModelSerializer):
    national_id = serializers.CharField(source="customer_profile.national_id", read_only=True)
    phone = serializers.CharField(source="customer_profile.phone", required=False, allow_blank=True)

    class Meta:
        model = User
        fields = (
            "id", "username", "email", "first_name", "last_name",
            "role", "national_id", "phone", "is_staff", "is_superuser",
        )
        read_only_fields = (
            "id", "username", "role", "national_id", "first_name", "last_name",
            "is_staff", "is_superuser",
        )

    def update(self, instance, validated):
        # phone lives on profile
        profile_data = {}
        if "customer_profile" in validated:
            profile_data = validated.pop("customer_profile")
        # also accept nested via source
        phone = None
        if "phone" in self.initial_data:
            phone = self.initial_data.get("phone")

        for k, v in validated.items():
            setattr(instance, k, v)
        instance.save()

        if hasattr(instance, "customer_profile"):
            if phone is not None:
                instance.customer_profile.phone = phone
            for k, v in profile_data.items():
                setattr(instance.customer_profile, k, v)
            instance.customer_profile.save()
        return instance


class ChangePasswordSerializer(serializers.Serializer):
    old_password = serializers.CharField(required=True)
    new_password = serializers.CharField(required=True, min_length=8)

    def validate_new_password(self, value):
        validate_password(value, self.context["request"].user)
        return value


class AddressSerializer(serializers.ModelSerializer):
    class Meta:
        model = Address
        fields = "__all__"
        read_only_fields = ("user",)


class SellerCreateSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8)
    phone = serializers.CharField(required=False, allow_blank=True)

    class Meta:
        model = User
        fields = ("id", "username", "email", "password", "first_name", "last_name", "phone")
        read_only_fields = ("id",)

    def create(self, data):
        phone = data.pop("phone", "")
        pwd = data.pop("password")
        user = User(**data, role=User.Role.SELLER)
        user.set_password(pwd)
        user.save()
        CustomerProfile.objects.get_or_create(user=user, defaults={"national_id": f"SELLER-{user.pk}", "phone": phone})
        return user


class UserAdminSerializer(serializers.ModelSerializer):
    phone = serializers.CharField(source="customer_profile.phone", read_only=True, default="")

    class Meta:
        model = User
        fields = ("id", "username", "email", "first_name", "last_name", "role", "phone", "is_active", "date_joined")
        read_only_fields = fields
