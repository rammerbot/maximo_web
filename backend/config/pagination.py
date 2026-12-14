from rest_framework.pagination import PageNumberPagination


class SafePageNumberPagination(PageNumberPagination):
    """Paginación con page_size controlado por el cliente (máx. 100)."""
    page_size = 25
    page_size_query_param = "page_size"
    max_page_size = 100
