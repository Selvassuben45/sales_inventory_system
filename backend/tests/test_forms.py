import pytest
from pydantic import ValidationError
from app.catalog import CustomerData, ProductData, Threshold
from app.auth import Signup, Roles
from app.orders import Basket, Reason


@pytest.mark.parametrize(
    "model,values",
    [
        (CustomerData, {"name": "   "}),
        (CustomerData, {"name": "Shop", "phone": "abc"}),
        (CustomerData, {"name": "Shop", "email": "bad"}),
        (
            ProductData,
            dict(name="P", sku="S", unit_price="-1", category_id=1, tax_rate=5),
        ),
        (Threshold, {"approval_threshold": "1.234"}),
        (Signup, dict(full_name="S", email="s@example.org", password=" " * 12)),
        (Roles, {"roles": []}),
        (Basket, {"items": [{"product_id": 1, "quantity": 1.5}]}),
        (Reason, {"reason": "  "}),
    ],
)
def test_invalid_input(model, values):
    with pytest.raises(ValidationError):
        model.model_validate(values)


def test_catalog_image_validation():
    fields = dict(
        name="Keyboard", sku="KBD", category_id=1, unit_price="1899", tax_rate="18"
    )
    assert ProductData(**fields).image_key is None
    assert (
        ProductData(
            **fields, image_key="keyboard", specifications="RGB | Wired"
        ).image_key
        == "keyboard"
    )
    with pytest.raises(ValidationError):
        ProductData(**fields, image_key="unknown")
