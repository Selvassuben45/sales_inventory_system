from pydantic import BaseModel


class SalesReport(BaseModel):
    sales: str
    orders: int
    pending: int
    status_counts: dict[str, int]


class Balance(BaseModel):
    id: int
    product_id: int
    quantity_on_hand: int
    quantity_reserved: int
    available: int


class InventoryReport(BaseModel):
    on_hand: int
    reserved: int
    available: int
    low_stock: list[Balance]


class ApprovalReport(BaseModel):
    pending: int
    decisions: dict[str, int]


class RecentOrder(BaseModel):
    id: int
    order_number: str
    customer_id: int
    status: str
    total_amount: str


class Summary(SalesReport, InventoryReport):
    recent: list[RecentOrder]
