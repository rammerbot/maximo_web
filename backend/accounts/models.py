from django.contrib.auth.models import AbstractUser
from django.db import models
class User(AbstractUser):
    class Role(models.TextChoices):
        CUSTOMER="CUSTOMER","Cliente"
        SELLER="SELLER","Vendedor"
        ADMIN="ADMIN","Administrador"
    email=models.EmailField(unique=True)
    role=models.CharField(max_length=12,choices=Role.choices,default=Role.CUSTOMER)
    def __str__(self): return self.email
class CustomerProfile(models.Model):
    user=models.OneToOneField(User,on_delete=models.CASCADE,related_name="customer_profile")
    national_id=models.CharField(max_length=32,unique=True)
    phone=models.CharField(max_length=30,blank=True)
    def __str__(self): return f"{self.user.email} / {self.national_id}"
class Address(models.Model):
    user=models.ForeignKey(User,on_delete=models.CASCADE,related_name="addresses")
    label=models.CharField(max_length=60,default="Principal")
    recipient=models.CharField(max_length=160)
    phone=models.CharField(max_length=30)
    address_line=models.TextField()
    city=models.CharField(max_length=100)
    state=models.CharField(max_length=100)
    is_default=models.BooleanField(default=False)
