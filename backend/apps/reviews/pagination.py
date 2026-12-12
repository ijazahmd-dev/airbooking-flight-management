"""Pagination configuration for flight review listings."""

from rest_framework.pagination import PageNumberPagination


class ReviewPagination(PageNumberPagination):
    """Standard pagination supporting configurable page_size up to 50."""

    page_size = 10
    page_size_query_param = "page_size"
    max_page_size = 50

