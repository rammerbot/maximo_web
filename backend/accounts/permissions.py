from rest_framework.permissions import BasePermission, SAFE_METHODS


class IsSeller(BasePermission):
    """Only users with role SELLER or ADMIN."""
    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and getattr(request.user, "role", None) in ("SELLER", "ADMIN")
        )


class IsAdminOrSeller(BasePermission):
    """Alias for clarity."""
    def has_permission(self, request, view):
        return IsSeller().has_permission(request, view)


class IsOwnerOrReadOnly(BasePermission):
    """Object-level: owner can write, others read-only if authenticated."""
    def has_object_permission(self, request, view, obj):
        if request.method in SAFE_METHODS:
            return True
        owner = getattr(obj, "user", None) or getattr(obj, "customer", None)
        return owner == request.user


class IsOwnerOrSeller(BasePermission):
    """Owner or seller/admin can access the object."""
    def has_object_permission(self, request, view, obj):
        if getattr(request.user, "role", None) in ("SELLER", "ADMIN"):
            return True
        owner = getattr(obj, "user", None) or getattr(obj, "customer", None)
        return owner == request.user


class IsAuthenticatedOrReadOnlyStrict(BasePermission):
    """Read for anyone, write only for authenticated users."""
    def has_permission(self, request, view):
        if request.method in SAFE_METHODS:
            return True
        return bool(request.user and request.user.is_authenticated)
