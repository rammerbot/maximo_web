from django.test import TestCase, TransactionTestCase
from django.utils import timezone
from datetime import timedelta
from decimal import Decimal
from accounts.models import User
from catalog.models import Category, Product
from inventory.models import Stock, StockReservation
from cart.models import Cart, CartItem
from core.models import ExchangeRate
from sales.services import checkout, cancel_order
from sales.models import Order
from inventory.services import confirm_sale, release_reservations


class CheckoutTests(TestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            username="buyer", email="buyer@example.com", password="StrongPass123"
        )
        c = Category.objects.create(name="Motor", slug="motor")
        self.p = Product.objects.create(
            sku="M-1", name="Motor", category=c, price_usd=Decimal("10")
        )
        Stock.objects.create(product=self.p, quantity=3, reserved_quantity=0)
        ExchangeRate.objects.create(
            currency="USD",
            ves_per_unit=Decimal("36.5"),
            effective_date=timezone.localdate(),
            fetched_at=timezone.now(),
            source_url="https://www.bcv.org.ve/",
            is_current=True,
        )
        cart = Cart.objects.create(user=self.user)
        CartItem.objects.create(cart=cart, product=self.p, quantity=2)

    def test_checkout_reserves_stock(self):
        order = checkout(user=self.user, currency="USD", delivery_method="PICKUP")
        self.assertEqual(order.status, Order.Status.AWAITING_PROOF)
        self.assertEqual(order.reservations.filter(is_active=True).count(), 1)
        self.assertEqual(order.items.count(), 1)
        stock = Stock.objects.get(product=self.p)
        self.assertEqual(stock.reserved_quantity, 2)
        self.assertEqual(stock.available_quantity, 1)

    def test_idempotent_checkout(self):
        order1 = checkout(
            user=self.user,
            currency="USD",
            delivery_method="PICKUP",
            idempotency_key="test-key-1",
        )
        # recreate cart
        cart = Cart.objects.get(user=self.user)
        CartItem.objects.create(cart=cart, product=self.p, quantity=1)
        order2 = checkout(
            user=self.user,
            currency="USD",
            delivery_method="PICKUP",
            idempotency_key="test-key-1",
        )
        self.assertEqual(order1.pk, order2.pk)

    def test_cancel_releases_reservation(self):
        order = checkout(user=self.user, currency="USD", delivery_method="PICKUP")
        cancel_order(order=order, note="Test cancel")
        self.assertEqual(order.status, Order.Status.CANCELLED)
        stock = Stock.objects.get(product=self.p)
        self.assertEqual(stock.reserved_quantity, 0)
        self.assertFalse(order.reservations.filter(is_active=True).exists())


class StateMachineTests(TestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            username="buyer2", email="buyer2@example.com", password="StrongPass123"
        )
        c = Category.objects.create(name="Freno", slug="freno")
        self.p = Product.objects.create(
            sku="F-1", name="Freno", category=c, price_usd=Decimal("5")
        )
        Stock.objects.create(product=self.p, quantity=10, reserved_quantity=0)
        ExchangeRate.objects.create(
            currency="USD",
            ves_per_unit=Decimal("36.5"),
            effective_date=timezone.localdate(),
            fetched_at=timezone.now(),
            source_url="https://www.bcv.org.ve/",
            is_current=True,
        )
        cart = Cart.objects.create(user=self.user)
        CartItem.objects.create(cart=cart, product=self.p, quantity=1)

    def test_allowed_transition(self):
        order = checkout(user=self.user, currency="USD", delivery_method="PICKUP")
        order.transition_to(Order.Status.UNDER_REVIEW)
        self.assertEqual(order.status, Order.Status.UNDER_REVIEW)

    def test_forbidden_transition(self):
        order = checkout(user=self.user, currency="USD", delivery_method="PICKUP")
        with self.assertRaises(Exception):
            order.transition_to(Order.Status.COMPLETED)
