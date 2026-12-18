"""Tests IDOR / BOLA: un usuario no debe acceder a recursos de otro."""
from decimal import Decimal
from django.test import TestCase
from django.utils import timezone
from django.core.files.uploadedfile import SimpleUploadedFile
from rest_framework.test import APIClient
from rest_framework import status

from accounts.models import User, Address, CustomerProfile
from catalog.models import Category, Product
from inventory.models import Stock
from cart.models import Cart, CartItem
from core.models import ExchangeRate
from sales.services import checkout
from sales.models import Order
from payments.models import Payment, PaymentProof


class IDORtests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.user_a = User.objects.create_user(
            username="alice", email="alice@example.com", password="StrongPass123!"
        )
        CustomerProfile.objects.get_or_create(
            user=self.user_a, defaults={"national_id": "V-ALICE"}
        )
        self.user_b = User.objects.create_user(
            username="bob", email="bob@example.com", password="StrongPass123!"
        )
        CustomerProfile.objects.get_or_create(
            user=self.user_b, defaults={"national_id": "V-BOB"}
        )

        c = Category.objects.create(name="Motor", slug="motor-idor")
        self.product = Product.objects.create(
            sku="IDOR-1", name="Pieza IDOR", category=c, price_usd=Decimal("10.00")
        )
        Stock.objects.create(product=self.product, quantity=20, reserved_quantity=0)
        ExchangeRate.objects.create(
            currency="USD",
            ves_per_unit=Decimal("36.50"),
            effective_date=timezone.localdate(),
            fetched_at=timezone.now(),
            source_url="https://www.bcv.org.ve/",
            is_current=True,
        )

        # Pedido de Alice
        cart = Cart.objects.create(user=self.user_a)
        CartItem.objects.create(cart=cart, product=self.product, quantity=1)
        self.order_a = checkout(
            user=self.user_a, currency="USD", delivery_method="PICKUP"
        )

        self.addr_a = Address.objects.create(
            user=self.user_a,
            recipient="Alice",
            phone="04140000000",
            address_line="Calle 1",
            city="Caracas",
            state="DC",
        )

    def test_orders_list_only_own(self):
        self.client.force_authenticate(self.user_b)
        r = self.client.get("/api/v1/orders/")
        self.assertEqual(r.status_code, status.HTTP_200_OK)
        results = r.data.get("results", r.data)
        if isinstance(results, list):
            ids = [o["id"] for o in results]
        else:
            ids = []
        self.assertNotIn(self.order_a.id, ids)

    def test_order_detail_idor(self):
        self.client.force_authenticate(self.user_b)
        r = self.client.get(f"/api/v1/orders/{self.order_a.id}/")
        self.assertIn(r.status_code, (status.HTTP_404_NOT_FOUND, status.HTTP_403_FORBIDDEN))

    def test_address_list_only_own(self):
        self.client.force_authenticate(self.user_b)
        r = self.client.get("/api/v1/addresses/")
        self.assertEqual(r.status_code, status.HTTP_200_OK)
        results = r.data.get("results", r.data)
        if isinstance(results, list):
            ids = [a["id"] for a in results]
        else:
            ids = []
        self.assertNotIn(self.addr_a.id, ids)

    def test_address_detail_idor(self):
        self.client.force_authenticate(self.user_b)
        r = self.client.get(f"/api/v1/addresses/{self.addr_a.id}/")
        self.assertIn(r.status_code, (status.HTTP_404_NOT_FOUND, status.HTTP_403_FORBIDDEN))

    def test_payment_proof_cannot_attach_to_others_order(self):
        self.client.force_authenticate(self.user_b)
        fake = SimpleUploadedFile(
            "proof.jpg", b"\xff\xd8\xff\xd9fakejpeg", content_type="image/jpeg"
        )
        r = self.client.post(
            "/api/v1/payments/proofs/",
            {
                "order_id": self.order_a.id,
                "bank": "Banco Test",
                "reference": "REF123",
                "amount": str(self.order_a.total),
                "currency": self.order_a.currency,
                "file": fake,
            },
            format="multipart",
        )
        self.assertEqual(r.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertFalse(
            PaymentProof.objects.filter(payment__order=self.order_a).exists()
        )

    def test_private_proof_file_idor(self):
        # Alice sube comprobante
        self.client.force_authenticate(self.user_a)
        fake = SimpleUploadedFile(
            "alice_proof.jpg", b"\xff\xd8\xff\xd9alice", content_type="image/jpeg"
        )
        r = self.client.post(
            "/api/v1/payments/proofs/",
            {
                "order_id": self.order_a.id,
                "bank": "Banco Test",
                "reference": "REF-ALICE",
                "amount": str(self.order_a.total),
                "currency": self.order_a.currency,
                "file": fake,
            },
            format="multipart",
        )
        self.assertIn(r.status_code, (status.HTTP_201_CREATED, status.HTTP_200_OK), r.data)
        proof = PaymentProof.objects.filter(payment__order=self.order_a).first()
        self.assertIsNotNone(proof)

        # Bob no puede descargar el archivo
        self.client.force_authenticate(self.user_b)
        r2 = self.client.get(f"/api/v1/payments/proofs/{proof.id}/file/")
        self.assertIn(
            r2.status_code,
            (status.HTTP_403_FORBIDDEN, status.HTTP_404_NOT_FOUND),
        )

    def test_register_cannot_set_admin_role(self):
        self.client.force_authenticate(user=None)
        r = self.client.post(
            "/api/v1/auth/register/",
            {
                "username": "hacker",
                "email": "hacker@example.com",
                "password": "StrongPass123!",
                "national_id": "V-HACK",
                "role": "ADMIN",
                "is_staff": True,
                "is_superuser": True,
            },
            format="json",
        )
        self.assertEqual(r.status_code, status.HTTP_201_CREATED)
        u = User.objects.get(username="hacker")
        self.assertEqual(u.role, User.Role.CUSTOMER)
        self.assertFalse(u.is_staff)
        self.assertFalse(u.is_superuser)
